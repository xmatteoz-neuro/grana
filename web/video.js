/* Animazioni: MP4 (H.264), WebM (VP9 o VP8) e GIF, tutto nel browser e sul thread principale, senza worker né librerie.
   I codec li mette il browser (WebCodecs); contenitori, tavolozza e LZW della GIF sono scritti qui.
   Fuori si vedono solo videoSupport e makeVideo: il resto è chiuso, così non si scontra con i nomi degli altri file. */
const { videoSupport, makeVideo } = (() => {
  const lim = (x, a, b) => Math.min(b, Math.max(a, x));
  const WEBKIT = /AppleWebKit/.test(navigator.userAgent) && !/Chrom/.test(navigator.userAgent); // qui l'H.264 in modalità qualità non restituisce mai un fotogramma
  const aborted = () => new DOMException('Esportazione annullata', 'AbortError');

  /* Cede il passo alla pagina. MessageChannel e non setTimeout o rAF: quelli rallentano o si fermano se la scheda è nascosta */
  const mc = new MessageChannel(), waiting = []; mc.port1.onmessage = () => waiting.shift()();
  const breathe = () => new Promise(ok => { waiting.push(ok); mc.port2.postMessage(0); });

  /* Legge un fotogramma in RGBA sRGB. Se w o h sono minori della sorgente taglia a destra e in basso, non scala mai */
  function reader(w, h) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d', { alpha: false, willReadFrequently: true });
    if (!g) throw new Error('Memoria insufficiente per queste misure');
    g.globalCompositeOperation = 'copy';
    return { read: src => { g.drawImage(src, 0, 0); return g.getImageData(0, 0, w, h).data; }, free: () => { cv.width = cv.height = 0; } };
  }

  /* RGB → YUV 4:2:0, BT.709 a gamma ridotta. La conversione è nostra perché ogni browser fa la sua (601 o 709, piena o ridotta) e i colori cambierebbero.
     La curva resta quella sRGB del canvas, e così è dichiarata nel file. Il colore è la media di 2 x 2 pixel. */
  const SPACE = { primaries: 'bt709', transfer: 'iec61966-2-1', matrix: 'bt709', fullRange: false };
  function toI420(d, w, h, o) {
    const cw = w + 1 >> 1, ch = h + 1 >> 1; let u = w * h, v = u + cw * ch;
    for (let i = 0, p = 0; i < w * h; i++, p += 4) o[i] = 11966 * d[p] + 40254 * d[p + 1] + 4064 * d[p + 2] + 1081344 >> 16;
    for (let y = 0; y < h; y += 2) {
      const dy = y + 1 < h ? w * 4 : 0;
      for (let x = 0, p = y * w * 4; x < w; x += 2, p += 8) {
        const q = x + 1 < w ? p + 4 : p, r = d[p] + d[q] + d[p + dy] + d[q + dy], g = d[p + 1] + d[q + 1] + d[p + dy + 1] + d[q + dy + 1], b = d[p + 2] + d[q + 2] + d[p + dy + 2] + d[q + dy + 2];
        o[u++] = 28784 * b - 6596 * r - 22188 * g + 33685504 >> 18; o[v++] = 28784 * r - 26145 * g - 2639 * b + 33685504 >> 18;
      }
    }
  }

  /* ---------- Scelta del codec ---------- */
  // La grana cambia a ogni fotogramma e quasi non si comprime: 0,48 bit per pixel a qualità 80 (30 Mbps a 1080p30), 1,29 a 100 (80 Mbps)
  const bitrate = (w, h, fps, q) => Math.max(3e5, Math.round(w * h * fps * 1.29 * Math.exp((q - 100) * .0494)));
  // livello, macroblocchi per fotogramma, macroblocchi al secondo, kbps (Baseline e Main; High ne ha un quarto in più)
  const AVC = [[30, 1620, 40500, 1e4], [31, 3600, 108e3, 14e3], [32, 5120, 216e3, 2e4], [40, 8192, 245760, 2e4], [41, 8192, 245760, 5e4], [42, 8704, 522240, 5e4], [50, 22080, 589824, 135e3], [51, 36864, 983040, 24e4], [52, 36864, 2073600, 24e4], [60, 139264, 4177920, 24e4], [61, 139264, 8355840, 48e4], [62, 139264, 16711680, 8e5]];
  // livello, pixel per fotogramma, pixel al secondo, kbps
  const VP9 = [[30, 552960, 20736e3, 7200], [31, 983040, 36864e3, 12e3], [40, 2228224, 83558400, 18e3], [41, 2228224, 160432128, 3e4], [50, 8912896, 311951360, 6e4], [51, 8912896, 588251136, 12e4], [52, 8912896, 1176502272, 18e4], [60, 35651584, 1176502272, 18e4], [61, 35651584, 2353004544, 24e4], [62, 35651584, 4706009088, 48e4]];
  // prima i livelli che reggono anche il bitrate, dal più basso; poi quelli che reggono solo le misure, dal più alto, col bitrate ridotto al loro massimo
  function levels(table, size, rate, kbps, k) {
    const ok = table.filter(l => l[1] >= size && l[2] >= rate).map(l => ({ level: l[0], kbps: l[3] * k }));
    return [...ok.filter(l => l.kbps >= kbps), ...ok.filter(l => l.kbps < kbps).reverse()];
  }
  function candidates(format, w, h, fps, q) {
    const br = bitrate(w, h, fps, q), hex = n => n.toString(16).padStart(2, '0');
    if (format === 'mp4') {
      const mb = Math.ceil(w / 16) * Math.ceil(h / 16);
      return [['6400', 1.25], ['4d00', 1], ['42e0', 1]].flatMap(([p, k]) => levels(AVC, mb, mb * fps, br / 1e3, k).map(l => ({ codec: 'avc1.' + p + hex(l.level), bitrate: Math.min(br, l.kbps * 1e3), avc: { format: 'avc' } })));
    }
    return [...levels(VP9, w * h, w * h * fps, br / 1e3, 1).map(l => ({ codec: `vp09.00.${l.level}.08`, bitrate: Math.min(br, l.kbps * 1e3) })), { codec: 'vp8', bitrate: br }];
  }
  // H.264 vuole misure pari: se W o H sono dispari si perde l'ultima colonna o l'ultima riga
  const sizeFor = (format, W, H) => format === 'mp4' ? [W & ~1, H & ~1] : [W, H];
  async function findConfig(format, W, H, fps, q) {
    if (typeof VideoEncoder !== 'function' || typeof VideoFrame !== 'function') return null;
    const [width, height] = sizeFor(format, W, H);
    if (width < 2 || height < 2) return null;
    for (const c of candidates(format, width, height, fps, q)) {
      const cfg = { ...c, width, height, framerate: fps, bitrateMode: 'variable', latencyMode: format === 'mp4' && WEBKIT ? 'realtime' : 'quality' };
      try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch { /* configurazione rifiutata: si prova la prossima */ }
    }
    return null;
  }
  async function videoSupport(W, H, fps) {
    const [mp4, webm] = await Promise.all(['mp4', 'webm'].map(f => findConfig(f, W, H, fps, 80)));
    return { mp4: !!mp4, webm: !!webm, gif: true };
  }

  /* ---------- Codifica ---------- */
  async function encode({ W, H, fps, frames, format, quality }, frame, fail, onProgress) {
    const cfg = await findConfig(format, W, H, fps, quality);
    if (!cfg) throw new Error(typeof VideoEncoder === 'function' ? `Questo browser non crea ${format === 'mp4' ? 'MP4' : 'WebM'} a queste misure` : 'Questo browser non sa codificare video');
    const { width: w, height: h } = cfg, rd = reader(w, h), yuv = new Uint8Array(w * h + 2 * (w + 1 >> 1) * (h + 1 >> 1)), out = [];
    let dec = null, enc = null, wake = () => {}, broken; const fault = new Promise((_, no) => { broken = no; }); fault.catch(() => {});
    const stop = Promise.race([fail, fault]); stop.catch(() => {});
    const bad = e => { broken(new Error('Codifica non riuscita' + (e && e.message ? ': ' + e.message : ''))); wake(); };
    try {
      enc = new VideoEncoder({
        error: bad,
        output: (c, m) => {
          if (!dec && m && m.decoderConfig) dec = m.decoderConfig;
          const data = new Uint8Array(c.byteLength); c.copyTo(data);
          // si conserva in Blob, che il browser può spostare su disco; il tempo torna al numero del fotogramma, senza arrotondamenti
          out.push({ data: new Blob([data]), size: data.length, key: c.type === 'key', i: Math.round(c.timestamp * fps / 1e6) }); wake();
        },
      });
      enc.configure(cfg); enc.addEventListener('dequeue', () => wake());
      const gop = Math.max(1, Math.round(fps)), at = i => Math.round(i * 1e6 / fps);
      for (let i = 0; i < frames; i++) {
        // contropressione: pochi fotogrammi in coda. Il timer è solo una rete per i browser senza evento dequeue
        while (enc.state === 'configured' && enc.encodeQueueSize > 3) await Promise.race([stop, new Promise(ok => { wake = ok; setTimeout(ok, 50); })]);
        toI420(await frame(i, rd), w, h, yuv);
        await Promise.race([stop, breathe()]);
        const f = new VideoFrame(yuv, { format: 'I420', codedWidth: w, codedHeight: h, timestamp: at(i), duration: at(i + 1) - at(i), colorSpace: SPACE });
        try { enc.encode(f, { keyFrame: i % gop === 0 }); } catch (e) { bad(e); } finally { f.close(); }
        onProgress((i + 1) / frames * .98);
      }
      await Promise.race([stop, enc.flush().catch(async e => { bad(e); await stop; })]);
    } finally { if (enc && enc.state !== 'closed') enc.close(); rd.free(); }
    if (!out.length || !out[0].key) throw new Error('Codifica non riuscita: nessun fotogramma');
    const cs = dec && dec.colorSpace || {}, pick = k => cs[k] === null || cs[k] === undefined ? SPACE[k] : cs[k];
    const color = { p: { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 }[pick('primaries')] || 2, t: { bt709: 1, smpte170m: 6, linear: 8, 'iec61966-2-1': 13, pq: 16, hlg: 18 }[pick('transfer')] || 2, m: { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, 'bt2020-ncl': 9 }[pick('matrix')] ?? 2, full: pick('fullRange') };
    return (format === 'mp4' ? mp4 : webm)({ w, h, fps, frames, out, color, codec: cfg.codec, desc: dec && dec.description });
  }

  /* ---------- Byte ---------- */
  const str = s => [...s].map(c => c.charCodeAt(0)), u16 = n => [n >> 8 & 255, n & 255], u32 = n => [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255], u64 = n => [...u32(Math.floor(n / 2 ** 32)), ...u32(n >>> 0)];
  const join = p => { let n = 0; for (const x of p) n += x.length; const b = new Uint8Array(n); n = 0; for (const x of p) { b.set(x, n); n += x.length; } return b; };

  /* ---------- MP4: ftyp, moov e poi mdat, così parte subito anche in rete ---------- */
  function mp4({ w, h, fps, frames, out, color, desc }) {
    if (!desc) throw new Error('Codifica non riuscita: H.264 senza intestazione');
    const avcC = desc instanceof ArrayBuffer ? new Uint8Array(desc) : new Uint8Array(desc.buffer, desc.byteOffset, desc.byteLength);
    const box = (t, ...p) => { const b = join(p); return join([u32(b.length + 8), str(t), b]); }, full = (t, v, f, ...p) => box(t, [v, ...u32(f).slice(1)], ...p);
    const table = a => { const b = new Uint8Array(a.length * 4), v = new DataView(b.buffer); a.forEach((x, i) => v.setUint32(i * 4, x)); return b; };
    const runs = a => { const r = []; for (const x of a) r.length && r[r.length - 1] === x ? r[r.length - 2]++ : r.push(1, x); return r; }; // coppie quantità, valore
    const n = out.length, tick = 1000, scale = Math.round(fps * tick), dur = frames * tick;
    // i campioni sono in ordine di decodifica; con fotogrammi B i tempi di visione vanno in ctts e la lista di montaggio toglie il ritardo
    const pts = out.map(c => c.i), dts = [...pts].sort((a, b) => a - b);
    const lag = dts.reduce((m, d, k) => Math.max(m, d - pts[k]), 0), off = pts.map((p, k) => (p - dts[k] + lag) * tick);
    const stts = runs(dts.map((d, k) => ((k + 1 < n ? dts[k + 1] : frames) - d) * tick)), ctts = runs(off), keys = []; out.forEach((c, k) => { if (c.key) keys.push(k + 1); });
    const per = Math.max(1, Math.round(fps)), pieces = Math.ceil(n / per), last = n - (pieces - 1) * per, starts = []; let total = 0;
    out.forEach((c, k) => { if (k % per === 0) starts.push(total); total += c.size; });
    const big = total > 0xffffffff - 16 - 1e7, head = big ? 16 : 8, matrix = table([65536, 0, 0, 0, 65536, 0, 0, 0, 0x40000000]);
    const stsd = full('stsd', 0, 0, u32(1), box('avc1', [0, 0, 0, 0, 0, 0, 0, 1], new Uint8Array(16), u16(w), u16(h), u32(0x480000), u32(0x480000), u32(0), u16(1), new Uint8Array(32), u16(24), [255, 255],
      box('avcC', avcC), box('colr', str('nclx'), u16(color.p), u16(color.t), u16(color.m), [color.full ? 128 : 0]), box('pasp', u32(1), u32(1))));
    const moov = base => box('moov',
      full('mvhd', 0, 0, u32(0), u32(0), u32(scale), u32(dur), u32(65536), u16(256), new Uint8Array(10), matrix, new Uint8Array(24), u32(2)),
      box('trak',
        full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(dur), new Uint8Array(16), matrix, u32(w * 65536), u32(h * 65536)),
        box('edts', full('elst', 0, 0, u32(1), u32(dur), u32(lag * tick), u32(65536))),
        box('mdia',
          full('mdhd', 0, 0, u32(0), u32(0), u32(scale), u32(dur), u16(0x55c4), u16(0)),
          full('hdlr', 0, 0, u32(0), str('vide'), new Uint8Array(12), str('VideoHandler\0')),
          box('minf', full('vmhd', 0, 1, new Uint8Array(8)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
            box('stbl', stsd,
              full('stts', 0, 0, u32(stts.length / 2), table(stts)), ...(lag || off.some(x => x) ? [full('ctts', 0, 0, u32(ctts.length / 2), table(ctts))] : []),
              full('stss', 0, 0, u32(keys.length), table(keys)),
              full('stsc', 0, 0, ...(last === per || pieces === 1 ? [u32(1), table([1, pieces === 1 ? last : per, 1])] : [u32(2), table([1, per, 1, pieces, last, 1])])),
              full('stsz', 0, 0, u32(0), u32(n), table(out.map(c => c.size))),
              big ? full('co64', 0, 0, u32(pieces), join(starts.map(s => u64(s + base)))) : full('stco', 0, 0, u32(pieces), table(starts.map(s => s + base))))))));
    const ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41')), base = ftyp.length + moov(0).length + head;
    return new Blob([ftyp, moov(base), new Uint8Array(big ? [...u32(1), ...str('mdat'), ...u64(total + 16)] : [...u32(total + 8), ...str('mdat')]), ...out.map(c => c.data)], { type: 'video/mp4' });
  }

  /* ---------- WebM: gli indici (Cues) stanno prima dei dati, così si può saltare subito a ogni punto ---------- */
  function webm({ w, h, fps, frames, out, color, codec }) {
    const id = n => { const b = u32(n); while (!b[0]) b.shift(); return b; };
    const len = n => { let k = 1; while (n >= 2 ** (7 * k) - 1) k++; const b = []; for (let i = k - 1; i >= 0; i--) b.push(Math.floor(n / 256 ** i) & 255); b[0] |= 128 >> k - 1; return b; };
    const el = (t, ...p) => { const b = join(p); return join([id(t), len(b.length), b]); }, uint = (t, n) => { const b = u64(n); while (b.length > 1 && !b[0]) b.shift(); return el(t, b); };
    const f64 = n => { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, n); return b; }, ms = i => Math.round(i * 1000 / fps), vp9 = codec !== 'vp8';
    const info = el(0x1549a966, uint(0x2ad7b1, 1e6), el(0x4489, f64(frames * 1000 / fps)), el(0x4d80, str('Gradienti')), el(0x5741, str('Gradienti')));
    const tracks = el(0x1654ae6b, el(0xae, uint(0xd7, 1), uint(0x73c5, 1), uint(0x9c, 0), uint(0x83, 1), uint(0x23e383, Math.round(1e9 / fps)), el(0x86, str(vp9 ? 'V_VP9' : 'V_VP8')),
      ...(vp9 ? [el(0x63a2, [1, 1, 0, 2, 1, +codec.split('.')[2], 3, 1, 8, 4, 1, 1])] : []), // profilo, livello, 8 bit, 4:2:0
      el(0xe0, uint(0xb0, w), uint(0xba, h), uint(0x9a, 2), el(0x55b0, uint(0x55b1, color.m), uint(0x55b2, 8), uint(0x55b3, 1), uint(0x55b4, 1), uint(0x55b9, color.full ? 2 : 1), uint(0x55ba, color.t), uint(0x55bb, color.p)))));
    // un cluster per fotogramma chiave (circa un secondo), e comunque mai oltre 30 s: i tempi dei blocchi hanno 16 bit
    const clusters = []; let cl = null;
    for (const c of out) {
      const t = ms(c.i);
      if (!cl || c.key || t - cl.t > 3e4) { clusters.push(cl = { t, key: c.key, parts: [uint(0xe7, t)], size: 0 }); cl.size = cl.parts[0].length; }
      const hd = new Uint8Array([0xa3, ...len(c.size + 4), 0x81, ...u16(t - cl.t), c.key ? 128 : 0]);
      cl.parts.push(hd, c.data); cl.size += hd.length + c.size;
    }
    let at = 0; for (const c of clusters) { c.head = join([id(0x1f43b675), len(c.size)]); c.at = at; at += c.head.length + c.size; }
    // le posizioni sono a 8 byte fissi: la lunghezza dell'indice non dipende dai valori
    const cues = base => el(0x1c53bb6b, ...clusters.filter(c => c.key).map(c => el(0xbb, uint(0xb3, c.t), el(0xb7, uint(0xf7, 1), el(0xf1, u64(c.at + base))))));
    const base = info.length + tracks.length + cues(0).length;
    const ebml = el(0x1a45dfa3, uint(0x4286, 1), uint(0x42f7, 1), uint(0x42f2, 4), uint(0x42f3, 8), el(0x4282, str('webm')), uint(0x4287, 4), uint(0x4285, 2));
    return new Blob([ebml, join([id(0x18538067), len(base + at)]), info, tracks, cues(base), ...clusters.flatMap(c => [c.head, ...c.parts])], { type: 'video/webm' });
  }

  /* ---------- GIF ---------- */
  const LIN = Float64Array.from({ length: 256 }, (_, i) => (i /= 255) <= .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4);
  const lin = v => { const i = Math.min(254, v | 0); return LIN[i] + (LIN[i + 1] - LIN[i]) * (v - i); };
  function oklab(r, g, b, o, k) {
    r = lin(r); g = lin(g); b = lin(b);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    o[k] = .2104542553 * l + .793617785 * m - .0040720468 * s; o[k + 1] = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s; o[k + 2] = .0259040371 * l + .7827717662 * m - .808675766 * s;
  }
  function unlab(L, a, b) {
    const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]
      .map(x => Math.round(255 * lim(x <= .0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - .055, 0, 1)));
  }
  /* Trama di soglie 64 x 64 tipo rumore blu (void and cluster): ogni nuovo punto va nel vuoto più grande. Valori 0..15, fissi sullo schermo */
  let tileMemo = null;
  function tile() {
    if (tileMemo) return tileMemo;
    const N = 64, n = N * N, e = new Float32Array(n), g = new Float32Array(n), t = new Uint8Array(n); let seed = 7;
    const w = d => { d = Math.min(d, N - d); return d * d; };
    for (let i = 0; i < n; i++) { g[i] = Math.exp(-(w(i & 63) + w(i >> 6)) / 4.5); seed = seed * 16807 % 2147483647; e[i] = seed / 2147483647 * .02; }
    for (let k = 0; k < n; k++) {
      let b = 0; for (let i = 1; i < n; i++) if (e[i] < e[b]) b = i;
      t[b] = k >> 8; const bx = b & 63, by = b >> 6;
      for (let y = 0, i = 0; y < N; y++) { const r = (y - by & 63) << 6; for (let x = 0; x < N; x++, i++) e[i] += g[r | x - bx & 63]; }
      e[b] = Infinity;
    }
    return tileMemo = t;
  }
  /* Tavolozza unica: istogramma a 6 bit per canale, taglio per varianza in OKLab, poi qualche giro di k-means. Esce ordinata dal più scuro */
  async function palette(hist, want, pause) {
    const { n: cnt, sum } = hist; let m = 0; for (let i = 0; i < cnt.length; i++) if (cnt[i]) m++;
    const P = new Float32Array(m * 3), Q = new Float32Array(m), ord = new Uint32Array(m);
    for (let i = 0, k = 0; i < cnt.length; i++) if (cnt[i]) { const c = cnt[i]; oklab(sum[i * 3] / c, sum[i * 3 + 1] / c, sum[i * 3 + 2] / c, P, k * 3); Q[k] = c; ord[k] = k++; }
    const stat = (a, b) => {
      const s = [0, 0, 0], q = [0, 0, 0]; let w = 0;
      for (let i = a; i < b; i++) { const k = ord[i], z = Q[k]; w += z; for (let c = 0; c < 3; c++) { const v = P[k * 3 + c]; s[c] += z * v; q[c] += z * v * v; } }
      const v = q.map((x, c) => x - s[c] * s[c] / w), ax = v.indexOf(Math.max(...v)); return { a, b, ax, mean: s.map(x => x / w), err: b - a > 1 ? v[ax] : -1 };
    };
    const boxes = [stat(0, m)];
    while (boxes.length < want) {
      let j = 0; boxes.forEach((x, i) => { if (x.err > boxes[j].err) j = i; });
      const { a, b, ax, mean, err } = boxes[j]; if (err <= 1e-9) break;
      let i = a, k = b - 1; while (i <= k) { if (P[ord[i] * 3 + ax] <= mean[ax]) i++; else { const t = ord[i]; ord[i] = ord[k]; ord[k--] = t; } }
      if (i === a || i === b) { boxes[j].err = -1; continue; }
      boxes[j] = stat(a, i); boxes.push(stat(i, b));
    }
    const K = boxes.length, C = new Float32Array(K * 3); boxes.forEach((x, i) => C.set(x.mean, i * 3));
    for (let it = 0; it < 4; it++) {
      await pause(); const s = new Float64Array(K * 4);
      for (let i = 0; i < m; i++) {
        const L = P[i * 3], A = P[i * 3 + 1], B = P[i * 3 + 2]; let best = 9, j = 0;
        for (let k = 0, p = 0; k < K; k++, p += 3) { const x = C[p] - L, y = C[p + 1] - A, z = C[p + 2] - B, d = x * x + y * y + z * z; if (d < best) { best = d; j = k; } }
        const z = Q[i]; j *= 4; s[j] += z * L; s[j + 1] += z * A; s[j + 2] += z * B; s[j + 3] += z;
      }
      for (let k = 0; k < K; k++) if (s[k * 4 + 3]) for (let c = 0; c < 3; c++) C[k * 3 + c] = s[k * 4 + c] / s[k * 4 + 3];
    }
    const seen = new Set(), rgb = [];
    for (let k = 0; k < K; k++) { const c = unlab(C[k * 3], C[k * 3 + 1], C[k * 3 + 2]), key = c.join(); if (!seen.has(key)) { seen.add(key); rgb.push(c); } }
    const lab = rgb.map(c => { const o = [0, 0, 0]; oklab(...c, o, 0); return { c, o }; }).sort((a, b) => a.o[0] - b.o[0]);
    return { rgb: lab.map(x => x.c), lab: Float32Array.from(lab.flatMap(x => x.o)) };
  }
  /* Retinatura: per ogni colore (7 bit per canale) una lista di 16 voci di tavolozza la cui media è quel colore, dalla più scura alla più chiara;
     la soglia del pixel ne sceglie una. L'ampiezza segue da sola la distanza fra i colori vicini, e a parità di colore il risultato non cambia mai: niente sfarfallio.
     Le liste si calcolano solo per i colori che si incontrano. */
  function ditherer(lab, W, H) {
    const slot = new Int32Array(1 << 21), K = lab.length / 3, NN = Math.min(12, K), near = new Uint8Array(NN), nd = new Float32Array(NN), c = [0, 0, 0], T = tile(); let list = new Uint8Array(1 << 20), used = 1;
    const make = (key, r, g, b) => {
      if (used * 16 >= list.length) { const l = new Uint8Array(list.length * 2); l.set(list); list = l; }
      oklab((r & 254) + .5, (g & 254) + .5, (b & 254) + .5, c, 0);
      const [L, A, B] = c; let n = 0;
      for (let k = 0, p = 0; k < K; k++, p += 3) {
        const x = lab[p] - L, y = lab[p + 1] - A, z = lab[p + 2] - B, d = x * x + y * y + z * z;
        if (n < NN || d < nd[n - 1]) { let i = n < NN ? n++ : n - 1; while (i && nd[i - 1] > d) { nd[i] = nd[i - 1]; near[i] = near[i - 1]; i--; } nd[i] = d; near[i] = k; }
      }
      const at = used * 16; let l = L, a = A, q = B; // l, a, q: colore cercato più l'errore accumulato
      for (let i = 0; i < 16; i++) {
        let best = 99, j = 0;
        for (let k = 0; k < n; k++) { const p = near[k] * 3, x = lab[p] - l, y = lab[p + 1] - a, z = lab[p + 2] - q, d = x * x + y * y + z * z + nd[k]; if (d < best) { best = d; j = near[k]; } } // nd: a parità di media vince il colore più vicino, senza puntini estranei
        list[at + i] = j; l += L - lab[j * 3]; a += A - lab[j * 3 + 1]; q += B - lab[j * 3 + 2];
      }
      list.subarray(at, at + 16).sort(); return slot[key] = used++;
    };
    return (d, o) => {
      for (let y = 0, i = 0, p = 0; y < H; y++) for (let x = 0, r = (y & 63) << 6; x < W; x++, i++, p += 4) {
        const key = d[p] >> 1 << 14 | d[p + 1] >> 1 << 7 | d[p + 2] >> 1; let s = slot[key]; if (!s) s = make(key, d[p], d[p + 1], d[p + 2]);
        o[i] = list[s << 4 | T[r | x & 63]];
      }
    };
  }
  /* LZW a codici variabili (max 12 bit). Il dizionario è una tabella diretta con un timbro di generazione, così svuotarlo non costa nulla */
  function lzw(W, H) {
    const dict = new Uint32Array(1 << 20), raw = new Uint8Array(Math.ceil(W * H * 1.51) + 1024); let gen = 0;
    return (px, min) => {
      const clear = 1 << min; let next = clear + 2, size = min + 1, acc = 0, bits = 0, n = 0;
      const emit = c => { acc |= c << bits; bits += size; while (bits >= 8) { raw[n++] = acc & 255; acc >>>= 8; bits -= 8; } };
      const fresh = () => { if (++gen >= 1 << 20) { dict.fill(0); gen = 1; } next = clear + 2; };
      fresh(); emit(clear); let cur = px[0];
      for (let i = 1; i < px.length; i++) {
        const k = px[i], key = cur << 8 | k, e = dict[key];
        if (e >>> 12 === gen) { cur = e & 4095; continue; }
        emit(cur); cur = k;
        if (next === 4096) { emit(clear); fresh(); size = min + 1; } else { dict[key] = (gen << 12 | next) >>> 0; if (next++ === 1 << size) size++; }
      }
      emit(cur); if (next === 1 << size && size < 12) size++; // anche il decoder ha appena aggiunto una voce
      emit(clear + 1); if (bits) raw[n++] = acc & 255;
      const o = new Uint8Array(n + Math.ceil(n / 255) + 2); let p = 0; o[p++] = min;
      for (let i = 0; i < n; i += 255) { const s = Math.min(255, n - i); o[p++] = s; o.set(raw.subarray(i, i + s), p); p += s; }
      return o.subarray(0, p + 1); // lo zero finale chiude i blocchi
    };
  }
  /* La qualità sceglie quanti colori: 256 da 80 in su, poi sempre meno (file più leggeri) fino a 16 */
  async function gif({ W, H, fps, frames, quality }, frame, fail, onProgress) {
    if (W > 65535 || H > 65535) throw new Error('Misure troppo grandi per una GIF');
    // i lettori rispettano ritardi da 2 centesimi in su: oltre 50 fps si saltano fotogrammi e la durata resta giusta
    const f = Math.min(50, fps), n = Math.max(1, Math.round(frames * f / fps)), src = k => Math.min(frames - 1, Math.floor(k * frames / n)), cs = k => Math.round(k * frames / n * 100 / fps);
    const pause = () => Promise.race([fail, breathe()]), rd = reader(W, H), parts = [];
    try {
      const S = Math.min(n, 16), hist = { n: new Uint32Array(1 << 18), sum: new Float64Array(3 << 18) }, step = Math.max(1, W * H * S / 2e6); let seed = 1;
      for (let s = 0; s < S; s++) {
        const d = await frame(src(Math.floor((s + .5) * n / S)), rd);
        for (let q = 0; q < W * H;) { const p = (q | 0) * 4, i = d[p] >> 2 << 12 | d[p + 1] >> 2 << 6 | d[p + 2] >> 2; hist.n[i]++; hist.sum[i * 3] += d[p]; hist.sum[i * 3 + 1] += d[p + 1]; hist.sum[i * 3 + 2] += d[p + 2]; seed = seed * 16807 % 2147483647; q += step > 1 ? step * (.5 + seed / 2147483647) : 1; }
        onProgress((s + 1) / S * .1); await pause();
      }
      const pal = await palette(hist, Math.round(lim(256 * (quality / 80) ** 1.5, 16, 256)), pause), bits = Math.max(2, Math.ceil(Math.log2(pal.rgb.length)));
      const gct = new Uint8Array(3 << bits); pal.rgb.forEach((c, i) => gct.set(c, i * 3));
      const le = v => [v & 255, v >> 8];
      parts.push(join([str('GIF89a'), le(W), le(H), [0xf0 | bits - 1, 0, 0], gct, [0x21, 0xff, 11], str('NETSCAPE2.0'), [3, 1, 0, 0, 0]])); // 0 = si ripete all'infinito
      const dither = ditherer(pal.lab, W, H), pack = lzw(W, H), px = new Uint8Array(W * H);
      for (let k = 0; k < n; k++) {
        dither(await frame(src(k), rd), px); await pause();
        parts.push(new Blob([new Uint8Array([0x21, 0xf9, 4, 4, ...le(Math.min(65535, cs(k + 1) - cs(k))), 0, 0, 0x2c, 0, 0, 0, 0, ...le(W), ...le(H), 0]), pack(px, bits)]));
        onProgress(.1 + (k + 1) / n * .89); await pause();
      }
      parts.push(new Uint8Array([0x3b]));
    } finally { rd.free(); }
    return new Blob(parts, { type: 'image/gif' });
  }

  async function makeVideo({ W, H, fps, frames, format, quality = 80, draw, onProgress = () => {}, signal }) {
    W = Math.round(W); H = Math.round(H); frames = Math.max(1, Math.round(frames)); quality = lim(quality, 1, 100);
    if (!['mp4', 'webm', 'gif'].includes(format)) throw new Error('Formato sconosciuto');
    if (signal && signal.aborted) throw aborted();
    // fail non si risolve mai: rifiuta quando si annulla, e ogni attesa corre contro di lui
    let halt; const fail = new Promise((_, no) => { halt = () => no(aborted()); }); fail.catch(() => {});
    if (signal) signal.addEventListener('abort', halt, { once: true });
    // disegna e legge subito: la sorgente vale solo fino al prossimo draw
    const frame = async (i, rd) => { let s = draw(i); if (s && typeof s.then === 'function') s = await Promise.race([fail, s]); return rd.read(s); };
    try {
      const b = await (format === 'gif' ? gif : encode)({ W, H, fps, frames, format, quality }, frame, fail, onProgress);
      if (signal && signal.aborted) throw aborted();
      onProgress(1); return b;
    } finally { if (signal) signal.removeEventListener('abort', halt); }
  }
  return { videoSupport, makeVideo };
})();
