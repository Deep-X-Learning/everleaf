"""Exercise scheduled backup failure paths using only temporary local data."""
import asyncio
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
