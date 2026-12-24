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
// il sito ricava i suoi programmi dallo shader del motore (sito/vivo.js): se il motore cambia si vede qui
try {
  const v = vm.createContext({ console, matchMedia: () => ({}) }), sito = f => readFileSync(new URL('../sito/' + f, import.meta.url), 'utf8');
  vm.runInContext([read('engine.js'), read('presets.js'), sito('scene.js'), sito('vivo.js'), `{
    const ist = (d, t) => t === undefined ? {} : { t, frame: Math.floor(t * d.anim.dur * d.anim.gfps + 1e-6) }, prova = (n, saggi, opz) => { try { forma(saggi.map(([d, t]) => valori(d, d.w, d.h, ist(d, t))), opz); } catch (e) { throw new Error(n + ', ' + e.message); } }, T = { testo: true }, con = d => conScritta(d, 'x', d.w, d.h);
    for (const [n, m] of Object.entries(MATERIE)) prova(n, [0, .5, 1].map(u => [con(materia(n, 400, 800, m.nome && m.da + (m.a - m.da) * u))]), T);
    prova('ciclo', [.1, .5].map(t => [con(cicloDoc(400, 800, t)), t]), { testo: true, rete: true }); prova('richieste', [0, 1].map(i => [con(mareDoc(i, 400, 800))]), T); prova('richiesta 3', [[con(mareDoc(2, 400, 800))]], T);
    for (const [n, o] of Object.entries(OPERE)) prova(n, [[con(o[3]())]], T); { const d = con(materia('Grain', 400, 800)); Object.assign(d.fx.liquid, { on: true, kind: 'lente' }); prova('lente', [[d]], T); }
    PRESETS.forEach((p, i) => { const d = normalize(deep(p, { w: 340, h: 340, anim: { on: true }, fx: { grain: { size: 1.2 } } })); prova('modello ' + i, [[normalize(deep(p, {}))], [d, .13], [d, .57]]); }); RETE();
  }`].join('\n'), v);
} catch (e) { bad.push('sito/vivo.js: ' + e.message); }
if (bad.length) { console.error(bad.join('\n')); process.exit(1); } console.log(`Tutto a posto: ${names.length} modelli, ${ENUM.type.length} tipi, ${Object.keys(FX0).length} effetti, ${Object.keys(tools).length} strumenti MCP, 8 lingue`);
