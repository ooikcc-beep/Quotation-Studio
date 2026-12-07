import { env } from 'cloudflare:workers';
import { NextResponse } from 'next/server';
import { getQuotationUser,sameOrigin } from '../../../../lib/access';
function bucket(){if(!env.BUCKET)throw new Error('Logo storage is unavailable');return env.BUCKET;}
export async function POST(req:Request){
 const user=await getQuotationUser();if(!user||(user.role!=='owner'&&user.role!=='company_admin')||!sameOrigin(req))return NextResponse.json({error:'Company administrator access required.'},{status:403});
 let form:FormData;try{form=await req.formData()}catch{return NextResponse.json({error:'Invalid upload.'},{status:400})}
 const file=form.get('file');if(!(file instanceof File)||!file.size||file.size>5*1024*1024)return NextResponse.json({error:'Logo must be 5 MB or smaller.'},{status:400});
 const bytes=new Uint8Array(await file.arrayBuffer());const png=bytes.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);const jpg=bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(!png&&!jpg)return NextResponse.json({error:'Choose a valid JPG, PNG or PDF.'},{status:400});
 const id=crypto.randomUUID();await bucket().put('company-sidebar-logos/'+user.companyId+'/'+id,bytes,{httpMetadata:{contentType:png?'image/png':'image/jpeg'}});return NextResponse.json({id});
}
export async function GET(req:Request){
 const user=await getQuotationUser();if(!user)return new Response('Please sign in',{status:401});
 const id=new URL(req.url).searchParams.get('id');if(!id||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return new Response('Not found',{status:404});
 const image=await bucket().get('company-sidebar-logos/'+user.companyId+'/'+id);return image?new Response(image.body,{headers:{'Content-Type':image.httpMetadata?.contentType||'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}}):new Response('Not found',{status:404});
}
