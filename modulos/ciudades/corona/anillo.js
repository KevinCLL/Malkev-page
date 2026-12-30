// El tramo de anillo: bóveda de hierro y vidrio, muros, fachadas, camino de cristal con Verdalia debajo, y el vientre de la obra.
import * as THREE from 'three';
import { V, TAU, Bloque, caja, barrido, torno, rejilla, mover, unir, bola, aro, tubo, derecha } from '../comun/formas.js';
import { M } from './materiales.js';
import { TUBO, CAMINO, BORDE, ARRIATE, MURO, BOCA, BOCAS, PORTON, ASAMBLEA, PASOS, PASO, enBoca, enPaso } from './plano.js';
import { ZC, NO, ponedor, arcada, arco, contornoPuerta, viga, pasadizo, liston, recta } from './obra.js';

const { R, y0, z0, z1, paso, gajo } = TUBO, NG = 12, punto = (a, r = R) => [Math.cos(a) * r, y0 + Math.sin(a) * r];
/** Costillas, largueros y paños de la bóveda. */
export function boveda(S, v) {
  const pon = ponedor(S, { zona: 'fuera', choca: false, sombra: false }), co = [], co2 = [], largo = [], junta = [];
  for (let z = z0; z >= z1; z -= paso) { const rec = [1, -1].map((l) => !!enBoca(z, l, 0.1)), a0 = Math.PI - (rec[1] ? gajo : 0), a1 = rec[0] ? gajo : 0; co.push(mover(arcada(arco(R, y0, a0, a1, 20), 0.42, 0.22, { cantos: true }), { z })); co2.push(mover(arcada(arco(R - 0.05, y0, a0, a1, 20), 0.06, 0.38), { z })); for (let k = 1; k < NG; k++) if (z % 8 === 0) { const [x, y] = punto(k * gajo, R - 0.12); junta.push([z, x, y]); } }
  pon(unir(co), M.hierro, null, { fino: 2.3 }); pon(unir(co2), M.latonViejo, null, { fino: 2.2 });
  for (let k = 1; k < NG; k++) { const [x, y] = punto(k * gajo, R + 0.06); largo.push(mover(liston(0.13, 0.2, z0 - z1, 4, { tapas: false }), { x, y, z: z0, rz: k * gajo - Math.PI / 2 })); }
  pon(unir(largo), M.hierroHondo, null, { fino: 4.5 }); pon(unir(junta.map(([z, x, y]) => mover(bola(0.10, 0.10, 0.10, 7, 5), { x, y, z }))), M.laton, null, { fino: 3 });
  // cumbrera calada: una crestería por fuera que se ve a contraluz
  { const g = [], y = y0 + R + 0.42; for (let z = z0 - 1; z > z1; z -= 2) g.push(mover(torno([[0.05, 0], [0.03, 0.2], [0.10, 0.34], [0.03, 0.5], [0, 0.85]], 6), { y, z })); g.push(mover(liston(0.08, 0.08, z0 - z1, 8), { y: y + 0.22, z: z0 })); pon(unir(g), M.latonViejo, null, { fino: 9 }); }
  // paños: uno por gajo y tramo; donde hay boca, se recortan
  for (let k = 0; k < NG; k++) { const [xa, ya] = punto(k * gajo), [xb, yb] = punto((k + 1) * gajo), lado = xa + xb > 0 ? 1 : -1, bajo = k === 0 || k === NG - 1; for (let z = z0; z > z1; z -= paso) { let za = z, zb = z - paso; if (bajo) for (const b of BOCAS) if (b.lado === lado) { const h = BOCA.ancho / 2 + BOCA.marco, m0 = b.z + h, m1 = b.z - h; if (zb < m0 && za > m0) zb = m0; else if (za > m1 && zb < m1) za = m1; else if (za <= m0 && zb >= m1) { za = zb; } } if (za - zb > 0.05) v.pano(V(xa, ya, zb), V(xa, ya, za), V(xb, yb, za), V(xb, yb, zb)); } }
  // las dos enjutas de cada boca: el vidrio que queda entre su arco y el larguero
  { const [xa, ya] = punto(0), [xb, yb] = punto(gajo), h = BOCA.ancho / 2 + BOCA.marco, r = h - 0.07, y1 = BOCA.alto - BOCA.ancho / 2, K = 8, corte = [[h, y1 - 0.1], ...Array.from({ length: K + 1 }, (_, i) => { const a = i / K * Math.PI / 2; return [Math.cos(a) * r, Math.min(yb, y1 + Math.sin(a) * r)]; })]; for (const b of BOCAS) for (const s of [-1, 1]) { const q = (d, y) => V(b.lado * (xa + (xb - xa) * (y - ya) / (yb - ya)), y, b.z + s * d), alto = yb - ya, az = 0.13 + 0.21 * (s + 1) + Math.abs(b.z) % 1; for (let i = 0; i <= K; i++) { const [d0, y0b] = corte[i], [d1, y1b] = corte[i + 1]; if (d0 - d1 < 1e-3) continue; const U = (d) => 1 - d / h, W = (y) => (y - ya) / alto; v.pano(q(d0, y0b), q(d1, y1b), q(d1, yb), q(d0, yb), { trozo: [U(d0), W(y0b), U(d1), W(y1b), U(d1), 1, U(d0), 1, h, alto, az] }); } } }
}

/** Fachada de vidrio en abanico: del arco de la puerta al arco de la bóveda. `s` = 1 si se mira desde +z. */
export function fachada(S, v, z, puerta, { n = 14, zona = ZC } = {}) {
  const pon = ponedor(S, { zona, choca: false }), w = puerta.ancho + 1, h = puerta.alto + 0.5, r = w / 2, den = (t) => { const L1 = h - r - y0, L2 = Math.PI * r, L = 2 * L1 + L2, s = t * L; if (s < L1) return [-r, y0 + s]; if (s < L1 + L2) { const a = Math.PI * (1 - (s - L1) / L2); return [Math.cos(a) * r, h - r + Math.sin(a) * r]; } return [r, y0 + L - s]; }, fue = (t) => punto(Math.PI * (1 - t)), mez = (t, k) => { const a = den(t), b = fue(t); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }, B = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = den(t), b = fue(t); B.push(viga(V(a[0] + (i ? i < n ? 0 : 0.008 : -0.008), a[1], z), V(b[0], b[1], z), 0.12, 0.16)); } for (const k of [0.36, 0.72]) B.push(tubo(Array.from({ length: n * 3 + 1 }, (_, i) => { const p = mez(i / (n * 3), k); return V(p[0], p[1], z); }), 0.05, 5)); pon(unir(B), M.hierro, null, { fino: 2, sombra: false });
  for (let i = 0; i < n; i++) for (const [k0, k1] of [[0, 0.36], [0.36, 0.72], [0.72, 1]]) { const a = mez(i / n, k0), b = mez((i + 1) / n, k0), c = mez((i + 1) / n, k1), d = mez(i / n, k1); v.pano(V(a[0], a[1], z), V(b[0], b[1], z), V(c[0], c[1], z), V(d[0], d[1], z)); }
  pon(mover(arcada(contornoPuerta(puerta.ancho, puerta.alto, 24), 0.5, 0.9), { z }), M.hierroHondo, null, { fino: 0.8 }); pon(mover(arcada(contornoPuerta(puerta.ancho + 0.02, puerta.alto + 0.01, 24), 0.16, 1.02), { z }), M.laton, null, { fino: 1 });
  // el muro de los lados, hasta donde empieza el vidrio
  for (const s of [-1, 1]) { const a = puerta.ancho / 2 + 0.5, w2 = R + 0.3 - a, e = (y) => ({ x: s > 0 ? a + w2 : -a, y, z, ry: Math.PI / 2 }); pon(caja(w2 - 0.008, y0, 0.5), M.maderaVioleta, { x: s * (a + w2 / 2), y: y0 / 2, z }, { fino: 1.1, choca: true }); pon(liston(0.74, 0.24, w2, 1.5, { bisel: 0.05 }), M.latonViejo, e(y0), { fino: 1.7 }); pon(liston(0.66, 0.5, w2, 1.2, { bisel: 0.04 }), M.piedraHonda, e(0.25), { fino: 1.4 }); for (let x = a + 0.7; x < R - 0.6; x += 1.4) pon(caja(0.9, 2.5, 0.58), M.madera, { x: s * (x + 0.1), y: 2.15, z }, { fino: 1.3 }); }
}

/** Una arista del panal: la cara de arriba y los dos costados, que es lo que se ve de pie. */
function lama(a, b, w, h) { const d = b.clone().sub(a).normalize(), l = V(d.z, 0, -d.x), P = [], N = [], I = [], cara = (p, q, r, t, n) => { const k = P.length / 3; for (const v of [p, q, r, t]) { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); }, e = (p, s, y) => p.clone().addScaledVector(l, s * w / 2).setY(p.y - y); cara(e(a, 1, 0), e(b, 1, 0), e(b, -1, 0), e(a, -1, 0), V(0, 1, 0)); cara(e(a, 1, h), e(b, 1, h), e(b, 1, 0), e(a, 1, 0), l); cara(e(a, -1, 0), e(b, -1, 0), e(b, -1, h), e(a, -1, h), l.clone().negate()); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return derecha(g); }

/** Camino de vidrio: panal de latón, cristales y las vigas que se ven por debajo. */
export function camino(S, v) {
  const pon = ponedor(S, NO), a = 0.9, alto = a * Math.sqrt(3) / 2, largo = [], e = (x) => Math.max(-CAMINO, Math.min(CAMINO, x)), za = z0 - 0.5, zb = z1 + 0.5;
  // panal: hexágonos con el lado hacia el paso; cada arista, un listón
  const V2 = new Map(), aristas = []; const cl = (x, z) => `${x.toFixed(2)},${z.toFixed(2)}`; for (let i = -3; i <= 3; i++) for (let j = 0; j * alto * 2 < za - zb + 2; j++) { const cx = i * a * 1.5, cz = za - j * alto * 2 - (i & 1 ? alto : 0); const q = Array.from({ length: 6 }, (_, k) => [cx + a * Math.cos(k * Math.PI / 3), cz + a * Math.sin(k * Math.PI / 3)]); for (let k = 0; k < 6; k++) { const p = q[k], r = q[(k + 1) % 6], s = [cl(...p), cl(...r)].sort().join('|'); if (V2.has(s)) continue; V2.set(s, 1); aristas.push([p, r]); } }
  const dentro = ([x, z]) => Math.abs(x) <= CAMINO + 0.001 && z <= za && z >= zb; for (const [p, r] of aristas) { let [x0, zz0] = p, [x1, zz1] = r; if (!dentro(p) && !dentro(r)) continue; const cx = (x, z, X, Z) => { if (Math.abs(x) > CAMINO) { const l = Math.sign(x) * CAMINO, t = (l - X) / (x - X); return [l, Z + (z - Z) * t]; } if (z > za) return [X + (x - X) * (za - Z) / (z - Z), za]; if (z < zb) return [X + (x - X) * (zb - Z) / (z - Z), zb]; return [x, z]; }; [x0, zz0] = cx(...p, ...r); [x1, zz1] = cx(...r, x0, zz0); if (Math.hypot(x1 - x0, zz1 - zz0) < 0.05) continue; largo.push(lama(V(x0, 0.005, zz0), V(x1, 0.005, zz1), 0.055, 0.07)); }
  pon(unir(largo), M.laton, null, { fino: 1.2, sombra: false }); for (let z = za; z > zb + 0.01; z -= 2.14) { const q = Math.max(zb, z - 2.14); for (const [x0, x1] of [[-CAMINO, 0], [0, CAMINO]]) v.pano(V(x0, -0.012, z), V(x1, -0.012, z), V(x1, -0.012, q), V(x0, -0.012, q), { suelo: 1, tuerce: 0.003 }); }
  S.choque(new THREE.BoxGeometry(CAMINO * 2 + 0.9, 0.3, z0 - z1 + 2), { en: { y: -0.152, z: (z0 + z1) / 2 } });
  // vigas de debajo: un traviesa cada cuatro metros y dos carriles con cruces, que se mueven contra la luna al andar
  const G = []; for (let z = z0 - 2; z > z1; z -= paso) { G.push(mover(caja(CAMINO * 2 + 0.8, 0.34, 0.16), { y: -0.62, z })); G.push(mover(caja(CAMINO * 2 + 0.8, 0.06, 0.34), { y: -0.80, z })); } pon(unir(G), M.cardenillo, null, { zona: 'abajo', fino: 1.6 });
  const C = []; for (const x of [-1.75, 1.75]) { C.push(mover(liston(0.12, 0.12, z0 - z1 - 1, 4), { x, y: -2.0, z: z0 - 0.5 })); for (let z = z0 - 2, i = 0; z > z1 + paso; z -= paso, i++) { C.push(viga(V(x, -0.8, z), V(x, -2.0, z - paso / 2), 0.07)); C.push(viga(V(x, -2.0, z - paso / 2), V(x, -0.8, z - paso), 0.07)); if (i % 2 === 0) C.push(viga(V(-x, -2.0, z - paso / 2), V(x, -2.0, z - paso * 1.5), 0.06)); } } pon(unir(C), M.hierroHondo, null, { zona: 'abajo', fino: 4.5 });
  // bordillo: latón por dentro, piedra por encima; con luz en el canto
  for (const s of [-1, 1]) { const w = BORDE - CAMINO, L = z0 - z1 - 0.4, z = z0 - 0.2; pon(liston(w, 0.4, L, 1, { bisel: 0.03 }), M.piedra, { x: s * (CAMINO + w / 2), y: -0.1, z }, { fino: 1.1 }); pon(liston(0.05, 0.09, L - 0.01, 2), M.laton, { x: s * (CAMINO + 0.01), y: 0.045, z: z - 0.005 }, { fino: 2.2 }); pon(liston(0.10, 0.9, L - 0.01, 2), M.cardenillo, { x: s * (CAMINO + 0.06), y: -0.5, z: z - 0.005 }, { zona: 'abajo', fino: 2.2 }); }
  // un umbral de piedra en cada extremo, del cristal a la puerta
  for (const [a, b] of [[z0, z0 - 0.54], [z1 + 0.54, z1 + 0.05]]) { const w = BORDE * 2 - 0.02; pon(caja(w, 0.12, a - b, 0.01), M.piedra, { y: -0.042, z: (a + b) / 2 }, { fino: 1.2 }); pon(caja(w, 0.07, 0.05), M.laton, { y: -0.010, z: a === z0 ? b - 0.02 : a + 0.02 }, { fino: 1.3, sombra: false }); }
}

/** El vientre: la chapa curva que cierra la obra por debajo, vista desde el muelle y desde el mirador. */
export function vientre(S) {
  const pon = ponedor(S, { zona: 'casco', choca: false }), per = [[BORDE, -0.9], [4.6, -2.2], [8, -2.9], [11.2, -2.4], [13.2, -0.6], [13.55, 1.4], [13.55, y0 - 0.1]], piel = (s, k0, k1, za, zb, n) => pon(rejilla(n, k1 - k0, (u, v) => { const k = k0 + v * (k1 - k0), i = Math.min(k1 - 1, Math.floor(k + 1e-6)), t = k - i, a = per[i], b = per[i + 1]; return V(s * (a[0] + (b[0] - a[0]) * t), a[1] + (b[1] - a[1]) * t, za + (zb - za) * u); }, { alReves: s > 0 }), { ...M.vientre, dosCaras: true }, null, { fino: 4.2 });
  // la panza va entera; el costado se abre donde sale un pasadizo
  for (const s of [-1, 1]) { piel(s, 0, 4, z0, z1, 27); const h = BOCA.ancho / 2 + BOCA.marco, c = BOCAS.filter((b) => b.lado === s).sort((a, b) => b.z - a.z); let z = z0; for (const b of [...c, null]) { const zb = b ? b.z + h : z1; if (z - zb > 0.2) piel(s, 4, 6, z, zb, Math.max(1, Math.round((z - zb) / 4))); if (b) z = b.z - h; }
    const g = []; for (let q = z0; q >= z1; q -= paso * 2) g.push(tubo(per.slice(0, enBoca(q, s, 0.15) ? 5 : 7).map((p) => V(s * p[0] * 1.004, p[1] - 0.03, q)), 0.13, 5, { tapas: false })); pon(unir(g), M.latonViejo, null, { fino: 3 }); }
}

/** Boca de una pieza: marco de latón, pasadizo de madera y dintel con farol. */
export function boca(S, b, { hasta = 1.9, zona = ZC, dentro = M.madera } = {}) {
  const ry = b.lado > 0 ? -Math.PI / 2 : Math.PI / 2, x = b.lado * 12.2, en = { x, z: b.z, ry }, pon = ponedor(S, { zona, choca: false }, en), L = Math.abs(b.x) - b.R - 12.2 + hasta, { ancho, alto, marco } = BOCA;
  pon(mover(arcada(contornoPuerta(ancho, alto, 20), marco, 1.3), { z: -0.55 }), M.hierroHondo, en, { fino: 0.8 }); if (b.lado > 0) pon(mover(pasadizo(ancho - 0.03, alto - 0.015, 1.3, { paso: 0.13 }), { z: 0.10 }), M.hierroHondo, en, { fino: 0.3 }); pon(mover(arcada(contornoPuerta(ancho + 0.02, alto + 0.01, 20), 0.12, 1.42), { z: -0.55 }), M.laton, en, { fino: 1 });
  pon(mover(pasadizo(ancho + 0.10, alto + 0.05, L - 1.2, { m: 4 }), { z: -1.2 }), dentro, en, { fino: b.lado > 0 ? 0.4 : 1.0 }); pon(mover(pasadizo(ancho + 0.5, alto + 0.25, L - 1.2, { m: 3, dentro: false }), { z: -1.2 }), M.cardenillo, en, { zona: 'fuera', fino: 2.5 }); for (let i = 1; i < 3; i++) pon(mover(arcada(contornoPuerta(ancho - 0.12, alto - 0.06, 20), 0.12, 0.16), { z: -1.2 - (L - 1.2) * i / 3 }), M.maderaOscura, en, { fino: 1 });
  pon(caja(ancho + 0.3, 0.12, L, 0), M.maderaOscura, { x: x + b.lado * L / 2, y: -0.066, z: b.z, ry }, { fino: 1.1 }); S.choque(new THREE.BoxGeometry(L + 1, 0.3, ancho + 0.4), { en: { x: x + b.lado * (L / 2 + 0.2), y: -0.15, z: b.z } }); const J = Math.abs(b.x) - b.jamba - 12.2; for (const s of [-1, 1]) S.choque(new THREE.BoxGeometry(J + 0.75, alto, 0.5), { en: { x: x + b.lado * (J - 0.75) / 2, y: alto / 2, z: b.z + s * (ancho / 2 + 0.25) } });
  // una fruta encendida a medio camino, para que nadie entre a oscuras
  { const q = V(b.lado * (12.2 + L * 0.52), alto - 1.35, b.z), F = { choca: false, fino: 2 }; pon(tubo([V(q.x, alto - 0.05, q.z), V(q.x, q.y + 0.2, q.z)], 0.016, 5), M.laton, null, { ...F, sombra: false }); pon(bola(0.19, 0.23, 0.19, 12, 8), M.lampara, q, { ...F, sombra: false }); pon(torno([[0, 0.21], [0.17, 0.12], [0.21, 0.06], [0.18, 0.16], [0.07, 0.26], [0.02, 0.30]], 10, { pliegue: 1.4 }), M.cardenillo, q, { ...F, sombra: false }); S.luz({ x: q.x, y: q.y - 0.35, z: q.z, color: '#ffd98a', fuerza: 6.5, alcance: 11, radio: 0.3 }); b.farol = q; }
  return { en, L };
}

/** Muros de los lados: zócalo, pilastras, cornisa con jardinera. Lo de cada tramo lo pone la calle. */
export function muros(S) {
  const pon = ponedor(S, NO), tramos = (lado) => { const h = BOCA.ancho / 2 + BOCA.marco, c = BOCAS.filter((b) => b.lado === lado).sort((a, b) => b.z - a.z), t = []; let z = z0; for (const b of c) { t.push([z, b.z + h]); z = b.z - h; } t.push([z, z1]); return t; }, bahias = [];
  for (const s of [-1, 1]) for (const [za, zb] of tramos(s)) { const L = za - zb, zc = (za + zb) / 2, X = (d) => s * (13.05 - d); { const pared = rejilla(Math.max(1, Math.round(L / 1.1)), 4, (u, k) => V(X(0), y0 * k, za - L * u), { alReves: s > 0 }); pon(pared, M.maderaVioleta, null, { fino: 1.3 }); } pon(liston(0.42, 0.52, L, 1, { bisel: 0.05 }), M.piedraHonda, { x: X(0.21), y: 0.26, z: za }, { fino: 1.1 }); pon(liston(0.30, 0.10, L, 2), M.latonViejo, { x: X(0.15), y: 3.18, z: za }, { fino: 2.2 }); S.choque(new THREE.BoxGeometry(0.9, 9, L), { en: { x: s * 13.08, y: 4.4, z: zc } });
    // jardinera corrida en lo alto del muro
    pon(barrido([[-0.02, 0], [0.42, 0.10], [0.56, 0.66], [0.62, 0.68], [0.62, 0.76], [0.52, 0.76], [0.46, 0.60], [-0.02, 0.60]].map(([a, b]) => [s * -a, b]), recta(X(0), 3.42, za, zb, 1.3)), M.cobre, null, { fino: 1.4 });
    // pilastras donde arranca cada costilla
    for (let z = z0; z >= z1; z -= paso) if (z <= za + 0.01 && z >= zb - 0.01) { pon(caja(0.34, 3.0, 0.46, 0.04), M.hierro, { x: X(0.2), y: 1.9, z }, { fino: 1.55 }); pon(torno([[0.17, 0], [0.30, 0.10], [0.36, 0.34], [0.28, 0.42], [0.28, 0.5]], 10), M.latonViejo, { x: X(0.26), y: 3.2, z }, { fino: 1.5 }); } for (let z = z0 - paso / 2; z > z1; z -= paso) if (z + paso / 2 <= za + 0.1 && z - paso / 2 >= zb - 0.1) bahias.push({ lado: s, x: X(0), z }); }
  return bahias;
}
