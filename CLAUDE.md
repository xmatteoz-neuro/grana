# Grana

Leggi `README.md` per struttura e regole. In più:

- L'interfaccia è approvata così com'è: si estende, non si ridisegna. Testi in italiano, brevi, senza punti esclamativi.
- Il formato dei documenti salvati non cambia senza migrazione; i nomi dei modelli non cambiano mai.
- Dopo una modifica: `./scripts/build.sh`, poi prova con `GRANA_DATI=Grana-prova`, mai con l'archivio vero.
- WebKit non è Chromium: niente WebP da `toBlob`, H.264 solo con `latencyMode: 'realtime'` (vedi `video.js`).
- `web/` deve continuare a funzionare anche in un browser, senza `GranaNative`.
