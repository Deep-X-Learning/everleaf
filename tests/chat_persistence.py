"""Exercise the account chat handler against disposable SQLite history."""
import json
import runpy
import sqlite3
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import patch

handler = Path(__file__).resolve().parents[1] / 'payload/automation/sso/chat_history.py'
with patch.dict(sys.modules, {
    'tinyleaf._vendor.httpserver': SimpleNamespace(JSONResponse=lambda data, status_code, headers: (status_code, data)),
    'project_urls': SimpleNamespace(editable=lambda db, me, name: 'pid'),
}):
    api = runpy.run_path(str(handler))

with TemporaryDirectory() as directory:
    def connect():
        db = sqlite3.connect(Path(directory) / 'history.sqlite')
        db.row_factory = sqlite3.Row
        return db

    db = connect()
    api['schema'](db)
    db.close()

    def request(op, **fields):
        data = dict(project='paper', mode='web', plugin='claude', chat='a'*36,
                    projectId='pid', op=op, **fields)
        req = SimpleNamespace(headers={'x-workspace-id': '1'}, json=lambda: data)
        return api['handle'](req, {'id': 1}, connect, None)

    body = {'messages': [{'role': 'user', 'content': '文'*71+'🔍附录'}]}
    assert request('save', version=0, body=body) == (200, {'version': 1})
    assert request('save', version=1, body=dict(body, archived=True))[0] == 200
    large = dict(body, note='文'*2_666_667)
    for stale in (0, 1):
        assert request('save', version=stale, body=large)[0] == 409
    assert request('save', version=2, body=large)[0] == 413
    assert request('delete', version=1)[0] == 409
    # Overflowing JSON numbers must never make the SQLite history unreadable.
    assert request('save', version=2, body=dict(body, usage=json.loads('1e400')))[0] == 400
    status, history = request('load')
    assert status == 200 and history['body'] == dict(body, archived=True)
    row, = history['rows']
    assert row['version'] == 2 and row['archived'] and row['title'] == '文'*71+'🔍'
    print('PASS stale chat conflicts precede quota errors and Unicode history remains intact')
