import { getAuthorizedUser, sameOrigin } from '../../../lib/access';
import { getDb } from '../../../db';
import { appSettings } from '../../../db/schema';
import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

function keyFor(user: NonNullable<Awaited<ReturnType<typeof getAuthorizedUser>>>) {
 return user.role === 'superadmin' ? 'sidebar-size:superadmin' : `sidebar-size:company:${user.companyId}`;
}
export async function GET() {
 const user = await getAuthorizedUser();
 if (!user) return NextResponse.json({error:'Please sign in.'}, {status:401});
 const [row] = await getDb().select().from(appSettings).where(eq(appSettings.id,keyFor(user)));
 const value = Number(row?.logoId);
 return NextResponse.json({size: row?.logoId && Number.isInteger(value) && value >= 50 && value <= 200 ? value : 100});
}
export async function PUT(req:Request) {
 const user = await getAuthorizedUser();
 if (!user || !['owner','company_admin','superadmin'].includes(user.role) || !sameOrigin(req)) return NextResponse.json({error:'Administrator access required.'},{status:403});
 let data: {size?:unknown};
 try { data = await req.json(); } catch { return NextResponse.json({error:'Invalid request.'},{status:400}); }
 if (typeof data?.size !== 'number' || !Number.isInteger(data.size) || data.size < 50 || data.size > 200) return NextResponse.json({error:'Choose a size between 50% and 200%.'},{status:400});
 await getDb().insert(appSettings).values({id:keyFor(user),logoId:String(data.size)}).onConflictDoUpdate({target:appSettings.id,set:{logoId:String(data.size)}});
 return NextResponse.json({ok:true});
}
