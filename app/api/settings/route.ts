import { env } from 'cloudflare:workers';
import { getAuthorizedUser } from '../../../lib/access';
import { getDb } from '../../../db';
import { quoteSettings,companies } from '../../../db/schema';
import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
const defaults={paymentOptions:['CASH','30 days'],validityOptions:['14 days','30 days']};
function isAdmin(email:string) { const configured=(env as unknown as {QUOTE_ADMIN_EMAIL?:string}).QUOTE_ADMIN_EMAIL; return !!configured && configured.trim().toLowerCase()===email.trim().toLowerCase(); }
export async function GET() {
 const user=await getAuthorizedUser(); if(!user||user.role==='superadmin')return NextResponse.json({error:'Company account required'},{status:403});
 const [row]=await getDb().select().from(quoteSettings).where(eq(quoteSettings.id,user.companyId==='twister'?'global':user.companyId));
 const [company]=await getDb().select().from(companies).where(eq(companies.id,user.companyId));
 return NextResponse.json({role:user.role,company:{id:user.companyId,name:company?.name||(user.companyId==='twister'?'TWISTER SDN BHD':'Company'),address:company?.address??(user.companyId==='twister'?'200101031137 (566896-D)\nNo. 6, Jalan P2/6A, Tiara Industrial Park,\nBandar Teknologi Kajang, 43500 Semenyih, Selangor':''),contact:company?.contact??(user.companyId==='twister'?'T: 03-8724 4888\nHP: 012-517 7336 / 012-785 1448':''),letterheadId:company?.letterheadId||null,logoId:company?.logoId||null,sidebarLogoId:company?.sidebarLogoId||null,customized:!!company},paymentOptions:row?JSON.parse(row.paymentOptions):defaults.paymentOptions,validityOptions:row?JSON.parse(row.validityOptions):defaults.validityOptions,isAdmin:user.role==='owner'||user.role==='company_admin'});
}
export async function PUT(req:Request) {
 const user=await getAuthorizedUser(); if(!user)return NextResponse.json({error:'Please sign in'},{status:401});
 if(user.role!=='owner'&&user.role!=='company_admin')return NextResponse.json({error:'Administrator access required'},{status:403});
 let body:unknown; try{body=await req.json()}catch{return NextResponse.json({error:'Invalid request'},{status:400})}
 const data=body as {paymentOptions?:unknown;validityOptions?:unknown};
 const valid=(v:unknown):v is string[]=>Array.isArray(v)&&v.length>0&&v.length<=50&&v.every(x=>typeof x==='string'&&x.trim().length>0&&x.length<=100);
 if(!data||!valid(data.paymentOptions)||!valid(data.validityOptions))return NextResponse.json({error:'Provide at least one option in each list, up to 50 options.'},{status:400});
 const paymentOptions=JSON.stringify([...new Set(data.paymentOptions.map(x=>x.trim()))]);const validityOptions=JSON.stringify([...new Set(data.validityOptions.map(x=>x.trim()))]);
 await getDb().insert(quoteSettings).values({id:user.companyId==='twister'?'global':user.companyId,paymentOptions,validityOptions}).onConflictDoUpdate({target:quoteSettings.id,set:{paymentOptions,validityOptions}});
 return NextResponse.json({ok:true});
}
