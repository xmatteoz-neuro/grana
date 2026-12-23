/* Motore di rendering.
   Una sola passata, tutto analitico: ogni pixel si calcola dalle sue coordinate,
   senza leggere i vicini. Per questo zoom ed export (a tasselli) coincidono con l'anteprima.

   Unità:
   - uv     0..1 sull'immagine (così si salvano le maniglie)
   - p      coordinate centrate, divise per sqrt(larghezza*altezza)
   - tx     p * 1440: "pixel di riferimento" per grana e texture. A 1920x1080 vale 1 px. */

const MAXC = 12, MAXP = 20; // colori per rampa o punti, nodi della mesh
const REF = 1440;

const GLSL_COMMON = `
precision highp float; precision highp int;
uniform vec2 uRes; uniform float uU;
uniform int uMode, uN, uSeed;
uniform vec2 uPt[${MAXP}];
uniform vec4 uAB;
uniform float uWarp, uWFreq, uDetail, uStretch, uSwirl;
uniform vec2 uSDir;
uniform vec3 uAn;                // fase del ciclo, ampiezza (radianti), scorrimento dei colori
vec3 AN=vec3(0.);                // copia attiva: le texture la azzerano, così la carta resta ferma
const float TAU=6.2831853;

uvec3 pcg3(uvec3 v){
  v=v*1664525u+1013904223u;
  v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y;
  v^=v>>16u;
  v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y;
  return v;
}
vec3 h3(ivec2 i,int s){ return vec3(pcg3(uvec3(ivec3(i,s))))*(1./4294967295.); }

// oscillazione che a fase 0 vale 0 e torna al punto di partenza a fine ciclo
float osc(float h){ return AN.y>0.?AN.y*(sin(TAU*(AN.x+h))-sin(TAU*h)):0.; }
float gdot(vec3 h,vec2 f){ vec2 g=h.xy*2.-1.; float a=osc(h.z); return cos(a)*dot(g,f)+sin(a)*dot(vec2(-g.y,g.x),f); }
// rumore a gradiente, curva quintica: niente spigoli nelle sfumature. In movimento ruotano i gradienti: ciclo perfetto
float gn(vec2 p,int s){
  vec2 i=floor(p), f=p-i; ivec2 c=ivec2(i);
  vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  if(AN.y>0.) return mix(mix(gdot(h3(c,s),f),gdot(h3(c+ivec2(1,0),s),f-vec2(1,0)),u.x),mix(gdot(h3(c+ivec2(0,1),s),f-vec2(0,1)),gdot(h3(c+ivec2(1,1),s),f-vec2(1,1)),u.x),u.y)*1.5;
  vec2 a=h3(c,s).xy*2.-1., b=h3(c+ivec2(1,0),s).xy*2.-1.;
  vec2 d=h3(c+ivec2(0,1),s).xy*2.-1., e=h3(c+ivec2(1,1),s).xy*2.-1.;
  return mix(mix(dot(a,f),dot(b,f-vec2(1,0)),u.x),
             mix(dot(d,f-vec2(0,1)),dot(e,f-vec2(1,1)),u.x),u.y)*1.5;
}
float fb(vec2 p,int s){
  float v=gn(p,s);
  if(uDetail>0.) v+=uDetail*(.5*gn(p*2.03+7.1,s+11)+.25*gn(p*4.1+3.7,s+23));
  return v;
}
vec2 warp(vec2 p){
  if(uSwirl!=0.){
    float a=uSwirl*exp(-dot(p,p)*2.2), c=cos(a), s=sin(a);
    p=vec2(c*p.x-s*p.y,s*p.x+c*p.y);
  }
  if(uWarp>0.){
    // riferimento ruotato: x lungo le striature, y attraverso
    vec2 q=vec2(dot(p,uSDir),dot(p,vec2(-uSDir.y,uSDir.x)));
    vec2 f=uWFreq*vec2(exp(-uStretch*1.9),exp(uStretch*1.35));
    vec2 k=q*f;
    vec2 n=vec2(fb(k,uSeed),fb(k+vec2(5.2,1.3),uSeed+3));
    vec2 m=vec2(fb(k+n*1.1+vec2(1.7,9.2),uSeed+5),fb(k+n*1.1+vec2(8.3,2.8),uSeed+7));
    vec2 d=m*uWarp*vec2(1.+uStretch*.6,1.-uStretch*.86);
    p+=d.x*uSDir+d.y*vec2(-uSDir.y,uSDir.x);
  }
  return p;
}
`;

/* Gli ancoraggi passano dalla stessa deformazione dei pixel, una volta sola nel vertex shader:
   il colore resta sotto la sua maniglia anche con la deformazione al massimo. */
const VERT = `#version 300 es
${GLSL_COMMON}
in vec2 aPos;
flat out vec4 vP[${MAXP / 2}];
flat out vec4 vAB;
void main(){
  gl_Position=vec4(aPos,0.,1.); AN=uAn;
  for(int i=0;i<${MAXP / 2};i++){
    vec4 r=vec4(0.);
    if(uMode==0||uMode==13){
      if(i*2<uN) r.xy=warp(uPt[i*2]);
      if(i*2+1<uN) r.zw=warp(uPt[i*2+1]);
    }
    vP[i]=r;
  }
  vAB=vec4(warp(uAB.xy),warp(uAB.zw));
}`;

const FRAG = `#version 300 es
${GLSL_COMMON}
precision highp sampler2D;
flat in vec4 vP[${MAXP / 2}];
flat in vec4 vAB;
out vec4 frag;

uniform vec2 uOrigin; uniform float uPx, uH, uFlip, uDither8, uGrainK;
uniform sampler2D uRamp;
uniform vec4 uCol[${MAXP}];      // oklab
uniform vec4 uShape[${MAXC}];    // cos, sin, 1/rx, 1/ry
uniform vec4 uBg;                // oklab, presenza
uniform float uBlend, uRep, uSeam, uRatio, uFold, uSheen, uVFreq, uVAmp, uVSharp, uVConv;
uniform int uMirror;
uniform float uSteps, uStepE, uTwist, uFocus; uniform int uRShape;
uniform vec4 uK;                 // parametri del tipo in uso (vedi uniforms)
uniform vec4 uK2, uK3; uniform float uBow; uniform int uFrm;     // curvatura del lineare | fotogramma della grana
uniform ivec2 uGrid; uniform vec2 uExt;   // mesh: colonne, righe | misure dell'immagine in unità p
uniform vec4 uAdj;               // luminosita, contrasto, saturazione, tonalita(rad)

uniform int uGlass, uGlProf; uniform vec4 uGl, uGl2; uniform float uGlHi;     // larghezza, rifrazione, cos, sin
uniform vec4 uDisp;              // attivo, quantita, dimensione
uniform float uAberr;
uniform vec4 uGr; uniform vec4 uGr2; uniform int uGrMode;      // quant, dim, colore, irregolarita | tono
uniform int uPap; uniform vec4 uPa; uniform vec4 uPa2; uniform vec3 uPaTint; // quant, scala, cos, sin | assorb, fibre
uniform int uHalf; uniform vec4 uHt; uniform float uHtA;       // cella, cos, sin, contrasto
uniform vec4 uHtInk; uniform vec3 uHtPap;                      // inchiostro (a: due colori), carta
uniform vec4 uDith; uniform vec3 uDiA, uDiB;                   // attivo, cella, livelli, motivo | due colori se uDiMono
uniform int uDiMono;
uniform int uPix; uniform vec4 uPx1, uPx2, uPxBg;              // cella x y, spazio, suddivisione | luce, dispersione, rilievo, variazione
uniform int uGlyN; uniform int uGly[12]; uniform vec4 uGlyC, uGlyI, uGlyB; // cella, contrasto | inchiostro | fondo
uniform vec4 uSmear; uniform vec2 uSmear2;                     // quantita, passo, cos, sin | radiale, finezza
uniform vec3 uIri;                                             // quantita, bande, scala
uniform vec4 uLeak; uniform vec3 uLeakC;                       // quantita, ampiezza, cos, sin
uniform int uScr; uniform vec2 uScrP;                          // passo, quantita
uniform vec4 uDust;              // quant, dim, graffi, polarita
uniform vec3 uVig;               // quant, ampiezza, morbidezza
uniform sampler2D uImg; uniform int uIm, uImCov; uniform vec4 uImA, uImB, uImC, uImD; // centro, cos, sin | scala x y, sfocatura, lod | presenza, saturazione, luce, contrasto | deforma
uniform vec4 uTo; uniform vec3 uToA, uToB;                     // quantita, contrasto | scuri, chiari
uniform int uCgK; uniform vec4 uCgA, uCgB; uniform vec3 uCgC[3];  // quantita, misura, posizione, disordine | sfalsamento, taglio, inverti, orizzontale
uniform int uSg; uniform vec4 uSgA; uniform vec3 uSgC;            // passo, spessore, opacita, dove
uniform int uMt, uMtM; uniform vec4 uMtA, uMtB, uMtC; uniform vec3 uMtT; // quantita, misura, rilievo, lucido | colore, olografico, riflesso, dettaglio | luce, rotazione | tinta
uniform int uLq, uLqN; uniform vec4 uLqP, uLqA, uLqB, uLqC, uLqT;  // centro, rotazione | meta x y, raggio, passo | bordo, rifrazione, dispersione, sfocatura | riflessi, ombra, ingrandimento, irregolare | tinta

float CY=0.; // scorrimento lungo la rampa
float TXPX; // pixel di riferimento per pixel d'uscita

vec3 lab2lin(vec3 c){
  float l=c.x+.3963377774*c.y+.2158037573*c.z;
  float m=c.x-.1055613458*c.y-.0638541728*c.z;
  float s=c.x-.0894841775*c.y-1.291485548*c.z;
  l=l*l*l; m=m*m*m; s=s*s*s;
  return vec3(4.0767416621*l-3.3077115913*m+.2309699292*s,
             -1.2684380046*l+2.6097574011*m-.3413193965*s,
             -.0041960863*l-.7034186147*m+1.707614701*s);
}
vec3 enc(vec3 c){
  c=clamp(c,0.,1.);
  return mix(12.92*c,1.055*pow(max(c,vec3(1e-6)),vec3(1./2.4))-.055,step(.0031308,c));
}
vec3 dec(vec3 c){ return mix(c/12.92,pow((max(c,vec3(0.))+.055)/1.055,vec3(2.4)),step(.04045,c)); }
vec3 lin2lab(vec3 c){
  vec3 k=pow(max(vec3(dot(c,vec3(.4122214708,.5363325363,.0514459929)),dot(c,vec3(.2119034982,.6806995451,.1073969566)),dot(c,vec3(.0883024619,.2817188376,.6299787005))),vec3(0.)),vec3(1./3.));
  return vec3(dot(k,vec3(.2104542553,.793617785,-.0040720468)),dot(k,vec3(1.9779984951,-2.428592205,.4505937099)),dot(k,vec3(.0259040371,.7827717662,-.808675766)));
}
float luma(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
vec2 turn(vec2 x,float a){ float c=cos(a), n=sin(a); return vec2(c*x.x+n*x.y,-n*x.x+c*x.y); }
vec3 ramp(float t){
  t=clamp(t,0.,1.); if(CY!=0.){ t=mod(t+2.*CY,2.); t=t>1.?2.-t:t; }
  if(uSteps>1.5){ float x=t*uSteps, i=min(floor(x),uSteps-1.); t=(i+(i<uSteps-1.5?smoothstep(1.-uStepE,1.,x-i):0.))/(uSteps-1.); }
  return texture(uRamp,vec2(t*(1023./1024.)+.5/1024.,.5)).rgb;
}

// ripetizione: specchio, oppure dente di sega con stacco netto da un lato e morbido dall'altro
vec3 rampRep(float t,float w){
  if(uRep<=1.0001 && uMirror==0) return ramp(t);
  float x=t*uRep-AN.z*(uMirror==1?2.:1.);
  if(uMirror==1){ x=mod(x,2.); return ramp(x>1.?2.-x:x); }
  float f=fract(x), e=max(uSeam*.5,w*1.5);
  return mix(ramp(f),ramp(0.),smoothstep(1.-e,1.,f));
}

float silkT(vec2 q){
  float s=float(uSeed)*.37;
  for(int i=1;i<6;i++){
    float k=float(i);
    q.x+=uFold/k*cos(k*1.35*q.y+s+k*1.7+osc(k*.19)*.8);
    q.y+=uFold/k*cos(k*1.15*q.x+s*1.3+k*2.3+osc(k*.31+.4)*.8);
  }
  return .5+.5*sin(q.x+q.y*.6);
}

vec2 worley(vec2 p,int s){
  vec2 i=floor(p), f=p-i; ivec2 c=ivec2(i); float a=9., b=9.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 g=vec2(float(x),float(y)); vec2 r=g+h3(c+ivec2(x,y),s).xy-f; float d=dot(r,r);
    if(d<a){ b=a; a=d; } else if(d<b) b=d;
  }
  return sqrt(vec2(a,b));
}
/* ---- nastri: fogli sovrapposti, cresta netta davanti e sfumatura dietro ---- */
vec3 ribbons(vec2 q,float L){
  float s=q.x/L, l=q.y/L, n=uK.x, wv=uK.y, w=uPx/uU/L*1.2;
  float e0=max(w,(1.-uK.z)*.55/n);
  vec3 c=ramp(0.);
  for(int i=0;i<14;i++){
    float k=float(i); if(k>=n) break;
    float pos=(k+.3)/n+wv*(gn(vec2(l*.75+k*.23,k*.31+4.),uSeed+61)*.62+gn(vec2(l*1.7-k*.41,k*.77+9.),uSeed+67)*.2);
    float d=s-pos, a=max(d,0.)*n;
    float t=(k+.55+1.9*exp(-a*.9))/(n+.6);
    vec3 r=ramp(t); r.x-=uK.w*.16*(1.-exp(-a*1.5));
    c.x*=1.-uK.w*.55*exp(min(d,0.)*n*2.6)*step(d,e0);
    c=mix(c,r,smoothstep(-e0*.5,e0*.5,d));
  }
  return c;
}
/* ---- sfera: A centro, B raggio e verso della luce ---- */
vec3 orb(vec2 q,float L){
  vec2 m=q/L; float r=length(m), w=uPx/uU/L*1.2; vec2 dr=m/max(r,1e-4);
  float side=dr.x*.5+.5, z=sqrt(max(1.-r*r,0.)), el=uK.x*1.5708;
  vec3 n=vec3(m,z), lg=vec3(cos(el),0.,sin(el));
  float df=dot(n,lg);
  if(uK.w>0.){ vec2 k=m/(1.+z)*3.2; k+=vec2(gn(k*1.3,uSeed+71),gn(k*1.3+7.,uSeed+72))*.9; df+=uK.w*(gn(k*1.6,uSeed+73)*.55+gn(k*4.3,uSeed+74)*.28+gn(k*11.,uSeed+75)*.13)*(.35+max(df,0.)); }
  float body=smoothstep(-uK.y,1.02,df); body=mix(body,body*body,.35);
  float rim=pow(1.-z,3.)*side*side*uK.z;
  float atm=uK.z*exp(-max(r-1.,0.)*mix(26.,3.2,uK.z))*pow(side,mix(3.,1.2,max(uK.x,0.)))*.85;
  return ramp(mix(clamp(body+rim*.9,0.,1.),atm,smoothstep(1.-w,1.+w,r)));
}
/* ---- alone: anello di luce con vuoto al centro e raggi ---- */
vec3 halo(vec2 q,float L){
  float r=length(q)/L; vec2 d=q/max(length(q),1e-4);
  float f=uK.z, st=gn(d*f,uSeed+81)*.55+gn(d*f*2.7+3.,uSeed+82)*.34+gn(d*f*7.9+5.,uSeed+83)*.24+gn(d*f*19.+1.,uSeed+84)*.12;
  float x=r*(1.+st*uK.y*(.05+.6*smoothstep(.85,1.7,r)));
  float in_=mix(1.,smoothstep(uK.x*.72,1.,x),min(uK.x*8.,1.));
  float g=x<1.?in_:exp(-(x-1.)*(x-1.)/(uK2.x*uK2.x))*mix(1.,exp(-(x-1.)*.9),.5);
  g*=1.+st*uK.y*(.45+.5*smoothstep(.8,1.2,r));
  g*=mix(1.,pow(d.x*.5+.5,1.6)*1.1,uK.w);
  return ramp(1.-clamp(g,0.,1.));
}
/* ---- liquido: superficie morbida che riflette la rampa come un ambiente ---- */
float liqH(vec2 k){
  int s=uSeed+90;
  k+=vec2(gn(k*.42,s),gn(k*.42+5.2,s+1))*1.5;
  k+=vec2(gn(k*.6+1.7,s+2),gn(k*.6+8.3,s+3))*.7;
  return gn(k*.5,s+4)*1.25+.1*gn(k*1.05+3.,s+5);
}
vec3 liquid(vec2 q,float L){
  q*=3.4/L; float e=.012, h=liqH(q);
  vec2 g=vec2(liqH(q+vec2(e,0.))-h,liqH(q+vec2(0.,e))-h)/e;
  vec3 n=normalize(vec3(-g*uK.y,1.));
  float env=n.y*.42+n.x*.2+h*.42;
  float t=.5+.5*sin(6.2831853*(env*uK.x+.12+AN.z)); t=mix(t,smoothstep(.12,.9,t),.7);
  vec3 c=ramp(t);
  float sp=pow(max(dot(n,normalize(vec3(-.42,-.62,.66))),0.),42.), fr=pow(1.-n.z,2.5);
  c.x+=uK.z*(sp*.55+fr*.1); c.yz*=1.-uK.z*sp*.7;
  return c;
}
/* ---- filamenti: rete di luce, come caustiche ---- */
vec3 web(vec2 q,float L){
  q*=2.6/L; float v=0., a=1.;
  for(int i=0;i<3;i++){
    float k=float(i); vec2 x=q*(1.+k*.85)+k*7.3;
    x+=vec2(gn(x*.8,uSeed+101+i),gn(x*.8+4.1,uSeed+111+i))*uK.x*1.5; x+=vec2(gn(x*2.1,uSeed+121+i),gn(x*2.1+9.,uSeed+131+i))*uK.x*.34;
    vec2 w=worley(x,uSeed+141+i); float d=w.y-w.x;
    float g=uK.y*.34+.012; v+=a*(g/(d+g))*exp(-d*(3.4-uK.y*2.2)); a*=uK.z;
  }
  v*=.62+.75*gn(q*.55+2.,uSeed+151);
  return ramp(clamp(v*1.05,0.,1.));
}
/* ---- isole: quote di un rilievo, con curve di livello ---- */
float isoH(vec2 q){ vec2 k=q+vec2(gn(q*.7,uSeed+161),gn(q*.7+3.3,uSeed+162))*uK.z*1.6; return gn(k*.85,uSeed+163)*.78+gn(k*1.75+2.,uSeed+164)*.2*uK.z; }
vec3 isles(vec2 q,float L){
  float s=2.6/L, h=.5+isoH(q*s)*uK.x+(q.x/L-.5)*uK.y; vec3 c=ramp(h);
  if(uK.w>0.){
    float e=.01, N=uSteps>1.5?uSteps:14.; vec2 g=vec2(isoH(q*s+vec2(e,0.))-isoH(q*s),isoH(q*s+vec2(0.,e))-isoH(q*s))/e*uK.x*s+vec2(uK.y/L,0.);
    float px=1./${REF}., d=abs(fract(h*N+.5)-.5)/max(length(g)*N,1e-3)/px, a=max(TXPX*.7,.5);
    float m=(1.-smoothstep(.55,.55+a,d))*uK.w; c.x+=m*(c.x>.6?-.42:.4);
  }
  return c;
}
/* ---- barre: la stessa sfumatura, sfalsata colonna per colonna ---- */
vec3 bars(vec2 q,float L,vec2 u){
  float ext=abs(u.y)*uExt.x+abs(u.x)*uExt.y, x=q.y/ext*uK.x, i=floor(x), f=x-i, z=(i+.5)/uK.x*2.;
  int k=int(uK2.x); float o;
  if(k==0) o=z*z; else if(k==1) o=.5+.5*sin(z*4.4+float(uSeed)); else if(k==2) o=h3(ivec2(int(i),3),uSeed+171).x; else o=z*.5+.5;
  o+=osc(k==2?o:z*.23+.1)*.14;
  float t=q.x/L+o*uK.y+uK.z*(f-.5)*.16;
  vec3 c=ramp(t); c.x+=uK.z*((.5-f)*.12-.05*smoothstep(.75,1.,f)); 
  float w=uPx/uU/ext*uK.x; if(uK.w>0.){ float g=uK.w*.5; c=mix(c,ramp(1.),smoothstep(.5-g-w,.5-g+w,abs(f-.5))); }
  return c;
}
/* ---- mesh: griglia di nodi colorati. Si inverte lo spostamento dei nodi, poi si interpola il colore ---- */
vec2 node(ivec2 c){ int k=c.y*uGrid.x+c.x; vec4 v=vP[k/2]; return (k%2==0)?v.xy:v.zw; }
vec2 meshD(vec2 g,vec2 G){
  g=clamp(g,vec2(0.),G); vec2 i=min(floor(g),G-1.), f=g-i; f=f*f*(3.-2.*f); ivec2 c=ivec2(i);
  vec2 a=node(c)-(i/G-.5)*uExt, b=node(c+ivec2(1,0))-((i+vec2(1,0))/G-.5)*uExt;
  vec2 d=node(c+ivec2(0,1))-((i+vec2(0,1))/G-.5)*uExt, e=node(c+ivec2(1,1))-((i+vec2(1,1))/G-.5)*uExt;
  return mix(mix(a,b,f.x),mix(d,e,f.x),f.y);
}
vec4 hw(float f,float t){ float a=f*f, b=a*f, h1=3.*a-2.*b, m0=b-2.*a+f, m1=b-a; return vec4(-t*m0,1.-h1-t*m1,h1+t*m0,t*m1); }
vec3 meshC(vec2 p){
  vec2 G=vec2(uGrid-1), g=(p/uExt+.5)*G;
  for(int k=0;k<7;k++) g=mix(g,((p-meshD(g,G))/uExt+.5)*G,.75);
  g=clamp(g,vec2(0.),G); vec2 i=min(floor(g),G-1.), f=g-i; ivec2 c=ivec2(i); vec4 wx=hw(f.x,uK.x), wy=hw(f.y,uK.x); vec3 o=vec3(0.);
  for(int y=0;y<4;y++) for(int x=0;x<4;x++){ ivec2 n=clamp(c+ivec2(x-1,y-1),ivec2(0),uGrid-1); o+=uCol[n.y*uGrid.x+n.x].rgb*wx[x]*wy[y]; }
  return o;
}

float tw(float h){ return uAn.y>0.?1.-abs(2.*fract(h*.5+uAn.x)-1.):h; }   // scintillio in ciclo
/* ---- nuvole: A è il cielo profondo, B l'orizzonte ---- */
vec3 cloud(vec2 q,float L){
  vec2 k=q/L; int s=uSeed+700; vec2 x=vec2(k.y*(1.-uK.w*.6),k.x*(1.+uK.w*1.5))*uK2.x;
  vec2 o=vec2(gn(x*.55,s),gn(x*.55+3.1,s+1)); x+=o*.8;
  float n=gn(x*.85,s+2)*1.05+o.y*.25, a=.3, f=1.8, b=0.;
  for(int i=0;i<5;i++){ b+=a*(.36-abs(gn(x*f+o*(.5+float(i)*.4),s+3+i))*1.5); a*=mix(.36,.6,uK.z); f*=2.07; }
  float th=mix(.5,-.5,uK.x), m=n+b*.95-th, d=smoothstep(0.,mix(.75,.1,uK.y),m);
  float li=clamp(.3+m*.62+b*1.1,0.,1.);
  return mix(ramp(mix(0.,.46,smoothstep(-.15,1.1,k.x))),ramp(mix(.5,1.,li)),d*mix(.86,1.,li));
}
/* ---- aurora: tende di luce, orlo vivo in basso e raggi che salgono ---- */
vec3 aur(vec2 q,float L){
  float s=q.x/L, l=q.y/L, v=0.; int sd=uSeed+720;
  for(int i=0;i<6;i++){
    float k=float(i); if(k>=uK.w) break;
    float b=k*.2+(gn(vec2(l*.85+k*3.7,k*1.3+.5),sd+i)*.95+gn(vec2(l*2.3-k*2.,k*2.1+4.5),sd+10+i)*.26)*uK.x, h=s-b;
    float x=l+gn(vec2(l*1.6+k*5.,.7),sd+20+i)*uK.x*.6;
    float r=.62+gn(vec2(x*3.3,h*.25+k),sd+30+i)*1.2+(gn(vec2(x*13.,h*.2),sd+40+i)*.75+gn(vec2(x*37.,h*.12),sd+50+i)*.5)*uK.y;
    float I=smoothstep(-.03,.075,h)*exp(-max(h,0.)*mix(6.,1.2,uK.z))+.16*exp(-abs(h)*5.);
    v+=I*clamp(r,.06,1.7)*(1.-k*.13);
  }
  return ramp(1.-exp(-v*1.55));
}
/* ---- acquerello: velature trasparenti, bordi asciutti e fioriture ---- */
vec3 wash(vec2 q,float L){
  vec2 x=q/L*1.7; int sd=uSeed+760; vec3 pa=ramp(1.), c=vec3(mix(pa.x,.975,.75),pa.yz*.4); float N=uK2.x, wet=0.;
  for(int i=0;i<7;i++){
    float k=float(i); if(k>=N) break; int z=sd+i*13;
    vec2 y=x*(.8+.09*k)+k*7.31; y+=vec2(gn(y*.8,z),gn(y*.8+4.3,z+1))*1.15; y+=vec2(gn(y*2.9,z+2),gn(y*2.9+7.,z+3))*.24; y+=vec2(gn(y*9.,z+4),gn(y*9.+5.,z+5))*.055;
    float d=gn(y*.62,z+6)+gn(y*1.7+2.,z+7)*.2-mix(.42,-.5,uK.x);
    float a=smoothstep(0.,mix(.02,.5,uK2.y),d), e=exp(-d*d/.0011)*step(0.,d)*(1.-uK2.y*.6);
    vec2 w=worley(y*.72+3.,z+8); float r=w.x+gn(y*3.4,z+9)*.2, bl=smoothstep(.46,.12,r), rg=exp(-(r-.47)*(r-.47)/.0018);
    float dn=clamp((.5+gn(y*.75+9.,z+10)*.85-bl*uK.z*.42+rg*uK.z*.32)*uK.w*1.35+e*uK.y*.75,0.,1.15);
    vec3 g=ramp((k+.35)/N*.86), m=mix(c,g,a*dn); m.x=min(m.x,c.x); c=m; wet=max(wet,a*dn);
  }
  c.x-=uK2.z*wet*max(gn(q*${REF}./2.6,sd+99)*.6+gn(q*${REF}./7.,sd+98)*.6,-.12)*.3;
  return c;
}
/* ---- forme: sagome in serie, piene, con il bordo acceso o velate ---- */
float shp(vec2 m,int k){
  if(k==0) return length(m)-1.;
  if(k==1){ vec2 d=abs(m)-.6; return length(max(d,0.))+min(max(d.x,d.y),0.)-.24; }
  if(k==2) return length(vec2(max(abs(m.x)-.62,0.),m.y))-.4;
  float r=length(m), a=atan(m.y,m.x), n=uK2.w;
  if(k==3) return (r-(.75+.23*cos(a*n)))*.72;
  if(k==4){ float t=abs(fract(a*n/TAU)-.5)*2.; return (r-mix(.52,1.,t*t*.45+t*.55))*.62; }
  if(k==5) return abs(r-.74)-.25;
  if(k==6){ vec2 p=abs(m); return ((p.x-1.)*.5>p.y)?length(p-vec2(1.,0.)):length(p-vec2(0.,-.75))-1.25; }
  if(k==7) return max(r-1.,.84-length(m+vec2(.42,0.)));
  if(k==8) return (r-(.82+gn(m/max(r,1e-4)*1.15+4.,uSeed+801)*.55))*.85;
  vec2 p=vec2(abs(m.y),.82-m.x)*.72; p=vec2(p.x,1.12-p.y-.02);   // cuore
  return ((p.x+p.y>1.)?sqrt(dot(p-vec2(.25,.75),p-vec2(.25,.75)))-.35355:sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)),dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y))/.72;
}
vec3 forms(vec2 q,float L){
  int kd=int(uK.x), st=int(uK.y); float N=uK.z, w=uPx/uU/L*1.2, sf=max(w,uK3.x*uK3.x*.7), v=0.; vec3 c=ramp(0.);
  for(int j=0;j<9;j++){
    if(float(j)>=N) break; float k=uK2.y<.999?float(j):N-1.-float(j);   // le più piccole stanno davanti
    float z=pow(uK2.y,k); vec2 m0=(q/L-vec2(uK.w*k,0.))/z, m=turn(m0,uK2.x*k+osc(k*.17)*.12); float d=shp(m,kd)*z, a=smoothstep(sf,-sf,d), lx=dot(m0,vec2(1.,0.))/max(length(m0),1e-3);
    if(st==0){ c.x*=1.-uK2.z*.6*exp(-max(d,0.)*7.); c=mix(c,ramp(clamp(.56+.46*m0.x+gn(m0*.8+k,uSeed+805)*.25,.06,1.)),a); }
    else if(st==1){ float g=exp(min(d,0.)/(.03+uK2.z*.55))*mix(.16,1.,pow(.5+.5*lx,1.4)); c=mix(c,ramp(g),a); }
    else v+=a*(.16+.62*exp(min(d,0.)/(.05+uK2.z*.6)))*3.2/(N+1.5);
  }
  return st==2?ramp(1.-exp(-v*1.25)):c;
}
/* ---- tubi: linee spesse e tondeggianti ---- */
vec3 tubes(vec2 q,float L){
  vec2 m=q/L; int kd=int(uK.x); float N=uK.y, am=uK.w, w=uPx/uU/L*1.2; vec3 c=ramp(0.);
  int n=(kd==0||kd==3)?int(N):1;
  for(int j=0;j<14;j++){
    if(j>=n) break; float k=float(j), r, d, sn, t;
    if(kd==0){ float sp=1.9/N, f=2.4, ph=m.x*f+k*uK2.x*.9+float(uSeed)*.7+TAU*AN.z+osc(k*.13)*.35; r=sp*uK.z*.95; sn=m.y-(k+.5-N*.5)*sp-am*.75*sin(ph); sn/=sqrt(1.+pow(am*.75*f*cos(ph),2.)); d=abs(sn); t=m.x*.36+.5+(k/N-.5)*uK2.x; }
    else if(kd==1){
      float h=2./N, W=.25+am*1.3, Y=(m.y*.5+.5)*N, X=(abs(m.x)-W)/h, i=clamp(floor(Y),0.,N-1.); r=h*uK.z*.56;
      float sd=m.x>0.?0.:1., o=2.*floor((Y-1.-sd)*.5+.5)+sd; bool ok=o>=0.&&o<=N-2.;
      float e=length(vec2(max(X,0.),Y-i-.5)); bool cap=(i<.5&&m.x<0.)||(i>N-1.5&&(mod(N,2.)>.5?m.x>0.:m.x<0.));
      float rd=length(vec2(X,Y-o-1.))-.5; d=9.; sn=9.;
      if(X<=0.||cap){ d=e; sn=Y-i-.5; } if(X>0.&&ok&&abs(rd)<d){ d=abs(rd); sn=rd*(Y-o-1.)/(rd+.5); }
      d*=h; sn*=h; float dr=mod(i,2.)<.5?1.:-1.; t=(X>0.&&ok&&!cap)?(o+1.)/N:(i+.5+dr*clamp(m.x/W,-1.,1.)*.5)/N;
    } else if(kd==2){ float R=length(m), pt=(.55+am)/N, a=fract(atan(m.y,m.x)/TAU-AN.z), i=clamp(floor(R/pt-a+.5),0.,N-1.); r=pt*uK.z*.52; sn=R-(i+a)*pt; d=abs(sn); t=(i+a)/N; }
    else { float sp=am*.55; r=.02+uK.z*.2; vec2 o=vec2((k-(N-1.)*.5)*sp,0.); sn=length(m-o)-.8; d=abs(sn); float an=atan(m.y,m.x-o.x)/TAU+.5; t=mix(k/max(N-1.,1.),abs(fract(an+k*.11)*2.-1.),1.-uK2.x*.7); }
    t=clamp(t,0.,1.); vec3 g=ramp(mix(.12,1.,t)); float e=clamp(sn/r,-1.,1.), z=sqrt(max(1.-d*d/(r*r),0.));
    g.x+=uK2.y*((z-.72)*.3-e*.13+pow(clamp(z*.86-e*.5,0.,1.),14.)*.3); 
    c.x*=1.-uK2.z*.6*exp(-max(d-r,0.)/(r*.55+.01)); c=mix(c,g,smoothstep(w,-w,d-r));
  }
  return c;
}
/* ---- acqua: A sull'orizzonte sotto il sole, B verso chi guarda ---- */
vec3 sea(vec2 q,float L){
  float s=q.x/L, l=q.y/L, v=0.; int sd=uSeed+840; float up=smoothstep(0.,-1.,s), S=clamp(s,0.,3.);
  float sun=exp(-(l*l*2.2+s*s*7.));
  float ts=mix(.84,.5,up)+sun*.2, z=1./(S+.07);
  vec2 g=vec2(l*z,z*1.5); float rp=gn(g*vec2(1.3,2.6),sd)*.6+gn(g*vec2(3.1,6.),sd+1)*.4, co=mix(1.,exp(-l*l/(.012+S*S*.09+S*.05)),uK.z);
  float tt=mix(.8,.02,pow(min(S,1.),.55))+rp*uK.w*.34+co*uK.z*.16;
  for(int i=0;i<4;i++){
    float k=float(i), f=uK.y*(1.+k*.8); vec2 a=g*vec2(f,f*1.5)+k*17.3, c=floor(a), r=a-c-.5; vec3 h=h3(ivec2(c),sd+10+i);
    r-=(h.yz-.5)*.5; float b=smoothstep(1.-uK.x*(.3+.7*co),1.02,tw(h.x)+rp*.35);
    v+=b*exp(-dot(r,r)*mix(34.,13.,h.y))*(1.1-k*.16);
  }
  float e=max(uPx/uU/L*1.5,.012), wa=smoothstep(-e,e,s); vec3 c=ramp(mix(ts,tt,wa)), hi=ramp(1.); hi.x=max(hi.x,.97);
  return mix(c,hi,clamp(v*wa*smoothstep(0.,.05,s),0.,1.));
}
/* ---- paesaggio: quinte nella foschia ---- */
vec3 land(vec2 q,float L){
  float s=q.x/L, l=q.y/L, N=uK.x, w=uPx/uU/L*1.3, H=uK2.y; int kd=int(uK2.z), sd=uSeed+870;
  vec3 c=ramp(mix(1.,.62,smoothstep(H+.1,-.15,s)));
  if(uK2.x>0.){ vec2 o=vec2(s-H*.5,l-.34+osc(.2)*.02); float r=length(o); vec3 g=ramp(1.); g.x=min(1.,g.x+.05); c=mix(c,g,uK2.x*(smoothstep(.1+w,.1-w,r)*.95+exp(-r*5.)*.35*step(.1,r))); }
  for(int i=0;i<9;i++){
    float k=float(i); if(k>=N) break; float f=N>1.5?k/(N-1.):1., x=l*mix(2.3,1.2,f)+k*9.73+2., n=0., a=.62, fr=1.;
    if(kd==2){ // città
      float M=mix(12.,5.5,f), X=l*M+k*31.7;
      for(int j=0;j<2;j++){ float I=floor(X), F=X-I, lc=((j==0?I+.5:(I-4.8)/1.63)-k*31.7)/M; vec3 h=h3(ivec2(int(I),i*2+j),sd); // lc: centro del palazzo, così i tetti restano piani
        float g=step(.04+h.y*.22,F)*step(F,.97-h.z*.22); n=max(n,g*(.12+h.x*h.x*(.9-.25*float(j))+gn(vec2(lc*1.1+k*3.,k),sd+5)*.45)+step(.86,h.y)*step(abs(F-.52),.012)*(.3+h.x*h.x*1.1)); X=X*1.63+5.3; }
      n=n*1.15-.25;
    } else if(kd==1) n=gn(vec2(x*.75,k*3.3),sd)*.9+gn(vec2(x*1.9,k*2.1),sd+1)*.18;
    else for(int j=0;j<6;j++){ float g=gn(vec2(x*fr,k*3.3+float(j)*1.7),sd+j); n+=a*mix(g,.34-abs(g)*1.35,uK.z*(j<3?1.:.6)); a*=.43; fr*=2.07; }
    float top=mix(H,1.,(k+.4)/N)-n*uK.y*(kd==2?.42:.78)*mix(1.05,.9,f), d=s-top;
    vec3 g=ramp(mix(.74,0.,f)); g=mix(g,ramp(mix(.95,.34,f)),uK.w*(.25+.75*smoothstep(0.,.75/N+.08,d))*(1.-f*.45));
    c=mix(c,g,smoothstep(-w,w,d));
  }
  return c;
}

/* ---- marmo: carta marmorizzata, colori stesi sull'acqua e pettinati attorno ad A ---- */
vec3 marble(vec2 q,float L){
  int sd=uSeed+900; vec2 m=q/L; float r=length(m); m=turn(m,uK.y*5.*log(r+.3));
  vec2 x=m*uK.x+3.7; x+=vec2(gn(x*.45,sd),gn(x*.45+5.2,sd+1))*2.1*uK.z; x+=vec2(gn(x*1.1,sd+2),gn(x*1.1+3.1,sd+3))*.95*uK.z; x+=vec2(gn(x*3.3,sd+4),gn(x*3.3+7.,sd+5))*.2*uK.z;
  float b=(gn(x*.62,sd+6)*1.2+gn(x*1.7+2.,sd+7)*.34+gn(x*6.1,sd+8)*.05)*uK.w+40., i=floor(b), f=b-i, w=clamp(fwidth(b)*1.1,1e-3,1.);
  vec3 h=h3(ivec2(int(i),7),sd+9), h1=h3(ivec2(int(i)+1,7),sd+9);
  vec3 c=mix(ramp(h.x),ramp(h1.x),smoothstep(1.-w,1.,f));
  float ve=min(f,1.-f)/max(w,.02); c=mix(c,ramp(h.y>.5?1.:0.),uK2.w*step(.35,h.z)*(1.-smoothstep(.0,1.2+uK2.w*1.5,ve)));
  if(uK2.x>0.){ vec2 y=x*2.6; ivec2 k=ivec2(floor(y)); for(int j=-1;j<=1;j++) for(int l=-1;l<=1;l++){ ivec2 n=k+ivec2(l,j); vec3 g=h3(n,sd+20); if(g.z>uK2.x*.75) continue; float R=.05+.3*g.z/max(uK2.x,.01)*g.x; float d=length(y-vec2(n)-g.xy)-R, e=max(fwidth(d),1e-3); c=mix(c,ramp(fract(g.x*7.3)),1.-smoothstep(-e,e,d)); } }
  if(uK2.y>0.){ float R=uK2.y, e=uPx/uU/L*1.5, d=r-R; vec3 hl=ramp(1.); hl.x=max(hl.x,.97); hl.yz*=.6; c=mix(c,hl,uK2.z*exp(-max(d,0.)/(R*.13+.01))*.95); vec3 k=ramp(0.); k=vec3(min(k.x*.2,.07),k.yz*.15); c=mix(k,mix(c,hl*vec3(.85,1.,1.),uK2.z*smoothstep(-.06*R,0.,d)*step(d,0.)),smoothstep(-e-R*.05,e,d)); }
  return c;
}
/* ---- cellule: tessuto vegetale, membrane chiare e gruppi di colore ---- */
vec3 tissue(vec2 q,float L){
  int sd=uSeed+930; vec2 x=q/L*uK.x; x+=vec2(gn(x*.33,sd),gn(x*.33+4.,sd+1))*uK.w*2.7; x+=vec2(gn(x*2.4,sd+3),gn(x*2.4+9.,sd+4))*.07;
  vec2 i=floor(x), f=x-i, mg=vec2(0.), mr=vec2(0.); float d1=99.;
  for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec2 g=vec2(float(z),float(y)); vec3 h=h3(ivec2(i+g),sd+2); vec2 r=g+vec2(.5+.5*mod(i.y+g.y,2.)-.25,.5)+(h.xy-.5)*uK.z+vec2(osc(h.z),osc(h.y+.3))*.07-f; float d=dot(r,r); if(d<d1){ d1=d; mr=r; mg=g; } }
  float md=9.; for(int y=-2;y<=2;y++) for(int z=-2;z<=2;z++){ vec2 g=mg+vec2(float(z),float(y)); vec3 h=h3(ivec2(i+g),sd+2); vec2 r=g+vec2(.5+.5*mod(i.y+g.y,2.)-.25,.5)+(h.xy-.5)*uK.z+vec2(osc(h.z),osc(h.y+.3))*.07-f; if(dot(mr-r,mr-r)>1e-5) md=min(md,dot(.5*(mr+r),normalize(r-mr))); }
  vec2 id=i+mg; vec3 h=h3(ivec2(id),sd+5);
  float gr=smoothstep(-.35,.35,gn(id*.19+2.,sd+6)+gn(id*.41,sd+7)*.4), t=mix(.42,gr,uK2.y)+(h.x-.5)*uK2.x;
  vec3 c=ramp(clamp(t,0.,1.)*.84); float gra=gn(q*${REF}./3.1,sd+8)*.6+gn(q*${REF}./9.,sd+9)*.5;
  c.x+=uK2.z*(smoothstep(0.,.34,md)*.16-.1+gra*.09+(h.y-.5)*.08);
  float e=uPx/uU/L*uK.x*1.2, w=uK.y*(.75+.5*gn(x*1.7,sd+10)); return mix(c,ramp(1.),(1.-smoothstep(w-e,w+e+.012,md))*min(1.,uK.y*60.));
}
/* ---- cosmo: nebulosa attorno ad A e stelle a strati ---- */
vec3 cosmos(vec2 q,float L){
  int sd=uSeed+960; vec2 m=q/L, k=m*1.5; k+=vec2(gn(k*.7,sd),gn(k*.7+3.,sd+1))*.95; float n=0., a=.6, f=1., du=0.;
  for(int j=0;j<6;j++){ float g=gn(k*f+float(j)*3.1,sd+2+j); n+=a*g; du+=a*(.32-abs(g)); a*=mix(.38,.58,uK2.x); f*=2.08; }
  float en=exp(-dot(m,m)*1.05), nb=clamp((en*1.05+n*.9*(.35+en)-.12)*uK.y*1.35,0.,1.); nb*=1.-uK.w*smoothstep(-.05,.42,du)*.9;
  vec3 c=ramp(nb*.86); float v=0.; vec2 X=q*${REF}.;
  for(int j=0;j<4;j++){
    float S=j==0?92.:j==1?47.:j==2?25.:14.; vec2 y=X/S+float(j)*7.7, i=floor(y); 
    for(int o=0;o<=1;o++) for(int l=0;l<=1;l++){ vec2 g=i+vec2(float(l),float(o))-step(fract(y),vec2(.5)); vec3 h=h3(ivec2(g),sd+30+j), h2=h3(ivec2(g),sd+40+j);
      if(h.z>uK.x*(.22+.75*en+.25*n)) continue; float R=(.38+(j==0?2.4*h2.x*h2.x*h2.x:j==1?.9*h2.x*h2.x:.35*h2.x))*uK.z, rr=max(R,TXPX*.62), d=length(y-g-.18-h.xy*.64)*S;
      v+=(exp(-d*d/(rr*rr))*R*R/(rr*rr)*1.3+(j<2?.2*exp(-d/(rr*2.6)):0.))*mix(.5,1.35,tw(h2.y)); }
  }
  vec3 hi=ramp(1.); hi.x=max(hi.x,.93); return mix(c,hi,clamp(v,0.,1.));
}
/* ---- rilievo: terreno eroso illuminato di taglio, la luce va da A verso B ---- */
vec3 gnd(vec2 p,int s){
  vec2 i=floor(p), f=p-i, u=f*f*f*(f*(f*6.-15.)+10.), du=30.*f*f*(f*(f-2.)+1.); ivec2 c=ivec2(i);
  vec3 h0=h3(c,s),h1=h3(c+ivec2(1,0),s),h2=h3(c+ivec2(0,1),s),h4=h3(c+ivec2(1,1),s); vec2 a=h0.xy*2.-1.,b=h1.xy*2.-1.,d=h2.xy*2.-1.,e=h4.xy*2.-1.;
  if(AN.y>0.){ a=turn(a,-osc(h0.z)); b=turn(b,-osc(h1.z)); d=turn(d,-osc(h2.z)); e=turn(e,-osc(h4.z)); }
  float A=dot(a,f),B=dot(b,f-vec2(1,0)),C=dot(d,f-vec2(0,1)),E=dot(e,f-vec2(1,1));
  return vec3(A+u.x*(B-A)+u.y*(C-A)+u.x*u.y*(A-B-C+E), a+u.x*(b-a)+u.y*(d-a)+u.x*u.y*(a-b-d+e)+du*(u.yx*(A-B-C+E)+vec2(B,C)-A))*1.5;
}
float terr(vec2 p){ float a=0., b=1.; vec2 d=vec2(0.); int s=uSeed+980; for(int i=0;i<8;i++){ vec3 n=gnd(p,s+i); d+=n.yz*uK.w; a+=b*(.3-abs(n.x)*.9+n.x*.35)/(1.+dot(d,d)); b*=mix(.36,.56,uK.z); p=vec2(.8*p.x-.6*p.y,.6*p.x+.8*p.y)*2.03+1.7; } return a; }
vec3 relief(vec2 q,float L){
  vec2 x=q/L*uK.x+5.3; x+=vec2(gn(x*.4,uSeed+990),gn(x*.4+3.,uSeed+991))*.5; float e=max(uPx/uU/L*uK.x,.0022), h=terr(x), g=(terr(x+vec2(e,e*.35))-h)/e;
  float sh=g*uK.y; sh=sh/(1.+abs(sh)*.7); return ramp(clamp(.62+sh*.55+(h-.25)*uK2.x*.9,0.,1.));
}
/* ---- campo: un reticolo di linee piegato verso A ---- */
vec3 lattice(vec2 q,float L){
  vec2 m=q/L; float r=max(length(m),1e-4), px=uPx/uU/L, N=uK.y, cu=uK.z, v=0., s=float(uSeed)*.13; int kd=int(uK.x); vec2 g, e;
  if(kd==1){ float a=atan(m.y,m.x)/TAU, l=log(r); g=vec2(l*N*.42-AN.z,a*N+cu*l*N*.32); e=vec2(N*.42,length(vec2(N/TAU,cu*N*.32)))/r*px; }
  else if(kd==2){ g=vec2(m.y*N+cu*(gn(vec2(m.x*.9+s,m.y*.5),uSeed+996)*N*.42+gn(vec2(m.x*2.3+s,m.y*1.4),uSeed+997)*N*.16),.5); e=vec2(max(fwidth(g.x),1e-5),1.); }
  else { vec2 x=m*(1.+cu*1.5/(r*r*2.2+.16)); x+=vec2(gn(m*.7+s,uSeed+998),gn(m*.7+s+4.,uSeed+999))*cu*.3; g=x*N*.5+AN.z; e=max(fwidth(g),vec2(1e-5)); }
  vec2 d=abs(fract(g+.5)-.5)/e*TXPX, a=1.-smoothstep(vec2(uK.w-TXPX*.6),vec2(uK.w+TXPX*.6),d); a*=min(vec2(1.),.45/max(e,vec2(1e-4))); if(kd==2) a.y=0.;
  v=max(a.x,a.y)*mix(1.,exp(-r*r*.55),uK2.y)*(.86+.3*gn(q*${REF}./23.,uSeed+994));
  vec3 c=ramp(.64*uK2.x*exp(-r*1.15)+.1*uK2.x*gn(m*1.3,uSeed+995)); return mix(c,ramp(1.),clamp(v,0.,1.));
}
/* ---- conchiglia: nautilo ai raggi X. A è il centro, B la bocca ---- */
vec3 shell(vec2 q,float L){
  vec2 m=q/L; m+=vec2(gn(m*2.,uSeed+1001),gn(m*2.+5.,uSeed+1002))*.02; float r=max(length(m),1e-4), a=atan(m.y,m.x)/TAU; a-=floor(a);
  float lg=log(mix(1.9,4.4,uK.y)), u=log(r)/lg, T=a+ceil(u-a), v=T-u, px=uPx/uU/L*1.4, bow=sin(3.14159*sqrt(v)), wl=v*lg*r, wi=(1.-v)*lg*r;
  float ph=T*uK.x-uK.z*bow*uK.x*.12+AN.z, f=fract(ph), ds=min(f,1.-f)/uK.x*TAU*r, ins=smoothstep(px,-px,T-.02-uK.z*bow*.12)*smoothstep(0.,px*1.5,wl);
  float gr=gn(m*46.,uSeed+1003)*.5+gn(m*17.,uSeed+1004)*.5, w=r*.012+px*.7, fa=smoothstep(0.,.05,r);
  float D=.13+.09*gr+uK2.x*.42*pow(f,2.6)+.9*exp(-ds/w)*.75+.8*exp(-wl/(w*1.5))+.5*exp(-wi/(w*2.))+.16*exp(-wl/(r*.12));
  D*=mix(1.15,.8,smoothstep(.0,1.,r)); D=D*ins*fa+uK.w*1.9*exp(-r*r*46.)+uK.w*.75*exp(-r*6.5);
  return ramp(clamp((1.-exp(-D*1.6))*1.04+.035*exp(-max(r-.9,0.)*3.)*uK.w,0.,1.));
}

vec3 field(vec2 p){
  p=warp(p);
  if(uMode==0){
    vec3 acc=uBg.rgb*uBg.a; float sum=uBg.a+1e-5;
    for(int i=0;i<uN;i++){
      vec4 v=vP[i/2]; vec2 d=p-((i%2==0)?v.xy:v.zw);
      vec4 s=uShape[i];
      d=vec2(s.x*d.x+s.y*d.y,-s.y*d.x+s.x*d.y)*s.zw;
      float w=pow(dot(d,d)+.045,-uBlend);
      acc+=uCol[i].rgb*w; sum+=w;
    }
    return acc/sum;
  }
  if(uMode==13) return meshC(p);
  vec2 ab=vAB.zw-vAB.xy, d=p-vAB.xy; float L=max(length(ab),1e-4); vec2 u=ab/L;
  vec2 q=vec2(dot(d,u),dot(d,vec2(-u.y,u.x)));
  float w=uPx/uU*uRep/L;
  if(uMode==1) return rampRep((q.x+uBow*q.y*q.y/L)/L,w);
  if(uMode==2){
    vec2 m=vec2(q.x,q.y/uRatio)/L; float r;
    if(uRShape==1){ vec2 k=abs(m); r=pow(pow(k.x,5.)+pow(k.y,5.),.2); }
    else if(uRShape==2){ vec2 k=abs(m); r=pow(pow(k.x,1.12)+pow(k.y,1.12),1./1.12); }
    else if(uRShape==3){ float a=atan(m.y,m.x), k=6.2831853/3.; a=mod(a+k*.5,k)-k*.5; r=length(m)*mix(1.,cos(a)*1.28,.78); r/=mix(1.,1.28,.78); }
    else if(uFocus>0.){ vec2 F=vec2(-uFocus,0.), d2=m-F; float b=dot(d2,F), a=1.-uFocus*uFocus; r=(b+sqrt(b*b+a*dot(d2,d2)))/a; }
    else r=length(m);
    return rampRep(r,w);
  }
  if(uMode==3){
    float a=fract(atan(q.y,q.x)/6.2831853+uTwist*log(max(length(q)/L,1e-3))+20.);
    float aw=uPx/uU*uRep/(6.2831853*max(length(q),1e-3));
    if(uMirror==1){ float x=fract(a*uRep-AN.z); return ramp(1.-abs(2.*x-1.)); }
    float f=fract(a*uRep-AN.z), e=max(uSeam*.5,aw*1.5);
    return mix(ramp(f),ramp(0.),smoothstep(1.-min(e,.5),1.,f));
  }
  if(uMode==4){
    q*=3./L;
    float t=silkT(q); vec3 c=ramp(t);
    if(uSheen>0.){
      float e=.03;
      vec2 g=vec2(silkT(q+vec2(e,0.))-t,silkT(q+vec2(0.,e))-t)/e;
      vec3 n=normalize(vec3(-g*1.1,1.));
      float sp=pow(max(dot(n,normalize(vec3(-.45,-.6,.72))),0.),14.);
      float df=dot(n,normalize(vec3(-.5,-.7,.6)));
      c.x+=uSheen*(sp*.42+(df-.62)*.3); c.yz*=1.-uSheen*sp*.45;
    }
    return c;
  }
  if(uMode==6) return ribbons(q,L);
  if(uMode==7) return orb(q,L);
  if(uMode==8) return halo(q,L);
  if(uMode==9) return liquid(q,L);
  if(uMode==10) return web(q,L);
  if(uMode==11) return isles(q,L);
  if(uMode==12) return bars(q,L,u);
  if(uMode==14) return cloud(q,L);
  if(uMode==15) return aur(q,L);
  if(uMode==16) return wash(q,L);
  if(uMode==17) return forms(q,L);
  if(uMode==18) return tubes(q,L);
  if(uMode==19) return sea(q,L);
  if(uMode==20) return land(q,L);
  if(uMode==21) return marble(q,L);
  if(uMode==22) return tissue(q,L);
  if(uMode==23) return cosmos(q,L);
  if(uMode==24) return relief(q,L);
  if(uMode==25) return lattice(q,L);
  if(uMode==26) return shell(q,L);
  // velo: fasci di luce che nascono in A e si spengono verso B; la convergenza li apre a ventaglio
  float al=q.x/L, ac=q.y/L*uVFreq/mix(1.,abs(al)*1.1+.06,uVConv);
  float n1=gn(vec2(ac,al*.35),uSeed+31), n2=gn(vec2(ac*2.3+4.,al*.5),uSeed+37), n3=gn(vec2(ac*6.1,al*.3+9.),uSeed+41);
  float soft=.5+n1*.75+n2*.3+n3*.1;
  float x=ac*1.3+n1*.9, f=fract(x), e=max(.05,w*1.5);        // bordo netto da un lato, coda morbida dall'altro
  float rid=pow(f,1.7)*(1.-smoothstep(1.-e,1.,f))*(.75+.6*n2)+.18*n3;
  float k=clamp(mix(soft,rid,uVSharp),0.,1.); k=k*k*(3.-2.*k);
  float env=1.-smoothstep(-.05,1.,al+n2*.18*uVAmp);
  return rampRep(1.-env*mix(1.,k,uVAmp),w);
}

// immagine di sfondo: passa dalle stesse coordinate del gradiente, quindi vetro, pixel e scie la toccano
vec4 photo(vec2 p){
  if(uImD.x>0.) p=mix(p,warp(p),uImD.x);
  vec2 d=p-uImA.xy; d=vec2(dot(d,uImA.zw),dot(d,vec2(-uImA.w,uImA.z))); vec2 t=d*uImB.xy+.5; vec4 c;
  if(uImB.z>0.){ c=vec4(0.); for(int i=0;i<24;i++){ float k=float(i)+.5, a=k*2.3999632; c+=textureLod(uImg,t+vec2(cos(a),sin(a))*sqrt(k/24.)*uImB.z*uImB.xy,uImB.w); } c/=24.; } else c=textureLod(uImg,t,uImB.w);
  if(uImCov==0){ vec2 e=min(t,1.-t)/abs(uImB.xy)/(uPx/uU)+1.; c.a*=clamp(min(e.x,e.y),0.,1.); }
  return c;
}
vec3 onPhoto(vec2 p,vec3 lab,vec3 g){
  vec4 im=photo(p); if(im.a<=0.) return g; vec3 a=enc(im.rgb); float l=luma(a);
  a=clamp((mix(vec3(l),a,uImC.y)-.5)*uImC.w+.5+uImC.z,0.,1.); l=luma(a); vec3 b=enc(g), o=b;
  if(uIm==2) o=a*b; else if(uIm==3) o=1.-(1.-a)*(1.-b); else if(uIm==4) o=mix(2.*a*b,1.-2.*(1.-a)*(1.-b),step(.5,a));
  else if(uIm==5) o=mix(a-(1.-2.*b)*a*(1.-a),a+(2.*b-1.)*(sqrt(a)-a),step(.5,b));
  else if(uIm==6) o=enc(lab2lin(vec3(lin2lab(dec(a)).x,lab.yz)));
  else if(uIm==7) o=mix(a,b,smoothstep(.72,.12,l)); else if(uIm==8) o=mix(a,b,smoothstep(.28,.88,l));
  else if(uIm==9) o=enc(lab2lin(ramp(l)));
  return dec(clamp(mix(b,mix(a,o,uImC.x),im.a),0.,1.));
}
vec3 colorAt(vec2 p){
  vec3 c=field(p);
  c.x=(c.x-.55)*uAdj.y+.55+uAdj.x;
  float ch=cos(uAdj.w), sh=sin(uAdj.w);
  c.yz=mat2(ch,sh,-sh,ch)*c.yz*uAdj.z;
  c.x=clamp(c.x,0.,1.); vec3 g=lab2lin(c); return uIm>0?onPhoto(p,c,g):g;
}

float gauss1(ivec2 i,int s){ vec3 h=h3(i,s); return (h.x+h.y+h.z-1.5)*2.; }
vec3 gauss3(ivec2 i,int s){ vec3 a=h3(i,s), b=h3(i,s+101); return (a+b-1.)*2.45; }

// grana a banda limitata: x mono, yzw colore
vec4 grain(vec2 tx,float size,int s,bool chroma){
  if(size<=TXPX*1.05){
    ivec2 i=ivec2(floor(tx/TXPX+.001));
    return vec4(gauss1(i,s),chroma?gauss3(i,s+7):vec3(0.));
  }
  vec2 x=tx/size, i0=floor(x); vec2 f=x-i0; ivec2 c=ivec2(i0);
  vec4 a=vec4(0.); float w2=0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 d=vec2(float(i),float(j))+.5-f; float w=exp(-dot(d,d)*2.6);
    ivec2 k=c+ivec2(i,j);
    a.x+=w*gauss1(k,s); if(chroma) a.yzw+=w*gauss3(k,s+7); w2+=w*w;
  }
  return a/sqrt(w2);
}

// rete di triangoli con altezze casuali: facce piane e pieghe dritte, senza salti fra le celle
float facet(vec2 p,int s){
  vec2 q=p+(p.x+p.y)*.36602540, i=floor(q), f=q-i; ivec2 c=ivec2(i);
  float o=h3(c,s).x, d=h3(c+ivec2(1),s).x;
  return (f.x>f.y ? o+f.x*(h3(c+ivec2(1,0),s).x-o)+f.y*(d-h3(c+ivec2(1,0),s).x)
                  : o+f.y*(h3(c+ivec2(0,1),s).x-o)+f.x*(d-h3(c+ivec2(0,1),s).x))-.5;
}
float strand(vec2 x,float an,int s){
  float c=cos(an), n=sin(an); x=vec2(c*x.x+n*x.y,-n*x.x+c*x.y);
  x.y+=gn(x/34.,s)*16.;
  float r=1.-abs(gn(vec2(x.x/46.,x.y/7.5),s+1))*7.;
  return smoothstep(.35,1.,r)*smoothstep(.02,.4,gn(x/vec2(38.,15.),s+2));
}
float fibers(vec2 x,int s){
  return max(max(strand(x,.35,s),strand(x+31.,1.55,s+5)),max(strand(x*1.2+77.,2.6,s+9),strand(x*1.5+13.,.95,s+13)));
}
float paperH(vec2 x){
  int s=uSeed+200;
  if(uPap==0) return gn(x/2.1,s)*.5+gn(x/5.5,s+1)*.55+gn(x/16.,s+2)*.5;
  if(uPap==1){ vec2 w=worley(x/9.+gn(x/14.,s)*.5,s+1); return (1.-smoothstep(0.,.95,w.x))*3.1+gn(x/3.,s+2)*.8+gn(x/26.,s+3)*1.2; }
  if(uPap==2){
    float l=sin(6.2831853*(x.y/4.6+gn(x/vec2(90.,30.),s)*.35))*(.5+.35*gn(x/vec2(24.,6.),s+1));
    float k=abs(fract(x.x/92.+gn(x/70.,s+2)*.02)-.5)*92.;
    return l*.75+exp(-k*k*.35)*1.5+gn(x/2.4,s+3)*.35+gn(x/18.,s+4)*.35;
  }
  if(uPap==3) return gn(x/2.4,s)*.35+gn(x/14.,s+1)*.6+fibers(x,s+20)*1.5;
  if(uPap==4){
    x+=vec2(facet(turn(x,.4)/230.,s),facet(turn(x,1.3)/230.,s+1))*150.;
    x+=vec2(facet(turn(x,2.1)/90.,s+2),facet(turn(x,.9)/90.,s+3))*46.;
    return facet(turn(x,.2)/150.,s+4)*66.+facet(turn(x,1.1)/67.+9.,s+5)*24.+facet(turn(x,2.5)/29.+3.,s+6)*6.5+gn(x/2.2,s+8)*.22;
  }
  if(uPap==5){
    vec2 u=x/6.4; u+=vec2(gn(x/vec2(9.,60.),s),gn(x/vec2(60.,9.),s+1))*.22;
    vec2 i=floor(u), f=(u-i-.5)*3.14159265; bool o=mod(i.x+i.y,2.)<.5; f=o?f:f.yx; vec2 g=o?x:x.yx;
    return cos(f.x)*(.55+.45*cos(f.y))*2.7+gn(g/vec2(1.3,7.),s+2)*.55;
  }
  if(uPap==6) return gn(x/vec2(1.7,64.),s)*1.15+gn(x/vec2(64.,1.7),s+1)*1.15+gn(x/vec2(4.5,150.),s+2)*.9+gn(x/vec2(150.,4.5),s+3)*.9;
  if(uPap==7){
    float v=gn(x/120.,s)*13.+gn(x/47.+gn(x/80.,s+7)*.7,s+1)*7.+gn(x/15.,s+2)*2.4+gn(x/5.,s+3)*.9+gn(x/1.9,s+4)*.4;
    float w=worley(x/26.,s+5).x; return v-smoothstep(.17,.05,w)*2.6;
  }
  if(uPap==8) return gn(x/vec2(260.,1.05),s)*1.15+gn(x/vec2(90.,2.3),s+1)*.8+gn(x/vec2(500.,7.),s+2)*1.1;
  if(uPap==9){ // foglio piegato: pannelli inclinati, spigolo consumato
    vec2 k=(x+vec2(gn(x.yy/260.,s),gn(x.xx/260.,s+1))*5.)/vec2(470.,400.)+.5, f=abs(fract(k*.5)-.5)*2., d=min(f,1.-f)*vec2(470.,400.);
    float wr=.5+gn(x/9.,s+2)*1.3;
    return f.x*46.+f.y*40.+(exp(-d.x*d.x*.09)+exp(-d.y*d.y*.09))*(1.2+wr)+gn(x/90.,s+3)*3.5+gn(x/2.2,s+4)*.34+gn(x/7.,s+5)*.3;
  }
  if(uPap==10){ vec2 k=x/10.; k+=vec2(gn(k*.5,s),gn(k*.5+4.,s+1))*.8; vec2 w=worley(k,s+2); return smoothstep(.02,.42,w.y-w.x)*3.4+gn(x/2.4,s+3)*.5+gn(x/60.,s+4)*4.; }
  if(uPap==11){
    float y=x.y+gn(x/vec2(420.,70.),s)*70.+gn(x/vec2(130.,26.),s+1)*7., r=fract(y/19.+gn(vec2(y/70.,1.),s+2)*.8);
    return smoothstep(0.,.75,r)*(1.-smoothstep(.86,1.,r))*2.6+gn(x/vec2(46.,1.1),s+3)*1.3+gn(x/vec2(15.,.9),s+4)*.6;
  }
  if(uPap==12) return sin(x.y/7.5+gn(x/vec2(95.,52.),s)*7.)*2.3*(.7+gn(x/80.,s+1))+gn(x/1.25,s+2)*.95+gn(x/3.1,s+3)*.6;
  if(uPap==13) return cos(x.x*6.2831853/13.)*2.6+gn(x/vec2(5.,60.),s)*.6+gn(x/2.3,s+1)*.5+gn(x/30.,s+2)*1.2;
  float v=0.; for(int i=0;i<4;i++){ vec2 k=turn(x+float(i)*31.,.4+float(i)*.83); k.y+=gn(k/11.,s+i)*5.; v+=(1.-abs(gn(k/vec2(17.,1.7),s+10+i))*2.6)*.75; } // feltro
  return v+gn(x/40.,s+20)*2.;
}

float bayer(ivec2 p){
  int v=0; for(int i=0;i<3;i++){ int x=(p.x>>i)&1, y=(p.y>>i)&1; v|=((x^y)<<(2*(2-i)+1))|(y<<(2*(2-i))); }
  return (float(v)+.5)/64.;
}
float dotMask(vec2 tx,float an,float ink){
  float c=cos(an), s=sin(an); vec2 q=mat2(c,-s,s,c)*tx/uHt.x; vec2 f=fract(q)-.5;
  float w=TXPX/uHt.x*.75, r=.76*sqrt(clamp(ink,0.,1.));
  return 1.-smoothstep(r-w,r+w,length(f)+.0001);
}

/* ---- collage: carte piatte sopra il gradiente. Restituisce la carta (-1: nessuna), il pezzo e la distanza dal taglio ---- */
int CGID=0; float CGD=99.;
int collage(vec2 tx){
  int s=uSeed+1100; float am=uCgA.x, S=uCgA.y, ps=uCgA.z, di=uCgA.w; vec2 H=uRes*.5*${REF}./uU; 
  if(uCgB.y>0.) tx+=vec2(gn(tx/70.,s)*3.+gn(tx/9.,s+1)*.9,gn(tx/70.+9.,s+2)*3.+gn(tx/9.+5.,s+3)*.9)*uCgB.y;
  if(uCgB.w>.5){ tx=tx.yx; H=H.yx; }
  int k=-1; vec2 u=tx/H*.5+.5;
  if(uCgK==0){ float a=(1.-am)*ps, b=a+am; k=u.x>a&&u.x<b?0:-1; CGID=u.x<a?1:u.x<b?0:2; float W=2.*H.x; CGD=min(a>.001?abs(u.x-a)*W:99.,b<.999?abs(u.x-b)*W:99.); }
  else if(uCgK==1){ float c=mix(.2,.8,ps), y=mix(.1,.9,am); bool R=u.x>c; k=R?(u.y<y?0:-1):(u.y>1.-y*.32?1:-1); CGID=(R?2:0)+(k<0?0:1); CGD=min(abs(u.x-c)*2.*H.x,abs(u.y-(R?y:1.-y*.32))*2.*H.y); }
  else if(uCgK==2){
    vec2 lo=-H, hi=H; int pa=1; float g=S*.25;
    for(int i=0;i<9;i++){ vec2 z=hi-lo; vec3 h=h3(ivec2(pa,i),s+5); if(max(z.x,z.y)<S*mix(1.25,.7+1.5*h.z,di)) break;
      float c=mix(.5,mix(.24,.76,h.x),di); if(z.x>z.y*mix(1.,.7+.6*h.y,di)){ float m=clamp(floor((lo.x+z.x*c)/g+.5)*g,lo.x+z.x*.15,hi.x-z.x*.15); if(tx.x<m){ hi.x=m; pa=pa*2; } else { lo.x=m; pa=pa*2+1; } }
      else { float m=clamp(floor((lo.y+z.y*c)/g+.5)*g,lo.y+z.y*.15,hi.y-z.y*.15); if(tx.y<m){ hi.y=m; pa=pa*2; } else { lo.y=m; pa=pa*2+1; } } }
    vec3 h=h3(ivec2(pa,77),s+6); CGID=pa; if(h.x<am) k=h.y<.45?0:h.y<.78?1:2; vec2 e=min(tx-lo,hi-tx); CGD=min(e.x,e.y);
  } else if(uCgK==3){
    float best=1e3; vec2 y=tx/S; ivec2 i=ivec2(floor(y));
    for(int b=-1;b<=1;b++) for(int a=-1;a<=1;a++){ ivec2 n=i+ivec2(a,b); vec3 h=h3(n,s+7), j=h3(n,s+8); if(h.z>am) continue; vec2 c=vec2(n)+.5+(h.xy-.5)*di*.9; float R=mix(.42,.2+.36*j.x,di), d=(length(y-c)-R)*S; if(d<best){ best=d; k=d<0.?(j.y<.5?0:j.y<.8?1:2):-1; CGID=d<0.?n.x*31+n.y*17+3:0; } }
    CGD=abs(best);
  } else { float W=am*min(H.x,H.y)*.9; vec2 o=vec2((ps-.5)*2.*W*.8*di,0.), d=abs(tx-o)-(H-W); float q=max(d.x,d.y); k=q>0.?0:-1; CGID=k+2; CGD=abs(q); }
  if(uCgB.z>.5) k=k<0?0:-1;
  return k;
}
/* ---- segni: quadretti, puntini e righe stampati sulla carta ---- */
float marks(vec2 tx){
  float S=uSgA.x, t=uSgA.y, w=TXPX*.6; vec2 k=tx/S, d=abs(fract(k+.5)-.5)*S; float m=0.;
  if(uSg==0) m=1.-smoothstep(t-w,t+w,min(d.x,d.y));
  else if(uSg==1){ vec2 e=abs(fract(k*5.+.5)-.5)*S*.2; m=max(1.-smoothstep(t-w,t+w,min(d.x,d.y)),(1.-smoothstep(t*.5-w,t*.5+w,min(e.x,e.y)))*.5); }
  else if(uSg==2) m=1.-smoothstep(t*1.6-w,t*1.6+w,length(d));
  else if(uSg==3) m=1.-smoothstep(t-w,t+w,d.y);
  else if(uSg==4){ vec2 y=vec2(k.x+k.y,k.x-k.y)*2., f=(fract(y)-.5)*S*.36; vec2 c=floor(y); float R=S*(.045+.05*cos(c.x*TAU/6.)*cos(c.y*TAU/6.))+t*.6; m=1.-smoothstep(R-w,R+w,length(f)); }
  else { float a=S*.14+t; m=(1.-smoothstep(t-w,t+w,min(d.x,d.y)))*(1.-smoothstep(a-w,a+w,max(d.x,d.y))); }
  return clamp(m*(.88+.4*gn(tx/7.,uSeed+1190)),0.,1.)*uSgA.z;
}

/* ---- metallo e plastica: una superficie con rilievo vero, illuminata da uno studio con due pannelli di luce ---- */
float ridge(float n,float e){ return sqrt(n*n+e*e); }
float mtH(vec2 x){
  int s=uSeed+1300; float D=uMtB.w;
  if(uMt==0){ x+=vec2(gn(x*.55,s),gn(x*.55+7.,s+1))*1.15; return gn(x*.85,s+2)*.95+gn(x*1.9+3.,s+3)*.34*D; }
  if(uMt==1) return gn(vec2(x.x*.42,x.y*.07),s)*.7;
  if(uMt==3){ float a=0.,b=.6; x+=vec2(gn(x*.5,s),gn(x*.5+4.,s+1))*.35; for(int i=0;i<4;i++){ a-=b*ridge(gn(x*.62,s+2+i),.01); x=turn(x,1.1+float(i))*1.9+3.1; b*=mix(.26,.42,D); } return a*1.1; }
  if(uMt==4){ float a=0.,b=.55; x+=vec2(gn(x*.8,s),gn(x*.8+4.,s+1))*.4; for(int i=0;i<4;i++){ float n=gn(x,s+2+i); a+=b*(i<2?n*.8:-max(-n-.12,0.)*1.5); x=turn(x,1.3)*2.1+2.3; b*=mix(.3,.5,D); } return a*.7; }
  if(uMt==5){ float o=x.y*1.1+gn(x*.5,s)*2.4+gn(x*1.05+3.,s+1)*.4*D; return .26*sqrt(1.24-pow(cos(o*3.14159),2.))*1.6+gn(x*.6,s+2)*.3; }
  if(uMt==6){ float a=0.,b=1.; x+=vec2(gn(x*.45,s),gn(x*.45+5.,s+1))*.8; vec2 k=turn(x,.7)*vec2(.4,.72); for(int i=0;i<3;i++){ a-=b*ridge(gn(k,s+2+i),mix(.11,.05,D)); k=turn(k,.9)*1.8+3.1; b*=mix(.2,.38,D); } return a*1.05; }
  if(uMt==7){ float a=0.,b=1.; x+=vec2(gn(x*.4,s),gn(x*.4+5.,s+1))*.9; vec2 k=turn(x,.95)*vec2(.34,.7); for(int i=0;i<4;i++){ a-=b*ridge(gn(k,s+2+i),.014); k=turn(k,.8+float(i)*.5)*1.85+2.7; b*=mix(.26,.46,D); } return a*.9; }
  if(uMt==10){ x+=vec2(gn(x*.4,s),gn(x*.4+7.,s+1))*.7; return gn(x*.62,s+2)*1.35+gn(x*1.25+3.,s+3)*.3*D; }
  return gn(x*.7,s)*.5+gn(x*2.3+3.,s+1)*.12*D;
}
vec3 MN; float MA; // normale, chiaroscuro proprio del materiale
void surface(vec2 tx){
  float S=uMtA.y*(uMt==1?2.1:uMt==2?.3:uMt==8?.36:uMt==9?.62:uMt==11?.42:uMt==5?.55:uMt==0?1.2:uMt==3?1.15:uMt==4?.8:1.); int s=uSeed+1340; float D=uMtB.w, k=1.; MA=1.; vec2 g=vec2(0.), x=vec2(dot(tx,uMtC.zw),dot(tx,vec2(-uMtC.w,uMtC.z)))/S;
  if(uMt==2){ // martellato: ogni colpo lascia una conca
    x+=vec2(gn(x*.7,s),gn(x*.7+5.,s+1))*.22; vec2 i=floor(x), f=x-i; float w=0.; vec2 a=vec2(0.);
    for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec2 c=vec2(float(z),float(y)); vec3 h=h3(ivec2(i+c),s+2); vec2 r=f-c-.5-(h.xy-.5)*mix(.35,.95,D); float e=exp(-9.*dot(r,r)*(.8+.4*h.z)); w+=e; a+=e*r; }
    g=a/max(w,1e-5)*.8+vec2(gn(x*.12,s+3),gn(x*.12+4.,s+4))*.9;
  } else if(uMt==8){ // pluriball
    vec2 r=vec2(1.,1.7320508), a=mod(x,r)-r*.5, b=mod(x-r*.5,r)-r*.5, c=dot(a,a)<dot(b,b)?a:b; vec3 h=h3(ivec2(floor((x-c)*2.+.5)),s); float d=length(c)/.455;
    vec2 q=x*2.4+h.xy*9.; vec2 w=vec2(gn(q,s+1),gn(q+5.,s+2));
    if(d<1.){ float t=d*d; g=-c/.455*t*(1.9+h.z)/(sqrt(1.-t*t*.96)+.12)+w*mix(.2,.75,D)*(1.2-t)+(h.xy-.5)*.35; MA=mix(1.06,.72,smoothstep(.72,1.,d)); }
    else { g=w*1.1; MA=.86; }
    g=-g;
  } else if(uMt==9){ // trapunta gonfia
    vec2 i=floor(x), q=(x-i)*2.-1., q2=q*q; vec3 h=h3(ivec2(i),s); vec2 e=1.-q2*q2;
    g=-q*q2*e.yx*1.55-q*.32; float m=max(q2.x,q2.y); vec2 w=vec2(gn(vec2(x.x*7.,x.y*1.6),s+1)*q2.y,gn(vec2(x.x*1.6,x.y*7.),s+2)*q2.x); g+=w*D*1.1*m+(h.xy-.5)*.12; MA=1.-.62*exp(-(1.-sqrt(m))*13.);
  } else if(uMt==11){ // perla: lamelle annegate nella resina
    x+=vec2(gn(x*.5,s),gn(x*.5+5.,s+1))*.9+vec2(gn(x*1.7,s+2),gn(x*1.7+5.,s+3))*.3; float d1=9., d2=9.; ivec2 id=ivec2(0); vec2 i=floor(x), f=x-i;
    for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec2 c=vec2(float(z),float(y)); vec2 r=c+h3(ivec2(i+c),s+4).xy-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=ivec2(i+c); } else if(d<d2) d2=d; }
    vec3 h=h3(id,s+5); g=(h.xy-.5)*1.5; vec2 a=normalize(h.xy-.5+1e-3); float l=gn(vec2(dot(x,a)*1.2,dot(x,vec2(-a.y,a.x))*5.),s+6); g+=a*l*.7*D; MA=.8+.42*h.z+l*.22*D;
    float ed=smoothstep(0.,.12,sqrt(d2)-sqrt(d1)); MA*=mix(.86,1.,ed);
  } else {
    float e=max(TXPX/S,uMt==3||uMt==7?.004:.006), h=mtH(x); g=vec2(mtH(x+vec2(e,0.))-h,mtH(x+vec2(0.,e))-h)/e;
    if(uMt==1){ float a=x.x*.9, b=x.y*S; float t=gn(vec2(a*.35,b*.42),s)*.5+gn(vec2(a*.8+3.,b*1.15),s+1)*.45*D+gn(vec2(a*.2,b*.09),s+2)*.35; MA=1.+t*.55*D; float w=x.x*.9+gn(vec2(x.x*.35,x.y*.12),s+3)*.9; g=vec2(sin(w*2.1)*.5+sin(w*4.7+1.3)*.2+t*.07,g.y*.3); }
    if(uMt==3){ // stagnola: facce piane fra le pieghe
      vec2 q=x*1.9+vec2(gn(x,s),gn(x+5.,s+1))*.7; for(int o=0;o<2;o++){ vec2 i=floor(q), f=q-i; float d1=9.; vec2 n=vec2(0.); for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec2 c=vec2(float(z),float(y)); vec3 r3=h3(ivec2(i+c),s+7+o); vec2 r=c+r3.xy-f; float d=dot(r,r)*(.7+.6*r3.z); if(d<d1){ d1=d; n=r3.yz-.5; } } g+=n*(o==0?1.:.55*D); q=turn(q,.9)*2.3+4.; }
    }
    if(uMt==10) g+=vec2(gn(tx/2.6,s+8),gn(tx/2.6+9.,s+9))*.05*D;
  }
  g=vec2(g.x*uMtC.z-g.y*uMtC.w,g.x*uMtC.w+g.y*uMtC.z); MN=normalize(vec3(-g*uMtA.z,1.));
}
vec3 material(vec3 c){
  vec3 n=MN, r=vec3(2.*n.z*n.xy,2.*n.z*n.z-1.); float gl=uMtA.w, b=mix(.42,.025,sqrt(gl)), u=dot(r.xy,uMtC.xy), v=dot(r.xy,vec2(-uMtC.y,uMtC.x)), C=uMtB.x; vec3 o, base=mix(uMtT,c,C); if(uMt>5) b=max(b,.075);
  float box=smoothstep(.3-b,.3+b,u-v*.12)*(1.-smoothstep(.74-b,.74+b,u-v*.12)), strip=smoothstep(-.66-b,-.66+b,u+v*.2)*(1.-smoothstep(-.44-b,-.44+b,u+v*.2));
  box*=mix(.62,1.,.5+.5*sin(v*2.6+u*1.7+.6));
  if(uMt<6){
    float e=mix(.2,.66,smoothstep(-1.,.9,u))+.12*v; e-=.34*exp(-pow((u+.2)/(.1+b*.7),2.)); e=max(e+box*.72+strip*.4,.015); if(uMt==1) e=e*.52+.24; e=mix(e,.72,uMtB.y*.45)*MA;
    base=mix(uMtT,c*1.35+.035,C); o=base*e*1.12+max(e-.82,0.)*vec3(.75)*(.35+.65*gl); o/=1.+max(o-.75,0.)*.6;
  } else if(uMt==7){
    float w=length(r.xy), z=pow(.5+.5*sin(u*8.5+v*5.),mix(3.,14.,gl))*smoothstep(.12,.55,w); float k=clamp((box*.75+z*.8+strip*.4)*(.25+.75*smoothstep(.05,.5,w)),0.,1.);
    o=base*(1.-.2*smoothstep(.1,.8,w)); o+=(1.-o)*k*mix(.5,.95,gl)+(1.-o)*.035;
  } else {
    float la=dot(n,normalize(vec3(uMtC.xy*.75,.8))), soft=uMt==10?.45:1.; o=base*mix(1.,.3+.86*la,uMt==10?.55:1.)*MA;
    if(uMt==10) o+=base*pow(1.-n.z,1.5)*.55+(1.-o)*pow(max(la,0.),7.)*.1;            // la luce passa dentro e riaffiora sui bordi
    float k=box+strip*.4+pow(max(dot(n,normalize(vec3(uMtC.xy*.42,1.))),0.),mix(8.,160.,gl))*.35*step(.001,length(r.xy)); if(uMt==8) k=k*.85+.1;
    o+=(1.-o)*clamp(k,0.,1.)*gl*.88*soft; o+=(1.-o)*pow(1.-n.z,3.)*.22*gl;
  }
  if(uMtB.y>0.){ vec3 w=.5+.5*cos(TAU*(u*1.25+v*.8+n.z*.9+(MA-1.)*.6+vec3(0.,.33,.67))); float l=luma(o); vec3 q=mix(vec3(l),o,.5)*(.62+.8*w)+w*.09; o=mix(o,q,uMtB.y*(uMt==7?smoothstep(.06,.4,l):1.)); }
  return clamp(mix(c,o,uMtA.x),0.,1.);
}

/* ---- vetro liquido: lenti con il bordo bombato. La rifrazione sta tutta nel bordo, come nel vetro vero ---- */
float rbox(vec2 q,vec2 h,float r){ vec2 d=abs(q)-h+r; float n=uLq==2||uLq==4?3.2:2.; vec2 m=max(d,0.); return pow(pow(m.x,n)+pow(m.y,n)+1e-6,1./n)+min(max(d.x,d.y),0.)-r; }
vec2 LQC; // centro del pezzo in esame, serve all'ingrandimento
float lens(vec2 q,int i){
  int s=uSeed+1400;
  if(uLq==3){ // gocce che si fondono
    float a=0., R=uLqA.y; LQC=vec2(0.); for(int j=0;j<uLqN;j++){ vec3 h=h3(ivec2(j,3),s), g=h3(ivec2(j,4),s); vec2 c=j==0?vec2(0.):vec2(cos(TAU*(float(j)*.381966+h.x*.2)),sin(TAU*(float(j)*.381966+h.x*.2)))*vec2(uLqA.x/R,1.)*R*(.7+uLqA.w*.6+.5*h.y); c+=vec2(osc(h.z),osc(g.x))*R*.32; float r=R*(j==0?.82:mix(.62,.2+.6*g.y,uLqC.w)); a+=exp(-(length(q-c)-r)/(R*.15)); } return -log(max(a,1e-9))*R*.15;
  }
  if(uLq==4){ vec2 P=2.*uLqA.xy*(1.+uLqA.w), k=floor(q/P+.5); LQC=k*P; vec3 h=h3(ivec2(k),s+5); if(h.x<uLqC.w*.75) return 1e4; return rbox(q-LQC,uLqA.xy,uLqA.z); }
  if(uLq==5) return rbox(q,uRes*.5*${REF}./uU-uLqA.w*120.,uLqA.z);
  float o=(float(i)-.5*float(uLqN-1)); vec2 P=uLq==0?vec2(0.,2.*uLqA.y*(1.+uLqA.w)):vec2(2.*uLqA.x*(1.+uLqA.w),0.); vec3 h=h3(ivec2(i,7),s); LQC=P*o+(uLq==0?vec2((h.x-.5)*uLqA.x*1.6,0.):vec2(0.,(h.x-.5)*uLqA.y*1.6))*uLqC.w; q-=LQC;
  if(uLq==6){ float R=uLqA.y, w=uLqA.z; return abs(length(q*vec2(uLqA.y/uLqA.x,1.))-R+w)-w; }
  return rbox(q,uLqA.xy*(1.-uLqC.w*.45*h.y),uLqA.z);
}
float LQI=0., LQH=0., LQS=0., LQD=0.; vec2 LQO=vec2(0.); // dentro, luce, ombra propria, ombra portata, spostamento
void glassLens(vec2 tx){
  vec2 q0=tx-uLqP.xy, q=vec2(dot(q0,uLqP.zw),dot(q0,vec2(-uLqP.w,uLqP.z))); int n=(uLq<3||uLq==6)?uLqN:1; float bz=uLqA.y*uLqB.x*.95+1., sh=1e4; if(uLq==5) bz=uLqB.x*150.+1.;
  for(int i=0;i<n;i++){
    float d=lens(q,i); vec2 c=LQC; sh=min(sh,lens(q-vec2(dot(vec2(0.,1.),uLqP.zw),dot(vec2(0.,1.),vec2(-uLqP.w,uLqP.z)))*uLqA.y*.16,i)); if(d>TXPX) continue; if(d>5e3) continue;
    vec2 g=vec2(lens(q+vec2(.6,0.),i)-lens(q-vec2(.6,0.),i),lens(q+vec2(0.,.6),i)-lens(q-vec2(0.,.6),i)); g/=max(length(g),1e-4); vec2 G=g.x*uLqP.zw+g.y*vec2(-uLqP.w,uLqP.z), M=q-c; M=M.x*uLqP.zw+M.y*vec2(-uLqP.w,uLqP.z);
    float in1=smoothstep(TXPX*.6,-TXPX*.6,d), t=clamp(-d/bz,0.,1.), a=1.-t; LQI=max(LQI,in1);
    LQO+=(-G*(bz*.75+70.)*uLqB.y*4.2*a*a*a-(uLq==5?vec2(0.):M*uLqC.z*.45*(1.-a*a)))*in1;
    float k=dot(G,vec2(-.6,-.8)), sp=pow(abs(k),2.6), lw=max(1.1,TXPX*.8), rim=smoothstep(-lw*2.4,-lw*.8,d)*in1;
    LQH+=rim*(.3+.9*sp)+sp*.5*pow(a,5.)*in1+smoothstep(.42,.7,a)*smoothstep(.95,.76,a)*.2*(.25+sp)*in1; LQS+=(pow(a,3.)*.42*(1.-sp)+smoothstep(.7,.93,a)*(1.-smoothstep(.93,1.,a))*.2)*in1;
  }
  LQD=(1.-LQI)*exp(-pow(max(sh,0.)/(uLqA.y*.22+6.),1.4)*2.2)*step(sh,4e3);
}
vec3 shade(vec2 sx,vec2 ab,bool split){
  if(uMt>=0){ vec3 A=AN; AN=uMtM==1?uAn:vec3(0.); surface(sx); AN=A; sx-=MN.xy*uMtB.z*(uMt<6?620.:uMt==10?260.:360.)*uMtA.x; }
  vec3 c=vec3(0.); vec2 p=sx/${REF}.;
  for(int i=0;i<3;i++){ vec3 v=colorAt(p+ab*float(1-i)); if(!split){ c=v; break; } c[i]=v[i]; }
  c=enc(c); return uMt>=0?material(c):c;
}

void main(){
  float fy=uFlip>.5?gl_FragCoord.y:uH-gl_FragCoord.y;
  vec2 px=uOrigin+vec2(gl_FragCoord.x,fy)*uPx;
  if(px.x<0.||px.y<0.||px.x>uRes.x||px.y>uRes.y){ frag=vec4(0.); return; }
  float toTx=${REF}./uU; TXPX=uPx*toTx;
  vec2 tx=(px-uRes*.5)*toTx;
  vec2 tx0=tx; if(uLq>=0){ AN=uAn; glassLens(tx); AN=vec3(0.); tx+=LQO; }
  vec2 sx=tx; int cg=-1; vec2 cs=vec2(0.);
  if(uCgK>=0){ cg=collage(tx); if(uCgB.x>0.) cs=(h3(ivec2(CGID,3),uSeed+1180).xy-.5)*uCgB.x*1500.; }

  // celle: pixel, caratteri e dithering leggono il colore una volta sola per cella
  vec2 pc=vec2(0.), ps=vec2(1.); ivec2 pid=ivec2(0); float tri=0.;
  if(uPix>=0){
    ps=uPx1.xy;
    if(uPx1.w>0.) for(int i=0;i<3;i++){ if(h3(ivec2(floor(tx/ps)),uSeed+601+i).x<uPx1.w) ps*=.5; else break; }
    if(uPix==3||uPix==6){ // esagoni e bolle
      vec2 r=vec2(1.,1.7320508)*ps, a1=mod(tx,r)-r*.5, b1=mod(tx-r*.5,r)-r*.5; pc=dot(a1,a1)<dot(b1,b1)?a1:b1;
    } else {
      vec2 k=tx/ps; if(uPix==5) k.x+=.5*mod(floor(k.y),2.);
      pc=(fract(k)-.5)*ps;
      if(uPix==4){ vec2 i=floor(k); float fl=mod(i.x+i.y,2.)<.5?1.:-1.; vec2 f=vec2(pc.x*fl,pc.y)/ps; tri=f.x+f.y>0.?1.:-1.; pc-=vec2(tri*fl,tri)*ps/6.; pc=vec2(pc.x*fl,pc.y)*tri; }
    }
    sx=uPix==4?tx-vec2(pc.x*tri*(mod(floor(tx.x/ps.x)+floor(tx.y/ps.y),2.)<.5?1.:-1.),pc.y*tri):tx-pc;
    pid=ivec2(floor(sx/uPx1.xy*8.+.5));
    if(uPix==6) sx=tx-pc*.55;
    if(uPx2.y>0.) sx+=gauss3(pid,uSeed+611).xy*uPx1.xy*uPx2.y*uPx2.y*9.;
  }
  if(uGlyN>0) sx=(floor(tx/uGlyC.xy)+.5)*uGlyC.xy;
  if(uDith.x>.5&&uPix<0&&uGlyN==0) sx=(floor(sx/uDith.y)+.5)*uDith.y;

  sx+=cs; float hi=0.; vec2 fr=vec2(0.);
  if(uGlass>=0){
    vec2 a=uGl.zw, b=vec2(-a.y,a.x), s0=sx; float wd=uGl.x, rf=uGl.y;
    if(uGlass==1){ float x=dot(sx,a)/wd*6.2831853; sx+=a*sin(x)*wd*rf*1.6; hi=cos(x)*.45; }
    else if(uGlass==3){ vec2 k=sx/wd; vec2 o=vec2(gn(k,uSeed+61),gn(k+17.3,uSeed+67)); sx+=o*wd*rf*5.; hi=(o.x+o.y)*.7; }
    else if(uGlass==8){ // tessere sparse, arrotondate
      vec2 k=sx/wd, i=floor(k), f=k-i-.5; vec3 h=h3(ivec2(i),uSeed+627); vec2 e=abs(f)-.26; float d=length(max(e,0.))+min(max(e.x,e.y),0.)-.2;
      if(h.x<.52+gn(i*.31,uSeed+629)*1.1 && d<0.){ float b=smoothstep(-.16,0.,d); sx+=f*wd*(b*b*3.2-.55)*rf*2.+(h.yz-.5)*wd*rf*1.6; hi=(h.y-.35)*.55+smoothstep(-.035,-.008,d)*(f.x+f.y<0.?.75:.25); }
    }
    else if(uGlass==7){ // schegge
      vec2 k=sx/wd, i=floor(k), f=k-i; float d1=9., d2=9.; ivec2 id=ivec2(0);
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 q=ivec2(i)+ivec2(x,y); vec2 r=vec2(float(x),float(y))+h3(q,uSeed+621).xy-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=q; } else if(d<d2) d2=d; }
      vec3 r=h3(id,uSeed+623)-.5; sx+=r.xy*wd*rf*6.; hi=r.z*.8+smoothstep(.09,0.,sqrt(d2)-sqrt(d1))*.7;
    } else {
      float x, lw=wd; vec2 dir=a;
      if(uGlass==5){ float R=length(sx); dir=sx/max(R,1e-3); x=R/wd; }
      else if(uGlass==6){ float K=max(3.,floor(3000./wd+.5)), R=length(sx); vec2 d=turn(sx,atan(a.y,a.x)); x=(atan(d.y,d.x)/6.2831853+.5)*K; dir=vec2(-sx.y,sx.x)/max(R,1e-3); lw=min(6.2831853*R/K,wd*2.); }
      else { x=dot(sx,a)/wd; if(uGlass==4){ float z=dot(sx,b)/wd*.32; x+=(abs(fract(z)-.5)*4.-1.)*.75; } }
      x+=uGl2.x*(sin(dot(sx,b)/wd*.62+float(uSeed))*.9+sin(dot(sx,b)/wd*.27+1.7)*.8);
      float i=floor(x), f=x-i-.5, e=abs(f)*2.;
      float o=uGlProf==0?f*9.*rf:uGlProf==1?(.5-e)*sign(f+1e-5)*7.*rf:(h3(ivec2(int(i),5),uSeed+625).x-.5)*7.*rf-f;
      sx+=dir*o*lw;
      hi=uGlProf==2?(h3(ivec2(int(i),6),uSeed+626).x-.5)*.5-smoothstep(.9,1.,e)*.35:pow(e,7.)*sign(f)+.35*(1.-smoothstep(0.,.5,abs(f+.22)));
      if(uGlass==2){
        float y=dot(tx,b)/wd, j=floor(y), g=y-j-.5, e2=abs(g)*2.;
        sx+=b*wd*(uGlProf==0?g*9.*rf:uGlProf==1?(.5-e2)*sign(g+1e-5)*7.*rf:(h3(ivec2(int(j),7),uSeed+627).x-.5)*7.*rf-g);
        hi=uGlProf==2?(h3(ivec2(int(i),int(j)),uSeed+628).x-.5)*.6-smoothstep(.9,1.,max(e,e2))*.3:.5*hi+.5*(pow(e2,7.)*sign(g)+.35*(1.-smoothstep(0.,.5,abs(g+.22))));
      }
    }
    fr=(sx-s0)*uGl2.z*.22;
    if(uGl2.y>0.) sx+=gauss3(ivec2(floor(tx/max(1.,TXPX*1.0001)+.001)),uSeed+631+uFrm*97).xy*uGl2.y*uGl2.y*90.;
  }
  if(uSmear.x>0.){
    vec2 a=uSmear.zw; float y; vec2 dir=a;
    if(uSmear2.x>.5){ float R=length(sx); vec2 d=sx/max(R,1e-3); dir=d; float k=520./uSmear.y;
      y=gn(d*k,uSeed+641)*.6+gn(d*k*2.9+2.,uSeed+642)*.35*uSmear2.y+gn(d*k*8.3+4.,uSeed+643)*.22*uSmear2.y; y*=min(R/260.,1.6); }
    else { float v=dot(sx,vec2(-a.y,a.x))/uSmear.y, u=dot(sx,a)/2600.; y=gn(vec2(v,u),uSeed+641)*.6+gn(vec2(v*2.9+2.,u),uSeed+642)*.35*uSmear2.y+gn(vec2(v*8.3+4.,u),uSeed+643)*.22*uSmear2.y; }
    sx+=dir*y*uSmear.x*1100.;
  }
  if(uDisp.x>.5){
    float s=max(uDisp.z,TXPX*1.0001); ivec2 k=ivec2(floor(tx/s+.001)); vec3 g=gauss3(k,uSeed+301+uFrm*97);
    sx+=g.xy*uDisp.y;
  }

  AN=uAn; if(uMode!=3&&uMode!=9&&uMode!=18&&uMode<25&&uRep<=1.0001&&uMirror==0) CY=AN.z;
  vec3 c=vec3(0.); vec2 ab=sx/${REF}.*uAberr+fr/${REF}.; bool split=uAberr>0.||(uGlass>=0&&uGl2.z>0.);
  float lb=LQI*uLqB.w, ld=uLqB.z*.55; int nt=uLq>=0&&LQI>0.&&(lb>.001||(ld>0.&&dot(LQO,LQO)>4.))?14:1;
  if(nt==1) c=shade(sx,ab,split);
  else { // un solo giro fa sfocatura e arcobaleno insieme: ogni campione è un colore dello spettro
    float j=h3(ivec2(floor(tx0/TXPX+.001)),uSeed+1450).x; vec3 W=vec3(0.);
    for(int i=0;i<14;i++){ float t=(float(i)+.5)/14., a=(float(mod(float(i)*5.,14.))+j)*2.3999632, R=sqrt((float(mod(float(i)*5.,14.))+.5)/14.); vec3 w=ld>0.?max(1.-abs(t-vec3(0.08,.5,.92))*2.2,0.):vec3(1.);
      c+=w*shade(sx+LQO*(t-.5)*ld*1.5+vec2(cos(a),sin(a))*R*lb*lb*170.,ab,false); W+=w; }
    c/=W;
  }

  if(uGlass>=0 && uGlHi>0.) c=clamp(c+(hi>0.?(1.-c)*.55+.06:c*.8)*hi*uGlHi,0.,1.);

  if(uTo.x>0.) c=mix(c,mix(uToA,uToB,clamp((luma(c)-.5)*uTo.y+.5,0.,1.)),uTo.x);
  if(uIri.x>0.){
    float l=luma(c); vec2 k=tx/uIri.z; vec3 r=.5+.5*cos(6.2831853*(l*uIri.y+gn(k,uSeed+651)*.8+gn(k*2.2+3.,uSeed+652)*.3+vec3(0.,.33,.67)));
    r=mix(vec3(luma(r)),r,.72); vec3 m=mix(vec3(l),c,.45)*(.62+.8*r); c=clamp(mix(c,mix(m,1.-(1.-m)*(1.-r*.3),smoothstep(.3,.95,l)),uIri.x*smoothstep(.02,.4,l)*(1.-.75*(max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b))))),0.,1.);
  }
  if(uLeak.x>0.){
    vec2 e=(px/uRes-.5)*2.; float d=dot(e,uLeak.zw)/(abs(uLeak.z)+abs(uLeak.w)), t=dot(e,vec2(-uLeak.w,uLeak.z));
    float g=smoothstep(1.-uLeak.y*1.7,1.08,d+gn(vec2(t*1.1,d*.6),uSeed+661)*.6*uLeak.y+gn(vec2(t*.45,3.),uSeed+662)*.5)*uLeak.x;
    vec3 k=mix(uLeakC,vec3(1.,.93,.78),smoothstep(.55,1.15,g)); c=1.-(1.-c)*(1.-k*min(g*1.15,1.));
  }

  AN=vec3(0.);
  if(uVig.x!=0.){
    float d=length((px/uRes-.5)*2.)*.7072;
    float v=smoothstep(uVig.y-uVig.z*.6,uVig.y+uVig.z*.6+.02,d)*abs(uVig.x);
    c=mix(c,uVig.x<0.?vec3(1.):c*c*.12,v);
  }

  if(uPix>=0){
    float l=luma(c), k=(1.-uPx1.z)*mix(1.,.25+.85*sqrt(clamp(l,0.,1.)),uPx2.x), aa=TXPX*.7;
    vec2 h=ps*.5*k, q=abs(pc); float d;
    if(uPix==1||uPix==6) d=(length(pc/h)-1.)*min(h.x,h.y);
    else if(uPix==2) d=(q.x/h.x+q.y/h.y-1.)*min(h.x,h.y)*.7071;
    else if(uPix==3){ q/=ps; d=(max(q.x,dot(q,vec2(.5,.8660254)))-.5*k)*min(ps.x,ps.y); }
    else if(uPix==4){ vec2 t=pc/ps; d=max(max(t.x,t.y)-1./3.,-(t.x+t.y)*.7071-.2357)*min(ps.x,ps.y)+(1.-k)*min(ps.x,ps.y)*.22; }
    else { vec2 r=q-h; d=max(r.x,r.y); }
    float m=(uPx1.z<=0.&&uPx2.x<=0.&&uPix!=1&&uPix!=2&&uPix!=6)?1.:1.-smoothstep(-aa,aa,d);
    if(uPx2.w>0.){ float g=tw(h3(pid,uSeed+613).x)-.5; c=clamp(c+(g>0.?1.-c:c)*g*uPx2.w*.9,0.,1.); }
    if(uPix==6&&uPx2.z!=0.){ vec2 t=pc/h; float r2=min(dot(t,t),1.), z=sqrt(1.-r2), g=dot(vec3(t*sign(uPx2.z),z),vec3(-.42,-.62,.66)), a=abs(uPx2.z); c=clamp(c*(1.+(g-.5)*a*1.25)+a*(.1*max(g,0.)+pow(max(g,0.),26.)*.42)*(.25+l),0.,1.); }
    else if(uPx2.z!=0.){ vec2 t=pc/ps; float g=-(t.x+t.y); float ed=smoothstep(-min(ps.x,ps.y)*.09,0.,d); c=clamp(c+(g*.34+ed*sign(g)*.2*min(1.,abs(g)*3.))*uPx2.z*(.35+.65*l),0.,1.); }
    c=mix(mix(c,uPxBg.rgb,uPxBg.a),c,m);
  }
  if(uGlyN>0){
    float l=clamp((luma(c)-.5)*uGlyC.w+.5,0.,.9999); int gi=uGly[int(l*float(uGlyN))]; vec2 k=fract(tx/uGlyC.xy)*vec2(6.,7.)-vec2(.5,1.); float m=0., o=TXPX/uGlyC.x*6.*.33;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 q=floor(k+vec2(float(x),float(y))*o); if(q.x>=0.&&q.x<5.&&q.y>=0.&&q.y<5.) m+=float((gi>>(24-int(q.y)*5-int(q.x)))&1); }
    vec3 ink=mix(c*min(1.35,1./max(max(c.r,max(c.g,c.b)),.05)),uGlyI.rgb,uGlyI.a); c=mix(mix(c,uGlyB.rgb,uGlyB.a),ink,m/9.);
  }

  if(uHalf>=0){
    float l=clamp((luma(c)-.5)*uHt.w+.5,0.,1.); vec3 o=c;
    if(uHalf<2||uHalf>3){
      float m, w=TXPX/uHt.x*.75, r=.5*(1.-l)+.02; vec2 k=vec2(uHt.y*tx.x+uHt.z*tx.y,-uHt.z*tx.x+uHt.y*tx.y)/uHt.x;
      if(uHalf==0) m=dotMask(tx,atan(uHt.z,uHt.y),1.-l);
      else if(uHalf==6){ // incrocio: una seconda e terza trama entrano nelle ombre
        vec2 k2=turn(k,1.05), k3=turn(k,-.62); float q=1.-l;
        m=1.-smoothstep(-w,w,abs(fract(k.y)-.5)-.36*smoothstep(.08,.55,q)); m=max(m,1.-smoothstep(-w,w,abs(fract(k2.y)-.5)-.36*smoothstep(.36,.8,q))); m=max(m,1.-smoothstep(-w,w,abs(fract(k3.y)-.5)-.4*smoothstep(.6,1.,q)));
      } else {
        float y=uHalf==1?k.y:uHalf==4?k.y+sin(k.x*.42)*.9+gn(k*.032,uSeed+671)*5.5:length(k);
        m=1.-smoothstep(r-w,r+w,abs(fract(y)-.5));
      }
      o=uHtInk.a>.5?mix(uHtPap,uHtInk.rgb,m):mix(mix(c,vec3(1.),.42),c*mix(.45,.8,l),m);
    }
    else if(uHalf==2){
      vec2 q=vec2(uHt.y*tx.x+uHt.z*tx.y,-uHt.z*tx.x+uHt.y*tx.y)/uHt.x*6.2831853;
      float g=.5*(cos(q.x)+cos(q.y))+.35*cos(q.x*.5)*cos(q.y*.5);
      float k=clamp(uHt.x/TXPX*.5-.6,0.,1.)*(.35+.65*(1.-abs(2.*l-1.)));
      o=c*(1.+g*.34*k*uHt.w)+g*.035*k*uHt.w;
    }
    else {
      float a=atan(uHt.z,uHt.y); vec3 i=1.-c; float k=min(i.x,min(i.y,i.z)); i=(i-k)/max(1.-k,1e-3); k=clamp((k-.12)*uHt.w,0.,1.);
      float mc=dotMask(tx,a+.262,i.x*uHt.w), mm=dotMask(tx+3.1,a+1.309,i.y*uHt.w), my=dotMask(tx+7.7,a,i.z*uHt.w), mk=dotMask(tx+5.3,a+.785,k);
      o=vec3(.985,.975,.95)*mix(vec3(1.),vec3(.03,.62,.86),mc)*mix(vec3(1.),vec3(.9,.09,.5),mm)*mix(vec3(1.),vec3(1.,.9,.08),my)*mix(vec3(1.),vec3(.12),mk);
    }
    c=mix(c,clamp(o,0.,1.),uHtA);
  }

  if(uDith.x>.5){
    ivec2 k=ivec2(floor(tx/uDith.y)); float b, n=uDith.z-1.;
    if(uDith.w<.5) b=bayer(k&7); else if(uDith.w<1.5) b=h3(k,uSeed+681).x; else if(uDith.w<2.5){ vec2 q=vec2(k)*1.0471976; b=.5+.25*(cos(q.x+q.y)+cos(q.x-q.y)); b=clamp(b*.96+.02,0.,1.); } else b=(float((k.x+k.y)&3)+.5)/4.;
    b-=.5;
    if(uDiMono==1){ float l=luma(c); c=mix(uDiA,uDiB,clamp(floor(l*n+.5+b)/n,0.,1.)); }
    else c=clamp(floor(c*n+.5+b)/n,0.,1.);
  }

  if(uScr>=0){
    float q=uScrP.x, a=uScrP.y; vec2 k=tx/q; float fade=clamp(q/TXPX*.5-.5,0.,1.);
    float ln=.5+.5*cos(k.y*6.2831853);
    if(uScr==0) c*=1.-a*fade*.75*(1.-ln)+a*fade*.12;
    else {
      float x=fract(k.x)*3.; vec3 m=clamp(1.5-abs(vec3(x-.5,x-1.5,x-2.5))*1.5,0.,1.); m.r=max(m.r,clamp(1.5-abs(x-3.5)*1.5,0.,1.)); m.b=max(m.b,clamp(1.5-abs(x+.5)*1.5,0.,1.));
      float y=fract(k.y+(uScr==2?.5*mod(floor(k.x),2.):0.)); m*=smoothstep(0.,.14,y)*smoothstep(1.,.86,y);
      c=mix(c,clamp(c*m*2.1+c*c*.12,0.,1.),a*fade);
    }
    c=clamp(c,0.,1.);
  }

  if(uCgK>=0){
    if(cg>=0) c=uCgC[cg];
    if(uCgB.y>0.) c*=1.-uCgB.y*(.3*exp(-CGD*CGD/3.)+(cg<0?.16*exp(-CGD/9.):0.));
  }
  if(uSg>=0&&(uSgA.w<.5||(uSgA.w<1.5)==(cg>=0))) c=mix(c,uSgC,marks(tx));

  if(uLq>=0){
    tx=tx0; c*=1.-LQD*uLqC.y*.55; c=mix(c,mix(c*uLqT.rgb*1.12,uLqT.rgb,.42),LQI*uLqT.a);
    c*=1.-min(LQS,.6)*uLqC.x*.9; c+=(1.-c)*clamp(LQH*uLqC.x*(.55+.45*luma(c)+.2),0.,1.);
    c=clamp(c,0.,1.);
  }

  if(uPap>=0){
    vec2 x=vec2(uPa.z*tx.x+uPa.w*tx.y,-uPa.w*tx.x+uPa.z*tx.y)/uPa.y;
    float e=max(.7,TXPX/uPa.y*.75), h=paperH(x);
    vec2 g=vec2(paperH(x+vec2(e,0.))-h,paperH(x+vec2(0.,e))-h)/e;
    float sh=dot(g,uPa2.zw)*uPa.x; sh=sh/(1.+abs(sh)*.55);
    float cav=uPap==4||uPap==9?0.:clamp(h*.05,-.12,.12)*uPa.x;
    c=mix(c,c*uPaTint*.8+uPaTint*.15,uPa2.x);
    float fb2=uPa2.y>0.?fibers(x*.8+91.,uSeed+260)*uPa2.y:0.;
    c=c*(1.+sh*.62+cav)+sh*.05;
    if(fb2>0.) c=mix(c,luma(c)>.5?c*.62:c*1.25+.13,fb2*.7);
    c=clamp(c,0.,1.);
  }

  if(uGr.x>0.){
    bool ch=uGr.z>0.;
    vec4 g=grain(tx,uGr.y,uSeed+401+uFrm*97,ch);
    if(uGr.w>0.){
      vec4 g2=grain(tx+13.7,max(uGr.y*2.7,TXPX*2.),uSeed+431+uFrm*97,ch);
      g=(g+g2*uGr.w*.85)/sqrt(1.+uGr.w*uGr.w*.72);
    }
    vec3 n=mix(vec3(g.x),g.yzw,uGr.z*.85);
    float l=luma(c), t=uGr2.x, mid=sqrt(max(4.*l*(1.-l),0.));
    float r=.16+.84*mix(mid,t<0.?1.-l:l,abs(t));
    float a=uGr.x*uGrainK*r; vec3 d=n*a;
    if(uGrMode==0){ float m=max(c.r,max(c.g,c.b)); c+=d*mix(vec3(1.),c/max(m,.08),.55*smoothstep(0.,.25,m)); }
    else if(uGrMode==1){ vec3 b=clamp(.5+d*1.4,0.,1.); c=mix(2.*c*b,1.-2.*(1.-c)*(1.-b),step(.5,c)); }
    else if(uGrMode==2){ vec3 b=clamp(.5+d*1.8,0.,1.); c=(1.-2.*b)*c*c+2.*b*c; }
    else if(uGrMode==3) c*=1.-clamp(max(n,0.)*a*2.2,0.,.95);
    else c=1.-(1.-c)*(1.-clamp(max(n,0.)*a*1.8,0.,.95));
    c=clamp(c,0.,1.);
  }

  if(uDust.x>0.||uDust.z>0.){
    float m=0.;
    if(uDust.x>0.){
      vec2 k=tx/64., i=floor(k);
      for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){
        ivec2 q=ivec2(i)+ivec2(z,y); vec3 r=h3(q,uSeed+501); if(r.x>uDust.x) continue;
        vec3 r2=h3(q,uSeed+503); vec2 d=tx-(vec2(q)+r2.xy)*64.; float w=max(TXPX*.7,.35);
        if(r.y>.72){
          float an=r2.z*6.28, R=(10.+26.*r.z)*uDust.y; vec2 o=d+vec2(cos(an),sin(an))*R; float th=atan(o.y,o.x)-an;
          th=mod(th+3.14159,6.28318)-3.14159; float ln=.35+r.z*.6;
          m=max(m,(1.-smoothstep(.35*uDust.y,.35*uDust.y+w,abs(length(o)-R)))*(1.-smoothstep(ln*.7,ln,abs(th)))*.8);
        } else {
          float R=(.35+1.5*r.z*r.z)*uDust.y; d+=vec2(gn(d*.9+r2.xy*40.,3),gn(d*.9+9.,5))*R*.8;
          m=max(m,(1.-smoothstep(R,R+w,length(d)))*(.45+.55*r2.z));
        }
      }
    }
    if(uDust.z>0.){
      float k=tx.x/54., i=floor(k);
      for(int z=-1;z<=1;z++){
        ivec2 q=ivec2(int(i)+z,0); vec3 r=h3(q,uSeed+521); if(r.x>uDust.z) continue;
        float X=(float(q.x)+r.y)*54.+(tx.y*(r.z-.5)*.05)+gn(vec2(tx.y/210.,float(q.x)),uSeed+523)*5.;
        float on=smoothstep(.0,.25,gn(vec2(tx.y/(120.+300.*r.z),float(q.x)*3.7),uSeed+527));
        m=max(m,(1.-smoothstep(.2,.2+max(TXPX*.8,.5),abs(tx.x-X)))*on*(.25+.5*r.z));
      }
    }
    c=mix(c,uDust.w>0.?vec3(.97,.96,.93):vec3(.05,.045,.04),m*.85);
  }

  if(uDither8>0.){ vec3 a=h3(ivec2(floor(px/uPx)),977); c+=(a.xyz+a.yzx-1.)*.7/255.; }
  frag=vec4(clamp(c,0.,1.),1.);
}`;

/* ---------- colore ---------- */
const Color = {
  hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => v / 255); },
  rgb2hex(r) { return '#' + r.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join(''); },
  dec: v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4,
  enc: v => v <= .0031308 ? v * 12.92 : 1.055 * Math.max(v, 0) ** (1 / 2.4) - .055,
  lin2lab([r, g, b]) {
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
    const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
    const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
  },
  lab2lin([L, a, b]) {
    const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
  },
  hex2lab(h) { return Color.lin2lab(Color.hex2rgb(h).map(Color.dec)); },
  lab2hex(c) { return Color.rgb2hex(Color.lab2lin(c).map(Color.enc)); },
  lch2hex(L, C, H) { // riduce il croma finché il colore rientra in sRGB
    for (let c = C; c >= 0; c -= .004) {
      const r = Color.lab2lin([L, c * Math.cos(H), c * Math.sin(H)]);
      if (r.every(v => v > -.0005 && v < 1.0005)) return Color.rgb2hex(r.map(Color.enc));
    }
    return Color.lab2hex([L, 0, 0]);
  },
};

/* Rampa 1024 campioni in OKLab, float. m = punto medio verso la tappa successiva. */
function buildRamp(stops, space, soft) {
  const N = 1024, out = new Float32Array(N * 4);
  const st = [...stops].sort((a, b) => a.p - b.p);
  const toS = h => {
    const rgb = Color.hex2rgb(h);
    if (space === 'srgb') return rgb;
    if (space === 'linear') return rgb.map(Color.dec);
    const lab = Color.lin2lab(rgb.map(Color.dec));
    return space === 'oklch' ? [lab[0], Math.hypot(lab[1], lab[2]), Math.atan2(lab[2], lab[1])] : lab;
  };
  const cs = st.map(s => toS(s.c));
  if (space === 'oklch') { // i grigi prendono la tinta del vicino, poi arco più corto
    cs.forEach((c, i) => { if (c[1] < .015) { const n = cs.slice(i + 1).find(k => k[1] >= .015) || cs.slice(0, i).reverse().find(k => k[1] >= .015); if (n) c[2] = n[2]; } });
    for (let i = 1; i < cs.length; i++) { while (cs[i][2] - cs[i - 1][2] > Math.PI) cs[i][2] -= 2 * Math.PI; while (cs[i][2] - cs[i - 1][2] < -Math.PI) cs[i][2] += 2 * Math.PI; }
  }
  const w = Math.max(soft, .004);
  let k = 0;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    while (k < st.length - 2 && t > st[k + 1].p) k++;
    let c;
    if (t <= st[0].p) c = cs[0]; else if (t >= st[st.length - 1].p) c = cs[st.length - 1];
    else {
      const a = st[k], b = st[k + 1], u0 = (t - a.p) / Math.max(b.p - a.p, 1e-5);
      const m = Math.min(.95, Math.max(.05, a.m ?? .5));
      const u1 = u0 < m ? .5 * u0 / m : .5 + .5 * (u0 - m) / (1 - m);
      let u = Math.min(1, Math.max(0, (u1 - .5) / w + .5));
      u = u * u * (3 - 2 * u);
      c = cs[k].map((v, j) => v + (cs[k + 1][j] - v) * u);
    }
    let lab;
    if (space === 'srgb') lab = Color.lin2lab(c.map(Color.dec));
    else if (space === 'linear') lab = Color.lin2lab(c);
    else if (space === 'oklch') lab = [c[0], c[1] * Math.cos(c[2]), c[1] * Math.sin(c[2])];
    else lab = c;
    out.set([lab[0], lab[1], lab[2], 1], i * 4);
  }
  return out;
}

const MODES = ['punti', 'lineare', 'radiale', 'conico', 'seta', 'velo', 'nastri', 'sfera', 'alone', 'liquido', 'filamenti', 'isole', 'barre', 'rete', 'nuvole', 'aurora', 'acquerello', 'forme', 'tubi', 'acqua', 'paesaggio', 'marmo', 'cellule', 'cosmo', 'rilievo', 'campo', 'conchiglia'];
const MIX = ['', 'sopra', 'moltiplica', 'scolora', 'sovrapponi', 'luce', 'colore', 'ombre', 'luci', 'mappa'];

/* Dove cade l'immagine di sfondo, in px del foglio dal suo centro. Riempi: copre sempre tutto, qualunque sia la forma del foglio.
   Adatta: si vede sempre intera. Lo zoom parte da quella misura. */
function imgBox(s) {
  const m = s.img, W = s.ow || s.w, H = s.oh || s.h, a = m.rot * Math.PI / 180, C = Math.cos(a), S = Math.sin(a), c = Math.abs(C), n = Math.abs(S);
  const hx = (W * c + H * n) / 2, hy = (W * n + H * c) / 2, cover = Math.max(2 * hx / m.w, 2 * hy / m.h), fill = m.fit === 'riempi';
  const base = fill ? cover : Math.min(W / (m.w * c + m.h * n), H / (m.w * n + m.h * c)), k = Math.max(fill ? cover : 1e-4, base * m.zoom / 100); let x = m.x * W, y = m.y * H;
  if (fill) { const mx = Math.max(0, m.w * k / 2 - hx), my = Math.max(0, m.h * k / 2 - hy), u = Math.min(mx, Math.max(-mx, x * C + y * S)), v = Math.min(my, Math.max(-my, y * C - x * S)); x = u * C - v * S; y = u * S + v * C; }
  return { x, y, k, base, C, S, w: m.w * k, h: m.h * k };
}

/* Posizione delle maniglie all'istante t (0..1): orbite e giri interi, così il ciclo si chiude */
const NOSPIN = ['nuvole', 'aurora', 'acqua', 'paesaggio', 'rilievo']; // un cielo non gira su sé stesso
function poseAt(s, t) {
  const a = s.anim, T = Math.PI * 2, W = s.w, H = s.h, U = Math.sqrt(W * H), R = a.orbit / 100 * .16;
  const orb = (i, r) => { const f = i * 2.399 + s.seed, d = i % 2 ? -1 : 1, g = t * T * a.cyc * d; return [(Math.cos(g + f) - Math.cos(f)) * r * U / W, (Math.sin(g + f) - Math.sin(f)) * r * U / H]; };
  if (s.type === 'punti') return { ...s, points: s.points.map((p, i) => { const [x, y] = orb(i, R); return { ...p, x: p.x + x, y: p.y + y, a: p.a + Math.sin(t * T * a.cyc) * a.orbit * .16 * (i % 2 ? 1 : -1) }; }) };
  if (s.type === 'rete') return { ...s, mesh: s.mesh.map((p, i) => { const c = i % s.mc, r = Math.floor(i / s.mc); if (!c || !r || c === s.mc - 1 || r === s.mr - 1) return p; const [x, y] = orb(i, R * 1.5 / Math.max(s.mc - 1, s.mr)); return { ...p, x: p.x + x, y: p.y + y }; }) };
  const x = s.axis, g = NOSPIN.includes(s.type) ? 0 : t * T * a.spin, c = Math.cos(g), n = Math.sin(g), dx = (x.bx - x.ax) * W, dy = (x.by - x.ay) * H, [ox, oy] = orb(1, R * .5);
  if (!g && !R) return s;
  if (s.type === 'lineare') { const mx = (x.ax + x.bx) / 2 + ox, my = (x.ay + x.by) / 2 + oy, hx = (c * dx - n * dy) / 2 / W, hy = (n * dx + c * dy) / 2 / H; return { ...s, axis: { ax: mx - hx, ay: my - hy, bx: mx + hx, by: my + hy } }; }
  const ax = x.ax + ox, ay = x.ay + oy; return { ...s, axis: { ax, ay, bx: ax + (c * dx - n * dy) / W, by: ay + (n * dx + c * dy) / H } };
}

/* Caratteri 5x5, dal più vuoto al più pieno: una riga per carattere, 25 bit */
const bits = a => a.map(g => parseInt(g.replace(/ /g, '').replace(/\./g, '0').replace(/#/g, '1'), 2));
const GLYPHS = {
  ascii: bits(['..... ..... ..... ..... .....', '..... ..... ..... ..... ..#..', '..... ..#.. ..... ..#.. .....', '..... ..... .###. ..... .....', '..... .###. ..... .###. .....', '..... ..#.. .###. ..#.. .....', '..#.. #.#.# .###. #.#.# ..#..', '##..# ##.#. ..#.. .#.## #..##', '.#.#. ##### .#.#. ##### .#.#.', '.###. #...# #.### #.#.. .####']),
  numeri: bits(['..... ..... ..... ..... .....', '..#.. .##.. ..#.. ..#.. .###.', '##### ....# ...#. ..#.. ..#..', '.###. #...# ..##. .#... #####', '####. ....# ..##. ....# ####.', '#..#. #..#. ##### ...#. ...#.', '##### #.... ####. ....# ####.', '.###. #...# .#### ....# .###.', '.###. #.... ####. #...# .###.', '.###. #..## #.#.# ##..# .###.', '.###. #...# .###. #...# .###.']),
  segni: bits(['..... ..... ..... ..... .....', '..... ..... ..#.. ..... .....', '..... ..#.. .#.#. ..#.. .....', '..... .#.#. ..#.. .#.#. .....', '..#.. ..#.. ##### ..#.. ..#..', '#...# .#.#. ..#.. .#.#. #...#', '..#.. .###. ##### .###. ..#..', '##### #...# #...# #...# #####', '##### ##.## #...# ##.## #####', '##### ##### ##### ##### #####']),
  linee: bits(['..... ..... ..... ..... .....', '..... ..... ..... ..... #####', '....# ...#. ..#.. .#... #....', '#.... .#... ..#.. ...#. ....#', '..#.. ..#.. ..#.. ..#.. ..#..', '#...# .#.#. ..#.. .#.#. #...#', '..#.. ..#.. ##### ..#.. ..#..', '#.#.# #.#.# #.#.# #.#.# #.#.#', '#.#.# ##### #.#.# ##### #.#.#']),
};

class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.init(); this.onrestore?.(); });
    this.init();
  }
  // le immagini restano in mano nostra: se la scheda video perde il contesto si ricaricano da qui
  setImage(key, bmp) {
    const gl = this.gl; this.dropImage(key); const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, bmp); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
    this.imgs.set(key, { tex, w: bmp.width, h: bmp.height, bmp });
  }
  dropImage(key) { const o = this.imgs.get(key); if (o) { this.gl.deleteTexture(o.tex); this.imgs.delete(key); } }
  init() {
    const gl = this.gl = this.canvas.getContext('webgl2', { antialias: false, alpha: true, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.f32 = !!gl.getExtension('EXT_color_buffer_float');
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = this.prog = gl.createProgram(), v = sh(gl.VERTEX_SHADER, VERT), f = sh(gl.FRAGMENT_SHADER, FRAG);
    gl.attachShader(pr, v); gl.attachShader(pr, f); gl.bindAttribLocation(pr, 0, 'aPos'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error((gl.getShaderInfoLog(v) || '') + (gl.getShaderInfoLog(f) || '') + gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    this.u = {};
    for (let i = 0, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(pr, i); this.u[a.name.replace('[0]', '')] = gl.getUniformLocation(pr, a.name); }
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.ramp = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.ramp);
    for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
    this.rampKey = ''; this.fbo = null; const old = this.imgs; this.imgs = new Map(); if (old) for (const [k, o] of old) this.setImage(k, o.bmp);
  }

  /* o: {x,y,scale} origine in px immagine e px d'uscita per px immagine; bare: senza texture; thumb: miniatura */
  uniforms(s, w, h, o) {
    const an = o.t === undefined ? null : s.anim; if (an) s = poseAt(s, o.t);
    const gl = this.gl, u = this.u, W = s.w, H = s.h, U = Math.sqrt(W * H), P = Math.PI / 180;
    const f = (n, ...v) => { if (u[n]) gl['uniform' + v.length + 'f'](u[n], ...v); }, i = (n, v) => { if (u[n]) gl.uniform1i(u[n], v); };
    const toP = (x, y) => [(x - .5) * W / U, (y - .5) * H / U];
    f('uRes', W, H); f('uU', U); f('uOrigin', o.x, o.y); f('uPx', 1 / o.scale); f('uH', h); f('uFlip', o.flip ? 1 : 0); f('uDither8', o.float ? 0 : 1);
    f('uAn', an ? o.t * an.cyc % 1 : 0, an ? an.amt / 100 * 2.6 : 0, an && an.flow ? o.t * an.flow : 0); i('uFrm', an && an.grain ? o.frame | 0 : 0); f('uBow', s.type === 'lineare' ? s.bow / 100 * 1.2 : 0);
    const mode = MODES.indexOf(s.type); i('uMode', mode); i('uSeed', s.seed | 0);
    if (mode === 0) {
      const pts = s.points, pt = new Float32Array(MAXP * 2), co = new Float32Array(MAXP * 4), sp = new Float32Array(MAXC * 4);
      pts.forEach((q, k) => { pt.set(toP(q.x, q.y), k * 2); co.set([...Color.hex2lab(q.c), 1], k * 4); sp.set([Math.cos(q.a * P), Math.sin(q.a * P), 1 / q.rx, 1 / q.ry], k * 4); });
      i('uN', pts.length); gl.uniform2fv(u.uPt, pt); gl.uniform4fv(u.uCol, co); gl.uniform4fv(u.uShape, sp);
      f('uBg', ...Color.hex2lab(s.bg), s.bgAmt <= 0 ? 0 : (s.bgAmt / 100) ** 2 * 3.2);
      f('uBlend', .8 + (1 - s.blend / 100) * 3.2);
    } else if (mode === 13) {
      const pt = new Float32Array(MAXP * 2), co = new Float32Array(MAXP * 4);
      s.mesh.forEach((q, k) => { pt.set(toP(q.x, q.y), k * 2); co.set([...Color.hex2lab(q.c), 1], k * 4); });
      i('uN', s.mesh.length); gl.uniform2fv(u.uPt, pt); gl.uniform4fv(u.uCol, co); gl.uniform2i(u.uGrid, s.mc, s.mr);
    } else {
      const key = JSON.stringify([s.stops, s.space, s.soft]);
      if (key !== this.rampKey) {
        this.rampKey = key; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.ramp);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 1024, 1, 0, gl.RGBA, gl.FLOAT, buildRamp(s.stops, s.space, s.soft / 100));
      }
    }
    i('uRamp', 1);
    f('uAB', ...toP(s.axis.ax, s.axis.ay), ...toP(s.axis.bx, s.axis.by));
    f('uRep', Math.max(1, s.rep)); f('uSeam', s.seam / 100); i('uMirror', s.mirror ? 1 : 0); f('uRatio', s.ratio / 100);
    f('uExt', W / U, H / U); f('uSteps', s.steps); f('uStepE', Math.max(.02, s.stepe / 100)); f('uTwist', s.twist / 100 * .9); f('uFocus', s.focus / 100);
    i('uRShape', ['cerchio', 'quadro', 'rombo', 'triangolo'].indexOf(s.rshape));
    const K = { nastri: [s.ncount, s.nwave / 100, s.nedge / 100, s.nshade / 100], sfera: [s.slat / 100, s.ssoft / 100, s.satm / 100, s.ssurf / 100], alone: [s.hole / 100, s.rays / 100, .6 + s.rfreq / 100 * 9, s.asym / 100, .08 + s.fall / 100 * .9],
      liquido: [s.lband, .1 + s.lrel / 100 * 1.5, s.lgloss / 100, 0], filamenti: [s.fden / 100, (s.fglow / 100) ** 1.5, s.fdet / 100, 0], isole: [.35 + s.iamp / 100 * 1.6, s.itilt / 100, s.idet / 100, s.iline / 100], barre: [s.bn, s.boff / 100, s.bshade / 100, s.bgap / 100 * .7, ['arco', 'onda', 'casuale', 'scala'].indexOf(s.bprof)], rete: [s.msoft / 100 * .5, 0, 0, 0],
      nuvole: [s.nucov / 100, s.nudef / 100, s.nudet / 100, s.nuwind / 100, .9 + (1 - s.nusize / 100) * 4.2], aurora: [s.aufold / 100 * 1.1, s.auray / 100 * 1.5, s.auhigh / 100, s.aun],
      acquerello: [s.accov / 100, s.acedge / 100, s.acbloom / 100, .35 + s.acpig / 100, s.acn, s.acwet / 100, s.acgran / 100],
      forme: [ENUM.fkind.indexOf(s.fkind), ENUM.fstyle.indexOf(s.fstyle), s.fnum, s.fstep / 100 * 1.2, s.frot * P, s.fscale / 100, s.fglow / 100, s.fpet, s.fblur / 100],
      tubi: [ENUM.tkind.indexOf(s.tkind), s.tn, s.tw / 100, s.tamp / 100, s.tshift / 100, s.tbody / 100, s.tshade / 100],
      acqua: [s.wspark / 100, 1.2 + (1 - s.wsize / 100) * 6, s.wcol / 100, s.wrip / 100], paesaggio: [s.pn, s.ppeak / 100, s.psharp / 100, s.phaze / 100, s.psun / 100, s.phor / 100, ENUM.pkind.indexOf(s.pkind)],
      marmo: [.7 + (1 - s.msize / 100) ** 1.5 * 5, s.mcomb / 100, .25 + s.mflow / 100 * .95, s.mban, s.mdrop / 100, s.mhole / 100, s.mhalo / 100, s.mvein / 100],
      cellule: [3 + (1 - s.csize / 100) ** 1.6 * 34, s.cedge / 100 * .16, s.cirr / 100, s.cvar / 100, s.cmix / 100, s.cgrp / 100, s.cvol / 100],
      cosmo: [s.sdens / 100, s.sneb / 100, .5 + s.sbig / 100 * 1.6, s.sdust / 100, s.sdet / 100],
      rilievo: [1 + (1 - s.rsize / 100) ** 1.5 * 8, .12 + s.rhigh / 100 * 1.3, s.rdet / 100, s.rero / 100 * .9, s.rtint / 100],
      campo: [ENUM.lkind.indexOf(s.lkind), s.lnum, s.lcurv / 100, s.lthick, s.lglow / 100, s.lfade / 100],
      conchiglia: [s.hnum, s.hopen / 100, s.hcurv / 100, s.hlight / 100, s.hfill / 100] }[s.type] || [0, 0, 0, 0];
    f('uK', K[0], K[1], K[2], K[3]); f('uK2', K[4] || 0, K[5] || 0, K[6] || 0, K[7] || 0); f('uK3', K[8] || 0, 0, 0, 0);
    f('uFold', s.fold / 100 * 1.6); f('uSheen', s.sheen / 100); f('uVFreq', s.vfreq); f('uVAmp', s.vamp / 100); f('uVSharp', s.vsharp / 100); f('uVConv', s.vconv / 100);
    f('uWarp', s.warp / 100 * .9); f('uWFreq', .35 + (1 - s.wscale / 100) ** 1.6 * 5); f('uDetail', s.detail / 100); f('uStretch', s.stretch / 100);
    f('uSDir', Math.cos(s.sang * P), Math.sin(s.sang * P)); f('uSwirl', s.swirl / 100 * 7);
    f('uAdj', s.bright / 100 * .35, 1 + s.contrast / 100 * (s.contrast > 0 ? 1.2 : .8), 1 + s.sat / 100, s.hue * P);

    const im = s.img, tex = im.id && (o.thumb && this.imgs.get(im.id + ':s') || this.imgs.get(im.id) || this.imgs.get(im.id + ':s')); i('uImg', 2); i('uIm', tex ? MIX.indexOf(im.mix) : 0);
    if (tex) {
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.tex); const b = imgBox(s), bl = (im.blur / 100) ** 1.6 * .16, X = s.fx, cell = o.bare ? 0 : Math.max(X.pixel.on ? X.pixel.size * .7 : 0, X.glyph.on ? X.glyph.cell * .7 : 0, X.dither.on ? X.dither.cell * .7 : 0) * U / REF;
      const texel = tex.w / b.w; f('uImA', b.x / U, b.y / U, b.C, b.S); f('uImB', (im.flip ? -1 : 1) * U / b.w, U / b.h, bl, Math.max(0, Math.log2(Math.max(1 / o.scale, cell, bl * U * .34) * texel)));
      f('uImC', im.mix === 'solo' ? 0 : im.amt / 100, 1 + im.sat / 100, im.bright / 100 * .6, 1 + im.contrast / 100 * (im.contrast > 0 ? 1.6 : .8)); f('uImD', im.warp / 100, 0, 0, 0); i('uImCov', im.fit === 'riempi' ? 1 : 0);
    } else { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); }

    const x = s.fx, on = k => x[k].on && !o.bare, tpx = REF / U / o.scale;
    i('uGlass', on('glass') ? ENUM['fx.glass.kind'].indexOf(x.glass.kind) : -1); i('uGlProf', ENUM['fx.glass.prof'].indexOf(x.glass.prof)); f('uGl2', x.glass.wave / 100, x.glass.frost / 100, x.glass.fringe / 100, 0);
    f('uGl', x.glass.size, x.glass.refr / 100, Math.cos(x.glass.ang * P), Math.sin(x.glass.ang * P)); f('uGlHi', x.glass.hi / 100 * .8);
    f('uDisp', on('disp') ? 1 : 0, (x.disp.amt / 100) ** 1.5 * 330, x.disp.size, 0);
    f('uAberr', on('aberr') ? x.aberr.amt / 100 * .16 : 0);
    const g = x.grain;
    f('uGr', on('grain') ? g.amt / 100 * .32 : 0, g.size, g.chroma / 100, g.clump / 100); f('uGr2', g.tone / 100, 0, 0, 0);
    i('uGrMode', ['naturale', 'overlay', 'soft', 'mult', 'screen'].indexOf(g.mode));
    // un granello più piccolo del pixel d'uscita si media: l'ampiezza cala in proporzione
    f('uGrainK', o.thumb ? .55 : Math.min(1, g.size / tpx));
    const p = x.paper, la = (p.light - p.rot) * P;
    i('uPap', on('paper') ? ENUM['fx.paper.kind'].indexOf(p.kind) : -1);
    f('uPa', p.amt / 100 * .8, Math.max(p.scale / 100, .1), Math.cos(p.rot * P), Math.sin(p.rot * P)); f('uPa2', p.absorb / 100, p.fiber / 100, Math.cos(la), Math.sin(la));
    f('uPaTint', ...Color.hex2rgb(p.tint));
    const t = x.half;
    i('uHalf', on('half') ? ['punti', 'linee', 'reticolo', 'cmyk', 'onde', 'cerchi', 'incrocio'].indexOf(t.kind) : -1);
    f('uHtInk', ...Color.hex2rgb(t.ink), t.mono ? 1 : 0); f('uHtPap', ...Color.hex2rgb(t.pap));
    f('uHt', t.cell, Math.cos(t.ang * P), Math.sin(t.ang * P), t.contrast / 100); f('uHtA', t.amt / 100);
    f('uDith', on('dither') ? 1 : 0, Math.max(x.dither.cell, .5), x.dither.levels, ENUM['fx.dither.kind'].indexOf(x.dither.kind)); i('uDiMono', x.dither.mono ? 1 : 0); f('uDiA', ...Color.hex2rgb(x.dither.ink)); f('uDiB', ...Color.hex2rgb(x.dither.pap));
    const X = x.pixel, as = Math.sqrt(X.asp / 100); i('uPix', on('pixel') ? ENUM['fx.pixel.kind'].indexOf(X.kind) : -1);
    f('uPx1', X.size * as, X.size / as, X.gap / 100 * .9, ['esagoni', 'mattoni', 'bolle'].includes(X.kind) ? 0 : X.split / 100); f('uPx2', X.light / 100, X.jit / 100, X.bev / 100, X.flick / 100); f('uPxBg', ...Color.hex2rgb(X.bg), 1);
    const y = x.glyph; i('uGlyN', on('glyph') ? GLYPHS[y.kind].length : 0); if (u.uGly) gl.uniform1iv(u.uGly, GLYPHS[y.kind]);
    f('uGlyC', y.cell, y.cell * 7 / 6, 0, y.contrast / 100); f('uGlyI', ...Color.hex2rgb(y.ink), y.mono ? 1 : 0); f('uGlyB', ...Color.hex2rgb(y.bg), 1 - y.fill / 100);
    const m = x.smear; f('uSmear', on('smear') ? m.amt / 100 : 0, m.size, Math.cos(m.ang * P), Math.sin(m.ang * P)); f('uSmear2', m.radial ? 1 : 0, m.fine / 100);
    f('uIri', on('iride') ? x.iride.amt / 100 : 0, x.iride.bands, x.iride.scale * 6);
    const lk = x.leak; f('uLeak', on('leak') ? lk.amt / 100 : 0, lk.size / 100, Math.cos(lk.ang * P), Math.sin(lk.ang * P)); f('uLeakC', ...Color.hex2rgb(lk.col));
    i('uScr', on('screen') ? ENUM['fx.screen.kind'].indexOf(x.screen.kind) : -1); f('uScrP', x.screen.cell, x.screen.amt / 100);
    const tn = x.tono; f('uTo', on('tono') ? tn.amt / 100 : 0, tn.contrast / 100, 0, 0); f('uToA', ...Color.hex2rgb(tn.ink)); f('uToB', ...Color.hex2rgb(tn.pap));
    const cg = x.collage; i('uCgK', on('collage') ? ENUM['fx.collage.kind'].indexOf(cg.kind) : -1); f('uCgA', cg.amt / 100, cg.size, cg.pos / 100, cg.irr / 100); f('uCgB', cg.shift / 100, cg.cut / 100, cg.inv ? 1 : 0, cg.horiz ? 1 : 0);
    gl.uniform3fv(u.uCgC, [cg.a, cg.b, cg.c].flatMap(Color.hex2rgb));
    const sg = x.segni; i('uSg', on('segni') ? ENUM['fx.segni.kind'].indexOf(sg.kind) : -1); f('uSgA', sg.cell, sg.thick, sg.amt / 100, ENUM['fx.segni.dove'].indexOf(sg.dove)); f('uSgC', ...Color.hex2rgb(sg.ink));
    const mt = x.mat; i('uMt', on('mat') ? ENUM['fx.mat.kind'].indexOf(mt.kind) : -1); i('uMtM', mt.move ? 1 : 0); f('uMtA', mt.amt / 100, mt.size, mt.rel / 100 * 1.5, mt.gloss / 100); f('uMtB', mt.col / 100, mt.holo / 100, mt.refl / 100, mt.det / 100);
    f('uMtC', Math.cos(mt.light * P), Math.sin(mt.light * P), Math.cos(mt.rot * P), Math.sin(mt.rot * P)); f('uMtT', ...Color.hex2rgb(mt.tint));
    const lq = x.liquid, R = lq.size, hy = lq.kind === 'capsula' ? R * .5 : R, hx = (lq.kind === 'gocce' ? R : lq.kind === 'capsula' ? R * 1.3 : hy) * lq.asp / 100, rm = Math.min(hx, hy); i('uLq', on('liquid') ? ENUM['fx.liquid.kind'].indexOf(lq.kind) : -1); i('uLqN', lq.num);
    f('uLqP', (lq.x - .5) * (s.ow || s.w) * REF / U, (lq.y - .5) * (s.oh || s.h) * REF / U, Math.cos(lq.ang * P), Math.sin(lq.ang * P)); f('uLqA', hx, hy, lq.kind === 'anello' ? rm * lq.edge / 100 * .5 + 2 : lq.kind === 'bordo' ? 20 + lq.round / 100 * 260 : rm * (lq.kind === 'capsula' || lq.kind === 'lente' ? 1 : lq.round / 100), lq.gap / 100);
    f('uLqB', lq.edge / 100, lq.refr / 100, lq.disp / 100, lq.blur / 100); f('uLqC', lq.hi / 100, lq.shadow / 100, lq.zoom / 100, lq.irr / 100); f('uLqT', ...Color.hex2rgb(lq.tint), lq.tamt / 100);
    const d = x.dust; f('uDust', on('dust') ? d.amt / 100 : 0, d.size / 100, on('dust') ? d.scratch / 100 : 0, d.dark ? -1 : 1);
    const v = x.vig; f('uVig', on('vig') ? v.amt / 100 : 0, v.size / 100, Math.max(v.soft / 100, .02));
  }
  draw(s, w, h, o) { const gl = this.gl; gl.viewport(0, 0, w, h); this.uniforms(s, w, h, o); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  view(s, w, h, o) {
    if (this.lost) return;
    const c = this.canvas; if (c.width !== w) c.width = w; if (c.height !== h) c.height = h;
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null); this.draw(s, w, h, o);
  }
  target(w, h, float) {
    const gl = this.gl, k = w + 'x' + h + float;
    if (this.fbo?.k !== k) {
      if (this.fbo) { gl.deleteFramebuffer(this.fbo.f); gl.deleteTexture(this.fbo.t); }
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, float ? gl.RGBA32F : gl.RGBA8, w, h);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      this.fbo = { k, f, t };
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo.f);
  }
  /* un tassello: righe dall'alto in basso */
  tile(s, x, y, w, h, scale, { float = false, bare = false, thumb = false, t, frame } = {}) {
    const gl = this.gl; this.target(w, h, float);
    this.draw(s, w, h, { x: x / scale, y: y / scale, scale, flip: true, float, bare, thumb, t, frame });
    const buf = float ? new Float32Array(w * h * 4) : new Uint8ClampedArray(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, float ? gl.FLOAT : gl.UNSIGNED_BYTE, buf);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return buf;
  }
  thumb(s, cv, w, h, opt = {}) {
    if (this.lost) return;
    // ritaglio centrale nel formato della miniatura
    const k = Math.max(w / s.w, h / s.h), d = { ...s, w: w / k, h: h / k, ow: s.w, oh: s.h };
    cv.width = w; cv.height = h;
    cv.getContext('2d').putImageData(new ImageData(this.tile(d, 0, 0, w, h, k, { thumb: true, ...opt }), w, h), 0, 0);
  }
  async raster(s, scale, onProgress, float = false, pose) {
    const W = Math.round(s.w * scale), H = Math.round(s.h * scale), T = float ? 1024 : 2048, out = [];
    let cv, cx, f16;
    if (float) f16 = new Uint16Array(W * H * 3); else { cv = document.createElement('canvas'); cv.width = W; cv.height = H; cx = cv.getContext('2d', { alpha: false }); if (!cx) throw new Error('memoria'); }
    const n = Math.ceil(W / T) * Math.ceil(H / T); let k = 0;
    for (let y = 0; y < H; y += T) for (let x = 0; x < W; x += T) {
      const w = Math.min(T, W - x), h = Math.min(T, H - y), b = this.tile(s, x, y, w, h, scale, { float, ...pose });
      if (this.lost || this.gl.isContextLost()) throw new Error('contesto');
      if (float) for (let j = 0; j < h; j++) for (let i = 0, a = j * w * 4, o = ((y + j) * W + x) * 3; i < w; i++, a += 4, o += 3) { f16[o] = b[a] * 65535 + .5; f16[o + 1] = b[a + 1] * 65535 + .5; f16[o + 2] = b[a + 2] * 65535 + .5; }
      else cx.putImageData(new ImageData(b, w, h), x, y);
      onProgress?.(++k / n); await new Promise(r => setTimeout(r));
    }
    return { W, H, canvas: cv, data16: f16 };
  }
}
