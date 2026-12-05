#!/usr/bin/env bash
# Ad-hoc sign the freshly built app and create a simple, reliable installer DMG.
# Finder automation (used by Tauri's optional DMG bundler) is intentionally not
# required, so this works on headless/automation-restricted Macs too.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

APP="src-tauri/target/release/bundle/macos/Boo.app"
DMG_DIR="src-tauri/target/release/bundle/dmg"
DMG="$DMG_DIR/Boo_0.1.0_aarch64.dmg"

if [ ! -d "$APP" ]; then
  echo "Boo.app not found. Run: npm run tauri:build" >&2
  exit 1
fi

# Tauri produces an ad-hoc linker signature. Re-sign the complete bundle so the
# Info.plist and resources are part of the signature.
codesign --force --deep --sign - --timestamp=none "$APP"
codesign --verify --deep --strict "$APP"

mkdir -p "$DMG_DIR"
STAGE="$(mktemp -d)"
cleanup() { rm -rf "$STAGE"; }
trap cleanup EXIT

cp -R "$APP" "$STAGE/Boo.app"
ln -s /Applications "$STAGE/Applications"
rm -f "$DMG"
hdiutil create -volname "Boo" -srcfolder "$STAGE" -ov -format UDZO "$DMG" >/dev/null

echo "App: $ROOT/$APP"
echo "DMG: $ROOT/$DMG"
