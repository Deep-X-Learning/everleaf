"""Refresh checksums after reviewing intentional changes to payload/."""
import json, sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, 'skills/everleaf-deploy/scripts')
from deploy import manifest
Path('manifest.json').write_text(json.dumps(manifest(Path('payload')),indent=2)+'\n')
