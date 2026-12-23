/* La scena del ciclo si ridisegna a ogni passo dello scorrimento, sempre alla stessa risoluzione. Lo shader è quello del motore con tre scorciatoie, a parità di immagine:
   - le scelte del documento diventano costanti, così il compilatore butta via tutto quello che non serve;
   - le pieghe del vinile leggono i nodi del rumore da una tabella rifatta a ogni istante, e la pendenza si calcola con la derivata invece che per differenze;
   - la grana è un tassello disegnato una volta sola, e resta ferma mentre si scorre.
   Se il motore cambia e una sostituzione non trova più il suo testo si ferma qui, e la scena resta scritta sul gradiente CSS. */
const LATI = 1024, NODI = 64, STRATI = 5;
const scambia = (s, a, b) => { if (!s.includes(a)) throw new Error('vivo: manca ' + a); return s.replaceAll(a, () => b); };
const riscrivi = (s, testa, nuovo) => { const a = s.indexOf(testa); if (a < 0) throw new Error('vivo: manca ' + testa); let i = s.indexOf('{', a), n = 0; do { n += s[i] === '{' ? 1 : s[i] === '}' ? -1 : 0; i++; } while (n); return s.slice(0, a) + nuovo + s.slice(i); };

/* i valori che il motore darebbe allo shader per questo documento, senza disegnare */
function valori(d, w, h, o, tex) {
  const R = {}, gl = { activeTexture() {}, bindTexture() {} }; for (const n of ['1f', '2f', '3f', '4f', '1i', '2i']) gl['uniform' + n] = (k, ...v) => { R[k] = v; }; for (const n of ['1iv', '2fv', '3fv', '4fv']) gl['uniform' + n] = (k, v) => { R[k] = v; };
  Engine.prototype.uniforms.call({ gl, u: new Proxy({}, { get: (_, k) => k }), imgs: new Map([[d.img.id, tex]]) }, d, w, h, o); return R;
}

const VINILE = `
uniform highp sampler2D uRete;
vec2 vivoP(ivec2 c,int L){ vec4 t=floor(texelFetch(uRete,ivec2(c.x&${NODI - 1},(c.y&${NODI - 1})+L*${NODI}),0)*255.+.5); return ((t.xz*256.+t.yw)/65535.-.5)*3.; }
vec3 vivoN(vec2 p,int L){ // come gn(), con la derivata: valore, d/dx, d/dy
  vec2 i=floor(p), f=p-i, u=f*f*f*(f*(f*6.-15.)+10.), v=30.*f*f*(f*(f-2.)+1.); ivec2 c=ivec2(i);
  vec2 g=vivoP(c,L), h=vivoP(c+ivec2(1,0),L), k=vivoP(c+ivec2(0,1),L), l=vivoP(c+ivec2(1,1),L);
  float a=dot(g,f), b=dot(h,f-vec2(1,0)), d=dot(k,f-vec2(0,1)), e=dot(l,f-vec2(1,1)), z=a-b-d+e;
  return 1.5*vec3(a+u.x*(b-a)+u.y*(d-a)+u.x*u.y*z, g+u.x*(h-g)+u.y*(k-g)+u.x*u.y*(g-h-k+l)+v*(u.yx*z+vec2(b,d)-a));
}
mat2 vivoR(float a){ float c=cos(a), n=sin(a); return mat2(c,-n,n,c); }
void surface(vec2 tx){
  MA=1.; float D=uMtB.w, b=1., e=mix(.11,.05,D); vec2 x=tx/uMtA.y, g=vec2(0.); vec3 p=vivoN(x*.45,0), q=vivoN(x*.45+5.,1); x+=vec2(p.x,q.x)*.8;
  mat2 J=mat2(1.+.36*p.y,.36*q.y,.36*p.z,1.+.36*q.z), A=mat2(.4,0.,0.,.72)*vivoR(.7), T=1.8*vivoR(.9); vec2 k=A*x; A=A*J;
  for(int i=0;i<3;i++){ vec3 n=vivoN(k,2+i); g-=b*n.x/ridge(n.x,e)*(n.yz*A); k=T*k+3.1; A=T*A; b*=mix(.2,.38,D); }
  MN=normalize(vec3(-g*1.05*uMtA.z,1.));
}`;
const NULLI = ['uDisp', 'uAberr', 'uSmear', 'uSmear2', 'uIri', 'uLeak', 'uVig', 'uDust', 'uTo', 'uDith'];
function forma(R) {
  let f = FRAG.replace(/uniform int ([^;[]+);/g, (_, n) => `const int ${n.split(',').map(x => `${x.trim()}=${R[x.trim()][0]}`).join(',')};`);
  for (const n of NULLI) if ([...R[n]].every(v => !v)) f = f.replace(new RegExp(`uniform (float|vec\\d) ${n};`), (_, t) => `const ${t} ${n}=${t}(0.);`);
  f = riscrivi(f, 'void surface(vec2 tx)', VINILE); f = riscrivi(f, 'vec4 grain(vec2 tx,float size,int s,bool chroma)', `uniform highp sampler2D uGrana; vec4 grain(vec2 tx,float size,int s,bool chroma){ return vec4((texelFetch(uGrana,ivec2(gl_FragCoord.xy)&${LATI - 1},0).r-.5)*6.4); }`);
  f = scambia(f, 'textureLod(uImg,', 'scritta('); f = scambia(f, 'vec4 photo(vec2 p){', 'uniform vec3 uCrema; vec4 scritta(vec2 t,float l){ return vec4(uCrema,textureLod(uImg,t,l).r); }\nvec4 photo(vec2 p){');
  f = scambia(f, 'void main(){', 'uniform vec3 uCer;\nvoid main(){\n  float bordo=clamp(uCer.z-length(gl_FragCoord.xy-uCer.xy)+.5,0.,1.); if(bordo<=0.) discard;'); return scambia(f, 'frag=vec4(clamp(c,0.,1.),1.);', 'frag=vec4(clamp(c,0.,1.),bordo);');
}
const RETE = () => `#version 300 es
${GLSL_COMMON}
uniform ivec2 uBase[${STRATI}]; out vec4 frag;
void main(){
  ivec2 t=ivec2(gl_FragCoord.xy); int L=t.y/${NODI}; t.y&=${NODI - 1}; ivec2 n=uBase[L]+((t-uBase[L])&${NODI - 1}); AN=uAn;
  vec3 h=h3(n,uSeed+1300+L); vec2 v=h.xy*2.-1.; float a=osc(h.z); v=cos(a)*v+sin(a)*vec2(-v.y,v.x);
  vec2 q=floor((v/3.+.5)*65535.+.5); frag=vec4(floor(q.x/256.),mod(q.x,256.),floor(q.y/256.),mod(q.y,256.))/255.;
}`;
const GRANA = () => riscrivi(FRAG, 'void main()', `void main(){
  TXPX=uPx*${REF}./uU; vec2 tx=(vec2(gl_FragCoord.x,uH-gl_FragCoord.y)*uPx-uRes*.5)*${REF}./uU; vec4 g=grain(tx,uGr.y,uSeed+401,false);
  if(uGr.w>0.) g=(g+grain(tx+13.7,max(uGr.y*2.7,TXPX*2.),uSeed+431,false)*uGr.w*.85)/sqrt(1.+uGr.w*uGr.w*.72);
  frag=vec4(clamp(g.x/6.4+.5,0.,1.));
}`);

class Vivo {
  /* doc(w, h, u) dà il documento con dentro la scritta, t(u) l'istante, stampa(g) scrive il testo in bianco su nero */
  constructor(box, doc, t, stampa, crema, muovi) {
    Object.assign(this, { box, doc, t, stampa, crema, muovi, u: 0, sporco: true, calo: 1, tardi: 0 }); const c = this.c = document.createElement('canvas'); c.className = 'tela'; c.setAttribute('aria-hidden', true);
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); this.pronto = false; this.box.classList.remove('fatto'); }); c.addEventListener('webglcontextrestored', () => this.avvia()); this.avvia();
  }
  avvia() {
    const g = this.gl = this.c.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!g) throw new Error('webgl2');
    this.T = {}; this.segni = []; this.misure = null; const R = valori(this.doc(400, 800, .5), 400, 800, { x: 0, y: 0, scale: 1, t: .5, frame: 0 }, { w: 400 });
    const v = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, v); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    const semplice = '#version 300 es\nin vec2 aPos; void main(){ gl_Position=vec4(aPos,0.,1.); }', x = g.getExtension('KHR_parallel_shader_compile'), P = [[VERT, forma(R)], [semplice, RETE()], [VERT, GRANA()]].map(s => { const p = g.createProgram(); s.forEach((q, i) => { const n = g.createShader(i ? g.FRAGMENT_SHADER : g.VERTEX_SHADER); g.shaderSource(n, q); g.compileShader(n); g.attachShader(p, n); }); g.bindAttribLocation(p, 0, 'aPos'); g.linkProgram(p); return p; });
    const guarda = () => { // chiedere il risultato prima del tempo fermerebbe la pagina
      if (g.isContextLost()) return; if (x ? P.some(p => !g.getProgramParameter(p, x.COMPLETION_STATUS_KHR)) : inMoto()) return setTimeout(guarda, 60);
      this.P = P.map(p => { if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('vivo: ' + g.getAttachedShaders(p).map(s => g.getShaderInfoLog(s)).join('')); return { p, u: Array.from({ length: g.getProgramParameter(p, g.ACTIVE_UNIFORMS) }, (_, i) => { const a = g.getActiveUniform(p, i), n = a.name.replace('[0]', ''); return { n, a: a.type, l: g.getUniformLocation(p, a.name), v: null }; }) }; });
      this.pronto = this.sporco = true; this.muovi(); this.scalda();
    }; setTimeout(guarda, x ? 60 : 1500);
  }
  scalda() { // il primo disegno è il più lento: si fa a pagina ferma, prima che la scena arrivi, un pezzo alla volta
    if (!this.pronto || this.misure && !this.sporco) return; if (!inMoto()) { const w = this.box.clientWidth, h = this.box.clientHeight; if (this.misure !== [w, h].join()) this.prepara(w, h); else this.disegna(performance.now()); } setTimeout(() => this.scalda(), 120);
  }
  usa(P, R) { // manda alla scheda grafica solo i valori cambiati
    const g = this.gl, F = { [g.FLOAT]: '1fv', [g.FLOAT_VEC2]: '2fv', [g.FLOAT_VEC3]: '3fv', [g.FLOAT_VEC4]: '4fv', [g.INT]: '1iv', [g.INT_VEC2]: '2iv', [g.SAMPLER_2D]: '1iv' }; g.useProgram(P.p);
    for (const u of P.u) { const v = R[u.n]; if (!v || u.v && u.v.length === v.length && u.v.every((x, i) => x === v[i])) continue; g['uniform' + F[u.a]](u.l, u.v = Array.from(v)); }
  }
  trama(nome, unita, w, h, f, filtro) { const g = this.gl; if (this.T[nome]) g.deleteTexture(this.T[nome]); const t = this.T[nome] = g.createTexture(); g.activeTexture(g.TEXTURE0 + unita); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, filtro || g.NEAREST], [g.TEXTURE_MAG_FILTER, filtro ? g.LINEAR : g.NEAREST], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); if (f) g.texStorage2D(g.TEXTURE_2D, 1, f, w, h); return t; }
  su(t, w, h) { const g = this.gl, f = this.foglio ||= new WeakMap(); if (!f.has(t)) { const b = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, b); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); f.set(t, b); } g.bindFramebuffer(g.FRAMEBUFFER, f.get(t)); g.viewport(0, 0, w, h); g.disable(g.BLEND); g.drawArrays(g.TRIANGLES, 0, 3); g.bindFramebuffer(g.FRAMEBUFFER, null); }
  prepara(w, h) { // tela, scritta e grana: si rifanno solo se cambia lo schermo
    const g = this.gl, c = this.c, k = this.k = Math.min(devicePixelRatio || 1, 2, Math.sqrt((tocco ? 1.5e6 : 3.2e6) / (w * h))) * this.calo, m = c.width = Math.round(w * k), n = c.height = Math.round(h * k), s = document.createElement('canvas'); s.width = m; s.height = n; const q = s.getContext('2d', { alpha: false }); q.fillStyle = '#000'; q.fillRect(0, 0, m, n); q.scale(m / w, n / h); q.fillStyle = '#fff'; this.stampa(q);
    this.trama('testo', 2, 0, 0, 0, g.LINEAR_MIPMAP_LINEAR); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8, g.RED, g.UNSIGNED_BYTE, s); g.generateMipmap(g.TEXTURE_2D); s.width = s.height = 1; this.tex = { w: m };
    const R = this.valori(w, h, 0); if (!this.T.rete) this.trama('rete', 3, NODI, NODI * STRATI, g.RGBA8); const t = this.trama('grana', 4, LATI, LATI, g.R8); this.usa(this.P[2], R); this.su(t, LATI, LATI); this.misure = [w, h].join();
  }
  valori(w, h, u) { const t = this.t(u), R = valori(this.doc(w, h, u), this.c.width, this.c.height, { x: 0, y: 0, scale: this.k, t, frame: 0 }, this.tex); return Object.assign(R, { uImg: [2], uRete: [3], uGrana: [4], uCrema: this.crema, uBase: [0, 0, 5, 5, 0, 0, 3.1, 3.1, 10.94, 2.2].map(v => Math.floor(v) - NODI / 2) }); }
  disegna(t) { // false: la scheda grafica non ha finito il fotogramma prima, si riprova al prossimo
    const g = this.gl, w = this.box.clientWidth, h = this.box.clientHeight; if (!this.pronto || g.isContextLost()) return true;
    const S = this.segni, finito = x => g.getSyncParameter(x.s, g.SYNC_STATUS) === g.SIGNALED || t - x.t > 400; while (S.length && finito(S[0])) g.deleteSync(S.shift().s);
    if (S.length > 1) { if (t - S[0].t > 45 && ++this.tardi > 20 && this.calo > .6) { this.tardi = 0; this.calo *= .8; this.misure = null; } return false; } this.tardi = Math.max(0, this.tardi - .2);
    if (this.misure !== [w, h].join()) { this.prepara(w, h); if (!this.c.isConnected) return false; } this.sporco = false; const n = this.c.height, uno = (R, cer) => { this.usa(this.P[1], R); g.activeTexture(g.TEXTURE3); this.su(this.T.rete, NODI, NODI * STRATI); this.usa(this.P[0], { ...R, uGr: [R.uGr[0], R.uGr[1], R.uGr[2], 0], uCer: cer }); g.viewport(0, 0, this.c.width, n); g.enable(g.BLEND); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE); g.drawArrays(g.TRIANGLES, 0, 3); }, pieno = [0, 0, 1e6];
    const k = this.tinta ? lim((t - this.tinta.t0) / 750) : 1; if (k < 1) { const ora = tuo.tav; tuo.tav = this.tinta.da; uno(this.valori(w, h, this.u), pieno); tuo.tav = ora; uno(this.valori(w, h, this.u), [this.c.width / 2, 0, dolce(k) * Math.hypot(this.c.width / 2, n)]); this.sporco = true; } else { this.tinta = null; uno(this.valori(w, h, this.u), pieno); }
    S.push({ s: g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0), t }); g.flush(); if (!this.c.isConnected) this.box.prepend(this.c); this.box.classList.add('fatto'); return true;
  }
}
