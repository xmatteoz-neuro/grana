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
