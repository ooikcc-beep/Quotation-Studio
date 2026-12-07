'use client';
import {useEffect,useRef,useState} from 'react';

const escapeText=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function plainHtml(text:string){const lines=text.split('\n');return lines.map((line,i)=>(i===0?'<strong>'+escapeText(line)+'</strong>':escapeText(line))).join('<br>')}
function safeHtml(input:string){
 if(typeof document==='undefined')return '';
 const root=new DOMParser().parseFromString(input,'text/html').body;
 const clean=(node:Node):string=>{
  if(node.nodeType===Node.TEXT_NODE)return escapeText(node.textContent||'');
  if(node.nodeType!==Node.ELEMENT_NODE)return '';
  const el=node as HTMLElement,tag=el.tagName.toLowerCase();if(['script','style','iframe','object','svg','math'].includes(tag))return '';
  const body=Array.from(el.childNodes).map(clean).join('');
  if(tag==='br')return '<br>';
  if(tag==='b'||tag==='strong')return '<strong>'+body+'</strong>';
  if(tag==='div'||tag==='p')return '<div>'+body+'</div>';
  if(tag==='span'||tag==='font'){
   const fontSizes:Record<string,number>={'1':10,'2':12,'3':14,'4':16,'5':18,'6':20,'7':24};
   const raw=tag==='font'?(fontSizes[el.getAttribute('size')||'']||'')+'px':el.style.fontSize;
   const match=/^(\d+(?:\.\d+)?)(px|pt)$/.exec(raw);const size=match?Number(match[1]):0;
   return match&&size>=6&&size<=48?'<span style="font-size:'+size+match[2]+'">'+body+'</span>':body;
  }
  return body;
 };
 return Array.from(root.childNodes).map(clean).join('');
}

export function DescriptionEditor({text,html,onChange}:{text:string,html?:string,onChange:(text:string,html:string)=>void}){
 const ref=useRef<HTMLDivElement>(null),last=useRef({text:'',html:''}),selection=useRef<Range|null>(null);
 const [customSize,SetCustomSize]=useState('12'),[formatMessage,SetFormatMessage]=useState('');
 useEffect(()=>{if(!ref.current)return;if(last.current.text===text&&last.current.html===(html||''))return;ref.current.innerHTML=text?safeHtml(html||plainHtml(text)):'';last.current={text,html:html||''}},[text,html]);
 const sync=()=>{if(!ref.current)return;const value=ref.current.innerText.replace(/\r/g,''),formatted=safeHtml(ref.current.innerHTML);last.current={text:value,html:formatted};onChange(value,formatted)};
 const remember=()=>{const sel=window.getSelection();if(sel&&sel.rangeCount&&ref.current?.contains(sel.anchorNode))selection.current=sel.getRangeAt(0).cloneRange()};
 const restore=()=>{ref.current?.focus();if(selection.current){const sel=window.getSelection();sel?.removeAllRanges();sel?.addRange(selection.current)}};
 const command=(name:string,value?:string)=>{restore();document.execCommand(name,false,value);remember();sync()};
 const applySize=()=>{const n=Number(customSize);if(!Number.isFinite(n)||n<6||n>48){SetFormatMessage('Enter a size from 6 to 48.');return}restore();const selected=window.getSelection();if(!selected||selected.isCollapsed){SetFormatMessage('Select the text you want to resize first.');return}document.execCommand('fontSize',false,'7');const range=selected.rangeCount?selected.getRangeAt(0):null;if(!range||!ref.current)return;const fonts=Array.from(ref.current.querySelectorAll('font[size="7"]')).filter(font=>range.intersectsNode(font));for(const font of fonts){const span=document.createElement('span');span.style.fontSize=n+'pt';while(font.firstChild)span.appendChild(font.firstChild);font.replaceWith(span)}remember();sync();SetFormatMessage('Text size applied.')};
 const caps=()=>{restore();const sel=window.getSelection();const selected=sel?.toString();if(!selected){ref.current?.focus();return}document.execCommand('insertText',false,selected.toUpperCase());remember();sync()};
 return <div className="description-format"><div className="format-toolbar" role="toolbar" aria-label="Description formatting"><button type="button" onMouseDown={e=>{remember();e.preventDefault()}} onClick={()=>command('bold')} aria-label="Bold selected text"><strong>B</strong></button><button type="button" onMouseDown={e=>{remember();e.preventDefault()}} onClick={caps} aria-label="Make selected text uppercase">AA</button><span className="format-separator"/><span className="format-label">Text size</span>{[['2','Small'],['3','Normal'],['5','Large']].map(([size,label])=><button type="button" key={size} onMouseDown={e=>{remember();e.preventDefault()}} onClick={()=>command('fontSize',size)} aria-label={label+' text size'}>{label}</button>)}<label className="custom-font-size">Size (pt)<input type="number" min="6" max="48" step="1" value={customSize} onMouseDown={remember} onChange={e=>SetCustomSize(e.target.value)} aria-label="Custom text size in points"/></label><button type="button" onMouseDown={e=>{remember();e.preventDefault()}} onClick={applySize}>Apply size</button></div><div ref={ref} className="description-editor" contentEditable role="textbox" aria-label="Description and specifications" aria-multiline="true" data-placeholder="Type the machine details or any general information..." suppressContentEditableWarning onInput={sync} onKeyUp={remember} onMouseUp={remember} onBlur={remember} onDrop={e=>e.preventDefault()} onPaste={e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));remember();sync()}}/><small className="format-hint" role="status">{formatMessage||'Select text to change its size, make it bold or use capitals.'}</small></div>;
}
function specificationRows(text:string,html?:string){
 let introHtml:string|undefined;
 if(html){
  if(typeof document==='undefined')return null;
  const root=new DOMParser().parseFromString(html,'text/html').body;
  const children=Array.from(root.childNodes);
  const specIndex=children.findIndex(node=>node.nodeType===Node.ELEMENT_NODE&&/^\s*specification\s*(?:\t| {2,})\s*details\s*$/i.test(node.firstChild?.textContent||''));
  if(specIndex<0)return null;
  const block=children[specIndex] as HTMLElement;
  if(Array.from(block.querySelectorAll('*')).some(el=>el.tagName.toLowerCase()!=='br'))return null;
  const intro=document.createElement('div');children.slice(0,specIndex).forEach(node=>intro.appendChild(node.cloneNode(true)));
  introHtml=safeHtml(intro.innerHTML).replace(/(?:(?:<br>\s*)|(?:<div>\s*(?:<br>\s*)*<\/div>\s*))+$/i,'');
 }
 const lines=text.replace(/\r/g,'').split('\n');
 const start=lines.findIndex(line=>/^\s*specification\s*(?:\t| {2,})\s*details\s*$/i.test(line));
 if(start<0)return null;
 const rows:string[][]=[];let end=start+1;
 for(;end<lines.length;end++){
  const line=lines[end],tab=line.indexOf('\t');
  const match=tab>=0?[line.slice(0,tab),line.slice(tab+1)]:line.match(/^(.+?)\s+-\s+(.+)$/)?.slice(1)||line.match(/^(.+?) {2,}(.+)$/)?.slice(1);
  if(!match||!match[0].trim()||!match[1].trim())break;
  rows.push([match[0].trim().replace(/\s+-\s*$/,''),match[1].trim()]);
 }
 if(!rows.length)return null;
 return {intro:lines.slice(0,start).join('\n'),introHtml,rows,after:lines.slice(end).join('\n')};
}
export function hasSpecificationRows(text:string,html?:string){return !!specificationRows(text,html)}
export function FormattedDescription({text,html}:{text:string,html?:string}){const [clean,SetClean]=useState('');useEffect(()=>SetClean(safeHtml(html||plainHtml(text))),[text,html]);const specs=specificationRows(text,html);if(specs){const [first,...rest]=specs.intro.replace(/\n+$/,'').split('\n');return <div className="formatted-description">{specs.introHtml!==undefined?<div className="spec-intro" dangerouslySetInnerHTML={{__html:specs.introHtml}}/>:<div className="spec-intro"><strong>{first}</strong>{rest.length?'\n'+rest.join('\n'):''}</div>}<div className="spec-rows" style={{marginTop:(specs.intro.endsWith('\n')?0.8:0)+'em'}}><div className="spec-row spec-heading"><strong>Specification</strong><strong>Details</strong></div>{specs.rows.map(([label,value],i)=><div className="spec-row" key={i}><span>{label}</span><span>{value}</span></div>)}</div>{specs.after&&<div className="spec-after">{specs.after}</div>}</div>}return clean?<div className="formatted-description" dangerouslySetInnerHTML={{__html:clean}}/>:<div className="formatted-description" style={{whiteSpace:'pre-wrap'}}>{text}</div>}
