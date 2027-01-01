"""Exercise concurrent project mutations on a disposable project."""
import json
import io
import zipfile
import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from tinyleaf import handlers, live, server, tracking
from tinyleaf._vendor.httpserver import HTTPException

with TemporaryDirectory() as tmp:
    root = Path(tmp)
    (root / 'main.tex').write_text('source')
    config = {'config_dir': root, 'mode': 'multi'}
    request = lambda body: SimpleNamespace(json=lambda: body)
    handlers._write_project_config(root, {'main_file': 'main.tex'})
    original = (root / '.tinyleaf.json').read_bytes()
    try:
        handlers._write_project_config(root, {'bad': object()})
    except TypeError:
        pass
    else:
        raise AssertionError('Unserializable setting accepted')
    assert (root / '.tinyleaf.json').read_bytes() == original
    assert not list(root.glob('.config-*'))
    print('PASS failed project setting serialization leaves the prior configuration intact')

    store = tracking.location(config, root)
    tracking.write(store, {'main.tex': {'rows': []}})
    revision = live.created
    entered, resume = Event(), Event()
    write = handlers._write_project_config

    def delayed_write(path, settings):
        if settings.get('main_file') == 'renamed.tex' and not entered.is_set():
            entered.set()
            assert resume.wait(5)
        write(path, settings)

    with patch.object(server, '_config', config), patch.object(handlers, '_get_project_dir', return_value=root), \
            patch.object(handlers, '_write_project_config', delayed_write), ThreadPoolExecutor(2) as pool:
        move = request({'old_path': 'main.tex', 'new_path': 'renamed.tex'})
        rename = pool.submit(server.api_rename_path, move, 'demo')
        assert entered.wait(5)
        try:
            save = pool.submit(server.api_put_config, request({'auto_compile': True}), 'demo')
            if live.lock.acquire(blocking=False):
                live.lock.release()
                raise AssertionError("Rename did not hold the sync lock")
        finally:
            resume.set()
        rename.result()
        save.result()
        assert json.loads((root / '.tinyleaf.json').read_text()) == {'main_file':'renamed.tex', 'auto_compile': True}
        assert set(tracking.read(store)) == {'renamed.tex'}
        server.api_delete_file(None, 'demo', 'renamed.tex')
        assert not tracking.read(store)
        assert live.created == revision + 2
    print('PASS rename, compiler preferences and deletion preserve review and file tree consistency')

# A reviewer edit must not become an ordinary direct edit if review storage
# fails. A retry from the same base should apply and record the change once.
with TemporaryDirectory() as tmp:
    root = Path(tmp)
    source = root / 'main.tex'
    original = b'hello\r\n'
    source.write_bytes(original)
    source.chmod(0o640)
    config = {'config_dir': root}
    store = tracking.location(config, root)
    history = MagicMock(last={'main.tex': tracking.digest(original.decode())})
    def sync(**opts):
        payload = dict(file='main.tex', client='test', author='member@example.org',
                       uid=2, access='review', **opts)
        return live.sync(SimpleNamespace(json=lambda: payload, body=b'{}'), 'demo')

    with patch.object(server, '_config', config), patch.object(handlers, '_get_project_dir', return_value=root), \
            patch.object(server, 'project_history', return_value=history):
        base = sync()['version']
        change = dict(base=base, tx='test-tx', changes=[[5, 5, '!']])
        with patch.object(tracking, 'write', side_effect=OSError('Review storage full')):
            try:
                sync(**change)
            except OSError:
                pass
            else:
                raise AssertionError('Expected a storage failure')
        assert source.read_bytes() == original, 'Failed suggestion changed the document'
        assert sync()['version'] == base
        history.checkpoint.assert_not_called()
        assert not list(root.glob('.save-*'))
        sync(**change)
        assert source.read_text() == 'hello!\n'
        assert source.stat().st_mode & 0o777 == 0o640, 'Collaborative edit lost file permissions'
        assert len(tracking.read(store)['main.tex']['rows']) == 1
        history.checkpoint.assert_called_once()
        assert not list(root.glob('.save-*'))
print('PASS failed suggestion leaves exact source and version intact for retry')

# A failed upload must not leave a truncated file that blocks create-only retries.
with TemporaryDirectory() as tmp:
    root = Path(tmp)
    req = SimpleNamespace(headers={'content-type':'application/octet-stream'}, body=b'full bytes')
    with patch.object(handlers, '_get_project_dir', return_value=root):
        fdopen = os.fdopen
        def fail_write(fd, mode):
            with fdopen(fd, mode) as f:
                f.write(b'half')
            raise OSError('No space left')
        revision = live.created
        with patch.object(os, 'fdopen', side_effect=fail_write):
            try:
                server.api_new_asset(req, 'demo', 'figure.pdf')
            except OSError:
                pass
            else:
                raise AssertionError('Expected a storage failure')
        assert not list(root.iterdir()), 'Partial upload still present'
        assert live.created == revision
        server.api_new_asset(req, 'demo', 'figure.pdf')
        assert (root/'figure.pdf').read_bytes() == req.body
        try:
            server.api_new_asset(SimpleNamespace(headers=req.headers, body=b'other'), 'demo', 'figure.pdf')
        except server.APIError:
            pass
        else:
            raise AssertionError('Existing upload overwritten')
        assert (root/'figure.pdf').read_bytes() == req.body
        assert len(list(root.iterdir())) == 1
        text = SimpleNamespace(json=lambda: {'content':'📝\n'})
        live.create_file(text, 'demo', 'notes.tex')
        assert (root/'notes.tex').read_text() == '📝\n'
        assert len(list(root.iterdir())) == 2
print('PASS partial upload cleaned up, create-only retry and Unicode text creation')

# latexmk and collaborating users can remove entries after listdir returns.
with TemporaryDirectory() as tmp:
    root = Path(tmp)
    (root/'main.tex').write_text('ok')
    (root/'linked.tex').symlink_to('main.tex')
    (root/'out').mkdir()
    (root/'linked-dir').symlink_to('out')
    (root/'out'/'main.aux').write_bytes(b'')
    listdir = os.listdir
    def racing_listdir(path):
        entries = listdir(path)
        if Path(path) == root/'out':
            (root/'out'/'main.aux').unlink()
        return entries
    with patch.object(os, 'listdir', side_effect=racing_listdir):
        tree = handlers._build_file_tree(root, root)
    assert [e['name'] for e in tree] == ['linked-dir', 'out', 'linked.tex', 'main.tex']
    assert tree[0]['children'] == tree[1]['children'] == []
print('PASS disappearing compiler output does not break project listing')

with TemporaryDirectory() as tmp:
    root = Path(tmp)
    (root / 'paper').mkdir()
    for file in ('paper/main.tex', 'paper/chapter.tex', 'chapter.tex'):
        (root / file).touch()
    raw = SimpleNamespace(inputs={
        1:'./main.tex', 2:'./chapter.tex', 3:'../../outside.tex',
        4:'../chapter.tex', 5:'paper/../chapter.tex',
        6:str(root/'paper/../chapter.tex'), 7:'/workspace/elsewhere.tex',
    })
    with patch.object(handlers.synctex, 'parse_synctex', return_value=raw):
        result = handlers._project_synctex('test.synctex', root, 'paper/main.tex', False)
    assert result.inputs == {1:'paper/main.tex', 2:'paper/chapter.tex',
                             4:'chapter.tex', 5:'chapter.tex', 6:'chapter.tex'}
print('PASS SyncTeX paths use the nested main document directory')

def external(source, text):
    st = source.stat()
    source.write_text(text)
    os.utime(source, ns=(st.st_atime_ns, st.st_mtime_ns))

# A sync utility can preserve mtime and file length during an in-place overwrite.
# A previous API version must never authorize an edit of the replacement text.
with TemporaryDirectory() as tmp:
    root = Path(tmp)
    source = root / 'main.tex'
    source.write_text('Alpha')
    def paper(**opts):
        payload = dict(file='main.tex', client='paper-api', author='owner@example.org',
                       uid=1, access='owner', **opts)
        return live.sync(SimpleNamespace(json=lambda: payload, body=b'{}'), 'demo')
    with patch.object(server, '_config', {'config_dir':root}), \
            patch.object(handlers, '_get_project_dir', return_value=root), \
            patch.object(server, 'project_history', return_value=MagicMock(last={'main.tex':'initial'})):
        first = paper()
        external(source, 'Bravo')
        second = paper()
        assert second['content'] == 'Bravo' and second['version'] != first['version']
        external(source, 'Delta')
        retry = paper(base=second['version'], tx='stale', changes=[[0,5,'Gamma']])
        assert retry['content'] == 'Delta' and retry['version'] != second['version']
        assert source.read_text() == 'Delta'
        assert paper()['version'] == retry['version']
        history = MagicMock(last={})
        history.checkpoint.side_effect = lambda: external(source, 'Hotel')
        with patch.object(server, 'project_history', return_value=history):
            try:
                paper(base=retry['version'], tx='racing', changes=[[0,5,'Gamma']])
            except server.HTTPException as exc:
                assert exc.status_code == 409
            else:
                raise AssertionError('External edit during checkpoint was overwritten')
        assert source.read_text() == 'Hotel'
print('PASS same-size external changes with preserved mtime invalidate paper versions')

def browser(access='edit', **opts):
    payload = dict(file='main.tex', client='browser', uid=2, access=access,
                   author='member@example.org', **opts)
    return live.sync(SimpleNamespace(json=lambda: payload, body=b'{}'), 'demo')


# Browser cursor polling should detect an in-place edit even if no API
# read occurs between the external change and a collaborator's save.
for access in ('edit','review'):
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        source = root/'main.tex'
        source.write_text('Alpha')
        history = MagicMock(last={'main.tex':'initial'})
        with patch.object(server,'_config',{'config_dir':root}), \
                patch.object(handlers,'_get_project_dir',return_value=root), \
                patch.object(server,'project_history',return_value=history):
            initial = browser(access)
            external(source, 'Bravo')
            stale = browser(access, base=initial['version'],tx='old',changes=[[0,5,'Gamma']])
            assert source.read_text()=='Bravo', 'Stale browser edit overwrote external text'
            assert stale['content']=='Bravo' and stale['version']!=initial['version']
            external(source, 'Delta')
            latest = browser(access, base=stale['version'],cursor=0)
            assert latest['content']=='Delta' and latest['version']!=stale['version']
            history.checkpoint.assert_not_called()
            history.last={}
            history.checkpoint.side_effect=lambda:external(source, 'Hotel')
            try:
                browser(access, base=latest['version'],tx='race',changes=[[0,5,'Gamma']])
            except server.HTTPException as exc:
                assert exc.status_code==409
            else:
                raise AssertionError('Concurrent edit was overwritten during a history checkpoint')
            assert source.read_text()=='Hotel'
print('PASS external writes with preserved mtime invalidate edits, suggestions and cursor polls')

# Coarse timestamps can collide even for ctime. A verified, settled file
# should still avoid full reads on ordinary collaborator cursor polls.
with TemporaryDirectory() as tmp:
    root = Path(tmp)
    source = root/'main.tex'
    source.write_text('Alpha')
    with patch.object(server,'_config',{'config_dir':root}), \
            patch.object(handlers,'_get_project_dir',return_value=root), \
            patch.object(live,'stamp',return_value=(1,1,5,1)), \
            patch.object(handlers,'handle_read_file',wraps=handlers.handle_read_file) as reads:
        v=browser()['version']
        for i in range(10):
            assert browser(base=v,cursor=i)['version']==v
        assert reads.call_count==1
        source.write_text('Bravo')
        latest=browser(base=v,tx='clock',changes=[[0,5,'Gamma']])
        assert latest['content']=='Bravo' and source.read_text()=='Bravo'
        assert latest['version']!=v
print('PASS clock collisions reject stale changes without repeated idle reads')

with TemporaryDirectory() as tmp:
    root = Path(tmp)
    project = root / 'Welcome'
    project.mkdir()
    source = project / 'main.tex'
    source.write_text('original')
    source.chmod(0o640)
    cfg = dict(mode='single', project_path=str(project), config_dir=tmp)
    for bad in ({}, {'content': None}, {'content': '\ud800'}):
        try:
            handlers.handle_write_file(bad, cfg, 'Welcome', 'main.tex')
        except HTTPException as exc:
            assert exc.status_code == 400
        else:
            raise AssertionError('Invalid text accepted')
        assert source.read_text() == 'original'
    with patch.object(os, 'replace', side_effect=OSError('disk full')):
        try:
            handlers.handle_write_file({'content':'replacement'}, cfg, 'Welcome', 'main.tex')
        except OSError:
            pass
        else:
            raise AssertionError('Failed publication reported success')
        assert source.read_text() == 'original' and not list(project.glob('.save-*'))
    with source.open() as old:
        handlers.handle_write_file({'content':'新正文'}, cfg, 'Welcome', 'main.tex')
        assert old.read() == 'original'
    assert source.read_text() == '新正文' and source.stat().st_mode & 0o777 == 0o640
    handlers.handle_write_file({'content':''}, cfg, 'Welcome', 'main.tex')
    assert source.read_bytes() == b''
print('PASS whole-file saves preserve prior text on invalid input or failed publication')

with TemporaryDirectory() as tmp:
    project = Path(tmp, 'Welcome')
    project.mkdir()
    source = project / 'main.tex'
    cfg = dict(mode='single', project_path=str(project), config_dir=tmp)
    import tempfile
    create_temp = tempfile.NamedTemporaryFile
    for action in ('create', 'replace', 'remove'):
        def race(**kwargs):
            if action == 'remove':
                source.unlink()
            else:
                other = project / 'other.tex'
                other.write_text(action)
                other.replace(source)
            return create_temp(**kwargs)
        with patch.object(tempfile, 'NamedTemporaryFile', side_effect=race):
            try:
                handlers.handle_write_file({'content': 'stale'}, cfg, 'Welcome', 'main.tex')
            except HTTPException as exc:
                assert exc.status_code == 409
            else:
                raise AssertionError('File change during save ignored')
        assert not list(project.glob('.save-*'))
        if action == 'remove':
            assert not source.exists()
        else:
            assert source.read_text() == action
print('PASS whole-file saves detect concurrent creation, replacement and removal')

with TemporaryDirectory() as tmp:
    root = Path(tmp)
    (root / '图').write_bytes(b'untouched')
    payload = b'\x89PNG\x00\xff--abc\r\n'
    upload = SimpleNamespace(headers={'content-type': 'multipart/form-data; boundary="abc"'}, body=(
        '--abc\r\nContent-Disposition: form-data; name="file"; filename="图;2.png"\r\n\r\n'.encode()
        + payload + b'\r\n--abc\r\nContent-Disposition: form-data; name="target_dir"\r\n\r\n figures\r\n--abc--\r\n'))
    config = dict(mode='single', project_path=root)
    result = handlers.handle_upload(upload, config, root.name)
    assert result['uploaded'] == [' figures/图;2.png']
    target = root / result['uploaded'][0]
    assert target.read_bytes() == payload and (root / '图').read_bytes() == b'untouched'
    upload.body = upload.body.replace(payload, b'replacement')
    with patch.object(os, 'replace', side_effect=OSError('interrupted')):
        try:
            handlers.handle_upload(upload, config, root.name)
        except OSError:
            pass
        else:
            raise AssertionError('Interrupted upload succeeded')
    assert target.read_bytes() == payload and not list(target.parent.glob('.save-*'))
    upload.body = upload.body[:-9]
    try:
        handlers.handle_upload(upload, config, root.name)
    except HTTPException as exc:
        assert exc.status_code == 400
    else:
        raise AssertionError('Incomplete multipart accepted')
    assert target.read_bytes() == payload
    print('PASS multipart preserves exact paths, binary bytes and the previous image on interruption')

# Invalid path components should fail before creating a destination parent
# or passing a directory alias to recursive removal.
with TemporaryDirectory() as tmp:
    root = Path(tmp)
    config = dict(mode='single', project_path=root, config_dir=root)
    (root / 'chapters').mkdir()
    source = root / 'chapters' / 'one.tex'
    source.write_text('chapter')
    for operation in (
        lambda: handlers.handle_rename_path(dict(old_path='chapters/one.tex', new_path='tmp/../moved.tex'), config, root.name),
        lambda: handlers.handle_mkdir(dict(path='extra/../other'), config, root.name),
        lambda: handlers.handle_delete_file(config, root.name, 'chapters/.'),
        lambda: handlers.handle_rename_path(dict(old_path='chapters', new_path='other/'), config, root.name),
    ):
        try:
            operation()
        except HTTPException as exc:
            assert exc.status_code == 400
        else:
            raise AssertionError('Invalid path accepted')
        assert list(root.iterdir()) == [source.parent] and source.read_text() == 'chapter'
    print('PASS invalid path components leave the project tree unchanged')

# Imported projects have no history watcher. A destructive operation can
# precede the first editor poll, so preserve both sides of each change.
with TemporaryDirectory() as tmp, patch.object(server, '_project_histories', {}):
    root = Path(tmp) / 'projects' / 'paper'
    root.mkdir(parents=True)
    (root / 'intro.tex').write_bytes(b'first chapter')
    (root / 'main.tex').write_bytes(b'main')
    (root / 'plot.png').write_bytes(b'first plot')
    config = dict(mode='single', project_path=str(Path(tmp) / 'Welcome'), config_dir=tmp)
    with patch.object(server, '_config', config):
        server.api_delete_file(None, 'paper', 'intro.tex')
        server.api_rename_path(request(dict(old_path='main.tex', new_path='report.tex')), 'paper')
        upload = SimpleNamespace(headers={'content-type': 'multipart/form-data; boundary=abc'}, body=(
            b'--abc\r\nContent-Disposition: form-data; name="file"; filename="plot.png"\r\n\r\nsecond plot\r\n--abc--\r\n'))
        server.api_upload(upload, 'paper')
        history = server.project_history('paper')
        versions = history.listing({})['versions']
        def archived(index):
            with zipfile.ZipFile(io.BytesIO(history.archive(versions[index]['id']))) as z:
                return {name: z.read(name) for name in z.namelist()}
        assert len(versions) == 4, versions
        assert archived(3)['intro.tex'] == b'first chapter'
        assert set(archived(2)) == {'main.tex', 'plot.png'}
        assert archived(1) == {'report.tex': b'main', 'plot.png': b'first plot'}
        assert archived(0) == {'report.tex': b'main', 'plot.png': b'second plot'}
        history.db.close()
    print('PASS imported project history captures deletion, rename and multipart replacement before first open')

with TemporaryDirectory() as tmp:
    from tinyleaf.revisions import History
    root = Path(tmp) / 'paper'
    root.mkdir()
    originals = {'main.tex': b'document', 'refs.dbx': b'model', 'lang.lbx': b'locale',
                 'plot.bmp': b'BM\xff', 'scan.tif': b'II\x00', 'fig.TIFF': b'MM\xfe'}
    for name, content in originals.items():
        (root / name).write_bytes(content)
    history = History(dict(project_path=root, config_dir=tmp, watch_history=False))
    version = history.listing({})['latest'][0]
    with zipfile.ZipFile(io.BytesIO(history.archive(version))) as z:
        assert {name: z.read(name) for name in z.namelist()} == originals
    assert history.details(version, {'file': ['refs.dbx']})['text'] == 'model'
    assert history.details(version, {'file': ['fig.TIFF']})['asset']
    history.db.close()
    print('PASS history preserves bibliography definitions and BMP/TIFF figures')

# Preserve an externally replaced source even if its path was already
# present in history and a collaborator immediately edits it.
with TemporaryDirectory() as tmp, patch.object(server, '_project_histories', {}):
    root = Path(tmp) / 'projects' / 'demo'
    root.mkdir(parents=True)
    source = root / 'main.tex'
    source.write_bytes(b'Alpha')
    config = dict(mode='single', project_path=str(Path(tmp) / 'Welcome'), config_dir=tmp)
    with patch.object(server, '_config', config):
        history = server.project_history('demo')
        external(source, 'Bravo')
        base = browser()['version']
        browser(base=base, tx='edit', changes=[[5,5,'!']])
        contents = []
        for version in history.listing({})['versions']:
            with zipfile.ZipFile(io.BytesIO(history.archive(version['id']))) as archive:
                contents.append(archive.read('main.tex'))
        assert contents == [b'Bravo!', b'Bravo', b'Alpha'], contents
        history.db.close()
    print('PASS external source survives the next collaborative edit in project history')

with TemporaryDirectory() as tmp, patch.object(server, '_project_histories', {}):
    root = Path(tmp) / 'projects' / 'demo'
    root.mkdir(parents=True)
    source = root / 'main.tex'
    source.write_text('Alpha')
    config = dict(mode='single', project_path=str(Path(tmp) / 'Welcome'), config_dir=tmp)
    with patch.object(server, '_config', config):
        history = server.project_history('demo')
        revision = live.created
        restore = request(dict(content='saved', history_expected=history.last['main.tex']))
        save = handlers._save_bytes
        def concurrent_save(*args, **kwargs):
            external(source, 'Bravo')
            return save(*args, **kwargs)
        with patch.object(handlers, '_save_bytes', side_effect=concurrent_save):
            try:
                server.api_write_file(restore, 'demo', 'main.tex')
            except HTTPException as exc:
                assert exc.status_code == 409
            else:
                raise AssertionError('Restore overwrote a change after the history scan')
        assert source.read_text() == 'Bravo' and live.created == revision
        source.unlink()
        restore = request(dict(content='saved', history_expected=None))
        server.api_write_file(restore, 'demo', 'main.tex')
        assert source.read_text() == 'saved' and live.created == revision + 1
        server.api_write_file(request(dict(content='changed')), 'demo', 'main.tex')
        assert live.created == revision + 1
        history.db.close()
    print('PASS restore checks disk at save time and signals recreated files to other tabs')

# PDF replacements preserve previous bytes, reject stale writes and never
# change a compiled paper or create a missing attachment.
with TemporaryDirectory() as tmp, patch.object(server, '_project_histories', {}):
    root = Path(tmp) / 'projects' / 'demo'
    root.mkdir(parents=True)
    (root / 'main.tex').write_text('main')
    handlers._write_project_config(root, {'main_file': 'main.tex'})
    old = b'%PDF-1.4\nold\n%%EOF'
    new = b'%PDF-1.4\nnew\n%%EOF'
    (root / 'main.pdf').write_bytes(old)
    pdf = root / 'figure.pdf'
    pdf.write_bytes(old)
    pdf.chmod(0o640)
    config = dict(mode='single', project_path=str(Path(tmp) / 'Welcome'), config_dir=tmp)
    with patch.object(server, '_config', config):
        history = server.project_history('demo')
        initial = history.listing({})['latest'][0]
        def replace(path, data=new):
            return server.api_replace_pdf(SimpleNamespace(body=data), 'demo', tracking.digest(old.decode())+'/'+path)
        for path, code in [('main.pdf',409), ('missing.pdf',404), ('main.tex',400), ('build/figure.pdf',400)]:
            try:
                replace(path)
            except HTTPException as e:
                assert e.status_code == code
            else:
                raise AssertionError(path)
        assert (root / 'main.pdf').read_bytes() == old
        revision = live.created
        with patch.object(os, 'replace', side_effect=OSError('storage failure')):
            try:
                replace(pdf.name)
            except OSError:
                pass
            else:
                raise AssertionError('Expected failed publication')
        assert pdf.read_bytes() == old and not list(root.glob('.save-*'))
        assert replace(pdf.name,old)['changed'] is False and revision == live.created
        assert json.loads(replace(pdf.name).body)['changed']
        assert live.created == revision + 1 and pdf.read_bytes() == new
        assert pdf.stat().st_mode & 0o777 == 0o640
        with zipfile.ZipFile(io.BytesIO(history.archive(initial))) as archive:
            assert archive.read(pdf.name) == old
        history.db.close()
    print('PASS PDF replacement protects outputs, history, file permissions and interrupted writes')

# Some filesystems report the same inode, ctime, mtime and size for two
# rapid in-place writes. No entry from that tick is safe to cache yet.
with TemporaryDirectory() as tmp:
    root = Path(tmp)/'paper'
    root.mkdir()
    source = root/'chapter.tex'
    source.write_bytes(b'first')
    real_stat = Path.stat
    frozen = source.stat()
    def same_tick(path, *args, **kwargs):
        return frozen if path == source else real_stat(path, *args, **kwargs)
    with patch.object(Path, 'stat', same_tick), patch('tinyleaf.revisions.time.time_ns',return_value=frozen.st_ctime_ns):
        history = History(dict(project_path=root, config_dir=tmp, watch_history=False))
        source.write_bytes(b'later')
        history.scan()
        assert history.last["chapter.tex"] == tracking.digest("later")
    with patch('tinyleaf.revisions.time.time_ns',return_value=frozen.st_ctime_ns+2_000_000_000):
        versions = history.listing({})['versions']
    assert len(versions) == 2
    for row, expected in zip(versions, [b'later', b'first']):
        with zipfile.ZipFile(io.BytesIO(history.archive(row['id']))) as archive:
            assert archive.read('chapter.tex') == expected
    history.db.close()
    print('PASS history rechecks same-tick in-place changes before caching file contents')
