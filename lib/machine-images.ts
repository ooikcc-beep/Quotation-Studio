import { env } from 'cloudflare:workers';

export async function imagePrefix(value:string) {
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
export function imageBucket() {
 if(!env.BUCKET)throw new Error('Image storage is unavailable');
 return env.BUCKET;
}
export async function personalImageKey(owner:string,id:string){return `machine-images/${await imagePrefix(owner)}/${id}`;}
export async function companyImageKey(company:string,id:string){return `company-machine-images/${await imagePrefix(company)}/${id}`;}
export async function copyImageToCompany(company:string,id:string,owners:string[]) {
 const bucket=imageBucket(),target=await companyImageKey(company,id);
 if(await bucket.head(target))return true;
 for(const owner of owners){
  const source=await bucket.get(await personalImageKey(owner,id));
  if(source){await bucket.put(target,source.body,{httpMetadata:source.httpMetadata});return true;}
 }
 return false;
}
