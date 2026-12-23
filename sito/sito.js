/* Il sito parte dalle immagini ferme di sito/img. Quando il motore di Grana è pronto, disco, modelli, oro e mare diventano vivi. */
const $ = s => document.querySelector(s), calma = matchMedia('(prefers-reduced-motion: reduce)').matches, px = Math.min(devicePixelRatio || 1, 2), dolce = k => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
const ferma = (f, w, h, alt = '') => el('img', { src: `img/${f}.webp`, width: w, height: h, alt, loading: 'lazy', decoding: 'async' }), pronti = [];

/* ---------- il disco in alto: luci da trascinare, materiali da cambiare ---------- */
{
  const box = $('#sole'), c = box.querySelector('canvas'); let doc = sole(MATERIE[0][1]), sporco = 0;
  const rifai = () => { if (motore && !sporco) sporco = requestAnimationFrame(() => { sporco = 0; dipingi(c, doc); }); };
  const scelte = MATERIE.map(([nome, fx], i) => { const b = el('button', { type: 'button' }, ferma('m' + i, 120, 120), nome); b.setAttribute('aria-pressed', !i); b.onclick = () => { const p = doc.points; doc = sole(fx); doc.points = p; scelte.forEach(s => s.setAttribute('aria-pressed', s === b)); rifai(); }; return b; });
  $('#materie div').append(...scelte); $('#materie').hidden = false;
  pronti.push(() => {
    c.width = c.height = Math.round(Math.min(box.clientWidth * px, 1400)); const invito = el('span', { className: 'invito', textContent: 'Drag the light' }); invito.style.left = LUCI[0].x * 100 + '%'; invito.style.top = LUCI[0].y * 100 + '%';
    doc.points.forEach((p, i) => {
      const b = el('button', { className: 'luce', type: 'button' }); b.style.setProperty('--c', p.c); b.setAttribute('aria-label', `Light ${i + 1}, use the arrow keys to move it`); box.append(b);
      const metti = (x, y) => { const q = doc.points[i], r = Math.hypot(x - .5, y - .5), m = r > .47 ? .47 / r : 1; q.x = .5 + (x - .5) * m; q.y = .5 + (y - .5) * m; b.style.left = q.x * 100 + '%'; b.style.top = q.y * 100 + '%'; rifai(); }; metti(p.x, p.y);
      b.onpointerdown = e => { b.setPointerCapture(e.pointerId); invito.style.opacity = 0; }; b.onpointermove = e => { if (!b.hasPointerCapture(e.pointerId)) return; const r = box.getBoundingClientRect(); metti((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
      b.onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); invito.style.opacity = 0; metti(doc.points[i].x + d[0] * .02, doc.points[i].y + d[1] * .02); } };
    });
    box.append(invito); dipingi(c, doc); box.classList.add('vivo');
  });
}

/* ---------- i modelli: si muovono al passaggio del puntatore, o al tocco ---------- */
if (!calma) document.querySelectorAll('#muro figure').forEach((f, i) => {
  const c = el('canvas', { width: 360, height: 360 }); let d, giro = 0, da = 0; f.firstElementChild.append(c);
  const passo = t => { dipingi(c, d, Math.max(0, t - da) / 1000 / d.anim.dur % 1); giro = requestAnimationFrame(passo); };
  f.onpointerenter = () => { if (!motore) return; d ??= muroDoc(MURO[i][0]); cancelAnimationFrame(giro); da = performance.now(); giro = requestAnimationFrame(passo); }; f.onpointerleave = f.onpointercancel = () => { cancelAnimationFrame(giro); if (d) c.getContext('2d').clearRect(0, 0, 360, 360); };
});

/* ---------- l'oro in ciclo ---------- */
pronti.push(() => {
  const c = $('#oro'), b = $('#pausa'), k = Math.min(1, 1280 / c.clientWidth); c.width = Math.round(c.clientWidth * k); c.height = Math.round(c.clientHeight * k); const d = oroDoc(c.width, c.height);
  let va = !calma, dentro = false, giro = 0, fase = 0, prima = 0; const via = () => { if (!giro) giro = requestAnimationFrame(passo); };
  function passo(t) { giro = 0; if (!va || !dentro || document.hidden) { prima = 0; return; } if (t - prima > 30) { fase = (fase + (prima ? Math.min(t - prima, 100) : 0) / 12000) % 1; prima = t; dipingi(c, d, fase); } via(); }
  const nome = () => { b.textContent = va ? 'Pause' : 'Play'; }; nome(); b.hidden = false; b.onclick = () => { va = !va; nome(); via(); }; document.addEventListener('visibilitychange', via); new IntersectionObserver(v => { dentro = v[0].isIntersecting; via(); }).observe(c);
});

/* ---------- le richieste a parole ---------- */
{
  const c = $('#mare canvas'), esa = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), tinta = (a, b, k) => '#' + esa(a).map((v, i) => Math.round(mix(v, esa(b)[i], k)).toString(16).padStart(2, '0')).join('');
  let v = FRASI[0][1], col = FRASI[0][2], giro = 0, carta = 0;
  const righe = ['Sparkle', 'Size', 'Ripples'].map(n => { const g = el('i'), q = el('dd'); $('#valori').append(el('div', {}, el('dt', { textContent: n }), g, q)); return x => { g.style.setProperty('--v', x); q.textContent = Math.round(x); }; }), scrivi = () => righe.forEach((f, i) => f(v[i])); scrivi();
  const vai = i => { bottoni.forEach((b, k) => { b.setAttribute('aria-checked', k === i); b.tabIndex = k === i ? 0 : -1; }); cancelAnimationFrame(giro); const da = v, dc = col, t0 = performance.now(), [, a, ac, p] = FRASI[i]; carta = p; const passo = t => { const k = calma ? 1 : dolce((t - t0) / 1100); v = da.map((x, j) => mix(x, a[j], k)); col = dc.map((x, j) => tinta(x, ac[j], k)); scrivi(); if (motore) dipingi(c, mareDoc(v, col, carta), .02); if (k < 1) giro = requestAnimationFrame(passo); }; giro = requestAnimationFrame(passo); };
  const bottoni = FRASI.map(([t], i) => { const b = el('button', { type: 'button', textContent: t }); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', !i); b.tabIndex = i ? -1 : 0; b.onclick = () => vai(i); b.onkeydown = e => { const s = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (s) { e.preventDefault(); const k = (i + s + FRASI.length) % FRASI.length; vai(k); bottoni[k].focus(); } }; return b; }); $('#frasi').append(...bottoni);
  pronti.push(() => { if (v !== FRASI[0][1]) dipingi(c, mareDoc(v, col, carta), .02); });
}
$('#copia').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText($('.comando code').textContent); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren($('.comando code')); b.textContent = 'Press ⌘C'; } setTimeout(() => { b.textContent = 'Copy'; }, 1800); };

/* ---------- il motore si accende dietro le quinte ----------
   Lo shader è grande: dove si può lo si compila in parallelo in un contesto di prova, così la pagina non si blocca e il motore lo ritrova già pronto. Senza WebGL 2 restano le immagini. */
const compila = () => new Promise(fatto => {
  const g = el('canvas', { width: 1, height: 1 }).getContext('webgl2'), x = g?.getExtension('KHR_parallel_shader_compile'); if (!x) return fatto(); const p = g.createProgram();
  for (const [t, s] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]]) { const n = g.createShader(t); g.shaderSource(n, s); g.compileShader(n); g.attachShader(p, n); } g.bindAttribLocation(p, 0, 'aPos'); g.linkProgram(p);
  const guarda = () => { if (!g.isContextLost() && !g.getProgramParameter(p, x.COMPLETION_STATUS_KHR)) return setTimeout(guarda, 60); fatto(() => g.getExtension('WEBGL_lose_context')?.loseContext()); }; guarda();
});
addEventListener('load', () => setTimeout(async () => { try { const chiudi = await compila(); motore = new Engine(document.createElement('canvas')); chiudi?.(); } catch { return document.body.classList.add('fermo'); } pronti.forEach(f => f()); }, 100));
