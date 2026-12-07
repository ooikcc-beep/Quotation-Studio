import { findCompanyAccount,storedUsername } from '../../../../lib/company-username';
import { emailUsernameError } from '../../../../lib/username';
import { getDb } from '../../../../db';

import { authLimits, staffAccounts, staffSessions, adminCredentials, adminSessions, companies } from '../../../../db/schema';

import { getAuthorizedUser, passwordHash, randomHex, sameOrigin, secureEqual, sha256 } from '../../../../lib/access';

import { eq, and, sql } from 'drizzle-orm';

import { cookies } from 'next/headers';

import { NextResponse } from 'next/server';

const cookie='quote_staff_session';

export async function GET(){const user=await getAuthorizedUser();let username='';if(user?.role==='superadmin'){const [admin]=await getDb().select({username:adminCredentials.username}).from(adminCredentials).where(eq(adminCredentials.id,'owner'));username=admin?.username||''}return NextResponse.json({authenticated:!!user, name:user?.displayName||'', username, role:user?.role||'', companyId:user?.companyId||''},{headers:{'Cache-Control':'no-store'}})}

export async function POST(req:Request){

 try{

  if(!sameOrigin(req))return NextResponse.json({error:'Invalid request.'},{status:403});

  if(Number(req.headers.get('content-length')||0)>4096)return NextResponse.json({error:'Request is too large.'},{status:413});

  let data:{action?:string,username?:string,password?:string,name?:string,companyId?:string,expectedRole?:string,companySelected?:boolean};try{data=await req.json() as typeof data}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}

  const db=getDb();

  if(data.action==='logout'){const token=(await cookies()).get(cookie)?.value;if(token&&/^[0-9a-f]{64}$/.test(token))await db.delete(staffSessions).where(eq(staffSessions.tokenHash,await sha256(token)));const response=NextResponse.json({ok:true});response.cookies.set(cookie,'',{httpOnly:true,secure:new URL(req.url).protocol==='https:',sameSite:'strict',path:'/',maxAge:0});return response;}

  if(data.action!=='login'&&data.action!=='register')return NextResponse.json({error:'Invalid request.'},{status:400});

  const username=typeof data.username==='string'?data.username.trim().toLowerCase():'';const password=typeof data.password==='string'?data.password:'';const name=typeof data.name==='string'?data.name.trim():'';

  if(!username||username.length>254||password.length<7||password.length>9)return NextResponse.json({error:'Enter your username and a password of 7–9 characters.'},{status:400});
  if(data.action==='register'){if(!name||name.length>120)return NextResponse.json({error:'Enter your name (up to 120 characters).'}, {status:400});const emailError=emailUsernameError(username);if(emailError)return NextResponse.json({error:emailError},{status:400});}

  const ip=req.headers.get('cf-connecting-ip')||'unknown';const key=await sha256('staff-auth:'+ip);const now=Date.now();

  const [limit]=await db.insert(authLimits).values({key,count:1,resetAt:now+900000}).onConflictDoUpdate({target:authLimits.key,set:{count:sql`CASE WHEN ${authLimits.resetAt} < ${now} THEN 1 ELSE ${authLimits.count}+1 END`,resetAt:sql`CASE WHEN ${authLimits.resetAt} < ${now} THEN ${now+900000} ELSE ${authLimits.resetAt} END`}}).returning();

  if(limit.count>20)return NextResponse.json({error:'Too many attempts. Please try again later.'},{status:429});

  const [admin]=await db.select().from(adminCredentials).where(eq(adminCredentials.id,'owner'));const adminMatch=!!admin&&admin.username.trim().toLowerCase()===username;
  
  if(data.action==='login'&&adminMatch&&admin&&(!data.expectedRole||data.expectedRole==='superadmin')){if(admin.lockedUntil>now)return NextResponse.json({error:'Too many attempts. Please try again later.'},{status:429});const candidate=await passwordHash(password,admin.salt,!admin.passwordHash.startsWith('v2$'));if(!secureEqual(candidate,admin.passwordHash)){await db.update(adminCredentials).set({failures:sql`${adminCredentials.failures}+1`,lockedUntil:sql`CASE WHEN ${adminCredentials.failures}+1>=5 THEN ${now+900000} ELSE ${adminCredentials.lockedUntil} END`}).where(eq(adminCredentials.id,'owner'));return NextResponse.json({error:'Incorrect username or password.'},{status:401});}if(data.expectedRole&&data.expectedRole!=='superadmin')return NextResponse.json({error:'This account does not match the selected sign-in type.'},{status:403});await db.update(adminCredentials).set({failures:0,lockedUntil:0}).where(eq(adminCredentials.id,'owner'));const token=randomHex(32);await db.insert(adminSessions).values({tokenHash:await sha256(token),userId:'superadmin',expiresAt:now+28800000});const response=NextResponse.json({ok:true,role:'superadmin'});response.cookies.set('quote_app_admin_session',token,{httpOnly:true,secure:new URL(req.url).protocol==='https:',sameSite:'strict',path:'/',maxAge:28800});response.cookies.set('quote_staff_session','',{httpOnly:true,secure:new URL(req.url).protocol==='https:',sameSite:'strict',path:'/',maxAge:0});return response;}
  if(data.action==='register'){const companyId=typeof data.companyId==='string'?data.companyId:'twister';if(companyId!=='twister'){const [company]=await db.select().from(companies).where(and(eq(companies.id,companyId),eq(companies.status,'active')));if(!company)return NextResponse.json({error:'Company is unavailable.'},{status:400});}if(await findCompanyAccount(companyId,username))return NextResponse.json({error:'This email is already used in this company.'},{status:409});const salt=randomHex(16);const hash=await passwordHash(password,salt);const inserted=await db.insert(staffAccounts).values({id:crypto.randomUUID(),username:storedUsername(companyId,username),name,salt,passwordHash:hash,status:'pending',companyId,role:'staff',createdAt:new Date().toISOString()}).onConflictDoNothing().returning({id:staffAccounts.id});if(!inserted.length)return NextResponse.json({error:'This email is already used in this company.'},{status:409});return NextResponse.json({ok:true,message:'Your account request was submitted. Ask your administrator to approve it before you sign in.'});}

  if(data.expectedRole==='superadmin')return NextResponse.json({error:'Incorrect username or password.'},{status:401});if(data.companySelected&&!data.companyId)return NextResponse.json({error:'Please choose your company.'},{status:400});const row=data.companySelected?await findCompanyAccount(data.companyId!,username):(await db.select().from(staffAccounts).where(eq(staffAccounts.username,username)))[0];if(row&&row.lockedUntil>now)return NextResponse.json({error:'Too many attempts. Please try again later.'},{status:429});

  const hash=await passwordHash(password,row?.salt||'unavailable-account');if(!row||!secureEqual(hash,row.passwordHash)){if(row)await db.update(staffAccounts).set({failures:sql`${staffAccounts.failures}+1`,lockedUntil:sql`CASE WHEN ${staffAccounts.failures}+1>=5 THEN ${now+900000} ELSE ${staffAccounts.lockedUntil} END`}).where(eq(staffAccounts.id,row.id));return NextResponse.json({error:'Incorrect username or password, or account not approved.'},{status:401});}

  if(data.expectedRole&&data.expectedRole!==(row.role==='company_admin'?'company_admin':'staff'))return NextResponse.json({error:'This account does not match the selected sign-in type.'},{status:403});
  if(row.companyId!=='twister'){const [company]=await db.select().from(companies).where(and(eq(companies.id,row.companyId),eq(companies.status,'active')));if(!company)return NextResponse.json({error:'Your company account is unavailable. Contact your administrator.'},{status:403});}if(row.status!=='active')return NextResponse.json({error:'Your account is awaiting approval or has been suspended. Please contact your administrator.'},{status:403});

  await db.update(staffAccounts).set({failures:0,lockedUntil:0}).where(eq(staffAccounts.id,row.id));const token=randomHex(32);await db.insert(staffSessions).values({tokenHash:await sha256(token),userId:row.id,expiresAt:now+28800000});const response=NextResponse.json({ok:true,name:row.name,role:row.role==='company_admin'?'company_admin':'staff'});response.cookies.set('quote_app_admin_session','',{httpOnly:true,secure:new URL(req.url).protocol==='https:',sameSite:'strict',path:'/',maxAge:0});response.cookies.set(cookie,token,{httpOnly:true,secure:new URL(req.url).protocol==='https:',sameSite:'strict',path:'/',maxAge:28800});return response;

 }catch{console.error('Staff authentication failed');return NextResponse.json({error:'Unable to complete the request. Please try again.'},{status:500})}

}

