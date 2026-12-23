/* Documento: valori di partenza, controllo dei dati in ingresso, modelli, tavolozze. */
const P0 = (x, y, c, rx = .32, ry = rx, a = 0) => ({ x, y, c, rx, ry, a });
const S0 = (p, c, m = .5) => ({ p, c, m });

const FX0 = {
  grain: { on: true, amt: 34, size: 1, chroma: 0, clump: 30, tone: 0, mode: 'naturale' },
  disp: { on: false, amt: 30, size: 1 },
  paper: { on: false, kind: 'cotone', amt: 50, scale: 100, rot: 0, light: 225, absorb: 0, fiber: 0, tint: '#f3eee4' },
  half: { on: false, kind: 'reticolo', cell: 8, ang: 0, contrast: 100, amt: 100, mono: false, ink: '#1b2a6b', pap: '#f4efe4' },
  pixel: { on: false, kind: 'quadri', size: 48, asp: 100, gap: 0, light: 0, split: 0, jit: 0, bev: 0, flick: 0, bg: '#0a0a0a' },
  glyph: { on: false, kind: 'ascii', cell: 16, contrast: 110, fill: 25, mono: false, ink: '#f2f2f0', bg: '#0a0a0a' },
  smear: { on: false, amt: 40, size: 60, ang: 90, fine: 40, radial: false },
  iride: { on: false, amt: 50, bands: 1.6, scale: 60 },
  leak: { on: false, amt: 70, size: 45, ang: 0, col: '#ff4a1c' },
  screen: { on: false, kind: 'righe', cell: 6, amt: 60 },
  glass: { on: false, kind: 'canne', prof: 'lente', size: 90, refr: 45, ang: 0, hi: 25, wave: 0, frost: 0, fringe: 0 },
  dither: { on: false, kind: 'bayer', cell: 3, levels: 4, mono: false, ink: '#14122b', pap: '#f3eee2' },
  aberr: { on: false, amt: 25 },
  dust: { on: false, amt: 18, size: 100, scratch: 10, dark: false },
  vig: { on: false, amt: 45, size: 78, soft: 70 },
  tono: { on: false, amt: 100, contrast: 110, ink: '#1c1a17', pap: '#e9e2d3' },
  collage: { on: false, kind: 'fascia', amt: 35, size: 260, pos: 100, irr: 60, shift: 0, cut: 30, inv: false, horiz: false, a: '#6a9bcc', b: '#bcd1ca', c: '#e3dacc' },
  mat: { on: false, kind: 'cromo', amt: 100, size: 420, rel: 55, gloss: 75, col: 60, holo: 0, refl: 35, det: 50, light: 225, rot: 0, move: true, tint: '#dfe3e8' },
  liquid: { on: false, kind: 'capsula', x: .5, y: .5, size: 260, asp: 100, round: 60, num: 1, gap: 8, irr: 0, ang: 0, edge: 45, refr: 60, disp: 35, blur: 0, zoom: 15, hi: 70, shadow: 35, tamt: 0, tint: '#ffffff' },
  segni: { on: false, kind: 'quadretti', cell: 34, thick: .7, amt: 60, dove: 'tutto', ink: '#1a1a18' },
};
const DOC0 = {
  v: 1, name: 'Senza titolo', w: 1920, h: 1080, dpi: 72, type: 'punti', seed: 7,
  bg: '#0a0a0a', bgAmt: 30, blend: 60,
  points: [P0(.25, .3, '#e4572e'), P0(.75, .7, '#f3e9dc')],
  axis: { ax: .2, ay: .5, bx: .8, by: .5 }, stops: [S0(0, '#111111'), S0(1, '#f2f2f2')],
  space: 'oklab', soft: 100, rep: 1, mirror: false, seam: 6, ratio: 100,
  fold: 55, sheen: 30, vfreq: 3, vamp: 80, vsharp: 30, vconv: 0, steps: 0, stepe: 4, twist: 0, focus: 0, rshape: 'cerchio',
  ncount: 6, nwave: 55, nedge: 90, nshade: 55, slat: 10, ssoft: 35, satm: 45, ssurf: 0, hole: 55, rays: 35, rfreq: 35, asym: 0, fall: 45,
  lband: 1.6, lrel: 50, lgloss: 45, fden: 45, fglow: 35, fdet: 40, iamp: 55, itilt: 0, idet: 35, iline: 0, bn: 18, boff: 45, bshade: 35, bgap: 0, bprof: 'arco',
  mc: 4, mr: 3, msoft: 80, mesh: [], bow: 0,
  nucov: 50, nudef: 45, nudet: 45, nuwind: 35, nusize: 60, aufold: 50, auray: 45, auhigh: 55, aun: 2,
  accov: 55, acedge: 50, acbloom: 45, acpig: 60, acn: 4, acwet: 25, acgran: 35,
  fkind: 'cerchio', fstyle: 'bordo', fnum: 1, fstep: 40, frot: 0, fscale: 100, fglow: 35, fblur: 0, fpet: 6,
  tkind: 'onda', tn: 5, tw: 70, tamp: 40, tshift: 30, tbody: 40, tshade: 40, wspark: 55, wsize: 50, wcol: 45, wrip: 40,
  pkind: 'monti', pn: 5, ppeak: 50, psharp: 55, phaze: 55, psun: 0, phor: 35,
  msize: 45, mcomb: 40, mflow: 60, mban: 7, mdrop: 20, mhole: 0, mhalo: 60, mvein: 30,
  csize: 55, cedge: 30, cirr: 85, cvar: 45, cmix: 45, cgrp: 65, cvol: 45, sdens: 50, sneb: 60, sbig: 30, sdust: 45, sdet: 55,
  rsize: 45, rhigh: 50, rdet: 55, rero: 55, rtint: 25, lkind: 'griglia', lnum: 18, lcurv: 45, lthick: 1.2, lglow: 45, lfade: 0,
  hnum: 18, hopen: 45, hcurv: 60, hlight: 60, hfill: 45,
  img: { id: '', name: '', w: 1, h: 1, fit: 'riempi', zoom: 100, x: 0, y: 0, rot: 0, flip: false, mix: 'sopra', amt: 50, sat: 0, bright: 0, contrast: 0, blur: 0, warp: 0 },
  warp: 0, wscale: 70, detail: 0, stretch: 0, sang: 0, swirl: 0,
  bright: 0, contrast: 0, sat: 0, hue: 0,
  anim: { on: false, dur: 6, amt: 45, cyc: 1, orbit: 45, flow: 0, spin: 0, grain: true, gfps: 12 }, fx: FX0,
};
/* limiti: valgono per i cursori e per i file importati */
const LIM = {
  w: [16, 12000], h: [16, 12000], dpi: [72, 600], seed: [0, 9999], bgAmt: [0, 100], blend: [0, 100], soft: [0, 100], rep: [1, 24], seam: [0, 100],
  ratio: [15, 400], fold: [0, 100], sheen: [0, 100], vfreq: [.5, 16], vamp: [0, 100], vsharp: [0, 100], vconv: [0, 100],
  steps: [0, 24], stepe: [0, 100], twist: [-100, 100], focus: [0, 92], ncount: [2, 14], nwave: [0, 100], nedge: [0, 100], nshade: [0, 100], slat: [-90, 100], ssoft: [0, 100], satm: [0, 100], ssurf: [0, 100],
  hole: [0, 95], rays: [0, 100], rfreq: [0, 100], asym: [0, 100], fall: [0, 100], lband: [.5, 6], lrel: [0, 100], lgloss: [0, 100], fden: [0, 100], fglow: [0, 100], fdet: [0, 100], iamp: [0, 100], itilt: [0, 100], idet: [0, 100], iline: [0, 100],
  bow: [-100, 100], nucov: [0, 100], nudef: [0, 100], nudet: [0, 100], nuwind: [0, 100], nusize: [0, 100], aufold: [0, 100], auray: [0, 100], auhigh: [0, 100], aun: [1, 6],
  accov: [0, 100], acedge: [0, 100], acbloom: [0, 100], acpig: [0, 100], acn: [1, 7], acwet: [0, 100], acgran: [0, 100],
  fnum: [1, 9], fstep: [-100, 100], frot: [-90, 90], fscale: [50, 130], fglow: [0, 100], fblur: [0, 100], fpet: [3, 16],
  tn: [1, 14], tw: [5, 100], tamp: [0, 100], tshift: [0, 100], tbody: [0, 100], tshade: [0, 100], wspark: [0, 100], wsize: [0, 100], wcol: [0, 100], wrip: [0, 100],
  pn: [1, 9], ppeak: [0, 100], psharp: [0, 100], phaze: [0, 100], psun: [0, 100], phor: [0, 80],
  'anim.dur': [2, 20], 'anim.amt': [0, 100], 'anim.cyc': [1, 4], 'anim.orbit': [0, 100], 'anim.flow': [-6, 6], 'anim.spin': [-3, 3], 'anim.gfps': [4, 30],
  msize: [0, 100], mcomb: [-100, 100], mflow: [0, 100], mban: [2, 16], mdrop: [0, 100], mhole: [0, 90], mhalo: [0, 100], mvein: [0, 100],
  csize: [0, 100], cedge: [0, 100], cirr: [0, 100], cvar: [0, 100], cmix: [0, 100], cgrp: [0, 100], cvol: [0, 100], sdens: [0, 100], sneb: [0, 100], sbig: [0, 100], sdust: [0, 100], sdet: [0, 100],
  rsize: [0, 100], rhigh: [0, 100], rdet: [0, 100], rero: [0, 100], rtint: [-100, 100], lnum: [4, 60], lcurv: [0, 100], lthick: [.3, 8], lglow: [0, 100], lfade: [0, 100],
  hnum: [4, 40], hopen: [0, 100], hcurv: [-100, 100], hlight: [0, 100], hfill: [0, 100],
  'img.w': [1, 30000], 'img.h': [1, 30000], 'img.zoom': [10, 600], 'img.x': [-3, 3], 'img.y': [-3, 3], 'img.rot': [-180, 180], 'img.amt': [0, 100], 'img.sat': [-100, 100], 'img.bright': [-100, 100], 'img.contrast': [-100, 100], 'img.blur': [0, 100], 'img.warp': [0, 100],
  'fx.tono.amt': [0, 100], 'fx.tono.contrast': [40, 300], 'fx.collage.amt': [0, 100], 'fx.collage.size': [30, 900], 'fx.collage.pos': [0, 100], 'fx.collage.irr': [0, 100], 'fx.collage.shift': [0, 100], 'fx.collage.cut': [0, 100],
  'fx.mat.amt': [0, 100], 'fx.mat.size': [40, 1600], 'fx.mat.rel': [0, 100], 'fx.mat.gloss': [0, 100], 'fx.mat.col': [0, 100], 'fx.mat.holo': [0, 100], 'fx.mat.refl': [0, 100], 'fx.mat.det': [0, 100], 'fx.mat.light': [0, 360], 'fx.mat.rot': [-180, 180],
  'fx.liquid.x': [-.5, 1.5], 'fx.liquid.y': [-.5, 1.5], 'fx.liquid.size': [30, 1000], 'fx.liquid.asp': [30, 400], 'fx.liquid.round': [5, 100], 'fx.liquid.num': [1, 12], 'fx.liquid.gap': [-60, 100], 'fx.liquid.irr': [0, 100], 'fx.liquid.ang': [-180, 180], 'fx.liquid.edge': [3, 100], 'fx.liquid.refr': [0, 100], 'fx.liquid.disp': [0, 100], 'fx.liquid.blur': [0, 100], 'fx.liquid.zoom': [-60, 100], 'fx.liquid.hi': [0, 100], 'fx.liquid.shadow': [0, 100], 'fx.liquid.tamt': [0, 100],
  'fx.segni.cell': [4, 200], 'fx.segni.thick': [.2, 8], 'fx.segni.amt': [0, 100],
  bn: [2, 80], boff: [-100, 100], bshade: [0, 100], bgap: [0, 100], mc: [2, 5], mr: [2, 4], msoft: [0, 100],
  warp: [0, 100], wscale: [0, 100], detail: [0, 100], stretch: [0, 100], sang: [-180, 180], swirl: [-100, 100],
  bright: [-100, 100], contrast: [-100, 100], sat: [-100, 100], hue: [-180, 180],
  'fx.grain.amt': [0, 100], 'fx.grain.size': [.5, 8], 'fx.grain.chroma': [0, 100], 'fx.grain.clump': [0, 100], 'fx.grain.tone': [-100, 100],
  'fx.disp.amt': [0, 100], 'fx.disp.size': [.5, 8],
  'fx.paper.amt': [0, 100], 'fx.paper.scale': [30, 400], 'fx.paper.rot': [-180, 180], 'fx.paper.light': [0, 360], 'fx.paper.absorb': [0, 100], 'fx.paper.fiber': [0, 100],
  'fx.half.cell': [2, 60], 'fx.half.ang': [-90, 90], 'fx.half.contrast': [20, 200], 'fx.half.amt': [0, 100],
  'fx.glass.size': [10, 400], 'fx.glass.refr': [0, 100], 'fx.glass.ang': [-90, 90], 'fx.glass.hi': [0, 100], 'fx.glass.wave': [0, 100], 'fx.glass.frost': [0, 100], 'fx.glass.fringe': [0, 100],
  'fx.pixel.size': [4, 400], 'fx.pixel.asp': [10, 1000], 'fx.pixel.gap': [0, 100], 'fx.pixel.light': [0, 100], 'fx.pixel.split': [0, 100], 'fx.pixel.jit': [0, 100], 'fx.pixel.bev': [-100, 100], 'fx.pixel.flick': [0, 100],
  'fx.glyph.cell': [6, 80], 'fx.glyph.contrast': [40, 250], 'fx.glyph.fill': [0, 100], 'fx.smear.amt': [0, 100], 'fx.smear.size': [4, 300], 'fx.smear.ang': [-180, 180], 'fx.smear.fine': [0, 100],
  'fx.iride.amt': [0, 100], 'fx.iride.bands': [0, 6], 'fx.iride.scale': [10, 200], 'fx.leak.amt': [0, 100], 'fx.leak.size': [10, 100], 'fx.leak.ang': [-180, 180], 'fx.screen.cell': [2, 40], 'fx.screen.amt': [0, 100],
  'fx.dither.cell': [1, 16], 'fx.dither.levels': [2, 12], 'fx.aberr.amt': [0, 100],
  'fx.dust.amt': [0, 100], 'fx.dust.size': [30, 300], 'fx.dust.scratch': [0, 100],
  'fx.vig.amt': [-100, 100], 'fx.vig.size': [10, 130], 'fx.vig.soft': [0, 100],
};
const ENUM = {
  type: ['punti', 'lineare', 'radiale', 'conico', 'seta', 'velo', 'nastri', 'sfera', 'alone', 'liquido', 'filamenti', 'isole', 'barre', 'rete', 'nuvole', 'aurora', 'acquerello', 'forme', 'tubi', 'acqua', 'paesaggio', 'marmo', 'cellule', 'cosmo', 'rilievo', 'campo', 'conchiglia'],
  lkind: ['griglia', 'raggi', 'onde'], 'img.fit': ['riempi', 'adatta'], 'img.mix': ['sopra', 'moltiplica', 'scolora', 'sovrapponi', 'luce', 'colore', 'ombre', 'luci', 'mappa'],
  'fx.collage.kind': ['fascia', 'riquadri', 'mosaico', 'dischi', 'cornice'], 'fx.mat.kind': ['cromo', 'spazzolato', 'martellato', 'stagnola', 'fuso', 'ondulato', 'vinile', 'pellicola', 'bolle', 'trapunta', 'silicone', 'perla'], 'fx.liquid.kind': ['capsula', 'lente', 'tessera', 'gocce', 'griglia', 'bordo', 'anello'], 'fx.segni.kind': ['quadretti', 'millimetrata', 'puntini', 'righe', 'tessuto', 'crocini'], 'fx.segni.dove': ['tutto', 'carte', 'gradiente'],
  fkind: ['cerchio', 'quadrato', 'pillola', 'fiore', 'stella', 'anello', 'petalo', 'luna', 'macchia', 'cuore'], fstyle: ['pieno', 'bordo', 'velo'], tkind: ['onda', 'serpentina', 'spirale', 'anelli'], pkind: ['monti', 'colline', 'citta'], rshape: ['cerchio', 'quadro', 'rombo', 'triangolo'], bprof: ['arco', 'onda', 'casuale', 'scala'], space: ['oklab', 'oklch', 'linear', 'srgb'],
  'fx.grain.mode': ['naturale', 'overlay', 'soft', 'mult', 'screen'],
  'fx.paper.kind': ['cotone', 'ruvida', 'vergata', 'washi', 'stropicciata', 'tela', 'lino', 'intonaco', 'spazzolato', 'piegata', 'pelle', 'legno', 'sabbia', 'cartone', 'feltro'],
  'fx.half.kind': ['reticolo', 'punti', 'linee', 'cmyk', 'onde', 'cerchi', 'incrocio'], 'fx.glass.kind': ['canne', 'onda', 'quadri', 'martellato', 'zigzag', 'cerchi', 'raggi', 'schegge', 'tessere'], 'fx.glass.prof': ['lente', 'prisma', 'lastre'],
  'fx.pixel.kind': ['quadri', 'tondi', 'rombi', 'esagoni', 'triangoli', 'mattoni', 'bolle'], 'fx.glyph.kind': ['ascii', 'numeri', 'segni', 'linee'], 'fx.dither.kind': ['bayer', 'rumore', 'punti', 'linee'], 'fx.screen.kind': ['righe', 'rgb', 'mosaico'],
};
const HEX = /^#[0-9a-f]{6}$/i;
const clone = o => JSON.parse(JSON.stringify(o));

const gridMesh = (c, r, col) => Array.from({ length: c * r }, (_, k) => { const x = k % c / (c - 1), y = Math.floor(k / c) / (r - 1); return { x: +x.toFixed(4), y: +y.toFixed(4), c: col(x, y, k) }; });

/* Qualunque oggetto esterno (file, bozza, archivio) passa da qui prima di arrivare al motore. */
function normalize(src) {
  const walk = (def, s, path) => {
    const out = {};
    for (const k in def) {
      const d = def[k], key = path ? path + '.' + k : k; let v = s && typeof s === 'object' ? s[k] : undefined;
      if (Array.isArray(d)) { out[k] = v; continue; }
      if (d && typeof d === 'object') { out[k] = walk(d, v, key); continue; }
      if (typeof d === 'number') { v = Number.isFinite(v) ? v : d; const l = LIM[key]; if (l) v = Math.min(l[1], Math.max(l[0], v)); }
      else if (typeof d === 'boolean') v = typeof v === 'boolean' ? v : d;
      else if (ENUM[key]) v = ENUM[key].includes(v) ? v : d;
      else if (HEX.test(d)) v = typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : d;
      else v = typeof v === 'string' ? v.slice(0, 80) : d;
      out[k] = v;
    }
    return out;
  };
  const o = walk(DOC0, src, ''), n = (v, d, a, b) => Math.min(b, Math.max(a, Number.isFinite(v) ? v : d)), hx = c => typeof c === 'string' && HEX.test(c) ? c.toLowerCase() : '#888888';
  o.w = Math.round(o.w); o.h = Math.round(o.h);
  for (const k of ['fnum', 'tn', 'pn', 'aun', 'acn', 'fpet', 'hnum', 'lnum']) o[k] = Math.round(o[k]); o.fx.liquid.num = Math.round(o.fx.liquid.num); for (const k of ['cyc', 'flow', 'spin']) o.anim[k] = Math.round(o.anim[k]); // solo giri interi, o il ciclo non si chiude
  o.points = (Array.isArray(src?.points) ? src.points : DOC0.points).slice(0, 12).map(p => ({ x: n(p?.x, .5, -1.5, 2.5), y: n(p?.y, .5, -1.5, 2.5), c: hx(p?.c), rx: n(p?.rx, .3, .02, 3), ry: n(p?.ry, .3, .02, 3), a: n(p?.a, 0, -360, 360) }));
  o.stops = (Array.isArray(src?.stops) ? src.stops : DOC0.stops).slice(0, 12).map(p => ({ p: n(p?.p, 0, 0, 1), c: hx(p?.c), m: n(p?.m, .5, .05, .95) }));
  { // mesh: sempre colonne × righe nodi; se i dati non tornano si riparte da una griglia regolare
    o.mc = Math.round(o.mc); o.mr = Math.round(o.mr); const M = Array.isArray(src?.mesh) ? src.mesh : [], c = o.stops.map(s => s.c);
    o.mesh = M.length === o.mc * o.mr ? M.map(p => ({ x: n(p?.x, .5, -1, 2), y: n(p?.y, .5, -1, 2), c: hx(p?.c) })) : gridMesh(o.mc, o.mr, (x, y, k) => c[(k * 2 + Math.floor(k / o.mc)) % c.length] || '#888888');
  }
  if (!/^i[0-9a-f]{24}$/.test(o.img.id)) o.img = clone(DOC0.img); // un'immagine si riconosce dalla sua impronta
  if (!o.points.length) o.points = clone(DOC0.points);
  if (o.stops.length < 2) o.stops = clone(DOC0.stops);
  for (const k of ['ax', 'ay', 'bx', 'by']) o.axis[k] = n(o.axis[k], .5, -4, 5);
  return o;
}
const deep = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? deep(a[k] || {}, b[k]) : b[k]; return o; };
const mk = (name, d) => normalize(deep(DOC0, { name, ...d }));
const ax = (ax, ay, bx, by) => ({ ax, ay, bx, by });

const BASE = [
  mk('Lama', { type: 'lineare', seed: 41, axis: ax(.42, .02, .56, .98), stops: [S0(0, '#f4f2ef'), S0(.38, '#f1ece8', .7), S0(.5, '#e8402a', .3), S0(.6, '#5e0d0a', .4), S0(.72, '#060404'), S0(1, '#050304')], warp: 42, wscale: 88, stretch: 30, sang: 14, fx: { grain: { amt: 40, size: 1.1 } } }),
  mk('Brace', { seed: 12, bg: '#050302', bgAmt: 34, blend: 60, points: [P0(.02, 1.02, '#ff5a1c', .6, .2, -12), P0(.5, 1.0, '#ffc06a', .5, .13, -16), P0(1.0, .74, '#f03a0c', .6, .17, -26), P0(.6, .62, '#7a1206', .62, .14, -22), P0(.2, .1, '#050302', .7), P0(.8, .05, '#0a0403', .6)], warp: 34, wscale: 86, stretch: 30, sang: -20, fx: { grain: { amt: 46, size: 1.2, tone: -20 } } }),
  mk('Orizzonte', { type: 'radiale', seed: 3, axis: ax(.5, 2.35, .5, .4), stops: [S0(0, '#020308'), S0(.72, '#03060f', .72), S0(.88, '#0b3fae', .6), S0(.955, '#8fc3ff', .5), S0(.972, '#ffffff', .4), S0(1, '#020309')], ratio: 165, fx: { grain: { amt: 38, size: 1, tone: -15 } } }),
  mk('Seta cobalto', { type: 'seta', seed: 9, axis: ax(.1, .95, 1.15, .1), stops: [S0(0, '#04060f'), S0(.42, '#0a2fa8'), S0(.74, '#3f7cf2'), S0(1, '#e9f0ff')], fold: 46, sheen: 40, fx: { grain: { amt: 30, size: 1 } } }),
  mk('Cortina', { type: 'velo', seed: 27, axis: ax(.5, 1.25, .5, -.4), stops: [S0(0, '#c9fff0'), S0(.2, '#0fd0c0'), S0(.45, '#1167d8'), S0(.72, '#061536'), S0(1, '#020409')], vfreq: 7, vamp: 84, vsharp: 42, warp: 8, wscale: 90, fx: { grain: { amt: 42, size: 1.1, tone: -10 } } }),
  mk('Pieghe', { type: 'lineare', seed: 5, axis: ax(.02, .4, .98, .6), stops: [S0(0, '#f7d9c4'), S0(.45, '#ef6a3a'), S0(1, '#4b1230')], rep: 8, seam: 5, warp: 14, wscale: 92, fx: { grain: { amt: 36, size: 1 }, disp: { on: true, amt: 9 } } }),
  mk('Riva', { type: 'lineare', seed: 2, axis: ax(.5, 0, .5, 1), stops: [S0(0, '#04206b'), S0(.42, '#0f86e4'), S0(.66, '#cfe6f2'), S0(.8, '#fbe9da'), S0(.9, '#ffd21f'), S0(1, '#f7b500')], fx: { grain: { amt: 16 }, half: { on: true, kind: 'reticolo', cell: 9, amt: 100 } } }),
  mk('Iride', { seed: 33, bg: '#eceae6', bgAmt: 50, blend: 72, points: [P0(.1, .8, '#eadbd3', .42), P0(.3, .52, '#f4dc8c', .62, .085, -42), P0(.37, .57, '#f2a48f', .6, .075, -42), P0(.44, .62, '#d9a6dc', .58, .075, -42), P0(.51, .67, '#8fc0f0', .62, .1, -42), P0(.92, .2, '#fbfaf7', .5), P0(.05, .06, '#b4bbc6', .4)], warp: 40, wscale: 92, fx: { grain: { amt: 20 }, paper: { on: true, kind: 'ruvida', amt: 34, scale: 90 } } }),
  mk('Corolla', { type: 'conico', seed: 18, axis: ax(.5, .52, .8, .52), stops: [S0(0, '#f7f4ee'), S0(.14, '#e8391c'), S0(.28, '#14080a'), S0(.42, '#1d9a4c'), S0(.55, '#f4efe2'), S0(.68, '#2146d8'), S0(.84, '#0a0810'), S0(1, '#f7f4ee')], mirror: false, seam: 4, warp: 26, wscale: 72, swirl: 14, fx: { grain: { amt: 26 }, half: { on: true, kind: 'reticolo', cell: 9 }, vig: { on: true, amt: 82, size: 62, soft: 90 } } }),
  mk('Vetrata', { seed: 21, bg: '#08101c', bgAmt: 30, blend: 55, points: [P0(.2, .3, '#ff7a2f', .3), P0(.48, .62, '#ffd9a8', .26), P0(.78, .28, '#1f5bff', .34), P0(.92, .85, '#0a1a4a', .4), P0(.08, .9, '#8c1d18', .34)], warp: 30, wscale: 80, fx: { grain: { amt: 26 }, glass: { on: true, kind: 'canne', size: 84, refr: 62, hi: 26 } } }),
  mk('Pulviscolo', { type: 'radiale', seed: 6, axis: ax(.5, .5, .5, -.16), stops: [S0(0, '#f6efe2'), S0(.34, '#f3a83b'), S0(.66, '#c2361c'), S0(1, '#17070a')], fx: { grain: { amt: 14 }, disp: { on: true, amt: 46, size: 1.3 } } }),
  mk('Fascio', { type: 'velo', seed: 58, axis: ax(-.1, -.3, 1.35, 1.45), stops: [S0(0, '#fff6e6'), S0(.22, '#f0a552'), S0(.42, '#7a4a3a'), S0(.58, '#234a86'), S0(.78, '#0a0c12'), S0(1, '#040405')], vfreq: 5.2, vamp: 92, vsharp: 66, fx: { grain: { amt: 48, size: 1.2, tone: -10 } } }),
  mk('Terracotta', { type: 'lineare', seed: 14, axis: ax(.1, .05, .85, 1), stops: [S0(0, '#e9b48a'), S0(.5, '#c05a34'), S0(1, '#5b1f17')], warp: 30, wscale: 90, fx: { grain: { amt: 16 }, paper: { on: true, kind: 'intonaco', amt: 58, scale: 150 } } }),
  mk('Retino', { type: 'radiale', seed: 8, axis: ax(.24, .22, 1.06, .95), stops: [S0(0, '#fff2cf'), S0(.35, '#ff8a6b'), S0(.7, '#3f62cf'), S0(1, '#141f5c')], fx: { grain: { amt: 12 }, half: { on: true, kind: 'cmyk', cell: 10, ang: 0, contrast: 92 } } }),
  mk('Salvia', { seed: 61, bg: '#e7e6d8', bgAmt: 40, blend: 78, points: [P0(.2, .2, '#cfd6bd', .4), P0(.7, .35, '#8fa388', .36), P0(.45, .85, '#3f5a4b', .4), P0(.95, .9, '#e8dcc0', .36)], warp: 40, wscale: 82, fx: { grain: { amt: 14 }, paper: { on: true, kind: 'washi', amt: 46, scale: 130, absorb: 30, fiber: 25 } } }),
  mk('Grafite', { type: 'seta', seed: 30, axis: ax(0, .1, .9, 1.05), stops: [S0(0, '#070707'), S0(.5, '#2a2a2b'), S0(.82, '#8b8b8d'), S0(1, '#f2f2f0')], fold: 56, sheen: 34, fx: { grain: { amt: 44, size: 1.3, clump: 45 } } }),
  mk('Agrume', { seed: 71, bg: '#f7f3e4', bgAmt: 24, blend: 48, points: [P0(.15, .85, '#ff6a00', .36), P0(.42, .7, '#ffc400', .34), P0(.72, .9, '#ff9a4d', .34), P0(.85, .3, '#cfe8d2', .4), P0(.3, .12, '#f6f2df', .44), P0(.98, .62, '#5fa97a', .26)], warp: 52, wscale: 86, stretch: 20, sang: 25, fx: { grain: { amt: 38, size: 1.1 } } }),
  mk('Tessuto', { type: 'lineare', seed: 16, axis: ax(.12, .9, .9, .1), stops: [S0(0, '#1d2433'), S0(.42, '#54627c'), S0(.75, '#c9b9a6'), S0(1, '#efe6d8')], warp: 46, wscale: 84, fx: { grain: { amt: 12 }, paper: { on: true, kind: 'tela', amt: 48, scale: 110 } } }),
];

const PALETTES = [
  ['Lama', '#f4f2ef #e8402a #5e0d0a #060404'], ['Brace', '#050302 #3a0a04 #e02a08 #ff4a12 #ffb04a'], ['Cobalto', '#04060f #0a2fa8 #3f7cf2 #e9f0ff'],
  ['Laguna', '#021013 #0d5e63 #0fd0c0 #1167d8 #e8f7f2'], ['Riva', '#04206b #0f86e4 #cfe6f2 #fbe9da #ffd21f'], ['Fico', '#1b0b1e #5b1d3f #c4425b #f2a48a #f8e5d2'],
  ['Salvia', '#3f5a4b #8fa388 #cfd6bd #e7e6d8 #e8dcc0'], ['Terracotta', '#5b1f17 #c05a34 #e9b48a #f4e3cf'], ['Agrume', '#ff6a00 #ffc400 #f7f3e4 #cfe8d2 #5fa97a'],
  ['Grafite', '#070707 #2a2a2b #8b8b8d #f2f2f0'], ['Bosco', '#0a120c #1f3d26 #5e8c3a #d3dd7a #f6f3dc'], ['Ghiaccio', '#f5f8f8 #cfe2ea #8fb9d0 #3d6f96 #10283f'],
  ['Pesca', '#fff3e6 #ffd1b0 #ff9d7c #e35d5b #6b1f3a'], ['Petrolio', '#030b12 #06303f #0c6b78 #e2ae5f #f7e9cf'], ['Peonia', '#fbeef0 #f4b7c5 #e4577f #8c123f #1d0510'],
  ['Senape', '#17130a #5c4a12 #c79a1c #efd27a #f8f2de'], ['Riso', '#fff2cf #ff5d5d #1d3fbd #0c1648'], ['Malva', '#f2ecf0 #cdb7c9 #8d6f92 #40324f #120e18'],
  ['Eclissi', '#020308 #07123a #1f4fd6 #7db8ff #f4faff'], ['Cromo', '#08090b #3d434c #aab2bd #e9edf2 #ffffff'], ['Oro', '#1c0f03 #7a4a0f #d99a2b #ffe39a #fffbe8'], ['Cedro', '#040602 #1b2604 #8fb800 #e8ff2a #ffffe6'], ['Dune', '#35120c #8f3d22 #d98650 #eec28e #f8ead2'], ['Elettrica', '#040a5a #0a1cff #3b6bff #ff5a1f #f4f6ff'], ['Velluto', '#16040b #5a0c22 #b01e3c #f2808a #ffdcd4'], ['Boreale', '#050813 #1a2f6e #129a86 #5ff0a0 #eafff0'],
].map(([n, c]) => [n, c.split(' ')]);

const SIZES = [
  ['Schermo', [['Full HD', 1920, 1080], ['4K', 3840, 2160], ['Laptop', 2880, 1800], ['Telefono', 1290, 2796], ['Slide 16:9', 2560, 1440]]],
  ['Social', [['Post quadrato', 1080, 1080], ['Post verticale', 1080, 1350], ['Storia', 1080, 1920], ['LinkedIn', 1200, 627], ['Copertina LinkedIn', 1584, 396], ['Miniatura video', 1280, 720]]],
  ['Stampa, 300 dpi', [['A5', 1748, 2480, 300], ['A4', 2480, 3508, 300], ['A3', 3508, 4961, 300], ['Biglietto 85×55', 1004, 650, 300]]],
];
const RAGGI = mk('Lanterna', { type: 'velo', seed: 44, axis: ax(.5, -.06, .5, 1.15), stops: [S0(0, '#fff8ea'), S0(.18, '#ffd08a'), S0(.42, '#c8553a'), S0(.7, '#2a0d1c'), S0(1, '#070308')], vfreq: 3.2, vamp: 78, vsharp: 34, vconv: 82, fx: { grain: { amt: 40, size: 1.1 } } });
BASE.push(RAGGI);

/* 'colore@posizione' separati da spazio; senza posizione i colori si distribuiscono */
const rs = t => { const l = t.trim().split(/\s+/); return l.map((x, i) => { const [c, p] = x.split('@'); return S0(p === undefined ? i / (l.length - 1) : +p, c); }); };
const nodes = (t, c, mv = {}) => { const l = t.trim().split(/\s+/), r = l.length / c; return gridMesh(c, r, (x, y, k) => l[k]).map((p, k) => mv[k] ? { ...p, x: p.x + mv[k][0], y: p.y + mv[k][1] } : p); };
const G = (amt, x) => ({ amt, ...x }), on = x => ({ on: true, ...x });
const mv = (dur, x) => ({ on: true, dur, ...x }); // modello che parte già animato
const b0 = n => BASE.find(p => p.name === n);

const GALLERY = [
  ['Mesh', [
    b0('Brace'), b0('Agrume'),
    mk('Mareggiata', { type: 'rete', seed: 4, mc: 4, mr: 3, mesh: nodes('#03121f #0a3d62 #0f7c9c #d9efe6 #052338 #13a0a8 #f4ead2 #7fc8c6 #01080f #04263d #1a6f8f #0a3550', 4, { 5: [.1, -.14], 6: [-.08, .12], 9: [.06, 0] }), warp: 14, wscale: 90, fx: { grain: G(30) } }),
    mk('Albicocca', { type: 'rete', seed: 8, mc: 4, mr: 3, mesh: nodes('#fff1e2 #ffd2b0 #ff9f7a #f7c9d4 #ffe3c9 #ff8a5c #f2607a #fbd9e0 #fdf6ee #ffd9a8 #ffb48a #fff3ea', 4, { 5: [.12, .1], 6: [.04, -.16] }), warp: 22, wscale: 92, fx: { grain: G(26) } }),
    mk('Sottobosco', { type: 'rete', seed: 15, mc: 4, mr: 3, mesh: nodes('#0a120c #14301d #0c1a10 #060b07 #1f4a2a #b9d14a #3f7a35 #0d2013 #08110a #2c5c2e #e9efb4 #1a3a20', 4, { 5: [-.06, .14], 6: [.1, -.1], 10: [-.05, -.08] }), warp: 26, wscale: 88, fx: { grain: G(42, { size: 1.2 }) } }),
    mk('Vinaccia', { type: 'rete', seed: 23, mc: 4, mr: 3, mesh: nodes('#0d0714 #2a0d24 #120a1c #07050c #4a1230 #e2553d #6b1a3c #150b22 #0c0713 #3a1030 #1c1030 #08060e', 4, { 5: [.12, .06], 6: [.02, -.12] }), warp: 30, wscale: 90, stretch: 20, sang: -30, fx: { grain: G(46, { size: 1.2, tone: -15 }) } }),
    mk('Acquario', { seed: 9, bg: '#bfe6ea', bgAmt: 20, blend: 46, points: [P0(.05, .25, '#a8dcd8', .4), P0(.35, .6, '#5fb0ea', .42), P0(.62, .2, '#7fd6a4', .3), P0(.84, .32, '#ff4f7b', .3), P0(1, .7, '#d312a8', .3), P0(.66, .78, '#f0c04a', .22), P0(.3, 1, '#8f7be8', .26)], warp: 62, wscale: 84, swirl: 16, fx: { grain: G(18) } }),
    mk('Zefiro', { seed: 31, bg: '#f6f8f7', bgAmt: 34, blend: 76, points: [P0(.12, .2, '#cfe4f5', .4), P0(.5, .1, '#ffffff', .36), P0(.88, .3, '#f7efb0', .34), P0(.7, .85, '#bfe0d2', .4), P0(.2, .9, '#f7d9cf', .36)], warp: 38, wscale: 90, fx: { grain: G(18) } }),
    mk('Magma', { seed: 47, bg: '#0a0303', bgAmt: 30, blend: 40, points: [P0(.2, .75, '#ff3b0a', .34, .2, -30), P0(.55, .45, '#ffb01f', .24, .12, -40), P0(.8, .2, '#c21807', .4, .22, -30), P0(.1, .1, '#080202', .5), P0(.95, .9, '#120404', .5)], warp: 70, wscale: 80, detail: 20, fx: { grain: G(50, { size: 1.3, tone: -10 }) } }),
    mk('Fondale', { seed: 52, bg: '#08212e', bgAmt: 26, blend: 62, points: [P0(.48, .35, '#fff0e4', .34), P0(.9, .2, '#ff6a2a', .32), P0(.15, .2, '#1f8a96', .4), P0(.45, .75, '#0f8ea0', .36), P0(.95, .85, '#06202f', .42), P0(.05, .9, '#04222f', .4)], warp: 26, wscale: 92, swirl: 48, fx: { grain: G(28) } }),
    mk('Cipria', { type: 'rete', seed: 60, mc: 3, mr: 3, mesh: nodes('#f4ebe4 #e0b8ae #a8605e #fbf6f0 #e39a88 #7a3a44 #ffffff #f2d2c4 #c98478', 3, { 4: [.12, -.1] }), warp: 24, wscale: 94, fx: { grain: G(30, { clump: 50 }) } }),
    mk('Elettrica', { type: 'rete', seed: 73, mc: 4, mr: 3, mesh: nodes('#0610ff #0a1cff #3b6bff #0b0f3a #0a18d8 #f4f6ff #ff5a1f #1420e0 #040a5a #1b3cff #ffb08a #0a12b8', 4, { 5: [.04, .1], 6: [.08, -.08] }), warp: 34, wscale: 88, fx: { grain: G(40, { size: 1.1 }) } }),
    mk('Lampada', { seed: 14, bg: '#1a0408', bgAmt: 40, blend: 62, points: [P0(.3, .28, '#ff5a1f', .2, .26), P0(.52, .72, '#ffb84a', .24, .2), P0(.74, .34, '#e81f4a', .22, .28), P0(.12, .85, '#7a0a2a', .3), P0(.95, .9, '#5a0a3a', .34)], warp: 24, wscale: 92, fx: { grain: G(30) }, anim: mv(9, { amt: 40, orbit: 100 }) }),
    mk('Marea lenta', { type: 'rete', seed: 91, mc: 4, mr: 3, mesh: nodes('#06131f #0b3a5a #1a7fa0 #0a2a4a #0a4a6a #7fe0d0 #f6e6c0 #1f8fa8 #04101a #0a3a4a #12607a #062030', 4), warp: 34, wscale: 90, fx: { grain: G(28) }, anim: mv(10, { amt: 50, orbit: 90 }) }),
  ]],
  ['Luce', [
    b0('Orizzonte'), b0('Cortina'), b0('Fascio'), RAGGI,
    mk('Eclissi', { type: 'alone', seed: 5, axis: ax(.5, .5, .5, .06), stops: rs('#f4faff@0 #7db8ff@.24 #1f4fd6@.5 #07123a@.76 #020308@1'), hole: 90, rays: 14, rfreq: 40, fall: 34, asym: 62, fx: { grain: G(40, { tone: -15 }) } }),
    mk('Pupilla', { type: 'alone', seed: 12, axis: ax(.5, .52, .5, -.22), stops: rs('#ffb9a0@0 #d9604c@.35 #6b241e@.68 #0a0303@1'), hole: 74, rays: 56, rfreq: 78, fall: 70, fx: { grain: G(46, { size: 1.2 }) } }),
    mk('Faro', { type: 'alone', seed: 77, axis: ax(.5, 1.12, .5, .52), stops: rs('#fff7e2@0 #ffc46a@.1 #f0642a@.34 #4a1636@.66 #06040a@1'), hole: 0, rays: 74, rfreq: 40, fall: 58, asym: 90, fx: { grain: G(42, { size: 1.1 }) } }),
    mk('Crescente', { type: 'sfera', seed: 14, axis: ax(.5, .72, .38, .06), stops: rs('#020308@0 #0a1c3f@.3 #2f6fae@.6 #b9e0f5@.88 #ffffff@1'), slat: -52, ssoft: 24, satm: 72, ssurf: 42, fx: { grain: G(34) } }),
    mk('Marte', { type: 'sfera', seed: 29, axis: ax(.42, .54, .66, .16), stops: rs('#050203@0 #3a100a@.28 #b4451f@.58 #f0a066@.84 #ffe9cf@1'), slat: 22, ssoft: 34, satm: 34, ssurf: 74, fx: { grain: G(40, { size: 1.2 }) } }),
    mk('Perla', { type: 'sfera', seed: 3, axis: ax(.5, .5, .32, .16), stops: rs('#d8cfc9@0 #a98a98@.14 #e0a894@.42 #f7e0cc@.72 #ffffff@1'), slat: 30, ssoft: 62, satm: 0, fx: { grain: G(22) } }),
    mk('Boreale', { type: 'velo', seed: 83, axis: ax(.4, 1.05, .6, -.1), stops: rs('#eafff0@0 #5ff0a0@.16 #129a86@.4 #1a2f6e@.66 #050813@1'), vfreq: 4.6, vamp: 88, vsharp: 54, warp: 24, wscale: 88, fx: { grain: G(40, { tone: -10 }) } }),
    mk('Tungsteno', { type: 'filamenti', seed: 19, axis: ax(.2, .2, .8, .75), stops: rs('#070403@0 #3a1406@.24 #c4530e@.52 #ffc46a@.78 #fffaf0@1'), fden: 50, fglow: 38, fdet: 30, fx: { grain: G(36, { size: 1.1 }) } }),
    mk('Sinapsi', { type: 'filamenti', seed: 40, axis: ax(.1, .2, .95, .9), stops: rs('#02040a@0 #07214a@.3 #1f6fc4@.58 #a9dcff@.84 #ffffff@1'), fden: 34, fglow: 26, fdet: 45, fx: { grain: G(32) } }),
    mk('Pellicola', { type: 'lineare', seed: 62, axis: ax(.1, .1, .9, 1), stops: rs('#11202a #31505a #8aa39a #d9cdb0'), warp: 34, wscale: 92, fx: { grain: G(56, { size: 1.5, chroma: 30, clump: 50 }), leak: on({ amt: 86, size: 62, ang: 8, col: '#ff4a14' }), dust: on({ amt: 14, scratch: 8 }), vig: on({ amt: 34 }) } }),
    mk('Abisso', { type: 'radiale', seed: 7, axis: ax(.5, .46, .5, 1.02), focus: 74, stops: rs('#dffcff@0 #38c9e8@.16 #0b6fd0@.42 #08226a@.72 #02040c@1'), fx: { grain: G(38) } }),
    mk('Notte artica', { type: 'aurora', seed: 5, axis: ax(.5, .88, .5, .02), stops: rs('#03060f@0 #0a2036@.22 #0f7a68@.5 #62f0a0@.78 #eafff0@1'), aun: 3, aufold: 58, auray: 52, auhigh: 62, fx: { grain: G(34, { tone: -10 }) }, anim: mv(10, { amt: 45, orbit: 0 }) }),
    mk('Tenda boreale', { type: 'aurora', seed: 21, axis: ax(.45, .95, .55, .1), stops: rs('#060410@0 #1c1048@.26 #7a2a9a@.5 #ff6a8a@.76 #ffe8c8@1'), aun: 2, aufold: 76, auray: 70, auhigh: 48, fx: { grain: G(40) } }),
    mk('Fiamma blu', { type: 'aurora', seed: 63, axis: ax(.5, 1, .5, .15), stops: rs('#02040a@0 #0a1c5a@.3 #1f5af0@.58 #8ad0ff@.82 #ffffff@1'), aun: 1, aufold: 40, auray: 84, auhigh: 74, fx: { grain: G(36) } }),
    mk('Arco di brace', { type: 'lineare', seed: 1, axis: ax(.5, .02, .5, .92), bow: -46, stops: rs('#120308@0 #5a0d20@.34 #e23a1a@.6 #ffa04a@.8 #ffe8cc@1'), fx: { grain: G(44, { size: 1.2 }) } }),
    mk('Orizzonte curvo', { type: 'lineare', seed: 1, axis: ax(.5, .3, .5, .98), bow: -22, stops: rs('#02040c@0 #06163a@.3 #1f6af0@.52 #c8ecff@.62 #0a1a3a@.7 #02040a@1'), fx: { grain: G(32) } }),
    mk('Anello di luce', { type: 'forme', seed: 2, axis: ax(.5, .5, .72, .5), fkind: 'cerchio', fstyle: 'bordo', fglow: 52, stops: rs('#060307@0 #3a0f1a@.3 #ff5a2a@.62 #ffd0a0@.86 #fff8ee@1'), fx: { grain: G(40, { size: 1.1 }) }, anim: mv(8, { amt: 30, orbit: 20, spin: 1 }) }),
  ]],
  ['Fluidi', [
    b0('Lama'), b0('Seta cobalto'), b0('Grafite'),
    mk('Cromo', { type: 'liquido', seed: 11, axis: ax(.1, .2, .95, .9), stops: rs('#08090b@0 #3d434c@.22 #aab2bd@.5 #e9edf2@.74 #ffffff@1'), lband: 2.1, lrel: 56, lgloss: 55, fx: { grain: G(14) } }),
    mk('Olio', { type: 'liquido', seed: 26, axis: ax(.1, .1, 1, .9), stops: rs('#050507@0 #1c1c24@.3 #8a8f9c@.62 #f4f5f8@1'), lband: 1.5, lrel: 48, lgloss: 60, fx: { grain: G(20), iride: on({ amt: 92, bands: 1.4, scale: 90 }) } }),
    mk('Ossidiana', { type: 'liquido', seed: 38, axis: ax(0, .1, 1.1, .9), stops: rs('#030202@0 #0c0405@.46 #8f0f0a@.7 #ff4a1c@.86 #ffd9b0@1'), lband: 1.3, lrel: 62, lgloss: 50, fx: { grain: G(30) } }),
    mk('Oro colato', { type: 'liquido', seed: 57, axis: ax(.1, .1, 1, .9), stops: rs('#2a1604@0 #96600f@.16 #dc9c2a@.42 #ffe08a@.74 #fffbe8@1'), lband: 1.5, lrel: 54, lgloss: 58, fx: { grain: G(18) } }),
    mk('Cedro', { type: 'liquido', seed: 66, axis: ax(-.1, .1, 1.1, 1), stops: rs('#040602@0 #1b2604@.36 #8fb800@.62 #e8ff2a@.82 #ffffe6@1'), lband: 1.1, lrel: 46, lgloss: 40, fx: { grain: G(26) } }),
    mk('Risacca', { type: 'nastri', seed: 13, axis: ax(.2, .02, .5, 1.02), stops: rs('#e8f1f0@0 #8fc4cf@.28 #2b7f9e@.54 #0e3f63@.78 #051826@1'), ncount: 7, nwave: 62, nedge: 94, nshade: 58, fx: { grain: G(32) } }),
    mk('Dune', { type: 'nastri', seed: 34, axis: ax(.35, .1, .5, 1.05), stops: rs('#f8ead2@0 #eec28e@.3 #d98650@.56 #8f3d22@.8 #35120c@1'), ncount: 6, nwave: 46, nedge: 96, nshade: 62, fx: { grain: G(40, { size: 1.2 }) } }),
    mk('Velluto', { type: 'nastri', seed: 71, axis: ax(-.02, .2, .95, .8), stops: rs('#16040b@0 #5a0c22@.34 #b01e3c@.62 #f2808a@.86 #ffdcd4@1'), ncount: 9, nwave: 78, nedge: 72, nshade: 70, warp: 12, wscale: 90, fx: { grain: G(44, { size: 1.1 }) } }),
    mk('Intaglio', { type: 'nastri', seed: 90, axis: ax(.15, 0, .75, 1), stops: rs('#fbf7ef #f2e2cc #eab08c #d2573f #26324f'), ncount: 5, nwave: 66, nedge: 100, nshade: 46, fx: { grain: G(14), paper: on({ kind: 'cotone', amt: 44, scale: 110 }) } }),
    mk('China', { type: 'seta', seed: 45, axis: ax(.1, .1, 1, .8), stops: rs('#0b0b0c@0 #1b1b1d@.36 #9a9a98@.66 #f4f2ed@.86 #ffffff@1'), fold: 74, sheen: 18, fx: { grain: G(36, { size: 1.2 }) } }),
    mk('Organza', { type: 'seta', seed: 21, axis: ax(.05, .9, 1.1, .2), stops: rs('#8fa6d8 #c9a4d4 #f29a8a #fbd9b0 #fdf6ee'), fold: 48, sheen: 34, fx: { grain: G(16) } }),
    mk('Acquerello marino', { type: 'acquerello', seed: 12, axis: ax(.1, .1, .9, .9), stops: rs('#0c3a5a@0 #1f7a9a@.35 #7fc4c0@.7 #f0c8a0@1'), acn: 5, accov: 62, acedge: 60, acbloom: 50, acpig: 66, acgran: 46, fx: { grain: { on: false }, paper: on({ kind: 'cotone', amt: 46, scale: 120 }) } }),
    mk('Peonie', { type: 'acquerello', seed: 37, axis: ax(.2, .1, .8, .95), stops: rs('#8a1a4a@0 #e0567a@.36 #f6a890@.68 #f4d488@1'), acn: 6, accov: 52, acedge: 46, acbloom: 72, acpig: 58, acwet: 44, acgran: 30, fx: { grain: { on: false }, paper: on({ kind: 'cotone', amt: 40, scale: 130 }) } }),
    mk('Inchiostro', { type: 'acquerello', seed: 58, axis: ax(.1, .2, .9, .8), stops: rs('#0c0e14@0 #2a303c@.5 #6a7280@1'), acn: 3, accov: 46, acedge: 74, acbloom: 62, acpig: 84, acwet: 36, acgran: 60, fx: { grain: { on: false }, paper: on({ kind: 'washi', amt: 40, scale: 120 }) } }),
    mk('Muschio', { type: 'acquerello', seed: 80, axis: ax(.1, 0, .9, 1), stops: rs('#1c3a22@0 #4a7a3a@.34 #a8b84a@.68 #e8c860@1'), acn: 5, accov: 70, acedge: 54, acbloom: 40, acpig: 62, acgran: 56, fx: { grain: { on: false }, paper: on({ kind: 'ruvida', amt: 40, scale: 120 }) } }),
    mk('Mercurio vivo', { type: 'liquido', seed: 44, axis: ax(.1, .2, .95, .9), stops: rs('#08090b@0 #2a3038@.24 #98a2b0@.52 #e9edf2@.76 #ffffff@1'), lband: 1.6, lrel: 58, lgloss: 58, fx: { grain: G(14) }, anim: mv(10, { amt: 34, orbit: 20 }) }),
    mk('Raso in moto', { type: 'seta', seed: 18, axis: ax(.1, .8, 1, .2), stops: rs('#12030a@0 #6a0f2a@.34 #e8384a@.64 #ffb09a@.86 #fff0e8@1'), fold: 62, sheen: 34, fx: { grain: G(26) }, anim: mv(9, { amt: 42, orbit: 30 }) }),
  ]],
  ['Geometrie', [
    b0('Corolla'), b0('Pulviscolo'), b0('Pieghe'),
    mk('Organo', { type: 'barre', seed: 2, axis: ax(.5, 1.05, .5, -.1), stops: rs('#ffe3ec@0 #ff5f9a@.24 #c4105c@.48 #45062a@.74 #0a0207@1'), bn: 14, boff: 46, bprof: 'arco', bshade: 40, fx: { grain: G(38) } }),
    mk('Equalizzatore', { type: 'barre', seed: 6, axis: ax(.5, 1, .5, 0), stops: rs('#0a1230@0 #1f49d8@.3 #ff6a3a@.58 #ffd9a8@.8 #fff8ec@1'), bn: 32, boff: 52, bprof: 'onda', bshade: 52, fx: { grain: G(30) } }),
    mk('Skyline', { type: 'barre', seed: 17, axis: ax(.5, 1.02, .5, .1), stops: rs('#ffcf8a@0 #ff7a3c@.22 #a8263a@.46 #2a1040@.72 #0a0716@1'), bn: 22, boff: 62, bprof: 'casuale', bshade: 24, fx: { grain: G(40, { size: 1.1 }) } }),
    mk('Gradinata', { type: 'barre', seed: 4, axis: ax(.5, .95, .5, .05), stops: rs('#0c3b34 #1f7a5c #8cc28a #f0e6b8 #f4a24a'), bn: 9, boff: 70, bprof: 'scala', bshade: 18, steps: 8, stepe: 2, fx: { grain: G(26) } }),
    mk('Bersaglio', { type: 'radiale', seed: 1, axis: ax(.5, .5, .5, -.14), stops: rs('#fff4dc #ffc23a #f2622a #b01f3a #2a1340'), steps: 9, stepe: 3, fx: { grain: G(34, { size: 1.2 }) } }),
    mk('Cornice', { type: 'radiale', seed: 1, axis: ax(.5, .5, 1.02, .5), rshape: 'quadro', ratio: 60, stops: rs('#050608@0 #050608@.46 #17308f@.62 #6f8dff@.78 #ffd9c0@.9 #ff6a3a@1'), fx: { grain: G(38) } }),
    mk('Diamante', { type: 'radiale', seed: 1, axis: ax(.5, .5, 1.1, .5), rshape: 'rombo', ratio: 90, rep: 6, seam: 4, stops: rs('#0d1b18 #1f6a58 #e9e2c4'), fx: { grain: G(30) } }),
    mk('Prisma', { type: 'radiale', seed: 1, axis: ax(.5, .6, .5, -.3), rshape: 'triangolo', stops: rs('#0a0a12@0 #2a2f8f@.3 #e0457a@.54 #ffb27a@.74 #fff3e2@1'), fx: { grain: G(36) } }),
    mk('Girandola', { type: 'conico', seed: 3, axis: ax(.5, .5, .78, .5), stops: rs('#fbead8 #f08a5a #8f1f2a #2a0a14'), rep: 7, seam: 3, twist: 46, fx: { grain: G(32) } }),
    mk('Topografia', { type: 'isole', seed: 22, axis: ax(.1, .1, 1, .9), stops: rs('#0f2a24 #2f5f4a #93a878 #e2d8b0 #f6f0e0'), iamp: 62, idet: 46, iline: 62, fx: { grain: G(20), paper: on({ kind: 'cotone', amt: 34 }) } }),
    mk('Mimetica', { type: 'isole', seed: 68, axis: ax(.1, .1, 1, .9), stops: rs('#1b1f3a #5b3fd0 #f2618c #ffb36a #fff0d2'), iamp: 74, idet: 30, steps: 7, stepe: 2, fx: { grain: G(22) } }),
    mk('Persiana', { type: 'lineare', seed: 1, axis: ax(.5, 0, .5, 1), stops: rs('#132a5e #4a6fb0 #f2b8a0 #f6633c #7a1626'), steps: 14, stepe: 78, fx: { grain: G(34) } }),
    mk('Petali', { type: 'forme', seed: 3, axis: ax(.5, .5, .74, .5), fkind: 'fiore', fstyle: 'bordo', fnum: 6, fstep: 0, fscale: 80, frot: 15, fpet: 7, fglow: 30, stops: rs('#140a20@0 #5a1a6a@.3 #ff5a7a@.66 #ffd8b0@1'), fx: { grain: G(32) } }),
    mk('Corda di lune', { type: 'forme', seed: 4, axis: ax(.24, .5, .42, .5), fkind: 'cerchio', fstyle: 'bordo', fnum: 7, fstep: 26, fscale: 100, fglow: 34, stops: rs('#04060c@0 #12306a@.3 #4f9aff@.64 #f4faff@1'), fx: { grain: G(36) } }),
    mk('Tunnel', { type: 'forme', seed: 5, axis: ax(.5, .5, .95, .5), fkind: 'quadrato', fstyle: 'bordo', fnum: 9, fstep: 0, fscale: 74, frot: 9, fglow: 40, stops: rs('#050308@0 #3a0a1a@.28 #ff3a1f@.62 #ffc890@.88 #fff4e4@1'), fx: { grain: G(38) }, anim: mv(10, { amt: 20, orbit: 0, spin: 1 }) }),
    mk('Stella di carta', { type: 'forme', seed: 6, axis: ax(.5, .52, .5, .06), fkind: 'stella', fstyle: 'pieno', fnum: 6, fstep: 0, fscale: 76, frot: 10, fpet: 8, fglow: 0, stops: rs('#0f3a3a@0 #1f7a6a@.3 #f0b04a@.66 #fbeccc@1'), fx: { grain: G(24), paper: on({ kind: 'cotone', amt: 40 }) } }),
    mk('Rosone', { type: 'forme', seed: 7, axis: ax(.5, .5, .8, .5), fkind: 'petalo', fstyle: 'velo', fnum: 8, fstep: 0, frot: 45, stops: rs('#04060f@0 #1a3aa8@.36 #ff6a3a@.74 #ffe4c0@1'), fx: { grain: G(30) } }),
    mk('Mezzaluna', { type: 'forme', seed: 8, axis: ax(.52, .5, .74, .34), fkind: 'luna', fstyle: 'pieno', fnum: 1, fglow: 44, stops: rs('#0a0c12@0 #3a4456@.34 #d8c8a8@.72 #fffaf0@1'), fx: { grain: G(46, { size: 1.2 }) } }),
    mk('Battito', { type: 'forme', seed: 9, axis: ax(.5, .54, .5, .16), fkind: 'cuore', fstyle: 'bordo', fnum: 5, fstep: 0, fscale: 78, fglow: 36, stops: rs('#12020a@0 #6a0a2a@.32 #ff2f4f@.66 #ffd0c8@1'), fx: { grain: G(34) } }),
    mk('Tubi al neon', { type: 'tubi', seed: 10, axis: ax(.5, .5, .85, .42), tkind: 'onda', tn: 6, tw: 62, tamp: 46, tshift: 36, tbody: 46, tshade: 52, stops: rs('#0a0614@0 #4a1a7a@.26 #ff3a6a@.56 #ffb04a@.82 #fff2d8@1'), fx: { grain: G(26) }, anim: mv(8, { amt: 30, orbit: 0, flow: 1 }) }),
    mk('Serpentina', { type: 'tubi', seed: 11, axis: ax(.5, .5, .9, .4), tkind: 'serpentina', tn: 4, tw: 82, tshade: 46, tbody: 34, stops: rs('#eef3fb@0 #9ac0f4@.36 #2a62c8@.7 #0a1f4a@1'), fx: { grain: G(24) } }),
    mk('Spirale', { type: 'tubi', seed: 12, axis: ax(.56, .52, 1.3, .52), tkind: 'spirale', tn: 10, tw: 84, tshade: 50, tbody: 40, stops: rs('#f8e8d0@0 #f0a060@.34 #c03a3a@.68 #3a0f2a@1'), fx: { grain: G(34, { size: 1.1 }) }, anim: mv(8, { amt: 0, orbit: 0, flow: 2 }) }),
    mk('Salvagenti', { type: 'tubi', seed: 13, axis: ax(.5, .5, .82, .3), tkind: 'anelli', tn: 5, tw: 80, tshade: 54, tbody: 36, stops: rs('#0a2a2a@0 #0f7a6a@.34 #8fe0b0@.7 #fff8dc@1'), fx: { grain: G(28) } }),
  ]],
  ['Scene', [
    mk('Cirri', { type: 'nuvole', seed: 7, axis: ax(.5, 0, .5, 1), stops: rs('#1457d8@0 #4f97f0@.36 #b4d8fb@.7 #ffffff@1'), nucov: 48, nudef: 46, nudet: 52, nuwind: 60, nusize: 60, fx: { grain: G(18) } }),
    mk('Cumuli al tramonto', { type: 'nuvole', seed: 23, axis: ax(.5, 0, .5, 1), stops: rs('#2a1f5a@0 #a8456a@.36 #ff9a6a@.68 #ffe8c8@1'), nucov: 62, nudef: 56, nudet: 46, nuwind: 14, nusize: 74, fx: { grain: G(30) } }),
    mk('Temporale', { type: 'nuvole', seed: 51, axis: ax(.5, 0, .5, 1), stops: rs('#0c1218@0 #2c3a46@.4 #8296a0@.74 #e4e8e4@1'), nucov: 78, nudef: 40, nudet: 66, nuwind: 34, nusize: 82, fx: { grain: G(46, { size: 1.3 }) } }),
    mk('Cielo che passa', { type: 'nuvole', seed: 33, axis: ax(.5, 0, .5, 1), stops: rs('#0a3aa0@0 #2f7ae0@.36 #9accf8@.7 #fffaf0@1'), nucov: 56, nudef: 52, nudet: 48, nuwind: 26, nusize: 70, fx: { grain: G(18) }, anim: mv(12, { amt: 26, orbit: 0 }) }),
    mk('Luccichio', { type: 'acqua', seed: 9, axis: ax(.5, .2, .5, 1), stops: rs('#03182a@0 #0a4a6a@.36 #3a9ab0@.68 #fff4d8@1'), wspark: 66, wsize: 46, wcol: 42, wrip: 46, fx: { grain: G(24) }, anim: mv(6, { amt: 40, orbit: 0 }) }),
    mk('Mare d’oro', { type: 'acqua', seed: 31, axis: ax(.5, .34, .5, 1), stops: rs('#1a0a14@0 #7a2a2a@.34 #f08a3a@.68 #fff0c0@1'), wspark: 74, wsize: 58, wcol: 56, wrip: 36, fx: { grain: G(32) } }),
    mk('Argento', { type: 'acqua', seed: 48, axis: ax(.5, .1, .5, 1), stops: rs('#0a0d12@0 #2f3a46@.4 #94a4b0@.74 #ffffff@1'), wspark: 58, wsize: 34, wcol: 34, wrip: 66, fx: { grain: G(40, { size: 1.2 }) } }),
    mk('Dolomiti', { type: 'paesaggio', seed: 7, axis: ax(.5, 0, .5, 1), stops: rs('#2a1f4a@0 #7a6483@.36 #d9a898@.68 #fbeedc@1'), pn: 5, ppeak: 62, psharp: 66, phaze: 58, psun: 70, phor: 30, fx: { grain: G(32) } }),
    mk('Colline toscane', { type: 'paesaggio', seed: 16, axis: ax(.5, 0, .5, 1), stops: rs('#1f2a12@0 #5f7a2a@.34 #d8b858@.68 #fbeccc@1'), pkind: 'colline', pn: 6, ppeak: 44, psharp: 20, phaze: 56, psun: 60, phor: 40, fx: { grain: G(34, { size: 1.1 }) } }),
    mk('Nebbia blu', { type: 'paesaggio', seed: 29, axis: ax(.5, 0, .5, 1), stops: rs('#04101c@0 #134058@.36 #6aa8b4@.7 #eaf4f0@1'), pn: 7, ppeak: 46, psharp: 74, phaze: 82, phor: 34, fx: { grain: G(36) } }),
    mk('Città all’alba', { type: 'paesaggio', seed: 12, axis: ax(.5, 0, .5, 1), stops: rs('#3a0f1a@0 #c8442a@.4 #ff9a50@.7 #ffe8c0@1'), pkind: 'citta', pn: 3, ppeak: 54, psharp: 40, phaze: 56, psun: 66, phor: 42, fx: { grain: G(32) } }),
    mk('Notte in città', { type: 'paesaggio', seed: 40, axis: ax(.5, 0, .5, 1), stops: rs('#04050c@0 #101c44@.36 #3a56a8@.68 #e8b0a0@1'), pkind: 'citta', pn: 4, ppeak: 62, psharp: 50, phaze: 48, phor: 38, fx: { grain: G(40), half: on({ kind: 'reticolo', cell: 6, amt: 40 }) } }),
  ]],
  ['Vetro', [
    b0('Vetrata'),
    mk('Cannettato', { type: 'lineare', seed: 30, axis: ax(.05, .8, .95, .2), stops: rs('#05070d #12307a #4f8dff #f6e9dc #ff7a3a #3a0f0a'), warp: 40, wscale: 90, fx: { grain: G(24), glass: on({ size: 54, refr: 58, hi: 30, fringe: 24 }) } }),
    mk('Pareti', { seed: 74, bg: '#030a18', bgAmt: 34, blend: 50, points: [P0(.2, .45, '#0f7fae', .3), P0(.42, .5, '#bfc6ff', .12, .5), P0(.52, .5, '#ff7a3a', .12, .5), P0(.8, .5, '#08204a', .4), P0(.05, .5, '#0a3a5a', .3)], fx: { grain: G(28), glass: on({ prof: 'lastre', size: 92, refr: 34, hi: 55 }) } }),
    mk('Cubi', { seed: 81, bg: '#f4eefc', bgAmt: 26, blend: 62, points: [P0(.2, .2, '#9a4dff', .3), P0(.75, .4, '#ff6fd0', .32), P0(.4, .9, '#ffffff', .36), P0(.95, .95, '#7a5cff', .3)], warp: 20, fx: { grain: G(14), glass: on({ kind: 'quadri', prof: 'lastre', size: 96, refr: 14, hi: 62 }) } }),
    mk('Satinato', { type: 'rete', seed: 36, mc: 4, mr: 3, mesh: nodes('#0f2f2c #1f6a5a #dfeee0 #f7d9b0 #0a1f1e #3a9a80 #f4a86a #e2603a #06100f #14403a #7a3a2a #2a0f0c', 4), warp: 20, fx: { grain: G(20), glass: on({ size: 130, refr: 48, hi: 26, frost: 44 }) } }),
    mk('Zigzag', { type: 'lineare', seed: 25, axis: ax(.1, .1, .9, .95), stops: rs('#fff2e0 #ffb25a #ef4a4a #5a1a7a #120a2e'), warp: 24, fx: { grain: G(22), glass: on({ kind: 'zigzag', size: 74, refr: 46, hi: 26 }) } }),
    mk('Sasso nell’acqua', { seed: 42, bg: '#04161f', bgAmt: 30, blend: 60, points: [P0(.3, .3, '#1fb0b8', .36), P0(.7, .65, '#f2f7e8', .26), P0(.95, .2, '#0a4a6a', .4), P0(.1, .95, '#062a3a', .4)], warp: 24, fx: { grain: G(24), glass: on({ kind: 'cerchi', size: 66, refr: 56, hi: 28 }) } }),
    mk('Ventaglio', { type: 'radiale', seed: 9, axis: ax(.5, 1.02, .5, -.2), stops: rs('#fff0d8 #ffa24a #d8344a #4a1050 #0c0618'), fx: { grain: G(28), glass: on({ kind: 'raggi', size: 90, refr: 44, hi: 30 }) } }),
    mk('Schegge', { type: 'rete', seed: 55, mc: 4, mr: 3, mesh: nodes('#0a1238 #1f3fd0 #6fa8ff #eaf2ff #1a1a5a #ff5a3a #ffc09a #a8c8ff #060a20 #5a1a6a #ff8a5a #2a4ae0', 4), warp: 18, fx: { grain: G(18), glass: on({ kind: 'schegge', size: 170, refr: 40, hi: 40 }) } }),
    mk('Doccia', { seed: 88, bg: '#dfe9ec', bgAmt: 30, blend: 60, points: [P0(.2, .3, '#8fc0cf', .36), P0(.6, .7, '#f2b9a0', .3), P0(.85, .25, '#ffffff', .3), P0(.5, .1, '#4f8fa8', .26)], fx: { grain: G(20), glass: on({ kind: 'martellato', size: 90, refr: 62, hi: 34, fringe: 40 }) } }),
    mk('Tenda', { type: 'lineare', seed: 91, axis: ax(.5, .02, .5, 1), stops: rs('#101418@0 #3a4a5a@.3 #c8b8a8@.6 #f4e8d8@.8 #d8885a@1'), warp: 30, fx: { grain: G(30), glass: on({ size: 70, refr: 60, hi: 34, wave: 46 }) } }),
    mk('Spettro', { type: 'lineare', seed: 12, axis: ax(.1, .2, .9, .8), stops: rs('#040406@0 #040406@.34 #f4f6ff@.5 #040406@.66 #040406@1'), warp: 44, wscale: 90, fx: { grain: G(30), glass: on({ prof: 'prisma', size: 110, refr: 62, hi: 22, fringe: 100 }) } }),
    mk('Tessere', { seed: 26, bg: '#f2eef6', bgAmt: 30, blend: 60, points: [P0(.45, .5, '#ff4a2a', .26), P0(.62, .34, '#ffb070', .24), P0(.12, .12, '#f6f2f4', .4), P0(.92, .88, '#e6dcf0', .4)], warp: 22, fx: { grain: G(18), glass: on({ kind: 'tessere', size: 150, refr: 56, hi: 52, frost: 18 }) } }),
    mk('Ghiaccio', { type: 'rete', seed: 46, mc: 4, mr: 3, mesh: nodes('#04182a #0a4a7a #4fa8d8 #d8f0fa #06203a #1f7ab0 #bfe8f4 #ffffff #020c18 #0a3050 #2a90c0 #a0d8ec', 4), warp: 18, fx: { grain: G(16), glass: on({ kind: 'tessere', size: 230, refr: 70, hi: 60, frost: 8 }) } }),
    mk('Vetro in moto', { seed: 71, bg: '#06060c', bgAmt: 30, blend: 48, points: [P0(.25, .35, '#ff5a2a', .3), P0(.6, .65, '#ffd8a0', .22), P0(.85, .3, '#2a4aff', .32), P0(.1, .9, '#1a0a4a', .36)], warp: 30, fx: { grain: G(22), glass: on({ size: 84, refr: 62, hi: 28 }) }, anim: mv(8, { amt: 50, orbit: 100 }) }),
  ]],
  ['Pixel', [
    mk('Tramonto a pixel', { type: 'lineare', seed: 3, axis: ax(.5, 0, .5, 1), stops: rs('#141038 #5a2a8a #e0486a #ff9a4a #ffe0a0'), warp: 20, fx: { grain: { on: false }, pixel: on({ size: 60 }) } }),
    mk('Mosaico', { type: 'rete', seed: 10, mc: 4, mr: 3, mesh: nodes('#0a2a3a #0f6a7a #8fd0b8 #f4ecc8 #08182a #1f9aa0 #f2b04a #e0603a #050c18 #1a3a6a #a8325a #3a1040', 4), warp: 24, fx: { grain: G(12), pixel: on({ size: 44, gap: 7, bev: 34, flick: 16, bg: '#0b0f14' }) } }),
    mk('Cubetti', { seed: 27, bg: '#1a0a2a', bgAmt: 26, blend: 56, points: [P0(.2, .8, '#ff5a8a', .36), P0(.55, .4, '#ffb0c8', .3), P0(.9, .2, '#6a3aff', .36), P0(.05, .1, '#2a1060', .4)], warp: 26, fx: { grain: { on: false }, pixel: on({ size: 90, bev: 78 }) } }),
    mk('Dissolvenza', { type: 'lineare', seed: 33, axis: ax(.5, .04, .5, .96), stops: rs('#f4f1ea@0 #f4f1ea@.3 #2a4cff@.62 #0a1250@1'), fx: { grain: { on: false }, pixel: on({ size: 26, jit: 66, flick: 8 }) } }),
    mk('Blocchi', { seed: 48, bg: '#0a0c10', bgAmt: 26, blend: 48, points: [P0(.25, .3, '#ff4a1c', .3), P0(.6, .65, '#ffd08a', .26), P0(.85, .3, '#2a6aff', .32), P0(.1, .9, '#0a1a4a', .4)], warp: 34, fx: { grain: G(14), pixel: on({ size: 180, split: 58, flick: 22 }) } }),
    mk('Parete LED', { type: 'liquido', seed: 20, axis: ax(-.2, .1, 1.2, .9), stops: rs('#050208 #5a0f6a #ff3a6a #ffb05a #fff6e0'), lband: 1.1, lrel: 40, lgloss: 20, fx: { grain: { on: false }, pixel: on({ kind: 'tondi', size: 26, gap: 12, light: 74, bg: '#060608' }) } }),
    mk('Alveare', { type: 'radiale', seed: 8, axis: ax(.3, .25, 1, 1.1), stops: rs('#fff4d0 #ffc42a #e87a10 #5a2408 #140803'), fx: { grain: G(16), pixel: on({ kind: 'esagoni', size: 76, gap: 9, bev: 30, flick: 20, bg: '#140a04' }) } }),
    mk('Origami', { type: 'rete', seed: 61, mc: 4, mr: 3, mesh: nodes('#f7efe2 #f2c8b0 #e8806a #a83a4a #e4e8dc #8fc0b0 #f0a87a #c85a5a #4a8a8a #1f4a5a #3a2a4a #1a1428', 4), fx: { grain: G(14), pixel: on({ kind: 'triangoli', size: 130, flick: 26, bev: 24 }) } }),
    mk('Muro', { type: 'lineare', seed: 39, axis: ax(.1, 0, .8, 1), stops: rs('#f4dcc0 #e08a5a #a83a2a #3a1218'), warp: 26, fx: { grain: G(26), pixel: on({ kind: 'mattoni', size: 74, asp: 300, gap: 8, flick: 26, bev: 14, bg: '#241010' }) } }),
    mk('Segnale', { type: 'lineare', seed: 70, axis: ax(.05, .4, .95, .6), stops: rs('#06080c #0a4a6a #2ad0c0 #f4ffe0 #ff8a3a #2a0a10'), warp: 30, fx: { grain: G(16), pixel: on({ size: 60, asp: 14, jit: 34, flick: 34 }) } }),
    mk('Terminale', { type: 'filamenti', seed: 16, axis: ax(0, .1, 1, .9), stops: rs('#020604 #0a3a20 #2ac06a #d8ffe0'), fden: 60, fglow: 60, fdet: 40, fx: { grain: { on: false }, glyph: on({ kind: 'ascii', cell: 20, contrast: 130, fill: 14, bg: '#020604' }) } }),
    mk('Cifre', { type: 'sfera', seed: 24, axis: ax(.5, .52, .36, .16), stops: rs('#060607@0 #4a4a50@.3 #c8c4bc@.72 #ffffff@1'), slat: 40, ssoft: 78, satm: 20, fx: { grain: { on: false }, glyph: on({ kind: 'numeri', cell: 22, contrast: 120, fill: 0, mono: true, ink: '#ff5a2a', bg: '#0c0a0a' }) } }),
    mk('Punto croce', { type: 'rete', seed: 53, mc: 4, mr: 3, mesh: nodes('#f4ece0 #e8a08a #c83a4a #6a1a3a #f7d8a8 #ffffff #f08a5a #a82a4a #8fb0a0 #3a6a6a #f2c0a0 #2a2a4a', 4), warp: 24, fx: { grain: { on: false }, glyph: on({ kind: 'segni', cell: 26, contrast: 90, fill: 62, bg: '#f4ece0' }) } }),
    mk('Monitor', { seed: 63, bg: '#04040c', bgAmt: 28, blend: 52, points: [P0(.25, .4, '#ff2a5a', .32), P0(.6, .6, '#3affd0', .26), P0(.85, .25, '#3a5aff', .34), P0(.5, .1, '#0a0a20', .4)], warp: 34, fx: { grain: G(14), screen: on({ kind: 'rgb', cell: 12, amt: 88 }), vig: on({ amt: 50 }) } }),
    mk('Otto bit', { type: 'sfera', seed: 31, axis: ax(.5, 1.05, .3, .28), stops: rs('#0a0a2a@0 #3a1a7a@.3 #f0407a@.6 #ffc06a@.86 #fff4d8@1'), slat: 6, ssoft: 70, satm: 80, fx: { grain: { on: false }, dither: on({ kind: 'bayer', cell: 6, levels: 4 }) } }),
    mk('Caviale', { type: 'lineare', seed: 5, axis: ax(0, 0, 1, 1), stops: rs('#dff4a8 #6ec46a #17887c #04262e'), warp: 24, fx: { grain: { on: false }, pixel: on({ kind: 'bolle', size: 64, bev: 82 }) } }),
    mk('Fossette', { type: 'radiale', seed: 6, axis: ax(.35, .3, 1.05, 1), stops: rs('#fff0d8 #ffb070 #e2503a #6a1230'), fx: { grain: G(12), pixel: on({ kind: 'bolle', size: 84, gap: 16, bev: -72, bg: '#e2603f' }) } }),
    mk('Pixel in onda', { type: 'liquido', seed: 28, axis: ax(-.1, .1, 1.1, .9), stops: rs('#050a1c #1238b0 #4f9aff #ffd0b0 #ff5a2a'), lband: 1, lrel: 34, lgloss: 10, fx: { grain: { on: false }, pixel: on({ size: 48, gap: 6, bev: 18, bg: '#04060e' }) }, anim: mv(8, { amt: 34, orbit: 20 }) }),
  ]],
  ['Stampa', [
    b0('Riva'), b0('Retino'),
    mk('Riso', { seed: 18, bg: '#f4efe4', bgAmt: 30, blend: 60, points: [P0(.25, .3, '#f4efe4', .36), P0(.7, .55, '#26262a', .34), P0(.15, .95, '#6a6a70', .3), P0(.95, .05, '#d8d4cc', .4)], warp: 40, fx: { grain: G(20, { mode: 'mult' }), half: on({ kind: 'punti', cell: 11, ang: 45, mono: true, ink: '#ff4438', pap: '#f6f1e6' }), paper: on({ kind: 'cotone', amt: 34 }) } }),
    mk('Incisione', { type: 'nastri', seed: 28, axis: ax(.15, 0, .7, 1), stops: rs('#f4f4f4 #d0d0d0 #8a8a8a #4a4a4a #1a1a1a'), ncount: 6, nwave: 62, nshade: 60, fx: { grain: { on: false }, half: on({ kind: 'onde', cell: 11, mono: true, ink: '#14263f', pap: '#efe8d8' }), paper: on({ kind: 'vergata', amt: 30 }) } }),
    mk('Vinile', { type: 'conico', seed: 6, axis: ax(.5, .5, .8, .5), stops: rs('#101010 #e8e8e8 #202020 #bababa #101010'), warp: 10, fx: { grain: { on: false }, half: on({ kind: 'cerchi', cell: 12, mono: true, ink: '#101014', pap: '#f2a51f' }) } }),
    mk('Tratteggio', { type: 'sfera', seed: 11, axis: ax(.5, .5, .32, .2), stops: rs('#3a3a3a@0 #5a5a5a@.3 #b0b0b0@.66 #ffffff@1'), slat: 28, ssoft: 70, satm: 50, fx: { grain: { on: false }, half: on({ kind: 'incrocio', cell: 9, ang: 20, contrast: 120, mono: true, ink: '#1d2a22', pap: '#eee9da' }), paper: on({ kind: 'ruvida', amt: 26 }) } }),
    mk('Fanzine', { type: 'liquido', seed: 72, axis: ax(-.1, .1, 1.1, .9), stops: rs('#101010 #5a5a5a #b8b8b8 #ffffff'), lband: 1.2, lrel: 44, lgloss: 20, fx: { grain: { on: false }, dither: on({ kind: 'punti', cell: 4, levels: 2, mono: true, ink: '#1a1a8a', pap: '#ffd6e0' }) } }),
    mk('Serigrafia', { type: 'radiale', seed: 5, axis: ax(.3, .3, 1.05, .95), stops: rs('#ffffff #a8a8a8 #4a4a4a #101010'), warp: 24, fx: { grain: G(18), half: on({ kind: 'linee', cell: 15, ang: -35, mono: true, ink: '#0f5a4a', pap: '#f7c7b4' }) } }),
    mk('Quotidiano', { type: 'rete', seed: 44, mc: 4, mr: 3, mesh: nodes('#fff4d8 #ffc86a #f0704a #c83a5a #fff0c0 #ffffff #6ac0d8 #3a6ac8 #f4d88a #8ad0b0 #2a8a9a #2a2a6a', 4), warp: 20, fx: { grain: G(14), half: on({ kind: 'cmyk', cell: 12, ang: 0, contrast: 95 }), paper: on({ kind: 'cotone', amt: 30, absorb: 30 }) } }),
    mk('Fotocopia', { type: 'seta', seed: 59, axis: ax(.1, .2, 1, .9), stops: rs('#050505 #3a3a3a #b0b0b0 #ffffff'), fold: 60, sheen: 20, fx: { grain: G(30, { size: 1.4 }), dither: on({ kind: 'rumore', cell: 2, levels: 2, mono: true, ink: '#121212', pap: '#e9e7e1' }), dust: on({ amt: 30, scratch: 14, dark: true }) } }),
    mk('Stella polare', { type: 'alone', seed: 64, axis: ax(.5, .5, .5, .12), stops: rs('#ffffff #c0c0c0 #5a5a5a #0a0a0a'), hole: 0, rays: 70, rfreq: 30, fall: 70, fx: { grain: { on: false }, dither: on({ kind: 'bayer', cell: 5, levels: 2, mono: true, ink: '#0d1f1a', pap: '#d8f06a' }) } }),
  ]],
  ['Collage', [
    mk('Bussola', { type: 'campo', seed: 12, axis: ax(.5, 1.02, .5, .1), lkind: 'raggi', lnum: 24, lcurv: 0, lthick: 1, lglow: 0, stops: rs('#fbf9f0 #c9bd9c #1c1b18'), fx: { grain: G(14), collage: on({ kind: 'fascia', amt: 50, pos: 100, a: '#f2d98a', shift: 0, cut: 20, inv: false }), segni: on({ kind: 'puntini', cell: 30, thick: .6, amt: 45, dove: 'gradiente' }), paper: on({ kind: 'cotone', amt: 34 }) } }),
    mk('Nautilo', { type: 'conchiglia', seed: 3, axis: ax(.58, .48, .9, .66), stops: rs('#1d1917 #4d4744 #a9a5a1 #ffffff'), hnum: 18, hopen: 40, fx: { grain: G(40, { size: 1.3 }), collage: on({ kind: 'fascia', amt: 24, pos: 0, a: '#5fa35f', cut: 26 }), dust: on({ amt: 24 }), paper: on({ kind: 'cotone', amt: 30 }) } }),
    mk('Ritagli di cielo', { type: 'nuvole', seed: 31, axis: ax(.5, 0, .5, 1), stops: rs('#2d2b20 #6d6440 #b0a17a #c98f78 #f3dcc8'), nucov: 60, nudef: 55, fx: { grain: G(26, { clump: 40 }), collage: on({ kind: 'mosaico', amt: 52, size: 330, irr: 70, shift: 45, cut: 14, a: '#6f97c9', b: '#bcd0ca', c: '#8d8a88' }), paper: on({ kind: 'tela', amt: 18, scale: 80 }) } }),
    mk('Erosione', { type: 'rilievo', seed: 8, axis: ax(.3, .2, .8, .75), stops: rs('#1d2f29 #4a6b60 #7fa294 #a3c2b4'), rsize: 45, rhigh: 60, fx: { grain: G(24), collage: on({ kind: 'fascia', amt: 27, pos: 0, a: '#b8687f', cut: 34 }), segni: on({ kind: 'quadretti', cell: 34, thick: .5, amt: 50, dove: 'carte', ink: '#5c2438' }), paper: on({ kind: 'cotone', amt: 28 }) } }),
    mk('Materia oscura', { type: 'campo', seed: 40, axis: ax(.12, .92, .6, .3), lkind: 'raggi', lnum: 30, lcurv: 0, lthick: 1.3, lglow: 20, stops: rs('#1a1614 #5a524a #efeae0'), fx: { grain: G(36, { size: 1.2 }), collage: on({ kind: 'fascia', amt: 44, pos: 100, a: '#2f5db0', cut: 26 }), segni: on({ kind: 'tessuto', cell: 24, thick: .6, amt: 80, dove: 'carte', ink: '#c3b88e' }), dust: on({ amt: 20 }) } }),
    mk('Pastiglie', { type: 'lineare', seed: 21, axis: ax(0, .2, 1, .9), stops: rs('#1d1b19 #4b433c #8d8176 #d6cabb'), warp: 46, fx: { grain: G(38, { size: 1.3, clump: 50 }), collage: on({ kind: 'dischi', amt: 46, size: 230, irr: 70, cut: 30, a: '#cf7a5c', b: '#efece4', c: '#cf7a5c' }), paper: on({ kind: 'cotone', amt: 34 }) } }),
    mk('Scheda perforata', { type: 'lineare', seed: 5, axis: ax(.1, 0, .9, 1), stops: rs('#cfdcc4 #a9c2a8 #86a68e'), warp: 30, fx: { grain: G(20), collage: on({ kind: 'dischi', amt: 68, size: 118, irr: 0, cut: 16, a: '#d8483a', b: '#d8483a', c: '#d8483a' }), paper: on({ kind: 'cotone', amt: 32 }) } }),
    mk('Archivio notturno', { type: 'cosmo', seed: 17, axis: ax(.4, .55, .72, .3), stops: rs('#12110f #3a3530 #8d857a #f4efe4'), sdens: 72, sneb: 48, fx: { grain: G(40, { size: 1.2 }), collage: on({ kind: 'riquadri', amt: 100, pos: 88, a: '#1c3a6b', b: '#b7afa0', cut: 20 }), segni: on({ kind: 'puntini', cell: 62, thick: 1.4, amt: 90, dove: 'carte', ink: '#e8e2d2' }) } }),
    mk('Manifesto', { type: 'aurora', seed: 9, axis: ax(.5, .9, .5, .05), stops: rs('#102a4a #2f6db0 #e87f5a #ffe2b8'), aun: 3, fx: { grain: G(34), collage: on({ kind: 'cornice', amt: 34, pos: 50, irr: 0, a: '#efe6d2', cut: 18 }), paper: on({ kind: 'ruvida', amt: 26 }) } }),
    mk('Oblò', { type: 'marmo', seed: 26, axis: ax(.4, .5, .8, .3), stops: rs('#123a8a #4f7fd0 #dfe8f2 #0c1f4a'), msize: 30, fx: { grain: G(18), collage: on({ kind: 'dischi', amt: 58, size: 260, irr: 62, inv: true, cut: 34, a: '#46a05c', b: '#46a05c', c: '#46a05c' }), paper: on({ kind: 'feltro', amt: 26 }) } }),
    mk('Scacchiera calda', { type: 'seta', seed: 34, axis: ax(.1, .2, 1, .9), stops: rs('#2a0f0c #a63a22 #ef9a5a #fbe6c8'), fx: { grain: G(30), collage: on({ kind: 'mosaico', amt: 44, size: 420, irr: 0, shift: 70, cut: 12, a: '#e9dcc4', b: '#d9775a', c: '#2b3f36' }), paper: on({ kind: 'cotone', amt: 26 }) } }),
    mk('Quaderno', { type: 'campo', seed: 55, axis: ax(.2, .5, .8, .5), lkind: 'onde', lnum: 9, lcurv: 85, lthick: 1.8, lglow: 0, stops: rs('#d9c4a0 #b89a70 #2a241d'), fx: { grain: G(20), collage: on({ kind: 'fascia', amt: 58, pos: 0, a: '#ddd6c9', cut: 24 }), segni: on({ kind: 'millimetrata', cell: 60, thick: .5, amt: 42, dove: 'gradiente', ink: '#5e4a30' }), paper: on({ kind: 'cotone', amt: 38 }) } }),
  ]],
  ['Natura', [
    mk('Orizzonte degli eventi', { type: 'marmo', seed: 14, axis: ax(.55, .5, .8, .5), stops: rs('#1b3f8f #6f86b0 #b7b9b8 #7a5a34 #d9b27a #efe6d6'), msize: 50, mcomb: 62, mban: 9, mflow: 60, mhole: 74, mhalo: 80, mdrop: 10, fx: { grain: G(26) } }),
    mk('Ebrù', { type: 'marmo', seed: 5, axis: ax(.4, .6, .9, .3), stops: rs('#0f2a4d #1f6f7a #e8dcc2 #c4553a #f4ead8'), msize: 45, mcomb: 12, mban: 9, mflow: 75, mdrop: 30, mvein: 40, fx: { grain: G(16), paper: on({ kind: 'cotone', amt: 30 }) } }),
    mk('Suminagashi', { type: 'marmo', seed: 30, axis: ax(.35, .45, .8, .8), stops: rs('#f4f0e6 #d5d3cc #8d95a0 #2a313d #f4f0e6'), msize: 62, mcomb: -26, mban: 12, mflow: 45, mdrop: 0, mvein: 0, fx: { grain: G(12), paper: on({ kind: 'washi', amt: 42, fiber: 20 }) } }),
    mk('Epidermide', { type: 'cellule', seed: 11, axis: ax(.4, .5, .8, .4), stops: rs('#0d3a3c #14605a #3f8f7a #4f7fd0 #cfe0c4'), csize: 50, fx: { grain: G(22), paper: on({ kind: 'cotone', amt: 26 }) } }),
    mk('Vetrino', { type: 'cellule', seed: 27, axis: ax(.5, .5, .9, .4), stops: rs('#5a1240 #b0306a #ee8aa0 #f7c9c0 #fdf0ea'), csize: 40, cedge: 42, cgrp: 80, cmix: 30, cvol: 60, fx: { grain: G(18) } }),
    mk('Nido d’ape', { type: 'cellule', seed: 6, axis: ax(.3, .3, .8, .7), stops: rs('#4a1f06 #a85a0c #eaa21c #ffd868 #fff3cc'), csize: 62, cirr: 12, cvar: 8, cedge: 34, cvol: 75, fx: { grain: G(26) } }),
    mk('Via Lattea', { type: 'cosmo', seed: 22, axis: ax(.5, .4, .95, .5), stops: rs('#05041a #1a1470 #4a3ff0 #b7a8ff #ffffff'), sdens: 60, sneb: 74, sdust: 55, fx: { grain: G(34) } }),
    mk('Vivaio di stelle', { type: 'cosmo', seed: 35, axis: ax(.6, .55, 1, .3), stops: rs('#08060c #3a1230 #b8402f #f2a45a #fff2dc'), sdens: 45, sneb: 82, sdust: 70, sdet: 70, fx: { grain: G(36, { size: 1.1 }) } }),
    mk('Calanchi', { type: 'rilievo', seed: 19, axis: ax(.2, .2, .8, .8), stops: rs('#2a120c #8a4428 #d68a58 #f3cfa0'), rsize: 40, rhigh: 62, rero: 70, fx: { grain: G(26) } }),
    mk('Ghiacciaio', { type: 'rilievo', seed: 33, axis: ax(.8, .1, .2, .9), stops: rs('#0d2438 #4c7fa0 #b9d6e2 #fbfdfd'), rsize: 58, rhigh: 55, rtint: 45, fx: { grain: G(18) } }),
    mk('Raggi X', { type: 'conchiglia', seed: 7, axis: ax(.47, .5, .88, .62), stops: rs('#04070d #14304f #6fa3c8 #f4fbff'), hnum: 20, hopen: 46, hlight: 74, fx: { grain: G(38, { size: 1.2 }) } }),
    mk('Fossile', { type: 'conchiglia', seed: 13, axis: ax(.5, .47, .86, .3), stops: rs('#e9dcc4 #c9a878 #8a5a34 #3a2010'), hnum: 26, hopen: 14, hcurv: -40, hlight: 10, hfill: 60, fx: { grain: G(20), paper: on({ kind: 'intonaco', amt: 46, scale: 120 }) } }),
    mk('Pozzo gravitazionale', { type: 'campo', seed: 18, axis: ax(.5, .55, .85, .3), lkind: 'griglia', lnum: 30, lcurv: 80, lthick: 1, lglow: 90, lfade: 30, stops: rs('#05070c #10305a #e8683a #ffe6c4'), fx: { grain: G(38, { size: 1.1 }) } }),
    mk('Isobare', { type: 'campo', seed: 29, axis: ax(.1, .5, .8, .4), lkind: 'onde', lnum: 34, lcurv: 70, lthick: 1, lglow: 70, stops: rs('#0c1f1c #1f5a4e #7fc0a0 #eaf6dc'), fx: { grain: G(28) } }),
    mk('Risonanza', { type: 'liquido', seed: 47, axis: ax(.1, .2, .9, .8), stops: rs('#050505 #3a3b3d #8d9196 #c6c9cc'), lband: 1.5, lrel: 60, lgloss: 10, fx: { grain: G(30, { chroma: 60 }), screen: on({ kind: 'rgb', cell: 7, amt: 45 }), vig: on({ amt: 80, size: 62, soft: 60 }) } }),
    mk('Respiro cellulare', { type: 'cellule', seed: 41, axis: ax(.5, .5, .85, .4), stops: rs('#0a1c3a #1f4f9a #5fa8e0 #d9f0f4 #ffffff'), csize: 44, fx: { grain: G(24) }, anim: mv(8, { amt: 70, orbit: 20 }) }),
    mk('Cielo che scintilla', { type: 'cosmo', seed: 8, axis: ax(.45, .6, .9, .3), stops: rs('#03060f #0f2c4a #2f7f8f #c4f0dc #ffffff'), sdens: 70, sneb: 56, fx: { grain: G(28) }, anim: mv(10, { amt: 40, orbit: 0 }) }),
    mk('Spirale viva', { type: 'conchiglia', seed: 20, axis: ax(.5, .5, .85, .5), stops: rs('#120508 #6a1424 #f0603a #ffe0b0'), hnum: 16, hopen: 60, hlight: 80, fx: { grain: G(36) }, anim: mv(8, { amt: 20, orbit: 0, flow: 1 }) }),
  ]],
  ['Carta', [
    b0('Iride'), b0('Terracotta'), b0('Salvia'), b0('Tessuto'),
    mk('Poster piegato', { type: 'lineare', seed: 7, axis: ax(.3, 0, .6, 1), stops: rs('#f4e6cc #f2a65a #e0502f #6a1a3a #1c1230'), warp: 30, fx: { grain: G(26, { clump: 50 }), paper: on({ kind: 'piegata', amt: 58, scale: 100 }) } }),
    mk('Cartoccio', { seed: 35, bg: '#f1ebdf', bgAmt: 34, blend: 66, points: [P0(.2, .3, '#7fb0c8', .36), P0(.65, .6, '#f0a088', .34), P0(.9, .15, '#f4e2b0', .34), P0(.1, .95, '#e8ddc8', .4)], warp: 36, fx: { grain: G(18), paper: on({ kind: 'stropicciata', amt: 46, scale: 130 }) } }),
    mk('Cuoio', { type: 'lineare', seed: 41, axis: ax(.1, .1, .9, .95), stops: rs('#c4824a #8a4a24 #4a2210 #1c0c06'), warp: 30, fx: { grain: G(18), paper: on({ kind: 'pelle', amt: 62, scale: 130 }), vig: on({ amt: 40 }) } }),
    mk('Betulla', { type: 'lineare', seed: 50, axis: ax(.5, 0, .5, 1), stops: rs('#f2e4cc #dcb98a #b9825a #6f4a3a'), warp: 24, fx: { grain: G(12), paper: on({ kind: 'legno', amt: 46, scale: 170 }) } }),
    mk('Bagnasciuga', { type: 'lineare', seed: 58, axis: ax(.2, 0, .7, 1), stops: rs('#1f6a7a #7fc0b8 #f0e4c8 #e2bd8a'), warp: 34, fx: { grain: G(28, { size: 1.1 }), paper: on({ kind: 'sabbia', amt: 52, scale: 140, rot: -12 }) } }),
    mk('Imballo', { type: 'radiale', seed: 65, axis: ax(.2, .15, 1, 1.1), stops: rs('#f0c890 #d8a064 #b4703a #6a3a1c'), fx: { grain: G(22), paper: on({ kind: 'cartone', amt: 42, scale: 120 }) } }),
    mk('Feltro', { type: 'rete', seed: 69, mc: 3, mr: 3, mesh: nodes('#e8d8c0 #d88a6a #a8425a #8aa89a #e8b89a #c86a5a #2f5a5a #5a8a80 #e0c8a8', 3, { 4: [.08, -.08] }), warp: 24, fx: { grain: G(10), paper: on({ kind: 'feltro', amt: 56, scale: 130 }) } }),
    mk('Acciaio', { type: 'conico', seed: 76, axis: ax(.5, .5, .8, .4), stops: rs('#5a6068 #e8ecf0 #7a828c #f7f9fa #4a5058 #c8ced6 #5a6068'), fx: { grain: G(10), paper: on({ kind: 'spazzolato', amt: 44, scale: 120 }) } }),
    mk('Pergamena', { seed: 80, bg: '#efe2c4', bgAmt: 40, blend: 78, points: [P0(.2, .2, '#f7efdc', .4), P0(.75, .7, '#d8b888', .36), P0(.95, .1, '#e8d0a0', .3), P0(.1, .95, '#b98a5a', .26)], warp: 40, fx: { grain: G(16), paper: on({ kind: 'vergata', amt: 50, scale: 120, fiber: 30 }), vig: on({ amt: 26 }) } }),
    mk('Tela grezza', { type: 'nastri', seed: 82, axis: ax(.1, 0, .6, 1), stops: rs('#f4eee0 #c8d0c0 #7a9a94 #3a5a64 #1a2a38'), ncount: 4, nwave: 60, nedge: 92, nshade: 40, fx: { grain: G(10), paper: on({ kind: 'lino', amt: 50, scale: 140 }) } }),
  ]],
  ['Metallo', [
    mk('Cromo liquido', { type: 'lineare', seed: 12, axis: ax(0, 0, 1, 1), stops: rs('#d8dde2 #8b949e #eef1f4'), fx: { grain: G(8), mat: on({ kind: 'cromo', size: 460, rel: 62, gloss: 88, col: 25 }) } }),
    mk('Oro fuso', { type: 'lineare', seed: 31, axis: ax(0, 0, 1, 1), stops: rs('#ffd98a #b9781e #ffe9b8'), fx: { grain: G(10), mat: on({ kind: 'cromo', size: 620, rel: 58, gloss: 80, col: 45, tint: '#e8b04a' }) } }),
    mk('Mercurio', { seed: 47, bg: '#070b18', bgAmt: 30, blend: 62, points: [P0(.15, .2, '#2b5cff', .36), P0(.7, .3, '#9fd0ff', .3), P0(.85, .85, '#ff6a2e', .3), P0(.3, .85, '#101a4a', .4)], fx: { grain: G(12), mat: on({ kind: 'cromo', size: 380, rel: 66, gloss: 92, col: 92 }) } }),
    mk('Cromo iridato', { type: 'lineare', seed: 58, axis: ax(0, 1, 1, 0), stops: rs('#20242c #6d7684 #c8ced8'), fx: { grain: G(8), mat: on({ kind: 'cromo', size: 700, rel: 70, gloss: 95, col: 30, holo: 70 }) } }),
    mk('Lamiera satinata', { type: 'lineare', seed: 9, axis: ax(0, 0, 1, 0), stops: rs('#c9ced4 #eceff2 #a2a9b1'), fx: { grain: G(6), mat: on({ kind: 'spazzolato', size: 620, rel: 55, gloss: 50, col: 20, det: 60 }) } }),
    mk('Ottone', { type: 'lineare', seed: 22, axis: ax(0, 0, 0, 1), stops: rs('#f3d58c #c4923e #8a5a1e'), fx: { grain: G(8), mat: on({ kind: 'spazzolato', size: 640, rel: 50, gloss: 45, col: 50, det: 60, rot: 90, tint: '#e0b45c' }) } }),
    mk('Titanio anodizzato', { type: 'lineare', seed: 35, axis: ax(0, .2, 1, .8), stops: rs('#ffb84a #ff5f7a #8a4dff #2f7dff #3fe0c8'), fx: { grain: G(8), mat: on({ kind: 'spazzolato', size: 700, rel: 42, gloss: 40, col: 95, det: 55, light: 200 }) } }),
    mk('Rame battuto', { type: 'radiale', seed: 18, axis: ax(.35, .3, 1.1, 1), stops: rs('#ffb48a #d9774a #7a3216'), fx: { grain: G(10), mat: on({ kind: 'martellato', size: 480, rel: 38, gloss: 48, col: 60, tint: '#dc8b62' }) } }),
    mk('Argento battuto', { type: 'lineare', seed: 41, axis: ax(0, 0, 1, 1), stops: rs('#f4f6f8 #aab2ba #dfe4e8'), fx: { grain: G(6), mat: on({ kind: 'martellato', size: 560, rel: 34, gloss: 50, col: 15, det: 80 }) } }),
    mk('Carta stagnola', { type: 'lineare', seed: 27, axis: ax(0, 0, 1, 1), stops: rs('#eef0f3 #b9bfc6 #f6f7f9'), fx: { grain: G(8), mat: on({ kind: 'stagnola', size: 760, rel: 42, gloss: 70, col: 15, det: 35 }) } }),
    mk('Colata scura', { type: 'radiale', seed: 63, axis: ax(.4, .4, 1.1, 1), stops: rs('#9aa4b0 #4a525c #1a1e24'), fx: { grain: G(14), mat: on({ kind: 'fuso', size: 640, rel: 46, gloss: 45, col: 40, tint: '#5c636c', det: 45 }) } }),
    mk('Lamelle', { type: 'lineare', seed: 14, axis: ax(0, 0, 1, 1), stops: rs('#f0f2f4 #8c949c #d8dde2'), fx: { grain: G(8), mat: on({ kind: 'ondulato', size: 700, rel: 60, gloss: 85, col: 15, det: 35 }) } }),
  ]],
  ['Plastica', [
    mk('Vinile rosa', { type: 'lineare', seed: 16, axis: ax(0, 0, 1, 1), stops: rs('#ff9ccb #ff5fa8 #e0348a'), fx: { grain: G(10), mat: on({ kind: 'vinile', size: 620, rel: 60, gloss: 86, col: 100 }) } }),
    mk('Lattice nero', { type: 'lineare', seed: 33, axis: ax(0, 0, 1, 1), stops: rs('#17181b #050506 #202226'), fx: { grain: G(10), mat: on({ kind: 'vinile', size: 780, rel: 78, gloss: 96, col: 100, det: 35 }) } }),
    mk('Telo celeste', { type: 'lineare', seed: 52, axis: ax(0, 0, 0, 1), stops: rs('#d6ecff #8cc4ff #4f93ee'), fx: { grain: G(12), mat: on({ kind: 'vinile', size: 1000, rel: 48, gloss: 55, col: 100, det: 60, rot: 35 }) } }),
    mk('Cellophane nero', { type: 'lineare', seed: 21, axis: ax(0, 0, 1, 1), stops: rs('#0c0d10 #17191e #08090b'), fx: { grain: G(10), mat: on({ kind: 'pellicola', size: 720, rel: 74, gloss: 85, col: 100, det: 55 }) } }),
    mk('Incarto', { seed: 71, bg: '#ff7a2f', bgAmt: 20, blend: 66, points: [P0(.2, .2, '#ffb02e', .4), P0(.75, .4, '#ff4a6a', .36), P0(.4, .95, '#ff7ad0', .36)], fx: { grain: G(12), mat: on({ kind: 'pellicola', size: 820, rel: 60, gloss: 78, col: 100, det: 40, holo: 18, refl: 70 }) } }),
    mk('Pluriball', { seed: 44, bg: '#cfe3f2', bgAmt: 30, blend: 70, points: [P0(.2, .2, '#eaf4fb', .4), P0(.8, .7, '#8fb8dc', .4), P0(.6, .2, '#ffd9c2', .3)], fx: { grain: G(8), mat: on({ kind: 'bolle', size: 460, rel: 50, gloss: 85, col: 100, det: 45 }) } }),
    mk('Imbottito', { type: 'lineare', seed: 13, axis: ax(0, 0, 1, 1), stops: rs('#5a7dff #2b45e0 #141f8a'), fx: { grain: G(12), mat: on({ kind: 'trapunta', size: 420, rel: 56, gloss: 70, col: 100, det: 60, rot: 45 }) } }),
    mk('Gonfiabile', { type: 'rete', seed: 29, mc: 3, mr: 3, mesh: nodes('#ffd23f #ff8a3d #ff5a5f #ffb3c7 #ff6f91 #c44dff #ffe9a8 #ff9f6b #7a5cff', 3), fx: { grain: G(8), mat: on({ kind: 'trapunta', size: 560, rel: 50, gloss: 92, col: 100, det: 30 }) } }),
    mk('Silicone', { seed: 66, bg: '#ffd9c8', bgAmt: 30, blend: 74, points: [P0(.2, .3, '#ff9a7a', .4), P0(.8, .2, '#ffe6d8', .36), P0(.7, .85, '#ff5f6a', .38), P0(.1, .9, '#ffc9b0', .36)], fx: { grain: G(16), mat: on({ kind: 'silicone', size: 520, rel: 60, gloss: 50, col: 100, light: 240 }) } }),
    mk('Resina ambra', { type: 'radiale', seed: 77, axis: ax(.4, .35, 1.1, 1), stops: rs('#ffd873 #f08a1c #8a2f06 #2a0c02'), fx: { grain: G(10), mat: on({ kind: 'silicone', size: 700, rel: 78, gloss: 95, col: 100, refl: 80 }) } }),
    mk('Pellicola olografica', { type: 'lineare', seed: 84, axis: ax(0, 0, 1, 1), stops: rs('#f2f0ff #d8e8ff #ffe6f4'), fx: { grain: G(8), mat: on({ kind: 'vinile', size: 560, rel: 64, gloss: 90, col: 100, holo: 92 }) } }),
    mk('Olografico sfaccettato', { type: 'lineare', seed: 39, axis: ax(0, 0, 1, 1), stops: rs('#dfe3ea #b8c2d4 #f0e6f4'), fx: { grain: G(8), mat: on({ kind: 'stagnola', size: 900, rel: 26, gloss: 45, col: 60, holo: 90, det: 25 }) } }),
    mk('Conchiglia sintetica', { seed: 91, bg: '#e8e4ee', bgAmt: 30, blend: 74, points: [P0(.2, .2, '#fdf6f0', .4), P0(.8, .3, '#cfe4ea', .36), P0(.6, .9, '#e6cfe4', .4)], fx: { grain: G(6), mat: on({ kind: 'perla', size: 560, rel: 40, gloss: 70, col: 100, holo: 42, det: 65 }) } }),
    mk('Celluloide', { type: 'nastri', seed: 48, axis: ax(.1, 0, .6, 1), stops: rs('#4a1a08 #a8481a #e89a4a #6a2408'), fx: { grain: G(8), mat: on({ kind: 'perla', size: 460, rel: 26, gloss: 40, col: 100, det: 80 }) } }),
  ]],
  ['Vetro liquido', [
    mk('Capsule', { type: 'lineare', seed: 5, axis: ax(.1, 0, .9, 1), stops: rs('#050505 #ff5a14@.3 #ffb27a@.48 #ffffff@.58 #ff6a1f@.75 #120502'), warp: 44, fx: { grain: G(14), liquid: on({ kind: 'capsula', num: 3, size: 330, asp: 125, gap: -8, refr: 78, disp: 45, edge: 55 }) } }),
    mk('Lente', { type: 'seta', seed: 24, axis: ax(.2, .2, .8, .8), stops: rs('#0a1030 #2f5bff #bcd0ff #ff8a5a #3a0f1a'), fx: { grain: G(14), liquid: on({ kind: 'lente', size: 430, refr: 82, disp: 55, zoom: 45, edge: 60 }) } }),
    mk('Icona', { seed: 38, bg: '#f3f1ef', bgAmt: 34, blend: 60, points: [P0(.28, .3, '#ff9d6a', .3), P0(.7, .32, '#7ab0ff', .3), P0(.55, .8, '#d88aff', .3), P0(.1, .9, '#ffffff', .3)], fx: { grain: G(10), liquid: on({ kind: 'tessera', size: 400, round: 52, blur: 34, refr: 70, disp: 50, edge: 40, tamt: 14, shadow: 55 }) } }),
    mk('Gocce', { type: 'nastri', seed: 56, axis: ax(.05, 0, .9, 1), stops: rs('#e9f0f6 #9cc0e0 #2f6fb8 #0d2a5a'), fx: { grain: G(10), liquid: on({ kind: 'gocce', size: 300, num: 6, irr: 70, gap: 40, asp: 150, refr: 80, disp: 40, edge: 60, zoom: 30 }) } }),
    mk('Pulsantiera', { type: 'rete', seed: 73, mc: 3, mr: 3, mesh: nodes('#101426 #3b2fd8 #ff5fa2 #0c3a6a #6f8cff #ffb36a #04060e #12806a #e8f07a', 3), fx: { grain: G(12), liquid: on({ kind: 'griglia', size: 130, round: 46, gap: 10, refr: 74, disp: 40, edge: 50, zoom: 40, shadow: 45 }) } }),
    mk('Cornice di vetro', { type: 'seta', seed: 61, axis: ax(.1, .1, .8, .9), stops: rs('#f7efe6 #ffb58a #e8486a #4a1a6a'), fx: { grain: G(14), liquid: on({ kind: 'bordo', round: 45, gap: 45, edge: 80, refr: 80, disp: 55, shadow: 20 }) } }),
    mk('Anelli', { type: 'conico', seed: 19, axis: ax(.5, .5, .9, .5), stops: rs('#0a0a12 #5a3dff #ff7ad0 #ffd9a0 #0a0a12'), fx: { grain: G(14), liquid: on({ kind: 'anello', num: 3, size: 300, gap: -28, edge: 62, refr: 80, disp: 60, shadow: 45 }) } }),
    mk('Barre di vetro', { type: 'lineare', seed: 87, axis: ax(0, .1, 1, .9), stops: rs('#0a1a10 #1f8a4a #d8ff5a #f6ffe6 #2fb86a #06140c'), warp: 30, fx: { grain: G(12), liquid: on({ kind: 'capsula', num: 7, size: 200, asp: 380, gap: -2, ang: -32, refr: 72, disp: 40, edge: 80, irr: 50 }) } }),
    mk('Lastra ambra', { type: 'velo', seed: 42, axis: ax(.2, 0, .7, 1), stops: rs('#fff0d8 #ff9a3a #a83208 #0a0402'), fx: { grain: G(16), liquid: on({ kind: 'tessera', size: 360, asp: 150, round: 40, num: 2, gap: -45, irr: 35, ang: 12, edge: 45, refr: 85, disp: 35, tamt: 30, tint: '#ffb45a', shadow: 40 }) } }),
    mk('Lente sul foglio', { type: 'lineare', seed: 53, axis: ax(0, 0, 1, 1), stops: rs('#f6f2ea #f0c9b4 #d97757'), fx: { grain: G(14), segni: on({ kind: 'quadretti', cell: 46, amt: 70, ink: '#3a1a10', thick: 1.4 }), liquid: on({ kind: 'lente', size: 420, refr: 80, disp: 50, zoom: 55, edge: 55 }) } }),
    mk('Goccia lenta', { seed: 69, bg: '#0b0716', bgAmt: 24, blend: 58, points: [P0(.2, .25, '#ff4d8d', .34), P0(.75, .3, '#5a4dff', .36), P0(.55, .85, '#ffb36a', .32), P0(.05, .9, '#120a2a', .4)], anim: mv(9, { amt: 40, orbit: 55 }), fx: { grain: G(14), liquid: on({ kind: 'gocce', size: 360, num: 5, gap: 45, asp: 130, irr: 45, refr: 82, disp: 45, edge: 65, zoom: 25 }) } }),
  ]],
];
const PRESETS = GALLERY.flatMap(g => g[1]);
