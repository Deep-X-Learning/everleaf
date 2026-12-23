export function searchPdfText(pages,query) {
  if (!pages || !query) return [];
  const matches = [];
  const needle=query.toLowerCase();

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

    const folded=fullText.toLowerCase();
    // Case conversion can expand one character (İ → i plus combining dot).
    // Only allocate a map for affected pages. Both halves of an expansion
    // highlight the same original character, including across item boundaries.
    let starts,ends;
    if(folded.length!==fullText.length){
      starts=new Uint32Array(folded.length);
      ends=new Uint32Array(folded.length);
      let source=0,index=0;
      for(const ch of fullText){
        const next=index+ch.toLowerCase().length;
        starts.fill(source,index,next);
        source+=ch.length;
        ends.fill(source,index,next);
        index=next;
      }
    }
    let first = 0;
    for(let hit=folded.indexOf(needle);hit>=0;hit=folded.indexOf(needle,hit+1)){
      const pos=starts?starts[hit]:hit;
      const matchEnd=ends?ends[hit+needle.length-1]:hit+needle.length;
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
