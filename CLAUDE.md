# Grana

Leggi `README.md` per struttura e regole. In più:

- L'interfaccia è approvata così com'è: si estende, non si ridisegna. Testi brevi, senza punti esclamativi.
- L'app è in 8 lingue. Ogni testo visibile si scrive in italiano dentro `tr('…')` (o `tr("…")` in Swift) e va aggiunto a tutti i dizionari in `web/lang/`; `node scripts/lingue.mjs` dice cosa manca. Nella logica si confrontano sempre le chiavi italiane, mai i testi tradotti.
- README e materiali di marketing sono solo in inglese; codice e commenti in italiano.
- Il formato dei documenti salvati non cambia senza migrazione; i nomi dei modelli non cambiano mai.
- Dopo una modifica: `./scripts/build.sh`, poi prova con `GRANA_DATI=Grana-prova`, mai con l'archivio vero.
- WebKit non è Chromium: niente WebP da `toBlob`, H.264 solo con `latencyMode: 'realtime'` (vedi `video.js`).
- `web/` deve continuare a funzionare anche in un browser, senza `GranaNative`.
- `marketing/` è dell'utente e resta solo sul suo Mac: è fuori dal repo, non aggiungerla mai. Da lì escono anche le immagini di `docs/` (`./marketing/fai.sh pagina`).
- Il sito è in `sito/`, solo in inglese, e usa il motore di `web/`: `./scripts/sito.sh` lo mette in `build/sito`. Le finestre dell'app, il foglio dei 218 modelli e i loro nomi si rifanno con `node marketing/sito.mjs` (serve se cambiano i modelli, le tavolozze di `sito/scene.js` o l'interfaccia). Il sito non offre una versione da browser dell'app: solo il download, e nessun testo la nomina. Il sito non deve mai scattare: ogni scena ha un programma suo, piccolo, ricavato dallo shader del motore (`sito/vivo.js`), e si ridisegna dal vivo a ogni fotogramma sempre alla stessa nitidezza; mai alternare immagini sfocate e nitide, sul telefono si vede come una vibrazione. Lo shader intero non si usa mai nella pagina: su molti Android non parte. Dove la scheda grafica non ce la fa subentrano le immagini di `sito/img/m-*` e `o-*` (si rifanno con `node marketing/sito.mjs materiali`). Col dito un colpo vale una scena: le soste (`sosta()` in `sito/sito.js`, scroll snap) si aggiungono per ogni scena nuova e si scrivono in proporzione alla sezione, mai in pixel; sul Mac lo scorrimento resta libero. Sopra la tela niente `clip-path` grandi come lo schermo: su Android dimezzano i fotogrammi, si ritaglia solo il cartellino mentre il bordo lo attraversa.
- La licenza è PolyForm Shield: nei testi si dice "free", mai "open source".
