import {checkWriting} from './writing.js?v=write2'

const dictionaryKey='everleaf-reader-dictionary'
let dictionary=''
try{dictionary=localStorage.getItem(dictionaryKey)||''}catch{}

export function spellSettings({language,t,node,button,choose,row,prefs,apply}){
 node(language,'div',t('Spellcheck','拼写检查')).className='pref-heading'
 choose(language,t('Spellcheck language','拼写检查语言'),'spell',[
  ['en-US',t('English (American)','英语（美国）')],['en-GB',t('English (British)','英语（英国）')],
  ['de','Deutsch'],['fr','Français'],['es','Español'],['off',t('Off','关闭')]
 ])
 const title=t('Dictionary','词典')
 const setting=row(language,title,t('Edit your custom dictionary','编辑自定义词典'))
 button(setting,t('Edit','编辑'),()=>{
  const dialog=node(document.body,'dialog')
  dialog.className='terms-editor'
  dialog.setAttribute('aria-label',title)
  node(dialog,'h2',title)
  const field=node(dialog,'textarea')
  field.value=dictionary
  field.maxLength=4000
  field.spellcheck=false
  field.placeholder=t('One word or phrase per line','每行输入一个单词或短语')
  field.setAttribute('aria-label',title)
  const actions=node(dialog,'div')
  actions.style.display='flex'
  actions.style.justifyContent='flex-end'
  button(actions,t('Cancel','取消'),()=>dialog.close())
  button(actions,t('Save','保存'),()=>{
   dictionary=[...new Set(field.value.split('\n').map(term=>term.trim()).filter(Boolean))].join('\n')
   try{localStorage.setItem(dictionaryKey,dictionary)}catch{}
   dialog.close()
   apply(prefs,'spell')
  })
  dialog.onclose=()=>dialog.remove()
  dialog.showModal()
 }).className='pref-link'
}

export function spellExtensions({prefs,EditorView,Decoration,zh}){
 const lang=prefs.spell
 if(lang==='off')return [EditorView.contentAttributes.of({spellcheck:'false'})]
 const extensions=[EditorView.contentAttributes.of({spellcheck:'true',lang})]
 // Browsers may skip non-editable content. Use the editor's local English rules too.
 if(lang==='en-US'||lang==='en-GB'){
  const ignored=new Set(dictionary.toLowerCase().split('\n'))
  extensions.push(EditorView.decorations.compute(['doc'],state=>{
   const marks=[]
   for(const issue of checkWriting(state.doc.toString())){
    if(issue.kind==='style'||ignored.has(issue.old.toLowerCase()))continue
    const title=(zh?'建议用词：':'Suggestion: ')+issue.new
    marks.push(Decoration.mark({attributes:{title,style:'text-decoration:underline wavy #c43737'}}).range(issue.from,issue.to))
   }
   return Decoration.set(marks)
  }))
 }
 return extensions
}
