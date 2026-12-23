// Keep user-supplied expressions off the editor thread. Return ranges, never HTML.
self.onmessage=({data:{files,source,flags}})=>{
 const re=new RegExp(source,flags),results=Object.create(null);
 let total=0;
 for(const [path,text] of files){
  let line=0;
  for(const value of text.split(/\r\n?|\n/)){
   line++;
   let row,previousEnd=0;
   for(const match of value.matchAll(re)){
    if(!match[0])continue;
    // Keep distant hits on the same line reachable. Never start a second
    // snippet inside a previous match, even when its preview was clipped.
    if(!row||match.index>=row.offset+row.text.length){
     if(total===500){postMessage({results,total,truncated:true});return}
     let offset=Math.max(previousEnd,match.index-50);
     if(offset>previousEnd&&/[\uDC00-\uDFFF]/.test(value[offset]))offset--;
     let limit=offset+300;
     if(limit<value.length&&/[\uDC00-\uDFFF]/.test(value[limit]))limit--;
     row={line,text:value.slice(offset,limit),ranges:[],offset};
     (results[path]??=[]).push(row);
     total++;
    }
    const start=match.index-row.offset,end=start+match[0].length;
    // The preview is bounded, but the click must select and validate the full hit.
    row.ranges.push(end>row.text.length?[start,row.text.length,match[0]]:[start,end]);
    previousEnd=match.index+match[0].length;
   }
  }
 }
 postMessage({results,total});
};
