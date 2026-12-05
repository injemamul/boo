#!/usr/bin/env bash
# Small convenience wrapper for this checkout.
# Uses the toolchains installed by the setup session when they are present.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [ -x "$HOME/.boo-tools/node/bin/node" ]; then
  export PATH="$HOME/.boo-tools/node/bin:$PATH"
fi
if [ -x "$HOME/.cargo/bin/cargo" ]; then
  export PATH="$HOME/.cargo/bin:$PATH"
fi
cd "$ROOT"

case "${1:-dev}" in
  dev)
    exec npm run tauri:dev
    ;;
  build)
    npm run tauri:build
    "$ROOT/scripts/package-dmg.sh"
    ;;
  web)
    exec npm run dev
    ;;
  typecheck)
    exec npm run typecheck
    ;;
  open)
    open "src-tauri/target/release/bundle/macos/Boo.app"
    ;;
  self-test | selftest)
    npm run build
    ( cd src-tauri && cargo build )
    mkdir -p "${BOO_SELFTEST_DIR:-/tmp/boo-selftest}"
    BOO_SELFTEST=1 BOO_SELFTEST_DIR="${BOO_SELFTEST_DIR:-/tmp/boo-selftest}" src-tauri/target/debug/boo
    ;;
  *)
    echo "Usage: $0 [dev|build|web|typecheck|open|self-test]" >&2
    exit 1
    ;;
esac
