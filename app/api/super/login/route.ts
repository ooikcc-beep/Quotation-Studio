import { getDb, runBatch } from '../../../../db';
import { adminCredentials, adminSessions } from '../../../../db/schema';
import { getAuthorizedUser, sameOrigin, passwordHash, randomHex, secureEqual } from '../../../../lib/access';
import { emailUsernameError } from '../../../../lib/username';
import { eq, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
 const user = await getAuthorizedUser();
 if (user?.role !== 'superadmin' || !sameOrigin(req)) return NextResponse.json({error:'Super Admin sign-in required.'}, {status:403});
 let data: {username?: unknown, currentPassword?: unknown, password?: unknown};
 try { data = await req.json(); } catch { return NextResponse.json({error:'Invalid request.'}, {status:400}); }
 const username = typeof data.username === 'string' ? data.username.trim().toLowerCase() : '';
 const current = typeof data.currentPassword === 'string' ? data.currentPassword : '';
 const password = typeof data.password === 'string' ? data.password : '';
 const emailError = emailUsernameError(username);
 if (emailError) return NextResponse.json({error:emailError}, {status:400});
 if (!current || current.length > 256) return NextResponse.json({error:'Enter your current password.'}, {status:400});
 if (password && (password.length < 7 || password.length > 9)) return NextResponse.json({error:'The new password must be 7 to 9 characters.'}, {status:400});
 const db=getDb(); const [row]=await db.select().from(adminCredentials).where(eq(adminCredentials.id,'owner'));
 if (!row) return NextResponse.json({error:'Super Admin account not found.'}, {status:404});
 const now=Date.now();
 if (row.lockedUntil > now) return NextResponse.json({error:'Too many attempts. Please try again later.'}, {status:429});
 const candidate=await passwordHash(current,row.salt,!row.passwordHash.startsWith('v2$'));
 if (!secureEqual(candidate,row.passwordHash)) {
  await db.update(adminCredentials).set({failures:sql`${adminCredentials.failures}+1`,lockedUntil:sql`CASE WHEN ${adminCredentials.failures}+1>=5 THEN ${now+900000} ELSE ${adminCredentials.lockedUntil} END`}).where(eq(adminCredentials.id,'owner'));
  return NextResponse.json({error:'Current password is incorrect.'}, {status:401});
 }
 const salt=password ? randomHex(16) : row.salt, hash=password ? await passwordHash(password,salt) : row.passwordHash;
 await runBatch(db, transaction => [transaction.update(adminCredentials).set({username,salt,passwordHash:hash,failures:0,lockedUntil:0}).where(eq(adminCredentials.id,'owner')),transaction.delete(adminSessions)]);
 const response=NextResponse.json({ok:true});
 response.cookies.set('quote_app_admin_session','',{httpOnly:true,secure:new URL(req.url).protocol==='https:',sameSite:'strict',path:'/',maxAge:0});
 return response;
}
