import { getAuthorizedUser, sameOrigin } from '../../../lib/access';
import { getDb } from '../../../db';
import { appSettings } from '../../../db/schema';
import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

export async function GET() {
 const user=await getAuthorizedUser();
 if(!user||user.role==='superadmin')return NextResponse.json({error:'Company account required.'},{status:403});
 const [row]=await getDb().select().from(appSettings).where(eq(appSettings.id,`quotation-logo-size:${user.companyId}`));
 const size=Number(row?.logoId);
 return NextResponse.json({size:row?.logoId&&Number.isInteger(size)&&size>=50&&size<=200?size:100});
}
export async function PUT(req:Request) {
 const user=await getAuthorizedUser();
 if(!user||!['owner','company_admin'].includes(user.role)||!sameOrigin(req))return NextResponse.json({error:'Company administrator access required.'},{status:403});
 let body:{size?:unknown};try{body=await req.json()}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
 if(typeof body?.size!=='number'||!Number.isInteger(body.size)||body.size<50||body.size>200)return NextResponse.json({error:'Choose a size from 50% to 200%.'},{status:400});
 await getDb().insert(appSettings).values({id:`quotation-logo-size:${user.companyId}`,logoId:String(body.size)}).onConflictDoUpdate({target:appSettings.id,set:{logoId:String(body.size)}});
 return NextResponse.json({ok:true});
}
