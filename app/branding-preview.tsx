'use client';
import { useEffect,useRef,useState } from 'react';
import { QuotationDocument, type QuotationBrand, type QuotationDocumentQuote } from './quotation-document';

const sample:QuotationDocumentQuote={id:'sample',number:'QT-000001',date:'01-01-2026',name:'',company:'Customer name',address:'Customer address',preparedBy:'Your name',items:[{description:'Machine description\nSpecifications appear here',qty:1,price:1000}],sst:0,terms:'',paymentTerm:'CASH',validity:'14 days'};
export function BrandingPreview({profile,logoSize=100,logoSource}:{profile:QuotationBrand,logoSize?:number,logoSource?:string}) {
 const frame=useRef<HTMLDivElement>(null),[scale,setScale]=useState(0);
 useEffect(()=>{const node=frame.current;if(!node)return;const update=()=>setScale(node.clientWidth/(210*96/25.4));update();const observer=new ResizeObserver(update);observer.observe(node);return()=>observer.disconnect()},[]);
 const background=profile.letterheadId?'/api/company/letterhead?id='+encodeURIComponent(profile.letterheadId):profile.id==='twister'?'/twister-background.png':null;
 return <section className="branding-preview-card" aria-label="Live letterhead preview">
  <div className="branding-preview-heading"><div><h2>Live preview</h2><p>Shows the same A4 layout used for quotations and PDFs.</p></div><span>Sample quotation</span></div>
  <div className="branding-paper-wrap"><div ref={frame} className="branding-a4-frame"><div className="print-sheet preview-mode branding-a4-sheet" style={{transform:`scale(${scale})`}}>
   {background&&<img className="letterhead" src={background} alt=""/>}
   <QuotationDocument q={sample} companyProfile={profile} quotationLogoSize={logoSize} logoSource={logoSource}/>
  </div></div></div>
 </section>;
}
