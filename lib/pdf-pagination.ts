type Interval={top:number,bottom:number};
type Page={start:number,end:number,topMarginMm:number};

// Find visible content that must remain intact when the captured page is sliced.
export function protectedPdfIntervals(sheet:HTMLElement,canvas:HTMLCanvasElement):Interval[]{
 const root=sheet.getBoundingClientRect(),ratio=canvas.height/root.height;
 const ranges:Interval[]=[];
 const add=(rect:DOMRect)=>{if(rect.height>0&&rect.width>0)ranges.push({top:Math.max(0,(rect.top-root.top)*ratio),bottom:Math.min(canvas.height,(rect.bottom-root.top)*ratio)})};
 const walker=document.createTreeWalker(sheet,NodeFilter.SHOW_TEXT);
 while(walker.nextNode()){
  const node=walker.currentNode, parent=node.parentElement;
  if(!node.textContent?.trim()||!parent||parent.closest('.preview-toolbar,.share-panel')||getComputedStyle(parent).visibility==='hidden')continue;
  // A single text node can cover many visual lines. Measuring the whole node
  // may return one large rectangle, which would prevent any page break inside
  // a long description. Measure individual characters and protect each line.
  const range=document.createRange(), text=node.textContent;
  let line:DOMRect|null=null;
  for(let i=0;i<text.length;i++){
   if(text[i]==='\n'||text[i]==='\r')continue;
   range.setStart(node,i);range.setEnd(node,i+1);
   for(const rect of Array.from(range.getClientRects())){
    if(!rect.width||!rect.height)continue;
    if(!line||Math.abs(line.top-rect.top)>1){if(line)add(line);line=rect}
   }
  }
  if(line)add(line);
 }
 sheet.querySelectorAll<HTMLElement>('.document-footer,.quotation-remark,.summary-columns,.print-machine-image,.header-logo').forEach(el=>add(el.getBoundingClientRect()));
 return ranges.filter(x=>x.bottom>x.top);
}

// Keep page breaks outside text lines and compact groups. Oversized groups are
// split only where no text line or image is cut, so arbitrarily long items work.
export function pdfPages(height:number,width:number,protectedAreas:Interval[]):Page[]{
 const pixelsPerMm=width/210, pages:Page[]=[];
 // Ignore trailing layout padding after the last visible content. Keep at
 // least one complete A4 page so the first page retains its background.
 const lastContent=protectedAreas.reduce((last,a)=>Math.max(last,a.bottom),0);
 if(lastContent>0)height=Math.min(height,lastContent<=297*pixelsPerMm?297*pixelsPerMm:lastContent+4*pixelsPerMm);
 if(height<=299*pixelsPerMm)return [{start:0,end:height,topMarginMm:0}];
 const areas=protectedAreas.filter(a=>a.bottom-a.top<275*pixelsPerMm).sort((a,b)=>a.top-b.top);
 let start=0;
 while(start<height-1){
  const margin=pages.length?12:0, max=Math.min(height,start+(297-margin)*pixelsPerMm);
  if(max>=height-1){pages.push({start,end:height,topMarginMm:margin});break;}
  let end=max;
  for(let i=0;i<areas.length+1;i++){
   const crossing=areas.filter(a=>a.top<end&&a.bottom>end);
   if(!crossing.length)break;
   const next=Math.min(...crossing.map(a=>a.top));
   if(next<=start+4*pixelsPerMm)break;
   end=next;
  }
  if(end<=start+1)end=max;
  pages.push({start,end,topMarginMm:margin});start=end;
 }
 return pages;
}
