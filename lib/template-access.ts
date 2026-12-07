import { and,eq,isNull,or,sql } from 'drizzle-orm';
import { machineTemplates,staffAccounts } from '../db/schema';
import type { AppUser } from './access';

export function templateCompanyScope(user:AppUser) {
 return or(
  eq(machineTemplates.companyId,user.companyId),
  and(isNull(machineTemplates.companyId),or(
   eq(machineTemplates.owner,user.userId),
   sql`${machineTemplates.owner} IN (SELECT 'staff:' || ${staffAccounts.id} FROM ${staffAccounts} WHERE ${staffAccounts.companyId} = ${user.companyId})`
  ))
 );
}
