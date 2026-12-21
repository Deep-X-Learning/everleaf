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
    await page.locator('.project-title-line a').first().click();
    await page.locator('.cm-content').first().waitFor();
    console.log('PASS login dashboard and editor');
    if (!(await page.locator('#btn-compile.compiling').count())) await page.click('#btn-compile');
    await page.locator('#pdf-container canvas').first().waitFor({ timeout: 30000 });
    console.log('PASS PDF');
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
    const manage = '/account/teams/manage';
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
    const join = (code) => post(member, '/account/teams/join', { token: linkToken }, code);
    await join(200);
    const role = async (expected) => {
      const room = await post(member, manage, { name });
      assert.equal(room.access, expected);
      assert.equal(room.linkToken, undefined);
    };
    await role('view');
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
    const restored = await post(member, sync, doc);
    assert.equal(restored.content, initial.content);
    await setRole('edit');
    await role('edit');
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
    console.log('PASS anonymous viewer, member roles and link revocation');
  } finally {
    await b?.close();
    proxy.closeAllConnections();
    proxy.close();
  }
})().catch((e) => {
  console.log(e.message.slice(0, 280));
  process.exit(1);
});
