#!/bin/bash
# Mette insieme il sito in build/sito: la pagina di sito/ e, in motore/, quello che le serve di web/ per disegnare. L'interfaccia dell'app non si pubblica.
set -euo pipefail; cd "$(dirname "$0")/.."; O=build/sito; rm -rf $O; mkdir -p $O/motore
cp -R sito/. $O/; cp -R web/engine.js web/presets.js web/fonts.css web/fonts $O/motore/; cp docs/icona.png $O/; find $O -name .DS_Store -delete; echo "Fatto: $O"
