#!/bin/bash
# Prepara build/Grana.dmg da allegare a una release. La firma è locale: il certificato di sviluppo non vale sugli altri Mac e porterebbe in giro un indirizzo email.
# Per questo la prima apertura va autorizzata a mano: i passi sono nel DMG, nel README e sul sito. Con un Developer ID: GRANA_FIRMA="Developer ID Application: …", poi notarytool.
set -euo pipefail; cd "$(dirname "$0")/.."
GRANA_FIRMA=${GRANA_FIRMA:--} ./scripts/build.sh
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; ditto build/Grana.app "$T/Grana.app"; ln -s /Applications "$T/Applications"; cp LICENSE.md "$T/License.txt"
cat > "$T/Read before opening.txt" <<'TESTO'
Opening Grana for the first time

Grana is free and has not been checked by Apple: that takes a paid developer account.
So macOS stops it once, and asks you to decide.

1. Drag Grana onto Applications.
2. Open Grana. macOS says it cannot verify it. Click Done, not Move to Trash.
3. Open System Settings, then Privacy & Security. Scroll down to Security and click Open Anyway.
   The button is there for about an hour after step 2.
4. Enter your password. From then on Grana opens like any other app.

Only do this with a copy from https://github.com/xmatteoz-neuro/grana
TESTO
rm -f build/Grana.dmg; hdiutil create -quiet -volname Grana -srcfolder "$T" -fs HFS+ -format UDZO -imagekey zlib-level=9 build/Grana.dmg
(cd build && shasum -a 256 Grana.dmg | tee Grana.dmg.sha256); ls -lh build/Grana.dmg | awk '{print $5}'
