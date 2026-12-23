export function searchPdfText(pages,query) {
  if (!pages || !query) return [];
  const matches = [];
  // Match on the original UTF-16 string. Lowercasing can expand characters
  // such as İ, shifting every highlight that follows. Look ahead for overlaps.
  const escaped=query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const pattern=new RegExp('(?=('+escaped+'))','giu');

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

    let first = 0;
    for(const match of fullText.matchAll(pattern)){
      const pos=match.index;
      // Find which items this match spans
      const matchEnd = pos + match[1].length;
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
