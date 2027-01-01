"""Check restart and directory replacement against disposable workspace state."""
import asyncio
import importlib
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from types import SimpleNamespace

import accounts
import collaboration
import registration
import reader_build
import viewer
from tinyleaf import handlers, server
from tinyleaf._vendor.httpserver import HTTPException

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

    with accounts.connect() as db:
        note = db.execute("INSERT INTO team_notes(team,user,file) VALUES(?,1,' intro.tex')", (-tid,)).lastrowid
    (project / 'intro.tex').write_text('Original')
    (project / ' intro.tex').write_text('Imported')
    handlers.handle_mkdir(dict(path=' chapters'), config, 'Welcome')
    body = dict(old_path=' intro.tex', new_path=' chapters/intro.tex')
    req = SimpleNamespace(method='POST', path='/api/projects/Welcome/rename', json=lambda: body)
    change = collaboration.note_move(req, me)
    handlers.handle_rename_path(body, config, 'Welcome')
    collaboration.move_notes(change)
    assert (project / 'intro.tex').read_text() == 'Original'
    assert (project / ' chapters/intro.tex').read_text() == 'Imported'
    assert not (project / 'chapters').exists()
    with accounts.connect() as db:
        assert db.execute('SELECT current_path FROM team_notes WHERE id=?', (note,)).fetchone()[0] == body['new_path']
    print('PASS imported paths retain leading spaces in file operations and comment moves')

    for target in ('sub/extra/child', 'sub/./extra/child', None, 'bad\0name'):
        try:
            handlers.handle_rename_path(dict(old_path='sub', new_path=target), config, 'Welcome')
        except HTTPException as exc:
            assert exc.status_code == 400
        else:
            raise AssertionError('Invalid rename succeeded')
        assert not (project / 'sub/extra').exists()
    print('PASS invalid folder moves leave no partial directories')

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
        (root/'paper.tex').unlink()
        (root/'build').mkdir()
        (root/'build/main.tex').write_text(r'\documentclass{book}')
        (root/'src').mkdir()
        (root/'src/Paper.TEX').write_text('% license\n'*600 + r'\documentclass{book}')
        assert_main('src/Paper.TEX')
        (root/'src/Paper.synctex.gz').touch()
        (root/'.tinyleaf.json').write_text('{"main_file":"removed.tex"}')
        assert handlers._find_synctex_file(root, {})[1]=='src/Paper.TEX'
        (root/'paper.tex').write_text(r'\documentclass{article}')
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

# A replacement can preserve mtime and size (for example a restored source).
with TemporaryDirectory() as tmp:
    path = Path(tmp)
    info = path.stat()
    row = dict(device=info.st_dev, inode=info.st_ino)
    main = path / 'main.tex'
    main.write_text('Before')
    original = main.stat()
    before = reader_build.snapshot(row, path)[0]
    assert reader_build.snapshot(row, path)[0] == before
    other = path / '.restored'
    other.write_text('After!')
    os.utime(other, ns=(original.st_atime_ns, original.st_mtime_ns))
    other.replace(main)
    assert main.stat().st_size == original.st_size and main.stat().st_mtime_ns == original.st_mtime_ns
    assert reader_build.snapshot(row, path)[0] != before, 'Stale viewer cache key'
print('PASS viewer cache notices same-size replacements with preserved modification times')

with TemporaryDirectory() as tmp, TemporaryDirectory() as dest:
    path = Path(tmp)
    row = dict(device=path.stat().st_dev, inode=path.stat().st_ino)
    main = path / 'main.tex'
    main.write_text('One')
    read = viewer.content
    def change_source(root, name, limit, **options):
        data = read(root, name, limit, **options)
        if name == 'main.tex' and not options:
            main.write_text('Two')
        return data
    with patch.object(viewer, 'content', side_effect=change_source):
        try:
            reader_build.snapshot(row, path, Path(dest))
        except ValueError as exc:
            assert 'Project changed' in str(exc)
        else:
            raise AssertionError('Reader accepted an inconsistent copy')
    version = reader_build.snapshot(row, path, Path(dest))[0]
    assert version == reader_build.snapshot(row, path)[0]
    assert (Path(dest)/'main.tex').read_text() == 'Two'
    print('PASS concurrent changes invalidate a reader copy and retry uses current text')

    row['team'] = 7
    with patch.object(asyncio, 'to_thread', side_effect=[ValueError(), (version, {}, [])]) as capture:
        response = asyncio.run(reader_build.request(row, path, {'op': 'version'}))
        assert response.status_code == 200 and capture.call_count == 2
    with patch.object(asyncio, 'to_thread', side_effect=FileNotFoundError()) as capture:
        response = asyncio.run(reader_build.request(row, path, {'op': 'compile'}))
        assert response.status_code == 422 and capture.call_count == 2
    assert 7 not in reader_build.running
print('PASS reader retries temporary source replacement once and releases the busy flag')

async def during_recompile():
    # Recompile and the previous preview refer to separate workers.
    key = 'displayed'
    row = {'team': 7}
    request = dict(id=key, op='output', name='output.aux')
    with patch.dict(reader_build.cache, {key: {'team': 7}}):
        reader_build.running.add(7)
        try:
            with patch.object(asyncio, 'to_thread', return_value=b'report'):
                assert (await reader_build.request(row, None, request)).status_code == 200
                assert (await reader_build.request({'team': 8}, None, request)).status_code == 410
                assert (await reader_build.request(row, None, {'op':'compile'})).status_code == 429
                assert 7 in reader_build.running
        finally:
            reader_build.running.discard(7)
asyncio.run(during_recompile())
print('PASS cached output remains available during a new build and is scoped to its team')

async def overlapping_reads():
    key = 'overlap'
    row = {'team': 7}
    entered = asyncio.Event()
    release = asyncio.Event()
    async def blocked_output(*args):
        entered.set()
        await release.wait()
        return b'report'
    async def read():
        return await reader_build.request(row, None, dict(id=key, op='output', name='output.aux'))
    with patch.dict(reader_build.cache, {key: {'team': 7}}), patch.object(asyncio, 'to_thread', blocked_output):
        first = asyncio.create_task(read())
        await entered.wait()
        second = asyncio.create_task(read())
        await asyncio.sleep(0)
        try:
            assert not second.done(), 'Second viewer of same cached PDF was blocked'
            assert (await read()).status_code == 429
            first.cancel()
            await asyncio.gather(first, return_exceptions=True)
            await reader_build.discard(key)
            assert key in reader_build.cache and key in reader_build.reading
        finally:
            release.set()
            await asyncio.gather(first, second, return_exceptions=True)
        assert second.result().status_code == 200 and key not in reader_build.reading
asyncio.run(overlapping_reads())
print('PASS concurrent cached readers share a PDF and cancellation does not evict it early')

async def long_viewer_log():
    from unittest.mock import Mock
    import aiohttp
    stream = aiohttp.StreamReader(Mock(), 65536)
    message = '\\' * 65536
    for event, data in [('log', dict(line=message)), ('done', dict(status='success', pdf_url='main.pdf'))]:
        stream.feed_data(handlers._sse_frame(data, event).encode())
    stream.feed_eof()
    lines, result = await reader_build.compile_result(stream)
    assert lines == [message[:500]] and result['pdf_url'] == 'main.pdf'
asyncio.run(long_viewer_log())
print('PASS long escaped compiler log lines do not hide the final viewer PDF')
