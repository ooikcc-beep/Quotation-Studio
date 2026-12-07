import {protectedPdfIntervals} from './pdf-pagination';
import {planQuotationPages} from './quotation-page-plan.mjs';

// Render each A4 sheet once, so the preview, PDF and printer use identical pages.
export async function renderQuotationPages(sheet: HTMLElement): Promise<string[]> {
  await document.fonts.ready;
  await Promise.all(Array.from(sheet.querySelectorAll('img')).map(img => img.decode().catch(() => undefined)));
  const {default: html2canvas} = await import('html2canvas');
  const footer = sheet.querySelector<HTMLElement>('.quotation-footer-block');
  const content = sheet.querySelector<HTMLElement>('.print-content');
  if (!footer || !content) throw new Error('Quotation content is unavailable.');
  const root = sheet.getBoundingClientRect();
  const footerRect = footer.getBoundingClientRect();
  const body = await html2canvas(sheet, {
    scale: 2, backgroundColor: null, useCORS: true,
    onclone: doc => {
      doc.querySelectorAll<HTMLElement>('.preview-toolbar,.share-panel,.rendered-quotation-pages,.letterhead,.quotation-footer-block').forEach(el => {el.style.visibility = 'hidden'});
      const el = doc.querySelector<HTMLElement>('.print-sheet');
      if (el) {el.style.margin = '0'; el.style.boxShadow = 'none'; el.style.background = 'transparent';}
      const content = doc.querySelector<HTMLElement>('.print-content');
      if (content) content.style.visibility = 'visible';
    }
  });
  const footerImage = await html2canvas(footer, {scale: 2, backgroundColor: null, useCORS: true,
    onclone: doc => {const end = doc.querySelector<HTMLElement>('.quotation-footer-block'); if (end) end.style.visibility = 'visible';}
  });
  const ratio = body.width / root.width;
  // On mobile the controls occupy space above the page. Exclude that space
  // from the document image so it has the same A4 margins on every device.
  const bodyOrigin = Math.max(0, (content.getBoundingClientRect().top - root.top) * ratio);
  const footerStart = Math.max(0, (footerRect.top - root.top) * ratio - bodyOrigin);
  const ranges = protectedPdfIntervals(sheet, body)
    .map(r => ({top:r.top - bodyOrigin, bottom:r.bottom - bodyOrigin}))
    .filter(r => r.top >= 0 && r.top < footerStart && r.bottom <= footerStart);
  const bodyEnd = Math.min(footerStart, Math.max(0, ...ranges.map(r => r.bottom)) + body.width * 4 / 210);
  const plan = planQuotationPages({width: body.width, bodyEnd, footerHeight: footerImage.height, protectedRanges: ranges});
  const background = sheet.querySelector<HTMLImageElement>('img.letterhead');
  const height = Math.round(body.width * 297 / 210);
  return plan.map(p => {
    const page = document.createElement('canvas'); page.width = body.width; page.height = height;
    const ctx = page.getContext('2d'); if (!ctx) throw new Error('Could not render quotation page.');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, page.width, page.height);
    if (background?.complete && background.naturalWidth) ctx.drawImage(background, 0, 0, page.width, page.height);
    const top = Math.round(p.start + bodyOrigin), length = Math.max(0, Math.round(p.end) - Math.round(p.start));
    if (length) ctx.drawImage(body, 0, top, body.width, length, 0, Math.round(p.topMargin), page.width, length);
    if (p.footerTop !== null) ctx.drawImage(footerImage, Math.round((footerRect.left - root.left) * ratio), Math.round(p.footerTop));
    return page.toDataURL('image/png');
  });
}
