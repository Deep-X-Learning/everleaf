import {workspaceFetch} from './workspace-request.js?v=1';
// Read the server's own ZIP_DEFLATED source export. Never extract to disk.
export async function snapshot(project,main,signal,tr){
 const res=await workspaceFetch('/api/projects/'+encodeURIComponent(project)+'/export',{signal,cache:'no-store',redirect:'error'});
 if(!res.ok)throw Error(tr('Could not export this project.','无法导出此项目。'));
 const data=await res.arrayBuffer(), view=new DataView(data), utf8=new TextDecoder('utf-8',{fatal:true});
 const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
 const end=data.byteLength-22;
 if(end<0||u32(end)!==0x06054b50)throw Error(tr('Unsupported project archive.','项目压缩包格式不支持。'));
 const files=[], seen=new Set();
 let skipped=0,offset=u32(end+16);
 for(let n=u16(end+10);n;n--){
  if(u32(offset)!==0x02014b50)throw Error('Invalid ZIP');
  const method=u16(offset+10),size=u32(offset+24),length=u32(offset+20),at=u32(offset+42);
  const path=utf8.decode(new Uint8Array(data,offset+46,u16(offset+28)));
  offset+=46+u16(offset+28)+u16(offset+30)+u16(offset+32);
  if(path.split('/').some(p=>!p||p.startsWith('.')||/^(build|node_modules|__pycache__|dist|venv|out)$/i.test(p))||
    /[\\\x00-\x1f]|(?:^|\/)(?:credentials?|secrets?|passwords?|tokens?|id_rsa)(?:[._-]|$)/i.test(path)||
    !/\.(tex|ltx|bib|bst|sty|cls|clo|dtx|ins|def|cfg|bbx|cbx|lbx|tikz|pgf|pdf|png|jpe?g|svg|eps|ps|webp|gif|otf|ttf|woff2?|md|txt|csv|tsv|dat|lua|py|r|m|json|yaml|yml)$/i.test(path)||
    path===main?.replace(/\.tex$/i,'.pdf')||seen.has(path)){skipped++;continue}
  seen.add(path);
  if(size>50*1024*1024||method!==8)throw Error(tr('Unsupported or over 50 MiB: ','不支持或超过 50 MiB 的文件：')+path);
  const start=at+30+u16(at+26)+u16(at+28);
  const read=async()=>{
   const stream=new Blob([data.slice(start,start+length)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
   const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
   if(bytes.length!==size)throw Error('Invalid ZIP size');
   return bytes;
  };
  files.push({path,size,read});
 }
 return {files,skipped};
}
export async function asBase64(file){
 const bytes=await file.read();
 let value='';
 for(let i=0;i<bytes.length;i+=16384)value+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return btoa(value);
}
