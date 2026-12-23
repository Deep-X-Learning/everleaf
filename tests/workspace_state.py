"""Check restart and directory replacement against disposable workspace state."""
import importlib
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import accounts
import registration
import viewer
from tinyleaf import server

with TemporaryDirectory() as tmp:
    root = Path(tmp)
    accounts.BASE = root / 'state'
    # Upgrade an existing line-only comment and exercise repeat startup.
    with accounts.connect() as db:
        db.execute('CREATE TABLE team_notes(id INTEGER PRIMARY KEY,team INTEGER,user INTEGER,stamp INTEGER,file TEXT,line INTEGER,quote TEXT,body TEXT,resolved INTEGER DEFAULT 0)')
        db.execute("INSERT INTO team_notes(team,user,file,line,quote,body) VALUES(2,1,'old.tex',3,'old','Preserved')")
    accounts.setup()
    accounts.setup()
    with accounts.connect() as db:
        old=db.execute('SELECT line,quote,body,source_column FROM team_notes').fetchone()
        assert tuple(old)==(3,'old','Preserved',None)
    print('PASS existing line-only comments survive the column migration and repeated startup')
    proof = registration.proof('member@example.org', '001234')
    importlib.reload(registration)
    assert registration.proof('member@example.org', '001234') == proof
    assert registration.proof('other@example.org', '001234') != proof
    assert (accounts.BASE / 'signup.key').stat().st_mode & 0o077 == 0
    print('PASS signup proof survives reload and remains mailbox-specific')

    project = root / 'Welcome'
    project.mkdir()
    server._config = dict(project_path=project, config_dir=root / 'config')
    info = project.stat()
    token = 'a' * 64
    with accounts.connect() as db:
        db.execute("INSERT INTO users VALUES(1,'local:test','test@example.org','','owner',0,0)")
        db.execute("INSERT INTO teams VALUES(1,'room','Welcome',1,0,1)")
        db.execute("INSERT INTO shared_sources VALUES(1,1,'Welcome',?,?)", (info.st_dev, info.st_ino))
        db.execute("INSERT INTO team_links VALUES(1,?,'view')", ('b' * 64,))
        db.execute("INSERT INTO viewer_links VALUES(1,?)", (token,))
    assert viewer.load(dict(token=token, kind='status')).status_code == 204
    project.rename(root / 'old')
    project.mkdir()
    with patch.object(viewer.collaboration, 'viewer_seen') as seen:
        for kind in ('status', 'list', 'reader-build'):
            try:
                viewer.load(dict(token=token, kind=kind))
            except ValueError:
                pass
            else:
                raise AssertionError('Old link accepted for replacement directory')
        seen.assert_not_called()
    print('PASS revoked viewer cannot refresh presence or build replacement project')
