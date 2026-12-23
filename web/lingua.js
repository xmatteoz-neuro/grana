/* Le lingue di Grana. L'italiano è la lingua dei sorgenti ed è anche la chiave: tr('Salva') cerca “Salva” nel dizionario
   della lingua attiva e, se manca, mostra l'italiano. Quando la stessa parola vuole traduzioni diverse si aggiunge il contesto
   dopo una barra: tr('Righe|griglia'). I nomi di modelli e tavolozze stanno a parte, in “nomi”: nei documenti e nei preferiti
   resta sempre il nome italiano, che non cambia mai. I dizionari sono in lang/, li legge anche l'app (mac/Lingua.swift). */
const LINGUE = [['it', 'Italiano'], ['en', 'English'], ['de', 'Deutsch'], ['fr', 'Français'], ['es', 'Español'], ['ko', '한국어'], ['ja', '日本語'], ['zh-Hans', '简体中文']];
const DIZIONARI = {};
const Lingua = (() => {
  const known = c => LINGUE.find(([k]) => k.split('-')[0] === String(c).split('-')[0])?.[0]; // fr-CA vale fr, zh-TW vale zh-Hans
  let chosen = null; try { chosen = JSON.parse(localStorage.getItem('grana.lingua')); } catch {}
  const code = known(window.__granaLingua) || known(chosen) || (navigator.languages || []).map(known).find(Boolean) || 'en';
  if (code !== 'it') document.write(`<script src="lang/${code}.js"><\/script>`); // si carica solo quella che serve, prima del resto
  document.documentElement.lang = code; document.documentElement.dataset.l = code.split('-')[0];
  return {
    code, chosen: known(chosen) || null, locale: code,
    set(c) { try { c ? localStorage.setItem('grana.lingua', JSON.stringify(c)) : localStorage.removeItem('grana.lingua'); } catch {} location.reload(); }, // nel browser; nell'app la lingua si sceglie dal menu
    page() { // i testi scritti in index.html
      const fix = s => { const k = s.trim(); return k ? s.replace(k, () => tr(k)) : s; }, w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, n => /SCRIPT|STYLE/.test(n.parentNode.tagName) ? 2 : 1);
      while (w.nextNode()) w.currentNode.data = fix(w.currentNode.data);
      for (const n of document.body.querySelectorAll('[title],[aria-label],[placeholder]')) for (const a of ['title', 'aria-label', 'placeholder']) if (n.hasAttribute(a)) n.setAttribute(a, tr(n.getAttribute(a))); document.title = tr(document.title);
    },
  };
})();
const tr = (k, ...v) => { const s = DIZIONARI[Lingua.code]?.testi[k] ?? k.split('|')[0]; return v.length ? s.replace(/\{(\d)\}/g, (_, i) => v[i]) : s; };
const nome = n => DIZIONARI[Lingua.code]?.nomi[n] ?? n;
const voce = s => s; // segna una voce che si traduce più avanti, così i controlli la trovano
