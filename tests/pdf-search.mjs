import assert from 'node:assert/strict';
import {searchPdfText} from '../payload/fast/tinyleaf/static/js/pdf-search.js';
const search=(query,...items)=>searchPdfText([{pageNum:1,items:items.map(str=>({str}))}],query);
const [m]=search('HELLO','İ😀he','llo');
assert.equal(m.pos,3);
assert.deepEqual(m.spannedItems.map(i=>[i.itemIdx,i.charStart,i.charEnd]),[[0,3,5],[1,0,3]]);
assert.deepEqual(search('aa','aAa').map(m=>m.pos),[0,1]);
assert.deepEqual(search('😀😀','😀😀😀').map(m=>m.pos),[0,2]);
assert.equal(search('.*[a]','xx.*[a]').length,1);
assert.equal(search('','aaa').length,0);
console.log('PASS PDF search uses original offsets for Unicode, overlapping and cross-item matches');
assert.equal(search('i','İstanbul')[0].spannedItems[0].charEnd,1);
assert.equal(search('i\u0307ndex','İNDEX')[0].spannedItems[0].charEnd,5);
assert.equal(search('a'.repeat(16000),'abc').length,0);
// Composition and expansion can cancel out in the total page length.
for (const [query, chunks, ranges] of [
  ['office', ['xxoﬃ', 'ce'], [[0,2,4],[1,0,2]]],
  ['CAFÉ', ['cafE','\u0301 noir'], [[0,0,4],[1,0,1]]],
  ['cafe\u0301', ['x café'], [[0,2,6]]],
  ['a', ['ﬁaé','\u0301'], [[0,1,2]]],
  ['a', ['ﬁae','\u0301'], [[0,1,2]]],
  ['f', ['ﬀ'], [[0,0,1]]],
  ['A B', ['A\u00a0B'], [[0,0,3]]],
]) {
  const hits = search(query, ...chunks);
  assert.equal(hits.length, 1, query);
  assert.deepEqual(hits[0].spannedItems.map(s => [s.itemIdx,s.charStart,s.charEnd]), ranges);
}
assert.equal(search('x2','x²').length,0);
