// Keep user-supplied expressions off the editor thread. Return ranges, never HTML.
self.onmessage=({data:{files,source,flags}})=>{
 const re=new RegExp(source,flags),results=Object.create(null);
 let total=0;
 for(const [path,text] of files){
  let line=0;
  for(const value of text.split(/\r?\n/)){
   line++;
   const ranges=[];
   let offset=0;
   for(const match of value.matchAll(re)){
    if(!match[0])continue;
    if(!ranges.length)offset=Math.max(0,match.index-50);
    const start=match.index-offset;
    if(start>=300)break;
    ranges.push([start,Math.min(300,start+match[0].length)]);
   }
   if(!ranges.length)continue;
   (results[path]??=[]).push({line,text:value.slice(offset,offset+300),ranges,offset});
   if(++total===500){postMessage({results,total,truncated:true});return}
  }
 }
 postMessage({results,total});
};
