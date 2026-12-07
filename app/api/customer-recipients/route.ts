import { getQuotationUser,sameOrigin,sha256 } from '../../../lib/access';
import { getDb } from '../../../db';
import { customerRecipients,quotations } from '../../../db/schema';
import { and,eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

const normalize=(s:string)=>s.trim().replace(/\s+/g,' ').toLowerCase();
const key=(company:string,contact:string)=>JSON.stringify([normalize(company),normalize(contact)]);
const validEmail=(s:string)=>s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
export async function GET(req:Request){
 const user=await getQuotationUser();if(!user)return NextResponse.json({error:'Please sign in.'},{status:401});
 const params=new URL(req.url).searchParams,company=params.get('company')||'',contact=params.get('contact')||'';
 if(!company.trim()||company.length>200||contact.length>200)return NextResponse.json({error:'Invalid customer.'},{status:400});
 const db=getDb(),customerKey=key(company,contact);
 const rows=await db.select({email:customerRecipients.email}).from(customerRecipients).where(and(eq(customerRecipients.owner,user.userId),eq(customerRecipients.customerKey,customerKey)));
 const quotes=await db.select({data:quotations.data}).from(quotations).where(eq(quotations.owner,user.userId));
 const emails=new Set(rows.map(r=>r.email));for(const row of quotes){try{const q=JSON.parse(row.data);if(typeof q.company==='string'&&key(q.company,typeof q.name==='string'?q.name:'')===customerKey&&typeof q.email==='string'&&validEmail(q.email.trim()))emails.add(q.email.trim().toLowerCase())}catch{}}
 return NextResponse.json({emails:[...emails].sort()},{headers:{'Cache-Control':'no-store'}});
}
export async function POST(req:Request){
 const user=await getQuotationUser();if(!user||!sameOrigin(req))return NextResponse.json({error:'Please sign in.'},{status:403});
 let data:{company?:unknown,contact?:unknown,email?:unknown};try{data=await req.json() as typeof data}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
 if(typeof data.company!=='string'||!data.company.trim()||data.company.length>200||typeof data.contact!=='string'||data.contact.length>200||typeof data.email!=='string'||!validEmail(data.email.trim()))return NextResponse.json({error:'Enter a valid email address.'},{status:400});
 const customerKey=key(data.company,data.contact),email=data.email.trim().toLowerCase();
 await getDb().insert(customerRecipients).values({id:await sha256(JSON.stringify([user.userId,customerKey,email])),owner:user.userId,customerKey,email,createdAt:new Date().toISOString()}).onConflictDoNothing();
 return NextResponse.json({ok:true,email});
}
