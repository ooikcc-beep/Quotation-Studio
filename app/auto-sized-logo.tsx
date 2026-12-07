'use client';
import { useEffect,useState } from 'react';

// Fit the visible artwork, rather than empty white or transparent borders,
// without changing the image stored by the company.
export function AutoSizedLogo({src,alt,className,style}:{src:string,alt:string,className?:string,style?:React.CSSProperties}) {
 const [displaySrc,setDisplaySrc]=useState(src);
 useEffect(()=>{
  let cancelled=false;
  setDisplaySrc(src);
  const image=new Image();
  image.onload=()=>{
   try{
    const scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight));
    const width=Math.max(1,Math.round(image.naturalWidth*scale)),height=Math.max(1,Math.round(image.naturalHeight*scale));
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return;
    ctx.drawImage(image,0,0,width,height);
    const pixels=ctx.getImageData(0,0,width,height).data;
    const corners=[0,(width-1)*4,(height-1)*width*4,(width*height-1)*4];
    const transparent=corners.filter(i=>pixels[i+3]<20).length>=3;
    const white=!transparent&&corners.filter(i=>pixels[i+3]<20||(pixels[i]>245&&pixels[i+1]>245&&pixels[i+2]>245)).length>=3;
    if(!transparent&&!white)return;
    let left=width,top=height,right=-1,bottom=-1;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
     const i=(y*width+x)*4;
     const visible=pixels[i+3]>=20&&(!white||pixels[i]<245||pixels[i+1]<245||pixels[i+2]<245);
     if(visible){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
    }
    if(right<left||bottom<top)return;
    const pad=Math.max(1,Math.round(Math.max(right-left,bottom-top)*.02));
    left=Math.max(0,left-pad);top=Math.max(0,top-pad);right=Math.min(width-1,right+pad);bottom=Math.min(height-1,bottom+pad);
    if(left===0&&top===0&&right===width-1&&bottom===height-1)return;
    const result=document.createElement('canvas');result.width=right-left+1;result.height=bottom-top+1;
    const output=result.getContext('2d');if(!output)return;
    output.drawImage(canvas,left,top,result.width,result.height,0,0,result.width,result.height);
    if(!cancelled)setDisplaySrc(result.toDataURL('image/png'));
   }catch{/* Keep the original image if it cannot be processed. */}
  };
  image.src=src;
  return ()=>{cancelled=true;image.onload=null;};
 },[src]);
 return <img src={displaySrc} alt={alt} className={className} style={style}/>;
}
