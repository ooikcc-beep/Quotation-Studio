import test from 'node:test';
import assert from 'node:assert/strict';
import {planQuotationPages} from '../lib/quotation-page-plan.mjs';

test('short quotations keep their footer at the bottom of one A4 page', () => {
  const pages = planQuotationPages({width:210, bodyEnd:100, footerHeight:45});
  assert.deepEqual(pages, [{start:0,end:100,topMargin:0,footerTop:240}]);
});

test('long quotations preserve protected lines and place footer on the last page', () => {
  const pages = planQuotationPages({width:210,bodyEnd:440,footerHeight:45,protectedRanges:[{top:280,bottom:290}]});
  assert.equal(pages.length, 2);
  assert.equal(pages[0].end, 280);
  assert.equal(pages[1].start, 280);
  assert.equal(pages[0].footerTop, null);
  assert.equal(pages[1].footerTop, 240);
  assert.ok(pages[1].topMargin + pages[1].end - pages[1].start + 4 <= pages[1].footerTop);
});

test('rejects an oversized footer rather than silently cutting it', () => {
  assert.throws(() => planQuotationPages({width:210,bodyEnd:10,footerHeight:280}), /too tall/);
});
