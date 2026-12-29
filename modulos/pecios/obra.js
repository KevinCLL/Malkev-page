// Lo que comparten los tres pecios al construirse: juntar piezas por material, retales de color sin repetir y lista de materiales.
import * as THREE from 'three';
import { une, lugar } from './kit.js';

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

/** Junta en una sola geometría todo lo que comparte material y opciones, para no gastar piezas. */
export function obra(S, comunes = {}) {
  const montones = new Map();
  const clave = m => typeof m === 'string' ? m : m.tipo + '|' + (typeof m.color === 'function' ? 'f' + idDe(m.color) : m.color) + '|' + m.rugosidad + '|' + (m.metal || 0) + '|' + (m.brillo || 0) + '|' + (m.translucido || 0) + '|' + (m.mapa || m.lamina ? idDe(m) : '') + '|' + (m.grupo || '');
  const ids = new WeakMap(); let n = 0; const idDe = o => { if (!ids.has(o)) ids.set(o, ++n); return ids.get(o); };
  const O = {
    /** partes: geometría, [[geometría, material], …] ya montadas; en: Matrix4 o números de `lugar`. */
    pon(g, m, en = null, op = {}) {
      if (Array.isArray(g)) { const M = m && m.isMatrix4 ? m : Array.isArray(m) ? lugar(...m) : m ? aMatriz(m) : null; for (const [a, b] of g) O.uno(a, b, M, en || {}); return O; }
      O.uno(g, m, en && en.isMatrix4 ? en : Array.isArray(en) ? lugar(...en) : en ? aMatriz(en) : null, op); return O;
    },
    uno(g, m, M, op) { const o = { ...comunes, ...op }, k = clave(m) + '#' + (o.zona || '') + (o.choca ? 1 : 0); let x = montones.get(k); if (!x) montones.set(k, x = { m, o, l: [] }); x.l.push([g, M]); },
    choque(g, en) { S.choque(g, { en: Array.isArray(en) ? lugar(...en) : en }); return O; },
    cierra() { let c = 0; for (const { m, o, l } of montones.values()) { S.pieza(une(...l), m, o); c++; } montones.clear(); return c; },
  };
  return O;
}
const aMatriz = e => lugar(e.x || 0, e.y || 0, e.z || 0, e.rx || 0, e.ry || 0, e.rz || 0, e.e ?? 1);
