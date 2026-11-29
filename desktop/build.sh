#!/usr/bin/env bash
# Sound Lab desktop build — used by the release workflow and locally.
set -euo pipefail
cd "$(dirname "$0")"

echo "== Sound Lab desktop build =="
node --version; npm --version

echo "== [1/3] npm install =="
npm install --no-audit --no-fund

echo "== [2/3] generate app icons =="
npm run icon

echo "== [3/3] tauri build =="
if [ "$#" -gt 0 ]; then
  npx tauri build "$@"
else
  npx tauri build
fi

echo "== build complete =="
