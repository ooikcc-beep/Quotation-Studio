// Page coordinates are in the same units as the rendered quotation.
// The body includes the summary; the company footer stays on the last page.
/** @param {{width:number, bodyEnd:number, footerHeight:number, protectedRanges?:Array<{top:number,bottom:number}>}} input */
export function planQuotationPages({width, bodyEnd, footerHeight, protectedRanges = []}) {
  if (!(width > 0) || !(bodyEnd >= 0) || !(footerHeight > 0)) throw new Error('Invalid quotation dimensions');
  const mm = width / 210;
  const pageHeight = 297 * mm;
  const top = 12 * mm;
  const bottom = 12 * mm;
  const gap = 4 * mm;
  const usable = pageHeight - top - bottom;
  if (footerHeight > usable) throw new Error('The quotation footer is too tall for one page');
  const ranges = protectedRanges.filter(r => r.bottom > r.top).sort((a, b) => a.top - b.top);
  const pages = [];
  let start = 0;
  // Reserve space for the footer only on the last page. Every earlier break
  // must be outside visible text and images.
  while (true) {
    const margin = pages.length ? top : 0;
    const capacity = pageHeight - margin - bottom;
    if (bodyEnd - start + gap + footerHeight <= capacity) {
      pages.push({start, end: bodyEnd, topMargin: margin, footerTop: pageHeight - bottom - footerHeight});
      return pages;
    }
    let end = Math.min(bodyEnd, start + capacity);
    for (;;) {
      const crossing = ranges.filter(r => r.top < end && r.bottom > end);
      if (!crossing.length) break;
      const next = Math.min(...crossing.map(r => r.top));
      if (next <= start) throw new Error('A quotation element is too tall to fit on a page');
      end = next;
    }
    if (end <= start) throw new Error('Could not determine a safe page break');
    pages.push({start, end, topMargin: margin, footerTop: null});
    start = end;
  }
}
