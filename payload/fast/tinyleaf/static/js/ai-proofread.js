// Tab memory only. No editor text goes to a remote service before opt-in.
let project,request;
const cache=new Map();
export const activeFor=name=>!!request&&name===project;
export function configureProofreading(name,send){
 project=name;request=send;cache.clear();
 document.dispatchEvent(new Event('proofread-settings'));
}
const hidden=/\\begin\{(verbatim\*?|lstlisting|minted|equation\*?|align\*?|aligned|gather\*?|multline\*?|tikzpicture|displaymath|math|comment|tabular\*?|array|algorithm\*?|figure\*?|table\*?)\}[\s\S]*?(?:\\end\{\1\}|$)|\\verb\*?([^\s])[^\n]*?\2|\\\([\s\S]*?(?:\\\)|$)|\\\[[\s\S]*?(?:\\\]|$)|\$\$[\s\S]*?(?:\$\$|$)|\$(?:\\.|[^$\\])*?(?:\$|$)|%[^\n]*|\\(?:[A-Za-z@]+\*?|.)(?:[ \t]*(?:\[[^\]\n]*\]|\{(?:[^{}]|\{[^{}]*\})*\}))*|https?:\/\/[^\s]+|[\w.+-]+@[\w.-]+\.[a-z]+/gi;

export function paragraph(source,cursor){
 // Determine protected spans before choosing the paragraph, including environments
 // that start on earlier lines. Never put the original TeX in the message.
 const masked=source.replace(hidden,s=>s.replace(/[^\n]/g,'\x01'));
 if(masked[cursor]==='\n'&&masked[cursor-1]==='\n')return null;
 const left=masked.slice(0,cursor).split(/\n[ \t]*\n/).at(-1);
 const right=masked.slice(cursor).split(/\n[ \t]*\n/,1)[0];
 let start=cursor-left.length, end=cursor+right.length;
 if(end-start>3200){
  start=Math.max(start,cursor-1600);end=Math.min(end,cursor+1600);
  if(start>0){const space=masked.slice(start,cursor).search(/\s/);if(space>=0)start+=space+1}
 }
 const block=masked.slice(start,end);
 const pieces=[];
 for(const match of block.matchAll(/[^\x01{}$\\%\n]+/g)){
  const text=match[0].trim();
  if(!/[a-z]{2}/i.test(text))continue;
  pieces.push({from:start+match.index+match[0].indexOf(text),text});
 }
 if(!pieces.length||pieces.length>100||(pieces.map(x=>x.text).join(' ').match(/[a-z]{2,}/gi)||[]).length<3)return null;
 return {pieces,key:JSON.stringify(pieces.map(p=>p.text))};
}
export async function proofread(name,block,signal){
 if(!activeFor(name)||signal.aborted)return [];
 const {key,pieces}=block;
 let edits=cache.get(key);
 if(!edits){
  const raw=await request(key,signal);
  if(signal.aborted||!activeFor(name))return [];
  const json=raw.replace(/<think>[\s\S]*?<\/think>/gi,'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
  edits=JSON.parse(json);
  if(!Array.isArray(edits))throw Error('format');
  edits=edits.slice(0,24);
  cache.set(key,edits);
  if(cache.size>64)cache.delete(cache.keys().next().value);
 }
 const rows=[];
 for(const edit of edits){
  if(!edit||!Number.isInteger(edit.index))continue;
  const piece=pieces[edit.index],{original:old,replacement:value}=edit;
  if(!piece||typeof old!=='string'||!old.trim()||old.length>200||typeof value!=='string'||value===old||value.length>240||/[\\{}$%#&_^~\x00-\x1f\x7f]/.test(value+old))continue;
  const offset=piece.text.indexOf(old);
  if(offset<0||offset!==piece.text.lastIndexOf(old))continue;
  const from=piece.from+offset,to=from+old.length;
  if(rows.some(r=>r.from<to&&r.to>from))continue;
  rows.push({from,to,old,new:value,kind:'model'});
 }
 return rows.sort((a,b)=>a.from-b.from);
}
