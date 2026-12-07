import { findCompanyAccount,storedUsername,visibleUsername } from '../../../lib/company-username';
import { emailUsernameError } from '../../../lib/username';
import { getDb, runBatch } from '../../../db';
import { staffAccounts,staffSessions,companies,adminCredentials,quotations,quotationReservations,machineTemplates } from '../../../db/schema';
import { getAuthorizedUser,sameOrigin,passwordHash,randomHex } from '../../../lib/access';
import { and,eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

export async function GET(){
 const user=await getAuthorizedUser();if(user?.role!=='superadmin')return NextResponse.json({error:'Super-admin access required.'},{status:403});
 const admins=await getDb().select({id:staffAccounts.id,companyId:staffAccounts.companyId,name:staffAccounts.name,username:staffAccounts.username,status:staffAccounts.status}).from(staffAccounts).where(eq(staffAccounts.role,'company_admin'));return NextResponse.json(admins.map(a=>({...a,username:visibleUsername(a.username)})));
}
export async function DELETE(req:Request){
 const user=await getAuthorizedUser();if(user?.role!=='superadmin'||!sameOrigin(req))return NextResponse.json({error:'Super-admin access required.'},{status:403});
 let d:{id?:unknown};try{d=await req.json() as typeof d}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
 if(typeof d.id!=='string')return NextResponse.json({error:'Invalid account.'},{status:400});
 const db=getDb();const [row]=await db.select({id:staffAccounts.id}).from(staffAccounts).where(and(eq(staffAccounts.id,d.id),eq(staffAccounts.role,'company_admin')));
 if(!row)return NextResponse.json({error:'Administrator not found.'},{status:404});
 await runBatch(db, transaction => [transaction.update(staffAccounts).set({role:'archived_admin',status:'suspended'}).where(and(eq(staffAccounts.id,row.id),eq(staffAccounts.role,'company_admin'))),transaction.delete(staffSessions).where(eq(staffSessions.userId,row.id))]);
 return NextResponse.json({ok:true});
}
export async function PATCH(req:Request){
 const user=await getAuthorizedUser();if(user?.role!=='superadmin'||!sameOrigin(req))return NextResponse.json({error:'Super-admin access required.'},{status:403});
 let d:{id?:unknown,status?:unknown,password?:unknown,action?:unknown,name?:unknown,username?:unknown,companyId?:unknown};
 try{d=await req.json() as typeof d}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
 if(typeof d.id!=='string')return NextResponse.json({error:'Invalid account.'},{status:400});
 const db=getDb();const [row]=await db.select().from(staffAccounts).where(and(eq(staffAccounts.id,d.id),eq(staffAccounts.role,'company_admin')));
 if(!row)return NextResponse.json({error:'Account not found.'},{status:404});
 if(d.action==='edit'){
  const name=typeof d.name==='string'?d.name.trim():'',username=typeof d.username==='string'?d.username.trim().toLowerCase():'',companyId=typeof d.companyId==='string'?d.companyId:'';
  if(!name||name.length>120)return NextResponse.json({error:'Enter the administrator name (up to 120 characters).'}, {status:400});const emailError=emailUsernameError(username);if(emailError)return NextResponse.json({error:emailError},{status:400});
  if(companyId!==row.companyId&&companyId!=='twister'){const [company]=await db.select().from(companies).where(and(eq(companies.id,companyId),eq(companies.status,'active')));if(!company)return NextResponse.json({error:'Choose an active company.'},{status:400});}
  const duplicate=await findCompanyAccount(companyId,username);
  if(duplicate&&duplicate.id!==row.id)return NextResponse.json({error:'This email is already used in this company.'},{status:409});
  if(companyId!==row.companyId){
   const owner='staff:'+row.id;
   const [quote]=await db.select({id:quotations.id}).from(quotations).where(eq(quotations.owner,owner)).limit(1);
   const [reservation]=await db.select({id:quotationReservations.id}).from(quotationReservations).where(eq(quotationReservations.owner,owner)).limit(1);
   const [template]=await db.select({id:machineTemplates.id}).from(machineTemplates).where(eq(machineTemplates.owner,owner)).limit(1);
   if(quote||reservation||template)return NextResponse.json({error:'This administrator has quotation or template activity. Create a separate administrator for the other company to keep company data separate.'},{status:409});
   const newId=crypto.randomUUID();
   try{await runBatch(db, transaction => [
    transaction.update(staffAccounts).set({username:'archived.'+row.id,role:'archived_admin',status:'suspended'}).where(and(eq(staffAccounts.id,row.id),eq(staffAccounts.role,'company_admin'))),
    transaction.insert(staffAccounts).values({id:newId,name,username:storedUsername(companyId,username),companyId,role:'company_admin',status:row.status,salt:row.salt,passwordHash:row.passwordHash,failures:0,lockedUntil:0,createdAt:row.createdAt}),
    transaction.delete(staffSessions).where(eq(staffSessions.userId,row.id))
   ]);}catch{return NextResponse.json({error:'Could not move this administrator. The username may already be in use.'},{status:409})}
   return NextResponse.json({ok:true});
  }
  try{await runBatch(db, transaction => [transaction.update(staffAccounts).set({name,username:storedUsername(companyId,username)}).where(and(eq(staffAccounts.id,row.id),eq(staffAccounts.role,'company_admin'))),transaction.delete(staffSessions).where(eq(staffSessions.userId,row.id))]);}
  catch{return NextResponse.json({error:'This email is already used in this company.'},{status:409})}
  return NextResponse.json({ok:true});
 }
 if(typeof d.password==='string'){
  if(d.password.length<7||d.password.length>9)return NextResponse.json({error:'Password must be 7 to 9 characters.'},{status:400});
  const salt=randomHex(16),hash=await passwordHash(d.password,salt);
  await runBatch(db, transaction => [transaction.update(staffAccounts).set({salt,passwordHash:hash,failures:0,lockedUntil:0}).where(eq(staffAccounts.id,row.id)),transaction.delete(staffSessions).where(eq(staffSessions.userId,row.id))]);return NextResponse.json({ok:true});
 }
 if(d.status!=='active'&&d.status!=='suspended')return NextResponse.json({error:'Invalid status.'},{status:400});
 await db.update(staffAccounts).set({status:d.status}).where(eq(staffAccounts.id,row.id));return NextResponse.json({ok:true});
}
