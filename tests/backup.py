"""Exercise scheduled backups using only temporary local data."""
import asyncio
import json, time
from types import SimpleNamespace
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import accounts
import github_sync as sync
from tinyleaf import server

with TemporaryDirectory() as tmp:
    root = Path(tmp)
    accounts.BASE = root / 'state'
    accounts.setup()
    project = root / 'Welcome'
    project.mkdir()
    (project / 'main.tex').write_text('Welcome')
    sub = project / 'chapter'
    sub.mkdir()
    (sub / 'one.tex').write_text('Chapter')
    server._config = dict(project_path=project, config_dir=root / 'config')
    with accounts.connect() as db:
        db.execute("INSERT INTO users VALUES(1,'local:test','test@example.org','','owner',0,0)")
        pid = sync.resolve(db, 1, 'Welcome')[0]
        db.execute("""INSERT INTO github_sync(user_id,pid,project,revision,zone,cadence,clock,due)
                      VALUES(1,?,'Welcome','test','Missing/Zone','daily','10:00',0)""", (pid,))
        row = dict(db.execute('SELECT * FROM github_sync').fetchone())
    assert set(sync.snapshot(row)[1]) == {'main.tex', 'chapter/one.tex'}
    read = sync.viewer.content
    def concurrent_read(*args):
        content = read(*args)
        if args[1] == 'main.tex':
            replacement = project / '.saving'
            replacement.write_text('Changed')
            replacement.replace(project / 'main.tex')
        return content

    with patch.object(sync.viewer, 'content', side_effect=concurrent_read):
        try:
            sync.snapshot(row)
        except ValueError as error:
            assert 'Project changed' in str(error)
        else:
            raise AssertionError('Mixed snapshot accepted')
    assert sync.snapshot(row)[1]['main.tex'] == b'Changed'
    print('PASS same-size replacement during backup rejected')
    sub.chmod(0)
    try:
        try:
            sync.snapshot(row)
        except PermissionError:
            pass
        else:
            raise AssertionError('Incomplete snapshot accepted')
    finally:
        sub.chmod(0o700)
    with patch.object(sync, 'guard', side_effect=PermissionError):
        asyncio.run(sync.run(row))
    with accounts.connect() as db:
        result = db.execute('SELECT result,checked,due FROM github_sync').fetchone()
        assert result['result'] == 'failed' and result['due'] > result['checked']
    print('PASS incomplete backup rejected and invalid schedule deferred')
    with accounts.connect() as db:
        db.execute('DELETE FROM github_sync')

    def job():
        with accounts.connect() as db:
            return dict(db.execute('SELECT * FROM github_sync').fetchone())

    def request(op, revision='', repo='test/paper', cadence='6h', zone='UTC', expected=200):
        data = dict(op=op, project='Welcome', pid=pid, revision=revision, repo=repo,
                    token='github_pat_' + 'A'*20, cadence=cadence, zone=zone, clock='10:00')
        req = SimpleNamespace(headers={'x-workspace-id':'1'}, json=lambda:data)
        response = asyncio.run(sync.handle(req, {'id':1}))
        assert response.status_code == expected, response.status_code
        return json.loads(response.body)

    with patch.object(sync.GitHub, 'verify', return_value=123) as verify, \
         patch.object(sync, 'publish', return_value='commit1') as publish:
        request('enable', zone='Missing/Zone', expected=400)
        verify.assert_not_called()
        request('enable')
        first = job()
        assert first['due'] <= time.time() and sync.wake.is_set()
        assert request('status')['pending']
        publish.side_effect = RuntimeError()
        asyncio.run(sync.run(first))
        failed = job()
        assert not failed['head'] and not failed['digest'] and failed['due'] > time.time()
        assert not request('status')['pending']
        publish.side_effect = None
        asyncio.run(sync.run(failed))
        saved = job()
        assert saved['head'] == 'commit1' and saved['result'] == 'uploaded'
        assert set(publish.call_args.args[2]) == {'main.tex', 'chapter/one.tex'}
        sync.wake.clear()
        request('enable', saved['revision'], cadence='daily')
        updated = job()
        assert updated['head'] == saved['head'] and updated['digest'] == saved['digest']
        assert updated['due'] > time.time() and not sync.wake.is_set()
        with patch.object(sync, 'client') as client:
            asyncio.run(sync.run(updated))
            client.assert_not_called()
        assert job()['result'] == 'unchanged'
        (sub / 'one.tex').unlink()
        publish.return_value = 'commit2'
        asyncio.run(sync.run(job()))
        assert job()['head'] == 'commit2' and set(publish.call_args.args[2]) == {'main.tex'}
        verify.return_value = 456
        request('enable', updated['revision'], repo='test/other')
        assert job()['branch'] != saved['branch'] and request('status')['pending']
        queued = job()
        request('disable', queued['revision'])
        asyncio.run(sync.run(queued))
        assert request('status')['settings'] is None
        assert publish.call_count == 3
print('PASS first backup, retry, unchanged skip, deletion, reschedule and new target')
