import { getDb } from '../db';
import { staffAccounts } from '../db/schema';
import { and,eq,or } from 'drizzle-orm';

const prefix='company~';
export function storedUsername(companyId:string,username:string){return prefix+companyId+'~'+username}
export function visibleUsername(username:string){if(!username.startsWith(prefix))return username;const split=username.indexOf('~',prefix.length);return split<0?username:username.slice(split+1)}
export async function findCompanyAccount(companyId:string,username:string){const [account]=await getDb().select().from(staffAccounts).where(and(eq(staffAccounts.companyId,companyId),or(eq(staffAccounts.username,username),eq(staffAccounts.username,storedUsername(companyId,username)))));return account}
