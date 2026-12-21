// Claude's local review tools run in the disposable project. Each child tool
// call is independently reviewed by the relay, including parallel agent calls.
const localTools=new Set(['Read','Glob','Grep','TodoWrite','TaskCreate','TaskList','TaskGet','TaskOutput','ToolSearch']);
export function claudeAuto(name,input){
 if(!input||typeof input!=='object'||Array.isArray(input))return false;
 if(localTools.has(name))return true;
 if(name==='Agent'||name==='Task'){
  return typeof input.prompt==='string'&&!input.isolation&&!input.team_name&&
   (!input.mode||['default','plan','acceptEdits','auto'].includes(input.mode));
 }
 if(name==='TaskUpdate')return input.status!=='deleted';
 if(name!=='Bash'||input.dangerouslyDisableSandbox||input.shell||input.workdir||
    input.sandbox_permissions||input.run_in_background)return false;
 return readScript(input.command);
}

// Only consume complete words or separators. Quoted patterns can contain
// spaces, regex operators and LaTeX backslashes. Never evaluate shell code.
function readScript(command){
 if(typeof command!=='string'||!command.trim()||command.length>16000)return false;
 const token=/[ \t]+|&&|[;|\n]|'([^'\n]*)'|"([^"$`\n]*)"|[\p{L}\p{N}_.+,:=@%/*?-]+/uy;
 let words=[],pipe=false,seen=false,required=false;
 for(let i=0;i<command.length;){
  token.lastIndex=i;
  const m=token.exec(command);
  if(!m)return false;
  i=token.lastIndex;
  const raw=m[0];
  if(/^[ \t]/.test(raw))continue;
  if(['&&',';','|','\n'].includes(raw)){
   if(!words.length){
    if(raw==='\n')continue;
    return false;
   }
   if(!readCommand(words,pipe))return false;
   words=[];seen=true;pipe=raw==='|';required=pipe||raw==='&&';
  }else{
   // A bare leading glob could expand to command-line flags.
   if(/^[*?]/.test(raw))return false;
   if(i<command.length&&!/[ \t\n;&|]/.test(command[i]))return false;
   if(m[2]!==undefined&&(/\\$/.test(m[2])||m[2].includes('!')))return false;
   words.push(m[1]??m[2]??raw);
  }
 }
 return words.length?readCommand(words,pipe):seen&&!required;
}

function path(value){
 if(value==='.'||value==='/tmp/project'||value==='/tmp/project/')return true;
 return value.replace(/^(?:\.\/|\/tmp\/project\/)/,'').replace(/\/$/,'')
  .split('/').every(part=>/^[\p{L}\p{N}_*?][\p{L}\p{N}_ .+@,*?-]*$/u.test(part));
}
function readCommand([tool,...args],pipe){
 const take=re=>{if(args.length&&re.test(args[0])){args.shift();return true}return false};
 const count=()=>take(/^\d+$/);
 const files=()=>{take(/^--$/);return (pipe||args.length>0)&&args.every(path)};
 switch(tool){
 case 'pwd':return !args.length;
 case 'cd':return !pipe&&args.length===1&&path(args[0]);
 case 'echo':return args.every(a=>!a.includes('/'));
 case 'ls':while(take(/^-[alh1StRr]+$/)){}return !args.length||files();
 case 'cat':take(/^-n$/);return files();
 case 'wc':take(/^-[clmw]+$/);return files();
 case 'nl':if(take(/^-b$/)){if(!take(/^a$/))return false}else take(/^-ba$/);return files();
 case 'head':case 'tail':
  if(take(/^-(n|c)$/)){if(!take(/^\+?\d+$/))return false}
  else take(/^-(?:[nc]\+?)?\d+$/);
  return files();
 case 'sed':
  if(!take(/^-n$/))return false;
  take(/^-e$/);
  return !!args.length&&args.shift().split(';').every(s=>/^\s*\d+(?:,(?:\d+|\$))?p\s*$/.test(s))&&files();
 case 'rg':case 'grep':
  while(args.length){
   if(take(/^-[niEFHhwlrcvsoRI]+$|^--(?:line-number|ignore-case|no-heading|fixed-strings|hidden|no-ignore|files-with-matches)$/))continue;
   if(take(/^-[ABCm]\d+$/))continue;
   if(take(/^-[ABCm]$/)){if(!count())return false;continue}
   if(tool==='rg'&&take(/^(?:-g|--glob)$/)){if(!args.length||!path(args.shift()))return false;continue}
   break;
  }
  if(tool==='rg'&&take(/^--files$/))return args.every(path);
  if(!take(/^(--|-e)$/)&&args[0]?.startsWith('-'))return false;
  return args.length>0&&args.slice(1).every(path);
 case 'find':
  if(args.length&&!args[0].startsWith('-')&&!path(args.shift()))return false;
  while(args.length){
   if(take(/^-maxdepth$/)){if(!count())return false}
   else if(take(/^-type$/)){if(!take(/^[fd]$/))return false}
   else if(take(/^-i?name$/)){if(!args.length||!path(args.shift()))return false}
   else if(!take(/^-print$/))return false;
  }
  return true;
 case 'sort':take(/^-[nruf]+$/);return files();
 case 'uniq':take(/^-c$/);return pipe&&!args.length;
 default:return false;
 }
}
