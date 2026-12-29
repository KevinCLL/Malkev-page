// Lo que comparten los tres pecios al construirse: retales de color sin repetir, lista de materiales y una forma corta de poner piezas.
import * as THREE from 'three';
import { lugar, Malla, une } from './kit.js';

const H = new THREE.Color(), HSL = {};
const hex = c => '#' + H.set(c).getHexString();
/** Colores de una paleta sin que salga dos veces el mismo: cada panel de estas naves es de su padre y de su madre. */
export function retales(paleta, azar, { luz = 0.05, tono = 0.012, sat = 0.08 } = {}) {
  const usados = new Set(); let baraja = [];
  return () => {
    for (let k = 0; ; k++) {
      if (!baraja.length) { baraja = paleta.map((c, i) => [azar(), i]).sort((a, b) => a[0] - b[0]).map(x => paleta[x[1]]); }
      H.set(baraja.pop()).getHSL(HSL, THREE.SRGBColorSpace);
      H.setHSL((HSL.h + (azar() - .5) * 2 * tono + 1) % 1, Math.min(1, Math.max(0, HSL.s + (azar() - .5) * 2 * sat)), Math.min(.95, Math.max(.05, HSL.l + (azar() - .5) * 2 * luz)), THREE.SRGBColorSpace);
      const c = '#' + H.getHexString(THREE.SRGBColorSpace); if (!usados.has(c) || k > 50) { usados.add(c); return c; }
    }
  };
}
/** El mismo color algo más claro (k > 0) o más oscuro (k < 0). */
export function tono(c, k) { H.set(c).getHSL(HSL, THREE.SRGBColorSpace); H.setHSL(HSL.h, HSL.s, Math.min(.97, Math.max(.02, HSL.l * (1 + k))), THREE.SRGBColorSpace); return '#' + H.getHexString(THREE.SRGBColorSpace); }
export { hex };

export const mat = {
  tela: (color, o) => ({ tipo: 'tela', color, rugosidad: .95, ...o }),
  madera: (color = '#8a6148', o) => ({ tipo: 'madera', color, rugosidad: .62, ...o }),
  chapa: (color, o) => ({ tipo: 'chapa', color, rugosidad: .48, metal: .25, ...o }),
  metal: (color = '#b9b2c6', o) => ({ tipo: 'chapa', color, rugosidad: .34, metal: .85, ...o }),
  laton: (color = '#c99a52', o) => ({ tipo: 'liso', color, rugosidad: .32, metal: .85, ...o }),
  liso: (color, o) => ({ tipo: 'liso', color, rugosidad: .42, ...o }),
  mate: (color, o) => ({ tipo: 'liso', color, rugosidad: .85, ...o }),
  goma: (color = '#2e2c38', o) => ({ tipo: 'liso', color, rugosidad: .8, ...o }),
  papel: (color = '#f0e9dc', o) => ({ tipo: 'papel', color, rugosidad: .95, ...o }),
  luz: (color = '#ffd9a0', brillo = 1.6, o) => ({ tipo: 'liso', color, rugosidad: .6, brillo, ...o }),
  planta: (color = '#6fae86', o) => ({ tipo: 'planta', color, rugosidad: .75, translucido: .35, ...o }),
};

/**
 * Para poner piezas con pocas letras: O.pon(partes, matriz | [x, y, z, rx, ry, rz, e], { zona }) u O.pon(geometría, material, matriz, { zona }).
 * Cada una va por separado, y así la veta de cada tabla corre a lo largo de la tabla: de juntarlas en pocas mallas se ocupa el motor.
 * `luzPropia: 'casa'`: lo que brilla se enciende y se apaga con ese grupo de luces, y no tapa a su propia bombilla.
 */
export function obra(S, comunes = {}) {
  let n = 0;
  const O = {
    pon(g, m, en = null, op = {}) {
      if (Array.isArray(g)) { const M = aLugar(m); for (const [a, b] of g) O.uno(a, b, M, en || {}); return O; }
      O.uno(g, m, aLugar(en), op); return O;
    },
    uno(g, m, M, op) {
      const o = { ...comunes, ...op }; if (typeof m === 'object' && m.brillo) { if (o.luzPropia) m = { ...m, grupo: o.luzPropia }; o.sombra ??= false; }
      delete o.luzPropia; if (M) o.en = M; g = trozos(g, M, o.fino ?? .5); o.fino = 0; S.pieza(g, m, o); n++;
    },
    choque(g, en) { S.choque(g, { en: aLugar(en) }); return O; },
    get cuantas() { return n; },
  };
  return O;
}
/**
 * La cara de fuera del casco, para chocar con ella. Las paredes de dentro ya paran a quien vuela, pero están a un palmo de la chapa, que es solo dibujo: sin esto, empujando desde fuera
 * los ojos la atraviesan y se ve la casa por dentro. `pon` recibe un paño de la superficie `F`, como `K.panel`; `cierra` los entrega juntos, con las piezas que se le añadan.
 */
export function corteza(S, grosor = .05) {
  const M = new Malla(), mezcla = (a, b, t) => a + (b - a) * t;
  return {
    pon(F, u0, u1, v0, v1, nu = 3, nv = 3) { const b = M.total; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const { p, n } = F(mezcla(u0, u1, i / nu), mezcla(v0, v1, j / nv)); M.v(p[0] + n[0] * grosor, p[1] + n[1] * grosor, p[2] + n[2] * grosor, ...n, 0, 0); } M.red(b, nu, nv); },
    cierra(...mas) { S.choque(une(M.geo(), ...mas)); },
  };
}
/**
 * Parte lo que mida más de `L` para que la luz, que se guarda en cada vértice, no dé saltos. El motor parte triángulo a triángulo, y una tira larga y estrecha le sale nueve veces más cara; aquí, los dos
 * triángulos de cada cuadrado se parten juntos, a lo largo, y sale a la mitad. Cada arista decide por su cuenta, así que dos caras vecinas nunca se abren.
 */
export function trozos(geo, M, L) {
  if (!(L > 0)) return geo; if (!geo.attributes.normal) geo.computeVertexNormals();
  const { position: p, normal: q, uv, color } = geo.attributes, n = p.count, I = geo.index ? geo.index.array : null, m = I ? I.length : n, A = [], v = new THREE.Vector3(), D = [[p, 3], [q, 3], ...(uv ? [[uv, 2]] : []), ...(color ? [[color, color.itemSize]] : [])].map(([a, k]) => ({ k, a: Array.from({ length: n * k }, (_, i) => a.getComponent(i / k | 0, i % k)) }));
  const L2 = L * L * 1.0004, W = A, mete = () => { const k = W.length / 3, P = D[0].a; v.set(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]); if (M) v.applyMatrix4(M); W.push(v.x, v.y, v.z); }; for (let i = 0; i < n; i++) mete();
  const l2 = (a, b) => (W[a * 3] - W[b * 3]) ** 2 + (W[a * 3 + 1] - W[b * 3 + 1]) ** 2 + (W[a * 3 + 2] - W[b * 3 + 2]) ** 2, clave = (a, b) => a < b ? a * 67108864 + b : b * 67108864 + a;
  let largo = false, T = [], Q = []; for (let i = 0; i < m; i += 3) { const [a, b, c] = I ? [I[i], I[i + 1], I[i + 2]] : [i, i + 1, i + 2]; T.push([a, b, c]); largo ||= l2(a, b) > L2 || l2(b, c) > L2 || l2(c, a) > L2; } if (!largo) return geo;
  // cuadrados: dos triángulos que comparten su arista más larga
  { const libres = new Map(), sueltos = []; for (const t of T) { let [a, b, c] = t; const x = l2(a, b), y = l2(b, c), z = l2(c, a); if (x >= y && x >= z) [a, b, c] = [b, c, a]; else if (y >= z) [a, b, c] = [c, a, b]; const k = clave(c, a), o = libres.get(k); if (o && o[0] === c && o[2] === a) { libres.delete(k); Q.push([a, b, c, o[1]]); } else if (o) sueltos.push([a, b, c]); else libres.set(k, [a, b, c]); } T = [...sueltos, ...libres.values()]; }
  const media = l => { const k = W.length / 3; D.forEach(({ k: e, a }, d) => { const o = Array.from({ length: e }, (_, i) => l.reduce((s, j) => s + a[j * e + i], 0) / l.length); if (d === 1) { const h = Math.hypot(...o) || 1; for (let i = 0; i < 3; i++) o[i] /= h; } a.push(...o); }); mete(); return k; };
  for (let ronda = 0; ronda < 12; ronda++) {
    const medios = new Map(), medio = (a, b) => { const k = clave(a, b); let r = medios.get(k); if (r === undefined) medios.set(k, r = media([a, b])); return r; }, T2 = [], Q2 = []; let parte = false;
    const tri = (a, b, c, z = l2(c, a) > L2) => {
      const x = l2(a, b) > L2, y = l2(b, c) > L2, k = x + y + z; if (!k) return T2.push([a, b, c]); parte = true;
      if (k === 3) { const p = medio(a, b), q = medio(b, c), r = medio(c, a); return T2.push([a, p, r], [p, b, q], [r, q, c], [p, q, r]); } if (k === 1) { if (x) { const p = medio(a, b); return T2.push([a, p, c], [p, b, c]); } if (y) { const p = medio(b, c); return T2.push([a, b, p], [a, p, c]); } const p = medio(c, a); return T2.push([a, b, p], [p, b, c]); }
      if (z) [a, b, c] = x ? [c, a, b] : [b, c, a]; const p = medio(a, b), q = medio(b, c); T2.push([p, b, q]); if (l2(a, q) < l2(p, c)) T2.push([a, p, q], [a, q, c]); else T2.push([a, p, c], [p, q, c]);
    };
    for (const t of T) tri(...t);
    for (const [a, b, c, d] of Q) {
      const x = l2(a, b) > L2, y = l2(b, c) > L2, z = l2(c, d) > L2, w = l2(d, a) > L2; if (!(x || y || z || w)) { Q2.push([a, b, c, d]); continue; } parte = true;
      if (x === z && y === w) { if (x && y) { const e = medio(a, b), f = medio(b, c), g = medio(c, d), h = medio(d, a), o = media([a, b, c, d]); Q2.push([a, e, o, h], [e, b, f, o], [o, f, c, g], [h, o, g, d]); } else if (x) { const e = medio(a, b), g = medio(c, d); Q2.push([a, e, g, d], [e, b, c, g]); } else { const f = medio(b, c), h = medio(d, a); Q2.push([a, b, f, h], [h, f, c, d]); } }
      else { tri(a, b, c, false); tri(c, d, a, false); }
    }
    T = T2; Q = Q2; if (!parte) break;
  }
  const g = new THREE.BufferGeometry(); D.forEach(({ k, a }, i) => g.setAttribute(['position', 'normal', uv ? 'uv' : 'color', 'color'][i], new THREE.Float32BufferAttribute(a, k))); g.setIndex([...T.flat(), ...Q.flatMap(([a, b, c, d]) => [a, b, c, c, d, a])]); return g;
}
const aLugar = m => !m ? undefined : m.isMatrix4 ? m : Array.isArray(m) ? lugar(...m) : aMatriz(m);
const aMatriz = e => lugar(e.x || 0, e.y || 0, e.z || 0, e.rx || 0, e.ry || 0, e.rz || 0, e.e ?? 1);
