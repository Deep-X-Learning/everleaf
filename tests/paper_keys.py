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
    first = json.loads((await generate(password)).body)
    assert (await generate(password)).status_code == 409
    req.headers['authorization'] = 'Bearer ' + first['token']
    assert paper_api.authenticate(req)['id'] == 1
    with closing(accounts.connect()) as db, db:
        assert first['token'] not in str(tuple(db.execute('SELECT * FROM paper_keys').fetchone()))
        db.execute('UPDATE paper_keys SET expires=?', (now-1,))
    assert paper_api.authenticate(req) is None
    result = await generate(password, first['key']['tag'])
    assert result.status_code == 200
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


with TemporaryDirectory() as directory:
    accounts.BASE = Path(directory)
    accounts.setup()
    accounts.setup()
    asyncio.run(lifecycle())
print('PASS paper keys expire, reject stale rotations and stay revoked after reactivation and password changes')
