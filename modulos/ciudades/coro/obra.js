// Obra gruesa del Coro: balsas, pasarelas, postes y cúpulas, ya con sus materiales, choques y lámparas.
import * as THREE from 'three';
import { V, TAU, torno, barrido, tubo, colgada, bola, aro, unir, mover, deformar, casquete, hacia, pinta } from '../comun/formas.js';
import { cupula, portal, choquePortal, muro, caboCupula, hilera } from '../comun/espuma.js';
import { M, TONOS, tonoVidrio, tonoCielo } from './materiales.js';
import { MAR, PLAZA } from './plano.js';

export const polar = (c, az, r, y = 0) => V(c.x + Math.cos(az) * r, y, c.z + Math.sin(az) * r);
/** Cuánto más fuertes van las lámparas de lo que pone cada una: se ajusta aquí, para toda la ciudad. */
export const LUZ = 1.9, LUZD = 1.15; // LUZD, dentro de las cúpulas: la espuma devuelve mucha luz y con poca basta

/** Los arcos que quedan entre unos pasos [{ az, ancho }] a un radio dado. */
export const arcos = (radio, huecos) => { const c = huecos.map((h) => { const a = ((h.az % TAU) + TAU) % TAU, d = Math.asin(Math.min(0.99, h.ancho / 2 / radio)); return [a - d, a + d]; }).sort((a, b) => a[0] - b[0]); return c.length ? c.map((q, i) => [q[1], i + 1 < c.length ? c[i + 1][0] : c[0][0] + TAU]) : [[0, TAU]]; };

/** Suelo flotante redondo: canto romo, panza de pompas y bordillo con pasos abiertos. */
export function balsa(S, { x, z, R, r = 0 }, pasos, { zona = 'calle', hondo = 1.5, bordillo = 0.34, n = 72, az = S.azar(`balsa ${x} ${z}`), fino = 1.25 } = {}) {
  const e = { x, z }, ri = r ? r + 0.2 : 0, k = Math.max(1, Math.round((R - 0.2 - ri) / 1.15)), suelo = [[R, -0.3], [R - 0.03, -0.1], ...Array.from({ length: k + 1 }, (_, i) => [R - 0.2 + (ri - R + 0.2) * i / k, 0])], p = [[Math.max(r, 0.01), -hondo * 0.9], [R * 0.55, -hondo], [R - 1.1, -hondo * 0.82], [R - 0.25, -0.62], [R, -0.3]]; if (r) suelo.push([r + 0.03, -0.1], [r, -0.3], [r + 0.2, -0.65], [r + 0.02, -hondo * 0.9]);
  S.pieza(torno(suelo, n, { pliegue: 0.9 }), M.espuma, { en: e, zona, choca: false, fino }); S.pieza(torno(p, Math.round(n / 2), { pliegue: 0.9 }), M.espuma, { en: e, zona: 'abajo', choca: false, fino: 4 }); S.choque(torno([[Math.max(r, 0.01), -0.4], [R, -0.4], [R, 0], [Math.max(r, 0.01), 0]], n), { en: e });
  for (const [a, b] of arcos(R, pasos)) { const pts = [], m = Math.max(4, Math.round((b - a) * R / 1.1)); for (let i = 0; i <= m; i++) { const t = a + (b - a) * i / m; pts.push(V(x + Math.cos(t) * (R - 0.3), 0.02, z + Math.sin(t) * (R - 0.3))); } S.pieza(hilera(pts, bordillo, az, { salta: 1.45, achata: 0.9 }), M.espuma, { zona, choca: false, fino: 2 }); } S.choque(muro(R - 0.42, 1.3, pasos, { grueso: 0.3, y: 0, n: Math.round(n * 0.7) }), { en: e });
}

/** Poste de coral con una bola de vidrio que hace de lámpara. */
const POSTE = torno([[0.085, 0], [0.06, 0.12], [0.045, 0.5], [0.05, 0.92], [0.075, 1.0], [0.05, 1.06], [0, 1.07]], 15, { pliegue: 1.2 }), BOLA = bola(0.085, 0.085, 0.085, 16, 10);
export function poste(S, p, { zona = 'calle', luz = false, fuerza = 0.5, alcance = 7 } = {}) { S.pieza(POSTE, M.coralClaro, { en: p, zona, choca: false, fino: 1 }); S.pieza(BOLA, luz ? M.lampara : M.nacar, { en: { x: p.x, y: p.y + 1.13, z: p.z }, zona, choca: false, sombra: !luz, fino: 1 }); if (luz) S.luz({ x: p.x, y: p.y + 1.32, z: p.z, color: '#ffd499', fuerza: fuerza * LUZ, alcance }); }

/** Pasarela de espuma entre dos puntos, con estera, flotadores a los lados y barandilla de cabo. */
export function pasarela(S, a, b, { ancho = 2.4, sube = 0, zona = 'calle', baranda = true, luces = true, az, seg = 0, estera = M.estera }) {
  const n = seg || Math.max(3, Math.round(a.distanceTo(b) / 1.4)), pts = []; for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y += sube * Math.sin(Math.PI * t); pts.push(p); } const w = ancho / 2;
  S.pieza(barrido([[-w + 0.12, 0], [-w, -0.12], [-w + 0.06, -0.34], [-w * 0.55, -0.62], [w * 0.55, -0.62], [w - 0.06, -0.34], [w, -0.12], [w - 0.12, 0], [w - 0.38, 0], [w - 0.52, 0], [0.52 - w, 0], [0.38 - w, 0]], pts, { pliegue: 0.9 }), M.espuma, { zona, choca: false, fino: 1 }); S.pieza(barrido([[-w + 0.42, 0.0], [-w + 0.42, 0.025], [w - 0.42, 0.025], [w - 0.42, 0.0]], pts), estera, { zona, choca: false, fino: 0.8 }); S.choque(barrido([[-w, -0.3], [w, -0.3], [w, 0], [-w, 0]], pts));
  const T = b.clone().sub(a).setY(0).normalize(), L = V(-T.z, 0, T.x); for (const s of [-1, 1]) { const lado = pts.map((p) => p.clone().addScaledVector(L, s * (w - 0.06))); S.choque(barrido([[-0.06, 0], [0.06, 0], [0.06, 1.25], [-0.06, 1.25]], lado)); S.pieza(hilera(lado.map((p) => p.clone().addScaledVector(L, s * 0.12).setY(Math.min(p.y - 0.42, MAR + 0.28))), 0.42, az, { salta: 1.7, alfa: 2.3 }), M.espuma, { zona, choca: false, fino: 2 });
    if (baranda) { const m = Math.max(2, Math.round(a.distanceTo(b) / 2.3)), c = []; for (let i = 0; i <= m; i++) { const t = i / m, p = a.clone().lerp(b, t).addScaledVector(L, s * (w - 0.14)); p.y += sube * Math.sin(Math.PI * t); poste(S, p, { zona, luz: luces && i % 2 === (s > 0 ? 0 : 1) }); c.push(p); } for (const [h, k, r, mt] of [[0.98, 0.16, 0.026, M.caboClaro], [0.56, 0.12, 0.022, M.cabo]]) S.pieza(unir(c.slice(1).map((q, i) => tubo(colgada(c[i].clone().setY(c[i].y + h), q.clone().setY(q.y + h), k, 6), r, 4, { tapas: false }))), mt, { zona, choca: false, fino: 2 }); } }
}

/** Las pieles de dentro se ven desde la calle (por las puertas) y desde su propio interior: cada una lleva su zona. */
export const PIELES = new Set();
/** Qué se dibuja desde dentro: `base` siempre, y lo de cada puerta [x, y, z, radio, zonas] solo cuando entra en el encuadre. */
export const segun = (S, base, puertas, todo = null) => () => { if (todo?.()) return [...base, 'calle', ...PIELES]; const c = S.camara?.position, m = S.capitan.mira, l = [...base]; for (const [x, y, z, r, zs] of puertas) { const dx = x - (c?.x ?? x), dy = y - (c?.y ?? y), dz = z - (c?.z ?? z), d = Math.hypot(dx, dy, dz); if (d > r + 1.8 && Math.acos(Math.max(-1, Math.min(1, (dx * m.x + dy * m.y + dz * m.z) / d))) - Math.asin(Math.min(1, r / d)) > 1.12) continue; for (const q of zs) if (!l.includes(q)) l.push(q); if (zs.includes('calle')) for (const q of PIELES) if (!l.includes(q)) l.push(q); } return l; };
/** El hueco de una puerta de cúpula, para `segun`. */
export const hueco = (c, q, zs = ['calle'], r = c.R) => [c.x + Math.cos(q.az) * r, (q.alto ?? 2.6) / 2 + (c.y ?? 0), c.z + Math.sin(q.az) * r, Math.hypot(q.ancho ?? 1.7, q.alto ?? 2.6) / 2, zs];
/** Una cúpula entera: piel, portal, cabos, vidrios y choques. `deforma` le cambia la silueta. Devuelve lo que ha levantado, para amueblarla. */
export function levantar(S, id, c, op) {
  const az = S.azar(`cúpula ${id}`), F = op.deforma, D = (g) => deformar(g, F), puertas = op.puertas || [{ az: c.puerta, ancho: c.ancho, alto: c.altoPuerta }], cu = cupula({ R: c.R, alto: c.alto, y0: c.y0, ojo: c.ojo, azar: az, puertas, piso: op.piso ?? 0, ...op.molde }), e = { x: c.x, z: c.z }, K = { zona: 'calle', choca: false }, P = V(), por = (v) => (F ? F(v.clone()) : v);
  S.pieza(D(cu.fuera), op.fuera || M.espuma, { en: e, ...K, fino: op.fino ?? 2.6 }); const tono = TONOS[op.tono || id] || TONOS.suelta; const piel = op.piel ?? `piel-${id}`, KP = { zona: piel, choca: false }; if (piel !== 'calle') PIELES.add(piel); S.pieza(D(cu.dentro), tono.pared, { en: e, ...KP, fino: op.finoDentro ?? 1.1 }); cu.panza.forEach((g, k) => g && S.pieza(D(g), tono.pompas[k], { en: e, zona: op.zona || id, choca: false, fino: 2.5 }));
  for (const v of cu.vidrios) { S.pieza(D(pinta(v.geo, tonoVidrio(v, op.tonosVidrio))), op.vidrio || M.vidrioFuera, { en: e, ...K, fino: 6 }); if (v.ojo) { S.pieza(D(pinta(v.ojo, tonoCielo)), M.vidrioDentro, { en: e, ...KP, fino: 6, sombra: false }); S.pieza(D(v.aro), M.deriva, { en: e, zona: op.zona || id, choca: false, fino: 2 }); } S.pieza(D(v.marco), M.caboClaro, { en: e, ...K, fino: 2 }); if (op.luzVidrio !== 0) { const q = por(v.p.clone().addScaledVector(v.n, v.r * 1.1)); S.luz({ x: c.x + q.x, y: q.y, z: c.z + q.z, color: op.colorVidrio || '#ffc98a', fuerza: 0.35 * LUZ * (op.luzVidrio ?? 1), alcance: 5 }); } }
  for (const p of puertas) { if (p.sin) continue; const g = { ancho: p.ancho, alto: p.alto, largo: p.largo || op.largo || 1.7 }, d = c.R - 0.05 + (p.sale ?? op.sale ?? 0), en = { x: c.x + Math.cos(p.az) * d, z: c.z + Math.sin(p.az) * d, ry: -p.az }; const adentro = (y, w) => Math.sqrt(Math.max(0, cu.Ri ** 2 * (1 - (Math.max(0, Math.min(y, p.alto + 0.06) - cu.y0) / cu.Hi) ** 2) - w * w)) - 0.27 - d; S.pieza(portal({ ...g, azar: az, paso: op.pasoPortal ?? (p.ancho > 2.5 ? 0.25 : 0.215), adentro }), op.fuera || M.espuma, { en, ...K, ...(p.zona ? { zona: p.zona } : null), fino: 2 }); S.choque(choquePortal(g), { en }); }
  // choques: la pared de abajo, con sus puertas, y la bóveda por dentro
  const ri = c.R - cu.grosor - 0.12, altP = Math.max(0, ...puertas.map((p) => p.alto)) + 0.3, per = [], y1 = c.ojo ? cu.y0 + cu.Hi * Math.sqrt(Math.max(0, 1 - (c.ojo / cu.Ri) ** 2)) : cu.y0 + cu.Hi, rad = (y) => (y <= cu.y0 ? ri : ri * Math.sqrt(Math.max(0, 1 - ((y - cu.y0) / cu.Hi) ** 2)));
  S.choque(deformar(muro(ri, altP + 0.4, puertas.map((p) => ({ az: p.az, ancho: p.ancho + 0.1 })), { n: 40 }), F), { en: e }); for (let i = 0; i <= 6; i++) { const y = altP + (y1 - altP) * i / 6; per.push([Math.max(rad(y), 0.01), y]); } if (c.ojo) per.push([per[6][0] + 0.45, y1 + 0.05]); S.choque(D(torno(per.reverse(), 28)), { en: e }); if (cu.bultos.length) S.choque(D(unir(cu.bultos)), { en: e });
  const nc = op.cabos ?? 8, cabos = []; for (let i = 0; i < nc; i++) { const a = i / nc * TAU + (op.giro0 || 0.2), lejos = (q) => Math.abs(((a + (op.giro ?? 0.5) - q.az) % TAU + TAU * 1.5) % TAU - Math.PI); if (puertas.some((q) => lejos(q) < (q.ancho / 2 + 0.5) / c.R)) continue; cabos.push(D(caboCupula(cu, { az: a, giro: op.giro ?? 0.5, desde: Math.asin(Math.min(0.95, ((c.ojo || 0.3) + 0.25) / c.R)), r: op.grosorCabo || 0.075, n: op.nCabo || 30 }))); } if (cabos.length) S.pieza(unir(cabos), M.cabo, { en: e, ...K, fino: 3 });
  if (c.ojo) S.pieza(D(mover(aro(c.ojo + 0.16, 0.2, 48, 8), { y: cu.y0 + cu.H * Math.sqrt(1 - (c.ojo / c.R) ** 2) - 0.02 })), M.espuma, { en: e, ...KP, fino: 1.5 }); cu.deforma = F; cu.puertas = puertas; return cu;
}

/** Zona redonda de una cúpula y, delante de cada puerta, un umbral desde el que ya se dibuja el interior. */
export function zonas(S, id, c, nombre, { eco = 0.4, bajo = -3, extra = [], puertas = [{ az: c.puerta }], sobra = 0.4, hondo = 7, r = c.R, ojo = c.ojo, todo = null } = {}) {
  const R = r + sobra; S.zona(id, { nombre, caja: [[c.x - R, bajo, c.z - R], [c.x + R, c.alto + 1.5, c.z + R]], dentro: (p) => Math.hypot(p.x - c.x, p.z - c.z) < R, eco, se_ve: segun(S, [`piel-${id}`], [...puertas.map((q) => hueco(c, q)), ...(ojo ? [[c.x, c.alto, c.z, ojo + 0.4, ['calle']]] : []), ...extra], todo) });
  puertas.forEach((q, i) => { const d = r + hondo / 2 - 0.2, m = hondo / 2, x = c.x + Math.cos(q.az) * d, z = c.z + Math.sin(q.az) * d; S.zona(`umbral-${id}${i || ''}`, { nombre: 'Primera Voz', caja: [[x - m, -3, z - m], [x + m, 5, z + m]], dentro: (p) => Math.hypot(p.x - c.x, p.z - c.z) >= R, exterior: true, eco: 0.25, reflejo: 'calle', se_ve: () => ['calle', id, ...PIELES] }); });
}
/** Suelo liso de un interior redondo, un dedo por encima del agua. */
export const suelo = (S, c, r, { zona, y = 0, hueco = 0, fino = 1.2, mat = M.espumaSuelo } = {}) => { const k = Math.max(1, Math.round((r - hueco) / 1.05)); S.pieza(torno(Array.from({ length: k + 1 }, (_, i) => [r + (hueco - r) * i / k, y]), 44), mat, { en: { x: c.x, z: c.z }, zona, choca: false, fino }); S.choque(torno([[r, y - 0.3], [r, y], [Math.max(hueco, 0.01), y], [Math.max(hueco, 0.01), y - 0.3]], 36), { en: { x: c.x, z: c.z } }); };
