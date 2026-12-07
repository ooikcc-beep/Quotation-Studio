import { getDb } from '../db';
import { quotationReservations, quotationSequence, quotations } from '../db/schema';
import { eq, sql } from 'drizzle-orm';
export async function reserveQuotation(id:string,owner:string):Promise<string> {
 const db=getDb();
 const existing=await db.select().from(quotations).where(eq(quotations.id,id));
 if(existing.length) {if(existing[0].owner!==owner)throw new Error('Forbidden');return JSON.parse(existing[0].data).number;}
 const prior=await db.select().from(quotationReservations).where(eq(quotationReservations.id,id));
 if(prior.length){if(prior[0].owner!==owner)throw new Error('Forbidden');return prior[0].number;}
 for(;;){
  const [seq]=await db.insert(quotationSequence).values({}).returning();const number='QT-'+String(seq.id).padStart(6,'0');
  const duplicate=await db.select({id:quotations.id}).from(quotations).where(sql`json_extract(${quotations.data}, '$.number') = ${number}`).limit(1);
  if(duplicate.length)continue;
  const inserted=await db.insert(quotationReservations).values({id,owner,number}).onConflictDoNothing().returning();
  if(inserted.length)return number;
  const [other]=await db.select().from(quotationReservations).where(eq(quotationReservations.id,id));
  if(other){if(other.owner!==owner)throw new Error('Forbidden');return other.number;}
 }
}
