"""Check restart and directory replacement against disposable workspace state."""
import importlib
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from types import SimpleNamespace

import accounts
import collaboration
import registration
import viewer
from tinyleaf import handlers, server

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
    me = dict(id=1, state='owner')
    config = dict(server._config, mode='single')
    (project / 'macros.sty').write_text(r'''\RequirePackage[unicode]{hyperref,newtxmath}
\newcommand{\myPair}[2]{#1#2}
\newcommand{\withDefault}[2][x]{#1#2}
\newtheorem{claim}{Claim}
% \newcommand{\commented}{unused}
''')
    (project / 'preamble.tex').write_text(r'''\usepackage[
    margin=0pt
]{geometry, % two packages
    graphicx}
% \usepackage{ignored}
''')
    symbols = handlers.handle_project_symbols(config, 'Welcome')
    assert symbols['packages'] == ['geometry','graphicx','hyperref','newtxmath']
    assert symbols['packageFiles']['preamble.tex'] == ['geometry','graphicx']
    assert [(m['name'], m['args'], m['optional'], m['environment']) for m in symbols['definitions']] == [
        ('myPair',2,False,False), ('withDefault',1,True,False), ('claim',0,False,True)]
    print('PASS project completion metadata includes packages and custom definitions')
    with accounts.connect() as db:
        tid = db.execute("INSERT INTO project_discussions(owner,project,device,inode) VALUES(1,'Welcome',?,?)",
                         (info.st_dev, info.st_ino)).lastrowid
        db.execute("INSERT INTO team_notes(team,user,file) VALUES(?,1,'first.tex')", (-tid,))
    (project / 'first.tex').write_text('First')
    body = dict(old_path='./first.tex', new_path='sub//moved.tex')
    req = SimpleNamespace(method='POST', path='/api/projects/Welcome/rename', json=lambda: body)
    change = collaboration.note_move(req, me)
    handlers.handle_rename_path(body, config, 'Welcome')
    collaboration.move_notes(change)
    with accounts.connect() as db:
        assert db.execute('SELECT current_path FROM team_notes WHERE team=?', (-tid,)).fetchone()[0] == 'sub/moved.tex'
    path = 'sub/./moved.tex'
    req = SimpleNamespace(method='DELETE', path='/api/projects/Welcome/files/' + path)
    change = collaboration.note_move(req, me)
    handlers.handle_delete_file(config, 'Welcome', path)
    collaboration.move_notes(change)
    (project / 'sub/moved.tex').write_text('Replacement')
    with accounts.connect() as db:
        assert db.execute('SELECT current_path FROM team_notes WHERE team=?', (-tid,)).fetchone()[0] == ''
    print('PASS comment paths follow normalized moves and stay detached after deletion and reuse')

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

# A chapter sorted before the actual document must not determine the PDF.
with TemporaryDirectory() as tmp:
    root = Path(tmp)
    (root/'appendix.tex').write_text('An appendix')
    (root/'paper.tex').write_text(r'\documentclass{article}')
    fd = os.open(root, viewer.DIR)
    try:
        def assert_main(name):
            assert viewer.main_file(fd, viewer.sources(fd)) == name
            assert handlers._detect_main_file(root) == name
        assert_main('paper.tex')
        (root/'main.tex').write_text(r'% \documentclass{book}')
        assert_main('paper.tex')
        (root/'main.tex').write_text(r'\documentclass{book}')
        assert_main('main.tex')
        (root/'.tinyleaf.json').write_text('{"main_file":"paper.tex"}')
        assert viewer.main_file(fd, viewer.sources(fd)) == 'paper.tex'
    finally:
        os.close(fd)
print('PASS viewer and editor agree on main document and honor explicit viewer selection')
