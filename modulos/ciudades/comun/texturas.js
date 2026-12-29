// Texturas calculadas en el procesador, sin lienzos ni red: ruido que se repite sin costura y un panorama de cúmulos hechos de bolas. Las cuentas están en ruidos.js, que no toca three, para que las pueda hacer otro hilo.
import * as THREE from 'three';
import { aparte } from '../../historia/motor/aparte.js';
import { azarDe, ruido, rizos as deRizos } from './ruidos.js';
export { azarDe };

/** Suelta de la tarjeta, al salir del sitio, lo que three no suelta solo: texturas, y mallas que no estaban puestas. Lo que se guarda de una visita a otra sigue en memoria y se vuelve a subir la próxima vez. */
export function alSalir(S, ...cosas) { S.alAcabar?.(() => { for (const c of cosas) c?.dispose?.(); }); }

const azulejo = (d, aniso) => { const N = 256, t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; };

let guardado = null;
/** Ruido común: R nubes, G vetas, B cráteres (0,5 = llano), A grano. 256×256, se repite sin costura. */
export const ruidoComun = (d = null) => (guardado ??= azulejo(d ?? ruido(), 4));

let rizos = null;
/** Normales de rizos de agua (RG) y espuma (B), 256×256, sin costura. */
export const texturaRizos = (d = null) => (rizos ??= azulejo(d ?? deRizos(), 8));

const cuentas = aparte(new URL('./ruidos.js', import.meta.url), () => import('./ruidos.js')), delCielo = ({ semilla = 'nubes', cantidad = 0.6, ancho = 2048, alto = 640 }) => [semilla, cantidad, ancho, alto];
/** Las cuentas que falten, en otro hilo y sin esperar: se llama desde el `adelanta` de cada sitio, cuando arranca el viaje. `agua`: los rizos del agua. `nubes`: lo que se le pedirá a panoramaNubes. */
export function adelantaTexturas({ agua = false, nubes = null } = {}) { if (!guardado) cuentas.pide('ruido'); if (agua && !rizos) cuentas.pide('rizos'); if (nubes) cuentas.pide('nubes', ...delCielo(nubes)); }
/** Las recoge, antes de que nadie pida ruidoComun() o texturaRizos(). Si no se llama, las hace la página cuando hagan falta, y sale lo mismo. */
export async function traeTexturas({ agua = false, respiro = null } = {}) { cuentas.respiro = respiro; if (!guardado) ruidoComun(await cuentas.da('ruido')); if (agua && !rizos) texturaRizos(await cuentas.da('rizos')); cuentas.respiro = null; }

/**
 * Panorama de cúmulos: media vuelta de cielo (se repite en la otra media), de −3° a 42° de altura.
 * RG = hacia dónde mira la nube, B = altura dentro de su nube (lo hondo, oscuro), A = cuánto tapa, como distancia al borde.
 */
export async function panoramaNubes({ respiro = null, ...que } = {}) {
  const pide = delCielo(que), [, , W, H] = pide; cuentas.respiro = respiro; const d = await cuentas.da('nubes', ...pide); cuentas.respiro = null;
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}
