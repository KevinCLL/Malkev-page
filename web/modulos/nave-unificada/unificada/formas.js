//# allFunctionsCalledOnLoad
// Dos cosas de three que la nave repite mucho al cargar, con el mismo resultado y menos trabajo.
//
// - La caja de cantos redondos: three la construye vértice a vértice cada vez, con dos arcocosenos en cada uno. De una caja a otra
//   solo cambian las medidas y el radio, así que lo demás se calcula una vez por número de cortes y se guarda.
//   El mapa de módulos de la página trae aquí a quien pida «three/addons/geometries/RoundedBoxGeometry.js».
// - Copiar una forma (`geometry.clone()`): three construye antes otra con las medidas de fábrica, y la tira. Basta con el hueco:
//   todo lo que tiene se lo da la copia.
//
// Salen idénticas a las de three bit a bit, y por eso las cuentas van en su mismo orden. Lo comprueba carga/formas.mjs con las que
// construye la nave y con miles al azar.

import * as T from 'three';

const { PI, sign, min, max, floor } = Math, { BufferGeometry, BufferAttribute } = T;

/* ---------- caja de cantos redondos ---------- */
// por cara: hacia dónde mira, y para cada una de las dos coordenadas de la textura, qué eje recorre, cuál no cuenta y si va al revés
const CARAS = [
  { mira: [1, 0, 0], u: ['z', 'y', false], v: ['y', 'z', true] }, { mira: [-1, 0, 0], u: ['z', 'y', true], v: ['y', 'z', true] },
  { mira: [0, 1, 0], u: ['x', 'z', true], v: ['z', 'x', false] }, { mira: [0, -1, 0], u: ['x', 'z', true], v: ['z', 'x', true] },
  { mira: [0, 0, 1], u: ['x', 'y', true], v: ['y', 'x', true] }, { mira: [0, 0, -1], u: ['x', 'y', false], v: ['y', 'x', true] },
];
const moldes = new Map();
/** Lo que no depende de las medidas: de qué lado cae cada vértice, hacia dónde mira y en qué punto del arco está para la textura. */
function molde(S) {
  let m = moldes.get(S); if (m) return m;
  const caja = new T.BoxGeometry(1, 1, 1, S, S, S), p = caja.toNonIndexed().attributes.position.array, n = p.length / 3, medio = 0.5 / S;
  m = { n, lados: new Float64Array(n * 3), normal: new Float64Array(n * 3), arco: new Float64Array(n * 2), antes: new Uint8Array(n * 2), grupos: caja.groups, parametros: caja.parameters };
  const v = new T.Vector3(), q = new T.Vector3(), cara = new T.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromArray(p, i * 3); m.lados[i * 3] = sign(v.x); m.lados[i * 3 + 1] = sign(v.y); m.lados[i * 3 + 2] = sign(v.z);
    v.x -= sign(v.x) * medio; v.y -= sign(v.y) * medio; v.z -= sign(v.z) * medio; v.normalize().toArray(m.normal, i * 3);
    const C = CARAS[floor(i / (n / 6))]; cara.set(...C.mira);
    [C.u, C.v].forEach(([recorre, fuera], k) => {
      q.copy(v); q[fuera] = 0; q.normalize();
      m.arco[i * 2 + k] = 1.0 - (q.angleTo(cara) / (PI / 4)); m.antes[i * 2 + k] = sign(q[recorre]) === 1 ? 1 : 0;
    });
  }
  m.normales = new Float32Array(m.normal); moldes.set(S, m); return m;
}
/** Qué parte de la textura se lleva el arco de un canto, y qué parte lo que hay entre los dos. */
function reparto(lado, radio) { const arcos = 2 * PI * radio / 4, centro = max(lado - 2 * radio, 0); return [0.5 * arcos / (arcos + centro), centro / (arcos + centro)]; }

export class RoundedBoxGeometry extends T.BoxGeometry {
  constructor(width = 1, height = 1, depth = 1, segments = 2, radius = 0.1) {
    super();   // la caja más simple: solo se aprovecha el objeto
    const S = segments * 2 + 1, m = molde(S); radius = min(width / 2, height / 2, depth / 2, radius);
    this.parameters = { ...m.parametros }; this.groups = m.grupos.map(g => ({ ...g }));
    if (S === 1) return;                                     // sin cortes, la de three también se queda en esta caja
    const { n, lados, normal, arco, antes } = m, P = new Float32Array(n * 3), UV = new Float32Array(n * 2), bx = width / 2 - radius, by = height / 2 - radius, bz = depth / 2 - radius;
    for (let i = 0; i < n * 3; i += 3) {
      P[i] = bx * lados[i] + normal[i] * radius; P[i + 1] = by * lados[i + 1] + normal[i + 1] * radius; P[i + 2] = bz * lados[i + 2] + normal[i + 2] * radius;
    }
    const partes = { x: reparto(width, radius), y: reparto(height, radius), z: reparto(depth, radius) }, porCara = n / 6;
    for (let c = 0; c < 6; c++) for (let k = 0; k < 2; k++) {
      const [recorre, , alReves] = k ? CARAS[c].v : CARAS[c].u, [canto, centro] = partes[recorre];
      for (let i = (c * porCara) * 2 + k, fin = (c + 1) * porCara * 2; i < fin; i += 2) {
        const t = antes[i] ? arco[i] * canto : centro + canto + canto * (1.0 - arco[i]); UV[i] = alReves ? 1.0 - t : t;
      }
    }
    this.index = null;
    this.attributes.position = new BufferAttribute(P, 3); this.attributes.normal = new BufferAttribute(m.normales.slice(), 3); this.attributes.uv = new BufferAttribute(UV, 2);
  }
}

/* ---------- copiar una forma ---------- */
// solo las que se hacen a partir de unas medidas, que no guardan nada más que lo que ya se lleva la copia
const DE_MEDIDAS = new Set([RoundedBoxGeometry, T.BoxGeometry, T.PlaneGeometry, T.CircleGeometry, T.RingGeometry, T.SphereGeometry, T.CylinderGeometry, T.ConeGeometry, T.CapsuleGeometry, T.TorusGeometry,
  T.TorusKnotGeometry, T.LatheGeometry, T.ExtrudeGeometry, T.ShapeGeometry, T.PolyhedronGeometry, T.TetrahedronGeometry, T.OctahedronGeometry, T.IcosahedronGeometry, T.DodecahedronGeometry]);
const copiar = BufferGeometry.prototype.clone;
BufferGeometry.prototype.clone = function () {
  if (!DE_MEDIDAS.has(this.constructor)) return copiar.call(this);
  const g = Reflect.construct(BufferGeometry, [], this.constructor); g.type = this.type; return g.copy(this);
};
