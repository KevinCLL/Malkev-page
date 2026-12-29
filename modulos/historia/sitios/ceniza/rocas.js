// rocas.js · Dónde está cada piedra de Ceniza y cómo es. Solo números: también las coloca otro hilo (cuentas.js).
import * as RE from './relieve.js';

/** Las rocas: de lo que saltó del cráter grande, las que han ido rodando a la grieta, las nueve que numeró Paciencia y la que sirve de banco, que es la última. `malla`: el suelo que se pisa. */
export function esparcir(malla) {
  const alto = (x, z) => RE.altura(malla, x, z);
  const r = RE.dado(612), rocas = [], pon = (x, z, R, hundida = 0.38) => { rocas.push({ x, z, R, y: alto(x, z) - R * hundida, giro: r() * 6.28, inc: (r() - 0.5) * 0.9, ex: 0.8 + r() * 0.5, ey: 0.62 + r() * 0.34, ez: 0.8 + r() * 0.5, tono: r() }); };
  const G = {}; for (let i = 0; i < 1500 && rocas.length < 250; i++) {
    const a = r() * 6.283, d = 62 * Math.sqrt(r()), x = RE.CX + Math.sin(a) * d, z = RE.CZ + Math.cos(a) * d, R = 0.13 * Math.pow(1 - r() * 0.988, -0.62), g = RE.cercaGrieta(x, z, G), dh = Math.hypot(x - RE.HOYO.x, z - RE.HOYO.z); const cerca = Math.exp(-(((d - 31.5) / 5) ** 2)) + 0.22 + (d < 17 ? 0.25 : 0); if (R > 1.7 || r() > cerca) continue;
    if (Math.hypot(x, z) < 3.2 + R || Math.hypot(x - 3.6, z - 3) < 6 + R || (d > 23 && d < 31 && z < RE.CZ && R > 0.3) || dh < 6.5) continue; if (g.d < g.W + 0.5 + R && !(R < 0.42 && g.d > g.W * 0.55)) continue; if (g.d > g.W && g.d < g.W + 3.4 && R > 0.25) continue; pon(x, z, R);
  }
  // las que numeró Paciencia, de la 9 a la 1: de fuera adentro. [x, z, radio, número, hacia dónde mira la pintura]
  const NUM = [[5.7, -12.4, 0.62, 9, -0.43], [8.6, -25.5, 0.7, 8, -0.15], [12.4, -36.2, 0.66, 7, -0.28], [14.6, -46.8, 0.78, 6, -0.16], [13.6, -57.6, 0.74, 5, -0.3], [-4.6, -52.2, 0.66, 4, 1.33], [-3.75, -45.5, 0.46, 3, 2.93], [2.9, -36.6, 0.62, 2, 3.72]]; for (const [x, z, R, n, cara] of NUM) { pon(x, z, R, 0.24); Object.assign(rocas[rocas.length - 1], { num: n, cara, inc: 0.12 }); }
  pon(RE.HOYO.x, RE.HOYO.z, 0.50, -0.02); Object.assign(rocas[rocas.length - 1], { num: 1, cara: 1.62, inc: 0.05, giro: 0.4, ex: 0.94, ey: 0.80, ez: 0.88, tono: 0.35 });
  for (const [x, z, R] of [[-12.9, -37.2, 0.95], [-11.6, -31.4, 1.15], [-13.4, -33.6, 0.62], [-4.4, -48.1, 0.6], [15.5, -52.2, 1.2], [-20.5, -51, 1.5], [21.5, -37, 1.35], [4.5, -61, 0.9]]) pon(x, z, R, 0.3);
  pon(-1.50, -2.68, 0.46, 0.16); Object.assign(rocas[rocas.length - 1], { inc: 0.05, giro: 0.9, ex: 1, ey: 0.9, ez: 0.8 });
  const BX = -7.0, BZ = -32.5; pon(BX, BZ, 0.72, 0.1); Object.assign(rocas[rocas.length - 1], { inc: 0.02, giro: 0.7, ex: 1.06, ey: 0.60, ez: 0.92, tono: 0.62 });
  return rocas;
}
/** El relieve con las rocas encima, que también dan sombra. */
export function conRocas(fino, rocas) {
  const O = Float32Array.from(fino), M = RE.N + 1; for (const q of rocas) { if (q.R < 0.15) continue; const R = q.R * 0.93, n = Math.ceil(R * 1.3 / RE.PASO), ci = Math.round((q.x - RE.X0) / RE.PASO), cj = Math.round((q.z - RE.Z0) / RE.PASO); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const I = ci + i, J = cj + j; if (I < 0 || J < 0 || I > RE.N || J > RE.N) continue; const d = Math.hypot(RE.X0 + I * RE.PASO - q.x, RE.Z0 + J * RE.PASO - q.z) / R; if (d < 1) O[J * M + I] = Math.max(O[J * M + I], q.y + Math.sqrt(1 - d * d) * R * q.ey); } }
  return O;
}
