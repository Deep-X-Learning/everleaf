// Fold typographic ligatures and spacing without equating mathematical
// characters such as x² and x2. Compose after joining PDF text runs.
const expand = text => text.replace(/[\uFB00-\uFB06\u00A0\u202F]/gu, ch => ch.normalize('NFKC'));
// Fold both lowercase sigmas alike, even at word boundaries. A soft
// hyphen has no searchable width, but still occupies a PDF.js offset.
const fold = text => expand(text.normalize('NFC')).toLowerCase().replace(/ς/g,'σ').replace(/\u00ad/g,'');
const segmenter = Intl.Segmenter && new Intl.Segmenter();

export function searchPdfText(pages,query) {
  if (!pages || !query) return [];
  const matches = [];
  const needle=fold(query);
  if(!needle)return [];

  for (const page of pages) {
    // Build a concatenated text for the page so we can find matches
    // that span across text items. Track item boundaries.
    const items = [], itemBounds = [];
    let fullText = "", lineEnd = false, inserted = 0;
    // PDF.js can put hasEOL on the last glyph or a separate empty item.
    // Reconstruct a space between wrapped words, never a highlight for it.
    for (const item of page.items) {
      if (typeof item.str !== 'string' || !item.str) {
        if (item.hasEOL) lineEnd = true;
        continue;
      }
      const previous = items[items.length-1]?.str;
      if (lineEnd && previous && !/[\s\-\u2010\u00ad]$/u.test(previous) && !/^\s/u.test(item.str) &&
          !(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]$/u.test(previous) &&
            /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(item.str))) {
        fullText += ' ';
        inserted++;
      }
      const start = fullText.length;
      fullText += item.str;
      itemBounds.push({ start, end: fullText.length, itemIdx: items.length, inserted });
      items.push(item);
      lineEnd = item.hasEOL;
    }

    const folded=fold(fullText);
    if(!folded.includes(needle))continue;
    // Combined marks can shrink a run while a ligature expands another.
    // Map both ends even when the overall length happens to be unchanged.
    let starts,ends;
    if(folded.length!==fullText.length || fullText!==fullText.normalize('NFC') || /[\uFB00-\uFB06\u00ad]/u.test(fullText)){
      starts=new Uint32Array(folded.length);
      ends=new Uint32Array(folded.length);
      let index=0;
      const runs=segmenter ? segmenter.segment(fullText) : fullText.matchAll(/.\p{M}*/gsu);
      for(const run of runs){
        const segment=run.segment??run[0];
        const next=index+fold(segment).length;
        starts.fill(run.index,index,next);
        ends.fill(run.index+segment.length,index,next);
        index=next;
      }
    }
    let lastStart,lastEnd;
    let first = 0;
    for(let hit=folded.indexOf(needle);hit>=0;hit=folded.indexOf(needle,hit+1)){
      const pos=starts?starts[hit]:hit;
      const matchEnd=ends?ends[hit+needle.length-1]:hit+needle.length;
      if(pos===lastStart && matchEnd===lastEnd)continue;
      lastStart=pos;
      lastEnd=matchEnd;
      const spannedItems = [];
      while (first < itemBounds.length && itemBounds[first].end <= pos) first++;
      for (let i = first; i < itemBounds.length; i++) {
        const bound = itemBounds[i];
        if (bound.start >= matchEnd) break;
        if (/^\u00ad+$/.test(items[bound.itemIdx].str)) continue;
        spannedItems.push({
          item: items[bound.itemIdx],
          itemIdx: bound.itemIdx,
          // Character range within this item that is part of the match
          charStart: Math.max(0, pos - bound.start),
          charEnd: Math.min(bound.end - bound.start, matchEnd - bound.start),
        });
      }
      if (spannedItems.length) matches.push({ pageNum: page.pageNum, pos: pos-itemBounds[first].inserted, spannedItems });
    }
  }
  return matches;
}
