import { getQuotationUser } from '../../../../lib/access';
import { reserveQuotation } from '../../../../lib/quotation-number';
import { NextResponse } from 'next/server';
export async function POST(req:Request){
 const user=await getQuotationUser();if(!user)return NextResponse.json({error:'Please sign in'},{status:401});
 let data:unknown;try{data=await req.json()}catch{return NextResponse.json({error:'Invalid request'},{status:400})}
 const id=(data as {id?:unknown}|null)?.id;if(typeof id!=='string'||id.length<1||id.length>100)return NextResponse.json({error:'Invalid quotation ID'},{status:400});
 try{const number=await reserveQuotation(id,user.userId);return NextResponse.json({number,preparedBy:user.displayName})}catch(e){if(e instanceof Error&&e.message==='Forbidden')return NextResponse.json({error:'Forbidden'},{status:403});throw e;}
}
