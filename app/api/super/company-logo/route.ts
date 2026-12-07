import { env } from 'cloudflare:workers';
import { eq,and } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb } from '../../../../db';
import { companies } from '../../../../db/schema';
import { getAuthorizedUser,sameOrigin } from '../../../../lib/access';

function bucket(){if(!env.BUCKET)throw new Error('Logo storage is unavailable');return env.BUCKET;}
function companyId(req:Request){return new URL(req.url).searchParams.get('companyId')||'';}
export async function DELETE(req:Request){
 const user=await getAuthorizedUser();if(user?.role!=='superadmin'||!sameOrigin(req))return NextResponse.json({error:'Super-admin access required.'},{status:403});
 const id=companyId(req),logoId=new URL(req.url).searchParams.get('id');if(!id||!logoId)return NextResponse.json({error:'Invalid logo.'},{status:400});
 const rows=await getDb().update(companies).set({sidebarLogoId:null}).where(and(eq(companies.id,id),eq(companies.sidebarLogoId,logoId))).returning({id:companies.id});
 return rows.length?NextResponse.json({ok:true}):NextResponse.json({error:'The logo has changed. Refresh and try again.'},{status:409});
}
export async function GET(req:Request){
 const user=await getAuthorizedUser();if(user?.role!=='superadmin')return new Response('Forbidden',{status:403});
 const id=companyId(req),logoId=new URL(req.url).searchParams.get('id');
 const [company]=await getDb().select({sidebarLogoId:companies.sidebarLogoId}).from(companies).where(eq(companies.id,id));
 if(!logoId||!company?.sidebarLogoId||company.sidebarLogoId!==logoId)return new Response('Not found',{status:404});
 const object=await bucket().get('company-sidebar-logos/'+id+'/'+logoId);if(!object)return new Response('Not found',{status:404});
 return new Response(object.body,{headers:{'Content-Type':object.httpMetadata?.contentType||'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
export async function POST(req:Request){
 const user=await getAuthorizedUser();if(user?.role!=='superadmin'||!sameOrigin(req))return NextResponse.json({error:'Super-admin access required.'},{status:403});
 const id=companyId(req);if(id!=='twister'&&!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return NextResponse.json({error:'Invalid company.'},{status:400});
 const db=getDb();const [company]=await db.select().from(companies).where(eq(companies.id,id));if(!company&&id!=='twister')return NextResponse.json({error:'Company not found.'},{status:404});
 let form:FormData;try{form=await req.formData()}catch{return NextResponse.json({error:'Invalid upload.'},{status:400})}
 const file=form.get('file');if(!(file instanceof File)||!file.size||file.size>5*1024*1024)return NextResponse.json({error:'Logo must be 5 MB or smaller.'},{status:400});
 const bytes=new Uint8Array(await file.arrayBuffer());const png=bytes.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);const jpg=bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(!png&&!jpg)return NextResponse.json({error:'Choose a valid JPG, PNG or PDF.'},{status:400});
 const logoId=crypto.randomUUID(),key='company-sidebar-logos/'+id+'/'+logoId;await bucket().put(key,bytes,{httpMetadata:{contentType:png?'image/png':'image/jpeg'}});
 try{
  if(company)await db.update(companies).set({sidebarLogoId:logoId}).where(eq(companies.id,id));
  else await db.insert(companies).values({id:'twister',name:'TWISTER SDN BHD',status:'active',address:'200101031137 (566896-D)\nNo. 6, Jalan P2/6A, Tiara Industrial Park,\nBandar Teknologi Kajang, 43500 Semenyih, Selangor',contact:'T: 03-8724 4888\nHP: 012-517 7336 / 012-785 1448',sidebarLogoId:logoId,createdAt:new Date().toISOString()}).onConflictDoUpdate({target:companies.id,set:{sidebarLogoId:logoId}});
 }catch{await bucket().delete(key);return NextResponse.json({error:'Could not save the company logo.'},{status:500});}
 return NextResponse.json({id:logoId});
}
