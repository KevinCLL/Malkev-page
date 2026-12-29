// grano.js · El dibujo menudo del suelo de Ceniza (grava, hoyuelos, polvo) y el de lo que deja quien pasa: la suela de la bota y la huella del gato. Las cuentas están en numeros.js; aquí se hacen texturas.
import * as THREE from 'three';
import { dado } from './relieve.js';
import { TESELA, HONDO } from './numeros.js';
export { TESELA, HONDO };
const textura = (U, w, h, repite) => { const T = new THREE.DataTexture(U, w, h); if (repite) T.wrapS = T.wrapT = THREE.RepeatWrapping; T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.needsUpdate = true; return T; };

/** Las que ya vienen hechas de numeros.js, convertidas en texturas. */
export const texturaGrano = (U, L) => textura(U, L, L, true), texturaHuellas = (U, L = 128) => textura(U, L * 3, L), texturaBandejas = (U, L = 256) => textura(U, L, L);
/** Los números que pintó Paciencia, a brocha y sin prisa: del 1 al 9, en fila. */
export function pintarNumeros(L = 128) {
  const c = document.createElement('canvas'); c.width = L * 9; c.height = L; const g = c.getContext('2d', { willReadFrequently: true }), r = dado(9); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, L); g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  const N = [[[[.34, .30], [.52, .14], [.52, .86]], [[.34, .87], [.70, .86]]], [[[.28, .30], [.36, .17], [.55, .14], [.70, .26], [.66, .44], [.44, .64], [.27, .85], [.74, .84]]], [[[.29, .20], [.52, .13], [.69, .24], [.64, .42], [.47, .48], [.66, .55], [.72, .71], [.56, .86], [.29, .81]]], [[[.60, .87], [.60, .14], [.24, .62], [.78, .61]]], [[[.70, .15], [.35, .16], [.31, .45], [.54, .41], [.71, .56], [.67, .77], [.48, .87], [.28, .79]]], [[[.64, .15], [.42, .30], [.30, .56], [.34, .79], [.52, .87], [.69, .76], [.68, .58], [.52, .49], [.33, .60]]], [[[.26, .16], [.73, .15], [.52, .50], [.42, .87]], [[.38, .51], [.64, .50]]], [[[.50, .48], [.32, .36], [.37, .18], [.55, .13], [.68, .24], [.62, .40], [.40, .54], [.29, .70], [.38, .85], [.58, .86], [.71, .72], [.62, .56], [.50, .48]]], [[[.67, .36], [.53, .50], [.35, .42], [.33, .24], [.49, .13], [.66, .21], [.68, .42], [.60, .68], [.44, .87]]]];
  N.forEach((trazos, k) => { for (const t of trazos) for (let v = 0; v < 5; v++) { g.lineWidth = L * (0.055 + 0.035 * r()); g.globalAlpha = 0.5; const dx = (r() - 0.5) * L * 0.035, dy = (r() - 0.5) * L * 0.035; g.beginPath(); t.forEach(([x, y], i) => { const X = (k + x) * L + dx, Y = y * L + dy; if (!i) g.moveTo(X, Y); else { const [a, b] = t[i - 1], mx = (k + (a + x) / 2) * L + dx, my = (b + y) / 2 * L + dy; if (t.length > 4) g.quadraticCurveTo((k + a) * L + dx, b * L + dy, mx, my); else g.lineTo(X, Y); if (i === t.length - 1) g.lineTo(X, Y); } }); g.stroke(); } });
  const T = new THREE.CanvasTexture(c); T.flipY = false; T.anisotropy = 4; T.wrapS = T.wrapT = THREE.ClampToEdgeWrapping; return T;
}
