/* Le scene del sito, disegnate dal motore di Grana. Servono alla pagina, che le muove, e a marketing/sito.mjs, che ne fa le immagini ferme in sito/img. */
const mix = (a, b, k) => a + (b - a) * k, el = (t, o = {}, ...f) => { const n = Object.assign(document.createElement(t), o); n.append(...f); return n; };
let motore;
function dipingi(c, d, t) { const w = c.width, h = c.height, k = w / d.w; motore.view(d, w, h, { x: 0, y: 0, scale: k, ...(t === undefined ? {} : { t, frame: Math.floor(t * d.anim.dur * d.anim.gfps + 1e-6) }) }); c.getContext('2d').drawImage(motore.canvas, 0, 0); }
const modello = (nome, m) => normalize(deep(PRESETS.find(p => p.name === nome), m));

const LUCI = [P0(.36, .2, '#ffd9a0', .42, .3, -20), P0(.78, .32, '#ff8a3c', .4), P0(.24, .6, '#f04a14', .4, .35), P0(.6, .8, '#3a0a12', .42, .3, -14), P0(.86, .66, '#8a1410', .3)];
const sole = fx => normalize(deep(DOC0, { w: 1200, h: 1200, seed: 7, bg: '#e8380d', bgAmt: 30, points: LUCI, fx }));
const MATERIE = [
  ['Grain', { grain: { amt: 56, size: 2.2 } }],
  ['Halftone', { grain: { on: false }, half: { on: true, kind: 'punti', cell: 17, ang: 30 } }],
  ['Crumpled', { grain: { amt: 26, size: 1.6 }, paper: { on: true, kind: 'stropicciata', amt: 62, scale: 140 } }],
  ['Chrome', { grain: { amt: 10 }, mat: { on: true, kind: 'cromo', size: 520, rel: 64, gloss: 90, col: 88 } }],
  ['Vinyl', { grain: { amt: 10 }, mat: { on: true, kind: 'vinile', size: 620, rel: 60, gloss: 86, col: 100 } }],
  ['Fluted glass', { grain: { amt: 30, size: 1.6 }, glass: { on: true, size: 96, refr: 62, hi: 30, fringe: 24 } }],
  ['Lens', { grain: { amt: 34, size: 1.6 }, liquid: { on: true, kind: 'lente', x: .5, y: .48, size: 640, refr: 92, disp: 60, edge: 60, hi: 80 } }],
  ['ASCII', { grain: { on: false }, glyph: { on: true, kind: 'ascii', cell: 26, contrast: 120, fill: 0, bg: '#17120f' } }],
];

// nome del modello, nome inglese
const MURO = [['Tubi al neon', 'Neon tubes'], ['Cromo liquido', 'Liquid chrome'], ['Albicocca', 'Apricot'], ['Fanzine', 'Zine'], ['Notte artica', 'Arctic night'], ['Cannettato', 'Fluted'], ['Risacca', 'Undertow'], ['Vinile rosa', 'Pink vinyl'], ['Spirale viva', 'Living spiral'], ['Cartoccio', 'Crumpled paper'], ['Goccia lenta', 'Slow droplet'], ['Topografia', 'Topography'], ['Raso in moto', 'Flowing satin'], ['Pastiglie', 'Lozenges'], ['Luccichio', 'Glimmer'], ['Ritagli di cielo', 'Sky cutouts'], ['Mercurio vivo', 'Quicksilver'], ['Tunnel', 'Tunnel']];
const muroDoc = n => { const d = modello(n, { w: 360, h: 360, fx: { grain: { size: 1.4 } } }); d.anim.on = true; if (n === 'Goccia lenta') d.fx.liquid.size = 300; if (n === 'Cannettato') d.fx.glass.size = 44; return d; };
const oroDoc = (w, h) => modello('Oro fuso', { w: 1600, h: 1600 * h / w, fx: { grain: { size: 1.8 } }, anim: { on: true, dur: 12, amt: 34, orbit: 20 } });
const GIORNO = ['#0f4a56', '#2f8f99', '#8fd0cc', '#f7f2e7'], SERA = ['#2a1a3e', '#8a4a5e', '#f0956a', '#ffe2b0'], FRASI = [['The sea, around noon', [92, 70, 92], GIORNO, 0], ['Calmer. Like six in the evening', [46, 34, 14], SERA, 0], ['Now print it like an old postcard', [46, 34, 14], SERA, 1]];
const mareDoc = (v, col, carta) => modello('Luccichio', { w: 1000, h: 1000, wspark: v[0], wsize: v[1], wrip: v[2], stops: col.map((q, i) => S0([0, .4, .72, 1][i], q)), fx: { grain: { size: 1.8 }, ...(carta ? { half: { on: true, kind: 'punti', cell: 11, ang: 30, contrast: 90, amt: 78 }, paper: { on: true, kind: 'cotone', amt: 50 } } : {}) } });

/* ---------- queste restano ferme ---------- */
const STRISCE = [['Carta stagnola', 'Tinfoil'], ['Rame battuto', 'Hammered copper'], ['Vinile rosa', 'Vinyl'], ['Pluriball', 'Bubble wrap'], ['Cuoio', 'Leather'], ['Conchiglia sintetica', 'Nacre'], ['Cartoccio', 'Crumpled paper'], ['Pellicola olografica', 'Holographic film']];
const FESTA = ['#1d0716', '#7a1238', '#f0452e', '#ffab5e', '#fff0d6'];
async function scritta(chiave, w, h, righe) { // la scritta del manifesto passa dal motore come immagine di sfondo, come se la si trascinasse nell'app
  await document.fonts.load('600 expanded 100px Archivo'); const c = el('canvas', { width: w, height: h }), g = c.getContext('2d'); g.fillStyle = '#0a0a0a'; g.letterSpacing = '0px'; let y = h * .07;
  for (const r of righe) { g.font = '600 expanded 100px Archivo'; g.letterSpacing = '-5px'; const z = 100 * w * .86 / (g.measureText(r).width + 5); g.font = `600 expanded ${z}px Archivo`; g.letterSpacing = -z * .05 + 'px'; y += z * .82; g.fillText(r, w * .065, y); y += z * .16; } motore.setImage(chiave, c);
}
const OPERE = {
  manif: async () => { await scritta('manif', 800, 1000, ['Open', 'late']); const d = modello('Fanzine', { w: 800, h: 1000, stops: [S0(0, '#6a6a6a'), S0(.45, '#a8a8a8'), S0(1, '#ffffff')], fx: { dither: { cell: 5 } } }); Object.assign(d.img, { id: 'manif', name: 'manif', w: 800, h: 1000, amt: 0, mix: 'sopra' }); return d; },
  lp: () => modello('Raso in moto', { w: 800, h: 640, stops: FESTA.map((c, i) => S0([0, .34, .64, .86, 1][i], c)), fx: { grain: { amt: 52, size: 2.4 } } }),
  libro: () => modello('Acquerello marino', { w: 600, h: 900 }),
  tel: () => modello('Cannettato', { w: 560, h: 1160, axis: ax(.2, .02, .8, 1), fx: { glass: { size: 84 }, grain: { size: 1.4 } } }),
  bigl: () => modello('Cromo iridato', { w: 560, h: 640, fx: { mat: { size: 460 } } }),
};
const FORMATI = ['Boreale', 'Agrume', 'Muschio', 'Notte artica', 'Marea lenta', 'Salvia', 'Colline toscane', 'Topografia'];

/* tutte le immagini ferme: [file, larghezza, altezza, documento, istante] */
const FERME = () => [
  ['disco', 1200, 1200, () => sole(MATERIE[0][1])], ['oro', 1440, 800, () => oroDoc(1440, 800), 0], ['mare', 1000, 1000, () => mareDoc(FRASI[0][1], FRASI[0][2], 0), .02],
  ...MATERIE.map(([, fx], i) => ['m' + i, 120, 120, () => sole(fx)]), ...MURO.map(([n], i) => ['p' + i, 360, 360, () => muroDoc(n), 0]),
  ...STRISCE.map(([n], i) => ['s' + i, 640, 860, () => modello(n, { w: 640, h: 860, fx: { grain: { size: 1.4 } } })]), ...FORMATI.map((n, i) => ['f' + i, 120, 120, () => modello(n, { w: 120, h: 120 })]),
  ['manif', 800, 1000, OPERE.manif], ['lp', 800, 640, OPERE.lp], ['libro', 600, 900, OPERE.libro], ['tel', 560, 1160, OPERE.tel], ['bigl', 560, 640, OPERE.bigl],
];
