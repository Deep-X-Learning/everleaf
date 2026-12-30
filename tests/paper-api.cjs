const assert = require('node:assert/strict');
const {execFileSync}=require('node:child_process');

module.exports=async function paperAPI(page,base,password,pw,tmp) {
  const client=await pw.request.newContext({baseURL:base,ignoreHTTPSErrors:true});
  const zip=execFileSync('python3',['-c',`
import io, sys, zipfile
b=io.BytesIO()
with zipfile.ZipFile(b,'w') as z:
    z.writestr('paper/main.tex','Test 🧪')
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
    assert.ok((await guide.getAttribute('href')).endsWith(language==='zh'?'/paper-api.zh-CN.md':'/paper-api.md'));
    assert.doesNotMatch(await page.locator('#paper-api').innerText(),/Let an agent import|允许 Agent 以你的身份|api\/v1\/papers/);
  }
  await page.fill('#paper-password',password);
  await page.click('#paper-generate');
  await page.locator('#paper-value').waitFor();
  const token=await page.inputValue('#paper-value');
  assert.ok(token.startsWith('el_'));
  await page.reload();
  await page.locator('#paper-revoke').waitFor();
  assert.equal(await page.inputValue('#paper-value'),'');
  assert.ok(!(await page.content()).includes(token));
  await api(null,'read',file,401);
  const upload='import?name='+encodeURIComponent(project);
  await api(token,upload,zip,201);
  await api(token,upload,zip,409);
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
  const local=tmp+'/agent.tex';
  const exec=require('node:util').promisify(require('node:child_process').execFile);
  const run=async(...args)=>{
    const {stdout}=await exec('python3',['tools/paper.py',...args],{
      env:{...process.env,EVERLEAF_API_KEY:token,EVERLEAF_URL:base,SSL_CERT_FILE:tmp+'/cert.pem'},
    });
    return JSON.parse(stdout);
  };
  fsWrite('First draft');
  function fsWrite(source){require('node:fs').writeFileSync(local,source)}
  await run('import','CLI sample',local);
  const first=await run('read','CLI sample','main.tex');
  assert.equal(first.content,'First draft');
  fsWrite('Revised 文稿');
  await run('update','CLI sample','main.tex','--version',first.version,'--from-file',local);
  assert.equal((await run('read','CLI sample','main.tex')).content,'Revised 文稿');
  console.log('PASS Python paper client imports and updates over verified HTTPS');
  const shared=await page.request.post(base+'/account/teams/manage',{
    headers:{Origin:base},data:{name:project,direct:true,action:'link',access:'view'},
  });
  assert.equal(shared.status(),200);
  const room=await shared.json();
  const current=await api(token,'read',file);
  await api(token,'update',{...file,version:current.version,content:'shared update'});
  const browserRead=await page.request.post(base+'/api/projects/'+room.name+'/sync',{
    headers:{Origin:base},data:{file:file.file,client:'browser'},
  });
  assert.equal((await browserRead.json()).content,'shared update');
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
  await api(m.token,'read',file,404);
  await api(m.token,upload,zip,201);
  const other=await api(m.token,'read',file);
  assert.equal(other.content,old.content);
  await api(m.token,'update',{...file,version:other.version,content:'private'});
  assert.equal((await api(token,'read',file)).content,'shared update');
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
