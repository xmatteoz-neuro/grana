// Controlli veloci prima di costruire: sintassi, nomi unici, e tools.json allineato a tipi e categorie.
import { readFileSync, readdirSync } from 'node:fs'; import vm from 'node:vm'; import { controlla } from './lingue.mjs';
const web = new URL('../web/', import.meta.url), read = f => readFileSync(new URL(f, web), 'utf8'), bad = [];
for (const f of readdirSync(web).filter(f => f.endsWith('.js'))) new vm.Script(read(f), { filename: f });
const c = vm.createContext({ console }); const { ENUM, GALLERY, PRESETS, FX0, FORMATS } = vm.runInContext(read('presets.js') + '\n' + read('export.js') + ';({ ENUM, GALLERY, PRESETS, FX0, FORMATS })', c);
const tools = Object.fromEntries(JSON.parse(read('tools.json')).tools.map(t => [t.name, t])), names = PRESETS.map(p => p.name);
const same = (what, a, b) => { const x = [...a].sort().join(), y = [...b].sort().join(); if (x !== y) bad.push(`tools.json, ${what}: mancano ${a.filter(v => !b.includes(v))} / di troppo ${b.filter(v => !a.includes(v))}`); };
for (const t of ['crea', 'modifica', 'parametri']) same(`${t}.tipo`, [...ENUM.type], tools[t].inputSchema.properties.tipo.enum);
same('cerca_modelli.categoria', GALLERY.map(g => g[0]), tools.cerca_modelli.inputSchema.properties.categoria.enum);
same('esporta_immagine.formato', Object.keys(FORMATS), tools.esporta_immagine.inputSchema.properties.formato.enum);
const agent = read('agent.js'); for (const t in tools) if (!new RegExp(`async ${t}\\(`).test(agent)) bad.push(`agent.js non ha ${t}`);
for (const n of new Set(names.filter((n, i) => names.indexOf(n) !== i))) bad.push(`due modelli si chiamano “${n}”: i preferiti usano il nome`);
bad.push(...controlla()); // ogni testo ha la sua traduzione
// il sito riusa lo shader del motore con qualche sostituzione (sito/vivo.js): se il motore cambia si vede qui
try { const v = vm.createContext({ console, matchMedia: () => ({}) }), sito = f => readFileSync(new URL('../sito/' + f, import.meta.url), 'utf8'); vm.runInContext([read('engine.js'), read('presets.js'), sito('scene.js'), sito('vivo.js'), "forma(valori(conScritta(cicloDoc(400, 800, .5), 'x', 400, 800), 400, 800, { x: 0, y: 0, scale: 1, t: .5, frame: 0 }, { w: 400 })); GRANA(); RETE()"].join('\n'), v); } catch (e) { bad.push('sito/vivo.js: ' + e.message); }
if (bad.length) { console.error(bad.join('\n')); process.exit(1); } console.log(`Tutto a posto: ${names.length} modelli, ${ENUM.type.length} tipi, ${Object.keys(FX0).length} effetti, ${Object.keys(tools).length} strumenti MCP, 8 lingue`);
