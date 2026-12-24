/* La pagina si ridisegna dal vivo, sempre alla stessa nitidezza da ferma e in moto (vivo.js). Per restare fluida anche sui dispositivi lenti:
   - ogni materiale ha un programma suo, piccolo, che si prepara a pagina ferma prima che la scena arrivi. Dove prepararlo blocca la pagina (.lento) si fa solo nelle pause,
     e intanto, o per sempre se ci mette troppo, al suo posto c'è un'immagine (.fissa);
   - una sola tela viva passa da una sezione all'altra (materiali, ciclo, richieste a parole). Quello che sta fermo si disegna una volta, in anticipo, e si copia nella pagina;
   - lo scorrimento non pilota le scene di colpo: un filo di inerzia, misurato nel tempo, leviga gli scatti della rotella e del dito;
   - all'avvio si misura la scheda grafica e si sceglie la risoluzione. Se resta indietro la si abbassa, mai i fotogrammi;
   - senza WebGL 2, o con una scheda troppo lenta, i materiali sono immagini ferme (.fermo in sito.css). */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], el = (t, o = {}, ...f) => { const n = Object.assign(document.createElement(t), o); n.append(...f); return n; };
const mix = (a, b, k) => a + (b - a) * k, lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), dolce = k => { k = lim(k); return k * k * (3 - 2 * k); }, calma = matchMedia('(prefers-reduced-motion: reduce)').matches, tocco = matchMedia('(pointer: coarse)').matches;
let W = innerWidth, H = innerHeight, V = H, scorso = -1e9, costo = 1; // H: schermo con la barra del browser ritirata, V: la parte che si vede sempre; costo: millisecondi per milione di pixel
const inMoto = () => performance.now() - scorso < 150, dpr = () => Math.min(devicePixelRatio || 1, 2), MEGA = tocco ? 1.5 : 3.2;
const palco = () => { const p = $('.palco'), v = el('div'); v.style.cssText = 'position:absolute;height:100svh'; document.body.append(v); W = document.documentElement.clientWidth; H = p.clientHeight; V = Math.min(H, v.offsetHeight || H); v.remove(); document.documentElement.style.setProperty('--sotto', H - V + 'px'); };

/* ---------- scene vive: le disegna la tela, a ogni fotogramma in cui qualcosa cambia ---------- */
const istante = (d, t) => t === undefined ? {} : { t, frame: Math.floor(t * d.anim.dur * d.anim.gfps + 1e-6) };
const scrivi = (g, n) => { for (const s of n.children) { const z = +s.dataset.z; g.font = `600 ${z}px ArchivoLargo`; g.letterSpacing = -z * .05 + 'px'; const m = g.measureText(s.textContent); g.fillText(s.textContent, +s.dataset.x, +s.dataset.y + (z * .8 - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent); } };
/* i programmi e i documenti da cui si ricavano: chi differisce solo nelle misure usa lo stesso */
const PROGRAMMI = { ...Object.fromEntries(Object.entries(MATERIE).filter(([n]) => n !== 'Vinyl').map(([n, m]) => [n, () => [0, .5, 1].map(u => materia(n, 400, 800, m.nome && mix(m.da, m.a, u)))])), Vinile: () => [.1, .5].map(t => [cicloDoc(400, 800, t), t]),
  Lente: () => [lenteDoc(400, 800)], Mare: () => [mareDoc(0, 400, 800), mareDoc(1, 400, 800)], Mare2: () => [mareDoc(2, 400, 800)], ...Object.fromEntries(['manif', 'lp', 'tel', 'libro'].map(n => ['O' + n, () => [OPERE[n][3]()]])) };
const prepara = nome => tela.p.prepara(nome, PROGRAMMI[nome]().map(x => { const [d, t] = [].concat(x); return [conScritta(d, 'vuota', d.w, d.h), istante(d, t)]; }), { testo: true, rete: nome === 'Vinile' }), chiama = n => n === 'Vinyl' ? 'Vinile' : n;
/* i compiti: prima quello che si vede o sta per vedersi, poi il resto, un pezzo per fotogramma e solo a pagina ferma */
const compiti = []; let attese = 0, lento = false, basta = false;
function compito(moto) {
  let m = null; attese = 0; for (const c of compiti) if (c.manca()) { const st = tela.p.stato(c.nome); if (st === 'corso' || st === 'prova') { attese++; continue; } if (st === 'errore' || !st && basta && !c.chiesto) { c.rinuncia(); continue; } if (c.vicino?.() && (st || !lento)) return c; m ||= c; }
  return moto || lento && (attese || performance.now() - scorso < 600) || attese > 2 ? null : m;
}
const tempi = [];
function misurato(nome, o) { // quanto ci mette la scheda a preparare un programma, dove la pagina intanto si blocca. Conta il valore tipico: un ritardo isolato capita a tutti, e il primo paga anche l'avvio
  if (tela.p.x) return; if (nome !== 'Grain') tempi.push(o.ms); const n = tempi.length, m = [...tempi].sort((a, b) => a - b)[(n - 1) >> 1] ?? o.ms / 2;
  basta ||= n > 1 && m > 350 || o.ms > 3000; lento = basta || m > 120; document.body.classList.toggle('lento', lento);
}
class Compito { // quello che serve a una scena o a un quadro: il programma, la scritta, il disegno
  constructor(nome, box, doc, opz) { Object.assign(this, { nome, box, doc, colore: '#fff3df', id: 'c' + compiti.length }, opz); compiti.push(this); }
  documento(w, h, u = this.u) { return conScritta(this.doc(w, h, u), this.testo ? this.id : 'vuota', w, h, this.piega && { warp: this.piega }); }
  rinuncia() { this.box.classList.add('fissa'); this.perso = true; }
  fai() { if (!tela.p.stato(this.nome)) return prepara(this.nome); const [w, h, k] = this.misure(); if (this.testo && !tela.p.imgs.has(this.id)) return tela.p.testo(this.id, w, h, k, g => scrivi(g, this.testo), this.colore); this.disegnato(w, h, k); }
}
/* doc(w, h, u) dà il documento, testo il nodo del DOM che il motore deforma, t(u) l'istante. u va da 0 a 1 */
class Scena extends Compito {
  constructor(nome, box, doc, opz) { super(nome, box, doc, { u: 0, ...opz }); }
  misure() { return [W, H, tela.fine()]; }
  manca() { return !this.pronta && !this.perso; }
  vicino() { return !!tela.atto?.scene.includes(this) && (!this.rullo || Math.abs(this.posto - this.rullo.i) < 2); }
  disegnato() { this.pronta = tela.sporca = true; }
  disegna(o) { const c = tela.c, d = this.documento(W, H); tela.p.disegna(this.nome, d, c.width, c.height, { scale: tela.k, ...istante(d, this.t?.(this.u)), ...o }); }
}
const tela = { c: el('canvas', { className: 'tela' }), p: null, atto: null, sporca: true, segni: [], tardi: 0, calo: 1, k: 1, tinta: null,
  fine: () => Math.min(dpr(), Math.sqrt(MEGA * 1e6 / (W * H))),
  misura() { const k = tela.fine() * tela.calo, c = tela.c, m = Math.round(W * k), n = Math.round(H * k); tela.k = k; if (c.width !== m || c.height !== n) { c.width = m; c.height = n; } },
  metti(a) { if (a === tela.atto) return; tela.lascia(); tela.atto = a; a.palco.prepend(tela.c); tela.sporca = true; },
  lascia() { for (const s of tela.atto?.scene || []) s.box.classList.remove('fatto'); },
  cerchio: (x, y, r) => { const k = tela.c.width / W; return [x * k, (H - y) * k, r * k]; }, // dalla pagina ai pixel della tela, che contano dal basso
  dipingi(t) { // false: la scheda grafica non ha finito i fotogrammi prima, si riprova al prossimo
    const p = tela.p, g = p.gl, S = tela.segni; if (p.perso || !tela.atto) { tela.sporca = false; return true; } const finito = x => g.getSyncParameter(x.s, g.SYNC_STATUS) === g.SIGNALED || t - x.t > 400; while (S.length && finito(S[0])) g.deleteSync(S.shift().s);
    if (S.length > 1 && !tela.forza) { if (t - S[0].t > 45 && ++tela.tardi > 20 && tela.fine() * tela.calo > .9) { tela.tardi = 0; tela.calo *= .8; } return false; } tela.tardi = Math.max(0, tela.tardi - .2);
    tela.misura(); tela.sporca = tela.forza = false; const strati = tela.atto.strati().filter(l => l.s.pronta).map((l, i, L) => { const n = L[i + 1]; return n?.cer && n.cer[2] > 4 && (n.velo ?? 1) === 1 ? { ...l, cer: [n.cer[0], n.cer[1], 2 - n.cer[2]] } : l; }), // sotto il cerchio di chi viene dopo non si disegna: due scene intere insieme dimezzano i fotogrammi su molti telefoni
      giro = cer2 => { for (const { s, ...o } of strati) s.disegna({ ...o, cer2 }); }, T = tela.tinta, k = T ? lim((t - T.t0) / 750) : 1;
    if (k < 1) { const ora = tuo.tav; tuo.tav = T.da; giro(); tuo.tav = ora; giro(tela.cerchio(W / 2, H, dolce(k) * Math.hypot(W / 2, H))); tela.sporca = true; } else { tela.tinta = null; giro(); }
    S.push({ s: g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0), t }); g.flush(); for (const { s } of strati) if (!s.box.classList.contains('fatto')) s.box.classList.add('fatto'); return true;
  } };

/* ---------- quadri fermi: si disegnano una volta sola sulla tela viva, che subito dopo rifà la sua scena, e si copiano nella pagina ---------- */
function tessera(g, nome, d, x, y, w, h, k, dx, dy, o) { // un rettangolo del foglio, in pixel; se è più grande della tela va a pezzi. Senza o è un disegno fermo, che resta: si aspetta che sia completo prima di copiarlo
  const c = tela.c; for (let b = 0; b < h; b += c.height) for (let a = 0; a < w; a += c.width) { const m = Math.min(c.width, w - a), n = Math.min(c.height, h - b); tela.p.disegna(nome, d, m, n, { x: x + a / k, y: y + b / k, scale: k, ...o }); if (!o) tela.p.finito(); g.drawImage(c, 0, c.height - n, m, n, dx + a, dy + b, m, n); } tela.sporca = tela.forza = true;
}
class Quadro extends Compito { // canvas: quella già nella pagina, altrimenti se ne mette una nuova sul fondo del riquadro
  constructor(nome, box, doc, opz) { super(nome, box, doc, { sporco: true, tela: null, ...opz }); }
  misure() { const [w, h] = this.dim ? this.dim() : [this.box.clientWidth, this.box.clientHeight]; return [w, h, Math.min(dpr(), Math.sqrt(MEGA * 1e6 / (w * h)), this.largo ? this.largo() * dpr() / w : 9)]; }
  manca() { return this.sporco && !this.perso; }
  disegnato(w, h, k) {
    const d = this.documento(w, h), c = this.canvas || el('canvas', { className: 'tela' }), m = Math.round(w * k), q = Math.round(h * k); this.sporco = false; if (c.width !== m || c.height !== q) { c.width = m; c.height = q; } tessera(c.getContext('2d'), this.nome, d, 0, 0, m, q, k, 0, 0); this.box.classList.add('fatto'); if (this.canvas) return;
    const v = this.tela, via = () => { if (v) { v.remove(); v.width = v.height = 1; } }; this.tela = c; v ? v.after(c) : this.box.prepend(c); if (this.tinto && v && !calma) c.animate({ clipPath: ['circle(0% at 50% 100%)', 'circle(150% at 50% 100%)'] }, { duration: 750, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = via; else via(); this.tinto = false;
  }
}

/* ---------- il giro: un solo requestAnimationFrame, che si ferma quando non c'è niente da fare ---------- */
const vive = new Set(); let raf = 0, ultimo = 0, sporcoScorri = true, impaginata = false; // prima di posa() le sezioni non hanno ancora una posizione
const gira = () => { if (impaginata) raf ||= requestAnimationFrame(passo); };
function passo(t) {
  raf = 0; const dt = ultimo ? Math.min(50, t - ultimo) : 16; ultimo = t; let ancora = false; if (sporcoScorri) { sporcoScorri = false; mira(); }
  for (const a of atti) if (a.muovi && a.v !== a.m) { // insegue lo scorrimento con un filo di ritardo, che si azzera ai due capi: quando la sezione si stacca dallo schermo dev'essere già a posto, anche tornando su
    const d = a.m - a.v; a.v = Math.abs(d) * a.corsa < .3 ? a.m : lim(a.v + d * (1 - Math.exp(-dt / (tocco ? 45 : 60))), 2 * a.m - 1, 2 * a.m); a.muovi(a.v); if (a === tela.atto) tela.sporca = true; ancora ||= a.v !== a.m; }
  for (const f of vive) if (f(t) === false) vive.delete(f);
  const moto = inMoto(); if (tela.p && !tela.p.perso) { if (tela.p.avanza(misurato)) tela.sporca = tela.forza = true; const c = tela.p && compito(moto); if (c) c.fai(); ancora ||= !!c || attese > 0 || compiti.some(c => c.manca()); } if (tela.p && tela.sporca) { tela.dipingi(t); ancora ||= tela.sporca; }
  if ((ancora || moto || vive.size) && !document.hidden) gira(); else ultimo = 0;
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
  constructor(sez, scene, c = centri) { Object.assign(this, { sez, scene, c, i: -1, k: 1 }); scene.forEach((s, j) => { s.rullo = this; s.posto = j; s.pezzi = [...s.box.children].filter(n => !n.matches('.scritta')).map(n => ({ n })); }); }
  posa() { for (const s of this.scene) for (const p of s.pezzi) Object.assign(p, { x: p.n.offsetLeft, y: p.n.offsetTop, w: p.n.offsetWidth, h: p.n.offsetHeight }); }
  /* Il cerchio taglia anche quello che sta sopra la tela. Una maschera grande come lo schermo costa metà dei fotogrammi su Android: a scena viva si taglia solo il cartellino, e solo mentre il bordo del cerchio lo attraversa.
     La scena intera si ritaglia finché mostra il fondo di riserva; dove la tela non c'è proprio, sfuma */
  taglia(q, dentro) {
    const [X, Y, r] = this.cer, cerchio = (x, y, w, h) => dentro ? `circle(${r.toFixed(1)}px at ${(X - x).toFixed(1)}px ${(Y - y).toFixed(1)}px)` : `path(evenodd,"M0 0H${w}V${h}H0ZM${(X - x - r).toFixed(1)} ${(Y - y).toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 -${(2 * r).toFixed(1)} 0Z")`;
    const viva = q.box.classList.contains('fatto'); q.box.style.clipPath = viva ? 'none' : cerchio(0, 0, W, H);
    for (const { n, x, y, w, h } of q.pezzi) { const vicino = Math.hypot(Math.max(x - X, 0, X - x - w), Math.max(y - Y, 0, Y - y - h)), lontano = Math.hypot(Math.max(Math.abs(x - X), Math.abs(x + w - X)), Math.max(Math.abs(y - Y), Math.abs(y + h - Y))), bordo = viva && vicino < r && lontano > r; n.style.clipPath = bordo ? cerchio(x, y, w, h) : 'none'; n.style.visibility = viva && !bordo && lontano <= r !== dentro ? 'hidden' : ''; }
  }
  intera(q) { q.box.style.clipPath = 'none'; q.box.style.opacity = 1; for (const { n } of q.pezzi) { n.style.clipPath = 'none'; n.style.visibility = ''; } }
  scorri(p) { // la tela disegna i gradienti; qui si ritagliano cartellini e fondi di riserva, con lo stesso cerchio
    const n = this.scene.length, f = p * n, i = Math.min(n - 1, Math.floor(f)), k = i ? dolce((f - i) / (tocco ? .62 : .5)) : 1, [x, y] = i === 1 && this.inizio ? this.inizio() : this.c[i % this.c.length], r0 = i === 1 && this.inizio && k > 0 ? lente.lato() * .5 : 0, r = mix(r0, Math.hypot(Math.max(x, 1 - x) * W, Math.max(y, 1 - y) * H), k); if (!calma) this.scene.forEach((q, j) => q.vai?.((f - j - .12) / .84)); // ogni scena si apre nella prima parte del suo tratto e poi resta
    this.cer = [x * W, y * H, r];
    this.scene.forEach((q, j) => { const s = q.box.style, on = j === i || j === i - 1 && k < 1; s.visibility = on ? 'visible' : 'hidden'; if (!on || k >= 1) return this.intera(q); if (calma) { s.opacity = j === i ? k : 1 - k; return; } if (!tela.p) { s.opacity = j === i ? lim((k - .35) / .3) : 1; return; } this.taglia(q, j === i); });
    if (i !== this.i) { this.i = i; this.cambia?.(i); } this.k = k;
  }
  strati() { const { i, k, scene } = this; if (i < 0) return []; if (k >= 1) return [{ s: scene[i] }]; return [{ s: scene[i - 1] }, calma ? { s: scene[i], velo: k } : { s: scene[i], cer: tela.cerchio(...this.cer) }]; }
}
const rulloM = new Rullo($('#materie'), $$('#materie .scena').map(s => {
  const nome = s.dataset.mat, m = MATERIE[nome], val = u => mix(m.da, m.a, u), q = new Scena(chiama(nome), s, (w, h, u) => materia(nome, w, h, m.nome && val(u)), { testo: s.querySelector('.scritta') });
  if (m.nome) { const o = el('output'), b = el('b'); q.vai = u => { u = lim(u); if (u === q.u && o.textContent) return; q.u = u; b.style.transform = `translateX(${(u * 100).toFixed(1)}%)`; const v = Math.round(val(u)) + m.u; if (o.textContent !== v) o.textContent = v; }; q.vai(calma ? (m.v - m.da) / (m.a - m.da) : 0); const c = el('p', { className: 'cursore' }, m.nome, el('i', {}, b), o); c.setAttribute('aria-hidden', true); s.querySelector('.cartellino').append(c); }
  return q;
}));

/* ---------- la lente dell'apertura: la disegna la tela, l'elemento ci mette l'ombra e il tocco ---------- */
const lente = { c: $('#lente'), x: .6, y: .5, tx: .6, ty: .5, da: -1e9, velo: 0, prima: 0, ora: 0, dentro: false }; // dentro: il cerchio del materiale dopo ha preso il suo posto, e tornando su glielo restituisce
lente.lato = () => Math.round(Math.min(W, H) * (W < 700 ? .5 : .42)); rulloM.inizio = () => [lente.x, lente.y];
const lenteDoc = (w, h) => { const d = materia('Grain', w, h); Object.assign(d.fx.liquid, { on: true, kind: 'lente', x: lente.x, y: lente.y, size: lente.lato() * 720 / Math.sqrt(w * h), refr: 62, disp: 45, edge: 62, zoom: 24, hi: 80, shadow: 0 }); return d; };
lente.s = new Scena('Lente', rulloM.scene[0].box, lenteDoc, { testo: rulloM.scene[0].testo }); lente.s.rinuncia = () => { lente.s.perso = true; };
compiti.splice(1, 0, compiti.pop()); lente.s.id = rulloM.scene[0].id; lente.s.vicino = () => tela.atto === atti[0] && rulloM.i <= 0; // la stessa scritta dell'apertura
{ const base = rulloM.strati; rulloM.strati = function () { const L = base.call(this); if (this.i === 0 && lente.velo > 0) L.push({ s: lente.s, cer: tela.cerchio(lente.x * W, lente.y * H, lente.lato() * .506), velo: lente.velo }); return L; }; }
lente.passo = t => {
  const c = lente.c.style, dt = lente.prima ? Math.min(50, t - lente.prima) : 16; lente.prima = t; if (rulloM.i > 0 || !lente.vista || !tela.p || lente.s.perso) { c.opacity = lente.velo = lente.prima = 0; c.pointerEvents = 'none'; lente.dentro = rulloM.i > 0; return false; } if (!lente.s.pronta || rulloM.scene[0].piega || tela.p.perso) return;
  const mio = t - lente.da < 2600, q = 1 - Math.exp(-dt / (mio ? 67 : 270)); if (lente.dentro) { lente.dentro = false; lente.velo = 1; } if (!mio && !calma) { const a = (lente.ora += dt) / 5200; lente.tx = .5 + Math.cos(a) * .3; lente.ty = .47 + Math.sin(a * 1.6) * .2; } if (!lente.velo) { lente.x = lente.tx; lente.y = lente.ty; } lente.x = mix(lente.x, lente.tx, q); lente.y = mix(lente.y, lente.ty, q); lente.velo = calma ? 1 : Math.min(1, lente.velo + dt / 450);
  const L = lente.lato(); c.width = c.height = L + 'px'; c.transform = `translate(${lente.x * W - L / 2}px,${lente.y * H - L / 2}px)`; c.opacity = lente.velo; c.pointerEvents = ''; tela.sporca = true; if (calma && Math.hypot(lente.x - lente.tx, lente.y - lente.ty) < .001) return false;
};
rulloM.cambia = i => { if (!i && tela.p) vive.add(lente.passo); };
/* col mouse la lente segue il puntatore. Col dito lo schermo scorre sempre: la lente si sposta toccando un punto, o trascinandola di lato */
{ const s = $('#materie .scena'), c = lente.c, va = e => { if (e.target.closest('a')) return; const r = s.getBoundingClientRect(); lente.tx = (e.clientX - r.left) / W; lente.ty = (e.clientY - r.top) / H; lente.da = performance.now(); if (tela.p) { vive.add(lente.passo); gira(); } }; let giu = null;
  s.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') va(e); }); s.addEventListener('click', e => { if (e.target.closest('a') || !tela.p) return; tocco ? va(e) : piega(); });
  c.addEventListener('pointerdown', e => { giu = { x: e.clientX, y: e.clientY, mia: false }; }); c.addEventListener('pointermove', e => { if (!giu) return; const dx = Math.abs(e.clientX - giu.x), dy = Math.abs(e.clientY - giu.y); if (giu.mia ||= dx > 8 && dx > dy) va(e); }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { giu = null; }); }
function piega() { // all'avvio il titolo si piega e torna a posto; un clic lo rifà, scorrere lo interrompe
  const q = rulloM.scene[0]; if (calma || costo > 60 || q.piega || !q.pronta) return; const t0 = performance.now(); lente.velo = 0; lente.c.style.opacity = 0;
  vive.add(t => { const k = lim((t - t0) / 1700), basta = k >= 1 || rulloM.i > 0 || inMoto(); q.piega = basta ? 0 : Math.round(1000 * Math.sin(Math.PI * k ** .6) ** 2 * (1 - k * .35)) / 10 || .1; tela.sporca = true; return !basta; }); gira();
}

/* ---------- la finestra dell'app: il gradiente a tutto schermo ci si rimpicciolisce dentro ---------- */
const FOGLIO = { x: 0, y: 0, w: .7, h: .7, ...window.FOGLIO_APP }, fin = { win: $('.win'), foglio: $('.foglio'), img: $('.win img') };
const qF = new Quadro('Grain', fin.foglio, () => tuoDoc(1600, 1000, MATERIE.Grain.fx(1)), { dim: () => [1600, 1000], canvas: $('.foglio canvas') }); qF.vicino = () => vicino('#finestra');
fin.luci = LUCI.map((l, i) => { const b = el('button', { className: 'luce', type: 'button', ariaLabel: `Light ${i + 1}, arrow keys move it` }), metti = (x, y) => { tuo.luci[i] = [lim(x), lim(y)]; b.style.left = lim(x) * 100 + '%'; b.style.top = lim(y) * 100 + '%'; }; b.setAttribute('aria-label', b.ariaLabel); metti(...tuo.luci[i]);
  const cambia = (x, y) => { metti(x, y); fin.invito.style.opacity = 0; rifai(); };
  b.onpointerdown = e => b.setPointerCapture(e.pointerId); b.onpointermove = e => { if (!b.hasPointerCapture(e.pointerId)) return; const r = fin.foglio.getBoundingClientRect(); cambia((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }; b.onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); cambia(tuo.luci[i][0] + d[0] * .02, tuo.luci[i][1] + d[1] * .02); } }; return b; });
fin.invito = el('span', { className: 'invito', textContent: 'Drag the light' }); fin.foglio.append(...fin.luci, fin.invito);
fin.posa = () => {
  const l = lato(), stretto = W < 820, testa = componi($('#finestra .scritta'), { x: l, y: stretto ? 28 : 30, h: stretto ? V * .16 : V * .17, giu: 0 }), sotto = stretto ? V - 230 : V - 96, a = sotto - testa - 28, w = Math.min(stretto ? W - 2 * l : W - 2 * l - Math.max(330, W * .27), a * 1.6), h = w / 1.6, x = (W - w) / 2, y = testa + 20 + Math.max(0, (a - h) / 2);
  Object.assign(fin.win.style, { left: x + 'px', top: y + 'px', width: w + 'px' }); fin.F = { x: x + FOGLIO.x * w, y: y + FOGLIO.y * h, w: FOGLIO.w * w, h: FOGLIO.h * h }; Object.assign(fin.foglio.style, { left: FOGLIO.x * 100 + '%', top: FOGLIO.y * 100 + '%', width: FOGLIO.w * 100 + '%', height: FOGLIO.h * 100 + '%' });
  const [u, d] = $$('.cifra'); if (stretto) { u.style.cssText = `left:${l}px;top:${y + h + 24}px`; d.style.cssText = `left:${W / 2}px;top:${y + h + 24}px`; } else { u.style.cssText = `left:${l}px;top:${y}px`; d.style.cssText = `right:${l}px;top:${y}px`; }
  fin.invito.style.left = tuo.luci[2][0] * 100 + '%'; fin.invito.style.top = tuo.luci[2][1] * 100 + '%';
};
fin.scorri = p => { const k = dolce((p - .06) / .58), F = fin.F, s0 = Math.max(W / F.w, H / F.h) * 1.002, s = s0 ** (1 - k), cx = mix(W / 2, F.x + F.w / 2, k), cy = mix(H / 2, F.y + F.h / 2, k); fin.foglio.style.transform = `translate(${cx - F.w * s / 2 - F.x}px,${cy - F.h * s / 2 - F.y}px) scale(${s})`; const S = $('#finestra').style; S.setProperty('--b', dolce((k - .72) / .2)); S.setProperty('--a', dolce((k - .8) / .2)); S.setProperty('--m', k > .985 ? 1 : 0); fin.foglio.style.pointerEvents = k > .985 ? 'auto' : 'none'; };

/* ---------- 218 modelli su un prato di dischi ---------- */
const prato = { c: $('#prato'), g: $('#prato').getContext('2d'), x: 0, y: 0, vx: 0, vy: 0, su: -1, giro: 0 }, LATO = 15, atlante = []; let chiesto = false;
const celle = [[0, 0]]; for (let n = 1; celle.length < PRESETS.length; n++) { let q = n, r = 0; for (const [a, b] of [[-1, 1], [-1, 0], [0, -1], [1, -1], [1, 0], [0, 1]]) for (let i = 0; i < n; i++) { celle.push([q, r]); q += a; r += b; } } const punti = celle.slice(0, PRESETS.length).map(([q, r]) => [q + r / 2, r * .866]);
prato.posa = () => { const l = lato(), giu = componi($('#campo .scritta'), { x: l, y: 26, h: V * .3, giu: 0 }), k = Math.min(devicePixelRatio || 1, 2), c = prato.c; prato.testa = giu; prato.cy = giu + (V - 90 - giu) * .47; prato.S = lim(Math.min(W * .52, (V - giu) * .44), 130, 300); prato.Rx = Math.max(W * .54, prato.S * 1.3); prato.Ry = Math.max((V - giu) * .62, prato.S * 1.2); c.width = W * k; c.height = c.clientHeight * k; prato.k = k; $('.nome').style.transform = `translate(-50%,${prato.cy + prato.S * .46 - 66}px)`; prato.disegna(); };
prato.dove = i => { const dx = (punti[i][0] - prato.x) * prato.S, dy = (punti[i][1] - prato.y) * prato.S, q = Math.hypot(dx / prato.Rx, dy / prato.Ry), t = Math.tanh(q), k = q > 1e-4 ? t / q : 1; return [W / 2 + dx * k, prato.cy + dy * k, prato.S * .92 * Math.min(k, (1 - t * t) * 1.12 + .015)]; };
prato.disegna = () => { const { g, k } = prato, C = 150; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H + 200); let m = 0, dm = 1e9; for (let i = 0; i < punti.length; i++) { const [x, y, s] = prato.dove(i), d = Math.hypot(x - W / 2, y - prato.cy); if (d < dm) { dm = d; m = i; } if (s < 4 || y + s / 2 < prato.testa * .3) continue; const sfuma = lim((y - s / 2 - prato.testa + 60) / 60); const riga = Math.floor(i / LATO), f = atlante[Math.floor(riga / 3)]; if (!sfuma || !f) continue; g.globalAlpha = sfuma; g.drawImage(f, i % LATO * C, riga % 3 * C, C, C, x - s / 2, y - s / 2, s, s); } g.globalAlpha = 1; if (m !== prato.su) { prato.su = m; $('#apri').textContent = NOMI[m]; $('#fuoco').style.opacity = 0; } };
const vivibile = () => tela.p && !tela.p.perso && !calma && !lento && costo < 60, discoDoc = i => normalize(deep(PRESETS[i], { w: 340, h: 340, anim: { on: true }, fx: { grain: { size: 1.2 } } }));
function modelloVivo(i) { // un programma per modello, preparato quando serve; se ne tengono pochi
  const n = 'P' + i, M = modelloVivo.usati ||= []; if (!tela.p.stato(n)) { const d = discoDoc(i); tela.p.prepara(n, [[aperta(i, 400, 800)], ...[.13, .57].map(t => [d, istante(d, t)])]); M.push(n); if (M.length > 14) tela.p.scorda(M.shift()); } return n;
}
const aperta = (i, w, h) => { const d = normalize(deep(PRESETS[i], {})), k = Math.max(w / d.w, h / d.h); return normalize(deep(d, { w: Math.round(w / k), h: Math.round(h / k) })); };
prato.passo = t => {
  if (!prato.vista || !$('#aperto').hidden) return false; const P = prato, dt = Math.min(40, t - (P.t || t)) / 16.7; P.t = t; P.fermo ??= t; let moto = true;
  if (P.preso) {} else if (P.meta) { P.x = mix(P.x, P.meta[0], .16); P.y = mix(P.y, P.meta[1], .16); if (Math.hypot(P.x - P.meta[0], P.y - P.meta[1]) < .002) { [P.x, P.y] = P.meta; P.meta = null; } }
  else if (Math.hypot(P.vx, P.vy) > .004) { P.x += P.vx * dt; P.y += P.vy * dt; P.vx *= .94 ** dt; P.vy *= .94 ** dt; } else if (P.lancio) { P.lancio = false; P.meta = punti[P.su]; } else moto = false;
  const r = Math.hypot(P.x, P.y); if (r > 8) { P.x *= 8 / r; P.y *= 8 / r; } if (moto || P.preso) { P.disegna(); P.fermo = t; return; }
  if (!vivibile() || t - P.fermo <= 260) return t - P.fermo > 400 ? false : undefined; const nome = modelloVivo(P.su); if (tela.p.stato(nome) === 'errore') return false; if (tela.p.stato(nome) !== 'pronto') return; if (P.docI !== P.su) { P.docI = P.su; P.doc = discoDoc(P.su); P.inizio = t; } // il disco al centro si muove da solo
  const s = Math.round(P.S * .92), n = Math.round(s * Math.min(devicePixelRatio, 1.6)), c = $('#fuoco'), [x, y] = P.dove(P.su); if (c.width !== n) { c.width = c.height = n; c.style.width = c.style.height = s + 'px'; } tessera(c.getContext('2d'), nome, P.doc, 0, 0, n, n, n / 340, 0, 0, istante(P.doc, (t - P.inizio) / 1000 / P.doc.anim.dur % 1)); c.style.transform = `translate(${x - s / 2}px,${y - s / 2}px)`; c.style.opacity = 1;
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
function aperto(i) { // si apre dal disco appena il disegno a tutto schermo è pronto
  if (!tela.p || prato.apre) return; prato.apre = true; const nome = modelloVivo(i), a = $('#aperto'), y = prato.cy, r0 = prato.S * .46, C = Math.hypot(W / 2, Math.max(y, H - y)) * 1.05;
  vive.add(() => { if (!tela.p || tela.p.perso || tela.p.stato(nome) === 'errore') { prato.apre = false; return false; } if (tela.p.stato(nome) !== 'pronto') return; prato.apre = false; const w = W, h = $('#campo').clientHeight, k = Math.min(dpr(), Math.sqrt(MEGA * 1e6 / (w * h))), c = el('canvas', { className: 'tela', width: Math.round(w * k), height: Math.round(h * k) }), d = aperta(i, w, h); tessera(c.getContext('2d'), nome, d, 0, 0, c.width, c.height, c.width / d.w, 0, 0); a.querySelector('canvas')?.remove(); a.prepend(c); a.hidden = false; $('#barra').classList.add('via'); if (!calma) a.animate({ clipPath: [`circle(${r0}px at 50% ${y}px)`, `circle(${C}px at 50% ${y}px)`] }, { duration: 620, easing: 'cubic-bezier(.5,0,.1,1)' }); a.querySelector('button').focus({ preventScroll: true }); return false; }); gira();
}
function chiudi() { const a = $('#aperto'); if (a.hidden) return; const fatto = () => { a.hidden = true; a.style.clipPath = ''; a.querySelector('canvas')?.remove(); $('#barra').classList.remove('via'); prato.c.focus({ preventScroll: true }); prato.vai(); }; if (calma) return fatto(); a.animate({ clipPath: [`circle(${Math.hypot(W / 2, H)}px at 50% ${prato.cy}px)`, `circle(${prato.S * .46}px at 50% ${prato.cy}px)`] }, { duration: 420, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = fatto; }
$('#aperto button').onclick = chiudi; addEventListener('keydown', e => { if (e.key === 'Escape') chiudi(); });

/* ---------- il ciclo: scorrere è il tempo ---------- */
const ciclo = { barra: $('.tempo i'), s: new Scena('Vinile', $('#ciclo .palco'), (w, h, u) => cicloDoc(w, h, u), { testo: $('#ciclo .scritta'), t: u => u }), scorri(p) { if (calma) return; ciclo.s.u = lim((p - .08) / .84); ciclo.barra.style.transform = `scaleX(${ciclo.s.u})`; } };

/* ---------- i lavori scorrono di lato ---------- */
const qO = $$('.opere canvas').map(c => { const [w, h, righe, doc, colore] = OPERE[c.dataset.o], testo = righe && el('p', {}, ...righe.map(r => el('span', { textContent: r }))), q = new Quadro({ cart: 'Vinile', bigl: 'Chrome' }[c.dataset.o] || 'O' + c.dataset.o, c.parentElement, doc, { dim: () => [w, h], canvas: c, largo: () => c.offsetWidth, testo, ...(colore && { colore }) }); if (testo) q.posa = () => componi(testo, { x: w * .06, y: h * .07, w: w * .88, h: h * .86, giu: righe.length > 1 ? 0 : .5 }); q.vicino = () => vicino('#opere'); return q; });
const opere = { posa() { opere.largo = $('.binario').offsetWidth - W; $('#opere').style.height = opere.largo + H + 'px'; }, scorri(p) { $('.binario').style.transform = `translateX(${-p * opere.largo}px)`; } };

/* ---------- le richieste a parole ---------- */
const rulloP = new Rullo($('#parla'), $$('#parla .scena').map((s, i) => new Scena(i > 1 ? 'Mare2' : 'Mare', s, (w, h) => mareDoc(i, w, h), { testo: s.querySelector('.scritta'), colore: '#fffaf0', t: () => .02 })), [[.5, .5], [.3, .78], [.7, .7]]);
{ const righe = ['Sparkle', 'Size', 'Ripples'].map(n => { const g = el('i'), q = el('dd'); $('#valori').append(el('div', {}, el('dt', { textContent: n }), g, q)); return x => { g.style.setProperty('--v', x); q.textContent = x; }; }); (rulloP.cambia = i => righe.forEach((f, j) => f(FRASI[i][0][j])))(0); }
$('#copia').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText($('.comando code').textContent); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren($('.comando code')); b.textContent = 'Press ⌘C'; } setTimeout(() => { b.textContent = 'Copy'; }, 1800); };

/* ---------- il tuo ---------- */
const qT = new Quadro('Vinile', $('#tuo'), (w, h) => materia(tuo.mat, w, h), { testo: $('#tuo .scritta') }), qG = new Quadro('Glass', $('#piede'), (w, h) => materia('Glass', w, h, 70), { testo: $('#piede .scritta') }); qT.vicino = () => vicino('#tuo'); qG.vicino = () => vicino('#piede');
tuo.mat = 'Vinyl'; $('.scelte').append(...Object.keys(MATERIE).map(n => { const b = el('button', { type: 'button', textContent: n }); b.setAttribute('aria-pressed', n === tuo.mat); b.onclick = () => { tuo.mat = n; qT.nome = chiama(n); qT.chiesto = true; qT.perso = false; qT.box.classList.remove('fissa'); $$('.scelte button').forEach(x => x.setAttribute('aria-pressed', x === b)); qT.sporco = qT.tinto = true; gira(); }; return b; }));
$('#salva').onclick = e => { // si disegna a pezzi, uno per fotogramma
  const b = e.currentTarget, nome = chiama(tuo.mat), w = 3840, h = 2400; if (!tela.p || b.disabled) return; b.disabled = true; b.textContent = 'Drawing 3840 × 2400'; const d = conScritta(materia(tuo.mat, 1920, 1200), 'vuota', 1920, 1200), c = el('canvas', { width: w, height: h }), g = c.getContext('2d'), a = Math.max(40, Math.floor(lim(9 / costo, .06, 1) * 1e6 / w)), fine = t => { b.disabled = false; b.textContent = t; setTimeout(() => { b.textContent = 'Save this as PNG'; }, 1800); }; let y = 0; if (!tela.p.stato(nome)) prepara(nome);
  vive.add(() => { if (!tela.p || tela.p.perso || tela.p.stato(nome) === 'errore') { fine('Not on this device'); return false; } if (tela.p.stato(nome) !== 'pronto') return; tessera(g, nome, d, 0, y / 2, w, Math.min(a, h - y), 2, 0, y); y += a; if (y < h) return; c.toBlob(f => { const u = URL.createObjectURL(f), l = el('a', { href: u, download: 'Grana.png' }); l.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); fine('Saved'); }, 'image/png'); return false; }); gira();
};

/* ---------- colori della pagina ---------- */
const rifai = tinto => { for (const q of [qF, ...qO, qT, qG]) { q.sporco = true; q.tinto = tinto && !!q.tela && vicino(q === qT ? '#tuo' : '#piede'); } tela.sporca = true; gira(); };
function tinta(i) { tela.tinta = tela.p && !calma && tela.atto?.tinge ? { da: tuo.tav, t0: performance.now() } : null; tuo.tav = i; const p = colori(), s = document.documentElement.style; p.forEach((c, j) => s.setProperty('--p' + j, c)); fin.luci.forEach((b, j) => b.style.setProperty('--c', p[j])); fin.img.src = `img/w${i}.webp`; rifai(true); }
$('#mescola').onclick = () => tinta((tuo.tav + 1) % TAVOLE.length);

/* ---------- impaginazione e scorrimento ---------- */
const nascosta = [0, 0], barra = (i, si) => { nascosta[i] = si; $('#barra').classList.toggle('via', nascosta.some(Boolean)); };
const semi = async v => { // il foglio dei dischi arriva in cinque strisce, una per volta: intero ferma la pagina
  if (!v || chiesto) return; chiesto = true; try { const F = [0, 1, 2, 3, 4].map(i => fetch(`img/campo${i}.webp`).then(r => r.blob())); for (let i = 0; i < 5; i++) { atlante[i] ||= await createImageBitmap(await F[i]); await new Promise(requestAnimationFrame); prato.disegna(); await new Promise(requestAnimationFrame); } } catch { chiesto = false; } prato.vai();
};
/* scene: chi usa la tela viva; muovi: l'avanzamento da 0 a 1, già levigato; vista: quanta parte dello schermo occupa */
const atti = [{ q: '#materie', scene: rulloM.scene, tinge: true, muovi: p => rulloM.scorri(p), strati: () => rulloM.strati(), vista: v => { const era = lente.vista; lente.vista = v > 0; if (lente.vista !== era && tela.p) vive.add(lente.passo); } }, { q: '#finestra', arriva: semi, muovi: p => fin.scorri(p) }, { q: '#campo', arriva: semi, vista: v => { const era = prato.vista; prato.vista = v > 0; if (v && !era) prato.vai(); } }, { q: '#ciclo', scene: [ciclo.s], tinge: true, muovi: p => ciclo.scorri(p), strati: () => [{ s: ciclo.s }] }, { q: '#opere', muovi: p => opere.scorri(p) }, { q: '#parla', scene: rulloP.scene, muovi: p => rulloP.scorri(p), strati: () => rulloP.strati() }, { q: '#tuo', vista: v => barra(0, v > .5) }, { q: '#open', vista: v => barra(1, v > .55) }, { q: '#piede' }];
for (const a of atti) { a.n = $(a.q); a.palco = a.n.querySelector('.palco'); a.dist = 1e9; } const vicino = q => atti.find(a => a.q === q).dist < H * 1.2;
/* le soste: col dito un colpo attraversa più schermate, e non se ne guarda nessuna. Sono punti di aggancio del browser, che li conosce prima di partire e ci arriva rallentando da solo.
   Qui quelle a scena aperta, in avanzamento della sezione, e una per ogni lavoro della striscia. Gli inizi delle altre sezioni sono nel foglio di stile */
const quieta = n => Array.from({ length: n }, (_, i) => i ? (i + .8) / n : 0), SOSTE = { '#materie': quieta(7), '#finestra': [0, .94], '#ciclo': [1], '#opere': [0, 1], '#parla': quieta(3) };
function sosta() {
  for (const a of atti) {
    const p = [...(SOSTE[a.q] || [])]; if (a.q === '#opere') for (const n of $$('.binario .o')) p.push(lim((n.offsetLeft + n.offsetWidth / 2 - W / 2) / opere.largo)); if (a.q === '#open') { const [uno, , tre] = $$('.apri li'); p.push(a.corsa > 1 && tre.offsetTop > uno.offsetTop ? (tre.offsetTop - H * .09) / a.corsa : 0); } // la seconda riga dei passi, dove c'è
    // non in pixel: girando il telefono si spostano insieme alla sezione, e chi guarda resta sulla stessa scena
    a.soste ||= p.map(() => { const n = el('i', { className: 'sosta' }); a.n.append(n); return n; }); p.forEach((k, i) => { a.soste[i].style.top = `calc((100% - 100vh) * ${k})`; });
  }
  document.documentElement.classList.add('soste');
}
let posto, messo = -1e9, alto = 0; // la sezione che si sta guardando e a che punto; messo: dove abbiamo portato noi la pagina; alto: lo schermo quando si è misurato
const scorre = () => Math.abs(scrollY - messo) > 1 && $('.palco').clientHeight === alto; // se la finestra è appena cambiata è il browser che sposta la pagina, non chi guarda
function situa() { // dove comincia e quanto è alta ogni sezione. Se la finestra le ha cambiate si resta nello stesso punto
  alto = $('.palco').clientHeight; let altra = false; for (const a of atti) { const r = a.n.getBoundingClientRect(), y = r.top + scrollY; altra ||= !(Math.abs(y - a.y) < .5 && Math.abs(r.height - a.h) < .5); a.y = y; a.h = r.height; a.corsa = Math.max(1, a.h - alto); }
  if (!altra) return; for (const a of atti) a.m = a.v = undefined; sporcoScorri = true; if (posto && !inMoto()) { scrollTo({ top: posto.a.y + posto.k * posto.a.h, behavior: 'instant' }); messo = scrollY; }
}
const segna = () => { const y = scrollY, a = atti.filter(a => a.y <= y + 1).pop() || atti[0]; posto = { a, k: (y - a.y) / a.h }; messo = -1e9; };
const guarda = new ResizeObserver(() => { situa(); if (sporcoScorri) gira(); }); // subito, a ogni cambio di altezza: basta la barra dei preferiti per spostare tutto
function posa() {
  if (!impaginata) { situa(); segna(); } // chi arriva da un collegamento a una sezione ci è già sopra, prima che le altezze siano quelle vere
  palco(); const l = lato(), stretto = W < 820; opere.posa(); const giu = stretto ? 260 : W <= 1180 ? 250 : 118; // in basso stanno cartellino e barra
  rulloM.scene.slice(1).forEach(q => { const n = W / H < .8 ? 4 : 1, t = q.testo; while (t.children.length > n) t.lastChild.remove(); while (t.children.length < n) { const c = t.firstChild.cloneNode(true); c.setAttribute('aria-hidden', true); t.append(c); } });
  rulloM.scene.forEach((q, i) => componi(q.testo, i ? { x: /Vinyl|Chrome/.test(q.box.dataset.mat) ? W * .06 : l, y: 70, h: V - 70 - (stretto ? 260 : 130), giu: .5 } : { y: 84, h: V - 84 - (stretto ? 110 : 104), giu: stretto ? .8 : .5 }));
  fin.posa(); prato.posa(); componi(ciclo.s.testo, { y: 40, h: V - 40 - giu, giu: .5 }); rulloP.scene.forEach(q => componi(q.testo, { y: V * .26, h: V * .74 - (stretto ? 290 : W <= 1180 ? 250 : 190), giu: .5 }));
  const t = $('#tuo'), po = $('.porta'); componi(qT.testo, { x: W * .06, y: 20, h: Math.max(140, t.clientHeight - po.offsetHeight - l - 50), giu: .5 }); const pi = $('#piede .scritta'), hp = componi(pi, { y: 24, h: V * .7, giu: 0 }); pi.style.height = hp + 24 + 'px'; componi($('#open .scritta'), { x: 0, y: 0, w: W - 2 * l, h: V * .5, giu: 0 }); $('#open .scritta').style.height = [...$('#open .scritta').children].reduce((a, s) => Math.max(a, +s.dataset.y + s.dataset.z * .8), 0) + 'px';
  rulloM.posa(); rulloP.posa(); situa(); if (tocco) sosta(); for (const a of atti) { a.m = a.v = undefined; guarda.observe(a.n); }
  for (const q of qO) q.posa?.(); if (tela.p) for (const id of [...tela.p.imgs.keys()]) if (id !== 'vuota') tela.p.togli(id); for (const c of compiti) c instanceof Scena ? c.pronta = false : c.sporco = true; tela.sporca = sporcoScorri = impaginata = true; gira();
}
function mira() { // dove sta lo scorrimento: di chi è la tela, e fin dove deve arrivare ogni scena
  const y = scrollY; let chi = null; if (scorre()) segna(); for (const a of atti) { const d = a.dist = Math.max(a.y - y - H, y - a.y - a.h); if (a.muovi) { const m = lim((y - a.y) / a.corsa); a.m = m; if (a.v === undefined || calma || d > 0 || Math.abs(m - a.v) * a.corsa > H * 1.5) { if (a.v !== m) { a.v = m; a.muovi(m); if (a === tela.atto) tela.sporca = true; } } } a.vista?.(d < 0 ? (Math.min(y + H, a.y + a.h) - Math.max(y, a.y)) / H : 0); if (d < H * .9) a.arriva?.(true); if (a.scene && d < H * .9 && (!chi || d < chi.dist)) chi = a; } if (chi && tela.p) tela.metti(chi);
}
addEventListener('scroll', () => { if (scorre()) scorso = performance.now(); sporcoScorri = true; gira(); }, { passive: true }); document.addEventListener('visibilitychange', gira);
{ let g; addEventListener('resize', () => { clearTimeout(g); g = setTimeout(() => { if (impaginata && (W !== document.documentElement.clientWidth || H !== $('.palco').clientHeight)) posa(); }, 160); }); } // la barra del telefono che si ritira non cambia nessuna delle due

/* ---------- avvio: appena c'è il carattere si disegna l'apertura, il resto si prepara dietro ---------- */
const fermo = () => { document.body.classList.add('fermo'); tela.lascia(); tela.c.remove(); tela.p = null; for (const q of qO) q.rinuncia(); };
function tara() { // quanto costa un milione di pixel, tolto il tempo che ci mette comunque la risposta
  const p = tela.p, g = p.gl, b = new Uint8Array(4), s = rulloM.scene[0], c = tela.c, m = Math.min(512, c.width, c.height), giro = (n, lato) => { g.enable(g.SCISSOR_TEST); g.scissor(0, 0, lato, lato); const t = performance.now(); for (let i = 0; i < n; i++) s.disegna({}); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); g.disable(g.SCISSOR_TEST); return performance.now() - t; };
  giro(1, m); const vuoto = Math.min(giro(3, 1), giro(3, 1)); costo = Math.max(.3, (Math.min(giro(3, m), giro(3, m)) - vuoto) / 3 / (m * m / 1e6)) * 2; // le scene più ricche costano il doppio dell'apertura
  const k = tela.fine(), giusto = Math.sqrt((tocco ? 9 : 14) / costo * 1e6 / (W * H)); tela.calo = lim(giusto / k, Math.min(1, .8 / k), 1); tela.sporca = tela.forza = true; return costo * W * H * (k * tela.calo) ** 2 / 1e6 < 110;
}
tinta(0); document.fonts.load('600 100px ArchivoLargo').catch(() => {}).then(() => {
  posa(); tela.misura(); try { tela.p = new Pennello(tela.c); } catch { return fermo(); } let via; tela.p.suPerso = () => { tela.lascia(); via = setTimeout(fermo, 6000); }; tela.p.suTorna = () => { clearTimeout(via); for (const c of compiti) { c.pronta = false; c.sporco = true; } tela.segni = []; tela.sporca = true; gira(); };
  const s = rulloM.scene[0]; sporcoScorri = true; vive.add(() => { if (!tela.p) return false; if (s.perso) { fermo(); return false; } if (!s.pronta) return; if (!tara()) { fermo(); return false; } if (lente.vista) vive.add(lente.passo); if (prato.vista) prato.vai(); const t0 = performance.now(); if (scrollY < H * .3 && !calma) vive.add(t => { if (rulloM.i > 0 || inMoto()) return false; if (t - t0 < 1500 && rulloM.scene.some(x => x.manca())) return; piega(); return false; }); return false; });
  gira(); window.grana = { get costo() { return costo; }, compiti, tela };
});
