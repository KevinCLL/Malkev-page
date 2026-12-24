// Mundo matrioska · equipo G («física imposible»)
// Mundos dentro de mundos: varios cascarones concéntricos con grosor, calados por franjas, ventanas o
// celosías, cada uno con su propio paisaje, girando a su aire alrededor de un corazón que brilla.
// Todo el cuerpo es un solo material que traza los rayos analíticamente contra las piezas (esferas huecas):
// las aberturas salen de una textura de distancias con signo (una por canal, calculada en CPU), así que hay
// paredes con grosor, bordes suavizados, sombras del sol a través de los huecos y, sobre todo, la luz del
// corazón proyectando el dibujo de cada cascarón en la cara interior del siguiente. Fuera, haces de luz que
// asoman cuando las aberturas se alinean. La variante «muñeca abierta» separa cada capa en cuenco y cúpula.

const PALETAS = {
  // cada mundo: tipo de material y colores HSL (CSS)
  oceano: { k: 0, nombre: 'océano', suelo: 'arena', liquido: 'agua', f: [1.7, 2.3], fv: 7, flora: ['palmeras', 'manglares colgantes'], fauna: ['peces voladores (marinos)', 'bandadas'], rocas: ['arcos de coral'], pals: [
    [[0.6, 0.72, 0.13], [0.52, 0.6, 0.36], [0.12, 0.4, 0.42], [0.31, 0.38, 0.24]],
    [[0.74, 0.6, 0.16], [0.79, 0.5, 0.44], [0.92, 0.35, 0.55], [0.72, 0.3, 0.36]],
    [[0.49, 0.8, 0.13], [0.46, 0.62, 0.4], [0.13, 0.5, 0.55], [0.24, 0.42, 0.3]],
  ] },
  bosque: { k: 1, nombre: 'bosque', suelo: 'tierra húmeda', liquido: 'agua', f: [1.9, 2.6], fv: 26, flora: ['bosque de copas redondas', 'helechos'], fauna: ['pastadores de musgo', 'voladores'], rocas: ['cantos con musgo'], pals: [
    [[0.4, 0.5, 0.11], [0.28, 0.5, 0.33], [0.12, 0.65, 0.5], [0.5, 0.6, 0.42]],
    [[0.03, 0.62, 0.17], [0.08, 0.72, 0.42], [0.13, 0.75, 0.5], [0.53, 0.5, 0.36]],
    [[0.77, 0.45, 0.15], [0.83, 0.45, 0.42], [0.93, 0.6, 0.62], [0.55, 0.6, 0.5]],
  ] },
  cristal: { k: 2, nombre: 'cristal', suelo: 'cristal', liquido: null, f: [1.6, 2.2], fv: 6, flora: ['cristales ramificados'], fauna: ['flotantes de vidrio'], rocas: ['prismas de cristal', 'agujas'], pals: [
    [[0.73, 0.5, 0.17], [0.77, 0.5, 0.42], [0.8, 0.55, 0.68], [0.86, 0.95, 0.72]],
    [[0.5, 0.55, 0.15], [0.49, 0.5, 0.4], [0.47, 0.5, 0.68], [0.45, 0.9, 0.7]],
    [[0.95, 0.45, 0.2], [0.97, 0.5, 0.48], [0.03, 0.6, 0.72], [0.08, 0.95, 0.72]],
  ] },
  lava: { k: 3, nombre: 'lava', suelo: 'basalto', liquido: 'lava', f: [1.8, 2.4], fv: 5.5, flora: ['ninguna'], fauna: ['reptantes de ascua'], rocas: ['columnas de basalto', 'arcos de obsidiana'], pals: [
    [[0.04, 0.2, 0.05], [0.03, 0.18, 0.15], [0.035, 1, 0.5], [0.12, 1, 0.68]],
    [[0.8, 0.25, 0.06], [0.78, 0.2, 0.16], [0.89, 0.95, 0.52], [0.95, 1, 0.78]],
    [[0.6, 0.25, 0.06], [0.6, 0.2, 0.15], [0.53, 0.95, 0.5], [0.48, 1, 0.8]],
  ] },
  metal: { k: 4, nombre: 'relojería', suelo: 'metal', liquido: null, f: [1.5, 2.0], fv: 5, flora: ['ninguna'], fauna: ['reptantes de cuerda'], rocas: ['torres de engranajes', 'columnas de cobre'], pals: [
    [[0.06, 0.45, 0.13], [0.085, 0.55, 0.42], [0.12, 0.6, 0.6], [0.12, 0.95, 0.68]],
    [[0.62, 0.2, 0.14], [0.6, 0.18, 0.44], [0.55, 0.4, 0.66], [0.52, 0.9, 0.68]],
    [[0.76, 0.22, 0.13], [0.78, 0.2, 0.42], [0.85, 0.4, 0.66], [0.9, 0.9, 0.72]],
  ] },
  hielo: { k: 5, nombre: 'hielo', suelo: 'hielo', liquido: null, f: [1.7, 2.3], fv: 4.5, flora: ['líquenes azules'], fauna: ['pastadores lanudos'], rocas: ['bloques de hielo', 'agujas heladas'], pals: [
    [[0.56, 0.45, 0.42], [0.55, 0.3, 0.72], [0.6, 0.65, 0.3], [0.52, 0.7, 0.8]],
    [[0.7, 0.35, 0.45], [0.7, 0.3, 0.74], [0.75, 0.55, 0.34], [0.8, 0.7, 0.82]],
  ] },
  dunas: { k: 6, nombre: 'desierto', suelo: 'arena', liquido: 'agua', f: [1.4, 1.9], fv: 6, flora: ['cactus', 'palmeras de oasis'], fauna: ['reptantes de arena', 'pastadores altos'], rocas: ['arcos de arenisca', 'agujas'], pals: [
    [[0.07, 0.5, 0.26], [0.1, 0.55, 0.5], [0.12, 0.6, 0.6], [0.47, 0.6, 0.4]],
    [[0.97, 0.35, 0.3], [0.02, 0.45, 0.55], [0.06, 0.55, 0.66], [0.5, 0.6, 0.45]],
  ] },
};
const CORAZONES = [
  { id: 'sol', nombre: 'un sol dorado', a: [0.122, 1, 0.6], b: [0.07, 1, 0.5], w: 5 },
  { id: 'rosa', nombre: 'una estrella rosa', a: [0.93, 0.95, 0.72], b: [0.86, 0.95, 0.56], w: 3 },
  { id: 'azul', nombre: 'una enana azul', a: [0.55, 0.95, 0.72], b: [0.61, 0.95, 0.58], w: 3 },
  { id: 'violeta', nombre: 'una perla violeta', a: [0.76, 0.95, 0.76], b: [0.73, 0.95, 0.6], w: 3 },
  { id: 'menta', nombre: 'un sol de jade', a: [0.42, 0.8, 0.68], b: [0.46, 0.9, 0.5], w: 2 },
];
const MARCOS = [
  { n: 'oro', c: [0.115, 0.62, 0.46], m: 1, w: 4 }, { n: 'cobre', c: [0.055, 0.55, 0.42], m: 1, w: 3 }, { n: 'plata', c: [0.65, 0.12, 0.62], m: 1, w: 2 },
  { n: 'hueso', c: [0.1, 0.25, 0.7], m: 0, w: 2 }, { n: 'obsidiana', c: [0.74, 0.25, 0.12], m: 1, w: 2 }, { n: 'amatista', c: [0.77, 0.4, 0.42], m: 1, w: 3 },
];

/* ---------- Geometría de las máscaras (CPU) ---------- */
function icosfera(f) {
  const t = (1 + Math.sqrt(5)) / 2;
  const un = (p) => { const l = Math.hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l]; };
  const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(un);
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const mapa = new Map(), v = [], c = [];
  const pto = (A, B, C, i, j) => { const k = f - i - j; return un([0, 1, 2].map(x => (A[x] * k + B[x] * i + C[x] * j) / f)); };
  const mete = (p) => { const k = p.map(x => Math.round(x * 5000)).join(','); if (!mapa.has(k)) { mapa.set(k, 1); v.push(p); } };
  for (const [a, b, d] of F) {
    const A = V[a], B = V[b], C = V[d];
    for (let i = 0; i <= f; i++) for (let j = 0; j <= f - i; j++) {
      mete(pto(A, B, C, i, j));
      if (i + j < f) { const p = pto(A, B, C, i, j), q = pto(A, B, C, i + 1, j), r = pto(A, B, C, i, j + 1); c.push(un([p[0] + q[0] + r[0], p[1] + q[1] + r[1], p[2] + q[2] + r[2]])); }
      if (i + j < f - 1) { const p = pto(A, B, C, i + 1, j), q = pto(A, B, C, i, j + 1), r = pto(A, B, C, i + 1, j + 1); c.push(un([p[0] + q[0] + r[0], p[1] + q[1] + r[1], p[2] + q[2] + r[2]])); }
    }
  }
  return { v, c };
}
const smax = (a, b, k) => 0.5 * (a + b + Math.sqrt((a - b) * (a - b) + k * k));
const smin = (a, b, k) => -smax(-a, -b, k);

// Devuelve f(x, y, z, lat, lon) = distancia con signo en radianes: > 0 cascarón, < 0 abertura.
function mascara(M) {
  const TAU = Math.PI * 2;
  let base;
  if (M.t === 'franjas') {
    const k = M.k / Math.PI, m = M.m || 0;
    base = (x, y, z, lat, lon) => {
      const cs = Math.max(0.05, Math.cos(lat));
      const fase = lat * k + m * lon / TAU + M.fase;
      const s = fase - Math.floor(fase);
      let d = (M.solido * 0.5 - Math.abs(s - 0.5)) / Math.hypot(k, m / (TAU * cs));
      d = smax(d, Math.abs(lat) - M.casq, 0.03);
      if (M.costillas) {
        const u = lon / TAU * M.costillas + M.fase * 3.7, g = u - Math.floor(u);
        d = smax(d, M.anchoC - Math.abs(g - 0.5) * TAU / M.costillas * cs, 0.035);
      }
      return d;
    };
  } else if (M.t === 'ventanas') {
    const S = M.set[0] === 'v' ? icosfera(+M.set.slice(1)).v : icosfera(+M.set.slice(1)).c;
    const n = S.length, P = new Float64Array(n * 3), E1 = [], E2 = [];
    S.forEach((p, i) => {
      P.set(p, i * 3);
      const a = Math.abs(p[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      let e = [p[1] * a[2] - p[2] * a[1], p[2] * a[0] - p[0] * a[2], p[0] * a[1] - p[1] * a[0]];
      const l = Math.hypot(...e); e = e.map(q => q / l);
      E1.push(e); E2.push([p[1] * e[2] - p[2] * e[1], p[2] * e[0] - p[0] * e[2], p[0] * e[1] - p[1] * e[0]]);
    });
    base = (x, y, z) => {
      let b = -2, bi = 0;
      for (let i = 0, j = 0; i < n; i++, j += 3) { const d = P[j] * x + P[j + 1] * y + P[j + 2] * z; if (d > b) { b = d; bi = i; } }
      const a = Math.acos(Math.min(1, b));
      let r = M.r, der = 0;
      if (M.lob) {
        const e = E1[bi], g = E2[bi];
        const ph = Math.atan2(g[0] * x + g[1] * y + g[2] * z, e[0] * x + e[1] * y + e[2] * z);
        r = M.r * (1 + M.amp * Math.cos(M.lob * ph)); der = M.r * M.amp * M.lob * Math.sin(M.lob * ph) / Math.max(a, 0.06);
      }
      return (a - r) / Math.sqrt(1 + der * der);
    };
  } else if (M.t === 'celosia') {
    const S = M.set[0] === 'v' ? icosfera(+M.set.slice(1)).v : icosfera(+M.set.slice(1)).c;
    const n = S.length, P = new Float64Array(n * 3);
    S.forEach((p, i) => P.set(p, i * 3));
    base = (x, y, z) => {
      let d1 = -2, d2 = -2, i1 = 0, i2 = 0;
      for (let i = 0, j = 0; i < n; i++, j += 3) {
        const d = P[j] * x + P[j + 1] * y + P[j + 2] * z;
        if (d > d1) { d2 = d1; i2 = i1; d1 = d; i1 = j; } else if (d > d2) { d2 = d; i2 = j; }
      }
      const l = Math.hypot(P[i1] - P[i2], P[i1 + 1] - P[i2 + 1], P[i1 + 2] - P[i2 + 2]);
      const e = Math.asin(Math.min(1, (d1 - d2) / l));
      let d = M.w - e;
      if (M.ojo) d = smax(d, M.ojo - Math.acos(Math.min(1, d1)), 0.02); // disco en el centro de cada celda
      return d;
    };
  } else if (M.t === 'anillo') {
    base = (x, y, z, lat) => {
      let d = M.w - Math.abs(lat);
      if (M.cruz) d = smax(d, M.w * 0.8 - Math.abs(Math.asin(Math.max(-1, Math.min(1, x)))), 0.05);
      return d;
    };
  } else { // cuenco | cupula
    const sg = M.t === 'cupula' ? 1 : -1;
    base = (x, y, z, lat, lon) => {
      let d = sg * lat - 0.004;
      if (M.almenas) d -= 0.035 * smax(-0.9, Math.min(0.9, Math.cos(lon * M.almenas) * 2.5), 0.2) + 0.03;
      if (M.arcos) { // una fila de arcos cerca del borde
        const u = lon / TAU * M.arcos, g = (u - Math.floor(u) - 0.5) * TAU / M.arcos * Math.cos(lat);
        const yy = sg * lat - 0.27;
        const a = yy > 0 ? Math.hypot(g, yy) : Math.max(Math.abs(g), -yy - 0.1);
        d = smin(d, a - M.anchoA, 0.015);
      }
      return d;
    };
  }
  if (!M.boca) return base;
  const [bx, by, bz] = M.boca.d, br = M.boca.r;
  return (x, y, z, lat, lon) => smin(base(x, y, z, lat, lon), Math.acos(Math.max(-1, Math.min(1, x * bx + y * by + z * bz))) - br, 0.04);
}

function* texturaMascaras(THREE, track, masks, W, H) {
  const half = THREE.DataUtils.toHalfFloat;
  const data = new Uint16Array(W * H * 4).fill(half(1));
  const cl = new Float64Array(W), sl = new Float64Array(W), lo = new Float64Array(W);
  for (let i = 0; i < W; i++) { lo[i] = ((i + 0.5) / W - 0.5) * Math.PI * 2; cl[i] = Math.cos(lo[i]); sl[i] = Math.sin(lo[i]); }
  for (const [c, M] of masks.entries()) {
    const f = mascara(M);
    for (let j = 0; j < H; j++) {
      if ((j & 15) === 0) yield 'aberturas';
      const lat = ((j + 0.5) / H - 0.5) * Math.PI, cs = Math.cos(lat), y = Math.sin(lat);
      for (let i = 0; i < W; i++) data[(j * W + i) * 4 + c] = half(Math.max(-1, Math.min(1, f(cs * cl[i], y, cs * sl[i], lat, lo[i]))));
    }
  }
  yield 'aberturas';
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return track(t);
}

/* ---------- GLSL ---------- */
// Trazado de las piezas: lo comparten el cuerpo y los haces de fuera.
const PIEZAS_GLSL = /* glsl */`
uniform sampler2D uSdf;uniform mat3 uRot[NP];uniform vec4 uCen[NP];uniform vec4 uGeo[NP];uniform vec4 uCh[NP];
float sdk(int k,vec3 d){
  vec3 q=uRot[k]*d;
  vec2 uv=vec2(atan(q.z,q.x+1e-7)*0.15915494+0.5,asin(clamp(q.y,-1.0,1.0))*0.31830989+0.5);
  return dot(textureLod(uSdf,uv,0.0),uCh[k]);
}
// fracción de la luz del corazón que llega a p (radial: solo importan los cascarones de dentro)
float radial(vec3 p,float pen){
  float v=1.0;
  for(int j=0;j<NP;j++){
    vec3 o=p-uCen[j].xyz;float r=length(o);
    if(r>uGeo[j].y)v*=1.0-smoothstep(-pen,pen,sdk(j,o/r));
  }
  return v;
}
`;

const RUIDO_G = /* glsl */`
// ruido simplex con su gradiente (xyz) y su valor (w): relieve sin evaluar el ruido tres veces
vec4 snG(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  vec3 ns=0.142857142857*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 nr=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=nr.x;p1*=nr.y;p2*=nr.z;p3*=nr.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);vec4 m2=m*m;vec4 m4=m2*m2;
  vec4 px=vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3));vec4 t=m2*m*px;
  return 105.0*vec4(-8.0*(t.x*x0+t.y*x1+t.z*x2+t.w*x3)+m4.x*p0+m4.y*p1+m4.z*p2+m4.w*p3,dot(m4,px));
}
vec4 fbmG(vec3 p){
  vec4 s=vec4(0.0);float a=0.5,n=0.0,f=1.0;
  for(int i=0;i<OCT;i++){vec4 g=snG(p);s+=a*vec4(g.xyz*f,g.w);n+=a;p=p*2.03+vec3(1.7,9.2,4.1);f*=1.5;a*=0.5;}
  return s/n;
}
`;

const VERT = /* glsl */`
uniform vec3 uLightDir;varying vec3 vPos;varying vec3 vCam;varying vec3 vL;varying vec3 vClip;
void main(){
  mat4 inv=inverse(modelMatrix);
  vPos=position;vCam=(inv*vec4(cameraPosition,1.0)).xyz;vL=(inv*vec4(uLightDir,0.0)).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
  vClip=vec3(gl_Position.zw,projectionMatrix[3][2]);
}`;

const FRAG = /* glsl */`
uniform vec3 uLightColor;uniform float uTime;
uniform vec4 uW[NM];uniform vec3 uPal[NM4];uniform vec3 uRoca[NM];uniform vec3 uAire[NM];uniform vec3 uCorL;
uniform vec4 uCor;uniform vec3 uCorA;uniform vec3 uCorB;uniform vec3 uMarco;uniform float uMetal;
uniform float uCiv;uniform vec3 uCivColor;uniform vec3 uSeed;uniform float uCenefa;uniform vec3 uHazC;
varying vec3 vPos;varying vec3 vCam;varying vec3 vL;varying vec3 vClip;
#RUIDO
#RUIDOG
#PIEZAS
// luz que llega a p desde la dirección D (a distancia m) atravesando las aberturas
float luz(vec3 p,vec3 D,float m,float pen){
  float v=1.0;
  for(int j=0;j<NP;j++){
    vec3 o=p-uCen[j].xyz;float R=0.5*(uGeo[j].x+uGeo[j].y);
    float b=dot(o,D),q=b*b-dot(o,o)+R*R;if(q<=0.0)continue;q=sqrt(q);
    for(int c=uMxCero;c<2;c++){float a=c==0?-b-q:-b+q;if(a>0.002&&a<m){float e=0.01+pen*a;v*=1.0-smoothstep(-e,e,sdk(j,(o+D*a)/R));}}
    if(v<0.01)break;
  }
  return v;
}
// (pv, pn: celdas y ruido de las ciudades, que se piden aquí para no repetir esas funciones)
void mundo(int m,vec3 q,float lod,vec3 pv,vec3 pn,out vec3 alb,out vec3 g,out float esp,out vec3 emi,out vec3 vc,out float nc){
  vec4 W=uW[m];vec3 c0=uPal[m*4],c1=uPal[m*4+1],c2=uPal[m*4+2],c3=uPal[m*4+3];
  vec3 se=vec3(W.w,W.w*0.7+3.1,-W.w*0.6);int K=int(W.x+0.5);
  vec4 f=fbmG(q*W.y+se);float h=f.w*0.5+0.5;
  vec3 vo=vec3(0.0);vc=vec3(1.0);nc=0.0;float fino=0.0,otro=0.0;
  for(int j=uMxCero;j<2;j++){if(j==1&&uCiv<0.5)break;vec3 v=voronoi(j==0?q*W.z+se.zxy+vec3(f.w,-f.w,f.w*0.6)*(K==1?0.1:0.45):pv);if(j==0)vo=v;else vc=v;}
  for(int j=uMxCero;j<3;j++){
    if(j==1&&K>1)continue;if(j==2&&uCiv<0.5)break;
    float r=snoise(j==0?q*W.y*7.0+se.yzx:j==2?pn:K==0?q*W.y*vec3(0.8,1.7,0.8)+se.yzx+f.w*0.9+vec3(uTime*0.012,0.0,0.0):q*W.y*1.7+se.yxz);
    if(j==0)fino=r;else if(j==1)otro=r;else nc=r;
  }
  float bo=vo.y-vo.x;vec3 id=hash33(vo.z*(K==2?vec3(97.0,31.0,13.0):vec3(71.0)))-0.5;
  g=f.xyz*0.035;esp=0.0;emi=vec3(0.0);
  if(K==0){ // océano con islas y nubes
    float ti=smoothstep(0.545,0.557,h);
    vec3 mar=mix(c1,c0,smoothstep(0.54,0.36,h))+c1*0.45*smoothstep(0.50,0.545,h);
    alb=mix(mar,mix(c2,c3,smoothstep(0.56,0.66,h+0.05*fino)),ti);
    g*=ti*2.0;esp=0.9*(1.0-ti);
    float nu=otro+0.42*fino+0.25*f.w;
    float cl=smoothstep(0.22,0.85,nu);alb=mix(alb,vec3(0.7,0.72,0.78),cl*0.85);esp*=1.0-cl;g*=1.0-cl;
  }else if(K==1){ // bosque de copas redondas y ríos
    float copa=1.0-smoothstep(0.0,0.62,vo.x);
    alb=mix(c0,c1,clamp(h*1.7-0.45+0.35*(vo.z-0.5),0.0,1.0))*(0.42+0.9*mix(0.5,copa,lod));
    alb=mix(alb,c2*(0.5+0.7*copa),smoothstep(0.15,0.4,otro)*step(0.7,vo.z)*0.8*lod);
    float rio=smoothstep(0.016,0.006,abs(h-0.47));alb=mix(alb,c3*0.55,rio);esp=rio*0.8;g*=(1.0-rio)*1.6;
  }else if(K==2){ // cristal facetado
    float n=0.5+id.x;
    alb=mix(c0,mix(c1,c2,n),(0.35+0.65*smoothstep(0.0,0.25,bo))*(0.4+0.6*h));
    g=id*1.1;esp=1.8;emi=c3*smoothstep(0.045,0.0,bo)*0.3;
  }else if(K==3){ // corteza y lava
    alb=mix(c0,c1,h+0.15*fino);
    float ca=smoothstep(0.32,0.6,h);
    float gr=smoothstep(0.10,0.0,bo)*(0.15+0.85*ca),po=smoothstep(0.63,0.75,h+0.05*fino);
    emi=mix(c2,c3,clamp(gr*gr*0.6+po*0.35,0.0,1.0))*(gr*1.2+po*(0.8+0.3*fino))*(0.92+0.08*sin(uTime*0.7+vo.z*20.0));
    g*=1.6*(1.0-po);
  }else if(K==4){ // relojería: placas, engranajes y remaches
    float pl=step(0.5,fract(vo.z*7.13));
    float an=smoothstep(0.35,0.65,0.5+0.5*sin((pl>0.5?vo.x:bo)*46.0));
    alb=mix(c0,c1,0.3+0.45*vo.z+0.25*an*lod);
    alb=mix(alb,c0*0.45,smoothstep(0.06,0.02,bo));
    float di=smoothstep(0.31,0.29,vo.x)*pl;alb=mix(alb,c2,di*(0.3+0.6*step(0.5,fract(vo.x*9.0))));
    g=vec3(0.0);esp=1.3;emi=c3*smoothstep(0.02,0.0,abs(bo-0.1))*0.7*step(0.6,fract(vo.z*3.7));
  }else if(K==5){ // placas de hielo con grietas
    alb=mix(c0,c1,smoothstep(0.32,0.62,h*0.75+0.28*vo.z+0.06*fino));
    float gr=smoothstep(0.05,0.012,bo);float fi=smoothstep(0.9,0.99,1.0-abs(fino))*smoothstep(0.45,0.6,h);
    alb+=c1*0.18*smoothstep(0.14,0.05,bo);alb=mix(alb,c2,gr*0.85+fi*0.35*lod);
    esp=1.2*(1.0-gr);g=g*1.4+id*0.12;
  }else{ // dunas peinadas y oasis
    float s=fract(dot(q,vec3(4.0,9.0,3.0))*1.5+f.w*1.5+0.05*fino);float on=s<0.72?s/0.72:(1.0-s)/0.28;
    alb=mix(c0,mix(c1,c2,smoothstep(0.42,0.68,h)),0.3+0.7*mix(0.5,on,lod));
    float oa=smoothstep(0.29,0.275,h);float bq=smoothstep(0.33,0.29,h)*(1.0-oa);
    alb=mix(alb,vec3(0.05,0.13,0.05),bq);alb=mix(alb,c3*0.8,oa);esp=oa;g*=1.4;
  }
}
// ciudades: núcleos con trama de calles, halo y carreteras; nada de confeti. fp = tamaño del píxel en radianes
float ciudad(vec3 n,float nv,vec3 se,float fp,vec3 p,vec3 v,float ru){
  if(nv<0.5)return 0.0;
  float hay=step(nv<1.5?0.8:nv<2.5?0.6:nv<3.5?0.42:nv<4.5?0.25:0.1,fract(v.z*17.31));
  float tam=mix(0.13,0.30,fract(v.z*7.77))*(nv<1.5?0.7:nv<2.5?0.8:nv<4.5?1.0:1.25);
  float d=v.x/tam+0.4*ru;
  vec3 g=n*78.0,c=floor(g),l=fract(g)-0.5;float h=hash13(c+se);
  float pt=step(0.22+0.55*smoothstep(0.1,1.1,d),h)*smoothstep(0.52,0.12,length(l));
  pt=mix(0.16,pt,1.0-smoothstep(0.4,1.2,fp*78.0));
  float r=hay*(exp(-d*d*3.0)*0.16+(1.0-smoothstep(0.75,1.25,d))*pt*1.1);
  if(nv>2.5){float ca=smoothstep(0.03,0.0,v.y-v.x)*smoothstep(0.5,0.2,fp*30.0);r+=ca*(0.35+0.65*step(0.45,fract(dot(p,vec3(3.1,2.3,1.7))*3.0)))*(nv>3.5?0.45:0.26);}
  return r*(nv<1.5?0.4:1.0);
}
vec3 nucleo(vec3 p,vec3 rd){
  vec3 n=normalize(p-uCor.xyz);float mu=max(-dot(n,rd),0.0);
  vec4 g=vec4(0.0),g2=g;for(int j=uMxCero;j<2;j++){g2=snG(j==0?n*3.6+vec3(0.0,uTime*0.06,0.0):n*8.0+g.xyz*0.12-vec3(uTime*0.04,0.0,0.0));if(j==0)g=g2;}
  float w=0.5+0.5*(g.w*0.6+g2.w*0.4);
  vec3 c=mix(uCorB,uCorA,smoothstep(0.25,0.75,w))*(0.9+0.75*w);
  c=mix(c,vec3(1.0),0.18*mu*mu*w);
  return c*(1.35+0.5*mu)*(0.96+0.04*sin(uTime*0.8));
}
float pxg;
vec3 sombrear(vec4 h,vec3 ro,vec3 rd,vec3 L){
  vec3 p=ro+rd*h.x;
  if(h.w>2.5)return nucleo(p,rd);
  int k=int(h.z+0.5);int m=int(uCen[k].w+0.5);
  vec3 o=p-uCen[k].xyz;float r=length(o);vec3 d=o/r;vec3 q=uRot[k]*d;
  float R=uGeo[k].x,ri=uGeo[k].y,fw=uGeo[k].z;float s=0.0;
  bool pared=h.w>1.5,dentro=h.w>0.5&&!pared;
  // vuelta −1: la distancia al borde; las otras cuatro, hacia dónde cae
  vec3 gs=vec3(0.0),t1=normalize(cross(d,abs(d.y)<0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0))),t2=cross(d,t1);vec4 dg=vec4(0.0);
  for(int j=uMxCero-1;j<4;j++){
    vec3 a=j<0?vec3(0.0):(j<2?t1:t2)*((j&1)==0?0.014:-0.014);float v=sdk(k,d+a);
    if(j<0){s=v;if(!pared&&s>=fw*1.4)break;}else if(j==0)dg.x=v;else if(j==1)dg.y=v;else if(j==2)dg.z=v;else dg.w=v;
  }
  if(pared||s<fw*1.4){gs=t1*(dg.x-dg.y)+t2*(dg.z-dg.w);gs/=max(length(gs),1e-4);}
  float fp=pxg*h.x/max(R*max(-dot(d,rd),0.25),0.05);
  vec3 qc=q*(0.45+0.55*R),sc=uSeed+float(m)*7.0,pc=qc*(uCiv<2.5?6.5:5.5)+sc,vc;float nc;
  vec3 alb,g,emi;float esp;mundo(m,q,1.0-smoothstep(0.35,1.0,fp*uW[m].z),pc,qc*13.0+sc.zxy,alb,g,esp,emi,vc,nc);
  vec3 go=g*uRot[k];vec3 roca=uRoca[m];
  vec3 N;float metal=0.0;
  if(pared){
    // corte del cascarón: vetas por profundidad, tierra arriba y canto del marco
    float z=clamp((r-ri)/(R-ri),0.0,1.0);
    float ve=sin(z*17.0+dot(q,vec3(5.0,3.0,4.0))+1.7*sin(dot(q,vec3(9.0,-7.0,5.0))));
    vec3 cr=roca*(0.62+0.22*ve);cr=mix(cr,alb*0.9,smoothstep(0.80,0.88,z));
    float mr=smoothstep(0.90,0.93,z)+smoothstep(0.09,0.06,z);
    alb=mix(cr,uMarco,mr);metal=mr*uMetal;emi*=smoothstep(0.55,0.95,z)*0.8;esp=metal;N=normalize(-gs+0.0001*d);
  }else{
    float sg=dentro?-1.0:1.0;
    if(dentro){alb=mix(roca*(0.75+0.35*alb.g),alb,0.42);emi*=0.55;esp*=0.4;}
    N=normalize(d*sg-(go-d*dot(go,d))*1.0);
    // marco alrededor de las aberturas: un cordón pulido
    float mr=smoothstep(fw,fw*0.93,s);
    if(mr>0.0){
      float u=clamp(s/fw,0.0,1.0);
      N=normalize(mix(N,normalize(d*sg+gs*(u-0.5)*-2.4*smoothstep(0.0,0.12,abs(u-0.5))),mr));
      alb=mix(alb,uMarco,mr);emi*=1.0-mr;metal=mr*uMetal;esp=mix(esp,0.35+uMetal*1.4,mr);
    }
  }
  // cenefa pintada de las muñecas: flores y puntos en banda junto al borde
  if(uCenefa>0.5&&h.w<0.5){
    float la=asin(clamp(q.y,-1.0,1.0));float y=(abs(la)-0.2)/0.155;
    if(abs(y)<1.25){
      float u=atan(q.z,q.x+1e-7)*uCenefa/6.2831853;vec2 z=vec2(fract(u)-0.5,y*0.5);z.x*=6.2831853/uCenefa*cos(la)/0.31;
      float id=mod(floor(u),2.0);float a=atan(z.y,z.x+1e-7),rr=length(z);
      float fl=smoothstep(0.03,0.0,rr-(0.27+0.09*cos(a*(id>0.5?5.0:6.0)+uTime*0.0)));
      float cn=smoothstep(0.03,0.0,rr-0.1);
      float hj=smoothstep(0.04,0.0,abs(rr-0.40)-0.02)*step(0.35,abs(sin(a*2.0)));
      float li=smoothstep(0.035,0.0,abs(abs(y)-1.08)-0.035);
      vec3 cf=id>0.5?uCorA*0.62:uPal[m*4+2];
      float bn=smoothstep(1.12,1.06,abs(y));
      alb=mix(alb,uRoca[m]*0.42,bn*0.85);emi*=1.0-bn;
      alb=mix(alb,cf,fl);alb=mix(alb,uMarco*1.1,max(cn,li));alb=mix(alb,uPal[m*4+1]*0.9,hj*(1.0-fl));
      N=normalize(mix(N,d,bn));esp=mix(esp,0.7,bn);
    }
  }
  // luz del sol a través de los huecos y luz del corazón
  float nl=dot(N,L);float sol=0.0;
  vec3 C=uCor.xyz-p;float dc=length(C);C/=dc;
  float cae=0.62/(0.34+dc*dc*0.9);
  float vis=0.0,cor=0.0;
  for(int j=uMxCero;j<2;j++){
    if(j==0?dot(h.w<0.5?d:N,L)<=-0.05:h.w<=0.5)continue;
    float v=luz(p+N*0.004,j==0?L:C,j==0?9.0:dc-uCor.w,j==0?0.03:0.075);
    if(j==0)vis=v;else cor=v*(pared?0.30+0.55*max(dot(N,C),0.0):max(dot(N,C),0.0));
  }
  sol=max(nl,0.0)*vis;
  float amb=uGeo[k].w*(h.w<0.5?1.0:0.8);
  if(pared)amb+=0.10*(1.0-(r-ri)/(R-ri));
  vec3 lz=uLightColor*sol*1.08+uCorL*(cor*cae*1.1+amb);
  vec3 col=alb*(lz+vec3(0.012,0.012,0.02));
  if(h.w<0.5){float fr=pow(max(1.0-max(-dot(d,rd),0.0),0.0),3.0);col+=uAire[m]*fr*(uLightColor*0.55*smoothstep(-0.25,0.5,dot(d,L))*mix(1.0,vis,step(0.01,uGeo[k].w))+uCorL*uGeo[k].w*1.6)*(1.0-metal*0.7);}
  // reflejos: del sol y del corazón (los marcos y el agua)
  vec3 H=normalize(L-rd);float es=pow(max(dot(N,H),0.0),mix(48.0,90.0,metal));
  vec3 tn=mix(vec3(1.0),alb*1.7,step(3.5,uW[m].x)*step(uW[m].x,4.5));
  col+=uLightColor*es*esp*0.5*vis*mix(tn,uMarco*1.8,metal)*step(0.0,nl);
  if(metal>0.01){
    vec3 Rf=reflect(rd,N);float hz=0.5+0.5*dot(Rf,L);
    col+=uMarco*metal*(uLightColor*(0.04+0.22*hz*hz*(0.25+0.75*vis))+uCorA*(amb*1.2+0.12*max(dot(Rf,C),0.0)));
  }
  // resplandor que se cuela por el canto de las aberturas
  float canto=exp(-max(s,0.0)/0.022);
  if(h.w<0.5)col+=uCorA*canto*(0.05+0.16*uGeo[k].w*4.0+0.10*(1.0-sol));
  col+=emi*(h.w<0.5?1.0:0.8);
  // civilización: ciudades en las capas y faroles en el borde de las aberturas
  if(uCiv>0.5&&h.w<1.5){
    float noche=dentro?0.75:1.0-smoothstep(0.02,0.3,sol);
    float tierra=uW[m].x<0.5?1.0-min(esp*1.1,1.0):1.0;
    float lu=ciudad(qc,uCiv,sc,fp,pc,vc,nc)*tierra*(1.0-metal);
    vec3 cg=q*R*(uCiv>2.5?34.0:22.0);vec3 ce=floor(cg);vec3 lo=fract(cg)-0.5;
    float fa=smoothstep(0.34,0.05,length(lo))*step(uCiv>3.5?0.25:uCiv>2.5?0.45:0.7,hash13(ce+uSeed))*smoothstep(fw*0.6,fw*1.2,s)*smoothstep(fw*4.0,fw*1.6,s);
    if(uCiv<1.5)fa*=0.25;
    col+=uCivColor*(lu*1.25*noche+fa*(0.35+1.25*noche));
  }
  return col;
}
vec4 H1,H2;
void cand(float t,float a,float k,float ty){
  if(a<0.02||t<=0.0)return;
  if(t<H1.x){H2=H1;H1=vec4(t,a,k,ty);}else if(t<H2.x)H2=vec4(t,a,k,ty);
}
void main(){
  vec3 ro=vCam,dv=vPos-vCam;float dl=length(dv);vec3 rd=dv/dl;vec3 L=normalize(vL);
  float px=max(length(fwidth(rd)),1e-5)*0.62;pxg=px*1.6;
  H1=vec4(1e4,0.0,0.0,0.0);H2=H1;
  float te=1e4,tx=0.0;
  for(int k=0;k<NP;k++){
    vec3 o=ro-uCen[k].xyz;float R=uGeo[k].x,r=uGeo[k].y,fk=float(k);
    float b=dot(o,rd),c=dot(o,o);float D=b*b-c+R*R;if(D<=0.0)continue;
    D=sqrt(D);float t0=-b-D,t3=-b+D;if(t3<=0.0)continue;
    te=min(te,max(t0,0.0));tx=max(tx,t3);
    float d2=b*b-c+r*r;bool ci=d2>0.0;d2=ci?sqrt(d2):0.0;
    float t1=ci?-b-d2:t3,t2=-b+d2;
    float w0=px*max(t0,0.0)/max(D,0.05),w3=px*t3/max(D,0.05);
    // cortes: 0, cara de fuera; 1, su pared; 2, cara de dentro; 3, su pared (las paredes, solo si la cara está abierta ahí)
    float sa=0.0,aa=0.0,ta=0.0;
    for(int c=uMxCero;c<4;c++){
      if(c>1&&!ci)break;bool pa=(c&1)==1;if(pa&&aa>=0.99)continue;
      float t=c==0?t0:c==1?t1:c==2?t2:t3,w=c<2?w0:w3;
      float sn=sdk(k,(o+rd*t)/(ci&&(c==1||c==2)?r:R)),an=smoothstep(-w,w,sn);
      cand(pa?mix(ta,t,clamp(-sa/max(sn-sa,1e-4),0.02,1.0)):t,an,fk,pa?2.0:c==0?0.0:1.0);
      sa=sn;aa=an;ta=t;
    }
  }
  vec3 oc=ro-uCor.xyz;float bc=dot(oc,rd),b2=max(dot(oc,oc)-bc*bc,0.0);
  {float w=px*-bc;float a=smoothstep(uCor.w+w,uCor.w-w,sqrt(b2));cand(-bc-sqrt(max(uCor.w*uCor.w-b2,0.0)),a,float(NP),3.0);}
  vec3 col=vec3(0.0);float al=0.0;
  for(int i=0;i<2;i++){
    vec4 h=i==0?H1:H2;if(h.y<=0.0||al>0.985)break;
    col+=sombrear(h,ro,rd,L)*h.y*(1.0-al);al+=h.y*(1.0-al);
  }
  // aire iluminado por el corazón: halo analítico y haces radiales muestreados
  float tf=min(H1.y>0.5?H1.x:H2.y>0.0?H2.x:tx,tx);
  if(tf>te){
    float bb=sqrt(b2+0.004);float ha=(atan((tf+bc)/bb)-atan((te+bc)/bb))/bb;
    float dt=(tf-te)/float(PASOS);
    float ji=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
    float gl=ha*0.016*smoothstep(1.0,0.35,sqrt(b2));
    #ifndef ABIERTA
    float su=0.0;
    for(int i=0;i<PASOS;i++){vec3 p=ro+rd*(te+(float(i)+0.2+0.6*ji)*dt);vec3 c=p-uCor.xyz;su+=radial(p,0.06)/(0.12+dot(c,c));}
    gl+=su*dt*0.17;
    #endif
    #ifdef SIN_HACES
    gl*=smoothstep(1.0,0.45,sqrt(b2));
    #endif
    col+=uHazC*gl;al=max(al,clamp(gl*0.3,0.0,1.0));
  }
  if(al<0.004)discard;
  // profundidad real del punto visto (para que lo que flota entre capas quede bien colocado)
  float th=H1.y>0.5?H1.x:H2.x;
  if(th<1e3){float sg=th/dl;gl_FragDepth=clamp((vClip.z+sg*(vClip.x-vClip.z))/(sg*vClip.y)*0.5+0.5,0.0,1.0);}else gl_FragDepth=0.999999;
  gl_FragColor=vec4(col,min(al,1.0));
  #include <colorspace_fragment>
}`;

const FRAG_HACES = /* glsl */`
uniform vec4 uCor;uniform vec3 uHazC;uniform float uRe;uniform float uFz;uniform float uTime;
varying vec3 vPos;varying vec3 vCam;varying vec3 vL;varying vec3 vClip;
#PIEZAS
void main(){
  vec3 ro=vCam;vec3 rd=normalize(vPos-vCam);
  float b=dot(ro,rd),c=dot(ro,ro),D=b*b-c+uRe*uRe;if(D<=0.0)discard;
  D=sqrt(D);float t0=max(-b-D,0.0),t1=-b+D;
  // hasta el primer cascarón que toca el rayo
  for(int k=0;k<NP;k++){
    vec3 o=ro-uCen[k].xyz;float q=dot(o,rd);float d=q*q-dot(o,o)+uGeo[k].x*uGeo[k].x;
    if(d>0.0){float t=-q-sqrt(d);
      #ifdef ABIERTA
      if(t>0.0&&t<t1&&sdk(k,(o+rd*t)/uGeo[k].x)>0.0)t1=t;
      #else
      if(t>0.0)t1=min(t1,t);
      #endif
    }
  }
  if(t1<=t0)discard;
  float dt=(t1-t0)/float(PASOS);float su=0.0;
  float ji=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
  for(int i=0;i<PASOS;i++){
    vec3 p=ro+rd*(t0+(float(i)+0.25+0.5*ji)*dt);float r=length(p-uCor.xyz);
    #ifdef ABIERTA
    float v=radial(p,0.14);
    #else
    // la primera capa recorta el haz; las de dentro lo encienden más o menos según se alineen
    float v=1.0,v0=1.0;vec3 n=p/r;
    for(int j=0;j<NP;j++){float a=1.0-smoothstep(-0.09,0.04,sdk(j,n));if(j==0)v0=a;else v*=a;}
    v=v0*(0.45+2.6*v);
    #endif
    su+=v*smoothstep(uRe,uRe*0.6,r)*exp(-max(r-1.0,0.0)*2.6)/(0.12+r*r);
  }
  vec3 col=uHazC*su*dt*0.2*uFz*smoothstep(uRe,uRe*1.25,sqrt(c));
  gl_FragColor=vec4(1.0-exp(-col),1.0);
  #include <colorspace_fragment>
}`;

const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export default {
  id: 'matrioska',
  nombre: 'Mundo matrioska',
  familia: 'extremo',
  zonas: ['habitable', 'exterior'],
  peso: 6,
  descripcionCorta: 'Mundos dentro de mundos: cascarones calados que giran a su aire alrededor de un corazón de luz.',
  epitetos: ['Matrioska', 'de las Siete Pieles', 'Anidado', 'Encajado', 'Muñeca Rusa', 'de Puertas Adentro', 'Calado', 'del Corazón Encendido', 'Capa a Capa'],
  radioKm: [3500, 11000],
  lunas: [0, 4],
  lunaPesos: { rocosa: 4, helada: 3, cristal: 2, metalica: 2, exotica: 1 },
  civilizacion: [22, 18, 20, 20, 12, 8],
  zonasGravedad: ['invertida', 'ligera', 'invertida', 'corredor'], // en la cara de dentro de cada capa, abajo es arriba

  spec(rng, base) {
    const hsl = base.hsl;
    const jit = ([h, s, l], dh = 0.012, dl = 0.02) => hsl(h + rng.range(-dh, dh), s * rng.range(0.92, 1.08), Math.max(0.02, l + rng.range(-dl, dl) * (l > 0.2 ? 1 : 0.4)));
    const variante = rng.weighted([['franjas', 22], ['ventanas', 20], ['celosia', 22], ['muneca', 22], ['astrolabio', 14]]);
    const NOM = { franjas: 'Franjas', ventanas: 'Ventanas', celosia: 'Celosía', muneca: 'Muñeca abierta', astrolabio: 'Astrolabio' };

    // Mundos de fuera adentro: sin repetir, y lo que arde mejor cerca del corazón
    const fuera = rng.weighted([['oceano', 5], ['bosque', 4], ['hielo', 3], ['dunas', 3], ['metal', 2], ['cristal', 2]]);
    const resto = ['oceano', 'bosque', 'cristal', 'lava', 'metal', 'hielo', 'dunas'].filter(x => x !== fuera);
    const nCapas = variante === 'astrolabio' ? rng.int(4, 5) : variante === 'muneca' ? 3 : rng.int(3, 4);
    const capas = [fuera];
    while (capas.length < nCapas) {
      const ult = capas.length === nCapas - 1;
      const x = ult && resto.includes('lava') && rng.chance(0.55) ? 'lava' : rng.pick(resto.filter(r => r !== 'lava' || ult));
      capas.push(x); resto.splice(resto.indexOf(x), 1);
    }
    const morado = rng.chance(0.24);
    const mundos = capas.map((id) => {
      const M = PALETAS[id];
      let ip = rng.int(0, M.pals.length - 1);
      if (morado) ip = { oceano: 1, bosque: 2, cristal: 0, lava: 1, metal: 2, hielo: 1, dunas: 1 }[id];
      const c = M.pals[ip];
      return { id, k: M.k, c: c.map(x => jit(x)), f: rng.range(M.f[0], M.f[1]), fv: M.fv * rng.range(0.9, 1.15), s: rng.range(-40, 40), roca: jit([c[0][0] + rng.range(-0.05, 0.05), 0.22, 0.4], 0.02, 0.05), aire: hsl(M.k === 3 ? c[2][0] : M.k === 1 ? c[3][0] : M.k === 6 ? c[2][0] : c[1][0], 0.7, 0.66) };
    });
    let cor = rng.weighted(CORAZONES.map(c => [c, c.w]));
    if (morado && rng.chance(0.6)) cor = CORAZONES[rng.pick([1, 3])];
    const marco = rng.weighted(MARCOS.map(m => [m, m.w]));

    // Radios, grosores y máscaras
    const masks = [], piezas = [];
    const R0 = 1, paso = rng.range(0.13, 0.155);
    const radios = capas.map((_, i) => variante === 'astrolabio' ? R0 - paso * i : (nCapas === 4 ? [1, 0.785, 0.575, 0.38] : [1, 0.735, 0.465])[i] * (i ? rng.range(0.975, 1.02) : 1));
    const grosor = variante === 'astrolabio' ? rng.range(0.035, 0.05) : rng.range(0.05, 0.07);
    const rot = (i, vel) => ({ ej: i === 0 ? [0, 1, 0] : rng.dir(), vel: vel * (i % 2 ? -1 : 1), q: [rng.range(-0.5, 0.5), rng.range(0, 6.28), rng.range(-0.5, 0.5)] });
    let cenefa = 0, extent = 1.06, lift = 0;
    // calado de los cascarones de dentro: más macizo cuanto más hondo
    const interior = (i) => {
      const k = i === 1 ? 1 : 0.86;
      return rng.weighted([
        [() => ({ t: 'ventanas', set: 'v1', r: rng.range(0.34, 0.4) * k, lob: rng.pick([0, 0, 5]), amp: 0.13 }), 4],
        [() => ({ t: 'ventanas', set: 'c1', r: rng.range(0.235, 0.275) * k, lob: rng.pick([0, 0, 4]), amp: 0.13 }), 3],
        [() => ({ t: 'franjas', k: rng.int(3, 4), m: 0, solido: rng.range(0.6, 0.68), casq: 1.2, fase: 0.5 * (i % 2), costillas: rng.int(3, 5), anchoC: rng.range(0.09, 0.14) }), 3],
        [() => ({ t: 'franjas', k: rng.range(1.0, 1.7), m: rng.int(2, 4) * rng.sign(), solido: rng.range(0.6, 0.68), casq: 1.12, fase: rng(), costillas: 0, anchoC: 0 }), 3],
        [() => ({ t: 'celosia', set: 'v1', w: rng.range(0.2, 0.25), ojo: 0 }), 2],
      ])();
    };

    if (variante === 'franjas') {
      const modo = rng.pick(['monda', 'aros', 'helice']); // monda = piel de naranja en una sola tira
      capas.forEach((_, i) => {
        masks.push(i > 0 ? interior(i)
          : modo === 'aros' ? { t: 'franjas', k: rng.int(3, 5), m: 0, solido: rng.range(0.4, 0.52), casq: rng.range(1.15, 1.32), fase: rng.pick([0, 0.5]), costillas: rng.int(3, 6), anchoC: rng.range(0.05, 0.08) }
            : { t: 'franjas', k: modo === 'monda' ? rng.int(3, 5) : rng.range(1.0, 2.2), m: (modo === 'monda' ? 1 : rng.int(3, 5)) * rng.sign(), solido: rng.range(0.45, 0.55), casq: rng.range(1.18, 1.32), fase: rng(), costillas: 0, anchoC: 0 });
        piezas.push({ R: radios[i], r: radios[i] - grosor * (1 - i * 0.12), c: [0, 0, 0], m: i, ch: i, ...rot(i, 0.045 + 0.03 * i) });
      });
    } else if (variante === 'ventanas') {
      const lob = rng.pick([0, 0, 5, 6, 4]);
      const set0 = rng.pick(['v1', 'c1', 'c1']);
      capas.forEach((_, i) => {
        const M = i > 0 ? interior(i) : { t: 'ventanas', set: set0, r: (set0 === 'v1' ? 0.5 : 0.335) * rng.range(0.84, 0.94), lob, amp: rng.range(0.1, 0.17) };
        if (i === 0 && rng.chance(0.45)) { const d = [rng.range(-0.4, 0.4), rng.range(0, 0.6), 1], l = Math.hypot(...d); M.boca = { d: d.map(x => x / l), r: rng.range(0.62, 0.82) }; }
        masks.push(M);
        piezas.push({ R: radios[i], r: radios[i] - grosor * (1.15 - i * 0.12), c: [0, 0, 0], m: i, ch: i, ...rot(i, 0.04 + 0.03 * i) });
      });
    } else if (variante === 'celosia') {
      capas.forEach((_, i) => {
        const tipo = i > 0 ? 'int' : rng.weighted([['hex', 4], ['tri', 3], ['flor', 3]]);
        const M = tipo === 'int' ? interior(i)
          : tipo === 'hex' ? { t: 'celosia', set: rng.pick(['v2', 'v3']), w: rng.range(0.05, 0.07), ojo: rng.chance(0.4) ? rng.range(0.06, 0.09) : 0 }
            : tipo === 'tri' ? { t: 'celosia', set: rng.pick(['c1', 'c2']), w: rng.range(0.05, 0.068), ojo: 0 }
              : { t: 'ventanas', set: rng.pick(['v2', 'v3']), r: 0, lob: rng.pick([5, 6, 3]), amp: rng.range(0.16, 0.24) };
        if (tipo === 'flor') M.r = (M.set === 'v2' ? 0.265 : 0.175) * rng.range(0.86, 0.96);
        masks.push(M);
        piezas.push({ R: radios[i], r: radios[i] - grosor * (0.95 - i * 0.12), c: [0, 0, 0], m: i, ch: i, ...rot(i, 0.045 + 0.035 * i) });
      });
    } else if (variante === 'muneca') {
      const esc = rng.range(0.94, 1.12);
      const L = [1.04 * esc, 0.6 * esc, 0.25 * esc];
      lift = L[0]; extent = 1 + lift / 2 + 0.03; cenefa = 2 * rng.int(7, 11);
      const arcos = rng.chance(0.5);
      masks.push({ t: 'cuenco', almenas: rng.chance(0.35) ? rng.int(10, 18) : 0 }, { t: 'cupula' }, { t: 'cupula', arcos: arcos ? rng.int(12, 18) : 0, anchoA: 0.055 });
      const lad = rng.range(0, 0.1) * rng.sign();
      capas.forEach((_, i) => {
        const R = [1, 0.75, 0.52][i], g = [0.06, 0.05, 0.045][i] * rng.range(0.9, 1.15);
        const vel = 0.05 + 0.025 * i;
        piezas.push({ R, r: R - g, c: [0, -lift / 2, 0], m: i, ch: 0, ej: [0, 1, 0], vel: vel * (i % 2 ? -1 : 1), q: [0, rng.range(0, 6.28), 0] });
        piezas.push({ R, r: R - g, c: [lad * (2 - i) * 0.6, L[i] - lift / 2, 0], m: i, ch: i === 2 ? 2 : 1, ej: [0, 1, 0], vel: vel * (i % 2 ? 1 : -1), q: [rng.range(-0.09, 0.09), rng.range(0, 6.28), rng.range(-0.09, 0.09)], bob: [rng.range(0.012, 0.025), rng.range(0, 6.28), rng.range(0.35, 0.55)] });
      });
    } else {
      let az = rng.range(0, 6.28);
      capas.forEach((_, i) => {
        masks.push({ t: 'anillo', w: rng.range(0.13, 0.19) * (1 + i * 0.12), cruz: i > 0 && rng.chance(0.25) });
        const th = i === 0 ? rng.range(0.2, 0.5) : rng.range(0.6, 1.35);
        const n = [Math.sin(th) * Math.cos(az), Math.cos(th), Math.sin(th) * Math.sin(az)];
        const e = [-Math.sin(az + 0.6), rng.range(-0.3, 0.3), Math.cos(az + 0.6)]; // eje de cabeceo, casi en el plano del aro
        az += rng.range(2.0, 2.8);
        piezas.push({ R: radios[i], r: radios[i] - grosor, c: [0, 0, 0], m: i, ch: Math.min(i, 3), ej: e, vel: (0.06 + 0.022 * i) * (i % 2 ? -1 : 1), n, q: [0, rng.range(0, 6.28), 0] });
      });
      if (masks.length > 4) masks.length = 4;
    }
    const rUlt = variante === 'muneca' ? 0.52 : radios[nCapas - 1];
    const corR = variante === 'astrolabio' ? Math.min(0.24, rUlt * 0.45) : variante === 'muneca' ? 0.17 : Math.max(0.12, (rUlt - grosor) * rng.range(0.36, 0.46));

    const visual = {
      variante, atmo: null, rings: variante === 'muneca' || variante === 'astrolabio' ? false : 0.1, ringHue: marco.c[0], extent, spin: 0,
      tilt: rng.range(-0.22, 0.22), civColor: jit(cor.id === 'sol' ? [0.5, 0.7, 0.75] : [0.11, 0.9, 0.7]),
      mundos, piezas, masks, corR, corY: variante === 'muneca' ? -lift / 2 + 0.09 : 0,
      corA: jit(cor.a, 0.01, 0.01), corB: jit(cor.b, 0.01, 0.01), marco: jit(marco.c, 0.008, 0.02), metal: marco.m,
      anchoM: variante === 'astrolabio' ? 0.032 : rng.range(0.022, 0.034), cenefa, haces: variante === 'astrolabio' ? rng.range(0.38, 0.5) : rng.range(0.85, 1.25),
      seedOff: [rng.range(-30, 30), rng.range(-30, 30), rng.range(-30, 30)],
    };

    const nombres = capas.map(c => PALETAS[c].nombre);
    const lista = nombres.slice(0, -1).join(', ') + ' y ' + nombres[nombres.length - 1];
    const O = PALETAS[fuera], P0 = mundos[0].c;
    const radioKm = Math.round(rng.range(3500, 11000));
    const alinea = rng.int(3, 340);
    return {
      meta: {
        radioKm,
        temperatura: Math.round(rng.range(-20, 34)),
        gravedad: +rng.range(0.35, 0.95).toFixed(2),
        duracionDia: +rng.range(14, 60).toFixed(1),
        habitabilidad: Math.round(rng.range(35, 82)),
        atmosfera: rng.pick(['una distinta en cada capa; en los huecos se mezclan y huelen a tormenta y a horno', 'templada por dentro, fresca por fuera, con corriente en las aberturas', 'de nitrógeno y oxígeno, servida en raciones: cada capa guarda la suya']),
        descripcion: [
          '{nombre} es un mundo que lleva otro dentro, que lleva otro dentro: ' + lista + ', y en el centro ' + cor.nombre + ' que alumbra a todos.',
          'Cada cascarón gira a su ritmo; cuando las aberturas coinciden, la luz del corazón sale disparada al espacio como la de un faro.',
          'Desde {lugar} se ve pasar por debajo, despacio, el mundo siguiente, con sus nubes, sus luces y sus propios problemas.',
          'Los cartógrafos de {nombre} no dibujan mapas: pliegan papeles unos dentro de otros y luego no saben volver a cerrarlos.',
          'La sonda entró por una abertura, salió por otra y juró haber visitado cuatro planetas. Solo gastó combustible para uno.',
          'De noche el calado proyecta su dibujo sobre las capas de dentro, y un continente entero amanece con forma de estrella.',
          'Es la clase de planeta que uno abre con cuidado, por si dentro hay otro más pequeño mirando.',
        ],
        lugares: ['el Borde de la Primera Capa', 'el Mirador de los Mundos de Abajo', 'la Puerta que Pasa', 'el Embarcadero del Hueco', 'la Costura', 'la Última Muñeca', 'el Techo del Segundo Mundo'],
        leyendas: [
          'Cuentan que la capa más pequeña de todas cabe en la palma de la mano, y que alguien la lleva en el bolsillo sin saberlo.',
          'Cada ' + alinea + ' días todas las aberturas se alinean sobre {lugar}: la gente apaga las luces, saca sillas a la calle y pide un deseo en voz baja.',
          'Hay quien sostiene que nuestro propio universo es la capa siguiente, y que lo que llamamos estrellas son agujeros en el cascarón de fuera.',
          'Un relojero de {lugar} intentó dar cuerda al mundo entero. Dicen que desde entonces va dos minutos adelantado.',
          'En {lugar} se guarda una muñeca de madera con siete muñecas dentro; en la última hay un papel que dice «sigue tirando».',
        ],
        civFrases: [
          'Los transbordadores cruzan de una capa a otra cuando pasan las aberturas; quien pierde el suyo espera leyendo al siguiente giro.',
          'Las familias se reparten por capas: los abuelos fuera, por las vistas; los jóvenes dentro, por el calor y la música.',
          'En los bordes de los huecos hay faroles, barandillas y puestos de caldo: es donde de verdad pasa la vida.',
          'Sus casas tienen dos ventanas: una hacia el cielo y otra hacia el mundo de abajo, por si los vecinos necesitan azúcar.',
          'El deporte nacional es lanzar cometas de una capa a otra y recogerlas una vuelta después.',
        ],
        extras: {
          Variante: NOM[variante],
          Capas: `${nCapas}: ${lista}`,
          'Corazón': `${cor.nombre} de ${fmt(corR * radioKm * 2 / 10) * 1 ? fmt(Math.round(corR * radioKm * 2 / 10) * 10) : fmt(corR * radioKm * 2)} km`,
          'Alineación de aberturas': `cada ${alinea} días`,
        },
        superficie: {
          caminable: true, plataforma: null, suelo: O.suelo,
          paleta: fuera === 'oceano' ? [P0[1], P0[2], P0[3], mundos[0].roca] : [P0[0], P0[1], P0[2], P0[3]],
          rugosidad: +rng.range(0.35, 0.65).toFixed(2), relieve: +rng.range(0.3, 0.6).toFixed(2),
          biomas: [`cascarón de ${O.nombre}`, 'borde del abismo', `vistas al ${nombres[1]} de abajo`],
          liquido: O.liquido ? { tipo: O.liquido, color: fuera === 'oceano' ? P0[1] : P0[3], nivel: fuera === 'oceano' ? 0.55 : 0.2 } : null,
          cielo: { dia: hsl(cor.a[0] + 0.5, 0.35, 0.55), horizonte: visual.corA, noche: 0x0a0716, estrellasDeDia: false },
          niebla: { color: visual.corA, densidad: 0.22 }, luzAmbiente: visual.corB,
          emisivo: { color: visual.corA, intensidad: 0.6 },
          flora: O.flora, rocas: [...O.rocas, 'arcos calados en el borde', 'torres con faroles', 'columnas entre capas'],
          particulas: ['luciérnagas', 'polen'], clima: ['viento que sube de las aberturas', 'niebla en los huecos'],
          sonido: ['eco de los mundos de dentro', 'crujido lento de cascarones'], fauna: O.fauna, vida: +rng.range(0.3, 0.65).toFixed(2),
        },
      },
      visual,
    };
  },

  *build(v, ctx) {
    const { THREE, track } = ctx;
    const nivel = ctx.detail.nivel, low = nivel === 'baja';
    const C = (h) => new THREE.Color(h);
    // en «baja» se quita una capa intermedia si hay cuatro (no en muñeca ni astrolabio)
    let P = v.piezas;
    if (low && P.length === 4) P = [P[0], P[1], P[3]];
    const NP = P.length, NM = v.mundos.length;
    const sdf = yield* texturaMascaras(THREE, track, v.masks, low ? 256 : 512, low ? 128 : 256);
    const uP = {
      uSdf: { value: sdf },
      uRot: { value: P.map(() => new THREE.Matrix3()) },
      uCen: { value: P.map(p => new THREE.Vector4(p.c[0], p.c[1], p.c[2], p.m)) },
      uGeo: { value: P.map((p, i) => new THREE.Vector4(p.R, p.r, v.anchoM / Math.sqrt(p.R), v.variante === 'muneca' ? (p.m === 0 ? 0.012 : 0.085) : v.variante === 'astrolabio' ? 0.07 : i === 0 ? 0.0 : 0.075 + 0.02 * i)) },
      uCh: { value: P.map(p => new THREE.Vector4(+(p.ch === 0), +(p.ch === 1), +(p.ch === 2), +(p.ch === 3))) },
    };
    const uCor = { value: new THREE.Vector4(0, v.corY, 0, v.corR) }, uCorA = { value: C(v.corA) };
    // la luz que baña las superficies es más blanca que el color del corazón (así cada mundo conserva su paleta)
    const abierta = !low && (v.variante === 'muneca' || v.variante === 'astrolabio') ? { ABIERTA: 1 } : {};
    const mezcla = (k) => ({ value: C(v.corA).lerp(new THREE.Color(1, 1, 1), k) }), uHazC = mezcla(0.2);
    const montar = (src) => src.replace('#RUIDO\n', ctx.NOISE_GLSL).replace('#RUIDOG\n', RUIDO_G).replace('#PIEZAS\n', PIEZAS_GLSL);

    const geo = track(v.variante === 'muneca'
      ? new THREE.CapsuleGeometry(1.07, (v.extent - 1.03) * 2, low ? 8 : 20, low ? 24 : 56)
      : new THREE.SphereGeometry(1, ctx.detail.seg, ctx.detail.seg / 2));
    const mat = track(new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: montar(FRAG),
      defines: { NP, NM, NM4: NM * 4, OCT: { alta: 6, media: 4, baja: 3 }[nivel], PASOS: { alta: 11, media: 7, baja: 4 }[nivel], ...abierta, ...(low && (v.variante === 'muneca' || v.variante === 'astrolabio') ? { SIN_HACES: 1 } : {}) },
      uniforms: {
        ...uP, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime,
        uW: { value: v.mundos.map((m, i) => new THREE.Vector4(m.k, m.f * (0.55 + 0.45 * (1 - i * 0.18)), m.fv * (0.5 + 0.5 * (1 - i * 0.18)), m.s)) },
        uPal: { value: v.mundos.flatMap(m => m.c.map(C)) }, uRoca: { value: v.mundos.map(m => C(m.roca)) }, uAire: { value: v.mundos.map(m => C(m.aire)) },
        uCor, uCorA, uCorL: mezcla(0.5), uCorB: { value: C(v.corB) }, uMarco: { value: C(v.marco) }, uMetal: { value: v.metal },
        uCiv: { value: v.civ }, uCivColor: { value: C(v.civColor) }, uSeed: { value: new THREE.Vector3(...v.seedOff) },
        uCenefa: { value: v.cenefa }, uHazC,
      },
      transparent: true, premultipliedAlpha: true, depthWrite: true,
    }));
    yield 'cuerpo'; const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'superficie';
    const root = mesh;

    // haces que salen por las aberturas alineadas
    if (!low) {
      const re = v.variante === 'muneca' ? v.extent * 1.1 : 1.6;
      const hz = new THREE.Mesh(track(new THREE.SphereGeometry(re, 48, 24)), track(new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: montar(FRAG_HACES), defines: { NP, PASOS: nivel === 'alta' ? 14 : 8, ...abierta },
        uniforms: { ...uP, uLightDir: ctx.uLightDir, uTime: ctx.uTime, uCor, uHazC, uRe: { value: re }, uFz: { value: v.haces } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      })));
      hz.name = 'haces'; hz.renderOrder = 2;
      root.add(hz);
    }

    /* ---------- transbordadores entre capas (civilización ≥ 2) ---------- */
    if (v.civ >= 2) {
      const n = Math.round([0, 0, 12, 26, 44, 64][v.civ] * (low ? 0.5 : 1));
      const a = new Float32Array(n * 4), b = new Float32Array(n * 4), r = ctx.rng;
      const cy = v.corY;
      for (let i = 0; i < n; i++) {
        const k = r.int(0, NP - 1), p = P[k];
        const d = r.dir();
        const ra = p.R * r.range(1.02, 1.08), rb = Math.max(v.corR * 1.6, p.r * r.range(0.8, 0.94));
        a.set([d[0], d[1], d[2], r()], i * 4); b.set([ra, rb, r.range(0.04, 0.12) * r.sign(), v.variante === 'muneca' ? r.range(-1, 1) * (v.extent - 1.03) + 0 * cy : 0], i * 4);
      }
      const g = track(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('aA', new THREE.BufferAttribute(a, 4)); g.setAttribute('aB', new THREE.BufferAttribute(b, 4));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
      const m = track(new THREE.ShaderMaterial({
        vertexShader: /* glsl */`
          attribute vec4 aA;attribute vec4 aB;uniform float uTime;varying float vB;
          void main(){
            float f=fract(uTime*0.035+aA.w);float s=smoothstep(0.08,0.92,abs(f*2.0-1.0));
            float r=mix(aB.y,aB.x,s);float an=uTime*aB.z+s*1.2;
            vec3 d=normalize(aA.xyz);float c=cos(an),q=sin(an);
            vec3 p=vec3(d.x*c+d.z*q,d.y,-d.x*q+d.z*c)*r+vec3(0.0,aB.w,0.0);
            vB=0.6+0.4*sin(uTime*1.3+aA.w*40.0);
            vec4 mv=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*mv;
            float es=length(modelMatrix[0].xyz);mxPunto(es*projectionMatrix[1][1]*7.5/-mv.z,1.5,9.0);
          }`,
        fragmentShader: /* glsl */`
          uniform vec3 uColor;varying float vB;
          void main(){float d=length(gl_PointCoord-0.5)*2.0;float a=exp(-d*d*5.0)-0.007;if(a<=0.0)discard;
            gl_FragColor=vec4(uColor*a*vB*1.8,1.0);
            #include <colorspace_fragment>
          }`,
        uniforms: { uTime: ctx.uTime, uColor: { value: C(v.civColor) } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      const pts = new THREE.Points(g, m);
      pts.name = 'transbordadores'; pts.renderOrder = 3;
      root.add(pts);
    }

    /* ---------- giro de cada cascarón ---------- */
    const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0), nr = new THREE.Vector3();
    const ejes = P.map(p => new THREE.Vector3(...p.ej).normalize());
    function update(dt, t) {
      for (let i = 0; i < NP; i++) {
        const p = P[i];
        qa.setFromAxisAngle(ejes[i], t * p.vel);
        if (p.n) qa.multiply(qb.setFromUnitVectors(Y, nr.set(p.n[0], p.n[1], p.n[2])));
        qa.multiply(qb.setFromEuler(e.set(p.q[0], p.q[1], p.q[2])));
        if (v.variante === 'muneca') qa.setFromEuler(e.set(p.q[0], 0, p.q[2])).multiply(qb.setFromAxisAngle(ejes[i], p.q[1] + t * p.vel));
        m4.makeRotationFromQuaternion(qa.invert());
        uP.uRot.value[i].setFromMatrix4(m4);
        if (p.bob) uP.uCen.value[i].y = p.c[1] + p.bob[0] * Math.sin(t * p.bob[2] + p.bob[1]);
      }
    }
    update(0, 0);
    return { root, mesh, update };
  },
};
