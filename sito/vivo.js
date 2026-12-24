/* Il pennello del sito. Lo shader del motore sa fare tutto, e per questo è lento e lungo da compilare: su molti telefoni non parte nemmeno. Qui ogni scena ha il suo
   programma, ricavato dallo stesso testo a parità di immagine: le scelte del documento diventano costanti e il compilatore butta via quello che non serve. Costa da 7 a 25
   volte meno, quindi si ridisegna tutto a ogni fotogramma, sempre alla stessa nitidezza. In più le pieghe del vinile leggono i nodi del rumore da una tabella, e la scritta
   è una trama di sola copertura. Se il motore cambia e una sostituzione non trova più il suo testo, lo dice scripts/check.mjs. */
const NODI = 64, STRATI = 5;
const scambia = (s, a, b) => { if (!s.includes(a)) throw new Error('vivo: manca ' + a); return s.replaceAll(a, () => b); };
const riscrivi = (s, testa, nuovo) => { const a = s.indexOf(testa); if (a < 0) throw new Error('vivo: manca ' + testa); let i = s.indexOf('{', a), n = 0; do { n += s[i] === '{' ? 1 : s[i] === '}' ? -1 : 0; i++; } while (n); return s.slice(0, a) + nuovo + s.slice(i); };

/* i valori che il motore darebbe allo shader per questo documento, senza disegnare */
function valori(d, w, h, o) {
  const R = {}, gl = { activeTexture() {}, bindTexture() {}, texImage2D() {} }; for (const n of ['1f', '2f', '3f', '4f', '1i', '2i']) gl['uniform' + n] = (k, ...v) => { R[k] = v; }; for (const n of ['1iv', '2fv', '3fv', '4fv']) gl['uniform' + n] = (k, v) => { R[k] = v; };
  Engine.prototype.uniforms.call({ gl, u: new Proxy({}, { get: (_, k) => k }), imgs: new Map([[d.img.id, { w }]]), rampKey: '' }, d, w, h, { x: 0, y: 0, scale: 1, ...o }); return R;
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
const RETE = () => `#version 300 es
${GLSL_COMMON}
uniform ivec2 uBase[${STRATI}]; out vec4 frag;
void main(){
  ivec2 t=ivec2(gl_FragCoord.xy); int L=t.y/${NODI}; t.y&=${NODI - 1}; ivec2 n=uBase[L]+((t-uBase[L])&${NODI - 1}); AN=uAn;
  vec3 h=h3(n,uSeed+1300+L); vec2 v=h.xy*2.-1.; float a=osc(h.z); v=cos(a)*v+sin(a)*vec2(-v.y,v.x);
  vec2 q=floor((v/3.+.5)*65535.+.5); frag=vec4(floor(q.x/256.),mod(q.x,256.),floor(q.y/256.),mod(q.y,256.))/255.;
}`;
const NULLI = ['uAn', 'uDisp', 'uAberr', 'uSmear', 'uSmear2', 'uIri', 'uLeak', 'uVig', 'uDust', 'uTo', 'uDith'];
/* campioni: i valori di qualche istante della scena; diventa costante solo quello che resta uguale in tutti */
function forma(campioni, { testo, rete } = {}) {
  const R = campioni[0]; let f = FRAG.replace(/uniform int ([^;[]+);/g, (tutto, n) => /uFrm/.test(n) ? tutto : `const int ${n.split(',').map(x => { x = x.trim(); const q = c => (c[x] || [0])[0]; if (campioni.some(c => q(c) !== q(R))) throw new Error('vivo: cambia ' + x); return `${x}=${q(R)}`; }).join(',')};`);
  for (const n of NULLI) if (campioni.every(c => [...c[n]].every(v => !v))) f = f.replace(new RegExp(`uniform (float|vec\\d) ${n};`), (_, t) => `const ${t} ${n}=${t}(0.);`);
  if (rete) f = riscrivi(f, 'void surface(vec2 tx)', VINILE);
  if (testo) { f = scambia(f, 'textureLod(uImg,', 'scritta('); f = scambia(f, 'vec4 photo(vec2 p){', 'uniform vec3 uCrema; vec4 scritta(vec2 t,float l){ return vec4(uCrema,textureLod(uImg,t,l).r); }\nvec4 photo(vec2 p){'); }
  f = scambia(f, 'void main(){', `uniform vec3 uCer,uCer2; uniform float uVelo; // due cerchi che ritagliano (centro e raggio in pixel; col raggio negativo si disegna solo fuori) e quanto si vede
void main(){
  float lontano=length(gl_FragCoord.xy-uCer.xy),bordo=uVelo*(uCer.z<0.?step(-uCer.z,lontano):clamp(uCer.z-lontano+.5,0.,1.))*clamp(uCer2.z-length(gl_FragCoord.xy-uCer2.xy)+.5,0.,1.); if(bordo<=0.) discard;`); return scambia(f, 'frag=vec4(clamp(c,0.,1.),1.);', 'frag=vec4(clamp(c,0.,1.),bordo);');
}

class Pennello {
  constructor(canvas) {
    this.canvas = canvas; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.perso = true; this.suPerso?.(); }); canvas.addEventListener('webglcontextrestored', () => { this.inizia(); this.suTorna?.(); }); this.inizia();
  }
  inizia() {
    const g = this.gl = this.canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!g) throw new Error('webgl2'); this.perso = false;
    this.programmi = new Map(); this.imgs = new Map(); this.rampKey = this.reteKey = ''; this.x = g.getExtension('KHR_parallel_shader_compile');
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); this.ramp = this.trama(1, g.LINEAR);
    g.enable(g.BLEND); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE); this.testo('vuota', 1, 1, 1, () => {}, '#000000'); // chi non ha scritte ne riceve una vuota, così il programma è lo stesso
  }
  trama(unita, filtro) { const g = this.gl, t = g.createTexture(); g.activeTexture(g.TEXTURE0 + unita); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, filtro], [g.TEXTURE_MAG_FILTER, filtro === g.NEAREST ? filtro : g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; }

  /* un programma passa per: corso (si compila), prova (il primo disegno, due pixel, che costringe la scheda a prepararsi davvero; se restano vuoti il programma si scarta, perché qualche scheda non disegna e non lo dice), pronto. avanza() li porta avanti a ogni fotogramma senza
     mai aspettare, dove la scheda sa compilare in parallelo; dove non sa, la pagina si blocca per il tempo della compilazione: finisce in ms, e chi chiama ne tiene conto */
  compila(nome, v, f) { const g = this.gl, p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const n = g.createShader(t); g.shaderSource(n, s); g.compileShader(n); g.attachShader(p, n); } g.bindAttribLocation(p, 0, 'aPos'); g.linkProgram(p); const o = { p, stato: 'corso', da: performance.now() }; this.programmi.set(nome, o); return o; }
  prepara(nome, saggi, opz = {}) { // saggi: [documento, istante] di qualche momento della scena
    try { const f = forma(saggi.map(([d, o]) => valori(d, d.w, d.h, o)), opz); if (opz.rete && !this.programmi.has('rete')) this.compila('rete', '#version 300 es\nin vec2 aPos; void main(){ gl_Position=vec4(aPos,0.,1.); }', RETE()); Object.assign(this.compila(nome, VERT, f), { rete: opz.rete, saggio: saggi[0] }); } catch (e) { console.warn(e); this.programmi.set(nome, { stato: 'errore' }); }
  }
  stato(nome) { return this.programmi.get(nome)?.stato; }
  collega(nome, o) {
    const g = this.gl; if (this.x && performance.now() - o.da < 5000 && !g.getProgramParameter(o.p, this.x.COMPLETION_STATUS_KHR)) return false; // qualche scheda non lo dice mai: dopo un po' si chiede comunque
    const t = performance.now(), ok = g.getProgramParameter(o.p, g.LINK_STATUS); o.ms = performance.now() - t; if (!ok) { if (!g.isContextLost()) { o.stato = 'errore'; console.warn('vivo:', nome, g.getAttachedShaders(o.p).map(s => g.getShaderInfoLog(s)).join('') + g.getProgramInfoLog(o.p)); } return false; }
    o.u = {}; for (let i = 0, n = g.getProgramParameter(o.p, g.ACTIVE_UNIFORMS); i < n; i++) { const a = g.getActiveUniform(o.p, i); o.u[a.name.replace('[0]', '')] = g.getUniformLocation(o.p, a.name); } return true;
  }
  avanza(fatto) { // vero se ha sporcato la tela
    const g = this.gl; let sporca = false; for (const [n, o] of this.programmi) {
      if (o.stato === 'corso') { if (o.rete && this.stato('rete') !== 'pronto' || !this.collega(n, o)) continue; if (n === 'rete') { o.stato = 'pronto'; continue; } o.stato = 'prova'; g.enable(g.SCISSOR_TEST); g.scissor(0, 0, 2, 2); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.disable(g.SCISSOR_TEST); this.disegna(n, o.saggio[0], 2, 2, { scale: 1, ...o.saggio[1] }); g.bindBuffer(g.PIXEL_PACK_BUFFER, o.b = g.createBuffer()); g.bufferData(g.PIXEL_PACK_BUFFER, 16, g.STREAM_READ); g.readPixels(0, 0, 2, 2, g.RGBA, g.UNSIGNED_BYTE, 0); g.bindBuffer(g.PIXEL_PACK_BUFFER, null); o.s = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush(); o.da = performance.now(); sporca = true; if (!this.x) break; }
      else if (o.stato === 'prova' && (g.getSyncParameter(o.s, g.SYNC_STATUS) === g.SIGNALED || performance.now() - o.da > 4000)) { const v = new Uint8Array(16); g.bindBuffer(g.PIXEL_PACK_BUFFER, o.b); g.getBufferSubData(g.PIXEL_PACK_BUFFER, 0, v); g.bindBuffer(g.PIXEL_PACK_BUFFER, null); g.deleteBuffer(o.b); g.deleteSync(o.s); o.stato = v[3] || g.isContextLost() ? 'pronto' : 'errore'; o.ms += performance.now() - o.da; fatto?.(n, o); }
    } return sporca;
  }
  scorda(nome) { const o = this.programmi.get(nome); if (o) { if (o.p) this.gl.deleteProgram(o.p); this.programmi.delete(nome); } }

  /* la scritta, bianca su nero e grande come la tela: lo shader la deforma e le dà il colore */
  testo(id, w, h, k, stampa, colore) {
    const g = this.gl, c = document.createElement('canvas'), m = c.width = Math.round(w * k), n = c.height = Math.round(h * k), q = c.getContext('2d', { alpha: false, willReadFrequently: true }); q.fillStyle = '#000'; q.fillRect(0, 0, m, n); q.scale(m / w, n / h); q.fillStyle = '#fff'; stampa(q);
    this.togli(id); const tex = this.trama(2, g.LINEAR_MIPMAP_LINEAR); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8, g.RED, g.UNSIGNED_BYTE, c); g.generateMipmap(g.TEXTURE_2D); c.width = c.height = 1; this.imgs.set(id, { tex, w: m, crema: Color.hex2rgb(colore).map(Color.dec) });
  }
  togli(id) { const o = this.imgs.get(id); if (o) { this.gl.deleteTexture(o.tex); this.imgs.delete(id); } }
  nodi(d, o) { // la tabella dei nodi si rifà solo quando cambia l'istante
    const g = this.gl, a = o.t === undefined ? null : d.anim, an = [a ? o.t * a.cyc % 1 : 0, a ? a.amt / 100 * 2.6 : 0, 0], key = [an, d.seed].join(); if (key === this.reteKey) return; this.reteKey = key; const P = this.programmi.get('rete');
    if (!P.f) { P.t = this.trama(3, g.NEAREST); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, NODI, NODI * STRATI); P.f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, P.f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, P.t, 0); }
    g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, null); g.bindFramebuffer(g.FRAMEBUFFER, P.f); g.useProgram(P.p); g.uniform3fv(P.u.uAn, an); g.uniform1i(P.u.uSeed, d.seed | 0); g.uniform2iv(P.u.uBase, [0, 0, 5, 5, 0, 0, 3.1, 3.1, 10.94, 2.2].map(v => Math.floor(v) - NODI / 2));
    g.disable(g.BLEND); g.viewport(0, 0, NODI, NODI * STRATI); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.BLEND); g.bindFramebuffer(g.FRAMEBUFFER, null); g.bindTexture(g.TEXTURE_2D, P.t);
  }
  finito() { const g = this.gl; g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); } // aspetta la scheda grafica: finish() nei browser non lo fa
  /* o: x, y, scale, t, frame come nel motore; cer e cer2 ritagliano, velo sfuma */
  disegna(nome, d, w, h, o) {
    const g = this.gl, P = this.programmi.get(nome); if (P.rete) this.nodi(d, o); g.useProgram(P.p); this.u = P.u; g.viewport(0, 0, w, h); Engine.prototype.uniforms.call(this, d, w, h, { x: 0, y: 0, ...o });
    const pieno = [0, 0, 1e6]; g.uniform3fv(P.u.uCer, o.cer || pieno); g.uniform3fv(P.u.uCer2, o.cer2 || pieno); g.uniform1f(P.u.uVelo, o.velo ?? 1); if (P.u.uRete) g.uniform1i(P.u.uRete, 3); if (P.u.uCrema) g.uniform3fv(P.u.uCrema, this.imgs.get(d.img.id).crema); g.drawArrays(g.TRIANGLES, 0, 3);
  }
}
