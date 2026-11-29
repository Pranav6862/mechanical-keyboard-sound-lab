#!/usr/bin/env bash
# Sound Lab desktop build — used by the release workflow and locally.
# On failure, uploads the full log to the "debug-log" branch so errors
# can be diagnosed without access to Actions logs.
set -u
cd "$(dirname "$0")"

LOG=build.log
: > "$LOG"

push_debug() {
  git rev-parse --is-inside-work-tree >/dev/null 2>&1 || return 0
  git remote | grep -q origin || return 0
  local name="error-$(uname -s | tr '[:upper:]' '[:lower:]')-$(uname -m | tr '[:upper:]' '[:lower:]').txt"
  { echo "Sound Lab desktop build error — $(uname -s) $(uname -m) — $(date -u '+%Y-%m-%dT%H:%M:%SZ')"
    echo "---- last 160 log lines ----"
    tail -n 160 "$LOG"
  } > "$name"
  git add -f "$name" >/dev/null 2>&1 || return 0
  git -c user.name="soundlab-bot" -c user.email="soundlab-bot@users.noreply.github.com" \
      commit -q -m "build error log: $name" || return 0
  git push -q --force origin "HEAD:debug-log" || return 0
}

fail() {
  echo "BUILD FAILED — last 40 log lines:" >&2
  tail -n 40 "$LOG" >&2 || true
  push_debug || true
  exit 1
}

echo "== Sound Lab desktop build =="
node --version >>"$LOG" 2>&1 || { echo "node missing" >>"$LOG"; fail; }
npm --version >>"$LOG" 2>&1

echo "== [1/3] npm install =="
npm install --no-audit --no-fund >>"$LOG" 2>&1 || fail

echo "== [2/3] generate app icons =="
npm run icon >>"$LOG" 2>&1 || fail

echo "== [3/3] tauri build (compiles Rust — several minutes) =="
npx tauri build "$@" >>"$LOG" 2>&1 || fail

echo "== build complete =="
