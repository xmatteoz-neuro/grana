/* Quello che gli agenti possono fare con Grana. L'elenco degli strumenti, con le descrizioni, sta in tools.json:
   lo legge il programmino MCP, che poi passa qui ogni chiamata. Ogni funzione restituisce { dati, immagine? }. */
const GranaAgent = (() => {
  const A = () => window.GranaApp, bad = m => { throw new Error(m); }, say = (it, en) => Lingua.code === 'it' ? it : en; // agli agenti si risponde in italiano o in inglese; i nomi degli strumenti e dei campi non cambiano
  const round = n => Math.round(n * 1000) / 1000, fold = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const hex = c => { let h = String(c ?? '').trim().replace(/^#/, ''); if (/^[0-9a-f]{3}$/i.test(h)) h = [...h].map(x => x + x).join(''); return /^[0-9a-f]{6}$/i.test(h) ? '#' + h.toLowerCase() : null; };
  const cols = l => { if (!Array.isArray(l) || l.length < 2 || l.length > 12) bad(say('“colori” vuole da 2 a 12 codici HEX', '“colori” takes 2 to 12 HEX codes') + ': ["#101820", "#e4572e", "#f3e9dc"]'); return l.map(c => hex(c) || bad(noHex(c))); };
  const noHex = c => say(`“${c}” non è un colore HEX`, `“${c}” is not a HEX colour`), needNum = () => say('serve un numero', 'needs a number');
  const catOf = p => GALLERY.find(g => g[1].includes(p))?.[0], fxOn = d => Object.keys(d.fx).filter(k => d.fx[k].on), typeName = t => { const n = A().TYPES.find(x => x[0] === t)?.[1]; return n ? tr(n) : t; }, both = (a, b) => a === b ? a : `${a}, ${b}`; // il codice italiano e il nome che l'utente vede
  const palette = d => d.type === 'punti' ? [d.bg, ...d.points.map(p => p.c)] : d.type === 'rete' ? [...new Set(d.mesh.map(m => m.c))] : d.stops.map(s => s.c);
  const near = (d, c) => Math.min(...palette(d).map(p => { const v = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return Math.hypot(...[0, 1, 2].map(i => (v(p, i) - v(c, i)) * [.55, .77, .33][i])); }));

  /* ---- immagini di ritorno ---- */
  const b64 = async c => { const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .88)); return { data: await GranaNative.b64(b), mime: 'image/jpeg' }; };
  async function draw(d, side, t) {
    if (d.img.id) await A().loadImg(d.img.id);
    const k = Math.min(side, Math.max(d.w, d.h)) / Math.max(d.w, d.h), w = Math.max(1, Math.round(d.w * k)), h = Math.max(1, Math.round(d.h * k)), c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').putImageData(new ImageData(A().engine.tile(d, 0, 0, w, h, k, t === undefined ? {} : A().poseT(t, d.anim)), w, h), 0, 0); return c;
  }
  async function sheet(rows) { // foglio di provini con i nomi sotto
    const W = 300, H = 188, n = Math.min(4, rows.length), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = n * (W + 12) + 12; c.height = Math.ceil(rows.length / n) * (H + 40) + 12;
    x.fillStyle = '#f2f2f2'; x.fillRect(0, 0, c.width, c.height); x.font = '500 15px Archivo, sans-serif';
    for (const [i, [name, d]] of rows.entries()) { if (d.img.id) await A().loadImg(d.img.id, true); const t = document.createElement('canvas'); A().engine.thumb(d, t, W, H); const X = 12 + i % n * (W + 12), Y = 12 + Math.floor(i / n) * (H + 40); x.drawImage(t, X, Y); x.fillStyle = '#161616'; x.fillText(name, X, Y + H + 20, W); }
    return b64(c);
  }

  /* ---- modifiche: ogni voce si controlla prima, e se una è sbagliata non si applica niente ---- */
  const flat = (o, p = '', out = {}) => { for (const k in o) { const v = o[k], q = p ? p + '.' + k : k; v && typeof v === 'object' && !Array.isArray(v) ? flat(v, q, out) : out[q] = v; } return out; };
  const at = (o, path) => path.split('.').reduce((a, k) => a?.[k], o), put = (o, path, v) => { const k = path.split('.'), l = k.pop(); k.reduce((a, q) => a[q], o)[l] = v; };
  const LISTS = { points: [1, 12, ['x', 'y', 'c', 'rx', 'ry', 'a'], { rx: .3, ry: .3, a: 0 }], stops: [2, 12, ['p', 'c', 'm'], { m: .5 }], mesh: [4, 20, ['x', 'y', 'c'], {}] };
  const closest = path => { const w = path.split('.').pop(), all = Object.keys(flat(DOC0)); return all.filter(k => k.startsWith(path.split('.').slice(0, 2).join('.') + '.') || k.split('.').pop() === w).slice(0, 14); };
  function change(d, mods) {
    const err = [], note = [], F = flat(mods), todo = [];
    for (const [k, v] of Object.entries(F)) {
      const def = at(DOC0, k);
      if (k === 'type' || k === 'v' || /^img\.(id|name|w|h)$/.test(k)) { err.push(k === 'type' ? say('type: usa l’argomento “tipo”', 'type: use the “tipo” argument') : k + say(': non si cambia da qui', ': can’t be changed here') + (k[0] === 'i' ? say(', usa lo strumento “sfondo”', ', use the “sfondo” tool') : '')); continue; }
      if (LISTS[k]) {
        const [a, b, keys, base] = LISTS[k]; if (!Array.isArray(v) || v.length < a || v.length > b) { err.push(`${k}: ` + say(`serve una lista da ${a} a ${b} elementi`, `needs a list of ${a} to ${b} items`)); continue; }
        if (k === 'mesh' && v.length !== (F.mc ?? d.mc) * (F.mr ?? d.mr)) { err.push(say('mesh: servono esattamente mc × mr nodi, cioè ', 'mesh: needs exactly mc × mr nodes, that is ') + (F.mc ?? d.mc) * (F.mr ?? d.mr)); continue; }
        todo.push([k, v.map((p, i) => { const o = { ...base }; for (const q in p) { if (!keys.includes(q)) err.push(`${k}[${i}].${q}: ${say('non esiste, gli elementi hanno', 'doesn’t exist, items have')} ${keys.join(', ')}`); else if (q === 'c') o.c = hex(p.c) || void err.push(`${k}[${i}].c: ${noHex(p.c)}`); else if (Number.isFinite(p[q])) o[q] = p[q]; else err.push(`${k}[${i}].${q}: ${needNum()}`); } for (const q of keys) if (!(q in o)) err.push(`${k}[${i}]: ${say('manca', 'missing')} ${q}`); return o; })]); continue;
      }
      if (def === undefined || typeof def === 'object') { const s = closest(k); err.push(k + say(': non esiste.', ': doesn’t exist.') + (s.length ? say(' Forse cercavi: ', ' Did you mean: ') + s.join(', ') : say(' Usa “parametri” per l’elenco', ' Use “parametri” for the list'))); continue; }
      if (ENUM[k]) ENUM[k].includes(v) ? todo.push([k, v]) : err.push(`${k}: ${say('valori possibili', 'allowed values')} ${ENUM[k].join(', ')}`);
      else if (typeof def === 'number') { const l = LIM[k]; if (!Number.isFinite(v)) err.push(`${k}: ${needNum()}`); else if (l && (v < l[0] || v > l[1])) err.push(`${k}: ${say('va da', 'goes from')} ${l[0]} ${say('a', 'to')} ${l[1]}`); else todo.push([k, v]); }
      else if (typeof def === 'boolean') typeof v === 'boolean' ? todo.push([k, v]) : err.push(`${k}: true / false`);
      else if (HEX.test(def)) hex(v) ? todo.push([k, hex(v)]) : err.push(`${k}: ${noHex(v)}`);
      else typeof v === 'string' && v.trim() ? todo.push([k, v.trim()]) : err.push(`${k}: ${say('serve un testo', 'needs text')}`);
    }
    if (err.length) bad(say('Non ho cambiato niente:\n', 'Nothing was changed:\n') + err.join('\n'));
    for (const [k, v] of todo) put(d, k, v);
    for (const f of new Set(todo.map(([k]) => k.match(/^fx\.(\w+)\./)?.[1]).filter(Boolean))) if (!d.fx[f].on && F[`fx.${f}.on`] === undefined) { d.fx[f].on = true; note.push(`fx.${f} ` + say('era spento: l’ho acceso', 'was off, so I turned it on')); }
    return note;
  }
  function edit(d, a) { // argomenti comuni a “crea” e “modifica”
    const note = [];
    if (a.tipo && a.tipo !== d.type) { if (!ENUM.type.includes(a.tipo)) bad(say('Tipo sconosciuto. Tipi: ', 'Unknown type. Types: ') + ENUM.type.join(', ')); d = normalize(A().convert(d, a.tipo)); }
    const s = {}; if (a.larghezza !== undefined) s.w = a.larghezza; if (a.altezza !== undefined) s.h = a.altezza; if (a.nome) s.name = String(a.nome).slice(0, 60);
    const list = a.colori && cols(a.colori); note.push(...change(d, { ...s, ...(a.modifiche || {}) })); return { d, note, list };
  }

  /* ---- risposte ---- */
  const brief = d => { // solo ciò che conta per questo tipo, non le centinaia di campi che non lo toccano
    const o = { nome: d.name, tipo: `${d.type} (${typeName(d.type)})`, formato: `${d.w} × ${d.h}`, colori: palette(d) };
    if (d.type === 'punti') { o.bg = d.bg; o.points = d.points.map(p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === 'number' ? round(v) : v]))); } else if (d.type === 'rete') Object.assign(o, { mc: d.mc, mr: d.mr, mesh: d.mesh.map(m => ({ x: round(m.x), y: round(m.y), c: m.c })) }); else { o.stops = d.stops; o.axis = Object.fromEntries(Object.entries(d.axis).map(([k, v]) => [k, round(v)])); }
    o.texture = Object.fromEntries(fxOn(d).map(k => [k, d.fx[k]])); o.animazione = d.anim; if (d.img.id) o.sfondo = { ...d.img, id: undefined }; return o;
  };
  async function shown(extra, side = 900) { const d = A().doc; return { dati: { ...extra, nome: d.name, tipo: d.type, formato: `${d.w} × ${d.h}`, colori: palette(d), texture: fxOn(d), salvato: A().saved, id: A().curId }, immagine: await b64(await draw(d, side)) }; }
  const describe = (q, d) => A().describe(q).filter(c => c.path).map(c => { const o = { campo: c.path, nome: c.label }; if (c.opts) o.valori = c.opts; else if (c.bool) o.valori = [true, false]; else if (c.color) o.valori = say('colore HEX', 'HEX colour'); else { o.da = c.min; o.a = c.max; if (c.unit) o.unita = c.unit; } o.ora = at(d, c.path); return o; });
  const free = () => { if (A().busy) bad(say('Grana sta già esportando: riprova tra poco', 'Grana is already exporting: try again shortly')); };

  const T = {
    async cerca_modelli({ testo = '', categoria, colore, animati, preferiti, limite = 12, provini = true }) {
      const words = fold(testo).split(/[\s,]+/).filter(Boolean), c = colore ? hex(colore) || bad(say('“colore” vuole un codice HEX', '“colore” takes a HEX code')) : null, cat = categoria && (GALLERY.find(g => [g[0], tr(g[0])].some(n => fold(n) === fold(categoria)))?.[0] || bad(say('Categorie: ', 'Categories: ') + GALLERY.map(g => both(g[0], tr(g[0]))).join('; '))), fav = Lib.favs();
      const fx = Object.fromEntries(A().describe({}).filter(x => x.fx).map(x => [x.fx, x.label]));
      let l = PRESETS.map(p => { const hay = [[p.name + ' ' + nome(p.name), 6], [catOf(p) + ' ' + tr(catOf(p)), 4], [p.type + ' ' + typeName(p.type), 3], [fxOn(p).flatMap(k => [k, fx[k], p.fx[k].kind]).join(' '), 2]]; return { p, s: words.reduce((s, w) => { const m = Math.max(0, ...hay.map(([h, v]) => fold(h).includes(w) ? v : 0)); return m && s >= 0 ? s + m : -1; }, 0) }; });
      l = l.filter(({ p, s }) => s >= 0 && (!cat || catOf(p) === cat) && (!animati || p.anim.on) && (!preferiti || fav.includes(p.name)));
      l.sort((a, b) => c ? near(a.p, c) - near(b.p, c) : b.s - a.s); const all = l.length; l = l.slice(0, Math.max(1, Math.min(24, limite))).map(x => x.p);
      return { dati: { trovati: all, categorie: GALLERY.map(g => `${both(g[0], tr(g[0]))} (${g[1].length})`), modelli: l.map(p => ({ nome: nome(p.name), categoria: both(catOf(p), tr(catOf(p))), tipo: p.type, colori: palette(p).slice(0, 8), texture: fxOn(p), animato: p.anim.on })), ...(all ? {} : { nota: say('Nessun modello con tutte queste parole: prova con meno, o per categoria', 'No preset matches all these words: try fewer, or a category') }) }, immagine: provini && l.length ? await sheet(l.map(p => [nome(p.name), p])) : undefined };
    },
    async stato() { const d = A().doc; return { dati: { ...brief(d), salvato: A().saved, id: A().curId }, immagine: await b64(await draw(d, 900)) }; },
    async parametri({ tipo, effetto, movimento }) {
      const d = A().doc, fx = A().describe({}).filter(c => c.fx).map(c => ({ effetto: c.fx, nome: c.label, varianti: ENUM[`fx.${c.fx}.kind`], attivo: d.fx[c.fx].on }));
      if (tipo) { if (!ENUM.type.includes(tipo)) bad(say('Tipi: ', 'Types: ') + ENUM.type.join(', ')); return { dati: { tipo, nome: typeName(tipo), campi: describe({ type: tipo }, d), nota: tipo === 'punti' ? say('I colori stanno in points [{x, y, c, rx, ry, a}], con x e y da 0 a 1 sul foglio, e in bg', 'Colours live in points [{x, y, c, rx, ry, a}], x and y from 0 to 1 on the canvas, and in bg') : tipo === 'rete' ? say('I colori stanno in mesh, mc × mr nodi {x, y, c} per righe', 'Colours live in mesh, mc × mr nodes {x, y, c} row by row') : say('I colori stanno in stops [{p da 0 a 1, c, m}]; axis {ax, ay, bx, by} è l’asse da A a B, da 0 a 1 sul foglio', 'Colours live in stops [{p from 0 to 1, c, m}]; axis {ax, ay, bx, by} is the axis from A to B, 0 to 1 on the canvas') } }; }
      if (effetto) { if (!FX0[effetto]) bad(say('Effetti: ', 'Effects: ') + Object.keys(FX0).join(', ')); return { dati: { effetto, ...fx.find(f => f.effetto === effetto), accendi: `fx.${effetto}.on`, campi: describe({ fx: effetto }, d), tutti: Object.keys(FX0[effetto]).map(k => `fx.${effetto}.${k}`) } }; }
      if (movimento) return { dati: { campi: describe({ move: true }, d), accendi: 'anim.on', nota: say('Il ciclo si chiude sempre: cyc, flow e spin sono giri interi', 'The loop always closes: cyc, flow and spin are whole turns') } };
      return { dati: { tipi: A().TYPES.map(([k, n]) => ({ tipo: k, nome: n })), effetti: fx, nota: say('Chiama di nuovo con “tipo”, “effetto” o “movimento” per i campi e i limiti', 'Call again with “tipo”, “effetto” or “movimento” for fields and limits') } };
    },
    async crea(a) {
      let base = DOC0; if (a.modello) { const f = fold(a.modello); base = PRESETS.find(p => fold(nome(p.name)) === f) || PRESETS.find(p => fold(p.name) === f) || bad(say(`Nessun modello si chiama “${a.modello}”. Vicini: `, `No preset is called “${a.modello}”. Close: `) + `${PRESETS.filter(p => fold(nome(p.name)).includes(f.slice(0, 4))).slice(0, 8).map(p => nome(p.name)).join(', ') || 'cerca_modelli'}`); }
      const { d, note, list } = edit(normalize(clone(base)), a); if (!a.modello && !a.nome) d.name = tr('Senza titolo'); else if (a.modello && !a.nome) d.name = nome(base.name); A().open(d); if (list) A().applyColors(list); return shown({ fatto: a.modello ? say(`Aperto dal modello “${nome(base.name)}”`, `Opened from preset “${nome(base.name)}”`) : say('Nuovo gradiente', 'New gradient'), note: note.length ? note : undefined });
    },
    async modifica(a) { const { d, note, list } = edit(A().doc, a); A().replace(d); if (list) A().applyColors(list); return shown({ fatto: say('Modificato', 'Changed'), note: note.length ? note : undefined }); },
    async varia({ cosa = ['colori', 'forma'] }) { A().vary({ colori: cosa.includes('colori'), forma: cosa.includes('forma'), texture: cosa.includes('texture') }); return shown({ fatto: say('Variante', 'Variation') }); },
    async annulla({ passi = 1, ripeti = false }) { for (let i = 0; i < Math.min(50, Math.max(1, passi)); i++) A().undo(ripeti ? 1 : -1); return shown({ fatto: ripeti ? say('Ripetuto', 'Redone') : say('Annullato', 'Undone') }); },
    async anteprima({ lato = 1200, tempo }) { const d = A().doc; return { dati: { nome: d.name, tempo }, immagine: await b64(await draw(d, Math.min(2000, Math.max(200, lato)), tempo)) }; },
    async sfondo({ percorso, rimuovi, modifiche }) {
      if (rimuovi) { const d = A().doc; d.img = clone(DOC0.img); A().replace(d); return shown({ fatto: say('Sfondo tolto', 'Background removed') }); }
      if (percorso) { const f = await GranaNative.call('readImage', { path: percorso }), p = await Lib.addImage(new File([GranaNative.unb64(f.data, f.type)], f.name, { type: f.type })).catch(() => bad(say('Non riesco a leggere questa immagine', 'Can’t read this image'))); await A().loadImg(p.id); A().setBg(p); } else if (!A().doc.img.id) bad(say('Non c’è uno sfondo: indica “percorso”', 'There is no background: pass “percorso”'));
      if (modifiche) { const d = A().doc, m = {}; for (const [k, v] of Object.entries(flat(modifiche))) m[k.startsWith('img.') ? k : 'img.' + k] = v; change(d, m); A().replace(d); } return shown({ fatto: say('Sfondo aggiornato', 'Background updated'), sfondo: { ...A().doc.img, id: undefined } });
    },
    async salva({ raccolta, copia = false }) { A().save({ copy: copia, folder: raccolta === undefined ? undefined : String(raccolta).trim().slice(0, 40) }); await Lib.keepNow(); return { dati: { fatto: say('Salvato in archivio', 'Saved to the library'), nome: A().doc.name, id: A().curId, raccolta: Lib.item(A().curId)?.folder || undefined } }; },
    async archivio({ testo = '', raccolta, limite = 24, provini = true }) {
      const f = fold(testo); let l = Lib.items().filter(i => !i.del && fold(i.doc.name).includes(f) && (!raccolta || fold(i.folder || '') === fold(raccolta))).sort((a, b) => b.ts - a.ts); const all = l.length; l = l.slice(0, Math.max(1, Math.min(48, limite)));
      return { dati: { trovati: all, raccolte: Lib.folders(), gradienti: l.map(i => ({ id: i.id, nome: i.doc.name, raccolta: i.folder || undefined, preferito: !!i.fav, tipo: i.doc.type, formato: `${i.doc.w} × ${i.doc.h}`, modificato: new Date(i.ts).toISOString() })) }, immagine: provini && l.length ? await sheet(l.slice(0, 24).map(i => [i.doc.name, i.doc])) : undefined };
    },
    async apri({ id, nome }) { const l = Lib.items().filter(i => !i.del), it = id ? l.find(i => i.id === id) : l.filter(i => fold(i.doc.name) === fold(nome || '')).sort((a, b) => b.ts - a.ts)[0]; if (!it) bad(say('Non c’è in archivio: usa “archivio” per l’elenco', 'Not in the library: use “archivio” for the list')); A().open(it.doc, it.id); return shown({ fatto: say('Aperto', 'Opened') }); },
    async esporta_immagine({ formato = 'png', larghezza, scala, qualita = 92, cartella, nome, copia_appunti = false }) {
      free(); const F = FORMATS[formato] || bad(say('Formati: ', 'Formats: ') + Object.keys(FORMATS).join(', ')), d = A().doc, s = larghezza ? larghezza / d.w : scala || 1, W = Math.round(d.w * s), H = Math.round(d.h * s);
      if (!(s > 0) || Math.min(W, H) < 1 || Math.max(W, H) > 16384 || W * H > F.max) bad(say(`${W} × ${H} è troppo per ${F.name}: riduci la larghezza o la scala`, `${W} × ${H} is too much for ${F.name}: lower the width or the scale`));
      A().busy = true; try {
        if (d.img.id) await A().loadImg(d.img.id); const b = await makeFile(A().engine, d, { format: formato, scale: s, quality: qualita }); if (copia_appunti) { if (formato !== 'png') bad(say('Negli appunti va solo il PNG', 'Only PNG can go to the clipboard')); await GranaNative.copyPNG(b); }
        const path = await GranaNative.write(b, { folder: cartella, name: file(d, nome, W, H), ext: ext(formato) }); A().logged('Esportato ' + F.name, d); A().toast(tr('{0} esportato', F.name)); return { dati: { file: path, formato: F.name, misure: `${W} × ${H}`, mb: round(b.size / 1e6) } };
      } finally { A().busy = false; }
    },
    async esporta_video({ formato = 'mp4', lato_corto = 1080, fps, ripetizioni = 1, qualita = 80, cartella, nome }) {
      free(); if (!['mp4', 'webm', 'gif'].includes(formato)) bad(say('Formati: mp4, webm, gif', 'Formats: mp4, webm, gif')); const d = A().doc, gif = formato === 'gif', m = Math.min(d.w, d.h), n = Math.min(lato_corto, gif ? 720 : 2160), [W, H] = [d.w, d.h].map(v => Math.max(2, Math.round(v * n / m / 2) * 2));
      if (Math.max(W, H) > 4096) bad(say(`${W} × ${H} supera i 4096 px: riduci lato_corto`, `${W} × ${H} is over 4096 px: lower lato_corto`)); const f = Math.round(Math.min(gif ? 25 : 60, Math.max(8, fps || (gif ? 20 : 30)))), ok = await videoSupport(W, H, f); if (!ok[formato]) bad(say(`Qui non riesco a scrivere ${formato} a ${W} × ${H}`, `Can’t write ${formato} at ${W} × ${H} here`));
      A().busy = true; try {
        const b = await A().renderVideo(d, { W, H, fps: f, format: formato, quality: qualita, rep: Math.min(10, Math.max(1, Math.round(ripetizioni))), onProgress() {} }); const path = await GranaNative.write(b, { folder: cartella, name: file(d, nome, W, H), ext: formato });
        A().logged('Esportato ' + formato.toUpperCase(), d); A().toast(tr('{0} esportato', formato.toUpperCase())); return { dati: { file: path, misure: `${W} × ${H}`, fps: f, secondi: round(d.anim.dur * (gif ? 1 : ripetizioni)), mb: round(b.size / 1e6) } };
      } finally { A().busy = false; }
    },
  };
  const ext = f => ({ tiff: 'tif' })[f] || f, file = (d, n, W, H) => (n ? String(n).replace(/\.(png|jpe?g|webp|tiff?|pdf|mp4|webm|gif)$/i, '') : fileName(d.name) + `-${W}x${H}`);
  let q = Promise.resolve(); // una richiesta alla volta
  return {
    names: Object.keys(T),
    call(name, args) { const run = q.then(async () => { await A().ready; if (!A().engine) bad(say('La grafica non è disponibile', 'Graphics are not available')); if (!T[name]) bad(say('Strumento sconosciuto: ', 'Unknown tool: ') + name); const { dati, immagine } = await T[name](args || {}); return JSON.stringify({ testo: JSON.stringify(dati), immagine }); }); q = run.catch(() => {}); return run; },
  };
})();
