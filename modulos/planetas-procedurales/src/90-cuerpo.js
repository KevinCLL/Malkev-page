/* ================================================================== */
/*  Cuerpos: del aspecto (datos) a mallas, mapas y efectos              */
/* ================================================================== */

const CALIDAD = {
  alta:  { seg: 160, tope: 1024, pasos: 11, detalle: true,  sombras: true,  viento: true,  parti: 1 },
  media: { seg: 96,  tope: 512,  pasos: 8,  detalle: false, sombras: true,  viento: true,  parti: 0.55 },
  baja:  { seg: 48,  tope: 256,  pasos: 5,  detalle: false, sombras: false, viento: false, parti: 0.25 },
};
const U = (value) => ({ value });
const C3 = (c) => (Array.isArray(c) ? new THREE.Color().setRGB(c[0], c[1], c[2]) : new THREE.Color(c ?? 0xffffff));
const V3 = (a) => new THREE.Vector3(a?.[0] ?? 0, a?.[1] ?? 0, a?.[2] ?? 0);
const V4 = (a) => new THREE.Vector4(a?.[0] ?? 0, a?.[1] ?? 0, a?.[2] ?? 0, a?.[3] ?? 0);
const lista4 = (arr, n) => Array.from({ length: n }, (_, i) => V4(arr?.[i] ?? [0, 1, 0, 0]));
const listaC = (arr, n) => Array.from({ length: n }, (_, i) => C3(arr?.[i] ?? arr?.[arr.length - 1] ?? 0x888888));

// Lo que puede llevar un planeta de los que se pisan. El orden es el bit que ocupa cada cosa en uHay.
const INGREDIENTES = ['CONT', 'PLAC', 'MONT', 'EROS', 'VOL', 'CAN', 'TERR', 'DUN', 'POL', 'LIN', 'CRAT', 'MARES', 'JOV', 'CUENCA', 'FAC', 'CIUDAD', 'IRREG', 'MAR', 'LAVA'];
// Con un programa por cada combinación, cuarenta planetas pedían cien, y en Windows cada uno tarda en compilar y da su tirón al
// estrenarse. Una familia es un solo programa que sabe hacer todo lo suyo. Cada planeta usa la primera que tenga lo que él lleva; si no
// hay ninguna, sale uno a su medida. Meterlo todo en una no compensa: compilarla cuesta más que compilar cinco.
const FAMILIAS_RELIEVE = [
  ['CRAT', 'MARES', 'JOV', 'LIN', 'CUENCA', 'IRREG'],
  ['CONT', 'PLAC', 'MONT', 'EROS', 'CUENCA', 'IRREG'],
  ['FAC', 'IRREG'],
  ['CIUDAD', 'IRREG'],
  ['VOL', 'MONT', 'EROS', 'CUENCA', 'IRREG'],
  ['DUN', 'MONT', 'EROS', 'CUENCA', 'IRREG'],
  ['CAN', 'TERR', 'MONT', 'EROS', 'LIN', 'CUENCA', 'IRREG'],
  ['CRAT', 'CAN', 'TERR', 'EROS', 'CUENCA', 'IRREG'],
  ['POL', 'CRAT', 'MONT', 'CAN', 'CUENCA', 'IRREG'],
  ['CRAT', 'PLAC', 'MONT', 'EROS', 'CUENCA', 'IRREG'],
  ['VOL', 'CAN', 'CRAT', 'DUN', 'CUENCA', 'IRREG'],
];
const FAMILIAS_ROCA = [
  ['TERR', 'MARES', 'JOV', 'LIN', 'CUENCA', 'MAR'],
  ['LAVA', 'VOL', 'CUENCA'],
];
// Ruidos sueltos de cada sombreador (los RUIDO(R_…) de 72-glsl-relieve.js y 73-glsl-color.js): cuántos son y qué ingredientes los piden.
const RUIDOS_RELIEVE = {
  BASE: [1], CONT: [1, 'CONT'], PLAC: [2, 'PLAC'], MONT: [1, 'MONT'], CRESTA: [1, 'MONT'], VOL: [1, 'VOL'], CAN: [8, 'CAN'], TERR: [2, 'TERR'], DUN: [2, 'DUN'], POL: [2, 'POL'], LIN: [1, 'LIN'],
  CRAT: [2, 'CRAT'], MARES: [1, 'MARES'], JOV: [1, 'JOV'], CUENCA: [1, 'CUENCA'], FAC: [1, 'FAC'], CIUDAD: [1, 'CIUDAD'], IRREG: [2, 'IRREG'], CONO: [8, 'VOL'],
};
const RUIDOS_ROCA = { TERR: [1, 'TERR'], MARES: [1, 'MARES'], RAYOS: [1, 'JOV', 'CUENCA'], LAVA: [6, 'LAVA'], RAYO: [6, 'JOV'], RAYOC: [1, 'CUENCA'], COLADA: [8, 'VOL'] };

/**
 * Elige el programa de un planeta que lleva los ingredientes `usa`: sus defines, y los uniforms que le dicen qué tiene que hacer.
 * Los ruidos se numeran seguidos a partir de `n`, que son los que el sombreador pide siempre.
 */
function programaDe(usa, familias, tabla, n, volcanes, crateres) {
  const F = familias.find((f) => usa.every((k) => f.includes(k))) ?? usa;
  const D = {}, vueltas = Array.from({ length: n }, (_, i) => i);
  const filas = { CONO: volcanes, COLADA: volcanes, RAYO: crateres }; // uno por volcán o por cráter: solo se da el número del primero
  for (const k of F) D['I_' + k] = INGREDIENTES.indexOf(k);
  for (const k in tabla) {
    const [num, ...de] = tabla[k], fila = k in filas;
    if (de.length && !de.some((i) => F.includes(i))) continue;
    const pide = de.length && !de.some((i) => usa.includes(i)) ? 0 : fila ? filas[k] : num;
    for (let i = 0; i < num; i++, n++) {
      if (!fila) D['R_' + k + (num > 1 ? i + 1 : '')] = n; else if (!i) D['R_' + k] = n;
      if (i < pide) vueltas.push(n);
    }
  }
  D.N_RUIDOS = n;
  return {
    defines: D,
    params: {
      uHay: usa.reduce((b, k) => b | (1 << INGREDIENTES.indexOf(k)), 0), uCuantos: [volcanes, crateres],
      uPide: vueltas.length, uVueltas: [...vueltas, ...Array(n - vueltas.length).fill(0)],
    },
  };
}

/** Traduce el aspecto de un planeta a los pases del horno. */
function recetaDe(v) {
  const uSem = V3(v.seedOffset);
  let R;
  if (v.gasP) {
    const G = v.gasP;
    R = {
      oceano: 0,
      gas: {
        frag: GAS_FRAG, defines: {},
        params: {
          uSem, uBan: V4(G.ban), uHexa: V4(G.hexa), uGas: listaC(G.pal, 6), uTur: V4(G.tur), uGa2: V4(G.ga2),
          uVort: lista4(G.vort.map((k) => [...k.dir, k.r]), 8), uVortN: Math.min(8, G.vort.length), uVortC: lista4(G.vort.map((k) => { const c = C3(k.color); return [c.r, c.g, c.b, k.giro ?? 1]; }), 8),
          uPolo: (() => { const c = C3(G.polo.color); return new THREE.Vector4(c.r, c.g, c.b, G.polo.int); })(),
        },
      },
    };
  } else {
    const r = v.relieve, s = v.suelo;
    const volcanes = Math.min(8, r.vol?.v.length ?? 0), crateres = Math.min(6, r.jov?.length ?? 0);
    const usa = INGREDIENTES.filter((k) => ({
      VOL: volcanes, JOV: crateres, MARES: !!(r.crat && r.mares), CIUDAD: s.cuerpo === 'ciudad', MAR: v.oceano > 0, LAVA: s.lava,
    }[k] ?? r[k.toLowerCase()]));
    const relieve = programaDe(usa.filter((k) => k !== 'MAR' && k !== 'LAVA'), FAMILIAS_RELIEVE, RUIDOS_RELIEVE, 1, volcanes, crateres);
    // En el color solo cuentan los ingredientes en la roca, y sus volcanes, si echan lava
    const color = s.cuerpo === 'roca' ? programaDe(usa.filter((k) => (k === 'VOL' ? s.lava : FAMILIAS_ROCA.flat().includes(k))), FAMILIAS_ROCA, RUIDOS_ROCA, 7, s.lava ? volcanes : 0, crateres)
      : s.cuerpo === 'mineral' ? { defines: { PATRON: s.patron }, params: { uVolN: volcanes } } : { defines: {}, params: {} };
    const comunes = {
      uSem, uBase: V4(r.base), uPlac: V4(r.plac), uCuenca: V4(r.cuenca), uMares: V4(r.mares), uFac: V4(r.fac), uPol: V4(r.pol), uUrb: V4(s.urb),
      uVol: lista4(r.vol?.v, 8), uJov: lista4(r.jov, 6),
    };
    const { uFac, uPol, uUrb, uPlac, uCuenca, uMares, uVol, uJov, uBase } = comunes;
    R = {
      oceano: v.oceano || 0,
      relieve: {
        frag: RELIEVE_FRAG.replace('CIUDAD_AQUI', ALTURA_CIUDAD), variante: '', defines: relieve.defines,
        params: {
          ...relieve.params, uSem, uBase, uPlac, uCuenca, uMares, uFac, uPol, uUrb, uVol, uJov,
          uCont: V4(r.cont), uMont: V4(r.mont), uEros: V4(r.eros), uCrat: V4(r.crat), uCan: V4(r.can), uCanG: V4(r.canG?.c), uCanE: V4(r.canG?.e ?? [0, 1, 0, 0.1]),
          uTerr: V4(r.terr), uDun: V4(r.dun), uViento: V3(r.viento ?? [1, 0, 0]), uLin: V4(r.lin), uVolA: r.vol?.a ?? 0, uIrreg: V4(r.irreg),
        },
      },
      color: {
        frag: COLOR_FRAG({ roca: COLOR_ROCA, clima: COLOR_CLIMA, mineral: COLOR_MINERAL, ciudad: COLOR_CIUDAD }[s.cuerpo]), variante: s.cuerpo, defines: color.defines,
        params: {
          ...color.params, uSem, uBase, uPlac, uCuenca, uMares, uFac, uPol, uUrb, uVol, uJov, uRelieve: null, uNiv: new THREE.Vector4(-0.5, 0, 0.5, -9),
          uPal: listaC(s.pal, 6), uTono: V4(s.tono), uTono2: V4(s.tono2), uAgua: listaC(s.agua, 3), uAguaP: V4(s.aguaP), uBio: listaC(s.bio, 9), uClima: V4(s.clima),
          uOjo: V4(s.ojo ?? [1, 0, 0, 0]), uHielo: V4(s.hielo), uHieloCol: C3(s.hieloCol ?? 0xeef4ff), uJovR: s.jovR ?? 0, uLava: V4(s.lava),
          uMatA: C3(s.mat?.[0]), uMatB: C3(s.mat?.[1]), uMatC: C3(s.mat?.[2]), uMatP: V4(s.matP),
        },
      },
    };
  }
  if (v.nubes) {
    const N = v.nubes;
    R.nubes = {
      frag: NUBES_FRAG, defines: {},
      params: {
        uSem: V3(v.seedOffset).multiplyScalar(0.7).addScalar(11.3), uNub: V4([N.cob, N.esc, N.turb, N.borde]), uNub2: V4([N.lat, N.cel, N.cir, N.velo]), uCic: lista4(N.cic, 6), uCicN: Math.min(6, N.cic?.length ?? 0),
        uPol2: V4(N.polvo ? [...N.polvo.dir, N.polvo.r] : [0, 1, 0, 1]), uPolI: new THREE.Vector2(N.polvo?.int ?? 0, N.polvo?.global ?? 0),
      },
    };
  }
  return R;
}

/* ---------- Relámpagos ---------- */
// Cada célula de tormenta suelta descargas de 1 a 5 golpes muy seguidos que iluminan la nube por dentro.
class Tormentas {
  constructor(semilla, P) {
    this.P = P;
    this.rng = makeRng(semilla, 'rayos');
    this.u = {
      uRayo: U(Array.from({ length: 6 }, () => new THREE.Vector4(0, 1, 0, 0))),
      uRayoR: U(Array.from({ length: 6 }, () => new THREE.Vector2(0.05, 0))),
      uRayoCol: U(C3(P.color)),
    };
    this.act = new Array(6).fill(null);
    this.espera = this.rng.range(0.1, 0.8);
    this.celda = 0;
  }
  nueva() {
    const i = this.act.indexOf(null);
    if (i < 0) return;
    const { rng, P } = this;
    if (rng.chance(0.4)) this.celda = rng.int(0, P.celdas.length - 1);
    const c = P.celdas[this.celda];
    const d = new THREE.Vector3(c[0] + rng.range(-1, 1) * c[3], c[1] + rng.range(-1, 1) * c[3], c[2] + rng.range(-1, 1) * c[3]).normalize();
    const golpes = [];
    let t = 0;
    const n = rng.weighted([[1, 4], [2, 4], [3, 3], [4, 1.5], [5, 0.7]]);
    const fuerza = rng.range(0.35, 1) * P.int;
    for (let k = 0; k < n; k++) {
      golpes.push({ t, a: fuerza * (k ? rng.range(0.35, 0.95) : 1), cae: rng.range(0.055, 0.17) });
      t += rng.range(0.045, 0.13);
    }
    this.u.uRayo.value[i].set(d.x, d.y, d.z, 0);
    this.u.uRayoR.value[i].set(rng.range(0.028, 0.080) * (P.escala ?? 1), 0);
    this.act[i] = { t: 0, golpes, fin: t + 0.9 };
  }
  update(dt) {
    this.espera -= dt;
    if (this.espera <= 0) {
      this.nueva();
      // ráfagas: a veces una descarga llama a otra cerca
      this.espera = this.rng.chance(0.3) ? this.rng.range(0.12, 0.5) : -Math.log(1 - this.rng() * 0.97) * this.P.ritmo + 0.3;
    }
    for (let i = 0; i < 6; i++) {
      const e = this.act[i];
      if (!e) continue;
      e.t += dt;
      let I = 0;
      for (const g of e.golpes) { const s = e.t - g.t; if (s > 0) I += g.a * Math.min(1, s / 0.014) * Math.exp(-s / g.cae); }
      if (e.t > e.fin) { this.act[i] = null; I = 0; }
      this.u.uRayo.value[i].w = I;
    }
  }
}

/* ---------- Anillos ---------- */
function texturaAnillo(R) {
  const N = 1024, px = new Uint8Array(N * 4);
  const rng = makeRng(R.g.join(','), 'anillo');
  const tabla = Array.from({ length: 512 }, () => rng());
  const vn = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return tabla[i & 511] * (1 - u) + tabla[(i + 1) & 511] * u; };
  const a = C3(R.colorA), b = C3(R.colorB), c = new THREE.Color();
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const huecos = R.huecos ?? [];
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N;
    let d;
    if (R.estilo === 'hilos') {
      // anillos finos y separados
      d = 0.02;
      for (const h of R.hilos) d += h[2] * Math.exp(-(((t - h[0]) / h[1]) ** 2));
    } else {
      const base = vn(t * R.freq * 0.35 + 3) * 0.55 + vn(t * R.freq + 40) * 0.3 + vn(t * R.freq * 3.7 + 90) * 0.18 + vn(t * R.freq * 11 + 200) * 0.10;
      d = ss(0.18, 0.95, base) * 1.25;
      if (R.estilo === 'saturno') {
        // interior tenue, banda central densa, división ancha y banda exterior
        const g1 = R.g[2] * 0.08 + 0.24, g2 = R.g[3] * 0.06 + 0.66;
        d *= t < g1 ? 0.16 + 0.35 * (t / g1) ** 3 : t < g2 ? 1.25 : t < g2 + 0.055 ? 0.05 : 0.72;
        if (Math.abs(t - (g2 + 0.22)) < 0.006) d *= 0.05;
      } else if (R.estilo === 'polvo') d = d * 0.35 + 0.4 * Math.sin(Math.PI * t);
    }
    for (const h of huecos) d *= 1 - 0.95 * Math.exp(-(((t - h[0]) / h[1]) ** 2));
    d *= ss(0, 0.05, t) * ss(1, 0.93, t);
    c.copy(b).lerp(a, ss(0.15, 0.85, vn(t * R.freq * 0.22 + R.g[5] * 30) * 0.7 + 0.3 * vn(t * R.freq * 2.3 + 7)));
    const k = 0.8 + 0.4 * vn(t * R.freq * 5 + 300);
    px[i * 4] = 255 * Math.sqrt(Math.min(1, c.r * k)); px[i * 4 + 1] = 255 * Math.sqrt(Math.min(1, c.g * k)); px[i * 4 + 2] = 255 * Math.sqrt(Math.min(1, c.b * k));
    px[i * 4 + 3] = 255 * Math.min(1, Math.max(0, d));
  }
  const T = new THREE.DataTexture(px, N, 1, THREE.RGBAFormat);
  T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.generateMipmaps = true; T.wrapS = T.wrapT = THREE.ClampToEdgeWrapping;
  T.colorSpace = THREE.NoColorSpace; T.needsUpdate = true;
  return T;
}

function puntosPx(puntos, mat) {
  const t2 = new THREE.Vector2();
  puntos.onBeforeRender = (renderer, escena, camara) => {
    const rt = renderer.getRenderTarget();
    const h = camara.viewport?.w || (rt ? rt.height : renderer.getDrawingBufferSize(t2).y);
    mat.uniforms.uPx.value = h * camara.projectionMatrix.elements[5] * 0.5;
  };
  puntos.frustumCulled = false;
}

const PREMUL = { transparent: true, depthWrite: false, blending: THREE.NormalBlending, premultipliedAlpha: true };
// Suma luz sin tocar la opacidad del lienzo, que puede ser transparente
const SUMA = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

/* ---------- Un cuerpo completo ---------- */
/**
 * Planeta, compañero o luna: superficie horneada, nubes, atmósfera, anillos, auroras, penachos y rayos.
 * `com` son los uniforms compartidos por todo el sistema (luz, tiempo, ocultadores).
 */
class Cuerpo {
  constructor(v, com, q, { nombre = 'superficie', semilla = 'x', radio = 1, luna = false } = {}) {
    this.v = v; this.com = com; this.q = q; this.radio = radio;
    this.cosas = [];
    const guarda = (o) => { this.cosas.push(o); return o; };
    this.guarda = guarda;
    const gas = !!v.gasP;
    const marco = (this.frame = new THREE.Group());
    marco.rotation.z = v.tilt ?? 0;

    const seg = luna ? Math.max(32, q.seg >> 1) : q.seg;
    const A = v.atm;
    const cm = C3(v.colorMedio ?? 0x777777);
    const defs = {};
    this.uListo = U(0);
    if (v.anillos?.length) defs.ANILLOS = v.anillos.length;
    const uAn = v.anillos?.length ? {
      uAnT: U(v.anillos.map((R) => guarda(texturaAnillo(R)))), uAnC: U(new THREE.Vector3()), uAnN: U(v.anillos.map(() => new THREE.Vector3(0, 1, 0))),
      uAnR: U(v.anillos.map((R) => new THREE.Vector3(R.inner, R.outer, R.opacity))),
    } : {};
    this.uAn = uAn;
    this.rayos = v.rayos && !luna ? new Tormentas(semilla, v.rayos) : null;
    const uAire = U(new THREE.Vector4(A.ocasoF ?? Math.min(0.06, A.fuerza * 0.045), A.fuerza > 0.02 ? Math.min(0.08, 0.015 + (A.H ?? 0.007) * 3) : 0, A.ambiente ?? A.fuerza * 0.05, v.brilloAgua ?? 1));
    const uOcaso = U(extincion(A.ocaso)), uCielo = U(C3(A.color));
    const uCompa = (this.uCompa = U(new THREE.Vector4(1, 0, 0, 0))), uCompaCol = (this.uCompaCol = U(new THREE.Color(1, 1, 1)));
    const comunes = { ...com, uExpo: U(v.expo ?? 1.25), uListo: this.uListo, uRadG: U(radio), ...uAn, uAire, uOcaso, uCielo, uCompa, uCompaCol };

    // Superficie
    const geo = guarda(esfera(radio, seg, Math.max(12, Math.round(seg / 2))));
    let mat;
    if (gas) {
      const G = v.gasP;
      if (q.viento && !luna) defs.VIENTO = 1;
      if (G.termico) defs.TERMICO = 1;
      if (this.rayos && !v.nubes) defs.RAYOS = 1;
      mat = new THREE.ShaderMaterial({
        vertexShader: PANT_VERT, fragmentShader: GAS_PANT_FRAG, defines: { ...defs },
        uniforms: {
          ...comunes, uColor: U(null), uColMedio: U(cm), uBan: U(V4(G.ban)), uHexa: U(V4(G.hexa)), uEmis: U(C3(G.termico?.color ?? 0)), uEmis2: U(caliente(G.termico?.color ?? 0)), uEmisP: U(new THREE.Vector2(G.termico?.int ?? 0, G.termico?.blanco ?? 0)),
          uGiro: U(new THREE.Vector4(G.viento ?? 0.05, 0.016, G.relieve ?? 1, 0)), uVort: U(lista4(G.vort.map((k) => [...k.dir, k.r]), 8)), uVortN: U(Math.min(8, G.vort.length)),
          ...(defs.RAYOS ? this.rayos.u : {}),
        },
      });
    } else {
      const s = v.suelo, M = v.metal;
      if (v.oceano > 0) defs.HAY_MAR = 1;
      if (s.lava || v.emisor) defs.LAVA = 1;
      if (s.cuerpo === 'mineral') defs.MINERAL = 1;
      if (s.cuerpo === 'ciudad') defs.CIUDAD = 1;
      if (v.nubes) defs.NUBES = 1;
      if (q.detalle && !luna) defs.DETALLE = 1;
      if (q.sombras) defs.SOMBRAS = 1;
      if (v.forma) defs.FORMA = 1;
      if (defs.LAVA && s.cuerpo === 'mineral') delete defs.MINERAL;
      mat = new THREE.ShaderMaterial({
        vertexShader: PANT_VERT, fragmentShader: SUPERFICIE_FRAG, defines: { ...defs },
        uniforms: {
          ...comunes, uRelieve: U(null), uColor: U(null), uNubes: U(null), uColMedio: U(cm),
          uRel: U(new THREE.Vector4(v.bump, -9, 64, 0)), uNiveles: U(new THREE.Vector4(-1, 0, 1, -9)), uForma: U(new THREE.Vector4(v.forma ?? 0, 0, 2, 0)),
          uEmis: U(C3(v.emisor?.color ?? 0xff5a14)), uEmis2: U(caliente(v.emisor?.color ?? 0xff5a14)), uEmisP: U(new THREE.Vector2(v.emisor?.int ?? 1.6, v.emisor?.blanco ?? 1.2)),
          uCiuB: U(C3(v.ciudadB ?? 0xcfe0ff)), uMetal: U(V4(M?.a)), uMetal2: U(V4(M?.b)),
          uCloudRel: U(0), uNubS: U(new THREE.Vector2(v.nubes ? (v.nubes.sombra ?? 0.62) : 0, v.nubes?.alt ?? 0.01)),
          // Nombres de la v2, que leen otros módulos
          uType: U(v.type), uSeedOffset: U(V3(v.seedOffset)), uFreq: U(v.freq), uWarp: U(v.warp), uOctaves: U(v.octaves), uSea: U(v.sea),
          uCity: U(s.cuerpo === 'ciudad' ? 1 : 0), uCityThr: U(0.6), uCityColor: U(C3(v.ciudadA ?? 0xffc98a)),
        },
      });
    }
    if (gas) Object.assign(mat.uniforms, { uType: U(6), uSeedOffset: U(V3(v.seedOffset)), uFreq: U(v.freq), uWarp: U(v.warp), uOctaves: U(v.octaves), uSea: U(-1), uCity: U(0), uCityThr: U(0.6), uCityColor: U(C3(0xffc477)) });
    this.mat = guarda(mat);
    const malla = (this.mesh = new THREE.Mesh(geo, mat));
    malla.name = nombre;
    malla.rotation.y = v.rot0 ?? 0;
    if (v.achatado) malla.scale.y = 1 - v.achatado;
    marco.add(malla);

    // Nubes
    if (v.nubes && !luna) {
      const N = v.nubes, dn = {};
      if (defs.ANILLOS) dn.ANILLOS = defs.ANILLOS;
      if (q.viento) dn.VIENTO = 1;
      if (this.rayos) dn.RAYOS = 1;
      const mn = guarda(new THREE.ShaderMaterial({
        vertexShader: PANT_VERT, fragmentShader: NUBES_PANT_FRAG, defines: dn, ...PREMUL,
        uniforms: {
          ...comunes, uRadG: U(1 + (N.alt ?? 0.01)), uNubes: U(null), uNubA: U(C3(N.color)), uNubB: U(C3(N.color2 ?? N.color)), uPolvo: U(C3(N.polvo?.color ?? 0xc89a6a)),
          uNubP: U(new THREE.Vector4(N.opac ?? 0.95, N.relieve ?? 1.4, N.viento ?? 0.016, N.opacCir ?? 0.8)), ...(this.rayos ? this.rayos.u : {}),
        },
      }));
      this.nubes = new THREE.Mesh(guarda(esfera(1 + (N.alt ?? 0.01), seg, Math.round(seg / 2))), mn);
      this.nubes.name = 'nubes'; this.nubes.renderOrder = 1; this.nubes.rotation.y = malla.rotation.y;
      if (v.achatado) this.nubes.scale.y = 1 - v.achatado;
      marco.add(this.nubes);
    }

    // Atmósfera
    if (A.fuerza > 0.015 && !v.forma && !(luna && A.fuerza < 0.12)) {
      const H = A.H ?? 0.007, Ra = 1 + Math.min(0.30, H * 6.5 + (A.capas?.length ? Math.max(...A.capas.map((c) => c.h + c.w * 2.5)) * 0.8 : 0));
      const f = A.fuerza, col = C3(A.color), mie = C3(A.mieColor ?? A.color);
      const ma = guarda(new THREE.ShaderMaterial({
        vertexShader: AIRE_VERT, fragmentShader: AIRE_FRAG, defines: { PASOS: luna ? 5 : q.pasos }, ...PREMUL,
        uniforms: {
          uLightDir: com.uLightDir, uLightColor: com.uLightColor, uExpo: U((v.expo ?? 1.25) ** 0.5 * 1.1),
          uDisp: U(new THREE.Vector3(col.r, col.g, col.b).multiplyScalar(f * 0.075)), uExt: U(extincion(A.ocaso).multiplyScalar(A.extF ?? 0.012 + 0.034 * f)), uExtV: U(new THREE.Vector3(col.r, col.g, col.b).addScalar(0.04).multiplyScalar(f * 0.092)),
          uAtm: U(new THREE.Vector4(1 / H, Ra, A.g ?? 0.72, A.opaca ?? 1)), uMie: U(new THREE.Vector3(mie.r, mie.g, mie.b).multiplyScalar(f * (A.mie ?? 0.10))),
          uCapa: U(lista4((A.capas ?? []).map((c) => [c.h, c.w, c.i, c.noche ? 1 : 0]), 4)), uCapaC: U(listaC((A.capas ?? []).map((c) => c.color), 4)), uCapaN: U(Math.min(4, A.capas?.length ?? 0)),
        },
      }));
      this.aire = new THREE.Mesh(guarda(esfera(Ra, Math.max(48, seg >> 1), Math.max(24, seg >> 2))), ma);
      this.aire.name = 'atmosfera'; this.aire.renderOrder = 3;
      this.aire.scale.setScalar(radio);
      if (v.achatado) this.aire.scale.y *= 1 - v.achatado;
      const cam = new THREE.Vector3();
      this.aire.onBeforeRender = (r, e, camara) => {
        // Con la cámara dentro de la atmósfera se dibuja la cara interior. Sin `needsUpdate`: three elige la cara al dibujar,
        // y pedírselo obligaría a compilar otro programa justo al entrar, con su tirón.
        cam.setFromMatrixPosition(camara.matrixWorld);
        this.aire.worldToLocal(cam);
        const dentro = cam.length() < Ra * 1.01;
        ma.side = dentro ? THREE.BackSide : THREE.FrontSide; ma.depthTest = !dentro;
      };
      marco.add(this.aire);
    }

    // Anillos (mitad de atrás antes que la atmósfera, mitad de delante después)
    this.aros = (v.anillos ?? []).map((R, i) => {
      const geoA = guarda(new THREE.RingGeometry(R.inner, R.outer, 256, 1));
      const u = {
        uT: U(uAn.uAnT.value[i]), uR: U(new THREE.Vector3(R.inner, R.outer, R.opacity)), uC: uAn.uAnC, uRad: U(1), uN: U(uAn.uAnN.value[i]),
        uLightDir: com.uLightDir, uLightColor: com.uLightColor, uExpo: U(1.15), uTime: com.uTime, uArco: U(V4(R.arcos ? [...R.arcos, 1] : [0, 0, 0, 0])),
      };
      const g = new THREE.Group();
      g.name = i ? `anillos-${i + 1}` : 'anillos';
      g.rotation.set(-Math.PI / 2 + R.tilt, R.yaw || 0, 0, 'YXZ');
      for (const mitad of [-1, 1]) {
        const m = guarda(new THREE.ShaderMaterial({ vertexShader: ANILLO_VERT, fragmentShader: ANILLO_FRAG, side: THREE.DoubleSide, ...PREMUL, uniforms: { ...u, uMitad: U(mitad) } }));
        const me = new THREE.Mesh(geoA, m);
        me.name = 'anillo'; me.renderOrder = mitad < 0 ? 2 : 4;
        g.add(me);
      }
      marco.add(g);
      return { g, R, u };
    });

    // Auroras
    if (v.auroras && !luna) for (const a of v.auroras) malla.add(this.aurora(a));
    // Penachos
    if (v.penachos?.length) malla.add(this.penachos(v.penachos, v.penachoCol));
    // Tráfico orbital
    if (v.trafico && !luna) marco.add(this.trafico(v.trafico, semilla));

    // Mapas
    this.mapas = new Mapas(recetaDe(v), { tope: Math.min(q.tope, luna ? 512 : 4096), alCambiar: (d, cara) => this.alCambiar(d, cara) });
    this.mapas.alNivel = (niv) => this.alNivel(niv);
    const t2 = new THREE.Vector2(), pc = new THREE.Vector3(), po = new THREE.Vector3();
    this.tCambio = -1;
    malla.onBeforeRender = (renderer, escena, camara) => {
      if (this.uListo.value < 1 && this.tCambio >= 0) this.uListo.value = Math.min(1, (reloj() - this.tCambio) / 450);
      const rt = renderer.getRenderTarget();
      const h = camara.viewport?.w || (rt ? rt.height : renderer.getDrawingBufferSize(t2).y);
      const e = malla.matrixWorld.elements, R = Math.hypot(e[0], e[1], e[2]) * radio;
      const d = Math.max(pc.setFromMatrixPosition(camara.matrixWorld).distanceTo(po.setFromMatrixPosition(malla.matrixWorld)) - R, R * 0.02);
      const px = camara.isOrthographicCamera ? R * camara.zoom * h / Math.max(1e-6, camara.top - camara.bottom) : (R / d) * camara.projectionMatrix.elements[5] * h * 0.5;
      const cara = Math.max(64, Math.min(2048, 2 ** Math.ceil(Math.log2(Math.max(16, px * 1.35)))));
      this.mapas.pide(renderer, cara);
    };
    this.tq = new THREE.Quaternion(); this.tv = new THREE.Vector3();
  }

  alCambiar(d, cara) {
    const u = this.mat.uniforms;
    u.uColor.value = d?.color.texture ?? null;
    if (u.uRelieve) { u.uRelieve.value = d?.relieve?.texture ?? null; u.uRel.value.z = cara / 2; }
    if (this.nubes) { this.nubes.material.uniforms.uNubes.value = d?.nubes?.texture ?? null; }
    if (u.uNubes) u.uNubes.value = d?.nubes?.texture ?? null;
    if (u.uForma) { u.uForma.value.z = Math.max(0, Math.log2(cara / 40)); u.uForma.value.w = d ? 1 : 0; }
    if (!d) { this.uListo.value = 0; this.tCambio = -1; } else if (this.tCambio < 0) this.tCambio = reloj();
  }

  alNivel(niv) {
    const u = this.mat.uniforms;
    if (!u.uRel) return;
    u.uRel.value.y = niv.w; u.uRel.value.w = niv.y;
    u.uNiveles.value.copy(niv);
    if (u.uForma) u.uForma.value.y = niv.y;
  }

  aurora(a) {
    // Casquete de aire sobre el polo; el sombreador recorre el rayo por dentro
    const q = this.q.parti, seg = q > 0.4 ? 64 : 40;
    const g = this.guarda(esfera(1 + a.alto, seg, seg >> 1, Math.min(Math.PI, a.colat + a.onda * 1.7 + 0.16 + Math.acos(1 / (1 + a.alto)))));
    const m = this.guarda(new THREE.ShaderMaterial({
      vertexShader: AURORA_VERT, fragmentShader: AURORA_FRAG, side: THREE.FrontSide, ...SUMA, defines: { PASOS: q > 0.9 ? 16 : q > 0.4 ? 11 : 7 },
      uniforms: { uLightDir: this.com.uLightDir, uTime: this.com.uTime, uAur: U(new THREE.Vector4(a.colat, a.onda, a.alto, a.sem)), uColA: U(C3(a.color)), uColB: U(C3(a.color2)), uInt: U(a.int) },
    }));
    const o = new THREE.Mesh(g, m); o.name = 'aurora'; o.renderOrder = 5;
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V3(a.eje).normalize());
    return o;
  }

  penachos(lista, color) {
    const n = lista.length, pos = [], dir = [], par = [], idx = [];
    lista.forEach((e, i) => {
      const pon = (x, y, tipo, ancho = e.ancho) => { pos.push(x, y, 0); dir.push(...e.dir, e.sem ?? i * 0.37); par.push(e.alto, ancho, tipo, (i * 0.618) % 1); };
      let k = pos.length / 3;
      for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) pon(x, y, e.tipo ? 2 : 0, e.tipo ? e.ancho * 0.5 : e.ancho);
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
      if (!e.tipo) return;
      // la cúpula del paraguas
      const VU = 40, AN = 12; k += 4;
      for (let a = 0; a <= AN; a++) for (let b = 0; b <= VU; b++) pon((b / VU) * Math.PI * 2, a / AN, 1);
      for (let a = 0; a < AN; a++) for (let b = 0; b < VU; b++) { const q = k + a * (VU + 1) + b; idx.push(q, q + 1, q + VU + 1, q + 1, q + VU + 2, q + VU + 1); }
    });
    const g = this.guarda(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 4)); g.setAttribute('aP', new THREE.Float32BufferAttribute(par, 4)); g.setIndex(idx);
    const m = this.guarda(new THREE.ShaderMaterial({
      vertexShader: PENACHO_VERT, fragmentShader: PENACHO_FRAG, side: THREE.DoubleSide, ...SUMA,
      uniforms: { uLightDir: this.com.uLightDir, uLightColor: this.com.uLightColor, uTime: this.com.uTime, uCol: U(C3(color ?? 0xdfeaff)), uInt: U(1) },
    }));
    const o = new THREE.Mesh(g, m); o.name = 'penachos'; o.frustumCulled = false; o.renderOrder = 5;
    o.scale.setScalar(this.radio); o.userData.n = n;
    return o;
  }

  trafico(T, semilla) {
    const n = Math.round(T.n * this.q.parti), rng = makeRng(semilla, 'trafico');
    const o4 = new Float32Array(n * 4), p4 = new Float32Array(n * 4);
    const rutas = Array.from({ length: T.rutas }, () => [randomDir(rng), 1.02 + rng() ** 2 * 0.16, rng.range(0.05, 0.16) * (rng.chance(0.5) ? 1 : -1)]);
    for (let i = 0; i < n; i++) {
      const [e, r, w] = rng.pick(rutas), j = 0.012;
      o4.set([e[0] + rng.range(-j, j), e[1] + rng.range(-j, j), e[2] + rng.range(-j, j), r + rng.range(-0.004, 0.004)], i * 4);
      p4.set([rng.range(0, Math.PI * 2), w * rng.range(0.92, 1.08), rng.range(0.0035, 0.008), rng() < 0.2 ? 1 : rng() * 0.35], i * 4);
    }
    const g = this.guarda(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aO', new THREE.BufferAttribute(o4, 4)); g.setAttribute('aP', new THREE.BufferAttribute(p4, 4));
    const m = this.guarda(new THREE.ShaderMaterial({ vertexShader: TRAFICO_VERT, fragmentShader: TRAFICO_FRAG, ...SUMA, uniforms: { uTime: this.com.uTime, uPx: U(500), uColA: U(C3(T.color ?? 0xffe2b0)), uColB: U(C3(T.color2 ?? 0x9fd4ff)) } }));
    const o = new THREE.Points(g, m); o.name = 'trafico-orbital'; o.renderOrder = 5; puntosPx(o, m);
    return o;
  }

  /** Prepara los mapas ya mismo (sincrono) o espera a que estén. */
  preparar(renderer, { cara = 512, sincrono = true } = {}) {
    if (sincrono) { this.mapas.ya(renderer, cara); if (this.tCambio >= 0) this.uListo.value = 1; return Promise.resolve(); }
    this.mapas.pide(renderer, cara);
    return new Promise((ok) => { const mira = () => (this.mapas.actual || this.muerto ? ok() : setTimeout(mira, 40)); mira(); });
  }

  update(dt) {
    const v = this.v;
    this.mesh.rotation.y += (v.spin || 0) * dt;
    if (this.nubes) {
      this.nubes.rotation.y += ((v.spin || 0) + (v.spin < 0 ? -1 : 1) * (v.nubes.deriva ?? 0.004)) * dt;
      this.mat.uniforms.uCloudRel.value = this.mesh.rotation.y - this.nubes.rotation.y;
    }
    this.rayos?.update(dt);
    if (this.aros.length) {
      this.frame.getWorldPosition(this.uAn.uAnC.value);
      const s = this.frame.getWorldScale(this.tv).x;
      this.aros.forEach((a, i) => {
        a.g.getWorldQuaternion(this.tq);
        this.uAn.uAnN.value[i].set(0, 0, 1).applyQuaternion(this.tq);
        this.uAn.uAnR.value[i].set(a.R.inner * s, a.R.outer * s, a.R.opacity);
        a.u.uRad.value = s;
      });
    }
  }

  dispose() {
    this.muerto = true;
    const H = this.mapas.horno;
    this.mapas.dispose();
    for (const c of this.cosas) if (H && c.isMaterial) H.jubila(c); else c.dispose?.();
    this.cosas.length = 0;
  }
}

const reloj = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Color de lo más caliente: amarillo para la lava normal, un tono claro del mismo color para la fantástica. */
function caliente(hex) {
  const c = C3(hex);
  return c.r > c.g * 1.5 && c.r > c.b * 6 ? new THREE.Color().setRGB(1, 0.50, 0.10) : c.lerp(new THREE.Color(1, 1, 1), 0.55);
}

/** Color del atardecer -> extinción por canal: lo que falta en ese color es lo que el aire se queda. */
function extincion(hex) {
  const c = C3(hex ?? 0xffb070);
  const m = Math.max(c.r, c.g, c.b, 0.01);
  const e = (x) => -Math.log(Math.min(0.985, Math.max(0.02, x / m)));
  return new THREE.Vector3(e(c.r), e(c.g), e(c.b));
}
