// Planeta fracturado · equipo A (mineral)
// Un planeta roto: núcleo fundido (o apagado y cristalizado, o domado), 6-20 fragmentos de corteza con
// grosor (cara exterior con su antiguo paisaje, cara interior iluminada por el núcleo, caras de rotura
// con estratos y bordes incandescentes) que respiran y giran muy despacio, escombros en los huecos,
// un cinturón de escombros instanciado y, si alguien lo habita, cables de luz que lo cosen.

const VARIANTES = {
  reciente:       { nombre: 'Recién roto',          peso: 4, civ: [56, 20, 12, 8, 2, 2] },
  antiguo:        { nombre: 'Antiguo y cristalizado', peso: 3, civ: [40, 32, 13, 9, 3, 3] },
  reconstruccion: { nombre: 'A medio reconstruir',  peso: 3, civ: [4, 8, 24, 30, 20, 14] },
};

// Lo que fue antes de romperse (paleta de la cara exterior)
const ANTES = [
  { id: 'oceanico', nombre: 'oceánico', r: [0x1d3b5c, 0x3f6b4a, 0x9a8f6a], acc: 0x2a6fa0 },
  { id: 'desierto', nombre: 'desértico', r: [0x6b4528, 0xb07a45, 0xe0c08a], acc: 0x8a5a3a },
  { id: 'selva', nombre: 'selvático', r: [0x1f3d22, 0x3f7a3a, 0x9fb070], acc: 0x2b5f7a },
  { id: 'violeta', nombre: 'de praderas violetas', r: [0x2e1f4a, 0x6a4a9a, 0xc0a0e0], acc: 0x3a3a8a },
  { id: 'rojizo', nombre: 'de óxido y arcilla', r: [0x4a1f1a, 0x9a4a30, 0xd09a70], acc: 0x5a3a5a },
];

// Estratos de las caras de rotura
const ESTRATOS = [
  { id: 'sedimentario', c: [0xc9a26b, 0x8b5a3c, 0xe8d6b0, 0x4a3426] },
  { id: 'volcanico', c: [0x5a3a32, 0x8a4a2a, 0xb08060, 0x221818] },
  { id: 'arcoiris', c: [0xd0705a, 0xe8c27a, 0x7fb07a, 0x9a72c0] },
  { id: 'mineral', c: [0x8a6ab8, 0xd0b48a, 0x4f7a9a, 0x2c2238] },
  { id: 'pizarra', c: [0x6a7488, 0xa8a090, 0x3c4458, 0x1c1e28] },
];
const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export default {
  id: 'fracturado',
  nombre: 'Planeta fracturado',
  familia: 'mineral',
  zonas: ['interior', 'habitable', 'exterior'],
  peso: 8,
  descripcionCorta: 'Un mundo partido en pedazos que flotan alrededor de su corazón incandescente.',
  epitetos: ['el Roto', 'Partido', 'de los Pedazos', 'Desgajado', 'el Incompleto', 'Astillado', 'que Respira', 'Desmigado'],
  radioKm: [3000, 11000],
  lunas: [0, 3],
  lunaPesos: { rocosa: 6, volcanica: 3, cristal: 1, metalica: 1 },
  civilizacion: [40, 22, 14, 12, 7, 5],

  spec(rng, base) {
    const col = base.col;
    const vid = rng.weighted(Object.entries(VARIANTES).map(([k, v]) => [k, v.peso]));
    const V = VARIANTES[vid];
    const antes = rng.pick(ANTES);
    const civ = rng.weighted(V.civ.map((w, i) => [i, w]));
    const nFrag = rng.int(6, 20);
    const rIn = rng.range(0.5, 0.72);
    const sep = rng.range(0.24, 0.5) * (nFrag > 13 ? 0.85 : 1);
    const beltIn = rng.range(1.22, 1.38) + sep * 0.45;
    const beltOut = beltIn + rng.range(0.22, 0.42);
    const radioKm = Math.round(rng.range(3000, 11000));

    const est = rng.pick(ESTRATOS);
    let pal;
    if (vid === 'reciente') {
      const h = rng.range(0.03, 0.09);
      pal = {
        c0: col(h - 0.02, 1.0, 0.25), c1: col(h + 0.02, 1.0, 0.5), c2: col(h + 0.08, 1.0, 0.82),
        hot: col(h + 0.01, 1.0, 0.55), coreLight: col(h + 0.04, 1.0, 0.6), crys: col(h + 0.06, 1.0, 0.7),
        strata: est.id === 'arcoiris' || est.id === 'mineral' ? est.c : ESTRATOS[1].c,
      };
    } else if (vid === 'antiguo') {
      const h = rng.pick([0.76, 0.8, 0.52, 0.47, 0.88, 0.62]);
      pal = {
        c0: col(h, 0.3, 0.05), c1: col(h, 0.6, 0.25), c2: col(h + 0.03, 0.75, 0.7),
        hot: col(h, 0.85, 0.55), coreLight: col(h, 0.7, 0.55), crys: col(h + 0.02, 0.8, 0.68),
        strata: est.id === 'volcanico' ? ESTRATOS[4].c : est.c,
      };
    } else {
      const h = rng.pick([0.52, 0.55, 0.8, 0.85, 0.12]);
      pal = {
        c0: col(h, 0.9, 0.2), c1: col(h, 0.9, 0.5), c2: col(h + 0.03, 0.6, 0.88),
        hot: col(0.07, 1.0, 0.55), coreLight: col(h, 0.8, 0.62), crys: col(h, 0.9, 0.7),
        strata: est.c,
      };
    }
    const civColor = vid === 'reconstruccion' ? rng.pick([col(0.52, 0.9, 0.7), col(0.13, 0.95, 0.65), col(0.83, 0.75, 0.75)]) : rng.pick([col(0.12, 0.95, 0.65), col(0.55, 0.8, 0.72)]);

    const rocas = ['bloques de corteza', 'agujas de estratos', vid === 'antiguo' ? 'cristales en las grietas' : 'columnas de basalto partido'];
    if (civ >= 2) rocas.push(vid === 'reconstruccion' ? 'torres de anclaje y cables de luz' : 'cupulas sobre el borde del abismo');
    if (civ === 1) rocas.push('ruinas al borde del precipicio');
    const temperatura = vid === 'reciente' ? Math.round(rng.range(60, 240)) : vid === 'antiguo' ? Math.round(rng.range(-160, -40)) : Math.round(rng.range(-30, 40));
    const anos = vid === 'reciente' ? `${rng.int(3, 900)} años` : vid === 'antiguo' ? `${rng.int(2, 900)} millones de años` : `${rng.int(2, 40)} mil años`;
    const fauna = vid === 'reciente' ? ['ninguna'] : vid === 'antiguo' ? (rng.chance(0.4) ? ['reptantes de las grietas'] : ['ninguna']) : [rng.pick(['bandadas de aves de cornisa', 'voladores de abismo']), 'pastadores de terraza'];

    return {
      meta: {
        temperatura,
        gravedad: +rng.range(0.25, 0.8).toFixed(2),
        duracionDia: +rng.range(14, 80).toFixed(1),
        habitabilidad: vid === 'reconstruccion' ? Math.round(rng.range(20, 45)) : Math.round(rng.range(1, 12)),
        radioKm,
        civilizacion: civ,
        atmosfera: vid === 'reciente' ? 'jirones de gas de roca vaporizada, a la deriva entre los pedazos' : vid === 'antiguo' ? 'ninguna: se escapó por las grietas hace eones' : 'bolsas de aire retenidas por cúpulas y campos de contención',
        descripcion: [
          'Un planeta hecho pedazos que todavía no se ha dado cuenta: sus fragmentos siguen girando juntos, como si esperaran volver a encajar.',
          'Entre los trozos de corteza asoma el núcleo, y su luz se derrama por las grietas como la de una casa encendida vista a través de una persiana.',
          'Desde {lugar} se ve el abismo: un precipicio de cientos de kilómetros con estratos de todos los colores, como las páginas de un libro abierto.',
          'Los fragmentos respiran: se alejan y se acercan unos metros cada día, con la paciencia de quien hace un puzle sin la caja.',
          'Antes de romperse fue un mundo ' + antes.nombre + '; todavía se distinguen sus antiguas costas en la cara exterior de los pedazos.',
          'Un cinturón de escombros lo rodea como polvo de tiza alrededor de una pizarra recién borrada.',
          'Nadie sabe qué lo partió. El ordenador de a bordo apuesta por «un estornudo cósmico» y se niega a dar más detalles.',
        ],
        lugares: ['el Borde del Abismo', 'el Fragmento Mayor', 'la Grieta de los Estratos', 'el Puente Roto', 'la Ventana al Núcleo', 'la Costa Partida', 'el Mirador del Corazón'],
        leyendas: [
          'Dicen que si juntas todos los fragmentos en el orden correcto, en la cara exterior aparece un mapa del tesoro. Muchos lo han intentado con maquetas de cartón.',
          'En {lugar} hay una escalera que baja por la pared de estratos hasta el núcleo; nadie ha llegado al final, pero todos vuelven con calor en las mejillas.',
          'Los exploradores juran que, en {lugar}, el eco tarda tanto en volver que a veces regresa con otra voz.',
          'Hay quien cree que el planeta no se rompió, sino que se abrió para enseñarle su corazón a alguien.',
          'Una vieja canción de piratas espaciales habla de un tesoro escondido en {lugar}, «donde la tierra se acaba dos veces».',
        ],
        civFrases: [
          'Sus habitantes tienden cables de luz entre los pedazos y cruzan el vacío en telesillas, saludándose a medio camino.',
          'Llevan generaciones recolocando los fragmentos con paciencia de restaurador; calculan que terminarán dentro de unos diez mil años, más o menos.',
          'Las ciudades se aferran a los bordes de los fragmentos y miran hacia el núcleo, que les sirve de chimenea y de sol.',
          'Organizan una carrera anual que salta de fragmento en fragmento; el récord lo tiene una abuela con propulsores de jardín.',
          'Sus mapas son de quita y pon: cada pedazo es una ficha, y los niños aprenden geografía montando y desmontando el planeta.',
        ],
        extras: {
          'Variante': V.nombre,
          'Fragmentos mayores': String(nFrag),
          'Separación media': `${fmt(sep * radioKm)} km`,
          'Tiempo desde la ruptura': anos,
        },
        superficie: {
          caminable: true,
          plataforma: null,
          suelo: vid === 'antiguo' ? 'roca escarchada' : vid === 'reciente' ? 'roca ennegrecida' : 'roca y tierra de terraza',
          paleta: [pal.strata[3], pal.strata[1], antes.r[0], antes.r[1], antes.r[2]],
          rugosidad: +rng.range(0.55, 0.85).toFixed(2),
          relieve: +rng.range(0.7, 0.95).toFixed(2),
          biomas: ['borde de abismo', 'pared de estratos', rng.pick(['meseta partida', 'costa fósil', 'terraza colgante']), vid === 'antiguo' ? 'grieta cristalizada' : 'campo de escombros'],
          liquido: vid === 'reciente' ? { tipo: 'lava', color: pal.hot, nivel: 0.12 } : null,
          cielo: { dia: vid === 'reconstruccion' ? col(0.6, 0.35, 0.45) : 0x0a0812, horizonte: pal.coreLight, noche: 0x05040b, estrellasDeDia: vid !== 'reconstruccion' },
          niebla: { color: vid === 'reciente' ? col(0.06, 0.5, 0.35) : col(0.65, 0.15, 0.4), densidad: vid === 'reciente' ? 0.35 : 0.08 },
          luzAmbiente: pal.coreLight,
          emisivo: { color: vid === 'antiguo' ? pal.crys : pal.hot, intensidad: vid === 'reciente' ? 0.9 : 0.45 },
          flora: vid === 'reconstruccion' ? ['huertos en terrazas', 'liquenes de cornisa'] : vid === 'antiguo' ? ['liquenes de escarcha'] : [],
          rocas,
          particulas: vid === 'reciente' ? ['brasas', 'ceniza'] : vid === 'antiguo' ? ['polvo helado'] : ['polvo', 'chispas de soldadura'],
          clima: vid === 'reciente' ? ['lluvia de escombros', 'viento caliente desde el abismo'] : vid === 'antiguo' ? ['silencio absoluto'] : ['viento entre fragmentos'],
          sonido: vid === 'reciente' ? ['crujidos de roca', 'rugido lejano del núcleo'] : vid === 'antiguo' ? ['silencio', 'tintineo de cristales'] : ['zumbido de cables', 'campanas de los telesillas'],
          fauna,
          vida: fauna[0] === 'ninguna' ? 0 : +(vid === 'reconstruccion' ? rng.range(0.2, 0.45) : rng.range(0.05, 0.15)).toFixed(2),
        },
      },
      visual: {
        variante: vid,
        antes: antes.r, antesAcc: antes.acc, antesId: antes.id,
        pal,
        nFrag, rIn, sep,
        coreR: rIn * rng.range(0.55, 0.75),
        beltIn, beltOut,
        beltTilt: rng.range(-0.35, 0.35),
        missing: rng.weighted([[0, 5], [1, 3], [2, 1]]),
        heat: vid === 'reciente' ? rng.range(0.9, 1.25) : vid === 'antiguo' ? 0.0 : rng.range(0.25, 0.5),
        frost: vid === 'antiguo' ? rng.range(0.45, 0.9) : 0,
        civColor,
        noOrbitalCiv: false,
        atmo: null,
        rings: false,
        extent: beltOut + 0.05,
        spin: rng.range(0.018, 0.04),
        seedOff: [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)],
      },
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE } = ctx;
    const rng = ctx.rng;
    const nivel = ctx.detail.nivel;
    const C = (h) => new THREE.Color(h);
    const P = v.pal;
    const root = new THREE.Group();
    const fixed = new THREE.Group();
    const seedOff = new THREE.Vector3(...v.seedOff);
    const uCenter = { value: new THREE.Vector3() };
    const uScale = { value: 1 };
    const oct = Math.min(ctx.detail.oct, 5);
    const mode = v.variante === 'reciente' ? 0 : v.variante === 'antiguo' ? 1 : 2;

    // ---------- ruido de valor determinista (para repartir la corteza) ----------
    const perm = new Uint8Array(512), vals = new Float32Array(256);
    { const p = Array.from({ length: 256 }, (_, i) => i);
      for (let i = 255; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
      for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
      for (let i = 0; i < 256; i++) vals[i] = rng() * 2 - 1; }
    const vn = (x, y, z) => {
      const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
      const xf = x - xi, yf = y - yi, zf = z - zi;
      const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf), s = zf * zf * (3 - 2 * zf);
      const h = (a, b, c) => vals[perm[(perm[(perm[a & 255] + b) & 255] + c) & 255]];
      const l = (a, b, t) => a + (b - a) * t;
      return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), w),
               l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), w), s);
    };
    const hashI = (i) => { let x = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };

    // ---------- esfera geodésica indexada ----------
    const f = nivel === 'alta' ? 20 : nivel === 'media' ? 14 : 8;
    const verts = [], faces = [];
    {
      const t = (1 + Math.sqrt(5)) / 2;
      const V0 = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
        .map(p => { const l = Math.hypot(...p); return p.map(x => x / l); });
      const F0 = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
      const map = new Map();
      const addV = (p) => {
        const l = Math.hypot(p[0], p[1], p[2]); const q = [p[0] / l, p[1] / l, p[2] / l];
        const k = Math.round(q[0] * 1e4) + ',' + Math.round(q[1] * 1e4) + ',' + Math.round(q[2] * 1e4);
        let i = map.get(k); if (i === undefined) { i = verts.length; verts.push(q); map.set(k, i); } return i;
      };
      for (const [a, b, c] of F0) {
        if (faces.length % (f * f * 4) === f * f * 3) yield 'malla';
        const A = V0[a], B = V0[b], Cc = V0[c], idx = [];
        for (let i = 0; i <= f; i++) { idx[i] = []; for (let j = 0; j <= f - i; j++) idx[i][j] = addV([0, 1, 2].map(k => A[k] + (B[k] - A[k]) * i / f + (Cc[k] - A[k]) * j / f)); }
        for (let i = 0; i < f; i++) for (let j = 0; j < f - i; j++) {
          faces.push([idx[i][j], idx[i + 1][j], idx[i][j + 1]]);
          if (j < f - i - 1) faces.push([idx[i + 1][j], idx[i + 1][j + 1], idx[i][j + 1]]);
        }
      }
    }

    yield 'reparto';
    // ---------- reparto en fragmentos (Voronoi esférico con bordes ruidosos) ----------
    const nF = v.nFrag;
    let cen = [];
    for (let i = 0; i < nF; i++) cen.push(new THREE.Vector3(...rng.dir()));
    for (let it = 0; it < 6; it++) { // relajación: que no salgan pedazos minúsculos
      cen = cen.map((c, i) => {
        const push = new THREE.Vector3();
        cen.forEach((o, j) => { if (i !== j) { const d = c.clone().sub(o); const l = d.length(); push.addScaledVector(d, 0.05 / (l * l * l + 0.05)); } });
        return c.clone().add(push.multiplyScalar(0.15)).normalize();
      });
    }
    yield 'reparto'; const fc = faces.map(([a, b, c]) => { const x = verts[a][0] + verts[b][0] + verts[c][0], y = verts[a][1] + verts[b][1] + verts[c][1], z = verts[a][2] + verts[b][2] + verts[c][2]; const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; });
    const assign = new Int32Array(faces.length);
    const nAmp = 0.16, nSc = 2.6;
    for (let i = 0; i < faces.length; i++) {
      if (i % 400 === 399) yield 'reparto';
      const [x, y, z] = fc[i];
      const nz = vn(x * nSc + 3.1, y * nSc + 1.7, z * nSc + 5.3) * nAmp + vn(x * nSc * 3 + 9, y * nSc * 3, z * nSc * 3 + 2) * nAmp * 0.35;
      let best = 0, bd = 1e9;
      for (let k = 0; k < nF; k++) {
        const c = cen[k]; const d = Math.acos(Math.max(-1, Math.min(1, x * c.x + y * c.y + z * c.z))) + nz * (k % 2 ? 1 : -1);
        if (d < bd) { bd = d; best = k; }
      }
      assign[i] = best;
    }
    // aristas -> caras
    yield 'aristas'; const edgeMap = new Map();
    const ek = (a, b) => (a < b ? a * 1048576 + b : b * 1048576 + a);
    for (const [i, fa] of faces.entries()) { if (i % 1500 === 1499) yield 'aristas'; for (let e = 0; e < 3; e++) { const k = ek(fa[e], fa[(e + 1) % 3]); const l = edgeMap.get(k); if (l) l.push(i); else edgeMap.set(k, [i]); } }
    // suavizar las líneas de rotura (sin escalones de la malla): Laplaciano solo sobre las aristas frontera
    {
      const nbr = new Map();
      for (const [k, fl] of edgeMap) {
        if (fl.length === 2 && assign[fl[0]] !== assign[fl[1]]) {
          const a = Math.floor(k / 1048576), b = k % 1048576;
          if (!nbr.has(a)) nbr.set(a, []); if (!nbr.has(b)) nbr.set(b, []);
          nbr.get(a).push(b); nbr.get(b).push(a);
        }
      }
      for (let it = 0; it < 3; it++) {
        const np = new Map();
        for (const [vi, list] of nbr) {
          if (list.length !== 2) continue; // uniones de tres pedazos: quietas
          const p = verts[vi];
          let x = 0, y = 0, z = 0; for (const o of list) { x += verts[o][0]; y += verts[o][1]; z += verts[o][2]; }
          x = p[0] * 0.4 + x / list.length * 0.6; y = p[1] * 0.4 + y / list.length * 0.6; z = p[2] * 0.4 + z / list.length * 0.6;
          const l = Math.hypot(x, y, z); np.set(vi, [x / l, y / l, z / l]);
        }
        for (const [vi, q] of np) verts[vi] = q;
      }
    }
    yield 'aristas'; // fragmentos que faltan (salieron despedidos): quedan agujeros
    const missing = new Set();
    for (let m = 0; m < v.missing && nF > 7; m++) missing.add(Math.floor(rng() * nF));

    // ---------- materiales ----------
    const FRAG_VERT = /* glsl */`
attribute vec3 aOrig;attribute float aKind;attribute float aT;attribute float aEdge;
varying vec3 vOrig;varying float vKind;varying float vT;varying float vEdge;varying vec3 vWorldPos;varying vec3 vWorldN;
void main(){
  vOrig=aOrig;vKind=aKind;vT=aT;vEdge=aEdge;
  vWorldN=normalize(mat3(modelMatrix)*normal);
  vec4 w=modelMatrix*vec4(position,1.0);vWorldPos=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
    const FRAG_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uCenter;uniform float uScale;
uniform vec3 uCoreLight;uniform float uCoreI;uniform vec3 uR0;uniform vec3 uR1;uniform vec3 uR2;uniform vec3 uAcc;
uniform vec3 uS0;uniform vec3 uS1;uniform vec3 uS2;uniform vec3 uS3;uniform vec3 uHot;uniform float uHeat;uniform float uFrost;
uniform vec3 uCrys;uniform float uMode;uniform float uCiv;uniform vec3 uCivColor;uniform vec3 uSeed;uniform int uOct;
varying vec3 vOrig;varying float vKind;varying float vT;varying float vEdge;varying vec3 vWorldPos;varying vec3 vWorldN;
${ctx.NOISE_GLSL}
${ctx.CITY_GLSL}
vec3 strata(float i){
  float k=mod(i,4.0);
  vec3 c=k<0.5?uS0:k<1.5?uS1:k<2.5?uS2:uS3;
  return c*(0.75+0.5*hash13(vec3(i,3.7,1.1)));
}
void main(){
  vec3 n=normalize(vOrig);
  vec3 N=normalize(vWorldN);
  vec3 L=normalize(uLightDir);
  vec3 V=normalize(cameraPosition-vWorldPos);
  vec3 toC=uCenter-vWorldPos;float dC=length(toC);vec3 Lc=toC/max(dC,1e-4);dC/=uScale;
  float cLit=max(dot(N,Lc),0.0)*uCoreI/(0.25+2.4*dC*dC);
  float sLit=max(dot(N,L),0.0);
  float side=dot(normalize(vWorldPos-uCenter),L);
  float night=1.0-smoothstep(-0.15,0.2,side);
  vec3 col;vec3 emis=vec3(0.0);float spec=0.0;
  bool ext=vKind<0.5,inte=!ext&&vKind<1.5,rot=vKind>=1.5,viejo=uMode>0.5&&uMode<1.5;
  // cont y det: relieve; gri: grietas; lav: lava, o cristales en la rotura; flu: roca fundida; tr, gra y ven: estratos
  ${ctx.ruidosGLSL([['cont', 'n*1.5+uSeed', 3, '', 'ext'], ['det', 'n*6.0+uSeed*1.7', 'uOct', '', 'ext'], ['gri', 'n*3.2+uSeed*1.3', 4, 'cresta', 'ext'], ['lav', 'n*7.0-uSeed', 3, 'cresta', '(ext&&uMode<0.5)||(rot&&viejo)'],
    ['flu', 'n*5.0+uSeed+vec3(0.0,uTime*0.03,0.0)', 3, '', 'inte'], ['tr', 'n*9.0+uSeed', 3, '', 'rot'], ['gra', 'n*26.0+vec3(floor((vT+0.07*tr)*8.0))', 1, '', 'rot'], ['ven', 'n*11.0+uSeed*0.7', 3, 'cresta', 'rot']])}
  ${ctx.celdasGLSL([['vc', 'n*7.0+uSeed', 'inte'], ['vd', 'n*60.0+uSeed', 'inte&&uMode>1.5']])}
  if(ext){
    // cara exterior: el paisaje que tuvo
    cont=cont*0.5+0.5;det=det*0.5+0.5;
    float h=cont*0.75+det*0.25;
    float sea=smoothstep(0.50,0.47,h);
    col=mix(uR0,uR1,smoothstep(0.47,0.62,h));col=mix(col,uR2,smoothstep(0.62,0.8,h));
    col*=0.8+0.4*det;
    float crack=smoothstep(0.86,0.97,gri);
    if(uMode<0.5){
      // recién roto: costra carbonizada, mares hervidos y grietas de lava
      col=mix(col*0.28,vec3(0.05,0.035,0.03),sea*0.8);
      col*=1.0-0.6*vEdge;
      float lava=crack+smoothstep(0.80,0.95,lav)*0.6;
      emis+=uHot*lava*uHeat*(0.45+0.75*night)*(0.7+0.3*sin(uTime*0.6+det*30.0));
      emis+=uHot*pow(max(vEdge,0.0),1.6)*uHeat*1.2;
      emis+=uHot*smoothstep(0.62,0.9,det)*sea*uHeat*0.35;
    }else if(uMode<1.5){
      // antiguo: mares helados y escarcha
      float gr=dot(col,vec3(0.3,0.5,0.2));
      col=mix(col,vec3(gr)*vec3(0.85,0.9,1.0),0.55)*0.8;
      col=mix(col,vec3(0.55,0.68,0.82)*(0.85+0.3*det),sea);
      float fr=uFrost*smoothstep(0.25,0.95,abs(n.y)*0.7+det*0.45+cont*0.2-0.1);
      col=mix(col,vec3(0.82,0.87,0.94),fr*0.9);
      col*=1.0-0.4*crack;
      spec=sea*0.6+fr*0.25;
      emis+=uCrys*crack*0.25*(0.4+0.6*night);
    }else{
      // en reconstrucción: el paisaje de antes, cuidado y vivo
      col=mix(col,uAcc*0.75,sea*0.9);
      col*=1.0-0.35*crack;
      spec=sea*0.55;
      emis+=uHot*pow(max(vEdge,0.0),2.5)*uHeat*0.6;
    }
    // ciudades
    float city=civLights(n,uCiv,uSeed*0.3)*(1.0-sea*0.8);
    emis+=uCivColor*city*night*1.3;
  }else if(inte){
    // cara interior: mira al núcleo
    float plates=smoothstep(0.0,0.25,vc.y-vc.x);
    col=mix(uS3*0.5,uS1*0.6,0.3+0.4*vc.z)*(0.6+0.4*plates);
    float veins=smoothstep(0.12,0.0,vc.y-vc.x);
    float flow=flu*0.5+0.5;
    emis+=uHot*uHeat*(veins*0.9+smoothstep(0.55,0.85,flow)*0.35*(1.0-plates*0.6));
    if(viejo){ float cr=smoothstep(0.08,0.0,vc.y-vc.x)*step(0.5,vc.z); emis+=uCrys*cr*0.7; spec=0.6; }
    if(uMode>1.5){ emis+=uCivColor*smoothstep(0.25,0.05,vd.x)*step(0.55,vd.z)*step(0.5,uCiv)*min(uCiv*0.3,1.2); }
  }else{
    // cara de rotura: estratos
    float t=vT+0.07*tr;
    float b=t*8.0;float bi=floor(b);float bf=fract(b);
    col=strata(bi+floor(hash13(floor(n*3.0))*2.0));
    float line=smoothstep(0.05,0.0,bf)+smoothstep(0.95,1.0,bf);
    col*=1.0-0.45*line;
    col*=0.8+0.35*gra;
    float glow=pow(clamp(vT,0.0,1.0),2.6);
    float vein=smoothstep(0.9,0.98,ven);
    emis+=uHot*uHeat*(glow*1.5+vein*glow*1.5+smoothstep(0.08,0.0,vT)*0.6);
    if(viejo){ float gv=smoothstep(0.92,0.985,lav); emis+=uCrys*gv*0.9; col=mix(col,uCrys*0.4,gv*0.5); spec=0.4*gv; }
  }
  vec3 H=normalize(L+V);
  float sp=pow(max(dot(N,H),0.0),40.0)*spec*step(0.0,dot(N,L));
  vec3 lit=col*(sLit*uLightColor+cLit*uCoreLight+0.015)+uLightColor*sp;
  gl_FragColor=vec4(lit+emis,1.0);
  #include <colorspace_fragment>
}`;
    const uFrag = {
      uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uCenter, uScale,
      uCoreLight: { value: C(P.coreLight) }, uCoreI: { value: mode === 1 ? 0.35 : mode === 0 ? 1.15 : 0.9 },
      uR0: { value: C(v.antes[0]) }, uR1: { value: C(v.antes[1]) }, uR2: { value: C(v.antes[2]) }, uAcc: { value: C(v.antesAcc) },
      uS0: { value: C(P.strata[0]) }, uS1: { value: C(P.strata[1]) }, uS2: { value: C(P.strata[2]) }, uS3: { value: C(P.strata[3]) },
      uHot: { value: C(P.hot) }, uHeat: { value: v.heat }, uFrost: { value: v.frost }, uCrys: { value: C(P.crys) }, uMode: { value: mode },
      uCiv: { value: v.civ }, uCivColor: { value: C(v.civColor) }, uSeed: { value: seedOff }, uOct: { value: oct },
    };
    const fragMat = ctx.track(new THREE.ShaderMaterial({ vertexShader: FRAG_VERT, fragmentShader: FRAG_FRAG, uniforms: uFrag }));

    yield 'fragmentos';
    // ---------- construir cada fragmento ----------
    const rIn = v.rIn, rows = nivel === 'alta' ? 4 : nivel === 'media' ? 3 : 2;
    const riOf = (vi) => rIn * (1 + (hashI(vi * 3 + 1) - 0.5) * 0.05);
    const frags = [];
    const anchorsByPair = new Map(); // "a|b" -> [orig positions]
    for (let fi = 0; fi < nF; fi++) {
      if (missing.has(fi)) continue;
      const pos = [], nor = [], ori = [], kind = [], tp = [], edg = [];
      const boundaryV = new Set();
      const myFaces = [];
      for (let i = 0; i < faces.length; i++) if (assign[i] === fi) myFaces.push(i);
      if (myFaces.length < 4) continue;
      const wallEdges = [];
      for (const i of myFaces) {
        const fa = faces[i];
        for (let e = 0; e < 3; e++) {
          const a = fa[e], b = fa[(e + 1) % 3];
          const nb = edgeMap.get(ek(a, b)).find(j => j !== i);
          if (nb === undefined || assign[nb] !== fi || missing.has(assign[nb])) {
            boundaryV.add(a); boundaryV.add(b); wallEdges.push([a, b, i]);
            if (nb !== undefined && !missing.has(assign[nb])) {
              const key = Math.min(fi, assign[nb]) + '|' + Math.max(fi, assign[nb]);
              const m = [(verts[a][0] + verts[b][0]) / 2, (verts[a][1] + verts[b][1]) / 2, (verts[a][2] + verts[b][2]) / 2];
              if (!anchorsByPair.has(key)) anchorsByPair.set(key, []);
              if (fi < assign[nb]) anchorsByPair.get(key).push(m);
            }
          }
        }
      }
      yield 'fragmentos'; const push = (p, nrm, k, t, e) => { pos.push(p[0], p[1], p[2]); ori.push(p[0], p[1], p[2]); nor.push(nrm[0], nrm[1], nrm[2]); kind.push(k); tp.push(t); edg.push(e); };
      const triF = (a, b, c, hint, k, ta, tb, tc, ea, eb, ec) => {
        const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        let nx = ab[1] * ac[2] - ab[2] * ac[1], ny = ab[2] * ac[0] - ab[0] * ac[2], nz = ab[0] * ac[1] - ab[1] * ac[0];
        if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) { [b, c] = [c, b]; [tb, tc] = [tc, tb]; [eb, ec] = [ec, eb]; nx = -nx; ny = -ny; nz = -nz; }
        const l = Math.hypot(nx, ny, nz) || 1; const nn = [nx / l, ny / l, nz / l];
        push(a, nn, k, ta, ea); push(b, nn, k, tb, eb); push(c, nn, k, tc, ec);
      };
      // exterior e interior (normales radiales suaves)
      for (const i of myFaces) {
        const [a, b, c] = faces[i];
        const ea = boundaryV.has(a) ? 1 : 0, eb = boundaryV.has(b) ? 1 : 0, ec = boundaryV.has(c) ? 1 : 0;
        const A = verts[a], B = verts[b], Cc = verts[c];
        // exterior: comprobar orientación con el radial
        const cx = A[0] + B[0] + Cc[0], cy = A[1] + B[1] + Cc[1], cz = A[2] + B[2] + Cc[2];
        const ab = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], ac = [Cc[0] - A[0], Cc[1] - A[1], Cc[2] - A[2]];
        const nx = ab[1] * ac[2] - ab[2] * ac[1], ny = ab[2] * ac[0] - ab[0] * ac[2], nz = ab[0] * ac[1] - ab[1] * ac[0];
        const ccw = nx * cx + ny * cy + nz * cz > 0;
        const o = ccw ? [[A, ea], [B, eb], [Cc, ec]] : [[A, ea], [Cc, ec], [B, eb]];
        for (const [p, e] of o) push(p, p, 0, 0, e);
        const ia = riOf(a), ib = riOf(b), ic = riOf(c);
        const Ai = A.map(x => x * ia), Bi = B.map(x => x * ib), Ci = Cc.map(x => x * ic);
        const oi = ccw ? [[Ai, A, ea], [Ci, Cc, ec], [Bi, B, eb]] : [[Ai, A, ea], [Bi, B, eb], [Ci, Cc, ec]];
        for (const [p, d, e] of oi) push(p, [-d[0], -d[1], -d[2]], 1, 1, e);
      }
      yield 'fragmentos'; // paredes de rotura, en filas con algo de irregularidad
      const wp = (vi, k) => {
        const t = k / rows, r = 1 + (riOf(vi) - 1) * t, d = verts[vi];
        const p = [d[0] * r, d[1] * r, d[2] * r];
        if (k > 0 && k < rows) { const j = 0.022; p[0] += (hashI(vi * 17 + k * 5) - 0.5) * j; p[1] += (hashI(vi * 23 + k * 7 + 1) - 0.5) * j; p[2] += (hashI(vi * 29 + k * 11 + 2) - 0.5) * j; }
        return p;
      };
      for (const [a, b, i] of wallEdges) {
        const [x, y, z] = fc[i];
        const m = [(verts[a][0] + verts[b][0]) / 2, (verts[a][1] + verts[b][1]) / 2, (verts[a][2] + verts[b][2]) / 2];
        const hint = [m[0] - x, m[1] - y, m[2] - z];
        for (let k = 0; k < rows; k++) {
          const a0 = wp(a, k), b0 = wp(b, k), a1 = wp(a, k + 1), b1 = wp(b, k + 1);
          const t0 = k / rows, t1 = (k + 1) / rows;
          triF(a0, b0, b1, hint, 2, t0, t0, t1, 0, 0, 0);
          triF(a0, b1, a1, hint, 2, t0, t1, t1, 0, 0, 0);
        }
      }
      yield 'fragmentos'; // centroide y geometría local
      let sx = 0, sy = 0, sz = 0;
      for (const i of myFaces) { sx += fc[i][0]; sy += fc[i][1]; sz += fc[i][2]; }
      const dir = new THREE.Vector3(sx, sy, sz).normalize();
      const cpos = dir.clone().multiplyScalar((1 + rIn) / 2);
      for (let i = 0; i < pos.length; i += 3) { pos[i] -= cpos.x; pos[i + 1] -= cpos.y; pos[i + 2] -= cpos.z; }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('aOrig', new THREE.Float32BufferAttribute(ori, 3));
      g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
      g.setAttribute('aT', new THREE.Float32BufferAttribute(tp, 1));
      g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edg, 1));
      g.computeBoundingSphere();
      ctx.track(g);
      const mesh = new THREE.Mesh(g, fragMat);
      mesh.name = 'fragmento-' + fi;
      const sepI = v.sep * rng.range(0.65, 1.35) * (myFaces.length < faces.length / nF * 0.5 ? 1.4 : 1);
      const basePos = cpos.clone().addScaledVector(dir, sepI);
      const baseQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(rng.range(-0.12, 0.12), rng.range(-0.12, 0.12), rng.range(-0.12, 0.12)));
      mesh.position.copy(basePos); mesh.quaternion.copy(baseQ);
      root.add(mesh);
      frags.push({ fi, mesh, cpos, dir, basePos, baseQ, size: myFaces.length, ph: rng() * 6.28, ph2: rng() * 6.28, w: rng.range(0.05, 0.11), amp: rng.range(0.008, 0.025), axis: new THREE.Vector3(...rng.dir()), rotAmp: rng.range(0.015, 0.05) });
    }
    const byFi = new Map(frags.map(F => [F.fi, F]));
    const biggest = frags.reduce((a, b) => (b.size > a.size ? b : a), frags[0]);

    yield 'núcleo';
    // ---------- núcleo ----------
    const coreSeg = nivel === 'alta' ? 64 : nivel === 'media' ? 40 : 20;
    const coreGeo = ctx.track(new THREE.SphereGeometry(v.coreR, coreSeg, coreSeg / 2));
    const CORE_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uC0;uniform vec3 uC1;uniform vec3 uC2;uniform float uMode;uniform vec3 uSeed;uniform float uHeat;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${ctx.NOISE_GLSL}
void main(){
  vec3 n=normalize(vObj);vec3 N=normalize(vWorldN);vec3 V=normalize(cameraPosition-vWorldPos);vec3 L=normalize(uLightDir);
  float fr=1.0-max(dot(N,V),0.0);
  float t=uTime*0.04;
  vec3 q=n*2.6+uSeed;
  vec3 w=vec3(fbm(q+vec3(t,0.0,0.0),3),fbm(q+vec3(0.0,t*1.3,5.2),3),fbm(q+vec3(3.1,0.0,t)*1.1,3));
  float fl=fbm(q*1.6+w*1.6+vec3(0.0,0.0,t),4)*0.5+0.5;
  vec3 vc=voronoi(n*4.5+w*0.8+uSeed);
  float cells=smoothstep(0.0,0.45,vc.y-vc.x);
  vec3 col;
  if(uMode<0.5){
    float heat=fl*0.75+(1.0-cells)*0.55;
    col=mix(uC0,uC1,smoothstep(0.25,0.62,heat));col=mix(col,uC2,smoothstep(0.62,1.0,heat));
    col*=(1.15+0.9*fr)*uHeat;
  }else if(uMode<1.5){
    float veins=smoothstep(0.07,0.0,vc.y-vc.x);
    float lam=max(dot(N,L),0.0);
    col=uC0*(0.3+lam*1.2)*uLightColor+uC1*pow(max(fl,0.0),3.0)*0.35+uC2*veins*(0.55+0.45*sin(uTime*0.4+vc.z*20.0));
    col+=uC2*pow(max(fr,0.0),3.0)*0.35;
  }else{
    vec3 an=abs(n);
    float hexg=smoothstep(0.06,0.0,abs(fract(vc.z*7.0+fl*0.3)-0.5)*0.0+ (vc.y-vc.x));
    col=mix(uC0,uC1,fl)*(0.9+0.5*fr)+uC2*hexg*0.6*(0.6+0.4*sin(uTime*0.8+vc.z*30.0));
    col+=uC2*pow(abs(fr),2.0)*0.5;
  }
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;
    const coreMat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: ctx.SPHERE_VERT, fragmentShader: CORE_FRAG,
      uniforms: { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uC0: { value: C(P.c0) }, uC1: { value: C(P.c1) }, uC2: { value: C(P.c2) }, uMode: { value: mode }, uSeed: { value: seedOff }, uHeat: { value: Math.max(0.6, v.heat) } },
    }));
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.name = 'nucleo';
    root.add(core);

    // halo del núcleo (billboard aditivo)
    const haloGeo = ctx.track(new THREE.PlaneGeometry(2, 2));
    const haloMat = ctx.track(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: C(P.coreLight) }, uSize: { value: v.coreR * (mode === 1 ? 2.2 : 3.4) }, uI: { value: mode === 1 ? 0.35 : mode === 0 ? 1.0 : 0.8 }, uTime: ctx.uTime },
      vertexShader: /* glsl */`
uniform float uSize;varying vec2 vUv;
void main(){vUv=position.xy;vec4 mv=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);mv.xy+=position.xy*uSize;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: /* glsl */`
uniform vec3 uColor;uniform float uI;uniform float uTime;varying vec2 vUv;
void main(){float r=length(vUv);float a=exp(-r*r*5.0)*0.9+exp(-r*3.2)*0.35;a*=smoothstep(1.0,0.75,r)*(0.94+0.06*sin(uTime*0.5));gl_FragColor=vec4(uColor*a*uI,1.0);
#include <colorspace_fragment>
}`,
    }));
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.name = 'halo-nucleo';
    halo.renderOrder = 5;
    halo.frustumCulled = false;
    root.add(halo);

    yield 'rocas';
    // ---------- rocas instanciadas (escombros y cinturón) ----------
    const rockGeo = (() => {
      const g = new THREE.IcosahedronGeometry(1, 0);
      const p = g.attributes.position;
      const jit = new Map();
      for (let i = 0; i < p.count; i++) {
        const k = Math.round(p.getX(i) * 100) + ',' + Math.round(p.getY(i) * 100) + ',' + Math.round(p.getZ(i) * 100);
        if (!jit.has(k)) jit.set(k, 0.65 + rng() * 0.6);
        const s = jit.get(k);
        p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.8, p.getZ(i) * s);
      }
      g.computeVertexNormals();
      return g;
    })();
    ctx.track(rockGeo);
    const ROCK_VERT = /* glsl */`
attribute float aHot;attribute float aSeed;
varying vec3 vN;varying vec3 vWP;varying float vHot;varying float vSeed;varying vec3 vLoc;
void main(){
  mat3 m=mat3(instanceMatrix);
  vec3 nn=normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
  vN=normalize(mat3(modelMatrix)*(m*nn));
  vec4 w=modelMatrix*instanceMatrix*vec4(position,1.0);vWP=w.xyz;vHot=aHot;vSeed=aSeed;vLoc=position;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
    const ROCK_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uCenter;uniform float uScale;uniform vec3 uCoreLight;uniform float uCoreI;
uniform vec3 uRock;uniform vec3 uRock2;uniform vec3 uHot;uniform vec3 uCrys;uniform float uMode;
varying vec3 vN;varying vec3 vWP;varying float vHot;varying float vSeed;varying vec3 vLoc;
void main(){
  vec3 N=normalize(vN);vec3 L=normalize(uLightDir);
  vec3 toC=uCenter-vWP;float dC=length(toC);vec3 Lc=toC/max(dC,1e-4);dC/=uScale;
  vec3 c=mix(uRock,uRock2,fract(vSeed*7.31));
  float sh=1.0;{vec3 d=(vWP-uCenter)/uScale;float t=dot(d,L);float r=length(d-t*L);sh=t<0.0?smoothstep(0.75,1.05,r):1.0;}
  vec3 lit=c*(max(dot(N,L),0.0)*uLightColor*sh+max(dot(N,Lc),0.0)*uCoreLight*uCoreI/(0.25+2.0*dC*dC)+0.02);
  float pul=0.75+0.25*sin(uTime*0.6+vSeed*50.0);
  lit+=uHot*vHot*pul*(0.5+0.5*smoothstep(-0.3,0.6,vLoc.y));
  if(uMode>0.5&&uMode<1.5)lit+=uCrys*step(0.93,fract(vSeed*13.7))*0.5;
  gl_FragColor=vec4(lit,1.0);
  #include <colorspace_fragment>
}`;
    const uRockU = {
      uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uCenter, uScale,
      uCoreLight: uFrag.uCoreLight, uCoreI: uFrag.uCoreI,
      uRock: { value: C(P.strata[1]) }, uRock2: { value: C(v.antes[1]).multiplyScalar(0.7) }, uHot: uFrag.uHot, uCrys: uFrag.uCrys, uMode: uFrag.uMode,
    };
    const rockMat = ctx.track(new THREE.ShaderMaterial({ vertexShader: ROCK_VERT, fragmentShader: ROCK_FRAG, uniforms: uRockU }));

    const makeRocks = function* (count, place) {
      const im = new THREE.InstancedMesh(rockGeo, rockMat, count);
      const hot = new Float32Array(count), sd = new Float32Array(count);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
      for (let i = 0; i < count; i++) {
        if (i % 300 === 299) yield 'rocas';
        const sc = place(p, i);
        e.set(rng() * 6.28, rng() * 6.28, rng() * 6.28); q.setFromEuler(e);
        s.set(sc * rng.range(0.7, 1.3), sc * rng.range(0.6, 1.2), sc * rng.range(0.7, 1.3));
        m4.compose(p, q, s); im.setMatrixAt(i, m4);
        hot[i] = mode === 0 ? (rng() < 0.45 ? rng.range(0.3, 1.2) : 0) : mode === 2 ? (rng() < 0.08 ? 0.4 : 0) : 0;
        sd[i] = rng();
      }
      im.instanceMatrix.needsUpdate = true;
      im.geometry = rockGeo;
      const g2 = rockGeo.clone();
      g2.setAttribute('aHot', new THREE.InstancedBufferAttribute(hot, 1));
      g2.setAttribute('aSeed', new THREE.InstancedBufferAttribute(sd, 1));
      im.geometry = ctx.track(g2);
      im.frustumCulled = false;
      ctx.track(im);
      return im;
    };
    const nBelt = nivel === 'alta' ? 1400 : nivel === 'media' ? 700 : 180;
    const belt = yield* makeRocks(nBelt, (p, i) => {
      const a = rng() * Math.PI * 2;
      const r = v.beltIn + (v.beltOut - v.beltIn) * Math.pow(rng(), 0.8);
      const y = (rng() + rng() + rng() - 1.5) * 0.06 * (1 + (r - v.beltIn));
      p.set(Math.cos(a) * r, y, Math.sin(a) * r);
      return 0.006 + 0.03 * Math.pow(rng(), 3.5);
    });
    belt.name = 'cinturon-escombros';
    const beltG = new THREE.Group();
    beltG.rotation.x = v.beltTilt;
    beltG.add(belt);
    fixed.add(beltG);
    const nGap = nivel === 'alta' ? 260 : nivel === 'media' ? 140 : 40;
    yield 'rocas'; const gaps = yield* makeRocks(nGap, (p) => {
      const d = new THREE.Vector3(...rng.dir());
      const r = rng.range(v.coreR * 1.2, 1.15 + v.sep);
      p.copy(d).multiplyScalar(r);
      return 0.008 + 0.035 * Math.pow(rng(), 3);
    });
    gaps.name = 'escombros';
    root.add(gaps);

    yield 'cristales';
    // ---------- cristales del núcleo (antiguo) ----------
    let crystals = null;
    if (mode === 1) {
      const pg = (() => {
        const pos = [], nor = [];
        const tri = (a, b, c, out) => {
          const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
          let nx = ab[1] * ac[2] - ab[2] * ac[1], ny = ab[2] * ac[0] - ab[0] * ac[2], nz = ab[0] * ac[1] - ab[1] * ac[0];
          if (nx * out[0] + ny * out[1] + nz * out[2] < 0) { [b, c] = [c, b]; nx = -nx; ny = -ny; nz = -nz; }
          const l = Math.hypot(nx, ny, nz) || 1;
          for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); nor.push(nx / l, ny / l, nz / l); }
        };
        for (let k = 0; k < 6; k++) {
          const a0 = k * Math.PI / 3, a1 = (k + 1) * Math.PI / 3, am = (a0 + a1) / 2;
          const p0 = [Math.cos(a0), -0.1, Math.sin(a0)], p1 = [Math.cos(a1), -0.1, Math.sin(a1)], q0 = [Math.cos(a0), 0.75, Math.sin(a0)], q1 = [Math.cos(a1), 0.75, Math.sin(a1)];
          const out = [Math.cos(am), 0, Math.sin(am)];
          tri(p0, p1, q1, out); tri(p0, q1, q0, out); tri(q0, q1, [0, 1, 0], [Math.cos(am), 0.9, Math.sin(am)]);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        return g;
      })();
      ctx.track(pg);
      const nC = nivel === 'alta' ? 160 : nivel === 'media' ? 90 : 30;
      const cMat = ctx.track(new THREE.ShaderMaterial({
        uniforms: { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uA: { value: C(P.c1) }, uB: { value: C(P.crys) } },
        vertexShader: /* glsl */`
varying vec3 vN;varying vec3 vWP;varying float vY;
void main(){mat3 m=mat3(instanceMatrix);vec3 nn=normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));vN=normalize(mat3(modelMatrix)*(m*nn));
vec4 w=modelMatrix*instanceMatrix*vec4(position,1.0);vWP=w.xyz;vY=position.y;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uA;uniform vec3 uB;varying vec3 vN;varying vec3 vWP;varying float vY;
void main(){vec3 N=normalize(vN);vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-vWP);
float y=clamp(vY,0.0,1.0);vec3 c=mix(uA*0.5,uB,y)*(0.25+0.9*max(dot(N,L),0.0))*uLightColor;
c+=uB*(0.25+0.9*y*y)*(0.8+0.2*sin(uTime*0.7+vWP.x*20.0));
c+=uLightColor*pow(max(dot(reflect(-L,N),V),0.0),60.0)*1.5;
c+=uB*pow(max(1.0-max(dot(N,V),0.0),0.0),3.0)*0.5;
gl_FragColor=vec4(c,1.0);
#include <colorspace_fragment>
}`,
      }));
      crystals = new THREE.InstancedMesh(pg, cMat, nC);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qt = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3();
      const cl = Array.from({ length: 7 }, () => new THREE.Vector3(...rng.dir()));
      for (let i = 0; i < nC; i++) {
        const c = cl[i % cl.length];
        const d = c.clone().add(new THREE.Vector3(...rng.dir()).multiplyScalar(0.45)).normalize();
        const ax = d.clone().add(new THREE.Vector3(...rng.dir()).multiplyScalar(0.35)).normalize();
        const len = v.coreR * rng.range(0.15, 0.7) * (0.4 + Math.pow(rng(), 2));
        q.setFromUnitVectors(Y, ax); qt.setFromAxisAngle(Y, rng() * 3); q.multiply(qt);
        m4.compose(d.multiplyScalar(v.coreR * 0.97), q, s.set(len * 0.14, len, len * 0.14));
        crystals.setMatrixAt(i, m4);
      }
      crystals.instanceMatrix.needsUpdate = true;
      crystals.name = 'cristales-nucleo';
      crystals.frustumCulled = false;
      ctx.track(crystals);
      root.add(crystals);
    }

    // ---------- cables de luz entre fragmentos ----------
    let cables = null, cableList = [];
    const wantCables = (mode === 2 && v.civ >= 1) || v.civ >= 3;
    if (wantCables) {
      const perPair = mode === 2 ? Math.min(4, 1 + Math.floor(v.civ / 2)) : 1;
      for (const [key, list] of anchorsByPair) {
        const [a, b] = key.split('|').map(Number);
        const A = byFi.get(a), B = byFi.get(b);
        if (!A || !B || !list.length) continue;
        for (let k = 0; k < perPair && k < list.length; k++) {
          const m = list[Math.floor(rng() * list.length)];
          const o = new THREE.Vector3(m[0], m[1], m[2]).normalize().multiplyScalar(rng.range(rIn + 0.05, 0.98));
          cableList.push({ A, B, la: o.clone().sub(A.cpos), lb: o.clone().sub(B.cpos), ph: rng() });
        }
      }
      const maxC = nivel === 'baja' ? 30 : 90;
      cableList = cableList.slice(0, maxC);
      if (cableList.length) {
        const cg = ctx.track(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true));
        const ph = new Float32Array(cableList.length);
        cableList.forEach((c, i) => { ph[i] = c.ph; });
        cg.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1));
        const cm = ctx.track(new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          uniforms: { uTime: ctx.uTime, uColor: { value: C(v.civColor) }, uI: { value: v.civ <= 1 ? 0.25 : 0.6 + 0.12 * v.civ } },
          vertexShader: /* glsl */`
attribute float aPh;varying float vY;varying float vPh;
void main(){vY=position.y+0.5;vPh=aPh;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.0);}`,
          fragmentShader: /* glsl */`
uniform float uTime;uniform vec3 uColor;uniform float uI;varying float vY;varying float vPh;
void main(){float pk=pow(0.5+0.5*sin((vY*3.0-uTime*0.35+vPh*6.28)*6.2832),8.0);
float a=(0.45+1.4*pk)*uI*smoothstep(0.0,0.06,vY)*smoothstep(1.0,0.94,vY);
gl_FragColor=vec4(uColor*a,1.0);
#include <colorspace_fragment>
}`,
        }));
        cables = new THREE.InstancedMesh(cg, cm, cableList.length);
        cables.name = 'cables-de-luz';
        cables.frustumCulled = false;
        cables.renderOrder = 4;
        ctx.track(cables);
        root.add(cables);
      }
    }

    // anillo de contención alrededor del núcleo (reconstrucción avanzada)
    let contain = null;
    if (mode === 2 && v.civ >= 3) {
      const tg = ctx.track(new THREE.TorusGeometry(v.coreR * 1.45, 0.012, 6, 96));
      const tm = ctx.track(new THREE.ShaderMaterial({
        uniforms: { uTime: ctx.uTime, uColor: { value: C(v.civColor) } },
        vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader: 'uniform float uTime;uniform vec3 uColor;varying vec2 vUv;void main(){float k=step(0.5,fract(vUv.x*48.0-uTime*0.2));gl_FragColor=vec4(uColor*(0.5+0.9*k),1.0);\n#include <colorspace_fragment>\n}',
      }));
      contain = new THREE.Mesh(tg, tm);
      contain.rotation.x = Math.PI / 2 + rng.range(-0.4, 0.4);
      contain.name = 'anillo-contencion';
      root.add(contain);
    }

    // ---------- animación ----------
    const tq = new THREE.Quaternion(), m4c = new THREE.Matrix4(), va = new THREE.Vector3(), vb = new THREE.Vector3(), vm = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), qc = new THREE.Quaternion(), sc = new THREE.Vector3();
    function update(dt, t) {
      for (const F of frags) {
        F.mesh.position.copy(F.basePos).addScaledVector(F.dir, F.amp * Math.sin(t * F.w + F.ph));
        F.mesh.quaternion.copy(F.baseQ).multiply(tq.setFromAxisAngle(F.axis, F.rotAmp * Math.sin(t * F.w * 0.7 + F.ph2)));
      }
      core.rotation.y += dt * 0.03;
      if (crystals) crystals.rotation.copy(core.rotation);
      beltG.rotation.y += dt * 0.012;
      gaps.rotation.y -= dt * 0.006;
      if (contain) contain.rotation.z += dt * 0.05;
      if (cables) {
        cableList.forEach((c, i) => {
          va.copy(c.la).applyQuaternion(c.A.mesh.quaternion).add(c.A.mesh.position);
          vb.copy(c.lb).applyQuaternion(c.B.mesh.quaternion).add(c.B.mesh.position);
          vm.copy(va).add(vb).multiplyScalar(0.5);
          const len = va.distanceTo(vb);
          qc.setFromUnitVectors(Y, vb.sub(va).normalize());
          m4c.compose(vm, qc, sc.set(0.005, Math.max(len, 1e-4), 0.005));
          cables.setMatrixAt(i, m4c);
        });
        cables.instanceMatrix.needsUpdate = true;
      }
      core.updateWorldMatrix(true, false);
      core.getWorldPosition(uCenter.value);
      core.getWorldScale(sc); uScale.value = sc.x;
    }
    update(0, 0);

    return { root, fixed, mesh: biggest ? biggest.mesh : core, update };
  },
};
