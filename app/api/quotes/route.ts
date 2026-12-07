import { getQuotationUser } from '../../../lib/access';
import { getDb } from '../../../db';
import { quotations,staffAccounts } from '../../../db/schema';
import { reserveQuotation } from '../../../lib/quotation-number';
import { eq, and, inArray } from 'drizzle-orm';
import { quotationOwners } from '../../../lib/quote-access';
import { NextResponse } from 'next/server';
export async function GET() { const user=await getQuotationUser(); if(!user) return NextResponse.json({error:'Please sign in'}, {status:401}); const owners=await quotationOwners(user);const rows=await getDb().select().from(quotations).where(inArray(quotations.owner,owners)); return NextResponse.json(rows.map(r=>{const quote=JSON.parse(r.data);return {...quote,preparedBy:quote.preparedBy||(r.owner===user.userId?user.displayName:'—'),canEdit:true,canDelete:true,isOwn:r.owner===user.userId}})); }
export async function POST(req:Request) {
 const user=await getQuotationUser(); if(!user) return NextResponse.json({error:'Please sign in'}, {status:401});
 let q: {id:string;number?:string;company?:string;items:unknown[];preparedBy?:string}; try { q=await req.json() as typeof q } catch { return NextResponse.json({error:'Invalid quotation'}, {status:400}) }
 if(!q || !q.id || typeof q.id!=='string' || !Array.isArray(q.items) || typeof q.company!=='string' || !q.company.trim()) return NextResponse.json({error:'Invalid quotation'}, {status:400});
 const db=getDb(); const existing=await db.select().from(quotations).where(eq(quotations.id,q.id));
 if(existing.length) { const owner=existing[0].owner;if(!(await quotationOwners(user)).includes(owner))return NextResponse.json({error:'Forbidden'}, {status:403}); const stored=JSON.parse(existing[0].data);q.number=stored.number;let originalName=owner===user.userId?user.displayName:'';if(!originalName&&owner.startsWith('staff:')){const [account]=await db.select({name:staffAccounts.name}).from(staffAccounts).where(eq(staffAccounts.id,owner.slice(6)));originalName=account?.name||''}q.preparedBy=stored.preparedBy||originalName||'—'; await db.update(quotations).set({data:JSON.stringify(q),updated:new Date().toISOString()}).where(and(eq(quotations.id,q.id),eq(quotations.owner,owner))); }
 else {
  q.preparedBy=user.displayName;
  try { q.number=await reserveQuotation(q.id,user.userId); } catch(e) { if(e instanceof Error && e.message==='Forbidden') return NextResponse.json({error:'Forbidden'},{status:403}); throw e; }
  const inserted=await db.insert(quotations).values({id:q.id,owner:user.userId,data:JSON.stringify(q),updated:new Date().toISOString()}).onConflictDoNothing().returning();
  if(!inserted.length) { const [saved]=await db.select().from(quotations).where(eq(quotations.id,q.id)); if(!saved || saved.owner!==user.userId) return NextResponse.json({error:'Forbidden'}, {status:403}); q=JSON.parse(saved.data); }
 }
 return NextResponse.json({ok:true,quotation:q});
}
export async function DELETE(req:Request) { const user=await getQuotationUser(); if(!user) return NextResponse.json({error:'Please sign in'}, {status:401}); const id=new URL(req.url).searchParams.get('id'); if(!id) return NextResponse.json({error:'Missing ID'},{status:400}); const owners=await quotationOwners(user); const deleted=await getDb().delete(quotations).where(and(eq(quotations.id,id),inArray(quotations.owner,owners))).returning({id:quotations.id}); if(!deleted.length)return NextResponse.json({error:'Quotation not found or you cannot delete it.'},{status:404}); return NextResponse.json({ok:true}); }
