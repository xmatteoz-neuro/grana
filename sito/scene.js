/* Le scene del sito, disegnate dal motore di Grana. Le usano la pagina e marketing/sito.mjs, che ne fa le poche immagini ferme.
   Una tavolozza ha cinque ruoli: buio, luce, mezzo, forte, fondo. Le scritte color crema stanno sempre dalla parte del buio. */
const TAVOLE = [
  ['#3a0a12', '#ffd9a0', '#ff8a3c', '#f04a14', '#8a1410'], ['#14145e', '#ffc4d6', '#ff6f91', '#3b3be0', '#2a1a8a'], ['#0b2a33', '#f0e2c0', '#6fc3b8', '#1f8a94', '#0f4a56'],
  ['#10151c', '#fff0d0', '#ff5a2a', '#3a6ea5', '#14304f'], ['#0a2416', '#e9f2a0', '#8fce5a', '#1f8a4c', '#0b4632'], ['#0b0b0b', '#f4efe6', '#b9b2a6', '#5c564e', '#241f1b'],
];
const LUCI = [[.12, .1, .5, .5, 0], [.9, .95, .5, .3, -20], [.62, .62, .4, .4, 0], [.2, .75, .45, .45, 0], [.8, .12, .4, .4, 0]];
const tuo = { tav: 0, luci: LUCI.map(l => [l[0], l[1]]), mat: 'Grain' }; // il gradiente di chi visita: lo cambiano le luci, la tavolozza e il materiale
const colori = () => TAVOLE[tuo.tav], scala = p => [p[0], p[4], p[3], p[2], p[1]].map((c, i) => S0([0, .3, .56, .8, 1][i], c));

/* materiali: effetti e il comando che si muove da solo mentre si scorre, da un estremo all'altro. k tiene le misure in proporzione allo schermo */
const MATERIE = {
  Grain: { fx: k => ({ grain: { amt: 50, size: 2 } }) },
  Halftone: { fx: (k, v = 16) => ({ grain: { on: false }, half: { on: true, kind: 'punti', cell: v * k, ang: 30 } }), nome: 'Dot size', da: 7, a: 34, v: 16, u: 'px' },
  Paper: { fx: (k, v = 225) => ({ grain: { amt: 20 }, paper: { on: true, kind: 'stropicciata', amt: 72, scale: 170 * k, light: v } }), nome: 'Light', da: 100, a: 330, v: 225, u: '°', sfuma: true },
  Chrome: { fx: (k, v = 50) => ({ grain: { amt: 8 }, mat: { on: true, kind: 'cromo', size: 640 * k, rel: v * k, gloss: 90, col: 88 } }), nome: 'Relief', da: 6, a: 50, v: 50, u: '%', sfuma: true },
  Glass: { fx: (k, v = 120) => ({ grain: { amt: 26, size: 1.6 }, glass: { on: true, size: v * k, refr: 62, hi: 30, fringe: 24 } }), nome: 'Width', da: 24, a: 170, v: 120, u: 'px' },
  Vinyl: { fx: (k, v = 760) => ({ grain: { amt: 8 }, mat: { on: true, kind: 'vinile', size: v * k, rel: 46 * k, gloss: 86, col: 100 } }), nome: 'Folds', da: 1300, a: 460, v: 760, u: 'px', sfuma: true },
  ASCII: { fx: (k, v = 18) => ({ grain: { on: false }, glyph: { on: true, kind: 'ascii', cell: v * k, contrast: 120, fill: 0, bg: '#17120f' } }), nome: 'Cell', da: 30, a: 9, v: 18, u: 'px' },
};
const conScritta = (d, id, w, h, m) => { if (id) Object.assign(d.img, { id, name: id, w, h, amt: 0, mix: 'sopra' }, m); return d; };
const tuoDoc = (w, h, fx, o = {}) => { const p = colori(); return normalize(deep(DOC0, { w, h, seed: 7, bg: p[3], bgAmt: 20, points: LUCI.map((l, i) => P0(tuo.luci[i][0], tuo.luci[i][1], p[i], l[2], l[3], l[4])), fx, ...o })); };
const misura = (w, h) => Math.min(1, Math.max(.5, Math.min(w, h) / 820));
const materia = (nome, w, h, v) => tuoDoc(w, h, MATERIE[nome].fx(misura(w, h), v));
const modello = (nome, m) => normalize(deep(PRESETS.find(p => p.name === nome), m));

const cicloDoc = (w, h, t) => { const u = Math.sin(Math.PI * t) ** 2, k = misura(w, h); return tuoDoc(w, h, { grain: { amt: 10 }, mat: { on: true, kind: 'vinile', size: 780 * k, rel: 4 + 50 * u * k, gloss: 86, col: 100 } }, { anim: { on: true, dur: 12, amt: 30, orbit: 100 } }); };

const GIORNO = ['#0f4a56', '#2f8f99', '#8fd0cc', '#f7f2e7'], SERA = ['#2a1a3e', '#8a4a5e', '#f0956a', '#ffe2b0'];
const FRASI = [[[92, 70, 92], GIORNO, 0], [[46, 34, 14], SERA, 0], [[46, 34, 14], SERA, 1]];
const mareDoc = (i, w, h) => { const [v, col, carta] = FRASI[i]; return modello('Luccichio', { w, h, wspark: v[0], wsize: v[1], wrip: v[2], stops: col.map((q, j) => S0([0, .4, .72, 1][j], q)), fx: { grain: { size: 1.8 }, ...(carta ? { half: { on: true, kind: 'punti', cell: 11, ang: 30, contrast: 90, amt: 78 }, paper: { on: true, kind: 'cotone', amt: 50 } } : {}) } }); };

/* i lavori: larghezza, altezza, scritta nel motore, documento */
const OPERE = {
  manif: [640, 800, ['Open', 'late'], () => modello('Fanzine', { w: 640, h: 800, stops: [S0(0, '#6a6a6a'), S0(.45, '#a8a8a8'), S0(1, '#ffffff')], fx: { dither: { cell: 4, mono: true, ink: colori()[4], pap: colori()[1] } } }), '#0a0a0a'],
  lp: [720, 720, null, () => modello('Raso in moto', { w: 720, h: 720, stops: scala(colori()), fx: { grain: { amt: 52, size: 2.2 } } })],
  cart: [1200, 500, ['Soft launch'], () => tuoDoc(1200, 500, { grain: { amt: 8 }, mat: { on: true, kind: 'vinile', size: 620, rel: 30, gloss: 86, col: 100 } }), '#fff3df'],
  tel: [420, 870, null, () => modello('Cannettato', { w: 420, h: 870, stops: scala(colori()), axis: ax(.2, .02, .8, 1), fx: { glass: { size: 62 }, grain: { size: 1.2 } } })],
  libro: [560, 820, null, () => modello('Acquerello marino', { w: 560, h: 820, stops: scala(colori()) })],
  bigl: [420, 480, null, () => tuoDoc(420, 480, { grain: { amt: 8 }, mat: { on: true, kind: 'cromo', size: 380, rel: 60, gloss: 90, col: 92 } })],
};
