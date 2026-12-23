#!/bin/bash
# Costruisce Grana.app in build/. Con --installa la copia anche in /Applicazioni.
set -euo pipefail; cd "$(dirname "$0")/.."
node scripts/check.mjs
APP=build/Grana.app; rm -rf "$APP"; mkdir -p "$APP/Contents/"{MacOS,Helpers,Resources}
VERSION=$(cat VERSION); BUILD=$(git rev-list --count HEAD 2>/dev/null || echo 1)
FLAGS=(-O -swift-version 5 -target arm64-apple-macos15.0)
swiftc "${FLAGS[@]}" mac/Shared.swift mac/Lingua.swift mac/Store.swift mac/Agent.swift mac/main.swift -o "$APP/Contents/MacOS/Grana"
T=$(mktemp -d); cp mac/Shared.swift mac/Lingua.swift "$T/"; cp mac/mcp.swift "$T/main.swift"; swiftc "${FLAGS[@]}" "$T/Shared.swift" "$T/Lingua.swift" "$T/main.swift" -o "$APP/Contents/Helpers/grana-mcp"; rm -rf "$T"
sed -e "s/__VERSION__/$VERSION/" -e "s/__BUILD__/$BUILD/" mac/Info.plist > "$APP/Contents/Info.plist"
rsync -a --exclude .DS_Store web "$APP/Contents/Resources/"; cp LICENSE.md "$APP/Contents/Resources/"
node scripts/lingue.mjs --lproj "$APP/Contents/Resources"
if [ -d icon/Grana.icon ]; then xcrun actool icon/Grana.icon --compile "$APP/Contents/Resources" --app-icon Grana --include-all-app-icons --platform macosx --minimum-deployment-target 15.0 --output-partial-info-plist build/icon.plist --errors --warnings > build/actool.log || { cat build/actool.log; exit 1; }; fi
ID=$(security find-identity -v -p codesigning | awk '/Apple Development|Developer ID Application/ {print $2; exit}'); ID=${GRANA_FIRMA:-${ID:--}} # senza certificato: firma locale
codesign --force --sign "$ID" --identifier com.xmatteoz.grana.mcp --options runtime --timestamp=none "$APP/Contents/Helpers/grana-mcp"
codesign --force --sign "$ID" --options runtime --timestamp=none "$APP"; codesign --verify --strict "$APP"
echo "Fatto: $APP, versione $VERSION ($BUILD)"
if [ "${1:-}" = --installa ]; then
  if pgrep -xq Grana; then osascript -e 'quit app id "com.xmatteoz.grana"' || true; for _ in $(seq 30); do pgrep -xq Grana || break; sleep .2; done; fi
  rm -rf /Applications/Grana.app; ditto "$APP" /Applications/Grana.app; echo "Installata in /Applicazioni"; fi
