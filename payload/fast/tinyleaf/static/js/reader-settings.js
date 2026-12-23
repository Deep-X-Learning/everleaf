import {appearanceSettings} from './reader-appearance.js?v=read3'
import {spellSettings} from './reader-spell.js?v=read3'
import {entries} from './references-panel.js?v=bib20'
// Anonymous preferences are independent of signed-in accounts on the same device.
export function readerSettings({build,t,node,icon,button,files,openFile,read,apply}){
 const defaults={tabs:true,preview:false,check:true,steady:false,keymap:'none',size:'12',leading:'1.6',font:'Code',viewer:'internal',invert:false,lang:'en',overall:'system',light:'eclipse',dark:'eclipse',spell:'en-US',references:'all'}
 const prefs={...defaults}
 const storageKey='everleaf-reader-settings'
 let stored
 try{stored=JSON.parse(localStorage.getItem(storageKey))}catch{}
 const d=node(document.body,'dialog')
 d.id='settings-popup';d.setAttribute('aria-labelledby','settings-title')
 const panel=node(d,'div');panel.className='settings-popup-panel'
 node(panel,'h2',t('Settings','设置')).id='settings-title'
 button(panel,t('Close','关闭'),()=>d.close(),'close').id='btn-settings-close'
 const shell=node(panel,'div');shell.className='pref-shell'
 const nav=node(shell,'div');nav.className='pref-nav'
 const pages=new Map()
 function show(page){
  for(const [el,tab] of pages){
   el.hidden=el!==page;tab.setAttribute('aria-pressed',String(!el.hidden))
  }
  page.scrollTop=0
 }
 function section(name,glyph){
  const page=node(shell,'section');page.className='pref-page'
  const tab=button(nav,name,()=>show(page),glyph,true);tab.className='desk-action'
  pages.set(page,tab)
  return page
 }
 const editor=section(t('Editor','编辑器'),'code')
 const language=section(t('Spelling and language','拼写和语言'),'spell')
 const compiler=section(t('Compiler','编译器'),'pdf')
 const refs=section(t('References','参考文献'),'book')
 const appearance=section(t('Appearance','外观'),'brush')
 const account=button(nav,t('Account settings','账户设置'),()=>window.open('/user/settings','_blank','noopener'),'settings',true)
 account.className='desk-action account-link';icon(account,'external')
 function row(page,title,hint){
  const label=node(page,'label');label.className='pref-row'
  const copy=node(label,'span',title);copy.className='pref-copy'
  if(hint)node(copy,'small',hint)
  return label
 }
 function bind(control,key){
  const toggle=control.type==='checkbox'
  if(toggle?typeof stored?.[key]==='boolean':[...control.options].some(o=>o.value===stored?.[key]))prefs[key]=stored[key]
  if(toggle)control.checked=prefs[key]
  else control.value=prefs[key]
  control.id='reader-'+key
  control.onchange=()=>{
   prefs[key]=toggle?control.checked:control.value
   try{localStorage.setItem(storageKey,JSON.stringify(prefs))}catch{}
   preview.disabled=!prefs.tabs
   apply(prefs,key)
  }
  return control
 }
 function toggle(title,hint,key,initial=false,page=editor){
  const box=node(row(page,title,hint),'input')
  box.type='checkbox';box.className='pref-check'
  if(page===compiler){
   box.onchange=()=>build.set(key,box.checked)
   box.dataset.option=key
   return
  }
  if(key)return bind(box,key)
  box.checked=initial;box.disabled=true
  box.parentElement.title=t('Only available while editing','仅编辑时可用')
 }
 function choose(page,title,key,values,hint){
  const list=node(row(page,title,hint),'select')
  for(const pair of values)list.add(new Option(pair[1],pair[0]))
  return bind(list,key)
 }
 toggle(t('Auto-complete','自动补全'),t('Suggests code completions while typing','输入时显示代码补全建议'),null,true)
 toggle(t('Auto-close brackets','自动闭合括号'),t('Automatically insert closing brackets and parentheses','自动插入配对的括号'))
 toggle(t('Non-blinking cursor','固定光标'),t('Reduces visual distraction by keeping the cursor solid','保持光标常亮，减少视觉干扰'),'steady')
 toggle(t('Code check','代码检查'),t('Enables real-time syntax checking in the editor','在编辑器中实时检查语法'),'check')
 toggle(t('Open files in tabs','在标签页中打开文件'),t('Open each file in its own tab','每个文件单独打开一个标签页'),'tabs')
 const preview=toggle(t('Preview editor tabs','预览编辑器标签'),t('Tabs open in preview mode until you interact with them','与标签互动前以预览模式打开'),'preview')
 preview.disabled=!prefs.tabs
 choose(editor,t('Keybindings','按键绑定'),'keymap',[['none',t('None','无')],['vim','Vim'],['emacs','Emacs']],t('Work in Vim or Emacs emulation mode','使用 Vim 或 Emacs 模拟模式'))
 const viewers=[['internal','Everleaf']]
 if(navigator.pdfViewerEnabled)viewers.push(['browser',t('Browser','浏览器')])
 choose(editor,t('PDF Viewer','PDF 查看器'),'viewer',viewers)
 spellSettings({language,t,node,button,choose,row,prefs,apply})
 function locked(page,title,hint,value){
  const control=node(row(page,title,hint),'select')
  control.add(new Option(value||'—'))
  control.disabled=true
 }
 const engines={pdflatex:'pdfLaTeX',latex:'LaTeX',xelatex:'XeLaTeX',lualatex:'LuaLaTeX'}
 locked(compiler,t('Main document','主文档'),t('The primary file for compiling your project. Only the project owner can change it.','用于编译项目的主文件，仅项目所有者可更改。'),files.main)
 locked(compiler,t('Compiler','编译器'),t('The LaTeX engine used for compiling','编译所用的 LaTeX 引擎'),engines[files.engine])
 locked(compiler,t('TeX Live version','TeX Live 版本'),t('The version of TeX Live used for compiling','编译所用的 TeX Live 版本'),files.texlive)
 toggle(t('Skip images (draft mode)','跳过图片（草稿模式）'),t('Leaves images out of the compiled PDF so drafts build faster. Images appear as placeholder boxes.','编译时以占位框替代图片，加快草稿编译。'),'draft',false,compiler)
 toggle(t('Stop on first error','遇到首个错误时停止'),t('Stops compiling after the first error so you can fix issues one at a time','遇到首个错误时停止编译，以便逐个解决。'),'halt',false,compiler)
 toggle(t('Auto compile','自动编译'),t('Automatically recompiles the project as you edit','编辑时自动重新编译项目'),'auto',false,compiler)
 locked(refs,t('Main bibliography file for this project','项目主参考文献文件'),t('New references are saved to the .bib file you select here. If your project doesn’t have one yet, add a .bib file to choose it.','新文献将保存到所选的 .bib 文件中。项目中尚无此类文件时，请先添加。'),t('Automatic','自动选择'))
 const options=node(refs,'div')
 const refButton=button(row(refs,t('Reference search','文献搜索'),t('Choose how you search your references','选择文献搜索方式')),t('Settings','设置'),b=>{
  options.hidden=!options.hidden;b.setAttribute('aria-expanded',String(!options.hidden))
 })
 refButton.className='pref-link'
 refs.append(options);options.hidden=true
 choose(options,t('Search by','搜索范围'),'references',[['all',t('Key and title','引用键和标题')],['key',t('Key only','仅引用键')]])
 const search=node(row(options,t('Search references','搜索文献')),'input')
 search.type='search'
 const results=node(options,'div');results.className='ref-results'
 let ticket=0
 search.onkeydown=async e=>{
  if(e.key!=='Enter')return
  const id=++ticket,q=search.value.toLowerCase()
  results.replaceChildren()
  try{
   for(const file of files.files.filter(n=>/\.bib$/i.test(n))){
    const data=await(await read('source',file)).text()
    if(ticket!==id||!d.open)return
    for(const r of entries(data,file)){
     const value=prefs.references==='key'?r.key:r.key+' '+r.title
     if(value.toLowerCase().includes(q))button(results,r.key+' · '+r.title,()=>{d.close();openFile(file,r.line)})
    }
   }
   if(!results.childElementCount)results.textContent=t('No matches','无匹配结果')
  }catch{results.textContent=t('Search unavailable','搜索不可用')}
 }
 appearanceSettings({t,choose,toggle,appearance})
 choose(appearance,t('Interface language','界面语言'),'lang',[['auto',t('Automatic','自动')],['en','English'],['zh','中文']])
 d.onclick=e=>{if(e.target===d)d.close()}
 apply(prefs)
 return tab=>{
  for(const box of compiler.querySelectorAll('[data-option]'))box.checked=build.prefs[box.dataset.option]
  show(tab==='compiler'?compiler:editor);d.showModal()
 }
}
