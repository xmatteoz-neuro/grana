/* Il motore è lo stesso dell'app, ma ridisegnare tutto lo schermo costa caro. Per restare fluidi anche sui dispositivi lenti:
   - ogni scena si disegna a strisce sottili, una per fotogramma; poi si muove solo con trasformazioni e ritagli CSS;
   - la scena del ciclo si ridisegna dal vivo con uno shader ridotto (vivo.js), alla stessa risoluzione da ferma e in moto;
   - i materiali sono una pellicola: le pose si preparano prima, piccole, e lo scorrimento le sfoglia soltanto. Da fermi si ridisegna nitido;
   - all'avvio si misura la scheda grafica: da lì dipendono altezza delle strisce, risoluzione e quali parti restano vive;
   - non parte lavoro nuovo finché la scheda grafica non ha finito quello prima: se resta indietro si abbassa la risoluzione, non i fotogrammi;
   - la lente ridisegna solo il quadrato che copre; tele e scritte lontane dallo schermo si liberano. */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], el = (t, o = {}, ...f) => { const n = Object.assign(document.createElement(t), o); n.append(...f); return n; };
const mix = (a, b, k) => a + (b - a) * k, lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), dolce = k => { k = lim(k); return k * k * (3 - 2 * k); }, calma = matchMedia('(prefers-reduced-motion: reduce)').matches, tocco = matchMedia('(pointer: coarse)').matches;
let W = innerWidth, H = innerHeight, V = H, scorso = -1e9, motore, costo = 40, base = 40, vivo = false, libero = true, segno = null, segnoT = 0, usato = false; // H: schermo con la barra del browser ritirata, V: la parte che si vede sempre; costo: millisecondi per milione di pixel
const inMoto = () => performance.now() - scorso < 150;
const palco = () => { const p = $('.palco'), v = el('div'); v.style.cssText = 'position:absolute;height:100svh'; document.body.append(v); W = document.documentElement.clientWidth; H = p.clientHeight; V = Math.min(H, v.offsetHeight || H); v.remove(); document.documentElement.style.setProperty('--sotto', H - V + 'px'); };

/* ---------- disegno ---------- */
function tessera(g, d, x, y, w, h, k, dx, dy, o) { // un rettangolo del foglio, in pixel della tela
  const c = motore.canvas; if (motore.lost) return; if (c.width < w) c.width = Math.ceil(w); if (c.height < h) c.height = Math.ceil(h);
  motore.gl.bindFramebuffer(motore.gl.FRAMEBUFFER, null); motore.draw(d, w, h, { x, y, scale: k, ...o }); usato = true; g.drawImage(c, 0, c.height - h, w, h, dx, dy, w, h);
}
const istante = (d, t) => t === undefined ? {} : { t, frame: Math.floor(t * d.anim.dur * d.anim.gfps + 1e-6) };
const nitido = (w, h) => Math.min(devicePixelRatio || 1, 2, Math.sqrt(lim(420 / costo, .5, tocco ? 1.5 : 3.2) * 1e6 / (w * h))), rapido = (w, h, ms = 8) => Math.min(1, Math.max(.35, Math.sqrt(ms / costo * 1e6 / (w * h))));
const bozza = (w, h) => Math.min(1.25, Math.sqrt(lim(10 / costo, .16, .36) * 1e6 / (w * h))), ordine = n => { const o = [0, n - 1]; for (let p = n - 1; p > 1; p = Math.ceil(p / 2)) for (let i = 0; i < n; i += Math.ceil(p / 2)) o.push(i); for (let i = 0; i < n; i++) o.push(i); return [...new Set(o)]; };
const scrivi = (g, n) => { for (const s of n.children) { const z = +s.dataset.z; g.font = `600 ${z}px ArchivoLargo`; g.letterSpacing = -z * .05 + 'px'; const m = g.measureText(s.textContent); g.fillText(s.textContent, +s.dataset.x, +s.dataset.y + (z * .8 - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent); } };
const scorta = []; let occupato = 0;
/* Un quadro è un riquadro disegnato dal motore. doc(w, h, u) dà il documento, scritta il testo del DOM da passare al motore, t(u) l'istante.
   passi: quante pose ha la pellicola, u va da 0 a 1; sfuma: tra due pose si passa in dissolvenza; solo: niente pose, si disegna subito nitido; tieni: non si libera da lontano */
class Quadro {
  constructor(box, doc, { scritta, t, dim, passi = 1, sfuma, solo, tieni, largo } = {}) { Object.assign(this, { box, doc, scritta, t, dim, passi, sfuma, solo, tieni, largo, id: 'q' + ++occupato, sporco: true, vicino: false, tela: null, telaU: -1, bassa: null, pose: [], L: {}, u: 0, meta: 0, fila: ordine(passi) }); tutti.push(this); }
  misure() { return this.dim ? this.dim() : [this.box.clientWidth, this.box.clientHeight]; }
  documento(u = this.u) { const [w, h] = this.misure(), d = this.doc(w, h, u), warp = this.piega; if (this.scritta && !d.img.id) { if (!motore.imgs.has(this.id)) this.stampa(w, h); conScritta(d, this.id, w, h, warp && { warp }); } return d; }
  stampa(w, h) { // il testo del DOM, nello stesso punto e con lo stesso corpo, diventa l'immagine che il motore deforma
    const k = Math.min(1.5, 1700 / w), c = el('canvas', { width: Math.round(w * k), height: Math.round(h * k) }), g = c.getContext('2d'); g.scale(k, k); g.fillStyle = this.scritta.dataset.col || '#fff3df'; scrivi(g, this.scritta); motore.setImage(this.id, c);
  }
  chiedi() { this.sporco = true; gira(); }
  vuota() { for (const c of this.pose) if (c) c.width = c.height = 1; this.pose = []; this.L = {}; this.sporco = true; }
  avvicina(si) { if (si === this.vicino) return; this.vicino = si; if (si) return gira(); this.L = {}; if (!this.tieni) { this.vuota(); for (const c of [this.tela, this.bassa]) if (c) { c.width = c.height = 1; c.remove(); } this.tela = this.bassa = null; this.telaU = -1; this.box.classList.remove('fatto'); } motore?.dropImage(this.id); }
  bisogno(moto) { // [urgenza, cosa]: prima quello che si vede, poi le pose, da fermi il disegno nitido
    if (!this.vicino || this.piegando) return null; const su = this.prima !== false, vecchia = this.sporco || !!this.L.nitida || this.telaU !== this.u; if (this.solo) return this.sporco || this.L.nitida ? [su ? 1 : 4, 'nitida'] : null;
    if (this.tinto && su && vecchia) return [0, 'nitida']; if (!this.pose.some(Boolean)) return [su ? 0 : 2, 'posa']; const ora = this.u === this.meta && (!moto || !tocco && this.passi === 1 && costo < 30);
    if (su && vecchia && ora) return [1, 'nitida']; if (this.L.posa || this.manca() >= 0) return [su ? 3 : 5, 'posa']; return vecchia && ora && this.passi === 1 ? [6, 'nitida'] : null;
  }
  manca() { if (!this.pose.some(Boolean)) return Math.round(this.u * (this.passi - 1)); return this.fila.find(i => !this.pose[i]) ?? -1; }
  comincia(cosa) {
    const [w, h] = this.misure(), posa = cosa === 'posa', i = posa ? this.manca() : -1, u = posa && this.passi > 1 ? i / (this.passi - 1) : this.u, k = posa ? bozza(w, h) : this.largo ? Math.min(nitido(w, h), this.largo() * Math.min(devicePixelRatio || 1, 2) / w) : nitido(w, h);
    const c = !posa && scorta.pop() || el('canvas'), d = this.documento(u); c.className = 'tela'; c.width = Math.round(w * k); c.height = Math.round(h * k); if (!posa) this.sporco = false; return this.L[cosa] = { c, g: c.getContext('2d'), d, k, y: 0, i, u, o: istante(d, this.t?.(u)) };
  }
  striscia(cosa, px) { // disegna un pezzo e dice quanti pixel ha usato
    let L = this.L[cosa]; if (L && cosa === 'nitida' && L.u !== this.u) { if (scorta.length < 2) scorta.push(L.c); L = null; } L ||= this.comincia(cosa); const h = Math.min(L.c.height - L.y, Math.max(16, Math.floor(px / L.c.width))); tessera(L.g, L.d, 0, L.y / L.k, L.c.width, h, L.k, 0, L.y, L.o); L.y += h;
    if (L.y >= L.c.height) { this.L[cosa] = null; if (cosa === 'posa') { this.pose[L.i] = L.c; this.mostra(); } else { this.telaU = L.u; this.monta(L.c); } } return h * L.c.width;
  }
  monta(c) { const v = this.tela, dolcezza = !!this.bassa && !this.tinto && !calma; this.tela = c; c.style.cssText = ''; v ? v.after(c) : this.bassa ? this.bassa.after(c) : this.box.prepend(c); this.box.classList.add('fatto'); const via = () => { if (v) { v.remove(); v.style.cssText = ''; if (scorta.length < 2) scorta.push(v); else v.width = v.height = 1; } };
    if (this.tinto && !calma) { this.tinto = false; c.animate({ clipPath: ['circle(0% at 50% 100%)', 'circle(150% at 50% 100%)'] }, { duration: 750, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = via; } else { this.tinto = false; if (dolcezza) c.animate({ opacity: [0, 1] }, { duration: 140 }).onfinish = via; else via(); } }
  fondo(w, h) { let c = this.bassa; if (!c) { c = this.bassa = el('canvas', { className: 'tela' }); this.box.prepend(c); this.box.classList.add('fatto'); } if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c.getContext('2d'); }
  mostra() { // la posa più vicina a u; il disegno nitido la copre solo se è di questo istante
    if (this.tela) this.tela.style.visibility = this.telaU === this.u || !this.pose.some(Boolean) ? '' : 'hidden'; const x = this.u * (this.passi - 1), a = Math.floor(x), P = this.pose; let m = -1; P.forEach((c, i) => { if (c && (m < 0 || Math.abs(i - x) < Math.abs(m - x))) m = i; }); if (m < 0) return;
    const due = this.sfuma && P[a] && P[a + 1], c = due ? P[a] : P[m], g = this.fondo(c.width, c.height); g.globalAlpha = 1; g.drawImage(c, 0, 0); if (due) { g.globalAlpha = x - a; g.drawImage(P[a + 1], 0, 0); }
  }
  vai(u) { u = lim(u); if (u === this.meta) return; this.meta = u; this.scivola ||= () => { this.u = Math.abs(this.meta - this.u) < .002 ? this.meta : mix(this.u, this.meta, .35); this.segna?.(this.u); if (this.vicino) this.mostra(); return this.u !== this.meta; }; vive.add(this.scivola); gira(); }
  subito(ms) { const [w, h] = this.misure(), k = rapido(w, h, ms), cw = Math.round(w * k), ch = Math.round(h * k), g = this.fondo(cw, ch); if (this.tela) this.tela.style.visibility = 'hidden'; tessera(g, this.documento(), 0, 0, cw, ch, k, 0, 0); }
}
const urgente = moto => { let m = null; for (const q of tutti) { const b = q.bisogno(moto); if (b && (!m || b[0] < m[0])) m = [...b, q]; } return m; };
function smaltito(t) { // il segnaposto in fondo alla coda della scheda grafica dice quando il lavoro è finito davvero
  if (!segno) return true; const g = motore.gl; if (!g.isContextLost() && g.getSyncParameter(segno, g.SYNC_STATUS) !== g.SIGNALED && t - segnoT < 1500) return false;
  g.deleteSync(segno); segno = null; costo = t - segnoT > 40 ? Math.min(costo * 1.12, base * 3) : Math.max(base, costo * .995); return true;
}
const tutti = [], vive = new Set(); let raf = 0, sporcoScorri = true;
const gira = () => { raf ||= requestAnimationFrame(passo); };
function passo(t) {
  raf = 0; libero = !vivo || smaltito(t); usato = false; if (sporcoScorri) { sporcoScorri = false; scorri(); } for (const f of vive) if (f(t) === false) vive.delete(f);
  const moto = inMoto(); let m = vivo && urgente(moto); if (m && libero && !usato) { let px = lim((!moto ? 9 : tocco ? 3.5 : 5) / costo, .04, .7) * 1e6; while (px > 2e4 && m) { px -= m[2].striscia(m[1], px); m = urgente(moto); } }
  if (usato && !segno) { segno = motore.gl.fenceSync(motore.gl.SYNC_GPU_COMMANDS_COMPLETE, 0); motore.gl.flush(); segnoT = t; }
  if ((vivo && (m || moto) || vive.size) && !document.hidden) gira();
}

/* ---------- scritte: ogni riga larga quanto lo schermo, finché ci sta ---------- */
function componi(n, { x = lato(), y = 0, w = W - 2 * x, h, max = 1e4, giu = .5 }) {
  const g = componi.g ||= el('canvas').getContext('2d'), R = [...n.children].filter(s => s.tagName === 'SPAN'); g.font = '600 100px ArchivoLargo'; g.letterSpacing = '-5px';
  const m = R.map(s => { const b = g.measureText(s.textContent); return { s, l: -.02, z: 100 * w / (b.width + 5), passo: /[gpqyj]/.test(s.textContent) ? .98 : .86 }; }), alto = c => m.reduce((a, r) => a + Math.min(r.z, c) * r.passo, 0);
  let a = 10, b = max; for (let i = 0; i < 24; i++) { const c = (a + b) / 2; alto(c) > h ? b = c : a = c; } let yy = y + (h - alto(a)) * giu; n.classList.add('posta');
  for (const r of m) { const z = Math.min(r.z, a), X = x + r.l * z, Y = yy - z * .02; Object.assign(r.s.dataset, { z, x: X, y: Y }); r.s.style.cssText = `font-size:${z}px;transform:translate(${X}px,${Y}px)`; yy += z * r.passo; } return yy;
}
const lato = () => parseFloat(getComputedStyle(document.body).getPropertyValue('--l')) || lim(W * .017, 16, 28);

/* ---------- materiali: una scena apre un cerchio dentro l'altra ---------- */
const centri = [[.5, .5], [.7, .45], [.24, .6], [.62, .36], [.38, .5], [.78, .6], [.3, .4]];
class Rullo {
  constructor(sez, quadri, c = centri) { Object.assign(this, { sez, quadri, c, i: -1 }); }
  scorri(p) {
    const n = this.quadri.length, f = p * n, i = Math.min(n - 1, Math.floor(f)), k = i ? dolce((f - i) / .62) : 1; if (!calma) this.quadri.forEach((q, j) => q.passi > 1 && q.vai((f - j - .12) / .84)); // ogni scena si apre nella prima parte del suo tratto e poi resta
    this.quadri.forEach((q, j) => { const s = q.box, on = j === i || j === i - 1 && k < 1; s.style.visibility = on ? 'visible' : 'hidden'; if (!on) return; if (j < i || k >= 1) { s.style.clipPath = 'none'; s.style.opacity = 1; return; } if (calma) { s.style.opacity = k; return; } const [x, y] = j === 1 && this.inizio ? this.inizio() : this.c[j % this.c.length]; const r0 = j === 1 && this.inizio && k > 0 ? lente.lato() * .5 : 0; s.style.clipPath = `circle(${mix(r0, Math.hypot(Math.max(x, 1 - x) * W, Math.max(y, 1 - y) * H), k).toFixed(1)}px at ${x * 100}% ${y * 100}%)`; });
    if (i !== this.i) { this.i = i; this.cambia?.(i); } this.k = k; this.f = f;
  }
  vicini(vista) { this.quadri.forEach((q, j) => { q.prima = j === this.i || j === this.i - 1 && this.k < 1; q.avvicina(vista && Math.abs(j - this.i) <= 1); }); }
}
const rulloM = new Rullo($('#materie'), $$('#materie .scena').map(s => {
  const nome = s.dataset.mat, m = MATERIE[nome], val = u => mix(m.da, m.a, u), q = new Quadro(s, (w, h, u) => materia(nome, w, h, m.nome && val(u)), { scritta: s.querySelector('.scritta'), passi: !m.nome || calma ? 1 : m.sfuma ? 9 : 14, sfuma: m.sfuma });
  if (m.nome) { const o = el('output'), b = el('b'); q.segna = u => { b.style.transform = `translateX(${(u * 100).toFixed(1)}%)`; const v = Math.round(val(u)) + m.u; if (o.textContent !== v) o.textContent = v; }; if (calma) q.u = q.meta = (m.v - m.da) / (m.a - m.da); q.segna(q.u); const c = el('p', { className: 'cursore' }, m.nome, el('i', {}, b), o); c.setAttribute('aria-hidden', true); s.querySelector('.cartellino').append(c); }
  return q;
}));

/* ---------- la lente dell'apertura ---------- */
const lente = { c: $('#lente'), x: .6, y: .5, tx: .6, ty: .5, da: -1e9, prima: 0 };
lente.lato = () => Math.round(Math.min(W, H) * (W < 700 ? .5 : .42)); rulloM.inizio = () => [lente.x, lente.y]; lente.via = () => { lente.c.style.opacity = 0; lente.c.style.pointerEvents = 'none'; };
lente.passo = t => {
  if (rulloM.i > 0 || !lente.vista) { lente.via(); return false; } const mio = t - lente.da < 2600; if (!mio && !calma) { const a = t / 5200; lente.tx = .5 + Math.cos(a) * .3; lente.ty = .47 + Math.sin(a * 1.6) * .2; }
  if (!libero || tocco && inMoto() || !mio && t - lente.prima < 31) return; lente.prima = t; const f = mio ? .22 : .06; lente.x = mix(lente.x, lente.tx, f); lente.y = mix(lente.y, lente.ty, f);
  const L = lente.lato(), S = Math.round(L * 1.012), k = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(7 / costo * 1e6) / S), n = Math.round(S * k), q = rulloM.quadri[0], c = lente.c; if (!q.tela || q.piegando) return; if (c.width !== n) { c.width = c.height = n; c.style.width = c.style.height = S + 'px'; }
  const d = q.documento(); Object.assign(d.fx.liquid, { on: true, kind: 'lente', x: lente.x, y: lente.y, size: L * 720 / Math.sqrt(W * H), refr: 62, disp: 45, edge: 62, zoom: 24, hi: 80, shadow: 0 }); const x = lente.x * W - S / 2, y = lente.y * H - S / 2; tessera(c.getContext('2d'), d, x, y, n, n, k, 0, 0); c.style.transform = `translate(${x}px,${y}px)`; c.style.opacity = 1; c.style.pointerEvents = '';
  if (calma && Math.hypot(lente.x - lente.tx, lente.y - lente.ty) < .001) return false;
};
/* col mouse la lente segue il puntatore. Col dito lo schermo scorre sempre: la lente si sposta toccando un punto, o trascinandola di lato */
{ const s = $('#materie .scena'), c = lente.c, va = e => { if (e.target.closest('a')) return; const r = s.getBoundingClientRect(); lente.tx = (e.clientX - r.left) / W; lente.ty = (e.clientY - r.top) / H; lente.da = performance.now(); if (vivo) { vive.add(lente.passo); gira(); } }; let giu = null;
  s.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') va(e); }); s.addEventListener('click', e => { if (e.target.closest('a') || !vivo) return; tocco ? va(e) : piega(); });
  c.addEventListener('pointerdown', e => { giu = { x: e.clientX, y: e.clientY, mia: false }; }); c.addEventListener('pointermove', e => { if (!giu) return; const dx = Math.abs(e.clientX - giu.x), dy = Math.abs(e.clientY - giu.y); if (giu.mia ||= dx > 8 && dx > dy) va(e); }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { giu = null; }); }
function piega() { // all'avvio il titolo si piega e torna a posto; un clic lo rifà, scorrere lo interrompe
  const q = rulloM.quadri[0]; if (calma || costo > 30 || q.piegando || !q.tela) return; q.piegando = true; const t0 = performance.now(); lente.c.style.visibility = 'hidden';
  vive.add(t => { const k = lim((t - t0) / 1700), basta = k >= 1 || rulloM.i > 0 || !q.vicino || inMoto(); if (!basta && !libero) return; if (!basta) { q.piega = Math.round(100 * Math.sin(Math.PI * k ** .6) ** 2 * (1 - k * .35)); q.subito(11); return; } q.piega = 0; q.piegando = false; lente.c.style.visibility = ''; if (q.vicino) q.mostra(); return false; }); gira();
}

/* ---------- la finestra dell'app: il gradiente a tutto schermo ci si rimpicciolisce dentro ---------- */
const FOGLIO = { x: 0, y: 0, w: .7, h: .7, ...window.FOGLIO_APP }, fin = { win: $('.win'), foglio: $('.foglio'), img: $('.win img') };
const qF = new Quadro(fin.foglio, (w, h) => tuoDoc(1600, 1000, MATERIE.Grain.fx(1)), { dim: () => [1600, 1000], solo: true, tieni: true });
qF.monta = function (c) { const g = fin.foglio.querySelector('canvas'); g.width = c.width; g.height = c.height; g.getContext('2d').drawImage(c, 0, 0); if (scorta.length < 2) scorta.push(c); };
qF.subito = function () { if (!vivo) return; const g = fin.foglio.querySelector('canvas'), k = Math.min(rapido(1600, 1000, 9), fin.F.w * Math.min(devicePixelRatio, 1.5) / 1600), w = Math.round(1600 * k), h = Math.round(1000 * k); if (g.width !== w) { g.width = w; g.height = h; } tessera(g.getContext('2d'), this.doc(), 0, 0, w, h, k, 0, 0); clearTimeout(this.giro); this.giro = setTimeout(() => this.chiedi(), 250); };
fin.luci = LUCI.map((l, i) => { const b = el('button', { className: 'luce', type: 'button', ariaLabel: `Light ${i + 1}, arrow keys move it` }), metti = (x, y) => { tuo.luci[i] = [lim(x), lim(y)]; b.style.left = lim(x) * 100 + '%'; b.style.top = lim(y) * 100 + '%'; }; b.setAttribute('aria-label', b.ariaLabel); metti(...tuo.luci[i]);
  const cambia = (x, y) => { metti(x, y); qF.daFare = true; vive.add(fin.muovi); gira(); fin.invito.style.opacity = 0; segna(qF); };
  b.onpointerdown = e => b.setPointerCapture(e.pointerId); b.onpointermove = e => { if (!b.hasPointerCapture(e.pointerId)) return; const r = fin.foglio.getBoundingClientRect(); cambia((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }; b.onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); cambia(tuo.luci[i][0] + d[0] * .02, tuo.luci[i][1] + d[1] * .02); } }; return b; });
fin.muovi = () => { if (!libero) return; if (qF.daFare) { qF.daFare = false; qF.subito(); } return false; }; fin.invito = el('span', { className: 'invito', textContent: 'Drag the light' }); fin.foglio.append(...fin.luci, fin.invito);
fin.posa = () => {
  const l = lato(), stretto = W < 820, testa = componi($('#finestra .scritta'), { x: l, y: stretto ? 28 : 30, h: stretto ? V * .16 : V * .17, giu: 0 }), sotto = stretto ? V - 230 : V - 96, a = sotto - testa - 28, w = Math.min(stretto ? W - 2 * l : W - 2 * l - Math.max(330, W * .27), a * 1.6), h = w / 1.6, x = (W - w) / 2, y = testa + 20 + Math.max(0, (a - h) / 2);
  Object.assign(fin.win.style, { left: x + 'px', top: y + 'px', width: w + 'px' }); fin.F = { x: x + FOGLIO.x * w, y: y + FOGLIO.y * h, w: FOGLIO.w * w, h: FOGLIO.h * h }; Object.assign(fin.foglio.style, { left: FOGLIO.x * 100 + '%', top: FOGLIO.y * 100 + '%', width: FOGLIO.w * 100 + '%', height: FOGLIO.h * 100 + '%' });
  const [u, d] = $$('.cifra'); if (stretto) { u.style.cssText = `left:${l}px;top:${y + h + 24}px`; d.style.cssText = `left:${W / 2}px;top:${y + h + 24}px`; } else { u.style.cssText = `left:${l}px;top:${y}px`; d.style.cssText = `right:${l}px;top:${y}px`; }
  fin.invito.style.left = tuo.luci[2][0] * 100 + '%'; fin.invito.style.top = tuo.luci[2][1] * 100 + '%';
};
fin.scorri = p => { const k = dolce((p - .06) / .58), F = fin.F, s0 = Math.max(W / F.w, H / F.h) * 1.002, s = s0 ** (1 - k), cx = mix(W / 2, F.x + F.w / 2, k), cy = mix(H / 2, F.y + F.h / 2, k); fin.foglio.style.transform = `translate(${cx - F.w * s / 2 - F.x}px,${cy - F.h * s / 2 - F.y}px) scale(${s})`; const S = $('#finestra').style; S.setProperty('--b', dolce((k - .72) / .2)); S.setProperty('--a', dolce((k - .8) / .2)); S.setProperty('--m', k > .985 ? 1 : 0); fin.foglio.style.pointerEvents = k > .985 ? 'auto' : 'none'; };

/* ---------- 218 modelli su un prato di dischi ---------- */
const prato = { c: $('#prato'), g: $('#prato').getContext('2d'), x: 0, y: 0, vx: 0, vy: 0, su: -1, giro: 0 }, LATO = 15; let atlante, chiesto = false;
const celle = [[0, 0]]; for (let n = 1; celle.length < PRESETS.length; n++) { let q = n, r = 0; for (const [a, b] of [[-1, 1], [-1, 0], [0, -1], [1, -1], [1, 0], [0, 1]]) for (let i = 0; i < n; i++) { celle.push([q, r]); q += a; r += b; } } const punti = celle.slice(0, PRESETS.length).map(([q, r]) => [q + r / 2, r * .866]);
prato.posa = () => { const l = lato(), giu = componi($('#campo .scritta'), { x: l, y: 26, h: V * .3, giu: 0 }), k = Math.min(devicePixelRatio || 1, 2), c = prato.c; prato.testa = giu; prato.cy = giu + (V - 90 - giu) * .47; prato.S = lim(Math.min(W * .52, (V - giu) * .44), 130, 300); prato.Rx = Math.max(W * .54, prato.S * 1.3); prato.Ry = Math.max((V - giu) * .62, prato.S * 1.2); c.width = W * k; c.height = c.clientHeight * k; prato.k = k; $('.nome').style.transform = `translate(-50%,${prato.cy + prato.S * .46 - 66}px)`; prato.disegna(); };
prato.dove = i => { const dx = (punti[i][0] - prato.x) * prato.S, dy = (punti[i][1] - prato.y) * prato.S, q = Math.hypot(dx / prato.Rx, dy / prato.Ry), t = Math.tanh(q), k = q > 1e-4 ? t / q : 1; return [W / 2 + dx * k, prato.cy + dy * k, prato.S * .92 * Math.min(k, (1 - t * t) * 1.12 + .015)]; };
prato.disegna = () => { const { g, k } = prato, C = 150; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H + 200); if (!atlante) return; let m = 0, dm = 1e9; for (let i = 0; i < punti.length; i++) { const [x, y, s] = prato.dove(i), d = Math.hypot(x - W / 2, y - prato.cy); if (d < dm) { dm = d; m = i; } if (s < 4 || y + s / 2 < prato.testa * .3) continue; const sfuma = lim((y - s / 2 - prato.testa + 60) / 60); if (!sfuma) continue; g.globalAlpha = sfuma; g.drawImage(atlante, i % LATO * C, Math.floor(i / LATO) * C, C, C, x - s / 2, y - s / 2, s, s); } g.globalAlpha = 1; if (m !== prato.su) { prato.su = m; $('#apri').textContent = NOMI[m]; $('#fuoco').style.opacity = 0; } };
prato.passo = t => {
  if (!prato.vista || !$('#aperto').hidden) return false; const P = prato, dt = Math.min(40, t - (P.t || t)) / 16.7; P.t = t; let moto = true;
  if (P.preso) {} else if (P.meta) { P.x = mix(P.x, P.meta[0], .16); P.y = mix(P.y, P.meta[1], .16); if (Math.hypot(P.x - P.meta[0], P.y - P.meta[1]) < .002) { [P.x, P.y] = P.meta; P.meta = null; } }
  else if (Math.hypot(P.vx, P.vy) > .004) { P.x += P.vx * dt; P.y += P.vy * dt; P.vx *= .94 ** dt; P.vy *= .94 ** dt; } else if (P.lancio) { P.lancio = false; P.meta = punti[P.su]; } else moto = false;
  const r = Math.hypot(P.x, P.y); if (r > 8) { P.x *= 8 / r; P.y *= 8 / r; } if (moto || P.preso) { P.disegna(); P.fermo = t; return; }
  if (vivo && costo < 60 && t - P.fermo > 260 && !calma) { if (libero && t - (P.g30 || 0) > 40) { P.g30 = t; const s = Math.round(P.S * .92), n = Math.round(s * Math.min(devicePixelRatio, 1.6)), c = $('#fuoco'); if (P.docI !== P.su) { P.docI = P.su; P.doc = normalize(deep(PRESETS[P.su], { w: 340, h: 340, anim: { on: true }, fx: { grain: { size: 1.2 } } })); P.inizio = t; } if (c.width !== n) { c.width = c.height = n; c.style.width = c.style.height = s + 'px'; } const u = (t - P.inizio) / 1000 / P.doc.anim.dur % 1; tessera(c.getContext('2d'), P.doc, 0, 0, n, n, n / 340, 0, 0, istante(P.doc, u)); const [x, y] = P.dove(P.su); c.style.transform = `translate(${x - s / 2}px,${y - s / 2}px)`; c.style.opacity = 1; } } else if (t - P.fermo > 400 && (!vivo || calma || costo >= 60)) return false;
};
prato.vai = () => { vive.add(prato.passo); gira(); }; prato.verso = i => { prato.vx = prato.vy = 0; prato.meta = punti[i]; prato.vai(); };
{
  const P = prato, c = P.c; let ux, uy, ut, mosso;
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); P.preso = true; P.meta = null; ux = e.clientX; uy = e.clientY; ut = e.timeStamp; mosso = 0; P.vx = P.vy = 0; P.vai(); };
  c.onpointermove = e => { if (!P.preso) return; const dx = (e.clientX - ux) / P.S, dy = (e.clientY - uy) / P.S, dt = Math.max(4, e.timeStamp - ut) / 16.7; mosso += Math.abs(e.clientX - ux) + Math.abs(e.clientY - uy); P.x -= dx; P.y -= dy; P.vx = mix(P.vx, -dx / dt, .5); P.vy = mix(P.vy, -dy / dt, .5); ux = e.clientX; uy = e.clientY; ut = e.timeStamp; };
  c.onpointercancel = () => { P.preso = false; P.lancio = true; }; c.onpointerup = e => { if (!P.preso) return; P.preso = false; P.lancio = true; if (e.timeStamp - ut > 80) P.vx = P.vy = 0; if (mosso > 6) return; const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let m = -1; punti.forEach((_, i) => { const [a, b, s] = P.dove(i); if (Math.hypot(a - x, b - y) < s / 2) m = i; }); P.lancio = false; if (m === P.su && !P.meta) aperto(m); else if (m >= 0) P.verso(m); };
  c.onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [-.5, -.866], ArrowDown: [.5, .866] }[e.key]; if (d) { e.preventDefault(); const [x, y] = punti[P.meta ? punti.indexOf(P.meta) : P.su]; let m = 0, dm = 9; punti.forEach((p, i) => { const q = Math.hypot(p[0] - x - d[0], p[1] - y - d[1]); if (q < dm) { dm = q; m = i; } }); P.verso(m); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); aperto(P.su); } };
  $('#apri').onclick = () => aperto(P.su);
}
const qA = new Quadro($('#aperto'), (w, h) => { const d = normalize(deep(PRESETS[prato.su], {})), k = Math.max(w / d.w, h / d.h); return normalize(deep(d, { w: Math.round(w / k), h: Math.round(h / k) })); }, { dim: () => [W, $('#campo').clientHeight], solo: true }); qA.comincia = function () { const [w, h] = this.misure(), d = this.doc(w, h), n = nitido(w, h), c = scorta.pop() || el('canvas'); c.className = 'tela'; c.width = Math.round(w * n); c.height = Math.round(h * n); this.sporco = false; return this.L.nitida = { c, g: c.getContext('2d'), d, k: c.width / d.w, y: 0, i: -1, u: this.u, o: {} }; };
function aperto(i) { if (!vivo) return; const a = $('#aperto'), y = prato.cy, r0 = prato.S * .46, C = Math.hypot(W / 2, Math.max(y, H - y)) * 1.05; qA.monta = function (c) { Quadro.prototype.monta.call(this, c); a.hidden = false; $('#barra').classList.add('via'); if (!calma) a.animate({ clipPath: [`circle(${r0}px at 50% ${y}px)`, `circle(${C}px at 50% ${y}px)`] }, { duration: 620, easing: 'cubic-bezier(.5,0,.1,1)' }); a.querySelector('button').focus({ preventScroll: true }); }; qA.vicino = true; qA.prima = 1; qA.chiedi(); }
function chiudi() { const a = $('#aperto'); if (a.hidden) return; const fatto = () => { a.hidden = true; a.style.clipPath = ''; qA.avvicina(false); $('#barra').classList.remove('via'); prato.c.focus({ preventScroll: true }); prato.vai(); }; if (calma) return fatto(); a.animate({ clipPath: [`circle(${Math.hypot(W / 2, H)}px at 50% ${prato.cy}px)`, `circle(${prato.S * .46}px at 50% ${prato.cy}px)`] }, { duration: 420, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = fatto; }
$('#aperto button').onclick = chiudi; addEventListener('keydown', e => { if (e.key === 'Escape') chiudi(); });

/* ---------- il ciclo: scorrere è il tempo ---------- */
const ciclo = { u: 0, meta: 0, t: 0, box: $('#ciclo .palco'), testo: $('#ciclo .scritta'), barra: $('.tempo i'), vivo: null,
  scorri(p) { if (calma) return; ciclo.meta = lim((p - .08) / .84); if (!ciclo.vicino) ciclo.u = ciclo.meta; ciclo.muovi(); }, muovi() { if (!vive.has(ciclo.passo)) { ciclo.t = 0; vive.add(ciclo.passo); } gira(); },
  passo(t) { // un filo di inerzia leviga gli scatti della rotella e del dito; dipende dal tempo, non dai fotogrammi
    const dt = ciclo.t ? Math.min(50, t - ciclo.t) : 16; ciclo.t = t; const d = ciclo.meta - ciclo.u; ciclo.u = Math.abs(d) < 2e-4 ? ciclo.meta : ciclo.u + d * (1 - Math.exp(-dt / (tocco ? 45 : 60))); ciclo.barra.style.transform = `scaleX(${ciclo.u})`;
    const v = ciclo.vivo; if (!v || !ciclo.vicino) return ciclo.u !== ciclo.meta; if (v.u !== ciclo.u) { v.u = ciclo.u; v.sporco = true; } if (v.sporco && !v.disegna(t)) return; return v.pronto && v.sporco || ciclo.u !== ciclo.meta;
  },
  avvicina(si) { if (si === ciclo.vicino) return; ciclo.vicino = si; if (si) { ciclo.vivo && (ciclo.vivo.sporco = true); ciclo.muovi(); } },
  avvia() { try { ciclo.vivo = new Vivo(ciclo.box, (w, h, u) => conScritta(cicloDoc(w, h, u), 'ciclo', w, h), u => u, g => scrivi(g, ciclo.testo), Color.hex2rgb('#fff3df').map(Color.dec), ciclo.muovi); } catch (e) { console.warn(e); } } };

/* ---------- i lavori scorrono di lato ---------- */
const qO = $$('.opere canvas').map(c => { const [w, h, righe, doc, col] = OPERE[c.dataset.o], q = new Quadro(c.parentElement, doc, { dim: () => [w, h], solo: true, tieni: true, largo: () => c.offsetWidth });
  q.documento = function () { const d = doc(); if (righe) { if (!motore.imgs.has(this.id)) { const s = el('p', {}, ...righe.map(r => el('span', { textContent: r }))); componi(s, { x: w * .06, y: h * .07, w: w * .88, h: h * .86, giu: righe.length > 1 ? 0 : .5 }); s.dataset.col = col; this.scritta = s; this.stampa(w, h); this.scritta = null; } conScritta(d, this.id, w, h); } return d; };
  q.monta = function (t) { c.width = t.width; c.height = t.height; c.getContext('2d').drawImage(t, 0, 0); if (scorta.length < 2) scorta.push(t); }; return q; });
const opere = { posa() { opere.largo = $('.binario').offsetWidth - W; $('#opere').style.height = opere.largo + H + 'px'; }, scorri(p) { $('.binario').style.transform = `translateX(${-p * opere.largo}px)`; } };

/* ---------- le richieste a parole ---------- */
const rulloP = new Rullo($('#parla'), $$('#parla .scena').map((s, i) => { const t = s.querySelector('.scritta'); t.dataset.col = '#fffaf0'; return new Quadro(s, (w, h) => mareDoc(i, w, h), { scritta: t, t: () => .02 }); }), [[.5, .5], [.3, .78], [.7, .7]]);
{ const righe = ['Sparkle', 'Size', 'Ripples'].map(n => { const g = el('i'), q = el('dd'); $('#valori').append(el('div', {}, el('dt', { textContent: n }), g, q)); return x => { g.style.setProperty('--v', x); q.textContent = x; }; }); (rulloP.cambia = i => righe.forEach((f, j) => f(FRASI[i][0][j])))(0); }
$('#copia').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText($('.comando code').textContent); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren($('.comando code')); b.textContent = 'Press ⌘C'; } setTimeout(() => { b.textContent = 'Copy'; }, 1800); };

/* ---------- il tuo ---------- */
const qT = new Quadro($('#tuo'), (w, h) => materia(tuo.mat, w, h), { scritta: $('#tuo .scritta') }), qG = new Quadro($('#piede'), (w, h) => materia('Glass', w, h, 70), { scritta: $('#piede .scritta') });
tuo.mat = 'Vinyl'; $('.scelte').append(...Object.keys(MATERIE).map(n => { const b = el('button', { type: 'button', textContent: n }); b.setAttribute('aria-pressed', n === tuo.mat); b.onclick = () => { tuo.mat = n; $$('.scelte button').forEach(x => x.setAttribute('aria-pressed', x === b)); qT.vuota(); qT.tinto = true; gira(); }; return b; }));
$('#salva').onclick = async e => { const b = e.currentTarget; if (!vivo || b.disabled) return; b.disabled = true; b.textContent = 'Drawing 3840 × 2400'; const w = 3840, h = 2400, c = el('canvas', { width: w, height: h }), g = c.getContext('2d'), d = materia(tuo.mat, 1920, 1200), a = Math.max(40, Math.floor(lim(9 / costo, .06, .7) * 1e6 / w)); for (let y = 0; y < h; y += a) { tessera(g, d, 0, y / 2, w, Math.min(a, h - y), 2, 0, y); await new Promise(requestAnimationFrame); } c.toBlob(f => { const u = URL.createObjectURL(f), l = el('a', { href: u, download: 'Grana.png' }); l.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); b.disabled = false; b.textContent = 'Saved'; setTimeout(() => { b.textContent = 'Save this as PNG'; }, 1800); }, 'image/png'); };

/* ---------- colori della pagina ---------- */
const segna = tranne => { for (const q of tutti) if (q !== tranne && q !== qA && !rulloP.quadri.includes(q)) { q.vuota(); q.tinto = q.vicino && !!q.tela && !q.solo; } gira(); };
function tinta(i) { if (ciclo.vivo) { ciclo.vivo.tinta = ciclo.vicino && !calma ? { da: tuo.tav, t0: performance.now() } : null; ciclo.vivo.sporco = true; if (ciclo.vicino) ciclo.muovi(); } tuo.tav = i; const p = colori(), s = document.documentElement.style; p.forEach((c, j) => s.setProperty('--p' + j, c)); fin.luci.forEach((b, j) => b.style.setProperty('--c', p[j])); fin.img.src = `img/w${i}.webp`; }
$('#mescola').onclick = () => { tinta((tuo.tav + 1) % TAVOLE.length); segna(); };

/* ---------- impaginazione e scorrimento ---------- */
const nascosta = [0, 0], barra = (i, si) => { nascosta[i] = si; $('#barra').classList.toggle('via', nascosta.some(Boolean)); };
const atti = [['#materie', p => rulloM.scorri(p), v => { rulloM.vicini(v); const era = lente.vista; lente.vista = v && rulloM.i <= 0; if (!lente.vista) lente.via(); if (lente.vista && !era && vivo) vive.add(lente.passo); }], ['#finestra', p => fin.scorri(p), v => qF.avvicina(v)], ['#campo', null, v => { if (v && !chiesto) { chiesto = true; fetch('img/campo.webp').then(r => r.blob()).then(createImageBitmap).then(b => { atlante = b; prato.disegna(); prato.vai(); }); } }, v => { const era = prato.vista; prato.vista = v; if (v && !era) prato.vai(); }], ['#ciclo', p => ciclo.scorri(p), v => ciclo.avvicina(v)], ['#opere', p => opere.scorri(p), v => qO.forEach(q => q.avvicina(v))], ['#parla', p => rulloP.scorri(p), v => rulloP.vicini(v)], ['#tuo', null, v => qT.avvicina(v), v => barra(0, v > .5)], ['#open', null, null, v => barra(1, v > .55)], ['#piede', null, v => qG.avvicina(v)]].map(([s, muovi, vicino, vista]) => ({ n: $(s), muovi, vicino, vista }));
function posa() {
  palco(); const l = lato(), stretto = W < 820; opere.posa(); const giu = stretto ? 260 : W <= 1180 ? 250 : 118; // in basso stanno cartellino e barra
  rulloM.quadri.slice(1).forEach(q => { const n = W / H < .8 ? 4 : 1, t = q.scritta; while (t.children.length > n) t.lastChild.remove(); while (t.children.length < n) { const c = t.firstChild.cloneNode(true); c.setAttribute('aria-hidden', true); t.append(c); } });
  rulloM.quadri.forEach((q, i) => componi(q.scritta, i ? { x: /Vinyl|Chrome/.test(q.box.dataset.mat) ? W * .06 : l, y: 70, h: V - 70 - (stretto ? 260 : 130), giu: .5 } : { y: 84, h: V - 84 - (stretto ? 110 : 104), giu: stretto ? .8 : .5 }));
  fin.posa(); prato.posa(); componi(ciclo.testo, { y: 40, h: V - 40 - giu, giu: .5 }); rulloP.quadri.forEach(q => componi(q.scritta, { y: V * .26, h: V * .74 - (stretto ? 290 : W <= 1180 ? 250 : 190), giu: .5 }));
  const t = $('#tuo'), po = $('.porta'); componi(qT.scritta, { x: W * .06, y: 20, h: Math.max(140, t.clientHeight - po.offsetHeight - l - 50), giu: .5 }); const pi = $('#piede .scritta'), hp = componi(pi, { y: 24, h: V * .7, giu: 0 }); pi.style.height = hp + 24 + 'px'; componi($('#open .scritta'), { x: 0, y: 0, w: W - 2 * l, h: V * .5, giu: 0 }); $('#open .scritta').style.height = [...$('#open .scritta').children].reduce((a, s) => Math.max(a, +s.dataset.y + s.dataset.z * .8), 0) + 'px';
  for (const a of atti) { const r = a.n.getBoundingClientRect(); a.y = r.top + scrollY; a.h = r.height; } for (const q of tutti) { motore?.dropImage(q.id); q.vuota(); } if (ciclo.vivo) { ciclo.vivo.misure = null; ciclo.vivo.sporco = true; ciclo.muovi(); } sporcoScorri = true; gira();
}
function scorri() { const y = scrollY; for (const a of atti) { const d = Math.max(a.y - y - H, y - a.y - a.h), dentro = d < 0; a.vista?.(dentro ? (Math.min(y + H, a.y + a.h) - Math.max(y, a.y)) / H : 0); if (a.muovi && d < H) a.muovi(lim((y - a.y) / Math.max(1, a.h - H))); a.vicino?.(d < H * .9); } }
addEventListener('scroll', () => { scorso = performance.now(); sporcoScorri = true; gira(); }, { passive: true }); document.addEventListener('visibilitychange', gira);
{ let w = innerWidth, h = innerHeight, g; addEventListener('resize', () => { clearTimeout(g); g = setTimeout(() => { if (innerWidth === w && Math.abs(innerHeight - h) < 140) return; w = innerWidth; h = innerHeight; posa(); }, 160); }); }

/* ---------- avvio: lo shader è grande, dove si può si compila in parallelo; senza WebGL 2 restano scritte e gradienti CSS ---------- */
const compila = () => new Promise(fatto => {
  const g = el('canvas', { width: 1, height: 1 }).getContext('webgl2'), x = g?.getExtension('KHR_parallel_shader_compile'); if (!x) return fatto(); const p = g.createProgram();
  for (const [t, s] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]]) { const n = g.createShader(t); g.shaderSource(n, s); g.compileShader(n); g.attachShader(p, n); } g.bindAttribLocation(p, 0, 'aPos'); g.linkProgram(p);
  const guarda = () => { if (!g.isContextLost() && !g.getProgramParameter(p, x.COMPLETION_STATUS_KHR)) return setTimeout(guarda, 60); fatto(() => g.getExtension('WEBGL_lose_context')?.loseContext()); }; guarda();
});
tinta(0); document.fonts.load('600 100px ArchivoLargo').then(posa, posa);
addEventListener('load', () => setTimeout(async () => {
  try { await document.fonts.load('600 100px ArchivoLargo'); const chiudi = await compila(); motore = new Engine(document.createElement('canvas')); chiudi?.(); } catch { document.body.classList.add('fermo'); return; }
  motore.canvas.width = Math.min(3840, Math.ceil(W * 2)); motore.canvas.height = tocco ? 520 : 700; motore.onrestore = () => tutti.forEach(q => { q.vuota(); gira(); });
  { const d = materia('Vinyl', 512, 512), b = new Uint8Array(4), prova = () => { motore.draw(d, 512, 512, { x: 0, y: 0, scale: 1 }); motore.gl.readPixels(0, 0, 1, 1, 6408, 5121, b); }; prova(); const t = performance.now(); prova(); prova(); costo = (performance.now() - t) / 2 / .262; if (costo > 300) { document.body.classList.add('fermo'); window.grana = { costo }; return; } base = costo = Math.max(4, costo); }
  vivo = true; const q = rulloM.quadri[0]; if (scrollY < H * .3) { const m = q.monta; q.monta = function (c) { q.monta = m; m.call(q, c); lente.vista = true; vive.add(lente.passo); piega(); }; } else if (lente.vista) vive.add(lente.passo); if (prato.vista) prato.vai(); ciclo.avvia(); gira(); window.grana = { get costo() { return costo; }, tutti };
}, 60));
