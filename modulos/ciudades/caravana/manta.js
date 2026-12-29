// De un relieve a lo que se pinta y se pisa: normales, cuánto tapa el horizonte hacia cada luz, y una malla que gasta los triángulos en las crestas y casi ninguno en lo llano.
// La malla es una sola: trozos finos cerca de quien mira y bastos a lo lejos, que se vuelven a juntar cada pocos pasos. Las dunas se repiten, así que no se acaban nunca. Las cuentas, en relieve.js; aquí, lo que se hace con ellas.
import * as THREE from 'three';
import { LADO } from './plano.js';
import { N } from './dunas.js';
import { MEDIO } from './relieve.js';

/** Las dos texturas del relieve, con lo que da `hojas`. */
export function texturas({ A, B }) {
  const t = (d) => { const x = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.HalfFloatType); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.generateMipmaps = true; x.anisotropy = 4; x.needsUpdate = true; return x; };
  return { A: t(A), B: t(B) };
}

/** La manta: junta alrededor de un punto los trozos que tocan, cada uno en su nivel según lo lejos que quede. Dos juegos de listas, para no tocar el que la tarjeta aún está pintando. */
export function crearManta(trozos, cortes, vueltas = 2) {
  const capV = 64000, capI = 330000, hace = () => { const g = new THREE.BufferGeometry(), p = new THREE.BufferAttribute(new Float32Array(capV * 3), 3), i = new THREE.BufferAttribute(new Uint32Array(capI), 1); p.setUsage(THREE.DynamicDrawUsage); i.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', p); g.setIndex(i); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); return g; }, juegos = [hace(), hace()]; let turno = 0;
  return { triangulos: 0, junta(x, z) {
    const g = juegos[turno ^= 1], P = g.attributes.position.array, I = g.index.array; let nv = 0, ni = 0;
    const echa = ({ v, i: k }, ox, oz) => { if (nv + v.length / 3 > capV || ni + k.length > capI) return; for (let e = 0, o = nv * 3; e < v.length; e += 3, o += 3) { P[o] = v[e] + ox; P[o + 1] = v[e + 1]; P[o + 2] = v[e + 2] + oz; } for (let e = 0; e < k.length; e++) I[ni + e] = k[e] + nv; nv += v.length / 3; ni += k.length; };
    for (let tz = -vueltas; tz <= vueltas; tz++) for (let tx = -vueltas; tx <= vueltas; tx++) { const ox = tx * LADO, oz = tz * LADO; if (Math.abs(tx) > 1 || Math.abs(tz) > 1) { echa(trozos.lejos, ox, oz); continue; } for (const t of trozos) { const dx = Math.max(0, Math.abs(t.x + ox - x) - MEDIO), dz = Math.max(0, Math.abs(t.z + oz - z) - MEDIO), d = Math.hypot(dx, dz); let q = 0; while (q < cortes.length && d > cortes[q]) q++; echa(t.niveles[Math.min(q, t.niveles.length - 1)], ox, oz); } }
    const a = g.attributes.position, b = g.index; if (a.addUpdateRange) { a.clearUpdateRanges(); b.clearUpdateRanges(); a.addUpdateRange(0, nv * 3); b.addUpdateRange(0, ni); } else { a.updateRange = { offset: 0, count: nv * 3 }; b.updateRange = { offset: 0, count: ni }; } a.needsUpdate = b.needsUpdate = true; g.setDrawRange(0, ni); this.triangulos = ni / 3; this.vertices = nv; return g;
  }, suelta() { for (const g of juegos) g.dispose(); } };
}
/** El suelo que se pisa, con lo que da `pisable`. */
export function suelo({ P, I }) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g; }
