// Raccoglie tutti i testi da tradurre e li confronta con i dizionari in web/lang.
//   node scripts/lingue.mjs            cosa manca o avanza in ogni lingua
//   node scripts/lingue.mjs de         solo una lingua
//   node scripts/lingue.mjs --voci     tutte le voci, in JSON
//   node scripts/lingue.mjs --lproj X  scrive in X le cartelle .lproj per macOS (lo fa build.sh)
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'; import vm from 'node:vm';
const root = new URL('../', import.meta.url), read = f => readFileSync(new URL(f, root), 'utf8');
const c = vm.createContext({ console, document: { write() {}, documentElement: { dataset: {} } }, localStorage: { getItem: () => null }, navigator: {}, window: { __granaLingua: 'it' } });
const { PRESETS, PALETTES, GALLERY, SIZES, LINGUE } = vm.runInContext(read('web/lingua.js') + read('web/presets.js') + ';({ PRESETS, PALETTES, GALLERY, SIZES, LINGUE })', c);
export function voci() {
  const t = new Set(), add = s => t.add(s);
  for (const f of ['app', 'agent', 'lib', 'video', 'export']) for (const m of read(`web/${f}.js`).matchAll(/(?<![\w.])(?:tr|voce)\('((?:[^'\\]|\\.)*)'/g)) add(m[1].replace(/\\(.)/g, '$1'));
  const html = read('web/index.html'); for (const m of html.slice(html.indexOf('<body>')).matchAll(/ (?:title|aria-label|placeholder)="([^"]+)"|>([^<>]*[A-Za-z]{2}[^<>]*)</g)) add((m[1] || m[2]).trim()); add(/<title>(.*?)</.exec(html)[1]);
  for (const [g, l] of SIZES) { add(g); l.forEach(x => add(x[0])); } GALLERY.forEach(g => add(g[0]));
  JSON.parse(read('web/tools.json')).tools.forEach(x => add(x.title));
  for (const f of readdirSync(new URL('mac/', root)).filter(f => f.endsWith('.swift'))) for (const m of read('mac/' + f).matchAll(/(?<![\w.])tr\("((?:[^"\\]|\\.)*)"/g)) add(m[1].replace(/\\n/g, '\n').replace(/\\(.)/g, '$1'));
  add('Progetto di Grana'); t.delete('Grana');
  return { testi: [...t], nomi: [...new Set([...PRESETS.map(p => p.name), ...PALETTES.map(p => p[0])])] };
}
export const dizionario = l => { const s = read(`web/lang/${l}.js`); return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); };
const slots = s => (s.match(/\{\d\}/g) || []).sort().join();
export function controlla(solo) {
  const v = voci(), bad = [];
  for (const [l] of LINGUE.slice(1).filter(x => !solo || x[0] === solo)) {
    let d; try { d = dizionario(l); } catch (e) { bad.push(`${l}: ${e.message}`); continue; }
    for (const k of ['testi', 'nomi']) {
      const miss = v[k].filter(x => !d[k]?.[x]), over = Object.keys(d[k] || {}).filter(x => !v[k].includes(x)); if (miss.length) bad.push(`${l}, ${k}: mancano ${miss.length}, per esempio “${miss.slice(0, 5).join('”, “')}”`); if (over.length) bad.push(`${l}, ${k}: di troppo “${over.slice(0, 5).join('”, “')}”`);
      for (const [a, b] of Object.entries(d[k] || {})) if (slots(a) !== slots(b)) bad.push(`${l}: segnaposto diversi in “${a}”`);
    }
    const names = PRESETS.map(p => d.nomi?.[p.name]).filter(Boolean), twice = names.filter((n, i) => names.indexOf(n) !== i); if (twice.length) bad.push(`${l}: due modelli con lo stesso nome: ${twice.join(', ')}`);
  }
  if (solo && solo !== 'en') return bad;
  const t = JSON.parse(read('web/tools.json')), en = JSON.parse(read('web/lang/tools.en.json')), walk = o => { if (o && typeof o === 'object') for (const k in o) k === 'description' && typeof o[k] === 'string' ? en[o[k]] || bad.push(`tools.en.json: manca “${o[k]}”`) : walk(o[k]); }; walk(t); if (!en[t.instructions]) bad.push('tools.en.json: mancano le istruzioni');
  return [...new Set(bad)];
}
if (import.meta.filename === process.argv[1]) {
  if (process.argv[2] === '--voci') console.log(JSON.stringify(voci(), null, 0));
  else if (process.argv[2] === '--lproj') for (const [l] of LINGUE) { const d = `${process.argv[3]}/${l}.lproj`, k = 'Progetto di Grana'; mkdirSync(d, { recursive: true }); writeFileSync(d + '/InfoPlist.strings', `"${k}" = "${l === 'it' ? k : dizionario(l).testi[k]}";\n`); }
  else { const b = controlla(process.argv[2]); console.log(b.join('\n') || 'Tutte le lingue sono complete'); process.exit(b.length ? 1 : 0); }
}
