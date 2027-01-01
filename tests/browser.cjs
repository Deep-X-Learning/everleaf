const pw = require('../tools/checks/node_modules/playwright-core');
const fs = require('node:fs');
const http = require('node:http');
const password = fs.readFileSync(0, 'utf8').trim();
const [, , tmp, port] = process.argv;
(async () => {
  const proxy = require('https').createServer(
    { key: fs.readFileSync(tmp + '/key.pem'), cert: fs.readFileSync(tmp + '/cert.pem') },
    (req, res) => {
      const headers = { ...req.headers, host: 'demo.example.org' };
      if (headers.origin === base) headers.origin = 'https://demo.example.org';
      const upstream = http.request(
        { hostname: '127.0.0.1', port, path: req.url, method: req.method, headers },
        (r) => {
          res.writeHead(r.statusCode, r.headers);
          r.pipe(res);
        },
      );
      upstream.on('error', () => res.destroy());
      req.pipe(upstream);
    },
  );
  await new Promise((resolve) => proxy.listen(0, '127.0.0.1', resolve));
  const base = 'https://127.0.0.1:' + proxy.address().port;
  let b;
  try {
    b = await pw.chromium.launch({
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
      executablePath: process.env.CHROMIUM_PATH || undefined,
      headless: true,
    });
    const page = await b.newPage({
      ignoreHTTPSErrors: true,
      locale: 'zh-CN',
      viewport: { width: 1440, height: 860 },
    });
    page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => console.log('JS', e.message.slice(0, 100)));
    page.on('response', (r) => {
      if (r.status() >= 400) console.log(r.status(), new URL(r.url()).pathname.slice(0, 80));
    });
    await page.goto(base + '/login');
    const assert = require('node:assert/strict');
    assert.equal(await page.locator('h1').innerText(), 'Sign in to Everleaf');
    await page.fill('#email', 'admin@example.org');
    await page.click('#auth-language');
    assert.equal(await page.locator('h1').innerText(), '登录课题组工作区');
    assert.equal(await page.locator('#email').inputValue(), 'admin@example.org');
    await page.goto(base + '/register');
    assert.equal(await page.locator('h1').innerText(), '注册');
    await page.click('#auth-language');
    assert.equal(await page.locator('h1').innerText(), 'Register');
    await page.goto(base + '/user/password/reset');
    assert.equal(await page.locator('h1').innerText(), 'Reset password');
    await page.click('#auth-language');
    assert.equal(await page.locator('h1').innerText(), '重置密码');
    await page.click('#auth-language');
    await page.goto(base + '/login');
    console.log('PASS languages, persistence, form state');
    await page.fill('#email', 'admin@example.org');
    await page.fill('#pwd', password);
    await page.click('#submit');
    const badge = page.locator('.profile > .nav-item .approval-dot');
    await badge.waitFor();
    await page.locator('.profile > .nav-item').click();
    await page.locator('.profile-menu-account a[href="/account"] .approval-dot').waitFor();
    const admin = page.context().request;
    const users = await (await admin.get(base + '/account/users')).json();
    const waiting = users.find((u) => u.state === 'pending');
    const decision = await admin.post(base + '/account/action', {
      headers: { Origin: base },
      data: { action: 'approved', id: waiting.id, expected: waiting.expected },
    });
    assert.equal(decision.status(), 200);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await badge.waitFor({ state: 'detached' });
    console.log('PASS registration indicator on owner name and approvals menu, cleared after approval');
    await page.evaluate(()=>localStorage.setItem('tinyleaf-expanded-dirs','corrupt legacy value'));
    {
      const modal=page.locator('.home-modal[open]');
      const submit=modal.locator('footer .primary');
      const failure=route=>route.fulfill({status:503,json:{error:'Unavailable'}});
      await page.locator('.tags-label button').click();
      await modal.locator('input[required]').fill('Retry tag');
      await page.route('**/account/preferences',failure);
      await submit.click();
      await modal.locator('.home-error').filter({hasText:'Could not sync'}).waitFor();
      await page.unroute('**/account/preferences',failure);
      await submit.click();
      await page.locator('.tag-line').filter({hasText:'Retry tag'}).waitFor();
      assert.equal(await page.locator('.tag-line').filter({hasText:'Retry tag'}).count(),1);
      console.log('PASS failed tag save allows a retry without a duplicate tag');

      let imports=0;
      await page.route('**/api/projects/ExampleRetry/import-zip',route=>{imports++;return route.continue()});
      await page.route('**/account/project-urls',failure);
      await page.locator('.new-project').click();
      await page.getByText('Example project',{exact:true}).click();
      await modal.locator('input[required]').fill('ExampleRetry');
      await submit.click();
      await modal.locator('.home-error').filter({hasText:'Project created'}).waitFor();
      assert.equal(await submit.innerText(),'Open project');
      await submit.click();
      await modal.locator('.home-error').filter({hasText:'Unavailable'}).waitFor();
      assert.equal(imports,1);
      const example=await page.evaluate(async()=>{
        const {workspaceFetch}=await import('/static/js/workspace-request.js?v=1');
        return (await workspaceFetch('/api/projects/ExampleRetry/files/main.tex')).json();
      });
      assert.match(example.content,/An Example Project/);
      await page.unroute('**/account/project-urls',failure);
      await modal.locator('footer .secondary').click();
      await page.locator('.project-title-line a').filter({hasText:'ExampleRetry'}).waitFor();
      console.log('PASS example template is imported atomically and retry only looks up the link');

      let zipUploads=0;
      await page.route('**/api/projects/ZipRetry/import-zip',route=>{
        zipUploads++;
        return route.fulfill({json:{name:'ZipRetry'}});
      });
      await page.route('**/account/project-urls',failure);
      await page.locator('.new-project').click();
      await page.getByText('Existing project (.zip)',{exact:true}).click();
      await modal.locator('input[type=file]').setInputFiles({name:'ZipRetry.zip',mimeType:'application/zip',buffer:Buffer.from('test')});
      const retry=modal.getByRole('button',{name:'Open project'});
      await retry.waitFor();
      let release;
      const hold=new Promise(resolve=>{release=resolve});
      await page.unroute('**/account/project-urls',failure);
      await page.route('**/account/project-urls',async route=>{await hold;await failure(route)},{times:1});
      const lookup=page.waitForRequest('**/account/project-urls');
      await retry.click();
      await lookup;
      assert.ok(await retry.isDisabled());
      await modal.locator('footer .secondary').click();
      release();
      assert.equal(zipUploads,1);
      console.log('PASS ZIP retry does not upload twice and can be dismissed during lookup');

      // Finish the initial list refresh while the user has the import menu open.
      let releaseList;
      const listGate=new Promise(resolve=>{releaseList=resolve});
      await page.route('**/account/project-urls',async route=>{
        await listGate;
        await route.continue();
      },{times:1});
      await page.reload();
      const archive=await page.evaluate(async()=>{
        const {outputZip}=await import('/static/js/compile-output.js?v=outputs5');
        const tex=String.raw`\documentclass[twocolumn]{article}
\begin{document}
The first source line has some detailed material.
The second source line has some extra content.
The third source line has a unique word pineapple.
The fourth source line has a word strawberry.
The fifth source line has unique word elephant.
The sixth source line has a word aardvark.
The seventh source line has a word escalator.

Imported source
\newpage
Right column opening sentence here.
Another line in the right column.
\end{document}`;
        return [...new Uint8Array(await outputZip([
          ['paper.tex',new TextEncoder().encode(tex)],
          ['notes.txt',new TextEncoder().encode('Review notes')],
          ['scan.TIFF',new Uint8Array([73,73,42,0,8,0,0,0,255])],
          ['chart.svg',new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"/>')]
        ]).arrayBuffer())];
      });
      const builds=[];
      await page.route('**/api/projects/AutoPaper/compile',route=>{
        builds.push(route.request().postDataJSON().main_file);
        return route.continue();
      });
      await page.locator('.new-project').click();
      releaseList();
      await page.locator('.project-title-line a').filter({hasText:'ExampleRetry'}).waitFor();
      assert.equal(await page.locator('.new-project').getAttribute('aria-expanded'),'true');
      await page.getByText('Existing project (.zip)',{exact:true}).click();
      await modal.locator('input[type=file]').setInputFiles({name:'AutoPaper.zip',mimeType:'application/zip',buffer:Buffer.from(archive)});
      await page.locator('#pdf-container canvas').first().waitFor({timeout:30000});
      assert.deepEqual(builds,['paper.tex']);
      // Different source lines share a paragraph box and even a typeset row.
      const paper=page.locator('#pdf-container canvas').first();
      await page.locator('#loading-overlay').waitFor({state:'hidden'});
      for(const [x,y,line] of [[112,132,3],[250,156,5],[225,180,7],[290,180,8],[331,132,13],[103,144,4]]){
        const rect=await paper.boundingBox(), scale=Number(await paper.getAttribute('data-scale'));
        await page.mouse.dblclick(rect.x+x*scale,rect.y+y*scale);
        await page.waitForFunction(async expected=>{
          const {EditorView}=await import('/vendor/cm-view.js');
          const state=EditorView.findFromDOM(document.querySelector('.editor-tab-pane.active .cm-content')).state;
          return state.doc.lineAt(state.selection.main.head).number===expected;
        },line,{timeout:5000});
      }
      // Simulate a paragraph-level SyncTeX answer on a repeated word.
      const span=page.locator('#pdf-container .pdf-text-layer span').filter({hasText:'has some extra'}).first();
      await span.waitFor({timeout:5000});
      const point=await span.evaluate(el=>{
        const range=document.createRange(),at=el.textContent.indexOf('has some extra');
        range.setStart(el.firstChild,at);
        range.setEnd(el.firstChild,at+3);
        const box=range.getBoundingClientRect();
        return [box.x+box.width/2,box.y+box.height/2];
      });
      await page.route('**/AutoPaper/synctex?*',route=>route.fulfill({json:{file:'paper.tex',line:9}}),{times:1});
      await page.mouse.dblclick(...point);
      await page.waitForFunction(async()=>{
        const {EditorView}=await import('/vendor/cm-view.js');
        const {state}=EditorView.findFromDOM(document.querySelector('.editor-tab-pane.active .cm-content'));
        return state.selection.main.head===state.doc.line(4).from+state.doc.line(4).text.indexOf('has');
      },null,{timeout:5000});
      console.log('PASS repeated PDF word uses click context and preserves its source column');
      console.log('PASS same-page PDF double clicks across rows and columns');
      await page.waitForFunction(()=>history.state?.source?.file==='paper.tex');
      const tab=path=>page.locator('.editor-tab[data-path="'+path+'"]');
      const active=path=>page.locator('.editor-tab.active[data-path="'+path+'"]').waitFor({timeout:5000});
      // A link into the active editor supersedes an earlier slow cross-file jump.
      const syncPattern='**/AutoPaper/sync';
      let releaseNotes;
      const gate=new Promise(resolve=>{releaseNotes=resolve});
      const isNotes=req=>req.url().endsWith('/AutoPaper/sync')&&req.postDataJSON().file==='notes.txt';
      const delayNotes=async route=>{
        if(isNotes(route.request()))await gate;
        await route.continue();
      };
      await page.route(syncPattern,delayNotes);
      const pending=page.waitForRequest(isNotes,{timeout:5000});
      await page.evaluate(()=>{location.hash='#/AutoPaper/notes.txt:1'});
      await pending;
      const finished=page.waitForResponse(res=>isNotes(res.request()),{timeout:5000});
      try{
        await page.evaluate(()=>{location.hash='#/AutoPaper/paper.tex:7'});
        await page.waitForFunction(()=>history.state?.source?.line===7,null,{timeout:5000});
      }finally{releaseNotes()}
      await (await finished).finished();
      await page.unroute(syncPattern,delayNotes);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      assert.equal(await page.evaluate(()=>history.state.source.file),'paper.tex');
      assert.equal(await tab('notes.txt').count(),0);
      console.log('PASS delayed file link cannot override a later jump within the active editor');
      await page.locator('#file-tree .file-item[title="notes.txt"]').click();
      await active('notes.txt');
      await page.locator('.editor-tab-pane.active .cm-content').click();
      await page.locator('#file-tree .file-item[title="chart.svg"]').click();
      await active('chart.svg');
      assert.equal(await page.evaluate(()=>history.state.source.file),'chart.svg');
      const copied=await page.evaluate(async()=>{
        let url;
        Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{url=text}}});
        try{await document.getElementById('btn-copy-link').onclick();return url}
        finally{delete navigator.clipboard}
      });
      assert.equal(new URL(copied).hash,'#/'+new URL(copied).pathname.split('/').pop()+'/chart.svg:1');
      console.log('PASS copy link points to the active figure');
      await page.locator('.project-asset.active .asset-download').waitFor({timeout:5000});
      const downloadFigure=()=>page.locator('#file-tree .file-item[title="chart.svg"]').evaluate(row=>{
        row.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
        [...document.querySelectorAll('#context-menu button')].find(b=>b.textContent==='Download').click();
      });
      const output='**/AutoPaper/output/chart.svg';
      const fileRequest=page.waitForRequest(output,{timeout:5000});
      const savedFigure=page.waitForEvent('download',{timeout:5000});
      await downloadFigure();
      assert.ok((await fileRequest).headers()['x-workspace-id']);
      const figure=await savedFigure;
      assert.equal(figure.suggestedFilename(),'chart.svg');
      assert.match(fs.readFileSync(await figure.path(),'utf8'),/^<svg/);
      await page.route(output,route=>route.fulfill({status:206,contentType:'image/svg+xml',body:'part'}),{times:1});
      await downloadFigure();
      await page.locator('.toast').filter({hasText:'File download failed'}).waitFor({timeout:5000});
      console.log('PASS file tree download is workspace-bound and rejects partial responses');
      const failNotes=route=>route.request().postDataJSON().file==='notes.txt'
        ?route.fulfill({status:503,json:{error:'Temporary failure'}}):route.continue();
      await page.route('**/AutoPaper/sync',failNotes);
      await page.reload();
      await page.locator('#loading-overlay').waitFor({state:'hidden'});
      await active('chart.svg');
      assert.equal(await tab('notes.txt').count(),0);
      await page.unroute('**/AutoPaper/sync',failNotes);
      await page.reload();
      await page.locator('#loading-overlay').waitFor({state:'hidden'});
      await active('chart.svg');
      assert.equal(await tab('notes.txt').count(),1);
      await tab('notes.txt').click();
      await active('notes.txt');
      await page.route('**/AutoPaper/sync',failNotes);
      await page.reload();
      await page.locator('#loading-overlay').waitFor({state:'hidden',timeout:8000});
      await active('chart.svg');
      assert.equal(await tab('notes.txt').count(),0);
      await page.unroute('**/AutoPaper/sync',failNotes);
      await page.reload();
      await page.locator('#loading-overlay').waitFor({state:'hidden'});
      await active('notes.txt');
      await tab('paper.tex').click();
      await active('paper.tex');
      console.log('PASS active asset survives reload and failed tab restores are retried on the next load');
      // Even when the browser cannot decode a TIFF, preserve the binary
      // download instead of routing it to the text synchronization endpoint.
      await page.locator('#file-tree .file-item[title="scan.TIFF"]').click();
      await active('scan.TIFF');
      const savedScan=page.waitForEvent('download',{timeout:5000});
      await page.locator('.project-asset.active .asset-download').click({timeout:4000});
      const scan=await savedScan;
      assert.equal(scan.suggestedFilename(),'scan.TIFF');
      assert.deepEqual([...fs.readFileSync(await scan.path())],[73,73,42,0,8,0,0,0,255]);
      await tab('paper.tex').click();
      await active('paper.tex');
      console.log('PASS undecodable TIFF stays downloadable as an original binary asset');
      // Simulate a cleared draft cache while a full PDF still exists.
      await page.evaluate(()=>localStorage.setItem('paper-AutoPaper-draft','1'));
      await page.reload();
      await page.locator('#pdf-container canvas').first().waitFor({timeout:30000});
      assert.deepEqual(builds,['paper.tex']);
      await page.evaluate(()=>localStorage.removeItem('paper-AutoPaper-draft'));
      console.log('PASS missing draft reuses full PDF with auto compilation off');
      const toggle=page.locator('#auto-compile-toggle');
      assert.equal(await toggle.isChecked(),false);
      const saved=page.waitForResponse(r=>r.url().endsWith('/AutoPaper/sync')&&
        !!r.request().postDataJSON()?.changes,{timeout:8000});
      await page.locator('.editor-tab-pane.active .cm-content').focus();
      await page.keyboard.press('Control+Home');
      await page.keyboard.insertText('% saved without compiling\n');
      assert.ok((await saved).ok());
      await page.waitForTimeout(500); // Allow the 180 ms build debounce to elapse.
      assert.deepEqual(builds,['paper.tex']);
      // Commit the first change but drop its receipt, then reject the next
      // choice. Rollback must use the verified server value.
      const configOps=[];
      await page.route('**/AutoPaper/config',async route=>{
        const method=route.request().method();
        configOps.push(method);
        if(method==='GET')return route.continue();
        if(configOps.length===1){
          assert.equal((await route.fetch()).status(),200);
          return route.abort();
        }
        return route.fulfill({status:409,json:{error:'Rejected second choice'}});
      });
      await toggle.evaluate(el=>{el.click();el.click()});
      await page.locator('.toast').filter({hasText:'Rejected second choice'}).waitFor({timeout:6000});
      assert.deepEqual(configOps,['PUT','GET','PUT']);
      assert.equal(await toggle.isChecked(),true);
      await page.unroute('**/AutoPaper/config');
      console.log('PASS a lost compiler setting receipt is verified before rolling back a later failed change');
      await page.reload();
      await page.locator('#pdf-container canvas').first().waitFor({timeout:30000});
      assert.equal(await toggle.isChecked(),true);
      console.log('PASS edits save without automatic builds by default and explicit opt-in survives reload');
      // A user can still edit while a compiler setting is being saved.
      const sequence=[];
      await page.route('**/AutoPaper/config',async route=>{
        if(route.request().method()!=='PUT')return route.continue();
        await page.waitForTimeout(250);
        await route.fulfill({json:route.request().postDataJSON()});
      });
      const observe=request=>{
        if(request.url().endsWith('/AutoPaper/sync')&&request.postDataJSON()?.changes)sequence.push('save');
        if(request.url().endsWith('/AutoPaper/compile'))sequence.push('compile');
      };
      page.on('request',observe);
      const submitted=page.waitForRequest('**/AutoPaper/compile',{timeout:8000});
      await page.evaluate(async()=>{
        const {EditorView}=await import('/vendor/cm-view.js');
        const view=EditorView.findFromDOM(document.querySelector('.editor-tab-pane.active .cm-content'));
        document.getElementById('auto-compile-toggle').click();
        document.getElementById('btn-compile').click();
        view.dispatch({changes:{from:0,insert:'% edited during preferences save\n'}});
      });
      await submitted;
      page.off('request',observe);
      assert.deepEqual(sequence,['save','compile']);
      await page.locator('#btn-compile.compiling').waitFor({state:'detached',timeout:30000});
      await page.unroute('**/AutoPaper/config');
      console.log('PASS edits during pending compiler preferences are saved before submission');
      await page.evaluate(async()=>{
        const {EditorView}=await import('/vendor/cm-view.js');
        const view=EditorView.findFromDOM(document.querySelector('.editor-tab-pane.active .cm-content'));
        localStorage.setItem('paper-AutoPaper-halt','1');
        view.dispatch({changes:{from:0,insert:'\\invalidEverleafCommand '},selection:{anchor:0}});
        document.getElementById('btn-compile').click();
      });
      await page.locator('#log-status .badge.error').waitFor({state:'attached',timeout:30000});
      await page.locator('.back-pdf').evaluate(el=>el.click());
      await paper.waitFor();
      const bounds=await paper.boundingBox(), zoom=Number(await paper.getAttribute('data-scale'));
      await page.mouse.dblclick(bounds.x+112*zoom,bounds.y+132*zoom);
      await page.waitForFunction(async()=>{
        const {EditorView}=await import('/vendor/cm-view.js');
        const state=EditorView.findFromDOM(document.querySelector('.editor-tab-pane.active .cm-content')).state;
        // The two comment lines added before the last good build shift line 3 to 5.
        return state.doc.lineAt(state.selection.main.head).number===5;
      },null,{timeout:5000});
      for(const [button,path] of [['right','synctex/forward'],['left','synctex']]){
        const located=page.waitForResponse(r=>r.url().includes('/AutoPaper/'+path+'?'),{timeout:5000});
        await page.locator('.desk-arrows .'+button).evaluate(el=>el.click());
        assert.ok((await located).ok());
      }
      await page.evaluate(()=>localStorage.removeItem('paper-AutoPaper-halt'));
      console.log('PASS PDF double click and both SyncTeX arrows after a failed build');
      await page.goto(base+'/#projects');
      console.log('PASS ZIP import builds the detected source once and reload reuses its PDF');
    }
    await page.locator('.project-title-line a').filter({hasText:'Welcome'}).first().click();
    await page.locator('.cm-content').first().waitFor();
    assert.ok(await page.evaluate(()=>Object.keys(localStorage).some(key=>{
      if(!key.startsWith('tinyleaf-tree:'))return false;
      const [workspace,project,kind]=JSON.parse(key.slice('tinyleaf-tree:'.length));
      return workspace===document.documentElement.dataset.workspace&&project&&kind==='tabs';
    })));
    console.log('PASS login dashboard and editor with workspace-specific tab state');
    if (!(await page.locator('#btn-compile.compiling').count())) await page.click('#btn-compile');
    await page.locator('#pdf-container canvas').first().waitFor({ timeout: 30000 });
    console.log('PASS PDF');
    {
      const word = await (await page.waitForFunction(() => {
        for (const span of document.querySelectorAll('#pdf-container .pdf-text-layer span')) {
          const match = span.textContent.match(/[A-Za-z]{3}/);
          if (match) return match[0];
        }
      }, null, { timeout: 10000 })).jsonValue();
      await page.evaluate(query => {
        document.querySelector('#btn-pdf-search').click();
        const input = document.querySelector('#pdf-search-input');
        input.value = query;
        input.dispatchEvent(new Event('input'));
        document.querySelector('#btn-pdf-search-close').click();
      }, word);
      await page.waitForTimeout(300);
      assert.equal(await page.locator('.pdf-search-highlight').count(), 0);
      assert.equal(await page.locator('#pdf-search-count').textContent(), '');
      await page.evaluate(() => document.querySelector('#btn-pdf-search').click());
      await page.fill('#pdf-search-input', word);
      const active = page.locator('.pdf-search-highlight.active').first();
      // PDF.js terminates the old worker asynchronously after the new page is visible.
      const before = page.workers().filter(worker => worker.url().includes('pdfjs-worker.js'));
      const previous = await active.elementHandle({ timeout: 5000 });
      await page.evaluate(() => document.querySelector('#btn-pdf-refresh').click());
      await page.waitForFunction(el => !el.isConnected, previous, { timeout: 10000 });
      await active.waitFor({ state: 'attached', timeout: 5000 });
      for (let n=0; n<50 && before.some(worker=>page.workers().includes(worker)); n++)
        await page.waitForTimeout(100);
      assert.ok(before.every(worker=>!page.workers().includes(worker)), 'refresh should release the previous PDF worker');
      await page.evaluate(() => document.querySelector('#btn-pdf-search-close').click());
      console.log('PASS PDF search cancellation and reindex after refresh');
    }
    {
      await page.locator("#btn-compile:not(.compiling)").waitFor();
      const original=await page.locator('#pdf-container canvas').first().elementHandle();
      const url=await page.evaluate(()=>performance.getEntriesByType('resource')
        .filter(e=>e.name.includes('/output/')&&e.name.includes('.pdf?')).at(-1)?.name);
      assert.ok(url);
      const output=new URL(url).pathname;
      const log=output.replace('build/tinyleaf/','build/tinyleaf/work/').replace('/output/','/files/').replace('.pdf','.blg');
      const stream='**/compile/slowreport/stream';
      let releaseReport;
      const gate=new Promise(resolve=>{releaseReport=resolve});
      await page.route('**/Welcome/compile',route=>route.fulfill({json:{compile_id:'slowreport'}}));
      await page.route(stream,route=>route.fulfill({contentType:'text/event-stream',body:
        'event: log\ndata: {"line":"This is pdfTeX with BibTeX","level":"info"}\n\n'+
        'event: done\ndata: '+JSON.stringify({status:'success',pdf_url:output})+'\n\n'}));
      await page.route('**'+log,async route=>{
        await gate;
        await route.fulfill({json:{content:'Warning--late report'}});
      });
      const report=page.waitForRequest('**'+log,{timeout:5000});
      const started=Date.now();
      await page.click('#btn-compile');
      await report;
      try{
        await page.waitForFunction(old=>!old.isConnected&&document.querySelector('#pdf-container canvas')?.width>1,
          original,{timeout:3500});
        assert.ok(await page.locator('#btn-compile.compiling').count());
        console.log('PASS PDF painted before delayed report in '+(Date.now()-started)+'ms');
      }finally{releaseReport()}
      await page.locator('#btn-compile:not(.compiling)').waitFor();
      assert.match(await page.locator('#log-content').textContent(),/late report/);
      await page.unroute('**'+log);
      await page.unroute(stream);
      await page.unroute('**/Welcome/compile');
      const before=await page.locator('#pdf-container canvas').first().elementHandle();
      let releasePDF;
      const hold=new Promise(resolve=>{releasePDF=resolve});
      const pattern='**'+output+'?*';
      await page.route(pattern,async route=>{await hold;await route.continue()});
      const fetching=page.waitForRequest(pattern,{timeout:15000});
      await page.click('#btn-compile');
      await fetching;
      try{
        await page.locator('#btn-compile:not(.compiling)').waitFor();
        assert.ok(await before.evaluate(canvas=>canvas.isConnected&&canvas.width>1));
        assert.ok(await page.locator('#compile-badge').evaluate(el=>el.hidden));
      }finally{releasePDF()}
      await page.waitForFunction(old=>!old.isConnected&&!document.querySelector('#compile-badge').hidden,before);
      await page.unroute(pattern);
      console.log('PASS slow PDF retains old canvas until replacement and success badge');
      const visible=await page.locator('#pdf-container canvas').first().elementHandle();
      let attempts=0;
      await page.route(pattern,route=>++attempts===1?route.abort('connectionreset'):route.continue());
      await page.evaluate(()=>document.getElementById('btn-pdf-refresh').click());
      await page.waitForFunction(old=>!old.isConnected&&document.querySelector('#pdf-container canvas')?.width>1,
        visible,{timeout:8000});
      assert.equal(attempts,2);
      await page.unroute(pattern);
      console.log('PASS transient PDF transfer failures retry without another compilation');
    }
    assert.deepEqual(await page.evaluate(async () => {
      const { readerBuild } = await import('/static/js/reader-build.js?v=preview14');
      const host = document.createElement('div');
      host.innerHTML = '<div id="pdf"><div id="actions"><button></button></div><div id="preview"></div></div>';
      const controller = new AbortController();
      let job = 0, expire;
      const build = readerBuild({
        button: host.querySelector('button'), signal: controller.signal, active: () => true,
        display: async () => {}, scope: 'test', settings() {}, jump() {}, t: en => en,
        notice(message) { throw Error(message); },
        request: async ({ op, id }) => {
          if (op === 'inverse') return new Promise(resolve => { expire = () => resolve(new Response(null, { status: 410 })); });
          if (op !== 'compile') return Response.json(id);
          job++;
          return new Response(JSON.stringify({ id: 'job' + job, lines: [], outputs: [], version: job }) + '\n' + (job === 2 ? '' : '%PDF-1.7'));
        },
      });
      const locate = (op = 'forward') => build.locate(op, {}, () => 'fallback');
      try {
        await build.run();
        await build.run();
        const retained = await locate();
        const late = locate('inverse');
        await build.run();
        expire();
        await late;
        return [retained, await locate()];
      } finally { controller.abort(); }
    }), ['job1', 'job3']);
    console.log('PASS viewer navigation retains the displayed build after failure and stale expiration');
    {
      // The server may already contain a newer build than the canvas.
      let fetchedAgain=false;
      await page.route('**/output/**/*.pdf*',route=>{
        fetchedAgain=true;
        return route.fulfill({body:'replacement',contentType:'application/pdf'});
      });
      const pdfDownload=page.waitForEvent('download',{timeout:6000});
      await page.locator('#pdf-toolbar .desk-action.download').evaluate(el=>el.click());
      const downloaded=await pdfDownload;
      assert.equal(fs.readFileSync(await downloaded.path()).subarray(0,5).toString(),'%PDF-');
      const nativeBytes=await page.evaluate(async()=>{
        // Headless Chromium lacks a PDF plug-in. Test the actual Blob handed
        // to each browser surface without requiring that plug-in to paint it.
        const select=document.getElementById('pref-viewer');
        const native=document.querySelector('.native-preview');
        const blobs=new Map(),create=URL.createObjectURL,open=window.open;
        let detached;
        Object.defineProperty(navigator,'pdfViewerEnabled',{value:true,configurable:true});
        URL.createObjectURL=blob=>{
          const url=create.call(URL,blob);
          blobs.set(url,blob);
          return url;
        };
        window.open=()=>({location:{replace:url=>{detached=url}},close(){}});
        try{
          select.value='browser';select.onchange();
          document.querySelector('[data-layout-action="detach"]').click();
          for(let i=0;i<100&&(native.hidden||!detached);i++)await new Promise(resolve=>setTimeout(resolve,20));
          return await Promise.all([native.src,detached].map(async url=>{
            const blob=blobs.get(url);
            if(blob?.type!=='application/pdf')throw Error('Missing PDF snapshot');
            return Array.from(new Uint8Array(await blob.arrayBuffer()));
          }));
        }finally{
          delete navigator.pdfViewerEnabled;
          URL.createObjectURL=create;window.open=open;
          select.value='internal';select.onchange();
        }
      });
      const expected=fs.readFileSync(await downloaded.path());
      for(const bytes of nativeBytes)assert.ok(expected.equals(Buffer.from(bytes)));
      assert.equal(fetchedAgain,false);
      await page.unroute('**/output/**/*.pdf*');
      console.log('PASS displayed PDF download uses the loaded document');
    }
    {
      const archive=page.waitForEvent('download',{timeout:6000});
      const ids=await page.evaluate(async()=>{
        const {readerBuild}=await import('/static/js/reader-build.js?v=preview14');
        const host=document.createElement('div');
        host.innerHTML='<div id="pdf"><div><button></button></div><div id="preview"></div></div>';
        const controller=new AbortController(),ids=[];
        let job=0,release;
        const gate=new Promise(resolve=>{release=resolve});
        const build=readerBuild({
          button:host.querySelector('button'),signal:controller.signal,active:()=>true,
          display:async()=>{},scope:'test',settings(){},jump(){},t:en=>en,
          notice(message){throw Error(message)},
          request:async({op,id,name})=>{
            if(op==='output'){
              ids.push(id);
              if(ids.length===1)await gate;
              return new Response(id+' '+name);
            }
            const key='job'+(++job);
            return new Response(JSON.stringify({id:key,version:key,lines:[key],outputs:['output.aux','output.bbl']})+'\n%PDF-1.7');
          },
        });
        try{
          await build.run();
          host.querySelector('.reader-log').click();
          host.querySelector('.reader-other').click();
          const saving=host.querySelector('.reader-files button:last-child').onclick();
          await build.run();
          release();
          await saving;
          return ids;
        }finally{controller.abort()}
      });
      assert.deepEqual(ids,['job1','job1']);
      require('node:child_process').execFileSync('python3',['-c',
        'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); assert z.read("output.log")==b"job1" and z.read("output.aux")==b"job1 output.aux" and z.read("output.bbl")==b"job1 output.bbl"',await (await archive).path()]);
      console.log('PASS viewer output ZIP keeps the selected build while recompiling');
    }
    {
      const toggle=page.locator('#pdf-toolbar .desk-action.log');
      await toggle.evaluate(b=>b.click());
      const clean=page.locator('.log-actions .clean-output');
      await clean.waitFor({timeout:5000});
      const before=await page.locator('#log-content').textContent();
      assert.ok(before.length);
      const cleaned=page.waitForResponse('**/clean-cache',{timeout:5000});
      await clean.click();
      assert.equal((await cleaned).status(),200);
      await page.locator('.log-actions .other-output').waitFor({state:'hidden',timeout:5000});
      assert.equal(await page.locator('#log-content').textContent(),before);
      await page.locator('#pdf-toolbar .back-pdf').evaluate(b=>b.click());
      console.log('PASS clearing generated files retains the displayed compilation log');
    }
    {
      let release,finish,cancels=0;
      const delayed=new Promise(resolve=>{release=resolve});
      const end=new Promise(resolve=>{finish=resolve});
      await page.route('**/compile',async route=>{
        await delayed;
        await route.fulfill({json:{compile_id:'abc123'}});
      });
      await page.route('**/compile/abc123/cancel',async route=>{
        cancels++;
        await route.fulfill({json:{cancelled:true}});
        finish();
      });
      await page.route('**/compile/abc123/stream',async route=>{
        await end;
        await route.fulfill({contentType:'text/event-stream',body:'event: done\ndata: {"status":"cancelled"}\n\n'});
      });
      const posted=page.waitForRequest('**/compile',{timeout:5000});
      await page.click('#btn-compile');
      await posted;
      await page.locator('#btn-compile').evaluate(el=>{el.click();el.click()});
      release();
      await page.locator('#btn-compile:not(.compiling)').waitFor({timeout:5000});
      assert.equal(cancels,1);
      await page.unroute('**/compile');
      await page.unroute('**/compile/abc123/cancel');
      await page.unroute('**/compile/abc123/stream');
      console.log('PASS stop before the compilation ID arrives cancels exactly once');
    }
    assert.deepEqual(await page.evaluate(async()=>{
      const {readerBuild}=await import('/static/js/reader-build.js?v=preview14');
      const host=document.createElement('div'),controller=new AbortController();
      host.innerHTML='<div id="pdf"><div><button></button></div><div id="preview"></div></div>';
      const interval=window.setInterval;
      let poll,release,requests=0;
      window.setInterval=(fn,ms)=>ms===8000?(poll=fn,0):interval(fn,ms);
      try{
        const build=readerBuild({
          button:host.querySelector('button'),signal:controller.signal,active:()=>true,
          display:async()=>true,scope:'poll-test',settings(){},jump(){},t:en=>en,
          notice(message){throw Error(message)},
          request:async({op})=>{
            if(op==='version')return new Promise(resolve=>release=()=>resolve(Response.json({version:'old'})));
            const id=String(++requests);
            return new Response(JSON.stringify({id,version:id,lines:[]})+'\n%PDF-1.7');
          },
        });
        build.prefs.auto=true;
        const first=poll();
        await build.run();
        release();await first;
        const afterManual=requests;
        const second=poll();
        build.prefs.auto=false;
        release();await second;
        return [afterManual,requests];
      }finally{controller.abort();window.setInterval=interval}
    }),[1,1]);
    console.log('PASS stale viewer polls cannot trigger a second compile after manual build or disabling auto');
    const isSync = request => new URL(request.url()).pathname.endsWith('/sync');
    const nextSync = () => page.waitForRequest(isSync, { timeout: 5000 });
    await nextSync();
    const visibility = hidden => page.evaluate(value => {
      if (value) Object.defineProperty(document, 'hidden', { configurable: true, value });
      else delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
    await visibility(true);
    let polls = 0;
    page.on('request', request => { if (isSync(request)) polls++; });
    await page.waitForTimeout(1800);
    assert.equal(polls, 0);
    const savedEdit = page.waitForResponse(response => {
      const request = response.request();
      return isSync(request) && request.postDataJSON().changes && response.ok();
    }, { timeout: 10000 });
    await page.locator('.cm-content').first().focus();
    await page.keyboard.insertText('% background edit\n');
    await savedEdit;
    await Promise.all([nextSync(), visibility(false)]);
    console.log('PASS clean editor pauses sync in background and resumes on return');
    const zipDownload = page.waitForEvent('download');
    const zipRequest = page.waitForRequest('**/export');
    await page.locator('.cm-content').first().focus();
    await page.keyboard.insertText('% immediate export test');
    await page.evaluate(() => document.querySelector('#btn-export-zip').click());
    assert.ok((await zipRequest).headers()['x-workspace-id']);
    const archive = await (await zipDownload).path();
    require('node:child_process').execFileSync('python3', ['-c',
      'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); assert any(b"% immediate export test" in z.read(n) for n in z.namelist() if n.endswith(".tex"))', archive]);
    console.log('PASS ZIP includes the last edit before autosave');
    const expectSearchSelection=async (target,selector)=>{
      await target.waitForFunction(async selector=>{
        const {EditorView}=await import('/vendor/cm-view.js');
        const el=document.querySelector(selector);
        const state=el&&EditorView.findFromDOM(el)?.state;
        const match=state?.selection.main;
        return match?.from===401&&state.sliceDoc(match.from,match.to)==='searchNeedle';
      },selector,{timeout:5000});
    };
    const editor = page.locator('.editor-tab-pane.active .cm-content');
    await editor.focus();
    await page.keyboard.press('Control+f');
    const sourcePanel=page.locator('.editor-tab-pane.active .source-find');
    await sourcePanel.locator('input[name=search]').fill('immediate export test');
    await sourcePanel.locator('.source-find-count').filter({hasText:'1/1'}).waitFor({timeout:4000});
    assert.ok(await sourcePanel.locator('input[name=replace]').isVisible());
    await page.keyboard.press('Escape');
    await sourcePanel.waitFor({state:'detached',timeout:4000});
    console.log('PASS active source editor search, count, replace controls and Escape');
    const oldEditor = await editor.elementHandle();
    await page.route('**/sync', async route => {
      if (route.request().postDataJSON().base === undefined) return route.abort();
      await route.continue();
    });
    await page.evaluate(() => window.reloadCurrentFile());
    assert.ok(await oldEditor.evaluate(node=>node.isConnected));
    await page.unroute('**/sync');
    await page.evaluate(() => window.reloadCurrentFile());
    assert.ok(await oldEditor.evaluate(node=>!node.isConnected));
    assert.match(await editor.innerText(),/immediate export test/);
    assert.equal(await page.locator('.editor-tab-pane.active').count(),1);
    console.log('PASS failed reload preserves the editor and retry replaces it once');
    {
      let releaseRead,notifyRead,reads=0;
      const delayed=new Promise(resolve=>{releaseRead=resolve});
      const started=new Promise(resolve=>{notifyRead=resolve});
      await page.route('**/sync',async route=>{
        if(route.request().postDataJSON().base!==undefined)return route.continue();
        if(++reads!==1)return route.continue();
        const response=await route.fetch();
        const data=await response.json();
        notifyRead();
        await delayed;
        await route.fulfill({response,json:{...data,content:'stale reload'}});
      });
      const first=page.evaluate(()=>window.reloadCurrentFile());
      await started;
      try{
        await page.evaluate(()=>window.reloadCurrentFile());
        assert.equal(reads,2);
      }finally{releaseRead();await first}
      await page.unroute('**/sync');
      assert.match(await editor.innerText(),/immediate export test/);
      assert.equal(await page.locator('.editor-tab-pane.active').count(),1);
      console.log('PASS latest reload reads a fresh snapshot and ignores the late response');
    }
    const modal = page.locator('#modal-overlay');
    const submit = page.locator('#modal-actions .primary');
    const fileRow = name => page.locator('#file-tree .file-item[title="'+name+'"]');
    {
      await page.evaluate(()=>document.getElementById('btn-new-file').click());
      const tabs=modal.locator('.af-layout nav button');
      assert.deepEqual(await tabs.allTextContents(),['New file','Upload','From another project','From external URL',
        'From ReadCube','From Zotero','From Mendeley']);
      assert.equal(await page.locator('#inp-newfile').evaluate(el=>getComputedStyle(el).outlineColor),'rgb(152, 185, 228)');
      const selection=()=>page.locator('#inp-newfile').evaluate(el=>[el===document.activeElement,el.value,el.selectionStart,el.selectionEnd]);
      assert.deepEqual(await selection(),[true,'name.tex',0,4]);
      const box=await modal.locator('.modal').boundingBox();
      assert.equal(box.width,960);
      assert.equal(box.y,24);
      if(process.env.DIALOG_SCREENSHOT)await modal.screenshot({path:process.env.DIALOG_SCREENSHOT+'/files.png'});
      await tabs.nth(5).click();
      await page.locator('#af-bib').setInputFiles({name:'source.bib',mimeType:'text/plain',buffer:Buffer.from('@book{example,title={Open}')});
      assert.equal(await page.inputValue('#af-bib-name'),'source.bib');
      assert.ok(await submit.isEnabled());
      await submit.click();
      await page.locator('#af-error').filter({hasText:'complete BibTeX'}).waitFor({timeout:4000});
      await tabs.nth(6).click();
      assert.ok(await submit.isDisabled());
      await tabs.first().click();
      assert.deepEqual(await selection(),[true,'name.tex',0,4]);
      console.log('PASS file dialog tabs, default filename selection and isolated BibTeX choices');
      await page.locator('.af-layout nav button').filter({hasText:'From another project'}).click();
      const project=page.locator('#af-project');
      await page.route('**/AutoPaper/files',route=>route.fulfill({status:503,json:{error:'List unavailable'}}),{times:1});
      await project.selectOption('AutoPaper');
      await page.locator('#af-error').filter({hasText:'List unavailable'}).waitFor({timeout:5000});
      assert.equal(await project.inputValue(),'');
      await project.selectOption('AutoPaper');
      await page.locator('#af-file').selectOption('paper.tex');
      await page.fill('#af-copy','copy-check.txt');
      const writes=[];
      await page.route('**/Welcome/new-asset/copy-check.txt',route=>{
        writes.push(route.request().postDataBuffer().toString());
        return route.continue();
      });
      await page.route('**/AutoPaper/output/paper.tex',route=>route.fulfill({
        status:206,headers:{'Content-Range':'bytes 0-3/100'},body:'part'
      }),{times:1});
      await submit.click();
      await page.locator('#af-error').filter({hasText:'complete file'}).waitFor({timeout:5000});
      assert.equal(writes.length,0);
      assert.equal(await page.locator('#af-copy').inputValue(),'copy-check.txt');
      const before=await page.locator('.editor-tab-pane.active').getAttribute('data-path');
      let release;
      const gate=new Promise(resolve=>{release=resolve});
      await page.route('**/Welcome/sync',async route=>{
        if(route.request().postDataJSON().file==='copy-check.txt')await gate;
        await route.continue();
      });
      const delayed=page.waitForRequest(r=>r.url().endsWith('/Welcome/sync')&&r.postDataJSON().file==='copy-check.txt',{timeout:6000});
      await submit.click();
      const read=await delayed;
      try{
        await page.locator('#modal-actions button').filter({hasText:'Cancel'}).click({timeout:4000});
        await modal.waitFor({state:'hidden',timeout:4000});
      }finally{release()}
      await (await read.response()).finished();
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      assert.equal(await page.locator('.editor-tab-pane.active').getAttribute('data-path'),before);
      assert.equal(writes.length,1);
      assert.match(writes[0],/Imported source/);
      await fileRow('copy-check.txt').waitFor({timeout:4000});
      await page.unroute('**/Welcome/sync');
      await page.unroute('**/Welcome/new-asset/copy-check.txt');
      console.log('PASS cross-project copy retries a failed listing and rejects partial content before writing');
      console.log('PASS closing a finished copy during a delayed editor read preserves the active tab');
    }
    await page.evaluate(()=>document.getElementById('btn-new-file').click());
    await page.fill('#inp-newfile','before.tex');
    await submit.click();
    await modal.waitFor({state:'hidden',timeout:6000});
    {
      const changes=[];
      let active=0,peak=0;
      await page.route('**/config',async route=>{
        if(route.request().method()!=='PUT')return route.continue();
        const change=route.request().postDataJSON();
        changes.push(change);
        peak=Math.max(peak,++active);
        if(changes.length===1)await page.waitForTimeout(250);
        active--;
        const ok=change.engine==='lualatex'||change.engine==='latexmk';
        await route.fulfill({status:ok?200:409,json:ok?change:{error:'test conflict'}});
      });
      const initial=await page.evaluate(()=>{
        const main=document.getElementById('main-file-select');
        const auto=document.getElementById('auto-compile-toggle');
        const engine=document.getElementById('engine-select');
        const before={main:main.value,auto:auto.checked,engine:engine.value};
        for(const [select,value] of [[main,'before.tex'],[engine,'lualatex'],[engine,'xelatex']]){
          select.value=value;
          select.dispatchEvent(new Event('change'));
        }
        auto.click();
        return before;
      });
      await page.waitForFunction(before=>document.getElementById('main-file-select').value===before.main&&
        document.getElementById('auto-compile-toggle').checked===before.auto&&
        document.getElementById('engine-select').value==='lualatex',initial,{timeout:5000});
      assert.equal(initial.auto,false);
      assert.equal(peak,1);
      assert.equal(changes.length,4);
      const reset=page.waitForResponse(r=>r.url().endsWith('/config')&&r.request().method()==='PUT',{timeout:5000});
      await page.locator('#engine-select').evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('change'))},initial.engine);
      await reset;
      await page.unroute('**/config');
      console.log('PASS compiler settings serialize writes and revert failed choices to the last saved value');
      await page.route('**/Welcome/config',async route=>{
        if(route.request().method()!=='PUT')return route.continue();
        await page.waitForTimeout(250);
        await route.fulfill({status:409,json:{error:'Main document unavailable'}});
      });
      const build=page.waitForRequest('**/Welcome/compile',{timeout:6000});
      await page.evaluate(()=>{
        const main=document.getElementById('main-file-select');
        main.value='before.tex';
        main.dispatchEvent(new Event('change'));
        document.getElementById('btn-compile').click();
      });
      assert.equal((await build).postDataJSON().main_file,initial.main);
      await page.locator('#btn-compile:not(.compiling)').waitFor({timeout:30000});
      await page.unroute('**/Welcome/config');
      console.log('PASS immediate compilation waits for a rejected main document change to roll back');
    }
    await editor.focus();
    await page.keyboard.insertText('% keep this draft');
    const sourceDownload=page.waitForEvent('download',{timeout:5000});
    await fileRow('before.tex').evaluate(row=>{
      row.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      const download=[...document.querySelectorAll('#context-menu button')].find(b=>b.textContent==='Download');
      download.click();
    });
    const source=await sourceDownload;
    assert.equal(source.suggestedFilename(),'before.tex');
    assert.equal(fs.readFileSync(await source.path(),'utf8'),'% keep this draft');
    console.log('PASS single-file download includes edits before autosave');
    await editor.focus();
    await page.locator('.desk-action.addNote').first().evaluate(b=>b.click());
    const pendingNote=page.locator('.review-compose textarea');
    await pendingNote.fill('Pending note');
    await page.evaluate(()=>document.getElementById('tab-files').click());
    await fileRow('before.tex').click({button:'right'});
    await page.locator('#context-menu .context-menu-item').first().click();
    await page.fill('#inp-rename','after.tex');
    let moves=0,releaseMove;
    const gate=new Promise(resolve=>{releaseMove=resolve});
    await page.route('**/rename',async route=>{
      moves++;
      await gate;
      await route.continue();
    });
    const moving=page.waitForRequest('**/rename',{timeout:6000});
    await submit.click();
    await moving;
    await submit.evaluate(b=>b.click());
    await modal.evaluate(el=>el.click());
    assert.equal(await modal.getAttribute('aria-busy'),'true');
    releaseMove();
    await modal.waitFor({state:'hidden',timeout:6000});
    assert.equal(moves,1);
    assert.equal(await fileRow('before.tex').count(),0);
    assert.match(await editor.innerText(),/keep this draft/);
    await page.click('.team-comments');
    assert.equal(await pendingNote.inputValue(),'Pending note');
    await page.waitForFunction(()=>document.querySelector('.review-compose')?.ariaLabel?.startsWith('after.tex ·'),null,{timeout:4000});
    await page.evaluate(()=>document.getElementById('tab-files').click());
    await fileRow('after.tex').click({button:'right'});
    await page.locator('#context-menu .danger').click();
    await submit.click();
    await modal.waitFor({state:'hidden',timeout:6000});
    assert.equal(await fileRow('after.tex').count(),0);
    assert.match(await editor.innerText(),/immediate export test/);
    await page.click('.team-comments');
    assert.equal(await pendingNote.inputValue(),'Pending note');
    assert.equal(await page.locator('.review-compose button.positive').isDisabled(),true);
    await page.locator('.review-compose button').first().click();
    await page.evaluate(()=>document.getElementById('tab-files').click());
    console.log('PASS review draft follows rename and stays recoverable after deletion');
    console.log('PASS delayed rename saves edits once and deletion returns to original tab');
    await page.evaluate(()=>document.getElementById('btn-new-folder').click());
    assert.equal(await modal.locator('#modal-title').textContent(),'New folder');
    assert.equal((await modal.locator('.modal').boundingBox()).width,640);
    assert.ok(await page.getByLabel('Folder name',{exact:true}).evaluate(el=>document.activeElement===el));
    if(process.env.DIALOG_SCREENSHOT)await modal.screenshot({path:process.env.DIALOG_SCREENSHOT+'/folder.png'});
    await page.keyboard.press('Enter');
    assert.ok(await modal.isVisible());
    await page.fill('#inp-newfolder','test-folder');
    await page.keyboard.press('Enter');
    await modal.waitFor({state:'hidden',timeout:6000});
    await page.evaluate(()=>document.getElementById('btn-upload-file').click());
    {
      let release;
      const gate=new Promise(resolve=>{release=resolve});
      const url='**/Welcome/new-asset/picker.pdf';
      await page.route(url,async route=>{await gate;await route.continue()});
      const started=page.waitForRequest(url,{timeout:6000});
      await page.locator('.upload-drop input').first().setInputFiles({
        name:'picker.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4')
      });
      await started;
      try{
        await page.locator('.upload-live .upload-art.pdf').waitFor({timeout:3000});
        assert.equal(await page.locator('.upload-heading strong').textContent(),'Uploading 1 file');
        assert.equal(await page.locator('.upload-name').textContent(),'picker.pdf');
        assert.ok(await page.locator('.upload-submit').isDisabled());
        assert.ok(await page.locator('.upload-art button').isEnabled());
        const closeSize=await page.locator('.upload-status button').boundingBox();
        assert.equal(closeSize.width,closeSize.height);
        if(process.env.UPLOAD_SCREENSHOT)await page.locator('.modal:has(.af-layout)').screenshot({path:process.env.UPLOAD_SCREENSHOT});
      }finally{release()}
      await modal.waitFor({state:'hidden',timeout:6000});
      await fileRow('picker.pdf').waitFor();
      await page.unroute(url);
      await page.evaluate(()=>document.getElementById('btn-upload-file').click());
      console.log('PASS picker starts upload immediately and closes after server acknowledgement');
    }
    {
      const transfer=kind=>page.evaluate(kind=>{
        const data=new DataTransfer();
        data.items.add(new File(['example'],kind+'.txt',{type:'text/plain'}));
        const drop=document.querySelector('.upload-drop');
        drop.dispatchEvent(kind==='paste'?
          new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}):
          new DragEvent('drop',{dataTransfer:data,bubbles:true,cancelable:true}));
      },kind);
      await transfer('drop');
      await modal.waitFor({state:'hidden',timeout:6000});
      await fileRow('drop.txt').waitFor();
      await page.evaluate(()=>document.getElementById('btn-upload-file').click());
      const url='**/Welcome/new-asset/paste.txt';
      let release;
      const gate=new Promise(resolve=>{release=resolve});
      await page.route(url,async route=>{await gate;await route.abort()});
      const started=page.waitForRequest(url,{timeout:6000});
      await transfer('paste');
      const request=await started;
      try{
        const stopped=page.waitForEvent('requestfailed',{predicate:r=>r===request,timeout:5000});
        await page.click('.upload-art button');
        release();
        await stopped;
        await modal.waitFor({state:'hidden',timeout:3000});
      }finally{release()}
      await page.unroute(url);
      await page.evaluate(()=>document.getElementById('btn-upload-file').click());
      console.log('PASS drop uploads automatically and cancelling a paste stops its request');
    }
    const sent=[];
    const uploadBuild=page.waitForRequest('**/api/projects/Welcome/compile',{timeout:15000});
    await page.route('**/new-asset/**',async route=>{
      sent.push(route.request().url());
      await route.continue();
    });
    await page.locator('.upload-drop input').first().setInputFiles(
      ['upload.tex','test-folder'].map(name=>({name,mimeType:'text/plain',buffer:Buffer.from('x'.repeat(400)+' searchNeedle\nsecond searchNeedle\nwindowTest'+' '.repeat(400)+'windowTest')})));
    await page.locator('#af-error').filter({hasText:'test-folder'}).waitFor({timeout:4000});
    assert.equal(sent.length,0);
    await page.locator('.upload-drop li').filter({hasText:'test-folder'}).locator('button').click();
    await page.click('.upload-submit');
    await modal.waitFor({state:'hidden',timeout:6000});
    assert.equal(sent.length,1);
    await fileRow('upload.tex').waitFor();
    assert.equal((await uploadBuild).postDataJSON().main_file,'main.tex');
    await page.locator('#btn-compile.compiling').waitFor({state:'detached',timeout:30000});
    console.log('PASS importing a TeX file rebuilds the existing main document');
    await page.unroute('**/new-asset/**');
    console.log('PASS folder collision blocks the full upload before any write and retry succeeds');
    {
      const writes=[],builds=[];
      let failTree=false,failedTrees=0;
      const track=req=>{
        if(req.url().endsWith('/Welcome/compile'))builds.push(req.postDataJSON().main_file);
      };
      page.on('request',track);
      await page.route('**/Welcome/files',route=>{
        if(!failTree)return route.continue();
        failTree=false;failedTrees++;
        return route.fulfill({status:503,json:{error:'Tree unavailable'}});
      });
      await page.route('**/new-asset/**',route=>{
        const name=route.request().url().split('/').pop();
        writes.push(name);
        if(name==='retry.txt'){
          if(writes.length===2)return route.fulfill({status:409,json:{error:'Try again'}});
          failTree=true;
        }
        return route.continue();
      });
      await page.evaluate(()=>document.getElementById('btn-upload-file').click());
      await page.locator('.upload-drop input').first().setInputFiles(
        ['section-retry.tex','retry.txt'].map(name=>({name,mimeType:'text/plain',buffer:Buffer.from('section')})));
      await page.locator('#af-error').filter({hasText:'Try again'}).waitFor({timeout:5000});
      assert.deepEqual(builds,[]);
      assert.equal(await page.locator('.upload-drop li').count(),1);
      const compiled=page.waitForRequest('**/Welcome/compile',{timeout:10000});
      await page.click('.upload-submit');
      await compiled;
      await modal.waitFor({state:'hidden',timeout:6000});
      await page.locator('#btn-compile.compiling').waitFor({state:'detached',timeout:30000});
      page.off('request',track);
      await page.unroute('**/Welcome/files');
      await page.unroute('**/new-asset/**');
      assert.equal(failedTrees,1);
      assert.deepEqual(writes,['section-retry.tex','retry.txt','retry.txt']);
      assert.deepEqual(builds,['main.tex']);
      console.log('PASS partial upload retry rebuilds once despite a failed file tree refresh');
    }
    {
      // Drop an actual write acknowledgement. The first verification is
      // unavailable, then returns a same-size mismatch, then the real file.
      const requests=[];
      let checks=0;
      await page.route('**/new-asset/**',async route=>{
        requests.push(route.request().url().split('/').pop());
        if(requests.length>1)return route.continue();
        assert.equal((await route.fetch()).status(),200);
        return route.abort();
      });
      await page.route('**/output/receipt.bin',async route=>{
        checks++;
        if(checks===1)return route.abort();
        if(checks===2)return route.fulfill({body:Buffer.from([0,1,2,254])});
        return route.continue();
      });
      await page.evaluate(()=>document.getElementById('btn-upload-file').click());
      const files=[{name:'receipt.bin',mimeType:'application/octet-stream',buffer:Buffer.from([0,1,2,255])},
        {name:'after-receipt.tex',mimeType:'text/plain',buffer:Buffer.from('next')}];
      await page.locator('.upload-drop input').first().setInputFiles(files);
      await page.locator('#af-error').filter({hasText:'Upload unconfirmed'}).waitFor({timeout:5000});
      await page.click('.upload-submit');
      await page.locator('#af-error').filter({hasText:'Could not verify'}).waitFor({timeout:5000});
      assert.deepEqual(requests,['receipt.bin']);
      assert.equal(await page.locator('.upload-drop li').count(),2);
      await page.click('.upload-submit');
      await modal.waitFor({state:'hidden',timeout:6000});
      assert.deepEqual(requests,['receipt.bin','after-receipt.tex']);
      assert.equal(checks,3);
      await fileRow('after-receipt.tex').waitFor({timeout:4000});
      await page.unroute('**/output/receipt.bin');
      await page.unroute('**/new-asset/**');
      console.log('PASS lost binary upload receipt survives verification failure, rejects mismatched bytes and resumes without rewriting');
    }
    {
      const chooseFigure=async name=>{
        await page.locator('.paper-menus .menubar-item').filter({hasText:'Insert'}).click({timeout:4000});
        await page.locator('.desk-menu .menu-item:visible').filter({hasText:'Figure'}).first().click({timeout:4000});
        const selected=page.waitForEvent('filechooser',{timeout:5000});
        await page.locator('.desk-menu .menu-item:visible').filter({hasText:'From computer'}).click({timeout:4000});
        await (await selected).setFiles({name,mimeType:'image/png',buffer:Buffer.from('test image')});
      };
      let release;
      const gate=new Promise(resolve=>{release=resolve});
      await page.route('**/new-asset/slow.png',async route=>{await gate;await route.continue()});
      const started=page.waitForRequest('**/new-asset/slow.png',{timeout:8000});
      await editor.focus();
      await page.keyboard.press('Control+Home');
      await chooseFigure('slow.png');
      await started;
      await editor.focus();
      await page.keyboard.press('ArrowRight');
      release();
      await page.locator('.toast').filter({hasText:'Insert from project files'}).waitFor({timeout:6000});
      assert.doesNotMatch(await editor.innerText(),/slow\.png/);
      await page.unroute('**/new-asset/slow.png');
      await chooseFigure('ready.png');
      await editor.filter({hasText:'ready.png'}).waitFor({timeout:6000});
      await page.keyboard.press('Control+z');
      await editor.filter({hasText:'ready.png'}).waitFor({state:'detached',timeout:4000});
      console.log('PASS figure uploads use create-only writes and only insert into an unchanged selection');
    }
    {
      await page.evaluate(()=>document.getElementById('tab-search').click());
      const search=page.locator('#project-search-input');
      for (const cancelBy of ['input', 'focus']) {
        await search.fill('windowTest');
        await search.press('Enter');
        const marks=page.locator('#search-results mark');
        await marks.nth(1).waitFor({state:'attached',timeout:5000});
        assert.deepEqual(await marks.evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.column))),[0,410]);
        const original=await page.locator('.editor-tab-pane.active').getAttribute('data-path');
        let release;
        const gate=new Promise(resolve=>{release=resolve});
        await page.route('**/sync',async route=>{
          if(route.request().postDataJSON().file==='upload.tex')await gate;
          await route.continue();
        });
        const pending=page.waitForRequest(r=>r.url().endsWith('/sync')&&r.postDataJSON().file==='upload.tex',{timeout:5000});
        await marks.last().evaluate(mark=>mark.click());
        const read=await pending;
        if (cancelBy === 'input') await search.fill('changed query');
        else await search.click();
        release();
        await (await read.response()).finished();
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        assert.equal(await page.locator('.editor-tab-pane.active').getAttribute('data-path'),original);
        if (cancelBy === 'focus') {
          assert.ok(await search.evaluate(el=>el===document.activeElement));
          assert.equal(await marks.count(),2);
        }
        await page.unroute('**/sync');
      }
      console.log('PASS long lines show distant matches and canceled search navigation cannot switch files');
      await search.fill('searchNeedle');
      await search.press('Enter');
      await page.locator('#search-results mark').first().waitFor({timeout:5000});
      assert.deepEqual(await page.locator('#search-results mark').allTextContents(),['searchNeedle','searchNeedle']);
      await page.locator('#search-results mark').first().evaluate(mark=>mark.click());
      await expectSearchSelection(page,'.editor-tab-pane.active .cm-content');
      // Return to the search field as a user would after a jump. Check
      // focus and input independently of the regex button and preview.
      await search.click();
      assert.ok(await search.evaluate(el=>el===document.activeElement));
      await search.fill('x{400}');
      assert.equal(await search.inputValue(),'x{400}');
      await page.locator('#search-regex').evaluate(b=>b.click());
      const longHit=page.locator('#search-results [data-file="upload.tex"] mark[data-clipped]').first();
      // The status is shared by successive searches. Wait for this query's
      // clipped preview, then verify that navigation selects the full match.
      assert.equal(await search.inputValue(),'x{400}');
      assert.equal(await page.locator('#search-regex').getAttribute('aria-pressed'),'true');
      try {
        await longHit.waitFor({state:'attached',timeout:10000});
      } catch (error) {
        const scan=await page.evaluate(()=>({
          status:document.getElementById('search-status').textContent,
          hits:Array.from(document.querySelectorAll('#search-results mark')).slice(0,5).map(mark=>({
            expectedFile:mark.closest('[data-file]')?.dataset.file==='upload.tex',
            column:mark.dataset.column,length:mark.textContent.length,clipped:mark.hasAttribute('data-clipped')
          }))
        }));
        throw new Error('Missing clipped regex preview '+JSON.stringify(scan),{cause:error});
      }
      assert.equal(await longHit.getAttribute('data-column'),'0');
      assert.equal(await longHit.textContent(),'x'.repeat(300));
      await longHit.evaluate(mark=>mark.click());
      await page.waitForFunction(async()=>{
        const {EditorView}=await import('/vendor/cm-view.js');
        const state=EditorView.findFromDOM(document.querySelector('.editor-tab-pane.active .cm-content')).state;
        const hit=state.selection.main;
        return state.sliceDoc(hit.from,hit.to)==='x'.repeat(400);
      },null,{timeout:4000});
      await search.press('Escape');
      await page.locator('#search-regex').evaluate(b=>b.click());
      console.log('PASS a clipped regex preview selects the entire 400-character match');
      await page.locator('.editor-tab[title="main.tex"]').first().evaluate(el=>el.click(),undefined,{timeout:4000});
      await page.locator('.editor-tab-pane.active .cm-content').filter({hasText:'immediate export test'}).waitFor();
      console.log('PASS project search selects the actual match beyond column 300');
      // Simulate a disk search that has not yet observed the active editor's changes.
      await page.route('**/search?*',route=>route.fulfill({json:{results:{},total:0}}));
      await search.fill('immediate export test');
      await search.press('Enter');
      await page.locator('#search-results mark').filter({hasText:'immediate export test'}).first().waitFor({timeout:5000});
      await page.unroute('**/search?*');
      await search.press('Escape');
      assert.equal(await page.locator('#search-results mark').count(),0);
      await page.evaluate(()=>document.getElementById('tab-files').click());
      console.log('PASS search uses open buffers and shows matches beyond column 300');
    }
    {
      const calls=[];
      let release;
      const delay=new Promise(resolve=>{release=resolve});
      await page.route('**/git/log',route=>route.fulfill({json:['aaa','bbb'].map(hash=>({
        hash,author:'Example',message:hash,date:'2026-01-01'
      }))}));
      await page.route('**/git/diff?commit=*',async route=>{
        const hash=new URL(route.request().url()).searchParams.get('commit');
        calls.push(hash);
        if(hash==='aaa')await delay;
        await route.fulfill({body:'@@ -1 +1 @@\n-old\n+'+hash});
      });
      const clickHidden=selector=>page.locator(selector).first().evaluate(el=>el.click(),undefined,{timeout:4000});
      await clickHidden('#git-tab-history');
      await clickHidden('.git-log-entry');
      await clickHidden('.git-log-entry:last-child');
      await page.waitForFunction(()=>document.querySelector('#diff-content').textContent.includes('bbb'),null,{timeout:4000});
      const finished=page.waitForResponse('**/git/diff?commit=aaa');
      release();
      await (await finished).finished();
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      assert.match(await page.locator('#diff-content').textContent(),/bbb/);
      const refreshed=page.waitForResponse('**/git/diff?commit=bbb',{timeout:4000});
      await clickHidden('#btn-diff-refresh');
      await refreshed;
      assert.deepEqual(calls,['aaa','bbb','bbb']);
      await page.route('**/git/diff?commit=bbb',route=>route.fulfill({body:[
        'diff --git a/main.tex b/main.tex','--- a/main.tex','+++ b/main.tex',
        '@@ -8,2 +8,2 @@','--- old','\\ No newline at end of file','+++ new',' next',
        'diff --git a/fig.png b/fig.png','Binary files a/fig.png and b/fig.png differ',''
      ].join('\n')}));
      await clickHidden('#btn-diff-refresh');
      const diff=page.locator('#diff-content');
      await diff.locator('.diff-code').filter({hasText:'Binary files'}).waitFor({state:'attached',timeout:4000});
      assert.deepEqual(await diff.locator('.diff-row-del td').allTextContents(),['8','','--- old']);
      assert.deepEqual(await diff.locator('.diff-row-add td').allTextContents(),['','8','+++ new']);
      assert.deepEqual(await diff.locator('tr').filter({hasText:'next'}).locator('td').allTextContents(),['9','9',' next']);
      await page.unroute('**/git/diff?commit=bbb');
      console.log('PASS Git diff preserves header-like content, line numbers and binary file information');
      await clickHidden('#btn-diff-close');
      await clickHidden('#git-tab-changes');
      await page.unroute('**/git/log');
      await page.unroute('**/git/diff?commit=*');
      console.log('PASS Git diff ignores late commits and refreshes the selected commit');
      const status='**/git/status?include_artifacts=1';
      await page.route(status,route=>route.fulfill({json:{git:true,branch:'test',files:[
        {path:'main.tex',status:'M'},{path:'notes.tex',status:'M'}
      ]}}));
      const refresh=async()=>{
        const response=page.waitForResponse(status,{timeout:4000});
        await clickHidden('#btn-git-refresh');
        await (await response).finished();
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      };
      await refresh();
      const notes='#git-files input[data-path="notes.tex"]';
      await clickHidden(notes);
      await refresh();
      assert.equal(await page.locator(notes).isChecked(),false);
      let finishCommit;
      const gate=new Promise(resolve=>{finishCommit=resolve});
      const commits=[];
      await page.route('**/git/commit',async route=>{
        commits.push(route.request().postDataJSON());
        await gate;
        await route.fulfill({json:{success:true}});
      });
      const commit='#btn-git-commit-selected';
      const message=page.locator('#git-commit-msg');
      await message.evaluate(el=>el.value='first');
      const started=page.waitForRequest('**/git/commit',{timeout:5000});
      await clickHidden(commit);
      await started;
      await clickHidden(commit);
      await message.evaluate(el=>el.value='next');
      finishCommit();
      await page.waitForFunction(()=>!document.querySelector('#btn-git-commit-selected').disabled,null,{timeout:4000});
      assert.deepEqual(commits,[{message:'first',files:['main.tex']}]);
      assert.equal(await message.inputValue(),'next');
      await message.evaluate(el=>el.value='');
      await page.unroute('**/git/commit');
      await page.unroute(status);
      let switches=0;
      await page.route('**/git/branches',route=>route.fulfill({json:{current:'main',local:['main','test'],remote:[]}}));
      await page.route(status,route=>route.fulfill({json:{git:true,files:[{path:'main.tex'}]}}));
      await page.route('**/git/stash',route=>route.fulfill({json:{success:false,message:'Stash failed'}}));
      await page.route('**/git/branches/switch',route=>{switches++;return route.fulfill({json:{success:false}})});
      await clickHidden('#git-branch-btn');
      await clickHidden('.git-branch-item:not(.current)');
      await page.locator('#dirty-stash').evaluate(b=>b.onclick());
      assert.equal(switches,0);
      assert.ok(await page.locator('#app').evaluate(app=>!app.inert));
      for(const suffix of ['branches','stash','branches/switch'])await page.unroute('**/git/'+suffix);
      console.log('PASS Git stash failure leaves the branch and editor intact');
      await page.unroute(status);
      await page.route('**/git/worktrees',route=>route.fulfill({json:[
        {branch:'main',is_main:true,path:'one',head:'111'}, {branch:'draft',is_main:false,path:'two',head:'222'}
      ]}));
      await page.route('**/git/worktrees/switch',route=>route.fulfill({json:{success:false,message:'Cannot switch'}}));
      await clickHidden('#git-tab-versions');
      await page.locator('.git-worktree-item:not(.current)').waitFor({state:'attached'});
      const before=await editor.innerText();
      await editor.focus();
      await page.keyboard.press('Control+Home');
      await page.keyboard.insertText('% keep draft ');
      const switched=page.waitForResponse('**/git/worktrees/switch',{timeout:4000});
      await clickHidden('.git-worktree-item:not(.current)');
      await clickHidden('.git-dialog-buttons button:nth-child(2)');
      await (await switched).finished();
      await page.waitForFunction(()=>!document.querySelector('#app').inert);
      assert.equal(await page.locator('#editor-tabs .editor-tab.active.dirty').count(),1);
      assert.match(await editor.innerText(),/keep draft/);
      await editor.focus();
      await page.keyboard.press('Control+z');
      assert.equal(await editor.innerText(),before);
      await page.unroute('**/git/worktrees');
      await page.unroute('**/git/worktrees/switch');
      await clickHidden('#git-tab-changes');
      console.log('PASS rejected worktree switch retains unsaved text, dirty marker and undo history');
      console.log('PASS Git refresh keeps exclusions and delayed commit preserves next draft');
    }
    let versionPolls=0;
    await page.route('**/versions?*',async route=>{
      versionPolls++;
      await page.waitForTimeout(2300);
      await route.continue();
    });
    await page.locator('.desk-action.clock').first().click();
    await page.locator('.version-window .vfile').first().waitFor({timeout:6000});
    assert.equal(versionPolls,1);
    await page.unroute('**/versions?*');
    {
      const row=page.locator('.version-window .version-row').first();
      const id=await row.getAttribute('data-version');
      await row.locator('.version-tag').click();
      await page.locator('.version-pop button').filter({hasText:'Label this version'}).click();
      const form=page.locator('.version-label-form');
      const input=form.locator('input');
      await input.fill('My label');
      const label=async (expected_label,label)=>page.evaluate(async ({id,expected_label,label})=>{
        const {workspaceFetch}=await import('/static/js/workspace-request.js?v=1');
        const res=await workspaceFetch('/api/projects/Welcome/versions/'+id,{
          method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({expected_label,label})
        });
        return res.status;
      },{id,expected_label,label});
      assert.equal(await label('','Another editor'),200);
      await form.locator('button.positive').click();
      await page.locator('.team-dialog .team-error').filter({hasText:'changed elsewhere'}).waitFor({timeout:5000});
      assert.equal(await input.inputValue(),'My label');
      assert.equal(await form.locator('button.positive').isDisabled(),true);
      await form.getByText('Cancel').click();
      assert.equal(await label('','Another editor'),200);
      assert.equal(await label('',''),409);
      assert.equal(await label('Another editor',''),200);
      console.log('PASS conflicting version labels keep the draft and protect the other editor’s change');
    }
    {
      let fail=true;
      await page.route('**/versions?*',async route=>{
        if(fail)return route.fulfill({status:503,json:{error:'History unavailable'}});
        await route.continue();
      });
      await page.locator('.version-tabs button').last().click();
      const retry=page.locator('.version-preview button').filter({hasText:'Retry'});
      await retry.waitFor({timeout:4000});
      assert.equal(await page.locator('.version-window .version-row,.version-window .vfile,.version-window .vline').count(),0);
      assert.equal(await page.locator('.version-window .restore').isVisible(),false);
      fail=false;
      await retry.click();
      await page.locator('.version-window .vfile').first().waitFor({timeout:5000});
      await page.unroute('**/versions?*');
      await page.route('**/versions/*?*',route=>route.fulfill({status:503,json:{error:'Version unavailable'}}));
      await page.locator('.version-window .vfile').first().click();
      await retry.waitFor({timeout:4000});
      await page.unroute('**/versions/*?*');
      await retry.click();
      await page.locator('.version-window .vfile').first().waitFor({timeout:5000});
      console.log('PASS history filter clears stale controls and both list and file errors can be retried');
      let detailReads=0;
      await page.route('**/versions/*?*',route=>{detailReads++;return route.abort()});
      await page.route('**/versions?*',route=>route.fulfill({json:{
        latest:[1,1700000000],versions:[{id:1,time:1700000000,label:'',changed:[]}],more:false
      }}));
      await page.locator('.version-tabs button').first().click();
      await page.locator('.version-preview').filter({hasText:'No files in this version.'}).waitFor({timeout:4000});
      assert.equal(detailReads,0);
      assert.equal(await page.locator('.version-window .restore').isVisible(),false);
      // The All tab can poll again before Playwright clicks Labeled. Keep
      // its empty response installed, and only change the labeled fixture.
      await page.unroute('**/versions/*?*');
      let loads=0,labels=0;
      await page.route('**/versions?*',route=>new URL(route.request().url()).searchParams.get('labels')!=='1'
        ?route.fallback():route.fulfill({json:{
        latest:[8,1700000000],versions:[{id:8,time:1700000000,label:'Revision '+(++labels),changed:['main.tex']}],more:false
      }}));
      await page.route('**/versions/*?*',async route=>{
        loads++;
        await page.waitForTimeout(2250);
        await route.fulfill({json:{path:'main.tex',paths:['main.tex'],current:true,text:'Slow preview',diff:[]}});
      });
      await page.locator('.version-tabs button').last().click();
      await page.locator('.version-preview .vline').filter({hasText:'Slow preview'}).waitFor({timeout:5000});
      await page.locator('.version-row .tag').filter({hasText:'Revision 2'}).waitFor({timeout:5000});
      assert.equal(loads,1);
      await page.unroute('**/versions?*');
      await page.unroute('**/versions/*?*');
      console.log('PASS slow history preview survives polling and label updates without reloading');
      console.log('PASS empty initial history does not request a nonexistent file');
    }
    await page.locator('.version-window .back').click();
    {
      const before=await page.locator('.editor-tab-pane.active').getAttribute('data-path');
      const prior=await page.evaluate(async()=>{
        const {workspaceFetch}=await import('/static/js/workspace-request.js?v=1');
        const root='/api/projects/Welcome/';
        const data=await (await workspaceFetch(root+'versions?limit=1')).json();
        const res=await workspaceFetch(root+'files/after-receipt.tex',{
          method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({content:'second draft'})
        });
        if(!res.ok)throw Error('Failed to prepare a version');
        return data.latest[0];
      });
      // A tree click can still be fetching the old file when Restore runs.
      let releaseOld,notifyOld,reads=0;
      const pendingOld=new Promise(resolve=>{releaseOld=resolve});
      const captured=new Promise(resolve=>{notifyOld=resolve});
      await page.route('**/sync',async route=>{
        const req=route.request().postDataJSON();
        if(req.file!=='after-receipt.tex'||req.base!==undefined||++reads!==1)return route.continue();
        const response=await route.fetch();
        notifyOld((await response.json()).content);
        await pendingOld;
        await route.fulfill({response});
      });
      await fileRow('after-receipt.tex').evaluate(b=>b.click());
      assert.equal(await captured,'second draft');
      await page.locator('.desk-action.clock').first().click();
      await page.locator('.version-row[data-version="'+prior+'"] .version-time').click({timeout:5000});
      await page.locator('.vfile[title="after-receipt.tex"]').click({timeout:5000});
      const restore=page.locator('.version-window .restore');
      await restore.waitFor({timeout:5000});
      let puts=0,checks=0,treeFailures=0;
      await page.route('**/Welcome/files/after-receipt.tex',async route=>{
        if(route.request().method()==='GET'){checks++;return route.continue()}
        if(++puts===1)return route.fulfill({status:503,json:{error:'Restore unavailable'}});
        assert.equal((await route.fetch()).status(),200);
        return route.abort();
      });
      await page.route('**/Welcome/files',route=>{
        treeFailures++;
        return route.fulfill({status:503,json:{error:'Tree unavailable'}});
      });
      const confirmRestore=async()=>{
        await restore.click({timeout:4000});
        await page.locator('.ever-confirm .confirm-accept').click({timeout:4000});
      };
      await confirmRestore();
      await page.locator('.version-warning').filter({hasText:'Restore unavailable'}).waitFor({timeout:5000});
      await confirmRestore();
      try{
        await page.locator('.version-window').waitFor({state:'hidden',timeout:5000});
        assert.equal(reads,2);
      }finally{releaseOld()}
      await page.unroute('**/sync');
      await page.locator('.toast').filter({hasText:'File list could not be refreshed'}).waitFor({timeout:5000});
      assert.equal(await editor.innerText(),'next');
      assert.equal(puts,2);
      assert.equal(checks,2);
      assert.ok(treeFailures);
      await page.unroute('**/Welcome/files');
      await page.unroute('**/Welcome/files/after-receipt.tex');
      await page.locator('.editor-tab.active .editor-tab-close').click();
      assert.equal(await page.locator('.editor-tab-pane.active').getAttribute('data-path'),before);
      console.log('PASS a restore can be retried after failure and survives a lost receipt plus an unavailable file tree');
    }
    console.log('PASS history loads even when the server takes longer than the poll interval');
    {
      await page.evaluate(()=>document.getElementById('tab-files').click());
      await fileRow('ready.png').evaluate(el=>el.click());
      const preview=page.locator('.editor-tab-pane.active[data-path="ready.png"]');
      await preview.waitFor({timeout:5000});
      await page.locator('.editor-tab[title="main.tex"]').first().evaluate(el=>el.click());
      const notes=[{id:1,file:'copy-check.txt',line:1,body:'Open copied source',email:'member@example.org'}];
      await page.route('**/account/teams/manage',route=>route.fulfill({json:{notes}}));
      let release;
      const gate=new Promise(resolve=>{release=resolve});
      await page.route('**/Welcome/sync',async route=>{
        if(route.request().postDataJSON().file==='copy-check.txt')await gate;
        await route.continue();
      });
      await page.click('.team-comments');
      await page.locator('.editor-tab[title="ready.png"]').first().evaluate(el=>el.click());
      await preview.waitFor({timeout:5000});
      const overview=page.waitForRequest(r=>r.url().endsWith('/Welcome/sync')&&r.postDataJSON().overview,{timeout:5000});
      await page.locator('.review-switch button').last().click();
      assert.match((await overview).postDataJSON().file,/\.tex$/);
      console.log('PASS review overview uses a text document while a project figure is active');
      const pending=page.waitForRequest(r=>r.url().endsWith('/Welcome/sync')&&r.postDataJSON().file==='copy-check.txt',{timeout:5000});
      await page.locator('.review-card').filter({hasText:'Open copied source'}).locator('button').first().click();
      const read=await pending;
      try{
        await page.evaluate(()=>document.getElementById('tab-files').click());
      }finally{release()}
      await (await read.response()).finished();
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      assert.equal(await preview.count(),1);
      await page.unroute('**/Welcome/sync');
      await page.unroute('**/account/teams/manage');
      await page.locator('.editor-tab.active .editor-tab-close').click();
      await page.locator('.editor-tab[title="main.tex"]').first().evaluate(el=>el.click());
      console.log('PASS closing Review cancels a delayed cross-file comment jump');
    }
    {
      let reviewPolls=0,activeWrites=0,peakWrites=0;
      const notes=[1,2].map(id=>({file:'main.tex',line:1,id,body:'Delayed review '+id,email:'member@example.org'}));
      await page.route('**/account/teams/manage',async route=>{
        const req=route.request().postDataJSON();
        if(req.action==='resolve'){
          peakWrites=Math.max(peakWrites,++activeWrites);
          notes.find(note=>note.id===req.id).resolved=true;
          const snapshot=structuredClone(notes);
          if(req.id===1)await page.waitForTimeout(300);
          activeWrites--;
          return route.fulfill({json:{notes:snapshot}});
        }
        if(++reviewPolls===1)await page.waitForTimeout(3300);
        await route.fulfill({json:{notes}});
      });
      await page.click('.team-comments');
      await page.locator('.review-card').filter({hasText:'Delayed review'}).first().waitFor({timeout:5500});
      assert.equal(reviewPolls,1);
      await page.locator('.review-card').evaluateAll(cards=>cards.forEach(c=>c.querySelector('button:last-child').click()));
      await page.locator('.review-card').first().waitFor({state:'detached',timeout:2500});
      assert.equal(peakWrites,1);
      assert.ok(notes.every(n=>n.resolved));
      console.log('PASS consecutive review decisions preserve both changes');
      await page.unroute('**/account/teams/manage');
      console.log('PASS slow review requests render before the next poll');
    }
    // A draft must still track its source while the file tree is open.
    await editor.focus();
    await page.keyboard.press('Control+Home');
    await page.keyboard.press('Shift+End');
    await page.locator('.desk-action.addNote').first().evaluate(b=>b.click());
    const commentDraft=page.locator('.review-compose textarea');
    await commentDraft.fill('Keep anchor',{timeout:5000});
    await page.evaluate(()=>document.getElementById('tab-files').click());
    await editor.focus();
    await page.keyboard.press('Control+Home');
    await page.keyboard.insertText('% new line\n');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.insertText('anchor-change');
    await page.click('.team-comments');
    assert.equal(await commentDraft.inputValue(),'Keep anchor');
    await page.waitForFunction(()=>document.querySelector('.review-compose')?.ariaLabel?.endsWith(' · 2'),null,{timeout:5000});
    const highlight=editor.locator('.review-anchor');
    await highlight.first().waitFor({timeout:4000});
    assert.match((await highlight.allTextContents()).join(''),/anchor-change/);
    let posted,firstNote;
    await page.route('**/account/teams/manage',route=>{
      const body=route.request().postDataJSON();
      if(body.action!=='comment')return route.continue();
      if(!firstNote){firstNote=body;return route.abort()}
      posted=body;
      return route.fulfill({json:{notes:[]}});
    });
    await page.locator('.review-compose button.positive').click();
    await page.locator('.team-error:not(:empty)').waitFor({timeout:5000});
    await page.locator('.review-compose button.positive').click();
    await commentDraft.waitFor({state:'detached',timeout:6000});
    assert.ok(firstNote.deliveryId);
    assert.equal(posted.deliveryId,firstNote.deliveryId);
    assert.equal(posted.line,2);
    assert.equal(posted.column,0);
    assert.match(posted.quote,/anchor-change/);
    await page.unroute('**/account/teams/manage');
    console.log('PASS unsent review follows edits made while sidebar is closed');
    const movedComment=await page.evaluate(async()=>{
      const {collaboration}=await import('/static/js/team.js?v=review29');
      const {moveCommentDraft}=await import('/static/js/review-panel.js?v=review28');
      const S={projectName:'draft-test',activeTab:'old.tex',editors:new Map(),modified:new Set()};
      let resume,posted=false;
      const team=collaboration({S,language:()=> 'en',WidgetType:class {},
        StateEffect:{define:()=>({})},StateField:{define:()=>({})},
        save:()=>new Promise(resolve=>{resume=resolve}),
        api:async(_,url,request)=>{
          if(request.action==='comment')posted=true;
          return {notes:[]};
        }});
      team.comments({file:'old.tex',line:1,from:0,to:4,text:'test'});
      const panel=document.querySelector('#sidebar .team-panel:last-child');
      const input=panel.querySelector('.review-compose textarea');
      input.value='Keep my comment';
      input.dispatchEvent(new Event('input'));
      const sending=panel.querySelector('.review-compose button.positive').onclick();
      moveCommentDraft(S.projectName,'old.tex','new.tex');
      resume();
      await sending;
      const retained=input.isConnected&&!input.disabled&&input.value==='Keep my comment';
      team.closePanel();
      S.projectName='';
      return {posted,retained};
    });
    assert.deepEqual(movedComment,{posted:false,retained:true});
    console.log('PASS moving a file during save keeps the comment draft without posting to a different path');
    let pollsInFlight = 0, peakPolls = 0;
    await page.route('**/account/teams/manage', async route => {
      if (!route.request().postDataJSON().action) {
        peakPolls = Math.max(peakPolls, ++pollsInFlight);
        await page.waitForTimeout(2400);
        pollsInFlight--;
      }
      await route.continue();
    });
    await page.click('.team-chat-btn');
    await page.locator('.team-chat .chat-empty').waitFor({ timeout: 8000 });
    assert.equal(peakPolls, 1);
    await page.fill('.chat-compose textarea', 'Collaboration test');
    await page.press('.chat-compose textarea', 'Enter');
    await page.locator('.team-chat .chat-entry').first().waitFor({ timeout: 5000 });
    console.log('PASS slow chat polls do not overlap and message delivery resumes');
    await page.unroute('**/account/teams/manage');
    {
      // Deliver to the real disposable server but drop the first response.
      let lost=false;
      await page.route('**/account/teams/manage',async route=>{
        if(lost||route.request().postDataJSON().action!=='chat')return route.continue();
        lost=true;
        assert.equal((await route.fetch()).status(),200);
        return route.abort();
      });
      const input=page.locator('.chat-compose textarea');
      await input.fill('Retry once');
      await input.press('Enter');
      await page.locator('.team-error').filter({hasText:'Delivery unconfirmed'}).waitFor({timeout:5000});
      assert.equal(await input.inputValue(),'Retry once');
      const sendAgain=async()=>{
        const reply=page.waitForResponse(r=>r.url().endsWith('/teams/manage')&&r.request().postDataJSON().action==='chat',{timeout:5000});
        await input.press('Enter');
        return (await (await reply).json()).messages.filter(m=>m.body==='Retry once').length;
      };
      assert.equal(await sendAgain(),1);
      await page.locator('.chat-compose [role=status]:empty').waitFor({state:'attached'});
      await input.fill('Retry once');
      assert.equal(await sendAgain(),2);
      await page.locator('.chat-compose [role=status]:empty').waitFor({state:'attached'});
      await page.unroute('**/account/teams/manage');
      console.log('PASS a lost chat response can be retried once without suppressing a new identical message');
    }
    let releaseChat,deliveries=0;
    const delayedChat=new Promise(resolve=>{releaseChat=resolve});
    await page.route('**/account/teams/manage',async route=>{
      if(route.request().postDataJSON().action==='chat'){
        deliveries++;
        await delayedChat;
      }
      await route.continue();
    });
    const compose=page.locator('.chat-compose textarea');
    await compose.fill('Pending delivery');
    const sentChat=page.waitForRequest(req=>req.url().endsWith('/teams/manage')&&req.postDataJSON().action==='chat');
    await compose.press('Enter');
    await sentChat;
    await page.evaluate(()=>document.getElementById('tab-files').click());
    await page.click('.team-chat-btn');
    assert.equal(await compose.count(),0);
    releaseChat();
    await page.locator('.chat-entry').filter({hasText:'Pending delivery'}).waitFor({timeout:5000});
    assert.equal(await compose.inputValue(),'');
    assert.equal(deliveries,1);
    await page.unroute('**/account/teams/manage');
    {
      let fail;
      const failure=new Promise(resolve=>{fail=resolve});
      await page.route('**/account/teams/manage',async route=>{
        if(route.request().postDataJSON().action!=='chat')return route.continue();
        await failure;
        return route.abort();
      });
      await compose.fill('Unconfirmed');
      await compose.press('Enter');
      assert.equal(await compose.inputValue(),'');
      await compose.fill('Next draft');
      await page.evaluate(()=>document.getElementById('tab-files').click());
      fail();
      await page.click('.team-chat-btn');
      await page.locator('.team-error').filter({hasText:'Delivery unconfirmed'}).waitFor({timeout:5000});
      assert.equal(await compose.inputValue(),'Next draft');
      await page.click('.chat-restore');
      assert.equal(await compose.inputValue(),'Unconfirmed');
      await page.click('.chat-restore');
      assert.equal(await compose.inputValue(),'Next draft');
      await page.unroute('**/account/teams/manage');
      console.log('PASS interrupted collaborator chat preserves both drafts across a sidebar switch');
    }
    console.log('PASS reopening chat waits for delivery and clears the sent draft');
    {
      await page.click('.rail-assistant');
      await page.locator('.assistant .ai-connect').click({timeout:5000});
      await page.fill('.assistant input[type=password]','test-only');
      await page.fill('.assistant input[aria-label="Model ID"]','example/test');
      await page.locator('.assistant .positive').click();
      await page.evaluate(async()=>{
        const proof=await import('/static/js/ai-proofread.js?v=aiwrite1');
        const assistant=await import('/static/js/model-assistant.js?v=draft5');
        proof.configureProofreading('another-project',async()=>'[]');
        assistant.refreshProofreading('another-project');
        if(!proof.activeFor('another-project'))throw Error('Proofreading moved to the chat project');
        const savedFetch=window.fetch;
        let attempts=0;
        try{
          window.fetch=async(url,...args)=>{
            if(!String(url).startsWith('https://api-inference.modelscope.cn/'))return savedFetch(url,...args);
            return Response.json({choices:[{finish_reason:++attempts===1?'length':'stop',message:{content:'[]'}}]});
          };
          const block=proof.paragraph('This is an English paragraph.',2);
          const check=()=>proof.proofread('another-project',block,new AbortController().signal);
          const failure=await check().then(()=>null,e=>e.message);
          if(failure!=='truncated')throw Error('Truncated proofreading was accepted');
          await check();await check();
          if(attempts!==2)throw Error('Proofreading retry or cache failed');
        }finally{window.fetch=savedFetch}
        proof.configureProofreading(null,null);
        assistant.refreshProofreading('another-project');
        if(proof.activeFor('another-project'))throw Error('Proofreading enabled without opt-in');
        const original=window.fetch;
        let count=0;
        window.fetch=(url,...args)=>{
          if(!String(url).startsWith('https://api-inference.modelscope.cn/'))return original(url,...args);
          return Promise.resolve(Response.json({choices:[{finish_reason:[1,4].includes(++count)?'length':'stop',message:{content:'Mock response'}}]}));
        };
        window.restoreFetch=()=>{window.fetch=original;delete window.restoreFetch};
      });
      await page.evaluate(async()=>{
        const first=window.everConfirm('First','Continue');
        if(await window.everConfirm('Overlap','Continue'))throw Error('Overlap approved');
        document.querySelector('.ever-confirm .confirm-cancel').click();
        // Reopen in the same task, before the browser dispatches 'close'.
        const second=window.everConfirm('Second','Continue');
        const active=document.querySelector('.ever-confirm[open]');
        if(!active||active.querySelector('#ever-confirm-message').textContent!=='Second')
          throw Error('Dismissed modal blocked the next action');
        active.querySelector('.confirm-accept').click();
        if(await first||!await second)throw Error('Modal decision went to the wrong caller');
      });
      console.log('PASS dismissed confirmation does not block an immediate follow-up');
      const prompt=page.locator('.assistant .ai-composer textarea');
      await prompt.fill('Test retry');
      await prompt.press('Enter');
      await page.locator('.team-error').filter({hasText:'output limit'}).waitFor({timeout:4000});
      assert.equal(await prompt.inputValue(),'Test retry');
      await prompt.press('Enter');
      await page.locator('.assistant article').filter({hasText:'Mock response'}).waitFor({timeout:4000});
      assert.equal(await page.locator('.assistant article').count(),2);
      await page.locator('.assistant .ai-attach').click();
      const chooser=page.waitForEvent('filechooser',{timeout:5000});
      await page.locator('.assistant .ai-upload').click();
      await (await chooser).setFiles({name:'batch.txt',mimeType:'text/plain',buffer:Buffer.alloc(48100,65)});
      await page.locator('.assistant .ai-files button').waitFor({timeout:4000});
      await prompt.fill('Two batches');
      await page.locator('#sidebar-team .side-title [aria-label="New chat"]').click({timeout:4000});
      await page.locator('.ever-confirm .confirm-cancel').click({timeout:4000});
      assert.equal(await prompt.inputValue(),'Two batches');
      assert.equal(await page.locator('.assistant article').count(),2);
      assert.equal(await page.locator('.assistant .ai-files button').count(),1);
      console.log('PASS cancelling New chat preserves ModelScope draft, history and attachment');
      for(const retry of [false,true]){
        await prompt.press('Enter');
        await page.locator('.ever-confirm .confirm-accept').click({timeout:4000});
        await page.waitForFunction(()=>!document.querySelector('.assistant textarea').disabled,null,{timeout:4000});
        assert.equal(await prompt.inputValue(),retry?'':'Two batches');
        assert.equal(await page.locator('.assistant article').count(),retry?5:2);
        assert.equal(await page.locator('.assistant .ai-files button').count(),retry?0:1);
      }
      await page.evaluate(()=>window.restoreFetch());
      console.log('PASS retrying a failed second batch commits the prompt and both replies once');
      console.log('PASS proofreading keeps project scope and truncated ModelScope turns can be retried');
    }
    await page.click('.rail-integrations');
    await page.locator('.connections input[type=file]').setInputFiles({
      name:'broken.bib',mimeType:'text/plain',buffer:Buffer.from('@book{bad,title={Open}')
    });
    await page.locator('.team-error').filter({hasText:'complete BibTeX'}).waitFor({timeout:5000});
    let releaseBib;
    const bibGate=new Promise(resolve=>{releaseBib=resolve});
    await page.route('**/files/added.bib',async route=>{await bibGate;await route.continue()});
    let createdBib=0;
    await page.route('**/new-asset/added.bib',async route=>{
      createdBib++;
      assert.ok((await route.fetch()).ok());
      await route.abort();
    });
    await page.locator('.connections input[type=file]').setInputFiles({
      name:'added.bib',mimeType:'text/plain',buffer:Buffer.from('@book{sample,title={Paper}}')
    });
    await page.locator('.ref-tabs').waitFor();
    await page.unroute('**/new-asset/added.bib');
    assert.equal(createdBib,1);
    console.log('PASS a lost bibliography upload receipt is verified without a second write');
    console.log('PASS bibliography import uses exclusive creation');
    await page.locator('.ref-add').click();
    const draftBib=page.locator('.ref-form textarea');
    await draftBib.fill('@book{bad,title={Open}');
    releaseBib();
    await page.waitForFunction(()=>document.querySelector('.ref-form select')?.value==='added.bib',null,{timeout:5000});
    await page.unroute('**/files/added.bib');
    assert.equal(await draftBib.inputValue(),'@book{bad,title={Open}');
    await page.locator('.ref-form .positive').click();
    await page.locator('.team-error').filter({hasText:'complete BibTeX'}).waitFor({timeout:5000});
    await draftBib.fill('@book{later,title={Draft}}');
    await page.route('**/files/added.bib',route=>route.fulfill({json:{content:'@book{later,title={New}}'}}));
    await page.locator('.ref-form .positive').click();
    await page.locator('.team-error').filter({hasText:'Duplicate key: later'}).waitFor({timeout:5000});
    await page.unroute('**/files/added.bib');
    assert.equal(await draftBib.inputValue(),'@book{later,title={Draft}}');
    console.log('PASS slow bibliography loads keep drafts and recheck collaborators’ keys');
    await page.route('**/files/added.bib',route=>route.fulfill({status:503,json:{error:'Unavailable'}}));
    await page.locator('.ref-form .positive').click();
    await page.waitForFunction(()=>document.querySelector('.team-panel .team-error')?.textContent&&!document.querySelector('.ref-form textarea')?.readOnly,null,{timeout:5000});
    assert.equal(await draftBib.inputValue(),'@book{later,title={Draft}}');
    await page.unroute('**/files/added.bib');
    await page.locator('.ref-form .positive').click();
    await page.locator('.ref-title').filter({hasText:'Draft'}).waitFor({timeout:5000});
    assert.equal(await page.locator('.ref-title').filter({hasText:'Paper'}).count(),1);
    await page.locator('.ref-add').click();
    await draftBib.fill('@article{retrybib,title={Retry save test}}');
    let interrupted=0;
    await page.route('**/sync',route=>{
      const data=route.request().postDataJSON();
      if(data.file!=='added.bib'||!data.changes)return route.continue();
      interrupted++;
      return route.fulfill({status:503,json:{error:'Temporary sync failure'}});
    });
    const append=page.locator('.ref-form .positive');
    await append.click();
    await append.filter({hasText:'Retry save'}).waitFor({timeout:5000});
    assert.ok(interrupted);
    assert.equal(await draftBib.inputValue(),'@article{retrybib,title={Retry save test}}');
    await page.unroute('**/sync');
    await append.click();
    await page.locator('.ref-title').filter({hasText:'Retry save test'}).waitFor({timeout:5000});
    const savedBib=await page.evaluate(async()=>{
      const {workspaceFetch}=await import('/static/js/workspace-request.js?v=1');
      return (await (await workspaceFetch('/api/projects/Welcome/files/added.bib')).json()).content;
    });
    assert.equal(savedBib.split('retrybib').length,2);
    console.log('PASS retrying a bibliography sync saves the existing edit without inserting it twice');
    await editor.focus();
    await page.keyboard.press('Control+Home');
    await page.keyboard.insertText('% Heading added later\n');
    await page.locator('.ref-title').filter({hasText:'Retry save test'}).click();
    await page.waitForFunction(async()=>{
      const {EditorView}=await import('/vendor/cm-view.js');
      const {state}=EditorView.findFromDOM(document.querySelector('.editor-tab-pane.active .cm-content'));
      return state.doc.lineAt(state.selection.main.head).text.startsWith('@article{retrybib,');
    },null,{timeout:4000});
    await page.locator('.ref-card input[aria-label="retrybib"]').check();
    await editor.evaluate(async node=>{
      const {EditorView}=await import('/vendor/cm-view.js');
      const view=EditorView.findFromDOM(node);
      const from=view.state.doc.toString().indexOf('retrybib');
      view.dispatch({changes:{from,to:from+8,insert:'renamedKey'},userEvent:'input'});
    });
    await page.locator('.editor-tab[title="main.tex"]').first().evaluate(el=>el.click(),undefined,{timeout:4000});
    const originalSource=await editor.innerText();
    await page.locator('.ref-actions .positive').click();
    await page.locator('.team-error').filter({hasText:'Bibliography changed'}).waitFor({timeout:5000});
    assert.equal(await editor.innerText(),originalSource);
    await page.locator('.ref-card input[aria-label="renamedKey"]').waitFor({state:'attached',timeout:4000});
    console.log('PASS bibliography navigation tracks moved entries and rejects stale citation keys without touching the source');
    console.log('PASS failed bibliography refresh keeps input and retry appends once');

    await page.evaluate(()=>{
      const key='everleaf.extension.'+document.documentElement.dataset.workspace+'.claude';
      localStorage.setItem(key,'example-model');
      localStorage.setItem(key+'.mode','cli');
      sessionStorage.setItem(key,'test-only');
    });
    let releaseSave,loads=0,revision=1;
    const waitForSave=new Promise(resolve=>{releaseSave=resolve});
    await page.route('**/account/extension-chats',async route=>{
      const {op}=route.request().postDataJSON();
      if(op==='save'){
        await waitForSave;
        return route.fulfill({json:{version:++revision}});
      }
      loads++;
      await route.fulfill({json:{projectId:'example',active:'demo',rows:[{chat:'demo',version:revision}],
        body:{messages:[{role:'user',content:'Saved version '+revision}]}}});
    });
    const openClaude=async()=>{
      await page.click('.rail-integrations');
      await page.click('.code-extension.claude .code-open');
    };
    await openClaude();
    const aiInput=page.locator('.ai-composer textarea');
    await aiInput.fill('Keep this draft');
    const saving=page.waitForRequest(req=>req.url().endsWith('/extension-chats')&&req.postDataJSON().op==='save');
    await page.locator('.chat-options select').first().dispatchEvent('change');
    await saving;
    await openClaude();
    await page.locator('.code-pane > small').first().waitFor({state:'attached',timeout:3000});
    assert.equal(loads,1);
    releaseSave();
    await page.locator('.code-pane').filter({hasText:'Saved version 2'}).waitFor({timeout:5000});
    assert.equal(await aiInput.inputValue(),'Keep this draft');
    console.log('PASS AI panel waits for pending save on reopen and retains unsent text');
    await page.unroute('**/account/extension-chats');
    {
      // A failed scope save must not silently grant every source on reopen.
      let body={messages:[{role:'user',content:'Saved version 2'}]},attempts=0,reads=0;
      await page.route('**/account/extension-chats',async route=>{
        const req=route.request().postDataJSON();
        if(req.op==='save'){
          attempts++;
          if(attempts===1)return route.abort();
          body=req.body;revision++;
          // Simulate a committed write whose acknowledgement never arrived.
          return route.abort();
        }
        reads++;
        return route.fulfill({json:{projectId:'example',active:'demo',rows:[{chat:'demo',version:revision}],body}});
      });
      await page.locator('.chat-options').evaluate(options=>{
        options.querySelector('.chat-paths').previousElementSibling.querySelector('input').click();
      });
      const retry=page.locator('.retry-chat-save');
      await retry.waitFor({timeout:5000});
      await openClaude();
      await retry.waitFor({timeout:5000});
      assert.equal(await aiInput.inputValue(),'Keep this draft');
      assert.equal(await page.locator('.chat-paths input:checked').count(),0);
      assert.ok(await page.locator('.chat-paths input').count());
      assert.equal(attempts,1);
      await retry.click();
      await page.locator('.chat-saved[data-state=ok]').waitFor({state:'attached',timeout:5000});
      assert.deepEqual(body.paths,[]);
      assert.equal(await retry.isVisible(),false);
      assert.equal(attempts,2);
      assert.equal(reads,3);
      await page.unroute('**/account/extension-chats');
      console.log('PASS failed AI scope save survives reopen and a lost acknowledgement is verified without a duplicate write');
    }
    {
      let copyId,copyBody,attempts=0;
      await page.route('**/account/extension-chats',async route=>{
        const req=route.request().postDataJSON();
        if(req.op==='save'){
          if(req.chat==='demo')return route.fulfill({status:409});
          assert.equal(req.version,0);
          copyId??=req.chat;
          assert.equal(req.chat,copyId);
          if(++attempts===1)return route.fulfill({status:503});
          copyBody=req.body;
          return route.fulfill({json:{version:1}});
        }
        const remote=req.chat==='demo';
        const rows=[{chat:'demo',title:'Remote change',version:revision+1}];
        if(copyBody)rows.push({chat:copyId,title:'Recovered',version:1});
        return route.fulfill({json:{projectId:'example',active:remote?'demo':copyBody?copyId:null,rows,
          body:remote?{messages:[{role:'user',content:'Remote change'}]}:copyBody}});
      });
      await page.locator('.session-more').click();
      await page.locator('.session-actions').getByText('Rename').click();
      const title=page.getByLabel('Conversation name');
      await title.fill('Local title');
      await title.press('Enter');
      await page.locator('.retry-chat-save').waitFor({timeout:5000});
      await openClaude();
      const copy=page.locator('.chat-conflict .positive');
      await copy.click({timeout:5000});
      await page.locator('.team-error').filter({hasText:'Chat storage unavailable'}).waitFor({timeout:5000});
      await copy.click();
      await aiInput.waitFor({timeout:5000});
      assert.equal(attempts,2);
      assert.equal(copyBody.customTitle,'Local title');
      assert.deepEqual(copyBody.paths,[]);
      assert.equal(copyBody.messages[0].content,'Saved version 2');
      assert.equal(await aiInput.inputValue(),'Keep this draft');
      await page.unroute('**/account/extension-chats');
      console.log('PASS conflicting AI rename preserves local history, scope and draft across a failed copy retry');
    }
    let finishDelete, deleted=false, prematureLoad=false, failDelete=true;
    const deleting=new Promise(resolve=>{finishDelete=resolve});
    await page.route('**/account/extension-chats',async route=>{
      const {op}=route.request().postDataJSON();
      if(op==='delete'){
        if(failDelete)return route.fulfill({status:409});
        await deleting;
        deleted=true;
        return route.fulfill({json:{}});
      }
      if(!deleted)prematureLoad=true;
      return route.fulfill({json:{projectId:'example',active:null,rows:[],body:null}});
    });
    const deleteChat=async()=>{
      await page.locator('.session-footer button').evaluate(b=>b.click());
      await page.locator('.ever-confirm .confirm-accept').click({timeout:3000});
    };
    await deleteChat();
    await page.locator('.team-error').filter({hasText:'Chat changed'}).waitFor({timeout:5000});
    assert.equal(await aiInput.inputValue(),'Keep this draft');
    assert.equal(await aiInput.evaluate(el=>!!el.closest('[inert]')),false);
    failDelete=false;
    const deletingRequest=page.waitForRequest(req=>req.url().endsWith('/extension-chats')&&req.postDataJSON().op==='delete');
    await deleteChat();
    await deletingRequest;
    await openClaude();
    await page.locator('.code-pane > small').first().waitFor({state:'attached',timeout:3000});
    finishDelete();
    await aiInput.waitFor({timeout:5000});
    assert.equal(prematureLoad,false);
    assert.equal(await aiInput.inputValue(),'');
    // Unsaved chats have no server row. Reopening must not expand project access.
    await aiInput.fill('Use only the selected file');
    await page.locator('.chat-options').evaluate(options=>{
      options.querySelector('.chat-paths').previousElementSibling.querySelector('input').click();
      options.querySelector('.chat-paths input').click();
      const turns=options.querySelector('label:not(.runtime-choice) select');
      turns.value='2';
      turns.dispatchEvent(new Event('change'));
    });
    await openClaude();
    assert.equal(await aiInput.inputValue(),'Use only the selected file');
    assert.equal(await page.locator('.chat-paths input:checked').count(),1);
    assert.equal(await page.locator('.chat-options label:not(.runtime-choice) select').inputValue(),'2');
    await page.locator('.chat-paths input:checked').evaluate(b=>b.click());
    await openClaude();
    await aiInput.press('Enter');
    await page.locator('.team-error').filter({hasText:'Select a project file first'}).waitFor({timeout:4000});
    await page.locator('.code-pane .side-title button[aria-label="New chat"]').click();
    await page.locator('.ever-confirm .confirm-accept').waitFor({timeout:3000});
    await page.keyboard.press('Escape');
    assert.equal(await aiInput.inputValue(),'Use only the selected file');
    console.log('PASS new AI drafts retain file restrictions, empty selections and history depth');
    await page.unroute('**/account/extension-chats');
    console.log('PASS failed AI deletion retains draft and reopening waits for successful deletion');
    const sharing=await page.evaluate(async()=>{
      const {collaboration}=await import('/static/js/team.js?v=review29');
      const S={projectName:'invite-test',editors:new Map(),modified:new Set()};
      const requests=[];
      let rejectInvite;
      const team=collaboration({S,language:()=> 'en',WidgetType:class {},
        StateEffect:{define:()=>({})},StateField:{define:()=>({})},
        api:async(_,url,request)=>{
          if(request.action==='invite'){
            requests.push([request.email,request.access]);
            if(requests.length===1)return new Promise((_,reject)=>{rejectInvite=reject});
          }
          return {access:'owner',owner:'owner@example.org',
            members:[{email:'member@example.org',id:2,access:request.action?'review':'edit'}]};
        }});
      team.rooms.set(S.projectName,{access:'owner',name:S.projectName});
      await team.share();
      const d=document.querySelector('.team-share[open]');
      const field=selector=>d.querySelector(selector);
      const input=field('#team-email');
      input.value='new@example.org';
      input.dispatchEvent(new Event('input'));
      field('.invite-line select').value='view';
      const role=field('.team-line:not(.invite-line) select');
      role.value='review';
      await role.onchange();
      const invite=field('.invite-line button');
      const ready=!invite.disabled&&!field('.invite-line select').hidden;
      const sending=invite.onclick();
      const locked=field('.team-body').inert&&field('.team-bar button').disabled&&
        !d.dispatchEvent(new Event('cancel',{cancelable:true}));
      await invite.onclick();
      rejectInvite(Error('Retry invitation'));
      await sending;
      const retryable=!invite.disabled&&!field('.team-body').inert&&field('.team-error').textContent==='Retry invitation';
      await invite.onclick();
      const cleared=!field('#team-email').value&&field('.invite-line button').disabled;
      d.close();
      S.projectName='';
      return {ready,locked,retryable,cleared,requests};
    });
    assert.deepEqual(sharing,{ready:true,locked:true,retryable:true,cleared:true,
      requests:[['new@example.org','view'],['new@example.org','view']]});
    console.log('PASS invitation drafts survive role changes, reject duplicate sends and retry safely');
    let copies=0;
    let exportsRequested=0;
    await page.route('**/api/projects/copy-test/export',route=>route.fulfill({
      status:++exportsRequested===1?206:200,contentType:'application/zip',body:'sample'
    }));
    await page.route('**/api/projects/test-copy/import-zip',route=>{
      copies++;
      return route.fulfill({json:{name:'test-copy'}});
    });
    const latestUrl=await page.evaluate(async()=>{
      const {projectDashboard}=await import('/static/js/dashboard.js?v=import26');
      const pending=[];
      let failedLookups=0;
      const desk=projectDashboard({current:()=> 'copy-test',language:()=> 'en',save:async()=>{},
        api:()=>{if(pending.length===2){failedLookups++;throw Error('Lookup failed')}return new Promise(resolve=>pending.push(resolve))}});
      const old=desk.refreshUrls(),fresh=desk.refreshUrls();
      pending[1]({test:'new'});
      await fresh;
      pending[0]({test:'old'});
      await old;
      desk.copyCurrent();
      const dialog=document.querySelector('.project-copy[open]');
      const input=dialog.querySelector('input');
      input.value='test-copy';
      await dialog.querySelector('form').onsubmit(new Event('submit'));
      if(input.readOnly||!dialog.querySelector('.team-error').textContent.includes('Could not copy project'))
        throw Error('Partial archive was not rejected');
      for(let attempt=0;attempt<2;attempt++){
        await dialog.querySelector('form').onsubmit(new Event('submit'));
        const open=dialog.querySelector('.positive');
        if(failedLookups!==attempt+1||!input.readOnly||open.disabled||open.textContent!=='Open copy'||dialog.querySelector('.team-bar button').disabled)
          throw Error('Copy not recoverable');
      }
      dialog.close();
      document.querySelectorAll('#projects-home')[1].remove();
      return desk.url('test');
    });
    await page.unroute('**/api/projects/copy-test/export');
    await page.unroute('**/api/projects/test-copy/import-zip');
    assert.equal(copies,1);
    console.log('PASS retrying a failed project link lookup does not create another copy');
    assert.equal(latestUrl,'/project/new');
    console.log('PASS late project URL responses cannot replace newer links');
    // Resolve two real sync handlers in reverse order without altering project roles.
    const result = await page.evaluate(async () => {
      const {collaboration} = await import('/static/js/team.js?v=review29');
      const pending = {};
      const entry = () => ({live:{version:'0',rows:[],stale:false,readonly:false}});
      const S = {projectName:'ordered',editors:new Map([['a',entry()],['b',entry()]]),modified:new Set()};
      const team = collaboration({S,language:()=> 'en',WidgetType:class {},
        StateEffect:{define:()=>({})},StateField:{define:()=>({})},
        api:(_,url,{file})=>new Promise(resolve=>{pending[file]=resolve})});
      team.rooms.set('ordered',{access:'edit'});
      const old = team.flush('a'),recent = team.flush('b');
      pending.b({version:'b1',access:'review'});
      await recent;
      pending.a({version:'a1',access:'edit'});
      await old;
      const role=team.room().access;
      const versions=[...S.editors.values()].map(e=>e.live.version);
      const stale=team.flush('a').then(()=>false,()=>true);
      S.editors.set('a',entry());
      pending.a({version:'a2',access:'edit'});
      return {role,versions,interrupted:await stale};
    });
    assert.deepEqual(result,{role:'review',versions:['a1','b1'],interrupted:true});
    console.log('PASS late sync preserves newer role and replaced editors interrupt flush');
    const caretPositions=await page.evaluate(async()=>{
      const {collaboration}=await import('/static/js/team.js?v=review29');
      const dom=document.createElement('div');
      dom.style.cssText='position:fixed;inset:0;pointer-events:none';
      document.body.append(dom);
      let top=50;
      const live={version:'0',rows:[],stale:false,readonly:false};
      const view={dom,scrollDOM:dom,state:{doc:{length:20},selection:{main:{head:0}}},
        coordsAtPos:()=>({left:40,top,bottom:top+16})};
      const S={projectName:'caret',activeTab:'a',editors:new Map([['a',{live,view}]]),modified:new Set()};
      const team=collaboration({S,language:()=> 'en',WidgetType:class {},
        StateEffect:{define:()=>({})},StateField:{define:()=>({})},
        api:async()=>({version:'0',access:'edit',peers:[{file:'a',name:'Peer',uid:2,cursor:4}]})});
      team.rooms.set('caret',{access:'edit'});
      const position=()=>document.querySelector('.team-caret')?.style.top||'';
      const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(position())));
      try{
        await team.flush('a');
        const first=await frame();
        top=80;dom.dispatchEvent(new Event('scroll'));
        const moved=await frame();
        top=100;window.dispatchEvent(new Event('resize'));
        S.activeTab='figure.pdf';
        document.dispatchEvent(new Event('review-file'));
        return [first,moved,position(),await frame()];
      }finally{S.projectName='';dom.remove()}
    });
    assert.deepEqual(caretPositions,['50px','80px','','']);
    console.log('PASS collaborator carets follow scroll and clear on asset tabs even with a pending frame');
    const previewLoads=await page.evaluate(async()=>{
      const {collaboration}=await import('/static/js/team.js?v=review29');
      const live={version:'0',rows:[],stale:false,readonly:false};
      const S={projectName:'preview',editors:new Map([['a',{live}]]),modified:new Set()};
      const loads=[];
      let id='first';
      const team=collaboration({S,language:()=> 'en',WidgetType:class {},
        StateEffect:{define:()=>({})},StateField:{define:()=>({})},
        api:async()=>({version:'0',access:'edit',preview:{id,path:id+'.pdf'}}),
        loadPDF:async url=>{loads.push(url.split('/').pop());return loads.length>1}});
      team.rooms.set('preview',{access:'edit'});
      const now=Date.now;
      try{
        await team.flush('a');
        await team.flush('a');
        Date.now=()=>now()+6000;
        await team.flush('a');
        await team.flush('a');
        id='second';
        S.loadingPreview=true;
        await team.flush('a');
        S.loadingPreview=false;
        await team.flush('a');
        await team.flush('a');
        return loads;
      }finally{Date.now=now}
    });
    assert.deepEqual(previewLoads,['first.pdf','first.pdf','second.pdf']);
    console.log('PASS collaboration retries failed previews and skips successfully loaded versions');
    await require("./paper-api.cjs")(page,base,password,pw,tmp);
    await page.close();
    const context = () =>
      pw.request.newContext({
        ignoreHTTPSErrors: true,
        baseURL: base,
        extraHTTPHeaders: { Origin: base },
      });
    const owner = await context(),
      member = await context(),
      guest = await context();
    async function post(client, path, data, status = 200) {
      const response = await client.post(path, { data });
      assert.equal(response.status(), status, path + ' returned ' + response.status());
      if (status === 200) return response.json();
    }
    await post(owner, '/account/login', { email: 'admin@example.org', password });
    await post(member, '/account/login', { email: 'member@example.org', password });
    const workspace = async (client) => {
      const html = await (await client.get('/')).text();
      return html.match(/data-workspace="(\d+)"/)[1];
    };
    const ownerId = await workspace(owner);
    const memberId = await workspace(member);
    assert.notEqual(ownerId, memberId);
    assert.equal((await member.get('/account/pending-registrations')).status(), 403);
    const manage = '/account/teams/manage';
    for(const client of [owner,member]){
      const project='/api/projects/Welcome';
      const file='chapter_1/comment.tex';
      assert.equal((await client.put(project+'/files/'+file,{data:{content:'foo foo'}})).status(),200);
      const original={name:'Welcome',direct:true,action:'comment',file,line:1,column:4,quote:'foo',
        deliveryId:require('node:crypto').randomUUID(),body:'Follow the file'};
      const saved=await post(client,manage,original);
      const id=saved.notes[0].id;
      const location=async()=> (await post(client,manage,original)).notes.find(note=>note.id===id);
      await post(client,project+'/rename',{old_path:file,new_path:'main.tex'},409);
      assert.equal((await location()).file,file);
      await post(client,project+'/rename',{old_path:'chapter_1',new_path:'chapter_2'});
      assert.equal((await location()).file,'chapter_2/comment.tex');
      await post(client,project+'/rename',{old_path:'chapter_2/comment.tex',new_path:'chapter_2/moved.tex'});
      assert.equal((await location()).file,'chapter_2/moved.tex');
      assert.equal((await client.delete(project+'/files/chapter_2')).status(),200);
      assert.equal((await client.put(project+'/files/'+file,{data:{content:'new'}})).status(),200);
      assert.ok((await location()).removed);
      assert.equal((await client.delete(project+'/files/chapter_1')).status(),200);
    }
    console.log('PASS posted comments follow files and folders and stay detached after deletion for both account types');
    const { name, viewerToken, linkToken } = await post(owner, manage, {
      name: 'Welcome',
      direct: true,
      action: 'link',
      access: 'view',
    });
    assert.ok(name && viewerToken && linkToken);
    const status = (code) =>
      post(guest, '/view/read', { token: viewerToken, kind: 'status' }, code);
    await status(204);
    {
      const viewer=await b.newPage({ignoreHTTPSErrors:true,viewport:{width:1440,height:860}});
      viewer.setDefaultTimeout(6000);
      await viewer.goto(base+'/view#'+viewerToken);
      await viewer.locator('#code .cm-content').filter({hasText:'immediate export test'}).waitFor();
      await viewer.locator('#rail button[title="Search"]').click();
      const input=viewer.locator('#searchPane input');
      await input.fill('searchNeedle');
      await input.press('Enter');
      await viewer.locator('#results button').nth(1).waitFor();
      assert.deepEqual(await viewer.locator('#results button').allTextContents(),['upload.tex: 1','upload.tex: 2']);
      await viewer.locator('#results button').first().click();
      await expectSearchSelection(viewer,'#code .cm-content');
      console.log('PASS viewer search selects the actual match beyond column 300');
      await input.fill('changed');
      assert.equal(await viewer.locator('#results button').count(),0);
      await input.press('Escape');
      assert.equal(await input.inputValue(),'');
      await viewer.locator('#rail button[title="File tree"]').click();
      let releaseSource;
      const blocked=new Promise(resolve=>{releaseSource=resolve});
      await viewer.route('**/view/read',async route=>{
        if(route.request().postDataJSON().kind==='source')await blocked;
        await route.continue();
      });
      const loading=viewer.waitForRequest(req=>req.url().endsWith('/view/read')&&req.postDataJSON().kind==='source');
      await viewer.locator('#tree button[title="upload.tex"]').click();
      await loading;
      const menu=viewer.locator('#menus button').filter({hasText:'File'}).first();
      await menu.click();
      const count=viewer.locator('.reader-menu button').filter({hasText:'Word count'});
      assert.ok(await count.isDisabled());
      await menu.click();
      releaseSource();
      await viewer.locator('#code .cm-content').filter({hasText:'searchNeedle'}).waitFor();
      await menu.click();
      assert.ok(await count.isEnabled());
      await viewer.close();
      console.log('PASS guest search shows each matching line and file actions wait for the selected source');
    }
    const join = (code) => post(member, '/account/teams/join', { token: linkToken }, code);
    await join(200);
    const role = async (expected) => {
      const room = await post(member, manage, { name });
      assert.equal(room.access, expected);
      assert.equal(room.linkToken, undefined);
    };
    async function conversation(client, uid, fields = {}, expected = 200) {
      const response = await client.post('/account/extension-chats', {
        headers: { 'X-Workspace-Id': uid },
        data: { project: name, plugin: 'claude', mode: 'web', op: 'load', ...fields },
      });
      assert.equal(response.status(), expected, 'extension chat ' + (fields.op || 'load'));
      if (expected === 200) return response.json();
    }
    await role('view');
    await conversation(member, memberId, {}, 403);
    const sync = '/api/projects/' + name + '/sync';
    const doc = { file: 'main.tex', client: 'member' };
    const initial = await post(member, sync, doc);
    const change = {
      ...doc,
      base: initial.version,
      tx: 'edit-1',
      changes: [[0, 0, '% shared edit\n']],
    };
    await post(member, sync, change, 403);
    await post(member, manage, { name, action: 'link', access: 'edit' }, 403);
    const setRole = (access) => post(owner, manage, { name, action: 'link', access });
    await setRole('review');
    await status(404);
    await role('review');
    await conversation(member, memberId, {}, 403);
    const proposal = await post(member, sync, { ...change, tx: 'suggest-1', tracking: false });
    assert.equal(proposal.suggestions.length, 1);
    const reject = {
      ...doc,
      base: proposal.version,
      tx: 'reject-1',
      decision: { action: 'reject', ids: proposal.suggestions.map((item) => item.id) },
    };
    await post(member, sync, reject, 403);
    await post(owner, sync, { ...reject, client: 'owner', base: initial.version }, 409);
    await post(owner, sync, { ...reject, client: 'owner' });
    let restored = await post(member, sync, doc);
    assert.equal(restored.content, initial.content);
    // Two reviewers edit adjacent ranges. Rejecting one must leave the
    // other's zero-width suggestion intact, including its identifier.
    const ownerRevision=await post(owner,sync,{...doc,client:'owner',base:restored.version,
      tracking:true,tx:'adjacent-replace',changes:[[1,2,'📝']]});
    const memberDeletion=await post(member,sync,{...doc,base:ownerRevision.version,
      tx:'adjacent-delete',changes:[[0,1,'']]});
    const remainingSuggestion=memberDeletion.suggestions.find(row=>row.new==='');
    assert.ok(remainingSuggestion);
    const partial=await post(owner,sync,{...doc,client:'owner',base:memberDeletion.version,
      tx:'partial-reject',decision:{action:'reject',ids:[ownerRevision.suggestions[0].id]}});
    assert.deepEqual(partial.suggestions,[remainingSuggestion]);
    await post(owner,sync,{...doc,client:'owner',base:partial.version,
      tx:'remaining-reject',decision:{action:'reject',ids:[remainingSuggestion.id]}});
    restored=await post(member,sync,doc);
    assert.equal(restored.content,initial.content);
    assert.deepEqual(restored.suggestions,[]);
    console.log('PASS partial rejection preserves adjacent collaborator deletion and restores original text');
    await setRole('edit');
    await role('edit');
    const note = { name, action: 'comment', deliveryId:require('node:crypto').randomUUID(), file: 'main.tex', line: 1, quote: '', body: 'Check text' };
    await post(member,manage,{...note,column:-1},400);
    await post(member,manage,{...note,column:true},400);
    const precise={...note,quote:'foo',column:12,deliveryId:require('node:crypto').randomUUID()};
    const reply=await post(member,manage,precise);
    assert.equal(reply.notes[0].column,12);
    await post(member,manage,{...precise,column:10},409);
    const { notes } = await post(member, manage, note);
    assert.equal(notes[0].column,null);
    console.log('PASS comment columns survive storage and retries and old clients remain compatible');
    const resolve = { name, action: 'resolve', id: notes[0].id };
    await post(owner, manage, resolve);
    const retried=await post(member,manage,note);
    assert.equal(retried.notes.length,notes.length);
    assert.equal(retried.notes[0].id,resolve.id);
    assert.ok(retried.notes[0].resolved);
    await post(member,manage,{...note,body:'Changed'},409);
    await post(member,manage,{...note,deliveryId:[]},400);
    const independent=await post(owner,manage,note);
    assert.notEqual(independent.notes[0].id,resolve.id);
    console.log('PASS comment retries preserve resolution and are scoped to the author');
    await post(member, manage, resolve, 409);
    await post(member, manage, { ...resolve, id: 1e20 }, 400);
    await post(member, manage, { ...resolve, action: 'reopen' });
    await conversation(member, ownerId, {}, 401);
    const { projectId } = await conversation(member, memberId);
    const save = {
      op: 'save', projectId, chat: require('node:crypto').randomUUID(), version: 0,
      body: { messages: [{ role: 'user', content: 'Private draft' }] },
    };
    assert.equal((await conversation(member, memberId, save)).version, 1);
    await conversation(member, memberId, save, 409);
    await conversation(member, memberId, { ...save, version: 1e20 }, 400);
    const loaded = await conversation(member, memberId);
    assert.equal(loaded.rows[0].version, 1);
    assert.deepEqual(loaded.body, save.body);
    const other = { ...save, chat: require('node:crypto').randomUUID() };
    await conversation(member, memberId, other);
    await conversation(member, memberId, { op: 'delete', projectId, chat: other.chat, version: 1 });
    const missing = await conversation(member, memberId, { chat: other.chat });
    assert.equal(missing.active, null);
    assert.equal(missing.body, null);
    assert.equal((await conversation(member, memberId)).active, save.chat);
    await conversation(member, memberId, { chat: [] }, 400);
    console.log('PASS concurrent comment resolution and deleted chat isolation');
    assert.deepEqual((await conversation(owner, ownerId)).rows, []);
    assert.deepEqual((await conversation(member, memberId, { plugin: 'codex' })).rows, []);
    console.log('PASS private AI history, stale saves, workspace and role checks');
    const edit = { ...change, base: restored.version };
    assert.ok((await post(member, sync, edit)).accepted);
    await post(member, sync, edit);
    const read = await post(owner, sync, { ...doc, client: 'owner' });
    assert.equal(read.content, '% shared edit\n' + initial.content);
    console.log('PASS forced review, stale revision rejection and idempotent sync');
    await setRole('off');
    await join(404);
    await post(member, manage, { name }, 403);
    await post(member, sync, doc, 403);
    await conversation(member, memberId, {}, 403);
    console.log('PASS anonymous viewer, member roles and link revocation');
    const fresh = await setRole('view');
    await post(guest, '/view/read', { token: fresh.viewerToken, kind: 'status' }, 204);
    await post(owner, manage, { name, action: 'invite', access: 'edit', email: 'member@example.org' });
    await role('edit');
    const state = (value) => post(owner, '/account/preferences', {
      account: ownerId, rows: [['item', 'Welcome', 'state', value]],
    });
    await state('trash');
    await post(guest, '/view/read', { token: fresh.viewerToken, kind: 'status' }, 404);
    await post(member, sync, doc, 403);
    await conversation(member, memberId, {}, 403);
    await post(owner, manage, { name, action: 'link', access: 'edit' }, 409);
    await state('');
    await post(member, sync, doc, 403);
    await post(member, '/account/teams/join', { token: fresh.linkToken }, 404);
    console.log('PASS trash and restore leave prior links and invitations revoked');
  } finally {
    await b?.close();
    proxy.closeAllConnections();
    proxy.close();
  }
})().catch((e) => {
  console.log(e.message.slice(0, 280));
  process.exit(1);
});
