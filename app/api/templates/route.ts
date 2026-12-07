import { getQuotationUser } from '../../../lib/access';
import { getDb } from '../../../db';
import { machineTemplates } from '../../../db/schema';
import { templateCompanyScope } from '../../../lib/template-access';
import { copyImageToCompany } from '../../../lib/machine-images';
import { eq, and } from 'drizzle-orm';
import { NextResponse } from 'next/server';
export async function GET() {
 const user=await getQuotationUser();if(!user)return NextResponse.json({error:'Please sign in'},{status:401});
 const rows=await getDb().select({id:machineTemplates.id,name:machineTemplates.name,specifications:machineTemplates.specifications,imageId:machineTemplates.imageId}).from(machineTemplates).where(templateCompanyScope(user));
 return NextResponse.json(rows);
}
export async function POST(req:Request) {
 const user=await getQuotationUser();if(!user)return NextResponse.json({error:'Please sign in'},{status:401});
 let body:unknown;try{body=await req.json()}catch{return NextResponse.json({error:'Invalid request'},{status:400})}
 if(!body||typeof body!=='object')return NextResponse.json({error:'Invalid template'},{status:400});
 const t=body as Record<string,unknown>;
 if(typeof t.id!=='string'||!t.id||t.id.length>100||typeof t.name!=='string'||!t.name.trim()||t.name.length>200||typeof t.specifications!=='string'||!t.specifications.trim()||t.specifications.length>20000)return NextResponse.json({error:'Enter a machine name and specifications'},{status:400});
 const imageId=t.imageId==null||t.imageId===''?null:t.imageId;
 if(imageId!==null&&(typeof imageId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(imageId)))return NextResponse.json({error:'Invalid machine picture'},{status:400});
 const db=getDb();const [existing]=await db.select().from(machineTemplates).where(eq(machineTemplates.id,t.id));
 if(existing){const [allowed]=await db.select({id:machineTemplates.id}).from(machineTemplates).where(and(eq(machineTemplates.id,t.id),templateCompanyScope(user)));if(!allowed)return NextResponse.json({error:'Forbidden'},{status:403});}
 if(typeof imageId==='string'&&!await copyImageToCompany(user.companyId,imageId,[user.userId,...(existing?[existing.owner]:[])]))return NextResponse.json({error:'Machine picture not found. Please upload it again.'},{status:400});
 if(existing)await db.update(machineTemplates).set({name:t.name.trim(),specifications:t.specifications,imageId,companyId:user.companyId}).where(and(eq(machineTemplates.id,t.id),templateCompanyScope(user)));
 else await db.insert(machineTemplates).values({id:t.id,owner:user.userId,companyId:user.companyId,name:t.name.trim(),specifications:t.specifications,imageId});
 return NextResponse.json({ok:true});
}
export async function DELETE(req:Request) {
 const user=await getQuotationUser();if(!user)return NextResponse.json({error:'Please sign in'},{status:401});
 const id=new URL(req.url).searchParams.get('id');if(!id)return NextResponse.json({error:'Missing ID'},{status:400});
 await getDb().delete(machineTemplates).where(and(eq(machineTemplates.id,id),templateCompanyScope(user)));return NextResponse.json({ok:true});
}
