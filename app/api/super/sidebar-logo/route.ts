import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb } from '../../../../db';
import { appSettings } from '../../../../db/schema';
import { getAuthorizedUser,sameOrigin } from '../../../../lib/access';

function bucket(){if(!env.BUCKET)throw new Error('Logo storage is unavailable');return env.BUCKET;}
export async function GET(req:Request){
 const user=await getAuthorizedUser();if(user?.role!=='superadmin')return NextResponse.json({error:'Super-admin access required.'},{status:403});
 const [row]=await getDb().select().from(appSettings).where(eq(appSettings.id,'superadmin-sidebar'));
 const id=new URL(req.url).searchParams.get('id');
 if(!id)return NextResponse.json({logoId:row?.logoId||null},{headers:{'Cache-Control':'no-store'}});
 if(!row?.logoId||id!==row.logoId)return new Response('Not found',{status:404});
 const object=await bucket().get('superadmin-sidebar/'+id);if(!object)return new Response('Not found',{status:404});
 return new Response(object.body,{headers:{'Content-Type':object.httpMetadata?.contentType||'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
export async function POST(req:Request){
 const user=await getAuthorizedUser();if(user?.role!=='superadmin'||!sameOrigin(req))return NextResponse.json({error:'Super-admin access required.'},{status:403});
 let form:FormData;try{form=await req.formData()}catch{return NextResponse.json({error:'Invalid upload.'},{status:400})}
 const file=form.get('file');if(!(file instanceof File)||!file.size||file.size>5*1024*1024)return NextResponse.json({error:'Logo must be 5 MB or smaller.'},{status:400});
 const bytes=new Uint8Array(await file.arrayBuffer());const png=bytes.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);const jpg=bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(!png&&!jpg)return NextResponse.json({error:'Choose a valid JPG, PNG or PDF.'},{status:400});
 const id=crypto.randomUUID();await bucket().put('superadmin-sidebar/'+id,bytes,{httpMetadata:{contentType:png?'image/png':'image/jpeg'}});
 try{await getDb().insert(appSettings).values({id:'superadmin-sidebar',logoId:id}).onConflictDoUpdate({target:appSettings.id,set:{logoId:id}});}
 catch{await bucket().delete('superadmin-sidebar/'+id);return NextResponse.json({error:'Could not save the logo.'},{status:500});}
 return NextResponse.json({id});
}
export async function DELETE(req:Request){
 const user=await getAuthorizedUser();if(user?.role!=='superadmin'||!sameOrigin(req))return NextResponse.json({error:'Super-admin access required.'},{status:403});
 await getDb().insert(appSettings).values({id:'superadmin-sidebar',logoId:null}).onConflictDoUpdate({target:appSettings.id,set:{logoId:null}});
 return NextResponse.json({ok:true});
}
