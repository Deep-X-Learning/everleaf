"""Exercise credential lifecycle in a disposable workspace only."""
import asyncio
from contextlib import closing
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import time
from types import SimpleNamespace
import accounts
import paper_api


async def lifecycle():
    user = dict(id=1, email='owner@example.org', state='owner')
    now = int(time.time())
    password = 'local-only-password'
    with closing(accounts.connect()) as db, db:
        db.execute("INSERT INTO users VALUES(1,'local:owner',?,'','owner',0,0)", (user['email'],))
        accounts.reset(db, 1, accounts.hasher.hash(password))
        db.execute("INSERT INTO sessions VALUES('test',1,?)", (now+60,))
    req = SimpleNamespace(headers={'x-account-context': accounts.account_context(user)},
                          method='POST', body=b'{}')
    async def generate(pw, tag=None):
        req.json = lambda: dict(op='generate', password=pw, tag=tag)
        return await paper_api.manage(req, user, 'test')
    assert (await generate('wrong-password')).status_code == 400
    req.headers['x-account-context'] = 'different account'
    assert (await generate(password)).status_code == 409
    req.headers['x-account-context'] = accounts.account_context(user)
    first = json.loads((await generate(password)).body)
    assert (await generate(password)).status_code == 409
    req.headers['authorization'] = 'Bearer ' + first['token']
    assert paper_api.authenticate(req)['id'] == 1
    with closing(accounts.connect()) as db, db:
        assert first['token'] not in str(tuple(db.execute('SELECT * FROM paper_keys').fetchone()))
        db.execute('UPDATE paper_keys SET expires=?', (now-1,))
    assert paper_api.authenticate(req) is None
    rotations = await asyncio.gather(*(generate(password, first['key']['tag']) for _ in range(2)))
    assert sorted(r.status_code for r in rotations) == [200, 409]
    result = next(r for r in rotations if r.status_code == 200)
    assert paper_api.authenticate(req) is None
    req.headers['authorization'] = 'Bearer ' + json.loads(result.body)['token']
    assert paper_api.authenticate(req)['id'] == 1
    with closing(accounts.connect()) as db, db:
        db.execute("UPDATE users SET state='disabled'")
        db.execute("UPDATE users SET state='owner'")
    assert paper_api.authenticate(req) is None
    result = await generate(password)
    req.headers['authorization'] = 'Bearer ' + json.loads(result.body)['token']
    with closing(accounts.connect()) as db, db:
        accounts.reset(db, 1, accounts.hasher.hash('new-local-password'))
    assert paper_api.authenticate(req) is None
    assert (await generate('new-local-password')).status_code == 401
    with closing(accounts.connect()) as db, db:
        db.execute("INSERT INTO sessions VALUES('test',1,?)", (now+60,))
    final = await generate('new-local-password')
    assert final.status_code == 200
    req.headers['authorization'] = 'Bearer ' + json.loads(final.body)['token']
    with closing(accounts.connect()) as db, db:
        db.execute("DELETE FROM users WHERE id=1")
        assert not db.execute('SELECT 1 FROM paper_keys').fetchone()
    assert paper_api.authenticate(req) is None


with TemporaryDirectory() as directory:
    accounts.BASE = Path(directory)
    accounts.setup()
    accounts.setup()
    asyncio.run(lifecycle())
print('PASS paper keys expire, reject stale rotations and stay revoked after reactivation and password changes')


async def worker_errors():
    from unittest.mock import AsyncMock, patch
    from aiohttp import ClientPayloadError
    from tinyleaf._vendor.httpserver import HTTPException, StreamingResponse

    me = dict(id=2, state='approved')
    for status in (201, 204, 302, 500):
        from tinyleaf._vendor.httpserver import JSONResponse
        response = JSONResponse({}, status_code=status)
        with patch.object(paper_api.workspaces, 'forward', return_value=response):
            try:
                await paper_api.dispatch(me, 'demo', 'import-zip', b'test', 'application/zip')
            except HTTPException as exc:
                assert exc.status_code == 503
            else:
                raise AssertionError('Unexpected worker status was accepted')
    for interrupted in (True, False):
        async def truncated():
            yield b'{"version":"unfinished'
            if interrupted:
                raise ClientPayloadError('Response lost')

        cleanup = AsyncMock()
        response = StreamingResponse(truncated(), background=cleanup)
        with patch.object(paper_api.workspaces, 'forward', return_value=response) as forward:
            try:
                await paper_api.dispatch(me, 'demo', 'import-zip', b'test', 'application/zip')
            except HTTPException as exc:
                assert exc.status_code == 503
            else:
                raise AssertionError('Incomplete workspace response was accepted')
        forward.assert_awaited_once()
        cleanup.assert_awaited_once()


asyncio.run(worker_errors())
print('PASS interrupted paper responses close the workspace stream and never replay a write')


async def receipts():
    """A success status alone is not a write receipt."""
    from unittest.mock import AsyncMock, patch
    from tinyleaf import server
    user = dict(id=1, state='owner', email='owner@example.org')
    with TemporaryDirectory() as tmp, patch.object(accounts, 'BASE', Path(tmp)/'state'), \
            patch.object(server, '_config', dict(project_path=tmp+'/Welcome', config_dir=tmp)):
        accounts.setup()
        (Path(tmp)/'projects'/'demo').mkdir(parents=True)
        with closing(accounts.connect()) as db, db:
            db.execute("INSERT INTO users VALUES(1,'local:owner',?,'','owner',0,0)", (user['email'],))
        async def run(op, replies, authorized=True):
            headers = {'content-type':'application/zip' if op=='import' else 'application/json'}
            req = SimpleNamespace(method='POST', headers=headers, query_string='name=new',
                                  path=paper_api.PREFIX+op,
                                  body=b'{"project":"demo","file":"main.tex","content":"new","version":"base"}')
            auth = [user, user if authorized else None]
            with patch.object(paper_api, 'authenticate', side_effect=auth), \
                 patch.object(paper_api, 'dispatch', AsyncMock(side_effect=replies)) as dispatch:
                result = await paper_api.handle(req)
            assert dispatch.await_count == len(replies)
            return result.status_code

        before = dict(content='old', version='base')
        assert await run('import', [{}]) == 503
        assert await run('import', [dict(name='other')]) == 503
        assert await run('create', [dict(ok=False)]) == 503
        assert await run('update', [before, dict(accepted=True)]) == 503
        assert await run('update', [before, dict(accepted=True,version='base')]) == 503
        assert await run('update', [before, dict(accepted='false',version='changed')]) == 503
        assert await run('update', [before, dict(events=[],version='newer')]) == 409
        assert await run('update', [before], authorized=False) == 401
        with closing(accounts.connect()) as db:
            assert not db.execute('SELECT 1 FROM paper_activity').fetchone()


asyncio.run(receipts())
print('PASS incomplete receipts never report success and a revoked key stops a pending update')

# A common prefix or suffix can span several chunks, including astral Unicode.
from tinyleaf.live import apply
for size in (0, 1, 4095, 4096, 4097, 8192):
    left, right = '🌿'*size, '文'*size
    for old, new in (('', 'insert'), ('remove', ''), ('🍎', '🍏'), ('abc', 'xy')):
        before = left + old + right
        after = left + new + right
        change = paper_api.source_change(before, after)
        assert apply(before, [change]) == after
        assert change[:2] == [2*size, 2*size+len(old.encode('utf-16-le'))//2]
print('PASS Unicode edits across prefix and suffix chunk boundaries')
