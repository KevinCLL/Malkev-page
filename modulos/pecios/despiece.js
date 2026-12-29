// Muchas piezas dentro de un solo móvil: fichas en fila, pinzas, los palos de un barco. Cada una tiene su sitio y se mueven los vértices, así que cuenta como una sola cosa que dibujar.
import * as THREE from 'three';
import { V3 } from './kit.js';
const { abs, max, min, hypot } = Math;

/**
 * `piezas[i]`: { M (dónde nace), a, b (esquinas de lo que ocupa, vista desde M) }. `pon(i, M)` la lleva a otro sitio; `pon(i, null)`, la esconde. `todo: true` en una pieza: se queda con lo que no sea de ninguna.
 * La malla la crea el motor después de construir: hasta entonces, se apunta y se hace al llegar.
 */
export function despieza(grupo, piezas, { margen = .0012, alcance = 0 } = {}) {
  let D = null, malla = null; const espera = new Map(), v = V3(), n3 = new THREE.Matrix3();
  const prepara = () => {
    if (D) return true; malla = grupo.children.find(x => x.isMesh); if (!malla) return false; const p = malla.geometry.attributes.position, n = malla.geometry.attributes.normal, I = piezas.map(x => x.M.clone().invert()), L = piezas.map(() => [[], [], []]); let u = 0;
    for (let k = 0; k < p.count; k++) for (let j = 0; j < piezas.length; j++) { const i = (u + j) % piezas.length, { a, b, todo } = piezas[i]; if (todo) continue; v.fromBufferAttribute(p, k).applyMatrix4(I[i]); if (v.x < a[0] - margen || v.y < a[1] - margen || v.z < a[2] - margen || v.x > b[0] + margen || v.y > b[1] + margen || v.z > b[2] + margen) continue; u = i; L[i][0].push(k); L[i][1].push(v.x, v.y, v.z); v.fromBufferAttribute(n, k).transformDirection(I[i]); L[i][2].push(v.x, v.y, v.z); break; }
    D = L.map(([a, b, c]) => ({ v: Uint32Array.from(a), l: Float32Array.from(b), n: Float32Array.from(c) })); p.setUsage(THREE.DynamicDrawUsage); n.setUsage(THREE.DynamicDrawUsage); if (alcance) { malla.geometry.boundingSphere.radius += alcance; grupo.userData.radio = (grupo.userData.radio || 0) + alcance; }
    for (const [i, M] of espera) mueve(i, M); espera.clear(); return true;
  };
  const mueve = (i, M) => {
    const { v: V, l, n } = D[i], P = malla.geometry.attributes.position, N = malla.geometry.attributes.normal; if (!M) { for (let k = 0; k < V.length; k++) P.setXYZ(V[k], 0, -9, 0); P.needsUpdate = true; return; }
    const e = M.elements; n3.setFromMatrix4(M); const q = n3.elements; for (let k = 0; k < V.length; k++) { const x = l[k * 3], y = l[k * 3 + 1], z = l[k * 3 + 2], a = n[k * 3], b = n[k * 3 + 1], c = n[k * 3 + 2]; P.setXYZ(V[k], e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); const r = q[0] * a + q[3] * b + q[6] * c, s = q[1] * a + q[4] * b + q[7] * c, t = q[2] * a + q[5] * b + q[8] * c, h = hypot(r, s, t) || 1; N.setXYZ(V[k], r / h, s / h, t / h); } P.needsUpdate = N.needsUpdate = true;
  };
  const d = { prepara, pon(i, M) { if (prepara()) mueve(i, M); else { espera.set(i, M ? M.clone() : null); PENDIENTES.add(d); } }, get listo() { return !!D; }, cuantos: i => D?.[i].v.length ?? -1, grupo }; return d;
}
const PENDIENTES = new Set();
/** En cada fotograma: coloca lo que se pidió mover antes de que hubiera malla. */
export function atiende() { if (PENDIENTES.size) for (const d of PENDIENTES) if (d.prepara()) PENDIENTES.delete(d); }

/* ---------------------------------------------------------------- caminos */
/** Una línea quebrada con las esquinas redondeadas: `r`, cuánto se recorta de cada lado. */
export function redondea(P, r, n = 6) {
  P = P.map(p => p.isVector3 ? p : V3(...p)); const o = [P[0].clone()]; for (let i = 1; i < P.length - 1; i++) { const [a, b, c] = [P[i - 1], P[i], P[i + 1]], u = a.clone().sub(b), w = c.clone().sub(b), t = min(r, u.length() * .5, w.length() * .5), p = b.clone().addScaledVector(u.normalize(), t), q = b.clone().addScaledVector(w.normalize(), t); if (abs(u.dot(w) + 1) < 1e-4) { o.push(b.clone()); continue; } for (let k = 0; k <= n; k++) { const s = k / n; o.push(p.clone().multiplyScalar((1 - s) ** 2).addScaledVector(b, 2 * s * (1 - s)).addScaledVector(q, s * s)); } } o.push(P[P.length - 1].clone()); return o;
}
/** Un camino medido: `en(s, p, d)` deja en `p` el punto a `s` metros del principio y en `d`, hacia dónde va. */
export function camino(P) {
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1])); let h = 0; const total = L[L.length - 1];
  return { P, L, total, en(s, p, d) { s = max(0, min(total, s)); while (h > 0 && L[h] > s) h--; while (h < P.length - 2 && L[h + 1] < s) h++; const t = (s - L[h]) / (L[h + 1] - L[h] || 1); p.lerpVectors(P[h], P[h + 1], t); d?.subVectors(P[h + 1], P[h]).normalize(); return p; }, cerca(q) { let b = 1e9, r = 0; const p = V3(); for (let s = 0; s <= total; s += .02) { this.en(s, p); const e = p.distanceToSquared(q); if (e < b) { b = e; r = s; } } return r; }, trozo(a, b, paso = .1) { const o = [], n = max(1, Math.round((b - a) / paso)); for (let i = 0; i <= n; i++) o.push(this.en(a + (b - a) * i / n, V3())); return o; } };
}

/* ---------------------------------------------------------- cosas que caen */
/** Una fila de cosas de pie, a `paso` una de otra: al caer la primera, caen todas. Alto h, grueso t. Los ángulos salen de apoyarse cada una en la siguiente. */
export function crearFila({ n, h, t, paso, pinta, falta = () => false }) {
  const TOCA = Math.asin((paso - t) / h), A = new Float32Array(n), MEDIA = Math.PI / 2, atras = (a, juntas) => max(0, a + Math.asin(max(-1, min(1, (paso * Math.cos(a) - t) / h)))); let k = 0, phi = 0, tope = false, antes = -1;
  const fila = {
    TOCA, A, get k() { return k; }, get phi() { return phi; },
    /** Que la última en moverse sea la `k`, con ángulo `f`. */
    pon(q, f) { k = q; phi = f; const desde = max(0, min(antes < 0 ? 0 : antes, k) - 22), hasta = min(n - 1, max(antes, k) + 1); let a = f; for (let i = hasta; i >= desde; i--) { const b = i > k ? 0 : i === k ? f : (a = atras(a), a); if (i === k) a = f; if (abs(A[i] - b) > 1e-4 || antes < 0) { A[i] = b; pinta(i, b); } } antes = k; },
    /** Avanza `dt` segundos a `v` fichas por segundo. Devuelve true cuando ya no puede seguir. */
    anda(dt, v, tumba = 6) { let e = dt * v; while (e > 1e-6) { const fin = k >= n - 1 || falta(k + 1); if (phi < TOCA) { const s = (phi / TOCA) ** (1 / 1.6), q = min(1, s + e); e -= q - s; this.pon(k, TOCA * q ** 1.6); if (q >= 1 && !fin) { this.pon(k + 1, 0); fila.alCaer?.(k); } else if (q >= 1) phi = TOCA + 1e-4; } else if (fin) { const q = min(MEDIA, phi + (phi - TOCA + .12) * tumba * dt * 3); this.pon(k, q); return q >= MEDIA; } else { this.pon(k + 1, 0); fila.alCaer?.(k); } } return false; },
    /** Al revés: se van poniendo de pie. Devuelve true al llegar a la `meta`. */
    vuelve(dt, v, meta = 0) { let e = dt * v; while (e > 1e-6) { if (phi > TOCA) { const q = phi - min(phi - TOCA, dt * 7); e = q > TOCA + 1e-6 ? 0 : e; this.pon(k, q); if (e === 0) return false; } const s = (max(0, phi) / TOCA) ** (1 / 1.6), q = max(0, s - e); e -= s - q; this.pon(k, TOCA * q ** 1.6); if (q <= 0) { if (k <= meta) return true; this.pon(k - 1, TOCA); fila.alLevantar?.(k); } } return false; },
  }; void tope; return fila;
}
