/**
 * Retrato de un mundo visto desde el espacio, para la tarjeta de la lanzadera que no tiene foto: el planeta del ventanal, que cambia en cada viaje.
 * Sale de sus datos (tierra, mares, nubes, bandas, casquetes y anillos). Lo pinta el procesador, a trozos de 4 ms, para no parar la nave ni pedirle nada a la tarjeta gráfica.
 */
const azar = (x, y, z) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mezcla = (a, b, t) => a + (b - a) * t;
function ruido(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); w *= w * (3 - 2 * w);
  const cara = (q) => mezcla(mezcla(azar(i, j, q), azar(i + 1, j, q), u), mezcla(azar(i, j + 1, q), azar(i + 1, j + 1, q), u), v); return mezcla(cara(k), cara(k + 1), w);
}
const nubado = (x, y, z, n) => { let s = 0, a = 0.5, t = 0; for (let o = 0; o < n; o++) { s += a * ruido(x, y, z); t += a; a *= 0.5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.9; } return s / t; };
const rgb = (q) => { const c = q?.isColor ? q.getHex() : q; return [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]; };
/** Color de una lista, de 0 a 1, pasando de uno a otro. */
const degradado = (cs, t) => { const p = Math.min(0.9999, Math.max(0, t)) * (cs.length - 1), i = Math.floor(p), a = cs[i], b = cs[i + 1] || a; return [0, 1, 2].map((k) => mezcla(a[k], b[k], p - i)); };

const hechos = new Map();
/** @param P lo que devuelve `perfilSuperficie()`. @returns {Promise<string>} la imagen, como dirección `data:`. */
export function retrato(P, W = 320, H = 200) { const id = P.tipoCrudo + '--' + P.seed; if (!hechos.has(id)) hechos.set(id, pintar(P, W, H)); return hechos.get(id); }

async function pintar(P, W, H) {
  // de una luna se pinta el gigante al que da vueltas, que es lo que se ve por el ventanal
  const gas = P.padre, anillo = gas ? gas.anillos : P.cielo?.anillos, tierra = (gas?.colores?.length ? gas.colores : P.pal.tierra).map(rgb), mar = P.pal.mar.map(rgb), aire = rgb((gas ? gas.atmo : P.pal.atmo) || 0x8a7ac0), hielo = rgb(P.pal.hielo || 0xf0f4ff), colorNube = rgb(P.cielo?.colorNubes ?? 0xffffff);
  const brasa = !gas && P.pal.emisivo ? rgb(P.pal.emisivo) : null, lava = P.liquido?.tipo === 'lava'; // la lava se ve en grietas; lo demás que brilla, solo de noche y poco
  let s = 7; for (const c of P.tipoCrudo + P.seed) s = (Math.imul(s, 31) + c.charCodeAt(0)) | 0; const az = (n) => azar(s, n, 5) * 40;
  const liquido = !gas && P.liquido && P.liquido.nivel > 0 ? mezcla(0.3, 0.62, P.liquido.nivel) : 0, casquete = gas || lava || P.arq === 'hielo' || !P.densAtmo ? 2 : mezcla(0.55, 1.05, suave(-60, 45, P.temperatura)), nube = gas ? 0 : P.cielo?.nubes || 0, dens = gas ? 1 : Math.min(1, P.densAtmo ?? 0.6), bandas = gas ? gas.bandas || 12 : 0;
  const R = H * (anillo ? 0.36 : 0.5), cx = W * 0.65, cy = H * 0.4, giro = Math.max(-0.5, Math.min(0.5, P.inclinacion || 0.2)), cg = Math.cos(giro), sg = Math.sin(giro), L = [-0.62, 0.5, 0.6], aA = anillo && rgb(anillo.colorA), aB = anillo && rgb(anillo.colorB), Ny = cg * 0.955, Nx = sg * 0.955, Nz = 0.296; // el anillo, visto un poco desde arriba
  const lienzo = document.createElement('canvas'); lienzo.width = W; lienzo.height = H; const g = lienzo.getContext('2d', { willReadFrequently: true }), im = g.createImageData(W, H), D = im.data; let t = performance.now();
  for (let py = 0; py < H; py++) {
    if (performance.now() - t > 4) { await new Promise((r) => setTimeout(r, 8)); t = performance.now(); }
    for (let px = 0; px < W; px++) {
      const x = (px + 0.5 - cx) / R, y = -(py + 0.5 - cy) / R, r2 = x * x + y * y, r = Math.sqrt(r2);
      // el espacio: una nebulosa morada y estrellas
      const borde = Math.min(1, Math.max(0, (1 - r) * R + 0.5)), n = borde < 1 ? nubado(px / 90 + az(1), py / 70, 2.5, 3) : 0, e = azar(px, py, s) > 0.9975 ? 0.25 + 0.75 * azar(py, px, 3) : 0; let c = [0.035 + 0.17 * n * n + e, 0.022 + 0.08 * n * n + e, 0.075 + 0.34 * n * n + e];
      const halo = r > 1 ? Math.exp(-(r - 1) * 16) * dens * 0.55 * Math.max(0, 0.25 + (x * L[0] + y * L[1]) / r) : 0; for (let k = 0; k < 3; k++) c[k] += aire[k] * halo;
      const z = r2 < 1 ? Math.sqrt(1 - r2) : 0;
      if (borde > 0) {
        const X = cg * x - sg * y, Y = sg * x + cg * y, q = X * 1.7 + az(2), h = Y * 1.7 + az(3), w = z * 1.7 + az(4); let q3; const luz = x * L[0] + y * L[1] + z * L[2];
        if (gas) { const mece = nubado(q * 1.4, h * 3, w * 1.4, 3) - 0.5; q3 = degradado(tierra, 0.5 + 1.5 * (ruido(3.3, (Y + mece * 0.16) * bandas * 0.55 + az(5), 1.5) * 0.72 + nubado(q * 1.2, h * 9, w * 1.2, 3) * 0.28 - 0.5)); }
        else {
          const alto = 0.5 + 1.7 * (nubado(q, h, w, 5) - 0.5), otro = nubado(q * 2.6 + 9, h * 2.6, w * 2.6, 3); q3 = degradado(tierra, 0.5 + 1.3 * (alto * 0.55 + otro * 0.45 - 0.5)).map((v) => v * (0.76 + 0.48 * otro));
          if (liquido) { const a = degradado(mar, alto / liquido), k = suave(liquido + 0.012, liquido - 0.012, alto); for (let i = 0; i < 3; i++) q3[i] = mezcla(q3[i], a[i], k); }
          const fr = suave(casquete - 0.05, casquete + 0.05, Math.abs(Y) + (otro - 0.5) * 0.3); if (fr) for (let i = 0; i < 3; i++) q3[i] = mezcla(q3[i], hielo[i], fr);
        }
        const dia = 0.025 + 1.12 * Math.pow(Math.max(0, luz * 0.94 + 0.06), 0.85), nu = nube && suave(0.66 - nube * 0.4, 0.86 - nube * 0.3, nubado(X * 2.3 + az(6), Y * 4.6 + az(7), z * 2.3, 4)) * 0.85, filo = Math.pow(1 - z, 2.6) * dens * Math.max(0, luz + 0.25), grieta = brasa ? Math.pow(1 - Math.abs(2 * nubado(q * 1.6, h * 1.6, w * 1.6, 3) - 1), lava ? 9 : 16) * (lava ? 0.8 : 0.5 * suave(0.3, -0.2, luz)) : 0;
        for (let k = 0; k < 3; k++) { let v = q3[k]; if (nu) v = mezcla(v, colorNube[k] * 0.96, nu); v = v * dia + aire[k] * filo * 0.8; if (brasa) v += brasa[k] * grieta; c[k] = mezcla(c[k], v, borde); }
      }
      if (anillo) {
        const za = -(Nx * x + Ny * y) / Nz, ra = Math.sqrt(r2 + za * za);
        if (ra > anillo.inner && ra < anillo.outer && (r >= 1 || za > z)) {
          const f = (ra - anillo.inner) / (anillo.outer - anillo.inner), v = ruido(f * 14 + az(8), 0.5, 0.5), al = x * L[0] + y * L[1] + za * L[2], sombra = al < 0 && Math.sqrt(Math.max(0, ra * ra - al * al)) < 1 ? 0.08 : 1, a = Math.min(1, anillo.opacity ?? 0.8) * suave(0.12, 0.55, v) * suave(0, 0.05, f) * suave(1, 0.93, f);
          for (let k = 0; k < 3; k++) c[k] = mezcla(c[k], mezcla(aA[k], aB[k], ruido(f * 9 + 4, 1.5, 0.5)) * sombra, a);
        }
      }
      const o = (py * W + px) * 4; for (let k = 0; k < 3; k++) D[o + k] = 255 * Math.min(1, c[k]); D[o + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0); return lienzo.toDataURL('image/jpeg', 0.9);
}
