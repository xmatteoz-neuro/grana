/* Archivio: gradienti salvati, preferiti, raccolte, cronologia, cestino e immagini.
   Ogni scrittura finisce subito nella copia locale (IndexedDB) e in una coda; la coda si svuota verso l'account
   appena si può. Se la rete manca o la pagina si chiude a metà, al prossimo avvio si riprende da lì. */
const Lib = (() => {
  const nat = GranaNative?.store;
  const C = { items: '', hist: '/lists/cronologia', pics: '/lists/immagini', prefs: '/lists/preferenze' };
  const S = { items: new Map(), hist: new Map(), pics: new Map(), prefs: new Map() }, seen = {}; // seen: raccolte già lette dall'account
  let idb = null, db = null, base = '', assets = null, queue = new Map(), flushing = false, wait = 4000, timer = 0, mode = 'carico', cb = () => {}, ready, failed = false, unread = false;

  /* ---- copia locale ---- */
  const open = () => new Promise(ok => { try { const r = indexedDB.open('grana', 1); r.onupgradeneeded = () => { r.result.createObjectStore('img'); r.result.createObjectStore('kv'); }; r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); setTimeout(() => ok(null), 4000); } catch { ok(null); } });
  const tx = (st, m, f) => nat ? Promise.resolve(f(nat[st])) : new Promise((ok, no) => { if (!idb) return ok(undefined); try { const t = idb.transaction(st, m), r = f(t.objectStore(st)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error || new Error('spazio')); } catch (e) { no(e); } });
  const ram = new Map(); // immagini, se IndexedDB non c'è
  let loaded = false, keepT; const keep = () => { clearTimeout(keepT); if (!loaded) return; // prima si legge, poi si scrive: mai un archivio vuoto sopra quello buono
    keepT = setTimeout(keepNow, 120); };
  const keepNow = () => { clearTimeout(keepT); const o = { queue: [...queue], S: Object.fromEntries(Object.entries(S).map(([k, m]) => [k, [...m]])) }; if (!idb) { try { localStorage.setItem('grana.lib', JSON.stringify(o)); } catch {} return; } return tx('kv', 'readwrite', s => s.put(o, 'lib')).catch(() => {}); };

  /* ---- scritture ---- */
  const row = v => { const { id, ...r } = v; return r; };
  function write(c, id, v) { // v null: elimina
    if (v) S[c].set(id, { ...v, id }); else S[c].delete(id);
    if (!nat) queue.set(c + '|' + id, v ? row(v) : null); keep(); cb(c); flush();
  }
  async function flush() {
    if (!db || flushing || !queue.size) return; flushing = true; clearTimeout(timer);
    let bad = 0; failed = false;
    for (const [k, v] of [...queue]) {
      const [c, id] = k.split('|'), ref = db.doc(base + C[c] + '/' + id);
      try { if (v) await ref.set(v); else await ref.delete(); if (queue.get(k) === v) queue.delete(k); }
      catch (e) { console.warn('salvataggio', e?.code || e); failed = true; if (++bad > 2) break; } // una riga che non passa non blocca le altre
    }
    if (failed) { timer = setTimeout(flush, wait); wait = Math.min(wait * 2, 120000); } else wait = 4000;
    flushing = false; keep(); cb('stato'); if (queue.size && !failed) flush();
  }
  function listen(c) {
    const late = setTimeout(() => { seen[c] = true; cb(c); }, 10000);
    db.collection(base + C[c]).onSnapshot(s => {
      clearTimeout(late);
      const cached = s.metadata?.fromCache, m = cached ? new Map(S[c]) : new Map(); s.docs.forEach(d => m.set(d.id, { ...d.data(), id: d.id }));
      for (const [k, v] of queue) { const [q, id] = k.split('|'); if (q === c) v ? m.set(id, { ...v, id }) : m.delete(id); } // ciò che è in coda vince: è più recente
      S[c] = m; if (!cached) seen[c] = true; if (c === 'pics') upload(); keep(); cb(c);
    }, () => { clearTimeout(late); seen[c] = true; unread = true; cb('stato'); });
  }

  /* ---- immagini: si riconoscono dall'impronta del file, quindi la stessa foto si carica una volta sola ---- */
  const viaImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  async function decode(blob, o = {}) {
    try { return await createImageBitmap(blob, { premultiplyAlpha: 'none', ...o }); } catch (e) { // SVG e formati che passano solo da <img>
      const u = URL.createObjectURL(blob); try { const i = await viaImg(u); let w = i.naturalWidth || 1600, h = i.naturalHeight || 1200; const k = /svg/.test(blob.type) ? 2400 / Math.max(w, h) : 1; w = Math.round(w * k); h = Math.round(h * k); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(i, 0, 0, w, h); return await createImageBitmap(c, { premultiplyAlpha: 'none', ...o }); } finally { URL.revokeObjectURL(u); }
    }
  }
  async function addImage(file) {
    let bmp = await decode(file), blob = file, w = bmp.width, h = bmp.height; const big = Math.max(w, h), ok = /^image\/(png|jpeg|webp)$/.test(file.type);
    if (!ok || big > 6000 || file.size > 20e6) { // si alleggerisce solo ciò che non entrerebbe nell'archivio
      const k = Math.min(1, 6000 / big), c = document.createElement('canvas'); c.width = w = Math.round(w * k); c.height = h = Math.round(h * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h);
      const alpha = /png|svg|webp|gif/.test(file.type) && (() => { const d = document.createElement('canvas'); d.width = d.height = 64; const y = d.getContext('2d'); y.drawImage(c, 0, 0, 64, 64); return y.getImageData(0, 0, 64, 64).data.some((v, i) => i % 4 === 3 && v < 250); })();
      blob = await new Promise(r => c.toBlob(r, alpha ? 'image/png' : 'image/jpeg', .93)); if (alpha && blob && blob.size > 30e6) blob = await new Promise(r => c.toBlob(r, 'image/webp', .92)); if (!blob) throw new Error('memoria');
    }
    bmp.close?.(); const sum = new Uint8Array(await crypto.subtle.digest('SHA-1', await blob.arrayBuffer())), id = 'i' + [...sum].slice(0, 12).map(v => v.toString(16).padStart(2, '0')).join('');
    ram.set(id, blob); const saved = await tx('img', 'readwrite', s => s.put(blob, id)).then(() => !!idb, () => false); if (saved) ram.delete(id);
    const name = (file.name || tr('Immagine')).replace(/\.\w{2,5}$/, '').slice(0, 60), old = S.pics.get(id); if (!old) write('pics', id, { name, w, h, bytes: blob.size, ts: Date.now() }); upload();
    return { id, name: old?.name || name, w, h };
  }
  let up = false, again = false;
  async function upload() {
    if (!assets) return; if (up) { again = true; return; } up = true;
    for (const p of [...S.pics.values()].filter(p => !p.asset)) {
      const b = ram.get(p.id) || await tx('img', 'readonly', s => s.get(p.id)).catch(() => null); if (!b) continue;
      try { const r = await assets.upload(b); const now = S.pics.get(p.id); if (now) write('pics', p.id, { ...now, asset: r.id }); } catch (e) { if (e?.code === 'quota_or_state') { cb('pieno'); break; } if (['rate_limited', 'store_unavailable', 'upstream_error'].includes(e?.code)) { setTimeout(upload, 30000); break; } }
    }
    up = false; if (again) { again = false; upload(); }
  }
  const getting = new Map();
  function getImage(id) { // prima dalla copia locale, poi dall'account
    if (!getting.has(id)) getting.set(id, (async () => {
      await ready; const b = ram.get(id) || await tx('img', 'readonly', s => s.get(id)).catch(() => null); if (b) return b;
      for (let i = 0; i < 40 && !S.pics.get(id)?.asset && mode === 'carico' | (mode === 'account' && !seen.pics); i++) await new Promise(r => setTimeout(r, 250));
      const a = S.pics.get(id)?.asset; if (!a) throw new Error('assente'); const url = '/_blob/' + a; let blob;
      try { const r = await fetch(url); if (!r.ok) throw 0; blob = await r.blob(); } catch { const i = await viaImg(url), c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); blob = await new Promise(r => c.toBlob(r, 'image/png')); }
      tx('img', 'readwrite', s => s.put(blob, id)).catch(() => {}); return blob;
    })().finally(() => getting.delete(id))); return getting.get(id);
  }
  async function delImage(id) { const a = S.pics.get(id)?.asset; write('pics', id, null); ram.delete(id); tx('img', 'readwrite', s => s.delete(id)).catch(() => {}); if (a && assets) await assets.delete(a).catch(() => {}); }

  /* ---- avvio ---- */
  function init(onchange) {
    cb = onchange;
    ready = (async () => {
      idb = nat || await open(); let o = null; try { o = idb ? await tx('kv', 'readonly', s => s.get('lib')) : JSON.parse(localStorage.getItem('grana.lib')); } catch (e) { if (nat) throw e; }
      if (o) { for (const k in S) S[k] = new Map([...(o.S?.[k] || []), ...S[k]]); queue = new Map([...(o.queue || []), ...queue]); }
      loaded = true; keep();
      try { // versioni precedenti dell'app tenevano qui i salvataggi senza account
        const old = JSON.parse(localStorage.getItem('grana.saved')) || []; for (const r of old) if (!S.items.has(r.id)) write('items', r.id, { json: JSON.stringify(r.doc), ts: r.ts, made: r.ts }); if (old.length) { await keepNow(); localStorage.removeItem('grana.saved'); }
      } catch {}
      cb('items');
    })();
    if (!window.claude?.use) { ready.then(() => { mode = 'locale'; cb('stato'); }); return ready; }
    ready.then(async () => {
      try {
        window.claude.use('assets').then(a => { assets = a; upload(); }).catch(() => {});
        const [d, u] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), id = d && u && await u.id(); if (!id) { mode = 'locale'; return cb('stato'); }
        base = 'data/users/' + id; db = d; mode = 'account'; for (const c in C) listen(c); flush(); cb('stato');
      } catch { mode = 'locale'; cb('stato'); }
    });
    addEventListener('online', () => { wait = 4000; flush(); }); addEventListener('pagehide', keepNow); return ready;
  }

  const uid = p => p + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36).padStart(3, '0');
  const parsed = new Map(); // il testo salvato si interpreta una volta sola per versione
  const read = r => { const k = r.id + '|' + r.ts + '|' + r.json?.length; let d = parsed.get(k); if (!d) { try { d = normalize(JSON.parse(r.json)); } catch { d = null; } parsed.set(k, d); } return d; };
  const rows = c => [...S[c].values()].map(r => ({ ...r, ts: +r.ts || 0, doc: read(r) })).filter(r => r.doc);
  const key = (p, n) => p + [...n].map(c => c.codePointAt(0).toString(36)).join('_').slice(0, 200), names = k => [...S.prefs.values()].filter(r => r[k]).map(r => r[k]); // una riga per voce: due dispositivi non si pestano i piedi
  const strip = d => JSON.stringify({ ...d, anim: { ...d.anim, on: false } });
  return {
    init, keepNow, getImage, addImage, delImage, decode, uid, strip, flush,
    get mode() { return mode; }, get pending() { return queue.size; }, get failed() { return failed; }, get unread() { return unread; }, get loading() { return mode === 'carico' || mode === 'account' && !seen.items && !S.items.size; },
    items: () => rows('items'), item: id => { const r = S.items.get(id), doc = r && read(r); return doc ? { ...r, doc } : null; },
    save(id, doc, x = {}) { const o = S.items.get(id), ts = Date.now(); write('items', id, { made: ts, ...o, ...x, json: JSON.stringify(doc), ts, del: 0 }); },
    patch(id, x) { const o = S.items.get(id); if (o) write('items', id, { ...o, ...x }); },
    drop(id) { write('items', id, null); for (const h of [...S.hist.values()]) if (h.src === id) write('hist', h.id, null); },
    hist: () => rows('hist').sort((a, b) => b.ts - a.ts),
    log(doc, why, src) { // cronologia: niente doppioni, e un tetto che lascia più spazio alle versioni salvate
      const j = JSON.stringify(doc), k = strip(doc), all = [...S.hist.values()].sort((a, b) => b.ts - a.ts), last = all[0]; if (last && last.src === (src || '') && read(last) && strip(read(last)) === k) { if (why !== 'bozza' && last.why === 'bozza') write('hist', last.id, { ...last, why }); return; }
      write('hist', uid('h'), { json: j, ts: Date.now(), why, src: src || '' });
      const free = all.filter(h => h.why !== 'salvato'); for (const h of free.slice(119)) write('hist', h.id, null); if (src) for (const h of all.filter(h => h.src === src && h.why === 'salvato').slice(29)) write('hist', h.id, null);
    },
    unlog(id) { write('hist', id, null); }, clearHist() { for (const id of [...S.hist.keys()]) write('hist', id, null); },
    pics: () => [...S.pics.values()].sort((a, b) => b.ts - a.ts),
    favs: () => names('model'), fav(n) { const k = key('m', n); write('prefs', k, S.prefs.has(k) ? null : { model: n }); },
    folders: () => [...new Set([...names('folder'), ...[...S.items.values()].filter(r => !r.del && r.folder).map(r => r.folder)])].sort((a, b) => a.localeCompare(b, Lingua.locale)), addFolder(n) { write('prefs', key('r', n), { folder: n }); },
    delFolder(n) { write('prefs', key('r', n), null); for (const r of [...S.items.values()]) if (r.folder === n) write('items', r.id, { ...r, folder: '' }); },
  };
})();
