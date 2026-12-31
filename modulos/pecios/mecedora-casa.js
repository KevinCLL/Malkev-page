// La cáscara de La Mecedora: casco de retales con patines de balancín, paredes acolchadas, tabiques, ventanas y suelos.
import * as THREE from 'three';
import * as K from './kit.js';
import { mat, obra, retales, tono, corteza } from './obra.js';
const { lugar, por, mezcla, grados } = K, { PI, sin, cos, abs, max, min } = Math;

/* ---------------------------------------------------------------- medidas */
export const REC = K.seccion({ W: 1.15, h1: 1.35, H: 2.4 }), COC = K.seccion({ W: 2.7, h1: 1.3, H: 2.65 }), CAB = K.seccion({ W: 2.6, h1: 1.25, H: 2.6 }), LAT = K.seccion({ W: 1.7, h1: 1.25, H: 2.4 });
export const Z = { recA: -0.06, recB: -2.15, cocA: -2.4, cocB: -6.6, cabA: -6.85, cabB: -8.4, lado: -4.5 }, X = { puerta: 2.95, recto: 4.05 }, LP = 2.5, LL = 1.75;
const centro = (x, z) => p => [x ?? p[0], 1.15, z ?? p[2]];

/** Las superficies de dentro: cada una da punto y normal hacia la habitación. */
export const recF = K.conNormal((u, v) => { const [x, y] = REC.punto(v); return [x, y, u]; }, centro(0, null));
export const cocF = K.conNormal((u, v) => { const [x, y] = COC.punto(v); return [x, y, u]; }, centro(0, null));
export const cabF = K.conNormal((u, v) => { const [x, y] = CAB.punto(v); return [x, y, u]; }, centro(0, null));
export const proaF = K.conNormal((a, v) => { const [x, y] = CAB.punto(v * .5), r = -x / CAB.W; return [-CAB.W * r * cos(a), y, Z.cabB - LP * r * sin(a)]; }, centro(0, Z.cabB));
export const ladoF = s => K.conNormal((u, v) => { const [x, y] = LAT.punto(v); return [s * u, y, Z.lado + x]; }, centro(null, Z.lado));
export const absideF = s => K.conNormal((a, v) => { const [x, y] = LAT.punto(v * .5), r = -x / LAT.W; return [s * (X.recto + LL * r * sin(a)), y, Z.lado - LAT.W * r * cos(a)]; }, centro(s * X.recto, Z.lado));

/** Sección cerrada del casco: v = 0 abajo en el centro, 0,5 arriba y 1 otra vez abajo por el otro lado. */
function seccionCasco({ W, H, B, yc = .9, n = 2.6 }) {
  const P = [], N = 48; for (let i = 0; i <= N; i++) { const a = -PI / 2 + PI * i / N, c = max(0, cos(a)) ** (2 / n), s = Math.sign(sin(a)) * abs(sin(a)) ** (2 / n); P.push([-W * c, yc + s * (s > 0 ? H - yc : yc - B)]); }
  const L = [0]; for (let i = 1; i <= N; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const medio = t => { const q = K.topa(t) * L[N]; let i = 1; while (i < N && L[i] < q) i++; const k = (q - L[i - 1]) / (L[i] - L[i - 1] || 1); return [mezcla(P[i - 1][0], P[i][0], k), mezcla(P[i - 1][1], P[i][1], k)]; };
  return { W, punto: v => v <= .5 ? medio(v * 2) : (([x, y]) => [-x, y])(medio(2 - 2 * v)), v(y) { let i = 1; while (i < N && P[i][1] < y) i++; const t = K.topa((y - P[i - 1][1]) / (P[i][1] - P[i - 1][1] || 1)); return mezcla(L[i - 1], L[i], t) / L[N] / 2; } };
}
export const fCOC = seccionCasco({ W: 3.03, H: 2.97, B: -.85 }), fLAT = seccionCasco({ W: 2.03, H: 2.72, B: -.7 }), fREC = seccionCasco({ W: 1.45, H: 2.7, B: -.32 });
const LPf = 2.86, LTf = 1.75, LLf = 2.1;
export const cascoF = K.conNormal((u, v) => { const [x, y] = fCOC.punto(v); return [x, y, u]; }, centro(0, null), true);
export const cProaF = K.conNormal((a, v) => { const [x, y] = fCOC.punto(v * .5), r = -x / fCOC.W; return [-fCOC.W * r * cos(a), y, Z.cabB - LPf * r * sin(a)]; }, centro(0, Z.cabB), true);
export const cPopaF = K.conNormal((a, v) => { const [x, y] = fCOC.punto(v * .5), r = -x / fCOC.W; return [-fCOC.W * r * cos(a), y, -2.2 + LTf * r * sin(a)]; }, centro(0, -2.2), true);
export const cLadoF = s => K.conNormal((u, v) => { const [x, y] = fLAT.punto(v); return [s * u, y, Z.lado + x]; }, centro(null, Z.lado), true);
export const cAbsideF = s => K.conNormal((a, v) => { const [x, y] = fLAT.punto(v * .5), r = -x / fLAT.W; return [s * (X.recto + LLf * r * sin(a)), y, Z.lado - fLAT.W * r * cos(a)]; }, centro(s * X.recto, Z.lado), true);
export const cRecF = K.conNormal((u, v) => { const [x, y] = fREC.punto(v); return [x, y, u]; }, centro(0, null), true);

export const PALETA = ['#c9b3f2', '#a78be0', '#8467c4', '#e3d5f5', '#f3e9dc', '#f2c4a8', '#ecaabb', '#d390b4', '#b3dccd', '#86b9aa', '#abc8ec', '#86a2d8', '#e3bd77', '#d49674', '#a77aa0', '#b9b0cc', '#f6dcc0', '#9d86c8'];
export const CASCO = ['#b89cf0', '#8d6fd6', '#6f54b4', '#5f4a8e', '#d8c4f2', '#efe4d6', '#e8b096', '#dc94ac', '#b9709a', '#9ccbbd', '#679f92', '#93b4dc', '#6480ba', '#d0a050', '#b9704e', '#85597f', '#a99fc0', '#74688c'];
export const MADERA = '#94694e', MADERA2 = '#a87f5e', NOGAL = '#6b4a3a';
export const VENTANA = { y0: .96, y1: 2.22, a: [14, 40, 66, 114, 140, 166].map(grados) };

/* ------------------------------------------------------------------ casco */
const xCasco = y => { const Y = y > .9 ? (y - .9) / 2.07 : (.9 - y) / 1.75; return 3.03 * max(0, 1 - Y ** 2.6) ** (1 / 2.6); };
export function casco(S, azar) {
  const O = obra(S, { zona: 'casco', choca: false, fino: .95 }), piel = corteza(S), color = retales(CASCO, azar, { luz: .05, sat: .08 }), duro = () => azar() < .25 ? mat.metal(color(), { metal: .5, rugosidad: .4 }) : mat.chapa(color());
  const filas = (sec, ys) => ys.map(y => sec.v(y)), alto = v => v.map(x => min(.988, x * 2));
  // las chapas se pisan 4 mm en el fondo de la ranura: con aire entre dos, de cerca se veía la casa por la rendija
  const cubre = (F, us, vs, op = {}) => { for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < vs.length - 1; j++) if (!op.salta?.(i, j)) { O.pon(K.panel(F, { u0: us[i], u1: us[i + 1], v0: vs[j], v1: vs[j + 1], nu: op.nu ?? 3, nv: op.nv ?? 3, grosor: .035 + azar() * .02, junta: -.004, bisel: .018, ...(op.hueco?.(i, j)) }), duro()); piel.pon(F, us[i], us[i + 1], vs[j], vs[j + 1], op.nu, op.nv); } };
  const lados = (F, us, vs, op) => { cubre(F, us, vs, op); cubre(F, us, vs.map(v => 1 - v).reverse(), op); };
  // cuerpo: por debajo de los camarotes no hay chapa, porque ahí dentro se vive
  const yc = [-1, -.45, .35, 1.25, 2.12], vc = filas(fCOC, yc);
  lados(cascoF, [-2.2, -2.72], vc); lados(cascoF, [-6.28, -7.3, -8.4], vc); lados(cascoF, [-2.72, -4.5, -6.28], vc.slice(0, 2));
  cubre(cascoF, [-2.2, -3.7], [vc[4], .5, 1 - vc[4]]); cubre(cascoF, [-5.3, -6.9, -8.4], [vc[4], .5, 1 - vc[4]]); cubre(cascoF, [-3.7, -5.3], [vc[4], 1 - vc[4]], { hueco: () => ({ hueco: { r: .47, n: 40 }, nu: 4 }) });
  // proa, con la ventana corrida
  const vv = alto(filas(fCOC, [-1, -.45, .2, VENTANA.y0 - .07])), va = [0, ...VENTANA.a, PI], vt = fCOC.v(VENTANA.y1 + .17) * 2;
  cubre(cProaF, va, [0, ...vv.slice(1)], { nu: 4 }); cubre(cProaF, va, [vt, .988], { nu: 4, nv: 4 }); cubre(cProaF, [0, VENTANA.a[0]], [vv[3], vt]); cubre(cProaF, [VENTANA.a[5], PI], [vv[3], vt]);
  // popa
  const vp = alto(filas(fCOC, [-1, -.45, .35, 1.25, 2.12, 3.2])); vp[0] = 0;
  cubre(cPopaF, [0, .62, 1.12], vp); cubre(cPopaF, [PI - 1.12, PI - .62, PI], vp); { // por encima del techo del recibidor, no a través de él: su canto se veía dentro como una raja
    const b = fCOC.v(2.25) * 2; cubre(K.conNormal((a, v) => cPopaF(a, mezcla(fCOC.v(max(2.25, REC.alto(cPopaF(a, b).p[0]) + .06)) * 2, .988, (v - b) / (.988 - b))).p, centro(0, -2.2), true), [1.12, PI - 1.12], [b, .988], { nu: 4 }); }
  cubre(cPopaF, [1.12, PI - 1.12], [0, fCOC.v(-.3) * 2], { nu: 4 });
  // camarotes
  const yl = [-1, -.35, .4, 1.2, 1.98], vl = filas(fLAT, yl);
  for (const s of [-1, 1]) {
    lados(cLadoF(s), [2.86, 4.05], vl); 
    // el lomo del camarote empieza donde sale del cuerpo, bajo la junta de goma: recto, sus esquinas atravesaban la cocina, y pegado a su techo asomaba a dientes por las chapas de arriba
    const lomo = K.conNormal((u, v) => { const [x, y] = fLAT.punto(v); return [s * mezcla(max(1.75, .09 - COC.punto(COC.v(y))[0], xCasco(y) - .015), 3, (u - 1.75) / 1.25), y, Z.lado + x]; }, centro(null, Z.lado), true); cubre(lomo, [1.75, 3], [vl[4], .5, 1 - vl[4]]); cubre(cLadoF(s), [3, 4.05], [vl[4], .5, 1 - vl[4]]);
    const f = alto(filas(fLAT, [-1, -.35, .45, .98, 1.92, 3])), a = [0, .62, 1.16, PI - 1.16, PI - .62, PI]; f[0] = 0; cubre(cAbsideF(s), a, f, { hueco: (i, j) => i === 2 && j === 3 ? { hueco: { r: .36, n: 36 } } : null });
    // la junta de goma donde el camarote se mete en el cuerpo
    const j = []; for (let i = 0; i <= 52; i++) { const [z, y] = fLAT.punto(i / 52); j.push(K.V3(s * (xCasco(y) + .03), y, Z.lado + z)); } O.pon(K.tubo(j, .085, { lados: 9 }), mat.goma('#3a3048'));
  }
  // recibidor y marco de la puerta
  const vr = filas(fREC, [-1, .1, .95, 1.9]); vr[0] = 0; lados(cRecF, [.1, -.72, -1.7], vr); cubre(K.conNormal((u, v) => { const [x, y] = fREC.punto(v), q = max(0, xCasco(y) ** 2 - x * x) ** .5 / 3.03; return [x, y, u > -.72 ? u : mezcla(-.72, min(-.74, LTf * q - 2.2), (-.72 - u) / .98)]; }, centro(0, null), true), [.1, -.72, -1.7], [vr[3], .5, 1 - vr[3]]);   // el techo acaba bajo la junta: más adentro asomaba por la popa
  { const j = []; for (let i = 0; i <= 46; i++) { const [x, y] = fREC.punto(i / 46), r = xCasco(y) / 3.03, q = max(0, r * r - (x / 3.03) ** 2); const fuera = .078 * min(1, max(0, (.75 - y) / .4)), [x0, y0] = fREC.punto(max(0, i / 46 - .004)), [x1, y1] = fREC.punto(min(1, i / 46 + .004)), l = Math.hypot(x1 - x0, y1 - y0) || 1, g = (y1 - y0) * x - (x1 - x0) * (y - 1) < 0 ? -fuera / l : fuera / l; j.push(K.V3(x + (y1 - y0) * g, y - (x1 - x0) * g, -2.2 + LTf * Math.sqrt(q) + .035)); } O.pon(K.tubo(j, .085, { lados: 9 }), mat.goma('#3a3048')); }   // por abajo va 8 cm más afuera: el casco es ahí más fino que la goma, y asomaba en un rincón del recibidor
  // por debajo, el casco de cada camarote sigue hasta meterse en el del cuerpo: desde abajo se veía la casa entera por ese hueco. Todo queda por debajo del suelo
  const sigue = (F, u0, u1, y0, y1, c, nu = 3) => { const a = max(0, fLAT.v(y0)), b = fLAT.v(y1); for (const [v0, v1] of [[a, b], [1 - b, 1 - a]]) { O.pon(K.panel(F, { u0, u1, v0, v1, nu, nv: 3, grosor: .045, junta: -.004, bisel: .018 }), mat.chapa(CASCO[c++])); piel.pon(F, u0, u1, v0, v1, nu, 3); } };
  for (const s of [-1, 1]) { const F = cLadoF(s), c = s < 0 ? 2 : 9; sigue(F, 1.55, 2.86, -1, -.35, c); sigue(F, 2.3, 2.86, -.35, -.04, c + 2, 2); sigue(F, 2.73, 2.86, -.04, .16, c + 4, 1); }
  for (const [a, b, c] of [[-2.72, -3.3, 6], [-5.7, -6.28, 13]]) for (const [v0, v1] of [[vc[1], fCOC.v(-.04)], [1 - fCOC.v(-.04), 1 - vc[1]]]) { O.pon(K.panel(cascoF, { u0: a, u1: b, v0, v1, nu: 2, nv: 2, grosor: .04, junta: -.004, bisel: .018 }), mat.chapa(CASCO[c])); piel.pon(cascoF, a, b, v0, v1, 2, 2); }
  { const v0 = fCOC.v(-.3) * 2, v1 = fCOC.v(-.04) * 2; O.pon(K.panel(cPopaF, { u0: 1.12, u1: PI - 1.12, v0, v1, nu: 4, nv: 3, grosor: .04, junta: -.004, bisel: .018 }), mat.chapa(CASCO[7])); piel.pon(cPopaF, 1.12, PI - 1.12, v0, v1, 4, 3); }   // y la popa, por debajo del recibidor
  // y una tapa de latón donde se juntan las puntas de las chapas, en lo alto de cada redondeo
  for (const [x, y, z] of [[0, 2.97, -2.2], [0, 2.97, Z.cabB], [-X.recto, 2.72, Z.lado], [X.recto, 2.72, Z.lado]]) O.pon(K.torno([[.13, -.03], [.13, .012], [.112, .03], [.07, .046], [0, .052]], 20), mat.laton('#c9a067'), [x, y + .03, z]);
  const boca = []; for (let i = 0; i < 44; i++) boca.push(fREC.punto(i / 44)); const frente = K.chapa(boca.reverse(), .1, { huecos: [K.arco(1.028, 2.124, .304, 14, .0)], b: .02 }); O.pon(frente, mat.chapa('#8f76d6'), [0, 0, .06], { zona: 'fuera', fino: .6 }); piel.cierra([frente, lugar(0, 0, .06)]);
  O.pon(K.barrido(K.arco(1.09, 2.155, .335, 16).map(([x, y]) => [x, y, .17]), K.rect(.07, .05, .014), { arriba: [0, 0, 1] }), mat.metal('#d9cfe6'), null, { zona: 'fuera' });
  ventanas(S, O); patines(O, azar);
}
function ventanas(S, O) {
  const A = VENTANA.a, marco = mat.madera(NOGAL), n = 9, medio = (a, y) => { const i = proaF(a, CAB.v(y) * 2).p, f = cProaF(a, fCOC.v(y + (y > 1.6 ? .1 : -.02)) * 2).p; return [K.V3(...i.map((x, k) => (x + f[k]) / 2)), Math.hypot(...i.map((x, k) => x - f[k]))]; };
  for (const a of A) { const pts = []; let hondo = 0; for (let i = 0; i <= n; i++) { const [p, h] = medio(a, mezcla(VENTANA.y0 - .06, VENTANA.y1 + .06, i / n)); pts.push(p); hondo = max(hondo, h); } O.pon(K.barrido(pts, K.rect(hondo + .05, .075, .016), { arriba: [sin(a), 0, -cos(a)] }), marco, null, { zona: 'cabina' }); }
  for (const y of [VENTANA.y0 - .02, VENTANA.y1 + .04]) { const pts = []; let hondo = 0; for (let i = 0; i <= 30; i++) { const [p, h] = medio(mezcla(A[0], A[5], i / 30), y); pts.push(p); hondo = max(hondo, h); } O.pon(K.barrido(pts, K.rect(hondo + .06, .08, .018), { arriba: [0, 1, 0] }), marco, null, { zona: 'cabina' }); }
  S.cristal(K.superficie((s, t) => { const [p] = medio(mezcla(A[0], A[5], s), mezcla(VENTANA.y0, VENTANA.y1, t)); return [p.x, p.y, p.z]; }, 24, 5), { color: '#cfd8ff', opacidad: .06, zona: 'cabina', choca: true });
  // ojos de buey de los camarotes y claraboya de la cocina
  const aro = (r, h) => K.torno([[r, -h], [r + .05, -h], [r + .05, h], [r, h], [r, -h]], 36), brida = r => K.torno([[r - .015, 0], [r + .1, 0], [r + .1, .018], [r + .085, .03], [r, .03], [r - .015, .018], [r - .015, 0]], 36), bulon = K.cupula(.012, 8, 2);
  const ojo = (p, q, r, zona) => { const d = K.V3(...q).sub(K.V3(...p)), h = d.length(), m = p.map((x, i) => (x + q[i]) / 2), N = d.clone().normalize().toArray(); O.pon(aro(r, h / 2 + .03), mat.metal('#cfc4de'), K.orienta(m, N), { zona }); for (const [c, s] of [[p, -1], [q, 1]]) { const M = K.orienta(c.map((x, i) => x + N[i] * s * .03), N.map(x => x * s)); O.pon(brida(r), mat.laton('#c9a067'), M, { zona }); for (let k = 0; k < 10; k++) O.pon(bulon, mat.laton('#a9824e'), por(M, lugar(sin(k * PI / 5) * (r + .058), .026, cos(k * PI / 5) * (r + .058))), { zona }); } S.cristal(K.disco(r + .01, 32), { color: '#cfd8ff', opacidad: .07, en: K.orienta(m, N), zona, choca: true }); };
  for (const s of [-1, 1]) { const vi = LAT.v(1.44) * 2, vf = (fLAT.v(.98) + fLAT.v(1.92)); ojo(absideF(s)(PI / 2, vi).p, cAbsideF(s)(PI / 2, vf).p, .3, s < 0 ? 'litera' : 'cuna'); }
  ojo([0, COC.H, -4.5], [0, 2.97, -4.5], .42, 'cocina');
}
/** Dos patines curvos: por eso se llama así. */
function patines(O, azar) {
  const m = mat.madera('#7a5644'), c = Z.lado - 1.0, R = 9.5;
  for (const s of [-1, 1]) {
    const y = a => -1.78 + R - R * cos(a), p = []; for (let i = 0; i <= 30; i++) { const a = mezcla(-.62, .62, i / 30); p.push(K.V3(s * 1.75, y(a), c + R * sin(a))); }
    O.pon(K.barrido(p, K.rect(.2, .16, .05, 3), { arriba: [0, 1, 0] }), m); O.choque(K.barrido(p.filter((_, i) => i % 3 === 0), K.rect(.2, .16, .01, 1), { arriba: [0, 1, 0] })); for (const q of [0, 30]) O.pon(K.elipsoide(.13, .12, .12, 14), mat.laton(), lugar(p[q].x, p[q].y, p[q].z));
    for (const a of [-.3, -.1, .1, .3]) { const z = c + R * sin(a), top = [s * (abs(a) > .2 ? 1.6 : 1.75), abs(a) > .2 ? -.35 : -.62, z]; O.pon(K.palo([s * 1.75, y(a) + .06, z], top, .045, 10), mat.metal('#8d84a4')); O.pon(K.cilindro(.09, .05, 16), mat.metal('#6a5f85'), lugar(top[0], top[1] - .06, top[2])); }
  }
  for (const a of [-.42, 0, .42]) { const z = c + R * sin(a), y = -1.78 + R - R * cos(a); O.pon(K.palo([-1.75, y, z], [1.75, y, z], .035, 8), m); } void azar;
}

/* --------------------------------------------------------- habitaciones */
export function salas(S, azar) {
  const color = retales(PALETA, azar, { luz: .05, sat: .08 }), O = obra(S, { choca: false });
  const blando = (F, u0, u1, v0, v1, pads, zona, op = {}) => O.pon(K.acolchado(F, { u0, u1, v0, v1, pads, grosor: .055, ...op }), mat.tela(op.color || color()), null, { zona });
  const listo = (F, u0, u1, v0, v1, zona, op = {}) => O.pon(K.panel(F, { u0, u1, v0, v1, nu: 4, nv: 4, grosor: .022, ...op }), op.m || mat.madera(op.color || color(), { grano: 1.6 }), null, { zona });
  const fondo = (F, u0, u1, v0, v1, nu, nv, zona) => { const g = K.superficie((s, t) => { const q = F(mezcla(u0, u1, s), mezcla(v0, v1, t)); return [0, 1, 2].map(k => q.p[k] - q.n[k] * .01); }, nu, nv); const p = F(mezcla(u0, u1, .5), mezcla(v0, v1, .5)), n = g.attributes.normal; const m = (nu + 1) * (nv >> 1) + (nu >> 1); if (n.getX(m) * p.n[0] + n.getY(m) * p.n[1] + n.getZ(m) * p.n[2] < 0) { for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; } O.pon(K.derecha(g), mat.mate('#5d4c74'), null, { zona, choca: true }); };
  // el mismo fondo, con un cuadrado abierto donde hay un ojo de buey: con él entero, por el cristal se veía una tela morada y no el espacio.
  // us y vs: principio, borde del hueco, borde del hueco y final. El tramo del hueco va tan partido como los demás: de una pieza, la curva se le quedaba detrás y la tela cortaba los cojines
  const raya = (a, b, n) => Array.from({ length: n }, (_, i) => mezcla(a, b, i / n)), tres = ([a, b, c, d], n, h) => [...raya(a, b, n), ...raya(b, c, h), ...raya(c, d, n), d];
  const fondoOjo = (F, us, vs, [nu, hu], [nv, hv], zona) => {
    const M = new K.Malla(), U = tres(us, nu, hu), V = tres(vs, nv, hv), w = U.length; for (const v of V) for (const u of U) { const { p, n } = F(u, v); M.v(p[0] - n[0] * .01, p[1] - n[1] * .01, p[2] - n[2] * .01, ...n, 0, 0); }
    for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < w - 1; i++) if (i < nu || i >= nu + hu || j < nv || j >= nv + hv) { const a = j * w + i; M.quad(a, a + 1, a + 1 + w, a + w); } O.pon(K.derecha(M.geo()), mat.mate('#5d4c74'), null, { zona, choca: true });
  };
  const cuaderna = (F, u, vs, zona, m = mat.madera('#7d5842'), ancho = .075, hondo = .07) => { const pts = []; const [a, b] = vs; const n = 22; for (let i = 0; i <= n; i++) { const q = F(u, mezcla(a, b, i / n)); pts.push(K.V3(...q.p)); } return [pts, m, ancho, hondo, zona]; };
  const pinta = ([pts, m, ancho, hondo, zona], arriba) => O.pon(K.barrido(pts, K.rect(hondo * 2, ancho, .012), { arriba, tapas: false }), m, null, { zona });

  // --- cocina: tres columnas; la de en medio lleva las puertas de los camarotes
  const c = [Z.cocA, -3.86, -5.14, Z.cocB], vy = y => COC.v(y), zc = 'cocina';
  fondo(cocF, c[0], c[1], 0, 1, 3, 24, zc); fondo(cocF, c[2], c[3], 0, 1, 3, 24, zc); { const q = .44 / COC.largo; fondoOjo(cocF, [c[1], -4.06, -4.94, c[2]], [vy(2.06), .5 - q, .5 + q, 1 - vy(2.06)], [1, 1], [7, 6], zc); }
  for (const [a, b] of [[c[0], c[1]], [c[2], c[3]]]) for (const s of [0, 1]) {
    const v = q => s ? 1 - q : q, par = (x, y) => s ? [v(y), v(x)] : [x, y];
    listo(cocF, a, b, ...par(.005, vy(.8)), zc, { nv: 10 }); blando(cocF, a, b, ...par(vy(.86), vy(1.62)), [5, 3], zc); blando(cocF, a, b, ...par(vy(1.66), vy(2.3)), [5, 2], zc);
  }
  for (const [a, b, h] of [[c[0], c[1]], [c[1], c[2], true], [c[2], c[3]]]) { if (h) { listo(cocF, a, b, vy(2.275), 1 - vy(2.275), zc, { m: mat.liso(color()), hueco: { r: .42, n: 40 }, nu: 3 }); } else { listo(cocF, a, b, vy(2.34), .497, zc, { m: mat.liso(color()) }); listo(cocF, a, b, .503, 1 - vy(2.34), zc, { m: mat.liso(color()) }); } }
  for (const u of c) pinta(cuaderna(cocF, u, u === c[1] || u === c[2] ? [vy(2.0), 1 - vy(2.0)] : [0, 1], zc), [0, 0, 1]);
  const moldura = (F, u0, u1, v, zona, m = mat.madera('#a87f5e'), n = 8) => { const p = []; for (let i = 0; i <= n; i++) p.push(K.V3(...F(mezcla(u0, u1, i / n), v).p)); const N = F(mezcla(u0, u1, .5), v).n; O.pon(K.barrido(p, K.rect(.05, .052, .012), { arriba: Math.abs(N[1]) > .8 ? [1, 0, 0] : [0, 1, 0] }), m, null, { zona }); };
  for (const [a, b] of [[c[0], c[1]], [c[2], c[3]]]) for (const s of [0, 1]) for (const y of [.03, .83, 1.64, 2.32]) moldura(cocF, a, b, s ? 1 - vy(y) : vy(y), zc);
  for (const s of [0, 1]) moldura(cocF, c[1], c[2], s ? 1 - vy(2.26) : vy(2.26), zc);
  for (const s of [0, 1]) listo(cocF, c[1], c[2], ...(s ? [1 - vy(2.245), 1 - vy(2.07)] : [vy(2.07), vy(2.245)]), zc, { m: mat.madera('#cdbbe6', { grano: 2.6 }), nu: 6, nv: 2 });   // la tabla de encima de cada arco: ahí quedaba el fondo a la vista
  // --- recibidor
  const r = [Z.recA, -1.08, Z.recB], ry = y => REC.v(y), zr = 'recibidor'; fondo(recF, r[0], r[2], 0, 1, 3, 20, zr);
  for (let i = 0; i < 2; i++) for (const s of [0, 1]) { const par = (x, y) => s ? [1 - y, 1 - x] : [x, y]; listo(recF, r[i], r[i + 1], ...par(.005, ry(.92)), zr); blando(recF, r[i], r[i + 1], ...par(ry(.97), ry(1.95)), [3, 3], zr); }
  for (let i = 0; i < 2; i++) listo(recF, r[i], r[i + 1], ry(2.0), 1 - ry(2.0), zr, { m: mat.liso(color()), nv: 6 });
  for (const u of r) pinta(cuaderna(recF, u, [0, 1], zr), [0, 0, 1]);
  for (const s of [0, 1]) for (const y of [.03, .945, 1.975]) moldura(recF, r[0], r[2], s ? 1 - ry(y) : ry(y), zr);
  // --- cabina: tramo recto y proa de cristal
  const cy = y => CAB.v(y), zp = 'cabina'; fondo(cabF, Z.cabA, Z.cabB, 0, 1, 3, 24, zp);
  for (const s of [0, 1]) { const par = (x, y) => s ? [1 - y, 1 - x] : [x, y]; listo(cabF, Z.cabA, Z.cabB, ...par(.005, cy(.86)), zp); blando(cabF, Z.cabA, Z.cabB, ...par(cy(.92), cy(1.7)), [5, 3], zp); blando(cabF, Z.cabA, Z.cabB, ...par(cy(1.74), cy(2.3)), [5, 2], zp); listo(cabF, Z.cabA, Z.cabB, ...par(cy(2.34), .497), zp, { m: mat.liso(color()) }); }
  for (const u of [Z.cabA, Z.cabB]) pinta(cuaderna(cabF, u, [0, 1], zp), [0, 0, 1]);
  const A = [0, ...VENTANA.a, PI], w0 = cy(VENTANA.y0) * 2, w1 = cy(VENTANA.y1) * 2;
  fondo(proaF, 0, PI, 0, w0, 20, 6, zp); fondo(proaF, 0, PI, w1, .999, 20, 6, zp); fondo(proaF, 0, A[1], w0, w1, 2, 6, zp); fondo(proaF, A[6], PI, w0, w1, 2, 6, zp);
  for (let i = 0; i < 7; i++) { blando(proaF, A[i], A[i + 1], .01, w0 - .02, [i === 3 ? 6 : 3, 2], zp); listo(proaF, A[i], A[i + 1], w1 + .01, .985, zp, { m: mat.liso(color()), nu: 5, nv: 4 }); if (i === 0 || i === 6) blando(proaF, A[i], A[i + 1], w0, w1, [2, 4], zp); }
  for (const s of [0, 1]) for (const y of [.03, .89, 1.72, 2.32]) moldura(cabF, Z.cabA, Z.cabB, s ? 1 - cy(y) : cy(y), zp);
  moldura(proaF, 0, PI, cy(.03) * 2, zp, undefined, 30); for (const [a, b] of [[0, A[1]], [A[6], PI]]) for (const y of [VENTANA.y0 - .04, VENTANA.y1 + .06]) moldura(proaF, a, b, cy(y) * 2, zp, undefined, 5);
  // --- camarotes
  for (const s of [-1, 1]) {
    const F = ladoF(s), D = absideF(s), ly = y => LAT.v(y), z = s < 0 ? 'litera' : 'cuna', us = [X.puerta + .05, X.recto];
    fondo(F, us[0], us[1], 0, 1, 2, 22, z); { const v = ly(1.44) * 2, qu = .33 / LL, qv = .66 / LAT.largo; fondoOjo(D, [0, PI / 2 - qu, PI / 2 + qu, PI], [0, v - qv, v + qv, .999], [10, 5], [8, 4], z); }
    for (const q of [0, 1]) { const par = (x, y) => q ? [1 - y, 1 - x] : [x, y]; listo(F, us[0], us[1], ...par(.005, ly(.78)), z, { nv: 12 }); blando(F, us[0], us[1], ...par(ly(.83), ly(1.6)), [4, 3], z); blando(F, us[0], us[1], ...par(ly(1.64), ly(2.12)), [4, 1], z); }
    listo(F, us[0], us[1], ly(2.16), 1 - ly(2.16), z, { m: mat.liso(color()), nv: 8 });
    const a = [0, .62, 1.16, PI - 1.16, PI - .62, PI];
    for (let i = 0; i < 5; i++) { listo(D, a[i], a[i + 1], .01, ly(.78) * 2, z, { nu: 14, nv: 9 }); if (i === 2) listo(D, a[i], a[i + 1], ly(.98) * 2, ly(1.9) * 2, z, { m: mat.tela(color()), hueco: { r: .3, n: 36 }, nu: 3 }), blando(D, a[i], a[i + 1], ly(.8) * 2, ly(.96) * 2, [4, 1], z); else blando(D, a[i], a[i + 1], ly(.83) * 2, ly(1.86) * 2, [3, 4], z); listo(D, a[i], a[i + 1], ly(1.92) * 2, .985, z, { m: mat.liso(color()), nu: 5, nv: 5 }); }
    for (const q of [0, 1]) for (const y of [.03, .805, 1.62, 2.14]) moldura(F, us[0], us[1], q ? 1 - ly(y) : ly(y), z);
    for (const y of [.03, .805, 1.89]) moldura(D, 0, PI, ly(y) * 2, z, undefined, 30);
    for (const u of us) pinta(cuaderna(F, u, [0, 1], z), [1, 0, 0]);
  }
  tabiques(O, azar); suelos(O, azar);
}
const ARCO = { rec: { x: 0, ancho: 1.1, alto: 2.12, curva: .4 }, proa: { x: 0, ancho: 2.0, alto: 2.2, curva: .55 }, lado: { x: 0, ancho: 1.0, alto: 2.05, curva: .3 }, calle: { x: 0, ancho: 1.02, alto: 2.1, curva: .3 } };
function tabiques(O, azar) {
  const claros = ['#efe4d6', '#e9dccb', '#f3eadf', '#e6d9d2'], lilas = ['#d9c8ee', '#cdbbe6', '#e1d3f2', '#d3c2ea'], pared = (sec, puerta, M, zona, tintes, arco = K.holgado(puerta)) => { for (const g of K.tablas(sec, [arco], { paso: .2 })) { g.computeBoundingBox(); const alto = g.boundingBox.max.y - g.boundingBox.min.y; O.pon(g, mat.madera(tintes[azar() * tintes.length | 0], { grano: 2.6 }), M, { zona, fino: alto < .7 ? .13 : .35 }); } O.pon(K.tabique(sec, [arco], { nx: 10, ny: 3 }), mat.mate('#5d4c74'), M, { zona, choca: true }); };
  const vuelta = z => lugar(0, 0, z, 0, PI), frente = z => lugar(0, 0, z), marco = (a, g, hondo, M, zona, m = mat.madera(MADERA)) => O.pon(K.barrido(K.arco(a.ancho + g, a.alto + g / 2, a.curva + g / 2, 18).map(([x, y]) => [x, y, 0]), K.rect(g, hondo, .02, 2), { arriba: [0, 0, 1], tapas: false }), m, M, { zona, choca: true });
  pared(REC, ARCO.rec, frente(Z.recB), 'recibidor', lilas); pared(COC, ARCO.rec, vuelta(Z.cocA), 'cocina', claros); marco(ARCO.rec, .09, .37, frente((Z.recB + Z.cocA) / 2), 'cocina');
  pared(REC, ARCO.calle, vuelta(Z.recA), 'recibidor', lilas); marco(ARCO.calle, .07, .2, frente(.03), 'recibidor', mat.metal('#a99fc0'));
  pared(COC, ARCO.proa, frente(Z.cocB), 'cocina', claros); pared(CAB, ARCO.proa, vuelta(Z.cabA), 'cabina', lilas); marco(ARCO.proa, .11, .37, frente((Z.cocB + Z.cabA) / 2), 'cocina');
  for (const s of [-1, 1]) { const z = s < 0 ? 'litera' : 'cuna'; pared(LAT, ARCO.lado, lugar(s * X.puerta, 0, Z.lado, 0, s * PI / 2), z, s < 0 ? lilas : ['#f4e3d6', '#f0dccf', '#f7e9de', '#ecd8d2']); marco(ARCO.lado, .14, .84, lugar(s * 2.59, 0, Z.lado, 0, PI / 2), 'cocina'); O.pon(K.tabique({ W: .64, alto: () => 2.3 }, [{ x: 0, ancho: 1.14, alto: 2.12, curva: .37 }], { base: 1.7, nx: 14, ny: 2 }), mat.madera('#7d5842'), lugar(s * 2.42, 0, Z.lado, 0, -s * PI / 2), { zona: 'cocina' }); }
  // la quilla del techo, con sus ganchos
  const viga = (a, b, zona) => O.pon(K.barrido([a, b], K.rect(.12, .07, .014), {}), mat.madera(NOGAL), null, { zona }), yq = .02;
  viga([0, COC.H - yq, Z.cocA], [0, COC.H - yq, -3.86], 'cocina'); viga([0, COC.H - yq, -5.14], [0, COC.H - yq, Z.cocB], 'cocina'); viga([0, CAB.H - yq, Z.cabA], [0, CAB.H - yq, Z.cabB - .3], 'cabina'); viga([0, REC.H - yq, Z.recA], [0, REC.H - yq, Z.recB], 'recibidor');
}
function suelos(O, azar) {
  const tinte = l => mat.madera(l[azar() * l.length | 0]), roble = ['#b08a68', '#a78060', '#ba9674', '#9c7658'], miel = ['#c79f78', '#bd946c', '#d0aa84', '#b68c66'];
  const lama = (x0, x1, z0, z1, m, zona, corte = null) => O.pon(K.losa(x0, x1, z0, z1, 0, .005, .002, corte), m, null, { zona });
  // debajo de la tarima, para que las juntas y los rincones no den al vacío
  const bajo = (W, H, z0, x0, giro, zona, recto) => { const m = mat.madera('#5c4233', { grano: 1.5 }); O.pon(K.superficie((u, v) => { const a = PI * u, q = max(.02, v); return [-W * q * cos(a), -.007, -H * q * sin(a)]; }, 24, 3), m, [x0, 0, z0, 0, giro, 0], { zona, dosCaras: true }); if (recto) O.pon(K.losa(-W, W, 0, recto, -.007, .001, 0), m, [x0, 0, z0, 0, giro, 0], { zona }); };
  bajo(2.66, LP + .05, Z.cabB, 0, 0, 'cabina', Z.cabA - Z.cabB); for (const s of [-1, 1]) bajo(1.74, LL + .05, Z.lado, s * X.recto, -s * PI / 2, s < 0 ? 'litera' : 'cuna', X.recto - X.puerta);
  // cabina: tarima a lo largo, recortada por la proa: la última tabla de cada fila acaba al sesgo, metida bajo la pared. Con la punta recta quedaba un pico negro entre las dos
  const proa = (l, b) => { for (const k of [0, 1]) l[k][1] = Z.cabB - (LP + .05) * Math.sqrt(max(0, 1 - (l[k][0] / 2.66) ** 2)) + b; }, costado = s => (l, b) => { for (const k of s > 0 ? [1, 2] : [0, 3]) l[k][0] = s * (X.recto + (LL + .05) * Math.sqrt(max(0, 1 - ((l[k][1] - Z.lado) / 1.74) ** 2)) - b); };
  for (let i = 0; i < 28; i++) { const a = mezcla(-2.6, 2.6, i / 28), b = mezcla(-2.6, 2.6, (i + 1) / 28), q = max(abs(a), abs(b)) / 2.6, fin = Z.cabB - LP * Math.sqrt(max(0, 1 - q * q)) - .02; let z = Z.cabA; z -= .4 + azar() * 1.2; let ya = z < fin + .15; lama(a, b, ya ? fin : z, Z.cabA, tinte(roble), 'cabina', ya ? proa : null); while (z > fin) { const f = max(fin, z - 1.1 - azar() * .7), m = tinte(roble), acaba = f < fin + .15; if (!ya) lama(a, b, acaba ? fin : f, z, m, 'cabina', acaba ? proa : null); ya ||= acaba; z = f; } }
  // camarotes: tarima hacia el casco
  for (const s of [-1, 1]) for (let i = 0; i < 20; i++) { const a = mezcla(-1.7, 1.7, i / 20), b = mezcla(-1.7, 1.7, (i + 1) / 20), q = max(abs(a), abs(b)) / 1.7, fin = X.recto + LL * Math.sqrt(max(0, 1 - q * q)) + .02, k = X.puerta + .5 + azar() * 1.1, m = s < 0 ? roble : miel; for (const [p, r] of [[X.puerta, min(k, fin)], [min(k, fin), fin]]) if (r - p > .03) { const u = fin - r <= .03, R = u ? fin : r; lama(min(s * p, s * R), max(s * p, s * R), Z.lado + a, Z.lado + b, tinte(m), s < 0 ? 'litera' : 'cuna', u ? costado(s) : null); } }
  // cocina: linóleo a cuadros, cada losa de un pueblo
  const cl = retales(['#efe6da', '#e8dcea', '#f2e4d4', '#e2dae8'], azar, { luz: .025, sat: .05 }), os = retales(['#b79fdc', '#a98fce', '#c3a7cf', '#9f8fcb', '#c9a6b8'], azar, { luz: .03, sat: .06 });
  for (let i = 0; i < 12; i++) for (let j = 0; j < 9; j++) lama(-2.7 + i * .45, -2.25 + i * .45, Z.cocB + j * 4.2 / 9, Z.cocB + (j + 1) * 4.2 / 9, mat.liso((i + j) % 2 ? cl() : os(), { rugosidad: .38 }), 'cocina');
  for (const [w, a, b, z] of [[2.7, Z.cocB, Z.cocA, 'cocina'], [1.15, Z.recB, Z.recA, 'recibidor']]) O.pon(K.losa(-w, w, a, b, -.007, .001, 0), mat.madera('#5c4233', { grano: 1.5 }), null, { zona: z });
  // recibidor: rejilla de goma y tablas cruzadas
  for (let j = 0; j < 11; j++) lama(-1.15, 1.15, Z.recB + j * 2.09 / 11, Z.recB + (j + 1) * 2.09 / 11, tinte(['#8d7f9e', '#84769a', '#978aa6']), 'recibidor');
  // umbrales y lo de debajo, que es lo que pisa el capitán
  for (const [w, x, z, d, g] of [[1.1, 0, -2.275, .27, 0], [2.0, 0, -6.725, .27, 0], [1.02, 0, .02, .2, 0]]) O.pon(K.losa(x - w / 2, x + w / 2, z - d / 2, z + d / 2, .004, .004, 0), mat.madera(MADERA2), null, { zona: g ? 'cuna' : 'cocina' });
  for (const s of [-1, 1]) O.pon(K.losa(min(s * 2.2, s * 2.98), max(s * 2.2, s * 2.98), Z.lado - .5, Z.lado + .5, .004, .004, 0), mat.madera(MADERA2), null, { zona: 'cocina' });
  for (const [x0, x1, z0, z1] of [[-2.75, 2.75, -11, -2.3], [-1.3, 1.3, -2.4, .16], [-5.9, -2.7, -6.25, -2.75], [2.7, 5.9, -6.25, -2.75]]) O.choque(K.caja(x1 - x0, .2, z1 - z0, 0), [(x0 + x1) / 2, -.1, (z0 + z1) / 2]);
}
void tono; void THREE;
