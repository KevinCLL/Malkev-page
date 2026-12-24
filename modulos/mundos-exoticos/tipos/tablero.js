// tablero.js · «Mundo tablero» · equipo F (mundos de juego y arte)
// Un planeta cuya superficie es un tablero gigante: casillas en relieve (hexagonales o cuadradas según la
// semilla), caminos de colores, zonas temáticas y fichas genéricas (peones clásicos, cubos de recursos,
// cartas, discos). Sus lunas son dados que ruedan despacio por el cielo (lunas propias: lunas [0, 0]).
// Variantes: Territorios (hexágonos de terreno), Carrera (camino de colores que rodea el mundo),
// Ajedrezado (casillas claras y oscuras) y Mazmorra (salas, pasillos, antorchas y lava).

/* ---------------- utilidades deterministas (sin Math.random) ---------------- */
function tbRng(seed) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (x, y) => x + (y - x) * r();
  r.int = (x, y) => Math.floor(x + (y - x + 1) * r());
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.chance = (p) => r() < p;
  r.sign = () => (r() < 0.5 ? -1 : 1);
  r.dir = () => { const u = r() * 2 - 1, t = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); return [s * Math.cos(t), u, s * Math.sin(t)]; };
  return r;
}
function tbHash(a, b, c, s) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x1b873593) ^ Math.imul(s | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
function tbNoise(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const h = (i, j, k) => tbHash(xi + i, yi + j, zi + k, s);
  const L = (p, q, t) => p + (q - p) * t;
  return L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v),
    L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
function tbFbm(p, f, s, oct) {
  let x = p[0] * f + 11.3, y = p[1] * f + 5.7, z = p[2] * f + 2.9, a = 0.5, t = 0, n = 0;
  for (let i = 0; i < oct; i++) {
    t += a * tbNoise(x, y, z, s + i * 131); n += a;
    x = x * 2.03 + 1.7; y = y * 2.03 + 9.2; z = z * 2.03 + 4.1; a *= 0.5;
  }
  return t / n;
}
const tbDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const tbCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const tbNorm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const tbAdd = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const tbScale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
function tbFrame(c, hint) {
  let e1;
  if (hint) { const d = tbAdd(hint, c, -tbDot(hint, c)); if (Math.hypot(d[0], d[1], d[2]) > 1e-6) e1 = tbNorm(d); }
  if (!e1) e1 = tbNorm(tbCross(Math.abs(c[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], c));
  return [e1, tbCross(c, e1)];
}

/* ---------------- rejillas sobre la esfera ---------------- */
// Hexagonal: dual de una icosfera geodésica (10f²+2 casillas: hexágonos y 12 pentágonos).
function* tbHexGrid(f) {
  const g0 = (1 + Math.sqrt(5)) / 2;
  const V0 = [[-1, g0, 0], [1, g0, 0], [-1, -g0, 0], [1, -g0, 0], [0, -1, g0], [0, 1, g0], [0, -1, -g0], [0, 1, -g0], [g0, 0, -1], [g0, 0, 1], [-g0, 0, -1], [-g0, 0, 1]];
  const F0 = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const P = [];
  const add = (q) => { P.push(tbNorm(q)); return P.length - 1; };
  const corner = V0.map(add);
  const lerp = (a, b, s) => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
  const edges = new Map();
  const edge = (a, b) => {
    const lo = Math.min(a, b), hi = Math.max(a, b), k = lo * 16 + hi;
    let arr = edges.get(k);
    if (!arr) {
      arr = [corner[lo]];
      for (let i = 1; i < f; i++) arr.push(add(lerp(V0[lo], V0[hi], i / f)));
      arr.push(corner[hi]);
      edges.set(k, arr);
    }
    return a < b ? arr : arr.slice().reverse();
  };
  const tris = [];
  for (const [a, b, c] of F0) {
    if ((tris.length / (f * f)) % 5 === 4) yield 'rejilla';
    const ab = edge(a, b), ac = edge(a, c), cb = edge(c, b);
    const g = [];
    for (let i = 0; i <= f; i++) {
      g[i] = [];
      for (let j = 0; j <= f - i; j++) {
        if (j === 0) g[i][j] = ab[i];
        else if (i === 0) g[i][j] = ac[j];
        else if (i + j === f) g[i][j] = cb[i];
        else g[i][j] = add(tbAdd(tbAdd(V0[a], tbAdd(V0[b], V0[a], -1), i / f), tbAdd(V0[c], V0[a], -1), j / f));
      }
    }
    for (let i = 0; i < f; i++) for (let j = 0; j < f - i; j++) {
      tris.push([g[i][j], g[i + 1][j], g[i][j + 1]]);
      if (j < f - i - 1) tris.push([g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]]);
    }
  }
  yield 'rejilla'; const vt = P.map(() => []);
  const cent = tris.map((tr, ti) => { tr.forEach(v => vt[v].push(ti)); return tbNorm(tbAdd(tbAdd(P[tr[0]], P[tr[1]]), P[tr[2]])); });
  yield 'rejilla'; const nb = P.map(() => new Set());
  for (const [a, b, c] of tris) { nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
  yield 'rejilla'; // grafo de esquinas (para caminos sobre las aristas): dos triángulos que comparten arista
  const em = new Map(), cadj = tris.map(() => []);
  tris.forEach((tr, ti) => {
    for (let e = 0; e < 3; e++) {
      const a = tr[e], b = tr[(e + 1) % 3], k = a < b ? a * 100000 + b : b * 100000 + a;
      const o = em.get(k);
      if (o === undefined) em.set(k, ti); else { cadj[ti].push(o); cadj[o].push(ti); }
    }
  });
  yield 'rejilla'; const tiles = P.map((c, i) => {
    const [e1, e2] = tbFrame(c);
    const ks = vt[i].map(ti => ({ ti, a: Math.atan2(tbDot(cent[ti], e2), tbDot(cent[ti], e1)) })).sort((p, q) => p.a - q.a);
    return { c, k: ks.map(o => cent[o.ti]), ki: ks.map(o => o.ti), nb: [...nb[i]] };
  });
  return { tiles, corners: cent, cornerTiles: tris, cornerAdj: cadj };
}
// Cuadrada: esfera cubificada (6 caras de N×N casillas, con deformación tangente para igualar tamaños).
function* tbSquareGrid(N) {
  const map = (f, u, v) => f === 0 ? [1, v, -u] : f === 1 ? [-1, v, u] : f === 2 ? [u, 1, -v] : f === 3 ? [u, -1, v] : f === 4 ? [u, v, 1] : [-u, v, -1];
  const W = (s) => (s >= 1 ? 1 : s <= -1 ? -1 : Math.tan(s * Math.PI / 4));
  const tiles = [];
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u0 = -1 + 2 * i / N, u1 = -1 + 2 * (i + 1) / N, v0 = -1 + 2 * j / N, v1 = -1 + 2 * (j + 1) / N;
    const k = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => tbNorm(map(f, W(u), W(v))));
    const cc = map(f, (u0 + u1) / 2, (v0 + v1) / 2);
    const c = tbNorm(map(f, W((u0 + u1) / 2), W((v0 + v1) / 2)));
    const Lt = (x) => (x >= 1 ? N : x <= -1 ? -1 : Math.round((x + 1) * N / 2 - 0.5));
    tiles.push({ c, k, nb: [], par: (Lt(cc[0]) + Lt(cc[1]) + Lt(cc[2]) + (f === 2 || f === 3 ? 1 : 0)) & 1 });
    if (tiles.length % 400 === 0) yield 'rejilla';
  }
  yield 'rejilla'; const ek = new Map();
  const key = (p) => p.map(x => Math.round(x * 1e6)).join(',');
  for (const [ti, t] of tiles.entries()) {
    if (ti % 400 === 399) yield 'rejilla';
    for (let e = 0; e < 4; e++) {
      const a = key(t.k[e]), b = key(t.k[(e + 1) % 4]);
      const kk = a < b ? a + '|' + b : b + '|' + a;
      const o = ek.get(kk);
      if (o === undefined) ek.set(kk, ti); else { t.nb.push(o); tiles[o].nb.push(ti); }
    }
  }
  return { tiles, corners: null };
}

/* ---------------- paletas ---------------- */
const TB_PAL = {
  Territorios: [
    { n: 'Clásica', w: 3, base: 0x2e2218, sea: 0x2f74b5, forest: 0x2e6b34, field: 0xe2b93b, pasture: 0x8cc152, hills: 0xc0643a, mountain: 0x8a8f99, desert: 0xe7d3a1, atmo: 0x9cc8f0 },
    { n: 'Otoñal', w: 2, base: 0x2b1a12, sea: 0x3a6f8f, forest: 0x9c4a1c, field: 0xd99a2b, pasture: 0xb7a24a, hills: 0x8c3b2e, mountain: 0x6e6a73, desert: 0xe8c99a, atmo: 0xf0c890 },
    { n: 'Lavanda', w: 2, base: 0x24182f, sea: 0x4b3a8c, forest: 0x5e3a86, field: 0xc79ad9, pasture: 0x9b7fd1, hills: 0xb05a8a, mountain: 0x7c7398, desert: 0xeedcf5, atmo: 0xc8a8ff },
    { n: 'Invernal', w: 1, base: 0x1c2430, sea: 0x2d5d8a, forest: 0x2f5a4e, field: 0xd8e2e8, pasture: 0xa9c4b9, hills: 0x8f6b5a, mountain: 0xb9c3cf, desert: 0xf2f2f2, atmo: 0xcfe4ff },
  ],
  Carrera: [
    { n: 'Clásica', w: 3, base: 0x2b2b33, board: 0xf3e6c8, zones: [0xbfe3c0, 0xf6c9b5, 0xc9d8f2, 0xf2e2a0, 0xe0c8ec], track: [0xe23b3b, 0xf2c12e, 0x3bb273, 0x2f80ed], lake: 0x7fb8e6, atmo: 0xffe6b8 },
    { n: 'Neón violeta', w: 2, base: 0x140f22, board: 0x3a2d5c, zones: [0x5b4a8a, 0x7a5aa6, 0x4f6aa8, 0x8a5a9e], track: [0xff6fb5, 0xffd166, 0x6ee7ff, 0xb388ff, 0x7dffb0], lake: 0x3f7fd0, atmo: 0xb388ff },
    { n: 'Pastel', w: 2, base: 0x3a3340, board: 0xfbf3e4, zones: [0xffd6e0, 0xd6f5e3, 0xd8e8ff, 0xfff1c1], track: [0xff8fa3, 0x7bd3ea, 0xa1e887, 0xffc75f, 0xc39bd3], lake: 0x9fd4f0, atmo: 0xffd6e0 },
    { n: 'Madera', w: 2, base: 0x2a1a10, board: 0xc89b6d, zones: [0xa8774a, 0xd8b07a, 0x8f6a45, 0xb98a5a], track: [0xb83b3b, 0x2f6fb0, 0xe0b030, 0x3f8f4f], lake: 0x4f86a8, atmo: 0xf2c890 },
  ],
  Ajedrezado: [
    { n: 'Mármol', w: 3, base: 0x111114, light: 0xeeeae2, dark: 0x2b2b30, pa: 0xf4efe6, pb: 0x1d1d22, veins: 1, atmo: 0xd8dcf0 },
    { n: 'Torneo', w: 2, base: 0x1a2416, light: 0xeeeed2, dark: 0x769656, pa: 0xf6f1e4, pb: 0x2a2a2a, veins: 0, atmo: 0xd8f0c8 },
    { n: 'Amatista', w: 2, base: 0x150f20, light: 0xe6dcf5, dark: 0x5b3f8c, pa: 0xfff4fb, pb: 0x2a1640, veins: 1, atmo: 0xc8a8ff },
    { n: 'Taracea', w: 2, base: 0x1e130a, light: 0xe8c99b, dark: 0x8b5a2b, pa: 0xf2dfc0, pb: 0x3a2312, veins: 2, atmo: 0xf0d0a0 },
    { n: 'Damas', w: 1, base: 0x120d0d, light: 0xd94a3d, dark: 0x1f1f24, pa: 0xf0e8dc, pb: 0xb02a2a, veins: 0, atmo: 0xffb0a0 },
  ],
  Mazmorra: [
    { n: 'Piedra', w: 3, base: 0x09080a, floor: 0xb0a898, wall: 0x3e3a44, rock: 0x1c1a1f, lava: 0xff5a1f, torch: 0xffa040, water: 0x2d6a8a, gold: 0xd8a83a, atmo: 0xff9a60 },
    { n: 'Cripta violeta', w: 2, base: 0x07050c, floor: 0x9a8fb8, wall: 0x2c2440, rock: 0x15111f, lava: 0xb04dff, torch: 0xc77dff, water: 0x3a4f9a, gold: 0xe0c060, atmo: 0xb070ff },
    { n: 'Templo de arena', w: 2, base: 0x120c06, floor: 0xe2c9a0, wall: 0x7a5a38, rock: 0x2e2116, lava: 0xff7a2f, torch: 0xffc860, water: 0x3a9ab0, gold: 0xf0c040, atmo: 0xffc880 },
    { n: 'Glaciar', w: 1, base: 0x060a10, floor: 0xd4e6f2, wall: 0x3a5878, rock: 0x111a26, lava: 0x6fe3ff, torch: 0x9ff0ff, water: 0x2f5f9f, gold: 0xd0e8ff, atmo: 0x9fdcff },
  ],
};
const TB_CIV = [18, 22, 22, 18, 11, 9];
const TB_PLAYERS = [0xd63c3c, 0x2f6fd0, 0xf2c12e, 0x2fa05a, 0x8e4fd0, 0xf07a2a, 0xf4f1ea, 0x26252b];
const TB_DICE = [
  { body: 0xf4efe4, pip: 0x1b1b22 }, { body: 0xc8262e, pip: 0xfaf6ee }, { body: 0x1d1c24, pip: 0xf4f1ea },
  { body: 0x6a3fb0, pip: 0xfff2c0 }, { body: 0x2a7d4f, pip: 0xfdf8ee }, { body: 0x2c5fb8, pip: 0xfdf8ee }, { body: 0xf2c12e, pip: 0x2a1a10 },
];

/* ---------------- GLSL ---------------- */
const TB_TILE_VERT = /* glsl */`
attribute vec3 aColor;attribute vec4 aInfo;attribute vec3 aLocal;attribute vec3 aEmit;
varying vec3 vColor;varying vec4 vInfo;varying vec3 vLocal;varying vec3 vEmit;
varying vec3 vWN;varying vec3 vWP;varying vec3 vRad;varying vec3 vObj;
void main(){
  vColor=aColor;vInfo=aInfo;vLocal=aLocal;vEmit=aEmit;vObj=position;
  vec4 w=modelMatrix*vec4(position,1.0);vWP=w.xyz;
  vWN=normalize(mat3(modelMatrix)*normal);vRad=mat3(modelMatrix)*position;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

const TB_SDF = /* glsl */`
float tbStar(vec2 p,float r,float rf){
  const vec2 k1=vec2(0.809016994375,-0.587785252292);
  const vec2 k2=vec2(-0.809016994375,-0.587785252292);
  p.x=abs(p.x);
  p-=2.0*max(dot(k1,p),0.0)*k1;
  p-=2.0*max(dot(k2,p),0.0)*k2;
  p.x=abs(p.x);
  p.y-=r;
  vec2 ba=rf*vec2(-k1.y,k1.x)-vec2(0.0,1.0);
  float h=clamp(dot(p,ba)/dot(ba,ba),0.0,r);
  return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y);
}
float tbArrow(vec2 p){
  float shaft=max(abs(p.y)-0.13,abs(p.x+0.2)-0.36);
  float head=max(0.12-p.x,abs(p.y)-0.9*(0.62-p.x));
  return min(shaft,head);
}`;

// Todos los ruidos de una casilla en un solo bucle (ver ruidosGLSL), y cada una solo hace los de su material.
// grain: grano del cartón; lav y lav2: lava; mo: musgo, nieve y hielo; ve1 y ve2: vetas; br: barniz irregular
const TB_RUIDOS = [
  ['grain', 'vObj*95.0', 1, '', 'top>0.5'], ['lav', 'vObj*30.0+vec3(0.0,uTime*0.04,uTime*0.03)', 3, '', 'top>0.5&&k>=2.5&&k<3.5'], ['lav2', 'vObj*70.0-vec3(uTime*0.06)', 1, '', 'top>0.5&&k>=2.5&&k<3.5'],
  ['mo', 'vObj*(k<6.5?60.0:k<14.5?45.0:90.0)', 1, '', 'top>0.5&&((k>=5.5&&k<6.5)||k>=13.5)'],
  ['ve1', 'uVeins>1.5?vObj*20.0:vObj*9.0+rnd*7.0', 1, '', 'top>0.5&&uVeins>0.5&&k>=11.5&&k<13.5'], ['ve2', 'vObj*23.0', 1, '', 'top>0.5&&uVeins>0.5&&uVeins<=1.5&&k>=11.5&&k<13.5'],
  ['br.x', 'vObj*40.0', 1, '', 'top>0.5'], ['br.y', 'vObj*40.0+7.0', 1, '', 'top>0.5'], ['br.z', 'vObj*40.0+13.0', 1, '', 'top>0.5'],
];
const TB_TILE_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uAmb;uniform vec3 uLava;uniform float uVeins;
varying vec3 vColor;varying vec4 vInfo;varying vec3 vLocal;varying vec3 vEmit;
varying vec3 vWN;varying vec3 vWP;varying vec3 vRad;varying vec3 vObj;
#NOISE
#LIGHT
#SDF
void main(){
  float part=vInfo.x;float edge=vInfo.y;float icon=vInfo.z;float k=vInfo.w;
  vec3 col=vColor;vec2 lp=vLocal.xy;float rnd=vLocal.z;
  vec3 N=normalize(vWN);vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-vWP);
  float gloss=0.22;float gpow=40.0;vec3 always=vec3(0.0);
  float top=step(0.9,part);vec3 br=vec3(0.0);
  #MANCHAS
  if(top>0.5){
    grain=grain*0.5+0.5;
    if(k<0.5){ col*=0.95+0.07*grain;gloss=0.14; }
    else if(k<1.5){ // agua barnizada
      float w=sin((lp.x*0.7+lp.y)*7.0+uTime*0.7+rnd*6.28)*sin(lp.x*4.0-lp.y*2.0-uTime*0.45+rnd*3.0);
      col=mix(col*0.9,col*1.45+0.03,smoothstep(0.55,0.95,w)*0.55);
      gloss=0.85;gpow=70.0;
    }
    else if(k<2.5){ col*=1.0+0.1*(1.0-length(lp));gloss=0.55;gpow=55.0; }
    else if(k<3.5){ // lava / magia
      vec3 lv=mix(uLava*0.45,uLava*1.5+vec3(0.25,0.18,0.05),smoothstep(-0.25,0.55,lav+lav2*0.2));
      always=lv*(0.85+0.15*sin(uTime*0.8+rnd*6.0));col=lv*0.25;gloss=0.4;
    }
    else if(k<4.5){ // muro: sillares
      vec2 b=lp*vec2(2.2,3.2);b.x+=step(1.0,mod(floor(b.y),2.0))*0.5;
      vec2 fb=abs(fract(b)-0.5);float mortar=smoothstep(0.43,0.47,max(fb.x*0.9,fb.y));
      col*=1.45*(0.88+0.18*hash13(floor(vec3(b,rnd*91.0))))*(1.0-0.45*mortar)*(0.92+0.1*grain);
    }
    else if(k<5.5){ // losas
      vec3 vo=voronoi(vObj*34.0);float crack=smoothstep(0.06,0.0,vo.y-vo.x);
      col*=(0.9+0.14*vo.z)*(1.0-0.35*crack)*(0.94+0.08*grain);
    }
    else if(k<6.5){ col*=0.82+0.3*smoothstep(0.2,0.9,mo*0.5+0.5); }
    else if(k<7.5){ float st=sin((lp.x+lp.y)*18.0+rnd*3.0);col*=0.9+0.16*smoothstep(-0.2,0.8,st); }
    else if(k<8.5){ float d=step(0.82,hash13(floor(vObj*260.0)));col=mix(col*(0.95+0.08*grain),vec3(1.0,0.97,0.85),d*0.55); }
    else if(k<9.5){ float st=sin(lp.y*10.0+sin(lp.x*4.0+rnd*6.0)*1.4);col*=0.88+0.18*smoothstep(-0.3,0.9,st); }
    else if(k<10.5){ float st=sin(lp.y*8.0+sin(lp.x*3.0)*1.8+rnd*5.0);col*=0.93+0.11*smoothstep(0.0,1.0,st); }
    else if(k<11.5){ col*=0.9+0.15*grain; }
    else if(k<13.5){ // casillas de ajedrez: vetas de mármol o madera
      if(uVeins>1.5){ float g=sin((lp.x*1.3+ve1*0.6)*14.0+rnd*7.0);col*=0.9+0.12*g; }
      else if(uVeins>0.5){ float vn=abs(ve1+0.5*ve2);col=mix(col,col*(k<12.5?0.72:1.6)+0.02,smoothstep(0.06,0.0,vn)*0.6); }
      col*=0.97+0.05*grain;gloss=0.6;gpow=80.0;
    }
    else if(k<14.5){ col*=0.6+0.5*smoothstep(0.1,0.9,mo*0.5+0.5); gloss=0.05; }
    else { col*=0.85+0.3*smoothstep(0.3,0.9,mo*0.5+0.5);gloss=0.9;gpow=90.0; }
    // borde impreso de la casilla
    float line=smoothstep(0.035,0.0,abs(edge-0.17));
    col=mix(col,col*0.55,line*0.5);
    // iconos impresos
    if(icon>0.5){
      float d=1.0;
      if(icon<1.5) d=tbStar(lp*vec2(1.0,-1.0)*1.0+vec2(0.0,0.06),0.5,0.45);
      else if(icon<2.5) d=tbArrow(lp*1.15);
      else if(icon<3.5) d=abs(length(lp)-0.36)-0.08;
      else { d=min(tbStar(lp*vec2(1.0,-1.0)+vec2(0.0,0.05),0.42,0.42),abs(length(lp)-0.6)-0.05); }
      float m=smoothstep(0.03,-0.01,d);float o=smoothstep(0.08,0.02,abs(d));
      vec3 ic=icon>3.5?vec3(1.0,0.82,0.3):vec3(1.0,0.97,0.9);
      col=mix(col,col*0.35,o*0.6);col=mix(col,ic,m);
      always+=ic*m*0.0;
    }
  } else if(part>0.4){
    col*=1.08;
  } else {
    col*=0.42+0.5*smoothstep(0.0,1.0,edge);
    gloss=0.1;
  }
  float dif=max(dot(N,L),0.0);
  vec3 H=normalize(L+V);
  vec3 Ns=top>0.5?normalize(N*0.35+normalize(vRad)*0.65+br*0.03):N;
  float sp=pow(max(dot(Ns,H),0.0),gpow)*gloss*step(0.0,dot(N,L));
  float sky=0.5+0.5*dot(N,normalize(vRad));
  vec3 lit=col*(dif*uLightColor+uAmb*(0.6+0.4*sky))+sp*uLightColor;
  float night=1.0-smoothstep(-0.28,0.02,dot(normalize(vRad),L));
  vec3 em=vEmit;
  if(k<1.5&&k>0.5||k>1.5&&k<3.5||k>3.5&&k<5.5||k>14.5){}
  else { // luces de ciudad: ventanitas dentro de la casilla
    vec2 g=lp*3.6;vec2 cell=floor(g);vec2 f=fract(g)-0.5;
    float on=step(0.42,hash13(vec3(cell,rnd*57.0+3.0)));
    em*=0.3+1.9*on*smoothstep(0.34,0.1,length(f));
  }
  lit+=em*night*(top>0.5?1.0:0.35);
  lit+=always;
  gl_FragColor=vec4(lit,1.0);
  #include <colorspace_fragment>
}`;

const TB_BASE_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uColor;uniform vec3 uAmb;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
void main(){
  float d=max(dot(normalize(vWorldN),normalize(uLightDir)),0.0);
  gl_FragColor=vec4(uColor*(d*uLightColor*0.8+uAmb),1.0);
  #include <colorspace_fragment>
}`;

// Fichas: un mismo sombreador con estilos (#define STYLE) para peones, cubos, casas, árboles, montañas…
const TB_TOKEN_VERT = /* glsl */`
uniform vec3 uColor;
varying vec3 vLocal;varying vec3 vNObj;varying vec3 vWN;varying vec3 vWP;varying vec3 vRad;varying vec3 vCol;varying float vRand;
void main(){
  vec4 lp=vec4(position,1.0);vec3 nn=normal;
  #ifdef USE_INSTANCING
    lp=instanceMatrix*lp;nn=mat3(instanceMatrix)*nn;
    vRand=fract(sin(dot(instanceMatrix[3].xyz,vec3(127.1,311.7,74.7)))*43758.5453);
  #else
    vRand=0.5;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vCol=instanceColor;
  #else
    vCol=uColor;
  #endif
  vLocal=position;vNObj=normal;
  vec4 w=modelMatrix*lp;vWP=w.xyz;vWN=normalize(mat3(modelMatrix)*nn);vRad=mat3(modelMatrix)*lp.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const TB_TOKEN_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uAmb;uniform vec3 uGlow;uniform vec3 uAccent;
uniform vec3 uCenter;uniform float uRad;uniform float uGloss;
varying vec3 vLocal;varying vec3 vNObj;varying vec3 vWN;varying vec3 vWP;varying vec3 vRad;varying vec3 vCol;varying float vRand;
#NOISE
void main(){
  vec3 col=vCol;vec3 N=normalize(vWN);vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-vWP);
  float gloss=uGloss;float gpow=50.0;vec3 emit=vec3(0.0);vec3 always=vec3(0.0);
  float night=1.0-smoothstep(-0.28,0.02,dot(normalize(vRad),L));
  #if STYLE==1
    float g=sin(vLocal.x*38.0+snoise(vLocal*6.0+vRand*9.0)*2.5);col*=0.88+0.12*g;
  #elif STYLE==2
    bool roof=vNObj.y>0.3;
    if(roof){ col*=0.95+0.1*step(0.5,fract(vLocal.x*7.0)); }
    else {
      col=mix(vec3(0.95,0.92,0.86),col,0.18);
      vec2 f=abs(vNObj.z)>0.5?vec2(vLocal.x,vLocal.y):vec2(vLocal.z,vLocal.y);
      float win=step(abs(fract(f.x*2.6+0.5)-0.5),0.16)*step(abs(vLocal.y-0.3),0.1);
      float lit=step(0.22,fract(vRand*7.13));
      col=mix(col,vec3(0.16,0.2,0.3),win*0.85);
      emit=uGlow*win*lit*1.6;
      col*=0.8+0.2*smoothstep(0.0,0.2,vLocal.y);
    }
  #elif STYLE==3
    if(vLocal.y<0.2){ col=vec3(0.36,0.22,0.12); } else { col*=0.85+0.25*smoothstep(0.2,1.0,vLocal.y); }
    gloss=0.08;
  #elif STYLE==4
    float sn=smoothstep(0.6,0.66,vLocal.y+0.04*snoise(vLocal*14.0));
    col*=0.8+0.25*smoothstep(0.0,0.6,vLocal.y);col=mix(col,vec3(0.96,0.97,1.0),sn);gloss=0.1+0.3*sn;
  #elif STYLE==5
    if(vLocal.y>0.62){
      float fl=0.75+0.25*sin(uTime*7.0+vRand*40.0)*sin(uTime*3.1+vRand*13.0);
      col=uGlow;always=uGlow*(1.6+0.6*fl)*(1.0-smoothstep(0.62,1.15,vLocal.y)*0.3);
    } else { col=vec3(0.25,0.17,0.1); }
  #elif STYLE==6
    float rr=length(vLocal.xz);
    if(vNObj.y>0.5){ col*=0.9+0.12*smoothstep(0.0,0.03,abs(fract(rr*9.0)-0.5)-0.38); }
    else { col*=0.85+0.15*step(0.5,fract(atan(vLocal.z,vLocal.x+1e-7)*7.0)); }
  #elif STYLE==7
    float band=step(0.82,fract(vLocal.y*9.0));
    col*=0.9+0.1*band;emit=uGlow*band*1.4;
  #elif STYLE==8
    col=mix(col,col*1.4+0.1,pow(max(dot(N,V),0.0),3.0)*0.5);gloss=0.9;gpow=90.0;
    always=col*(0.12+0.5*night)*(0.7+0.3*sin(uTime*1.3+vRand*20.0));
  #elif STYLE==9
    if(vNObj.y>0.5){
      vec2 q=vLocal.xz;
      float bd=step(0.24,abs(q.x))+step(0.37,abs(q.y));
      float em=step(abs(q.x)/0.13+abs(q.y)/0.19,1.0);
      col=mix(vec3(0.97,0.95,0.9),col,clamp(bd,0.0,1.0)*0.9);
      col=mix(col,vCol*0.9,em);
    } else if(vNObj.y<-0.5){
      vec2 q=vLocal.xz*24.0;float lat=step(0.5,fract(q.x+q.y))*0.5+step(0.5,fract(q.x-q.y))*0.5;
      col=mix(uAccent,uAccent*1.35,lat);
    } else { col=vec3(0.95,0.93,0.88); }
    gloss=0.3;
  #elif STYLE==10
    float band=step(0.38,abs(vLocal.x))+step(0.82,vLocal.y/0.7);
    col=mix(col,uAccent,clamp(band,0.0,1.0));gloss=0.5;
    float lock=step(length(vec2(vLocal.x,vLocal.y-0.5)),0.08)*step(0.3,vNObj.z);
    col=mix(col,uAccent*1.3,lock);
  #elif STYLE==11
    emit=uGlow*1.2;gloss=0.5;
  #elif STYLE==12
    float bl=step(0.8,fract(vRand*13.0))*(0.6+0.4*step(0.5,fract(uTime*0.5+vRand*7.0)));
    col*=0.85;emit=uGlow*0.16+uGlow*bl*1.6;always=uGlow*bl*0.5;gloss=0.5;
  #endif
  float sh=1.0;
  #ifdef SHADOW
    vec3 oc=vWP-uCenter;float b=dot(oc,L);float cc=dot(oc,oc)-uRad*uRad;float disc=b*b-cc;
    sh=(disc>0.0&&b<0.0)?1.0-smoothstep(0.0,uRad*uRad*0.06,disc):1.0;
  #endif
  float dif=max(dot(N,L),0.0)*sh;
  vec3 H=normalize(L+V);float sp=pow(max(dot(N,H),0.0),gpow)*gloss*step(0.0,dot(N,L))*sh;
  vec3 lit=col*(dif*uLightColor+uAmb)+sp*uLightColor;
  lit+=emit*night+always;
  gl_FragColor=vec4(lit,1.0);
  #include <colorspace_fragment>
}`;

const TB_DIE_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uBody;uniform vec3 uPip;uniform vec3 uCenter;uniform float uRad;uniform vec3 uAmb;
varying vec3 vLocal;varying vec3 vNObj;varying vec3 vWN;varying vec3 vWP;varying vec3 vRad;varying vec3 vCol;varying float vRand;
#ifdef D20
varying vec3 vBary;
#endif
float pipAt(vec2 uv,vec2 c){return smoothstep(0.095,0.08,length(uv-c));}
float pips(vec2 uv,int n){
  float s=0.0;float a=0.26;
  if(n==1||n==3||n==5) s+=pipAt(uv,vec2(0.0));
  if(n>=2){ s+=pipAt(uv,vec2(-a,-a));s+=pipAt(uv,vec2(a,a)); }
  if(n>=4){ s+=pipAt(uv,vec2(-a,a));s+=pipAt(uv,vec2(a,-a)); }
  if(n==6){ s+=pipAt(uv,vec2(-a,0.0));s+=pipAt(uv,vec2(a,0.0)); }
  return clamp(s,0.0,1.0);
}
void main(){
  vec3 col=uBody;vec3 N=normalize(vWN);vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-vWP);
  #ifdef D20
    float e=min(vBary.x,min(vBary.y,vBary.z));
    float fid=fract(sin(dot(floor(vNObj*7.0+0.5),vec3(12.9,78.2,37.7)))*43758.5);
    col*=0.85+0.3*fid;
    col=mix(col,uPip,smoothstep(0.03,0.0,abs(e-0.12))*0.9);
    col=mix(col,col*1.5+0.1,smoothstep(0.03,0.0,e)*0.6);
  #else
    vec3 a=abs(vNObj);int n;vec2 uv;
    if(a.x>a.y&&a.x>a.z){ n=vNObj.x>0.0?1:6;uv=vLocal.zy; }
    else if(a.y>a.z){ n=vNObj.y>0.0?2:5;uv=vLocal.xz; }
    else { n=vNObj.z>0.0?3:4;uv=vLocal.xy; }
    float p=pips(uv,n);
    col=mix(col,uPip,p);
  #endif
  vec3 oc=vWP-uCenter;float b=dot(oc,L);float cc=dot(oc,oc)-uRad*uRad;float disc=b*b-cc;
  float sh=(disc>0.0&&b<0.0)?1.0-smoothstep(0.0,uRad*uRad*0.06,disc):1.0;
  float dif=max(dot(N,L),0.0)*sh;
  vec3 H=normalize(L+V);float sp=pow(max(dot(N,H),0.0),70.0)*0.7*step(0.0,dot(N,L))*sh;
  float rim=pow(max(1.0-max(dot(N,V),0.0),0.0),3.0);
  vec3 lit=col*(dif*uLightColor*1.05+uAmb+0.04)+sp*uLightColor+uBody*rim*0.12*sh;
  gl_FragColor=vec4(lit,1.0);
  #include <colorspace_fragment>
}`;

/* ---------------- geometrías de fichas ---------------- */
function tbPawnGeo(THREE, seg) {
  const pts = [[0, 0], [0.3, 0], [0.31, 0.03], [0.3, 0.07], [0.25, 0.1], [0.2, 0.13], [0.15, 0.22], [0.12, 0.38], [0.105, 0.52], [0.16, 0.555], [0.17, 0.585], [0.1, 0.615]];
  for (let i = 0; i <= 8; i++) { const a = -1.2 + (Math.PI / 2 + 1.2) * i / 8; pts.push([0.155 * Math.cos(a), 0.765 + 0.155 * Math.sin(a)]); }
  pts[pts.length - 1][0] = 0;
  return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(0, p[0]), p[1])), seg);
}
function tbTowerGeo(THREE, seg) {
  const pts = [[0, 0], [0.42, 0], [0.42, 0.06], [0.34, 0.1], [0.3, 0.8], [0.38, 0.86], [0.38, 1.0], [0, 1.0]];
  return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
}
function tbHouseGeo(THREE) {
  const P = [], Nn = [];
  const quad = (a, b, c, d, n) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) Nn.push(...n); };
  const tri = (a, b, c, n) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) Nn.push(...n); };
  const w = 0.5, d = 0.38, h = 0.55, r = 0.95;
  quad([-w, 0, d], [w, 0, d], [w, h, d], [-w, h, d], [0, 0, 1]);
  quad([w, 0, -d], [-w, 0, -d], [-w, h, -d], [w, h, -d], [0, 0, -1]);
  quad([w, 0, d], [w, 0, -d], [w, h, -d], [w, h, d], [1, 0, 0]);
  quad([-w, 0, -d], [-w, 0, d], [-w, h, d], [-w, h, -d], [-1, 0, 0]);
  tri([w, h, d], [w, h, -d], [w, r, 0], [1, 0, 0]);
  tri([-w, h, -d], [-w, h, d], [-w, r, 0], [-1, 0, 0]);
  const s = tbNorm([0, d, r - h]);
  quad([-w, h, d], [w, h, d], [w, r, 0], [-w, r, 0], s);
  quad([w, h, -d], [-w, h, -d], [-w, r, 0], [w, r, 0], [0, s[1], -s[2]]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
  return g;
}
function tbMerge(THREE, list) {
  const P = [], Nn = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    P.push(...g.attributes.position.array); Nn.push(...g.attributes.normal.array);
    if (g !== g0) g.dispose();
    g0.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
  return out;
}
function tbRoundedCube(THREE, seg, n) {
  const g = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg);
  const p = g.attributes.position, nr = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const d = tbNorm([p.getX(i), p.getY(i), p.getZ(i)]);
    const s = Math.pow(Math.pow(Math.abs(d[0]), n) + Math.pow(Math.abs(d[1]), n) + Math.pow(Math.abs(d[2]), n), 1 / n);
    const X = d[0] / s * 0.5, Y = d[1] / s * 0.5, Z = d[2] / s * 0.5;
    p.setXYZ(i, X, Y, Z);
    const gn = tbNorm([Math.sign(X) * Math.pow(Math.abs(X * 2), n - 1), Math.sign(Y) * Math.pow(Math.abs(Y * 2), n - 1), Math.sign(Z) * Math.pow(Math.abs(Z * 2), n - 1)]);
    nr.setXYZ(i, gn[0], gn[1], gn[2]);
  }
  return g;
}

/* ---------------- textos ---------------- */
const TB_TXT = {
  descripcion: [
    'Visto desde órbita, {nombre} parece un tablero que alguien desplegó sobre una esfera y se olvidó de recoger: casillas, caminos de colores y fichas del tamaño de montañas.',
    'Cada casilla mide lo que una comarca. Al amanecer, los peones gigantes proyectan sombras de varios kilómetros sobre las casillas vecinas.',
    'Sus montañas son hexágonos apilados y sus mares, casillas azules donde, por reglamento, está prohibido construir.',
    'Un camino de colores da la vuelta al planeta entero. Nadie ha llegado nunca a la meta, pero todo el mundo tiene una teoría sobre dónde está.',
    'Hay quien dice que el planeta es en realidad la caja, y que el juego de verdad sigue dentro, esperando a que alguien la abra con cuidado.',
    'En {lugar} las casillas crujen como cartón viejo cuando cambia el tiempo. Los geólogos locales lo llaman «barajar».',
    'Sus lunas son dados que ruedan despacio por el cielo; las mareas dependen del número que muestran al salir.',
    'Es el único planeta catalogado con instrucciones. Ocupan cuatrocientas páginas y la última dice: «en caso de duda, decide el anfitrión».',
  ],
  lugares: ['la Casilla de Salida', 'el Mar de las Fichas Perdidas', 'la Esquina del Turno Eterno', 'el Hexágono Central', 'la Llanura del Doble Seis', 'el Pliegue del Tablero', 'la Montaña de Cartas', 'el Atajo Prohibido'],
  lugaresVar: {
    Territorios: ['la Cordillera de Seis Lados', 'el Puerto de las Ovejas de Madera'],
    Carrera: ['la Recta de los Dados', 'la Curva del «Vuelve a Empezar»'],
    Ajedrezado: ['la Fila de Coronación', 'la Diagonal del Alfil Perdido'],
    Mazmorra: ['la Sala del Tesoro', 'el Pasillo de las Trampas', 'el Pozo del Dragón Dormido'],
  },
  leyendas: [
    'Dicen que en {lugar} hay una ficha que nadie ha movido desde el primer turno, y que el planeta entero espera a que alguien se atreva.',
    'Cuando las lunas-dado suman siete, las mareas cambian de sentido y los peones gigantes giran la cabeza hacia el cielo.',
    'En {lugar} se guarda el reglamento original. Tiene cuatrocientas páginas, ninguna errata y una nota al margen: «la casa manda».',
    'Nadie recuerda quién empezó la partida, pero todos recuerdan perfectamente quién se enfadó.',
    'Una vez cada siglo cae del cielo una carta sobre {lugar}. Siempre dice lo mismo: «avanza tres casillas».',
  ],
  civFrases: [
    'Sus habitantes deciden las leyes a los dados; unas elecciones duran exactamente lo que tarda en salir un doble seis.',
    'Las ciudades crecen casilla a casilla, y está muy mal visto construir sin esperar tu turno.',
    'Tienen una misma palabra para «esperar turno», «paciencia» y «cariño».',
    'De noche se encienden las calles entre las casillas y el planeta entero parece un tablero de luces.',
    'Cada familia guarda una ficha heredada; perderla debajo del sofá es la peor desgracia imaginable.',
  ],
};

export default {
  id: 'tablero',
  nombre: 'Mundo tablero',
  familia: 'ludico',
  zonas: ['habitable'],
  peso: 6,
  descripcionCorta: 'Un planeta hecho tablero: casillas, caminos de colores, fichas gigantes y lunas que son dados.',
  epitetos: ['de las Casillas', 'del Turno Eterno', 'del Doble Seis', 'de Cartón', 'Hexagonal', 'de la Ficha Perdida', 'del Último Dado'],
  radioKm: [3000, 7500],
  lunas: [0, 0],
  civilizacion: TB_CIV,

  spec(rng, base) {
    const variante = rng.weighted([['Territorios', 3], ['Carrera', 3], ['Ajedrezado', 2], ['Mazmorra', 2]]);
    const hex = variante === 'Territorios' ? true : variante === 'Ajedrezado' ? false : variante === 'Mazmorra' ? rng.chance(0.3) : rng.chance(0.5);
    const res = variante === 'Mazmorra' ? (hex ? rng.int(12, 14) : 2 * rng.int(6, 8)) : hex ? rng.int(9, 12) : 2 * rng.int(4, 6);
    const pals = TB_PAL[variante];
    const pal = rng.weighted(pals.map(p => [p, p.w]));
    const civ = rng.weighted(TB_CIV.map((w, i) => [i, w]));
    const sn = rng.int(1, 2147483646);
    const nTiles = hex ? 10 * res * res + 2 : 6 * res * res;

    // Dados en órbita (lunas propias)
    const nDice = rng.weighted([[1, 2], [2, 5], [3, 2]]);
    const dice = [];
    let dist = 1.75;
    const cardRing = rng.chance(variante === 'Carrera' ? 0.4 : 0.28) ? {
      r: rng.range(1.5, 1.72), n: 0, tilt: rng.sign() * rng.range(0.32, 0.55), roll: rng.range(-0.25, 0.25),
      back: rng.pick([0x8e2a3a, 0x2a4a8e, 0x5a2a8e, 0x1f6a4a, 0x8e6a1f]), speed: rng.range(0.015, 0.03) * rng.sign(),
    } : null;
    if (cardRing) dist = cardRing.r + 0.45;
    for (let i = 0; i < nDice; i++) {
      const d20 = variante === 'Mazmorra' && i === nDice - 1 && rng.chance(0.7);
      const c = rng.pick(TB_DICE);
      const size = rng.range(0.15, 0.22) * (d20 ? 1.25 : 1);
      dist += rng.range(0.25, 0.6) + size;
      dice.push({
        kind: d20 ? 'd20' : 'd6', body: c.body, pip: c.pip, size: +size.toFixed(3), dist: +dist.toFixed(3),
        incl: rng.range(-0.45, 0.45), phase: rng.range(0, Math.PI * 2), speed: rng.range(0.05, 0.11) * (rng.chance(0.85) ? 1 : -1),
        tumble: [rng.range(-0.35, 0.35), rng.range(-0.35, 0.35), rng.range(-0.25, 0.25)], rot: [rng() * 6.28, rng() * 6.28, rng() * 6.28],
      });
    }
    const extent = cardRing ? cardRing.r + 0.12 : 1;

    // Datos físicos
    const mazmorra = variante === 'Mazmorra';
    const temperatura = mazmorra ? rng.int(6, 15) : rng.int(17, 25);
    const players = [];
    const pool = TB_PLAYERS.slice(0, 6);
    for (let i = 0; i < 4; i++) players.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);

    const P = pal;
    let paleta, suelo, biomas, liquido, rocas, flora, emisivo, relieve, rugosidad, cielo, niebla, luzAmbiente, particulas, clima, sonido, fauna, vida;
    const estructuras = [];
    if (variante === 'Territorios') {
      paleta = [P.sea, P.desert, P.field, P.pasture, P.forest, P.mountain];
      suelo = 'cartón lacado'; relieve = 0.45; rugosidad = 0.25;
      biomas = ['bosque de casillas', 'campos de trigo', 'praderas', 'colinas de arcilla', 'cordilleras hexagonales'];
      liquido = { tipo: 'agua barnizada', color: P.sea, nivel: 0.22 };
      flora = ['árboles de madera torneada', 'bosque de fichas verdes', 'hierba de fieltro'];
      rocas = ['montañas de cartón piedra', 'cubos de recursos', 'peones gigantes', 'cartas caídas'];
      estructuras.push('casitas de madera', 'caminos de colores');
      fauna = ['ovejas de madera (pastadores)', 'bandadas de fichas aladas'];
      vida = 0.35;
    } else if (variante === 'Carrera') {
      paleta = [P.base, P.board, ...P.zones.slice(0, 2), ...P.track.slice(0, 2)];
      suelo = 'cartón ilustrado'; relieve = 0.12; rugosidad = 0.15;
      biomas = ['camino de colores', 'zonas pastel', 'casillas especiales', 'lagos impresos'];
      liquido = { tipo: 'tinta azul brillante', color: P.lake, nivel: 0.08 };
      flora = ['arbustos de papel', 'flores impresas'];
      rocas = ['peones gigantes', 'cartas de suerte', 'cubos de colores', 'monolitos de casilla de salida'];
      estructuras.push('casas de hotel', 'torres de fichas');
      fauna = ['peones que pasean (reptantes)', 'voladores de confeti'];
      vida = 0.3;
    } else if (variante === 'Ajedrezado') {
      paleta = [P.base, P.dark, P.light, P.pb, P.pa];
      suelo = P.veins === 2 ? 'madera taraceada' : P.veins === 1 ? 'mármol ajedrezado' : 'casillas pulidas';
      relieve = 0.05; rugosidad = 0.08;
      biomas = ['casillas claras', 'casillas oscuras', 'fila de coronación', 'diagonales infinitas'];
      liquido = null;
      flora = [];
      rocas = ['peones gigantes', 'pilas de discos', 'torres de ajedrez', 'estatuas de reyes caídos'];
      estructuras.push('torres almenadas', 'casas de mármol');
      fauna = ['ninguna'];
      vida = 0.05;
    } else {
      paleta = [P.rock, P.wall, P.floor, P.gold, P.lava];
      suelo = 'losas de piedra'; relieve = 0.55; rugosidad = 0.5;
      biomas = ['salas', 'pasillos', 'pozos de lava', 'cámara del tesoro'];
      liquido = { tipo: P.n === 'Cripta violeta' ? 'magia líquida' : P.n === 'Glaciar' ? 'agua helada luminosa' : 'lava', color: P.lava, nivel: 0.1 };
      flora = ['hongos de mazmorra', 'líquenes de pasillo'];
      rocas = ['bloques de muro', 'cofres del tesoro', 'columnas rotas', 'estatuas de héroes'];
      estructuras.push('tabernas de piedra', 'torres de vigía');
      fauna = ['reptantes de pasillo', 'murciélagos de cartón (voladores)', 'gigantes dormidos'];
      vida = 0.45;
    }
    if (civ >= 2) rocas = rocas.slice(0, 3).concat(estructuras);
    if (civ === 1) rocas = rocas.slice(0, 4).concat(['ruinas de casitas']);
    const atmoC = P.atmo;
    if (mazmorra) {
      cielo = { dia: 0x2a2030, horizonte: P.torch, noche: 0x07050a, estrellasDeDia: true };
      niebla = { color: 0x3a3040, densidad: 0.45 }; luzAmbiente = 0x2a2230;
      emisivo = { color: P.torch, intensidad: 0.8 };
      particulas = ['chispas de antorcha', 'polvo de piedra']; clima = ['niebla de mazmorra']; sonido = ['goteo lejano', 'antorchas crepitando', 'dados rodando'];
    } else {
      cielo = { dia: variante === 'Carrera' && P.n === 'Neón violeta' ? 0x6a58c0 : 0x9cc8f0, horizonte: atmoC, noche: 0x0d1024, estrellasDeDia: false };
      niebla = { color: 0xf2e6d0, densidad: 0.12 }; luzAmbiente = variante === 'Ajedrezado' ? 0x50505a : 0x6b5a48;
      emisivo = variante === 'Carrera' ? { color: P.track[0], intensidad: 0.35 } : civ >= 2 ? { color: 0xffc870, intensidad: 0.4 } : null;
      particulas = ['polvo de cartón', 'confeti']; clima = ['viento de barajar', 'sombra de dado gigante'];
      sonido = ['dados rodando a lo lejos', 'barajar de cartas', 'fichas que se mueven'];
    }

    const lugares = TB_TXT.lugares.concat(TB_TXT.lugaresVar[variante]);
    const forma = hex ? 'hexágonos' : 'cuadrados';
    const turno = `n.º ${rng.int(1200, 98000).toLocaleString('es-ES')}`;
    const extras = {
      'Variante': `${variante} (${pal.n.toLowerCase()})`,
      'Casillas': `${nTiles.toLocaleString('es-ES')} ${forma}`,
      'Dados en órbita': dice.length === 1 ? (dice[0].kind === 'd20' ? 'uno, de veinte caras' : 'uno, de seis caras')
        : `${dice.length}, ${dice.some(d => d.kind === 'd20') ? 'de seis caras y uno de veinte' : 'de seis caras'}`,
      'Turno en curso': turno,
    };

    return {
      meta: {
        temperatura, gravedad: +rng.range(0.82, 1.12).toFixed(2), duracionDia: +rng.range(20, 30).toFixed(1),
        habitabilidad: mazmorra ? rng.int(28, 48) : rng.int(58, 82), radioKm: rng.int(3000, 7500),
        atmosfera: mazmorra ? 'húmeda y quieta, con olor a piedra vieja y a antorcha' : 'templada, con olor a cartón nuevo y a madera barnizada',
        civilizacion: civ,
        descripcion: TB_TXT.descripcion, lugares, leyendas: TB_TXT.leyendas, civFrases: TB_TXT.civFrases,
        extras,
        superficie: {
          caminable: true, plataforma: null, suelo, paleta, rugosidad, relieve, biomas, liquido, cielo, niebla, luzAmbiente, emisivo,
          flora, rocas, particulas, clima, sonido, fauna, vida, estructuras,
        },
      },
      visual: {
        variante, hex, res, sn, pal, players, dice, cardRing, extent,
        atmo: { color: atmoC, strength: mazmorra ? 0.32 : 0.42, shell: 1.07 },
        rings: false, noOrbitalCiv: true, spin: +rng.range(0.03, 0.06).toFixed(4),
        civColor: mazmorra ? P.torch : rng.pick([0xffc870, 0xffd890, 0xffb860]),
      },
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE } = ctx;
    const low = ctx.detail.nivel === 'baja';
    const mid = ctx.detail.nivel === 'media';
    const S = v.sn, P = v.pal, V = v.variante, civ = v.civ | 0;
    const R = tbRng(S ^ 0x5bd1e995);
    const C = (h) => new THREE.Color(h);
    const root = new THREE.Group();
    const fixed = new THREE.Group();
    const T = ctx.track;

    /* ---------- 1. Rejilla y clasificación de casillas ---------- */
    const G = v.hex ? yield* tbHexGrid(v.res) : yield* tbSquareGrid(v.res);
    yield 'rejilla'; const tiles = G.tiles;
    const NT = tiles.length;
    let tsz = 0;
    for (const t of tiles) { let s = 0; for (const k of t.k) s += Math.acos(Math.min(1, tbDot(k, t.c))); t.r = s / t.k.length; tsz += t.r; }
    tsz /= NT; // radio medio de casilla (rad)
    for (const t of tiles) {
      t.kind = 0; t.col = P.board ?? 0x888888; t.h = 0.3; t.icon = 0; t.emit = [0, 0, 0]; t.hint = null; t.tok = null;
      t.rnd = tbHash(Math.round(t.c[0] * 1e4), Math.round(t.c[1] * 1e4), Math.round(t.c[2] * 1e4), S);
    }
    const nearestBrute = (p) => { let best = 0, bd = -2; for (let i = 0; i < NT; i++) { const d = tbDot(tiles[i].c, p); if (d > bd) { bd = d; best = i; } } return best; };
    const walkTo = (from, p, visit) => {
      let cur = from, bd = tbDot(tiles[cur].c, p);
      for (let guard = 0; guard < 400; guard++) {
        let nx = -1;
        for (const n of tiles[cur].nb) { const d = tbDot(tiles[n].c, p); if (d > bd + 1e-12) { bd = d; nx = n; } }
        if (nx < 0) break;
        cur = nx; if (visit) visit(cur);
      }
      return cur;
    };
    const rankThreshold = (vals, q) => { const s = vals.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.floor(q * s.length)))]; };
    const bfs = (start, ok, maxD = 1e9) => { // distancias en pasos
      const dist = new Map([[start, 0]]); const q = [start];
      for (let qi = 0; qi < q.length; qi++) {
        const t = q[qi], d = dist.get(t);
        if (d >= maxD) continue;
        for (const n of tiles[t].nb) if (!dist.has(n) && ok(n)) { dist.set(n, d + 1); q.push(n); }
      }
      return dist;
    };
    const pathBetween = (a, b, ok) => {
      const prev = new Map([[a, -1]]); const q = [a];
      for (let qi = 0; qi < q.length && !prev.has(b); qi++) {
        const t = q[qi];
        const nbs = tiles[t].nb.slice().sort((x, y) => tbDot(tiles[y].c, tiles[b].c) - tbDot(tiles[x].c, tiles[b].c));
        for (const n of nbs) if (!prev.has(n) && (n === b || ok(n))) { prev.set(n, t); q.push(n); }
      }
      if (!prev.has(b)) return null;
      const out = []; for (let t = b; t !== -1; t = prev.get(t)) out.push(t);
      return out.reverse();
    };
    // Zonas tipo Voronoi sobre las casillas
    const zoneOf = (list, K, salt) => {
      const zr = tbRng(S ^ salt);
      const seeds = []; for (let i = 0; i < K; i++) seeds.push(tiles[list[Math.floor(zr() * list.length)]].c);
      const z = new Map();
      for (const ti of list) {
        const t = tiles[ti]; let best = 0, bd = -9;
        const jit = (tbFbm(t.c, 3.0, S + salt, 2) - 0.5) * 0.5;
        for (let i = 0; i < K; i++) { const d = tbDot(t.c, seeds[i]) + jit * ((i % 3) - 1); if (d > bd) { bd = d; best = i; } }
        z.set(ti, best);
      }
      return z;
    };
    yield 'casillas'; const all = tiles.map((_, i) => i);
    const elev = tiles.map(t => tbFbm(t.c, 1.7, S, 4));
    // densidad de civilización por casilla (coherente con casas y calles iluminadas)
    yield 'casillas'; const civN = tiles.map(t => tbFbm(t.c, 2.4, S + 77, 3));
    const civQ = [1, 0.97, 0.88, 0.76, 0.66, 0.56][civ];
    const civT = rankThreshold(civN, civQ);
    const civD = civN.map(x => (civ >= 2 ? Math.max(0, Math.min(1, (x - civT) / 0.05)) : 0));
    const glowC = C(v.civColor);
    const setEmit = (t, c, k) => { t.emit = [c.r * k, c.g * k, c.b * k]; };

    yield 'casillas'; let track = [];
    const houses = [], towers = [], pawns = [], cubes = [], crystals = [], cards = [], trees = [], peaks = [], discs = [], torches = [], chests = [], roads = [];

    if (V === 'Territorios') {
      const seaT = rankThreshold(elev, R.range(0.26, 0.36));
      const mtT = rankThreshold(elev, R.range(0.88, 0.93));
      const land = [];
      tiles.forEach((t, i) => {
        if (elev[i] < seaT) { t.kind = 1; t.col = P.sea; t.h = 0.14; }
        else if (elev[i] > mtT) { t.kind = 11; t.col = P.mountain; t.h = 0.5 + 0.15 * t.rnd; }
        else land.push(i);
      });
      const biomes = [[6, 'forest', 0.36], [7, 'field', 0.3], [8, 'pasture', 0.3], [9, 'hills', 0.44], [10, 'desert', 0.28]];
      const zr = zoneOf(land, Math.max(10, Math.round(NT / 70)), 0x1234);
      const zb = []; for (let i = 0; i < 64; i++) zb.push(biomes[i < 5 ? i : Math.floor(tbHash(i, 3, 5, S) * (i % 7 === 6 ? 4 : 5))]);
      for (const i of land) { const b = zb[zr.get(i) % zb.length]; const t = tiles[i]; t.kind = b[0]; t.col = P[b[1]]; t.h = b[2] + 0.04 * t.rnd; }
      // arena junto al mar
      tiles.forEach((t, i) => { if (t.kind !== 1 && t.kind !== 11 && t.kind !== 10 && t.nb.some(n => tiles[n].kind === 1) && t.rnd < 0.18) { t.kind = 10; t.col = P.desert; t.h = 0.27; } });
    } else if (V === 'Carrera') {
      const zr = zoneOf(all, Math.max(7, Math.round(NT / 140)), 0x2345);
      tiles.forEach((t, i) => { const z = zr.get(i); t.col = z % 3 === 0 ? P.board : P.zones[z % P.zones.length]; t.h = 0.24 + (z % 4 === 1 ? 0.1 : 0); });
      // lagos impresos en zonas bajas
      const lakeT = rankThreshold(elev, 0.07);
      tiles.forEach((t, i) => { if (elev[i] < lakeT) { t.kind = 1; t.col = P.lake; t.h = 0.14; } });
    } else if (V === 'Ajedrezado') {
      tiles.forEach(t => { const light = t.par === 0; t.kind = light ? 12 : 13; t.col = light ? P.light : P.dark; t.h = 0.26 + 0.03 * t.rnd; });
    } else { // Mazmorra: laberinto de pasillos de una casilla, con salas, muros en relieve y antorchas
      const rr = tbRng(S ^ 0x3456);
      const st = new Uint8Array(NT); // 0 muro, 1 pasillo, 2 sala
      const start = nearestBrute(rr.dir());
      st[start] = 1;
      const stack = [start];
      const passN = (n) => { let c = 0; for (const m of tiles[n].nb) if (st[m]) c++; return c; };
      let last = -1;
      while (stack.length) {
        const cur = stack[stack.length - 1];
        const cands = tiles[cur].nb.filter(n => st[n] === 0 && passN(n) === 1);
        if (!cands.length) { stack.pop(); continue; }
        // preferir seguir recto a veces (pasillos más largos)
        let n = cands[Math.floor(rr() * cands.length)];
        if (last >= 0 && rr() < 0.45) {
          const dir = tbAdd(tiles[cur].c, tiles[last].c, -1);
          let bd = -9; for (const c of cands) { const d = tbDot(tbAdd(tiles[c].c, tiles[cur].c, -1), dir); if (d > bd) { bd = d; n = c; } }
        }
        st[n] = 1; stack.push(n); last = cur;
      }
      // salas
      const nRooms = Math.max(6, Math.round(NT / (v.hex ? 90 : 70)));
      const rooms = [];
      for (let tries = 0; rooms.length < nRooms && tries < nRooms * 40; tries++) {
        const c = rr.dir();
        if (rooms.some(o => tbDot(tiles[o.t].c, c) > Math.cos(tsz * 7))) continue;
        rooms.push({ t: nearestBrute(c), rad: rr.chance(0.35) ? 2 : 1 });
      }
      rooms.forEach((rm, i) => {
        rm.type = i === 0 ? 3 : tbHash(i, 7, 1, S) < 0.28 ? 1 : tbHash(i, 9, 2, S) < 0.2 ? 2 : 0; // 1 lava, 2 agua, 3 tesoro
        const d = bfs(rm.t, () => true, rm.rad);
        for (const [ti, dd] of d) { st[ti] = 2; tiles[ti].room = i; tiles[ti].rd = dd; }
      });
      tiles.forEach((t, i) => {
        if (st[i] === 0) { t.kind = 4; t.col = P.wall; t.h = 0.5 + 0.1 * t.rnd; return; }
        t.kind = 5; t.col = P.floor; t.h = 0.16;
        if (st[i] === 2) {
          const rm = rooms[t.room];
          if (rm.type === 1 && t.rd < rm.rad) { t.kind = 3; t.col = P.lava; t.h = 0.06; }
          else if (rm.type === 1 && rm.rad === 1 && t.rd === 0) { t.kind = 3; t.col = P.lava; t.h = 0.06; }
          else if (rm.type === 2 && (t.rd < rm.rad || rm.rad === 1 && t.rd === 0)) { t.kind = 1; t.col = P.water; t.h = 0.08; }
          else if (rm.type === 3) { t.kind = 15; t.col = P.gold; t.h = 0.18; }
        }
      });
      // antorchas en muros que dan a un pasillo o sala
      const torchP = [0.07, 0.1, 0.14, 0.2, 0.25, 0.3][civ];
      const torchC = C(P.torch);
      tiles.forEach((t, i) => {
        if (t.kind !== 4) return;
        const fl = t.nb.filter(n => tiles[n].kind === 5 || tiles[n].kind === 15);
        if (!fl.length || tbHash(i, 11, 3, S) > torchP) return;
        torches.push({ t: i, toward: tiles[fl[0]].c });
        for (const n of fl) { const nt = tiles[n]; setEmit(nt, torchC, 0.5); for (const m of nt.nb) { const mt = tiles[m]; if ((mt.kind === 5 || mt.kind === 15) && mt.emit[0] + mt.emit[1] + mt.emit[2] < 0.05) setEmit(mt, torchC, 0.22); } }
        setEmit(t, torchC, 0.12);
      });
      tiles.forEach(t => { if (t.kind === 1) setEmit(t, C(P.water), 0.2); });
      rooms.forEach((rm, i) => {
        const roomTiles = []; tiles.forEach((t, ti) => { if (t.room === i && (t.kind === 5 || t.kind === 15)) roomTiles.push(ti); });
        if (!roomTiles.length) return;
        if (rm.type === 3) roomTiles.forEach((ti, j) => { if (j % 2 === 0) chests.push({ t: ti }); });
        if (i === 1) { for (let j = 0; j < Math.min(4, roomTiles.length); j++) pawns.push({ t: roomTiles[j], col: v.players[j % 4], s: 1 }); }
        else if (tbHash(i, 5, 5, S) < 0.45) pawns.push({ t: roomTiles[0], col: rm.type === 1 ? 0x8a1f1f : 0x4a2a6a, s: 1.3 });
        if (civ >= 2 && rm.type === 0 && tbHash(i, 13, 4, S) < 0.3 + civ * 0.1) houses.push({ t: roomTiles[roomTiles.length - 1], x: 0, y: 0, col: P.wall, s: 1 });
      });
    }

    yield 'camino'; // Camino de colores (Carrera siempre, Territorios/Ajedrezado no, Mazmorra no)
    if (V === 'Carrera') {
      const tr = tbRng(S ^ 0x4567);
      const ax = tr.dir();
      const [e1, e2] = tbFrame(ax);
      const A = tr.range(0.22, 0.5), K = tr.int(2, 4), ph = tr.range(0, Math.PI * 2);
      const M = 900; const raw = [];
      let cur = -1;
      for (let s = 0; s < M; s++) {
        const th = s / M * Math.PI * 2, lat = A * Math.sin(K * th + ph);
        const p = tbAdd(tbScale(tbAdd(tbScale(e1, Math.cos(th)), e2, Math.sin(th)), Math.cos(lat)), ax, Math.sin(lat));
        if (cur < 0) { cur = nearestBrute(p); raw.push(cur); }
        else cur = walkTo(cur, p, (t) => raw.push(t));
      }
      const pos = new Map(); const out = [];
      for (const t of raw) {
        if (out.length && out[out.length - 1] === t) continue;
        if (pos.has(t)) {
          if (t === out[0] && out.length > 8) break;
          const k = pos.get(t); for (let r = k + 1; r < out.length; r++) pos.delete(out[r]); out.length = k + 1;
        } else { pos.set(t, out.length); out.push(t); }
      }
      track = out;
      const tc = P.track; const spacing = tr.int(5, 7);
      track.forEach((ti, i) => {
        const t = tiles[ti]; const nx = tiles[track[(i + 1) % track.length]];
        t.kind = 2; t.h = 0.42; t.col = tc[i % tc.length]; t.hint = nx.c;
        if (i === 0) { t.icon = 4; t.col = 0xf8f2e2; }
        else if (i % spacing === 0) t.icon = [1, 2, 3][Math.floor(i / spacing) % 3];
        const glow = civ >= 3 ? 0.55 : civ >= 2 ? 0.32 : 0.14;
        setEmit(t, C(t.col), glow);
      });
    }

    // Glow de calles por civilización (casillas normales)
    if (V !== 'Mazmorra') {
      tiles.forEach((t, i) => {
        if (civD[i] <= 0 || t.kind === 1 || t.kind === 2) return;
        const k = civD[i] * (V === 'Ajedrezado' ? (t.kind === 12 ? 0.55 : 0.12) : 0.42);
        setEmit(t, glowC, k);
      });
    }

    yield 'geometría';
    /* ---------- 2. Geometría de casillas ---------- */
    const pos = [], nor = [], acol = [], ainfo = [], aloc = [], aemit = [], idx = [];
    let vc = 0;
    const tmpC = new THREE.Color();
    const pushV = (p, n, t, part, edge, lx, ly) => {
      pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]);
      tmpC.set(t.col); const vj = 0.94 + 0.12 * t.rnd;
      acol.push(tmpC.r * vj, tmpC.g * vj, tmpC.b * vj);
      ainfo.push(part, edge, t.icon, t.kind); aloc.push(lx, ly, t.rnd); aemit.push(t.emit[0], t.emit[1], t.emit[2]);
      return vc++;
    };
    const IN = low ? 0.93 : 0.86, OUT = 0.935, BEV = low ? 0 : 0.18;
    let turno = 0;
    for (const t of tiles) {
      if (++turno % 80 === 0) yield 'geometría';
      const h = t.h * tsz, bev = BEV * Math.min(t.h, 0.3) * tsz;
      const topR = 1 + h, botR = 0.996;
      const [e1, e2] = tbFrame(t.c, t.hint || (v.hex ? null : tbAdd(t.k[1], t.k[0], -1)));
      const m = t.k.length;
      const loc = (q) => { const d = tbAdd(q, t.c, -tbDot(q, t.c)); return [tbDot(d, e1) / t.r, tbDot(d, e2) / t.r]; };
      const kin = t.k.map(k => tbNorm(tbAdd(t.c, tbAdd(k, t.c, -1), IN)));
      const kout = t.k.map(k => tbNorm(tbAdd(t.c, tbAdd(k, t.c, -1), OUT)));
      const c0 = pushV(tbScale(t.c, topR), t.c, t, 1, 1, 0, 0);
      const ring = kin.map(q => { const l = loc(q); return pushV(tbScale(q, topR), t.c, t, 1, 0.06, l[0], l[1]); });
      for (let i = 0; i < m; i++) idx.push(c0, ring[i], ring[(i + 1) % m]);
      if (low) continue;
      const outerTopR = topR - bev;
      const ring2 = kin.map(q => { const l = loc(q); return pushV(tbScale(q, topR), t.c, t, 0.6, 0.06, l[0], l[1]); });
      const ringO = kout.map(q => {
        const l = loc(q); const out = tbNorm(tbAdd(q, t.c, -tbDot(q, t.c)));
        return pushV(tbScale(q, outerTopR), tbNorm(tbAdd(t.c, out, 0.9)), t, 0.6, 0.0, l[0] * 1.05, l[1] * 1.05);
      });
      for (let i = 0; i < m; i++) { const j = (i + 1) % m; idx.push(ring2[i], ringO[i], ringO[j], ring2[i], ringO[j], ring2[j]); }
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m; const a = kout[i], b = kout[j];
        const mid2 = tbNorm(tbAdd(a, b));
        const n = tbNorm(tbAdd(mid2, t.c, -tbDot(mid2, t.c)));
        const v0 = pushV(tbScale(a, outerTopR), n, t, 0, 1, 0, 0), v1 = pushV(tbScale(b, outerTopR), n, t, 0, 1, 0, 0);
        const v2 = pushV(tbScale(b, botR), n, t, 0, 0, 0, 0), v3 = pushV(tbScale(a, botR), n, t, 0, 0, 0, 0);
        idx.push(v0, v3, v2, v0, v2, v1);
      }
    }
    yield 'mallas'; const tg = T(new THREE.BufferGeometry());
    yield 'mallas'; tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    tg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    yield 'mallas'; tg.setAttribute('aColor', new THREE.Float32BufferAttribute(acol, 3));
    yield 'mallas'; tg.setAttribute('aInfo', new THREE.Float32BufferAttribute(ainfo, 4));
    tg.setAttribute('aLocal', new THREE.Float32BufferAttribute(aloc, 3));
    yield 'mallas'; tg.setAttribute('aEmit', new THREE.Float32BufferAttribute(aemit, 3));
    yield 'mallas'; tg.setIndex(idx);
    yield 'mallas'; tg.computeBoundingSphere(); yield 'mallas';
    const amb = C(P.atmo).multiplyScalar(0.07);
    const lavaC = C(P.lava ?? 0xff5a1f);
    const frag = TB_TILE_FRAG.replace('#MANCHAS', () => ctx.ruidosGLSL(TB_RUIDOS)).replace('#NOISE', ctx.NOISE_GLSL).replace('#LIGHT', ctx.LIGHT_GLSL).replace('#SDF', TB_SDF);
    const tileMat = T(new THREE.ShaderMaterial({
      vertexShader: TB_TILE_VERT, fragmentShader: frag,
      uniforms: { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uAmb: { value: amb }, uLava: { value: lavaC }, uVeins: { value: P.veins ?? 0 } },
    }));
    const tileMesh = new THREE.Mesh(tg, tileMat);
    tileMesh.name = 'tablero';
    root.add(tileMesh);
    const baseGeo = T(new THREE.SphereGeometry(1.0, Math.max(24, ctx.detail.seg / 2), Math.max(12, ctx.detail.seg / 4)));
    const baseMat = T(new THREE.ShaderMaterial({
      vertexShader: ctx.SPHERE_VERT, fragmentShader: TB_BASE_FRAG,
      uniforms: { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uColor: { value: C(P.base) }, uAmb: { value: amb.clone().multiplyScalar(0.5) } },
    }));
    root.add(new THREE.Mesh(baseGeo, baseMat));

    yield 'fichas';
    /* ---------- 3. Fichas ---------- */
    const keep = low ? 0.4 : mid ? 0.75 : 1; // fracción de fichas según detalle
    const kept = (i, salt) => tbHash(i, salt, 99, S) < keep;
    const topOf = (t) => 1 + t.h * tsz;
    const Y = new THREE.Vector3(0, 1, 0);
    const mtx = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), vp = new THREE.Vector3(), vs = new THREE.Vector3(), vu = new THREE.Vector3();
    const place = (dir, rad, yaw, sx, sy, sz) => {
      vu.set(dir[0], dir[1], dir[2]).normalize();
      q1.setFromUnitVectors(Y, vu); q2.setFromAxisAngle(Y, yaw); q1.multiply(q2);
      vp.copy(vu).multiplyScalar(rad); vs.set(sx, sy ?? sx, sz ?? sx);
      return mtx.compose(vp, q1, vs);
    };
    const offs = (t, x, y) => { const [e1, e2] = tbFrame(t.c); return tbNorm(tbAdd(tbAdd(t.c, e1, x * t.r), e2, y * t.r)); };
    const tokMats = [];
    const shadowMats = [];
    const tokenMat = (style, opts = {}) => {
      const m = T(new THREE.ShaderMaterial({
        vertexShader: TB_TOKEN_VERT,
        fragmentShader: TB_TOKEN_FRAG.replace('#NOISE', ctx.NOISE_GLSL),
        defines: Object.assign({ STYLE: style }, opts.shadow ? { SHADOW: 1 } : {}),
        uniforms: {
          uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uAmb: { value: amb }, uGlow: { value: C(opts.glow ?? v.civColor) },
          uAccent: { value: C(opts.accent ?? 0xc8a040) }, uColor: { value: C(opts.color ?? 0xffffff) }, uGloss: { value: opts.gloss ?? 0.35 },
          uCenter: { value: new THREE.Vector3() }, uRad: { value: 1 },
        },
      }));
      tokMats.push(m);
      return m;
    };
    const addInst = (geo, mat, list, fill, name) => {
      if (!list.length) { geo.dispose(); return null; }
      const im = T(new THREE.InstancedMesh(T(geo), mat, list.length));
      list.forEach((it, i) => { fill(it, i); im.setMatrixAt(i, mtx); im.setColorAt(i, tmpC.set(it.col ?? 0xffffff)); });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false; im.name = name;
      root.add(im);
      return im;
    };

    // Reparto de fichas según variante
    const pr = tbRng(S ^ 0x6789);
    const freeTiles = all.filter(i => { const k = tiles[i].kind; return k !== 1 && k !== 3 && k !== 4 && k !== 11 && k !== 14; });
    const slots = [[0, 0], [0.42, 0.2], [-0.4, 0.28], [0.06, -0.46], [-0.42, -0.24], [0.38, -0.36]];
    const resCol = { 6: 0x7a4a24, 7: 0xf0c53a, 8: 0xf4f1e8, 9: 0xb5482a, 10: 0xd8c08a };
    if (V === 'Territorios') {
      tiles.forEach((t, i) => {
        if (t.kind === 6 && kept(i, 1)) {
          for (let j = 0; j < 4; j++) {
            const a = j / 3 * 6.283 + t.rnd * 3, rr = j === 3 ? 0 : 0.46;
            trees.push({ t: i, x: Math.cos(a) * rr, y: Math.sin(a) * rr, s: (j === 3 ? 1.15 : 0.85) + 0.25 * tbHash(i, j, 1, S), col: tmpC.set(P.forest).offsetHSL(0, 0, (tbHash(i, j, 2, S) - 0.5) * 0.14).getHex() });
          }
        }
        if (t.kind === 11 && kept(i, 2)) {
          peaks.push({ t: i, x: 0.05, y: 0.04, s: 1.0, col: P.mountain });
          if (!low && t.rnd < 0.6) peaks.push({ t: i, x: 0.5, y: -0.25, s: 0.55, col: P.mountain });
        }
      });
      for (const i of freeTiles) {
        if (tbHash(i, 21, 4, S) < 0.07 && kept(i, 3)) {
          const k = tiles[i].kind; const n = 1 + Math.floor(tbHash(i, 22, 4, S) * 3);
          for (let j = 0; j < n; j++) cubes.push({ t: i, x: slots[j + 1][0] * 0.8, y: slots[j + 1][1] * 0.8, col: resCol[k] ?? 0x9a6a3a });
        }
      }
      for (let j = 0; j < 4; j++) pawns.push({ t: freeTiles[Math.floor(pr() * freeTiles.length)], col: v.players[j], s: 1 });
    } else if (V === 'Carrera') {
      const used = new Set();
      for (let j = 0; j < 4 + (civ >= 3 ? 2 : 0); j++) { const ti = track[Math.floor(pr() * track.length)]; if (used.has(ti)) continue; used.add(ti); pawns.push({ t: ti, col: v.players[j % 4], s: 1.05 }); }
      for (const i of freeTiles) {
        const t = tiles[i]; if (t.kind === 2) continue;
        if (tbHash(i, 31, 4, S) < 0.03 && kept(i, 4)) { const n = 3 + Math.floor(tbHash(i, 32, 4, S) * 3); for (let j = 0; j < n; j++) cards.push({ t: i, x: (j - n / 2) * 0.1, y: 0.0, yaw: 0.4 + j * 0.26 + t.rnd, col: v.players[(i + j) % 4], z: j }); }
        else if (tbHash(i, 33, 4, S) < 0.035 && kept(i, 5)) cubes.push({ t: i, x: 0.2, y: 0.1, col: v.players[i % 4] });
        else if (tbHash(i, 34, 4, S) < 0.06 && kept(i, 10)) { for (let j = 0; j < 3; j++) trees.push({ t: i, x: slots[j + 1][0], y: slots[j + 1][1], s: 0.7 + 0.3 * tbHash(i, j, 7, S), col: tmpC.setHSL(0.28 + 0.12 * tbHash(i, j, 8, S), 0.45, 0.5).getHex() }); }
      }
    } else if (V === 'Ajedrezado') {
      const ax = pr.dir();
      tiles.forEach((t, i) => {
        const d = tbDot(t.c, ax);
        if (Math.abs(Math.abs(d) - 0.56) < tsz * 0.75 && tbHash(i, 41, 4, S) < 0.5 && kept(i, 6)) pawns.push({ t: i, col: d > 0 ? P.pa : P.pb, s: 1 });
        if (t.kind === 13 && Math.abs(d) < 0.3 && tbHash(i, 42, 4, S) < 0.2 && kept(i, 7)) { const n = 1 + Math.floor(tbHash(i, 43, 4, S) * 3); for (let j = 0; j < n; j++) discs.push({ t: i, z: j, col: tbHash(i, 44, 4, S) < 0.5 ? P.pa : P.pb }); }
      });
    }
    yield 'fichas'; // cristales fosforescentes (todas las variantes): de noche brillan
    const crystalCol = V === 'Mazmorra' ? P.torch : V === 'Ajedrezado' ? 0xbfe6ff : 0xa8ffcf;
    for (const i of freeTiles) { if (tbHash(i, 51, 4, S) < (V === 'Mazmorra' ? 0.05 : 0.025) && kept(i, 8)) crystals.push({ t: i, x: -0.3, y: 0.3, col: crystalCol }); }
    // civilización: casas (ordenadas dentro de la casilla) y torres
    if (civ >= 2 && V !== 'Mazmorra') {
      const cand = freeTiles.filter(i => civD[i] > 0.05 && tiles[i].kind !== 2);
      cand.forEach((i) => {
        const t = tiles[i];
        if (!kept(i, 9)) return;
        if (V === 'Territorios' && civ < 3) return;
        const hc = V === 'Ajedrezado' ? (t.kind === 12 ? P.dark : P.light) : V === 'Carrera' ? v.players[i % 4] : [0xb83b2e, 0x2f6fb0, 0x3f8f4f, 0xe0b030][i % 4];
        const tower = civ >= 4 && tbHash(i, 64, 4, S) < (civ === 5 ? 0.08 : 0.04);
        if (tower) towers.push({ t: i, col: V === 'Ajedrezado' ? (t.kind === 12 ? P.pb : P.pa) : 0xece4d8, s: civ === 5 ? 1.2 : 1 });
        const n = Math.min(5, 1 + Math.floor(civD[i] * (civ - 1) * (0.4 + tbHash(i, 62, 4, S))));
        for (let j = 0; j < n; j++) {
          const sl = slots[tower ? 1 + ((j + Math.floor(t.rnd * 5)) % 5) : (j + Math.floor(t.rnd * 6)) % 6];
          houses.push({ t: i, x: sl[0], y: sl[1], col: hc, s: 1, tall: civ >= 3 && tbHash(i, 63 + j, 4, S) < 0.18 });
        }
      });
    }
    if (V === 'Territorios' && civ >= 2 && G.corners) {
      // asentamientos en esquinas y caminos de colores por las aristas
      const okCorner = (ci) => G.cornerTiles[ci].every(ti => { const k = tiles[ti].kind; return k !== 1 && k !== 11; });
      const cand = []; for (let ci = 0; ci < G.corners.length; ci++) if (okCorner(ci) && tbHash(ci, 71, 4, S) < 0.035 + civ * 0.012) cand.push(ci);
      const setl = cand.slice(0, [0, 0, 10, 18, 26, 34][civ]);
      const cornerTop = (ci) => Math.max(...G.cornerTiles[ci].map(ti => topOf(tiles[ti])));
      setl.forEach((ci, j) => {
        houses.push({ corner: ci, col: v.players[j % 4], s: civ >= 3 && j % 3 === 0 ? 1.3 : 1 });
        let best = -1, bd = -2; setl.forEach((cj) => { if (cj === ci) return; const d = tbDot(G.corners[ci], G.corners[cj]); if (d > bd) { bd = d; best = cj; } });
        if (best < 0) return;
        const prev = new Map([[ci, -1]]); const q = [ci];
        for (let qi = 0; qi < q.length && !prev.has(best) && qi < 4000; qi++) { const c = q[qi]; for (const n of G.cornerAdj[c]) if (!prev.has(n) && okCorner(n)) { prev.set(n, c); q.push(n); } }
        if (!prev.has(best)) return;
        for (let c = best; prev.get(c) !== -1; c = prev.get(c)) roads.push({ a: c, b: prev.get(c), col: v.players[j % 4], h: Math.max(cornerTop(c), cornerTop(prev.get(c))) });
      });
      for (const ci of setl) for (const ti of G.cornerTiles[ci]) { const t = tiles[ti]; if (t.emit[0] + t.emit[1] + t.emit[2] < 0.1) setEmit(t, glowC, 0.25); }
      const ae = tg.attributes.aEmit; let vi = 0;
      for (const t of tiles) { const per = low ? 1 + t.k.length : 1 + t.k.length * 7; for (let j = 0; j < per; j++, vi++) ae.setXYZ(vi, t.emit[0], t.emit[1], t.emit[2]); }
      ae.needsUpdate = true;
    }

    yield 'fichas'; const segs = low ? 6 : 12;
    const pawnH = tsz * (V === 'Ajedrezado' ? 1.05 : v.hex ? 1.3 : 1.0);
    const hs = tsz * (v.hex ? 0.34 : 0.27);
    yield 'fichas'; addInst(tbPawnGeo(THREE, segs), tokenMat(0, { gloss: 0.55 }), pawns, (p) => { const t = tiles[p.t]; place(offs(t, p.x ?? 0, p.y ?? 0), topOf(t), t.rnd * 6.28, pawnH * (p.s ?? 1)); }, 'peones');
    const cube = tsz * (v.hex ? 0.26 : 0.2);
    yield 'fichas'; addInst(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), tokenMat(1, { gloss: 0.12 }), cubes, (p, i) => { const t = tiles[p.t]; place(offs(t, p.x, p.y), topOf(t), t.rnd * 6 + i, cube); }, 'cubos');
    yield 'fichas'; addInst(new THREE.OctahedronGeometry(0.5, 0).scale(0.7, 1.25, 0.7).translate(0, 0.62, 0), tokenMat(8), crystals, (p) => { const t = tiles[p.t]; place(offs(t, p.x, p.y), topOf(t), t.rnd * 6, tsz * 0.3); }, 'cristales');
    yield 'fichas'; if (trees.length) addInst(tbMerge(THREE, [new THREE.ConeGeometry(0.32, 0.78, low ? 5 : 7).translate(0, 0.6, 0), new THREE.CylinderGeometry(0.07, 0.08, 0.24, 5).translate(0, 0.12, 0)]), tokenMat(3), trees, (p) => { const t = tiles[p.t]; place(offs(t, p.x, p.y), topOf(t), p.s * 9, tsz * 0.42 * p.s); }, 'arboles');
    yield 'fichas'; addInst(new THREE.ConeGeometry(0.5, 1, 5, 1).translate(0, 0.5, 0), tokenMat(4), peaks, (p, i) => { const t = tiles[p.t]; place(offs(t, p.x, p.y), topOf(t) - tsz * 0.02, t.rnd * 6 + i, tsz * 1.25 * p.s, tsz * 0.7 * p.s, tsz * 1.25 * p.s); }, 'montanas');
    yield 'fichas'; addInst(new THREE.CylinderGeometry(0.5, 0.5, 0.2, low ? 10 : 20).translate(0, 0.1, 0), tokenMat(6, { gloss: 0.6 }), discs, (p) => { const t = tiles[p.t]; place(t.c, topOf(t) + p.z * tsz * 0.13, 0, tsz * 0.95, tsz * 0.65, tsz * 0.95); }, 'discos');
    yield 'fichas'; addInst(new THREE.BoxGeometry(0.62, 0.012, 0.88).translate(0, 0.006, 0), tokenMat(9, { accent: v.cardRing ? v.cardRing.back : 0x8e2a3a }), cards, (p) => { const t = tiles[p.t]; place(offs(t, p.x, p.y), topOf(t) + p.z * tsz * 0.012, p.yaw, tsz * 0.9); }, 'cartas');
    yield 'fichas'; addInst(tbHouseGeo(THREE), tokenMat(2), houses, (p) => {
      if (p.corner !== undefined) {
        const c = G.corners[p.corner]; const top = Math.max(...G.cornerTiles[p.corner].map(ti => topOf(tiles[ti])));
        place(c, top, tbHash(p.corner, 1, 1, S) * 6.28, hs * 0.95 * p.s);
      } else { const t = tiles[p.t]; place(offs(t, p.x, p.y), topOf(t), t.rnd * 6.28 + p.x * 3, hs * 0.85, hs * 0.85 * (p.tall ? 1.7 : 1), hs * 0.85); }
    }, 'casas');
    yield 'fichas'; addInst(tbTowerGeo(THREE, segs), tokenMat(7, { gloss: 0.5 }), towers, (p) => { const t = tiles[p.t]; place(offs(t, 0.08, 0.05), topOf(t), 0, tsz * 0.62 * p.s, tsz * 0.95 * p.s, tsz * 0.62 * p.s); }, 'torres');
    yield 'fichas'; addInst(tbMerge(THREE, [new THREE.CylinderGeometry(0.06, 0.08, 0.62, 5).translate(0, 0.31, 0), new THREE.ConeGeometry(0.14, 0.42, 6).translate(0, 0.84, 0), new THREE.SphereGeometry(0.13, 6, 4).translate(0, 0.7, 0)]), tokenMat(5, { glow: P.torch ?? 0xffa040 }), torches, (p) => {
      const t = tiles[p.t]; const dir = tbNorm(tbAdd(t.c, tbAdd(p.toward, t.c, -1), 0.45));
      place(dir, topOf(t), 0, tsz * 0.6);
    }, 'antorchas');
    yield 'fichas'; addInst(new THREE.BoxGeometry(1, 0.7, 0.65).translate(0, 0.35, 0), tokenMat(10, { accent: 0xe8c050, gloss: 0.5 }), chests, (p) => { const t = tiles[p.t]; place(t.c, topOf(t), t.rnd * 6.28, tsz * 0.45); }, 'cofres');
    if (roads.length) {
      const roadMat = tokenMat(11, { gloss: 0.4 });
      addInst(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), roadMat, roads, (p) => {
        const a = G.corners[p.a], b = G.corners[p.b];
        const mdir = tbNorm(tbAdd(a, b)); const len = Math.acos(Math.min(1, tbDot(a, b))) * 0.78;
        vu.set(mdir[0], mdir[1], mdir[2]);
        q1.setFromUnitVectors(Y, vu);
        const ed = tbAdd(b, a, -1); const loc = new THREE.Vector3(ed[0], ed[1], ed[2]).applyQuaternion(q2.copy(q1).invert());
        const yaw = Math.atan2(-loc.z, loc.x);
        q2.setFromAxisAngle(Y, yaw); q1.multiply(q2);
        vp.copy(vu).multiplyScalar(p.h); vs.set(len, tsz * 0.09, tsz * 0.13);
        mtx.compose(vp, q1, vs);
      }, 'caminos');
    }
    // civilización orbital propia (nivel 4-5): pistas orbitales hechas de casillas, con luces que parpadean
    const swarm = [];
    if (civ >= 4) {
      const sr = tbRng(S ^ 0x9abc);
      const nR = civ === 5 ? 2 : 1;
      const geo = T(new THREE.BoxGeometry(1, 1, 1));
      const sm = tokenMat(12, { glow: v.civColor, gloss: 0.45, shadow: true });
      shadowMats.push(sm);
      const cols = v.pal.track || v.players;
      for (let r = 0; r < nR; r++) {
        const rad = (v.extent > 1 ? 1.24 : 1.3) + r * 0.13;
        const per = Math.round(2 * Math.PI * rad / 0.052 * (low ? 0.5 : 1));
        const w = 2 * Math.PI * rad / per;
        const im = T(new THREE.InstancedMesh(geo, sm, per));
        for (let i = 0; i < per; i++) {
          const th = i / per * Math.PI * 2;
          vp.set(Math.cos(th) * rad, 0, Math.sin(th) * rad); q1.setFromAxisAngle(Y, -th); vs.set(w * 0.86, 0.01, 0.05);
          mtx.compose(vp, q1, vs); im.setMatrixAt(i, mtx); im.setColorAt(i, tmpC.set(cols[i % cols.length]));
        }
        im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.frustumCulled = false; im.name = 'pista-orbital';
        const g = new THREE.Group(); g.rotation.set(r === 0 ? sr.range(-0.5, 0.5) : sr.range(0.7, 1.1) * sr.sign(), sr.range(0, 6.28), sr.range(-0.4, 0.4));
        const spin = new THREE.Group(); spin.add(im); g.add(spin); fixed.add(g);
        swarm.push({ spin, speed: sr.range(0.02, 0.04) * (r ? -1 : 1) });
      }
    }

    yield 'dados';
    /* ---------- 4. Lunas-dado ---------- */
    const dieObjs = [];
    const dieGeo6 = T(tbRoundedCube(THREE, low ? 4 : 8, 9));
    let dieGeo20 = null;
    for (const d of v.dice) {
      let geo = dieGeo6;
      const defs = {};
      if (d.kind === 'd20') {
        if (!dieGeo20) {
          dieGeo20 = T(new THREE.IcosahedronGeometry(0.62, 0));
          const n = dieGeo20.attributes.position.count; const b = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) b[i * 3 + (i % 3)] = 1;
          dieGeo20.setAttribute('aBary', new THREE.BufferAttribute(b, 3));
        }
        geo = dieGeo20; defs.D20 = 1;
      }
      const vert = TB_TOKEN_VERT.replace('void main(){', (defs.D20 ? 'attribute vec3 aBary;varying vec3 vBary;\n' : '') + 'void main(){' + (defs.D20 ? 'vBary=aBary;' : ''));
      const mat = T(new THREE.ShaderMaterial({
        vertexShader: vert, fragmentShader: TB_DIE_FRAG, defines: defs,
        uniforms: {
          uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uBody: { value: C(d.body) }, uPip: { value: C(d.pip) }, uColor: { value: C(d.body) },
          uCenter: { value: new THREE.Vector3() }, uRad: { value: 1 }, uAmb: { value: amb },
        },
      }));
      shadowMats.push(mat);
      const pivot = new THREE.Group(); pivot.rotation.z = d.incl; pivot.rotation.x = d.incl * 0.4;
      const orbit = new THREE.Group(); orbit.rotation.y = d.phase; pivot.add(orbit);
      const mesh = new THREE.Mesh(geo, mat); mesh.name = 'luna-dado'; mesh.position.x = d.dist; mesh.scale.setScalar(d.size);
      mesh.rotation.set(d.rot[0], d.rot[1], d.rot[2]);
      orbit.add(mesh); fixed.add(pivot);
      dieObjs.push({ orbit, mesh, d });
    }

    /* ---------- 5. Anillo de cartas ---------- */
    let ringGroup = null;
    if (v.cardRing) {
      const cr = v.cardRing;
      const n = low ? 40 : mid ? 70 : 96;
      const cm = tokenMat(9, { accent: cr.back, shadow: true });
      shadowMats.push(cm);
      const cg = T(new THREE.BoxGeometry(0.62, 0.012, 0.88));
      const im = T(new THREE.InstancedMesh(cg, cm, n));
      const rr = tbRng(S ^ 0x789a);
      const cs = 0.2;
      for (let i = 0; i < n; i++) {
        const th = i / n * Math.PI * 2 + rr.range(-0.01, 0.01);
        vp.set(Math.cos(th) * cr.r, rr.range(-0.006, 0.006) + i * 0.00008, Math.sin(th) * cr.r);
        q1.setFromAxisAngle(Y, Math.PI / 2 - th + 0.35 + rr.range(-0.12, 0.12));
        q2.setFromEuler(new THREE.Euler(rr.range(-0.06, 0.06), 0, rr.range(-0.06, 0.06))); q1.multiply(q2);
        vs.set(cs, cs, cs);
        mtx.compose(vp, q1, vs); im.setMatrixAt(i, mtx);
        im.setColorAt(i, tmpC.set(v.players[i % 4]));
      }
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.frustumCulled = false; im.name = 'anillo-de-cartas';
      ringGroup = new THREE.Group(); ringGroup.rotation.x = cr.tilt; ringGroup.rotation.z = cr.roll; ringGroup.add(im);
      fixed.add(ringGroup);
    }

    const wp = new THREE.Vector3(), ws = new THREE.Vector3();
    return {
      root, mesh: tileMesh, fixed,
      update(dt) {
        for (const o of dieObjs) {
          o.orbit.rotation.y += o.d.speed * dt;
          o.mesh.rotation.x += o.d.tumble[0] * dt; o.mesh.rotation.y += o.d.tumble[1] * dt; o.mesh.rotation.z += o.d.tumble[2] * dt;
        }
        if (ringGroup) ringGroup.children[0].rotation.y += v.cardRing.speed * dt;
        for (const o of swarm) o.spin.rotation.y += o.speed * dt;
        root.getWorldPosition(wp); root.getWorldScale(ws);
        for (const m of shadowMats) { m.uniforms.uCenter.value.copy(wp); m.uniforms.uRad.value = ws.x; }
      },
    };
  },
};
