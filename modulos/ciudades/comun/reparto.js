// Qué se dibuja desde cada sitio. Una calle larga se parte en tramos, y lo menudo de cada tramo (macetas, baldas, bisagras) solo se dibuja de cerca;
// lo que asoma por encima de los muros va aparte, porque también se ve desde las piezas de al lado.
//   const T = repartir(S, 'calle', { largo: 27, menudo: 1.2, alto: 4.3 });  …construir…  se_ve: () => ['fuera', ...T.cerca(z, 54)]
// Las etiquetas salen solas: `calle` (lo grande), `calle-alta` (lo que está entero por encima de `alto`) y `calle-0`, `calle-1`… (lo menudo, por tramos). Lo que luce se queda siempre: una lámpara que aparece de golpe se ve de lejos.
import * as THREE from 'three';

/** Parte una pieza larga en tramos a lo largo de z, para que el motor pueda descartar los que no salen en la imagen. Cada tramo lleva solo sus vértices. */
export function trocear(g, M, largo) {
  const p = g.attributes.position, idx = g.index?.array, n = idx ? idx.length : p.count, z = new Float32Array(p.count), v = new THREE.Vector3(), T = new Map(); for (let i = 0; i < p.count; i++) z[i] = v.fromBufferAttribute(p, i).applyMatrix4(M).z;
  for (let t = 0; t < n; t += 3) { const a = idx ? idx[t] : t, b = idx ? idx[t + 1] : t + 1, c = idx ? idx[t + 2] : t + 2, k = Math.floor(-(z[a] + z[b] + z[c]) / 3 / largo); let l = T.get(k); if (!l) T.set(k, l = []); l.push(a, b, c); }
  if (T.size < 2) return [g];
  return [...T.values()].map((l) => { const nuevo = new Map(), orden = [], I = l.map((i) => { let k = nuevo.get(i); if (k === undefined) { nuevo.set(i, k = orden.length); orden.push(i); } return k; }), q = new THREE.BufferGeometry(); for (const [nombre, at] of Object.entries(g.attributes)) { const s = at.itemSize, A = new at.array.constructor(orden.length * s); orden.forEach((i, j) => { for (let e = 0; e < s; e++) A[j * s + e] = at.array[i * s + e]; }); q.setAttribute(nombre, new THREE.BufferAttribute(A, s, at.normalized)); } q.setIndex(I); return q; });
}

export function repartir(S, zona, { largo = 27, menudo = 1.2, alto = Infinity, largas = [zona] } = {}) {
  const base = S.pieza, c = new THREE.Vector3(), hay = new Map();
  S.pieza = (g, m, op = {}) => {
    if (op.zona === zona && g?.attributes && !(m?.brillo > 0.3)) {
      if (!g.boundingSphere) g.computeBoundingSphere(); const M = S.matriz(op.en), r = g.boundingSphere.radius * M.getMaxScaleOnAxis(); c.copy(g.boundingSphere.center).applyMatrix4(M);
      if (r < menudo * 3 && c.y - r > alto) op = { ...op, zona: `${zona}-alta` }; else if (r < menudo) { const k = Math.floor(-c.z / largo), n = `${zona}-${k}`; if (!hay.has(k)) hay.set(k, n); op = { ...op, zona: n }; }
    }
    if (largas.includes(op.zona) && g?.attributes && !op.choca) { if (!g.boundingBox) g.computeBoundingBox(); const M = S.matriz(op.en), b = new THREE.Box3().copy(g.boundingBox).applyMatrix4(M); if (b.max.z - b.min.z > largo * 1.5) { for (const q of trocear(g, M, largo)) base(q, m, op); return; } }
    return base(g, m, op);
  };
  /** Los tramos que quedan a menos de `d` metros de una z. */
  return { cerca(z, d) { const L = []; for (const [k, n] of hay) { const a = -k * largo, b = a - largo; if (z < a + d && z > b - d) L.push(n); } return L; }, get tramos() { return [...hay.values()]; }, acaba() { S.pieza = base; } };
}
