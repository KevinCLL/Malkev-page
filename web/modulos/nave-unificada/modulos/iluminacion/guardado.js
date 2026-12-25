//# allFunctionsCalledOnLoad
// guardado.js · la luz rebotada y las fotos de los reflejos, hechas una vez y guardadas.
//
// Convertir la nave en vóxeles, lanzar 193.000 rayos y fotografiar 22 puntos daba en cada visita exactamente lo mismo. Aquí se
// guarda en un solo fichero que vale para los cuatro niveles de calidad:
//   - de cada rayo, la distancia hasta lo que toca (2 bytes), su normal, la puerta que cruza y si le da el sol (1) y el color (3);
//     lo que emite va aparte, porque casi ninguno toca una lámpara. La luz se sigue calculando en directo con las lámparas.
//   - las fotos ya filtradas, en una imagen WebP con la luz en escala logarítmica.
// Si el plano de la nave cambia, la huella no cuadra y se calcula todo como siempre.
//
//   const horno = await pipeline.exportarHorno();          // al construir la nave → unificada/horno/luz.js
//   setupPipeline(renderer, scene, camera, nivel, { horno })
import * as THREE from 'three';

const PASO_T = 800, ESCAPA = 7;                    // distancias a 1,25 mm, hasta 81 m
const aB64 = b => { let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(t); };
const deB64 = t => { const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); return b; };

/** Resume el plano, la forma de repartir los rayos y el sol: lo guardado sólo vale si coincide. */
export function huellaPlano(plano, { NR, NY, claraboya, solDir }) {
  const c = claraboya ? [claraboya.x0, claraboya.z0, claraboya.x1, claraboya.z1] : [], s = solDir ? [solDir.x, solDir.y, solDir.z] : [];
  const t = [1, plano.COLS, plano.ROWS, plano.S, plano.H, NR, NY, plano.puertas.length, ...c, ...s].map(v => (+v).toFixed(3)).join() + '|' + plano.grid.map(f => [...f].join('')).join('/') + '|' + plano.salas.map(q => q?.id || '').join();
  let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(16);
}

/** { pos, alb, emi, ind, sondas } (como los deja el horno de sondas.js) → texto. */
export function guardarRayos({ pos, alb, emi, ind, sondas }, dirs, NR) {
  const N = sondas.length, R = N * NR, C = ind.length / 4, luces = [];
  for (let i = 0; i < R; i++) if (emi[i * 4] + emi[i * 4 + 1] + emi[i * 4 + 2] > 1e-5) luces.push(i);
  const b = new Uint8Array(12 + N * 8 + C * 4 + R * 6 + luces.length * 8), v = new DataView(b.buffer); let d = 12;
  v.setUint32(0, N, true); v.setUint32(4, C, true); v.setUint32(8, luces.length, true);
  for (const [x, y, z, s] of sondas) { v.setInt16(d, Math.round(x * 100), true); v.setInt16(d + 2, Math.round(y * 100), true); v.setInt16(d + 4, Math.round(z * 100), true); b[d + 6] = s; d += 8; }
  for (let c = 0; c < C; c++) { v.setInt16(d, ind[c * 4], true); b[d + 2] = ind[c * 4 + 1]; b[d + 3] = ind[c * 4 + 2] > .9 ? 1 : 0; d += 4; }
  // por planos (todos los bytes altos juntos, todos los rojos…): el servidor lo comprime mucho mejor
  for (let i = 0; i < R; i++) {
    const q = sondas[(i / NR) | 0], k = (i % NR) * 4, w = i * 4;
    const t = Math.min(65535, Math.max(0, Math.round(((pos[w] - q[0]) * dirs[k] + (pos[w + 1] - q[1]) * dirs[k + 1] + (pos[w + 2] - q[2]) * dirs[k + 2]) * PASO_T)));
    b[d + i] = t >> 8; b[d + R + i] = t & 255; b[d + 2 * R + i] = pos[w + 3] | (alb[w + 3] > 127 ? 128 : 0);
    const nada = (pos[w + 3] & 7) === ESCAPA; for (let j = 0; j < 3; j++) b[d + (3 + j) * R + i] = nada ? 0 : alb[w + j];
  }
  d += R * 6;
  for (const i of luces) { v.setUint32(d, i, true); const m = Math.max(emi[i * 4], emi[i * 4 + 1], emi[i * 4 + 2]), e = Math.ceil(Math.log2(m)); for (let j = 0; j < 3; j++) b[d + 4 + j] = Math.min(255, Math.round(emi[i * 4 + j] / 2 ** e * 255)); b[d + 7] = e + 128; d += 8; }
  return aB64(b);
}
/** Lo contrario. `ancho` es el de las texturas de rayos. */
export function abrirRayos(texto, dirs, NR, ancho) {
  const b = deB64(texto), v = new DataView(b.buffer), N = v.getUint32(0, true), C = v.getUint32(4, true), nL = v.getUint32(8, true), R = N * NR, filas = Math.ceil(R / ancho); let d = 12;
  if (b.length !== 12 + N * 8 + C * 4 + R * 6 + nL * 8) throw new Error('horno a medias');
  const sondas = [], ind = new Float32Array(C * 4), pos = new Float32Array(ancho * filas * 4), alb = new Uint8Array(ancho * filas * 4), emi = new Float32Array(ancho * filas * 4);
  for (let i = 0; i < N; i++, d += 8) sondas.push([v.getInt16(d, true) / 100, v.getInt16(d + 2, true) / 100, v.getInt16(d + 4, true) / 100, b[d + 6]]);
  for (let c = 0; c < C; c++, d += 4) { ind[c * 4] = v.getInt16(d, true); ind[c * 4 + 1] = b[d + 2]; ind[c * 4 + 2] = b[d + 3] ? 1 : .35; }
  for (let i = 0, w = 0; i < N; i++) {
    const q = sondas[i];
    for (let k = 0; k < NR; k++, w++) {
      const o = d + w, t = (b[o] * 256 + b[o + R]) / PASO_T, c = b[o + 2 * R], p = w * 4;
      pos[p] = q[0] + dirs[k * 4] * t; pos[p + 1] = q[1] + dirs[k * 4 + 1] * t; pos[p + 2] = q[2] + dirs[k * 4 + 2] * t; pos[p + 3] = c & 127;
      alb[p] = b[o + 3 * R]; alb[p + 1] = b[o + 4 * R]; alb[p + 2] = b[o + 5 * R]; alb[p + 3] = c & 128 ? 255 : 0;
    }
  }
  d += R * 6;
  for (let i = 0; i < nL; i++, d += 8) { const w = v.getUint32(d, true) * 4, e = 2 ** (b[d + 7] - 128) / 255; for (let j = 0; j < 3; j++) emi[w + j] = b[d + 4 + j] * e; }
  return { pos, alb, emi, ind, sondas, filas };
}

/* --- fotos de reflejo --- */
const TOPE = 60, GANA = 64, LOG = Math.log2(1 + GANA * TOPE);
/** Decodifica la imagen en el atlas: rgb = (2^(v·log) − 1) / 64. */
export const matFotos = () => new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tFotos: { value: null } },
  vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
  fragmentShader: `uniform sampler2D tFotos; void main() { gl_FragColor = vec4( ( exp2( texelFetch( tFotos, ivec2( gl_FragCoord.xy ), 0 ).rgb * ${LOG.toFixed(5)} ) - 1.0 ) / ${GANA.toFixed(1)}, 1.0 ); }`,
});
/** Píxeles del atlas (Uint16 en media precisión o Float32) → WebP en base64. */
export async function guardarFotos(px, w, h) {
  const l = document.createElement('canvas'); l.width = w; l.height = h;
  const g = l.getContext('2d', { willReadFrequently: true }), im = g.createImageData(w, h), f = px instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat : x => x;
  for (let i = 0; i < w * h; i++) { for (let j = 0; j < 3; j++) im.data[i * 4 + j] = Math.round(255 * Math.log2(1 + GANA * Math.min(TOPE, Math.max(0, f(px[i * 4 + j]) || 0))) / LOG); im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0);
  const b = await new Promise(r => l.toBlob(r, 'image/webp', .95)); return aB64(new Uint8Array(await b.arrayBuffer()));
}
/** Imagen lista para subir a la tarjeta (se descomprime fuera del hilo principal). */
export const abrirFotos = texto => createImageBitmap(new Blob([deB64(texto)], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'none' });
