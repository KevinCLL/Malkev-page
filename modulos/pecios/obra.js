// Lo que comparten los tres pecios al construirse: retales de color sin repetir, lista de materiales y una forma corta de poner piezas.
import * as THREE from 'three';
import { lugar } from './kit.js';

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
      delete o.luzPropia; if (M) o.en = M; S.pieza(g, m, o); n++;
    },
    choque(g, en) { S.choque(g, { en: aLugar(en) }); return O; },
    get cuantas() { return n; },
  };
  return O;
}
const aLugar = m => !m ? undefined : m.isMatrix4 ? m : Array.isArray(m) ? lugar(...m) : aMatriz(m);
const aMatriz = e => lugar(e.x || 0, e.y || 0, e.z || 0, e.rx || 0, e.ry || 0, e.rz || 0, e.e ?? 1);
