// Fold typographic ligatures and spacing without equating mathematical
// characters such as x² and x2. Compose after joining PDF text runs.
const expand = text => text.replace(/[\uFB00-\uFB06\u00A0\u202F]/gu, ch => ch.normalize('NFKC'));
const fold = text => expand(text.normalize('NFC')).toLowerCase();
const segmenter = Intl.Segmenter && new Intl.Segmenter();

export function searchPdfText(pages,query) {
  if (!pages || !query) return [];
  const matches = [];
  const needle=fold(query);

  for (const page of pages) {
    // Build a concatenated text for the page so we can find matches
    // that span across text items. Track item boundaries.
    const items = page.items.filter((it) => it.str.length > 0);
    let fullText = "";
    const itemBounds = []; // {start, end, itemIdx}
    for (let idx = 0; idx < items.length; idx++) {
      const start = fullText.length;
      fullText += items[idx].str;
      itemBounds.push({ start, end: fullText.length, itemIdx: idx });
    }

    const folded=fold(fullText);
    if(!folded.includes(needle))continue;
    // Combined marks can shrink a run while a ligature expands another.
    // Map both ends even when the overall length happens to be unchanged.
    let starts,ends;
    if(folded.length!==fullText.length || fullText!==fullText.normalize('NFC') || /[\uFB00-\uFB06]/u.test(fullText)){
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
        spannedItems.push({
          item: items[bound.itemIdx],
          itemIdx: bound.itemIdx,
          // Character range within this item that is part of the match
          charStart: Math.max(0, pos - bound.start),
          charEnd: Math.min(bound.end - bound.start, matchEnd - bound.start),
        });
      }
      matches.push({ pageNum: page.pageNum, pos, spannedItems });
    }
  }
  return matches;
}
