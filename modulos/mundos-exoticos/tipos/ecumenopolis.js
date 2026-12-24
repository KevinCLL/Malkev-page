// Ecumenópolis · equipo E (megaestructuras e imposibles)
// Un planeta que es una sola ciudad. El suelo es un shader con distritos (Voronoi esférico de «centros») y tres
// trazados (radial, cuadrícula y hexagonal) con jerarquía de vías; las manzanas tienen altura de verdad (se recorre
// un campo de alturas con paralaje y sombras). Encima, geometría: megatorres y arcologías que rompen la silueta,
// cúpulas-jardín, sombras alargadas, tráfico aéreo, ascensores espaciales y un anillo orbital con muelles.
// Los centros se calculan en JS y se pasan al shader, así que torres, autopistas y arcos de tráfico casan entre sí.

/* ------------------------------------------------------------------ datos */

const VAR = {
  metropolis: {
    nombre: 'Metrópolis cálida', peso: 30, mar: [0.4, 0.5], verde: [0.08, 0.15], sueno: 0, vida: 1, alto: [0.024, 0.03], torres: 1, cupulas: 0.15, pistas: 0.02, trafico: 1, nubes: [0.12, 0.3],
    paletas: [
      { id: 'ámbar', techo: [0xc2a076, 0x86593a, 0x57546a, 0xe6d4ae], luz: [0xffab4e, 0xff7f38, 0xffdfa8], via: 0xffd9a0, agua: [0x1d5563, 0x071c28], planta: [0x5f7a3c, 0x2f4a2a], cielo: 0xa6c4ea, calido: 0xff8a4c },
      { id: 'cobre', techo: [0xa9603f, 0x4f8f82, 0x6b4a40, 0xcfae90], luz: [0xff9443, 0x4fe0cc, 0xffd59a], via: 0xffc27a, agua: [0x1a6a70, 0x062430], planta: [0x6d8a4a, 0x34522e], cielo: 0x9fd4dc, calido: 0xff7a48 },
      { id: 'malva', techo: [0x8a74ae, 0xb89cc8, 0x4c4070, 0xecd4d8], luz: [0xff8fd0, 0xa97cff, 0xffc58e], via: 0xffb6e6, agua: [0x37348a, 0x0d0c34], planta: [0x5fa894, 0x2a5a60], cielo: 0xb48cff, calido: 0xff7ab8 },
      { id: 'grafito', techo: [0xb4a48e, 0x5e5a70, 0xdccaa6, 0x3c3a4a], luz: [0xffa040, 0xffc878, 0xff6f4a], via: 0xffe2b8, agua: [0x24506e, 0x08192a], planta: [0x4f6a48, 0x27402c], cielo: 0xa8b8e8, calido: 0xff8a52 },
    ],
  },
  jardin: {
    nombre: 'Ciudad jardín', peso: 24, mar: [0.41, 0.51], verde: [0.36, 0.48], sueno: 0.1, vida: 1.05, alto: [0.015, 0.021], torres: 0.55, cupulas: 1, pistas: 0.01, trafico: 0.6, nubes: [0.25, 0.42],
    paletas: [
      { id: 'terrazas', techo: [0xf0e8d6, 0xc9d6c4, 0xb58f6a, 0xe4d2b0], luz: [0xffdc8c, 0x7df5b4, 0xffb870], via: 0xffeab8, agua: [0x27a5a8, 0x0b4a66], planta: [0x7cb04a, 0x2f6e38], cielo: 0x9ad8ff, calido: 0xffa66a },
      { id: 'lavanda', techo: [0xefe6fa, 0xc8b4e2, 0x9a86bc, 0xf6e6da], luz: [0xffd8f4, 0xc79bff, 0xffe0b0], via: 0xffe6fb, agua: [0x5a78d8, 0x1d1f66], planta: [0xa57fd4, 0x5c3f96], cielo: 0xc9a4ff, calido: 0xff94c8 },
      { id: 'cerezos', techo: [0xf4ece2, 0xd8c0b4, 0x8f7a74, 0xe8d8c4], luz: [0xffbe90, 0xff86b8, 0xffe9b4], via: 0xffdcc0, agua: [0x3c9aa6, 0x123c56], planta: [0xe48aa8, 0x7d8f4c], cielo: 0xffc4d6, calido: 0xff8a7a },
    ],
  },
  puerto: {
    nombre: 'Puerto espacial', peso: 24, mar: [0.38, 0.49], verde: [0.03, 0.08], sueno: 0, vida: 1.08, alto: [0.02, 0.027], torres: 0.8, cupulas: 0.1, pistas: 0.2, trafico: 1.7, nubes: [0.08, 0.2],
    paletas: [
      { id: 'cian', techo: [0x93a6bc, 0x44627e, 0xe0e6ec, 0x2e3c54], luz: [0x5fe6ff, 0xff9a4a, 0xd8f4ff], via: 0xbdf2ff, agua: [0x1b5c86, 0x071a34], planta: [0x4a7068, 0x223c3c], cielo: 0x7cc4ff, calido: 0xff8f5a },
      { id: 'magenta', techo: [0x9484b4, 0x5c4c80, 0xdccff0, 0x3a2e54], luz: [0xff6fd2, 0x6fdcff, 0xffc890], via: 0xf0c4ff, agua: [0x40348e, 0x100a36], planta: [0x5f5494, 0x30285a], cielo: 0xd08cff, calido: 0xff6fa8 },
      { id: 'faro', techo: [0xa49a90, 0x6c6460, 0xd6cabb, 0x443c3c], luz: [0xff8a30, 0x58f0d8, 0xffe0b4], via: 0xffcf94, agua: [0x1f6a72, 0x08262e], planta: [0x5c7a50, 0x2c4632], cielo: 0xb4cce4, calido: 0xff7a40 },
    ],
  },
  dormida: {
    nombre: 'Ciudad dormida', peso: 22, mar: [0.4, 0.51], verde: [0.2, 0.3], sueno: 0.8, vida: 0.42, alto: [0.019, 0.026], torres: 0.6, cupulas: 0.25, pistas: 0.02, trafico: 0.3, nubes: [0.34, 0.5],
    paletas: [
      { id: 'hiedra', techo: [0x8f8f80, 0x6a6c62, 0xb0aa94, 0x4c5048], luz: [0xffc268, 0xffe2a0, 0x9fffd0], via: 0xffd08a, agua: [0x2c6e6a, 0x0b2a30], planta: [0x6a9440, 0x24502c], cielo: 0xa8dcc4, calido: 0xffa878 },
      { id: 'otoño', techo: [0x9c8a78, 0x6e5e54, 0xc0ae96, 0x50443e], luz: [0xffb050, 0xff8a4a, 0xffe0a8], via: 0xffc684, agua: [0x2f6a7a, 0x0c2634], planta: [0xd07a34, 0x7e3422], cielo: 0xc9b8e4, calido: 0xff8a56 },
      { id: 'bruma violeta', techo: [0x8c84a0, 0x625a78, 0xb2aac4, 0x443e56], luz: [0x8ff0e4, 0xffc27a, 0xe0b0ff], via: 0xd8c8ff, agua: [0x3d4c94, 0x12143a], planta: [0x8d66c0, 0x3f2d74], cielo: 0xbda0ff, calido: 0xff9ab8 },
    ],
  },
};
const TRAZADOS = { radial: [6, 2, 2], cuadrícula: [2, 6, 2], hexagonal: [2, 2, 6], mestizo: [1, 1, 1] };
const ARCOLOGIAS = ['babel', 'loto', 'huso', 'roque', 'trenza'];
const NH = 44;

const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/* ------------------------------------------------------------- utilidades */

// Azar propio por capas: así torres, órbita y tráfico no cambian de sitio al variar el nivel de detalle
function azar(semilla) {
  let a = semilla >>> 0;
  const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (x, y) => x + (y - x) * r(); r.int = (x, y) => Math.floor(x + (y - x + 1) * r()); r.pick = (l) => l[Math.floor(r() * l.length)];
  r.chance = (q) => r() < q; r.sign = () => (r() < 0.5 ? -1 : 1);
  r.weighted = (l) => { let x = r() * l.reduce((s, e) => s + e[1], 0); for (const [v, w] of l) if ((x -= w) <= 0) return v; return l[l.length - 1][0]; };
  r.dir = () => { const u = r() * 2 - 1, g = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); return [s * Math.cos(g), u, s * Math.sin(g)]; };
  return r;
}

// El mismo snoise del GLSL compartido, en JS: así las torres saben dónde hay mar.
function snoiseJS(x, y, z) {
  const M = (a) => a - Math.floor(a / 289) * 289, Pm = (a) => M((a * 34 + 10) * a);
  const s = (x + y + z) / 3, i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s), t = (i + j + k) / 6;
  const x0 = x - i + t, y0 = y - j + t, z0 = z - k + t;
  const gx = x0 >= y0 ? 1 : 0, gy = y0 >= z0 ? 1 : 0, gz = z0 >= x0 ? 1 : 0, lx = 1 - gx, ly = 1 - gy, lz = 1 - gz;
  const a1 = Math.min(gx, lz), b1 = Math.min(gy, lx), c1 = Math.min(gz, ly), a2 = Math.max(gx, lz), b2 = Math.max(gy, lx), c2 = Math.max(gz, ly);
  const mi = M(i), mj = M(j), mk = M(k);
  const esq = (dx, dy, dz, ox, oy, oz) => {
    const p = Pm(Pm(Pm(mk + dz) + mj + dy) + mi + dx), jj = p - 49 * Math.floor(p / 49), X = Math.floor(jj / 7), Y = Math.floor(jj - 7 * X);
    const px = X * 2 / 7 - 13 / 14, py = Y * 2 / 7 - 13 / 14, h = 1 - Math.abs(px) - Math.abs(py), sh = h <= 0 ? -1 : 0;
    let ax = px + (Math.floor(px) * 2 + 1) * sh, ay = py + (Math.floor(py) * 2 + 1) * sh, az = h;
    const n = 1.79284291400159 - 0.85373472095314 * (ax * ax + ay * ay + az * az); ax *= n; ay *= n; az *= n;
    let m = Math.max(0.5 - ox * ox - oy * oy - oz * oz, 0); m *= m;
    return m * m * (ax * ox + ay * oy + az * oz);
  };
  return 105 * (esq(0, 0, 0, x0, y0, z0) + esq(a1, b1, c1, x0 - a1 + 1 / 6, y0 - b1 + 1 / 6, z0 - c1 + 1 / 6)
    + esq(a2, b2, c2, x0 - a2 + 1 / 3, y0 - b2 + 1 / 3, z0 - c2 + 1 / 3) + esq(1, 1, 1, x0 - 0.5, y0 - 0.5, z0 - 0.5));
}

// Cuerpo de revolución con aristas vivas entre tramos. perfil: [[r, y, clase]…] de abajo arriba.
// plano = caras planas (con 4 lados es una caja). uv = (lado + fracción, y); aK = clase de material del tramo.
function torno(THREE, perfil, lados, plano) {
  const P = [], N = [], U = [], K = [], I = [], g0 = plano ? Math.PI / lados : 0;
  for (let i = 0; i < perfil.length - 1; i++) {
    const [r0, y0, k = 0] = perfil[i], [r1, y1] = perfil[i + 1], dl = Math.hypot(r1 - r0, y1 - y0);
    if (dl < 1e-6) continue;
    const nr = (y1 - y0) / dl, ny = (r0 - r1) / dl;
    for (let j = 0; j < lados; j++) {
      const a0 = j / lados * Math.PI * 2 + g0, a1 = (j + 1) / lados * Math.PI * 2 + g0, am = (a0 + a1) / 2, b = P.length / 3;
      for (const [a, r, y, u] of [[a0, r0, y0, j], [a1, r0, y0, j + 0.9999], [a1, r1, y1, j + 0.9999], [a0, r1, y1, j]]) {
        const an = plano ? am : a, cn = plano ? Math.cos(Math.PI / lados) : 1;
        P.push(Math.sin(a) * r / cn, y, Math.cos(a) * r / cn); N.push(Math.sin(an) * nr, ny, Math.cos(an) * nr); U.push(u, y); K.push(k);
      }
      if (r1 > 1e-5) I.push(b, b + 1, b + 2); else I.push(b, b + 1, b + 2);
      if (r1 > 1e-5) I.push(b, b + 2, b + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1));
  g.setIndex(I);
  return g;
}

// Clases de tramo: 0 fachada, 1 azotea, 2 luz, 3 terraza con jardín
const TORRES = {
  escalonada: { lados: 4, p: [[1, 0], [1, 0.42, 1], [0.74, 0.42], [0.74, 0.7, 1], [0.5, 0.7], [0.5, 0.88, 2], [0.5, 0.905, 1], [0.12, 0.905], [0.03, 1.12, 2], [0, 1.14]] },
  aguja: { lados: 6, p: [[1, 0], [0.66, 0.5, 1], [0.84, 0.53, 2], [0.84, 0.56, 1], [0.56, 0.59], [0.3, 0.92, 2], [0.24, 0.95], [0.03, 1.28, 2], [0, 1.3]] },
  cilindro: { lados: 9, p: [[0.82, 0], [0.8, 0.6, 1], [1.02, 0.62, 2], [1.02, 0.66], [1.02, 0.7, 1], [0.78, 0.72], [0.7, 0.93, 1], [0.44, 0.985, 2], [0.4, 1.0, 1], [0, 1.0]] },
  cuna: { lados: 4, p: [[1, 0], [0.92, 0.2, 3], [0.7, 0.24], [0.62, 0.55, 3], [0.46, 0.58], [0.4, 0.84, 2], [0.38, 0.87, 1], [0, 0.93]] },
};
function perfilArcologia(id) {
  const p = [];
  if (id === 'babel') {
    for (let i = 0; i < 9; i++) { const r = 1 - i * 0.098, y = 1 - Math.pow(1 - i / 9, 1.25), y2 = 1 - Math.pow(1 - (i + 1) / 9, 1.25); p.push([r, y, 0], [r - 0.012, y2 - 0.012, 2], [r - 0.012, y2, i % 2 ? 3 : 1]); }
    p.push([0.1, 1, 0], [0.03, 1.2, 2], [0, 1.21]);
  } else if (id === 'loto') {
    p.push([0.5, 0, 0]);
    for (let i = 0; i < 5; i++) { const y = i * 0.19, k = 1 - i * 0.15; p.push([0.34 * k, y + 0.05, 0], [0.4 * k, y + 0.1, 1], [0.95 * k, y + 0.145, 2], [0.95 * k, y + 0.16, 3], [0.36 * k, y + 0.175, 0]); }
    p.push([0.2, 0.96, 0], [0.04, 1.14, 2], [0, 1.2]);
  } else if (id === 'huso') {
    p.push([0.62, 0, 0], [0.3, 0.16, 0], [0.24, 0.3, 0], [0.42, 0.42, 0], [0.62, 0.5, 2], [0.62, 0.53, 1], [0.44, 0.57, 0], [0.3, 0.68, 0], [0.2, 0.86, 2], [0.18, 0.88, 0], [0.02, 1.34, 2], [0, 1.36]);
  } else if (id === 'roque') { // una torre… de ajedrez
    p.push([1, 0, 0], [1, 0.07, 1], [0.86, 0.09, 2], [0.86, 0.11, 0], [0.62, 0.17, 0], [0.5, 0.36, 0], [0.47, 0.6, 1], [0.66, 0.64, 2], [0.66, 0.67, 1], [0.56, 0.7, 0], [0.74, 0.78, 0], [0.74, 0.97, 1], [0.56, 0.97, 2], [0.56, 0.86, 3], [0, 0.86]);
  } else {
    p.push([1, 0, 0], [0.62, 0.12, 3], [0.5, 0.14, 0]);
    for (let i = 0; i < 6; i++) { const y = 0.14 + i * 0.125, k = 0.5 - i * 0.055; p.push([k * 0.72, y + 0.055, 0], [k * 1.02, y + 0.11, 2], [k * 1.02, y + 0.125, 0]); }
    p.push([0.16, 0.9, 0], [0.02, 1.16, 2], [0, 1.18]);
  }
  return p;
}

/* ------------------------------------------------------------------ GLSL */

// Luz y cámara en coordenadas del planeta (vale para rotación + escala uniforme, sin invertir matrices)
const EN_LOCAL = /* glsl */`
vec3 luzLocal(){return normalize((vec4(uLightDir,0.0)*modelMatrix).xyz);}
vec3 camLocal(){return (vec4(cameraPosition-modelMatrix[3].xyz,0.0)*modelMatrix).xyz/dot(modelMatrix[0].xyz,modelMatrix[0].xyz);}
`;
// Sol sobre un punto p del espacio (radio del planeta 1): 0 dentro de la sombra del planeta; las torres altas aún ven el sol al anochecer
const SOL = /* glsl */`
float solEn(vec3 p,vec3 L){float u=dot(p,L);float d=sqrt(max(dot(p,p)-u*u,0.0));return u>0.0?1.0:smoothstep(0.992,1.006,d);}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`;

const SUELO_VERT = /* glsl */`
uniform vec3 uLightDir;varying vec3 vP;varying vec3 vCam;varying vec3 vL;
${EN_LOCAL}
void main(){vP=position;vCam=camLocal();vL=luzLocal();gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;

const SUELO_FRAG = (ctx) => /* glsl */`
uniform vec3 uLightColor;uniform float uTime;
uniform vec4 uHub[${NH}];uniform vec4 uHubB[${NH}];uniform int uNH;
uniform vec3 uSem;uniform float uMar;uniform float uVerde;uniform float uSueno;uniform float uVida;uniform float uPistas;uniform float uPaso;uniform float uAlto;uniform float uNubes;uniform float uTraf;uniform float uCanal;uniform float uCaja;uniform sampler2D uRed;
uniform vec3 uTecho[4];uniform vec3 uLuz[3];uniform vec3 uVia;uniform vec3 uAgua0;uniform vec3 uAgua1;uniform vec3 uPlanta0;uniform vec3 uPlanta1;uniform vec3 uCielo;
varying vec3 vP;varying vec3 vCam;varying vec3 vL;
${ctx.NOISE_GLSL}
${SOL}
#define AVEN 0.088
#define CALLE 0.04
#define VIA 0.0085
vec2 gMuro;float gMz;float gZ;float gPerf;vec2 gDir;vec2 gRad;float gMit;float gTipo;vec4 gRed;float gBr;
// Una manzana rectangular (f local, hs semilados, c id): x altura 0..1, y id del solar, z clase, w distancia al borde
// clases: 0 calle · 1 edificio · 2 parque · 3 avenida · 4 pista · 5 agua · 6 autopista
vec4 rectos(vec2 f,vec2 hs,vec2 c){
  float h1=h2(c+uSem.xy);gMz=h1;vec2 e=hs-abs(f);float b=min(e.x,e.y);
  gMuro=e.x<e.y?vec2(sign(f.x),0.0):vec2(0.0,sign(f.y));
  if(b<AVEN)return vec4(0.0,h1,3.0,b);
  if(h1<uVerde)return vec4(0.0,h1,2.0,b);
  float k=h1>0.76?1.0:h1>0.44?2.0:3.0;
  if(k<1.5){float q=fract(h1*37.0);return vec4((0.5+0.5*q)*(b>0.33?1.0:b>0.22?0.66:0.36),q,1.0,b>0.33?b-0.33:b>0.22?b-0.22:b-AVEN);}
  vec2 t=hs*2.0/k;vec2 g=(f+hs)/t;vec2 gi=clamp(floor(g),0.0,k-1.0);vec2 gf=(g-gi-0.5)*t;vec2 ge=t*0.5-abs(gf);float b2=min(ge.x,ge.y);
  float id=h2(c*3.7+gi*1.9+uSem.yz);gMuro=ge.x<ge.y?vec2(sign(gf.x),0.0):vec2(0.0,sign(gf.y));
  if(b2<CALLE)return vec4(0.0,id,0.0,b2);
  return vec4(0.16+0.84*id*id,id,1.0,b2-CALLE);
}
vec4 hexag(vec2 p){
  const vec2 s=vec2(1.0,1.7320508);vec4 hc=floor(vec4(p,p-vec2(0.5,1.0))/s.xyxy)+0.5;vec4 h=vec4(p-hc.xy*s,p-(hc.zw+0.5)*s);
  vec2 f=h.xy;vec2 c=hc.xy;if(dot(h.xy,h.xy)>dot(h.zw,h.zw)){f=h.zw;c=hc.zw+37.5;}
  vec2 a=abs(f);float d2=dot(a,vec2(0.5,0.8660254));float d=0.5-max(a.x,d2);
  gMuro=a.x>d2?vec2(sign(f.x),0.0):vec2(0.5*sign(f.x),0.8660254*sign(f.y));
  float h1=h2(c+uSem.xy);gMz=h1;
  if(d<AVEN*0.9)return vec4(0.0,h1,3.0,d);
  if(h1<uVerde)return vec4(0.0,h1,2.0,d);
  float q=fract(h1*37.0);
  if(h1>0.72)return vec4((0.5+0.5*q)*(d>0.34?1.0:d>0.22?0.66:0.36),q,1.0,d>0.34?d-0.34:d>0.22?d-0.22:d-AVEN*0.9);
  if(h1>0.5){if(d<0.22)return vec4(0.3+0.4*q,q,1.0,min(d-AVEN*0.9,0.22-d));return vec4(0.0,h1,2.0,d-0.22);}
  float an=atan(f.y,f.x+1e-7)/1.0471976+3.0;float si=floor(an);float w=(0.5-abs(an-si-0.5))*length(f)*1.0471976;
  float id=h2(c*3.7+si*1.9+uSem.yz);if(w<CALLE)return vec4(0.0,id,0.0,w);
  return vec4(0.16+0.84*id*id,id,1.0,min(w-CALLE,d-AVEN*0.9));
}
// manzanas en cuadrícula (tipo 1) o en anillos alrededor del centro (tipo 0), con una sola copia de rectos()
vec4 recta(vec2 p){
  vec2 f=fract(p)-0.5,hs=vec2(0.5),c=floor(p),er=vec2(1.0,0.0);
  if(gTipo<0.5){
    float r=length(p);float i=floor(r);float ns=6.0*(i+1.0);float s=(atan(p.y,p.x+1e-7)/6.2831853+0.5)*ns;float j=floor(s);
    float arc=6.2831853*(i+0.5)/ns;f=vec2(r-i-0.5,(s-j-0.5)*arc);hs=vec2(0.5,arc*0.5);c=vec2(i*13.0+3.0,j);er=p/max(r,1e-3);
  }
  vec4 o=rectos(f,hs,c);gMuro=er*gMuro.x+vec2(-er.y,er.x)*gMuro.y;return o;
}
// distancia a las autopistas del distrito: la que va al centro vecino y la que bordea el distrito
vec2 vias(vec2 q){
  float s2=dot(q,q);float u=dot(q,gDir);
  return vec2(dot(q,gRad)>0.0?abs(gRad.x*q.y-gRad.y*q.x):9.0,gRed.y>0.5?abs(gMit-u*(1.0+s2*(0.3333+s2*0.1333)))*(1.0-0.7*s2):9.0);
}
vec4 trama(vec2 q){
  vec4 o;vec2 p=q/uPaso;
  if(gTipo<1.5)o=recta(p);else o=hexag(p);
  vec2 v=vias(q);float z=gZ+(gMz-0.5)*0.075;
  if(uCanal>0.5&&gTipo<0.5){float i=floor(length(p));if(mod(i,3.0)>1.5)z-=0.16;}
  if(min(v.x,v.y)<VIA)return vec4(0.0,0.0,6.0,min(v.x,v.y));
  if(z<uMar)return vec4(0.0,gMz,5.0,z);
  if(o.z>0.5&&o.z<1.5){
    if(fract(gMz*91.7)<uPistas&&gMz>0.44)return vec4(0.12,gMz,4.0,0.0);
    o.x*=gPerf*smoothstep(uMar,uMar+0.03,z);
  }
  return o;
}
void main(){
  vec3 n=normalize(vP);vec3 V=normalize(vCam-vP);vec3 L=normalize(vL);
  float pix=length(fwidth(n));
  // distrito: centro más cercano y segundo más cercano
  float a=-2.0,b=-2.0;vec4 H=vec4(0.0),H2=vec4(0.0),hb=vec4(0.0);float i1=0.0,i2=0.0;
  for(int i=0;i<${NH};i++){if(i>=uNH)break;float d=dot(n,uHub[i].xyz);
    if(d>a){b=a;H2=H;i2=i1;a=d;H=uHub[i];hb=uHubB[i];i1=float(i);}else if(d>b){b=d;H2=uHub[i];i2=float(i);}}
  gTipo=H.w;gRed=texture2D(uRed,(vec2(i2,i1)+0.5)/vec2(${NH + 8}.0,${NH}.0));
  vec3 up=abs(H.y)<0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0);vec3 t1=normalize(cross(H.xyz,up));vec3 t2=cross(H.xyz,t1);
  vec3 e1=t1*cos(hb.w)+t2*sin(hb.w);vec3 e2=cross(H.xyz,e1);
  vec2 q=vec2(dot(n,e1),dot(n,e2));float sq=length(q);float rh=asin(min(sq,1.0));q*=rh/max(sq,1e-4);
  // la autopista radial más cercana en ángulo (direcciones guardadas en la textura, 16 bits por ángulo)
  gRad=vec2(0.0);gBr=0.0;{float ap=atan(q.y,q.x+1e-7)/6.2831853;float mj=1.0;
    for(int k=0;k<8;k++){vec4 r=texture2D(uRed,vec2((${NH}.5+float(k))/${NH + 8}.0,(i1+0.5)/${NH}.0));if(r.a<0.5)continue;
      float an=(floor(r.r*255.0+0.5)*256.0+floor(r.g*255.0+0.5))/65535.0;float df=abs(fract(an-ap+0.5)-0.5);if(df<mj){mj=df;float t=an*6.2831853;gRad=vec2(cos(t),sin(t));gBr=r.b;}}}
  gDir=normalize(vec2(dot(H2.xyz,e1),dot(H2.xyz,e2)));gMit=tan(acos(clamp(dot(H.xyz,H2.xyz),-1.0,1.0))*0.5);
  // relieve grande: mares, zonas verdes, densidad
  // todos los ruidos que no dependen de las calles, desde un solo sitio: relieve, densidad, hierba, tono de los tejados y nubes
  float z=0.0,dens=0.0,hierba=0.0,zonaC=0.0,cl=0.0;
  {
    vec3 pn=vec3(n.x,n.y*2.1,n.z)*2.1+uSem.yxz+vec3(uTime*0.0035,0.0,uTime*0.002);float w=0.0;
    for(int j=uMxCero;j<(NUBES>0?6:4);j++){
      float r=fbm(j==0?n*1.55+uSem:j==1?n*4.2+uSem.zxy:j==2?n*3.6+uSem.yzx:j==3?n*7.0+uSem:j==4?pn*0.7:pn+w*0.55,j==0?OCT:j==2?3:j==5?NUBES:1);
      if(j==4)w=r;else{r=r*0.5+0.5;if(j==0)z=r;else if(j==1)dens=r;else if(j==2)hierba=r;else if(j==3)zonaC=r;else cl=r;}
    }
  }
  float isla=smoothstep(hb.x*2.1,hb.x*1.5,rh);
  gZ=max(z,(uMar+0.09)*isla);
  float centro=exp(-rh*rh/(hb.x*hb.x));
  gPerf=0.2+0.3*dens+0.75*centro*hb.y;
  // paralaje: el rayo entra por la altura máxima y baja hasta el suelo
  vec3 f1=normalize(e1-n*dot(e1,n));vec3 f2=normalize(e2-n*dot(e2,n));
  float vn=max(dot(V,n),0.02);vec2 sv=vec2(dot(V,f1),dot(V,f2))/max(vn,0.3);
  float Hm=uAlto*1.2;float zr=0.0;vec2 qh=q;vec4 T=vec4(0.0);float muro=0.0;
  #if PASOS>0
  {
    // baja a pasos hasta tocar algo (fase 0), afina en cuatro mitades (1) y se queda con ese punto (2): una sola copia de trama()
    float dz=Hm/float(PASOS),lo=Hm,hi=Hm;int fase=0,k=0;zr=Hm;
    for(int i=uMxCero;i<PASOS+6;i++){
      T=trama(q+sv*zr);if(fase==2)break;
      bool da=T.x*uAlto>=zr;
      if(fase==0){if(da){lo=zr;fase=zr<Hm?1:2;}else if(i>=PASOS){lo=zr;fase=2;}else{hi=zr;zr=Hm-dz*float(i+1);}}
      else{if(da)lo=zr;else hi=zr;k++;if(k>3)fase=2;}
      if(fase==1)zr=(lo+hi)*0.5;else if(fase==2)zr=lo;
    }
    qh=q+sv*zr;muro=step(dz*0.12,T.x*uAlto-zr);
  }
  #else
  T=trama(q);
  #endif
  vec2 mu=gMuro;float mz=gMz;
  float ndl=dot(n,L);
  // sombra de los edificios vecinos
  float som=1.0;
  #if SOMBRAS>0
  if(ndl>0.0){
    vec2 sl=vec2(dot(L,f1),dot(L,f2))/max(ndl,0.16);float z0=zr+uAlto*0.02;float paso=(Hm-z0)/float(SOMBRAS);
    for(int i=uMxCero+1;i<=SOMBRAS;i++){float zs=z0+paso*(float(i)-0.5);float hs=trama(qh+sl*(zs-zr)).x*uAlto;som=min(som,1.0-smoothstep(0.0,uAlto*0.07,hs-zs));}
  }
  #endif
  // niveles de detalle: el grano más fino que un píxel se funde con su media
  float lodM=1.0-smoothstep(0.13,0.42,pix/uPaso);float lodS=1.0-smoothstep(0.05,0.17,pix/uPaso);float lodF=1.0-smoothstep(0.025,0.085,pix/uPaso);
  som=mix(0.86,som,lodS);
  float clase=T.z;vec2 v=vias(qh);
  // naturaleza que se come la ciudad (ciudad dormida) y jardines
  float nat=uSueno*smoothstep(0.35,0.68,hierba+(mz-0.5)*0.35);
  float barrio=h2(H.xz*91.0+3.0);
  // cada distrito tiene su color de tejas; las manzanas se salen un poco del guion
  float cual=h2(vec2(mz*53.0,barrio*17.0));float um=0.42+0.3*zonaC;
  vec3 propio=(barrio<0.36?uTecho[0]:barrio<0.6?uTecho[1]:barrio<0.86?uTecho[2]:uTecho[3])*(0.82+0.4*fract(barrio*7.3));
  vec3 techo=cual<um?propio:cual<um+0.14?uTecho[0]:cual<um+0.24?uTecho[1]:cual<um+0.31?uTecho[3]:uTecho[2];
  float caja=step(fract(barrio*13.7),uCaja);
  vec3 medio=mix(propio,(uTecho[0]+uTecho[1]+uTecho[2])*0.33,0.35)*0.72;
  medio=mix(medio,(uPlanta0+uPlanta1)*0.42,uVerde*1.1);medio=mix(medio,(uLuz[0]+uLuz[1]*1.3)*0.17+uTecho[1]*0.3,caja*0.75);medio*=(0.8+0.36*dens)*(1.0-0.28*centro);
  vec3 luzB=hb.z<0.5?mix(uLuz[0],uLuz[1],hb.z*2.0):mix(uLuz[1],uLuz[2],hb.z*2.0-1.0);
  luzB=mix(luzB,uLuz[0],0.28);
  vec3 lz=mix(luzB,uLuz[int(fract(mz*71.3)*2.999)],step(0.78,fract(mz*23.1)));
  float eje=exp(-min(v.x,v.y)*34.0);
  float activo=(0.06+0.62*dens*dens+1.05*centro*(0.35+0.65*hb.y)+0.42*eje)*uVida*(1.0-0.92*nat);
  if(uSueno>0.5)activo*=smoothstep(0.40,0.62,barrio*0.5+dens*0.55+centro*0.35);
  vec3 c;vec3 e=vec3(0.0);vec3 N=n;float gl=0.0;float met=0.0;
  vec3 Nm=normalize(f1*mu.x+f2*mu.y);
  float grano=h2(floor(qh/uPaso*22.0));
  float ru=0.0,ru2=0.0; // ruido propio de cada clase: olas del mar (dos), avenidas de las tramas hexagonales, copas de los parques
  if((clase>1.5&&clase<3.5)||(clase>4.5&&clase<5.5))for(int j=uMxCero;j<(clase>4.5?2:1);j++){
    float r=snoise(clase>4.5?(j==0?n*46.0+vec3(0.0,uTime*0.1,0.0):n*39.0+7.0):clase>2.5?n*7.0+3.0:n*120.0);if(j==0)ru=r;else ru2=r;
  }
  if(clase>5.5){ // autopista: dos sentidos de tráfico
    float porBorde=step(v.y,v.x);float s=porBorde>0.5?gDir.x*qh.y-gDir.y*qh.x:dot(qh,gRad);float brv=porBorde>0.5?gRed.z:gBr;
    float lado=porBorde>0.5?sign(gMit-dot(qh,gDir)):sign(gRad.x*qh.y-gRad.y*qh.x);
    if(porBorde>0.5&&dot(H.xyz,vec3(1.0,1.7,0.6))<dot(H2.xyz,vec3(1.0,1.7,0.6)))s=-s;
    float w=T.w/VIA;c=mix(vec3(0.055,0.055,0.065),uTecho[3]*0.5,smoothstep(0.75,0.95,w));
    float f=fract(s*26.0-lado*uTime*0.16+barrio);float tren=exp(-pow(abs((f-0.5)*5.0),2.0));float coche=mix(0.5,0.35+0.65*step(0.45,h2(vec2(floor(s*210.0-lado*uTime*1.3),lado+5.0))),lodF);
    float carril=exp(-pow(abs((w-0.42)*3.4),2.0));
    e=mix(uVia,luzB,0.5+0.5*lado)*carril*(0.3+1.9*tren*coche*uTraf)*min(1.0,uVida*1.1)*(0.35+brv);
    e+=uVia*0.4*smoothstep(0.78,0.95,w)*uVida*brv;
    e*=1.0-0.75*nat;
  }else if(clase>4.5){ // mar
    float dp=clamp((uMar-T.w)*9.0,0.0,1.0);c=mix(uAgua0,uAgua1,smoothstep(0.0,0.75,dp))*0.8;
    float ol=ru*(1.0-smoothstep(0.35,0.9,pix*46.0));
    N=normalize(n+(f1*ol+f2*ru2)*0.02);gl=0.95;
    // reflejo de las luces de la orilla
    e=luzB*activo*0.3*exp(-dp*7.0)*(0.6+0.4*ol);
  }else if(clase>3.5){ // pista de aterrizaje: círculos concéntricos
    vec2 pq=qh/uPaso;float r=0.0;
    if(gTipo<0.5){float rr=length(pq);float i=floor(rr);float ns=6.0*(i+1.0);float s=(atan(pq.y,pq.x+1e-7)/6.2831853+0.5)*ns;r=length(vec2(rr-i-0.5,(fract(s)-0.5)*6.2831853*(i+0.5)/ns));}
    else if(gTipo<1.5)r=length(fract(pq)-0.5);else{const vec2 s=vec2(1.0,1.7320508);vec4 hc=floor(vec4(pq,pq-vec2(0.5,1.0))/s.xyxy)+0.5;vec4 h=vec4(pq-hc.xy*s,pq-(hc.zw+0.5)*s);r=sqrt(min(dot(h.xy,h.xy),dot(h.zw,h.zw)));}
    c=mix(vec3(0.09,0.095,0.11),uTecho[3]*0.4,step(0.4,r));
    float an=smoothstep(0.03,0.0,abs(r-0.34))+0.8*smoothstep(0.022,0.0,abs(r-0.2))+smoothstep(0.05,0.0,r);
    c+=an*0.18*lodM;
    float pul=0.55+0.45*sin(uTime*0.9-r*14.0+mz*40.0);
    e=mix(lz*0.35,mix(uVia,lz,0.6)*(an*1.5*pul+0.05),lodM)*uVida;
  }else if(clase>2.5||clase<0.5){ // calles y avenidas
    bool av=clase>2.5;float w=av?1.0-T.w/AVEN:0.35;
    vec2 pm=qh/uPaso;float mayor=0.0;
    if(gTipo<0.5){float rr=length(pm);mayor=abs(dot(mu,pm))>0.7*rr?step(mod(floor(rr+0.5),3.0),0.5):step(abs(fract((atan(pm.y,pm.x+1e-7)/6.2831853+0.5)*6.0+0.5)-0.5)*rr,0.12);}
    else if(gTipo<1.5)mayor=step(mod(floor((abs(mu.x)>0.5?pm.x:pm.y)+0.5),4.0),0.5);else mayor=step(0.62,ru*0.5+0.5);
    float far=fract(dot(pm,vec2(-mu.y,mu.x))*(av?7.0:11.0));float lam=mix(0.5,smoothstep(0.34,0.05,abs(far-0.5)),lodF);
    c=mix(vec3(0.075,0.075,0.085),medio,av?0.3:0.42);
    c=mix(medio,c,0.75*lodM+0.25*lodS);
    e=mix(uVia,lz,av?0.45:0.7)*activo*(av?(0.1+1.15*w*w*lam)*(0.62+1.1*mayor):0.7*lam);
    e*=mix(0.45,1.0,av?lodM:lodS);
    c=mix(c,mix(uPlanta1,uPlanta0,grano)*0.55,nat*0.85);
  }else if(clase>1.5){ // parque
    float arb=ru*0.5+0.5;arb=mix(0.5,arb,1.0-smoothstep(0.35,0.9,pix*120.0));
    c=mix(uPlanta1,uPlanta0,smoothstep(0.2,0.8,arb*0.75+0.35*fract(mz*9.0)))*(0.62+0.4*arb);
    float sen=smoothstep(0.03,0.0,abs(fract(T.w*5.0)-0.5)-0.02)*lodF;c=mix(c,vec3(0.5,0.44,0.34),sen*0.35);c=mix(medio,c,0.3+0.7*lodM);
    e=lz*activo*(0.03+0.9*step(0.93,grano)*lodF+0.05*(1.0-lodF));N=normalize(n+(f1*(arb-0.5)+f2*(grano-0.5)*lodF)*0.5);
  }else{ // edificios
    float borde=smoothstep(0.03,0.0,T.w);
    c=mix(techo,techo*0.6,step(0.5,fract(T.y*7.3))*0.6)*(0.66+0.62*T.y);
    c=mix(c,uLuz[int(fract(T.y*51.0)*2.999)]*0.42,step(0.955,fract(T.y*13.7)));
    if(caja>0.5&&fract(mz*41.3)<0.75){float ct=h2(floor(qh/uPaso*vec2(10.0,24.0))+mz*9.0);vec3 cc=ct<0.24?uLuz[0]*0.5:ct<0.44?uLuz[1]*0.45:ct<0.62?uTecho[2]:ct<0.8?uTecho[1]*0.7:uTecho[3];c=mix((uLuz[0]+uLuz[1])*0.13+uTecho[1]*0.5,cc,lodF);}
    c*=0.72+0.55*dens;
    float solar=step(0.86,fract(T.y*19.7));c=mix(c,vec3(0.02,0.035,0.1),solar*0.85);
    float equipo=step(0.8,grano)*lodF;c*=1.0-0.35*equipo;c+=borde*techo*0.16*lodS;
    vec3 cm=mix(medio,techo*0.85*(0.8+0.4*fract(mz*5.7)),0.78);c=mix(mix(medio,cm,lodM),c,lodS);
    float incl=h2(vec2(T.y*77.0,mz*31.0));
    N=normalize(n+(f1*(incl-0.5)+f2*(fract(incl*7.0)-0.5))*0.16*lodS);
    gl=0.35+0.55*solar+0.3*step(0.6,fract(T.y*5.1));met=0.55;
    // de noche la azotea queda a oscuras salvo el canto y algún patio de luz
    float luces=0.02+0.55*borde*step(0.45,fract(T.y*3.3))+2.3*step(0.86,fract(T.y*29.3))*smoothstep(0.02,0.07,T.w)*step(0.6,grano);
    e=lz*activo*mix(0.13+0.9*step(0.93,T.y),luces,lodS);
    if(muro>0.5){
      N=normalize(mix(n,Nm+n*0.12,lodS));float y=zr/uAlto;
      vec2 tg=vec2(-mu.y,mu.x);float cx=dot(qh,tg)/uPaso*26.0;float py=y*24.0;
      float ven=step(0.3,fract(py))*step(0.25,fract(cx))*step(0.4,h2(vec2(floor(cx)+mz*91.0,floor(py))));
      c=mix(medio*0.7,mix(techo*0.42,vec3(0.10,0.12,0.16),0.55),lodS);gl=0.7*lodS;met=0.35;
      e=lz*activo*mix(0.5,ven*1.7+0.04,lodF)*(0.45+0.8*y);
    }
    c=mix(c,mix(uPlanta1,uPlanta0,grano)*(0.5+0.4*T.y),nat*(muro>0.5?0.6:0.95));gl*=1.0-nat;met*=1.0-nat;
  }
  // luz del día: directa con sombra, cielo y reflejo metálico
  float dl=max(dot(N,L),0.0)*smoothstep(-0.04,0.12,ndl);
  float dia=smoothstep(-0.12,0.25,ndl);
  vec3 Hv=normalize(L+V);float nh=max(dot(N,Hv),0.0);
  c=c*1.65/(1.0+1.2*max(c.r,max(c.g,c.b)));
  vec3 lit=c*(dl*som*1.5*uLightColor+uCielo*0.085*dia+0.005);
  vec3 F=mix(vec3(0.05),c*1.6+0.05,met);
  lit+=uLightColor*som*step(0.0,ndl)*F*(pow(max(nh,0.0),mix(24.0,160.0,gl))*gl*(clase>4.5&&clase<5.5?9.0:2.6));
  float fr=pow(max(1.0-max(dot(N,V),0.0),0.0),4.0);lit+=uCielo*dia*fr*gl*0.09;
  // noche: la ciudad enciende las luces desde el atardecer
  float noche=1.0-smoothstep(-0.10,0.24,ndl);
  // resplandor general de los barrios vivos (luz que rebota en calles y bruma)
  float resp=smoothstep(uMar,uMar+0.05,gZ)*activo;
  e+=luzB*resp*(0.004+0.035*centro);
  lit+=e*(0.05+0.95*noche);
  #if NUBES>0
  {
    cl=smoothstep(0.66-uNubes*0.42,0.92-uNubes*0.3,cl);
    vec3 cn=vec3(0.62,0.63,0.68)*(max(ndl,0.0)*uLightColor*1.05+0.012)+uCielo*0.04*dia+luzB*resp*noche*0.05;
    lit=mix(lit,cn,cl*0.8);
  }
  #endif
  gl_FragColor=vec4(lit,1.0);
  #include <colorspace_fragment>
}`;

// Edificios sueltos (torres, arcologías): matriz por instancia + aD = (azar, color de luz 0..1, brillo, —)
const TORRE_VERT = /* glsl */`
attribute float aK;attribute vec4 aD;uniform vec3 uLightDir;
varying vec3 vP;varying vec3 vN;varying vec3 vCam;varying vec3 vL;varying vec2 vU;varying float vK;varying vec4 vD;varying vec3 vB;varying float vAlt;
${EN_LOCAL}
void main(){
  mat3 m=mat3(instanceMatrix);vec3 s2=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
  vN=normalize(m*(normal/s2));vec4 p=instanceMatrix*vec4(position,1.0);vP=p.xyz;vB=normalize(instanceMatrix[3].xyz);vAlt=sqrt(s2.y);
  vCam=camLocal();vL=luzLocal();vU=uv;vK=aK;vD=aD;
  gl_Position=projectionMatrix*modelViewMatrix*p;
}`;
const TORRE_FRAG = /* glsl */`
uniform vec3 uLightColor;uniform float uTime;uniform vec3 uTecho[4];uniform vec3 uLuz[3];uniform vec3 uCielo;uniform vec3 uPlanta0;uniform vec3 uPlanta1;uniform float uVida;uniform float uSueno;uniform vec2 uRejilla;
varying vec3 vP;varying vec3 vN;varying vec3 vCam;varying vec3 vL;varying vec2 vU;varying float vK;varying vec4 vD;varying vec3 vB;varying float vAlt;
${SOL}
void main(){
  vec3 N=normalize(vN);vec3 V=normalize(vCam-vP);vec3 L=normalize(vL);
  float sol=solEn(vP,L);float bl=dot(vB,L);float noche=1.0-smoothstep(-0.12,0.24,bl);float dia=smoothstep(-0.12,0.25,bl);
  vec3 luz=vD.y<0.5?mix(uLuz[0],uLuz[1],vD.y*2.0):mix(uLuz[1],uLuz[2],vD.y*2.0-1.0);
  vec3 cb=mix(uTecho[int(vD.x*3.999)],uTecho[2],0.35);
  vec3 c;vec3 e=vec3(0.0);float gl=0.6;
  float nat=uSueno*smoothstep(0.55,0.1,vU.y+0.25*h2(vec2(floor(vU.x*3.0),vD.x*40.0)));
  float col=vU.x*uRejilla.x;float pis=vU.y*uRejilla.y*(vAlt*9.0+0.35);
  vec2 fw=vec2(fwidth(col),fwidth(pis));float lod=1.0-smoothstep(0.3,0.9,max(fw.x,fw.y));
  if(vK<0.5){
    float ven=step(0.22,fract(pis))*step(0.18,fract(col))*step(1.0-0.62*vD.z,h2(vec2(floor(col)+vD.x*917.0,floor(pis))));
    float costilla=smoothstep(0.12,0.04,abs(fract(vU.x)-0.5)*-1.0+0.5);
    c=mix(cb*0.95,vec3(0.14,0.18,0.24),0.35)*(0.78+0.3*step(0.18,fract(col))*lod);
    e=luz*(mix(0.4*vD.z,ven*1.35,lod)*(0.4+0.75*vU.y)+costilla*0.6*vD.z*step(0.55,fract(vD.x*13.0)));
  }else if(vK<1.5){c=cb*0.8;e=luz*0.06;gl=0.4;}
  else if(vK<2.5){c=cb*0.5;e=mix(luz,vec3(1.0),0.15)*(1.5+0.35*sin(uTime*0.6+vD.x*60.0));}
  else{c=mix(uPlanta1,uPlanta0,h2(floor(vU*vec2(9.0,60.0))))*0.8;e=luz*0.05;gl=0.1;}
  c=mix(c,mix(uPlanta1,uPlanta0,h2(floor(vU*vec2(8.0,40.0))))*0.7,nat);e*=1.0-nat*0.9;
  float dl=max(dot(N,L),0.0)*sol;
  vec3 R=reflect(-V,N);float cielo=0.5+0.5*dot(R,vB);
  vec3 col3=c*(dl*1.35*uLightColor+uCielo*0.1*dia+0.008);
  col3+=mix(vec3(0.05),cb,0.5)*(uCielo*cielo*0.16*dia+uLightColor*sol*pow(max(dot(R,L),0.0),22.0)*0.9)*gl*(1.0-nat);
  float pie=smoothstep(0.0,0.12,vU.y);
  col3+=e*uVida*(0.07+0.93*noche)*(vK>1.5?1.0:mix(1.0,0.75,1.0-pie));
  gl_FragColor=vec4(col3,1.0);
  #include <colorspace_fragment>
}`;

// Sombra alargada de cada torre sobre el suelo (un cuadrilátero que sigue la curvatura)
const SOMBRA_VERT = /* glsl */`
attribute vec4 aS;attribute vec3 aB;uniform vec3 uLightDir;varying vec2 vU;varying float vA;
${EN_LOCAL}
void main(){
  vec3 L=luzLocal();vec3 b=normalize(aB);float ln=dot(L,b);vec3 t=L-b*ln;float tl=max(length(t),1e-4);t/=tl;
  float largo=min(aS.x*tl/max(ln,0.05),aS.x*5.5+0.05);vec3 lado=normalize(cross(b,t));
  vec3 p=b*1.0-t*largo*uv.y+lado*(uv.x-0.5)*2.0*aS.y*mix(1.0,0.45,uv.y);
  p=normalize(p)*(1.0018+0.0008*aS.z);vU=uv;vA=smoothstep(0.03,0.2,ln);
  gl_Position=vA<=0.0?vec4(2.0,2.0,2.0,1.0):projectionMatrix*modelViewMatrix*vec4(p,1.0);
}`;
const SOMBRA_FRAG = /* glsl */`
varying vec2 vU;varying float vA;
void main(){float a=vA*0.5*(1.0-0.75*vU.y)*smoothstep(0.0,0.18,vU.x)*smoothstep(1.0,0.82,vU.x);gl_FragColor=vec4(0.0,0.0,0.004,a);
#include <colorspace_fragment>
}`;

const CUPULA_FRAG = /* glsl */`
uniform vec3 uLightColor;uniform float uTime;uniform vec3 uLuz[3];uniform vec3 uCielo;uniform vec3 uPlanta0;uniform vec3 uPlanta1;uniform float uVida;
varying vec3 vP;varying vec3 vN;varying vec3 vCam;varying vec3 vL;varying vec2 vU;varying float vK;varying vec4 vD;varying vec3 vB;varying float vAlt;
${SOL}
void main(){
  vec3 N=normalize(vN);vec3 V=normalize(vCam-vP);vec3 L=normalize(vL);
  float sol=solEn(vP,L);float bl=dot(vB,L);float noche=1.0-smoothstep(-0.12,0.24,bl);float dia=smoothstep(-0.12,0.25,bl);
  vec3 luz=vD.y<0.5?mix(uLuz[0],uLuz[1],vD.y*2.0):mix(uLuz[1],uLuz[2],vD.y*2.0-1.0);
  float fr=pow(max(1.0-max(dot(N,V),0.0),0.0),2.5);
  float gx=vU.x*1.0;float gy=vU.y*4.0;vec2 fw=vec2(fwidth(gx),fwidth(gy));
  float marco=max(smoothstep(0.08+fw.x,0.08,min(fract(gx),1.0-fract(gx))),smoothstep(0.08+fw.y,0.08,min(fract(gy),1.0-fract(gy))))*(1.0-smoothstep(0.3,1.0,max(fw.x,fw.y)));
  vec3 jard=mix(uPlanta1,uPlanta0,h2(floor(vec2(vU.x*3.0,vU.y*9.0))+vD.x*99.0));
  vec3 c=jard*(max(dot(vB,L),0.0)*0.8*sol*uLightColor+0.02)*(1.0-fr*0.7);
  c=mix(c,vec3(0.7,0.72,0.74)*(max(dot(N,L),0.0)*sol*uLightColor+0.03),marco*0.8);
  c+=uCielo*fr*(0.35*dia+0.03)+uLightColor*sol*pow(max(dot(reflect(-V,N),L),0.0),70.0)*1.3;
  c+=mix(mix(luz,uLuz[0],0.6),jard*2.2,0.4)*uVida*noche*(0.16+0.5*pow(abs(1.0-fr),2.0)+0.35*(1.0-vU.y))*(0.9+0.1*sin(uTime*0.4+vD.x*50.0))*(1.0-marco*0.7);
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`;

// Estructuras orbitales (anillo, módulos, muelles, ascensores): casco con filas de ventanas
const CASCO_VERT = /* glsl */`
attribute float aK;uniform vec3 uLightDir;varying vec3 vP;varying vec3 vN;varying vec3 vCam;varying vec3 vL;varying vec2 vU;varying float vK;varying float vId;
${EN_LOCAL}
void main(){
  vec4 p=vec4(position,1.0);vec3 nn=normal;vId=0.0;
  #ifdef USE_INSTANCING
  mat3 m=mat3(instanceMatrix);vec3 s2=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));nn=m*(normal/s2);p=instanceMatrix*p;vId=fract(sin(dot(instanceMatrix[3].xyz,vec3(127.1,311.7,74.7)))*4375.85);
  #endif
  vN=normalize(nn);vP=p.xyz;vCam=camLocal();vL=luzLocal();vU=uv;vK=aK;gl_Position=projectionMatrix*modelViewMatrix*p;
}`;
const CASCO_FRAG = /* glsl */`
uniform vec3 uLightColor;uniform float uTime;uniform vec3 uCol;uniform vec3 uCol2;uniform vec3 uLuz[3];uniform vec3 uCielo;uniform vec3 uPlanta0;uniform float uVida;uniform float uRoto;uniform vec3 uSem;uniform float uAncho;uniform vec3 uArco;
varying vec3 vP;varying vec3 vN;varying vec3 vCam;varying vec3 vL;varying vec2 vU;varying float vK;varying float vId;
${SOL}
void main(){
  float ang=atan(vP.z,vP.x+1e-7)/6.2831853;vec2 fw=fwidth(vU);
  if(uArco.x>0.5&&abs(fract((ang-uArco.z)*uArco.x+0.5)-0.5)>uArco.y)discard;
  if(uRoto>0.0){float t=sin(ang*6.2831853*2.0+uSem.x)*0.6+sin(ang*6.2831853*5.0+uSem.y)*0.3+(h2(vec2(floor(ang*220.0),floor(vU.y*7.0)))-0.5)*0.35;if(t>1.05-uRoto)discard;}
  vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(vCam-vP);vec3 L=normalize(vL);float sol=solEn(vP,L);
  float lod=1.0-smoothstep(0.3,0.9,max(fw.x*3.0,fw.y*uAncho));
  float pan=h2(floor(vec2(vU.x*0.25,vU.y*3.0))+vId*50.0);
  vec3 c=mix(uCol,uCol2,step(0.6,pan))*(0.75+0.35*pan);c*=1.0-0.4*lod*step(0.9,fract(vU.x*0.5));
  vec3 luz=mix(uLuz[0],uLuz[2],fract(pan*7.0)*0.8);if(pan>0.86)luz=uLuz[1];vec3 e=vec3(0.0);
  float sec=h2(vec2(floor(vU.x/7.0),floor(vU.y*3.0))+vId*13.0);
  float fila=step(0.4,fract(vU.y*uAncho))*step(0.35,fract(vU.x*3.0))*step(0.35+0.5*sec,h2(floor(vec2(vU.x*3.0,vU.y*uAncho))+vId*31.0));
  // (clases: 0 casco, 1 cubierta, 2 luz, 3 cara interior)
  float guia=(1.0-smoothstep(0.0,max(fw.y*1.6,0.012),abs(abs(vU.y-0.5)-0.44)))+(1.0-smoothstep(0.0,max(fw.y*1.4,0.01),abs(abs(vU.y-0.5)-0.17)))*step(0.5,fract(vU.x/9.0));
  if(vK<0.5){e=luz*mix(0.12+0.2*(1.0-sec),fila*1.5,lod)+mix(uLuz[0],vec3(1.0),0.2)*guia*(0.45+0.75*step(0.25,sec))*mix(1.0,0.62,smoothstep(0.008,0.05,fw.y));c*=0.8;}
  else if(vK<1.5)e=luz*mix(0.07,fila*0.4,lod);
  else if(vK<2.5)e=mix(uLuz[0],vec3(1.0),0.25)*1.9*(0.8+0.2*sin(uTime*0.5+ang*40.0));
  else{ // cara interior: jardines, estanques y casas con su farol
    float t1=h2(floor(vec2(vU.x*0.5,vU.y*3.0)));float t2=h2(floor(vec2(vU.x*4.0,vU.y*14.0)));float l2=1.0-smoothstep(0.3,0.9,max(fw.x*4.0,fw.y*14.0));
    c=t1<0.5?uPlanta0*(0.7+0.5*mix(0.5,t2,l2)):t1<0.6?vec3(0.05,0.16,0.24)+uCielo*0.14:mix(uCol2,uCol,mix(0.5,t2,l2));
    e=uLuz[2]*mix(0.16,2.2*step(0.9,t2),l2)*(t1<0.6&&t1>0.5?0.2:1.0);
    c*=1.35;}
  vec3 R=reflect(-V,N);
  vec3 col=c*(max(dot(N,L),0.0)*sol*uLightColor+0.018+0.05*uCielo*max(dot(N,-normalize(vP)),0.0)*smoothstep(-0.3,0.4,dot(normalize(vP),L)));
  col+=mix(vec3(0.06),c,0.6)*uLightColor*sol*pow(max(dot(R,L),0.0),26.0)*0.9;
  float noche=1.0-0.62*sol*smoothstep(-0.1,0.4,dot(N,L));
  col+=e*uVida*noche;
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;

const HAZ_FRAG = /* glsl */`
uniform float uTime;uniform vec3 uCol;uniform vec3 uLuz[3];uniform vec3 uLightColor;uniform float uVida;
varying vec3 vP;varying vec3 vN;varying vec3 vCam;varying vec3 vL;varying vec2 vU;varying float vK;varying float vId;
${SOL}
void main(){
  vec3 N=normalize(vN);vec3 L=normalize(vL);float sol=solEn(vP,L);float y=vU.y;
  vec3 c=uCol*(max(dot(N,L),0.0)*sol*uLightColor+0.1);
  float s1=fract(y*3.0-uTime*0.05+vId),s2=fract(y*2.0+uTime*0.04+vId*3.0);
  float cab=exp(-pow(abs((s1-0.5)*22.0),2.0))+exp(-pow(abs((s2-0.5)*16.0),2.0));
  float tr=smoothstep(0.02,0.16,y)*smoothstep(1.0,0.96,y);
  c+=mix(uLuz[0],uLuz[2],0.5)*(0.3+2.1*cab)*uVida*tr;
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`;

// Tráfico: puntos de luz. modo 0 = arcos entre centros; modo 1 = carriles orbitales. aA/aB direcciones, aC = (altura, fase, velocidad, modo), aE = (tamaño, color, brillo)
const TRAF_VERT = /* glsl */`
attribute vec3 aA;attribute vec3 aB;attribute vec4 aC;attribute vec3 aE;uniform float uTime;uniform float uPx;uniform vec3 uLightDir;
varying float vBr;varying float vCo;
${EN_LOCAL}
void main(){
  float s=fract(aC.y+uTime*aC.z);vec3 p;float br=1.0;
  if(aC.w<0.5){float w=acos(clamp(dot(aA,aB),-1.0,1.0));float sn=max(sin(w),1e-3);p=(aA*sin((1.0-s)*w)+aB*sin(s*w))/sn;p*=1.004+aC.x*4.0*s*(1.0-s);br=smoothstep(0.0,0.06,s)*smoothstep(1.0,0.94,s);}
  else{float a=s*6.2831853;p=(aA*cos(a)+aB*sin(a))*(1.0+aC.x);}
  float dia=smoothstep(-0.1,0.3,dot(normalize(p),luzLocal()));
  vec4 mv=modelViewMatrix*vec4(p,1.0);float esc=length(modelMatrix[0].xyz);
  float px=aE.x*esc*uPx/-mv.z;gl_PointSize=clamp(px,1.6,14.0);
  vBr=aE.z*br*min(1.0,(px*px)/(1.6*1.6)+0.25*min(1.0,px*px))*(1.0-0.5*dia);vCo=aE.y;
  gl_Position=projectionMatrix*mv;
}`;
const TRAF_FRAG = /* glsl */`
uniform vec3 uLuz[3];uniform vec3 uVia;varying float vBr;varying float vCo;
void main(){vec2 d=gl_PointCoord-0.5;float a=smoothstep(0.5,0.05,length(d));vec3 c=vCo<0.33?uVia:vCo<0.66?uLuz[0]:uLuz[1];gl_FragColor=vec4(c*vBr*a,1.0);
#include <colorspace_fragment>
}`;

/* ------------------------------------------------------------------ tipo */

export default {
  id: 'ecumenopolis',
  nombre: 'Ecumenópolis',
  familia: 'artificial',
  zonas: ['habitable'],
  peso: 8,
  descripcionCorta: 'Una sola ciudad que da la vuelta al mundo, con ascensores hasta las estrellas.',
  epitetos: ['Distrito Uno', 'de las Mil Plazas', 'Insomne', 'Metropolitana', 'de los Tranvías', 'Capital', 'Iluminada', 'Sin Afueras'],
  radioKm: [4200, 11000],
  lunas: [0, 3],
  lunaPesos: { metalica: 5, rocosa: 3, helada: 1, exotica: 1 },
  civilizacion: [0, 0, 0, 38, 36, 26],

  spec(rng, base) {
    const vid = rng.weighted(Object.entries(VAR).map(([k, x]) => [k, x.peso]));
    const W = VAR[vid], P = rng.pick(W.paletas);
    const jit = (hex, d = 0.05) => {
      const f = (x) => Math.max(0, Math.min(255, Math.round(x * (1 + rng.range(-d, d)))));
      return (f((hex >> 16) & 255) << 16) | (f((hex >> 8) & 255) << 8) | f(hex & 255);
    };
    const trazado = rng.weighted([['radial', 28], ['cuadrícula', 20], ['hexagonal', 26], ['mestizo', 26]]);
    const nDist = rng.int(24, 42), nAsc = rng.int(3, 6), arco = rng.weighted(ARCOLOGIAS.map((a) => [a, a === 'roque' ? 8 : 23]));
    const radioKm = Math.round(rng.range(4200, 11000) / 10) * 10;
    const civOrb = rng.weighted([['anillo', 44], ['cruzados', 16], ['arcos', 20], ['estaciones', 20]]);
    const mar = rng.range(...W.mar), alto = rng.range(...W.alto);
    const altCapital = rng.range(0.17, 0.3);
    const visual = {
      atmo: { color: P.cielo, strength: vid === 'dormida' ? 0.44 : 0.34, shell: 1.085, nightGlow: vid === 'dormida' ? 0.05 : 0.1, warm: P.calido },
      rings: false, extent: 1.14, spin: rng.range(0.018, 0.034) * rng.sign(), tilt: rng.range(0.16, 0.5) * rng.sign(), noOrbitalCiv: true,
      civColor: P.luz[0],
      vid, paleta: { techo: P.techo.map((c) => jit(c)), luz: P.luz.slice(), via: P.via, agua: P.agua.map((c) => jit(c, 0.08)), planta: P.planta.map((c) => jit(c, 0.07)), cielo: P.cielo },
      trazado, nDist, nAsc, arco, altCapital, nCapital: rng.int(5, 9),
      mar, verde: rng.range(...W.verde), sueno: W.sueno, vida: W.vida, alto, paso: rng.range(0.033, 0.045),
      torres: W.torres * rng.range(0.8, 1.2), cupulas: W.cupulas, pistas: W.pistas, cajas: vid === 'puerto' ? 0.26 : 0, trafico: W.trafico, nubes: rng.range(...W.nubes), canal: rng.chance(0.4) ? 1 : 0,
      orbita: civOrb, anillo: { r: rng.range(1.36, 1.52), ancho: rng.range(0.035, 0.055), doble: vid === 'puerto' ? rng.chance(0.6) : rng.chance(0.15), roto: vid === 'dormida' ? rng.range(0.35, 0.6) : 0, muelles: vid === 'puerto' ? rng.int(26, 40) : rng.int(6, 14) },
      sem: [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)],
    };
    const hab = Math.round(rng.range(9, 90)) * (vid === 'dormida' ? 0.02 : 1);
    const lugares = ['la Plaza Mayor del Ecuador', 'el Distrito de los Relojeros', 'el Mercado de las Tres Alturas', 'la Estación Central del Ascensor', 'el Barrio de las Azoteas', 'el Cine de los Mil Asientos', 'el Mirador del Último Piso', 'la Avenida que da la Vuelta'];
    const D = {
      metropolis: [
        '{nombre} es una sola ciudad: se puede salir a pasear un domingo, dar la vuelta al mundo entera y volver a casa sin haber dejado nunca la acera.',
        'De día {nombre} huele a pan y a tranvía; de noche se enciende barrio a barrio, sin prisa, como quien va dando las luces del pasillo.',
      ],
      jardin: [
        'En {nombre} las azoteas son huertos, las fachadas son enredaderas y las plazas son bosques con bancos; el resto, dicen, es ciudad.',
        'Las cúpulas de {nombre} guardan cada una un clima distinto, y hay abonos de temporada para ir a ver llover.',
      ],
      puerto: [
        '{nombre} es el puerto más grande de este lado del mapa: los barcos llegan tan seguidos que las luces de aproximación parecen un río.',
        'En los muelles de {nombre} se carga de todo: hielo de cometa, semillas, cajas de juegos de mesa y cartas de amor con demasiado matasellos.',
      ],
      dormida: [
        '{nombre} se quedó dormida hace siglos. Los bosques han subido por las escaleras mecánicas y solo unos pocos barrios siguen dejando una luz encendida.',
        'En {nombre} los semáforos aún cambian de color para los ciervos, que han aprendido a esperar.',
      ],
    }[vid];
    return {
      meta: {
        temperatura: Math.round(rng.range(9, 27)), gravedad: +rng.range(0.75, 1.25).toFixed(2), duracionDia: +rng.range(18, 40).toFixed(1),
        habitabilidad: Math.round(vid === 'jardin' ? rng.range(80, 97) : rng.range(58, 88)), radioKm,
        atmosfera: { metropolis: 'respirable, tibia, con notas de pan, lluvia y tranvía', jardin: 'respirable y húmeda; el polen tiene horario', puerto: 'respirable, con un punto a ozono y a café de máquina', dormida: 'limpia y fresca; las fábricas llevan siglos calladas' }[vid],
        descripcion: [
          ...D,
          'Los distritos de {nombre} se reconocen por el color de sus farolas; los vecinos dan indicaciones del tipo «en cuanto la luz se ponga violeta, a la derecha».',
          'El plano de {nombre} ocupa una biblioteca entera. La leyenda del plano, otra.',
          'Dicen que en {nombre} hay una tienda para cada cosa, incluida una que solo vende la pieza que le falta a tu puzle.',
          'Desde órbita, {nombre} parece una placa base que alguien hubiese dejado encendida con mucho cariño.',
          'El último tren de {nombre} no existe: siempre hay otro, y siempre queda un asiento junto a la ventana.',
        ],
        lugares,
        leyendas: [
          'En {lugar} hay una partida de ajedrez con peatones que empezó hace doscientos años; ahora mismo les toca a las blancas.',
          'Los taxistas cuentan que existe un callejón en {lugar} donde siempre es 1987, llueve flojito y hay sitio para aparcar.',
          'Alguien proyecta películas mudas sobre las nubes bajas de {lugar} cada noche de niebla; nadie ha encontrado nunca el proyector.',
          'Se dice que un ascensor de {lugar} tiene un botón de más. Quien lo pulsó volvió encantado y no quiso dar detalles.',
          'La biblioteca de {lugar} presta libros sin fecha de devolución, y siempre vuelven todos, con notas al margen.',
        ],
        civFrases: vid === 'dormida' ? [
          'Quedan unos pocos millones de vecinos que riegan las macetas de todos los demás, por si vuelven.',
          'Los que se quedaron se reúnen los jueves a jugar a las cartas en una estación de tren para cuarenta mil personas.',
          'Cada noche encienden un barrio distinto, por turnos, para que ninguno se sienta solo.',
          'Los drones de reparto siguen funcionando: hoy entregaron un paquete de hace ciento seis años, con disculpas.',
        ] : [
          'Miles de millones de personas y una norma de convivencia: después de las doce, los tranvías van de puntillas.',
          'Construyen hacia arriba por necesidad y hacia abajo por curiosidad; en medio, plazas para no perderse unos a otros.',
          'Los ascensores espaciales tienen hilo musical, sillones y una estantería con novelas de exactamente la duración del trayecto.',
          'Cada distrito tiene su propio cine, su propia receta de sopa y una rivalidad amistosa con el distrito de al lado.',
          'El tráfico aéreo se ordena con luces de colores y un sistema de turnos inventado por aficionados a los juegos de mesa.',
        ],
        civDescripcion: [
          'La ciudad está entera, pero no contesta nadie. Las farolas esperan.',
          'Calles vacías, hiedra en los rascacielos y alguna luz que se enciende sola.',
          'Unos pocos barrios habitados en medio de una ciudad inmensa y silenciosa.',
          'Una única ciudad que cubre el planeta entero, con más plazas que estrellas se ven.',
          'La ciudad ya no cabe en el suelo: ascensores, muelles y un anillo orbital habitado.',
          'La ciudad piensa, y ha empezado a dibujar los planos de la siguiente.',
        ],
        extras: {
          Variante: W.nombre,
          Trazado: { radial: 'radial, en ruedas y avenidas', cuadrícula: 'en cuadrícula, con diagonales', hexagonal: 'en panal, de seis en seis', mestizo: 'mestizo: cada distrito, el suyo' }[trazado],
          Habitantes: hab < 2 ? `${fmt(hab * 1000)} millones (y subiendo, despacio)` : `${fmt(hab)}.000 millones`,
          'Torre más alta': `${fmt(altCapital * radioKm * 0.12)} km, con mirador`,
          'Ascensores espaciales': String(nAsc) + (vid === 'dormida' ? ' (funcionan dos)' : ''),
        },
        superficie: {
          caminable: true, plataforma: null, suelo: { metropolis: 'adoquín y metal', jardin: 'césped y losas', puerto: 'cubierta metálica', dormida: 'musgo sobre asfalto' }[vid],
          paleta: [visual.paleta.techo[1], visual.paleta.techo[2], visual.paleta.techo[0], visual.paleta.techo[3]],
          rugosidad: vid === 'dormida' ? 0.45 : 0.25, relieve: 0.35,
          biomas: { metropolis: ['avenidas de rascacielos', 'plazas con tranvía', 'azoteas conectadas'], jardin: ['terrazas ajardinadas', 'cúpulas de clima', 'canales con puentes'], puerto: ['muelles', 'pistas de aterrizaje', 'almacenes apilados'], dormida: ['bosque entre rascacielos', 'avenidas cubiertas de hierba', 'estaciones inundadas'] }[vid],
          liquido: { tipo: 'agua', color: visual.paleta.agua[0], nivel: 0.2 },
          cielo: { dia: P.cielo, horizonte: P.calido, noche: 0x0d0a1c, estrellasDeDia: false },
          niebla: { color: P.cielo, densidad: vid === 'dormida' ? 0.45 : 0.2 },
          luzAmbiente: P.techo[2], emisivo: { color: P.luz[0], intensidad: vid === 'dormida' ? 0.35 : 0.8 },
          flora: { metropolis: ['árboles de avenida', 'arbustos en macetas'], jardin: ['árboles frutales', 'flores en terrazas', 'enredaderas', 'hierba'], puerto: ['arbustos de contenedor'], dormida: ['árboles que rompen el asfalto', 'helechos', 'enredaderas', 'musgo'] }[vid],
          rocas: ['torres de cristal', 'cúpulas', 'antenas', vid === 'dormida' ? 'ruinas tranquilas' : 'arcos de tranvía', 'estatuas de plaza'],
          particulas: vid === 'dormida' ? ['luciérnagas', 'hojas'] : vid === 'jardin' ? ['polen', 'pétalos'] : ['chispas de tranvía'],
          clima: vid === 'dormida' ? ['niebla entre torres', 'lluvia'] : ['lluvia fina con reflejos', 'brisa'],
          sonido: ['murmullo de ciudad lejana', 'campana de tranvía', 'alguien ensayando el piano'],
          fauna: vid === 'dormida' ? ['pastadores que cruzan en verde', 'bandadas de aves'] : ['aves de cornisa', 'bandadas al atardecer'], vida: vid === 'dormida' ? 0.55 : vid === 'jardin' ? 0.6 : 0.3,
        },
      },
      visual,
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE, track } = ctx, base = Math.floor(ctx.rng() * 4294967296);
    let R = azar(base);
    const nivel = ctx.detail.nivel, alta = nivel === 'alta', baja = nivel === 'baja';
    const civ = v.civ | 0, C = (h) => new THREE.Color(h), PAL = v.paleta;
    const vida = v.vida * [0, 0.1, 0.34, 0.85, 1, 1.12][civ];
    const sueno = civ < 3 ? Math.max(v.sueno, 0.95 - civ * 0.18) : v.sueno;
    const root = new THREE.Group(); root.name = 'ecumenopolis';
    const sem = new THREE.Vector3(...v.sem);

    /* ---------- centros de distrito: anclajes en el ecuador + reparto con repulsión ---------- */
    const hubs = [], TAU = Math.PI * 2, nA = v.nAsc, f0 = R() * TAU;
    for (let i = 0; i < nA; i++) { const a = f0 + (i + R.range(-0.16, 0.16)) / nA * TAU; hubs.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a))); }
    while (hubs.length < v.nDist) hubs.push(new THREE.Vector3(...R.dir()));
    const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
    for (let it = 0; it < 26; it++) for (let i = nA; i < hubs.length; i++) {
      if (i === nA && it % 8 === 7) yield 'distritos';
      tmp.set(0, 0, 0);
      for (let j = 0; j < hubs.length; j++) if (j !== i) { tmp2.copy(hubs[i]).sub(hubs[j]); const d = tmp2.lengthSq(); if (d < 1.2) tmp.addScaledVector(tmp2, 1 / (d * d + 0.01)); }
      hubs[i].addScaledVector(tmp, 0.0028).normalize();
    }
    const pesosT = TRAZADOS[v.trazado];
    const H = hubs.map((d, i) => {
      let near = 9; for (let j = 0; j < hubs.length; j++) if (j !== i) near = Math.min(near, d.angleTo(hubs[j]));
      const up = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const t1 = new THREE.Vector3().crossVectors(d, up).normalize(), t2 = new THREE.Vector3().crossVectors(d, t1), giro = R() * TAU;
      const e1 = t1.clone().multiplyScalar(Math.cos(giro)).addScaledVector(t2, Math.sin(giro));
      return { d, tipo: i < nA ? 0 : R.weighted([[0, pesosT[0]], [1, pesosT[1]], [2, pesosT[2]]]), giro, e1, e2: new THREE.Vector3().crossVectors(d, e1), radio: near * R.range(0.24, 0.36), fuerza: i < nA ? R.range(0.8, 1.1) : R.range(0.35, 1.15), luz: R.weighted([[R.range(0, 0.2), 5], [R.range(0.4, 0.6), 3], [R.range(0.85, 1), 3]]), near };
    });
    const uHub = [], uHubB = [];
    for (let i = 0; i < NH; i++) { const h = H[Math.min(i, H.length - 1)]; uHub.push(new THREE.Vector4(h.d.x, h.d.y, h.d.z, h.tipo)); uHubB.push(new THREE.Vector4(h.radio, h.fuerza, h.luz, h.giro)); }
    const zona = (p) => { let a = 0.5, s = 0, n = 0, x = p.x * 1.55 + v.sem[0], y = p.y * 1.55 + v.sem[1], z = p.z * 1.55 + v.sem[2]; for (let i = 0; i < 4; i++) { s += a * snoiseJS(x, y, z); n += a; x = x * 2.03 + 1.7; y = y * 2.03 + 9.2; z = z * 2.03 + 4.1; a *= 0.5; } return s / n * 0.5 + 0.5; };

    // red de autopistas: directas solo entre vecinos de verdad (grafo de Gabriel); faltan algunos bordes para que respire
    const AN = NH + 8, dr = new Uint8Array(AN * NH * 4), unidos = H.map(() => []);
    for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) {
      const w = H[i].d.angleTo(H[j].d); tmp.copy(H[i].d).add(H[j].d).normalize();
      const veci = w < 1.3 && !H.some((h, k) => k !== i && k !== j && h.d.angleTo(tmp) < w / 2 - 0.004), directa = veci && R.chance(v.vid === 'dormida' ? 0.6 : 0.82), brillo = R.range(0.25, 1), borde = R.chance(v.vid === 'dormida' ? 0.4 : 0.62);
      for (const [a, b] of directa ? [[i, j], [j, i]] : []) {
        const n = unidos[a].length; if (n >= 8) continue;
        const ang = ((Math.atan2(H[b].d.dot(H[a].e2), H[b].d.dot(H[a].e1)) / TAU) % 1 + 1) % 1, q = Math.min(65535, Math.round(ang * 65535)), k = (a * AN + NH + n) * 4;
        unidos[a].push(b); dr[k] = q >> 8; dr[k + 1] = q & 255; dr[k + 2] = brillo * 255; dr[k + 3] = 255;
      }
      for (const k of [(j * AN + i) * 4, (i * AN + j) * 4]) { dr[k + 1] = borde ? 255 : 0; dr[k + 2] = brillo * 255; dr[k + 3] = 255; }
    }
    const red = track(new THREE.DataTexture(dr, AN, NH, THREE.RGBAFormat)); red.minFilter = red.magFilter = THREE.NearestFilter; red.needsUpdate = true;

    const LU = { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime };
    const uTecho = { value: PAL.techo.map(C) }, uLuz = { value: PAL.luz.map(C) }, uVia = { value: C(PAL.via) }, uCielo = { value: C(PAL.cielo) };
    const uPlanta0 = { value: C(PAL.planta[0]) }, uPlanta1 = { value: C(PAL.planta[1]) }, uVida = { value: vida }, uSueno = { value: sueno }, uSem = { value: sem };

    /* ---------- suelo ---------- */
    const seg = alta ? 160 : baja ? 48 : 96;
    const suelo = new THREE.Mesh(track(new THREE.SphereGeometry(1, seg, seg / 2)), track(new THREE.ShaderMaterial({
      vertexShader: SUELO_VERT, fragmentShader: SUELO_FRAG(ctx),
      defines: { PASOS: alta ? 12 : baja ? 0 : 8, SOMBRAS: alta ? 6 : baja ? 2 : 4, OCT: alta ? 5 : baja ? 3 : 4, NUBES: alta ? 4 : baja ? 0 : 3 },
      uniforms: {
        ...LU, uHub: { value: uHub }, uHubB: { value: uHubB }, uNH: { value: H.length }, uSem, uMar: { value: v.mar }, uVerde: { value: v.verde }, uSueno, uVida, uPistas: { value: v.pistas }, uPaso: { value: v.paso }, uAlto: { value: v.alto },
        uNubes: { value: v.nubes }, uTraf: { value: civ < 3 ? civ * 0.15 : v.trafico }, uCanal: { value: v.canal }, uCaja: { value: v.cajas }, uRed: { value: red }, uTecho, uLuz, uVia, uAgua0: { value: C(PAL.agua[0]) }, uAgua1: { value: C(PAL.agua[1]) }, uPlanta0, uPlanta1, uCielo,
      },
    })));
    suelo.name = 'ciudad';
    root.add(suelo);

    /* ---------- torres, arcologías y cúpulas ---------- */
    R = azar(base + 101);
    const vecinos = H.map((h, i) => H.map((g, j) => [j, h.d.angleTo(g.d)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 5));
    const enCarta = (h, x, y, out) => { const r = Math.hypot(x, y), s = r > 1e-5 ? Math.sin(r) / r : 1; return out.copy(h.d).multiplyScalar(Math.cos(r)).addScaledVector(h.e1, x * s).addScaledVector(h.e2, y * s).normalize(); };
    const libre = (h, i, x, y, m) => { // fuera de las autopistas que salen de este centro
      for (const j of unidos[i]) { const g = H[j].d, gx = g.dot(h.e1), gy = g.dot(h.e2), l = Math.hypot(gx, gy) || 1; if ((x * gx + y * gy) > 0 && Math.abs(gx * y - gy * x) / l < 0.0085 + m) return false; }
      return true;
    };
    const nT = Math.round((alta ? 2100 : baja ? 170 : 720) * v.torres * (civ === 0 ? 0.7 : 1));
    const grupos = { escalonada: [], aguja: [], cilindro: [], cuna: [] }, claves = Object.keys(grupos);
    const pesosM = claves.map((k) => [k, R.range(0.3, 1.5)]);
    const sombras = [], p = new THREE.Vector3(), mat = new THREE.Matrix4(), X = new THREE.Vector3(), Z = new THREE.Vector3(), Y = new THREE.Vector3();
    const total = H.reduce((s, h) => s + h.fuerza * h.radio, 0);
    yield 'torres';
    for (const [i, h] of H.entries()) {
      yield 'torres'; const n = Math.round(nT * h.fuerza * h.radio / total * (v.trazado === 'mestizo' ? R.range(0.6, 1.4) : 1));
      for (let k = 0; k < n; k++) {
        const arteria = k % 4 === 3;
        let x, y, cerca;
        if (arteria) { // en fila junto a una autopista
          const j = unidos[i].length ? R.pick(unidos[i]) : vecinos[i][0][0], g = H[j].d, d = h.d.angleTo(g), gx = g.dot(h.e1), gy = g.dot(h.e2), l = Math.hypot(gx, gy) || 1, s = R.range(0.1, 0.5) * d, o = R.sign() * R.range(0.013, 0.02);
          x = gx / l * s - gy / l * o; y = gy / l * s + gx / l * o; cerca = 0.35 * (1 - s / d);
        } else {
          const r = h.radio * 1.35 * Math.sqrt(-Math.log(1 - R() * 0.93)) * 0.62, a = R() * TAU; x = Math.cos(a) * r; y = Math.sin(a) * r; cerca = Math.exp(-(r * r) / (h.radio * h.radio * 0.5));
        }
        const an = 0.0042 + 0.0062 * R() * (0.5 + cerca);
        if (!libre(h, i, x, y, an)) continue;
        enCarta(h, x, y, p);
        const rr = Math.hypot(x, y);
        if (zona(p) < v.mar + 0.012 && rr > h.radio * 1.5) continue;
        const alt = (0.018 + 0.03 * R() + 0.13 * Math.pow(cerca, 1.6) * h.fuerza * Math.pow(R(), 1.3)) * (v.vid === 'jardin' ? 0.8 : 1);
        const mod = R.weighted(pesosM);
        Y.copy(p); Z.crossVectors(h.e1, Y).normalize(); X.crossVectors(Y, Z);
        const g = h.tipo === 0 ? Math.atan2(y, x) : h.tipo === 2 ? R.int(0, 2) * Math.PI / 3 : 0;
        if (g) { const cx = Math.cos(g), sx = Math.sin(g); tmp.copy(X).multiplyScalar(cx).addScaledVector(Z, -sx); Z.multiplyScalar(cx).addScaledVector(X, sx); X.copy(tmp); }
        const ax = an * (mod === 'cuna' ? 1.5 : 1), az = mod === 'escalonada' ? an * R.range(0.6, 1.2) : ax;
        const m = new THREE.Matrix4().makeBasis(X.clone().multiplyScalar(ax), Y.clone().multiplyScalar(alt), Z.clone().multiplyScalar(az)).setPosition(p.x * 0.999, p.y * 0.999, p.z * 0.999);
        const lit = (sueno > 0.5 ? (R() < 0.3 ? 0.8 : 0.06) : R.range(0.45, 1.05));
        grupos[mod].push({ m, d: [R(), R.chance(0.7) ? h.luz : R(), lit, 0] });
        if (alt > 0.035) sombras.push([p.x, p.y, p.z, alt, an, R()]);
      }
    }
    yield 'torres';
    const uTorre = { ...LU, uTecho, uLuz, uCielo, uPlanta0, uPlanta1, uVida, uSueno };
    const instancias = (geo, lista, material, nombre) => {
      if (!lista.length) return null;
      const g = track(geo), M = track(new THREE.InstancedMesh(g, material, lista.length)), D = new Float32Array(lista.length * 4);
      lista.forEach((o, i) => { M.setMatrixAt(i, o.m); if (o.d) D.set(o.d, i * 4); });
      g.setAttribute('aD', new THREE.InstancedBufferAttribute(D, 4));
      M.name = nombre; M.frustumCulled = false; root.add(M);
      return M;
    };
    const matTorre = track(new THREE.ShaderMaterial({ vertexShader: TORRE_VERT, fragmentShader: TORRE_FRAG, uniforms: { ...uTorre, uRejilla: { value: new THREE.Vector2(3, 16) } } }));
    for (const k of claves) { yield 'torres'; instancias(torno(THREE, TORRES[k].p, TORRES[k].lados, true), grupos[k], matTorre, `torres-${k}`); }

    R = azar(base + 202);
    // arcologías: unas pocas, enormes, en el corazón de los centros más importantes
    const orden = H.map((h, i) => i).sort((a, b) => H[b].fuerza * H[b].near - H[a].fuerza * H[a].near).filter((i) => i >= nA || civ < 4);
    const arcos = [];
    for (let k = 0; k < Math.min(v.nCapital, orden.length); k++) {
      const h = H[orden[k]], alt = v.altCapital * (k === 0 ? 1 : R.range(0.45, 0.85)), an = alt * R.range(0.24, 0.32) * (v.arco === 'huso' ? 0.8 : 1);
      Y.copy(h.d); X.copy(h.e1); Z.crossVectors(X, Y);
      arcos.push({ m: new THREE.Matrix4().makeBasis(X.clone().multiplyScalar(an), Y.clone().multiplyScalar(alt), Z.clone().multiplyScalar(an)).setPosition(h.d.x * 0.999, h.d.y * 0.999, h.d.z * 0.999), d: [R(), h.luz, sueno > 0.5 ? (R() < 0.6 ? 0.6 : 0.1) : 1, 1] });
      sombras.push([h.d.x, h.d.y, h.d.z, alt, an * 0.8, R()]);
    }
    instancias(torno(THREE, perfilArcologia(v.arco), alta ? 28 : baja ? 10 : 18, false), arcos, track(new THREE.ShaderMaterial({ vertexShader: TORRE_VERT, fragmentShader: TORRE_FRAG, uniforms: { ...uTorre, uRejilla: { value: new THREE.Vector2(alta ? 1.5 : baja ? 4 : 2.4, 15) } } })), 'arcologias');

    yield 'cúpulas'; // cúpulas-jardín
    const nC = Math.round((alta ? 260 : baja ? 26 : 110) * v.cupulas), cup = [];
    for (let k = 0, g = 0; k < nC && g < nC * 5; g++) {
      const i = R.int(0, H.length - 1), h = H[i], r = h.near * 0.62 * Math.sqrt(R()), a = R() * TAU, x = Math.cos(a) * r, y = Math.sin(a) * r, s = R.range(0.011, 0.02) * (R.chance(0.14) ? 2.1 : 1);
      if (!libre(h, i, x, y, s)) continue;
      enCarta(h, x, y, p);
      if (zona(p) < v.mar + 0.02 && r > h.radio * 1.4) continue;
      Y.copy(p); Z.crossVectors(h.e1, Y).normalize(); X.crossVectors(Y, Z);
      cup.push({ m: new THREE.Matrix4().makeBasis(X.clone().multiplyScalar(s), Y.clone().multiplyScalar(s * 0.8), Z.clone().multiplyScalar(s)).setPosition(p.x, p.y, p.z), d: [R(), R(), 1, 0] });
      sombras.push([p.x, p.y, p.z, s * 0.7, s * 0.8, R()]); k++;
    }
    if (cup.length) {
      const n = baja ? 4 : 7, perf = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; perf.push([Math.cos(a), Math.sin(a), 0]); } perf[n][0] = 0;
      const g = torno(THREE, perf, baja ? 8 : 14, false), P0 = g.attributes.position, N0 = g.attributes.normal;
      for (let i = 0; i < P0.count; i++) { const l = Math.hypot(P0.getX(i), P0.getY(i), P0.getZ(i)); N0.setXYZ(i, P0.getX(i) / l, P0.getY(i) / l, P0.getZ(i) / l); }
      instancias(g, cup, track(new THREE.ShaderMaterial({ vertexShader: TORRE_VERT, fragmentShader: CUPULA_FRAG, uniforms: { ...LU, uLuz, uCielo, uPlanta0, uPlanta1, uVida } })), 'cupulas');
    }

    yield 'sombras'; // sombras proyectadas de torres, arcologías y cúpulas
    if (!baja && sombras.length) {
      sombras.sort((a, b) => b[3] - a[3]); const S = sombras.slice(0, alta ? 1600 : 500), g = track(new THREE.InstancedBufferGeometry()), aS = [], aB = [];
      const q = new THREE.PlaneGeometry(1, 1, 1, 3); g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setIndex(q.index);
      for (const s of S) { aB.push(s[0], s[1], s[2]); aS.push(s[3], s[4], s[5]); aS.push(0); }
      g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(aB), 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(aS), 4)); g.instanceCount = S.length;
      const m = new THREE.Mesh(g, track(new THREE.ShaderMaterial({ vertexShader: SOMBRA_VERT, fragmentShader: SOMBRA_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uLightDir: ctx.uLightDir } })));
      m.name = 'sombras'; m.frustumCulled = false; m.renderOrder = 1; root.add(m);
    }

    /* ---------- órbita: anillo habitado, muelles y ascensores ---------- */
    R = azar(base + 303);
    const uCol = { value: C(PAL.techo[2]).lerp(C(0x9a9fae), 0.4) }, uCol2 = { value: C(PAL.techo[0]).lerp(C(0x4a4d5c), 0.35) };
    const uCasco = { ...LU, uCol, uCol2, uLuz, uCielo, uPlanta0, uSem, uArco: { value: new THREE.Vector3(0, 0, 0) } };
    const casco = (ancho, roto = 0) => track(new THREE.ShaderMaterial({ vertexShader: CASCO_VERT, fragmentShader: CASCO_FRAG, side: roto ? THREE.DoubleSide : THREE.FrontSide, uniforms: { ...uCasco, uVida: { value: Math.max(vida, 0.12) }, uRoto: { value: roto }, uAncho: { value: ancho } } }));
    const A = v.anillo, modo = v.orbita, hayAnillo = civ >= 4 && modo !== 'estaciones', rA = A.r;
    const semi = 0.24, enArco = (a) => modo !== 'arcos' || Math.abs((((a - f0) / TAU * nA + 0.5) % 1 + 1) % 1 - 0.5) < semi - 0.01;
    if (modo === 'arcos') uCasco.uArco.value.set(nA, semi, f0 / TAU);
    const aro = function* (r, w, th, roto, arco = true) { // sección rectangular: cara interior con jardines, cantos con luz
      const s = alta ? 220 : baja ? 72 : 130, u = 540 / s;
      const g = torno(THREE, [[r - th, -w, 1], [r - th * 0.2, -w * 1.02, 2], [r, -w, 0], [r, -w * 0.3, 1], [r + th * 0.8, -w * 0.24, 0], [r + th * 0.8, w * 0.24, 1], [r, w * 0.3, 0], [r, w, 2], [r - th * 0.2, w * 1.02, 1], [r - th, w, 3], [r - th, -w, 3]], s, false);
      yield 'aro'; const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * u, U.getY(i) / w * 0.5 + 0.5);
      yield 'aro'; const mt = casco(9, roto); if (!arco) mt.uniforms.uArco = { value: new THREE.Vector3() }; if (modo === 'arcos') mt.side = THREE.DoubleSide;
      const m = new THREE.Mesh(track(g), mt); m.name = 'anillo-orbital'; root.add(m); return m;
    };
    const cruz = [R.range(0.9, 1.35) * R.sign(), R.range(-0.4, 0.4)];
    if (hayAnillo) { yield 'aros'; yield* aro(rA, A.ancho, 0.013, A.roto); yield 'aros'; if (A.doble) yield* aro(rA + 0.11, A.ancho * 0.45, 0.008, A.roto);
      if (modo === 'cruzados') { yield 'aros'; const m = yield* aro(Math.max(1.25, rA - 0.11), A.ancho * 0.6, 0.009, A.roto, false); m.rotation.set(cruz[0], 0, cruz[1]); } }
    yield 'ascensores'; const ascensores = [];
    for (let i = 0; i < nA; i++) {
      if (civ < 3) break;
      const d = H[i].d, alto = (hayAnillo ? rA : (H[i].cima = R.range(1.26, 1.44))) - 0.99; Y.copy(d); X.set(0, 1, 0); Z.crossVectors(X, Y);
      ascensores.push({ m: new THREE.Matrix4().makeBasis(X.clone().multiplyScalar(0.0046), Y.clone().multiplyScalar(alto), Z.clone().multiplyScalar(0.0046)).setPosition(d.x * 0.99, d.y * 0.99, d.z * 0.99), alto });
    }
    if (ascensores.length) {
      const g = track(torno(THREE, [[3.6, 0], [2.0, 0.06], [1.2, 0.14], [0.8, 0.3], [0.8, 0.6], [0.9, 0.94], [2.4, 1.0]], baja ? 4 : 6, false));
      const M = track(new THREE.InstancedMesh(g, track(new THREE.ShaderMaterial({ vertexShader: CASCO_VERT, fragmentShader: HAZ_FRAG, uniforms: { ...LU, uCol, uLuz, uVida: { value: Math.max(vida, 0.15) } } })), ascensores.length));
      ascensores.forEach((o, i) => M.setMatrixAt(i, o.m)); M.name = 'ascensores'; M.frustumCulled = false; root.add(M);
    }
    // estaciones de los ascensores, módulos del anillo y muelles con naves
    const caja = () => { const g = torno(THREE, [[1, -1, 0], [1, 1, 1], [0, 1, 1]], 4, true); const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 4, U.getY(i) * 0.5 + 0.5); return g; };
    const mod = [], naves = [];
    const poner = (lista, ang, r, y, sx, sy, sz) => { const c = Math.cos(ang), s = Math.sin(ang); lista.push(new THREE.Matrix4().makeBasis(new THREE.Vector3(-s * sx, 0, c * sx), new THREE.Vector3(c * sy, 0, s * sy), new THREE.Vector3(0, sz, 0)).setPosition(c * r, y, s * r)); };
    if (civ >= 3) for (const h of H.slice(0, nA)) {
      const a = Math.atan2(h.d.z, h.d.x), r = hayAnillo ? rA : 0;
      if (hayAnillo) { poner(mod, a, r + 0.012, 0, 0.026, 0.02, A.ancho * 1.5); poner(mod, a, r + 0.045, 0, 0.012, 0.022, A.ancho * 0.7); }
    }
    if (hayAnillo) {
      const nM = baja ? 16 : alta ? 110 : 50;
      for (let i = 0; i < nM; i++) { const a = R() * TAU, s = R.sign(); if ((A.roto && R() < A.roto) || !enArco(a)) continue; poner(mod, a, rA + R.range(-0.004, 0.014), s * A.ancho * R.range(0.4, 1.12), R.range(0.006, 0.02), R.range(0.005, 0.014), R.range(0.006, 0.02)); }
      for (let i = 0; i < A.muelles; i++) {
        const a = f0 + (i + 0.5) / A.muelles * TAU + R.range(-0.02, 0.02), l = R.range(0.035, 0.075) * (v.vid === 'puerto' ? 1.35 : 1), s = v.vid === 'puerto' && i % 2 ? -1 : 1, yy = s * A.ancho * R.range(0.1, 0.6);
        if ((A.roto && R() < A.roto) || !enArco(a)) continue;
        poner(mod, a, rA + l, yy, 0.0045, l, 0.0045);
        for (let k = 0; k < (baja ? 1 : 3); k++) if (R.chance(0.75)) poner(naves, a + R.sign() * 0.012, rA + l * R.range(0.5, 1.8), yy + R.range(-0.008, 0.008), R.range(0.003, 0.006), R.range(0.008, 0.018), R.range(0.0025, 0.005));
      }
    }
    if (civ >= 3 && !hayAnillo) { // cada ascensor acaba en una estación-plato, y desde el nivel 4 con muelles alrededor
      const plato = [[0, -0.5, 0], [0.12, -0.42, 0], [0.2, -0.16, 0], [0.62, -0.1, 0], [1, -0.02, 2], [1, 0.02, 1], [0.84, 0.04, 3], [0.3, 0.06, 0], [0.22, 0.2, 0], [0.26, 0.26, 2], [0.2, 0.3, 0], [0.03, 0.62, 2], [0, 0.66]];
      const g = track(torno(THREE, plato, alta ? 40 : baja ? 14 : 24, false)), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setX(i, U.getX(i) * (alta ? 1 : baja ? 3 : 1.7));
      const mt = casco(16); mt.uniforms.uArco = { value: new THREE.Vector3() };
      const M = track(new THREE.InstancedMesh(g, mt, nA));
      H.slice(0, nA).forEach((h, i) => {
        const s = (civ >= 4 ? R.range(0.1, 0.16) : 0.06); Y.copy(h.d); X.set(0, 1, 0); Z.crossVectors(X, Y);
        M.setMatrixAt(i, new THREE.Matrix4().makeBasis(X.clone().multiplyScalar(s), Y.clone().multiplyScalar(s), Z.clone().multiplyScalar(s)).setPosition(h.d.x * h.cima, h.d.y * h.cima, h.d.z * h.cima));
        const a = Math.atan2(h.d.z, h.d.x), n = civ >= 4 ? (baja ? 3 : 9) : 0;
        for (let k = 0; k < n; k++) { const t = k / n * TAU, rr = s * R.range(1.1, 1.45); poner(naves, a + Math.cos(t) * rr / h.cima, h.cima + R.range(-0.01, 0.01), Math.sin(t) * rr, R.range(0.003, 0.006), R.range(0.007, 0.014), R.range(0.003, 0.005)); }
      });
      M.name = 'estaciones'; M.frustumCulled = false; root.add(M);
    }
    if (mod.length) { const M = track(new THREE.InstancedMesh(track(caja()), casco(3), mod.length)); mod.forEach((m, i) => M.setMatrixAt(i, m)); M.name = 'modulos'; M.frustumCulled = false; root.add(M); }
    if (naves.length) { const g = track(torno(THREE, [[0.2, -1, 2], [0.7, -0.9, 0], [1, -0.1, 0], [0.7, 0.55, 1], [0.1, 1, 1], [0, 1]], 5, false)); const M = track(new THREE.InstancedMesh(g, casco(3), naves.length)); naves.forEach((m, i) => M.setMatrixAt(i, m)); M.name = 'naves-atracadas'; M.frustumCulled = false; root.add(M); }

    /* ---------- tráfico aéreo ---------- */
    R = azar(base + 404);
    const uPx = { value: 500 };
    const nP = Math.round((alta ? 2600 : baja ? 360 : 1100) * v.trafico * [0, 0, 0.12, 0.7, 1, 1.25][civ]);
    if (nP > 4) {
      const aA = [], aB = [], aC = [], aE = [], pares = [];
      H.forEach((h, i) => vecinos[i].slice(0, 3).forEach(([j, d]) => { if (d < 1.1 && !pares.some((q) => (q[0] === j && q[1] === i))) pares.push([i, j, d]); }));
      const carriles = Array.from({ length: v.vid === 'puerto' ? 7 : 4 }, () => { const d = R.chance(0.35) ? [R.range(-0.25, 0.25), 1, R.range(-0.25, 0.25)] : R.dir(); const n = new THREE.Vector3(...d).normalize(), a = new THREE.Vector3(...R.dir()).cross(n).normalize(); return { a, b: new THREE.Vector3().crossVectors(n, a), h: R.range(0.06, 0.24), v: R.range(0.006, 0.014) * R.sign(), c: R() }; });
      for (let i = 0; i < nP; i++) {
        if (i % 5 < 3 && pares.length) { // arcos entre centros, en pequeños convoyes
          const q = pares[Math.floor(R() * pares.length)], ida = R.chance(0.5), a = H[q[ida ? 0 : 1]].d, b = H[q[ida ? 1 : 0]].d, o = R.sign() * 0.004;
          aA.push(a.x + o * b.z, a.y, a.z - o * b.x); aB.push(b.x, b.y, b.z); aC.push(0.018 + 0.09 * q[2] * (0.6 + 0.4 * ((q[0] * 7 + q[1] * 3) % 5) / 4), Math.floor(R() * 7) / 7 + R.range(0, 0.075), R.range(0.026, 0.03) / q[2], 0);
          aE.push(R.range(0.0045, 0.0075), ida ? R() * 0.3 : 0.4 + R() * 0.6, R.range(0.6, 1.5));
        } else {
          const c = R.pick(carriles); aA.push(c.a.x, c.a.y, c.a.z); aB.push(c.b.x, c.b.y, c.b.z); aC.push(c.h + R.range(-0.004, 0.004), Math.floor(R() * 9) / 9 + R.range(0, 0.05), c.v, 1);
          aE.push(R.range(0.004, 0.007), (c.c + R() * 0.25) % 1, R.range(0.5, 1.3));
        }
      }
      const g = track(new THREE.BufferGeometry()), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n), n = aC.length / 4;
      g.setAttribute('position', f(aA, 3)); g.setAttribute('aA', f(aA, 3)); g.setAttribute('aB', f(aB, 3)); g.setAttribute('aC', f(aC, 4)); g.setAttribute('aE', f(aE, 3)); g.setDrawRange(0, n);
      const pts = new THREE.Points(g, track(new THREE.ShaderMaterial({ vertexShader: TRAF_VERT, fragmentShader: TRAF_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: ctx.uTime, uLightDir: ctx.uLightDir, uPx, uLuz, uVia } })));
      const vp = new THREE.Vector4();
      pts.onBeforeRender = (r, _s, cam) => { r.getCurrentViewport(vp); uPx.value = vp.w * cam.projectionMatrix.elements[5] * 0.5; };
      pts.name = 'trafico'; pts.frustumCulled = false; pts.renderOrder = 4; root.add(pts);
    }

    return { root, mesh: suelo };
  },
};
