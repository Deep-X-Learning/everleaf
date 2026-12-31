// Use the same navigation controls for the signed workspace and public links.
export function navigation(root, forward, inverse) {
  const tip=document.createElement('div')
  tip.className='pdf-navigation-tip'
  tip.setAttribute('role','tooltip')
  let owner
  function hide(){
    tip.remove()
    window.removeEventListener('resize',hide)
    window.removeEventListener('blur',hide)
    owner=null
  }
  function show(button){
    if(button.hasAttribute('aria-busy'))return
    owner=button
    tip.textContent=button.getAttribute('aria-label')
    document.body.append(tip)
    window.addEventListener('resize',hide)
    window.addEventListener('blur',hide)
    tip.style.maxWidth='320px'
    const r=button.getBoundingClientRect()
    const flip=r.right+tip.offsetWidth+12>innerWidth && r.left>innerWidth/2
    const space=flip?r.left:innerWidth-r.right
    tip.classList.toggle('flip',flip)
    tip.style.maxWidth=Math.min(320,space-14)+'px'
    tip.style.left=(flip?r.left-5-tip.offsetWidth:r.right+5)+'px'
    tip.style.top=Math.max(4,Math.min(r.top+(r.height-tip.offsetHeight)/2,innerHeight-tip.offsetHeight-4))+'px'
  }
  function add(name,en,zh,action){
    const b=document.createElement('button')
    b.type='button'
    b.className=name
    b.setAttribute('aria-label',document.documentElement.lang.startsWith('zh')?zh:en)
    b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 12h18m-8-7 8 7-8 7"/></svg>'
    root.append(b)
    b.onmouseenter=()=>show(b)
    b.onmouseleave=b.onblur=()=>{if(owner===b)hide()}
    b.onfocus=()=>{if(b.matches(':focus-visible'))show(b)}
    b.onkeydown=e=>{if(e.key==='Escape')hide()}
    b.onmousedown=e=>e.preventDefault()
    b.onclick=async()=>{
      if(b.hasAttribute('aria-busy'))return
      hide()
      b.setAttribute('aria-busy','true')
      try{await action()}finally{b.removeAttribute('aria-busy')}
    }
    return [b,en,zh]
  }
  return [
    add('right','Go to code location in PDF','在 PDF 中定位当前源码',forward),
    add('left','Go to PDF location in code (Tip: double click on the PDF for best results)',
        '在源码中定位当前 PDF 位置（提示：双击 PDF 可更准确地定位）',inverse)
  ]
}

// One PDF.js span can cover words from several source lines.
export function clickedText(event){
  const span=event?.target.closest('.pdf-text-layer span')
  if(!span)return ''
  const run=span.textContent
  // A selection may still belong to a previous click. Resolve the point
  // directly, including for Ctrl-click and one-character selections.
  const {clientX:x,clientY:y}=event
  const caret=document.caretPositionFromPoint?.(x,y)
  const range=caret?null:document.caretRangeFromPoint?.(x,y)
  const node=caret?.offsetNode??range?.startContainer
  if(node?.nodeType===3&&node===span.firstChild&&run.length<=1000){
    const offset=caret?.offset??range.startOffset
    const words=Array.from(run.matchAll(/\p{Script=Han}|[\p{L}\p{M}\p{N}]+/gu))
    const index=words.findIndex(w=>w.index<=offset&&offset<=w.index+w[0].length)
    if(index>=0)return {run,offset:words[index].index,word:words[index][0]}
  }
  return run.trim()
}

// A single PDF line may cross TeX newlines. Use a unique phrase around
// the click, keeping the original CodeMirror offsets even across tabs.
function contextPosition(doc,line,{run,offset,word}){
  const before=run.slice(0,offset).trimStart()
  const after=run.slice(offset+word.length).trimEnd()
  if(before.length+after.length<6||run.trim().length<12)return
  const start=doc.line(Math.max(1,line-30)).from
  const end=doc.line(Math.min(doc.lines,line+30)).to
  if(end-start>100000)return
  const source=doc.sliceString(start,end)
  const compact=s=>s.replace(/\s+/gu,' ')
  const phrase=compact(before+word+after)
  const flat=compact(source)
  const found=flat.indexOf(phrase)
  if(found<0||found!==flat.lastIndexOf(phrase))return
  let index=found+compact(before).length
  for(const gap of source.matchAll(/\s+/gu)){
    if(gap.index>=index)break
    index+=gap[0].length-1
  }
  if(!source.startsWith(word,index))return
  const target=doc.lineAt(start+index)
  if(/(^|[^\\])%/.test(target.text.slice(0,start+index-target.from)))return
  return start+index
}

export function sourcePosition(doc,line,text){
  line=Math.max(1,Math.min(line,doc.lines))
  const pos=doc.line(line).from
  if(text?.run){
    const hit=contextPosition(doc,line,text)
    if(hit!==undefined)return hit
    text=text.word
  }
  if(!text||text.length<3||text.length>200)return pos
  const first=Math.max(1,line-3)
  const start=doc.line(first).from
  const end=doc.line(Math.min(doc.lines,line+3)).to
  const nearby=doc.sliceString(start,end).normalize('NFKC')
  const needle=text.normalize('NFKC')
  const lineAt=index=>doc.line(first+nearby.slice(0,index).split('\n').length-1)
  const match=nearby.indexOf(needle)
  if(match>=0){
    if(match!==nearby.lastIndexOf(needle))return pos
    const target=lineAt(match)
    const column=match-nearby.lastIndexOf('\n',match-1)-1
    const prefix=nearby.slice(match-column,match)
    // A word in a comment, a command name or a longer word is weak
    // evidence and must not override the typesetter's line.
    if(/(^|[^\\])%/.test(prefix)||prefix.endsWith('\\'))return pos
    if(/^[a-z0-9]+$/i.test(needle)&&(/[a-z0-9]$/i.test(prefix)||/^[a-z0-9]/i.test(nearby.slice(match+needle.length))))return pos
    if(target.text===target.text.normalize('NFKC'))return target.from+column
    // PDF ligatures can expand and combining marks can contract. Map the
    // normalized column back to a grapheme start in the original source.
    if(!Intl.Segmenter)return target.from
    let offset=0
    for(const {segment,index} of new Intl.Segmenter().segment(target.text)){
      offset+=segment.normalize('NFKC').length
      if(offset>column)return target.from+index
    }
    return target.to
  }
  // PDF text runs can end with a discretionary hyphen.
  const words=needle.match(/[\p{L}\p{N}\p{M}]+/gu)||[]
  if(words.length<3)return pos
  const matches=new Set()
  for(let i=0;i<=words.length-3;i++){
    const phrase=words.slice(i,i+3).join(' ')
    const found=nearby.indexOf(phrase)
    if(found>=0 && found===nearby.lastIndexOf(phrase))matches.add(lineAt(found).from)
  }
  return matches.size===1?[...matches][0]:pos
}

export function sourceLine(view){
  const selection=window.getSelection()
  if(selection?.focusNode && view.contentDOM.contains(selection.focusNode)){
    const pos=view.posAtDOM(selection.focusNode,selection.focusOffset)
    return view.state.doc.lineAt(pos).number
  }
  return view.state.doc.lineAt(view.state.selection.main.head).number
}
