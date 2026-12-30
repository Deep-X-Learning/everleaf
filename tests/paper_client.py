"""Check the agent's exit behavior without making network requests."""
import io
import json
import sys
from pathlib import Path
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools.paper import checked_result


def parse(operation, status, payload):
    response = Mock(status=status)
    response.getheader.return_value = 'application/json; charset=utf-8'
    response.read = io.BytesIO(json.dumps(payload).encode()).read
    return checked_result(response, operation, 'demo', 'a.tex')


for operation, status, good in [
    ('read', 200, dict(version='v', content='')),
    ('update', 200, dict(version='v', changed=False)),
    ('create', 201, dict(project='demo', file='a.tex')),
    ('import', 201, dict(project='demo')),
]:
    assert parse(operation, status, dict(good, extra='private')) == good
    for code, invalid in [(200, {}), (status, []), (status, dict(good, error='private')),
                          (status, dict(project='wrong', file='wrong.tex')),
                          (status, dict(version='', content='', changed=True)),
                          (409, good), (503, good), (302, good)]:
        try:
            parse(operation, code, invalid)
        except SystemExit as exc:
            assert exc.code and 'private' not in str(exc)
        else:
            raise AssertionError(f'{operation} accepted invalid reply with status {code}')
print('PASS paper client validates all response shapes, errors and redirects')
