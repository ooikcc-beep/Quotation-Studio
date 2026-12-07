import { visibleUsername,findCompanyAccount,storedUsername } from '../../../../lib/company-username';
import { emailUsernameError } from '../../../../lib/username';
import { getDb, runBatch } from '../../../../db';
import { staffAccounts,staffSessions } from '../../../../db/schema';
import { getCompanyAdministrator,sameOrigin,passwordHash,randomHex } from '../../../../lib/access';
import { eq,and,inArray } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import type { AppUser } from '../../../../lib/access';
type AccountInput={id?:unknown,status?:unknown,password?:unknown,action?:unknown,name?:unknown,username?:unknown,role?:unknown};

export async function GET(){
 const user=await getCompanyAdministrator();if(!user)return NextResponse.json({error:'Administrator login required'},{status:403});
 const rows=await getDb().select({id:staffAccounts.id,username:staffAccounts.username,name:staffAccounts.name,status:staffAccounts.status,role:staffAccounts.role,createdAt:staffAccounts.createdAt}).from(staffAccounts).where(and(eq(staffAccounts.companyId,user.companyId),inArray(staffAccounts.role,['staff','company_admin'])));
 return NextResponse.json(rows.filter(a=>'staff:'+a.id!==user.userId).map(a=>({...a,username:visibleUsername(a.username)})));
}
export async function POST(req:Request){
 const user=await getCompanyAdministrator();if(!user||!sameOrigin(req))return NextResponse.json({error:'Administrator login required'},{status:403});
 let d:AccountInput;try{d=await req.json() as AccountInput}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
 if(typeof d.id==='string')return updateAccount(user,d);
 const name=typeof d.name==='string'?d.name.trim():'',username=typeof d.username==='string'?d.username.trim().toLowerCase():'',password=typeof d.password==='string'?d.password:'',role=d.role===undefined?'staff':d.role;
 if(role!=='staff'&&role!=='company_admin')return NextResponse.json({error:'Choose User or Admin.'},{status:400});
 if(!name||name.length>120)return NextResponse.json({error:'Enter the name (up to 120 characters).'}, {status:400});const emailError=emailUsernameError(username);if(emailError)return NextResponse.json({error:emailError},{status:400});
 if(password.length<7||password.length>9)return NextResponse.json({error:'The password must be 7 to 9 characters. You can use @.'},{status:400});
 if(await findCompanyAccount(user.companyId,username))return NextResponse.json({error:'This email is already used in this company.'},{status:409});
 const salt=randomHex(16),hash=await passwordHash(password,salt);const rows=await getDb().insert(staffAccounts).values({id:crypto.randomUUID(),username:storedUsername(user.companyId,username),name,salt,passwordHash:hash,status:'active',companyId:user.companyId,role,createdAt:new Date().toISOString()}).onConflictDoNothing().returning({id:staffAccounts.id});
 return rows.length?NextResponse.json({ok:true}):NextResponse.json({error:'This email is already used in this company.'},{status:409});
}
export async function PATCH(req:Request){
 const user=await getCompanyAdministrator();if(!user||!sameOrigin(req))return NextResponse.json({error:'Administrator login required'},{status:403});
 let d:AccountInput;try{d=await req.json() as AccountInput}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
 return updateAccount(user,d);
}
async function updateAccount(user:AppUser,d:AccountInput){
 if(typeof d.id!=='string')return NextResponse.json({error:'Invalid account.'},{status:400});
 if(user.userId==='staff:'+d.id)return NextResponse.json({error:'You cannot change your own account here.'},{status:403});
 const db=getDb();const [row]=await db.select().from(staffAccounts).where(and(eq(staffAccounts.id,d.id),eq(staffAccounts.companyId,user.companyId),inArray(staffAccounts.role,['staff','company_admin'])));
 if(!row)return NextResponse.json({error:'Account not found or not available to this company.'},{status:403});
 if(d.action==='edit'){
  const name=typeof d.name==='string'?d.name.trim():'',username=typeof d.username==='string'?d.username.trim().toLowerCase():'',role=d.role===undefined?row.role:d.role;
  if(role!=='staff'&&role!=='company_admin')return NextResponse.json({error:'Choose User or Admin.'},{status:400});
  if(!name||name.length>120)return NextResponse.json({error:'Enter the name (up to 120 characters).'}, {status:400});const emailError=emailUsernameError(username);if(emailError)return NextResponse.json({error:emailError},{status:400});
  const duplicate=await findCompanyAccount(user.companyId,username);if(duplicate&&duplicate.id!==row.id)return NextResponse.json({error:'This email is already used in this company.'},{status:409});
  try{await runBatch(db, transaction => [transaction.update(staffAccounts).set({name,role,username:storedUsername(user.companyId,username)}).where(and(eq(staffAccounts.id,row.id),eq(staffAccounts.companyId,user.companyId))),transaction.delete(staffSessions).where(eq(staffSessions.userId,row.id))])}catch(e){if(e instanceof Error&&/unique constraint/i.test(e.message))return NextResponse.json({error:'This email is already used in this company.'},{status:409});console.error('Unable to update company account');return NextResponse.json({error:'Could not update the account. Please try again.'},{status:500})}
  return NextResponse.json({ok:true});
 }
 if(typeof d.password==='string'){
  if(d.password.length<7||d.password.length>9)return NextResponse.json({error:'Password must be 7 to 9 characters.'},{status:400});
  const salt=randomHex(16),hash=await passwordHash(d.password,salt);await runBatch(db, transaction => [transaction.update(staffAccounts).set({salt,passwordHash:hash,failures:0,lockedUntil:0}).where(and(eq(staffAccounts.id,row.id),eq(staffAccounts.companyId,user.companyId))),transaction.delete(staffSessions).where(eq(staffSessions.userId,row.id))]);return NextResponse.json({ok:true});
 }
 if(d.status!=='active'&&d.status!=='suspended')return NextResponse.json({error:'Invalid status.'},{status:400});
 const status=d.status;
 await runBatch(db, transaction => [transaction.update(staffAccounts).set({status}).where(and(eq(staffAccounts.id,row.id),eq(staffAccounts.companyId,user.companyId))),...(status==='suspended'?[transaction.delete(staffSessions).where(eq(staffSessions.userId,row.id))]:[])]);return NextResponse.json({ok:true});
}
