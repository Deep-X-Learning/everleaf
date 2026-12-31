import {workspaceFetch} from './workspace-request.js?v=1';
const sourceLocation=/^(.+?\.(?:tex|ltx|sty|cls|bib|bbl|bst|tikz)):(\d+):/i;

// latexmk -cd reports relative paths from the main file's directory.
// Resolve only to known project files, including parent-relative inputs.
export function resolveLogPath(raw,main,known){
  const absolute=raw.startsWith('/workspace/');
  if(!absolute&&raw.startsWith('/'))return null;
  const file=absolute?raw.slice('/workspace/'.length):raw;
  const parts=absolute?[]:(main?.split('/').slice(0,-1)??[]);
  for(const part of file.split('/')){
    if(part==='..'){
      if(!parts.length)return null;
      parts.pop();
    }else if(part&&part!=='.')parts.push(part);
  }
  const relative=parts.join('/');
  const has=path=>Array.isArray(known)?known.includes(path):known?.has(path);
  if(has(relative))return relative;
  return !absolute&&has(raw)?raw:null;
}

function severity(message,location){
  return /^(Overfull|Underfull)|^(?:LaTeX|Package|Class).* Info:/.test(message)?'info':
    /^(?:LaTeX|Package|Class|pdfTeX|LuaTeX|XeTeX|Font|Module).*Warning:|^Warning[: ]|^BibTeX:|^Warning--/i.test(message)?'warning':
    location||/^!|^.*(?:LaTeX|Package .+) Error:|^Compilation failed|^Internal error|^fatal|^I couldn't open database file/i.test(message)?'error':null;
}

export function messages(lines,main,files){
  const latest=lines.reduce((start,s,i)=>/^This is (pdfTeX|Lua|XeTeX)/.test(s)?i:start,0);
  const found=new Map(), known=new Set(files);
  for(let i=0;i<lines.length;i++){
    let text=lines[i].trim();
    const location=text.match(sourceLocation);
    // A file-line prefix can also introduce a warning or box diagnostic.
    const message=location?text.slice(location[0].length).trimStart():text;
    const bib=/^Warning--|^BibTeX:|^I couldn't open database file/.test(message);
    if(i<latest&&!bib)continue;
    const kind=severity(message,location);
    if(!kind)continue;
    const start=i;
    if(kind==='warning'){
      text=text.replace(/^Warning--/,'BibTeX: ');
      while(i-start<12&&lines[i+1]&&!/[.]$/.test(text)&&!bib){
        const next=lines[i+1];
        if(sourceLocation.test(next.trim())||severity(next.trim()))break;
        if(/^\([\w.-]+\)\s+/.test(next))text+=' '+next.replace(/^\([\w.-]+\)\s+/,'');
        else if(lines[i].length>=79&&next.trim()&&!/^(?:!|Package |LaTeX |Warning|Overfull|Underfull)/.test(next))text+=next;
        else break;
        i++;
      }
    }
    const file=location?resolveLogPath(location[1],main,known):main;
    const line=Number(location?.[2]||text.match(/(?:on (?:input )?line|at lines?)\s+(\d+)/i)?.[1]);
    found.set(text,{text,kind,file:line&&known.has(file)?file:null,line,detail:lines.slice(start,i+(kind==='error'?5:1))});
  }
  const order={error:0,warning:1,info:2};
  return [...found.values()].sort((a,b)=>order[a.kind]-order[b.kind]);
}

export function artifacts(tree,pdf,main){
  const encoded=pdf?.match(/^\/api\/projects\/[^/]+\/output\/([^?#]+)/)?.[1];
  const base=(encoded?decodeURIComponent(encoded):main||'').replace(/\.(pdf|tex)$/i,'');
  const dir=base.slice(0,base.lastIndexOf('/')+1),name=base.slice(dir.length);
  const useWork=dir==='build/tinyleaf/'||dir==='build/draft-body/';
  const entries=new Map();
  function scan(nodes){
    for(const {path,children} of nodes){
      if(children){scan(children);continue}
      const local=path.slice(dir.length);
      if(!path.startsWith(dir))continue;
      const leaf=useWork?local.replace(/^work\//,''):local;
      if(leaf.includes('/')||leaf.includes('\\'))continue;
      if((leaf.startsWith(name+'.')&&/^(aux|bbl|blg|bcf|chktex|log|out|pdfxref|stderr|stdout|synctex\.gz|toc|lof|lot|run\.xml|fls|fdb_latexmk|nav|snm|vrb)$/.test(leaf.slice(name.length+1)))||leaf==='comment.cut'){
        if(!entries.has(leaf)||local.startsWith('work/'))entries.set(leaf,path);
      }
    }
  }
  scan(tree);
  return [...entries].map(([leaf,path])=>[leaf==='comment.cut'?leaf:'output'+leaf.slice(name.length),path]);
}

// Stored ZIP records keep binary files (including compressed SyncTeX) intact.
export function outputZip(files){
  const chunks=[],directory=[],encoder=new TextEncoder();
  let offset=0,size=0;
  const table=Uint32Array.from({length:256},(_,c)=>{
    for(let n=0;n<8;n++)c=(c>>>1)^((c&1)?0xedb88320:0);
    return c;
  });
  for(const [filename,data] of files){
    const name=encoder.encode(filename);
    let crc=-1;
    for(const byte of data)crc=(crc>>>8)^table[(crc^byte)&255];
    const local=new DataView(new ArrayBuffer(30)),central=new DataView(new ArrayBuffer(46));
    local.setUint32(0,0x04034b50,true);local.setUint16(4,20,true);local.setUint16(6,2048,true);
    local.setUint16(12,33,true);local.setUint32(14,~crc,true);
    local.setUint32(18,data.length,true);local.setUint32(22,data.length,true);local.setUint16(26,name.length,true);
    central.setUint32(0,0x02014b50,true);central.setUint16(4,20,true);
    new Uint8Array(central.buffer,6).set(new Uint8Array(local.buffer,4));
    central.setUint32(42,offset,true);
    chunks.push(local,name,data);directory.push(central,name);
    offset+=30+name.length+data.length;size+=46+name.length;
  }
  const end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);
  for(const pos of [8,10])end.setUint16(pos,files.length,true);
  end.setUint32(12,size,true);end.setUint32(16,offset,true);
  return new Blob([...chunks,...directory,end],{type:'application/zip'});
}

function element(parent,tag,cls,text){
  const el=document.createElement(tag);el.className=cls;
  if(text)el.textContent=text;
  parent.append(el);return el;
}

export function renderMessages(parent,items,lines,{tr,jump,ask,buildLogLineHTML,compiling}){
  const fragment=document.createDocumentFragment();
  const card=(kind,text)=>{
    const block=element(fragment,'details','issue '+kind);
    const summary=element(block,'summary','');
    const heading=element(summary,'span','issue-title',text);
    return {block,summary,heading};
  };
  if(items.length>100){
    const {block}=card('limit',tr(items.length+' log messages total. Showing the first 100','共 '+items.length+' 条日志，显示前 100 条'));
    element(block,'div','',tr('See Raw logs for the complete output.','完整输出请查看原始日志。'));
  }
  items.slice(0,100).forEach(({text,kind,file,line,detail},index)=>{
    const {block,summary,heading}=card(kind,text);
    block.open=index===0;
    function action(cls,title,run){
      const btn=element(summary,'button',cls);
      btn.title=title;btn.setAttribute('aria-label',title);
      btn.onclick=e=>{e.preventDefault();run()};
    }
    if(file){
      element(heading,'small','','./'+file+', '+line);
      action('jump-log',tr('Go to source','定位到源码'),()=>jump(file,line));
    }
    if(ask)action('ask-log',tr('Explain with AI','用 AI 解释'),()=>ask(text));
    element(block,'div','').innerHTML=detail.map(buildLogLineHTML).join('\n');
  });
  if(!items.length)element(fragment,'p','',compiling?tr('Compiling…','正在编译…'):!lines.length?tr('Recompile to see logs.','重新编译后可查看日志。'):tr('No matching messages.','没有匹配的日志。'));
  parent.replaceChildren(fragment);
}

export function fillOutputs(panel,entries,project,tr,toast,signal){
  const download=async list=>{
    try{
      const parts=[];
      let size=0;
      for(const [name,path] of list){
        const response=await workspaceFetch('/api/projects/'+encodeURIComponent(project)+'/output/'+path.split('/').map(encodeURIComponent).join('/'),{cache:'no-store',signal});
        if(!response.ok||response.redirected)throw Error();
        const data=new Uint8Array(await response.arrayBuffer());
        size+=data.length;
        if(size>256*1024*1024)return toast(tr('Download large files individually.','文件过大，请分别下载。'),'warn');
        parts.push([name,data]);
      }
      if(signal?.aborted)return;
      const a=document.createElement('a');
      a.download=list.length===1?list[0][0]:'output.zip';
      a.href=URL.createObjectURL(list.length===1?new Blob([parts[0][1]]):outputZip(parts));
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    }catch{if(!signal?.aborted)toast(tr('Download failed. Recompile and try again.','下载失败，请重新编译后再试。'),'warn')}
  };
  outputMenu(panel,entries,tr,download);
}

export function outputMenu(panel,entries,tr,download){
  const priority=name=>name.endsWith('.bbl')?0:name==='comment.cut'?2:1;
  entries=[...entries].sort(([a],[b])=>priority(a)-priority(b)||a.localeCompare(b));
  panel.replaceChildren();
  element(panel,'span','desk-text',tr('Download other output files','下载其他输出文件'));
  function option(label,list){
    const b=element(panel,'button','desk-action menu-item',label);
    b.onclick=()=>download(list);
  }
  for(const entry of entries){
    option(entry[0],[entry]);
    if(entry[0].endsWith('.bbl')&&entries.length>1)element(panel,'hr','menu-rule');
  }
  if(entries.length>1)option(tr('Download all','全部下载')+' ('+entries.length+')',entries);
  if(!entries.length)element(panel,'span','desk-text',tr('No output files','暂无输出文件'));
}
