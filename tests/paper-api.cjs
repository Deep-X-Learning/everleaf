const assert = require('node:assert/strict');
const {execFileSync}=require('node:child_process');

module.exports=async function paperAPI(page,base,password,pw,tmp) {
  const client=await pw.request.newContext({baseURL:base,ignoreHTTPSErrors:true});
  const zip=execFileSync('python3',['-c',`
import io, sys, zipfile
b=io.BytesIO()
with zipfile.ZipFile(b,'w') as z:
    z.writestr('paper/main.tex','Test 🧪')
    z.writestr('paper/figures/图 1.png',bytes([137,80,78,71,0,255]))
sys.stdout.buffer.write(b.getvalue())
`]);
  const project='Agent 文稿';
  const file={project,file:'main.tex'};
  async function api(token,op,data,expected=200){
    const path='/api/v1/papers/'+op;
    const headers={'Content-Type':Buffer.isBuffer(data)?'application/zip':'application/json'};
    if(token)headers.Authorization='Bearer '+token;
    const r=await client.post(path,{headers,data});
    assert.equal(r.status(),expected,op+' status '+r.status());
    return r.json();
  }
  const publicGuide=await client.get('/api-guide',{maxRedirects:0});
  assert.equal(publicGuide.status(),200);
  assert.match(await publicGuide.text(),/<h1>Paper API guide<\/h1>/);
  await page.goto(base+'/user/settings');
  const account=await page.locator('html').getAttribute('data-id');
  for(const language of ['zh','en']){
    const preference=await page.request.post(base+'/account/preferences',{
      headers:{Origin:base},data:{account,rows:[['pref','tinyleaf-lang','',language]]},
    });
    assert.equal(preference.status(),200);
    await page.reload();
    const guide=page.locator('#paper-guide');
    assert.equal(await guide.innerText(),language==='zh'?'使用指南':'API guide');
    assert.equal(await guide.getAttribute('href'),'/api-guide');
    const [tab]=await Promise.all([page.waitForEvent('popup'),guide.click()]);
    await tab.waitForLoadState();
    assert.equal(tab.url(),base+'/api-guide');
    assert.equal(await tab.locator('html').getAttribute('lang'),'en');
    assert.equal(await tab.locator('#base').textContent(),base+'/api/v1/papers/');
    await tab.setViewportSize({width:360,height:720});
    assert.ok(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await tab.close();
    assert.doesNotMatch(await page.locator('#paper-api').innerText(),/Let an agent import|允许 Agent 以你的身份|api\/v1\/papers/);
  }
  await page.route('**/account/paper-key',route=>route.abort(),{times:1});
  await page.reload();
  await page.locator('#paper-retry').waitFor();
  assert.ok(await page.locator('#paper-generate').isDisabled());
  await page.click('#paper-retry');
  await page.locator('#paper-generate:enabled').waitFor();
  // Lose the first response after its transaction has committed.
  await page.route('**/account/paper-key',async route=>{
    await route.fetch();
    await route.abort();
  },{times:1});
  await page.fill('#paper-password',password);
  await page.click('#paper-generate');
  await page.locator('#paper-revoke').waitFor();
  assert.equal(await page.inputValue('#paper-value'),'');
  assert.match(await page.innerText('#paper-result'),/key changed/);
  await page.fill('#paper-password',password);
  await page.click('#paper-generate');
  await page.click('.confirm-accept');
  await page.locator('#paper-value').waitFor();
  const token=await page.inputValue('#paper-value');
  assert.ok(token.startsWith('el_'));
  await page.reload();
  await page.locator('#paper-revoke').waitFor();
  assert.equal(await page.inputValue('#paper-value'),'');
  assert.ok(!(await page.content()).includes(token));
  await api(null,'read',file,401);
  {
    const editor=await page.context().browser().newPage({ignoreHTTPSErrors:true,storageState:await page.context().storageState(),viewport:{width:1440,height:860}});
    const source='\\documentclass{article}\n\\begin{document}\nFirst version\n\\end{document}\n';
    const bundle=execFileSync('python3',['-c',`
import io,sys,zipfile
stream=io.BytesIO()
with zipfile.ZipFile(stream,'w') as z:
    z.writestr('main.tex',sys.argv[1])
    pdf=sys.stdin.buffer.read()
    z.writestr('main.pdf',pdf)
    z.writestr('attachment.pdf',pdf)
sys.stdout.buffer.write(stream.getvalue())
`,source],{input:await editor.pdf()});
    const target={project:'Agent Preview',file:'main.tex'};
    assert.equal((await api(token,'import?name=Agent%20Preview',bundle,201)).compiled,false);
    const urls=await (await page.request.get(base+'/account/project-urls')).json();
    const builds=[];
    editor.on('request',r=>{if(r.url().endsWith('/compile'))builds.push(r.url())});
    await editor.addInitScript(()=>localStorage.setItem('tinyleaf-shortcuts-seen','1'));
    await editor.goto(base+'/project/'+urls[target.project]);
    const canvas=editor.locator('#pdf-container canvas').first();
    const pdfText=text=>editor.locator("#pdf-container .pdf-text-layer").filter({hasText:text}).first().waitFor({state:"attached",timeout:10000});
    await canvas.waitFor({timeout:20000});
    assert.equal(builds.length,1);
    await editor.locator("#loading-overlay").waitFor({state:"hidden"});
    await pdfText("First");
    const box=await canvas.boundingBox(),scale=Number(await canvas.getAttribute('data-scale'));
    const located=editor.waitForResponse(r=>r.url().includes('/synctex?'),{timeout:5000});
    await editor.mouse.dblclick(box.x+155*scale,box.y+132*scale);
    assert.equal((await (await located).json()).file,'main.tex');
    const second=await page.context().browser().newPage({
      ignoreHTTPSErrors:true,storageState:await editor.context().storageState(),viewport:{width:1350,height:800},
    });
    await second.goto(base+'/project/'+urls[target.project]);
    const secondText=text=>second.locator('#pdf-container .pdf-text-layer').filter({hasText:text}).first().waitFor({state:'attached',timeout:12000});
    await secondText('First');
    const jobs=[];
    for(const tab of [editor,second]){
      assert.equal(await tab.locator('#auto-compile-toggle').isChecked(),false);
      tab.on('response',async r=>{
        if(r.url().endsWith('/compile')&&r.ok())jobs.push((await r.json()).compile_id);
      });
    }
    const saved=await api(token,'read',target);
    const content=source.replace('First','Second');
    const receipt=await api(token,'update',{...target,content,version:saved.version});
    assert.equal(receipt.compiled,false);
    await api(token,'create',{...target,file:'extra.tex',content:'New file'},201);
    assert.equal((await api(token,'read',target)).content,content);
    await editor.locator('.cm-content').filter({hasText:'Second version'}).first().waitFor();
    await editor.locator('#file-tree .file-item[title="extra.tex"]').waitFor();
    await Promise.all([pdfText('Second'),secondText('Second')]);
    await editor.waitForTimeout(1500);
    assert.equal(new Set(jobs).size,1);
    assert.ok(await editor.locator('#paper-preview-notice').isHidden());
    assert.ok(await second.locator('#paper-preview-notice').isHidden());
    assert.equal(await editor.locator('#auto-compile-toggle').isChecked(),false);
    await second.close();
    console.log('PASS second editor follows a completed API preview build without a reload');
    const count=builds.length;
    await editor.reload();
    await canvas.waitFor();
    await pdfText('Second');
    assert.equal(builds.length,count);
    assert.ok(await editor.locator('#paper-preview-notice').isHidden());
    // Hold the response while another write arrives, so the editor must
    // follow up even if the original job was already finished on the server.
    const endpoint='**/compile/*/stream';
    let release,submitted;
    const finished=new Promise(resolve=>{submitted=resolve});
    const gate=new Promise(resolve=>{release=resolve});
    await editor.route(endpoint,async route=>{
      const response=await route.fetch();
      submitted();
      await gate;
      await route.fulfill({response});
    },{times:1});
    const third=await api(token,'update',{...target,version:receipt.version,content:source.replace('First','Third')});
    try {
      await Promise.race([finished,editor.waitForTimeout(8000).then(()=>assert.fail('missing build'))]);
      await api(token,'update',{...target,version:third.version,content:source.replace('First','Fourth')});
      await editor.locator('.cm-content').filter({hasText:'Fourth version'}).first().waitFor({timeout:8000});
      await editor.waitForTimeout(1150);
    } finally { release() }
    await pdfText('Fourth');
    assert.equal(builds.length,count+2);
    console.log('PASS a write during compilation refreshes the latest version');
    await editor.goto('about:blank');
    const fourth=await api(token,'read',target);
    await api(token,'update',{...target,version:fourth.version,content:source.replace('First','Fifth')});
    await editor.goto(base+'/project/'+urls[target.project]);
    await pdfText('Fifth');
    assert.equal(builds.length,count+3);
    console.log('PASS reopening catches up with a write while all editors were closed');
    await editor.locator('#file-tree .file-item[title="attachment.pdf"]').click();
    const active='.project-asset.active .asset-download';
    const oldUrl=await editor.locator(active).getAttribute('href');
    const pdf=await editor.pdf();
    const pdfRequest=async (path,body)=>{
      const existing=await client.post('/api/v1/papers/download',{
        headers:{Authorization:'Bearer '+token},data:{project:target.project,file:path},
      });
      assert.equal(existing.status(),200);
      const params=new URLSearchParams({project:target.project,file:path,version:existing.headers()['x-content-sha256']});
      return client.post('/api/v1/papers/replace-pdf?'+params,{
        headers:{Authorization:'Bearer '+token,'Content-Type':'application/pdf'},data:body,
      });
    };
    assert.equal((await pdfRequest('main.pdf',pdf)).status(),409);
    assert.equal((await pdfRequest('attachment.pdf',Buffer.from('bad'))).status(),400);
    assert.equal((await pdfRequest('attachment.pdf',pdf)).status(),200);
    await editor.waitForFunction(([selector,old])=>{
      const link=document.querySelector(selector);
      return link && link.href!==old;
    },[active,oldUrl],{timeout:16000});
    await editor.locator('.project-asset.active canvas').waitFor();
    const downloaded=editor.waitForEvent('download',{timeout:5000});
    await editor.locator(active).click();
    assert.deepEqual(require('node:fs').readFileSync(await (await downloaded).path()),pdf);
    console.log('PASS open PDF attachment refreshes without reload and compiled output stays protected');
    // A second archive has no root document. Navigation must use the same
    // nested main file that was selected by the editor and latexmk -cd.
    const nested=execFileSync('python3',['-c',`
import io,sys,zipfile
stream=io.BytesIO()
with zipfile.ZipFile(stream,'w') as z:
    z.writestr('appendix.tex','A chapter without a document class')
    z.writestr('src/chapter.tex','Another chapter')
    z.writestr('src/Paper.TEX',sys.argv[1])
sys.stdout.buffer.write(stream.getvalue())
`,source]);
    assert.equal((await api(token,'import?name=Nested',nested,201)).main_file,'src/Paper.TEX');
    const links=await (await page.request.get(base+'/account/project-urls')).json();
    await editor.goto(base+'/project/'+links.Nested);
    await canvas.waitFor({timeout:20000});
    await pdfText('First');
    const forward=await editor.request.get(base+'/api/projects/Nested/synctex/forward?file=src%2FPaper.TEX&line=3');
    assert.equal(forward.status(),200);
    const position=await forward.json();
    const inverse=await editor.request.get(base+'/api/projects/Nested/synctex?'+new URLSearchParams(position));
    assert.equal((await inverse.json()).file,'src/Paper.TEX');
    await editor.close();
    console.log('PASS nested source selection, compilation and bidirectional navigation');
    console.log('PASS API import builds with navigation, editor follows updates, automatic preview refresh persists');
  }
  const upload='import?name='+encodeURIComponent(project);
  await api(token,'import?name=first&name=second',zip,400);
  await api(token,'import?name=bad%FF',zip,400);
  await api(token,'import?name=wrong%2',zip,400);
  await api(token,'import?name=empty',Buffer.from('not a zip'),400);
  const malformed=await client.post('/api/v1/papers/read',{
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    data:'{"project":"first","project":"second","file":"main.tex"}',
  });
  assert.equal(malformed.status(),400);
  assert.equal((await api(token,upload,zip,201)).main_file,'main.tex');
  await api(token,upload,zip,409);
  const lower=await client.post('/api/v1/papers/read',{headers:{Authorization:'bearer '+token},data:file});
  assert.equal(lower.status(),200);
  assert.match(lower.headers()['cache-control'],/no-store/);
  const old=await api(token,'read',file);
  assert.equal(old.content,'Test 🧪');
  await api(token,'update',{...file,content:'edited'},409);
  const change={...file,version:old.version,content:'Test 🧪 中文'};
  const updated=await api(token,'update',change);
  assert.ok(updated.changed);
  await api(token,'update',change,409);
  assert.equal((await api(token,'read',file)).content,change.content);
  await api(token,'read',{...file,file:'../main.tex'},400);
  await api(token,'create',{...file,file:'src/章节.tex',content:'A'},201);
  await api(token,'create',{...file,file:'src/章节.tex',content:'B'},409);
  assert.equal((await api(token,'read',{...file,file:'src/章节.tex'})).content,'A');
  const broken=execFileSync('python3',['-c',`
import io,sys,zipfile
stream=io.BytesIO()
with zipfile.ZipFile(stream,'w',compression=zipfile.ZIP_DEFLATED) as archive:
    archive.writestr('main.tex','Draft')
data=bytearray(stream.getvalue())
data[30+len('main.tex')]=255
sys.stdout.buffer.write(data)
`]);
  const noSource=execFileSync('python3',['-c',`
import io,sys,zipfile
stream=io.BytesIO()
with zipfile.ZipFile(stream,'w') as z:
    z.writestr('paper/README.md','Only generated output')
    z.writestr('paper/build/generated.tex','Not a paper')
sys.stdout.buffer.write(stream.getvalue())
`]);
  await api(token,'import?name=damaged',noSource,400);
  await api(token,'import?name=damaged',broken,400);
  await api(token,'import?name=damaged',zip,201);
  const mixed=execFileSync('python3',['-c',`
import io,sys,zipfile
stream=io.BytesIO()
with zipfile.ZipFile(stream,'w',compression=zipfile.ZIP_DEFLATED) as z:
    z.writestr('main.tex','Plain text')
    z.writestr('utf16.tex','Only text'.encode('utf-16-le'))
    z.writestr('too-large.tex','x'*1_000_001)
    z.writestr('crlf.tex','A'+chr(13)+chr(10)+'B')
sys.stdout.buffer.write(stream.getvalue())
`]);
  async function checkEncoding(key){
    const project='Encodings';
    await api(key,'import?name=Encodings',mixed,201);
    await api(key,'read',{project,file:'utf16.tex'},400);
    await api(key,'update',{project,file:'utf16.tex',version:'old',content:'unsafe'},400);
    await api(key,'read',{project,file:'too-large.tex'},413);
    const text=await api(key,'read',{project,file:'crlf.tex'});
    assert.equal(text.content,'A\nB');
    await api(key,'create',{project,file:'bad.tex',content:'NUL\0'},400);
    await api(key,'create',{project,file:'over.tex',content:'x'.repeat(1000001)},413);
    const content='🌿'.repeat(250000);
    await api(key,'create',{project,file:'limit.tex',content},201);
    const loaded=await api(key,'read',{project,file:'limit.tex'});
    assert.ok(loaded.content===content);
  }
  await checkEncoding(token);
  const local=tmp+'/agent.tex';
  const race={...file,file:'src/章节.tex'};
  const baseVersion=(await api(token,'read',race)).version;
  const writers=await Promise.all(['one','two'].map(async content=>{
    const result=await client.post('/api/v1/papers/update',{
      headers:{Authorization:'Bearer '+token},data:{...race,content,version:baseVersion},
    });
    return {content,status:result.status()};
  }));
  assert.deepEqual(writers.map(r=>r.status).sort(),[200,409]);
  const latest=await api(token,'read',race);
  assert.equal(latest.content,writers.find(r=>r.status===200).content);
  assert.deepEqual(await api(token,'update',{...race,...latest}),{version:latest.version,changed:false});
  const exec=require('node:util').promisify(require('node:child_process').execFile);
  const run=async(...args)=>{
    const {stdout}=await exec('python3',['tools/paper.py',...args],{
      env:{...process.env,EVERLEAF_API_KEY:token,EVERLEAF_URL:base,SSL_CERT_FILE:tmp+'/cert.pem'},
    });
    return JSON.parse(stdout);
  };
  fsWrite('First draft');
  function fsWrite(source){require('node:fs').writeFileSync(local,source)}
  const imported=await run('import','CLI sample',local);
  assert.equal(imported.verified,true);
  assert.equal(imported.main_file,'main.tex');
  const first=await run('read','CLI sample','main.tex');
  assert.equal(first.content,'First draft');
  fsWrite('Revised 文稿');
  const proof=await run('update','CLI sample','main.tex','--version',first.version,'--from-file',local);
  assert.equal(proof.verified,true);
  assert.equal(proof.compiled,false);
  assert.equal((await run('read','CLI sample','main.tex')).content,'Revised 文稿');
  console.log('PASS Python paper client imports and updates over verified HTTPS');
  const image='figures/图 1.png',output=tmp+'/saved.png';
  const args=['download',project,image,'--output',output];
  const initial=Buffer.from([137,80,78,71,0,255]), replacement=Buffer.from([137,80,78,71,0,254]);
  const readOutput=()=>require('node:fs').readFileSync(output);
  assert.equal((await run(...args)).verified,true);
  assert.deepEqual(readOutput(),initial);
  const root=base+'/api/projects/'+encodeURIComponent(project);
  const relative=image.split('/').map(encodeURIComponent).join('/');
  assert.equal((await page.request.delete(root+'/files/'+relative,{headers:{Origin:base}})).status(),200);
  const uploadFigure=await page.request.post(root+'/new-asset/'+relative,{
    headers:{Origin:base,'Content-Type':'application/octet-stream'},data:replacement,
  });
  assert.equal(uploadFigure.status(),200);
  assert.equal((await uploadFigure.json()).ok,true);
  assert.equal((await run(...args)).sha256,require('node:crypto').createHash('sha256').update(replacement).digest('hex'));
  assert.deepEqual(readOutput(),replacement);
  const finalFigure=Buffer.from([137,80,78,71,0,253]);
  const multipart=await page.request.post(root+'/upload',{
    headers:{Origin:base},multipart:{target_dir:'figures',file:{name:'图 1.png',mimeType:'image/png',buffer:finalFigure}},
  });
  assert.deepEqual((await multipart.json()).uploaded,[image]);
  await run(...args);
  assert.deepEqual(readOutput(),finalFigure);
  await assert.rejects(run('download',project,'missing.png','--output',output));
  assert.deepEqual(readOutput(),finalFigure);
  for(const path of ['main.tex','../image.jpg','build/test.pdf','.private/a.png']){
    await api(token,'download',{project,file:path},400);
  }
  await api(null,'download',{project,file:image},401);
  console.log('PASS same-size figure replacement, verified downloads and retained local file on failure');
  const pdfPath='figures/附 图.pdf', pdfOut=tmp+'/old.pdf', pdfIn=tmp+'/replacement.pdf';
  const getPdf=()=>run('download',project,pdfPath,'--output',pdfOut);
  const replacePdf=version=>run('replace-pdf',project,pdfPath,'--version',version,'--from-file',pdfIn);
  const fixture=await page.context().browser().newPage();
  await fixture.setContent('<p>Before</p>');
  const firstPdf=await fixture.pdf();
  await fixture.setContent('<p>After</p>');
  const secondPdf=await fixture.pdf();
  await fixture.close();
  const added=await page.request.post(root+'/new-asset/'+pdfPath.split('/').map(encodeURIComponent).join('/'),{
    headers:{Origin:base,'Content-Type':'application/octet-stream'},data:firstPdf,
  });
  assert.equal(added.status(),200);
  const originalPdf=await getPdf();
  require('node:fs').writeFileSync(pdfIn,secondPdf);
  const replaced=await replacePdf(originalPdf.sha256);
  assert.equal(replaced.verified,true);
  assert.equal(replaced.changed,true);
  assert.equal((await replacePdf(replaced.sha256)).changed,false);
  require('node:fs').writeFileSync(pdfIn,firstPdf);
  await assert.rejects(replacePdf(originalPdf.sha256),/HTTP 409/);
  assert.equal((await getPdf()).sha256,replaced.sha256);
  assert.deepEqual(require('node:fs').readFileSync(pdfOut),secondPdf);
  const shared=await page.request.post(base+'/account/teams/manage',{
    headers:{Origin:base},data:{name:project,direct:true,action:'link',access:'view'},
  });
  assert.equal(shared.status(),200);
  const room=await shared.json();
  assert.equal((await replacePdf(replaced.sha256)).sha256,originalPdf.sha256);
  console.log('PASS verified PDF attachment replacement, stale conflict, no-op and shared owner');
  await run(...args);
  assert.deepEqual(readOutput(),finalFigure);
  const current=await api(token,'read',file);
  await api(token,'update',{...file,version:current.version,content:'shared update'});
  const browserRead=await page.request.post(base+'/api/projects/'+room.name+'/sync',{
    headers:{Origin:base},data:{file:file.file,client:'browser'},
  });
  assert.match(browserRead.headers()['x-paper-activity'],/^\d+,\d+$/);
  assert.equal((await browserRead.json()).content,'shared update');
  const sync=async data=>{
    const r=await page.request.post(base+'/api/projects/'+room.name+'/sync',{
      headers:{Origin:base},data:{file:file.file,client:'browser',...data},
    });
    assert.equal(r.status(),200);
    return r.json();
  };
  const snapshot=await api(token,'read',file);
  const suggestion=await sync({base:snapshot.version,tracking:true,tx:'review',
    changes:[[0,0,'Draft ']]});
  const reviewed=await api(token,'read',file);
  assert.equal(reviewed.content,'Draft shared update');
  await api(token,'update',{...file,version:snapshot.version,content:'stale edit'},409);
  await api(token,'update',{...file,version:reviewed.version,content:'discard suggestions'},409);
  const unchanged=await sync({});
  assert.deepEqual(unchanged.suggestions,suggestion.suggestions);
  assert.equal(unchanged.version,reviewed.version);
  await sync({base:reviewed.version,tx:'undo-review',
    decision:{action:'reject',ids:suggestion.suggestions.map(r=>r.id)}});
  assert.equal((await api(token,'read',file)).content,snapshot.content);
  const csv={project,file:'src/results.csv'};
  await api(token,'create',{...csv,content:'before'},201);
  const csvSnapshot=await api(token,'read',csv);
  await api(token,'update',{...csv,version:csvSnapshot.version,content:'after'});
  const history=await page.request.get(base+'/api/projects/'+room.name+'/versions');
  assert.equal(history.status(),200);
  const revisions=(await history.json()).versions.filter(v=>v.changed.includes(csv.file));
  assert.equal(revisions.length,2);
  const original=await page.request.get(base+'/api/projects/'+room.name+'/versions/'+revisions[1].id+'?download=1');
  assert.equal(original.status(),200);
  const prior=execFileSync('python3',['-c',`
import io,sys,zipfile
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as z:
    sys.stdout.buffer.write(z.read('src/results.csv'))
`],{input:await original.body()});
  assert.equal(prior.toString(),'before');
  console.log('PASS initial CSV contents recoverable from shared history');
  const member=await pw.request.newContext({baseURL:base,ignoreHTTPSErrors:true,extraHTTPHeaders:{Origin:base}});
  assert.equal((await member.post('/account/login',{data:{email:'member@example.org',password}})).status(),200);
  const html=await (await member.get('/user/settings')).text();
  const headers={'X-Account-Context':html.match(/'X-Account-Context':'([a-f0-9]+)'/)[1]};
  async function issue(tag){
    const r=await member.post('/account/paper-key',{headers,data:{op:'generate',password,tag}});
    assert.equal(r.status(),200);
    return r.json();
  }
  const m=await issue();
  await api(m.token,'import?name=damaged',broken,400);
  await checkEncoding(m.token);
  await api(m.token,'read',file,404);
  await api(m.token,'download',{project,file:image},404);
  const pdfParams=new URLSearchParams({project,file:pdfPath,version:originalPdf.sha256});
  const memberWrite=()=>client.post('/api/v1/papers/replace-pdf?'+pdfParams,{
    headers:{Authorization:'Bearer '+m.token,'Content-Type':'application/pdf'},data:secondPdf,
  });
  assert.equal((await memberWrite()).status(),404);
  const memberBundle=execFileSync('python3',['-c',`
import io,sys,zipfile
b=io.BytesIO(sys.stdin.buffer.read())
with zipfile.ZipFile(b,'a') as z:
    z.writestr('paper/'+sys.argv[1],open(sys.argv[2],'rb').read())
sys.stdout.buffer.write(b.getvalue())
`,pdfPath,pdfIn],{input:zip});
  assert.equal((await api(m.token,upload,memberBundle,201)).main_file,'main.tex');
  const races=await Promise.all([memberWrite(),memberWrite()]);
  assert.deepEqual(races.map(r=>r.status()).sort(),[200,409]);
  assert.equal((await getPdf()).sha256,originalPdf.sha256);
  console.log('PASS simultaneous PDF replacements have one winner and preserve the other account');
  const figure=await client.post('/api/v1/papers/download',{headers:{Authorization:'Bearer '+m.token},data:{project,file:image}});
  assert.equal(figure.status(),200);
  assert.match(figure.headers()['cache-control'],/no-store/);
  assert.deepEqual(await figure.body(),initial);
  const other=await api(m.token,'read',file);
  assert.equal(other.content,old.content);
  const config=await member.get('/api/projects/'+encodeURIComponent(project)+'/config');
  assert.match(config.headers()['x-paper-activity'],/^[1-9]\d*,\d+$/);
  await api(m.token,'update',{...file,version:other.version,content:'private'});
  assert.equal((await api(token,'read',file)).content,'shared update');
  const prefs=async rows=>{
    const result=await page.request.post(base+'/account/preferences',{headers:{Origin:base},data:{account,rows}});
    assert.equal(result.status(),200);
  };
  const renamed={...file,project:'新题目 / Revised'};
  const title=name=>['pref','desk-title-'+name,'',renamed.project];
  await prefs([title(project)]);
  const ownerRead=await api(token,'read',renamed);
  assert.equal(ownerRead.content,'shared update');
  await api(token,'update',{...renamed,version:ownerRead.version,content:'new title update'});
  assert.equal((await api(token,'read',file)).content,'new title update');
  await api(m.token,'read',renamed,400);
  await prefs([['item',project,'alias','Legacy title']]);
  await api(token,'read',{...file,project:'Legacy title'},404);
  await prefs([['pref','desk-title-'+project,'',null]]);
  assert.equal((await api(token,'read',{...file,project:'Legacy title'})).content,'new title update');
  await prefs([title(project)]);
  await prefs([title('CLI sample')]);
  await api(token,'read',renamed,409);
  await prefs([['pref','desk-title-CLI sample','','CLI revised']]);
  await api(token,'import?name=CLI%20revised',zip,409);
  await prefs([['item','CLI sample','state','trash']]);
  await api(token,'read',{...file,project:'CLI revised'},404);
  await api(token,'create',{...file,project:'CLI sample',file:'lost.tex',content:'x'},404);
  await api(token,'read',{...file,project:room.name},400);
  await api(m.token,'read',{...file,project:room.name},400);
  for(const name of ['register','registered paper']){
    await api(m.token,'import?name='+encodeURIComponent(name),zip,201);
    assert.equal((await api(m.token,'read',{...file,project:name})).content,old.content);
  }
  const registration=await member.post('/api/projects/register',{data:{}});
  assert.equal(registration.status(),403);
  console.log('PASS dashboard titles, ambiguous names, trash, member routes and parallel writers');
  await issue(m.key.tag);
  await api(m.token,'read',file,401);
  await page.click('#paper-revoke');
  await page.click('.confirm-accept');
  await page.locator('#paper-revoke').waitFor({state:'hidden'});
  await api(token,'read',file,401);
  await client.dispose();
  await member.dispose();
  console.log('PASS personal paper API, isolated accounts, upload, Unicode sync, stale versions, rotation and revocation');
};
