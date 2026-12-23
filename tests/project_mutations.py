"""Exercise concurrent project mutations on a disposable project."""
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event
from types import SimpleNamespace
from unittest.mock import patch

from tinyleaf import handlers, live, server, tracking

with TemporaryDirectory() as tmp:
    root = Path(tmp)
    (root / 'main.tex').write_text('source')
    config = {'config_dir': root}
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
