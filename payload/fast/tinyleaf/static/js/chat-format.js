import {MarkdownIt,hljs} from '../assets/chat/format.js';
import {renderToString} from '../assets/katex/katex.js';

const md=new MarkdownIt({html:false,linkify:false,breaks:true});
const esc=md.utils.escapeHtml;
md.disable('image');
const link=md.renderer.rules.link_open||((tokens,i,options,env,self)=>self.renderToken(tokens,i,options));
md.renderer.rules.link_open=(tokens,i,...args)=>{
 const token=tokens[i];
 if(!/^https?:\/\//i.test(token.attrGet('href'))){
  const href=token.attrGet('href');
  if(/^(?![a-z]+:|\/).*\.pdf$/i.test(href))token.attrSet('data-project-pdf',href);
  token.attrSet('href','#');
 }
 token.attrSet('target','_blank');
 token.attrSet('rel','noopener noreferrer');
 return link(tokens,i,...args);
};
md.renderer.rules.fence=(tokens,i)=>{
 const {content,info}=tokens[i];
 const lang=info.trim().split(/\s/)[0].toLowerCase();
 if(lang==='math')return math(content,true);
 const name=lang==='tex'?'latex':lang;
 const html=name&&content.length<50000&&hljs.getLanguage(name)?
  hljs.highlight(content,{language:name,ignoreIllegals:true}).value:esc(content);
 return '<div class="chat-code"><header><span>'+esc(lang)+'</span></header><pre><code>'+html+'</code></pre></div>';
};
function math(src,displayMode){
 if(src.length<10000)try{
  return renderToString(src,{displayMode,trust:false,strict:'ignore',throwOnError:true,maxExpand:500,maxSize:15});
 }catch{}
 return '<code>'+esc(src)+'</code>';
}
// Parse before Markdown escapes consume \( and \[. Code spans and fences stay literal.
md.inline.ruler.before('escape','formula',(state,silent)=>{
 const {src,pos,posMax}=state;
 if(src.startsWith('\\begin{',pos)){
  const env=/^\\begin\{((?:equation|align|gather|alignat)\*?)\}/.exec(src.slice(pos,pos+24))?.[1];
  if(env){
   const endTag='\\end{'+env+'}',end=src.indexOf(endTag,pos);
   if(end<0||end+endTag.length>posMax)return false;
   if(!silent){
    const t=state.push('formula','',0);
    t.content=src.slice(pos,end+endTag.length);t.block=true;
   }
   state.pos=end+endTag.length;
   return true;
  }
 }
 const start=src.slice(pos,pos+2);
 const close={'\\(':'\\)','\\[':'\\]','$$':'$$'}[start]||(src[pos]==='$'?'$':null);
 if(!close)return false;
 const from=pos+close.length;
 if(close==='$'&&/\s/.test(src[from]))return false;
 let end=src.indexOf(close,from);
 while(end>=0&&end<posMax&&close[0]==='$'&&src[end-1]==='\\')end=src.indexOf(close,end+1);
 if(end<=from||end+close.length>posMax)return false;
 if(close==='$'&&(/\s/.test(src[end-1])||/\d/.test(src[end+1])||src.slice(from,end).includes('\n')))return false;
 if(!silent){
  const t=state.push('formula','',0);
  t.content=src.slice(from,end);
  t.block=close==='$$'||close==='\\]';
 }
 state.pos=end+close.length;
 return true;
});
md.renderer.rules.formula=(tokens,i)=>math(tokens[i].content,tokens[i].block);

export function format(node,value,tr){
 node.classList.add('chat-markdown');
 try{node.innerHTML=md.render(value)}catch{node.textContent=value}
 for(const head of node.querySelectorAll('.chat-code header')){
  const button=document.createElement('button');
  button.type='button';
  button.textContent=tr('Copy','复制');
  button.onclick=async()=>{
   try{
    await navigator.clipboard.writeText(head.nextElementSibling.textContent);
    button.textContent=tr('Copied','已复制');
   }catch{button.textContent=tr('Copy failed','复制失败')}
   setTimeout(()=>button.textContent=tr('Copy','复制'),1500);
  };
  head.append(button);
 }
}
