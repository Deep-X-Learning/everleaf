#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
bash -n setup.sh
bash setup.sh verify
node --test tests/*.mjs
out=$(mktemp -d)
trap 'rm -rf -- "$out"' EXIT
(cd tools/checks && node build.mjs "$out")
diff -ru payload/fast/tinyleaf/static/assets/chat "$out"
