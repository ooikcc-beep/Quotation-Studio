import { env } from 'cloudflare:workers';
import { getAuthorizedUser, sameOrigin } from '../../../../lib/access';
import { getDb } from '../../../../db';
import { appSettings,companies } from '../../../../db/schema';
import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

async function companyFor(req:Request) {
 const user=await getAuthorizedUser();
 if(user?.role!=='superadmin')return null;
 const id=new URL(req.url).searchParams.get('companyId');
 if(!id)return null;
 const [company]=await getDb().select().from(companies).where(eq(companies.id,id));
 return company?.status!=='deleted'?company:null;
}
export async function GET(req:Request){
 const company=await companyFor(req);if(!company)return NextResponse.json({error:'Company not found.'},{status:404});
 if(new URL(req.url).searchParams.get('image')==='1'){
  if(!company.logoId||!env.BUCKET)return new Response('Not found',{status:404});
  const file=await env.BUCKET.get(`company-letterheads/${company.id}/${company.logoId}`);
  return file?new Response(file.body,{headers:{'Content-Type':file.httpMetadata?.contentType||'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}}):new Response('Not found',{status:404});
 }
 const [setting]=await getDb().select().from(appSettings).where(eq(appSettings.id,`quotation-logo-size:${company.id}`));
 const n=Number(setting?.logoId);
 return NextResponse.json({company:{id:company.id,name:company.name,address:company.address,contact:company.contact,logoId:company.logoId,letterheadId:null},size:setting?.logoId&&Number.isInteger(n)&&n>=50&&n<=200?n:100});
}
export async function PUT(req:Request){
 if(!sameOrigin(req))return NextResponse.json({error:'Invalid request.'},{status:403});
 const company=await companyFor(req);if(!company)return NextResponse.json({error:'Company not found.'},{status:404});
 let data:{size?:unknown};try{data=await req.json()}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
 if(typeof data?.size!=='number'||!Number.isInteger(data.size)||data.size<50||data.size>200)return NextResponse.json({error:'Choose a size from 50% to 200%.'},{status:400});
 await getDb().insert(appSettings).values({id:`quotation-logo-size:${company.id}`,logoId:String(data.size)}).onConflictDoUpdate({target:appSettings.id,set:{logoId:String(data.size)}});
 return NextResponse.json({ok:true});
}
