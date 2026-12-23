/* Ponte con l'app per Mac. Nel browser non esiste, e Grana funziona come prima.
   Archivio e immagini diventano file veri in ~/Library/Application Support/Grana. */
const GranaNative = (() => {
  const h = window.webkit?.messageHandlers?.grana; if (!h) return null;
  const call = (op, a = {}) => h.postMessage({ op, ...a }), prefs = window.__granaPrefs || {};
  const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
  const unb64 = (s, type) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Blob([u], { type }); };
  async function stream(id, blob) { // a pezzi: un video può pesare centinaia di MB
    try { for (let i = 0; i < blob.size; i += 3e6) await call('chunk', { id, data: await b64(blob.slice(i, i + 3e6)) }); return await call('end', { id }); } catch (e) { call('abort', { id }).catch(() => {}); throw e; }
  }
  document.documentElement.classList.add('mac');
  addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); }); // niente “Ricarica” sotto il tasto destro
  addEventListener('click', e => { if (e.target.type === 'file') window.__pick = e.target.id; }, true); // per filtrare i file nel pannello Apri
  return {
    call, b64, unb64,
    pref: { get: k => prefs[k], set(k, v) { prefs[k] = JSON.stringify(v); call('pref', { k, v: prefs[k] }); } },
    store: { native: true, // stessa forma degli store di IndexedDB, ma con promesse
      kv: { get: async () => JSON.parse(await call('kvGet') || 'null'), put: o => call('kvPut', { v: JSON.stringify(o) }) },
      img: { get: async id => { const r = await call('imgGet', { id }); return r ? unb64(r.data, r.type) : undefined; }, put: async (b, id) => call('imgPut', { id, type: b.type, data: await b64(b) }), delete: id => call('imgDel', { id }) } },
    async save(blob, name) { const id = await call('savePanel', { name }); return id ? stream(id, blob) : null; }, // null: annullato
    async write(blob, o) { return stream((await call('openPath', o)).id, blob); },
    async copyPNG(blob) { return call('copyPNG', { data: await b64(blob) }); },
  };
})();
