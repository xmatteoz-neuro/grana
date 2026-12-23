/* Scrittura dei file. PNG, JPG e WebP passano dal browser; qui si aggiungono i dpi. TIFF e PDF si scrivono a mano. */
const toBlob = (cv, type, q) => new Promise((ok, no) => cv.toBlob(b => {
  if (!b) return no(new Error('memoria'));
  if (b.type !== type) return no(new Error('formato')); // Safari, senza WebP, restituisce in silenzio un PNG
  ok(b);
}, type, q));

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ c >>> 1 : c >>> 1; t[n] = c; } return b => { let c = -1; for (const x of b) c = t[(c ^ x) & 255] ^ c >>> 8; return (c ^ -1) >>> 0; }; })();

/* Safari e le app per Mac non scrivono WebP, ma sanno codificare video VP8: un WebP è un solo fotogramma VP8 in una busta RIFF. */
async function webpVp8(cv, q) {
  const width = cv.width, height = cv.height, cfg = { codec: 'vp8', width, height, bitrate: Math.round(width * height * (.35 + 5 * q ** 4)), framerate: 1, latencyMode: 'quality' };
  if (typeof VideoEncoder !== 'function' || !(await VideoEncoder.isConfigSupported(cfg).catch(() => null))?.supported) throw new Error('formato');
  let data = null, err = null; const enc = new VideoEncoder({ output: c => { if (!data) { data = new Uint8Array(c.byteLength); c.copyTo(data); } }, error: e => { err = e; } });
  enc.configure(cfg); const f = new VideoFrame(cv, { timestamp: 0 }); enc.encode(f, { keyFrame: true }); f.close(); await enc.flush(); enc.close(); if (err || !data) throw new Error('formato');
  const n = data.length, pad = n & 1, h = new Uint8Array(20), v = new DataView(h.buffer); h.set([82, 73, 70, 70], 0); v.setUint32(4, 12 + n + pad, true); h.set([87, 69, 66, 80, 86, 80, 56, 32], 8); v.setUint32(16, n, true);
  return new Blob([h, data, new Uint8Array(pad)], { type: 'image/webp' });
}

async function pngDpi(blob, dpi) {
  const chunk = (type, data) => {
    const b = new Uint8Array(12 + data.length), v = new DataView(b.buffer);
    v.setUint32(0, data.length); b.set([...type].map(c => c.charCodeAt(0)), 4); b.set(data, 8);
    v.setUint32(8 + data.length, CRC(b.subarray(4, 8 + data.length))); return b;
  };
  const ppm = Math.round(dpi / .0254), d = new Uint8Array(9); new DataView(d.buffer).setUint32(0, ppm); new DataView(d.buffer).setUint32(4, ppm); d[8] = 1;
  // firma (8) + IHDR (25), poi i nostri blocchi
  return new Blob([blob.slice(0, 33), chunk('sRGB', new Uint8Array([0])), chunk('pHYs', d), blob.slice(33)], { type: 'image/png' });
}
async function jpgDpi(blob, dpi) {
  const h = new Uint8Array(await blob.slice(0, 20).arrayBuffer());
  if (h[2] !== 0xff || h[3] !== 0xe0) return blob;
  h[13] = 1; h[14] = dpi >> 8; h[15] = dpi & 255; h[16] = dpi >> 8; h[17] = dpi & 255;
  return new Blob([h, blob.slice(20)], { type: 'image/jpeg' });
}
/* TIFF RGB a 16 bit, non compresso, little endian */
function tiff16(data, W, H, dpi) {
  const n = 13, ifd = 8, extra = ifd + 2 + n * 12 + 4, off = extra + 6 + 6 + 8 + 8, b = new ArrayBuffer(off), v = new DataView(b); // 6 bit per campione, 6 formato
  v.setUint16(0, 0x4949); v.setUint16(2, 42, true); v.setUint32(4, ifd, true); v.setUint16(ifd, n, true);
  let p = ifd + 2;
  const e = (tag, type, count, val) => { v.setUint16(p, tag, true); v.setUint16(p + 2, type, true); v.setUint32(p + 4, count, true); type === 3 && count === 1 ? v.setUint16(p + 8, val, true) : v.setUint32(p + 8, val, true); p += 12; };
  const bps = extra, xr = extra + 12, yr = extra + 20;
  e(256, 4, 1, W); e(257, 4, 1, H); e(258, 3, 3, bps); e(259, 3, 1, 1); e(262, 3, 1, 2); e(273, 4, 1, off); e(277, 3, 1, 3);
  e(278, 4, 1, H); e(279, 4, 1, W * H * 6); e(282, 5, 1, xr); e(283, 5, 1, yr); e(284, 3, 1, 1); e(296, 3, 1, 2);
  v.setUint32(p, 0, true);
  for (let i = 0; i < 3; i++) v.setUint16(bps + i * 2, 16, true);
  for (const r of [xr, yr]) { v.setUint32(r, dpi, true); v.setUint32(r + 4, 1, true); }
  return new Blob([b, data], { type: 'image/tiff' });
}
/* PDF di una pagina con dentro il JPEG, alla misura fisica giusta */
function pdf(jpg, W, H, dpi) {
  const w = (W / dpi * 72).toFixed(2), h = (H / dpi * 72).toFixed(2), parts = [], offs = []; let len = 0;
  const add = x => { parts.push(x); len += typeof x === 'string' ? x.length : x.size; }, obj = (i, s) => { offs[i] = len; add(`${i} 0 obj\n${s}\nendobj\n`); };
  add('%PDF-1.4\n');
  obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>');
  obj(3, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>`);
  offs[4] = len; add(`4 0 obj\n<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.size}>>\nstream\n`); add(jpg); add('\nendstream\nendobj\n');
  const c = `q ${w} 0 0 ${h} 0 0 cm /I Do Q`; obj(5, `<</Length ${c.length}>>\nstream\n${c}\nendstream`);
  const x = len; add(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map(i => String(offs[i]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

// il nome del gradiente come nome di file: restano lettere e cifre di qualsiasi alfabeto
const fileName = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[^\p{L}\p{N}_\s-]/gu, '').trim().replace(/\s+/g, '-').toLowerCase() || 'grana';

const FORMATS = {
  png: { name: 'PNG', q: false, max: 120e6 }, jpg: { name: 'JPG', q: true, max: 120e6 }, webp: { name: 'WebP', q: true, max: 120e6 },
  tiff: { name: 'TIFF', q: false, max: 36e6 }, pdf: { name: 'PDF', q: true, max: 120e6 },
};
async function makeFile(engine, doc, { format, scale, quality, pose }, onProgress) { // pose: istante dell'animazione da fermare
  const W = Math.round(doc.w * scale), H = Math.round(doc.h * scale), print = doc.dpi > 72, dpi = Math.round((print ? doc.dpi : 72) * (print ? scale : 1));
  if (format === 'tiff') {
    if (!engine.f32) throw new Error('float');
    const r = await engine.raster(doc, scale, onProgress, true, pose); return tiff16(r.data16, W, H, dpi);
  }
  const { canvas } = await engine.raster(doc, scale, onProgress, false, pose), q = quality / 100;
  let b;
  if (format === 'png') b = await pngDpi(await toBlob(canvas, 'image/png'), dpi);
  else if (format === 'webp') b = await toBlob(canvas, 'image/webp', q).catch(e => { if (e.message === 'formato') return webpVp8(canvas, q); throw e; });
  else { b = await jpgDpi(await toBlob(canvas, 'image/jpeg', q), dpi); if (format === 'pdf') b = pdf(b, W, H, print ? dpi : 96 * scale); }
  canvas.width = canvas.height = 0; // libera subito la memoria
  return b;
}
