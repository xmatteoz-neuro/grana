# Grana

Editor di gradienti con grana, texture e materiali. App nativa per Mac, con un server MCP per farla usare agli agenti.

## Costruire e installare

Servono Xcode e Node 22 (`.nvmrc`). Non ci sono dipendenze da scaricare.

```bash
./scripts/build.sh              # crea build/Grana.app
./scripts/build.sh --installa   # e la copia in /Applicazioni
```

La versione sta in `VERSION`. L'app è firmata con il certificato Apple Development del Mac: va bene per usarla qui. Per darla ad altri senza avvisi serve l'account Apple Developer a pagamento.

## Com'è fatta

| Cartella | Cosa contiene |
| --- | --- |
| `web/` | Grana vera e propria: motore, modelli, interfaccia. Si apre anche in un browser |
| `mac/` | La finestra, i menu, l'archivio su disco e il programmino MCP, in Swift |
| `icon/` | L'icona a livelli, da aprire con Icon Composer |
| `scripts/` | Costruzione e controlli |

Dentro `web/`:

- `engine.js`: lo shader WebGL 2 e il disegno a riquadri
- `presets.js`: campi del documento (`DOC0`, `FX0`), limiti (`LIM`, `ENUM`), modelli (`GALLERY`)
- `app.js`: interfaccia; `lib.js`: archivio; `export.js` e `video.js`: scrittura dei file
- `native.js`: ponte con l'app; nel browser non fa niente
- `agent.js` e `tools.json`: quello che possono fare gli agenti

## Aggiungere cose

- **Un modello**: una riga nella sua categoria in `GALLERY`. Il nome dev'essere unico e poi non cambia più, perché i preferiti lo usano.
- **Un tipo di gradiente**: campi e limiti in `presets.js`, disegno in `engine.js`, comandi in `TABS.gradiente` e voce in `TYPES` in `app.js`, nome in `tools.json`.
- **Un effetto**: campi in `FX0`, limiti in `LIM` e `ENUM`, funzione nello shader, blocco in `TABS.texture`.

Gli agenti vedono da soli i parametri nuovi: `parametri` li legge dal pannello. `scripts/check.mjs`, che parte a ogni costruzione, avvisa se `tools.json` è rimasto indietro.

I campi nuovi devono avere un valore predefinito che lascia identici i gradienti già salvati.

Per lavorare sull'interfaccia senza ricostruire, e con un archivio di prova:

```bash
open -n --env GRANA_WEB="$PWD/web" --env GRANA_DATI=Grana-prova build/Grana.app
```

## Agenti

Il server MCP è `Grana.app/Contents/Helpers/grana-mcp` e parla su stdin/stdout. Nell'app, menu Grana, «Collega agli agenti…» copia il comando pronto. Per Claude Code:

```bash
claude mcp add --scope user grana -- "/Applications/Grana.app/Contents/Helpers/grana-mcp"
```

Se Grana è chiusa si apre da sola, in secondo piano. Gli strumenti: `cerca_modelli`, `stato`, `parametri`, `crea`, `modifica`, `varia`, `annulla`, `anteprima`, `sfondo`, `salva`, `archivio`, `apri`, `esporta_immagine`, `esporta_video`. Nessuno cancella dall'archivio o sovrascrive file. Senza indicazioni, le esportazioni vanno in `~/Pictures/Grana`.

Il programmino parla con l'app attraverso un socket locale che solo l'utente può aprire. Niente passa dalla rete.

## Dati

In `~/Library/Application Support/Grana`: `archivio.json`, `immagini/`, `preferenze.json` e in `copie/` una copia dell'archivio per ognuno degli ultimi 14 giorni d'uso.

L'archivio della versione su claude.ai si porta qui da «Archivio», «Scarica una copia», e poi nell'app «Importa un file».
