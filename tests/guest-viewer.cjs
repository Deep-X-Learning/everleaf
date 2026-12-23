const assert = require('node:assert/strict')
const path = require('node:path')
const {test} = require('node:test')
const {chromium} = require('../tools/checks/node_modules/playwright-core')

test('guest viewer handles missing main, failed reads and file switches', async t => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined})
  t.after(() => browser.close())
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  const errors = [], requests = []
  page.on('pageerror', error => errors.push(error.message))
  let main = null, fail = true
  await page.route('**/*', route => {
    const url = new URL(route.request().url()).pathname
    if(url === '/view/read'){
      const {kind,file} = route.request().postDataJSON()
      requests.push(kind)
      if(kind === 'list') return route.fulfill({json:{main,title:'Example',files:['a.bib','b.bib',...(main?[main]:[])]}})
      if(kind === 'source' && (file !== 'a.bib' || !fail)) return route.fulfill({body:file})
      if(kind === 'status') return route.fulfill({status:204})
      if(kind === 'reader-build') return route.fulfill({json:{lines:[]}})
      return route.fulfill({status:404})
    }
    const file = url === '/view' ? 'automation/sso/viewer.html' :
      url.startsWith('/vendor/') ? 'config'+url : 'fast/tinyleaf'+url
    return route.fulfill({path:path.resolve(__dirname,'../payload',file)})
  })
  await page.goto('http://localhost/view#test')
  const retry = page.getByRole('button',{name:'Retry',exact:true})
  const find = page.locator('#format button[title="Find in source"]')
  await retry.waitFor()
  assert.equal(await find.isDisabled(),true)
  assert.equal(requests.includes('pdf'),false)
  assert.equal(await page.inputValue('#pdf-page-input'),'0')
  await page.click('#tree button[title="b.bib"]')
  await page.locator('#code .cm-content').filter({hasText:'b.bib'}).waitFor()
  assert.equal(await find.isEnabled(),true)
  await find.click()
  await page.locator('.source-find input[name=search]').fill('bib')
  assert.equal(await page.locator('.source-find-actions').isVisible(),false)
  await page.locator('.source-find button[name=project]').click()
  assert.equal(await page.inputValue('#searchPane input'),'bib')
  await page.locator('#results button').first().waitFor()
  await page.locator('#rail button[title="File tree"]').click()
  assert.equal(await retry.count(),0)
  await page.click('#tree button[title="a.bib"]')
  await retry.waitFor()
  fail = false
  await retry.click()
  await page.locator('#code .cm-content').filter({hasText:'a.bib'}).waitFor()
  main = 'main.tex'
  await page.reload()
  await page.locator('#preview').filter({hasText:'PDF unavailable'}).waitFor()
  await page.locator('#code .cm-content').filter({hasText:main}).waitFor()
  assert.equal(await page.isDisabled('#pdf-page-input'),true)
  assert.deepEqual(errors,[])
})
