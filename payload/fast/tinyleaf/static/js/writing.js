// Keep all offsets in CodeMirror UTF-16 units. Mask TeX syntax without
// shortening the input. A space would allow a phrase to cross math or a cite.
const protectedTex=/\\begin\{(verbatim\*?|lstlisting|minted|equation\*?|align\*?|gather\*?|tikzpicture|displaymath|math|comment)\}[\s\S]*?(?:\\end\{\1\}|$)|\\verb\*?([^\s])[^\n]*?\2|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\$(?:\\.|[^$\\\n])*\$|%[^\n]*|\\(?:[a-zA-Z]*cite\w*|[a-zA-Z]*ref|label|url|path|begin|end|input|include\w*|bibliography\w*|usepackage|documentclass|newcommand|renewcommand|texttt|operatorname|verb)\*?(?:\[[^\]]*\])*\{(?:[^{}]|\{[^{}]*\})*\}|\\(?:[A-Za-z@]+\*?|.)/g;
// Optional wording suggestions. Only match complete phrases in prose.
const concise={
 'is widely regarded as':'is widely considered',
 'are widely regarded as':'are widely considered',
 'is considered to be':'is considered',
 'are considered to be':'are considered',
 'in the event that':'if','in the absence of':'without','a large number of':'many',
 'a small number of':'a few','at the present time':'currently','at this point in time':'now',
 'in the majority of cases':'in most cases','in a manner similar to':'similarly to',
 'with the exception of':'except for','for the purpose of':'for',
 'in the context of this study':'in this study','in close proximity to':'near',
 'in an effort to':'to','on a regular basis':'regularly','as a means of':'for',
 'has the ability to':'can','have the ability to':'can','in spite of the fact that':'although',
 'in comparison with':'compared with','prior to the start of':'before',
 'in light of the fact that':'because','in the process of developing':'developing',
 'on the basis of':'based on','each and every':'each',
 'completely eliminate':'eliminate','end result':'result','future plans':'plans',
 'the reason for this is that':'this is because','whether or not':'whether'
};
const rules=[
 [new RegExp('\\b(?:'+Object.keys(concise).join('|')+')\\b','gi'),m=>concise[m[0].toLowerCase()],0,'style'],
 [/\b(?:could|should|would|might|must) of(?= (?:been|done|had|seen|shown|made|used)\b)/gi,m=>m[0].slice(0,-2)+'have'],
 [/\b(?:we|they) (has|is|was|proposes|introduces|analyzes|uses|evaluate[s])\b/gi,m=>({has:'have',is:'are',was:'were'})[m[1].toLowerCase()]||m[1].slice(0,-1),1],
 [/\b(?:an|a) (?:results|methods|models|approaches|experiments|datasets)\b/gi,m=>m[0].split(' ')[1]],
 [/\b(?:these|those) (method|model|result|experiment|dataset|figure|table)(?= (?:are|have|were|show|indicate)\b)/gi,m=>m[1]+'s',1],
 [/\b(?:this|that) (models|methods|results|datasets|experiments)(?= (?:is|has|was|shows|indicates)\b)/gi,m=>m[1].slice(0,-1),1],
 [/\b(?:depend|depends|depending) (of)(?= (?:the|a|an|our|each)\b)/gi,()=>'on',1],
 [/\baccording with\b/gi,()=>'according to'],
 [/\bdespite of\b/gi,()=>'despite'],
 [/\bmore better\b/gi,()=>'better'],
 [/\bdifferent than\b/gi,()=>'different from',0,'style'],
 [/\b(the|a|an|of|in|on|to|for|with|and|is|are|we|our|this|these)[ \t]+\1\b/gi,m=>m[1]],
 [/\b(a)(?= (?:important|example|effective|alternative|interesting|approach|algorithm|experiment|observation|improvement|analysis|evaluation|error|individual|image|object|optimal|unusual)\b)/gi,()=>'an'],
 [/\ban(?= (?:university|user|unique|useful|unit|uniform|unified|one)\b)/gi,()=>'a'],
 [/\b(?:results|experiments|findings|methods|models|datasets|values|figures|tables) (is|was|has|shows|indicates|demonstrates|suggests)\b/gi,m=>({is:'are',was:'were',has:'have',shows:'show',indicates:'indicate',demonstrates:'demonstrate',suggests:'suggest'})[m[1].toLowerCase()],1],
 [/\b(?:this|our|the) (?:method|model|approach|algorithm|paper|study|dataset) (are|were|have)\b/gi,m=>({are:'is',were:'was',have:'has'})[m[1].toLowerCase()],1],
 [/\b(?:Figure|Fig\.|Table|Appendix)(?:~| )?(?:\u0001+|\d+[a-z]?) (right|left)(?=[.,;:]|$)/gim,m=>'on the '+m[1],1],
 [/\bin order to\b/gi,()=>'to'],
 [/\bdue to the fact that\b/gi,()=>'because'],
 [/\b(?:teh|recieve|seperate|occurence|consistant|signficant|perfomance|comparision|outperfrom|alot)\b/gi,m=>({teh:'the',recieve:'receive',seperate:'separate',occurence:'occurrence',consistant:'consistent',signficant:'significant',perfomance:'performance',comparision:'comparison',outperfrom:'outperform',alot:'a lot'})[m[0].toLowerCase()]]
];
export function checkWriting(source){
 const masked=source.replace(protectedTex,s=>'\x01'.repeat(s.length));
 const rows=[];
 for(const [pattern,replace,group,kind] of rules){
  for(const match of masked.matchAll(pattern)){
   const old=match[group||0],from=match.index+(group?match[0].lastIndexOf(old):0),to=from+old.length;
   let value=replace(match);
   if(!value||old.includes('\x01'))continue;
   if(/^[A-Z]/.test(old))value=value[0].toUpperCase()+value.slice(1);
   rows.push({from,to,old,new:value,kind});
  }
 }
 rows.sort((a,b)=>a.from-b.from||b.to-a.to);
 let end=-1;
 return rows.filter(r=>{if(r.from<end)return false;end=r.to;return true});
}
