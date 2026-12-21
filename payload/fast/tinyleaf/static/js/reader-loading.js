// Viewer language and theme are independent of the editor account.
{
  let settings
  try { settings=JSON.parse(localStorage.getItem('everleaf-reader-settings')) } catch {}
  const root=document.documentElement
  const language=settings?.lang
  root.lang=language==='zh'||(language==='auto'&&navigator.language.startsWith('zh'))?'zh':'en'
  const mode=settings?.overall
  root.dataset.shade=mode==='dark'||(mode!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'
}
