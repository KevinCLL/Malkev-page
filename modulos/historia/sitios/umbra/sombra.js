// sombra.js · La sombra de las cosas de Umbra, hecha una sola vez: todas vistas desde el sol en un plano de 104 × 29 m, a dos dedos y medio por punto.
// Rojo: cuánto tapa. Verde: a qué distancia está lo que tapa (ya multiplicado por el rojo, para que al desenfocar no se mezcle con el vacío). Lo soñado no pasa por aquí.
import * as THREE from 'three';
import { CX, CZ, EA, EB, SOL, SOL_ALTO, N, PASO, X0, Z0, lim } from './relieve.js';
export const ANCHO = 104, ALTO = 29, SUBE = [-EB[0] * Math.sin(SOL_ALTO), Math.cos(SOL_ALTO), -EB[1] * Math.sin(SOL_ALTO)];
const v = new THREE.Vector3();

/** Una S que apunta lo que se va poniendo, además de ponerlo. */
export function espiar(S, lista = []) {
  const e = Object.create(S), M = new THREE.Matrix4(), dibujos = e.dibujos = []; e.lista = lista;
  // además de la sombra, apunta lo que hay que volver a dibujar a lápiz en el sueño. soloChoca: una caja que nadie ve. raya: qué bordes se repasan; clase: 1, papel escrito
  e.pieza = (g, m, o = {}) => { const en = S.matriz(o.en); if (o.soloChoca) return S.choque(g, { en, suelo: o.suelo ?? 0 }); if (o.sombra !== false) lista.push([g, en, 1]); if (o.dibujo !== false) dibujos.push([g, en, { raya: o.raya, clase: o.clase, angulo: o.angulo }]); return S.pieza(g, m, o); }; e.cristal = (g, o) => { const en = S.matriz(o?.en); lista.push([g, en, 0.3]); dibujos.push([g, en, {}]); return S.cristal(g, o); };
  e.movil = (g, m, o = {}) => { const p = Array.isArray(g) ? g : [[g, m]]; if (o.sombra !== false && !o.invisible) for (const [q, , en] of p) lista.push([q, M.clone().multiplyMatrices(S.matriz(o.en), S.matriz(en)), 1]); return S.movil(g, m, o); }; return e;
}
/** Pinta la lista en el plano del sol. `k`: 1, entero (4096 × 1024); 0,5, para tarjetas modestas. */
export async function siluetas(lista, k = 1, respiro = async () => {}) {
  const W = 4096 * k, H = 1024 * k, T = new Uint8Array(W * H), D = new Float32Array(W * H).fill(-1e3), P = [];
  for (const [g, M, a] of lista) {
    const p = g.attributes.position, I = g.index?.array, n = I ? I.length : p.count, A = a * 255; P.length = 0;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); const x = v.x - CX, y = v.y, z = v.z - CZ; P.push(((x * EA[0] + z * EA[1]) / ANCHO + 0.5) * W, ((x * SUBE[0] + y * SUBE[1] + z * SUBE[2]) / ALTO + 0.5) * H, x * SOL[0] + y * SOL[1] + z * SOL[2]); }
    for (let i = 0; i < n; i += 3) {
      const a0 = (I ? I[i] : i) * 3, b0 = (I ? I[i + 1] : i + 1) * 3, c0 = (I ? I[i + 2] : i + 2) * 3, ax = P[a0], ay = P[a0 + 1], bx = P[b0], by = P[b0 + 1], cx = P[c0], cy = P[c0 + 1], ar = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay), s = Math.max(P[a0 + 2], P[b0 + 2], P[c0 + 2]), f = ar < 0 ? -1 : 1;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 0.4)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx) - 0.6)), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 0.4)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy) - 0.6)), e = 0.3, la = e * Math.hypot(bx - ax, by - ay), lb = e * Math.hypot(cx - bx, cy - by), lc = e * Math.hypot(ax - cx, ay - cy);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = x + 0.5, Y = y + 0.5; if (f * ((bx - ax) * (Y - ay) - (X - ax) * (by - ay)) < -la || f * ((cx - bx) * (Y - by) - (X - bx) * (cy - by)) < -lb || f * ((ax - cx) * (Y - cy) - (X - cx) * (ay - cy)) < -lc) continue; const o = y * W + x; if (A > T[o]) T[o] = A; if (s > D[o]) D[o] = s; }
    } await respiro();
  }
  const U = new Uint8Array(W * H * 2); for (let i = 0; i < W * H; i++) if (T[i]) { U[i * 2] = T[i]; U[i * 2 + 1] = lim(D[i] / ANCHO + 0.5) * T[i]; } for (let x = 0; x < W; x++) U[x * 2] = U[((H - 1) * W + x) * 2] = 0; for (let y = 0; y < H; y++) U[y * W * 2] = U[(y * W + W - 1) * 2] = 0;
  const t = new THREE.DataTexture(U, W, H, THREE.RGFormat, THREE.UnsignedByteType); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/** Lo que hay apoyado en el suelo, visto desde arriba y desenfocado: la sombra de contacto. N × N, de 0 a 1. `alto(x, z)`: el suelo. */
export async function contactos(lista, alto, respiro = async () => {}) {
  const C = new Float32Array(N * N), P = []; for (const [g, M] of lista) {
    const p = g.attributes.position, I = g.index?.array, n = I ? I.length : p.count; P.length = 0; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); const x = v.x - CX, z = v.z - CZ; P.push((x * EA[0] + z * EA[1] - X0) / PASO, (x * EB[0] + z * EB[1] - Z0) / PASO, v.y - alto(v.x, v.z)); }
    for (let i = 0; i < n; i += 3) { const a = (I ? I[i] : i) * 3, b = (I ? I[i + 1] : i + 1) * 3, c = (I ? I[i + 2] : i + 2) * 3, k = lim(1 - Math.min(P[a + 2], P[b + 2], P[c + 2]) / 0.55); if (k <= 0) continue; const pasos = Math.min(40, Math.ceil(Math.max(Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1]), Math.hypot(P[a] - P[c], P[a + 1] - P[c + 1])) * 1.5)) || 1; for (let s = 0; s <= pasos; s++) for (let t = 0; t <= pasos - s; t++) { const u = s / pasos, w = t / pasos, x = Math.floor(P[a] + (P[b] - P[a]) * u + (P[c] - P[a]) * w), y = Math.floor(P[a + 1] + (P[b + 1] - P[a + 1]) * u + (P[c + 1] - P[a + 1]) * w); if (x < 0 || y < 0 || x >= N || y >= N) continue; const o = y * N + x; if (k > C[o]) C[o] = k; } } await respiro();
  }
  // casi todo está vacío: solo se desenfocan los cuadros de 16 × 16 donde hay algo, y sus vecinos
  const B = N >> 4, hay = new Uint8Array(B * B); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (C[j * N + i]) { const x = i >> 4, y = j >> 4; for (let b = Math.max(0, y - 1); b <= Math.min(B - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(B - 1, x + 1); a++) hay[b * B + a] = 1; i |= 15; }
  const T = new Float32Array(N * N); for (let r = 0; r < 2; r++) { for (const [A, S, e] of [[C, T, 1], [T, C, N]]) { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = e === 1 ? j * N + i : i * N + j; if (!hay[e === 1 ? (j >> 4) * B + (i >> 4) : (i >> 4) * B + (j >> 4)]) { i |= 15; continue; } let s = 0, w = 0; for (let k = -2; k <= 2; k++) { const q = i + k; if (q < 0 || q >= N) continue; const p = 3 - Math.abs(k); s += A[o + k * e] * p; w += p; } S[o] = s / w; } await respiro(); } } return C;
}
export const glslSombra = k => /* glsl */`
uniform sampler2D tSombra;
/** Lo que dejan pasar del sol las cosas de verdad en un punto; pix: lo que mide un píxel ahí. Nítida al pie y más blanda cuanto más lejos cae. */
float sombraCosas(vec3 p, float pix){
  vec3 q = p - vec3(${CX.toFixed(2)}, 0., ${CZ.toFixed(2)}); vec2 t = vec2(dot(q.xz, vec2(${EA.map(x => x.toFixed(6)).join(', ')}))/${ANCHO.toFixed(1)}, dot(q, vec3(${SUBE.map(x => x.toFixed(6)).join(', ')}))/${ALTO.toFixed(1)}) + .5; if (t.x < .002 || t.y < .002 || t.x > .998 || t.y > .998) return 1.;
  float s = dot(q, vec3(${SOL.map(x => x.toFixed(6)).join(', ')}))/${ANCHO.toFixed(1)} + .5; vec2 h = textureLod(tSombra, t, ${(3 + Math.log2(k)).toFixed(1)}).rg; if (h.r < .003) return 1.;
  float d = max((h.g/h.r - s)*${ANCHO.toFixed(1)}, 0.), lod = clamp(log2(max(max(d*.0105, pix)*${(39.4 * k).toFixed(1)}, 1.)), 0., 6.); h = textureLod(tSombra, t, lod).rg; return 1. - min(h.r*1.04, 1.)*smoothstep(-.0050, -.0025, h.g/max(h.r, .004) - s);
}`;
