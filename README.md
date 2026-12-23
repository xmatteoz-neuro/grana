<div align="center">

<img src="docs/icona.png" width="148" alt="L'icona di Grana: un disco arancione granuloso su fondo avorio">

# Grana

**Gradienti da toccare.**<br>
Un editor per Mac di gradienti con grana, carta, metallo, plastica e vetro.

macOS 15 o successivo · Apple silicon · funziona senza rete

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/app-scura.jpg">
  <img src="docs/app-chiara.jpg" alt="La finestra di Grana: a sinistra un gradiente arancione con cinque maniglie, a destra i tipi di gradiente e i colori">
</picture>

</div>

## Cosa fa

Un gradiente liscio sembra uno schermo. Grana gli dà una superficie: la grana di una pellicola, la fibra della carta, i riflessi del cromo, una goccia di vetro che piega i colori sotto di sé.

- **Trascini la luce.** I colori sono punti sul foglio: li sposti e il gradiente li segue.
- **Sommi gli effetti.** Sono venti, su 27 tipi di gradiente, e ognuno ha i suoi comandi.
- **Parti da un modello.** Ce ne sono 218 in 14 categorie. Di ognuno puoi prendere tutto, o solo i colori, la forma o la texture.
- **Usi le tue immagini.** Una foto sullo sfondo prende grana, vetro e pixel insieme al gradiente.
- **Ritrovi tutto.** L'Archivio tiene preferiti, raccolte, cronologia, versioni e cestino.

![Quattordici modelli in forma di dischi, da Oro fuso a Notte artica](docs/campionario.jpg)

## Materiali

Cromo, lamiera satinata, stagnola, vinile, pluriball, madreperla. La luce arriva da dove decidi tu, e i riflessi prendono i colori del gradiente.

![Il pannello Texture con i materiali metallici e plastici, applicati al modello Mercurio](docs/texture.jpg)

Lenti, gocce, capsule e barre di vetro si trascinano sul foglio.

![Una lente di vetro sopra un gradiente blu e arancione, accanto all'elenco dei modelli](docs/modelli.jpg)

## Movimento

Le animazioni si chiudono in un ciclo perfetto: l'ultimo fotogramma si ricuce al primo.

<div align="center"><img src="docs/ciclo.gif" width="100%" alt="Gocce di vetro che si muovono in ciclo su un gradiente viola, rosa e arancione"></div>

## Esportazione

| Per | Formati |
| --- | --- |
| Schermo | PNG, JPG, WebP |
| Stampa | TIFF a 16 bit, PDF |
| Video e social | MP4, WebM, GIF |

## Chiedilo a parole

Grana ha un server MCP: un agente come Claude può cercare un modello, cambiarlo, guardare il risultato ed esportarlo. Ogni modifica compare nella finestra, e puoi annullarla.

![Lo stesso gradiente dopo tre richieste: un disco di metallo blu, più caldo da tramonto, con sopra una lente](docs/agenti.jpg)

Nell'app, menu Grana, «Collega agli agenti…» copia il comando pronto. Per Claude Code:

```bash
claude mcp add --scope user grana -- "/Applications/Grana.app/Contents/Helpers/grana-mcp"
```

<details>
<summary>Strumenti e sicurezza</summary>

Se Grana è chiusa si apre da sola, in secondo piano. Gli strumenti: `cerca_modelli`, `stato`, `parametri`, `crea`, `modifica`, `varia`, `annulla`, `anteprima`, `sfondo`, `salva`, `archivio`, `apri`, `esporta_immagine`, `esporta_video`. Nessuno cancella dall'archivio o sovrascrive file. Senza indicazioni, le esportazioni vanno in `~/Pictures/Grana`.

Il programmino parla con l'app attraverso un socket locale che solo l'utente può aprire. Niente passa dalla rete.

</details>

## Installare

Servono Xcode e Node 22 (`.nvmrc`). Non ci sono dipendenze da scaricare.

```bash
./scripts/build.sh              # crea build/Grana.app
./scripts/build.sh --installa   # e la copia in /Applicazioni
```

La versione sta in `VERSION`. L'app è firmata con il certificato Apple Development del Mac: va bene per usarla qui. Per darla ad altri senza avvisi serve l'account Apple Developer a pagamento.

## I tuoi dati

Restano sul Mac, in `~/Library/Application Support/Grana`: `archivio.json`, `immagini/`, `preferenze.json` e in `copie/` una copia dell'archivio per ognuno degli ultimi 14 giorni d'uso.

L'archivio della versione su claude.ai si porta qui da «Archivio», «Scarica una copia», e poi nell'app «Importa un file».

<details>
<summary><b>Per chi ci mette le mani</b></summary>

### Com'è fatta

| Cartella | Cosa contiene |
| --- | --- |
| `web/` | Grana vera e propria: motore, modelli, interfaccia. Si apre anche in un browser |
| `mac/` | La finestra, i menu, l'archivio su disco e il programmino MCP, in Swift |
| `icon/` | L'icona a livelli, da aprire con Icon Composer |
| `scripts/` | Costruzione e controlli |
| `docs/` | Le immagini di questa pagina |
| `marketing/` | Caroselli, testi e gli script che rifanno tutte le immagini |

Dentro `web/`:

- `engine.js`: lo shader WebGL 2 e il disegno a riquadri
- `presets.js`: campi del documento (`DOC0`, `FX0`), limiti (`LIM`, `ENUM`), modelli (`GALLERY`)
- `app.js`: interfaccia; `lib.js`: archivio; `export.js` e `video.js`: scrittura dei file
- `native.js`: ponte con l'app; nel browser non fa niente
- `agent.js` e `tools.json`: quello che possono fare gli agenti

### Aggiungere cose

- **Un modello**: una riga nella sua categoria in `GALLERY`. Il nome dev'essere unico e poi non cambia più, perché i preferiti lo usano.
- **Un tipo di gradiente**: campi e limiti in `presets.js`, disegno in `engine.js`, comandi in `TABS.gradiente` e voce in `TYPES` in `app.js`, nome in `tools.json`.
- **Un effetto**: campi in `FX0`, limiti in `LIM` e `ENUM`, funzione nello shader, blocco in `TABS.texture`.

Gli agenti vedono da soli i parametri nuovi: `parametri` li legge dal pannello. `scripts/check.mjs`, che parte a ogni costruzione, avvisa se `tools.json` è rimasto indietro.

I campi nuovi devono avere un valore predefinito che lascia identici i gradienti già salvati.

Per lavorare sull'interfaccia senza ricostruire, e con un archivio di prova:

```bash
open -n --env GRANA_WEB="$PWD/web" --env GRANA_DATI=Grana-prova build/Grana.app
```

### Rifare le immagini

Schermate, caroselli e figure di questa pagina escono da Grana stessa. `./marketing/fai.sh` le rifà tutte, con un archivio di prova; `./marketing/fai.sh impagina` rifà solo l'impaginazione.

</details>

---

Il carattere è [Archivo](https://github.com/Omnibus-Type/Archivo), di Omnibus-Type, con licenza OFL.
