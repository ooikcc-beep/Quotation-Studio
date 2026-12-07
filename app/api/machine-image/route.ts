import { getQuotationUser } from '../../../lib/access';
import { getDb } from '../../../db';
import { machineTemplates,quotations } from '../../../db/schema';
import { quotationOwners } from '../../../lib/quote-access';
import { templateCompanyScope } from '../../../lib/template-access';
import { imageBucket,personalImageKey,companyImageKey,copyImageToCompany } from '../../../lib/machine-images';
import { and,eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
const MAX_BYTES=5*1024*1024;
export async function POST(req:Request){
 const user=await getQuotationUser();if(!user)return NextResponse.json({error:'Please sign in'},{status:401});
 let form:FormData;try{form=await req.formData()}catch{return NextResponse.json({error:'Invalid upload'},{status:400})}
 const f=form.get('file');if(!(f instanceof File)||!f.size||f.size>MAX_BYTES)return NextResponse.json({error:'Image must be 5 MB or smaller.'},{status:400});
 const bytes=new Uint8Array(await f.arrayBuffer());const png=bytes.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);const jpg=bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(!png&&!jpg)return NextResponse.json({error:'Please upload a valid JPG or PNG image.'},{status:400});
 const id=crypto.randomUUID();const shared=new URL(req.url).searchParams.get('scope')==='company';const key=shared?await companyImageKey(user.companyId,id):await personalImageKey(user.userId,id);
 await imageBucket().put(key,bytes,{httpMetadata:{contentType:png?'image/png':'image/jpeg'}});return NextResponse.json({id});
}
export async function GET(req:Request){
 const user=await getQuotationUser();if(!user)return new Response('Please sign in',{status:401});
 const id=new URL(req.url).searchParams.get('id');if(!id||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return new Response('Not found',{status:404});
 const bucket=imageBucket();let image=await bucket.get(await personalImageKey(user.userId,id));if(!image)image=await bucket.get(await companyImageKey(user.companyId,id));
 if(!image&&(user.role==='company_admin'||user.role==='owner')){const quoteId=new URL(req.url).searchParams.get('quoteId');if(quoteId){const [quote]=await getDb().select({owner:quotations.owner,data:quotations.data}).from(quotations).where(eq(quotations.id,quoteId));if(quote&&(await quotationOwners(user)).includes(quote.owner)){try{const data=JSON.parse(quote.data);if(Array.isArray(data.items)&&data.items.some((item:{imageId?:string})=>item.imageId===id))image=await bucket.get(await personalImageKey(quote.owner,id))}catch{}}}}
 if(!image){const [template]=await getDb().select({owner:machineTemplates.owner}).from(machineTemplates).where(and(eq(machineTemplates.imageId,id),templateCompanyScope(user)));if(template&&await copyImageToCompany(user.companyId,id,[template.owner]))image=await bucket.get(await companyImageKey(user.companyId,id));}
 if(!image)return new Response('Not found',{status:404});
 return new Response(image.body,{headers:{'Content-Type':image.httpMetadata?.contentType||'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
