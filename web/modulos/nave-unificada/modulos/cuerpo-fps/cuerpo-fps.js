//# allFunctionsCalledOnLoad
/**
 * cuerpo-fps.js · La Malkevnia · v1
 *
 * Cuerpo en primera persona para la nave La Malkevnia. Low-poly, sin texturas, tonos púrpura.
 *  - Manos y brazos visibles, con dedos articulados. Se balancean al andar, se quedan un poco atrás
 *    cuando giras la cabeza y se preparan cuando hay algo que tocar.
 *  - Balanceo de cabeza sincronizado con la zancada, y un evento por pisada (para el sonido).
 *  - Gestos: pulsar, coger (con un objeto de verdad en las manos), dejar, puerta, saludar, pulgar y
 *    reloj. Con un `objetivo`, la mano va hacia él.
 *  - Holo-reloj en la muñeca izquierda con datos del HUD: sala, hora, rumbo, pasos, pulso y avisos.
 *  - Cuerpo completo con piernas que pisan, visible en los espejos (capas de Three.js). Las piernas y
 *    el tronco también se ven al mirar hacia abajo.
 *  - Dos trajes: uniforme de capitán y traje espacial con casco. crearFigura() da el mismo cuerpo como
 *    figura suelta: un maniquí con el otro traje, por ejemplo.
 *
 * Todo es geometría procedural fusionada en mallas con esqueleto: 6 llamadas de dibujo para las manos
 * y 5 para el cuerpo (más lo que añada un espejo), sin importar cuántos gestos haya.
 *
 * Módulo ES. Importa 'three' por import map (three@0.160.0), como el resto de la nave.
 * API y ejemplos: README.md.
 */
import * as THREE from 'three';

/* ------------------------------------------------------------------ constantes */

/** Capas de Three.js: la cámara principal ve primeraPersona + cuerpo; los espejos ven cuerpo + reflejo. */
export const CAPAS = Object.freeze({ primeraPersona: 21, cuerpo: 22, reflejo: 23 });
export const GESTOS = Object.freeze(['pulsar', 'coger', 'dejar', 'atraer', 'girar', 'puerta', 'saludar', 'acariciar', 'pulgar', 'reloj']);
const ALIAS = {
  press: 'pulsar', push: 'pulsar', button: 'pulsar', tocar: 'pulsar', boton: 'pulsar', 'botón': 'pulsar',
  grab: 'coger', pick: 'coger', take: 'coger', recoger: 'coger', agarrar: 'coger',
  drop: 'dejar', release: 'dejar', soltar: 'dejar', devolver: 'dejar',
  door: 'puerta', abrir: 'puerta', open: 'puerta',
  wave: 'saludar', hola: 'saludar', hello: 'saludar',
  pull: 'atraer', attract: 'atraer', sacar: 'atraer', llamar: 'atraer',
  turn: 'girar', twist: 'girar', rotate: 'girar', apretar: 'girar', enroscar: 'girar',
  pet: 'acariciar', stroke: 'acariciar', caricia: 'acariciar',
  thumbsup: 'pulgar', 'thumbs-up': 'pulgar', ok: 'pulgar',
  watch: 'reloj', wrist: 'reloj', holo: 'reloj', hud: 'reloj',
};
const ORDEN_MANOS = -5, ORDEN_HOLO = 900000;   // las manos, lo primero (tapan lo de detrás y ahorran relleno); el holo, lo último
const FRANJA = 0.06;              // parte del z-buffer reservada a las manos (equivale a menos de 6 cm de la cámara)
const OJO_BASE = 1.65;            // altura de ojos del modelo base, en metros (la de la nave)
const TAN_REF = Math.tan(THREE.MathUtils.degToRad(36));   // FOV vertical de referencia: 72°

/** Paletas de los trajes. Cualquier clave se puede sobrescribir con opts.colores. */
export const TRAJES = {
  capitan: {
    nombre: 'Uniforme de capitán',
    manga: 0x2d2560, mangaOscura: 0x1d1840, puno: 0xffd59a,
    guante: 0xded6f7, guanteOscuro: 0xa79dcf,
    torso: 0x2d2560, torsoClaro: 0x3c3283, torsoOscuro: 0x1d1840, cuello: 0x231c4c,
    pantalon: 0x1f1a3e, botas: 0x16121f, suela: 0x9a86ff, cinturon: 0x120e22,
    ribete: 0xb69cff, dorado: 0xffd59a, botaVuelta: 0x262038,
    piel: 0xc8957a, pelo: 0x2a1c16, ojos: 0x17121f,
    gorra: 0x2a2259, gorraBanda: 0x15112b, visera: 0x0e0b18,
    casco: false, cascoColor: 0xf1edf9, visor: 0x2a1f58, junta: 0x5d4d9c, luz: 0x8fe3ff, mochila: 0xd3cbe7,
    reloj: 0x1a1530, pantalla: 0xa98bff, holo: 0xc9b8ff, holoAcento: 0x8fe3ff,
  },
  espacial: {
    nombre: 'Traje espacial',
    manga: 0xd6cee8, mangaOscura: 0xaea3cd, puno: 0xc3a2ff,
    guante: 0xc6bce0, guanteOscuro: 0x5d4d9c,
    torso: 0xd6cee8, torsoClaro: 0xe6e0f3, torsoOscuro: 0xaea3cd, cuello: 0x5d4d9c,
    pantalon: 0xd6cee8, botas: 0xc2b8dc, suela: 0x9a86ff, cinturon: 0x5d4d9c,
    ribete: 0xc3a2ff, dorado: 0xffd59a, botaVuelta: 0xaea3cd,
    piel: 0xc8957a, pelo: 0x2a1c16, ojos: 0x17121f,
    gorra: 0x2a2259, gorraBanda: 0x15112b, visera: 0x0e0b18,
    casco: true, cascoColor: 0xe2dbf0, visor: 0x2a1f58, junta: 0x5d4d9c, luz: 0x8fe3ff, mochila: 0xd3cbe7,
    reloj: 0x2a2342, pantalla: 0xa98bff, holo: 0xc9b8ff, holoAcento: 0x8fe3ff,
  },
};

/** Colores alternativos del traje: coloresDe('capitan', 'noche') da la paleta completa para setTraje o setColores. */
export const TONOS = {
  violeta: { nombre: 'Violeta', muestra: '#4a3da0' },
  noche: { nombre: 'Azul noche', muestra: '#2c5aa8',
    capitan: { manga: 0x1f2f5c, mangaOscura: 0x14203f, torso: 0x1f2f5c, torsoClaro: 0x2c4380, torsoOscuro: 0x14203f, cuello: 0x182650, gorra: 0x1c2b55, ribete: 0x8fd0ff },
    espacial: { ribete: 0x8fd0ff, junta: 0x34589c, cinturon: 0x34589c, cuello: 0x34589c, guanteOscuro: 0x34589c, puno: 0x8fd0ff } },
  granate: { nombre: 'Granate', muestra: '#a03470',
    capitan: { manga: 0x5a1f42, mangaOscura: 0x3a142b, torso: 0x5a1f42, torsoClaro: 0x7c2f5c, torsoOscuro: 0x3a142b, cuello: 0x471834, gorra: 0x4e1b39, ribete: 0xffa0cf },
    espacial: { ribete: 0xffa0cf, junta: 0x9c3f74, cinturon: 0x9c3f74, cuello: 0x9c3f74, guanteOscuro: 0x9c3f74, puno: 0xffa0cf } },
  bosque: { nombre: 'Verde bosque', muestra: '#2f8a78',
    capitan: { manga: 0x1d4a45, mangaOscura: 0x12302d, torso: 0x1d4a45, torsoClaro: 0x2b6b62, torsoOscuro: 0x12302d, cuello: 0x173b37, gorra: 0x1a423d, ribete: 0x8ff0cf },
    espacial: { ribete: 0x8ff0cf, junta: 0x2f8570, cinturon: 0x2f8570, cuello: 0x2f8570, guanteOscuro: 0x2f8570, puno: 0x8ff0cf } },
};
export const coloresDe = (traje, tono = 'violeta') => ({ ...TRAJES[traje], ...(TONOS[tono]?.[traje] || {}) });

function paleta(traje, colores, casco) {
  const tipo = TRAJES[traje] ? traje : 'capitan';
  const p = { ...TRAJES[tipo], ...(colores || {}), tipo };
  if (casco !== undefined && casco !== null) p.casco = !!casco;
  return p;
}

/* ------------------------------------------------------------------ utilidades */

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const suave = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const amort = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const paso01 = (a, b, x) => smooth(clamp((x - a) / (b - a), 0, 1));
const TAU = Math.PI * 2;
const difAng = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };
const frac = x => x - Math.floor(x);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CODO_FP = 0.36;                // de la muñeca al codo, en las manos de primera persona
const EJE_X = V(1, 0, 0), EJE_Y = V(0, 1, 0), ORIGEN = V(), UNO = V(1, 1, 1);
const reducido = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const _v1 = V(), _v2 = V(), _v3 = V(), _v4 = V(), _v5 = V(), _v6 = V(), _v7 = V();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion();
const _e1 = new THREE.Euler(), _e2 = new THREE.Euler();
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
const _bx = V(), _by = V(), _bz = V(), _bm = new THREE.Matrix4();

function M(p, r, s) {
  return new THREE.Matrix4().compose(
    _v1.set(p ? p[0] : 0, p ? p[1] : 0, p ? p[2] : 0),
    _q1.setFromEuler(_e1.set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0)),
    _v2.set(s ? s[0] : 1, s ? s[1] : 1, s ? s[2] : 1));
}

/** Orientación de una mano: −Z local apunta a los dedos, −Y local es la palma. */
function orientar(dedos, palma, out) {
  _bz.copy(dedos).normalize().negate();
  _by.copy(palma).negate();
  _by.addScaledVector(_bz, -_by.dot(_bz));
  if (_by.lengthSq() < 1e-8) _by.set(0, 1, 0).addScaledVector(_bz, -_bz.y);
  _by.normalize();
  _bx.crossVectors(_by, _bz);
  _bm.makeBasis(_bx, _by, _bz);
  return out.setFromRotationMatrix(_bm);
}

/** Orientación de un hueso de miembro: −Y local = dir (exacto), −Z local ≈ frente. */
function orientarEje(dir, frente, out) {
  _by.copy(dir).normalize().negate();
  _bz.copy(frente).negate();
  _bz.addScaledVector(_by, -_bz.dot(_by));
  if (_bz.lengthSq() < 1e-8) { _bz.set(0, 0, 1).addScaledVector(_by, -_by.z); if (_bz.lengthSq() < 1e-8) _bz.set(1, 0, 0); }
  _bz.normalize();
  _bx.crossVectors(_by, _bz);
  _bm.makeBasis(_bx, _by, _bz);
  return out.setFromRotationMatrix(_bm);
}

/** IK de dos huesos: raíz A, objetivo T, largos la/lb, polo = hacia dónde se dobla la articulación. */
function ik2(A, T, la, lb, polo, outB, outC) {
  const d = _v5.subVectors(T, A);
  let L = d.length();
  if (L < 1e-5) { d.set(0, -1, 0); L = 1e-5; } else d.divideScalar(L);
  L = clamp(L, Math.abs(la - lb) + 1e-3, la + lb - 1e-4);
  const cosA = clamp((la * la + L * L - lb * lb) / (2 * la * L), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  const b = _v6.copy(polo).addScaledVector(d, -polo.dot(d));
  if (b.lengthSq() < 1e-8) b.set(0, 0, 1).addScaledVector(d, -d.z);
  b.normalize();
  outB.copy(A).addScaledVector(d, la * cosA).addScaledVector(b, la * sinA);
  outC.copy(A).addScaledVector(d, L);
}

/* ------------------------------------------------------------------ geometría */

/**
 * Taller de low-poly: acumula triángulos con color y pesos de hueso y los funde en una sola geometría.
 *  - pieza(): una primitiva de Three.js pegada a un hueso (hebillas, insignias, luces…).
 *  - loft(): una superficie por secciones (torso, mangas, dedos, botas). Cada sección tiene centro c, semiejes a/b,
 *    forma n (2 = elipse, 4 = caja redondeada) y uno o varios huesos con peso, así codos y rodillas doblan sin cortes.
 *  - tubo(): un cable o ribete que pasa por una lista de puntos.
 * Lo que va con { brillo: true } usa el segundo material, sin luces, y es lo único que resplandece.
 */
class Molde {
  constructor() { this.base = Molde.lote(); this.brillo = Molde.lote(); }
  static lote() { return { p: [], c: [], i: [], w: [] }; }

  static pesos(h) {
    const l = Array.isArray(h) ? h.filter(x => x[1] > 1e-3) : [[h, 1]], i = [0, 0, 0, 0], w = [0, 0, 0, 0];
    let t = 0;
    for (const x of l) t += x[1];
    l.slice(0, 4).forEach(([b, q], k) => { i[k] = b.userData.i; w[k] = q / t; });
    return { i, w };
  }
  tri(lote, a, b, c, color, pa, pb, pc) {
    lote.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (const s of [pa, pb, pc]) { lote.c.push(color.r, color.g, color.b); lote.i.push(...s.i); lote.w.push(...s.w); }
  }
  /** Los colores de brillo se normalizan por luminancia: un ribete dorado y uno lavanda resplandecen igual. */
  color(c, brillo, fuerza = 1) {
    const k = new THREE.Color(c);
    if (brillo) k.multiplyScalar(fuerza / Math.max(0.05, 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b));
    return k;
  }

  pieza(geo, hueso, color, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, lote = o.brillo ? this.brillo : this.base;
    const m = new THREE.Matrix4().multiplyMatrices(hueso.matrixWorld, M(o.p, o.r, o.s));
    const p = g.attributes.position, k = this.color(color, o.brillo, o.fuerza), w = Molde.pesos(hueso), v = [V(), V(), V()];
    const espejo = m.determinant() < 0;
    for (let i = 0; i < p.count; i += 3) {
      for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, i + j).applyMatrix4(m);
      if (espejo) this.tri(lote, v[0], v[2], v[1], k, w, w, w); else this.tri(lote, v[0], v[1], v[2], k, w, w, w);
    }
    geo.dispose(); if (g !== geo) g.dispose();
  }
  caja(w, h, d, hueso, color, o) { this.pieza(new THREE.BoxGeometry(w, h, d), hueso, color, o); }
  cil(rArr, rAb, alto, seg, hueso, color, o) { this.pieza(new THREE.CylinderGeometry(rArr, rAb, alto, seg), hueso, color, o); }
  bola(r, det, hueso, color, o) { this.pieza(new THREE.IcosahedronGeometry(r, det), hueso, color, o); }
  octa(r, hueso, color, o) { this.pieza(new THREE.OctahedronGeometry(r), hueso, color, o); }

  /**
   * ss: [{ c: [x, y, z], a, b, n, h, col, inc }]. o: { eje: 'y' | 'z' | 'x', seg, n, h, color, m, brillo, tapas: [ini, fin], punta, tinte(i, k) }
   * `col` colorea la banda que va de esa sección a la siguiente; `inc` inclina la sección (adelante arriba) en eje y.
   */
  loft(ss, o = {}) {
    const seg = o.seg ?? 8, lote = o.brillo ? this.brillo : this.base, q = V(), f = V(), n1 = V(), n2 = V();
    const pasa = p => (o.m ? p.applyMatrix4(o.m) : p);
    const an = ss.map(s => {
      const e = 2 / (s.n ?? o.n ?? 2.5), ci = Math.cos(s.inc || 0), si = Math.sin(s.inc || 0), pts = [];
      for (let k = 0; k < seg; k++) {
        const t = ((k + 0.5) / seg) * TAU, ct = Math.cos(t), st = Math.sin(t);
        const u = s.a * Math.sign(ct) * Math.pow(Math.abs(ct), e), v = s.b * Math.sign(st) * Math.pow(Math.abs(st), e);
        pts.push(pasa(o.eje === 'z' ? V(s.c[0] + u, s.c[1] + v, s.c[2]) : o.eje === 'x' ? V(s.c[0], s.c[1] + u, s.c[2] + v) : V(s.c[0] + u, s.c[1] - v * si, s.c[2] + v * ci)));
      }
      return { pts, c: pasa(V(...s.c)), w: Molde.pesos(s.h ?? o.h), col: this.color(s.col ?? o.color, o.brillo, o.fuerza) };
    });
    // el sentido de giro de las caras sale de la propia forma: siempre hacia fuera
    const cara = (a, b, c, dentro, k, wa, wb, wc) => {
      n1.subVectors(b, a); n2.subVectors(c, a); f.crossVectors(n1, n2);
      if (f.lengthSq() < 1e-16) return;
      q.copy(a).add(b).add(c).divideScalar(3).sub(dentro);
      if (f.dot(q) >= 0) this.tri(lote, a, b, c, k, wa, wb, wc); else this.tri(lote, a, c, b, k, wa, wc, wb);
    };
    const medio = V();
    for (let i = 0; i < an.length - 1; i++) {
      const A = an[i], B = an[i + 1]; medio.addVectors(A.c, B.c).multiplyScalar(0.5);
      for (let k = 0; k < seg; k++) {
        const k2 = (k + 1) % seg, t = o.tinte?.(i, k, seg), col = t != null ? this.color(t, o.brillo, o.fuerza) : A.col;
        cara(A.pts[k], A.pts[k2], B.pts[k2], medio, col, A.w, A.w, B.w);
        cara(A.pts[k], B.pts[k2], B.pts[k], medio, col, A.w, B.w, B.w);
      }
    }
    const [ini, fin] = o.tapas ?? [true, true];
    for (const [si, x, y] of [[ini, an[0], an[1]], [fin, an[an.length - 1], an[an.length - 2]]]) {
      if (!si) continue;
      const c = x.c.clone().addScaledVector(q.subVectors(x.c, y.c).normalize(), o.punta || 0).clone(), col = x === an[0] ? x.col : y.col;
      medio.copy(y.c);
      for (let k = 0; k < seg; k++) cara(x.pts[k], x.pts[(k + 1) % seg], c, medio, col, x.w, x.w, x.w);
    }
  }

  /** Cable o ribete de radio r por una lista de puntos (en el espacio de o.m o del esqueleto). h: hueso, o función(t, punto) → pesos. */
  tubo(puntos, r, o = {}) {
    const curva = new THREE.CatmullRomCurve3(puntos.map(p => V(...p)), !!o.cerrado), n = o.pasos ?? puntos.length * 3, seg = o.seg ?? 5;
    const marcos = curva.computeFrenetFrames(n, !!o.cerrado), lote = o.brillo ? this.brillo : this.base, col = this.color(o.color, o.brillo, o.fuerza), an = [];
    for (let i = 0; i <= n; i++) {
      const c = curva.getPointAt(i / n), pts = [], w = Molde.pesos(typeof o.h === 'function' ? o.h(i / n, c) : o.h);
      for (let k = 0; k < seg; k++) {
        const t = (k / seg) * TAU, p = c.clone().addScaledVector(marcos.normals[i], Math.cos(t) * r).addScaledVector(marcos.binormals[i], Math.sin(t) * r);
        pts.push(o.m ? p.applyMatrix4(o.m) : p);
      }
      an.push({ pts, w });
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) {
      const k2 = (k + 1) % seg, A = an[i], B = an[i + 1];
      this.tri(lote, A.pts[k], A.pts[k2], B.pts[k2], col, A.w, A.w, B.w); this.tri(lote, A.pts[k], B.pts[k2], B.pts[k], col, A.w, B.w, B.w);
    }
  }

  geometria() {
    const A = this.base, B = this.brillo, n = (A.p.length + B.p.length) / 3, nA = A.p.length / 3, g = new THREE.BufferGeometry();
    const junta = (T, x, y) => { const r = new T(x.length + y.length); r.set(x); r.set(y, x.length); return r; };
    g.setAttribute('position', new THREE.BufferAttribute(junta(Float32Array, A.p, B.p), 3));
    g.setAttribute('color', new THREE.BufferAttribute(junta(Float32Array, A.c, B.c), 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(junta(Uint16Array, A.i, B.i), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(junta(Float32Array, A.w, B.w), 4));
    g.computeVertexNormals();   // sin índice: normales planas, una por cara
    g.addGroup(0, nA, 0);
    if (n > nA) g.addGroup(nA, n - nA, 1);
    this.base = Molde.lote(); this.brillo = Molde.lote();
    return g;
  }
}

/** z de la cara delantera de un loft de eje y en el punto (x, y): para pegar botones, cintas y placas a la ropa. */
function frenteDe(ss, x, y, aire = 0.002) {
  let i = 0;
  while (i < ss.length - 2 && y > ss[i + 1].c[1]) i++;
  const A = ss[i], B = ss[i + 1], t = clamp((y - A.c[1]) / (B.c[1] - A.c[1] || 1), 0, 1);
  const a = lerp(A.a, B.a, t), b = lerp(A.b, B.b, t), n = lerp(A.n ?? 2.5, B.n ?? 2.5, t), z = lerp(A.c[2], B.c[2], t);
  return z - b * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x) / a), n)), 1 / n) - aire;
}

function nuevoHueso(nombre, padre, lista, p, q) {
  const b = new THREE.Bone();
  b.name = nombre;
  if (p) b.position.set(p[0], p[1], p[2]);
  if (q) b.quaternion.copy(q);
  padre.add(b);
  b.userData.i = lista.length;
  lista.push(b);
  b.updateWorldMatrix(true, false);
  return b;
}

/* ------------------------------------------------------------------ manos */

// Mano derecha con la palma hacia abajo y los dedos hacia −Z: el pulgar queda en −X.
const DEDOS = [
  { x: -0.0290, y: 0.0010, z: -0.0920, l: [0.040, 0.025, 0.021], g: 0.0096, abre: 0.10 },
  { x: -0.0098, y: 0.0025, z: -0.0965, l: [0.044, 0.028, 0.022], g: 0.0099, abre: 0.03 },
  { x: 0.0092, y: 0.0015, z: -0.0935, l: [0.041, 0.026, 0.021], g: 0.0095, abre: -0.045 },
  { x: 0.0272, y: -0.0010, z: -0.0860, l: [0.032, 0.021, 0.018], g: 0.0084, abre: -0.13 },
];
const PULGAR = { p: [-0.0290, -0.0060, -0.0260], dir: [-0.62, -0.22, -0.75], flex: [0.66, -0.74, 0.05], l: [0.040, 0.031, 0.026], g: 0.0112 };

/** Guante completo sobre el hueso `mano`: palma, cuatro dedos y pulgar con tres falanges cada uno. */
function construirMano(m, huesos, mano, lado, pal, k = 1) {
  const L = lado, gl = pal.guante, go = pal.guanteOscuro, esp = pal.tipo === 'espacial', W = mano.matrixWorld;
  // palma: ancha en los nudillos
  m.loft([
    { c: [0, 0, 0.012], a: 0.0300 * k, b: 0.0205 * k },
    { c: [0, 0, -0.010], a: 0.0320 * k, b: 0.0195 * k },
    { c: [-0.0015 * L, -0.0005, -0.034], a: 0.0385 * k, b: 0.0185 * k },
    { c: [-0.0005 * L, 0.0003, -0.064], a: 0.0410 * k, b: 0.0165 * k },
    { c: [-0.0005 * L, 0.0010, -0.088], a: 0.0405 * k, b: 0.0142 * k },
    { c: [-0.0005 * L, 0.0008, -0.104], a: 0.0365 * k, b: 0.0100 * k },
  ], { eje: 'z', seg: 12, n: 2.9, h: mano, color: gl, m: W });
  // eminencia del pulgar
  m.loft([
    { c: [-0.0140 * L, -0.0070, -0.004], a: 0.0100 * k, b: 0.0090 * k },
    { c: [-0.0215 * L, -0.0085, -0.024], a: 0.0165 * k, b: 0.0125 * k },
    { c: [-0.0265 * L, -0.0085, -0.044], a: 0.0135 * k, b: 0.0105 * k },
    { c: [-0.0270 * L, -0.0060, -0.060], a: 0.0060 * k, b: 0.0055 * k },
  ], { eje: 'z', seg: 7, n: 2.2, h: mano, color: gl, m: W });
  // refuerzo del dorso, con costuras
  m.loft([
    { c: [0.0005 * L, 0.0150 * k, -0.026], a: 0.0190 * k, b: 0.0035 },
    { c: [0.0005 * L, 0.0163 * k, -0.034], a: 0.0245 * k, b: 0.0045 },
    { c: [0.0005 * L, 0.0150 * k, -0.066], a: 0.0275 * k, b: 0.0045 },
    { c: [0.0005 * L, 0.0135 * k, -0.076], a: 0.0240 * k, b: 0.0030 },
  ], { eje: 'z', seg: 8, n: 3.4, h: mano, color: go, m: W });
  m.caja((esp ? 0.036 : 0.022) * k, 0.0022, 0.0030, mano, pal.ribete, { p: [0.0005 * L, 0.0204 * k, -0.045], brillo: true });
  if (esp) m.caja(0.036 * k, 0.0022, 0.0030, mano, pal.ribete, { p: [0.0005 * L, 0.0196 * k, -0.054], brillo: true });

  const dedo = (h, l, g, plano) => {
    // secciones a lo largo del dedo; en cada nudillo se reparten el peso las dos falanges
    const M0 = h[0].matrixWorld, z1 = -l[0], z2 = z1 - l[1], z3 = z2 - l[2], b = plano;
    m.loft([
      { c: [0, -0.001, 0.014], a: g * 0.95, b: g * b * 0.95, h: [[mano, 0.75], [h[0], 0.25]] },
      { c: [0, 0, 0.001], a: g * 1.04, b: g * b * 1.04, h: [[mano, 0.35], [h[0], 0.65]] },
      { c: [0, 0, z1 * 0.45], a: g * 0.96, b: g * b * 0.96, h: h[0] },
      { c: [0, 0, z1 + 0.0065], a: g * 0.98, b: g * b * 0.98, h: [[h[0], 0.85], [h[1], 0.15]] },
      { c: [0, 0.0006, z1], a: g * 1.03, b: g * b * 1.03, h: [[h[0], 0.5], [h[1], 0.5]] },
      { c: [0, 0, z1 - 0.0065], a: g * 0.95, b: g * b * 0.95, h: [[h[0], 0.15], [h[1], 0.85]] },
      { c: [0, 0, z2 + 0.0055], a: g * 0.91, b: g * b * 0.90, h: [[h[1], 0.85], [h[2], 0.15]] },
      { c: [0, 0.0004, z2], a: g * 0.95, b: g * b * 0.94, h: [[h[1], 0.5], [h[2], 0.5]] },
      { c: [0, 0, z2 - 0.0055], a: g * 0.88, b: g * b * 0.86, h: [[h[1], 0.15], [h[2], 0.85]] },
      { c: [0, -0.0004, z3 + 0.0075], a: g * 0.82, b: g * b * 0.78, h: h[2] },
      { c: [0, -0.0010, z3 + 0.0020], a: g * 0.56, b: g * b * 0.52, h: h[2] },
    ], { eje: 'z', seg: 8, n: 2.3, color: gl, m: M0, tapas: [false, true], punta: 0.0022 });
  };
  const dedos = DEDOS.map((d, i) => {
    const f0 = nuevoHueso('dedo' + i, mano, huesos, [d.x * L * k, d.y, d.z]);
    const f1 = nuevoHueso('dedo' + i + 'b', f0, huesos, [0, 0, -d.l[0]]);
    const f2 = nuevoHueso('dedo' + i + 'c', f1, huesos, [0, 0, -d.l[1]]);
    const g = d.g * k;
    dedo([f0, f1, f2], d.l, g, 0.94);
    // placa del nudillo y de la primera falange
    m.loft([
      { c: [0, g * 0.84, 0.0085], a: g * 0.42, b: 0.0018 }, { c: [0, g * 0.98, 0.003], a: g * 0.66, b: 0.0030 },
      { c: [0, g * 0.90, -0.0075], a: g * 0.62, b: 0.0028 }, { c: [0, g * 0.78, -0.0125], a: g * 0.40, b: 0.0016 },
    ], { eje: 'z', seg: 6, n: 2.6, h: f0, color: go, m: f0.matrixWorld });
    if (esp) m.loft([
      { c: [0, g * 0.80, -d.l[0] * 0.40], a: g * 0.55, b: 0.0020 }, { c: [0, g * 0.82, -d.l[0] * 0.80], a: g * 0.55, b: 0.0020 },
    ], { eje: 'z', seg: 6, n: 3, h: f0, color: go, m: f0.matrixWorld });
    return [f0, f1, f2];
  });
  const qP = orientar(_v3.set(PULGAR.dir[0] * L, PULGAR.dir[1], PULGAR.dir[2]), _v4.set(PULGAR.flex[0] * L, PULGAR.flex[1], PULGAR.flex[2]), new THREE.Quaternion());
  const p0 = nuevoHueso('pulgar', mano, huesos, [PULGAR.p[0] * L * k, PULGAR.p[1], PULGAR.p[2]], qP);
  const p1 = nuevoHueso('pulgarb', p0, huesos, [0, 0, -PULGAR.l[0]]);
  const p2 = nuevoHueso('pulgarc', p1, huesos, [0, 0, -PULGAR.l[1]]);
  dedo([p0, p1, p2], PULGAR.l, PULGAR.g * k, 0.9);
  return { dedos, pulgar: [p0, p1, p2], qPulgar: qP.clone(), lado };
}

/** Curvas de los dedos: [índice, corazón, anular, meñique, pulgar], 0 = estirado, 1 = cerrado. */
const FORMAS = {
  relajada: [0.26, 0.31, 0.37, 0.43, 0.22],
  puno: [1, 1, 1, 1, 0.9],
  senalar: [0.02, 0.9, 0.95, 0.97, 0.72],
  abierta: [0.06, 0.05, 0.06, 0.08, 0.06],
  agarre: [0.40, 0.44, 0.47, 0.5, 0.25],
  pulgar: [1, 1, 1, 1, 0],
  palma: [0.03, 0.02, 0.03, 0.05, 0.12],
  reloj: [0.3, 0.36, 0.42, 0.48, 0.3],
  carrera: [0.72, 0.78, 0.83, 0.86, 0.55],
  caricia: [0.15, 0.13, 0.15, 0.2, 0.22],
  ofrecer: [0.24, 0.18, 0.2, 0.28, 0.12],
  volante: [0.74, 0.77, 0.8, 0.83, 0.5],
};

function aplicarDedos(r, c) {
  const L = r.lado;
  for (let f = 0; f < 4; f++) {
    const d = r.dedos[f], cc = c[f];
    d[0].rotation.set(-cc * 1.42, DEDOS[f].abre * L * (1 - cc), 0);
    d[1].rotation.set(-cc * 1.58, 0, 0);
    d[2].rotation.set(-cc * 1.05, 0, 0);
  }
  const p = r.pulgar, cp = c[4];
  p[0].quaternion.copy(r.qPulgar).multiply(_q4.setFromEuler(_e2.set(-cp * 0.45, -cp * 0.42 * L, 0)));
  p[1].rotation.set(-cp * 0.8, 0, 0);
  p[2].rotation.set(-cp * 0.95, 0, 0);
}

/* ------------------------------------------------------------------ materiales */

/**
 * Tela y guantes: PBR de caras planas con dos retoques al final del shader.
 *  - Una rodilla suave recorta la luz muy fuerte, para que un guante claro bajo una lámpara no se queme ni dispare el bloom.
 *  - Un borde violeta tenue separa la silueta del fondo en salas oscuras.
 * Lo que brilla (ribetes, luces) va en un segundo material sin iluminación.
 */
function materiales(emisivo, borde = 0.2) {
  const base = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.64, metalness: 0.05, emissive: emisivo });
  const uBorde = { value: new THREE.Color(0x9a86ff).multiplyScalar(borde) };
  base.onBeforeCompile = sh => {
    sh.uniforms.cfBorde = uBorde;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 cfBorde;')
      .replace('#include <opaque_fragment>', `
        outgoingLight += cfBorde * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
        float cfMax = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
        if (cfMax > 0.34) { float x = cfMax - 0.34; outgoingLight *= (0.34 + 0.44 * x / (x + 1.1)) / cfMax; }
        #include <opaque_fragment>`);
  };
  base.customProgramCacheKey = () => 'cuerpo-fps';
  return { base, brillo: new THREE.MeshBasicMaterial({ vertexColors: true }) };
}

/**
 * Dibuja un objeto en la franja más cercana del z-buffer, solo para la cámara del jugador: así las manos nunca
 * atraviesan una pared ni un mueble. No borra ni altera la profundidad del resto, de modo que los efectos que la
 * leen (oclusión ambiental, reflejos, niebla) siguen bien. Devuelve una función que lo deja como estaba.
 */
function alFrente(obj, camara) {
  const antes = obj.onBeforeRender, despues = obj.onAfterRender;
  obj.onBeforeRender = function (renderer, escena, cam, ...r) {
    antes.call(this, renderer, escena, cam, ...r);
    if (cam === camara) renderer.getContext().depthRange(0, FRANJA);
  };
  obj.onAfterRender = function (renderer, escena, cam, ...r) {
    if (cam === camara) renderer.getContext().depthRange(0, 1);
    despues.call(this, renderer, escena, cam, ...r);
  };
  return () => { obj.onBeforeRender = antes; obj.onAfterRender = despues; };
}

/** Sombra de contacto: una mancha suave en el suelo. No necesita luces con sombras. La textura se comparte. */
let texSombra = null, usosSombra = 0;
function crearSombra(capa) {
  if (!texSombra) {
    const n = 64, d = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const r = Math.hypot((x + 0.5) / n * 2 - 1, (y + 0.5) / n * 2 - 1);
      d[(y * n + x) * 4 + 3] = Math.round(255 * Math.pow(smooth(clamp(1 - r, 0, 1)), 1.15));
    }
    texSombra = new THREE.DataTexture(d, n, n);
    texSombra.magFilter = texSombra.minFilter = THREE.LinearFilter;
    texSombra.needsUpdate = true;
  }
  usosSombra++;
  const mat = new THREE.MeshBasicMaterial({ map: texSombra, color: 0x000000, transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat);
  malla.name = 'cuerpo-sombra';
  malla.layers.set(capa);
  malla.renderOrder = -1;
  malla.userData.soltar = () => { malla.geometry.dispose(); mat.dispose(); if (--usosSombra <= 0 && texSombra) { texSombra.dispose(); texSombra = null; usosSombra = 0; } };
  return malla;
}

/* ------------------------------------------------------------------ por partes */

// Los constructores largos son generadores: cada `yield` es un sitio donde se puede soltar la página. deCorrido los hace
// de un tirón, y porPartes, en tandas de `ms`. Entre tanda y tanda, un MessageChannel: no espera nada y no necesita
// fotogramas, así que también avanza con la página oculta.
const deCorrido = g => { let r; do r = g.next(); while (!r.done); return r.value; };
const respiro = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
async function porPartes(g, ms = 8) {
  let r, t = performance.now();
  while (!(r = g.next()).done) if (performance.now() - t > ms) { await respiro(); t = performance.now(); }
  return r.value;
}

/* ------------------------------------------------------------------ brazos en primera persona */

function* hacerBrazoFP(lado, pal, mats) {
  const L = lado, esp = pal.tipo === 'espacial', k = esp ? 1.1 : 1;
  const huesos = [], tmp = new THREE.Group();
  const ante = nuevoHueso('antebrazo', tmp, huesos);
  const mano = nuevoHueso('mano', ante, huesos);
  const m = new Molde(), Z = { eje: 'z', h: ante };
  const zReloj = esp ? 0.104 : 0.146;
  let rReloj;   // altura de la esfera del reloj sobre el eje del antebrazo
  if (!esp) {
    // caña del guante, metida en la manga
    m.loft([
      { c: [0, 0, 0.004], a: 0.0305, b: 0.0215, h: mano }, { c: [0, 0, 0.018], a: 0.0312, b: 0.0232, h: [[mano, 0.5], [ante, 0.5]] },
      { c: [0, 0, 0.040], a: 0.0335, b: 0.0275, h: ante }, { c: [0, 0, 0.060], a: 0.0345, b: 0.0300, h: ante },
    ], { ...Z, seg: 10, n: 2.4, color: pal.guante });
    m.loft([{ c: [0, 0, 0.030], a: 0.0348, b: 0.0282 }, { c: [0, 0, 0.037], a: 0.0354, b: 0.0290 }], { ...Z, seg: 10, n: 2.4, color: pal.guanteOscuro });
    // manga: vuelta del puño, dos galones y pliegues hacia el codo
    m.loft([
      { c: [0, 0.001, 0.043], a: 0.0395, b: 0.0355, col: pal.mangaOscura }, { c: [0, 0.001, 0.046], a: 0.0415, b: 0.0375, col: pal.mangaOscura },
      { c: [0, 0.001, 0.112], a: 0.0435, b: 0.0398, col: pal.mangaOscura }, { c: [0, 0.001, 0.116], a: 0.0412, b: 0.0378, col: pal.manga },
      { c: [0, 0.001, 0.150], a: 0.0435, b: 0.0405, col: pal.manga }, { c: [0, 0.002, 0.168], a: 0.0418, b: 0.0388, col: pal.manga },
      { c: [0, 0.002, 0.215], a: 0.0468, b: 0.0440, col: pal.manga }, { c: [0, 0.002, 0.238], a: 0.0448, b: 0.0422, col: pal.manga },
      { c: [0, 0.001, 0.310], a: 0.0510, b: 0.0480, col: pal.manga }, { c: [0, 0, 0.460], a: 0.0540, b: 0.0520, col: pal.manga }, { c: [0, 0, 0.900], a: 0.0580, b: 0.0560, col: pal.manga },
    ], { ...Z, seg: 12, n: 2.5, tapas: [true, false] });
    for (const z of [0.060, 0.074]) m.loft([{ c: [0, 0.001, z], a: 0.0430, b: 0.0390 }, { c: [0, 0.001, z + 0.005], a: 0.0432, b: 0.0392 }], { ...Z, seg: 12, n: 2.5, color: pal.puno, brillo: true, fuerza: 0.62 });
    m.loft([{ c: [0, 0.001, 0.1125], a: 0.0438, b: 0.0401 }, { c: [0, 0.001, 0.1150], a: 0.0438, b: 0.0401 }], { ...Z, seg: 12, n: 2.5, color: pal.ribete, brillo: true, fuerza: 0.5 });
    rReloj = 0.0405;
  } else {
    m.loft([
      { c: [0, 0, 0.004], a: 0.0350, b: 0.0260, h: mano }, { c: [0, 0, 0.016], a: 0.0375, b: 0.0300, h: [[mano, 0.5], [ante, 0.5]] },
      { c: [0, 0, 0.030], a: 0.0405, b: 0.0355, h: ante },
    ], { ...Z, seg: 10, n: 2.4, color: pal.junta });
    // aro de cierre del guante
    m.loft([{ c: [0, 0, 0.026], a: 0.0455, b: 0.0410 }, { c: [0, 0, 0.030], a: 0.0490, b: 0.0445 }, { c: [0, 0, 0.050], a: 0.0490, b: 0.0445 }, { c: [0, 0, 0.054], a: 0.0460, b: 0.0420 }], { ...Z, seg: 12, n: 2.3, color: pal.junta });
    m.loft([{ c: [0, 0, 0.0385], a: 0.0496, b: 0.0451 }, { c: [0, 0, 0.0420], a: 0.0496, b: 0.0451 }], { ...Z, seg: 12, n: 2.3, color: pal.ribete, brillo: true, fuerza: 0.8 });
    // manga presurizada: tramos blancos abombados entre bandas
    m.loft([
      { c: [0, 0.001, 0.052], a: 0.0450, b: 0.0418, col: pal.manga }, { c: [0, 0.001, 0.066], a: 0.0482, b: 0.0450, col: pal.manga },
      { c: [0, 0.001, 0.140], a: 0.0510, b: 0.0480, col: pal.manga }, { c: [0, 0.001, 0.156], a: 0.0480, b: 0.0452, col: pal.mangaOscura },
      { c: [0, 0.001, 0.168], a: 0.0480, b: 0.0452, col: pal.manga }, { c: [0, 0.001, 0.182], a: 0.0532, b: 0.0505, col: pal.manga },
      { c: [0, 0.001, 0.290], a: 0.0572, b: 0.0545, col: pal.manga }, { c: [0, 0.001, 0.310], a: 0.0535, b: 0.0510, col: pal.junta },
      { c: [0, 0.001, 0.328], a: 0.0580, b: 0.0555, col: pal.junta }, { c: [0, 0.001, 0.346], a: 0.0540, b: 0.0515, col: pal.junta },
      { c: [0, 0, 0.460], a: 0.0600, b: 0.0580, col: pal.manga }, { c: [0, 0, 0.900], a: 0.0640, b: 0.0620, col: pal.manga },
    ], { ...Z, seg: 12, n: 2.5, tapas: [true, false] });
    if (L > 0) {   // panel de mandos del antebrazo derecho
      m.caja(0.040, 0.012, 0.074, ante, pal.mangaOscura, { p: [0, 0.0495, 0.104] });
      m.caja(0.030, 0.003, 0.022, ante, pal.pantalla, { p: [0, 0.0560, 0.086], brillo: true, fuerza: 0.35 });
      for (const [x, z, c] of [[-0.010, 0.112, pal.luz], [0, 0.112, pal.ribete], [0.010, 0.112, pal.dorado]]) m.caja(0.006, 0.003, 0.006, ante, c, { p: [x, 0.0560, z], brillo: true, fuerza: 0.7 });
    }
    rReloj = 0.0500;
  }
  yield;
  let pantalla = null;
  if (L < 0) {   // holo-reloj de la muñeca izquierda
    const z = zReloj;
    m.loft([
      { c: [0, 0.001, z - 0.014], a: rReloj + 0.0035, b: rReloj + 0.0005 }, { c: [0, 0.001, z - 0.011], a: rReloj + 0.0050, b: rReloj + 0.0020 },
      { c: [0, 0.001, z + 0.011], a: rReloj + 0.0055, b: rReloj + 0.0025 }, { c: [0, 0.001, z + 0.014], a: rReloj + 0.0040, b: rReloj + 0.0010 },
    ], { ...Z, seg: 12, n: 2.5, color: pal.reloj });
    // caja achaflanada con bisel
    m.loft([
      { c: [0, rReloj - 0.004, z], a: 0.0215, b: 0.0250, n: 5 }, { c: [0, rReloj + 0.0050, z], a: 0.0255, b: 0.0290, n: 5 },
      { c: [0, rReloj + 0.0100, z], a: 0.0255, b: 0.0290, n: 5 }, { c: [0, rReloj + 0.0128, z], a: 0.0225, b: 0.0260, n: 5 },
    ], { eje: 'y', h: ante, seg: 12, color: pal.reloj });
    m.loft([{ c: [0, rReloj + 0.0070, z], a: 0.0262, b: 0.0297, n: 5 }, { c: [0, rReloj + 0.0082, z], a: 0.0262, b: 0.0297, n: 5 }], { eje: 'y', h: ante, seg: 12, color: pal.ribete, brillo: true, fuerza: 0.6, tapas: [false, false] });
    m.caja(0.004, 0.005, 0.010, ante, pal.dorado, { p: [0.0268, rReloj + 0.0070, z] });
    pantalla = new THREE.Mesh(new THREE.PlaneGeometry(0.0430, 0.0375), new THREE.MeshBasicMaterial());
    pantalla.position.set(0, rReloj + 0.0133, z);
    pantalla.rotation.set(-Math.PI / 2, 0, Math.PI / 2);   // las 12 miran hacia fuera: se lee con el antebrazo cruzado
    pantalla.frustumCulled = false;
    pantalla.layers.set(CAPAS.primeraPersona);
    ante.add(pantalla);
  }
  yield;
  const dm = construirMano(m, huesos, mano, L, pal, k);
  tmp.updateMatrixWorld(true); yield;
  const esq = new THREE.Skeleton(huesos);
  const malla = new THREE.SkinnedMesh(m.geometria(), [mats.base, mats.brillo]);
  malla.name = L > 0 ? 'mano-derecha' : 'mano-izquierda';
  malla.add(ante);
  malla.bind(esq, new THREE.Matrix4());
  malla.frustumCulled = false;
  malla.layers.set(CAPAS.primeraPersona);
  yield;
  return { malla, ante, mano, ...dm, pantalla, anclaReloj: V(0, rReloj + 0.0133, zReloj) };
}

/* ------------------------------------------------------------------ cuerpo completo */

const Q_MANO_D = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)));
const Q_MANO_I = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0)));
// Juntas en reposo (metros, altura de ojos 1,65). El cuerpo mira a −Z y su derecha es +X.
const J = {
  pelvis: 0.94, torso: 1.04, pecho: 1.24, cuello: 1.47, cabeza: 1.53,
  hombroX: 0.180, hombroY: 1.415, brazo: 0.280, ante: 0.255,
  caderaX: 0.090, caderaY: 0.92, muslo: 0.43, pierna: 0.41, tobillo: 0.08,
};

/** Visera curva de la gorra: media luna inclinada hacia delante. */
function visera(ancho, fondo, vuelo, caida) {
  const n = 10, p = [], P2 = (t, r, y) => [Math.sin(t) * (ancho + r * Math.abs(Math.sin(t)) * 0.4), y, -Math.cos(t) * (fondo + r)];
  const at = i => -1.18 + (2.36 * i) / n, borde = i => { const t = at(i); return P2(t, vuelo * Math.pow(Math.max(0, Math.cos(t * 1.25)), 0.55), -caida * Math.pow(Math.max(0, Math.cos(t * 1.25)), 0.6)); };
  const q = (a, b, c, d) => p.push(...a, ...b, ...c, ...a, ...c, ...d), baja = v => [v[0], v[1] - 0.005, v[2]];
  for (let i = 0; i < n; i++) {
    const a = P2(at(i), 0, 0), b = P2(at(i + 1), 0, 0), c = borde(i + 1), d = borde(i);
    q(a, d, c, b); q(baja(a), baja(b), baja(c), baja(d)); q(d, baja(d), baja(c), c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
  return g;
}

function* hacerCuerpo(pal, mats, capaInf, capaSup) {
  const esp = pal.tipo === 'espacial', casco = !!pal.casco, P = pal;
  const raiz = new THREE.Group();
  raiz.name = 'cuerpo-fps:cuerpo';
  const huesos = [];
  const R = nuevoHueso('raiz', raiz, huesos);
  const H = (n, p, q) => nuevoHueso(n, R, huesos, p, q);
  const b = {
    pelvis: H('pelvis', [0, J.pelvis, 0]), torso: H('torso', [0, J.torso, 0]), pecho: H('pecho', [0, J.pecho, 0]),
    cuello: H('cuello', [0, J.cuello, 0]), cabeza: H('cabeza', [0, J.cabeza, 0]), parpados: null,
    brazo: [], ante: [], mano: [], muslo: [], pierna: [], pie: [],
  };
  for (const L of [1, -1]) {
    const i = L > 0 ? 0 : 1, x = J.hombroX * L, cx = J.caderaX * L;
    b.brazo[i] = H('brazo' + i, [x, J.hombroY, 0]);
    b.ante[i] = H('ante' + i, [x, J.hombroY - J.brazo, 0]);
    b.mano[i] = H('mano' + i, [x, J.hombroY - J.brazo - J.ante, 0], L > 0 ? Q_MANO_D : Q_MANO_I);
    b.muslo[i] = H('muslo' + i, [cx, J.caderaY, 0]);
    b.pierna[i] = H('pierna' + i, [cx, J.caderaY - J.muslo, 0]);
    b.pie[i] = H('pie' + i, [cx, J.tobillo, 0]);
  }
  b.parpados = nuevoHueso('parpados', b.cabeza, huesos);
  const inf = new Molde(), sup = new Molde();   // inf: piernas y tronco (también se ven al mirar abajo). sup: brazos y cabeza (solo espejos)
  const hTronco = y => {
    if (y < 1.04) { const t = paso01(0.95, 1.04, y); return [[b.pelvis, 1 - t], [b.torso, t]]; }
    const t = paso01(1.08, 1.24, y); return [[b.torso, 1 - t], [b.pecho, t]];
  };
  const tronco = f => f.map(([y, a, bb, z, n, col]) => ({ c: [0, y, z || 0], a, b: bb, n: n ?? 2.7, h: hTronco(y), col }));
  // cinta vertical pegada a la ropa: x(y) da la posición horizontal
  const cinta = (m, ss, ys, x, w, g, color, o = {}) => m.loft(ys.map(y => { const xx = typeof x === 'function' ? x(y) : x; return { c: [xx, y, frenteDe(ss, xx, y, o.aire ?? 0.001)], a: w / 2, b: g, n: 20, h: hTronco(y) }; }), { seg: 4, color, ...o });

  /* ---- caderas y piernas ---- */
  const kp = esp ? 1.17 : 1;
  inf.loft([
    { c: [0, 0.800, 0.004], a: 0.085 * kp, b: 0.080 * kp }, { c: [0, 0.835, 0.004], a: 0.140 * kp, b: 0.102 * kp },
    { c: [0, 0.900, 0.004], a: 0.163 * kp, b: 0.112 * kp }, { c: [0, 0.985, 0.002], a: 0.150 * kp, b: 0.102 * kp },
  ], { seg: 12, n: 2.6, h: b.pelvis, color: P.pantalon, tapas: [true, false] });
  for (const L of [1, -1]) {
    const i = L > 0 ? 0 : 1, x = J.caderaX * L, mu = b.muslo[i], pi = b.pierna[i], pe = b.pie[i], e = kp;
    const S = (y, a, bb, h, col, z = 0, dx = 0) => ({ c: [x + dx * L, y, z], a: a * e, b: bb * e, h, col });
    const rodilla = [[mu, 0.5], [pi, 0.5]];
    if (!esp) {
      inf.loft([
        S(0.915, 0.074, 0.088, [[b.pelvis, 0.5], [mu, 0.5]], null, 0.002, -0.002), S(0.835, 0.079, 0.091, mu, null, 0.002, 0.003), S(0.730, 0.074, 0.083, mu, null, 0, 0.002),
        S(0.610, 0.064, 0.071, mu), S(0.545, 0.0595, 0.066, [[mu, 0.85], [pi, 0.15]]), S(0.490, 0.057, 0.064, rodilla, null, -0.003),
        S(0.440, 0.0550, 0.061, [[mu, 0.15], [pi, 0.85]]), S(0.380, 0.0560, 0.062, pi, null, 0.004),
      ], { seg: 10, n: 2.4, color: P.pantalon, tapas: [false, false] });
      // raya del pantalón
      inf.loft([[0.90, 0.0815], [0.835, 0.0835], [0.73, 0.0775], [0.61, 0.0655], [0.545, 0.0608], [0.49, 0.0583], [0.43, 0.0560]].map(([y, d]) => ({ c: [x + d * L, y, 0], a: 0.0020, b: 0.0050, n: 20, h: y > 0.545 ? mu : y > 0.5 ? [[mu, 0.8], [pi, 0.2]] : y > 0.47 ? rodilla : [[mu, 0.15], [pi, 0.85]] })), { seg: 4, color: P.ribete, brillo: true, fuerza: 0.55 });
      // bota alta con vuelta
      inf.loft([
        S(0.432, 0.0600, 0.0665, pi, P.botaVuelta), S(0.426, 0.0660, 0.0725, pi, P.botaVuelta), S(0.372, 0.0645, 0.0710, pi, P.botaVuelta), S(0.368, 0.0610, 0.0680, pi, P.botas, 0.003),
        S(0.300, 0.0605, 0.0680, pi, P.botas, 0.006), S(0.210, 0.0525, 0.0585, pi, P.botas, 0.005), S(0.140, 0.0475, 0.0530, pi, P.botas, 0.004),
        S(0.095, 0.0470, 0.0540, [[pi, 0.5], [pe, 0.5]], P.botas, 0.004), S(0.060, 0.0480, 0.0580, pe, P.botas, 0.004),
      ], { seg: 10, n: 2.3 });
      inf.loft([S(0.3715, 0.0652, 0.0718, pi), S(0.3680, 0.0652, 0.0718, pi)], { seg: 10, n: 2.3, color: P.ribete, brillo: true, fuerza: 0.7, tapas: [false, false] });
    } else {
      inf.loft([
        S(0.915, 0.074, 0.088, [[b.pelvis, 0.5], [mu, 0.5]], P.junta, 0.002, -0.002), S(0.880, 0.079, 0.092, [[b.pelvis, 0.3], [mu, 0.7]], P.junta), S(0.855, 0.073, 0.086, mu, P.pantalon),
        S(0.840, 0.081, 0.092, mu, P.pantalon), S(0.720, 0.077, 0.086, mu, P.pantalon), S(0.600, 0.068, 0.075, mu, P.pantalon), S(0.570, 0.061, 0.068, mu, P.junta),
        S(0.548, 0.067, 0.074, [[mu, 0.85], [pi, 0.15]], P.junta), S(0.528, 0.060, 0.067, [[mu, 0.7], [pi, 0.3]], P.junta), S(0.508, 0.066, 0.073, [[mu, 0.55], [pi, 0.45]], P.junta), S(0.490, 0.060, 0.067, rodilla, P.junta),
        S(0.470, 0.066, 0.073, [[mu, 0.4], [pi, 0.6]], P.junta), S(0.450, 0.060, 0.067, [[mu, 0.2], [pi, 0.8]], P.junta), S(0.425, 0.064, 0.071, pi, P.pantalon), S(0.360, 0.065, 0.073, pi, P.pantalon, 0.004), S(0.330, 0.062, 0.069, pi, P.junta, 0.004),
      ], { seg: 10, n: 2.4, tapas: [false, false] });
      // rodillera
      inf.loft([
        { c: [x, 0.560, -0.062], a: 0.026, b: 0.010 }, { c: [x, 0.535, -0.074], a: 0.041, b: 0.016 }, { c: [x, 0.480, -0.080], a: 0.044, b: 0.018 }, { c: [x, 0.435, -0.072], a: 0.030, b: 0.012 },
      ], { seg: 8, n: 3, h: [[mu, 0.35], [pi, 0.65]], color: P.torsoOscuro });
      inf.loft([
        S(0.345, 0.0640, 0.0710, pi, P.botas, 0.004), S(0.338, 0.0700, 0.0770, pi, P.botas, 0.004), S(0.250, 0.0660, 0.0730, pi, P.botas, 0.005), S(0.160, 0.0580, 0.0650, pi, P.botas, 0.004),
        S(0.105, 0.0550, 0.0630, [[pi, 0.5], [pe, 0.5]], P.botas, 0.004), S(0.062, 0.0550, 0.0640, pe, P.botas, 0.004),
      ], { seg: 10, n: 2.3 });
      inf.loft([S(0.330, 0.0704, 0.0775, pi, null, 0.004), S(0.325, 0.0704, 0.0775, pi, null, 0.004)], { seg: 10, n: 2.3, color: P.ribete, brillo: true, fuerza: 0.7, tapas: [false, false] });
    }
    // pie y suela
    const T = (z, a, bb, y) => ({ c: [x, y, z], a: a * (esp ? 1.12 : 1), b: bb * (esp ? 1.08 : 1) });
    inf.loft([T(0.076, 0.026, 0.024, 0.044), T(0.058, 0.040, 0.040, 0.054), T(0.010, 0.0445, 0.052, 0.062), T(-0.040, 0.0450, 0.044, 0.056), T(-0.095, 0.0485, 0.031, 0.044), T(-0.145, 0.0460, 0.026, 0.040), T(-0.178, 0.0340, 0.021, 0.036), T(-0.192, 0.0180, 0.013, 0.031)],
      { eje: 'z', seg: 10, n: 2.7, h: pe, color: P.botas });
    inf.loft([T(0.080, 0.027, 0.0085, 0.0095), T(0.060, 0.0420, 0.0095, 0.0095), T(0.005, 0.0440, 0.0095, 0.0095), T(-0.050, 0.0455, 0.0095, 0.0095), T(-0.100, 0.0505, 0.0095, 0.0095), T(-0.150, 0.0475, 0.0095, 0.0095), T(-0.184, 0.0340, 0.0090, 0.0100), T(-0.198, 0.0170, 0.0070, 0.0110)],
      { eje: 'z', seg: 8, n: 6, h: pe, color: P.suela });
    inf.loft([T(0.0805, 0.0285, 0.0014, 0.0205), T(0.060, 0.0432, 0.0014, 0.0205), T(0.005, 0.0452, 0.0014, 0.0205), T(-0.050, 0.0468, 0.0014, 0.0205), T(-0.100, 0.0516, 0.0014, 0.0205), T(-0.150, 0.0486, 0.0014, 0.0205), T(-0.184, 0.0352, 0.0014, 0.0205), T(-0.199, 0.0180, 0.0014, 0.0205)],
      { eje: 'z', seg: 8, n: 6, h: pe, color: P.ribete, brillo: true, fuerza: esp ? 0.8 : 0.45 });
    yield;
  }

  /* ---- tronco ---- */
  let ropa;
  if (!esp) {
    // guerrera entallada, con faldón corto
    ropa = tronco([
      [0.872, 0.184, 0.134, 0.004], [0.880, 0.186, 0.136, 0.004], [0.930, 0.176, 0.125, 0.004], [0.985, 0.157, 0.110, 0.002], [1.035, 0.152, 0.106, 0.001], [1.100, 0.151, 0.104, 0],
      [1.180, 0.166, 0.112, -0.002], [1.270, 0.184, 0.121, -0.005], [1.345, 0.193, 0.118, -0.003], [1.405, 0.188, 0.103, 0.002], [1.445, 0.150, 0.084, 0.007], [1.472, 0.092, 0.066, 0.010], [1.488, 0.060, 0.056, 0.011],
    ]);
    inf.loft(ropa, { seg: 12, color: P.torso, tapas: [false, true], tinte: (i, k) => (i < 1 ? P.torsoOscuro : k === 8 || (k === 9 && i > 2) ? P.torsoClaro : undefined) });
    const borde = y => -0.058 - 0.028 * paso01(1.10, 1.36, y);   // canto de la solapa cruzada
    const ys = [0.885, 0.93, 0.985, 1.035, 1.10, 1.18, 1.27, 1.345, 1.40];
    cinta(inf, ropa, ys, borde, 0.0038, 0.0024, P.ribete, { brillo: true, fuerza: 0.6 });
    for (const y of [1.085, 1.165, 1.245, 1.325]) for (const [s, d] of [[1, 0.020], [-1, 0.088]]) {   // dos filas de botones
      const x = borde(y) + d + (s < 0 ? 0.030 * paso01(1.10, 1.36, y) : 0);
      inf.cil(0.0085, 0.0085, 0.006, 8, y > 1.17 ? b.pecho : b.torso, P.dorado, { p: [x, y - (y > 1.17 ? J.pecho : J.torso), frenteDe(ropa, x, y, 0.001)], r: [Math.PI / 2, 0, 0] });
    }
    // cinturón
    inf.loft(tronco([[0.988, 0.1605, 0.1135, 0.002], [0.992, 0.1625, 0.1155, 0.002], [1.030, 0.1580, 0.1125, 0.001], [1.034, 0.1560, 0.1105, 0.001]]), { seg: 12, color: P.cinturon, tapas: [false, false] });
    inf.loft([{ c: [0, 0.990, -0.1185], a: 0.030, b: 0.0045 }, { c: [0, 1.033, -0.1165], a: 0.030, b: 0.0045 }], { seg: 8, n: 7, h: b.pelvis, color: P.dorado });
    inf.loft([{ c: [0, 0.999, -0.1212], a: 0.019, b: 0.0035 }, { c: [0, 1.024, -0.1200], a: 0.019, b: 0.0035 }], { seg: 8, n: 7, h: b.pelvis, color: P.ribete, brillo: true, fuerza: 0.6 });
    // insignia (estrella de cuatro puntas) y galones de servicio
    const zi = frenteDe(ropa, 0.098, 1.31, 0.004);
    inf.octa(0.015, b.pecho, P.dorado, { p: [0.098, 1.312 - J.pecho, zi], s: [0.72, 1.25, 0.35], brillo: true, fuerza: 0.85 });
    inf.octa(0.015, b.pecho, P.dorado, { p: [0.098, 1.312 - J.pecho, zi], s: [1.25, 0.72, 0.30], brillo: true, fuerza: 0.85 });
    [P.ribete, P.luz, P.dorado].forEach((c, j) => inf.caja(0.013, 0.009, 0.004, b.pecho, c, { p: [0.084 + j * 0.0145, 1.281 - J.pecho, frenteDe(ropa, 0.084 + j * 0.0145, 1.281, 0.002)], brillo: true, fuerza: 0.4 }));
    // hombreras rígidas con borde y tres barras
    for (const L of [1, -1]) {
      const hb = [[b.pecho, 0.75], [b.brazo[L > 0 ? 0 : 1], 0.25]], pala = (dy, da, db) => [[0.082, 1.4800, 0.024, b.pecho], [0.104, 1.4780, 0.037, b.pecho], [0.168, 1.4640, 0.047, b.pecho], [0.214, 1.4480, 0.044, hb], [0.228, 1.4420, 0.032, hb]].map(([x, y, w, h]) => ({ c: [x * L, y + dy, 0.004], a: 0.0050 + da, b: w + db, h }));
      inf.loft(pala(0, 0, 0), { eje: 'x', seg: 8, n: 5, color: P.torsoOscuro });
      inf.loft(pala(-0.0010, -0.0030, 0.0030), { eje: 'x', seg: 8, n: 5, color: P.dorado, brillo: true, fuerza: 0.5 });
      [0.150, 0.166, 0.182].forEach(x => inf.caja(0.0065, 0.0025, 0.052, b.pecho, P.dorado, { p: [x * L, 1.4735 - (x - 0.150) * 0.31 - J.pecho, 0.004], r: [0, 0, -0.27 * L], brillo: true, fuerza: 0.7 }));
    }
  } else {
    // coraza del traje, anillo de la cintura y fuelle
    ropa = tronco([
      [0.930, 0.186, 0.134, 0.004], [0.955, 0.176, 0.124, 0.004, 2.7, P.junta], [0.972, 0.186, 0.134, 0.003, 2.7, P.junta], [0.990, 0.174, 0.122, 0.003, 2.7, P.junta], [1.008, 0.184, 0.132, 0.003, 2.7, P.junta], [1.026, 0.174, 0.122, 0.003, 2.7, P.junta],
      [1.044, 0.190, 0.137, 0.002, 2.9, P.torsoOscuro], [1.062, 0.192, 0.139, 0.002, 2.9, P.torso], [1.120, 0.194, 0.142, 0, 3], [1.220, 0.208, 0.152, -0.004, 3], [1.320, 0.218, 0.150, -0.004, 3], [1.390, 0.210, 0.132, 0.000, 2.9], [1.440, 0.170, 0.116, 0.004, 2.6], [1.462, 0.128, 0.112, 0.004, 2.2], [1.470, 0.112, 0.106, 0.004, 2.1],
    ]);
    inf.loft(ropa, { seg: 12, color: P.torso, tapas: [false, true] });
    inf.loft(tronco([[1.049, 0.1925, 0.1395, 0.002, 2.9], [1.055, 0.1930, 0.1400, 0.002, 2.9]]), { seg: 12, color: P.ribete, brillo: true, fuerza: 0.7, tapas: [false, false] });
    // panel del pecho
    inf.loft([
      { c: [0, 1.180, -0.150], a: 0.070, b: 0.026 }, { c: [0, 1.190, -0.156], a: 0.082, b: 0.030 }, { c: [0, 1.290, -0.157], a: 0.082, b: 0.030 }, { c: [0, 1.302, -0.150], a: 0.070, b: 0.024 },
    ], { seg: 12, n: 5, h: b.pecho, color: P.torsoOscuro });
    inf.caja(0.066, 0.040, 0.004, b.pecho, P.pantalla, { p: [-0.026, 1.258 - J.pecho, -0.1868], brillo: true, fuerza: 0.28 });
    [P.luz, P.ribete, P.dorado].forEach((c, j) => inf.caja(0.012, 0.012, 0.005, b.pecho, c, { p: [0.032 + j * 0.0175, 1.268 - J.pecho, -0.1865], brillo: true, fuerza: 0.7 }));
    inf.caja(0.047, 0.005, 0.005, b.pecho, P.ribete, { p: [0.0495, 1.246 - J.pecho, -0.1865], brillo: true, fuerza: 0.6 });
    inf.caja(0.118, 0.004, 0.005, b.pecho, P.junta, { p: [0, 1.212 - J.pecho, -0.1865] });
    // mochila de soporte vital
    sup.loft([
      { c: [0, 1.020, 0.200], a: 0.135, b: 0.058 }, { c: [0, 1.036, 0.205], a: 0.158, b: 0.074 }, { c: [0, 1.300, 0.210], a: 0.162, b: 0.078 }, { c: [0, 1.430, 0.200], a: 0.150, b: 0.070 }, { c: [0, 1.458, 0.190], a: 0.116, b: 0.050 },
    ], { seg: 12, n: 4.5, h: b.pecho, color: P.mochila });
    sup.caja(0.21, 0.006, 0.004, b.pecho, P.ribete, { p: [0, 1.36 - J.pecho, 0.2880], brillo: true, fuerza: 0.8 });
    sup.caja(0.11, 0.17, 0.006, b.pecho, P.mangaOscura, { p: [0, 1.22 - J.pecho, 0.2880] });
    for (let j = 0; j < 4; j++) sup.caja(0.085, 0.006, 0.004, b.pecho, P.junta, { p: [0, 1.165 - J.pecho + j * 0.034, 0.2925] });
    sup.cil(0.013, 0.013, 0.006, 8, b.pecho, P.luz, { p: [0.105, 1.10 - J.pecho, 0.2885], r: [Math.PI / 2, 0, 0], brillo: true, fuerza: 0.9 });
    // latiguillos de la mochila al pecho
    for (const L of [1, -1]) sup.tubo([[0.120 * L, 1.10, 0.150], [0.205 * L, 1.085, 0.085], [0.222 * L, 1.120, -0.040], [0.165 * L, 1.175, -0.140], [0.078 * L, 1.205, -0.165]], 0.0105, { seg: 7, pasos: 14, color: P.junta, h: b.pecho });
    // cierre del cuello
    sup.loft([{ c: [0, 1.458, 0.004], a: 0.132, b: 0.124 }, { c: [0, 1.464, 0.004], a: 0.142, b: 0.133 }, { c: [0, 1.482, 0.004], a: 0.142, b: 0.133 }, { c: [0, 1.490, 0.004], a: 0.130, b: 0.122 }], { seg: 14, n: 2.1, h: b.pecho, color: P.junta });
    sup.loft([{ c: [0, 1.4705, 0.004], a: 0.1428, b: 0.1338 }, { c: [0, 1.4755, 0.004], a: 0.1428, b: 0.1338 }], { seg: 14, n: 2.1, h: b.pecho, color: P.ribete, brillo: true, fuerza: 0.8, tapas: [false, false] });
  }
  yield;

  /* ---- cuello y cabeza ---- */
  const C = J.cabeza, cab = f => f.map(([y, a, bb, z, n, inc]) => ({ c: [0, C + y, z || 0], a, b: bb, n: n ?? 2.35, inc, h: b.cabeza }));
  sup.loft([{ c: [0, 1.455, 0.014], a: 0.056, b: 0.056, h: b.pecho }, { c: [0, 1.490, 0.012], a: 0.050, b: 0.052, h: b.cuello }, { c: [0, 1.560, 0.006], a: 0.048, b: 0.052, h: [[b.cuello, 0.4], [b.cabeza, 0.6]] }, { c: [0, 1.600, 0.004], a: 0.048, b: 0.050, h: b.cabeza }], { seg: 8, n: 2.1, color: esp ? P.junta : P.piel });
  const piel = P.piel, sombra = new THREE.Color(piel).multiplyScalar(0.72).getHex();
  const cara = cab([
    [0.004, 0.030, 0.028, -0.050], [0.020, 0.044, 0.046, -0.042], [0.050, 0.0605, 0.070, -0.022], [0.085, 0.0685, 0.083, -0.010], [0.120, 0.0715, 0.0885, -0.004],
    [0.158, 0.0720, 0.0905, 0.000], [0.194, 0.0670, 0.0850, 0.004], [0.222, 0.0500, 0.0650, 0.007], [0.238, 0.0240, 0.0320, 0.009],
  ]);
  sup.loft(cara, { seg: 12, color: piel });
  const zc = (x, y, aire) => frenteDe(cara, x, C + y, aire);
  sup.loft([{ c: [0, C + 0.082, zc(0, 0.082, 0.004)], a: 0.0125, b: 0.0105 }, { c: [0, C + 0.090, zc(0, 0.090, 0.007)], a: 0.0120, b: 0.0115 }, { c: [0, C + 0.122, zc(0, 0.122, 0)], a: 0.0062, b: 0.0060 }], { seg: 6, n: 2, h: b.cabeza, color: piel });
  // labios: una línea con las comisuras apenas hacia arriba
  sup.loft([-0.021, -0.013, 0, 0.013, 0.021].map((x, j) => ({ c: [x, C + 0.0585 + (j % 4 ? 0 : 0.0018), zc(x, 0.0585, 0.0006)], a: j % 4 ? 0.0030 : 0.0012, b: 0.0022 })), { eje: 'x', seg: 6, n: 2.2, h: b.cabeza, color: sombra });
  for (const L of [1, -1]) {
    const x = 0.0295 * L;
    sup.loft([{ c: [x, C + 0.1130, zc(x, 0.113, -0.002)], a: 0.0085, b: 0.0032 }, { c: [x, C + 0.1185, zc(x, 0.1185, -0.001)], a: 0.0125, b: 0.0036 }, { c: [x, C + 0.1240, zc(x, 0.124, -0.002)], a: 0.0085, b: 0.0032 }], { seg: 6, n: 2, h: b.cabeza, color: 0xf3eefb });
    sup.cil(0.0052, 0.0052, 0.0032, 8, b.cabeza, P.ojos, { p: [x, 0.1185, zc(x, 0.1185, 0.0020)], r: [Math.PI / 2, 0, 0] });
    // párpado: sube y baja con el hueso `parpados` (parpadeo)
    sup.loft([{ c: [x, C + 0.1205, zc(x, 0.1205, 0.0034)], a: 0.0145, b: 0.0016 }, { c: [x, C + 0.1235, zc(x, 0.1235, 0.0040)], a: 0.0150, b: 0.0024 }, { c: [x, C + 0.1330, zc(x, 0.1330, 0.0015)], a: 0.0140, b: 0.0026 }], { seg: 8, n: 3, h: b.parpados, color: piel });
    sup.caja(0.031, 0.0062, 0.0060, b.cabeza, P.pelo, { p: [x * 1.04, 0.1395, zc(x, 0.1395, 0.0005)], r: [0, -0.30 * L, -0.10 * L] });
    sup.loft([{ c: [0.0715 * L, C + 0.088, 0.010], a: 0.0050, b: 0.0080 }, { c: [0.0755 * L, C + 0.108, 0.012], a: 0.0075, b: 0.0150 }, { c: [0.0760 * L, C + 0.128, 0.014], a: 0.0065, b: 0.0140 }, { c: [0.0735 * L, C + 0.136, 0.014], a: 0.0030, b: 0.0070 }], { seg: 6, n: 2.2, h: b.cabeza, color: piel });
  }
  // pelo: nuca, sienes y parte alta (la gorra tapa lo demás)
  sup.loft(cab([
    [0.040, 0.0500, 0.0340, 0.045], [0.070, 0.0660, 0.0560, 0.040], [0.110, 0.0745, 0.0690, 0.030], [0.150, 0.0770, 0.0800, 0.020], [0.190, 0.0725, 0.0880, 0.008], [0.224, 0.0560, 0.0720, 0.007], [0.246, 0.0260, 0.0360, 0.009],
  ]), { seg: 12, color: P.pelo });
  yield;
  const extras = [];
  if (casco) {
    const cy = C + 0.118, esfera = (rx, ry, rz) => M([0, cy, -0.004], null, [rx, ry, rz]);
    // casquete abierto por delante, grueso en el borde
    const g = new THREE.SphereGeometry(1, 18, 12, Math.PI * 1.5 + 1.12, TAU - 2.24, 0, Math.PI * 0.80);
    g.applyMatrix4(esfera(0.150, 0.168, 0.166)); g.translate(0, -C, 0);
    sup.pieza(g, b.cabeza, P.cascoColor);
    const alto = [];   // cerco del visor: recorre el borde de la abertura
    const bordeT = (t, s) => { const ph = Math.PI * 1.5 + s * 1.12; return [-0.152 * Math.cos(ph) * Math.sin(t), cy + 0.170 * Math.cos(t), -0.004 + 0.168 * Math.sin(ph) * Math.sin(t)]; };
    for (let i = 0; i <= 10; i++) alto.push(bordeT(lerp(Math.PI * 0.78, 0.62, i / 10), 1));
    for (let i = 1; i < 6; i++) alto.push(bordeT(0.62, lerp(1, -1, i / 6)));
    for (let i = 0; i <= 10; i++) alto.push(bordeT(lerp(0.62, Math.PI * 0.78, i / 10), -1));
    sup.tubo(alto, 0.0075, { seg: 6, pasos: 40, color: P.junta, h: b.cabeza });
    // frente del casco por encima del visor
    const f = new THREE.SphereGeometry(1, 12, 4, Math.PI * 1.5 - 1.12, 2.24, 0, 0.62);
    f.applyMatrix4(esfera(0.150, 0.168, 0.166)); f.translate(0, -C, 0);
    sup.pieza(f, b.cabeza, P.cascoColor);
    sup.loft([{ c: [0, C - 0.044, 0.002], a: 0.122, b: 0.120 }, { c: [0, C - 0.036, 0.002], a: 0.130, b: 0.128 }, { c: [0, C - 0.016, 0], a: 0.130, b: 0.132 }, { c: [0, C - 0.006, 0], a: 0.118, b: 0.120 }], { seg: 14, n: 2.1, h: b.cabeza, color: P.junta });
    for (const L of [1, -1]) {
      sup.cil(0.034, 0.038, 0.022, 10, b.cabeza, P.junta, { p: [0.150 * L, 0.118, 0.016], r: [0, 0, -Math.PI / 2 * L] });
      sup.cil(0.022, 0.022, 0.004, 10, b.cabeza, P.luz, { p: [0.1625 * L, 0.118, 0.016], r: [0, 0, -Math.PI / 2 * L], brillo: true, fuerza: 0.7 });
    }
    sup.loft([{ c: [0, cy + 0.158, -0.070], a: 0.020, b: 0.014 }, { c: [0, cy + 0.171, -0.050], a: 0.022, b: 0.030 }, { c: [0, cy + 0.176, -0.036], a: 0.016, b: 0.020 }], { seg: 8, n: 4, h: b.cabeza, color: P.junta });
    sup.caja(0.026, 0.010, 0.004, b.cabeza, P.luz, { p: [0, cy + 0.158 - C, -0.0850], r: [-0.5, 0, 0], brillo: true, fuerza: 1.1 });
    const vg = new THREE.SphereGeometry(1, 16, 10, Math.PI * 1.5 - 1.14, 2.28, 0.60, Math.PI * 0.80 - 0.60);
    vg.applyMatrix4(esfera(0.146, 0.164, 0.162)); vg.translate(0, -C, 0);
    const visor = new THREE.Mesh(vg, new THREE.MeshStandardMaterial({ color: P.visor, metalness: 0.9, roughness: 0.16, transparent: true, opacity: 0.55, emissive: new THREE.Color(P.visor).multiplyScalar(0.5), side: THREE.DoubleSide, depthWrite: false }));
    visor.layers.set(capaSup);
    b.cabeza.add(visor);
    extras.push(visor);
  } else {
    // gorra de plato
    sup.loft(cab([[0.158, 0.0780, 0.0965, 0.003, 2.3], [0.160, 0.0800, 0.0985, 0.003, 2.3], [0.190, 0.0805, 0.0990, 0.003, 2.3], [0.192, 0.0800, 0.0980, 0.003, 2.3]]), { seg: 14, color: P.gorraBanda, tapas: [false, false] });
    sup.loft(cab([[0.1885, 0.0815, 0.1000, 0.003, 2.3], [0.1920, 0.0815, 0.1000, 0.003, 2.3]]), { seg: 14, color: P.ribete, brillo: true, fuerza: 0.5, tapas: [false, false] });
    sup.loft(cab([[0.191, 0.0800, 0.0980, 0.003, 2.3], [0.216, 0.1010, 0.1160, 0.001, 2.2, 0.10], [0.230, 0.1040, 0.1190, 0.000, 2.2, 0.14], [0.237, 0.1000, 0.1150, 0.000, 2.2, 0.15], [0.2395, 0.0700, 0.0850, 0.004, 2.1, 0.15]]), { seg: 14, color: P.gorra, tapas: [false, true] });
    sup.pieza(visera(0.0800, 0.0955, 0.052, 0.020), b.cabeza, P.visera, { p: [0, 0.1665, 0.003] });
    sup.octa(0.0135, b.cabeza, P.dorado, { p: [0, 0.1955, -0.1030], s: [0.75, 1.3, 0.4], brillo: true, fuerza: 0.9 });
    sup.octa(0.0135, b.cabeza, P.dorado, { p: [0, 0.1955, -0.1030], s: [1.5, 0.62, 0.35], brillo: true, fuerza: 0.9 });
    // cuello de la guerrera
    sup.loft([{ c: [0, 1.474, 0.010], a: 0.0640, b: 0.0610, h: b.pecho }, { c: [0, 1.480, 0.010], a: 0.0660, b: 0.0630, h: b.pecho }, { c: [0, 1.516, 0.008], a: 0.0600, b: 0.0600, h: [[b.pecho, 0.7], [b.cuello, 0.3]] }, { c: [0, 1.518, 0.008], a: 0.0540, b: 0.0550, h: [[b.pecho, 0.7], [b.cuello, 0.3]] }], { seg: 10, n: 2.2, color: P.cuello, tapas: [false, false] });
    sup.loft([{ c: [0, 1.5125, 0.008], a: 0.0612, b: 0.0612 }, { c: [0, 1.5155, 0.008], a: 0.0608, b: 0.0608 }], { seg: 10, n: 2.2, h: [[b.pecho, 0.7], [b.cuello, 0.3]], color: P.dorado, brillo: true, fuerza: 0.6, tapas: [false, false] });
  }
  yield;

  /* ---- brazos ---- */
  for (const L of [1, -1]) {
    const i = L > 0 ? 0 : 1, x = J.hombroX * L, br = b.brazo[i], an = b.ante[i], pc = b.pecho, yc = J.hombroY - J.brazo, codo = [[br, 0.5], [an, 0.5]];
    const S = (y, a, bb, h, col, dx = 0) => ({ c: [x + dx * L, y, 0], a, b: bb, h, col });
    if (!esp) {
      sup.loft([
        S(1.462, 0.026, 0.036, [[pc, 0.75], [br, 0.25]], null, -0.012), S(1.450, 0.046, 0.054, [[pc, 0.55], [br, 0.45]], null, -0.004), S(1.418, 0.0570, 0.0630, [[pc, 0.2], [br, 0.8]], null, 0.002), S(1.360, 0.0570, 0.0610, br, null, 0.002),
        S(1.270, 0.0510, 0.0545, br), S(yc + 0.045, 0.0465, 0.0500, [[br, 0.88], [an, 0.12]]), S(yc, 0.0445, 0.0490, codo), S(yc - 0.045, 0.0450, 0.0475, [[br, 0.12], [an, 0.88]]),
        S(1.020, 0.0420, 0.0430, an), S(0.976, 0.0385, 0.0390, an), S(0.972, 0.0410, 0.0415, an, P.mangaOscura), S(0.912, 0.0395, 0.0395, an, P.mangaOscura), S(0.908, 0.0360, 0.0360, an, P.mangaOscura),
      ], { seg: 10, n: 2.4, color: P.manga });
      for (const y of [0.951, 0.938]) sup.loft([S(y + 0.0025, 0.0408, 0.0412, an), S(y - 0.0025, 0.0406, 0.0410, an)], { seg: 10, n: 2.4, color: P.puno, brillo: true, fuerza: 0.8, tapas: [false, false] });
      sup.loft([S(0.914, 0.0325, 0.0335, an), S(0.900, 0.0290, 0.0315, an), S(0.880, 0.0215, 0.0305, b.mano[i])], { seg: 8, n: 2.4, color: P.guante });
    } else {
      sup.loft([
        S(1.462, 0.034, 0.044, [[pc, 0.75], [br, 0.25]], P.torsoOscuro, 0.000), S(1.448, 0.060, 0.070, [[pc, 0.5], [br, 0.5]], P.torsoOscuro, 0.008), S(1.405, 0.0740, 0.0800, [[pc, 0.2], [br, 0.8]], P.torsoOscuro, 0.014), S(1.355, 0.0700, 0.0750, br, P.junta, 0.012), S(1.338, 0.0600, 0.0650, br, P.junta, 0.008), S(1.322, 0.0660, 0.0710, br, P.manga, 0.008),
        S(1.250, 0.0640, 0.0680, br, P.manga, 0.004), S(yc + 0.062, 0.0580, 0.0615, br, P.junta), S(yc + 0.044, 0.0520, 0.0560, [[br, 0.88], [an, 0.12]], P.junta), S(yc + 0.024, 0.0585, 0.0625, [[br, 0.7], [an, 0.3]], P.junta), S(yc, 0.0525, 0.0565, codo, P.junta), S(yc - 0.024, 0.0585, 0.0620, [[br, 0.3], [an, 0.7]], P.junta), S(yc - 0.044, 0.0520, 0.0555, [[br, 0.12], [an, 0.88]], P.junta),
        S(yc - 0.060, 0.0575, 0.0590, an, P.manga), S(1.000, 0.0540, 0.0550, an, P.manga), S(0.940, 0.0480, 0.0490, an, P.manga), S(0.930, 0.0430, 0.0440, an, P.manga),
      ], { seg: 10, n: 2.4 });
      sup.loft([S(0.936, 0.0440, 0.0470, an), S(0.932, 0.0465, 0.0500, an), S(0.912, 0.0465, 0.0500, an), S(0.908, 0.0430, 0.0465, an)], { seg: 10, n: 2.3, color: P.junta });
      sup.loft([S(0.924, 0.0471, 0.0506, an), S(0.920, 0.0471, 0.0506, an)], { seg: 10, n: 2.3, color: P.ribete, brillo: true, fuerza: 0.8, tapas: [false, false] });
      sup.loft([S(0.912, 0.0355, 0.0400, an), S(0.898, 0.0310, 0.0370, an), S(0.880, 0.0250, 0.0350, b.mano[i])], { seg: 8, n: 2.4, color: P.junta });
      sup.tubo([[x + 0.060 * L, 1.40, 0.03], [x + 0.078 * L, 1.33, 0.005], [x + 0.074 * L, 1.25, -0.01], [x + 0.064 * L, 1.18, 0.0]], 0.0045, { seg: 5, pasos: 8, color: P.ribete, brillo: true, fuerza: 0.45, h: br });
    }
    if (L < 0) {   // reloj: caja y luz
      const rx = esp ? 0.060 : 0.046;
      sup.caja(0.014, 0.052, 0.046, an, P.reloj, { p: [-rx, (esp ? 0.985 : 0.945) - yc, 0] });
      sup.caja(0.003, 0.040, 0.034, an, P.pantalla, { p: [-rx - 0.008, (esp ? 0.985 : 0.945) - yc, 0], brillo: true, fuerza: 0.45 });
    }
    yield;
  }
  const km = esp ? 1.1 : 1, manos = [];
  for (const L of [1, -1]) { manos.push(construirMano(sup, huesos, b.mano[manos.length], L, pal, km)); yield; }
  raiz.updateMatrixWorld(true);
  const esq = new THREE.Skeleton(huesos);
  const mInf = new THREE.SkinnedMesh(inf.geometria(), [mats.base, mats.brillo]); yield;
  const mSup = new THREE.SkinnedMesh(sup.geometria(), [mats.base, mats.brillo]); yield;
  for (const [mm, capa] of [[mInf, capaInf], [mSup, capaSup]]) {
    mm.bind(esq, new THREE.Matrix4());
    mm.layers.set(capa);
    mm.boundingSphere = new THREE.Sphere(V(0, 0.95, 0), 1.25);
    raiz.add(mm);
  }
  mInf.name = 'cuerpo-tronco'; mSup.name = 'cuerpo-brazos-cabeza';
  const mancha = crearSombra(capaInf);
  raiz.add(mancha);
  return {
    raiz, R, b, manos, sombra: mancha, mallas: [mInf, mSup], extras,
    dispose() {
      raiz.parent?.remove(raiz);
      for (const mm of [mInf, mSup]) mm.geometry.dispose();
      esq.dispose();
      for (const x of extras) { x.geometry.dispose(); x.material.dispose(); }
      mancha.userData.soltar();
    },
  };
}

/* ------------------------------------------------------------------ poses y gestos */

class Pose {
  constructor() { this.p = V(); this.q = new THREE.Quaternion(); this.c = new Float32Array(5); this.flex = 0; }
  copy(o) { this.p.copy(o.p); this.q.copy(o.q); this.c.set(o.c); this.flex = o.flex; return this; }
  mezclar(a, b, t) {
    this.p.lerpVectors(a.p, b.p, t);
    this.q.slerpQuaternions(a.q, b.q, t);
    for (let i = 0; i < 5; i++) this.c[i] = a.c[i] + (b.c[i] - a.c[i]) * t;
    this.flex = a.flex + (b.flex - a.flex) * t;
    return this;
  }
}
/** Pose de la mano DERECHA en el espacio de la cámara (x derecha, y arriba, −z delante). */
function P(x, y, z, dedos, palma, forma = 'relajada', flex = 0) {
  const p = new Pose();
  p.p.set(x, y, z);
  orientar(_v3.set(dedos[0], dedos[1], dedos[2]), _v4.set(palma[0], palma[1], palma[2]), p.q);
  p.c.set(FORMAS[forma] || FORMAS.relajada);
  p.flex = flex;
  return p;
}
/** La misma pose para la mano izquierda (reflejo en X). */
function espejo(p) {
  const o = new Pose().copy(p);
  o.p.x = -o.p.x;
  o.q.set(p.q.x, -p.q.y, -p.q.z, p.q.w);
  return o;
}
const par = p => [p, espejo(p)];
const espejarClaves = claves => claves && claves.map(([t, k]) => [t, k instanceof Pose ? espejo(k) : k]);

const REPOSO = par(P(0.232, -0.318, -0.405, [-0.16, 0.02, -1], [-0.86, -0.5, 0.05], 'relajada', -0.08));
const CARRERA = par(P(0.19, -0.235, -0.36, [-0.45, 0.35, -1], [-0.85, -0.35, 0.25], 'carrera', 0.05));
const SENTADO = par(P(0.17, -0.40, -0.34, [-0.25, -0.25, -1], [-0.5, -0.86, 0], 'relajada', 0));
const LISTO = {
  pulsar: P(0.15, -0.215, -0.42, [-0.12, 0.2, -1], [-0.3, -1, 0.1], 'senalar', 0),
  coger: P(0.165, -0.235, -0.45, [-0.1, 0.1, -1], [-0.9, -0.4, 0], 'abierta', 0),
  atraer: P(0.165, -0.235, -0.45, [-0.1, 0.1, -1], [-0.9, -0.4, 0], 'abierta', 0),
  girar: P(0.16, -0.225, -0.45, [-0.1, 0.12, -1], [-0.95, -0.3, 0], 'abierta', 0),
  puerta: P(0.18, -0.175, -0.43, [0.05, 1, -0.25], [0, 0.2, -1], 'palma', 0),
  saludar: P(0.215, -0.235, -0.43, [-0.08, 0.72, -0.72], [-0.3, -0.45, -0.85], 'palma', 0),
  acariciar: P(0.15, -0.255, -0.45, [-0.14, -0.05, -1], [-0.2, -1, 0.05], 'caricia', -0.3),
};
// palma izquierda hacia arriba, bajo un objeto que flota; la posición la pone presentar() en cada fotograma
const OFRECER_DEDOS = V(0.2, 0.06, -1).normalize();
const CODO_VOLANTE = V(0.31, -0.44, -0.12);           // dónde queda el codo derecho al sujetar una rueda (espacio de la cámara)
const CODO_PALMA = V(-0.25, -0.47, -0.2);             // y el izquierdo con la palma en alto, a la altura de los ojos
const OFRECER_I = espejo(P(0, 0, 0, [-0.2, 0.06, -1], [0.16, 1, 0.24], 'ofrecer', 0));
// el reloj se mira con la izquierda: antebrazo cruzado, esfera hacia los ojos
const RELOJ_I = (() => { const p = new Pose(); p.p.set(0.004, -0.148, -0.330); orientar(_v3.set(0.93, 0.08, -0.36), _v4.set(0.05, -0.5, -0.86), p.q); p.c.set(FORMAS.reloj); p.flex = 0.05; return p; })();
const sostener = wh => par(P(wh + 0.012, -0.255, -0.42, [-0.22, 0.22, -1], [-1, 0.05, 0.1], 'agarre', 0));

function defGesto(nombre, o = {}) {
  switch (nombre) {
    case 'pulsar': return {
      dur: 0.95, contacto: 0.36, punto: [0.0245, -0.0875, -0.732], D: [
        [0, 'base'],
        [0.2, P(0.12, -0.17, -0.40, [-0.12, 0.18, -1], [-0.25, -1, 0.15], 'senalar')],
        [0.36, P(0.075, -0.115, -0.56, [-0.08, 0.12, -1], [-0.25, -1, 0.1], 'senalar')],
        [0.48, P(0.085, -0.125, -0.51, [-0.08, 0.12, -1], [-0.25, -1, 0.1], 'senalar')],
        [0.95, 'base']] };
    case 'puerta': return {
      dur: 1.0, contacto: 0.38, punto: [0.157, -0.015, -0.585], D: [
        [0, 'base'],
        [0.22, P(0.19, -0.11, -0.40, [0.1, 1, -0.2], [0, 0.15, -1], 'palma')],
        [0.38, P(0.16, -0.065, -0.58, [0.05, 1, -0.12], [0, 0.1, -1], 'palma')],
        [0.56, P(0.165, -0.07, -0.555, [0.05, 1, -0.12], [0, 0.1, -1], 'palma')],
        [1.0, 'base']] };
    case 'saludar': return {
      dur: 1.8, contacto: null, D: [
        [0, 'base'],
        [0.32, P(0.25, -0.0, -0.46, [0.08, 1, 0.05], [0, 0, -1], 'palma')],
        [0.56, P(0.27, 0.005, -0.46, [0.48, 0.88, 0], [0, 0, -1], 'palma')],
        [0.8, P(0.235, -0.005, -0.46, [-0.3, 0.95, 0], [0, 0, -1], 'palma')],
        [1.04, P(0.27, 0.005, -0.46, [0.48, 0.88, 0], [0, 0, -1], 'palma')],
        [1.3, P(0.245, 0.0, -0.46, [-0.1, 1, 0], [0, 0, -1], 'palma')],
        [1.8, 'base']] };
    case 'acariciar': {
      const lomo = (x, y, z) => P(x, y, z, [-0.12, -0.3, -1], [-0.05, -1, 0.3], 'caricia', -0.72);   // muñeca doblada: el brazo llega desde abajo
      return {
        dur: 2.35, contacto: 0.45, suelta: 1.3, punto: [0.045, -0.29, -0.66], D: [
          [0, 'base'],
          [0.45, lomo(0.07, -0.225, -0.575)], [0.9, lomo(0.03, -0.25, -0.47)],
          [1.2, lomo(0.075, -0.205, -0.56)], [1.7, lomo(0.03, -0.25, -0.465)],
          [2.35, 'base']] };
    }
    case 'pulgar': return {
      dur: 1.5, contacto: null, D: [
        [0, 'base'],
        [0.3, P(0.14, -0.13, -0.42, [-1, 0.05, -0.25], [-0.25, 0, 1], 'pulgar')],
        [1.1, P(0.145, -0.125, -0.425, [-1, 0.05, -0.25], [-0.25, 0, 1], 'pulgar')],
        [1.5, 'base']] };
    case 'coger': {
      // whC: media anchura con la que las manos se cierran (menor si el objeto está más lejos que las manos)
      const wh = o.wh ?? 0.15, whC = o.whC ?? wh;
      const abrir = P(whC + 0.05, -0.2, -0.56, [-0.15, 0.1, -1], [-1, -0.15, 0], 'abierta');
      const cerrar = P(whC + 0.012, -0.205, -0.57, [-0.15, 0.1, -1], [-1, -0.15, 0], 'agarre');
      const D = o.sostener
        ? [[0, 'base'], [0.32, abrir], [0.52, cerrar], [1.05, sostener(wh)[0]]]
        : [[0, 'base'], [0.32, abrir], [0.52, cerrar], [0.85, P(0.12, -0.25, -0.38, [-0.3, 0.25, -1], [-1, 0, 0.1], 'agarre')], [1.25, 'base']];
      return { dur: o.sostener ? 1.05 : 1.25, contacto: 0.52, punto: [0, -0.19, -0.66], D, I: espejarClaves(D) };
    }
    case 'atraer': return {      // una sola mano: se abre hacia algo que viene solo (un libro que flota) y tira de ello
      dur: 1.2, contacto: 0.34, suelta: 0.2, punto: [0.082, -0.075, -0.6], D: [
        [0, 'base'],
        [0.2, P(0.135, -0.155, -0.44, [-0.1, 0.45, -0.9], [-0.25, -0.85, -0.4], 'abierta')],
        [0.34, P(0.085, -0.125, -0.545, [-0.06, 0.5, -0.86], [-0.15, -0.85, -0.5], 'abierta')],
        [0.5, P(0.09, -0.13, -0.53, [-0.12, 0.55, -0.82], [-0.3, -0.75, -0.5], 'agarre')],
        [0.78, P(0.185, -0.215, -0.4, [-0.42, 0.62, -0.66], [-0.8, -0.1, 0.5], 'carrera')],
        [1.2, 'base']] };
    case 'girar': {              // agarra algo redondo y le da dos vueltas de muñeca (una tuerca, una junta, un pomo)
      const mano = (z, giro, forma) => P(0.079, -0.122, z, [-0.08, 0.08, -1], [-Math.cos(giro), Math.sin(giro), 0], forma);
      return {
        dur: 1.55, contacto: 0.36, suelta: 0.75, punto: [0.044, -0.115, -0.66], D: [
          [0, 'base'],
          [0.22, mano(-0.5, -0.5, 'abierta')], [0.36, mano(-0.575, -0.62, 'agarre')],
          [0.62, mano(-0.575, 0.62, 'agarre')], [0.76, mano(-0.555, -0.62, 'abierta')], [0.84, mano(-0.575, -0.62, 'agarre')],
          [1.12, mano(-0.575, 0.62, 'agarre')],
          [1.55, 'base']] };
    }
    case 'dejar': {
      const wh = o.wh ?? 0.15;
      const D = [[0, 'base'], [0.42, P(wh + 0.03, -0.3, -0.58, [-0.15, 0.05, -1], [-1, -0.2, 0], 'abierta')], [0.9, 'base']];
      return { dur: 0.9, contacto: 0.46, D, I: espejarClaves(D) };
    }
    default: return null;
  }
}

/** Evalúa una lista de claves [t, Pose|'base'] y devuelve el peso del gesto (0 en los extremos 'base'). */
function evaluar(claves, t, base, out) {
  let i = 0;
  while (i < claves.length - 2 && t >= claves[i + 1][0]) i++;
  const [t0, k0] = claves[i], [t1, k1] = claves[i + 1];
  const u = suave(clamp((t - t0) / Math.max(1e-4, t1 - t0), 0, 1));
  out.mezclar(k0 === 'base' ? base : k0, k1 === 'base' ? base : k1, u);
  return k0 === 'base' && k1 === 'base' ? 0 : k0 === 'base' ? u : k1 === 'base' ? 1 - u : 1;
}

// cadencia real: 1,8 pasos/s paseando, 2,5 al andar por la nave (3,4 m/s) y 3,2 corriendo
const pasosPorSegundo = v => clamp(1.3 + 0.36 * v, 1.35, 3.2);
/** Vaivén vertical normalizado (−1…1): abajo al apoyar el pie; corriendo, un poco después, como en la realidad. */
const vaiven = (fase, carrera) => { const g = fase - 0.8 * carrera; return 0.62 * -Math.cos(2 * g) + 0.38 * (2 * Math.abs(Math.sin(g)) - 1); };

/** Motor de poses: fase de la zancada, capas (listo, reloj, agarre, sentado) y gestos. Sin dibujar nada. */
class Motor {
  constructor() {
    this.t = 0; this.fase = 0; this.ultPaso = 0; this.vel = 0; this.cad = 0;
    this.wAndar = 0; this.wCarrera = 0; this.wSentado = 0; this.wListo = 0; this.wReloj = 0; this.wAgarre = 0; this.wAbajo = 0; this.wPalma = 0; this.wVolante = 0; this.wFuera = 0;
    this.tipoListo = 'pulsar'; this.reloj = false; this.agarre = null; this.hold = null;
    this.gesto = null; this.desde = null; this.tDesde = 0;
    this.poses = [new Pose(), new Pose()]; this.pesoFP = [0, 0]; this.pesoGesto = [0, 0];
    this.base = [new Pose(), new Pose()];
    this.in = { vy: 0, vp: 0, x: 0, y: 0 };
    this.palma = null;              // { x, y, z } de la muñeca izquierda mientras presenta un objeto (espacio de la cámara)
    this.enPalma = V(-0.1, -0.3, -0.45);
    this.volante = false;           // la derecha sujeta una rueda; enVolante es su pose (espacio de la cámara)
    this.enVolante = new Pose();
    this.apunta = { x: 0, y: 0 };   // desvío de las manos hacia el objetivo del gesto (espacio de la cámara)
  }
  avanzar(dt, e) {
    this.t += dt;
    const v = Math.max(0, e.velocidad || 0);
    this.vel = v;
    this.wAndar = amort(this.wAndar, clamp((v - 0.15) / 1.0, 0, 1), 6, dt);
    this.wCarrera = amort(this.wCarrera, paso01(3.9, 5.6, v), 3.5, dt);
    this.wSentado = amort(this.wSentado, e.sentado ? 1 : 0, 4, dt);
    const listo = e.listo && !this.agarre && !this.palma && !this.volante && !e.fuera ? e.listo : null;
    if (listo) this.tipoListo = LISTO[listo] ? listo : 'pulsar';
    this.wListo = amort(this.wListo, listo ? 1 : 0, 7, dt);
    this.wAbajo = amort(this.wAbajo, paso01(-0.6, -1.2, e.pitch || 0) * (this.reloj || listo || this.volante ? 0 : 1), 7, dt);
    this.wReloj = amort(this.wReloj, this.reloj && !this.agarre && !this.palma ? 1 : 0, 6.5, dt);
    this.wPalma = amort(this.wPalma, this.palma && !this.agarre ? 1 : 0, this.palma ? 5 : 7, dt);
    if (this.palma) { const k = this.wPalma < 0.05 ? 1 : 1 - Math.exp(-11 * dt); this.enPalma.lerp(_v1.set(this.palma.x, this.palma.y, this.palma.z), k); }
    this.wVolante = amort(this.wVolante, this.volante && !this.agarre ? 1 : 0, this.volante ? 8 : 6, dt);
    this.wFuera = amort(this.wFuera, e.fuera ? 1 : 0, e.fuera ? 5 : 4, dt);
    this.wAgarre = amort(this.wAgarre, this.agarre ? 1 : 0, 8, dt);
    this.cad = pasosPorSegundo(Math.max(v, 0.9));
    if (this.wAndar > 0.01) this.fase += Math.PI * this.cad * dt;
    const pasos = [];
    const n = Math.floor(this.fase / Math.PI);
    if (n !== this.ultPaso) {
      this.ultPaso = n;
      if (this.wAndar > 0.4 && v > 0.3) pasos.push(n % 2 === 0 ? 'izquierdo' : 'derecho');
    }
    const I = this.in;
    I.vy = amort(I.vy, clamp(e.giroYaw || 0, -6, 6), 12, dt);
    I.vp = amort(I.vp, clamp(e.giroPitch || 0, -6, 6), 12, dt);
    I.x = amort(I.x, clamp(I.vy * 0.011, -0.035, 0.035), 14, dt);
    I.y = amort(I.y, clamp(-I.vp * 0.009, -0.03, 0.03), 14, dt);
    if (this.tDesde > 0) this.tDesde = Math.max(0, this.tDesde - dt);
    const g = this.gesto;
    if (g) {
      g.t += dt;
      if (!g.tocado && g.def.contacto != null && g.t >= g.def.contacto) { g.tocado = true; try { g.alContacto?.(); } catch (err) { console.error(err); } }
      if (g.t >= g.def.dur) { this.gesto = null; try { g.alFin?.(); } catch (err) { console.error(err); } g.resolver(true); }
    }
    return pasos;
  }
  posar() {
    const t = this.t, a = this.wAndar * (1 + 0.9 * this.wCarrera), f = this.fase;
    const cf = Math.cos(f), sf = Math.sin(f), quieto = 1 - this.wAndar;
    const g = this.gesto;
    for (let i = 0; i < 2; i++) {
      const L = i === 0 ? 1 : -1, b = this.base[i];
      b.copy(REPOSO[i]);
      if (this.wCarrera > 0.001) b.mezclar(b, CARRERA[i], this.wCarrera);
      if (this.wSentado > 0.001) b.mezclar(b, SENTADO[i], this.wSentado);
      if (i === 0 && this.wListo > 0.001) b.mezclar(b, LISTO[this.tipoListo], this.wListo * (1 - this.wAgarre));
      if (i === 0 && this.wVolante > 0.001) b.mezclar(b, this.enVolante, this.wVolante);
      if (i === 1 && this.wReloj > 0.001) b.mezclar(b, RELOJ_I, this.wReloj * (1 - this.wAgarre));
      if (i === 1 && this.wPalma > 0.001) { OFRECER_I.p.copy(this.enPalma); b.mezclar(b, OFRECER_I, this.wPalma); }
      if (this.wAgarre > 0.001 && this.hold) b.mezclar(b, this.hold[i], this.wAgarre);
      b.p.x += 0.005 * sf * a;
      b.p.y += 0.007 * Math.cos(2 * f) * a + 0.0035 * Math.sin(t * 1.45) * quieto;
      b.p.z += -0.02 * cf * L * a * (1 - 0.6 * this.wAgarre) + 0.002 * Math.sin(t * 1.45 + 1) * quieto;
      b.q.premultiply(_q1.setFromEuler(_e1.set(0.05 * cf * L * a, 0, 0.04 * sf * a)));
      const out = this.poses[i], firme = i === 0 ? this.wVolante : this.wPalma;
      const claves = g && (i === 0 ? g.def.D : g.def.I);
      let wg = 0;
      if (claves) wg = evaluar(claves, g.t, b, out); else out.copy(b);
      if (this.tDesde > 0 && this.desde) out.mezclar(this.desde[i], out, 1 - this.tDesde / 0.18);
      out.p.x += this.in.x * (i === 0 ? 1 - firme : 1);
      out.p.y += this.in.y * (i === 0 ? 1 - firme : 1) - (0.085 * this.wAbajo + 0.36 * this.wFuera) * (1 - Math.max(wg, this.wAgarre, firme));
      out.q.premultiply(_q1.setFromEuler(_e1.set(-this.in.y * 2, this.in.x * 3, 0)));
      this.pesoGesto[i] = wg;
      this.pesoFP[i] = Math.max(wg, this.wAgarre, i === 1 ? Math.max(this.wReloj, this.wPalma) : Math.max(this.wVolante, this.wListo * 0.6));
    }
  }
  /**
   * Lleva la mano hacia el objetivo del gesto. T: el objetivo en el espacio de la cámara, o null.
   * Se fija en el momento del contacto: desde ahí el objeto puede moverse con la mano.
   */
  apuntar(T) {
    const g = this.gesto, a = this.apunta;
    if (!g || !g.def.punto) { a.x = amort(a.x, 0, 14, 1 / 60); a.y = amort(a.y, 0, 14, 1 / 60); return; }
    if (T && !g.tocado && T.z < -0.15) {
      const c = g.def.punto, k = c[2] / T.z;
      g.ax = clamp(T.x * k - c[0], -0.24, 0.24); g.ay = clamp(T.y * k - c[1], -0.2, 0.26);
    }
    if (g.ax === undefined) return;
    const tc = g.def.contacto, u = g.t < tc ? g.t / tc : 1 - (g.t - tc - (g.def.suelta ?? 0.12)) / 0.36, w = smooth(clamp(u, 0, 1));
    a.x = g.ax * w; a.y = g.ay * w;
  }
  /** Lanza un gesto. Devuelve una promesa: true al terminar, false si se interrumpe o no se puede. */
  lanzar(nombre, o = {}) {
    if (nombre === 'reloj') {
      if (this.agarre && !this.reloj) return Promise.resolve(false);
      this.reloj = o.abrir ?? !this.reloj;
      return new Promise(r => setTimeout(() => r(true), 450));
    }
    if (this.agarre && nombre !== 'dejar') return Promise.resolve(false);
    if (nombre === 'dejar' && !this.agarre) return Promise.resolve(false);
    if (nombre === 'coger' && o.sostener && this.agarre) return Promise.resolve(false);
    const def = defGesto(nombre, { wh: nombre === 'dejar' ? this.agarre?.wh : o.wh, whC: o.whC, sostener: o.sostener });
    if (!def) return Promise.resolve(false);
    if (this.gesto) {
      this.desde = [new Pose().copy(this.poses[0]), new Pose().copy(this.poses[1])];
      this.tDesde = 0.18;
      const g = this.gesto; this.gesto = null; g.resolver(false);
    }
    if (nombre === 'dejar' || nombre === 'coger') this.reloj = false;
    return new Promise(resolver => { this.gesto = { nombre, def, t: 0, tocado: false, resolver, objetivo: o.objetivo, alContacto: o.alContacto, alFin: o.alFin }; });
  }
}

/* ------------------------------------------------------------------ animación del cuerpo completo */

class AnimCuerpo {
  constructor(rig) {
    this.rig = rig; this.yaw = null; this.girando = false; this.fase = 0; this.wGiro = 0; this.tPar = 2; this.par = 0;
    this.tmp = { S: V(), E: V(), T: V(), Hc: V(), K: V(), A: V(), F: V(), N: V(), polo: V(), frente: V(), m: V() };
    this.qa = new THREE.Quaternion(); this.qb = new THREE.Quaternion(); this.qc = new THREE.Quaternion();
    this.pp = V(); this.pt = V(); this.pc = V(); this.pn = V(); this.ph = V();
    this.qp = new THREE.Quaternion(); this.qt = new THREE.Quaternion(); this.qcz = new THREE.Quaternion(); this.qn = new THREE.Quaternion(); this.qh = new THREE.Quaternion();
    this.curl = new Float32Array(5);
    this.rootInv = new THREE.Matrix4(); this.rootQInv = new THREE.Quaternion();
  }
  /**
   * e: { motor, s, suelo, pos (Vector3: ojos), yawCam, pitchCam, camMatrix, camQuat, vel (Vector3 mundo), retroceso, bob }
   */
  actualizar(dt, e) {
    const rig = this.rig, b = rig.b, mo = e.motor, s = e.s, tm = this.tmp;
    // 1. hacia dónde mira el cuerpo
    if (this.yaw === null) this.yaw = e.yawCam;
    const dif = difAng(this.yaw, e.yawCam);
    if (mo.wAndar > 0.3 || mo.wSentado > 0.5) { this.yaw += dif * (1 - Math.exp(-10 * dt)); this.girando = false; }
    else if (this.girando || Math.abs(dif) > 0.8) { this.girando = Math.abs(dif) > 0.06; this.yaw += dif * (1 - Math.exp(-5 * dt)); }
    this.wGiro = amort(this.wGiro, this.girando ? 1 : 0, 6, dt);
    // 2. raíz bajo los ojos, un poco atrás para que la cámara no quede dentro del pecho
    const ret = (e.retroceso + 0.10 * paso01(-0.45, -1.3, e.pitchCam)) * (1 - 0.5 * mo.wSentado);
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    rig.raiz.position.set(e.pos.x - fx * ret, e.suelo, e.pos.z - fz * ret);
    rig.raiz.rotation.set(0, this.yaw, 0);
    rig.raiz.scale.setScalar(s);
    rig.raiz.updateMatrixWorld(true);
    this.rootInv.copy(rig.raiz.matrixWorld).invert();
    rig.raiz.getWorldQuaternion(this.rootQInv).invert();
    // 3. zancada: cuánto dura el apoyo (beta), cuánto se abre el paso y cuánto baja la pelvis para que el pie llegue
    const v = mo.vel / s, run = mo.wCarrera, ritmo = paso01(1.2, 5.5, v);
    if (mo.wAndar > 0.02) this.fase = mo.fase;
    else if (this.wGiro > 0.02) this.fase += Math.PI * 1.9 * dt;
    const wG = Math.max(mo.wAndar, this.wGiro * 0.8) * (1 - mo.wSentado);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const m = tm.m.set(e.vel.x * cy - e.vel.z * sy, 0, e.vel.x * sy + e.vel.z * cy);
    if (m.lengthSq() < 0.04 || this.wGiro > 0.5) m.set(0, 0, -1); else m.normalize();
    const beta = lerp(0.61, 0.3, ritmo), cad = mo.cad || 2;
    let D = clamp((2 * v * beta) / cad, 0, lerp(0.8, 1.12, ritmo)) * (1 - 0.5 * Math.abs(m.x));
    D = lerp(D, 0.2, this.wGiro * (1 - mo.wAndar));
    const delante = D * lerp(0.46, 0.38, ritmo), detras = D - delante, largo = (J.muslo + J.pierna) * 0.985;
    const bajada = Math.max(0, J.caderaY - 0.1 - Math.sqrt(largo * largo - delante * delante));
    const alzar = lerp(0.045, 0.24, run), deFrente = lerp(0.3, 1, clamp(-m.z, 0, 1));
    const pTalon = 0.32 * (1 - 0.6 * run) * deFrente, pPunta = -lerp(0.62, 0.95, ritmo) * deFrente * clamp(D / 0.5, 0, 1);
    // 4. pelvis, torso, pecho, cuello y cabeza
    const f = this.fase, cf = Math.cos(f), sf = Math.sin(f), t = mo.t;
    const ojoSentado = (e.pos.y - e.suelo) / s;
    const caderaPie = J.pelvis + (e.bob || 0) / s - wG * (bajada * lerp(0.6 + 0.4 * Math.cos(2 * f), 0.85, run) + 0.02 * run) + 0.006 * Math.sin(t * 1.45) * (1 - wG);
    const caderaSent = ojoSentado - (1.65 - J.pelvis);
    const ws = mo.wSentado;
    // si la cámara baja sin sentarse (agacharse, un techo bajo), se doblan las rodillas y el tronco se inclina
    const baja = clamp(1.65 + (e.bob || 0) / s - ojoSentado - 0.03, 0, 0.72) * (1 - ws), wb = baja / 0.72;
    this.pp.set(0.012 * Math.sin(t * 0.7) * (1 - wG) * (1 - ws), lerp(caderaPie - baja * 0.93, caderaSent, ws), lerp(0, 0.02, ws) + 0.13 * wb);
    this.qp.setFromEuler(_e1.set(-0.16 * wb, 0.09 * cf * wG, 0.035 * sf * wG));
    const incl = -(0.04 * wG + 0.12 * run * wG + 0.12 * wb);
    this.qt.copy(this.qp).multiply(_q1.setFromEuler(_e1.set(incl, -0.05 * cf * wG, 0)));
    this.qcz.copy(this.qt).multiply(_q1.setFromEuler(_e1.set(incl * 0.4 + 0.012 * Math.sin(t * 1.45), -0.05 * cf * wG, -0.02 * sf * wG)));
    this.pt.copy(_v1.set(0, J.torso - J.pelvis, 0).applyQuaternion(this.qp)).add(this.pp);
    this.pc.copy(_v1.set(0, J.pecho - J.torso, 0).applyQuaternion(this.qt)).add(this.pt);
    const lookYaw = clamp(difAng(this.yaw, e.yawCam), -1.2, 1.2), lookPitch = clamp(e.pitchCam, -0.85, 0.65);
    this.qh.setFromEuler(_e1.set(lookPitch, lookYaw, 0, 'YXZ'));
    this.qn.slerpQuaternions(this.qcz, this.qh, 0.45);
    this.pn.copy(_v1.set(0, J.cuello - J.pecho, 0).applyQuaternion(this.qcz)).add(this.pc);
    this.ph.copy(_v1.set(0, J.cabeza - J.cuello, 0).applyQuaternion(this.qn)).add(this.pn);
    b.pelvis.position.copy(this.pp); b.pelvis.quaternion.copy(this.qp);
    b.torso.position.copy(this.pt); b.torso.quaternion.copy(this.qt);
    b.pecho.position.copy(this.pc); b.pecho.quaternion.copy(this.qcz);
    b.cuello.position.copy(this.pn); b.cuello.quaternion.copy(this.qn);
    b.cabeza.position.copy(this.ph); b.cabeza.quaternion.copy(this.qh);
    // parpadeo: un cierre de 0,14 s cada pocos segundos
    this.tPar -= dt;
    if (this.tPar < -0.14) this.tPar = 2.2 + Math.random() * 3.6;
    b.parpados.position.y = this.tPar < 0 ? -0.0125 * Math.sin((-this.tPar / 0.14) * Math.PI) : 0;
    // 5. piernas
    for (let i = 0; i < 2; i++) {
      const L = i === 0 ? 1 : -1;
      const Hc = tm.Hc.set(J.caderaX * L, J.caderaY - J.pelvis, 0).applyQuaternion(this.qp).add(this.pp);
      const p = frac(f / TAU + (i === 0 ? 0.5 : 0));
      let along, lift = 0, pitch;
      if (p < beta) {                       // apoyo: talón, planta y despegue de la puntera
        const u = p / beta;
        along = delante - D * u;
        pitch = u < 0.14 ? pTalon * (1 - u / 0.14) : u < 0.5 ? 0 : pPunta * smooth((u - 0.5) / 0.5);
      } else {                              // vuelo: la pierna se recoge y adelanta
        const u = (p - beta) / (1 - beta);
        along = -detras + D * smooth(u);
        lift = alzar * Math.sin(Math.PI * Math.pow(u, 0.8));
        pitch = lerp(pPunta, pTalon, smooth(clamp((u - 0.08) / 0.84, 0, 1))) - 0.55 * run * Math.sin(Math.PI * u) * (1 - u);
      }
      pitch *= wG;
      // el tobillo gira alrededor de la puntera (talón arriba) o del talón (puntera arriba)
      const th = Math.abs(pitch), co = Math.cos(th), si = Math.sin(th);
      const alto = pitch < 0 ? 0.08 * co + 0.115 * si : 0.08 * co + 0.075 * si, avance = pitch < 0 ? 0.115 * (1 - co) + 0.08 * si : -0.075 * (1 - co) - 0.08 * si;
      const F = tm.F.set(0.1 * L, J.tobillo - 0.08 + alto + lift * wG, 0).addScaledVector(m, along * wG);
      F.z -= avance;
      // agachado: un pie algo por delante del otro y las rodillas al frente
      if (wb > 0.001) { F.x = lerp(F.x, 0.115 * L, wb); F.z += lerp(0, i === 0 ? 0.11 : -0.09, wb); if (i === 0) { pitch = Math.min(pitch, -0.75 * wb); F.y += 0.075 * wb; } }
      // sentado: pies delante, rodillas dobladas
      if (ws > 0.001) {
        _v2.set(0.11 * L, Math.max(J.tobillo, caderaSent - J.muslo * 0.95), -0.47);
        F.lerp(_v2, ws);
        pitch = lerp(pitch, 0, ws);
      }
      const polo = tm.polo.set(0.08 * L, 0.15 + 0.6 * ws, -1);
      ik2(Hc, F, J.muslo, J.pierna, polo, tm.K, tm.A);
      b.muslo[i].position.copy(Hc);
      orientarEje(_v1.subVectors(tm.K, Hc), polo, b.muslo[i].quaternion);
      b.pierna[i].position.copy(tm.K);
      orientarEje(_v1.subVectors(tm.A, tm.K), polo, b.pierna[i].quaternion);
      b.pie[i].position.copy(tm.A);
      b.pie[i].quaternion.setFromEuler(_e1.set(pitch, 0.06 * L, 0, 'YXZ'));
    }
    // sombra de contacto: más larga con la zancada; sentado, cae sobre el asiento y casi no se ve en el suelo
    if (rig.sombra.visible) {
      const abre = D * wG, so = rig.sombra;
      so.position.set(this.pp.x, 0.012 / s, lerp(-0.03, -0.3, ws));
      so.scale.set(0.74 + 0.35 * abre * Math.abs(m.x), 1, 0.66 + 0.6 * abre * Math.abs(m.z));
      so.material.opacity = lerp(0.62, 0.4, ws) * (1 - 0.35 * run * wG);
    }
    // 6. brazos: naturales al andar, o copiados de las manos en primera persona durante gestos
    for (let i = 0; i < 2; i++) {
      const L = i === 0 ? 1 : -1;
      const S = tm.S.set(J.hombroX * L, J.hombroY - J.pecho, 0).applyQuaternion(this.qcz).add(this.pc);
      // natural
      const amp = lerp(0.26, 0.5, ritmo) * clamp(v / 1.3, 0, 1) * wG * deFrente;
      const th = amp * cf * L + 0.06 * wG;
      const T = tm.T;
      T.set(0.035 * L, -(0.528 - (0.012 + 0.05 * ritmo + 0.05 * Math.max(0, cf * L)) * wG), 0).applyAxisAngle(EJE_X, th).add(S);
      if (run > 0.001) {
        _v2.set(0.02 * L, -0.29 + 0.05 * Math.sin(f) * L, -0.12 - 0.14 * cf * L).add(S);
        T.lerp(_v2, run * wG);
      }
      if (ws > 0.001) {
        _v2.set((J.caderaX + 0.02) * L, caderaSent + 0.09, -0.25);
        T.lerp(_v2, ws);
      }
      // mano natural: sigue al antebrazo (más tarde), dedos relajados
      const fpw = mo.pesoFP[i];
      const polo = tm.polo.set(0.3 * L, -0.1, 1);
      if (fpw > 0.001) {
        const pose = mo.poses[i];
        _v2.copy(pose.p); if (mo.pesoGesto[i] > 0) { _v2.x += mo.apunta.x; _v2.y += mo.apunta.y; }
        _v2.applyMatrix4(e.camMatrix).applyMatrix4(this.rootInv);
        _v2.z += 0.1;
        T.lerp(_v2, fpw);
        polo.lerp(_v3.set(0.8 * L, -0.6, 0.3), fpw);
      }
      ik2(S, T, J.brazo, J.ante, polo, tm.E, tm.T);
      const frente = tm.frente.subVectors(tm.T, tm.E);
      _v1.subVectors(tm.E, S).normalize();
      frente.addScaledVector(_v1, -frente.dot(_v1));
      if (frente.lengthSq() < 1e-6) frente.set(0, 0, -1);
      b.brazo[i].position.copy(S);
      orientarEje(_v1, frente, b.brazo[i].quaternion);
      b.ante[i].position.copy(tm.E);
      orientarEje(_v4.subVectors(tm.T, tm.E), frente, b.ante[i].quaternion);
      b.mano[i].position.copy(tm.T);
      // orientación natural de la mano: la del antebrazo con la mano colgando
      this.qa.copy(b.ante[i].quaternion).multiply(i === 0 ? Q_MANO_D : Q_MANO_I);
      if (ws > 0.001) this.qa.slerp(orientar(_v3.set(0, -0.3, -1), _v4.set(0, -1, 0), this.qb), ws);
      if (fpw > 0.001) {
        this.qb.copy(this.rootQInv).multiply(e.camQuat).multiply(mo.poses[i].q);
        this.qa.slerp(this.qb, fpw);
      }
      b.mano[i].quaternion.copy(this.qa);
      const nat = run > 0.5 ? FORMAS.carrera : FORMAS.relajada;
      for (let k = 0; k < 5; k++) this.curl[k] = lerp(nat[k], mo.poses[i].c[k], fpw);
      aplicarDedos(rig.manos[i], this.curl);
    }
  }
}

/* ------------------------------------------------------------------ holo-reloj */

const RUMBOS = ['proa', 'estribor', 'popa', 'babor'];
function crearHolo(pal, calidad) {
  const W = calidad === 'baja' ? 384 : 512, H = Math.round(W * 0.625);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: new THREE.Color(1.12, 1.12, 1.12), opacity: 0 });
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(0.176, 0.11), mat);
  malla.name = 'holo-reloj';
  // haz de luz del reloj al panel
  const gc = document.createElement('canvas'); gc.width = 4; gc.height = 64;
  const gx = gc.getContext('2d'), gr = gx.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0.02)'); gr.addColorStop(1, 'rgba(255,255,255,0.55)');
  gx.fillStyle = gr; gx.fillRect(0, 0, 4, 64);
  const gtex = new THREE.CanvasTexture(gc); gtex.colorSpace = THREE.SRGBColorSpace;
  const gh = new THREE.BufferGeometry();
  gh.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
  gh.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 1, 1, 0, 0, 1, 0]), 2));
  gh.setIndex([0, 2, 1, 1, 2, 3]);
  const haz = new THREE.Mesh(gh, new THREE.MeshBasicMaterial({ map: gtex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, color: new THREE.Color(pal.pantalla).multiplyScalar(0.9), opacity: 0 }));
  haz.name = 'holo-haz';
  for (const o of [malla, haz]) { o.frustumCulled = false; o.layers.set(CAPAS.primeraPersona); o.layers.enable(CAPAS.reflejo); }
  // esfera del propio reloj: hora, anillo de pasos y punto de aviso
  const ec = document.createElement('canvas'); ec.width = 172; ec.height = 150;
  const ex = ec.getContext('2d'), etex = new THREE.CanvasTexture(ec); etex.colorSpace = THREE.SRGBColorSpace; etex.anisotropy = 4;
  let esferaVista = '';
  function esfera(hora, pasos, aviso) {
    const clave = hora + '|' + Math.floor(pasos / 20) + '|' + aviso;
    if (clave === esferaVista) return;
    esferaVista = clave;
    ex.fillStyle = '#0d0920'; ex.fillRect(0, 0, 172, 150);
    ex.fillStyle = col.texto; ex.textAlign = 'center'; ex.textBaseline = 'middle'; ex.font = '600 50px "JetBrains Mono", ui-monospace, monospace';
    ex.fillText(hora, 86, 66, 152);
    ex.lineWidth = 8; ex.lineCap = 'round';
    ex.strokeStyle = 'rgba(169,139,255,0.28)'; ex.beginPath(); ex.moveTo(24, 112); ex.lineTo(148, 112); ex.stroke();
    ex.strokeStyle = col.acento; ex.beginPath(); ex.moveTo(24, 112); ex.lineTo(24 + 124 * Math.max(0.01, (pasos % 1000) / 1000), 112); ex.stroke();
    if (aviso) { ex.fillStyle = '#ffd59a'; ex.beginPath(); ex.arc(150, 22, 9, 0, TAU); ex.fill(); }
    etex.needsUpdate = true;
  }
  const hex = c => '#' + new THREE.Color(c).getHexString();
  const col = { borde: hex(pal.holo), acento: hex(pal.holoAcento), texto: '#f3eeff', suave: '#b9abeb' };
  function dibujar(d) {
    const k = W / 512;
    ctx.clearRect(0, 0, W, H);
    ctx.save(); ctx.scale(k, k);
    const w = 512, h = 320;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(38,24,84,0.90)'); g.addColorStop(1, 'rgba(20,12,50,0.84)');
    ctx.fillStyle = g;
    redondo(ctx, 6, 6, w - 12, h - 12, 22); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = col.borde; ctx.globalAlpha = 0.85; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(190,170,255,0.07)';
    for (let y = 10; y < h - 10; y += 4) ctx.fillRect(10, y, w - 20, 1.2);
    ctx.textBaseline = 'alphabetic';
    ctx.font = '600 21px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = col.suave; ctx.textAlign = 'left';
    ctx.fillText((d.nave || 'La Malkevnia').toUpperCase(), 30, 46, 300);
    ctx.textAlign = 'right'; ctx.fillStyle = col.acento;
    ctx.fillText(d.hora || '', w - 30, 46);
    ctx.fillStyle = 'rgba(200,185,255,0.35)'; ctx.fillRect(30, 60, w - 60, 2);
    ctx.textAlign = 'left'; ctx.fillStyle = col.texto;
    ctx.font = '700 36px Orbitron, "Exo 2", system-ui, sans-serif';
    ctx.fillText(d.sala || 'A bordo', 30, 106, w - 60);
    ctx.font = '400 19px "Exo 2", system-ui, sans-serif'; ctx.fillStyle = col.suave;
    if (d.sub) ctx.fillText(d.sub, 30, 134, w - 60);
    ctx.font = '500 21px "JetBrains Mono", ui-monospace, monospace';
    const filas = d.lineas && d.lineas.length ? d.lineas.slice(0, 3) : [
      `HACIA ${(d.rumboNombre || 'proa').toUpperCase()} · ${String(d.rumbo ?? 0).padStart(3, '0')}°`,
      `PASOS ${(d.pasos ?? 0).toLocaleString('es-ES')}   PULSO ${d.pulso ?? 62} LPM`,
      d.extra || `SOPORTE VITAL · O₂ ${d.oxigeno ?? 98} %`,
    ];
    filas.forEach((f, i) => { ctx.fillStyle = i === 0 ? col.texto : col.suave; ctx.fillText(f, 30, 178 + i * 32, w - 60); });
    const pie = d.aviso ? { txt: d.aviso, c: col.acento } : d.objeto ? { txt: 'EN LAS MANOS · ' + d.objeto, c: col.borde } : d.cerca ? { txt: 'CERCA · ' + d.cerca, c: col.suave } : null;
    if (pie) {
      ctx.fillStyle = d.aviso ? 'rgba(143,227,255,0.16)' : 'rgba(190,170,255,0.12)';
      redondo(ctx, 22, h - 64, w - 44, 40, 20); ctx.fill();
      ctx.fillStyle = pie.c; ctx.font = '600 19px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillText((d.aviso ? '● ' : '') + pie.txt, 40, h - 37, w - 80);
    }
    ctx.restore();
    tex.needsUpdate = true;
  }
  return { malla, haz, tex, dibujar, esfera, etex, dispose() { etex.dispose(); malla.geometry.dispose(); mat.dispose(); tex.dispose(); gh.dispose(); haz.material.dispose(); gtex.dispose(); } };
}
/** Campo que sostiene un objeto sobre la palma: dos anillos y un haz muy tenue. Un solo dibujo, colores por vértice. */
function crearCampo(pal) {
  const pos = [], col = [], idx = [], A = new THREE.Color(pal.holo), B = new THREE.Color(pal.holoAcento);
  const cinta = (r0, y0, k0, c0, r1, y1, k1, c1, n = 40) => {
    const i0 = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU, x = Math.cos(a), z = Math.sin(a);
      pos.push(x * r0, y0, z * r0, x * r1, y1, z * r1);
      col.push(c0.r * k0, c0.g * k0, c0.b * k0, c1.r * k1, c1.g * k1, c1.b * k1);
      if (i < n) { const j = i0 + i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    }
  };
  const anillo = (r, g, y, k, c) => { cinta(r - g * 2.2, y, 0, c, r - g / 2, y, k, c); cinta(r - g / 2, y, k, c, r + g / 2, y, k, c); cinta(r + g / 2, y, k, c, r + g * 2.2, y, 0, c); };
  anillo(1, 0.05, 0, 0.9, A); anillo(0.62, 0.045, 0.06, 0.75, B);
  cinta(0.62, 0.02, 0.2, B, 1.25, 1, 0, A);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0 });
  const malla = new THREE.Mesh(g, mat);
  malla.name = 'holo-campo'; malla.frustumCulled = false; malla.visible = false;
  malla.layers.set(CAPAS.primeraPersona); malla.layers.enable(CAPAS.reflejo);
  return { malla, dispose() { g.dispose(); mat.dispose(); } };
}
function redondo(c, x, y, w, h, r) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
}

/* ------------------------------------------------------------------ espejo */

// De lejos el espejo está apagado: cristal violeta en vez de un hueco negro.
function cristalApagado() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 96;
  const g = c.getContext('2d');
  let d = g.createLinearGradient(0, 0, 0, 96); d.addColorStop(0, '#3a2d6b'); d.addColorStop(0.5, '#261c4b'); d.addColorStop(1, '#171030'); g.fillStyle = d; g.fillRect(0, 0, 64, 96);
  d = g.createLinearGradient(0, 80, 64, 16); for (const [k, a] of [[0.3, 0], [0.38, 0.13], [0.5, 0.13], [0.56, 0], [0.6, 0], [0.63, 0.09], [0.67, 0.09], [0.71, 0]]) d.addColorStop(k, `rgba(203,184,255,${a})`); g.fillStyle = d; g.fillRect(0, 0, 64, 96);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/**
 * Espejo (Reflector de Three.js) que enseña el cuerpo completo y no las manos de primera persona.
 * Devuelve un THREE.Group centrado; el espejo mira a +Z local. Llama a grupo.userData.dispose() al quitarlo.
 */
export async function crearEspejo(opts = {}) {
  const { Reflector } = await import('three/addons/objects/Reflector.js');
  const cal = { alta: [0.6, 4], media: [0.5, 2], baja: [0.35, 0] }[opts.calidad] || [0.6, 4];
  const ancho = opts.ancho ?? 1.1, alto = opts.alto ?? 1.9, res = opts.resolucion ?? cal[0], dist = opts.distancia ?? 10;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const tam = () => [Math.max(256, Math.round(innerWidth * dpr * res)), Math.max(256, Math.round(innerHeight * dpr * res))];
  const [tw, th] = tam();
  const tinte = new THREE.Color(opts.tinte ?? 0xbab4c8);
  const espejo = new Reflector(new THREE.PlaneGeometry(ancho, alto), { clipBias: 0.003, textureWidth: tw, textureHeight: th, color: tinte, multisample: opts.multisample ?? cal[1] });
  espejo.name = 'espejo';
  const original = espejo.onBeforeRender;
  const pa = V(), pb = V();
  const velo = new THREE.Mesh(espejo.geometry, new THREE.MeshBasicMaterial({ map: cristalApagado(), transparent: true, depthWrite: false }));
  velo.position.z = 0.003;
  espejo.onBeforeRender = function (renderer, scene, camera) {
    camera.getWorldPosition(pa); espejo.getWorldPosition(pb);
    const k = paso01(dist, dist - 2, pa.distanceTo(pb));
    velo.material.opacity = 1 - k; velo.visible = k < 0.999;
    if (k <= 0.001) return;
    espejo.camera.layers.mask = (camera.layers.mask & ~(1 << CAPAS.primeraPersona)) | (1 << CAPAS.cuerpo) | (1 << CAPAS.reflejo);
    original(renderer, scene, camera);
  };
  const grupo = new THREE.Group();
  grupo.name = 'espejo-cuerpo';
  grupo.add(espejo, velo);
  if (opts.marco !== false) {
    const mm = new THREE.MeshStandardMaterial({ color: opts.colorMarco ?? 0x221a40, roughness: 0.45, metalness: 0.5, flatShading: true });
    const mg = new THREE.MeshBasicMaterial({ color: new THREE.Color(opts.brillo ?? 0xb59bff).multiplyScalar(1.8) });
    const g = 0.07, pz = 0.012;
    const piezas = [[ancho + 2 * g, g, 0, alto / 2 + g / 2], [ancho + 2 * g, g, 0, -alto / 2 - g / 2], [g, alto, ancho / 2 + g / 2, 0], [g, alto, -ancho / 2 - g / 2, 0]];
    for (const [w, h, x, y] of piezas) {
      const caja = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), mm); caja.position.set(x, y, pz); grupo.add(caja);
      const luz = new THREE.Mesh(new THREE.BoxGeometry(w === g ? 0.012 : w - 0.04, h === g ? 0.012 : h - 0.04, 0.01), mg);
      luz.position.set(x * (w === g ? 0.93 : 1), y * (h === g ? 0.97 : 1), pz + 0.027); grupo.add(luz);
    }
  }
  const alRedimensionar = () => { const [w, h] = tam(); espejo.getRenderTarget().setSize(w, h); };
  addEventListener('resize', alRedimensionar);
  grupo.userData.espejo = espejo;
  grupo.userData.dispose = () => {
    removeEventListener('resize', alRedimensionar);
    grupo.parent?.remove(grupo);
    velo.material.map.dispose();
    grupo.traverse(o => { if (o === espejo) return; o.geometry?.dispose(); if (o.material && !o.material._comp) { o.material._comp = 1; o.material.dispose(); } });
    espejo.geometry.dispose();
    espejo.dispose();
  };
  return grupo;
}

/* ------------------------------------------------------------------ utilidades públicas */

/** Gesto natural para la etiqueta de una interacción de la nave ('Coger la caja…' → 'coger'). null si no hay. */
export function gestoPara(etiqueta = '') {
  const t = String(etiqueta || '').toLowerCase();
  if (!t || /^apunta/.test(t)) return null;
  if (/sentar|levantar|butaca|tumbar|litera|dormir|descansar|^(mirar|asomarse)\b/.test(t)) return null;
  if (/acariciar/.test(t)) return 'acariciar';
  if (/saludar|hola|hablar|despertar|charlar/.test(t)) return 'saludar';
  if (/puerta|escotilla|esclusa|compuerta|armario|\bmanta\b/.test(t)) return 'puerta';
  if (/\bgirar\b|v[aá]lvula|volante|\bjunta\b|tuerca/.test(t)) return 'girar';
  if (/mandos|consola|terminal|pulsar|bot[oó]n|panel|pantalla|mesa|escanear|rumbo|acceder|reactor|palanca/.test(t)) return 'pulsar';
  if (/\b(coger|sacar|recoger|tomar|agarrar)\b|\bcaja\b|\blibro\b|\bmanga\b/.test(t)) return 'coger';
  return 'pulsar';
}

const normalizar = n => { const k = String(n || '').toLowerCase().trim(); return GESTOS.includes(k) ? k : ALIAS[k] || null; };

/* ------------------------------------------------------------------ init */

/**
 * Crea el cuerpo en primera persona.
 * @param {THREE.PerspectiveCamera} camera  cámara del jugador (si no está en la escena, se añade).
 * @param {THREE.Scene} scene
 * @param {object} [opts]  ver README.md
 */
export function init(camera, scene, opts = {}) { return deCorrido(hacer(camera, scene, opts)); }

/** Lo mismo sin parar la página: en tandas de 8 ms. Devuelve una promesa con lo que devuelve init(). */
export async function initPorPartes(camera, scene, opts = {}) { return porPartes(hacer(camera, scene, opts)); }

function* hacer(camera, scene, opts) {
  if (!camera?.isCamera || !scene?.isObject3D) throw new Error('cuerpo-fps: init(camera, scene, opts) necesita una cámara y una escena de Three.js');
  const o = {
    traje: 'capitan', colores: null, casco: null, alturaOjos: OJO_BASE, suelo: 0, retroceso: 0.14,
    cabeceo: reducido() ? 0.3 : 0.8, manos: true, cuerpo: true, piernas: true, sombra: true, sobreponer: true,
    calidad: 'alta', hud: {}, onStep: null, onGesto: null, ...opts,
  };
  let pal = paleta(o.traje, o.colores, o.casco);
  const s = o.alturaOjos / OJO_BASE;
  const oyentes = { paso: new Set(), gesto: new Set() };
  const emitir = (ev, d) => { for (const f of oyentes[ev]) { try { f(d); } catch (err) { console.error(err); } } };
  if (o.onStep) oyentes.paso.add(d => o.onStep(d.pie, d));
  if (o.onGesto) oyentes.gesto.add(d => o.onGesto(d.nombre, d));

  // la cámara tiene que estar en la escena para que se dibujen sus hijos
  let camaraAnadida = false;
  if (!camera.parent) { scene.add(camera); camaraAnadida = true; }
  camera.userData.structural = true;   // la nave no la quita al vaciar una sala
  const mascaraOriginal = camera.layers.mask;
  camera.layers.enable(CAPAS.primeraPersona);
  if (o.cuerpo && o.piernas) camera.layers.enable(CAPAS.cuerpo);

  const fp = new THREE.Group();
  fp.name = 'cuerpo-fps:manos';
  fp.renderOrder = ORDEN_MANOS;
  camera.add(fp);
  const fpHolo = new THREE.Group();
  fpHolo.name = 'cuerpo-fps:holo';
  fpHolo.renderOrder = ORDEN_HOLO;
  fp.add(fpHolo);
  const matsFP = materiales(0x0e0a1c);
  const matsCuerpo = materiales(0x06040c);
  const poner = obj => { if (o.sobreponer) alFrente(obj, camera); return obj; };

  let brazos = [], rig = null, holo = null, campo = null, visible = true, destruido = false;
  const motor = new Motor();
  let anim = null;
  const soltarBrazo = br => { fp.remove(br.malla); br.malla.geometry.dispose(); br.malla.skeleton.dispose(); br.pantalla?.geometry.dispose(); br.pantalla?.material.dispose(); };
  function* construir() {
    // primero se hace todo lo nuevo, por partes; después se cambia de una vez
    const nuevos = [yield* hacerBrazoFP(1, pal, matsFP), yield* hacerBrazoFP(-1, pal, matsFP)];
    const otro = yield* hacerCuerpo(pal, matsCuerpo, CAPAS.cuerpo, CAPAS.reflejo);
    for (const br of brazos) soltarBrazo(br);
    brazos = nuevos;
    for (const br of brazos) { fp.add(poner(br.malla)); if (br.pantalla) poner(br.pantalla); }
    rig?.dispose();
    rig = otro;
    rig.raiz.userData.structural = rig.raiz.userData.module = true;
    rig.raiz.userData.movil = true;      // va de sala en sala: la nave no debe apagarlo con la sala donde se creó
    rig.raiz.visible = !!o.cuerpo && visible;
    rig.sombra.visible = !!o.sombra;
    scene.add(rig.raiz);
    if (anim) { anim.rig = rig; } else anim = new AnimCuerpo(rig);
    if (holo) { fpHolo.remove(holo.malla, holo.haz, campo.malla); holo.dispose(); campo.dispose(); }
    holo = crearHolo(pal, o.calidad);
    campo = crearCampo(pal);
    fpHolo.add(poner(holo.malla), poner(holo.haz), poner(campo.malla));
    brazos[1].pantalla.material.map = holo.etex;
    hudSucio = true;
    fp.visible = !!o.manos && visible;
  }
  let hudSucio = true;
  yield* construir();

  // estado
  const camPos = V(), camDir = V(), camQ = new THREE.Quaternion(), velMundo = V(), prev = V();
  let hayPrev = false, yawPrev = 0, pitchPrev = 0;
  const aplicado = { activo: false, pos: V(), off: V(), roll: 0, dRoll: 0 };
  let pasos = 0, pulso = 62, bob = 0;
  const hud = { nave: 'La Malkevnia', sala: '', sub: '', lineas: null, aviso: '', objeto: '', cerca: '', ...o.hud };
  let avisoHasta = 0, avisoVisto = true, tHud = 0, ultimoTexto = '', tiempo = 0;
  let agarrado = null;          // { obj, padre, pos, quat, esc, p0, q0, qHold, t, dur }
  const vuelos = [];            // objetos que vuelven a su sitio
  const espejos = new Set();

  function quitarBalanceo() {
    if (!aplicado.activo) return;
    if (camera.position.equals(aplicado.pos)) camera.position.sub(aplicado.off);
    if (camera.rotation.z === aplicado.roll) camera.rotation.z -= aplicado.dRoll;
    aplicado.activo = false;
  }

  function anchoDe(obj, op) {
    if (op.ancho) return op.ancho / 2;
    try {
      let box;
      if (obj.geometry) { if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox(); box = obj.geometry.boundingBox.clone(); obj.getWorldScale(_v7); box.min.multiply(_v7); box.max.multiply(_v7); }
      else box = new THREE.Box3().setFromObject(obj);
      return (box.max.x - box.min.x) / 2;
    } catch { return 0.15; }
  }

  function agarrar(obj, op) {
    agarrado = {
      obj, padre: obj.parent, pos: obj.position.clone(), quat: obj.quaternion.clone(), esc: obj.scale.clone(),
      p0: V(), q0: new THREE.Quaternion(), qHold: new THREE.Quaternion(), t: 0, dur: 0.5, nombre: op.nombre || '', restaurar: [],
    };
    if (op.orientacion?.isQuaternion) agarrado.qHold.copy(op.orientacion);
    else if (op.orientacion?.isEuler) agarrado.qHold.setFromEuler(op.orientacion);
    else agarrado.qHold.setFromEuler(_e1.set(-0.42, 0, 0));
    fp.attach(obj);
    if (o.sobreponer) obj.traverse(n => { if (n.isMesh || n.isSprite || n.isLine || n.isPoints) agarrado.restaurar.push(alFrente(n, camera)); });
    agarrado.p0.copy(obj.position); agarrado.q0.copy(obj.quaternion);
    hud.objeto = op.nombre || obj.name || 'objeto'; hudSucio = true;
  }

  function liberar(devolver = true, alSoltar) {
    const a = agarrado;
    if (!a) return null;
    agarrado = null;
    motor.agarre = null;
    hud.objeto = ''; hudSucio = true;
    const obj = a.obj;
    for (const f of a.restaurar) f();
    scene.attach(obj);
    if (devolver && a.padre) {
      a.padre.updateWorldMatrix(true, false);
      const dest = _m2.compose(a.pos, a.quat, a.esc).premultiply(a.padre.matrixWorld);
      const pD = V(), qD = new THREE.Quaternion(), sD = V();
      dest.decompose(pD, qD, sD);
      vuelos.push({ obj, padre: a.padre, pos: a.pos, quat: a.quat, esc: a.esc, p0: obj.position.clone(), q0: obj.quaternion.clone(), p1: pD, q1: qD, t: 0, dur: 0.55, alSoltar });
    } else alSoltar?.(obj);
    return obj;
  }

  function setReloj(abrir) {
    if ((motor.agarre || presentado) && abrir) return false;
    motor.reloj = !!abrir;
    if (abrir) { hudSucio = true; if (hud.aviso) avisoVisto = true; }
    return true;
  }

  async function playGesture(nombre, op = {}) {
    if (destruido) return false;
    const n = normalizar(nombre);
    if (!n) { console.warn('cuerpo-fps: gesto desconocido', nombre); return false; }
    if (n === 'reloj') return setReloj(op.abrir ?? !motor.reloj);
    const avisar = fase => emitir('gesto', { nombre: n, fase });
    if (n === 'coger') {
      const obj = op.objeto || op.object || null;
      if (motor.agarre || agarrado) return false;
      const wh = clamp(obj ? anchoDe(obj, op) : (op.ancho || 0.3) / 2, 0.05, 0.24);
      const objetivo = op.objetivo ?? obj ?? null;
      if (objetivo) { if (objetivo.isObject3D) objetivo.getWorldPosition(objCam); else objCam.copy(objetivo); }
      const lejos = objetivo ? Math.max(0.6, objCam.distanceTo(camera.getWorldPosition(_v7))) : 0.6;
      avisar('inicio');
      const ok = await motor.lanzar('coger', {
        wh, whC: clamp(wh * 0.66 / lejos, 0.05, wh), objetivo, sostener: !!obj,
        alContacto: () => { if (obj) agarrar(obj, op); avisar('contacto'); op.alContacto?.(); },
        alFin: () => { if (obj) { motor.agarre = { wh }; motor.hold = sostener(wh); motor.wAgarre = 1; } },
      });
      if (!ok && obj && agarrado?.obj === obj && !motor.agarre) liberar(true);
      avisar(ok ? 'fin' : 'cancelado');
      return ok;
    }
    if (n === 'dejar') {
      if (!motor.agarre) return false;
      avisar('inicio');
      const ok = await motor.lanzar('dejar', { alContacto: () => { liberar(op.devolver !== false, op.alSoltar); avisar('contacto'); op.alContacto?.(); } });
      if (!ok && agarrado) liberar(op.devolver !== false, op.alSoltar);
      avisar(ok ? 'fin' : 'cancelado');
      return ok;
    }
    avisar('inicio');
    const ok = await motor.lanzar(n, { objetivo: op.objetivo ?? null, alContacto: () => { avisar('contacto'); op.alContacto?.(); } });
    avisar(ok ? 'fin' : 'cancelado');
    return ok;
  }

  /* Objeto que flota delante de la cámara y que mueve otro (una caja de la Kallax, un libro): la palma izquierda se
     coloca debajo y lo sigue. Se mide su caja en el espacio de la cámara para no tocarlo aunque gire. */
  let presentado = null;
  const _mp = new THREE.Matrix4(), _cp = V(), _hp = V(), _palma = V(), _qc = new THREE.Quaternion();
  function presentar(obj, op = {}) {
    if (!obj) { presentado = null; motor.palma = null; return () => {}; }
    if (motor.agarre) return () => {};
    motor.reloj = false;
    const caja = new THREE.Box3();
    if (obj.geometry) { if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox(); caja.copy(obj.geometry.boundingBox); }
    else { obj.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert(), b = new THREE.Box3(); obj.traverse(n => { if (!n.geometry) return; if (!n.geometry.boundingBox) n.geometry.computeBoundingBox(); caja.union(b.copy(n.geometry.boundingBox).applyMatrix4(_mp.multiplyMatrices(inv, n.matrixWorld))); }); }
    const este = presentado = { obj, c: caja.getCenter(V()), h: caja.getSize(V()).multiplyScalar(0.5), hueco: op.hueco ?? 0.062, medio: 0.1 };
    return () => { if (presentado === este) presentar(null); };
  }
  function seguirPresentado() {
    const p = presentado;
    if (!p) return;
    if (!p.obj.parent) { presentar(null); return; }
    p.obj.updateWorldMatrix(true, false);
    _mp.copy(camera.matrixWorld).invert().multiply(p.obj.matrixWorld);
    const e = _mp.elements;
    _cp.copy(p.c).applyMatrix4(_mp);
    _hp.set(Math.abs(e[0]) * p.h.x + Math.abs(e[4]) * p.h.y + Math.abs(e[8]) * p.h.z, Math.abs(e[1]) * p.h.x + Math.abs(e[5]) * p.h.y + Math.abs(e[9]) * p.h.z, 0);
    const lejos = -_cp.z;
    if (!(lejos > 0.12)) return;                       // aún está detrás o encima de la cámara
    // la mano se dibuja al alcance del brazo, en la misma línea de visión que el borde de abajo del objeto
    const z = clamp(lejos, 0.36, 0.52), k = z / lejos;
    p.medio = _hp.x * k;
    _palma.set(clamp(_cp.x * k, -0.42, 0.2), clamp((_cp.y - _hp.y) * k - p.hueco, -0.5, 0.05), -z);
    motor.palma = { x: _palma.x - OFRECER_DEDOS.x * 0.07, y: _palma.y - OFRECER_DEDOS.y * 0.07, z: _palma.z - OFRECER_DEDOS.z * 0.07 };
  }
  function actualizarCampo() {
    const w = motor.wPalma, m = campo.malla;
    m.visible = w > 0.03 && visible && o.manos;
    if (!m.visible) return;
    const an = brazos[1].ante;
    _qc.copy(motor.poses[1].q);
    m.position.set(0, -0.026, -0.068).applyQuaternion(_qc).add(an.position);
    m.quaternion.copy(_qc).multiply(_q1.setFromAxisAngle(EJE_X, Math.PI)).multiply(_q2.setFromAxisAngle(EJE_Y, tiempo * 0.9));
    const r = clamp((presentado?.medio ?? 0.08) * 0.42, 0.024, 0.044) * (1 + 0.035 * Math.sin(tiempo * 3.1)) * smooth(w);
    m.scale.set(r, 0.05, r);
    m.material.opacity = smooth(w) * (0.86 + 0.14 * Math.sin(tiempo * 5.3));
  }

  /* Rueda que gira otro (una válvula): la mano derecha agarra el aro y lo sigue. Un aro da vueltas y un brazo no, así que
     la mano acompaña un arco, se abre y vuelve a por otro trozo. */
  let volante = null;
  const _mv = new THREE.Matrix4(), _cv = V(), _zv = V(), _xv = V(), _yv = V(), _rv = V(), _dv = V(), _nv = V();
  function sujetar(obj, op = {}) {
    if (!obj) { volante = null; motor.volante = false; return () => {}; }
    if (motor.agarre) return () => {};
    motor.reloj = false;
    const g = motor.gesto;             // si ya iba hacia ella con un gesto, se queda agarrada
    if (g) { motor.desde = [new Pose().copy(motor.poses[0]), new Pose().copy(motor.poses[1])]; motor.tDesde = 0.18; motor.gesto = null; motor.wVolante = Math.max(motor.wVolante, 0.6); g.resolver(false); }
    const este = volante = { obj, radio: op.radio ?? 0.18, giro: op.giro || (() => 0), fi: 0, abre: 0 };
    motor.volante = true; seguirVolante(1);
    return () => { if (volante === este) sujetar(null); };
  }
  function seguirVolante(dt) {
    const v = volante; if (!v) return;
    if (!v.obj.parent) { sujetar(null); return; }
    v.obj.updateWorldMatrix(true, false);
    _mv.copy(camera.matrixWorld).invert().multiply(v.obj.matrixWorld);
    _cv.setFromMatrixPosition(_mv);
    _zv.set(0, 0, 1).transformDirection(_mv); if (_zv.dot(_cv) > 0) _zv.negate();       // el eje, hacia quien la mira
    _xv.set(1, 0, 0).addScaledVector(_zv, -_zv.x); if (_xv.lengthSq() < 0.05) _xv.set(0, 0, 1).addScaledVector(_zv, -_zv.z); _xv.normalize();
    _yv.crossVectors(_zv, _xv);
    const giro = v.giro() / 4.6, u = giro - Math.floor(giro), vuelta = clamp((u - 0.55) / 0.45, 0, 1);   // 0…0,55 acompaña; lo demás vuelve abierta
    const fi = u < 0.55 ? lerp(-1.1, 0.95, u / 0.55) : lerp(0.95, -1.1, smooth(vuelta)), k = 1 - Math.exp(-22 * dt);
    v.fi += (fi - v.fi) * k; v.abre += (Math.sin(Math.PI * vuelta) - v.abre) * k;
    _rv.copy(_xv).multiplyScalar(Math.cos(v.fi)).addScaledVector(_yv, Math.sin(v.fi));
    _nv.copy(_rv).negate();                                                              // la palma mira al centro
    _dv.copy(_zv).negate().addScaledVector(_rv, -0.12);
    const r = v.radio * 0.92, p = motor.enVolante;
    p.p.copy(_cv).addScaledVector(_rv, r).addScaledVector(_zv, v.radio * 0.14);
    const lejos = -p.p.z; if (!(lejos > 0.2)) return;
    p.p.multiplyScalar(clamp(lejos, 0.45, 0.68) / lejos);                                // al alcance del brazo, en la misma línea de visión
    p.p.addScaledVector(_dv.normalize(), -0.084 - 0.025 * v.abre).addScaledVector(_rv, 0.026 + 0.022 * v.abre);
    orientar(_dv, _nv, p.q); p.flex = 0;
    for (let i = 0; i < 5; i++) p.c[i] = lerp(FORMAS.volante[i], FORMAS.abierta[i] + 0.16, v.abre);
  }

  const objCam = V();
  let estrecho = 0;
  function objetivoEnCamara() {
    const ob = motor.gesto?.objetivo;
    if (!ob || motor.gesto.tocado) return null;
    if (ob.isObject3D) ob.getWorldPosition(objCam); else objCam.copy(ob);
    return camera.worldToLocal(objCam);
  }

  function escribirFP() {
    const fov = camera.isPerspectiveCamera ? Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / TAN_REF : 1;
    const kx0 = clamp((camera.aspect || 1.6) / 1.6, 0.62, 1) * fov;
    // en pantallas estrechas (móvil en vertical) el reloj se lleva al centro
    estrecho = clamp((1.2 - (camera.aspect || 1.6)) / 0.6, 0, 1);
    for (let i = 0; i < 2; i++) {
      const pose = motor.poses[i], br = brazos[i];
      const wp = (i === 1 ? motor.wPalma : motor.wVolante) * (1 - motor.pesoGesto[i]);   // con algo de otro entre manos, medidas reales: manda el objeto
      const kx = lerp(lerp(kx0, fov, motor.wAgarre), 1, wp), ky = lerp(fov, 1, wp);
      const ap = motor.pesoGesto[i] > 0 ? 1 : 0;
      br.ante.position.set(pose.p.x * kx + motor.apunta.x * ap, pose.p.y * ky + motor.apunta.y * ap, pose.p.z);
      br.malla.visible = motor.wFuera < 0.985 || motor.pesoFP[i] > 0.02;   // fuera de cuadro no se dibuja
      if (i === 1 && estrecho > 0) { const w = motor.wReloj * estrecho * (1 - motor.wAgarre); br.ante.position.x += 0.118 * w; br.ante.position.y -= 0.03 * w; br.ante.position.z -= 0.035 * w; }
      _q2.setFromAxisAngle(EJE_X, pose.flex);
      br.ante.quaternion.copy(pose.q).multiply(_q3.copy(_q2).invert());
      br.mano.quaternion.copy(_q2);
      // al llevar la mano hacia el objetivo el codo no se mueve: gira el antebrazo y dobla la muñeca
      if (ap && Math.abs(motor.apunta.x) + Math.abs(motor.apunta.y) > 1e-3) {
        const D0 = _v1.set(0, 0, 1).applyQuaternion(br.ante.quaternion);
        const D1 = _v2.copy(D0).multiplyScalar(CODO_FP).sub(_v3.set(motor.apunta.x, motor.apunta.y, 0)).normalize();
        br.ante.quaternion.premultiply(_q3.setFromUnitVectors(D0, D1));
        br.mano.quaternion.copy(_q3.copy(br.ante.quaternion).invert()).multiply(pose.q);
      }
      // al volante, el antebrazo sale siempre del mismo codo; con la palma, solo cuando sube y si no pasaría por delante de los ojos
      const wc = i === 0 ? wp : wp * smooth(clamp((br.ante.position.y + 0.18) / 0.15, 0, 1));
      if (wc > 1e-3) {
        const D0 = _v1.set(0, 0, 1).applyQuaternion(br.ante.quaternion), D1 = _v2.copy(i === 0 ? CODO_VOLANTE : CODO_PALMA).sub(br.ante.position).normalize();
        br.ante.quaternion.premultiply(_q3.setFromUnitVectors(D0, D1).slerp(_q1.identity(), 1 - wc));
        br.mano.quaternion.copy(_q3.copy(br.ante.quaternion).invert()).multiply(pose.q);
      }
      aplicarDedos(br, pose.c);
    }
  }

  function actualizarObjeto(dt) {
    const a = agarrado;
    if (a) {
      const pD = brazos[0].ante.position, pI = brazos[1].ante.position;
      _v1.set((pD.x + pI.x) / 2, (pD.y + pI.y) / 2 + 0.004, (pD.z + pI.z) / 2 - 0.062);
      if (a.t < a.dur) {
        a.t += dt;
        const u = suave(clamp(a.t / a.dur, 0, 1));
        a.obj.position.lerpVectors(a.p0, _v1, u);
        a.obj.quaternion.slerpQuaternions(a.q0, a.qHold, u);
      } else {
        a.obj.position.copy(_v1);
        a.obj.quaternion.copy(a.qHold).premultiply(_q1.setFromEuler(_e1.set(0, 0, (pD.y - pI.y) * 2)));
      }
    }
    for (let i = vuelos.length - 1; i >= 0; i--) {
      const f = vuelos[i];
      f.t += dt;
      const u = suave(clamp(f.t / f.dur, 0, 1));
      f.obj.position.lerpVectors(f.p0, f.p1, u);
      f.obj.position.y += Math.sin(Math.PI * u) * 0.06;
      f.obj.quaternion.slerpQuaternions(f.q0, f.q1, u);
      if (u >= 1) {
        vuelos.splice(i, 1);
        f.padre.add(f.obj);
        f.obj.position.copy(f.pos); f.obj.quaternion.copy(f.quat); f.obj.scale.copy(f.esc);
        try { f.alSoltar?.(f.obj); } catch (err) { console.error(err); }
      }
    }
  }

  // la hora cambia una vez por minuto: se guarda el texto para no formatearla en cada fotograma
  let horaTxt = '', horaMs = -1e9;
  function horaActual() {
    const ms = performance.now();
    if (ms - horaMs > 1000) { horaMs = ms; const d = new Date(); horaTxt = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
    return horaTxt;
  }

  function actualizarHolo(dt) {
    const w = motor.wReloj, br = brazos[1];
    const abierto = w > 0.02 && visible && o.manos;
    holo.malla.visible = holo.haz.visible = abierto;
    // pantalla del reloj: late si hay un aviso sin ver
    if (br.pantalla) {
      const late = hud.aviso && !avisoVisto ? 0.6 + 0.8 * Math.pow(Math.sin(tiempo * 5), 2) : 1;
      br.pantalla.material.color.setScalar(0.95 * late);
      if (visible && o.manos) holo.esfera(horaActual(), pasos, !!hud.aviso && !avisoVisto);
    }
    if (!abierto) return;
    // texto: como mucho 4 veces por segundo, y solo si cambia
    tHud -= dt;
    if (tHud <= 0 || hudSucio) {
      tHud = 0.25;
      const datos = { ...hud, hora: horaActual(), pasos, pulso: Math.round(pulso), rumbo: hud.rumbo, rumboNombre: hud.rumboNombre };
      const txt = JSON.stringify(datos);
      if (txt !== ultimoTexto || hudSucio) { ultimoTexto = txt; holo.dibujar(datos); }
      hudSucio = false;
    }
    // posición: sobre la esfera del reloj, mirando a los ojos
    br.ante.updateMatrix();
    _v1.copy(br.anclaReloj).applyMatrix4(br.ante.matrix);
    const u = smooth(clamp((w - 0.15) / 0.85, 0, 1));
    _v2.copy(_v1).add(_v3.set(lerp(0.030, 0.004, estrecho), 0.099, -0.020).multiplyScalar(lerp(0.4, 1, u)));
    holo.malla.position.copy(_v2);
    _m1.lookAt(ORIGEN, _v2, EJE_Y);
    holo.malla.quaternion.setFromRotationMatrix(_m1);
    holo.malla.scale.set(lerp(0.25, 1, u), lerp(0.04, 1, u), 1);
    const parpadeo = 0.9 + 0.1 * Math.sin(tiempo * 37) * Math.sin(tiempo * 11);
    holo.malla.material.opacity = u * parpadeo;
    holo.haz.material.opacity = u * 0.55 * parpadeo;
    // haz: dos vértices en el reloj y dos en el borde de abajo del panel
    const pos = holo.haz.geometry.attributes.position, sx = holo.malla.scale.x, sy = holo.malla.scale.y;
    const qx = _v3.set(0.088 * sx, 0, 0).applyQuaternion(holo.malla.quaternion), qy = _v4.set(0, -0.055 * sy, 0).applyQuaternion(holo.malla.quaternion);
    pos.setXYZ(0, _v1.x - 0.012, _v1.y + 0.002, _v1.z); pos.setXYZ(1, _v1.x + 0.012, _v1.y + 0.002, _v1.z);
    pos.setXYZ(2, _v2.x - qx.x + qy.x, _v2.y - qx.y + qy.y, _v2.z - qx.z + qy.z);
    pos.setXYZ(3, _v2.x + qx.x + qy.x, _v2.y + qx.y + qy.y, _v2.z + qx.z + qy.z);
    pos.needsUpdate = true;
  }

  function update(dt, est = {}) {
    if (destruido) return;
    dt = clamp(Number(dt) || 0, 0, 0.1);
    tiempo += dt;
    if (camaraAnadida && !camera.parent) scene.add(camera);
    quitarBalanceo();
    camera.updateMatrixWorld();
    camera.getWorldPosition(camPos);
    camera.getWorldDirection(camDir);
    const yaw = Math.atan2(-camDir.x, -camDir.z), pitch = Math.asin(clamp(camDir.y, -1, 1));
    // velocidad (de la cámara, o la que diga el anfitrión)
    if (hayPrev && dt > 0) {
      const dx = camPos.x - prev.x, dz = camPos.z - prev.z;
      if (dx * dx + dz * dz > 6.25) velMundo.set(0, 0, 0);
      else { velMundo.x = amort(velMundo.x, dx / dt, 10, dt); velMundo.z = amort(velMundo.z, dz / dt, 10, dt); }
    }
    const giroYaw = hayPrev && dt > 0 ? difAng(yawPrev, yaw) / dt : 0, giroPitch = hayPrev && dt > 0 ? (pitch - pitchPrev) / dt : 0;
    prev.copy(camPos); yawPrev = yaw; pitchPrev = pitch; hayPrev = true;
    const mov = est.moving ?? est.moviendo;
    let v = est.speed ?? est.velocidad ?? Math.hypot(velMundo.x, velMundo.z);
    if (mov === false) v = 0;
    const sentado = !!(est.seated ?? est.sentado);
    let listo = est.interacting ?? est.interactuando ?? null;
    if (listo === true) listo = 'pulsar';
    else if (listo && typeof listo === 'object') listo = listo.gesto || 'pulsar';
    else if (typeof listo === 'string') listo = normalizar(listo) || 'pulsar';
    else listo = null;
    // motor
    const pisadas = motor.avanzar(dt, { velocidad: v, sentado, listo, giroYaw, giroPitch, pitch, fuera: !!(est.lowered ?? est.bajadas) });
    for (const pie of pisadas) {
      pasos++;
      emitir('paso', { pie, intensidad: clamp(0.6 + 0.1 * v, 0.6, 1.2), velocidad: v, superficie: est.surface ?? est.superficie, pasos });
    }
    pulso = amort(pulso, 62 + 8 * clamp(v / 3.4, 0, 1) + 38 * motor.wCarrera, motor.wCarrera > 0.2 ? 0.18 : 0.06, dt);
    // balanceo de cabeza
    const k = o.cabeceo * motor.wAndar * (1 - motor.wSentado);
    const f = motor.fase;
    const amp = clamp(0.01 + 0.0052 * v, 0, 0.042) * k;
    bob = amp * vaiven(f, motor.wCarrera);
    if (k > 0.0001 && visible) {
      const lat = clamp(0.006 + 0.0024 * v, 0, 0.022) * k * Math.sin(f);
      const roll = 0.0032 * Math.pow(Math.min(v, 6), 0.6) * k * Math.sin(f);
      aplicado.off.set(Math.cos(yaw) * lat, bob, -Math.sin(yaw) * lat);
      camera.position.add(aplicado.off);
      camera.rotation.z += roll;
      aplicado.pos.copy(camera.position); aplicado.roll = camera.rotation.z; aplicado.dRoll = roll; aplicado.activo = true;
      camera.updateMatrixWorld();
    } else bob = 0;
    // manos
    seguirPresentado();
    seguirVolante(dt);
    motor.posar();
    motor.apuntar(objetivoEnCamara());
    if (visible) { escribirFP(); actualizarCampo(); }
    actualizarObjeto(dt);
    // HUD del reloj
    const rumbo = ((Math.round(THREE.MathUtils.radToDeg(Math.atan2(-Math.cos(yaw), -Math.sin(yaw)))) % 360) + 360) % 360;
    hud.rumbo = rumbo; hud.rumboNombre = RUMBOS[Math.round(rumbo / 90) % 4];
    if (hud.aviso && avisoHasta && performance.now() > avisoHasta) { hud.aviso = ''; hudSucio = true; }
    if (est.sala && est.sala !== hud.sala) { hud.sala = est.sala; hudSucio = true; }
    actualizarHolo(dt);
    // cuerpo completo
    if (o.cuerpo && visible) {
      camera.getWorldQuaternion(camQ);
      camera.getWorldPosition(camPos);
      anim.actualizar(dt, { motor, s, suelo: o.suelo, pos: camPos, yawCam: yaw, pitchCam: pitch, camMatrix: camera.matrixWorld, camQuat: camQ, vel: velMundo, retroceso: o.retroceso * s, bob: bob * 0.8 });
    }
  }

  function setVisible(v = {}) {
    if (typeof v === 'boolean') v = { todo: v };
    if (v.todo !== undefined) { visible = !!v.todo; if (!visible) quitarBalanceo(); }
    if (v.manos !== undefined) o.manos = !!v.manos;
    if (v.cuerpo !== undefined) o.cuerpo = !!v.cuerpo;
    if (v.piernas !== undefined) o.piernas = !!v.piernas;
    fp.visible = visible && o.manos;
    rig.raiz.visible = visible && o.cuerpo;
    if (o.cuerpo && o.piernas) camera.layers.enable(CAPAS.cuerpo); else camera.layers.disable(CAPAS.cuerpo);
  }

  function dispose() {
    if (destruido) return;
    quitarBalanceo();
    destruido = true;
    if (agarrado) liberar(true);
    for (const f of vuelos) { f.padre.add(f.obj); f.obj.position.copy(f.pos); f.obj.quaternion.copy(f.quat); f.obj.scale.copy(f.esc); }
    vuelos.length = 0; presentado = null;
    for (const e of espejos) e.userData.dispose?.();
    espejos.clear();
    for (const br of brazos) soltarBrazo(br);
    camera.remove(fp);
    holo.dispose(); campo.dispose();
    rig.dispose();
    for (const m of [matsFP.base, matsFP.brillo, matsCuerpo.base, matsCuerpo.brillo]) m.dispose();
    camera.layers.mask = mascaraOriginal;
    if (camaraAnadida) scene.remove(camera);
    oyentes.paso.clear(); oyentes.gesto.clear();
  }

  const api = {
    CAPAS,
    update,
    playGesture,
    dispose,
    /** Abre o cierra el holo-reloj. */
    setReloj,
    alternarReloj: () => setReloj(!motor.reloj),
    get relojAbierto() { return motor.reloj; },
    /** Cambia el traje ('capitan' | 'espacial') y, si quieres, algunos colores y el casco. */
    setTraje(nombre, colores, casco) { o.traje = nombre; if (colores) o.colores = { ...(o.colores || {}), ...colores }; if (casco !== undefined) o.casco = casco; pal = paleta(o.traje, o.colores, o.casco); deCorrido(construir()); },
    setColores(colores) { o.colores = { ...(o.colores || {}), ...colores }; pal = paleta(o.traje, o.colores, o.casco); deCorrido(construir()); },
    /** Casco puesto (true), quitado (false) o el que lleve el traje (null). */
    setCasco(c) { o.casco = c; pal = paleta(o.traje, o.colores, o.casco); deCorrido(construir()); },
    get traje() { return pal.tipo; },
    get casco() { return !!pal.casco; },
    /** Datos del holo-reloj: { nave, sala, sub, lineas: [3 textos], objeto, cerca }. */
    setHud(d = {}) { Object.assign(hud, d); hudSucio = true; },
    /** Aviso en el reloj: la esfera late hasta que lo miras. */
    notificar(texto, op = {}) { hud.aviso = String(texto || ''); avisoVisto = motor.reloj; avisoHasta = op.ms ? performance.now() + op.ms : 0; hudSucio = true; },
    setCabeceo(k) { o.cabeceo = clamp(Number(k) || 0, 0, 1.5); },
    get cabeceo() { return o.cabeceo; },
    setVisible,
    /**
     * La palma izquierda acompaña a un objeto que flota delante de la cámara y que mueve otro módulo.
     * presentar(null) la retira. Devuelve una función que hace lo mismo si nadie la ha cambiado antes.
     */
    presentar,
    get presentando() { return presentado?.obj || null; },
    /**
     * La mano derecha agarra una rueda que gira otro módulo (una válvula) y la acompaña. objeto: Object3D centrado en la
     * rueda, con el eje en su Z local. op: { radio (m), giro: () => ángulo actual en radianes }. sujetar(null) la suelta.
     */
    sujetar,
    get sujetando() { return volante?.obj || null; },
    /** Suelta lo que lleves en las manos sin gesto. Devuelve el objeto. */
    soltar: (devolver = true) => { const obj = agarrado?.obj || null; motor.agarre = null; motor.wAgarre = 0; if (agarrado) liberar(devolver); return obj; },
    get sosteniendo() { return agarrado?.obj || null; },
    get pasos() { return pasos; },
    get pulso() { return Math.round(pulso); },
    get fase() { return motor.fase; },
    /** Espejo que enseña este cuerpo. Se limpia solo con dispose(). */
    async crearEspejo(op = {}) { const e = await crearEspejo({ calidad: o.calidad, ...op }); espejos.add(e); return e; },
    on(ev, fn) { if (!oyentes[ev]) throw new Error('cuerpo-fps: evento desconocido ' + ev); oyentes[ev].add(fn); return () => oyentes[ev].delete(fn); },
    get manos() { return fp; },
    get cuerpo() { return rig.raiz; },
  };
  return api;
}

/* ------------------------------------------------------------------ figura suelta */

/**
 * El mismo cuerpo, sin cámara: un maniquí con el traje que no llevas o una figura en una escena.
 * update(dt, { x, y, z, yaw, pitch, velocidad, sentado, gesto }), con el yaw de la nave (0 mira a −Z).
 */
export function crearFigura(opts = {}) {
  const pal = paleta(opts.traje, opts.colores, opts.casco);
  const mats = materiales(0x06040c);
  const capa = opts.capa ?? 0;
  const rig = deCorrido(hacerCuerpo(pal, mats, capa, capa));
  const motor = new Motor(), anim = new AnimCuerpo(rig);
  const s = (opts.alturaOjos ?? OJO_BASE) / OJO_BASE;
  const ojos = V(), vel = V(), prev = V(), camM = new THREE.Matrix4(), camQ = new THREE.Quaternion();
  let hay = false;
  return {
    root: rig.raiz,
    update(dt, e = {}) {
      dt = clamp(Number(dt) || 0, 0, 0.1);
      const yaw = e.yaw ?? 0, pitch = e.pitch ?? 0, suelo = e.y ?? 0, sentado = !!e.sentado;
      ojos.set(e.x ?? 0, suelo + (sentado ? 1.2 : OJO_BASE) * s, e.z ?? 0);
      if (hay && dt > 0) {
        const dx = ojos.x - prev.x, dz = ojos.z - prev.z;
        if (dx * dx + dz * dz > 6.25) vel.set(0, 0, 0);
        else { vel.x = amort(vel.x, dx / dt, 8, dt); vel.z = amort(vel.z, dz / dt, 8, dt); }
      }
      prev.copy(ojos); hay = true;
      const v = sentado ? 0 : e.velocidad ?? Math.hypot(vel.x, vel.z);
      if (e.gesto) { const n = normalizar(e.gesto); if (n && n !== motor.gesto?.nombre) motor.lanzar(n); }
      motor.avanzar(dt, { velocidad: v, sentado, listo: null });
      motor.posar();
      camQ.setFromEuler(_e1.set(pitch, yaw, 0, 'YXZ'));
      camM.compose(ojos, camQ, UNO);
      anim.actualizar(dt, { motor, s, suelo, pos: ojos, yawCam: yaw, pitchCam: pitch, camMatrix: camM, camQuat: camQ, vel, retroceso: 0.14 * s, bob: 0 });
    },
    playGesture: n => { const k = normalizar(n); return k ? motor.lanzar(k) : Promise.resolve(false); },
    dispose() { rig.dispose(); mats.base.dispose(); mats.brillo.dispose(); },
  };
}

export default init;
