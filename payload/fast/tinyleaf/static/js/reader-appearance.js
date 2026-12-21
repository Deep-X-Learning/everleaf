import palettes from './editor-palettes.js'

const fonts={
 Default:'Code, monospace',
 Code:'"Lucida Console", Code, monospace',
 monaco:'Monaco, Menlo, Consolas, monospace',
 opendyslexicmono:'"OpenDyslexic Mono", monospace',
 monospace:'monospace'
}

export function appearanceSettings({t,choose,toggle,appearance}){
 const overall=choose(appearance,t('Overall theme','整体主题'),'overall',[
  ['light',t('Light','浅色')],['dark',t('Dark','深色')],['system',t('System','跟随系统')]
 ],t('The Everleaf color scheme','Everleaf 界面的配色方案'))
 const options=Object.keys(palettes).map(name=>[name,name==='overleaf'?'overleaf light':name.replaceAll('_',' ')])
 const light=choose(appearance,t('Light editor theme','浅色编辑器主题'),'light',options,
  t('The code editor color scheme for light mode','浅色模式下的代码编辑器配色方案'))
 const dark=choose(appearance,t('Dark editor theme','深色编辑器主题'),'dark',options,
  t('The code editor color scheme for dark mode','深色模式下的代码编辑器配色方案'))
 for(const list of [light,dark]){
  const saved=list.value
  for(const isDark of [false,true]){
   const group=document.createElement('optgroup')
   group.label=isDark?t('Dark themes','深色主题'):t('Light themes','浅色主题')
   for(const option of [...list.options]){
    if(palettes[option.value].dark===isDark)group.append(option)
   }
   list.append(group)
  }
  list.value=saved
 }
 function showThemes(){
  light.closest('.pref-row').hidden=overall.value==='dark'
  dark.closest('.pref-row').hidden=overall.value==='light'
 }
 overall.addEventListener('change',showThemes)
 showThemes()
 toggle(t('Dark mode PDF preview','深色模式 PDF 预览'),
  t('Invert PDF preview colors when in dark mode','在深色模式下反转 PDF 预览颜色'),'invert',false,appearance)
 choose(appearance,t('Editor font size','编辑器字号'),'size',[11,12,13,14,16,18,20,22].map(n=>[String(n),n+'px']))
 choose(appearance,t('Editor font family','编辑器字体'),'font',[
  ['Default',t('Default','默认')],['monaco','Monaco / Menlo / Consolas'],['Code','Lucida / Source Code Pro'],
  ['opendyslexicmono','OpenDyslexic Mono'],['monospace','Monospace']
 ])
 choose(appearance,t('Editor line height','编辑器行高'),'leading',[
  ['1.3',t('Compact','紧凑')],['1.6',t('Normal','正常')],['2',t('Wide','宽松')]
 ])
}

const styles=new Map()
export function applyAppearance({prefs,editor,EditorView,HighlightStyle,syntaxHighlighting,tags}){
 const root=document.documentElement
 const darkUI=prefs.overall==='dark'||(prefs.overall==='system'&&matchMedia('(prefers-color-scheme: dark)').matches)
 root.dataset.shade=darkUI?'dark':'light'
 root.style.colorScheme=root.dataset.shade
 const name=prefs[root.dataset.shade]
 root.dataset.editorTheme=name
 root.classList.toggle('reader-dark-editor',palettes[name].dark)
 document.querySelector('#pdf').classList.toggle('inverted',darkUI&&prefs.invert)
 editor.dom.style.fontFamily=fonts[prefs.font]
 editor.dom.style.fontSize=prefs.size+'px'
 editor.dom.style.lineHeight=prefs.leading
 if(!styles.has(name)){
  const {highlightStyle,dark}=palettes[name]
  const aliases={
   keyword:[tags.processingInstruction,tags.macroName],
   string:[tags.special(tags.string)],
   function:[tags.function(tags.variableName),tags.function(tags.propertyName)],
   class:[tags.className]
  }
  const rules=[]
  for(const [selector,style] of Object.entries(highlightStyle)){
   const key=selector.slice(5)
   const tokens=[tags[key],...(aliases[key]||[])].filter(tag=>tag&&typeof tag!=='function')
   if(tokens.length)rules.push({tag:tokens,...style})
  }
  styles.set(name,[EditorView.theme({},{dark}),syntaxHighlighting(HighlightStyle.define(rules))])
 }
 return styles.get(name)
}
