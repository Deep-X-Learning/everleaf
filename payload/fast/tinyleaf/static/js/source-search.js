import {StateEffect,StateField,EditorSelection} from '/vendor/cm-state.js'
import {EditorView,Decoration,runScopeHandlers} from '/vendor/cm-view.js'
import {search,SearchQuery,getSearchQuery,setSearchQuery,searchPanelOpen,closeSearchPanel,
  findPrevious,findNext,replaceNext,replaceAll} from '/vendor/cm-search.js'

// The search result becomes the live selection. Keep the search boundaries
// separately, mapped through edits, including replacements at either edge.
const setBounds=StateEffect.define()
const bounds=StateField.define({
  create:()=>null,
  update(value,tr){
    if(!searchPanelOpen(tr.state))return null
    for(const effect of tr.effects)if(effect.is(setBounds))return effect.value
    if(value&&tr.docChanged)return value.map(({from,to})=>({
      from:tr.changes.mapPos(from,-1),to:tr.changes.mapPos(to,1)
    }))
    return value
  },
  provide:field=>EditorView.decorations.from(field,ranges=>Decoration.set(
    (ranges||[]).filter(r=>r.to>r.from).map(r=>Decoration.mark({class:'source-find-scope'}).range(r.from,r.to))
  ))
})
function inBounds(_,state,from,to){
  const ranges=state.field(bounds)
  return !ranges||ranges.some(r=>r.from<r.to&&r.from<=from&&to<=r.to)
}

const paths={
  scope:'M2 3h12M2 6h8M2 9h12M2 12h8M2 15h12',
  prev:'M4 10l4-4 4 4', next:'M4 6l4 4 4-4',
  project:'M1 5h3M1 9h2M1 13h6M13 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M12 10l3.5 3.5',
  close:'M3.5 3.5l9 9m0-9-9 9'
}

export function sourceSearch(t,project){
  return [search({createPanel:view=>panel(view,t,project)}),bounds]
}

function panel(view,t,project){
  const dom=document.createElement('div')
  dom.className='source-find'
  dom.setAttribute('role','search')
  const add=(parent,tag,cls)=>{
    const el=document.createElement(tag)
    el.className=cls
    parent.append(el)
    return el
  }
  const box=add(dom,'div','source-find-box')
  const field=(parent,name,label)=>{
    const el=add(parent,'input','source-find-input')
    el.name=name
    el.autocomplete='off'
    el.spellcheck=false
    el.placeholder=label
    el.setAttribute('aria-label',label)
    el.oninput=()=>commit(el===input)
    return el
  }
  const input=field(box,'search',t('Search for','查找内容'))
  input.setAttribute('main-field','true')
  const count=add(box,'span','source-find-count')
  count.setAttribute('role','status')
  let tip,timer
  const hide=()=>{tip?.remove();tip=null}
  function button(parent,name,label,click,text){
    const b=add(parent,'button','source-find-button')
    b.type='button'
    b.name=name
    b.setAttribute('aria-label',label)
    if(text)b.textContent=text
    else b.innerHTML='<svg aria-hidden="true" viewBox="0 0 16 16"><path d="'+paths[name]+'"/></svg>'
    if(parent===box||!text){
      const show=()=>{
        hide()
        tip=add(document.body,'div','source-find-tip')
        tip.textContent=label
        const rect=b.getBoundingClientRect(),x=rect.left+rect.width/2
        const left=Math.max(4,Math.min(x-tip.offsetWidth/2,innerWidth-tip.offsetWidth-4))
        tip.style.left=left+'px'
        tip.style.top=(Math.max(2,rect.top-tip.offsetHeight-5))+'px'
        tip.style.setProperty('--arrow',(x-left)+'px')
      }
      b.onmouseenter=show
      b.onmouseleave=b.onblur=hide
      b.onfocus=()=>{if(b.matches(':focus-visible'))show()}
    }
    b.onmousedown=e=>{e.preventDefault();if(!dom.contains(document.activeElement))input.focus()}
    b.onclick=click
    return b
  }
  const options={}
  for(const [key,name,label,text] of [
    ['caseSensitive','case',t('Match case','区分大小写'),'Aa'],
    ['regexp','re',t('Regular expression','正则表达式'),'[.*]'],
    ['wholeWord','word',t('Whole word','全字匹配'),'W'],
    ['scope','scope',t('Within selection','仅在选区内')]
  ]){
    const b=options[key]=button(box,name,label,()=>{
      b.ariaPressed=String(b.ariaPressed!=='true')
      commit(true,key==='scope')
      input.focus()
    },text)
  }
  const nav=add(dom,'div','source-find-nav')
  const run=command=>{if(getSearchQuery(view.state).valid)command(view)}
  button(nav,'prev',t('Previous match','上一个匹配项'),()=>run(findPrevious))
  button(nav,'next',t('Next match','下一个匹配项'),()=>run(findNext))
  button(nav,'project',t('Search all project files','搜索所有项目文件'),()=>{
    const query=getSearchQuery(view.state)
    closeSearchPanel(view)
    project(query)
  })
  button(nav,'close',t('Close','关闭'),()=>closeSearchPanel(view))
  const replacement=field(dom,'replace',t('Replace with','替换为'))
  const actions=add(dom,'div','source-find-actions')
  for(const [name,label,command] of [
    ['replace',t('Replace','替换'),replaceNext],['replaceAll',t('Replace All','全部替换'),replaceAll]
  ])button(actions,name,label,()=>run(command),label)

  function commit(select,scopeChanged=false){
    const state=view.state
    const enabled=k=>options[k].ariaPressed==='true'
    const ranges=scopeChanged?(enabled('scope')?state.selection.ranges:null):state.field(bounds)
    const query=new SearchQuery({search:input.value,replace:replacement.value,
      caseSensitive:enabled('caseSensitive'),regexp:enabled('regexp'),wholeWord:enabled('wholeWord'),
      literal:true,test:ranges?inBounds:undefined})
    const effects=[setSearchQuery.of(query)]
    if(scopeChanged)effects.push(setBounds.of(ranges))
    view.dispatch({effects})
    if(select&&query.valid){
      const start=ranges?ranges[0].from:state.selection.main.from
      let hit=query.getCursor(view.state,start).next()
      if(hit.done&&start)hit=query.getCursor(view.state).next()
      if(!hit.done){
        const {from,to}=hit.value
        view.dispatch({selection:EditorSelection.single(from,to),scrollIntoView:true,userEvent:'select.search'})
      }
    }
  }
  function sync(){
    const state=view.state,query=getSearchQuery(state)
    replacement.hidden=actions.hidden=state.readOnly
    if(input.value!==query.search)input.value=query.search
    if(replacement.value!==query.replace)replacement.value=query.replace
    for(const [key,b] of Object.entries(options))
      b.ariaPressed=String(key==='scope'?!!state.field(bounds):query[key])
    input.setAttribute('aria-invalid',String(!!query.search&&!query.valid))
    clearTimeout(timer)
    count.textContent=''
    if(!query.valid)return
    timer=setTimeout(()=>{
      let total=0,index=0
      const start=performance.now(),sel=state.selection.main
      for(const match of query.getCursor(state)){
        total++
        if(match.from===sel.from&&match.to===sel.to)index=total
        if(total>=999||performance.now()-start>100){count.textContent=total+'+';return}
      }
      count.textContent=index?index+'/'+total:String(total)
    },100)
  }
  dom.onkeydown=e=>{
    if(e.isComposing)return
    if(runScopeHandlers(view,e,'search-panel'))e.preventDefault()
    else if(e.key==='Enter'&&(e.target===input||e.target===replacement)){
      e.preventDefault()
      run(e.target===replacement?replaceNext:e.shiftKey?findPrevious:findNext)
    }
    e.stopPropagation()
  }
  sync()
  return {dom,top:false,pos:80,mount(){input.select()},update(u){
    if(u.docChanged||u.selectionSet||u.state.readOnly!==u.startState.readOnly||
       getSearchQuery(u.startState)!==getSearchQuery(u.state))sync()
  },destroy(){hide();clearTimeout(timer)}}
}
