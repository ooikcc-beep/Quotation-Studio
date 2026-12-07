import { getDb } from '../db';
import { staffAccounts,quotations } from '../db/schema';
import { eq,notLike } from 'drizzle-orm';
import type { AppUser } from './access';

export async function quotationOwners(user:AppUser){
 if(user.role!=='company_admin'&&user.role!=='owner')return [user.userId];
 const accounts=await getDb().select({id:staffAccounts.id}).from(staffAccounts).where(eq(staffAccounts.companyId,user.companyId));
 // Before company accounts existed, ChatGPT users could only belong to Twister.
 // Their quotation owners are legacy IDs, not "staff:" account IDs.
 const legacy=user.companyId==='twister'?await getDb().selectDistinct({owner:quotations.owner}).from(quotations).where(notLike(quotations.owner,'staff:%')):[];
 return [...new Set([user.userId,...accounts.map(a=>'staff:'+a.id),...legacy.map(q=>q.owner)])];
}
