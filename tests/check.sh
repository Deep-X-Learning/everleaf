#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
bash -n setup.sh
bash setup.sh verify
node --test tests/*.mjs
python3 -B tests/chat_persistence.py
python3 -B tests/paper_client.py
python3 -B tests/git_selection.py
python3 -B tests/synctex_navigation.py
out=$(mktemp -d)
trap 'rm -rf -- "$out"' EXIT
(cd tools/checks && node build.mjs "$out")
diff -ru payload/fast/tinyleaf/static/assets/chat "$out"
