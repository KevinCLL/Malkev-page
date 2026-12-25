//# allFunctionsCalledOnLoad
// Sputnik · el gato astronauta de La Malkevnia (tripulación)
// Gato cuadrúpedo low-poly con traje lavanda, botas violeta, mochila de oxígeno con dos LED,
// collar metálico y casco de burbuja de cristal con antenita. Es el peluche que vive en la Kallax.
// Cumple modulos/tripulacion/CONTRATO.md:
//   const gato = crearGato({ calidad: 'alta' }); escena.add(gato.root);
//   gato.setEstado('andar'); …cada frame: gato.update(dt, { t, velocidad, hablando })
import * as THREE from 'three';

// ───────────────────────────── paleta de la nave
const LAVANDA = 0xb9a6ff, VIOLETA = 0x8f7bff, CREMA = 0xf4f0ea, ROSA = 0xff6ad5, MENTA = 0x6affc8;

// ───────────────────────────── utilidades (ninguna asigna memoria)
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mix = (a, b, t) => a + (b - a) * t;
const suave = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const tramo = (t, a, b) => suave((t - a) / (b - a));                         // 0→1 entre a y b
const pulso = (t, a, b, s) => tramo(t, a, a + s) * (1 - tramo(t, b - s, b));  // sube en a, vuelve a 0 en b
const azar = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let semilla = 11;

// ───────────────────────────── medidas (m). Mira a +Z; la izquierda del gato es +X
const BRAZO = .07, ANTEBRAZO = .115, MUNECA = .03;               // pata delantera; la muñeca va a 3 cm del suelo
const MUSLO = .075, ESPINILLA = .085, TARSO = .062, PIE = .016;    // pata trasera; centro del pie sobre el suelo
const HOMBRO = new THREE.Vector3(.05, -.022, .112), CADERA = new THREE.Vector3(.05, -.012, -.122);
const R_CASCO = .15, R_COLLAR = .074, ALTO_CASCO = .13, ALTO_CABEZA = .112;   // la burbuja apoya en el collar; la cabeza, algo más baja
const NP_PIE = .5, NP_ANTENA = .24;                                // cuello de pie · inclinación de la antena (vertical a medias de pie y sentado)
const BASE_COLA = [0, .035, -.168], COLA = .28, Z0 = -.05;                                       // largo de la cola · centra la huella

// ───────────────────────────── canales de la pose (Float32Array): se mezclan entre estados
// cuerpo: CY CZ altura y avance · CP CW CR cabeceo (+ morro abajo), guiñada, alabeo
// columna: PP PW pelvis · EP EW pecho · NP cuello (+ adelante)
// cabeza (respecto al suelo): HP cabeceo (+ abajo) · HW guiñada (+ izquierda) · HR ladeo · HZ adelantarla en el casco
// cara: OI OD orejas abatidas (0 tiesas, 1 planas) · OJ tamaño de ojos · PA párpados · BO boca · LE lengua
// cola: TB TW base (cabeceo, lado) · TC TT curva por segmento y extra en la punta · TL curva lateral · TO TF onda · TE esponjado
// RE RF respiración (amplitud, Hz) · MW cuánto obedece a mirar() · TA cola tendida en el suelo (con TL se enrosca hacia −X)
// PATAS + 4k: pie k en espacio de root (x, y, z, ángulo); k: 0 del. izq., 1 del. der., 2 tras. izq., 3 tras. der.
const [CY, CZ, CP, CW, CR, PP, PW, EP, EW, NP, HP, HW, HR, HZ, OI, OD, OJ, PA, BO, LE,
  TB, TW, TC, TT, TL, TO, TF, TE, RE, RF, MW, TA, PATAS] = Array.from({ length: 33 }, (_, i) => i);
const N = PATAS + 16;

// marchas: v0 (m/s) y f0 (ciclos/s) nominales; apoyo = fracción del ciclo con el pie en el suelo
const MARCHA = {
  andar: { v0: .8, f0: 3, apoyo: .62, empalme: 1, fases: [.1, .6, .5, 0], alto: [.035, .035, .04, .04] },      // pares diagonales
  correr: { v0: 2.6, f0: 4.4, apoyo: .3, empalme: .6, fases: [.44, .52, 0, .07], alto: [.06, .06, .065, .065] }, // galope a brincos
};
const GESTOS = { saludo: 1.6, susto: .8, alegria: 2.6, duda: 1.6 };
const ESTADOS = ['reposo', 'andar', 'correr', 'actividad', 'descanso'], ACTIVIDADES = ['ventana', 'lavarse'];

// ───────────────────────────── geometrías compartidas entre instancias (por calidad, con recuento)
const SEG = {
  alta: { esf: [12, 9], cab: [12, 9], pq: [8, 6], cap: [2, 7], cil: 8, toro: 18, cola: 7, burbuja: [28, 18] },
  media: { esf: [10, 7], cab: [10, 8], pq: [7, 5], cap: [2, 6], cil: 7, toro: 14, cola: 6, burbuja: [22, 14] },
  baja: { esf: [8, 5], cab: [8, 6], pq: [5, 4], cap: [1, 5], cil: 5, toro: 10, cola: 5, burbuja: [16, 10] },
};
const CACHE = {};
function fusionar(...geos) {
  const ps = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of ps) n += g.attributes.position.array.length;
  const pos = new Float32Array(n), nor = new Float32Array(n); let o = 0;
  for (const g of ps) { pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; }
  for (const g of new Set([...geos, ...ps])) g.dispose();
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return r;
}
function geometrias(calidad) {
  const c = CACHE[calidad]; if (c) { c.usos++; return c.g; }
  const s = SEG[calidad], g = {};
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, s.cap[0], s.cap[1]).translate(0, -l / 2, 0);   // cuelga de su articulación
  const esf = (rx, ry, rz, x = 0, y = 0, z = 0) => new THREE.SphereGeometry(1, s.pq[0], s.pq[1]).scale(rx, ry, rz).translate(x, y, z);
  g.torso = new THREE.SphereGeometry(1, s.esf[0], s.esf[1]).rotateX(Math.PI / 2);   // anillos alrededor del cuerpo, como un traje acolchado
  g.craneo = new THREE.SphereGeometry(1, s.cab[0], s.cab[1]);
  g.bolita = new THREE.SphereGeometry(1, s.pq[0], s.pq[1]);
  g.brazo = cap(.03, BRAZO); g.antebrazo = cap(.026, ANTEBRAZO);
  g.muslo = cap(.04, MUSLO); g.espinilla = cap(.025, ESPINILLA); g.tarso = cap(.022, TARSO);
  g.botaD = fusionar(new THREE.CylinderGeometry(.027, .029, .024, s.cil).translate(0, -.004, 0), esf(.029, .017, .037, 0, -.014, .011));
  g.pieT = esf(.027, .017, .036, 0, 0, .012);
  g.colaSeg = new THREE.CapsuleGeometry(.024, COLA / s.cola, s.cap[0], s.cap[1]).translate(0, COLA / s.cola / 2, 0);
  g.puno = new THREE.TorusGeometry(.027, .01, 5, s.toro >> 1).rotateX(Math.PI / 2);
  g.cinturon = new THREE.TorusGeometry(.073, .014, 5, s.toro);
  g.mochila = new THREE.BoxGeometry(.11, .05, .105);
  g.cuello = new THREE.CylinderGeometry(.046, .054, .085, s.cil).translate(0, .042, 0);
  g.collar = new THREE.TorusGeometry(R_COLLAR, .015, 5, s.toro).rotateX(Math.PI / 2);
  g.burbuja = new THREE.SphereGeometry(R_CASCO, s.burbuja[0], s.burbuja[1], 0, TAU, 0, Math.PI - Math.asin(R_COLLAR / R_CASCO));
  g.varilla = new THREE.CylinderGeometry(.0028, .0038, .05, 5).translate(0, .025, 0);
  g.hocico = fusionar(esf(.017, .014, .014, -.0135, 0, 0), esf(.017, .014, .014, .0135, 0, 0));
  g.nariz = new THREE.ConeGeometry(.012, .011, 3).rotateX(Math.PI).rotateY(Math.PI).scale(1, 1, .6);
  g.parpado = new THREE.TorusGeometry(.0145, .0026, 4, 9, 2.5).rotateZ(Math.PI + .32).translate(0, .006, 0);   // ojo cerrado: arco tranquilo
  g.oreja = new THREE.ConeGeometry(.027, .056, 4).rotateY(Math.PI / 4).translate(0, .028, 0);
  const b = [];   // bigotes: tres por lado
  for (const x of [-1, 1]) for (let k = 0; k < 3; k++) b.push(x * .024, -.029 - k * .005, .072, x * .09, -.018 - k * .016, .052 + k * .004);
  g.bigotes = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(b, 3));
  CACHE[calidad] = { g, usos: 1 };
  return g;
}
function soltarGeometrias(calidad) {
  const c = CACHE[calidad]; if (!c || --c.usos > 0) return;
  for (const k in c.g) c.g[k].dispose();
  delete CACHE[calidad];
}

// ───────────────────────────── cristal del casco: casi invisible de frente, borde brillante y dos reflejos fijos
const VIDRIO_V = `varying vec3 vN, vV;
#include <fog_pars_vertex>
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
  vN = normalize(normalMatrix * normal); vV = -mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const VIDRIO_F = `uniform vec3 uColor; uniform float uDestello; varying vec3 vN, vV;
#include <fog_pars_fragment>
void main() {
  vec3 n = normalize(vN), v = normalize(vV);
  float borde = pow(1. - abs(dot(n, v)), 3.);
  float s1 = pow(max(dot(n, normalize(v + vec3(-.55, .65, .15))), 0.), 160.);      // reflejo arriba a la izquierda
  float s2 = pow(max(dot(n, normalize(v + vec3(.5, -.4, .1))), 0.), 60.) * .2;     // reflejo suave abajo
  vec3 col = uColor * (.2 + borde * (.95 + uDestello)) + vec3(s1 + s2);
  gl_FragColor = vec4(col, clamp(.03 + borde * (.5 + .4 * uDestello) + s1 * .7 + s2, 0., 1.));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export function crearGato(opciones = {}) {
  const calidad = SEG[opciones.calidad] ? opciones.calidad : 'alta';
  const G = geometrias(calidad), nCola = SEG[calidad].cola, rnd = azar(semilla++ * 7919);
  const acento = opciones.color ?? LAVANDA;
  const mats = [], texs = [];
  const std = (color, o) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .72, metalness: .05, flatShading: true, emissive: color, emissiveIntensity: .1 }, o)); mats.push(m); return m; };
  const luz = (color, k = 1.45) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false }); mats.push(m); return m; };
  const mTraje = std(acento), mBota = std(opciones.color == null ? VIOLETA : new THREE.Color(acento).offsetHSL(0, 0, -.14), { roughness: .6 });
  const mCrema = std(CREMA, { roughness: .9, emissiveIntensity: .05 }), mBlanco = std(0xfffbf6, { roughness: .9, emissiveIntensity: .06 });
  const mRosa = std(0xff9fcf, { emissiveIntensity: .15 }), mBoca = std(0x5b1f47, { emissiveIntensity: 0 }), mLengua = std(0xff7fb4);
  const mOjo = std(0x1c1428, { roughness: .25, emissiveIntensity: 0, flatShading: false });
  const mMetal = std(0xd2cbef, { metalness: .5, roughness: .32, emissiveIntensity: .14 }), mMochila = std(0x9d8cf0, { roughness: .55 });
  const mBrillo = new THREE.MeshBasicMaterial({ color: 0xffffff }); mats.push(mBrillo);
  const mBigote = new THREE.LineBasicMaterial({ color: 0xfff6ff, transparent: true, opacity: .75 }); mats.push(mBigote);
  const mLed1 = luz(MENTA), mLed2 = luz(ROSA), mPunta = luz(ROSA, 1.5);
  const cLed1 = mLed1.color.clone(), cLed2 = mLed2.color.clone(), cPunta = mPunta.color.clone();
  const vidrio = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color(0xcfe8ff) }, uDestello: { value: 0 } }]),
    vertexShader: VIDRIO_V, fragmentShader: VIDRIO_F, transparent: true, depthWrite: false, fog: true,
  });
  mats.push(vidrio);

  // ── esqueleto: grupos que se animan; las mallas cuelgan de ellos
  const grupo = (padre, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); padre.add(g); return g; };
  const malla = (geo, mat, padre, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); padre.add(m); return m; };
  const root = new THREE.Group(); root.name = 'Sputnik';
  const cuerpo = grupo(root), pelvis = grupo(cuerpo), pecho = grupo(cuerpo);
  const T_PELVIS = [.088, .084, .135], T_PECHO = [.094, .092, .13];
  const pelvisM = malla(G.torso, mTraje, pelvis, 0, 0, -.045, ...T_PELVIS);
  const pechoM = malla(G.torso, mTraje, pecho, 0, .006, .045, ...T_PECHO);
  malla(G.cinturon, mBota, cuerpo, 0, -.002, -.004);
  // mochila de oxígeno con dos LED
  const mochila = malla(G.mochila, mMochila, pecho, 0, .098, .01); mochila.rotation.x = -.06;
  const led1 = malla(G.bolita, mLed1, mochila, .03, .026, -.036, .0075), led2 = malla(G.bolita, mLed2, mochila, -.03, .026, -.036, .0075);
  // cuello, collar, burbuja y antena
  const cuello = grupo(pecho, 0, .045, .132);
  malla(G.cuello, mCrema, cuello);
  malla(G.collar, mMetal, cuello, 0, .006, 0);
  const casco = grupo(cuello, 0, ALTO_CASCO, 0);
  const burbuja = malla(G.burbuja, vidrio, casco); burbuja.renderOrder = 2;
  const cima = grupo(casco);   // gira con el cuello para que la antena siga hacia arriba al tumbarse
  const antena = grupo(cima, 0, R_CASCO * Math.cos(NP_ANTENA) - .004, -R_CASCO * Math.sin(NP_ANTENA) + .002); antena.rotation.x = -NP_ANTENA;
  malla(G.bolita, mMetal, antena, 0, 0, 0, .016, .007, .016);
  const varilla = grupo(antena);
  malla(G.varilla, mMetal, varilla); malla(G.bolita, mPunta, varilla, 0, .055, 0, .011);
  // cabeza (gira dentro de la burbuja)
  const cabeza = grupo(cuello, 0, ALTO_CABEZA, 0);
  malla(G.craneo, mCrema, cabeza, 0, -.012, 0, .09, .077, .08);
  malla(G.hocico, mBlanco, cabeza, 0, -.032, .066);
  malla(G.nariz, mRosa, cabeza, 0, -.019, .079);
  const boca = malla(G.bolita, mBoca, cabeza, 0, -.044, .066, .012, .002, .007);
  const lengua = malla(G.bolita, mLengua, cabeza, 0, -.047, .066, .009, .004, .012);
  const OJO = [.017, .021, .012];
  const ojos = [1, -1].map((s) => {
    const o = malla(G.bolita, mOjo, cabeza, s * .034, .004, .068, ...OJO); o.rotation.y = s * .38;
    malla(G.bolita, mBrillo, o, .3, .42, .78, .34, .3, .3);
    return o;
  });
  const parpados = [1, -1].map((s) => { const m = malla(G.parpado, mOjo, cabeza, s * .0345, .004, .0765); m.rotation.set(-.12, s * .42, 0); m.visible = false; return m; });
  const orejas = [1, -1].map((s) => {
    const g = grupo(cabeza, s * .046, .04, -.008);
    malla(G.oreja, mCrema, g); malla(G.oreja, mRosa, g, 0, .004, .009, .62, .62, .3);
    return g;
  });
  cabeza.add(new THREE.LineSegments(G.bigotes, mBigote));
  // patas: dos huesos con IK y un remate (bota delantera, tarso + pie trasero)
  const patas = [];
  for (let k = 0; k < 4; k++) {
    const del = k < 2, s = k % 2 ? -1 : 1, J = del ? HOMBRO : CADERA;
    const sup = grupo(del ? pecho : pelvis, s * J.x, J.y, J.z); sup.rotation.order = 'ZXY';   // abre la pata (z) y luego la balancea (x)
    malla(del ? G.brazo : G.muslo, mTraje, sup);
    const inf = grupo(sup, 0, -(del ? BRAZO : MUSLO), 0);
    malla(del ? G.antebrazo : G.espinilla, mTraje, inf);
    const fin = grupo(inf, 0, -(del ? ANTEBRAZO : ESPINILLA), 0);
    let pie = null;
    if (del) malla(G.botaD, mBota, fin);
    else { malla(G.tarso, mBota, fin); pie = grupo(fin, 0, -TARSO, 0); malla(G.pieT, mBota, pie); }
    (pie || fin).name = 'pata' + k;   // muñeca / centro del pie (útil para depurar)
    patas.push({ sup, inf, fin, pie, del });
  }
  // cola: cadena de segmentos crema con la punta lavanda
  const cola = [], colaM = [], LS = COLA / nCola;
  for (let s = 0, padre = grupo(pelvis, ...BASE_COLA); s < nCola; s++) {
    const g = grupo(padre, 0, s ? LS : 0, 0);
    colaM.push(malla(G.colaSeg, s === nCola - 1 ? mTraje : mCrema, g));
    cola.push(g); padre = g;
  }
  malla(G.puno, mBota, cola[0], 0, .004, 0);
  // «Zzz» al dormir (no en calidad baja)
  const zzz = [];
  if (calidad !== 'baja' && typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = 'bold 52px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('z', 32, 30);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; texs.push(tex);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(LAVANDA).multiplyScalar(1.25), transparent: true, depthWrite: false, toneMapped: false });
      mats.push(m); const sp = new THREE.Sprite(m); sp.visible = false; root.add(sp); zzz.push(sp);
    }
  }

  // ── estado de la animación
  const Pe = new Float32Array(N), Pd = new Float32Array(N), Pb = new Float32Array(N), P = new Float32Array(N);
  let estado = 'reposo', variante = null, tEstado = 0, mezcla = 1, reloj = 0;
  let fase = 0, paso = 0, alza = 0, fCola = 0, fResp = 0, habla = 0, dormido = 0;
  let gNombre = null, gT = 0, gDur = 0;
  let parpT = 1.5, parpS = -1, orejaT = 3, orejaS = -1, orejaK = 0, miraT = 1, miraObjY = 0, miraObjP = 0, miraY = 0, miraP = 0;
  let jig = 0, jigV = 0, destello = 0, antX = 0, antZ = 0, antVX = 0, antVZ = 0, antIni = false;
  const objetivo = new THREE.Vector3(); let hayObjetivo = false;
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), vCab = new THREE.Vector3(), vAnt = new THREE.Vector3(), vAntPrev = new THREE.Vector3(), vVel = new THREE.Vector3(), vVelPrev = new THREE.Vector3();
  const mPecho = new THREE.Matrix4(), mPelvis = new THREE.Matrix4(), mCuello = new THREE.Matrix4(), iPecho = new THREE.Matrix4(), iPelvis = new THREE.Matrix4();
  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion(), eul = new THREE.Euler();

  // ── poses de cada estado
  function pies(P, xd, zd, xt, zt, ad, at) {
    for (let k = 0; k < 4; k++) {
      const i = PATAS + 4 * k, d = k < 2;
      P[i] = (k % 2 ? -1 : 1) * (d ? xd : xt); P[i + 1] = 0; P[i + 2] = d ? zd : zt; P[i + 3] = d ? ad : at;
    }
  }
  function base(P) {   // de pie, tranquilo
    P.fill(0);
    P[CY] = .222; P[CZ] = Z0; P[NP] = NP_PIE; P[OJ] = 1; P[TE] = 1; P[RE] = 1; P[RF] = .28; P[MW] = 1;
    P[TB] = -2.5; P[TC] = .07; P[TT] = .55; P[TO] = .1; P[TF] = .35;
    pies(P, .05, Z0 + HOMBRO.z - .01, .05, Z0 + CADERA.z + .01, 0, -.2);
  }
  function locomocion(P, m) {   // pies: apoyo que retrocede a la velocidad del suelo + vuelo con arco
    for (let k = 0; k < 4; k++) {
      const i = PATAS + 4 * k, f = (fase + m.fases[k]) % 1, d = m.apoyo, sw = paso * d;
      if (f < d) { const u = f / d; P[i + 2] += sw * (.5 - u); if (k > 1) P[i + 3] += .45 * u * u * alza; }
      else {   // vuelo: curva de Hermite que despega y aterriza a la velocidad del suelo (sin tirón al levantar el pie)
        const s = (f - d) / (1 - d), arco = Math.sin(Math.PI * s), s2 = s * s, s3 = s2 * s, t = -m.empalme * sw * (1 - d) / d;
        P[i + 2] += sw * (-.5 + 3 * s2 - 2 * s3) + t * (s3 - 2 * s2 + s) + t * (s3 - s2);
        P[i + 1] += m.alto[k] * alza * arco; P[i + 3] += (k < 2 ? 1.1 : .7) * arco * alza;
      }
    }
  }
  function andar(P) {
    locomocion(P, MARCHA.andar);
    P[CY] += -.006 * Math.cos(TAU * 2 * (fase - .36)) * alza;
    P[CR] = .03 * Math.sin(TAU * fase) * alza; P[EW] = .05 * Math.sin(TAU * fase) * alza; P[PW] = -P[EW];
    P[NP] = .45; P[HW] = -P[EW]; P[HP] = .03;
    P[TB] = -.5; P[TC] = .1; P[TT] = .6; P[TO] = .1; P[TF] = 1.2;
  }
  function correr(P) {
    for (let k = 0; k < 4; k++) P[PATAS + 4 * k + 2] += k < 2 ? -.01 : .025;   // patas traseras más bajo el cuerpo
    locomocion(P, MARCHA.correr);
    const flex = Math.cos(TAU * (fase - .95)) * alza;   // +1 recogido, −1 estirado
    P[PP] = -.2 * flex; P[EP] = .15 * flex;
    P[CP] = .1 * Math.sin(TAU * (fase - .45)) * alza;
    P[CY] += (-.012 + .014 * Math.cos(TAU * 2 * (fase - .41))) * alza;
    P[NP] = .62; P[HP] = .06; P[OI] = P[OD] = .45;
    P[TB] = -1.35 + .15 * flex; P[TC] = .05; P[TT] = .25; P[TO] = .06; P[TF] = 2;
  }
  function sentar(P) {
    P[CP] = -.62; P[CY] = .165; P[CZ] = Z0 - .03; P[NP] = .6; P[HP] = -.05;
    pies(P, .034, Z0 + .11, .062, Z0 - .03, 0, -Math.PI / 2);
    P[TB] = -1.95; P[TC] = .3; P[TT] = -.25; P[TL] = .38; P[TO] = .05; P[TF] = .3;
  }
  function ventana(P) {   // sentado mirando fuera; de vez en cuando sigue una estrella que pasa y ladea la cabeza
    sentar(P);
    const u = tEstado % 10;
    P[HP] = -.3; P[HW] = .45 - .9 * tramo(u, 1.5, 5.5) + .9 * tramo(u, 7, 9.5);
    P[HR] = .24 * pulso(u, 5.6, 7, .35);
    P[TO] = .14; P[TF] = .4; P[MW] = .6; P[RF] = .22;
  }
  function lavarse(P) {   // levanta la pata para lamerla… y se da con el cristal; lo vuelve a intentar
    sentar(P);
    const u = tEstado % 4.6, i = PATAS + 4;
    const sube = tramo(u, .1, .7) * (1 - tramo(u, 3.4, 4));   // pata derecha a la parte baja del casco
    P[i] = mix(P[i], -.025, sube); P[i + 1] = .27 * sube; P[i + 2] = mix(P[i + 2], Z0 + .16, sube); P[i + 3] = 1.3 * sube;
    // dos intentos: se acerca despacio con la lengua fuera, ¡toc! contra el cristal y retrocede de golpe
    const lame = tramo(u, .8, 1.22) * (1 - tramo(u, 1.24, 1.4)) + tramo(u, 1.9, 2.32) * (1 - tramo(u, 2.34, 2.5));
    const toc = pulso(u, 1.24, 1.85, .1) + pulso(u, 2.34, 3.1, .1);
    P[HP] = mix(-.05, .42, sube) + .08 * lame; P[HZ] = .068 * lame - .012 * toc; P[LE] = lame; P[BO] = .55 * lame;
    P[OI] = P[OD] = .55 * toc; P[OJ] = 1 + .12 * toc; P[HR] = .18 * pulso(u, 2.5, 3.4, .25);
    P[MW] = .25; P[TO] = .08;
  }
  function descanso(P) {   // ovillo: panza en el suelo y cuerpo en C, casco apoyado, patas recogidas y la cola rodeándolo
    P[CY] = .088; P[PW] = .38; P[EW] = -.38; P[NP] = 1.42; P[HP] = .2; P[HW] = -.6; P[HR] = .3;
    P[PA] = 1; P[OI] = P[OD] = .22; P[RE] = 2; P[RF] = .2; P[MW] = 0;
    pies(P, .07, Z0 + .15, .07, Z0 - .03, 0, -Math.PI / 2);
    P[PATAS] = .01; P[PATAS + 2] = Z0 + .177; P[PATAS + 4] = -.13; P[PATAS + 6] = Z0 + .121;       // junto al casco, siguiendo la C
    P[PATAS + 8] = .058; P[PATAS + 10] = Z0 - .057; P[PATAS + 12] = -.081; P[PATAS + 14] = Z0 - .002;
    P[TA] = 1; P[TB] = -1.9; P[TC] = .05; P[TL] = .42; P[TO] = .02; P[TF] = .15;
  }
  function posar(P) {
    base(P);
    if (estado === 'andar') andar(P);
    else if (estado === 'correr') correr(P);
    else if (estado === 'actividad') variante === 'lavarse' ? lavarse(P) : ventana(P);
    else if (estado === 'descanso') descanso(P);
  }

  // ── gestos (se superponen a la pose del estado)
  function salto(P, h, dz) { P[CY] += h; P[CZ] += dz; for (let k = 0; k < 4; k++) { P[PATAS + 4 * k + 1] += h; P[PATAS + 4 * k + 2] += dz; } }
  function aplicarGesto(P, g0) {
    const g = gT, e = pulso(g, 0, gDur, .2);
    if (gNombre === 'saludo') {   // cola en alto con la punta en gancho, saltito, orejas tiesas y «miau»
      salto(P, .045 * Math.sin(Math.PI * clamp((g - .15) / .34, 0, 1)), 0);
      P[TB] = mix(P[TB], -.08, e); P[TC] = mix(P[TC], .02, e); P[TT] = mix(P[TT], 1.2, e); P[TL] *= 1 - e; P[TO] *= 1 - .7 * e;
      P[OI] = mix(P[OI], -.25, e); P[OD] = mix(P[OD], -.25, e); P[HP] = mix(P[HP], -.12, e);
      const miau = pulso(g, .5, 1.2, .15); P[BO] = Math.max(P[BO], .9 * miau); P[HR] += .12 * miau;
      if (g0 < .5 && g >= .5) golpe(.02);
    } else if (gNombre === 'susto') {   // lomo arqueado, cola erizada y bote hacia atrás
      const e2 = pulso(g, 0, gDur, .08);
      salto(P, .06 * Math.sin(Math.PI * clamp(g / .3, 0, 1)), -.1 * tramo(g, 0, .25) * (1 - tramo(g, .4, .8)));
      P[PP] = mix(P[PP], -.34, e2); P[EP] = mix(P[EP], .3, e2); P[CY] += .03 * e2; P[NP] = mix(P[NP], .3, e2);
      P[TE] = mix(P[TE], 1.9, e2); P[TB] = mix(P[TB], -.3, e2); P[TC] = mix(P[TC], .06, e2); P[TT] = mix(P[TT], .5, e2); P[TL] *= 1 - e2;
      P[OI] = mix(P[OI], 1, e2); P[OD] = mix(P[OD], 1, e2); P[OJ] = mix(P[OJ], 1.28, e2); P[PA] *= 1 - e2; P[BO] = Math.max(P[BO], .45 * e2);
      if (g0 < .3 && g >= .3) golpe(.06);
    } else if (gNombre === 'alegria') {   // ronronea: parpadeo lento, amasa con las patas y se mece
      P[PA] = Math.max(P[PA], .95 * pulso(g, .25, 1.5, .45));
      for (let k = 0; k < 2; k++) { const i = PATAS + 4 * k, a = Math.max(0, Math.sin(TAU * 1.5 * g + k * Math.PI)) * e; P[i + 1] += .022 * a; P[i + 3] += .5 * a; }
      P[CR] += .06 * Math.sin(TAU * .75 * g) * e; P[HR] += .1 * Math.sin(TAU * .75 * g + .5) * e;
      P[TB] = mix(P[TB], -.35, e); P[TT] = mix(P[TT], .7, e); P[OI] = mix(P[OI], .12, e); P[OD] = mix(P[OD], .12, e); P[HP] = mix(P[HP], -.1, e);
    } else if (gNombre === 'duda') {   // ladea la cabeza, baja una oreja y levanta un poco la pata
      P[HR] = mix(P[HR], .36, e); P[HP] = mix(P[HP], -.06, e); P[OD] = mix(P[OD], .9, e); P[OI] = mix(P[OI], -.15, e);
      P[TT] = mix(P[TT], 1.3, e); P[BO] = Math.max(P[BO], .1 * e);
      const i = PATAS + 4, a = pulso(g, .2, 1.3, .25) * e; P[i + 1] += .025 * a; P[i + 3] += .6 * a;
    }
  }
  function golpe(f) { jigV += f * 30; destello = 1; antVX += f * 40; }

  // ── aplicar la pose al esqueleto
  function ik(sup, inf, L1, L2, dy, dz, signo) {   // dos huesos en el plano de la pata; signo +1 rodilla adelante
    const d = clamp(Math.hypot(dy, dz), 1e-4, (L1 + L2) * .999);
    const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const b = Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
    sup.rotation.x = Math.atan2(-dz, -dy) - signo * a;
    inf.rotation.x = signo * (Math.PI - b);
  }
  function aplicar(P) {
    cuerpo.position.set(0, P[CY], P[CZ]); cuerpo.rotation.set(P[CP], P[CW], P[CR]);
    pelvis.rotation.set(P[PP], P[PW], 0); pecho.rotation.set(P[EP], P[EW], 0); cuello.rotation.x = P[NP];
    const r = .02 * P[RE] * Math.sin(fResp);
    pechoM.scale.set(T_PECHO[0] * (1 + r), T_PECHO[1] * (1 + r), T_PECHO[2]);
    pelvisM.scale.set(T_PELVIS[0] * (1 + r * .6), T_PELVIS[1] * (1 + r * .6), T_PELVIS[2]);
    cuerpo.updateMatrix(); pelvis.updateMatrix(); pecho.updateMatrix(); cuello.updateMatrix();
    mPecho.multiplyMatrices(cuerpo.matrix, pecho.matrix); mPelvis.multiplyMatrices(cuerpo.matrix, pelvis.matrix);
    mCuello.multiplyMatrices(mPecho, cuello.matrix);
    iPecho.copy(mPecho).invert(); iPelvis.copy(mPelvis).invert();
    for (let k = 0; k < 4; k++) {
      const L = patas[k], i = PATAS + 4 * k, a = P[i + 3];
      if (L.del) v1.set(P[i], P[i + 1] + MUNECA, P[i + 2]).applyMatrix4(iPecho);
      else v1.set(P[i], P[i + 1] + PIE + TARSO * Math.cos(a), P[i + 2] + TARSO * Math.sin(a)).applyMatrix4(iPelvis);
      const dx = v1.x - L.sup.position.x, dy = v1.y - L.sup.position.y;
      L.sup.rotation.z = Math.atan2(dx, -dy);   // el plano de la pata contiene el objetivo: el pie no se desvía de lado
      ik(L.sup, L.inf, L.del ? BRAZO : MUSLO, L.del ? ANTEBRAZO : ESPINILLA, -Math.hypot(dx, dy), v1.z - L.sup.position.z, L.del ? -1 : 1);
      const acum = P[CP] + (L.del ? P[EP] : P[PP]) + L.sup.rotation.x + L.inf.rotation.x;
      L.fin.rotation.x = a - acum;                                   // remate con su ángulo respecto al suelo
      if (L.pie) L.pie.rotation.x = clamp(a + .2, 0, 1) * .9 - a;   // pie plano salvo al levantarlo
    }
    // cabeza: orientación deseada respecto a root → local al cuello
    eul.set(P[HP], P[HW], P[HR], 'YXZ'); qA.setFromEuler(eul);
    qB.copy(cuerpo.quaternion).multiply(pecho.quaternion).multiply(cuello.quaternion).invert();
    cabeza.quaternion.multiplyQuaternions(qB, qA);
    v1.set(0, -.25 * P[HZ], P[HZ]).applyQuaternion(qA).applyQuaternion(qB);
    cabeza.position.set(v1.x, ALTO_CABEZA + v1.y, v1.z);
    vCab.set(0, ALTO_CABEZA, 0).applyMatrix4(mCuello);
    // cara
    const ab = 1 - .9 * clamp(P[PA], 0, 1), cerrado = ab < .22;
    for (const o of ojos) { o.visible = !cerrado; o.scale.set(OJO[0] * P[OJ], OJO[1] * P[OJ] * ab, OJO[2] * P[OJ]); }
    for (const o of parpados) o.visible = cerrado;
    orejas[0].rotation.set(-.9 * P[OI], 0, -(.3 + .55 * P[OI]));
    orejas[1].rotation.set(-.9 * P[OD], 0, .3 + .55 * P[OD]);
    boca.scale.y = .002 + .012 * P[BO]; boca.visible = P[BO] > .02;
    lengua.position.set(0, -.047 - .004 * P[LE], .062 + .02 * P[LE]); lengua.visible = P[LE] > .02;
    cima.rotation.x = -.9 * clamp(P[NP] - NP_PIE, 0, 1);
    // cola
    const kc = 7 / nCola;
    for (let s = 0; s < nCola; s++) {
      const f = s / (nCola - 1), g = cola[s];
      g.rotation.x = (s ? 0 : P[TB]) + (P[TC] + P[TT] * f * f) * kc;
      g.rotation.z = (s ? 0 : P[TW]) + (P[TL] + P[TO] * Math.sin(fCola - s * .6) * (.3 + f)) * kc;
      const gr = (1 - .3 * f) * (1 + (P[TE] - 1) * (.6 + .4 * f));
      colaM[s].scale.set(gr, 1, gr);
    }
    if (P[TA] > .001) {   // tendida: cada tramo baja hasta el suelo y luego se curva en horizontal
      qC.copy(cuerpo.quaternion).multiply(pelvis.quaternion);
      v1.set(...BASE_COLA).applyMatrix4(mPelvis); let alto = v1.y;
      v1.set(0, 0, -1).applyQuaternion(qC); let rumbo = Math.atan2(v1.x, v1.z);
      for (let s = 0; s < nCola; s++) {
        const cae = Math.asin(clamp((alto - .025) / (LS * 1.5), -.3, .97)), ch = Math.cos(cae);
        alto -= LS * Math.sin(cae); rumbo += (P[TL] + P[TO] * Math.sin(fCola - s * .6)) * kc * (s ? 1 : .5);
        v2.set(0, 1, 0).applyQuaternion(qC); v1.set(Math.sin(rumbo) * ch, -Math.sin(cae), Math.cos(rumbo) * ch);
        qB.setFromUnitVectors(v2, v1).multiply(qC);                     // giro mínimo que lleva el tramo a su dirección…
        qA.copy(qC).invert().multiply(qB);                              // …en el espacio del tramo anterior
        cola[s].quaternion.slerp(qA, P[TA]); qC.multiply(cola[s].quaternion);
      }
    }
  }

  // ── capas automáticas: parpadeo, orejas, mirar alrededor, hablar, cristal y antena
  function capas(P, dt, hablando) {
    // parpadeo
    if (parpS < 0 && (parpT -= dt) <= 0) { parpS = 0; parpT = 2 + rnd() * 4; }
    if (parpS >= 0) { parpS += dt / .17; P[PA] = Math.max(P[PA], Math.sin(Math.PI * Math.min(parpS, 1))); if (parpS >= 1) parpS = -1; }
    // sacudida de oreja
    if (orejaS < 0 && (orejaT -= dt) <= 0) { orejaS = 0; orejaK = rnd() < .5 ? OI : OD; orejaT = 2.5 + rnd() * 5; }
    if (orejaS >= 0) { orejaS += dt / .3; P[orejaK] += .75 * Math.sin(Math.PI * Math.min(orejaS, 1)); if (orejaS >= 1) orejaS = -1; }
    // mirada: objetivo de mirar() o, en reposo, curiosear alrededor
    if (hayObjetivo) {
      v1.copy(objetivo); root.worldToLocal(v1).sub(vCab);
      miraObjY = clamp(Math.atan2(v1.x, v1.z), -1.22, 1.22); miraObjP = clamp(-Math.atan2(v1.y, Math.hypot(v1.x, v1.z)), -.6, .45);
    } else if (estado === 'reposo') {
      if ((miraT -= dt) <= 0) { miraT = 2.2 + rnd() * 3.5; const r = rnd(); miraObjY = r < .3 ? 0 : (rnd() * 2 - 1) * .95; miraObjP = (rnd() - .6) * .4; }
    } else miraObjY = miraObjP = 0;
    const km = 1 - Math.exp(-dt * 6);
    miraY += (miraObjY - miraY) * km; miraP += (miraObjP - miraP) * km;
    const w = hayObjetivo ? P[MW] : estado === 'reposo' ? 1 : 0;
    P[HW] += miraY * w; P[HP] += miraP * w; P[EW] += .15 * miraY * w;
    // hablar: boca y orejas inquietas
    habla += ((hablando ? 1 : 0) - habla) * (1 - Math.exp(-dt * 10));
    if (habla > .01) {
      const m = Math.abs(Math.sin(reloj * 11)) * (.6 + .4 * Math.sin(reloj * 3.7));
      P[BO] = Math.max(P[BO], habla * (.15 + .65 * m));
      P[OI] += habla * .15 * Math.max(0, Math.sin(reloj * 4.3)); P[OD] += habla * .15 * Math.max(0, Math.sin(reloj * 3.1 + 1));
    }
  }

  // ── API del contrato
  function setEstado(nombre, { variante: v } = {}) {
    if (!ESTADOS.includes(nombre)) nombre = 'reposo';
    if (nombre === 'actividad') v = ACTIVIDADES.includes(v) ? v : (estado === 'actividad' && v == null ? variante : 'ventana');
    else v = null;
    if (nombre === estado && v === variante) return;
    Pd.set(Pb); mezcla = 0; estado = nombre; variante = v; tEstado = 0;
  }
  function gesto(nombre) {
    const d = GESTOS[nombre]; if (!d) return 0;
    gNombre = nombre; gT = 0; gDur = d; return d;
  }
  function mirar(p) { hayObjetivo = !!(p && p.isVector3); if (hayObjetivo) objetivo.copy(p); }
  function update(dt, o) {
    dt = clamp(dt || 0, 0, .1);
    const vel = o && o.velocidad, hablando = !!(o && o.hablando);
    reloj += dt; tEstado += dt;
    if (estado === 'andar' || estado === 'correr') {
      const m = MARCHA[estado], v = vel == null ? m.v0 : Math.max(0, vel);
      const f = m.f0 * Math.max(.45, Math.sqrt(v / m.v0));   // la cadencia crece con la rapidez…
      fase = (fase + dt * f) % 1; paso = Math.min(v / f, m.v0 / m.f0 * 1.15);   // …y la zancada encaja: el pie no patina
      alza = clamp(v / (.3 * m.v0), 0, 1);
    }
    posar(Pe);
    if (estado === 'actividad' && variante === 'lavarse') {   // ¡toc! contra el cristal
      const u0 = (tEstado - dt) % 4.6, u1 = tEstado % 4.6;
      if ((u0 < 1.23 && u1 >= 1.23) || (u0 < 2.33 && u1 >= 2.33)) golpe(.035);
    }
    mezcla = Math.min(1, mezcla + dt / .3);
    const w = suave(mezcla);
    for (let i = 0; i < N; i++) Pb[i] = Pd[i] + (Pe[i] - Pd[i]) * w;
    P.set(Pb);
    if (gNombre) { const g0 = gT; gT += dt; if (gT >= gDur) gNombre = null; else aplicarGesto(P, g0); }
    fCola += dt * TAU * P[TF]; fResp += dt * TAU * P[RF];
    capas(P, dt, hablando);
    aplicar(P);
    // cristal: pequeño temblor elástico tras un golpe, y destello del borde
    jigV += (-260 * jig - 9 * jigV) * dt; jig += jigV * dt; destello = Math.max(0, destello - dt * 3);
    casco.scale.set(1 + .5 * jig, 1 - jig, 1 + .5 * jig); vidrio.uniforms.uDestello.value = destello;
    // antena con muelle: reacciona a la aceleración real (la del motor incluida)
    varilla.updateWorldMatrix(true, false); vAnt.setFromMatrixPosition(varilla.matrixWorld);
    if (!antIni || dt <= 0) { vAntPrev.copy(vAnt); vVelPrev.set(0, 0, 0); antIni = true; }
    else {
      vVel.subVectors(vAnt, vAntPrev).divideScalar(dt); vAntPrev.copy(vAnt);
      v1.subVectors(vVel, vVelPrev).divideScalar(dt).clampLength(0, 40); vVelPrev.copy(vVel);
      varilla.parent.getWorldQuaternion(qA); v1.applyQuaternion(qA.invert());
      antVX += (-300 * antX - 7 * antVX - 14 * v1.z) * dt; antX += antVX * dt;
      antVZ += (-300 * antZ - 7 * antVZ + 14 * v1.x) * dt; antZ += antVZ * dt;
      varilla.rotation.set(clamp(antX, -.6, .6), 0, clamp(antZ, -.6, .6));
    }
    // LED de la mochila y punta de la antena
    const calma = 1 - .6 * dormido;
    mLed1.color.copy(cLed1).multiplyScalar((.55 + .45 * Math.sin(reloj * 2.2)) * calma);
    mLed2.color.copy(cLed2).multiplyScalar(((reloj % 2.4) < .18 ? 1 : .35) * calma);
    mPunta.color.copy(cPunta).multiplyScalar(.75 + .25 * Math.sin(reloj * 1.3));
    // «Zzz» saliendo del casco al dormir
    dormido += ((estado === 'descanso' ? 1 : 0) - dormido) * (1 - Math.exp(-dt * 2));
    for (let i = 0; i < zzz.length; i++) {
      const s = zzz[i], u = (reloj * .28 + i / 3) % 1;
      s.visible = dormido > .02;
      s.position.set(vCab.x - .06 - u * .06 + Math.sin(u * 7 + i) * .015, vCab.y + .13 + u * .22, vCab.z - .02);
      s.scale.setScalar(.03 + u * .045); s.material.opacity = dormido * Math.sin(Math.PI * u) * .85;
    }
  }
  function dispose() {
    for (const m of mats) m.dispose();
    for (const t of texs) t.dispose();
    soltarGeometrias(calidad);
  }

  // pose inicial y medidas
  posar(Pb); Pd.set(Pb); update(0, {});
  return {
    tipo: 'gato', root, altura: .59, radio: .3,
    velocidades: { andar: MARCHA.andar.v0, correr: MARCHA.correr.v0 }, sombra: true,
    estados: ESTADOS.slice(), actividades: ACTIVIDADES.slice(), gestos: Object.keys(GESTOS), colorAcento: acento,
    setEstado, gesto, mirar, update, dispose,
  };
}
