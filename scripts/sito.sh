#!/bin/bash
# Mette insieme il sito in build/sito: la pagina di sito/, l'editor di web/ in app/ e le immagini di docs/.
set -euo pipefail; cd "$(dirname "$0")/.."; O=build/sito; rm -rf $O; mkdir -p $O
cp -R sito/. $O/; cp -R web $O/app; cp docs/app-scura.jpg docs/icona.png $O/; find $O -name .DS_Store -delete; echo "Fatto: $O"
