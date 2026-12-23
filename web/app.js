{
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const k in props) {
    const v = props[k];
    if (k === 'class') n.className = v; else if (k === 'style') n.style.cssText = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k in n && k !== 'list' && k !== 'role') n[k] = v; else n.setAttribute(k, v);
  }
  n.append(...kids.flat(Infinity).filter(x => x != null && x !== false)); return n;
};
const svg = d => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 18 18"><path d="${d}"/></svg>`; return t.content.firstChild; };
const X = 'M5 5l8 8M13 5l-8 8', PLAY = 'M6 4.2v9.600l7.500-4.800z', STOP = 'M5.500 5.500h7v7h-7z';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mem = GranaNative ? { get(k, d) { try { return JSON.parse(GranaNative.pref.get(k)) ?? d; } catch { return d; } }, set: GranaNative.pref.set } : { get(k, d) { try { return JSON.parse(localStorage.getItem('grana.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('grana.' + k, JSON.stringify(v)); } catch {} } };
const num = (v, dec = 0) => v.toLocaleString(Lingua.locale, { maximumFractionDigits: dec, minimumFractionDigits: 0, useGrouping: false });
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

let D, sel = -1, tab = mem.get('tab', 'gradiente'), hist = [], hi = -1, curId = null, baseJ = '', imgEdit = false; // baseJ: il documento com'era all'apertura o all'ultimo salvataggio
let engine, view = { fit: true, s: 1, x: 0, y: 0 }, bare = false, showH = true, live = false, q = 1, lastF = 0, ema = 0, raf = 0, idleT = 0;
const ui = { surround: 'auto', vary: { colori: true, forma: true, texture: false }, exp: { format: 'png', scale: 1, quality: 92 }, vid: { format: 'mp4', size: 1080, fps: 30, quality: 80, rep: 1 }, cat: 'Tutti', apply: 'tutto', ...mem.get('ui', {}) };
const saveUi = () => mem.set('ui', ui);
const stage = $('stage'), pane = $('pane'), handles = $('handles'), lines = $('lines');
const isMesh = () => D.type === 'rete';
const axisType = () => D.type !== 'punti' && !isMesh();
const list = () => axisType() ? D.stops : isMesh() ? D.mesh : D.points;
// tipi in cui i colori stanno lungo l'asse e si possono trascinare sull'immagine
const ONAXIS = ['lineare', 'radiale', 'conico'], onAxis = () => ONAXIS.includes(D.type);

/* ---------- avvisi ---------- */
let toastT;
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3600); }

/* ---------- disegno ---------- */
function fit() {
  const W = stage.clientWidth, H = stage.clientHeight, m = W < 520 ? 16 : 36, b = 56;
  view.s = Math.min((W - m * 2) / D.w, (H - m - b) / D.h); view.x = (W - D.w * view.s) / 2; view.y = m * .6 + (H - m * .6 - b - D.h * view.s) / 2;
}
function dirty() { if (!raf) raf = requestAnimationFrame(frame); }
function frame(t) {
  raf = 0; if (!engine) return;
  if (view.fit) fit();
  const dpr = devicePixelRatio || 1;
  // se la scheda video fatica durante il trascinamento, si lavora a metà risoluzione e si rifinisce alla fine
  if (playing) { // animazione: se il computer non regge, si scende di risoluzione e si resta lì
    const d = t - lastF; if (d > 0 && d < 400) { ema = ema ? ema * .85 + d * .15 : d; if (++seen > 12 && ema > 42 && q > .35) { q = Math.max(.34, q * .75); ema = seen = 0; } }
    dirty();
  } else if (live) { const d = t - lastF; if (d > 0 && d < 400) { ema = ema ? ema * .8 + d * .2 : d; if (ema > 45) q = .5; } } else q = 1;
  lastF = t;
  const k = dpr * q, w = Math.max(1, Math.round(stage.clientWidth * k)), h = Math.max(1, Math.round(stage.clientHeight * k));
  engine.view(D, w, h, { x: -view.x / view.s, y: -view.y / view.s, scale: view.s * k, bare, ...(pose = playing ? poseT(((t - pt0) / 1000 / D.anim.dur) % 1, D.anim) : null) });
  layout();
  $('zval').textContent = Math.round(view.s * dpr * 100) + '%';
}
/* ---------- animazione ---------- */
let playing = false, pt0 = 0, seen = 0, pose = null; // pose: il fotogramma sullo schermo
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const poseT = (t, a) => ({ t: Math.max(0, t), frame: Math.floor(Math.max(0, t) * a.dur * a.gfps + 1e-6) });
function setPlay(v) { if (v === playing) return; playing = v; q = 1; ema = seen = 0; if (v) pt0 = performance.now(); D.anim.on = v; const b = $('play'), n = v ? tr('Ferma l’animazione (P)') : tr('Riproduci l’animazione (P)'); b.setAttribute('aria-label', n); b.title = n; b.firstElementChild.firstElementChild.setAttribute('d', v ? STOP : PLAY); mem.set('draft', D); binds.forEach(f => f()); dirty(); }
const syncPlay = () => { const v = D.anim.on && !calm.matches; if (v && playing) { pt0 = performance.now(); q = 1; ema = seen = 0; } else { setPlay(false); if (v) setPlay(true); } };
function touch() { live = true; dirty(); binds.forEach(f => f()); clearTimeout(idleT); idleT = setTimeout(settle, 160); }
function settle() { live = false; ema = 0; if (q !== 1) dirty(); refreshTypeTiles(); }

const toScr = (x, y) => [view.x + x * D.w * view.s, view.y + y * D.h * view.s];
const toUv = (sx, sy) => [(sx - view.x) / (D.w * view.s), (sy - view.y) / (D.h * view.s)];
const unit = () => Math.sqrt(D.w * D.h) * view.s; // px schermo per unità p

/* ---------- maniglie ---------- */
const pool = new Map();
function axisFrame() {
  const [ax, ay] = toScr(D.axis.ax, D.axis.ay), [bx, by] = toScr(D.axis.bx, D.axis.by);
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1; return { ax, ay, bx, by, ux: dx / L, uy: dy / L, L, an: Math.atan2(dy, dx) };
}
const focusOf = () => D.type === 'radiale' && D.rshape === 'cerchio' ? D.focus / 100 : 0;
const twistAt = (f, R) => D.twist / 100 * .9 * Math.log(Math.max(R / f.L, .001));
function stopPos(st, f = axisFrame()) {
  const r = Math.max(1, D.rep);
  if (D.type === 'conico') { const R = Math.max(f.L, 40) + 30, a = f.an + (st.p / r * (D.mirror ? .5 : 1) - twistAt(f, R)) * Math.PI * 2; return [f.ax + Math.cos(a) * R, f.ay + Math.sin(a) * R]; }
  const k = focusOf(), d = (st.p / r * (1 + k) - k) * f.L; return [f.ax + f.ux * d - f.uy * 26, f.ay + f.uy * d + f.ux * 26];
}
// angoli dell'immagine di sfondo sullo schermo
function imgCorners() { const b = imgBox(D), cx = view.x + (D.w / 2 + b.x) * view.s, cy = view.y + (D.h / 2 + b.y) * view.s, p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const u = i * b.w / 2 * view.s, v = j * b.h / 2 * view.s; return [cx + u * b.C - v * b.S, cy + u * b.S + v * b.C]; }); return { b, cx, cy, p }; }
function setImgPos(x, y) { D.img.x = clamp(x / D.w, -3, 3); D.img.y = clamp(y / D.h, -3, 3); const b = imgBox(D); D.img.x = +(b.x / D.w).toFixed(5); D.img.y = +(b.y / D.h).toFixed(5); }
function setImgEdit(v) { v = v && !!D.img.id; if (v === imgEdit) return; imgEdit = v; if (v) { sel = -1; closePop(); if (playing) setPlay(false); showH = true; $('hands').setAttribute('aria-pressed', true); } if (v) seeImg(); else view.fit = true; stage.classList.toggle('img', v); binds.forEach(f => f()); dirty(); }
// quando si sposta la foto si allarga la vista, così gli angoli si possono afferrare
function seeImg() { fit(); const { p } = imgCorners(), W = stage.clientWidth, H = stage.clientHeight, m = 28, b = 56, xs = p.map(a => a[0]).concat(view.x, view.x + D.w * view.s), ys = p.map(a => a[1]).concat(view.y, view.y + D.h * view.s), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); if (x0 >= m && x1 <= W - m && y0 >= m && y1 <= H - b) return; const k = Math.max(.25, Math.min(1, (W - 2 * m) / (x1 - x0), (H - m - b) / (y1 - y0))), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; view.x = W / 2 + (view.x - cx) * k; view.y = (H + m - b) / 2 + (view.y - cy) * k; view.s *= k; view.fit = false; }
function wanted() {
  const o = [];
  if (imgEdit) { const c = imgCorners(); c.p.forEach(([x, y], i) => o.push({ k: 'c' + i, x, y, cls: 'h grip big', l: tr('Ridimensiona l’immagine') })); return o; }
  if (isMesh()) D.mesh.forEach((p, i) => { const [x, y] = toScr(p.x, p.y); o.push({ k: 'p' + i, x, y, c: p.c, cls: 'h' + (i === sel ? ' sel' : ''), l: tr('Nodo {0}, {1}', i + 1, p.c) }); });
  else if (!axisType()) {
    D.points.forEach((p, i) => { const [x, y] = toScr(p.x, p.y); o.push({ k: 'p' + i, x, y, c: p.c, cls: 'h' + (i === sel ? ' sel' : ''), l: tr('Punto {0}, {1}', i + 1, p.c) }); });
    const p = D.points[sel];
    if (p) { const [x, y] = toScr(p.x, p.y), u = unit(), a = p.a * Math.PI / 180; o.push({ k: 'rx', x: x + Math.cos(a) * p.rx * u, y: y + Math.sin(a) * p.rx * u, cls: 'h grip', l: tr('Lunghezza e angolo') }, { k: 'ry', x: x - Math.sin(a) * p.ry * u, y: y + Math.cos(a) * p.ry * u, cls: 'h grip', l: tr('Larghezza') }); }
  } else {
    const f = axisFrame();
    if (onAxis()) D.stops.forEach((s, i) => { const [x, y] = stopPos(s, f); o.push({ k: 's' + i, x, y, c: s.c, cls: 'h stop' + (i === sel ? ' sel' : ''), l: tr('Colore al {0}%', Math.round(s.p * 100)) }); });
    const n = { lineare: [tr('Inizio'), tr('Fine')], radiale: [tr('Centro'), tr('Raggio')], conico: [tr('Centro'), tr('Angolo di partenza')], seta: [tr('Origine'), tr('Direzione e scala')], velo: [tr('Dove nasce la luce'), tr('Dove si spegne')], nastri: [tr('Primo foglio'), tr('Ultimo foglio')], sfera: [tr('Centro'), tr('Raggio e verso della luce')], alone: [tr('Centro'), tr('Raggio dell’anello')], barre: [tr('Inizio'), tr('Fine')], nuvole: [tr('Alto del cielo'), tr('Orizzonte')], aurora: [tr('Base delle tende'), tr('Sommità')], acquerello: [tr('Origine'), tr('Direzione e scala')], forme: [tr('Centro'), tr('Raggio e direzione')], tubi: [tr('Centro'), tr('Direzione e scala')], acqua: [tr('Orizzonte'), tr('Riva')], paesaggio: [tr('Cielo'), tr('Terra')], marmo: [tr('Centro del vortice'), tr('Direzione e scala')], cosmo: [tr('Centro della nebulosa'), tr('Direzione e scala')], rilievo: [tr('Da dove viene la luce'), tr('Dove va la luce')], campo: [tr('Punto di attrazione'), tr('Direzione e scala')], conchiglia: [tr('Centro'), tr('Bocca della conchiglia')] }[D.type] || [tr('Origine'), tr('Direzione e scala')];
    o.push({ k: 'A', x: f.ax, y: f.ay, cls: 'h end a', l: n[0] }, { k: 'B', x: f.bx, y: f.by, cls: 'h end', l: n[1] });
  }
  const q = D.fx.liquid; if (q.on && q.kind !== 'bordo') { const [x, y] = toScr(q.x, q.y); o.push({ k: 'L', x, y, cls: 'h grip big', l: tr('Sposta il vetro') }); }
  return o;
}
/* Inizio, fine e vetro non escono mai di vista: se sono fuori restano appoggiati al bordo, pronti da riprendere. */
function near(o) {
  if (!'ABL'.includes(o.k)) return o; const W = stage.clientWidth, H = stage.clientHeight, d = $('dock'); let { x, y } = o;
  if (o.k === 'B') { const f = axisFrame(), q = (a, b, m) => b < 18 ? (18 - a) / (b - a) : b > m ? (m - a) / (b - a) : 1; if (f.ax > 18 && f.ax < W - 18 && f.ay > 18 && f.ay < H - 18) { const t = Math.min(q(f.ax, x, W - 18), q(f.ay, y, H - 18)); x = f.ax + (x - f.ax) * t; y = f.ay + (y - f.ay) * t; } } // sul filo, dove esce
  x = clamp(x, 18, W - 18); y = clamp(y, 18, H - 18);
  if ((x !== o.x || y !== o.y) && x < d.offsetLeft + d.offsetWidth + 18 && y > d.offsetTop - 18) y = d.offsetTop - 18; return x === o.x && y === o.y ? o : { ...o, x, y };
}
const NS = 'http://www.w3.org/2000/svg';
function path(d, i) { let p = lines.children[i * 2], p2 = lines.children[i * 2 + 1]; if (!p) { p = document.createElementNS(NS, 'path'); p2 = document.createElementNS(NS, 'path'); p.setAttribute('stroke', 'rgb(0 0 0/.45)'); p.setAttribute('stroke-width', '3'); p2.setAttribute('stroke', '#fff'); p2.setAttribute('stroke-width', '1.25'); lines.append(p, p2); } p.setAttribute('d', d); p2.setAttribute('d', d); }
function layout() {
  const see = (showH || imgEdit) && !playing; handles.style.display = lines.style.display = see ? '' : 'none'; if (!see) return;
  const w = wanted().map(near), keys = new Set(w.map(o => o.k));
  for (const [k, n] of pool) if (!keys.has(k)) { n.remove(); pool.delete(k); }
  for (const o of w) {
    let n = pool.get(o.k);
    if (!n) { n = el('button', { class: o.cls }, el('i')); n.dataset.k = o.k; pool.set(o.k, n); handles.append(n); }
    if (n.className !== o.cls) n.className = o.cls;
    n.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px)`; if (o.c) n.style.setProperty('--c', o.c);
    if (n.title !== o.l) { n.title = o.l; n.setAttribute('aria-label', o.l); }
  }
  let d = '';
  if (imgEdit) d = 'M' + imgCorners().p.map(p => p.join(' ')).join('L') + 'Z';
  else if (isMesh()) { // fili della griglia, curvi come la sfumatura
    const P = D.mesh.map(p => toScr(p.x, p.y)), c = D.mc, line = a => a.map((p, i) => { if (!i) return `M${p[0]} ${p[1]}`; const q = a[i - 1], b = a[i - 2] || q, n = a[i + 1] || p; return `C${q[0] + (p[0] - b[0]) / 6} ${q[1] + (p[1] - b[1]) / 6} ${p[0] - (n[0] - q[0]) / 6} ${p[1] - (n[1] - q[1]) / 6} ${p[0]} ${p[1]}`; }).join('');
    for (let r = 0; r < D.mr; r++) d += line(P.slice(r * c, r * c + c)); for (let k = 0; k < c; k++) d += line(P.filter((_, i) => i % c === k));
  } else if (!axisType()) { const p = D.points[sel]; if (p) { const [x, y] = toScr(p.x, p.y), u = unit(), rx = p.rx * u, ry = p.ry * u, a = p.a * Math.PI / 180, c = Math.cos(a) * rx, s = Math.sin(a) * rx; d = `M${x - c} ${y - s}A${rx} ${ry} ${p.a} 1 0 ${x + c} ${y + s}A${rx} ${ry} ${p.a} 1 0 ${x - c} ${y - s}`; } }
  else {
    const f = axisFrame(); d = `M${f.ax} ${f.ay}L${f.bx} ${f.by}`;
    if (D.type === 'conico') D.stops.forEach(s => { const [x, y] = stopPos(s, f), r = Math.hypot(x - f.ax, y - f.ay); d += `M${f.ax + (x - f.ax) * (r - 22) / r} ${f.ay + (y - f.ay) * (r - 22) / r}L${x} ${y}`; });
    else if (onAxis()) D.stops.forEach(s => { const [x, y] = stopPos(s, f); d += `M${x + f.uy * 26} ${y - f.ux * 26}L${x} ${y}`; });
  }
  path(d || 'M0 0', 0);
}
function moveHandle(k, sx, sy, e, st) {
  const [x, y] = toUv(sx, sy), i = +k.slice(1);
  if (k[0] === 'c') { const c = imgCorners(), r = Math.hypot(sx - c.cx, sy - c.cy) / view.s, R = Math.hypot(D.img.w, D.img.h) / 2; D.img.zoom = +clamp(r / R / c.b.base * 100, ...LIM['img.zoom']).toFixed(1); if (D.img.fit === 'riempi') D.img.zoom = Math.max(100, D.img.zoom); setImgPos(c.b.x, c.b.y); return; }
  if (k === 'L') { D.fx.liquid.x = clamp(x, ...LIM['fx.liquid.x']); D.fx.liquid.y = clamp(y, ...LIM['fx.liquid.y']); return; }
  if (k === 'rx' || k === 'ry') {
    const p = D.points[sel], [px, py] = toScr(p.x, p.y), u = unit();
    if (k === 'rx') { const r = p.rx; p.rx = clamp(Math.hypot(sx - px, sy - py) / u, .02, 3); p.a = Math.atan2(sy - py, sx - px) * 180 / Math.PI; if (e.shiftKey) p.ry = clamp(p.ry * p.rx / r, .02, 3); }
    else { const a = p.a * Math.PI / 180; p.ry = clamp(Math.abs(-(sx - px) * Math.sin(a) + (sy - py) * Math.cos(a)) / u, .02, 3); if (e.shiftKey) p.rx = p.ry; }
  } else if (k[0] === 'p') {
    const p = list()[i]; let nx = clamp(x, -1.5, 2.5), ny = clamp(y, -1.5, 2.5);
    if (e.shiftKey && st) { if (Math.abs((nx - st.x) * D.w) > Math.abs((ny - st.y) * D.h)) ny = st.y; else nx = st.x; } p.x = nx; p.y = ny;
  } else if (k === 'A') { D.axis.ax = x; D.axis.ay = y; if (D.type !== 'lineare' && !e.altKey && st) { D.axis.bx = st.bx + x - st.ax; D.axis.by = st.by + y - st.ay; } }
  else if (k === 'B') {
    let bx = sx, by = sy; if (e.shiftKey) { const f = axisFrame(), L = Math.hypot(sx - f.ax, sy - f.ay), a = Math.round(Math.atan2(sy - f.ay, sx - f.ax) / (Math.PI / 12)) * Math.PI / 12; bx = f.ax + Math.cos(a) * L; by = f.ay + Math.sin(a) * L; }
    [D.axis.bx, D.axis.by] = toUv(bx, by);
  } else if (k[0] === 's') D.stops[i].p = stopAt(sx, sy);
}
function stopAt(sx, sy) {
  const f = axisFrame(), r = Math.max(1, D.rep);
  if (D.type === 'conico') { let a = (Math.atan2(sy - f.ay, sx - f.ax) - f.an) / (Math.PI * 2) + twistAt(f, Math.max(f.L, 40) + 30); a -= Math.floor(a); return clamp(a * r * (D.mirror ? 2 : 1), 0, 1); }
  const k = focusOf(); return clamp((((sx - f.ax) * f.ux + (sy - f.ay) * f.uy) / f.L + k) / (1 + k) * r, 0, 1);
}
const stXY = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

/* Le maniglie si prendono anche mancandole di poco, e il vetro si afferra da tutta la sua superficie. */
function grabAt(sx, sy, touch) {
  if (playing || !(showH || imgEdit)) return null; let k = null, best = touch ? 30 : 20;
  for (const o of wanted().map(near)) { const d = Math.hypot(sx - o.x, sy - o.y); if (d <= best) { best = d; k = o.k; } }
  return k || (!imgEdit && overGlass(sx, sy) ? 'L' : null);
}
function overGlass(sx, sy) {
  const q = D.fx.liquid; if (!q.on || ['bordo', 'griglia'].includes(q.kind)) return false;
  const [cx, cy] = toScr(q.x, q.y), a = q.ang * Math.PI / 180, x = sx - cx, y = sy - cy, u = Math.abs(x * Math.cos(a) + y * Math.sin(a)), v = Math.abs(-x * Math.sin(a) + y * Math.cos(a)), R = q.size / 1440 * unit(), cap = q.kind === 'capsula', hy = cap ? R / 2 : R, hx = (cap ? R * 1.3 : R) * q.asp / 100, n = q.kind === 'gocce' ? 0 : (q.num - 1) * (1 + q.gap / 100);
  if (q.num === 1 && ['lente', 'anello', 'gocce'].includes(q.kind)) return Math.hypot(u / hx, v / hy) <= 1;
  return u <= hx * (cap ? 1 : 1 + n) && v <= hy * (cap ? 1 + n : 1);
}
function dragHandle(k, e) {
  const [sx, sy] = stXY(e), id = e.pointerId;
  if (e.altKey && !isMesh() && 'ps'.includes(k[0]) && list().length < MAXC) { const src = list()[+k.slice(1)]; list().push({ ...src }); k = k[0] + (list().length - 1); }
  const isC = 'ps'.includes(k[0]); if (isC) select(+k.slice(1)); else if (k === 'L') select(-1);
  const st = k[0] === 'p' ? { ...list()[+k.slice(1)] } : { ...D.axis }, raw = wanted().find(w => w.k === k), o = k === 'L' ? raw : near(raw), ox = sx - o.x, oy = sy - o.y; let moved = false;
  closePop(); pool.get(k)?.focus({ preventScroll: true });
  const mv = ev => { if (ev.pointerId !== id) return; if (ev.pointerType === 'mouse' && !ev.buttons) return up(ev); const [x, y] = stXY(ev); if (!moved && Math.hypot(x - sx, y - sy) < 3) return; moved = true; moveHandle(k, x - ox, y - oy, ev, st); touch(); };
  const up = ev => {
    if (ev.pointerId !== id) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); stage.classList.remove('hold');
    if (moved) commit(); else if (isC) { layout(); const n = pool.get(k); if (n) pickFor(sel, n); } if (list().length !== lenShown) build();
  };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); stage.classList.add('hold');
  try { stage.setPointerCapture(id); } catch (err) { /* il dito si è già alzato */ }
}
handles.addEventListener('keydown', e => {
  const n = e.target.closest('.h'); if (!n) return; const k = n.dataset.k, isC = 'ps'.includes(k[0]);
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (dir) { e.preventDefault(); if (isC) select(+k.slice(1)); const o = wanted().find(w => w.k === k), s = e.shiftKey ? 24 : 3; moveHandle(k, o.x + dir[0] * s, o.y + dir[1] * s, {}, k[0] === 'p' ? null : { ...D.axis }); touch(); commitSoon(); }
  else if (e.key === 'Enter' && isC) { e.preventDefault(); select(+k.slice(1)); pickFor(sel, n); }
});
stage.addEventListener('dblclick', e => {
  if (imgEdit || e.target.closest('#dock,.h')) return; const [sx, sy] = stXY(e); if (!grabAt(sx, sy)) addAt(sx, sy);
});
function sample(x, y) { const b = engine.tile(D, Math.floor(clamp(x, 0, .999) * D.w), Math.floor(clamp(y, 0, .999) * D.h), 1, 1, 1, { bare: true }); return Color.rgb2hex([b[0] / 255, b[1] / 255, b[2] / 255]); }
function addAt(sx, sy) {
  if (isMesh()) return toast(tr('Nella mesh i colori sono i nodi: cambia Colonne e Righe'));
  if (list().length >= MAXC) return toast(tr('Massimo {0} colori', MAXC));
  if (!axisType()) { const [x, y] = toUv(sx, sy); D.points.push({ x: clamp(x, -.5, 1.5), y: clamp(y, -.5, 1.5), c: sample(x, y), rx: .28, ry: .28, a: 0 }); }
  else D.stops.push(newStop(onAxis() ? stopAt(sx, sy) : .5));
  sel = list().length - 1; commit(); build(); dirty(); requestAnimationFrame(() => { layout(); const n = pool.get((axisType() ? 's' : 'p') + sel); if (n) pickFor(sel, n); });
}
function rampHex(p) { const r = buildRamp(D.stops, D.space, D.soft / 100), i = Math.round(p * 1023) * 4; return Color.lab2hex([r[i], r[i + 1], r[i + 2]]); }
const newStop = p => ({ p, c: rampHex(p), m: .5 });
function removeAt(i) { if (isMesh()) return toast(tr('Nella mesh i colori sono i nodi: cambia Colonne e Righe')); const l = list(); if (l.length <= (axisType() ? 2 : 1)) return toast(axisType() ? tr('Servono almeno due colori') : tr('Serve almeno un punto')); l.splice(i, 1); sel = -1; closePop(); commit(); build(); dirty(); }
function select(i) { if (sel === i) return; const had = sel; sel = i; if (tab === 'gradiente' && (D.type === 'punti' && (had < 0) !== (i < 0))) build(); binds.forEach(f => f()); dirty(); }

/* ---------- zoom e spostamento ---------- */
let space = false, spaceAt = 0; const setSpace = v => { space = v; spaceAt = performance.now(); stage.classList.toggle('pan', v); };
const ptrs = new Map(); let pinch = null;
function zoomAt(f, cx, cy) { const s = clamp(view.s * f, .02, 16 / devicePixelRatio); f = s / view.s; view.x = cx - (cx - view.x) * f; view.y = cy - (cy - view.y) * f; view.s = s; view.fit = false; dirty(); }
stage.addEventListener('wheel', e => { if (e.target.closest('#dock')) return; e.preventDefault(); const [x, y] = stXY(e); if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .008)), x, y); else { view.x -= e.deltaX; view.y -= e.deltaY; view.fit = false; dirty(); } }, { passive: false });
stage.addEventListener('pointerdown', e => {
  if (e.target.closest('#dock')) return;
  if (e.isPrimary) { ptrs.clear(); pinch = null; stage.classList.remove('quiet', 'panning'); if (space && performance.now() - spaceAt > 1200) setSpace(false); } // un tocco nuovo riparte sempre da zero
  if (!space && !e.button && !ptrs.size) { const k = e.target.closest('.h')?.dataset.k || grabAt(...stXY(e), e.pointerType !== 'mouse'); if (k) { e.preventDefault(); dragHandle(k, e); return; } }
  ptrs.set(e.pointerId, stXY(e));
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  const pan = space || e.button === 1; if (pan) { e.preventDefault(); stage.classList.add('panning'); }
  const grab = imgEdit && !pan && !e.button && imgBox(D); let went = false;
  if (!pan && !e.button) { closePop(); select(-1); }
  try { stage.setPointerCapture(e.pointerId); } catch (err) { /* il dito si è già alzato */ } let last = stXY(e);
  const mv = ev => {
    if (ev.pointerId !== e.pointerId) return; if (ev.pointerType === 'mouse' && !ev.buttons) return up(ev);
    const p = stXY(ev); const was = ptrs.get(ev.pointerId); if (!was) return; ptrs.set(ev.pointerId, p);
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); view.x += (p[0] - was[0]) / 2; view.y += (p[1] - was[1]) / 2; zoomAt(d / (pinch || d), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; }
    else if (grab) { const f = stXY(e); setImgPos(grab.x + (p[0] - f[0]) / view.s, grab.y + (p[1] - f[1]) / view.s); went = true; touch(); }
    else if (pan) { view.x += p[0] - last[0]; view.y += p[1] - last[1]; view.fit = false; dirty(); } last = p;
  };
  const up = ev => { if (ev.pointerId !== e.pointerId) return; ptrs.delete(e.pointerId); pinch = null; if (went) commit(); stage.classList.remove('panning'); stage.removeEventListener('pointermove', mv); stage.removeEventListener('pointerup', up); stage.removeEventListener('pointercancel', up); };
  stage.addEventListener('pointermove', mv); stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
});
const zoomFit = () => { view.fit = true; dirty(); }, zoom100 = () => { const W = stage.clientWidth / 2, H = stage.clientHeight / 2; zoomAt(1 / devicePixelRatio / view.s, W, H); view.x = Math.round(view.x * devicePixelRatio) / devicePixelRatio; view.y = Math.round(view.y * devicePixelRatio) / devicePixelRatio; };

/* ---------- cronologia ---------- */
let comT;
function commit() {
  clearTimeout(comT); const j = JSON.stringify({ ...D, anim: { ...D.anim, on: false } }); if (hist[hi] === j) return; // riprodurre o fermare non è un passo da annullare
  hist = hist.slice(0, hi + 1); hist.push(j); if (hist.length > 120) hist.shift(); hi = hist.length - 1; undoState(); mem.set('draft', D); saveState();
}
const commitSoon = () => { clearTimeout(comT); comT = setTimeout(commit, 400); };
function undoState() { $('undo').disabled = hi <= 0; $('redo').disabled = hi >= hist.length - 1; }
function go(d) { clearTimeout(comT); commit(); const n = hi + d; if (n < 0 || n >= hist.length) return; hi = n; D = JSON.parse(hist[hi]); D.anim.on = playing; sel = Math.min(sel, list().length - 1); closePop(); mem.set('draft', D); undoState(); if (!D.img.id) setImgEdit(false); needImg(); saveState(); build(); dirty(); }
function load(doc, keepSize, id = null) { stash(); fxOpen.clear(); setImgEdit(false); for (const k in axMem) delete axMem[k]; for (const k in warpMem) delete warpMem[k]; const s = keepSize && { w: D.w, h: D.h, dpi: D.dpi }; D = { ...normalize(doc), ...s }; sel = -1; closePop(); if (!keepSize) view.fit = true; curId = id; mem.set('cur', id); baseJ = Lib.strip(D); needImg(); syncPlay(); commit(); saveState(); build(); dirty(); }

/* ---------- finestrelle ---------- */
let popClose = null, popAt = null;
function openPop(at, node, onclose, side) {
  closePop(); const p = $('pop'); p.replaceChildren(node); p.hidden = false; popClose = onclose; popAt = at;
  const r = at.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight; let x, y;
  if (side) { x = r.right + 14; if (x + w > innerWidth - 12) x = r.left - w - 14; y = r.top + r.height / 2 - 60; if (x < 12) { x = r.left; y = r.bottom + 10; } }
  else { x = r.right - w; y = r.bottom + 6; if (y + h > innerHeight - 12 && r.top - h - 6 > 12) y = r.top - h - 6; }
  p.style.left = clamp(x, 12, Math.max(12, innerWidth - w - 12)) + 'px'; p.style.top = clamp(y, 12, Math.max(12, innerHeight - h - 12)) + 'px';
  at.setAttribute?.('aria-expanded', 'true');
}
function closePop() { const p = $('pop'); if (p.hidden) return; p.hidden = true; p.replaceChildren(); popAt?.setAttribute?.('aria-expanded', 'false'); const f = popClose; popClose = popAt = null; f?.(); }
addEventListener('pointerdown', e => { if (!$('pop').hidden && !e.target.closest('#pop') && !(popAt && popAt.contains?.(e.target))) closePop(); }, true);
const toggle = (btn, make) => () => popAt === btn ? closePop() : openPop(btn, make());

/* selettore colore */
const rgb2hsv = ([r, g, b]) => { const M = Math.max(r, g, b), d = M - Math.min(r, g, b); let h = 0; if (d) h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, M ? d / M : 0, M]; };
const hsv2rgb = ([h, s, v]) => { const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; };
const parseHex = t => { t = t.trim().replace(/^#/, ''); if (/^[0-9a-f]{3}$/i.test(t)) t = [...t].map(c => c + c).join(''); return /^[0-9a-f]{6}$/i.test(t) ? '#' + t.toLowerCase() : null; };
function docColors() { return [...new Set([...list().map(c => c.c), ...(D.type === 'punti' ? [D.bg] : [])])].slice(0, 18); }
function picker(at, get, set, side = true) {
  let hsv = rgb2hsv(Color.hex2rgb(get()));
  const dot = el('i'), hd = el('i'), sv = el('div', { class: 'sv', role: 'slider', tabIndex: 0, 'aria-label': tr('Saturazione e luminosità, frecce per regolare') }, dot), hu = el('div', { class: 'hu', role: 'slider', tabIndex: 0, 'aria-label': tr('Tinta') }, hd);
  const chip = el('span', { class: 'chip' }), hex = el('input', { class: 'inp', 'aria-label': tr('Codice HEX'), maxLength: 7, spellcheck: false });
  const paint = () => { const h = Color.rgb2hex(hsv2rgb(hsv)); sv.style.setProperty('--hue', hsv[0]); dot.style.left = hsv[1] * 100 + '%'; dot.style.top = (1 - hsv[2]) * 100 + '%'; hd.style.left = hsv[0] / 360 * 100 + '%'; chip.style.setProperty('--c', h); if (document.activeElement !== hex) hex.value = h.toUpperCase(); };
  const put = (soon) => { set(Color.rgb2hex(hsv2rgb(hsv))); paint(); touch(); soon && commitSoon(); };
  const use = h => { const n = rgb2hsv(Color.hex2rgb(h)); if (!n[1]) n[0] = hsv[0]; hsv = n; put(true); };
  const drag = (n, f) => n.addEventListener('pointerdown', e => { e.preventDefault(); n.focus(); n.setPointerCapture(e.pointerId); const m = ev => { const r = n.getBoundingClientRect(); f(clamp((ev.clientX - r.left) / r.width, 0, 1), clamp((ev.clientY - r.top) / r.height, 0, 1)); put(); }; m(e); n.onpointermove = m; n.onpointerup = n.onpointercancel = () => { n.onpointermove = null; commit(); }; });
  drag(sv, (x, y) => { hsv[1] = x; hsv[2] = 1 - y; }); drag(hu, x => { hsv[0] = Math.min(x * 360, 359.9); });
  const keys = (n, f) => n.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); f(d, e.shiftKey ? 10 : 1); put(true); } });
  keys(sv, (d, k) => { hsv[1] = clamp(hsv[1] + d[0] * .01 * k, 0, 1); hsv[2] = clamp(hsv[2] + d[1] * .01 * k, 0, 1); }); keys(hu, (d, k) => { hsv[0] = clamp(hsv[0] + (d[0] + d[1]) * k, 0, 359.9); });
  hex.addEventListener('input', () => { const h = parseHex(hex.value); if (h) use(h); }); hex.addEventListener('blur', paint);
  const row = el('div', { class: 'cpr' }, chip, hex, window.EyeDropper && el('button', { class: 'ic', title: tr('Preleva dallo schermo'), 'aria-label': tr('Preleva dallo schermo'), onclick: async () => { try { use((await new EyeDropper().open()).sRGBHex.slice(0, 7)); } catch (e) { if (e.name !== 'AbortError') toast(tr('Il contagocce non è disponibile qui')); } } }, svg('m10 5 3 3M11 7l-6.5 6.5-1 1.5M8.5 9.5l-5 5M9 6.5 11.500 4a1.800 1.800 0 0 1 2.500 2.500L11.500 9')));
  const sws = el('div', { class: 'sws' }, docColors().map(c => el('button', { class: 'chip', style: '--c:' + c, title: c.toUpperCase(), 'aria-label': tr('Usa {0}', c), onclick: () => use(c) })));
  openPop(at, el('div', {}, sv, hu, row, sws), commit, side); paint();
}
const pickFor = (i, at) => picker(at, () => list()[i].c, h => { if (list()[i]) list()[i].c = h; });

/* ---------- comandi del pannello ---------- */
let binds = [], lenShown = 0;
const getP = p => p.split('.').reduce((o, k) => o[k], D), setP = (p, v) => { const a = p.split('.'), k = a.pop(); a.reduce((o, x) => o[x], D)[k] = v; };
const defP = p => p.split('.').reduce((o, k) => o[k], DOC0);
let ready, uid = 0, catalog = null; // catalog: quando c'è, i comandi del pannello vi annotano nome e limiti (vedi describe)
/* o: {step, dec, unit, get, set, min, max, def, dep, shows} */
function slider(label, path, o = {}) {
  const [min, max] = o.min !== undefined ? [o.min, o.max] : LIM[path], _ = path && catalog?.push({ path, label, min, max, unit: (o.unit || '').trim() }), step = o.step ?? 1, dec = o.dec ?? (step < 1 ? 1 : 0), def = o.def ?? defP(path);
  const get = o.get || (() => getP(path)), set = o.set || (v => setP(path, v)), id = 'c' + ++uid, bi = min < 0;
  const r = el('input', { type: 'range', id, min, max, step }), v = el('input', { class: 'val', 'aria-label': tr('{0}, valore', label), inputMode: 'decimal' }), lb = el('label', { htmlFor: id, title: tr('{0}: trascina per regolare, doppio clic per azzerare', label) }, label);
  const row = el('div', { class: 'sl' }, lb, r, v);
  const upd = () => {
    const x = get(); r.value = x; if (document.activeElement !== v) v.value = num(x, dec) + (o.unit || '');
    const t = (x - min) / (max - min) * 100, z = bi ? -min / (max - min) * 100 : 0; r.style.setProperty('--f', Math.min(t, z) + '%'); r.style.setProperty('--t', Math.max(t, z) + '%');
    if (o.dep) { const ok = o.dep(); row.style.opacity = ok ? '' : .4; }
  };
  const put = x => { x = clamp(Math.round(x / step) * step, min, max); if (x === get()) return; set(+x.toFixed(4)); touch(); };
  const quiet = on => !o.shows && stage.classList.toggle('quiet', on);
  r.addEventListener('input', () => put(+r.value)); r.addEventListener('change', commit);
  r.addEventListener('pointerdown', () => quiet(true)); for (const n of ['pointerup', 'pointercancel', 'blur']) r.addEventListener(n, () => quiet(false));
  const reset = () => { put(def); commit(); }; r.addEventListener('dblclick', reset); lb.addEventListener('dblclick', reset);
  lb.addEventListener('pointerdown', e => {
    e.preventDefault(); let x0 = e.clientX, acc = get(); lb.setPointerCapture(e.pointerId); quiet(true);
    lb.onpointermove = ev => { acc = clamp(acc + (ev.clientX - x0) * (max - min) / 240 * (ev.shiftKey ? .1 : 1), min, max); x0 = ev.clientX; put(acc); };
    lb.onpointerup = lb.onpointercancel = () => { lb.onpointermove = null; quiet(false); commit(); };
  });
  v.addEventListener('focus', () => { v.value = num(get(), dec); v.select(); });
  const read = () => { const x = parseFloat(v.value.replace(',', '.')); if (Number.isFinite(x)) put(x); };
  v.addEventListener('keydown', e => { if (e.key === 'Enter') v.blur(); else if (e.key === 'Escape') { v.value = num(get(), dec); v.blur(); } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); read(); put(get() + (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1)); v.value = num(get(), dec); commitSoon(); } });
  v.addEventListener('blur', () => { read(); commit(); upd(); });
  binds.push(upd); upd(); return row;
}
function seg(label, opts, get, set) {
  const bs = opts.map(([v, t, tip]) => el('button', { role: 'radio', title: tip || '', onclick: () => { set(v); } }, t));
  const upd = () => bs.forEach((b, i) => b.setAttribute('aria-checked', opts[i][0] === get())); binds.push(upd); upd();
  return el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label }, bs);
}
const segP = (label, path, opts) => (catalog?.push({ path, label, opts: Object.fromEntries(opts) }), 0) || seg(label, opts, () => getP(path), v => { setP(path, v); if (path === 'img.fit') { D.img.zoom = 100; D.img.x = D.img.y = 0; } touch(); commit(); if (/kind|radial|img\.fit/.test(path)) build(); });
function sw(label, get, set) { const b = el('button', { class: 'sw', role: 'switch', 'aria-label': label, onclick: e => { e.stopPropagation(); set(!get()); } }); const u = () => b.setAttribute('aria-checked', get()); binds.push(u); u(); return b; }
const swRow = (label, path) => (catalog?.push({ path, label, bool: true }), 0) || el('div', { class: 'row' }, el('span', {}, label), sw(label, () => getP(path), v => { setP(path, v); touch(); commit(); build(); }));
function chipBtn(label, get, set) { const b = el('button', { class: 'chip', title: label, 'aria-label': label, 'aria-haspopup': 'true', onclick: () => popAt === b ? closePop() : picker(b, get, set, false) }); const u = () => b.style.setProperty('--c', get()); binds.push(u); u(); return b; }
function hexIn(label, get, set) { const n = el('input', { class: 'hex', 'aria-label': label, maxLength: 7, spellcheck: false }); const u = () => { if (document.activeElement !== n) n.value = get(); }; n.addEventListener('input', () => { const h = parseHex(n.value); if (h) { set(h); touch(); } }); n.addEventListener('blur', () => { commit(); u(); }); n.addEventListener('keydown', e => e.key === 'Enter' && n.blur()); binds.push(u); u(); return n; }
const colRow = (label, path) => (catalog?.push({ path, label, color: true }), 0) || el('div', { class: 'row' }, el('span', {}, label), chipBtn(label, () => getP(path), h => setP(path, h)), hexIn(tr('Codice HEX: {0}', label), () => getP(path), h => setP(path, h)));
const btn = (t, f, tip) => el('button', { class: 'btn', onclick: f, title: tip || '' }, t);
const sec = (title, ...k) => el('section', {}, title && el('h2', {}, ...[title].flat()), ...k);

/* ---------- miniature ---------- */
const queue = []; let qOn = false;
function enqueue(f) { queue.push(f); if (!qOn) { qOn = true; const run = () => { const t = performance.now(); while (queue.length && performance.now() - t < 12) queue.shift()(); if (queue.length) setTimeout(run, 8); else qOn = false; }; setTimeout(run); } }
const cache = new Map();
function thumbEl(doc, key, w = 268, h = 168) {
  const c = el('canvas', { width: w, height: h }); const hit = cache.get(key);
  if (hit) c.getContext('2d').drawImage(hit, 0, 0); else enqueue(async () => { if (!c.isConnected) return; if (doc.img.id && !await loadImg(doc.img.id, true)) key = 'x' + key; if (!c.isConnected) return; engine.thumb(doc, c, w, h); const k = el('canvas', { width: w, height: h }); k.getContext('2d').drawImage(c, 0, 0); cache.set(key, k); if (cache.size > 420) cache.delete(cache.keys().next().value); });
  return c;
}
let typeTiles = [], mixTiles = [];
function refreshTypeTiles() { if (tab !== 'gradiente' || arch) return; for (const t of mixTiles) enqueue(() => t.c.isConnected && engine.thumb({ ...D, img: { ...D.img, mix: t.k } }, t.c, 176, 112, { bare: true })); for (const t of typeTiles) enqueue(() => t.c.isConnected && engine.thumb(t.k === D.type ? D : convert(D, t.k), t.c, 176, 112, { bare: true })); }

/* ---------- cambio di tipo: la palette resta, cambia la geometria ---------- */
const AX = { lineare: ax(.2, .1, .8, .9), radiale: ax(.5, .5, .5, -.1), conico: ax(.5, .5, .75, .5), seta: ax(.2, .8, .95, .2), velo: ax(.5, 1.1, .5, -.2), nastri: ax(.12, .02, .62, 1), sfera: ax(.5, .52, .72, .2), alone: ax(.5, .5, .5, .08), liquido: ax(.2, .2, .9, .8), filamenti: ax(.2, .2, .9, .8), isole: ax(.2, .2, .9, .8), barre: ax(.5, 1, .5, 0), nuvole: ax(.5, 0, .5, 1), aurora: ax(.5, .85, .5, .05), acquerello: ax(.1, .1, .9, .9), forme: ax(.5, .5, .75, .3), tubi: ax(.5, .5, .85, .5), acqua: ax(.5, .35, .5, 1), paesaggio: ax(.5, 0, .5, 1), marmo: ax(.45, .5, .85, .5), cellule: ax(.4, .5, .8, .4), cosmo: ax(.5, .5, .9, .4), rilievo: ax(.2, .2, .8, .8), campo: ax(.5, .5, .85, .4), conchiglia: ax(.5, .5, .85, .6) }, axMem = {}, warpMem = {};
const RIGID = ['sfera', 'alone', 'barre', 'nastri', 'liquido', 'filamenti', 'isole', 'nuvole', 'aurora', 'acquerello', 'forme', 'tubi', 'acqua', 'paesaggio', 'marmo', 'cellule', 'cosmo', 'rilievo', 'campo', 'conchiglia']; // forme che nascono senza deformazione
const lum = c => Color.hex2lab(c)[0], byLum = (a, b) => lum(a) - lum(b);
const LIGHT0 = ['velo', 'alone']; // in questi tipi la rampa parte dalla luce
const fam = t => t === 'punti' || t === 'rete' ? t : 'asse';
const colsOf = (d, f) => [...new Set(f === 'punti' ? [...d.points.map(p => p.c), ...(d.bgAmt > 10 ? [d.bg] : [])] : f === 'rete' ? d.mesh.map(p => p.c) : d.stops.map(s => s.c))];
function reduce(c, n) { // tiene i colori più diversi fra loro
  if (c.length <= n) return c; const L = c.map(Color.hex2lab), k = [L.reduce((b, x, i) => x[0] < L[b][0] ? i : b, 0)];
  while (k.length < n) { let bi = 0, bd = -1; L.forEach((x, i) => { const d = Math.min(...k.map(j => (x[0] - L[j][0]) ** 2 + 4 * (x[1] - L[j][1]) ** 2 + 4 * (x[2] - L[j][2]) ** 2)); if (d > bd) { bd = d; bi = i; } }); k.push(bi); }
  return k.map(i => c[i]);
}
function convert(d, type) {
  const o = clone(d); o.type = type; if (d.type === type) return o;
  const from = fam(d.type), to = fam(type);
  if (from !== to) {
    const src = colsOf(d, from), tgt = colsOf(d, to);
    if (!(tgt.every(c => src.includes(c)) && src.every(c => tgt.includes(c)))) {
      if (to === 'asse') { const c = reduce(src, 7).sort(byLum); if (c.length < 2) c.push('#f2f2f2'); o.stops = c.map((c, i, a) => ({ p: +(i / (a.length - 1)).toFixed(3), c, m: .5 })); }
      else if (to === 'punti') {
        const c = reduce(src, 8), n = c.length; o.bg = [...c].sort(byLum)[0]; o.bgAmt = 30;
        o.points = c.map((c, i) => ({ x: +(.5 + .42 * Math.cos(i * 2.4 + .6) * Math.sqrt((i + .6) / n)).toFixed(3), y: +(.5 + .44 * Math.sin(i * 2.4 + .6) * Math.sqrt((i + .6) / n)).toFixed(3), c, rx: .32, ry: .32, a: 0 }));
      } else o.mesh = meshFrom(d, src, o.mc, o.mr);
    }
  }
  if (warpMem[type]) [o.warp, o.swirl] = warpMem[type]; else if (RIGID.includes(type)) o.warp = o.swirl = 0;
  if (to === 'asse') {
    if (LIGHT0.includes(type) !== LIGHT0.includes(d.type) || from !== 'asse') { const st = [...o.stops].sort((a, b) => a.p - b.p), up = lum(st[0].c) < lum(st[st.length - 1].c); if (up === LIGHT0.includes(type)) o.stops = st.map(s => ({ ...s, p: 1 - s.p })).reverse(); }
    o.axis = clone(axMem[type] || AX[type]); o.rep = 1; o.mirror = type === 'conico' && o.stops[0].c !== o.stops[o.stops.length - 1].c;
    if (!['isole', 'lineare', 'radiale', 'conico', 'barre'].includes(type)) o.steps = 0;
  }
  return o;
}
// nodi della mesh a partire dai colori presenti: dai punti si prende il più vicino, dalle rampe una diagonale
function meshFrom(d, src, c, r) {
  const sorted = [...src].sort(byLum), n = sorted.length;
  const g = gridMesh(c, r, (x, y, k) => d.type === 'punti' ? d.points.reduce((b, p) => { const q = (p.x - x) ** 2 + (p.y - y) ** 2; return q < b[0] ? [q, p.c] : b; }, [9, src[0]])[1] : sorted[Math.min(n - 1, Math.floor((((x * .55 + y * .45) * 1.05 + ((k * 7) % 5 - 2) * .06 + 1) % 1.0001) * n))]);
  g.forEach((p, k) => { const i = k % c, j = Math.floor(k / c); if (i && i < c - 1) p.x = +(p.x + ((k * 5) % 3 - 1) * .07).toFixed(3); if (j && j < r - 1) p.y = +(p.y + ((k * 7) % 3 - 1) * .1).toFixed(3); }); return g;
}
// cambia il numero di nodi leggendo i colori dalla mesh attuale
function resizeMesh(c, r) { const m = gridMesh(c, r, (x, y) => { const i = x * (D.mc - 1), j = y * (D.mr - 1), a = Math.min(D.mc - 2, Math.floor(i)), b = Math.min(D.mr - 2, Math.floor(j)), u = i - a, v = j - b, q = (x, y) => D.mesh[y * D.mc + x], L = [q(a, b), q(a + 1, b), q(a, b + 1), q(a + 1, b + 1)], w = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]; const lab = [0, 0, 0]; let X = 0, Y = 0; L.forEach((p, k) => { Color.hex2lab(p.c).forEach((z, n) => lab[n] += z * w[k]); X += p.x * w[k]; Y += p.y * w[k]; }); return { c: Color.lab2hex(lab), x: X, y: Y }; }); D.mesh = m.map(p => ({ x: +p.c.x.toFixed(4), y: +p.c.y.toFixed(4), c: p.c.c })); D.mc = c; D.mr = r; sel = -1; }
function setType(t) { if (t === D.type) return; warpMem[D.type] = [D.warp, D.swirl]; if (axisType()) axMem[D.type] = clone(D.axis); D = convert(D, t); sel = -1; commit(); build(); dirty(); }

/* ---------- colori ---------- */
// effetti a due colori: lì il colore visibile è l'inchiostro, non la rampa
const duo = d => { const { half: h, dither: t, glyph: g } = d.fx; return h.on && h.mono && !['reticolo', 'cmyk'].includes(h.kind) ? [h, 'ink', 'pap'] : t.on && t.mono ? [t, 'ink', 'pap'] : g.on && g.mono ? [g, 'ink', 'bg'] : null; };
const mixHex = (a, b, k) => Color.rgb2hex([0, 1, 2].map(i => { const v = h => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16) / 255; return v(a) + (v(b) - v(a)) * k; }));
function applyColors(cols, pos) {
  const du = duo(D); if (du) { const l = [...cols].sort(byLum), up = lum(du[0][du[1]]) <= lum(du[0][du[2]]); du[0][du[1]] = up ? l[0] : l[l.length - 1]; du[0][du[2]] = up ? l[l.length - 1] : l[0]; }
  if (D.type === 'punti') {
    if (pos) D.points = cols.map((c, i) => ({ x: pos[i][0], y: pos[i][1], c, rx: .34, ry: .34, a: 0 }));
    else D.points.forEach((p, i) => { p.c = cols[(i + 1) % cols.length]; });
    D.bg = cols[0];
  } else if (isMesh()) { const l = [...cols].sort(byLum), o = D.mesh.map((p, i) => i).sort((a, b) => byLum(D.mesh[a].c, D.mesh[b].c)); o.forEach((k, r) => { D.mesh[k].c = l[Math.min(l.length - 1, Math.floor(r / o.length * l.length))]; }); }
  else D.stops = cols.length === D.stops.length ? D.stops.map((s, i) => ({ ...s, c: cols[i] })) : cols.map((c, i) => ({ p: +(i / (cols.length - 1)).toFixed(3), c, m: .5 }));
  sel = -1; commit(); build(); dirty();
}
function shuffleColors() { const l = list(), c = l.map(x => x.c), o = c.join(); if (new Set(c).size > 1) for (let n = 0; n < 9 && c.join() === o; n++) for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(rnd(i + 1)); [c[i], c[j]] = [c[j], c[i]]; } l.forEach((x, i) => x.c = c[i]); touch(); commit(); }
function genPalette() { // rampa in OKLCh: chiaro/scuro ampio, due tinte, croma a campana
  const h = rnd(Math.PI * 2), h2 = h + pick([.5, .9, -.7, 2.6, 3.3]), n = 5, C = rnd(.1, .24), lo = rnd(.08, .2), up = rnd(.9, .97);
  return Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return Color.lch2hex(lo + (up - lo) * t ** .9, C * Math.sin(Math.PI * (.12 + t * .78)) ** 1.1, h + (h2 - h) * t); });
}
async function fromImage(file) {
  try {
    const b = await createImageBitmap(file), k = 56 / Math.max(b.width, b.height), w = Math.max(1, Math.round(b.width * k)), h = Math.max(1, Math.round(b.height * k)), c = el('canvas', { width: w, height: h }), x = c.getContext('2d'); x.drawImage(b, 0, 0, w, h);
    const px = x.getImageData(0, 0, w, h).data, P = []; for (let i = 0; i < w * h; i++) if (px[i * 4 + 3] > 128) P.push([...Color.lin2lab([px[i * 4], px[i * 4 + 1], px[i * 4 + 2]].map(v => Color.dec(v / 255))), (i % w + .5) / w, (Math.floor(i / w) + .5) / h]);
    if (!P.length) throw 0;
    const d2 = (a, c) => (a[0] - c[0]) ** 2 + (a[1] - c[1]) ** 2 * 3 + (a[2] - c[2]) ** 2 * 3 + ((a[3] - c[3]) ** 2 + (a[4] - c[4]) ** 2) * .02;
    const K = [P[0]]; while (K.length < Math.min(6, P.length)) { let best = 0, bi = 0; P.forEach((p, i) => { const d = Math.min(...K.map(c => d2(p, c))); if (d > best) { best = d; bi = i; } }); K.push(P[bi]); }
    let ce = K.map(c => [...c]); for (let n = 0; n < 14; n++) { const s = ce.map(() => [0, 0, 0, 0, 0, 0]); for (const p of P) { let j = 0, bd = 1e9; ce.forEach((c, i) => { const d = d2(p, c); if (d < bd) { bd = d; j = i; } }); p.forEach((v, i) => s[j][i] += v); s[j][5]++; } ce = s.map((v, i) => v[5] ? v.slice(0, 5).map(x => x / v[5]) : ce[i]); }
    ce.sort((a, b) => a[0] - b[0]); applyColors(ce.map(c => Color.lab2hex(c)), ce.map(c => [+c[3].toFixed(3), +c[4].toFixed(3)])); toast(tr('Colori presi da {0}', file.name));
  } catch { toast(tr('Non riesco a leggere questa immagine')); }
}
function palettePop() {
  const paste = el('input', { class: 'inp', placeholder: '#0A2FA8 #3F7CF2 #E9F0FF', 'aria-label': tr('Incolla codici HEX'), spellcheck: false });
  paste.addEventListener('input', () => { const c = (paste.value.match(/#?\b[0-9a-f]{6}\b/gi) || []).map(parseHex).filter(Boolean).slice(0, MAXC); if (c.length > 1) paste.dataset.ok = 1, applyColorsKeep(c); });
  return el('div', {}, el('h3', {}, tr('Incolla i colori del brand')), paste, el('h3', {}, tr('Tavolozze')), PALETTES.map(([n, c]) => el('button', { class: 'pal', onclick: () => applyColorsKeep(c) }, el('span', {}, nome(n)), el('div', {}, c.map(x => el('i', { style: 'background:' + x }))))));
}
function applyColorsKeep(c) { const p = $('pop'), hold = [...p.childNodes], at = popAt; popClose = null; if (D.type === 'punti' && c.length > D.points.length + 1) while (D.points.length < c.length - 1) D.points.push({ x: rnd(.1, .9), y: rnd(.1, .9), c: '#888888', rx: .3, ry: .3, a: 0 }); applyColors(c); if (hold.length && at) p.hidden = false; }

/* ---------- variante ---------- */
const AXFIX = ['nuvole', 'aurora', 'acqua', 'paesaggio']; // scene con un sopra e un sotto: l'asse non si gira a caso
function moveMesh() { const g = gridMesh(D.mc, D.mr, () => 0), c = D.mc, r = D.mr; D.mesh.forEach((m, i) => { const a = i % c, b = Math.floor(i / c), ex = a && a < c - 1, ey = b && b < r - 1; m.x = +(g[i].x + (ex ? rnd(-.42, .42) / (c - 1) : 0)).toFixed(3); m.y = +(g[i].y + (ey ? rnd(-.42, .42) / (r - 1) : 0)).toFixed(3); }); }
function vary() {
  const v = ui.vary;
  if (v.forma) {
    D.seed = Math.floor(rnd(9999)); D.warp = Math.round(rnd(12, 58)); D.wscale = Math.round(rnd(68, 95)); D.stretch = rnd() < .5 ? 0 : Math.round(rnd(15, 65)); D.sang = Math.round(rnd(-90, 90)); D.swirl = rnd() < .25 ? Math.round(rnd(-30, 30)) : 0;
    if (isMesh()) { D.warp = Math.round(rnd(0, 26)); D.swirl = 0; moveMesh(); }
    else if (!axisType()) { const done = []; D.points.forEach(p => { let b, bd = -1; for (let i = 0; i < 12; i++) { const c = [rnd(-.05, 1.05), rnd(-.05, 1.05)], d = Math.min(9, ...done.map(o => Math.hypot(o[0] - c[0], o[1] - c[1]))); if (d > bd) { bd = d; b = c; } } done.push(b); p.x = +b[0].toFixed(3); p.y = +b[1].toFixed(3); p.rx = +rnd(.22, .55).toFixed(3); p.ry = D.stretch ? +(p.rx * rnd(.3, .8)).toFixed(3) : +rnd(.22, .5).toFixed(3); p.a = D.stretch ? D.sang : Math.round(rnd(-90, 90)); }); }
    else {
      const a = rnd(Math.PI * 2), c = Math.cos(a), s = Math.sin(a);
      if (D.type === 'lineare') D.axis = ax(.5 - c * .45, .5 - s * .5, .5 + c * .45, .5 + s * .5); else if (D.type === 'velo' || D.type === 'nastri' || D.type === 'barre') D.axis = ax(.5 - c * .7, .5 - s * .8, .5 + c * .8, .5 + s * .9); else { const x = rnd(.15, .85), y = rnd(.1, .9), r = D.type === 'radiale' ? rnd(.6, 1.2) : .8; D.axis = ax(x, y, x + c * r * .6, y + s * r); }
      D.fold = Math.round(rnd(30, 75)); D.vfreq = +rnd(2, 8).toFixed(1); D.vamp = Math.round(rnd(60, 95)); D.vsharp = Math.round(rnd(10, 75)); D.vconv = rnd() < .4 ? Math.round(rnd(40, 90)) : 0;
      const n = (a, b) => Math.round(rnd(a, b)); Object.assign(D, { ncount: n(3, 12), nwave: n(30, 90), nedge: n(55, 100), nshade: n(25, 75), slat: n(-60, 60), ssoft: n(10, 70), satm: n(20, 90), ssurf: rnd() < .4 ? n(20, 70) : 0, hole: n(0, 85), rays: n(5, 80), rfreq: n(10, 90), asym: rnd() < .5 ? n(30, 90) : 0, fall: n(20, 80), lband: +rnd(1, 3.4).toFixed(1), lrel: n(25, 80), lgloss: n(20, 70), fden: n(20, 80), fglow: n(15, 65), fdet: n(10, 70), iamp: n(35, 80), itilt: n(0, 70), idet: n(10, 80), iline: rnd() < .4 ? n(40, 80) : 0, bn: n(5, 40), boff: n(-70, 70), bshade: n(10, 80), bgap: rnd() < .25 ? n(10, 40) : 0, bprof: pick(ENUM.bprof), rshape: rnd() < .6 ? 'cerchio' : pick(ENUM.rshape), focus: rnd() < .35 ? n(30, 85) : 0, twist: rnd() < .4 ? n(-70, 70) : 0,
        nucov: n(25, 80), nudef: n(20, 80), nudet: n(25, 80), nuwind: n(0, 90), nusize: n(35, 85), aun: n(1, 4), aufold: n(20, 90), auray: n(15, 85), auhigh: n(30, 85), acn: n(2, 6), accov: n(35, 85), acedge: n(20, 80), acbloom: n(10, 80), acpig: n(40, 85), acwet: n(5, 60), acgran: n(10, 70),
        fkind: pick(ENUM.fkind), fstyle: pick(['pieno', 'bordo', 'bordo', 'velo']), fnum: rnd() < .45 ? 1 : n(2, 7), fstep: rnd() < .4 ? 0 : n(-50, 60), frot: rnd() < .4 ? 0 : n(-40, 40), fscale: n(72, 105), fglow: n(15, 60), fblur: rnd() < .25 ? n(15, 50) : 0, fpet: n(4, 12),
        tkind: pick(ENUM.tkind), tn: n(2, 10), tw: n(35, 95), tamp: n(20, 75), tshift: n(0, 80), tbody: n(15, 75), tshade: n(20, 70), wspark: n(25, 85), wsize: n(25, 80), wcol: n(20, 70), wrip: n(15, 75), pkind: pick(ENUM.pkind), pn: n(3, 7), ppeak: n(30, 75), psharp: n(25, 80), phaze: n(30, 80), psun: rnd() < .5 ? n(30, 90) : 0, phor: n(20, 55), bow: rnd() < .3 ? n(-60, 60) : 0,
        msize: n(20, 70), mcomb: n(-60, 70), mflow: n(35, 90), mban: n(4, 13), mdrop: rnd() < .5 ? 0 : n(10, 50), mhole: rnd() < .25 ? n(35, 80) : 0, mvein: n(0, 60), csize: n(30, 75), cedge: n(12, 45), cirr: n(40, 100), cvar: n(10, 70), cmix: n(20, 70), cgrp: n(30, 90), cvol: n(20, 70),
        sdens: n(30, 80), sneb: n(35, 85), sdust: n(20, 80), sdet: n(30, 80), rsize: n(25, 65), rhigh: n(35, 70), rdet: n(35, 70), rero: n(20, 85), rtint: n(-20, 60), lkind: pick(ENUM.lkind), lnum: n(10, 40), lcurv: n(20, 90), lthick: +rnd(.7, 2.4).toFixed(1), lglow: n(20, 90), hnum: n(9, 28), hopen: n(15, 75), hcurv: n(-60, 90), hlight: n(20, 80), hfill: n(20, 70) });
      if (AXFIX.includes(D.type)) D.axis = clone(AX[D.type]); if (D.type === 'forme') D.axis = ax(rnd(.35, .65), rnd(.4, .6), rnd(.6, .9), rnd(.15, .4));
      if (!['seta', 'lineare', 'velo'].includes(D.type)) { D.warp = Math.round(D.warp * (D.type === 'radiale' || D.type === 'conico' ? .7 : .3)); D.swirl = 0; }
      if (D.type === 'isole') D.steps = rnd() < .6 ? n(4, 10) : 0;
    }
  }
  if (v.texture) {
    const f = D.fx = clone(FX0); f.grain.amt = Math.round(rnd(14, 55)); f.grain.size = +rnd(.8, 2).toFixed(1); f.grain.clump = Math.round(rnd(60)); const r = rnd();
    if (r < .35) Object.assign(f.paper, { on: true, kind: pick(ENUM['fx.paper.kind']), amt: Math.round(rnd(25, 60)), scale: Math.round(rnd(80, 160)) }); else if (r < .46) Object.assign(f.half, { on: true, kind: pick(ENUM['fx.half.kind']), cell: Math.round(rnd(6, 14)) }); else if (r < .62) Object.assign(f.glass, { on: true, kind: pick(ENUM['fx.glass.kind']), prof: pick(ENUM['fx.glass.prof']), size: Math.round(rnd(60, 180)), fringe: rnd() < .5 ? Math.round(rnd(20, 70)) : 0, frost: rnd() < .4 ? Math.round(rnd(10, 45)) : 0 }); else if (r < .76) Object.assign(f.pixel, { on: true, kind: pick(ENUM['fx.pixel.kind']), size: Math.round(rnd(18, 90)), gap: rnd() < .5 ? 0 : Math.round(rnd(6, 30)), split: rnd() < .4 ? Math.round(rnd(30, 60)) : 0, jit: rnd() < .5 ? Math.round(rnd(15, 60)) : 0, bev: rnd() < .3 ? Math.round(rnd(20, 60)) : 0, flick: rnd() < .4 ? Math.round(rnd(10, 40)) : 0 }); else if (r < .86) Object.assign(f.smear, { on: true, amt: Math.round(rnd(20, 60)), ang: Math.round(rnd(-90, 90)), radial: rnd() < .3 }); else if (r < .9) Object.assign(f.mat, { on: true, kind: pick(ENUM['fx.mat.kind']), size: Math.round(rnd(260, 700)), rel: Math.round(rnd(35, 70)), gloss: Math.round(rnd(45, 95)), col: Math.round(rnd(40, 95)), holo: rnd() < .25 ? Math.round(rnd(30, 80)) : 0 }); else if (r < .95) Object.assign(f.liquid, { on: true, kind: pick(ENUM['fx.liquid.kind']), size: Math.round(rnd(140, 380)), num: Math.round(rnd(1, 5)), irr: Math.round(rnd(60)), blur: rnd() < .4 ? Math.round(rnd(20, 60)) : 0, refr: Math.round(rnd(45, 90)) }); else if (r < .98) Object.assign(f.disp, { on: true, amt: Math.round(rnd(8, 50)) });
  }
  sel = -1; closePop();
  if (v.colori) { let c = rnd() < .55 ? pick(PALETTES)[1] : genPalette(); if (rnd() < .3) c = [...c].reverse(); if (LIGHT0.includes(D.type) && lum(c[0]) < lum(c[c.length - 1])) c = [...c].reverse(); applyColors(c); } else { commit(); build(); dirty(); }
}

/* ---------- schede ---------- */
const fxOpen = new Map(); // blocchi aperti o chiusi a mano; gli altri seguono l'interruttore
const MOTI = [[voce('Respiro'), { dur: 9, amt: 22, orbit: 25 }], [voce('Deriva'), { dur: 8, amt: 45, orbit: 60 }], [voce('Corrente'), { dur: 10, amt: 40, orbit: 30, flow: 1 }], [voce('Impulso'), { dur: 4, amt: 28, orbit: 20, flow: 1 }], [voce('Vortice'), { dur: 12, amt: 35, orbit: 20, spin: 1 }], [voce('Agitato'), { dur: 5, amt: 80, orbit: 90 }]];
const MET = ENUM['fx.mat.kind'].slice(0, 6), TINTE = [[voce('Argento'), '#dfe3e8'], [voce('Oro'), '#e8b64c'], [voce('Rame'), '#dc8b62'], [voce('Grafite'), '#5c636c']];
const TYPES = [['punti', voce('Punti')], ['rete', voce('Mesh')], ['lineare', voce('Lineare')], ['radiale', voce('Radiale')], ['conico', voce('Conico')], ['velo', voce('Fasci')], ['alone', voce('Alone')], ['sfera', voce('Sfera')], ['filamenti', voce('Filamenti')], ['aurora', voce('Aurora')], ['seta', voce('Seta')], ['nastri', voce('Nastri')], ['liquido', voce('Liquido')], ['acquerello', voce('Acquerello')], ['isole', voce('Isole')], ['forme', voce('Forme')], ['tubi', voce('Tubi')], ['barre', voce('Barre')], ['nuvole', voce('Nuvole')], ['cosmo', voce('Cosmo')], ['acqua', voce('Acqua')], ['paesaggio', voce('Paesaggio')], ['rilievo', voce('Rilievo')], ['marmo', voce('Marmo')], ['cellule', voce('Cellule')], ['campo', voce('Reticolo')], ['conchiglia', voce('Nautilo')]];
const FORME = { cerchio: voce('Cerchio'), anello: voce('Anello'), quadrato: voce('Quadrato'), pillola: voce('Pillola'), fiore: voce('Fiore'), petalo: voce('Petalo'), stella: voce('Stella'), luna: voce('Luna'), macchia: voce('Macchia'), cuore: voce('Cuore') };
function rampBar() {
  const cv = el('canvas', { width: 560, height: 1, title: tr('Clicca per aggiungere un colore') }), box = el('div', { id: 'ramp' }, cv), W = () => box.clientWidth, ns = [], ms = [];
  const at = e => { const r = box.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); };
  const drag = (n, f, tap) => n.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); n.focus(); n.setPointerCapture(e.pointerId); let mv = false; const x0 = e.clientX; closePop(); n.onpointermove = ev => { if (!mv && Math.abs(ev.clientX - x0) < 3) return; mv = true; f(at(ev)); touch(); }; n.onpointerup = n.onpointercancel = () => { n.onpointermove = null; mv ? commit() : tap?.(); }; });
  const nxt = i => { const s = D.stops[i]; let b = -1; D.stops.forEach((o, j) => { if (j !== i && (o.p > s.p || (o.p === s.p && j > i)) && (b < 0 || o.p < D.stops[b].p)) b = j; }); return b; };
  D.stops.forEach((_, i) => {
    const n = el('button', { class: 's' }), m = el('button', { class: 'm', title: tr('Punto medio della sfumatura'), 'aria-label': tr('Punto medio') }); ns.push(n); ms.push(m); box.append(m, n);
    n.addEventListener('focus', () => select(i));
    drag(n, p => { D.stops[i].p = +p.toFixed(4); }, () => pickFor(i, n));
    drag(m, p => { const s = D.stops[i], t = D.stops[nxt(i)]; if (t) s.m = clamp((p - s.p) / Math.max(t.p - s.p, .001), .05, .95); });
    m.addEventListener('dblclick', () => { D.stops[i].m = .5; touch(); commit(); });
    n.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); D.stops[i].p = clamp(D.stops[i].p + d * (e.shiftKey ? .05 : .01), 0, 1); touch(); commitSoon(); } else if (e.key === 'Enter') { e.preventDefault(); pickFor(i, n); } });
    m.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); D.stops[i].m = clamp(D.stops[i].m + d * .02, .05, .95); touch(); commitSoon(); } });
  });
  cv.addEventListener('click', e => { if (D.stops.length >= MAXC) return toast(tr('Massimo {0} colori', MAXC)); D.stops.push(newStop(+at(e).toFixed(4))); sel = D.stops.length - 1; commit(); build(); dirty(); });
  const upd = () => {
    const r = buildRamp(D.stops, D.space, D.soft / 100), im = new ImageData(560, 1); for (let i = 0; i < 560; i++) { const k = Math.round(i / 559 * 1023) * 4, c = Color.lab2lin([r[k], r[k + 1], r[k + 2]]); for (let j = 0; j < 3; j++) im.data[i * 4 + j] = clamp(Color.enc(clamp(c[j], 0, 1)), 0, 1) * 255; im.data[i * 4 + 3] = 255; } cv.getContext('2d').putImageData(im, 0, 0);
    ns.forEach((n, i) => { const s = D.stops[i]; if (!s) return; n.style.left = s.p * 100 + '%'; n.style.setProperty('--c', s.c); n.classList.toggle('sel', i === sel); n.setAttribute('aria-label', tr('Colore {0} al {1}%', s.c, Math.round(s.p * 100))); const b = nxt(i), t = D.stops[b], m = ms[i]; m.hidden = !t || t.p - s.p < .06; if (t) m.style.left = (s.p + (t.p - s.p) * s.m) * 100 + '%'; });
  };
  binds.push(upd); upd(); return box;
}
function meshChips() {
  return el('div', { class: 'mesh', style: `grid-template-columns:repeat(${D.mc},1fr)` }, D.mesh.map((_, i) => { const b = el('button', { class: 'chip', onclick: () => { select(i); popAt === b ? closePop() : pickFor(i, b); } }); const u = () => { const p = D.mesh[i]; if (!p) return; b.style.setProperty('--c', p.c); b.classList.toggle('sel', i === sel); b.title = p.c.toUpperCase(); b.setAttribute('aria-label', tr('Nodo {0}, {1}', i + 1, p.c)); }; binds.push(u); u(); return b; }));
}
function colorRows() {
  if (isMesh()) return [meshChips()];
  const l = list(), ord = l.map((_, i) => i); if (axisType()) ord.sort((a, b) => l[a].p - l[b].p);
  return ord.map(i => {
    const get = () => list()[i]?.c || '#000000', set = h => { if (list()[i]) list()[i].c = h; }, info = el('small');
    const r = el('div', { class: 'cl', onpointerdown: () => select(i), onfocusin: () => select(i) }, chipBtn(tr('Cambia colore'), get, set), hexIn(tr('Codice HEX'), get, set), info, el('button', { class: 'ic', title: tr('Rimuovi'), 'aria-label': tr('Rimuovi colore'), onclick: () => removeAt(i) }, svg(X)));
    const u = () => { const o = list()[i]; if (!o) return; r.classList.toggle('sel', i === sel); info.textContent = axisType() ? Math.round(o.p * 100) + '%' : `${Math.round(o.x * 100)}, ${Math.round(o.y * 100)}`; }; binds.push(u); u(); return r;
  });
}
// in miniatura le trame fitte si ingrandiscono, altrimenti sparirebbero
function coarse(d) { const o = { ...d, fx: { ...d.fx } }; for (const [k, m] of [['half', 1.9], ['dither', 1.7], ['glyph', 1.7], ['screen', 1.9]]) if (o.fx[k].on) o.fx[k] = { ...o.fx[k], cell: o.fx[k].cell * m }; return o; }
// passando sopra un modello animato, la miniatura si muove
function hoverPlay(b, d, W = 268, H = 168) {
  let on = 0; const c = b.firstChild, stop = () => { if (!on) return; on = 0; enqueue(() => c.isConnected && engine.thumb(d, c, W, H)); };
  b.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse' || calm.matches) return; const t0 = on = performance.now(), run = t => { if (on !== t0 || !c.isConnected) return; engine.thumb(d, c, W, H, poseT(((t - t0) / 1000 / d.anim.dur) % 1, d.anim)); requestAnimationFrame(run); }; requestAnimationFrame(run); });
  b.addEventListener('pointerleave', stop);
}
const inCat = p => ui.cat === 'Tutti' || ui.cat === 'Animati' && p.anim.on || GALLERY.some(g => g[0] === ui.cat && g[1].includes(p));
function recolor(c, ordered) { // ordered: segue una rampa, si gira soltanto se la luce sta dall'altra parte
  if (!axisType()) return applyColors(reduce(c, 8).sort(byLum));
  const st = [...D.stops].sort((a, b) => a.p - b.p), up = lum(st[0].c) <= lum(st[st.length - 1].c); if (!ordered) c = reduce(c, 7).sort(byLum); if ((lum(c[0]) <= lum(c[c.length - 1])) !== up) c = [...c].reverse(); applyColors(c);
}
const rampCols = d => { const u = duo(d); if (u) { const [a, b] = [u[0][u[1]], u[0][u[2]]].sort(byLum); return [a, mixHex(a, b, .33), mixHex(a, b, .67), b]; } return fam(d.type) === 'asse' ? [...d.stops].sort((a, b) => a.p - b.p).map(s => s.c) : colsOf(d, fam(d.type)); };
const fromModel = p => ({ ...p, name: nome(p.name), ...(D?.img.id ? { img: D.img } : {}) }); // il gradiente nuovo prende il nome che si legge; il modello tiene il suo
function applyPreset(p) {
  if (ui.apply === 'tutto') return load(fromModel(p), true); // l'immagine di sfondo è tua: il modello le cambia solo il gradiente sopra
  if (ui.apply === 'texture') { D.fx = clone(p.fx); closePop(); commit(); build(); dirty(); return; }
  if (ui.apply === 'colori') return recolor(rampCols(p), fam(p.type) === 'asse');
  const c = rampCols(D), o = fam(D.type) === 'asse', { w, h, dpi, fx, name, anim, img } = D; for (const k in axMem) delete axMem[k]; for (const k in warpMem) delete warpMem[k]; D = { ...clone(p), w, h, dpi, fx, name, anim, img }; recolor(c, o);
}
const STAR = 'M9 2.600l1.950 4.050 4.450.6-3.250 3.100.8 4.400L9 12.600l-3.950 2.150.8-4.400L2.600 7.250l4.450-.6z', MORE = 'M4 9h.01M9 9h.01M14 9h.01';
const star = (on, name, f) => el('button', { class: 'star', 'aria-pressed': !!on, title: on ? tr('Togli dai preferiti') : tr('Aggiungi ai preferiti'), 'aria-label': on ? tr('Togli dai preferiti: {0}', name) : tr('Aggiungi ai preferiti: {0}', name), onclick: f }, svg(STAR));
function modelTile(p, i, click) { const b = el('button', { class: 'tile', onclick: click }, thumbEl(coarse(p), 'm' + i), el('span', {}, nome(p.name), p.anim.on && svg(PLAY))); if (p.anim.on) hoverPlay(b, coarse(p)); return el('div', { class: 'saved' }, b, star(Lib.favs().includes(p.name), nome(p.name), () => Lib.fav(p.name))); }
const TABS = {
  modelli() {
    const favs = Lib.favs(), show = PRESETS.map((p, i) => [p, i]).filter(([p]) => ui.cat === 'Preferiti' ? favs.includes(p.name) : inCat(p));
    return [
      sec([tr('Modelli'), el('span', { class: 'cnt' }, show.length)],
        el('div', { class: 'flt', role: 'radiogroup', 'aria-label': tr('Stile') }, [voce('Tutti'), voce('Preferiti'), voce('Animati'), ...GALLERY.map(g => g[0])].map(c => el('button', { role: 'radio', 'aria-checked': ui.cat === c, onclick: () => { ui.cat = c; saveUi(); build(); } }, tr(c)))),
        el('div', { class: 'row' }, el('span', {}, tr('Applica'))), seg(tr('Cosa prendere dal modello'), [['tutto', tr('Tutto')], ['colori', tr('Colori')], ['forma', tr('Forma')], ['texture', tr('Texture')]], () => ui.apply, v => { ui.apply = v; saveUi(); binds.forEach(f => f()); }),
        show.length ? el('div', { class: 'tiles two', style: 'margin-top:10px' }, show.map(([p, i]) => modelTile(p, i, () => applyPreset(p)))) : el('p', { class: 'note' }, tr('Tocca la stella su un modello per ritrovarlo qui.')),
        el('p', { class: 'note' }, tr('Il modello si adatta al formato che stai usando. Con Colori, Forma o Texture prendi solo quella parte e tieni il resto del tuo lavoro.'))),
    ];
  },
  gradiente() {
    typeTiles = TYPES.map(([k, n]) => ({ k, n: tr(n), c: el('canvas', { width: 176, height: 112 }) }));
    const p = () => D.points[sel], P = (l, k, min, max, o) => slider(l, '', { min, max, def: o.def, step: o.step || 1, unit: o.unit, shows: true, get: () => p() ? o.get(p()[k]) : 0, set: v => { if (p()) p()[k] = o.set(v); } }), pc = { def: 32, get: v => v * 100, set: v => v / 100, unit: '%' };
    const T = D.type, warpOn = () => D.warp > 0, w = (l, k, o) => slider(l, k, { dep: warpOn, ...o });
    return [
      sec(tr('Tipo'), el('div', { class: 'tiles four', role: 'radiogroup', 'aria-label': tr('Tipo di gradiente') }, typeTiles.map(t => { const b = el('button', { class: 'tile', role: 'radio', 'aria-checked': t.k === T, onclick: () => setType(t.k) }, t.c, el('span', {}, t.n)); return b; }))),
      sec([tr('Colori'), !isMesh() && el('button', { class: 'txt', onclick: () => { const s = stage.getBoundingClientRect(); if (axisType()) { const st = [...D.stops].sort((a, b) => a.p - b.p); let g = 0, at = .5; for (let i = 1; i < st.length; i++) if (st[i].p - st[i - 1].p > g) { g = st[i].p - st[i - 1].p; at = (st[i].p + st[i - 1].p) / 2; } if (D.stops.length >= MAXC) return toast(tr('Massimo {0} colori', MAXC)); D.stops.push(newStop(at)); sel = D.stops.length - 1; commit(); build(); dirty(); } else { const [a, b] = toScr(rnd(.25, .75), rnd(.25, .75)); addAt(a, b); } } }, tr('Aggiungi'))],
        axisType() && rampBar(), ...colorRows(),
        el('div', { class: 'btns' }, (() => { const b = btn(tr('Tavolozze'), () => popAt === b ? closePop() : openPop(b, palettePop())); return b; })(), btn(tr('Da immagine'), () => $('fimg').click(), tr('Estrae sei colori da una foto')), btn(tr('Mescola'), shuffleColors), axisType() && btn(tr('Inverti'), () => { D.stops.forEach(s => s.p = 1 - s.p); const st = [...D.stops].sort((a, b) => a.p - b.p); const m = st.map(s => s.m); st.forEach((s, i) => s.m = i < st.length - 1 ? 1 - m[i + 1] : .5); touch(); commit(); }))),
      imageSec(),
      isMesh() && sec(tr('Griglia'), el('div', { class: 'row' }, el('span', {}, tr('Colonne')), seg(tr('Colonne'), [2, 3, 4, 5].map(n => [n, n]), () => D.mc, v => { resizeMesh(v, D.mr); touch(); commit(); build(); })), el('div', { class: 'row' }, el('span', {}, tr('Righe|griglia')), seg(tr('Righe|griglia'), [2, 3, 4].map(n => [n, n]), () => D.mr, v => { resizeMesh(D.mc, v); touch(); commit(); build(); })), slider(tr('Fusione'), 'msoft'),
        el('div', { class: 'btns' }, btn(tr('Raddrizza i nodi'), () => { const g = gridMesh(D.mc, D.mr, () => 0); D.mesh.forEach((m, i) => { m.x = g[i].x; m.y = g[i].y; }); touch(); commit(); }), btn(tr('Muovi i nodi'), () => { moveMesh(); touch(); commit(); }))),
      T === 'punti' && (p() ? sec(tr('Punto selezionato'), P(tr('Lunghezza'), 'rx', 2, 200, pc), P(tr('Larghezza'), 'ry', 2, 200, pc), P(tr('Angolo'), 'a', -180, 180, { def: 0, get: v => ((v + 540) % 360) - 180, set: v => v, unit: '°' })) : null),
      T === 'punti' && sec(tr('Sfondo'), el('div', { class: 'row' }, el('span', {}, tr('Colore')), chipBtn(tr('Colore di sfondo'), () => D.bg, h => D.bg = h), hexIn(tr('Codice HEX dello sfondo'), () => D.bg, h => D.bg = h)), slider(tr('Presenza'), 'bgAmt'), slider(tr('Fusione'), 'blend')),
      axisType() && sec(tr('Sfumatura'),
        seg(tr('Spazio colore'), [['oklab', 'OKLab', tr('Passaggi uniformi per l’occhio')], ['oklch', tr('Vivace'), tr('OKLCh: attraversa le tinte, senza grigi')], ['linear', tr('Luce'), tr('Luce lineare')], ['srgb', tr('Classico'), tr('Come i gradienti CSS e Photoshop')]], () => D.space, v => { D.space = v; touch(); commit(); }),
        slider(tr('Morbidezza'), 'soft'), T === 'lineare' && slider(tr('Curvatura'), 'bow'),
        slider(tr('Gradini'), 'steps'), slider(tr('Bordo gradini'), 'stepe', { dep: () => D.steps > 1 }),
        onAxis() && slider(tr('Ripetizioni'), 'rep', { shows: true }),
        onAxis() && swRow(tr('Specchio'), 'mirror'),
        onAxis() && slider(tr('Stacco'), 'seam', { dep: () => (D.rep > 1 || T === 'conico') && !D.mirror }),
        T === 'conico' && slider(tr('Torsione'), 'twist')),
      { radiale: () => sec(tr('Radiale'), segP(tr('Forma del radiale'), 'rshape', [['cerchio', tr('Cerchio')], ['quadro', tr('Quadro')], ['rombo', tr('Rombo')], ['triangolo', tr('Triangolo')]]), slider(tr('Ellisse'), 'ratio', { unit: '%' }), slider(tr('Fuoco spostato'), 'focus', { dep: () => D.rshape === 'cerchio' })),
        nastri: () => sec(tr('Nastri'), slider(tr('Fogli'), 'ncount'), slider(tr('Ondulazione'), 'nwave'), slider(tr('Bordo netto'), 'nedge'), slider(tr('Ombra'), 'nshade')),
        sfera: () => sec(tr('Sfera'), slider(tr('Luce frontale'), 'slat'), slider(tr('Morbidezza'), 'ssoft'), slider(tr('Atmosfera'), 'satm'), slider(tr('Superficie'), 'ssurf')),
        alone: () => sec(tr('Alone'), slider(tr('Vuoto'), 'hole'), slider(tr('Diffusione'), 'fall'), slider(tr('Raggi'), 'rays'), slider(tr('Densità raggi'), 'rfreq', { dep: () => D.rays > 0 }), slider(tr('Asimmetria'), 'asym')),
        liquido: () => sec(tr('Liquido'), slider(tr('Riflessi'), 'lband', { step: .1 }), slider(tr('Rilievo'), 'lrel'), slider(tr('Lucentezza'), 'lgloss')),
        filamenti: () => sec(tr('Filamenti'), slider(tr('Intreccio'), 'fden'), slider(tr('Bagliore'), 'fglow'), slider(tr('Dettaglio'), 'fdet')),
        isole: () => sec(tr('Isole'), slider(tr('Contrasto'), 'iamp'), slider(tr('Pendenza'), 'itilt'), slider(tr('Frastagliatura'), 'idet'), slider(tr('Curve di livello'), 'iline')),
        barre: () => sec(tr('Barre'), segP(tr('Profilo delle barre'), 'bprof', [['arco', tr('Arco')], ['onda', tr('Onda')], ['casuale', tr('Casuale')], ['scala', tr('Scala|barre')]]), slider(tr('Numero'), 'bn'), slider(tr('Sfalsamento'), 'boff'), slider(tr('Volume'), 'bshade'), slider(tr('Spazio'), 'bgap')),
        nuvole: () => sec(tr('Nuvole'), slider(tr('Copertura'), 'nucov'), slider(tr('Nitidezza'), 'nudef'), slider(tr('Dettaglio'), 'nudet'), slider(tr('Vento'), 'nuwind'), slider(tr('Grandezza'), 'nusize')),
        aurora: () => sec(tr('Aurora'), slider(tr('Tende'), 'aun'), slider(tr('Pieghe'), 'aufold'), slider(tr('Raggi'), 'auray'), slider(tr('Altezza'), 'auhigh')),
        acquerello: () => sec(tr('Acquerello'), slider(tr('Stesure'), 'acn'), slider(tr('Copertura'), 'accov'), slider(tr('Bordo scuro'), 'acedge'), slider(tr('Fioriture'), 'acbloom'), slider(tr('Pigmento'), 'acpig'), slider(tr('Acqua'), 'acwet'), slider(tr('Granulazione'), 'acgran')),
        forme: () => sec(tr('Forme'), tilesP('fkind', tr('Forma'), Object.fromEntries(Object.entries(FORME).map(([k, n]) => [k, tr(n)])), k => mk('', { w: 460, h: 300, type: 'forme', axis: ax(.5, .5, .74, .5), fkind: k, fstyle: 'pieno', fglow: 0, stops: [S0(0, '#1c1c1c'), S0(.4, '#8a8a8a'), S0(1, '#f4f4f4')], fx: { grain: { on: false } } })),
          segP(tr('Resa'), 'fstyle', [['pieno', tr('Piena')], ['bordo', tr('Bordo di luce')], ['velo', tr('Velo')]]), slider(tr('Copie'), 'fnum'), slider(tr('Passo'), 'fstep', { dep: () => D.fnum > 1 }), slider(tr('Rotazione'), 'frot', { unit: '°' }), slider(tr('Scala copie'), 'fscale', { unit: '%', dep: () => D.fnum > 1 }), ['fiore', 'stella'].includes(D.fkind) && slider(D.fkind === 'stella' ? tr('Punte') : tr('Petali'), 'fpet'), slider(tr('Bagliore'), 'fglow'), slider(tr('Sfocatura'), 'fblur')),
        tubi: () => sec(tr('Tubi'), segP(tr('Percorso dei tubi'), 'tkind', [['onda', tr('Onda')], ['serpentina', tr('Serpentina')], ['spirale', tr('Spirale')], ['anelli', tr('Anelli')]]), slider(tr('Numero'), 'tn'), slider(tr('Spessore'), 'tw'), slider(tr('Ampiezza'), 'tamp'), slider(tr('Sfalsamento'), 'tshift'), slider(tr('Colore interno'), 'tbody'), slider(tr('Volume'), 'tshade')),
        acqua: () => sec(tr('Acqua'), slider(tr('Scintille'), 'wspark'), slider(tr('Grandezza'), 'wsize'), slider(tr('Riflesso cielo'), 'wcol'), slider(tr('Increspature'), 'wrip')),
        paesaggio: () => sec(tr('Paesaggio'), segP(tr('Profilo'), 'pkind', [['monti', tr('Monti')], ['colline', tr('Colline')], ['citta', tr('Città')]]), slider(tr('Piani'), 'pn'), slider(tr('Altezza'), 'ppeak'), slider(tr('Asprezza'), 'psharp'), slider(tr('Foschia'), 'phaze'), slider(tr('Sole'), 'psun'), slider(tr('Orizzonte'), 'phor')),
        marmo: () => sec(tr('Marmo'), slider(tr('Grandezza'), 'msize'), slider(tr('Vortice'), 'mcomb'), slider(tr('Movimento'), 'mflow'), slider(tr('Colori stesi'), 'mban'), slider(tr('Venature'), 'mvein'), slider(tr('Gocce'), 'mdrop'), slider(tr('Vuoto'), 'mhole'), slider(tr('Alone del vuoto'), 'mhalo', { dep: () => D.mhole > 0 })),
        cellule: () => sec(tr('Cellule'), slider(tr('Grandezza'), 'csize'), slider(tr('Membrana'), 'cedge'), slider(tr('Irregolarità'), 'cirr'), slider(tr('Misure diverse'), 'cvar'), slider(tr('Colori diversi'), 'cmix'), slider(tr('Gruppi'), 'cgrp'), slider(tr('Volume'), 'cvol')),
        cosmo: () => sec(tr('Cosmo'), slider(tr('Stelle'), 'sdens'), slider(tr('Grandezza'), 'sbig'), slider(tr('Nebulosa'), 'sneb'), slider(tr('Polveri scure'), 'sdust'), slider(tr('Dettaglio'), 'sdet')),
        rilievo: () => sec(tr('Rilievo'), slider(tr('Grandezza'), 'rsize'), slider(tr('Altezza'), 'rhigh'), slider(tr('Dettaglio'), 'rdet'), slider(tr('Erosione'), 'rero'), slider(tr('Colore da quota'), 'rtint')),
        campo: () => sec(tr('Reticolo'), segP(tr('Tipo di reticolo'), 'lkind', [['griglia', tr('Griglia')], ['raggi', tr('Raggiera')], ['onde', tr('Onde')]]), slider(tr('Linee'), 'lnum'), slider(tr('Curvatura'), 'lcurv'), slider(tr('Spessore'), 'lthick', { step: .1 }), slider(tr('Bagliore'), 'lglow'), slider(tr('Dissolvenza'), 'lfade')),
        conchiglia: () => sec(tr('Nautilo'), slider(tr('Camere'), 'hnum'), slider(tr('Apertura'), 'hopen'), slider(tr('Curva dei setti'), 'hcurv'), slider(tr('Luce al centro'), 'hlight'), slider(tr('Trasparenza'), 'hfill')),
      }[T]?.(),
      ['seta', 'velo'].includes(T) && sec(T === 'seta' ? tr('Seta') : tr('Fasci'),
        T === 'seta' && [slider(tr('Pieghe'), 'fold'), slider(tr('Lucentezza'), 'sheen')],
        T === 'velo' && [slider(tr('Densità'), 'vfreq', { step: .1 }), slider(tr('Contrasto'), 'vamp'), slider(tr('Bordo netto'), 'vsharp'), slider(tr('Ventaglio'), 'vconv')]),
      sec([tr('Forma'), el('button', { class: 'txt', title: tr('Stessi valori, altro disegno'), onclick: () => { D.seed = Math.floor(rnd(9999)); touch(); commit(); } }, tr('Altro disegno'))],
        slider(tr('Deformazione'), 'warp'), w(tr('Ampiezza'), 'wscale'), w(tr('Dettaglio'), 'detail'), w(tr('Stiramento'), 'stretch'), w(tr('Direzione'), 'sang', { unit: '°' }), slider(tr('Vortice'), 'swirl')),
      sec(tr('Regolazioni'), slider(tr('Luminosità'), 'bright'), slider(tr('Contrasto'), 'contrast'), slider(tr('Saturazione'), 'sat'), slider(tr('Tinta'), 'hue', { unit: '°' })),
    ].flat();
  },
  texture() {
    const F = [
      tr('Superficie'),
      ['grain', tr('Grana|effetto'), () => [segP(tr('Fusione della grana'), 'fx.grain.mode', [['naturale', tr('Film')], ['overlay', tr('Overlay')], ['soft', tr('Soft')], ['mult', tr('Scura')], ['screen', tr('Chiara')]]), slider(tr('Intensità'), 'fx.grain.amt'), slider(tr('Dimensione'), 'fx.grain.size', { step: .1 }), slider(tr('Colore'), 'fx.grain.chroma'), slider(tr('Irregolarità'), 'fx.grain.clump'), slider(tr('Ombre / luci'), 'fx.grain.tone')]],
      ['disp', tr('Dispersione'), () => [slider(tr('Intensità'), 'fx.disp.amt'), slider(tr('Dimensione'), 'fx.disp.size', { step: .1 }), el('p', { class: 'note' }, tr('Sgrana i passaggi di colore invece di sovrapporsi.'))]],
      ['paper', tr('Carta e materiali'), () => [paperTiles(), slider(tr('Intensità'), 'fx.paper.amt'), slider(tr('Scala'), 'fx.paper.scale', { unit: '%' }), slider(tr('Rotazione'), 'fx.paper.rot', { unit: '°' }), slider(tr('Luce da'), 'fx.paper.light', { unit: '°' }), slider(tr('Assorbimento'), 'fx.paper.absorb'), slider(tr('Fibre'), 'fx.paper.fiber'), colRow(tr('Tinta carta'), 'fx.paper.tint')]],
      ['mat', tr('Metallo e plastica'), () => [fxTiles('mat', tr('Materiale'), { cromo: tr('Cromo'), spazzolato: tr('Satinato'), martellato: tr('Battuto'), stagnola: tr('Stagnola'), fuso: tr('Colata'), ondulato: tr('Lamelle'), vinile: tr('Vinile'), pellicola: tr('Pellicola'), bolle: tr('Pluriball'), trapunta: tr('Trapunta'), silicone: tr('Silicone'), perla: tr('Madreperla') }, k => demo({ mat: { on: true, kind: k, col: 25, tint: MET.includes(k) ? '#dfe3e8' : '#d2d2d2', size: { cromo: 420, silicone: 520, perla: 620, bolle: 900, trapunta: 700, martellato: 800 }[k] || 560, det: 30 } })),
        slider(tr('Intensità'), 'fx.mat.amt'), slider(tr('Scala'), 'fx.mat.size'), slider(tr('Rilievo'), 'fx.mat.rel'), slider(tr('Lucidità'), 'fx.mat.gloss'), slider(tr('Dettaglio'), 'fx.mat.det'), slider(tr('Dal gradiente'), 'fx.mat.col', { unit: '%' }), colRow(tr('Materiale'), 'fx.mat.tint'),
        el('div', { class: 'btns' }, TINTE.map(([n, c]) => btn(tr(n), () => { Object.assign(D.fx.mat, { tint: c, col: Math.min(D.fx.mat.col, 20) }); touch(); commit(); }))),
        slider(tr('Olografico'), 'fx.mat.holo'), slider(tr('Deforma'), 'fx.mat.refl'), slider(tr('Luce da'), 'fx.mat.light', { unit: '°' }), slider(tr('Rotazione'), 'fx.mat.rot', { unit: '°' }), D.anim.on && swRow(tr('Si muove con l’animazione'), 'fx.mat.move')]],
      ['dust', tr('Polvere e graffi'), () => [slider(tr('Polvere'), 'fx.dust.amt'), slider(tr('Graffi'), 'fx.dust.scratch'), slider(tr('Dimensione'), 'fx.dust.size', { unit: '%' }), swRow(tr('Scura'), 'fx.dust.dark')]],
      ['collage', tr('Collage'), () => [segP(tr('Disposizione delle carte'), 'fx.collage.kind', [['fascia', tr('Fascia')], ['riquadri', tr('Riquadri')], ['mosaico', tr('Mosaico')]]), segP(tr('Altre disposizioni'), 'fx.collage.kind', [['dischi', tr('Dischi')], ['cornice', tr('Cornice')]]), slider(tr('Quanta carta'), 'fx.collage.amt'),
        ['mosaico', 'dischi'].includes(D.fx.collage.kind) ? [slider(tr('Misura'), 'fx.collage.size'), slider(tr('Disordine'), 'fx.collage.irr')] : slider(tr('Posizione'), 'fx.collage.pos'),
        colRow(tr('Carta 1'), 'fx.collage.a'), !['fascia', 'cornice'].includes(D.fx.collage.kind) && [colRow(tr('Carta 2'), 'fx.collage.b'), D.fx.collage.kind !== 'riquadri' && colRow(tr('Carta 3'), 'fx.collage.c')],
        slider(tr('Pezzi spostati'), 'fx.collage.shift'), slider(tr('Taglio a mano'), 'fx.collage.cut'), swRow(tr('In orizzontale'), 'fx.collage.horiz'), swRow(tr('Inverti'), 'fx.collage.inv')]],
      ['segni', tr('Quadretti e segni'), () => [segP(tr('Disegno'), 'fx.segni.kind', [['quadretti', tr('Quadretti')], ['millimetrata', tr('Millimetrata')], ['righe', tr('Righe')]]), segP(tr('Altri disegni'), 'fx.segni.kind', [['puntini', tr('Puntini')], ['tessuto', tr('Trama')], ['crocini', tr('Crocini')]]), slider(tr('Passo'), 'fx.segni.cell'), slider(tr('Spessore'), 'fx.segni.thick', { step: .1 }), slider(tr('Intensità'), 'fx.segni.amt'), colRow(tr('Inchiostro'), 'fx.segni.ink'),
        D.fx.collage.on && el('div', { class: 'row' }, el('span', {}, tr('Dove')), segP(tr('Dove disegnare'), 'fx.segni.dove', [['tutto', tr('Tutto')], ['carte', tr('Carte')], ['gradiente', tr('Resto')]]))]],
      ['tono', tr('Bicromia'), () => [slider(tr('Intensità'), 'fx.tono.amt'), slider(tr('Contrasto'), 'fx.tono.contrast', { unit: '%' }), colRow(tr('Scuri'), 'fx.tono.ink'), colRow(tr('Chiari'), 'fx.tono.pap'), el('p', { class: 'note' }, tr('Riduce tutto a due inchiostri. Sulle foto dà subito un’aria da stampa d’archivio.'))]],
      tr('Vetro e luce'),
      ['glass', tr('Vetro'), () => [fxTiles('glass', tr('Tipo di vetro'), { canne: tr('Cannettato'), onda: tr('Onda'), quadri: tr('Quadri'), zigzag: tr('Zigzag'), cerchi: tr('Cerchi'), raggi: tr('Raggi'), schegge: tr('Schegge'), martellato: tr('Mosso'), tessere: tr('Tessere') }, k => demo({ glass: { on: true, kind: k, size: { tessere: 300, schegge: 330, martellato: 420, raggi: 330, onda: 260 }[k] || 200, refr: 50, hi: 40 } })),
        !['onda', 'martellato', 'schegge', 'tessere'].includes(D.fx.glass.kind) && segP(tr('Profilo del vetro'), 'fx.glass.prof', [['lente', tr('Lente')], ['prisma', tr('Prisma')], ['lastre', tr('Lastre')]]),
        slider(tr('Larghezza'), 'fx.glass.size'), slider(tr('Rifrazione'), 'fx.glass.refr'), slider(tr('Angolo'), 'fx.glass.ang', { unit: '°' }), slider(tr('Riflesso'), 'fx.glass.hi'),
        !['onda', 'martellato', 'schegge', 'tessere'].includes(D.fx.glass.kind) && slider(tr('Ondulazione'), 'fx.glass.wave'), slider(tr('Satinatura'), 'fx.glass.frost'), slider(tr('Frangia'), 'fx.glass.fringe')]],
      ['liquid', tr('Vetro liquido'), () => { const q = D.fx.liquid.kind, n = !['griglia', 'bordo'].includes(q); return [fxTiles('liquid', tr('Forma del vetro'), { capsula: tr('Capsule'), lente: tr('Lente'), tessera: tr('Tessera'), gocce: tr('Gocce'), griglia: tr('Griglia'), bordo: tr('Cornice'), anello: tr('Anello') }, k => demo({ segni: { on: k !== 'griglia', cell: 90, ink: '#101010' }, liquid: { on: true, kind: k, size: { griglia: 190, gocce: 420 }[k] || 440, num: { gocce: 4, capsula: 2 }[k] || 1, round: 50, refr: 70, hi: 100 } })),
        q !== 'bordo' && slider(tr('Grandezza'), 'fx.liquid.size'), q !== 'bordo' && q !== 'gocce' && slider(tr('Proporzione'), 'fx.liquid.asp', { unit: '%' }), n && slider(tr('Quanti'), 'fx.liquid.num'), slider(q === 'bordo' ? tr('Margine') : tr('Distanza'), 'fx.liquid.gap', { dep: () => !n || D.fx.liquid.num > 1 }), q !== 'bordo' && slider(tr('Disordine'), 'fx.liquid.irr'), ['tessera', 'griglia', 'bordo'].includes(q) && slider(tr('Angoli'), 'fx.liquid.round'), q !== 'bordo' && slider(tr('Rotazione'), 'fx.liquid.ang', { unit: '°' }),
        slider(tr('Bordo'), 'fx.liquid.edge'), slider(tr('Rifrazione'), 'fx.liquid.refr'), slider(tr('Arcobaleno'), 'fx.liquid.disp'), q !== 'bordo' && slider(tr('Ingrandimento'), 'fx.liquid.zoom'), slider(tr('Satinatura'), 'fx.liquid.blur'), slider(tr('Riflessi'), 'fx.liquid.hi'), slider(tr('Ombra'), 'fx.liquid.shadow'), slider(tr('Tinta|vetro'), 'fx.liquid.tamt'), colRow(tr('Colore vetro'), 'fx.liquid.tint'),
        q !== 'bordo' && el('p', { class: 'note' }, tr('Trascina il vetro direttamente sull’immagine.'))]; }],
      ['smear', tr('Scia'), () => [segP(tr('Direzione della scia'), 'fx.smear.radial', [[false, tr('Lineare')], [true, tr('Radiale')]]), slider(tr('Intensità'), 'fx.smear.amt'), slider(tr('Passo'), 'fx.smear.size'), slider(tr('Finezza'), 'fx.smear.fine'), slider(tr('Angolo'), 'fx.smear.ang', { unit: '°', dep: () => !D.fx.smear.radial })]],
      ['iride', tr('Iridescenza'), () => [slider(tr('Intensità'), 'fx.iride.amt'), slider(tr('Bande'), 'fx.iride.bands', { step: .1 }), slider(tr('Scala'), 'fx.iride.scale', { unit: '%' })]],
      ['leak', tr('Infiltrazione di luce'), () => [slider(tr('Intensità'), 'fx.leak.amt'), slider(tr('Ampiezza'), 'fx.leak.size'), slider(tr('Luce da'), 'fx.leak.ang', { unit: '°' }), colRow(tr('Colore'), 'fx.leak.col')]],
      ['aberr', tr('Aberrazione cromatica'), () => [slider(tr('Intensità'), 'fx.aberr.amt')]],
      ['vig', tr('Vignettatura'), () => [slider(tr('Intensità'), 'fx.vig.amt'), slider(tr('Ampiezza'), 'fx.vig.size'), slider(tr('Morbidezza'), 'fx.vig.soft')]],
      tr('Pixel e stampa'),
      ['pixel', tr('Pixel'), () => [fxTiles('pixel', tr('Forma dei pixel'), { quadri: tr('Quadri'), tondi: tr('Tondi'), rombi: tr('Rombi'), esagoni: tr('Esagoni'), triangoli: tr('Triangoli'), mattoni: tr('Mattoni'), bolle: tr('Bolle') }, k => demo({ pixel: { on: true, kind: k, size: 170, asp: k === 'mattoni' ? 220 : 100, gap: k === 'quadri' || k === 'bolle' ? 0 : 12, bev: k === 'bolle' ? 80 : 0 } })),
        slider(tr('Dimensione'), 'fx.pixel.size'), slider(tr('Proporzione'), 'fx.pixel.asp', { unit: '%' }), slider(tr('Spazio'), 'fx.pixel.gap'), slider(tr('Misura da luce'), 'fx.pixel.light'), slider(tr('Suddivisione'), 'fx.pixel.split', { dep: () => !['esagoni', 'mattoni', 'bolle'].includes(D.fx.pixel.kind) }), slider(tr('Dispersione'), 'fx.pixel.jit'), slider(tr('Rilievo'), 'fx.pixel.bev'), slider(tr('Variazione'), 'fx.pixel.flick'), colRow(tr('Fondo'), 'fx.pixel.bg')]],
      ['glyph', tr('Caratteri'), () => [segP(tr('Serie di caratteri'), 'fx.glyph.kind', [['ascii', 'ASCII'], ['numeri', tr('Numeri')], ['segni', tr('Segni')], ['linee', tr('Linee')]]), slider(tr('Dimensione'), 'fx.glyph.cell'), slider(tr('Contrasto'), 'fx.glyph.contrast', { unit: '%' }), slider(tr('Colore sotto'), 'fx.glyph.fill'), swRow(tr('Un solo colore'), 'fx.glyph.mono'), D.fx.glyph.mono && colRow(tr('Caratteri'), 'fx.glyph.ink'), colRow(tr('Fondo'), 'fx.glyph.bg')]],
      ['half', tr('Retino di stampa'), () => [segP(tr('Tipo di retino'), 'fx.half.kind', [['reticolo', tr('Trama')], ['punti', tr('Punti|retino')], ['linee', tr('Linee')], ['cmyk', 'CMYK']]), segP(tr('Altri retini'), 'fx.half.kind', [['onde', tr('Onde')], ['cerchi', tr('Cerchi')], ['incrocio', tr('Incrocio')]]), slider(tr('Passo'), 'fx.half.cell', { step: .5 }), slider(tr('Angolo'), 'fx.half.ang', { unit: '°' }), slider(tr('Contrasto'), 'fx.half.contrast', { unit: '%' }), slider(tr('Opacità'), 'fx.half.amt', { unit: '%' }),
        !['reticolo', 'cmyk'].includes(D.fx.half.kind) && [swRow(tr('Due colori'), 'fx.half.mono'), D.fx.half.mono && [colRow(tr('Inchiostro'), 'fx.half.ink'), colRow(tr('Carta'), 'fx.half.pap')]]]],
      ['dither', tr('Dithering'), () => [segP(tr('Motivo'), 'fx.dither.kind', [['bayer', tr('Ordinato')], ['punti', tr('Punti|retino')], ['linee', tr('Linee')], ['rumore', tr('Rumore')]]), slider(tr('Pixel'), 'fx.dither.cell', { step: .5 }), slider(tr('Livelli'), 'fx.dither.levels'), swRow(tr('Due colori'), 'fx.dither.mono'), D.fx.dither.mono && [colRow(tr('Scuri'), 'fx.dither.ink'), colRow(tr('Chiari'), 'fx.dither.pap')]]],
      ['screen', tr('Schermo'), () => [segP(tr('Tipo di schermo'), 'fx.screen.kind', [['righe', tr('Righe')], ['rgb', 'LCD'], ['mosaico', tr('Mosaico')]]), slider(tr('Passo'), 'fx.screen.cell', { step: .5 }), slider(tr('Intensità'), 'fx.screen.amt')]],
    ];
    return F.map(f0 => { if (typeof f0 === 'string') return el('h3', { class: 'grp' }, f0); const [k, n, body] = f0, f = D.fx[k], vis = !!catalog || (fxOpen.get(k) ?? f.on), tog = v => { fxOpen.set(k, v || vis); f.on = v; touch(); commit(); build(); };
      const t = el('button', { class: 'ft', 'aria-expanded': vis, onclick: () => { fxOpen.set(k, !vis); build(); } }, svg('m6.500 4.500 4.500 4.500-4.500 4.500'), n);
      return el('section', { class: 'fx' + (f.on ? ' on' : '') }, el('h2', {}, (catalog?.push({ fx: k, label: n }), t), sw(tr('Attiva {0}', n), () => D.fx[k].on, tog)), vis && el('div', { class: 'body' }, body())); });
  },
  movimento() {
    const a = D.anim, turn = axisType() && !NOSPIN.includes(D.type), one = v => Object.assign(D.anim, v);
    return [
      sec(tr('Animazione'), (() => { const b = btn('', () => setPlay(!playing)); b.classList.add('main'); const u = () => b.textContent = playing ? tr('Ferma') : tr('Riproduci'); binds.push(u); u(); return b; })(),
        el('p', { class: 'note' }, tr('Il ciclo si chiude senza stacchi: l’ultimo fotogramma si riattacca al primo. Mentre va puoi continuare a cambiare colori e texture.'))),
      sec(tr('Carattere'), el('div', { class: 'btns', style: 'margin-top:2px' }, MOTI.map(([n, v]) => btn(tr(n), () => { one({ cyc: 1, flow: 0, spin: 0, ...v }); touch(); commit(); if (!playing) setPlay(true); })))),
      sec(tr('Movimento'), slider(tr('Durata ciclo'), 'anim.dur', { step: .5, unit: ' s', shows: true }), slider(tr('Deformazione'), 'anim.amt', { shows: true }), slider(axisType() ? tr('Deriva') : isMesh() ? tr('Orbita dei nodi') : tr('Orbita dei punti'), 'anim.orbit', { shows: true }), slider(tr('Giri per ciclo'), 'anim.cyc', { shows: true }),
        axisType() && slider(tr('Flusso colori'), 'anim.flow', { shows: true }), turn && slider(tr('Rotazione'), 'anim.spin', { shows: true })),
      D.fx.grain.on && sec(tr('Grana|effetto'), swRow(tr('Grana viva'), 'anim.grain'), a.grain && slider(tr('Frequenza'), 'anim.gfps', { unit: ' /s', shows: true }), el('p', { class: 'note' }, a.grain ? tr('La grana cambia a ogni scatto, come una pellicola. Pesa di più nei video.') : tr('La grana resta ferma mentre il colore si muove.'))),
    ];
  },
  esporta() {
    const e = ui.exp, F = FORMATS[e.format], dim = s => [Math.round(D.w * s), Math.round(D.h * s)], ok = s => { const [w, h] = dim(s); return Math.max(w, h) <= 16384 && w * h <= F.max; };
    const sc = [.5, 1, 2, 3, 4].filter(ok); if (!sc.includes(e.scale)) e.scale = sc.includes(1) ? 1 : sc[sc.length - 1] ?? .5; const [W, H] = dim(e.scale), re = () => { saveUi(); build(); };
    const note = { png: tr('Senza perdita. Per siti, slide e design.'), jpg: tr('Compatto. Con molta grana tieni la qualità sopra 90.'), webp: tr('Il più leggero, per il web.'), tiff: tr('16 bit per canale: nessuna banda visibile in stampa e nel ritocco. File pesante.'), pdf: D.dpi > 72 ? tr('Una pagina alla misura reale: {0} × {1} mm.', num(D.w / D.dpi * 25.4), num(D.h / D.dpi * 25.4)) : tr('Una pagina con l’immagine a piena area.') }[e.format];
    const size = el('button', { class: 'btn', 'aria-haspopup': 'true', onclick: () => popAt === size ? closePop() : openPop(size, sizePop()) }, `${D.w} × ${D.h}`);
    goBtn = el('button', { class: 'btn main', onclick: runExport }, el('span', {}, tr('Esporta {0}, {1} × {2}', F.name, W, H)));
    return [
      sec(tr('Immagine'), el('div', { class: 'row' }, el('span', {}, tr('Formato')), size),
        el('div', { class: 'row' }, el('span', {}, tr('File'))), seg(tr('Tipo di file'), Object.entries(FORMATS).map(([k, f]) => [k, f.name]), () => e.format, v => { e.format = v; re(); }),
        el('div', { class: 'row' }, el('span', {}, tr('Scala'))), seg(tr('Scala'), sc.map(s => [s, num(s, 1) + '×', dim(s).join(' × ')]), () => e.scale, v => { e.scale = v; re(); }),
        F.q && slider(tr('Qualità'), '', { min: 40, max: 100, def: 92, unit: '%', shows: true, get: () => e.quality, set: v => { e.quality = v; saveUi(); } }),
        el('p', { class: 'note' }, playing ? note + ' ' + tr('Esce il fotogramma che vedi quando premi.') : note), el('div', { style: 'margin-top:14px' }, goBtn), el('div', { class: 'btns' }, btn(tr('Copia immagine'), copyImage, tr('Copia un PNG negli appunti')))),
      videoSec(),
      sec(tr('Progetto'), el('p', { class: 'note', style: 'margin:0' }, tr('Un file .{0} con tutte le impostazioni e l’immagine di sfondo, da riaprire o passare a un collega.', GranaNative ? 'grana' : 'json')), el('div', { class: 'btns' }, btn(tr('Salva progetto'), saveProject), btn(tr('Apri progetto'), () => $('fjson').click()))),
    ];
  },
};
function tilesP(path, label, N, make, h = 112) {
  catalog?.push({ path, label, opts: N });
  const bs = Object.entries(N).map(([k, n]) => [k, el('button', { class: 'tile', role: 'radio', onclick: () => { setP(path, k); touch(); commit(); build(); } }, thumbEl(make(k), path + k, 176, h), el('span', {}, n))]);
  const u = () => bs.forEach(([k, b]) => b.setAttribute('aria-checked', k === getP(path))); binds.push(u); u();
  return el('div', { class: 'tiles' + (path === 'fkind' ? ' four' : ''), role: 'radiogroup', 'aria-label': label, style: 'margin:2px 0 8px' }, bs.map(b => b[1]));
}
const fxTiles = (fx, ...a) => tilesP('fx.' + fx + '.kind', ...a);
const demo = fx => mk('', { w: 460, h: 300, bg: '#1c1c1c', bgAmt: 20, blend: 60, points: [P0(.12, .2, '#f4f4f4', .4), P0(.55, .75, '#8a8a8a', .34), P0(.95, .2, '#2b2b2b', .4), P0(.2, .95, '#141414', .4), P0(.95, .95, '#e2e2e2', .3)], fx: { grain: { on: false }, ...fx } });
function paperTiles() {
  const N = { cotone: tr('Cotone'), ruvida: tr('Ruvida'), vergata: tr('Filigrana'), washi: tr('Washi'), stropicciata: tr('Stropicciata'), tela: tr('Tela'), lino: tr('Lino'), intonaco: tr('Intonaco'), spazzolato: tr('Spazzolato'), piegata: tr('Piegata'), pelle: tr('Pelle'), legno: tr('Legno'), sabbia: tr('Sabbia'), cartone: tr('Cartone'), feltro: tr('Feltro') };
  const bs = Object.entries(N).map(([k, n]) => {
    const base = mk('', { w: 460, h: 300, type: 'lineare', axis: ax(0, 0, 1, 1), stops: [S0(0, '#d9d9d9'), S0(1, '#a8a8a8')], fx: { grain: { on: false }, paper: { on: true, kind: k, amt: 72 } } });
    base.fx.paper.scale = k === 'piegata' ? 210 : 560; // ingrandito: nella miniatura si deve riconoscere il materiale
    return [k, el('button', { class: 'tile', role: 'radio', onclick: () => { D.fx.paper.kind = k; touch(); commit(); } }, thumbEl(base, 'c' + k, 176, 112), el('span', {}, n))];
  });
  const u = () => bs.forEach(([k, b]) => b.setAttribute('aria-checked', k === D.fx.paper.kind)); binds.push(u); u();
  return el('div', { class: 'tiles', role: 'radiogroup', 'aria-label': tr('Materiale'), style: 'margin:2px 0 8px' }, bs.map(b => b[1]));
}
/* video: il lato corto decide la misura; i lati sono sempre pari, come vogliono i codec */
const VF = { mp4: { name: 'MP4', sizes: [720, 1080, 1440, 2160], fps: [24, 30, 60] }, webm: { name: 'WebM', sizes: [720, 1080, 1440, 2160], fps: [24, 30, 60] }, gif: { name: 'GIF', sizes: [240, 360, 480, 720], fps: [10, 15, 20, 25] } };
let vidJob = null, vidEl = {}, vidOk = null, vidKey = '';
const vidShow = (text, k) => { if (text) vidJob.text = text; if (k !== undefined) vidJob.k = k; vidEl.lab.textContent = vidJob.text; vidEl.bar.style.setProperty('--k', vidJob.k || 0); };
const vidDim = n => { const k = n / Math.min(D.w, D.h); return [D.w, D.h].map(v => Math.max(2, Math.round(v * k / 2) * 2)); };
function videoSec() {
  const v = ui.vid, F = VF[v.format] || VF[v.format = 'mp4'], re = () => { saveUi(); build(); };
  if (!F.fps.includes(v.fps)) v.fps = v.format === 'gif' ? 20 : 30;
  const sizes = F.sizes.filter(n => Math.max(...vidDim(n)) <= 4096); if (!sizes.length) sizes.push(Math.floor(4096 * Math.min(D.w, D.h) / Math.max(D.w, D.h) / 2) * 2); if (!sizes.includes(v.size)) v.size = sizes[Math.min(sizes.length - 1, 1)];
  const [W, H] = vidDim(v.size), key = [W, H, v.fps].join();
  if (vidKey !== key) { vidKey = key; vidOk = null; videoSupport(W, H, v.fps).then(o => { if (vidKey === key) { vidOk = o; if (tab === 'esporta' && !busy) build(); } }).catch(() => {}); }
  const no = vidOk && !vidOk[v.format], secs = D.anim.dur * v.rep, still = !movesAtAll(), lab = el('span', {}, tr('Esporta {0}, {1} × {2}, {3} s', F.name, W, H, num(secs, 1))), bar = el('i', { hidden: true }), b = el('button', { class: 'btn main', disabled: !!no || still || !!vidJob, onclick: runVideo }, lab, bar), stop = el('div', { class: 'btns', hidden: true }, btn(tr('Annulla|rinuncia'), () => vidJob?.abort()));
  vidEl = { lab, bar, b, stop }; if (vidJob) { bar.hidden = stop.hidden = false; vidShow(); }
  return sec(tr('Video e GIF'), el('div', { class: 'row' }, el('span', {}, tr('File')), seg(tr('Tipo di video'), Object.entries(VF).map(([k, f]) => [k, f.name]), () => v.format, x => { v.format = x; v.size = x === 'gif' ? 480 : Math.max(1080, v.size); re(); })),
    el('div', { class: 'row' }, el('span', {}, tr('Lato corto')), seg(tr('Lato corto in pixel'), sizes.map(n => [n, String(n), vidDim(n).join(' × ')]), () => v.size, x => { v.size = x; re(); })),
    el('div', { class: 'row' }, el('span', {}, tr('Fotogrammi/s')), seg(tr('Fotogrammi al secondo'), F.fps.map(n => [n, String(n)]), () => v.fps, x => { v.fps = x; re(); })),
    v.format !== 'gif' && el('div', { class: 'row' }, el('span', {}, tr('Ripeti ciclo')), seg(tr('Quante volte ripetere il ciclo'), [1, 2, 3, 5].map(n => [n, n + '×', tr('{0} secondi', num(D.anim.dur * n, 1))]), () => v.rep, x => { v.rep = x; re(); })),
    slider(v.format === 'gif' ? tr('Colori') : tr('Qualità'), '', { min: 20, max: 100, def: 80, unit: '%', shows: true, get: () => v.quality, set: x => { v.quality = x; saveUi(); } }),
    el('p', { class: 'note' }, no ? tr('Non riesco a scrivere questo formato a queste misure: scegli un altro file o un lato più corto.') : still ? tr('Tutti i movimenti sono a zero: alzane uno nella scheda Movimento.') : { mp4: tr('Per social, presentazioni e montaggio.'), webm: tr('Il più leggero, per i siti.'), gif: tr('Si ripete da sola ovunque, ma pesa: tienila piccola e, se puoi, con la grana ferma.') }[v.format] + ' ' + tr('Durata e movimento si regolano nella scheda Movimento.')),
    el('div', { style: 'margin-top:14px' }, b), stop);
}
const movesAtAll = () => { const a = D.anim, x = axisType(); return a.amt > 0 || a.orbit > 0 || x && a.flow !== 0 || x && a.spin !== 0 && !NOSPIN.includes(D.type) || a.grain && D.fx.grain.on; };
async function renderVideo(snap, { W, H, fps, format, quality, rep, signal, onProgress }) {
  const a = snap.anim, cyc = Math.max(2, Math.round(a.dur * fps)), scale = Math.max(W / snap.w, H / snap.h), cv = document.createElement('canvas'), eng = new Engine(cv);
  try {
    if (snap.img.id) { const o = await loadImg(snap.img.id); if (o) eng.setImage(snap.img.id, o.bmp); }
    return await makeVideo({ W, H, fps, frames: cyc * (format === 'gif' ? 1 : rep || 1), format, quality, signal, onProgress, draw: i => { if (eng.lost) throw new Error('contesto'); eng.view(snap, W, H, { x: 0, y: 0, scale, ...poseT(i % cyc / cyc, a) }); return cv; } });
  } finally { eng.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
async function runVideo() {
  if (busy) return; busy = true; const snap = clone(D), v = { ...ui.vid }, [W, H] = vidDim(v.size), was = playing, t0 = performance.now();
  setPlay(false); vidJob = new AbortController(); vidEl.b.disabled = true; vidEl.bar.hidden = vidEl.stop.hidden = false; vidShow(tr('Preparo i fotogrammi'), 0);
  try {
    const blob = await renderVideo(snap, { ...v, W, H, signal: vidJob.signal, onProgress: k => { const s = (performance.now() - t0) / 1000, left = s / k - s; vidShow(s > 2 && k > .03 && left > 1 ? tr('{0}%, circa {1} s', Math.round(k * 100), Math.ceil(left)) : `${Math.round(k * 100)}%`, k); } });
    vidEl.stop.hidden = true; vidShow(tr('Conferma il salvataggio'), 1);
    if (await deliver(blob, fname(v.format, W, H)) && logged('Esportato ' + VF[v.format].name, snap)) toast(tr('{0} esportato, {1} MB', VF[v.format].name, num(blob.size / 1e6, 1)));
  } catch (x) { if (x?.name === 'AbortError') toast(tr('Esportazione annullata')); else { console.error(x); toast(tr('Video non riuscito: prova un lato più corto o un altro formato')); } }
  vidJob = null; busy = false; if (was) setPlay(true); if (tab === 'esporta') build(); dirty();
}
let goBtn, shownTab;
function build() {
  binds = []; const y = pane.scrollTop, same = shownTab === tab, af = document.activeElement?.closest?.('#pane') && document.activeElement.getAttribute('aria-label');
  pane.replaceChildren(...TABS[tab]().filter(Boolean)); shownTab = tab; lenShown = list().length;
  for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.t === tab);
  pane.scrollTop = same ? y : 0; if (af && document.activeElement === document.body) [...pane.querySelectorAll('[aria-label]')].find(n => n.getAttribute('aria-label') === af)?.focus({ preventScroll: true });
  $('docname').value = D.name; $('size').textContent = `${D.w} × ${D.h}`; binds.push(() => {}); refreshTypeTiles();
}
const showTab = t => { tab = t; setImgEdit(false); mem.set('tab', t); closePop(); build(); };

/* ---------- formato ---------- */
function setSize(w, h, dpi = 72) { D.w = clamp(Math.round(w), 16, 12000); D.h = clamp(Math.round(h), 16, 12000); D.dpi = dpi; view.fit = true; commit(); build(); dirty(); }
function sizePop() {
  const inp = (v, l) => el('input', { class: 'inp', value: v, inputMode: 'numeric', 'aria-label': l }), w = inp(D.w, tr('Larghezza in pixel')), h = inp(D.h, tr('Altezza in pixel'));
  const use = () => { const a = parseInt(w.value), b = parseInt(h.value); if (a >= 16 && b >= 16) { setSize(a, b, a === D.w && b === D.h ? D.dpi : 72); closePop(); } else toast(tr('Inserisci due misure, da 16 a 12000 px')); };
  for (const n of [w, h]) n.addEventListener('keydown', e => e.key === 'Enter' && use());
  return el('div', {}, el('h3', {}, tr('Misura libera, in pixel')), el('div', { class: 'wh' }, w, el('button', { class: 'ic', title: tr('Scambia larghezza e altezza'), 'aria-label': tr('Scambia larghezza e altezza'), onclick: () => { setSize(D.h, D.w, D.dpi); closePop(); } }, svg('M3 6.500h11l-3-3M15 11.500H4l3 3')), h, btn(tr('Usa'), use)),
    SIZES.map(([g, l]) => [el('h3', {}, tr(g)), ...l.map(([n, a, b, dpi]) => el('button', { class: 'opt', role: 'menuitemradio', 'aria-checked': D.w === a && D.h === b, onclick: () => { setSize(a, b, dpi); closePop(); } }, tr(n), el('small', {}, `${a} × ${b}`)))]));
}

/* ---------- immagine di sfondo ---------- */
const imgWait = new Map(); let imgMiss = '';
// le miniature usano una copia piccola; in piena misura si tengono solo le ultime due immagini
function loadImg(id, small) {
  const key = small ? id + ':s' : id, hit = engine.imgs.get(key); if (hit) return Promise.resolve(hit);
  if (!imgWait.has(key)) imgWait.set(key, (async () => {
    try {
      const b = await Lib.getImage(id); let m = await Lib.decode(b); const cap = small ? 420 : Math.min(8192, engine.gl.getParameter(engine.gl.MAX_TEXTURE_SIZE)), k = cap / Math.max(m.width, m.height);
      if (k < 1) { const r = await createImageBitmap(m, { resizeWidth: Math.max(1, Math.round(m.width * k)), resizeHeight: Math.max(1, Math.round(m.height * k)), resizeQuality: 'high', premultiplyAlpha: 'none' }); m.close?.(); m = r; }
      engine.setImage(key, m); const all = [...engine.imgs.keys()].filter(k => k.endsWith(':s') === !!small && k !== key && k !== D.img.id); for (const k of all.slice(0, Math.max(0, all.length - (small ? 59 : 1)))) engine.dropImage(k); return engine.imgs.get(key);
    } catch (e) { return null; } finally { imgWait.delete(key); }
  })()); return imgWait.get(key);
}
function needImg() { const id = D.img.id; if (!id) { imgMiss = ''; return; } if (engine.imgs.get(id)) return; loadImg(id).then(o => { if (D.img.id !== id) return; imgMiss = o ? '' : id; if (tab === 'gradiente' && !arch) build(); refreshTypeTiles(); dirty(); }); }
function putBg(p) { const o = D.img; D.img = { ...(o.id ? o : { ...clone(DOC0.img), amt: 45 }), id: p.id, name: p.name, w: p.w, h: p.h, x: 0, y: 0, zoom: 100 }; imgMiss = ''; needImg(); commit(); if (tab !== 'gradiente') showTab('gradiente'); else build(); dirty(); $('imgsec')?.scrollIntoView({ block: 'start' }); }
async function setBg(file) { if (/json/.test(file.type)) return openJson(file); toast(tr('Carico l’immagine')); try { const p = await Lib.addImage(file); putBg(p); $('toast').classList.remove('on'); } catch (e) { console.error(e); toast(tr('Non riesco a leggere questa immagine. Prova con JPG, PNG o WebP')); } }
const MIXES = [['sopra', voce('Sopra')], ['luce', voce('Luce')], ['sovrapponi', voce('Contrasto')], ['colore', voce('Tinta|fusione')], ['mappa', voce('Mappa')], ['ombre', voce('Nelle ombre')], ['luci', voce('Nelle luci')], ['moltiplica', voce('Moltiplica')], ['scolora', voce('Scolora')]];
function picThumb(p, f) {
  const c = el('canvas', { width: 176, height: 112 }), b = el('button', { class: 'tile', title: p.name, 'aria-label': tr('Usa {0}', p.name), onclick: f }, c);
  loadImg(p.id, true).then(o => { if (!o) { b.classList.add('miss'); return; } const k = Math.max(176 / o.w, 112 / o.h); c.getContext('2d').drawImage(o.bmp, (176 - o.w * k) / 2, (112 - o.h * k) / 2, o.w * k, o.h * k); }); return b;
}
function imageSec() {
  const m = D.img, S = (l, k, o) => slider(l, 'img.' + k, o); mixTiles = [];
  if (!m.id) { const old = Lib.pics().slice(0, 4); return el('section', { id: 'imgsec' }, el('h2', {}, tr('Immagine di sfondo')), el('div', { class: 'btns', style: 'margin-top:2px' }, btn(tr('Aggiungi immagine'), () => $('fbg').click())), old.length > 0 && el('div', { class: 'tiles four', style: 'margin-top:10px' }, old.map(p => picThumb(p, () => putBg(p)))), el('p', { class: 'note' }, tr('Puoi anche trascinarla sul foglio o incollarla. Il gradiente le va sopra, e vetro, pixel e grana agiscono su tutti e due.'))); }
  mixTiles = MIXES.filter(([k]) => k !== 'mappa' || axisType()).map(([k, n]) => ({ k, n: tr(n), c: el('canvas', { width: 176, height: 112 }) }));
  const edit = btn('', () => setImgEdit(!imgEdit)), u = () => { edit.textContent = imgEdit ? tr('Fatto') : tr('Sposta sul foglio'); edit.classList.toggle('on', imgEdit); }; binds.push(u); u();
  const fill = () => D.img.fit === 'riempi', upd = () => { setImgPos(imgBox(D).x, imgBox(D).y); touch(); commit(); build(); };
  return el('section', { id: 'imgsec' }, el('h2', {}, tr('Immagine di sfondo'), el('button', { class: 'txt', onclick: () => { D.img = clone(DOC0.img); setImgEdit(false); commit(); build(); dirty(); } }, tr('Rimuovi'))),
    imgMiss === m.id && el('p', { class: 'note', style: 'margin:0 0 6px' }, tr('“{0}” non è disponibile su questo dispositivo. Aggiungila di nuovo: riprende la stessa posizione.', m.name)),
    segP(tr('Come sta sul foglio'), 'img.fit', [['riempi', tr('Riempi il foglio')], ['adatta', tr('Tutta intera')]]),
    slider(tr('Grandezza'), 'img.zoom', { min: fill() ? 100 : 10, max: 600, unit: '%', shows: true, set: v => { D.img.zoom = v; const b = imgBox(D); setImgPos(b.x, b.y); } }), S(tr('Rotazione'), 'rot', { unit: '°', shows: true }),
    el('div', { class: 'btns' }, edit, btn(tr('Centra'), () => { D.img.x = D.img.y = 0; upd(); }), btn(tr('Specchia'), () => { D.img.flip = !D.img.flip; upd(); }), btn(tr('Foglio come l’immagine'), () => { const k = Math.min(1, 6000 / Math.max(D.img.w, D.img.h)); D.img.zoom = 100; D.img.x = D.img.y = D.img.rot = 0; setSize(D.img.w * k, D.img.h * k); }, tr('Dà al foglio le proporzioni della foto')), btn(tr('Cambia immagine'), () => $('fbg').click())),
    el('p', { class: 'note' }, fill() ? tr('Se cambi la forma del foglio, l’immagine si ridimensiona e continua a coprirlo tutto.') : tr('Se cambi la forma del foglio, l’immagine resta tutta visibile. Attorno si vede il gradiente.')),
    el('h3', { class: 'sub' }, tr('Come si unisce il gradiente')),
    (() => { const bs = mixTiles.map(t => el('button', { class: 'tile', role: 'radio', onclick: () => { D.img.mix = t.k; if (D.img.amt < 20) D.img.amt = 60; touch(); commit(); } }, t.c, el('span', {}, t.n))), f = () => bs.forEach((b, i) => b.setAttribute('aria-checked', mixTiles[i]?.k === D.img.mix)); binds.push(f); f(); return el('div', { class: 'tiles', role: 'radiogroup', 'aria-label': tr('Unione fra gradiente e immagine') }, bs); })(),
    el('div', { style: 'height:8px' }), S(tr('Gradiente'), 'amt', { unit: '%' }), S(tr('Sfocatura'), 'blur'), S(tr('Saturazione'), 'sat'), S(tr('Luminosità'), 'bright'), S(tr('Contrasto'), 'contrast'), S(tr('Segue le onde'), 'warp', { dep: () => D.warp > 0 || D.swirl !== 0 }));
}

/* ---------- salvataggio ---------- */
let arch = null, archQ = '', stashed = '';
// il lavoro non salvato finisce da solo in cronologia: quando apri altro, ogni due minuti e quando lasci la pagina
function stash() { if (!D || !baseJ) return; const j = Lib.strip(D); if (j === baseJ || j === stashed) return; stashed = j; Lib.log(clone(D), 'bozza', Lib.item(curId)?.id); }
const logged = (why, doc) => { Lib.log(doc, why, Lib.item(curId)?.id); return true; };
function saveState() {
  const it = Lib.item(curId), del = it?.del, same = it && !del && Lib.strip(D) === Lib.strip(it.doc); mem.set('base', baseJ);
  $('state').textContent = !it && Lib.loading ? '' : same ? (Lib.pending ? (Lib.failed ? tr('Salvato qui, in attesa della rete') : Lib.mode === 'account' ? tr('Salvo') : tr('Salvato in questo browser')) : tr('Salvato')) : it && !del ? tr('Modificato') : tr('Non salvato');
  $('save').disabled = !!same; return same;
}
function freeName(n, id) { const used = new Set(Lib.items().filter(i => !i.del && i.id !== id).map(i => i.doc.name)); if (!used.has(n)) return n; const b = n.replace(/ \d+$/, ''); let k = 2; while (used.has(`${b} ${k}`)) k++; return `${b} ${k}`; }
function save({ copy, folder } = {}) {
  commit(); const it = Lib.item(curId), old = !copy && it && !it.del; if (old && folder === undefined && saveState()) return toast(tr('“{0}” è già salvato', D.name));
  if (!old) { D.name = freeName(['Senza titolo', tr('Senza titolo')].includes(D.name) ? tr('Gradiente') : D.name); curId = Lib.uid('g'); mem.set('cur', curId); commit(); }
  const x = folder !== undefined ? { folder } : !old && ui.folder && Lib.folders().includes(ui.folder) ? { folder: ui.folder } : {}; Lib.save(curId, D, x); Lib.log(clone(D), 'salvato', curId); baseJ = Lib.strip(D); saveState();
  $('docname').value = D.name; toast(Lib.mode === 'locale' && !GranaNative ? tr('“{0}” salvato in questo browser', D.name) : x.folder ? tr('“{0}” salvato in {1}', D.name, x.folder) : tr('“{0}” salvato', D.name));
}
const opt = (t, f, sm, on) => el('button', { class: 'opt', onclick: () => { closePop(); f(); }, ...(on === undefined ? {} : { 'aria-checked': on, role: 'menuitemradio' }) }, t, sm && el('small', {}, sm));
function savePop() {
  const it = Lib.item(curId), ok = it && !it.del; return el('div', {}, ok && opt(tr('Salva come nuovo'), () => save({ copy: true })), ok && opt(tr('Versioni di questo gradiente'), () => showArch('v:' + curId), String(Lib.hist().filter(h => h.src === curId).length)),
    el('h3', {}, tr('Salva in una raccolta')), Lib.folders().map(f => opt(f, () => save({ folder: f }), null, ok && it.folder === f)), newFolder(f => save({ folder: f })));
}
function newFolder(done) { const i = el('input', { class: 'inp', placeholder: tr('Nuova raccolta'), 'aria-label': tr('Nome della nuova raccolta'), maxLength: 40 }), go = () => { const n = i.value.trim(); if (!n) return i.focus(); Lib.addFolder(n); closePop(); done?.(n); }; i.addEventListener('keydown', e => e.key === 'Enter' && go()); return el('div', { class: 'new' }, i, btn(tr('Crea'), go)); }
let libT; function libChanged(c) { if (c === 'pieno') return toast(tr('Lo spazio per le immagini è finito: eliminane qualcuna in Archivio, Immagini')); clearTimeout(libT); libT = setTimeout(() => { if (!D) return; saveState(); if (arch) buildArch(); else if (tab === 'modelli' && (c === 'prefs')) build(); else if (tab === 'gradiente' && c === 'pics' && !D.img.id && !live) build(); if (imgMiss && c === 'pics') { imgMiss = ''; needImg(); } }, 60); }

/* ---------- archivio ---------- */
const dayKey = t => { const d = new Date(t), n = new Date(), z = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), g = Math.round((z(n) - z(d)) / 864e5); return g <= 0 ? tr('Oggi') : g === 1 ? tr('Ieri') : d.toLocaleDateString(Lingua.locale, { weekday: g < 7 ? 'long' : undefined, day: 'numeric', month: 'long', year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric' }); };
const hour = t => new Date(t).toLocaleTimeString(Lingua.locale, { hour: '2-digit', minute: '2-digit' }), up1 = t => t[0].toUpperCase() + t.slice(1), when = t => { const k = dayKey(t); return k === tr('Oggi') || k === tr('Ieri') ? `${k}, ${hour(t)}` : k; };
function showArch(v) { closePop(); setImgEdit(false); const was = arch; arch = v; $('arch').hidden = !v; $('app').classList.toggle('lib', !!v); $('arch-btn').setAttribute('aria-expanded', !!v); if (v) { if (playing) setPlay(false); if (was !== v) archQ = ''; buildArch(true); if (!was) $('arch').querySelector('nav [aria-current=true]')?.focus({ preventScroll: true }); } else { build(); dirty(); if (was) $('arch-btn').focus({ preventScroll: true }); } }
// conferma in due tempi per ciò che non si può annullare
const sure = (at, text, label, f) => openPop(at, el('div', {}, el('p', { class: 'note', style: 'margin:0 0 4px' }, text), el('div', { class: 'btns' }, (() => { const b = btn(label, () => { closePop(); f(); }); b.classList.add('on'); return b; })(), btn(tr('Annulla|rinuncia'), closePop))));
function openItem(it) { showArch(null); load(it.doc, false, it.id); }
function openHist(h) { const it = h.src && Lib.item(h.src); showArch(null); load(h.doc, false, it && !it.del ? it.id : null); if (it && !it.del) { baseJ = Lib.strip(it.doc); stashed = Lib.strip(D); saveState(); } }
function rename(it, at) { const i = el('input', { class: 'inp', value: it.doc.name, maxLength: 60, 'aria-label': tr('Nuovo nome') }), go = () => { const n = i.value.trim(); closePop(); if (!n || n === it.doc.name) return; const clean = it.id === curId && Lib.strip(D) === Lib.strip(it.doc), d = { ...it.doc, name: n }; Lib.patch(it.id, { json: JSON.stringify(d), ts: it.ts + 1 }); if (it.id === curId) { D.name = n; if (clean) baseJ = Lib.strip(D); commit(); } }; i.addEventListener('keydown', e => e.key === 'Enter' && go()); openPop(at, el('div', { class: 'new' }, i, btn(tr('Rinomina'), go))); i.select(); }
function trash(it) { Lib.patch(it.id, { del: Date.now() }); toast(tr('“{0}” spostato nel cestino', it.doc.name)); $('toast').append(el('button', { class: 'undo', onclick: () => { Lib.patch(it.id, { del: 0 }); $('toast').classList.remove('on'); } }, tr('Annulla'))); }
function itemMenu(it, at) {
  return el('div', {}, opt(tr('Apri'), () => openItem(it)), opt(tr('Rinomina'), () => rename(it, at)), opt(tr('Duplica'), () => { Lib.save(Lib.uid('g'), { ...it.doc, name: freeName(it.doc.name) }, { folder: it.folder || '', fav: 0 }); }), opt(tr('Versioni'), () => showArch('v:' + it.id), String(Lib.hist().filter(h => h.src === it.id).length)), opt(tr('Sposta nel cestino'), () => trash(it)),
    el('h3', {}, tr('Raccolta')), opt(tr('Nessuna'), () => Lib.patch(it.id, { folder: '' }), null, !it.folder), Lib.folders().map(f => opt(f, () => Lib.patch(it.id, { folder: f }), null, it.folder === f)), newFolder(f => Lib.patch(it.id, { folder: f })));
}
const expWhy = w => { const m = /^Esportato (.+)$/.exec(w); return m ? ['Esportato {0}', m[1]] : [w]; }; // in archivio il motivo resta scritto in italiano, si traduce qui; tr('Esportato {0}')
// la miniatura tiene le proporzioni vere del foglio
function card(doc, key, title, meta, click, o = {}) {
  const k = Math.min(400 / doc.w, 280 / doc.h), w = Math.max(24, Math.round(doc.w * k)), h = Math.max(24, Math.round(doc.h * k)), c = thumbEl(coarse(doc), 'a' + key, w, h), more = o.menu && el('button', { class: 'ic more', title: tr('Altro'), 'aria-label': tr('Altro: {0}', title), 'aria-haspopup': 'true', onclick: () => popAt === more ? closePop() : openPop(more, o.menu(more)) }, svg(MORE));
  const b = el('button', { class: 'open', onclick: click, 'aria-label': tr('Apri {0}', title) }, c); if (doc.anim.on) hoverPlay(b, coarse(doc), w, h);
  return el('article', { class: 'card' + (o.cur ? ' cur' : '') }, b, o.star, el('div', { class: 'cap' }, el('div', {}, el('strong', {}, title, doc.anim.on && svg(PLAY)), el('small', {}, meta)), more));
}
function buildArch(fresh) {
  const root = $('arch'), y = fresh ? 0 : root.querySelector('.list')?.scrollTop || 0, af = document.activeElement?.id === 'aq', caret = af && document.activeElement.selectionStart, all = Lib.items(), live = all.filter(i => !i.del), dead = all.filter(i => i.del), hist = Lib.hist(), favs = PRESETS.map((p, i) => [p, i]).filter(([p]) => Lib.favs().includes(p.name)), pics = Lib.pics(), folders = Lib.folders();
  if (arch.startsWith('r:') && !folders.includes(arch.slice(2))) arch = 'tutti'; const ver = arch.startsWith('v:') && Lib.item(arch.slice(2)); if (arch.startsWith('v:') && !ver) arch = 'tutti';
  const fol = arch.startsWith('r:') ? arch.slice(2) : ''; if (!ver) { ui.folder = fol; saveUi(); }
  const nav = (k, t, n) => el('button', { 'aria-current': arch === k, onclick: () => showArch(k) }, el('span', {}, t), el('small', {}, n || ''));
  const find = t => !archQ || t.toLocaleLowerCase().includes(archQ.toLocaleLowerCase()), by = ui.sort === 'nome' ? (a, b) => a.doc.name.localeCompare(b.doc.name, Lingua.locale, { numeric: true }) : (a, b) => b.ts - a.ts;
  const own = l => l.filter(i => find(i.doc.name + ' ' + (i.folder || ''))).sort(by).map(it => card(it.doc, it.id + it.ts, it.doc.name, `${when(it.ts)} · ${it.doc.w} × ${it.doc.h}`, () => openItem(it), { cur: it.id === curId, star: star(it.fav, it.doc.name, () => Lib.patch(it.id, { fav: it.fav ? 0 : 1 })), menu: at => itemMenu(it, at) }));
  const none = (a, b) => el('div', { class: 'none' }, el('strong', {}, a), b && el('p', {}, b)), grid = c => el('div', { class: 'cards' }, c), acts = [], body = []; let title;
  if (arch === 'tutti' || fol) {
    title = fol || tr('Tutti i gradienti'); const l = own(fol ? live.filter(i => i.folder === fol) : live);
    body.push(l.length ? grid(l) : Lib.loading ? none(tr('Carico l’archivio')) : archQ ? none(tr('Nessun gradiente con questo nome')) : fol ? none(tr('Raccolta vuota'), tr('Quando salvi da qui in poi, i gradienti nuovi finiscono in questa raccolta. Per spostarne uno usa il menu della sua scheda.')) : none(tr('Qui non c’è ancora niente'), tr('Premi Salva mentre lavori a un gradiente: resta modificabile, con tutte le sue versioni.')));
    if (fol) acts.push((() => { const b = btn(tr('Elimina raccolta'), () => sure(b, tr('I gradienti restano in archivio, sparisce solo la raccolta.'), tr('Elimina raccolta'), () => { Lib.delFolder(fol); showArch('tutti'); })); return b; })());
  } else if (arch === 'preferiti') {
    title = tr('Preferiti'); const l = own(live.filter(i => i.fav)), m = favs.filter(([p]) => find(nome(p.name))).map(([p, i]) => card(p, 'm' + i, nome(p.name), tr('Modello'), () => { showArch(null); load(fromModel(p), true); }, { star: star(true, nome(p.name), () => Lib.fav(p.name)) }));
    if (!l.length && !m.length) body.push(none(archQ ? tr('Nessun preferito con questo nome') : tr('Nessun preferito'), archQ ? '' : tr('Tocca la stella su un tuo gradiente o su un modello.'))); if (l.length) body.push(m.length ? el('h3', {}, tr('Tuoi')) : null, grid(l)); if (m.length) body.push(l.length ? el('h3', {}, tr('Modelli')) : null, grid(m));
  } else if (arch === 'cronologia' || ver) {
    title = ver ? tr('Versioni di “{0}”', ver.doc.name) : tr('Cronologia'); const l = hist.filter(h => (!ver || h.src === ver.id) && find(h.doc.name)); let day;
    for (const h of l) { const k = up1(dayKey(h.ts)); if (k !== day) { day = k; body.push(el('h3', {}, k), grid([])); } const it = h.src && Lib.item(h.src); body[body.length - 1].append(card(h.doc, h.id + h.ts, h.doc.name, `${hour(h.ts)} · ${{ salvato: tr('Salvato'), bozza: it ? tr('Modifiche non salvate') : tr('Non salvato') }[h.why] || tr(...expWhy(h.why))}`, () => openHist(h), { menu: () => el('div', {}, opt(tr('Apri'), () => openHist(h)), opt(tr('Salva come nuovo'), () => { const n = freeName(h.doc.name); Lib.save(Lib.uid('g'), { ...h.doc, name: n }); toast(tr('“{0}” salvato', n)); }), opt(tr('Togli dalla cronologia'), () => Lib.unlog(h.id))) })); }
    if (!l.length) body.push(none(archQ ? tr('Niente con questo nome') : tr('Cronologia vuota'), archQ ? '' : tr('Qui si conserva da solo quello che salvi, esporti o lasci a metà.'))); else if (!ver) acts.push((() => { const b = btn(tr('Svuota'), () => sure(b, tr('Spariscono le bozze e le versioni precedenti. I gradienti salvati restano. Non si può annullare.'), tr('Svuota cronologia'), () => Lib.clearHist())); return b; })());
    if (ver) acts.push(btn(tr('Torna all’archivio'), () => showArch('tutti')));
  } else if (arch === 'immagini') {
    title = tr('Immagini'); const used = new Set([...all, ...hist].map(r => r.doc.img.id)); used.add(D.img.id); const l = pics.filter(p => find(p.name));
    body.push(l.length ? grid(l.map(p => { const more = el('button', { class: 'ic more', title: tr('Elimina'), 'aria-label': tr('Elimina {0}', p.name), onclick: () => sure(more, used.has(p.id) ? tr('“{0}” è usata in almeno un gradiente o in cronologia: lì resterebbe solo il gradiente. Non si può annullare.', p.name) : tr('“{0}” non è usata da nessuna parte. Non si può annullare.', p.name), tr('Elimina immagine'), () => { Lib.delImage(p.id); engine.dropImage(p.id + ':s'); }) }, svg(X)), t = picThumb(p, () => { showArch(null); putBg(p); }); t.className = 'open'; return el('article', { class: 'card' }, t, el('div', { class: 'cap' }, el('div', {}, el('strong', {}, p.name), el('small', {}, `${p.w} × ${p.h} · ${tr('{0} MB', num(p.bytes / 1e6, 1))}${used.has(p.id) ? '' : ' · ' + tr('non usata')}`)), more)); })) : none(archQ ? tr('Nessuna immagine con questo nome') : tr('Nessuna immagine'), archQ ? '' : tr('Quelle che metti come sfondo restano qui, pronte da riusare.')));
  } else {
    title = tr('Cestino'); const l = dead.filter(i => find(i.doc.name)).sort((a, b) => b.del - a.del);
    body.push(l.length ? grid(l.map(it => card(it.doc, it.id + it.ts, it.doc.name, tr('Eliminato: {0}', when(it.del)), () => { Lib.patch(it.id, { del: 0 }); toast(tr('“{0}” è di nuovo in archivio', it.doc.name)); }, { menu: at => el('div', {}, opt(tr('Ripristina'), () => Lib.patch(it.id, { del: 0 })), el('button', { class: 'opt', onclick: () => sure(at, tr('“{0}” e le sue versioni spariscono. Non si può annullare.', it.doc.name), tr('Elimina per sempre'), () => Lib.drop(it.id)) }, tr('Elimina per sempre'))) }))) : none(archQ ? tr('Niente con questo nome') : tr('Cestino vuoto'), archQ ? '' : tr('Quello che elimini resta qui finché non lo svuoti tu.')));
    if (dead.length) acts.push((() => { const b = btn(tr('Svuota'), () => sure(b, dead.length === 1 ? tr('Un gradiente sparisce con le versioni. Non si può annullare.') : tr('{0} gradienti spariscono con le versioni. Non si può annullare.', dead.length), tr('Svuota cestino'), () => dead.forEach(i => Lib.drop(i.id)))); return b; })());
  }
  const q = el('input', { id: 'aq', class: 'inp', type: 'search', placeholder: tr('Cerca'), 'aria-label': tr('Cerca in {0}', title), value: archQ, oninput: e => { archQ = e.target.value; buildArch(); } });
  const st = Lib.mode === 'account' ? Lib.unread ? tr('L’account non risponde: vedi la copia di questo browser') : Lib.failed && Lib.pending ? tr('{0} modifiche al sicuro qui, in attesa della rete', Lib.pending) : Lib.pending ? tr('Salvo nel tuo account') : tr('Salvato nel tuo account') : GranaNative ? tr('Salvato su questo Mac') : Lib.mode === 'locale' ? tr('Salvato solo in questo browser') : tr('Mi collego al tuo account');
  const addB = el('button', { class: 'add', onclick: () => openPop(addB, newFolder(f => showArch('r:' + f)), null, true) }, tr('Nuova raccolta'));
  root.replaceChildren(el('nav', { 'aria-label': tr('Sezioni dell’archivio') }, nav('tutti', tr('Tutti'), live.length), nav('preferiti', tr('Preferiti'), live.filter(i => i.fav).length + favs.length), nav('cronologia', tr('Cronologia'), hist.length), nav('immagini', tr('Immagini'), pics.length), nav('cestino', tr('Cestino'), dead.length), el('h3', {}, tr('Raccolte')), folders.map(f => nav('r:' + f, f, live.filter(i => i.folder === f).length)), addB,
      el('div', { class: 'foot' }, el('p', {}, st), el('button', { class: 'add', onclick: backup, title: tr('Un solo file con gradienti, raccolte, preferiti e immagini') }, tr('Scarica una copia')), el('button', { class: 'add', onclick: () => $('fjson').click() }, tr('Importa un file')))),
    el('div', { class: 'main' }, el('header', {}, el('h2', {}, title), q, ['tutti'].includes(arch) || fol ? seg(tr('Ordina'), [['data', tr('Recenti')], ['nome', tr('Nome')]], () => ui.sort || 'data', v => { ui.sort = v; saveUi(); buildArch(); }) : null, acts, el('button', { class: 'ic', title: tr('Chiudi (Esc)'), 'aria-label': tr('Chiudi l’archivio'), onclick: () => showArch(null) }, svg(X))), el('div', { class: 'list' }, body.filter(Boolean))));
  root.querySelector('.list').scrollTop = y; if (af) { const n = $('aq'); n.focus(); n.setSelectionRange(caret, caret); }
}

/* file di progetto e copia dell'archivio: le immagini viaggiano dentro */
const dataUrl = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
const fromUrl = u => { const [h, b] = u.split(','), t = /^data:(image\/(?:png|jpeg|webp));base64$/.exec(h); if (!t) throw new Error('immagine'); return new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: t[1] }); };
async function packImgs(ids) { const o = {}; let miss = 0; for (const id of new Set(ids.filter(Boolean))) try { o[id] = { name: Lib.pics().find(p => p.id === id)?.name || '', data: await dataUrl(await Lib.getImage(id)) }; } catch { miss++; } return [o, miss]; }
async function unpackImgs(o) { const map = {}; for (const [id, v] of Object.entries(o || {})) try { const b = fromUrl(v.data); const f = new File([b], (v.name || tr('Immagine')) + '.img', { type: b.type }); map[id] = (await Lib.addImage(f)).id; } catch {} return map; }
const reImg = (d, map) => d?.img?.id && map[d.img.id] ? { ...d, img: { ...d.img, id: map[d.img.id] } } : d;
async function saveProject() { const [immagini, miss] = await packImgs([D.img.id]); if (await deliver(new Blob([JSON.stringify(D.img.id ? { ...D, immagini } : D)], { type: 'application/json' }), fname(GranaNative ? 'grana' : 'json'))) toast(miss ? tr('Progetto salvato, ma senza l’immagine di sfondo: qui non è disponibile') : tr('Progetto salvato')); }
async function backup() {
  toast(tr('Preparo la copia')); const it = Lib.items(), [immagini, miss] = await packImgs(it.map(i => i.doc.img.id)), d = new Date(), o = { grana: 'archivio', v: 1, items: it.map(({ json, ...r }) => r), preferiti: Lib.favs(), raccolte: Lib.folders(), immagini };
  if (await deliver(new Blob([JSON.stringify(o)], { type: 'application/json' }), `${tr('archivio-grana')}-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`)) toast((it.length === 1 ? tr('Copia salvata: un gradiente') : tr('Copia salvata: {0} gradienti', it.length)) + (miss ? ' · ' + tr('{0} immagini non disponibili', miss) : ''));
}
async function openJson(f) {
  try {
    const j = JSON.parse(await f.text()); if (!j || typeof j !== 'object') throw 0; const map = await unpackImgs(j.immagini);
    if (j.grana === 'archivio' && Array.isArray(j.items)) { // si aggiunge, non si sostituisce: vince sempre la versione più recente
      let n = 0; for (const r of j.items) { if (typeof r?.id !== 'string' || !/^[\w-]{1,60}$/.test(r.id) || !r.doc?.type) continue; const o = Lib.item(r.id); if (o && o.ts >= (+r.ts || 0)) continue; Lib.save(r.id, normalize(reImg(r.doc, map)), {}); Lib.patch(r.id, { ts: +r.ts || Date.now(), made: +r.made || Date.now(), fav: r.fav ? 1 : 0, folder: typeof r.folder === 'string' ? r.folder.slice(0, 40) : '', del: +r.del || 0 }); n++; }
      for (const m of j.preferiti || []) if (PRESETS.some(p => p.name === m) && !Lib.favs().includes(m)) Lib.fav(m); for (const r of j.raccolte || []) if (typeof r === 'string' && r && !Lib.folders().includes(r)) Lib.addFolder(r.slice(0, 40));
      showArch('tutti'); return toast(!n ? tr('Era già tutto in archivio') : n === 1 ? tr('Un gradiente importato') : tr('{0} gradienti importati', n));
    }
    if (!j.type) throw 0; if (arch) showArch(null); load(reImg(j, map)); toast(tr('“{0}” aperto', D.name));
  } catch (e) { console.error(e); toast(tr('Questo file non è un progetto né una copia di Grana')); }
}

/* ---------- esportazione ---------- */
let dl = null, dlReady = !window.claude?.use;
const fname = (ext, w = Math.round(D.w * ui.exp.scale), h = Math.round(D.h * ui.exp.scale)) => fileName(D.name) + (/json|grana/.test(ext) ? '' : `-${w}x${h}`) + '.' + ext;
async function deliver(blob, filename) {
  if (GranaNative) { try { const p = await GranaNative.save(blob, filename); if (!p) toast(tr('Esportazione annullata')); return !!p; } catch (e) { toast(tr('Salvataggio non riuscito: {0}', e?.message || e)); return false; } }
  if (window.claude?.use) {
    if (!dlReady) dl = await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 8000))]).catch(() => null);
    if (!dl) { toast(tr('Qui non è possibile scaricare file. Apri l’artefatto su claude.ai con il tuo account')); return false; }
    try { await dl.save({ filename, data: blob }); return true; } catch (e) {
      const m = { declined: tr('Esportazione annullata'), rate_limited: tr('C’è già una richiesta di salvataggio aperta. Riprova tra poco'), too_large: tr('File troppo grande: riduci la scala'), host_unavailable: tr('Questa app non può salvare file. Apri l’artefatto nel browser'), extension_not_enabled: tr('Questo formato non è disponibile qui'), rejected_extension: tr('Questo formato non è disponibile qui') }[e?.code]; toast(m || tr('Salvataggio non riuscito')); return false;
    }
  }
  const a = el('a', { href: URL.createObjectURL(blob), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4); return true;
}
let busy = false;
async function runExport() {
  if (busy) return; busy = true; const b = goBtn, lab = b.firstChild, t = lab.textContent, bar = el('i'), snap = clone(D), e = { ...ui.exp, pose }; b.disabled = true; b.append(bar); lab.textContent = tr('Preparo il file');
  try {
    if (snap.img.id) await loadImg(snap.img.id); const blob = await makeFile(engine, snap, e, k => bar.style.setProperty('--k', k)); lab.textContent = tr('Conferma il salvataggio');
    if (await deliver(blob, fname(e.format)) && logged('Esportato ' + FORMATS[e.format].name, snap)) toast(tr('{0} esportato, {1} MB', FORMATS[e.format].name, num(blob.size / 1e6, 1)));
  } catch (x) { toast({ formato: tr('Qui non riesco a scrivere WebP a questa misura. Usa PNG o JPG'), float: tr('Questa scheda video non supporta l’export a 16 bit. Usa PNG'), memoria: tr('Memoria insufficiente per questa misura: riduci la scala') }[x.message] || tr('Esportazione non riuscita: riduci la scala e riprova')); }
  busy = false; b.disabled = false; bar.remove(); lab.textContent = t; dirty();
}
async function copyImage() {
  if (busy) return; busy = true; const s = Math.min(1, Math.sqrt(16e6 / (D.w * D.h)));
  try { if (GranaNative) await GranaNative.copyPNG(await makeFile(engine, clone(D), { format: 'png', scale: s, pose })); else await navigator.clipboard.write([new ClipboardItem({ 'image/png': makeFile(engine, clone(D), { format: 'png', scale: s, pose }) })]); toast(tr('PNG copiato negli appunti')); } catch { toast(tr('Il browser qui non permette di copiare immagini: usa Esporta PNG')); }
  busy = false; dirty();
}

/* ---------- avvio ---------- */
const shortcuts = () => el('div', {}, el('h3', {}, tr('Scorciatoie')), [[tr('Variante'), 'R'], [tr('Riproduci o ferma'), 'P'], [tr('Maniglie'), 'H'], [tr('Senza texture, tieni premuto'), 'T'], [tr('Adatta alla finestra'), '0'], [tr('Pixel reali, 100%'), '1'], [tr('Aggiungi un punto'), tr('Doppio clic')], [tr('Duplica un punto'), tr('Alt + trascina')], [tr('Rimuovi il punto'), tr('Canc')], [tr('Sposta la vista'), tr('Spazio + trascina')], [tr('Zoom'), tr('⌘ + rotella')], [tr('Regolazione fine'), tr('⇧ + trascina etichetta')], [tr('Salva'), '⌘S'], [tr('Archivio'), 'A']].map(([a, b]) => el('div', { class: 'opt', style: 'padding:0;background:none;height:26px' }, a, el('small', {}, b))),
  !GranaNative && [el('h3', {}, tr('Lingua')), [[null, tr('Come il sistema')], ...LINGUE].map(([k, n]) => el('button', { class: 'opt', role: 'menuitemradio', 'aria-checked': Lingua.chosen === k, onclick: () => { commit(); if (Lingua.chosen !== k) Lib.keepNow().then(() => Lingua.set(k)); } }, n))]);
function wire() {
  $('undo').onclick = () => go(-1); $('redo').onclick = () => go(1); $('vary').onclick = vary;
  $('varyopt').onclick = toggle($('varyopt'), () => el('div', {}, el('h3', {}, tr('Cosa cambia a ogni variante')), [['colori', tr('Colori')], ['forma', tr('Forma')], ['texture', tr('Texture')]].map(([k, n]) => { const b = el('button', { class: 'sw', role: 'switch', 'aria-label': n, 'aria-checked': ui.vary[k], onclick: () => { ui.vary[k] = !ui.vary[k]; b.setAttribute('aria-checked', ui.vary[k]); saveUi(); } }); return el('div', { class: 'opt', style: 'padding:0;background:none' }, n, b); })));
  $('size').onclick = toggle($('size'), sizePop); $('arch-btn').onclick = () => showArch(arch ? null : 'tutti'); $('save').onclick = () => save(); $('saveopt').onclick = toggle($('saveopt'), savePop);
  const dn = $('docname'); dn.oninput = () => { D.name = dn.value || tr('Senza titolo'); }; dn.onblur = () => { dn.value = D.name; commit(); }; dn.onkeydown = e => e.key === 'Enter' && dn.blur();
  $('tabs').onclick = e => { const b = e.target.closest('button'); if (b) showTab(b.dataset.t); };
  $('tabs').onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { const k = Object.keys(TABS); showTab(k[(k.indexOf(tab) + d + k.length) % k.length]); $('tabs').children[k.indexOf(tab)].focus(); } };
  const c = () => [stage.clientWidth / 2, stage.clientHeight / 2]; $('zin').onclick = () => zoomAt(1.25, ...c()); $('zout').onclick = () => zoomAt(.8, ...c()); $('zval').onclick = () => view.fit ? zoom100() : zoomFit();
  $('play').onclick = () => setPlay(!playing);
  $('hands').onclick = () => { if (playing) { setPlay(false); showH = true; } else showH = !showH; $('hands').setAttribute('aria-pressed', showH); dirty(); };
  const cmp = $('cmp'), hold = on => { bare = on; cmp.classList.toggle('on', on); dirty(); }; cmp.onpointerdown = e => { cmp.setPointerCapture(e.pointerId); hold(true); }; cmp.onpointerup = cmp.onpointercancel = () => hold(false);
  const S = [['auto', '', tr('Come il tema')], ['#0b0b0b', '#0b0b0b', tr('Nero')], ['#777777', '#777777', tr('Grigio medio')], ['#ffffff', '#ffffff', tr('Bianco')]], sb = $('surround'), setS = v => { ui.surround = v; saveUi(); stage.style.background = v === 'auto' ? '' : v; [...sb.children].forEach((b, i) => b.setAttribute('aria-checked', S[i][0] === v)); };
  sb.append(...S.map(([v, c, n]) => el('button', { role: 'radio', title: tr('Sfondo di lavoro: {0}', n), 'aria-label': n, onclick: () => setS(v) }, el('i', { style: 'background:' + (c || 'linear-gradient(135deg,#fff 50%,#222 50%)') })))); setS(ui.surround);
  const hb = el('button', { class: 'ic', title: tr('Scorciatoie'), 'aria-label': tr('Scorciatoie') }, svg('M3 5.500h12v7H3zM5.500 8h.01M8 8h.01M10.500 8h.01M13 8h.01M6.500 10.500h5')); hb.onclick = toggle(hb, shortcuts); $('dock').append(hb);
  $('fimg').onchange = e => { const f = e.target.files[0]; if (f) fromImage(f); e.target.value = ''; }; $('fbg').onchange = e => { const f = e.target.files[0]; if (f) setBg(f); e.target.value = ''; }; $('fjson').onchange = e => { const f = e.target.files[0]; if (f) openJson(f); e.target.value = ''; };
  const drop = $('dropmsg'), zone = e => { const [a, b] = drop.children, r = b.getBoundingClientRect(), on = !b.hidden && e.clientX >= r.left; a.classList.toggle('on', !on); b.classList.toggle('on', on); return on; };
  addEventListener('dragover', e => { if (![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); if (arch) return; const js = /json/.test(e.dataTransfer.items[0]?.type || ''); if (drop.hidden) { drop.hidden = false; drop.children[1].hidden = js; drop.children[0].textContent = js ? tr('Rilascia per aprire il progetto') : tr('Usa come immagine di sfondo'); } zone(e); });
  addEventListener('dragleave', e => { if (!e.relatedTarget) drop.hidden = true; });
  addEventListener('drop', e => { if (![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); const cols = !drop.hidden && zone(e); drop.hidden = true; const f = e.dataTransfer.files[0]; if (!f) return; if (/json/.test(f.type + f.name)) openJson(f); else if (arch) toast(tr('Apri un gradiente, poi trascina qui l’immagine')); else cols ? fromImage(f) : setBg(f); });
  addEventListener('paste', e => { const f = [...e.clipboardData.files].find(f => /^image/.test(f.type)); if (f && !arch) { e.preventDefault(); setBg(f); } });
  addEventListener('keydown', e => {
    const f = /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range', m = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
    if (e.key === 'Escape') { if (!$('pop').hidden) closePop(); else if (arch) showArch(null); else if (imgEdit) setImgEdit(false); else select(-1); return; }
    if (m && k === 's') { e.preventDefault(); if (!e.repeat) save(); return; }
    if (f) return; if (k === 'a' && !m && !e.altKey && !e.repeat) { showArch(arch ? null : 'tutti'); return; } if (arch) return;
    if (m && k === 'z') { e.preventDefault(); go(e.shiftKey ? 1 : -1); } else if (m && k === 'y') { e.preventDefault(); go(1); }
    else if (m || e.altKey) return;
    else if (k === ' ' && !/^(BUTTON|INPUT)$/.test(e.target.tagName) || k === ' ' && e.target.closest('#handles')) { e.preventDefault(); setSpace(true); }
    else if (k === 'r' && !e.repeat) vary(); else if (k === 'h' && !e.repeat) $('hands').click(); else if (k === 't' && !e.repeat) hold(true); else if (k === 'p' && !e.repeat) setPlay(!playing); else if (k === '0') zoomFit(); else if (k === '1') zoom100();
    else if ((e.key === 'Delete' || e.key === 'Backspace') && sel >= 0) { e.preventDefault(); removeAt(sel); }
  });
  addEventListener('keyup', e => { if (e.key === ' ' || e.code === 'Space') setSpace(false); if (e.key.toLowerCase() === 't') hold(false); });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => stage.classList.remove('quiet'), true);
  addEventListener('blur', () => { setSpace(false); stage.classList.remove('quiet'); if (bare) hold(false); });
  if (GranaNative) { const free = e => !e.button && !e.target.closest('button,input,label'); $('bar').addEventListener('mousedown', e => { if (free(e)) GranaNative.call(e.detail === 2 ? 'titleDouble' : 'drag'); }); }
  new ResizeObserver(() => dirty()).observe(stage); matchMedia(`(resolution:${devicePixelRatio}dppx)`).addEventListener?.('change', dirty);
}

function start(h) {
  Lingua.page();
  try { engine = new Engine($('gl')); } catch (e) { console.error(e); const f = $('fatal'); f.hidden = false; f.textContent = tr('Questo browser non riesce ad avviare la grafica WebGL 2. Prova con una versione aggiornata di Chrome, Safari o Firefox, con l’accelerazione hardware attiva.'); }
  engine && (engine.onrestore = () => { cache.clear(); build(); dirty(); });
  D = normalize(h?.doc || mem.get('draft', null) || fromModel(PRESETS[0])); curId = mem.get('cur', null); baseJ = mem.get('base', '') || Lib.strip(D); if (!TABS[tab]) tab = 'gradiente';
  if (!engine) return; ready = Lib.init(libChanged); wire(); syncPlay(); needImg(); commit(); build(); dirty();
  if (!GranaNative) try { const a = JSON.parse(sessionStorage.getItem('grana.arriva')); sessionStorage.removeItem('grana.arriva'); if (a) window.GranaApp.open(a.modello ? fromModel(PRESETS.find(p => p.name === a.modello)) : a); } catch {} // il gradiente fatto sul sito
  setInterval(() => stash(true), 120000); addEventListener('visibilitychange', () => { if (document.hidden) stash(true); });
  if (window.claude?.use) { window.claude.use('downloads').then(d => { dl = d; dlReady = true; }).catch(() => { dlReady = true; }); }
}
/* ---------- quello che il resto del mondo può usare: menu dell'app per Mac e agenti (agent.js) ---------- */
function describe({ type, fx, move }) { // legge i comandi dal pannello stesso: un tipo o un effetto nuovo compare qui da solo
  const D0 = D, b0 = binds, out = []; catalog = out; binds = [];
  try {
    D = normalize({ ...clone(D), type: type || D.type });
    if (move) TABS.movimento(); else if (type) TABS.gradiente(); else if (fx && ENUM[`fx.${fx}.kind`]) for (const k of ENUM[`fx.${fx}.kind`]) { D.fx[fx].kind = k; TABS.texture(); } else TABS.texture();
  } finally { D = D0; binds = b0; catalog = null; } build();
  const seen = new Set(); return out.filter(c => { const k = c.path || 'fx:' + c.fx; if (seen.has(k) || type && c.fx || type && c.path?.startsWith('fx.') || fx && !(c.path?.startsWith(`fx.${fx}.`))) return false; seen.add(k); return true; });
}
window.GranaApp = {
  get ready() { return ready; },
  get doc() { return clone(D); }, get engine() { return engine; }, get busy() { return busy; }, set busy(v) { busy = v; }, get curId() { return Lib.item(curId) ? curId : null; }, get saved() { return !!saveState(); }, TYPES, describe, convert, poseT, renderVideo, loadImg, applyColors: applyColorsKeep, setBg: putBg, deliver, fname, toast,
  open(doc, id = null) { if (arch) showArch(null); load(doc, false, id); if (!id) baseJ = 'agente'; }, // baseJ diverso: se poi si cambia gradiente, questo resta in Cronologia
  replace(doc) { if (arch) showArch(null); if (!doc.img.id) setImgEdit(false); D = normalize(doc); sel = -1; closePop(); needImg(); syncPlay(); commit(); build(); dirty(); },
  vary(what) { const o = ui.vary; ui.vary = what; try { vary(); } finally { ui.vary = o; } }, undo: go, save, logged,
  cmd: {
    undo() { const a = document.activeElement; /^(INPUT|TEXTAREA)$/.test(a?.tagName) && a.type !== 'range' ? document.execCommand('undo') : arch || go(-1); }, redo() { const a = document.activeElement; /^(INPUT|TEXTAREA)$/.test(a?.tagName) && a.type !== 'range' ? document.execCommand('redo') : arch || go(1); },
    open: () => $('fjson').click(), save: () => save(), saveAs: () => save({ copy: true }), project: saveProject, backup, export() { if (arch) showArch(null); showTab('esporta'); }, copyImage, image: () => $('fbg').click(),
    archive: () => showArch(arch ? null : 'tutti'), vary, play: () => setPlay(!playing), hands: () => $('hands').click(), fit: zoomFit, full: zoom100, zin: () => $('zin').click(), zout: () => $('zout').click(), tab: t => { if (arch) showArch(null); showTab(t); },
    file: (name, data) => openJson(new File([GranaNative.unb64(data, 'application/json')], name, { type: 'application/json' })), async quit() { commit(); stash(true); await Lib.keepNow(); },
  },
};
window.claude?.hot?.snapshot?.(() => ({ doc: D }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
}
