<div align="center">

<img src="docs/icona.png" width="148" alt="Grana's icon: a grainy orange disc on ivory">

# Grana

**Gradients you can bend.**<br>
A Mac editor for gradients with grain, paper, metal, plastic and glass.

[Download for Mac](https://github.com/xmatteoz-neuro/grana/releases/latest/download/Grana.dmg) · [Website](https://xmatteoz-neuro.github.io/grana/) · [Try it in the browser](https://xmatteoz-neuro.github.io/grana/app/)

Free · macOS 15 or later · Apple silicon · works offline · 8 languages

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/app-scura.jpg">
  <img src="docs/app-chiara.jpg" alt="The Grana window: an orange gradient with five handles on the left, gradient types and colors on the right">
</picture>

</div>

## What it does

A smooth gradient looks like a screen. Grana gives it a surface: film grain, paper fiber, the reflections of chrome, a drop of glass that bends the colors beneath it.

- **Drag the light.** Colors are points on the canvas. Move them and the gradient follows.
- **Stack effects.** There are 20, on 27 gradient types, each with its own controls.
- **Start from a preset.** 218 in 14 categories. Take all of one, or only its colors, shape or texture.
- **Bring your own images.** A photo in the background picks up grain, glass and pixels along with the gradient.
- **Find everything again.** The Library keeps favorites, collections, history, versions and a trash.

![Fourteen presets shown as discs](docs/campionario.jpg)

## Materials

Chrome, brushed metal, foil, vinyl, bubble wrap, nacre. You decide where the light comes from, and the reflections take the colors of the gradient.

![The Texture panel with metal and plastic materials, applied to the Mercury preset](docs/texture.jpg)

Lenses, drops, capsules and glass bars can be dragged around the canvas.

![A glass lens over a blue and orange gradient, next to the list of presets](docs/modelli.jpg)

## Motion

Animations close into a perfect loop: the last frame meets the first.

<div align="center"><img src="docs/ciclo.gif" width="100%" alt="Glass drops moving in a loop over a purple, pink and orange gradient"></div>

## Export

| For | Formats |
| --- | --- |
| Screen | PNG, JPG, WebP |
| Print | 16-bit TIFF, PDF |
| Video and social | MP4, WebM, GIF |

## Just ask

Grana has an MCP server, so an agent like Claude can find a preset, change it, look at the result and export it. Every change shows up in the window, and you can undo it.

![The same gradient after three requests: a disc of blue metal, like a sunset, with a lens on it](docs/agenti.jpg)

In the app, Grana menu, “Connect to agents…” copies the command for you. For Claude Code:

```bash
claude mcp add --scope user grana -- "/Applications/Grana.app/Contents/Helpers/grana-mcp"
```

<details>
<summary>Tools and safety</summary>

If Grana is closed it opens by itself, in the background. Tool names are Italian and never change: `cerca_modelli` (search presets), `stato` (current gradient), `parametri` (parameters and limits), `crea` (create), `modifica` (edit), `varia` (variation), `annulla` (undo), `anteprima` (preview), `sfondo` (background image), `salva` (save), `archivio` (library), `apri` (open), `esporta_immagine` and `esporta_video` (export). Their descriptions come in English, or in Italian if the app is in Italian.

None of them deletes from the library or overwrites files. Unless told otherwise, exports go to `~/Pictures/Grana`.

The helper talks to the app over a local socket that only the user can open. Nothing goes through the network.

</details>

## Languages

English, Italian, German, French, Spanish, Korean, Japanese and Simplified Chinese. Grana follows the system language. To pick another one: Grana menu, “Language”.

## Install

Download [Grana.dmg](https://github.com/xmatteoz-neuro/grana/releases/latest/download/Grana.dmg). The first time, your Mac will stop you: Apple checks apps outside its store only for paid developer accounts, and Grana doesn't have one.

1. Drag Grana onto Applications.
2. Open it. macOS says it can't verify the app. Click **Done**, not Move to Trash.
3. Go to **System Settings, Privacy & Security**, scroll down to Security and click **Open Anyway**. The button stays there for about an hour.
4. Enter your password. From then on Grana opens like any other app.

[Apple explains the risks](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unidentified-developer-mh40616/mac) of doing this. If you'd rather not, use Grana [in the browser](https://xmatteoz-neuro.github.io/grana/app/) or build it yourself.

### Build it yourself

You need Xcode and Node 22 (`.nvmrc`). There are no dependencies to download.

```bash
./scripts/build.sh              # makes build/Grana.app
./scripts/build.sh --installa   # and copies it to /Applications
```

It signs with your Apple Development certificate if you have one, otherwise locally. The version is in `VERSION`.

## Your data

It stays on your Mac, in `~/Library/Application Support/Grana`: `archivio.json`, `immagini/`, `preferenze.json` and, in `copie/`, one copy of the library for each of the last 14 days of use.

To bring over the library from the claude.ai version, use “Scarica una copia” in its Archivio (that version is only in Italian), then “Import a file” in the app's Library.

<details>
<summary><b>For whoever works on it</b></summary>

The code, its comments and the saved data are in Italian.

### How it is built

| Folder | What it holds |
| --- | --- |
| `web/` | Grana itself: engine, presets, interface. It also opens in a browser |
| `mac/` | The window, the menus, the library on disk and the MCP helper, in Swift |
| `icon/` | The layered icon, to open with Icon Composer |
| `sito/` | The website. The whole page is drawn by the same engine |
| `scripts/` | Build, checks, disk image and website |
| `docs/` | The images on this page |

Inside `web/`:

- `engine.js`: the WebGL 2 shader and tiled drawing
- `presets.js`: document fields (`DOC0`, `FX0`), limits (`LIM`, `ENUM`), presets (`GALLERY`)
- `app.js`: interface; `lib.js`: library; `export.js` and `video.js`: writing files
- `lingua.js` and `lang/`: languages
- `native.js`: bridge to the app; does nothing in a browser
- `agent.js` and `tools.json`: what agents can do

### Adding things

- **A text**: write it in Italian inside `tr('…')`, then add it to every dictionary in `web/lang/`. `node scripts/lingue.mjs` lists what is missing, and the build stops until nothing is. When one Italian word needs two translations, add a context: `tr('Righe|griglia')`.
- **A preset**: one line in its category in `GALLERY`. The Italian name must be unique and never changes afterwards, because favorites use it. Translated names go in the `nomi` part of the dictionaries.
- **A gradient type**: fields and limits in `presets.js`, drawing in `engine.js`, controls in `TABS.gradiente` and an entry in `TYPES` in `app.js`, name in `tools.json`.
- **An effect**: fields in `FX0`, limits in `LIM` and `ENUM`, a function in the shader, a block in `TABS.texture`.

Agents see new parameters on their own: `parametri` reads them from the panel. `scripts/check.mjs`, which runs on every build, warns if `tools.json` has fallen behind.

New fields need a default value that leaves saved gradients identical.

To work on the interface without rebuilding, with a test library:

```bash
open -n --env GRANA_WEB="$PWD/web" --env GRANA_DATI=Grana-prova build/Grana.app
```

Add `--args -AppleLanguages "(de)"` to try a language without touching your settings.

### Releasing

```bash
./scripts/dmg.sh    # makes build/Grana.dmg and its checksum, to attach to a release
./scripts/sito.sh   # makes build/sito, the website with the editor in app/
```

GitHub publishes the website on every push to `main` that touches it.

</details>

## License

[PolyForm Shield 1.0.0](LICENSE.md). Use Grana for anything, paid work included, and what you make is yours. You can read, change and share the code. You can't use it to make a product that competes with Grana.

The typeface is [Archivo](https://github.com/Omnibus-Type/Archivo), by Omnibus-Type, under the OFL license.
