// La cáscara de El Rodeo: una caracola que da toda la vuelta para acabar al lado de la puerta. Anillo de cinco salas, cada una dos escalones por encima de la anterior.
import * as THREE from 'three';
import * as K from './kit.js';
import { mat, obra, retales, tono, corteza } from './obra.js';
const { lugar, por, mezcla, grados, V3 } = K, { PI, sin, cos, abs, max, min, sqrt } = Math, TAU = PI * 2;

/* ---------------------------------------------------------------- medidas */
export const RM = 4.25, R0 = 6.31, CZ = -R0, W = 2, PELDA = .16;
/** Del anillo al mundo: `fi` en radianes desde la puerta, hacia la izquierda según se entra; r, desde el centro del patio. */
export const A = (fi, r, y) => [-r * sin(fi), y, CZ + r * cos(fi)];
/** Marco en ese punto. giro 0 mira hacia fuera; PI, al patio; −PI/2, hacia donde se avanza; PI/2, hacia atrás. */
export const en = (fi, r, y, giro = 0, rx = 0, rz = 0) => lugar(...A(fi, r, y), rx, -fi + giro, rz);
export const G = grados, DEL = .25 / RM;
const sala = (id, nombre, a, b, y, h1, H) => ({ id, nombre, a: G(a), b: G(b), u0: G(a) + DEL, u1: G(b) - DEL, y, sec: K.seccion({ W, h1, H }), H });
export const SALAS = [sala('recibidor', 'El recibidor', -22, 40, 0, 2.1, 3.3), sala('mapas', 'La sala de mapas', 40, 122, .32, 1.35, 2.62), sala('cambusa', 'La cambusa', 122, 186, .64, 1.25, 2.4), sala('taller', 'El taller', 186, 252, .96, 1.3, 2.45), sala('proa', 'La proa', 252, 338, 1.28, 1.4, 2.7)];
export const S5 = Object.fromEntries(SALAS.map(s => [s.id, s]));
export const BOCA = { fi: G(-44), y: 1.28 + 1.0, r: 1.0 }, VENTANA = { a: [262, 272, 282, 292, 302].map(G), y0: .78, y1: 2.12 };
const fiDe = p => Math.atan2(-p[0], p[2] - CZ);
/** Superficie de dentro de una sala: v = 0 al pie de la pared del patio, 0,5 en lo alto y 1 al pie de la de fuera. */
export const dentroF = s => K.conNormal((fi, v) => { const [x, y] = s.sec.punto(v); return A(fi, RM + x, s.y + y); }, p => A(fiDe(p), RM, s.y + 1.15));
export const vFuera = (s, y) => 1 - s.sec.v(y), vPatio = (s, y) => s.sec.v(y);

/* ------------------------------------------------------------------ casco */
function seccionCasco({ W, H, B, yc = .9, n = 2.7 }) {
  const P = [], N = 40; for (let i = 0; i <= N; i++) { const a = -PI / 2 + PI * i / N, c = max(0, cos(a)) ** (2 / n), s = Math.sign(sin(a)) * abs(sin(a)) ** (2 / n); P.push([-W * c, yc + s * (s > 0 ? H - yc : yc - B)]); }
  const L = [0]; for (let i = 1; i <= N; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const medio = t => { const q = K.topa(t) * L[N]; let i = 1; while (i < N && L[i] < q) i++; const k = (q - L[i - 1]) / (L[i] - L[i - 1] || 1); return [mezcla(P[i - 1][0], P[i][0], k), mezcla(P[i - 1][1], P[i][1], k)]; };
  return { W, H, B, P, punto: v => v <= .5 ? medio(v * 2) : (([x, y]) => [-x, y])(medio(2 - 2 * v)), v(y) { let i = 1; while (i < N && P[i][1] < y) i++; const t = K.topa((y - P[i - 1][1]) / (P[i][1] - P[i - 1][1] || 1)); return mezcla(L[i - 1], L[i], t) / L[N] / 2; } };
}
for (const s of SALAS) s.fuera = seccionCasco({ W: W + .22, H: s.H + .27, B: -.82, yc: s.id === 'recibidor' ? 1.4 : .95, n: 3.4 });
export const cascoF = s => K.conNormal((fi, v) => { const [x, y] = s.fuera.punto(v); return A(fi, RM + x, s.y + y); }, p => A(fiDe(p), RM, s.y + 1.1), true);
export const TONOS = { mar: ['#2c6e7a', '#3f8f94', '#5aa9a6', '#8cc4bd', '#24566b'], sol: ['#e8a94f', '#d98a3a', '#f0c36b', '#c9743a'], papel: ['#efe3c8', '#e6d5b0', '#f3ead6', '#dcc9a2'], noche: ['#24395e', '#2d4573', '#1f2f52', '#3a4f86'], teja: ['#c4674a', '#b2563f', '#d07f5c'], lila: ['#8d6fd6', '#b89cf0'] };
const CASCO = [...TONOS.mar, ...TONOS.sol, ...TONOS.papel, ...TONOS.noche, ...TONOS.teja, ...TONOS.lila, '#7f8ea0', '#a9b4c0'];

/** Las chapas se pisan 4 mm en el fondo de la ranura: con aire entre dos, de cerca se veía la casa por la rendija. */
const PEGA = -.004;
export function casco(S, azar) {
  const O = obra(S, { zona: 'casco', choca: false, fino: 1.1 }), piel = corteza(S), aros = [], color = retales(CASCO, azar, { luz: .05, sat: .08 }), duro = () => azar() < .22 ? mat.metal(color(), { metal: .5, rugosidad: .4 }) : mat.chapa(color());
  for (const s of SALAS) {
    const F = cascoF(s), alto = s.fuera, vs = [0, alto.v(-.1), alto.v(.75), alto.v(s.id === 'recibidor' ? 2.0 : 1.62), alto.v(s.H - .12)], filas = [...vs, 1 - vs[4], 1 - vs[3], 1 - vs[2], 1 - vs[1], 1], n = Math.round((s.b - s.a) / G(21)), us = Array.from({ length: n + 1 }, (_, i) => mezcla(s.a + .004, s.b - .004, i / n));
    if (s.id === 'proa') us.splice(0, us.length, s.a + .004, VENTANA.a[0], VENTANA.a[2], VENTANA.a[4], G(329.6), s.b - .004); if (s.id === 'recibidor') us.splice(0, us.length, s.a + .004, G(-7.2), G(7.2), G(24), s.b - .004);
    const patio = []; for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < filas.length - 1; j++) {
      const m = (us[i] + us[i + 1]) / 2, dentro = j < 4; if (s.id === 'recibidor' && abs(m) < .06 && j >= 5) { if (j === 5) O.pon(K.panel(F, { u0: us[i], u1: us[i + 1], v0: filas[5], v1: 1 - alto.v(2.45), nu: 4, nv: 2, grosor: .04, junta: PEGA, bisel: .018 }), duro()); if (j === 8) O.pon(K.panel(F, { u0: us[i], u1: us[i + 1], v0: filas[8], v1: 1, nu: 4, nv: 3, grosor: .04, junta: PEGA, bisel: .018 }), duro()); if (j === 5) piel.pon(F, us[i], us[i + 1], filas[5], 1 - alto.v(2.45), 4, 2); if (j === 8) piel.pon(F, us[i], us[i + 1], filas[8], 1, 4, 3); continue; }
      if (s.id === 'proa' && i > 0 && i < 3 && (j === 6 || j === 5)) { if (j === 5) { const v1 = 1 - alto.v(VENTANA.y1 + .1); O.pon(K.panel(F, { u0: us[i], u1: us[i + 1], v0: filas[5], v1, nu: 4, nv: 3, grosor: .04, junta: PEGA, bisel: .018 }), mat.chapa(CASCO[i * 7 + 1])); piel.pon(F, us[i], us[i + 1], filas[5], v1, 4, 3); } continue; }   // entre el techo y el ventanal: faltaba, y por ahí se veía la proa
      if (s.id === 'proa' && i === 3 && j >= 5 && j <= 7) { if (j === 5) { const v0 = filas[5], v1 = filas[8]; const p = K.panel(F, { u0: us[i], u1: us[i + 1], v0, v1, nu: 4, nv: 4, grosor: .05, junta: PEGA, bisel: .018, hueco: { r: 1.1, n: 44, s: (G(316) - us[i]) / (us[i + 1] - us[i]), t: (1 - alto.v(1.0) - v0) / (v1 - v0) } }); O.pon(p, duro()); aros.push(p); } continue; }
      if (dentro && j === 0) { if (i % 2) continue; const u1 = us[min(us.length - 1, i + 2)]; O.pon(K.panel(F, { u0: us[i], u1, v0: filas[0], v1: filas[1], nu: 8, nv: 2, grosor: .035, junta: PEGA, bisel: .016 }), duro()); piel.pon(F, us[i], u1, filas[0], filas[1], 8, 2); continue; }
      const grosor = .035 + azar() * .02; if (dentro) { patio.push([grosor, duro()]); continue; }
      const ojo = j === 6 && s.ojos.find(o => !o.patio && o.fi > us[i] && o.fi < us[i + 1]); O.pon(K.panel(F, { u0: us[i], u1: us[i + 1], v0: filas[j], v1: filas[j + 1], nu: ojo ? 3 : 4, nv: 3, grosor, junta: PEGA, bisel: .018, ...(ojo ? { hueco: { r: ojo.r + .06, n: 32, s: (ojo.fi - us[i]) / (us[i + 1] - us[i]), t: (1 - alto.v(ojo.y) - filas[j]) / (filas[j + 1] - filas[j]) } } : {}) }), duro()); piel.pon(F, us[i], us[i + 1], filas[j], filas[j + 1], 4, 3);
    }
    // la cara del patio lleva sus propios paños: el del ojo de buey, a su medida. En uno más estrecho que el agujero, media chapa salía del revés y desde el patio se veía la sala
    const ojo = s.ojos.find(o => o.patio), q = (ojo.r + .18) / (RM - alto.W), tramos = (a, b) => { const n = max(1, Math.round((b - a) / G(18))); return Array.from({ length: n + 1 }, (_, i) => mezcla(a, b, i / n)); }, up = [...tramos(s.a + .004, ojo.fi - q), ...tramos(ojo.fi + q, s.b - .004)];
    for (let i = 0; i < up.length - 1; i++) for (let j = 1; j < 4; j++) {
      const suyo = up[i] < ojo.fi && up[i + 1] > ojo.fi, va = suyo ? alto.v(ojo.y + ojo.r + .16) : vs[3], [v0, v1] = [[vs[1], vs[2]], [vs[2], va], [va, vs[4]]][j - 1], aqui = suyo && j === 2, [grosor, m] = patio.shift(), nv = j === 3 ? 5 : 3;
      O.pon(K.panel(F, { u0: up[i], u1: up[i + 1], v0, v1, nu: 4, nv, grosor, junta: PEGA, bisel: .018, ...(aqui ? { hueco: { r: ojo.r + .06, n: 32, s: .5, t: (alto.v(ojo.y) - v0) / (v1 - v0) } } : {}) }), m); piel.pon(F, up[i], up[i + 1], v0, v1, 4, nv);
    }
  }
  // bridas: un aro grueso en cada junta tapa el escalón entre una sala y la siguiente. Sobresale 4 cm de la chapa más gruesa; casi a ras, las chapas le comían el canto a mordiscos. El borde del hueco va dentro del grueso del marco y del umbral: a ras de la jamba, salía por ella una franja oscura que cambiaba al andar
  SALAS.forEach((s, k) => { const q = SALAS[(k + 1) % 5], y0 = min(s.y, q.y) - .94, y1 = max(s.y + s.H, q.y + q.H) + .39, w = W + .315, c = []; for (let i = 0; i < 40; i++) { const a = TAU * i / 40, cc = Math.sign(cos(a)) * abs(cos(a)) ** (2 / 3.5), ss = Math.sign(sin(a)) * abs(sin(a)) ** (2 / 3.5); c.push([w * cc, (y0 + y1) / 2 + (y1 - y0) / 2 * ss]); }
    const yb = k === 4 ? [q.y, s.y] : [s.y, q.y], hueco = k === 4 ? K.arco(1.1, 2.04, .35, 12).map(([x, y]) => [x, y + 1.25]) : K.arco(1.16, yb[1] - yb[0] + 2.2, .34, 12).map(([x, y]) => [x, y + yb[0] - .02]); const aro = K.chapa(c, .11, { huecos: [hueco], b: .022 }), M = por(en(s.b, RM, 0, -PI / 2), lugar(0, 0, -.055)); O.pon(aro, k % 2 ? mat.metal('#c9a067', { metal: .7 }) : mat.chapa('#24395e'), M, { fino: 1.4 }); aros.push([aro, M]); });
  piel.cierra(...aros);
  // el zaguán de la calle, que atraviesa la pared curva: se ve desde los dos lados, así que no es de ninguna zona. Su cara va casi 2 cm por delante de la chapa que más sale; a ras, asomaban dos picos del casco por los cantos
  const z = { zona: '', fino: .6 }, placa = [[.86, -.24], [.86, 2.2], [.8, 2.42], [.62, 2.56], [-.62, 2.56], [-.8, 2.42], [-.86, 2.2], [-.86, -.24]]; O.pon(K.chapa(placa, .378, { huecos: [K.arco(1.12, 2.22, .35, 16, -.02)], b: .025 }), mat.chapa('#24566b'), [0, 0, -.2], { ...z, choca: true }); O.pon(K.barrido(K.arco(1.24, 2.3, .4, 16, -.12).map(([x, y]) => [x, y, .186]), K.rect(.13, .09, .03), { arriba: [0, 0, 1] }), mat.chapa('#f0b93a'), null, z); O.pon(K.barrido(K.arco(1.09, 2.2, .335, 16).map(([x, y]) => [x, y, .236]), K.rect(.05, .04, .012), { arriba: [0, 0, 1] }), mat.laton(), null, z);
  boca(S, O); mirador(S, O);
}
/** Los ojos de buey: al patio, para ver la nave entera sin moverse de una sala, y dos hacia fuera. */
S5.recibidor.ojos = [{ fi: G(15), r: .3, patio: true, y: 1.5 }]; S5.mapas.ojos = [{ fi: G(81), r: .36, patio: true, y: 1.5 }]; S5.cambusa.ojos = [{ fi: G(154), r: .3, patio: true, y: 1.45 }, { fi: G(152), r: .3, y: 1.25 }]; S5.taller.ojos = [{ fi: G(219), r: .3, patio: true, y: 1.5 }]; S5.proa.ojos = [{ fi: G(295), r: .34, patio: true, y: 1.5 }];
export const aroOjo = (r, h) => K.torno([[r, -h], [r + .014, -h], [r + .014, h], [r, h], [r, -h]], 30), brida = r => K.torno([[r - .015, 0], [r + .1, 0], [r + .1, .018], [r + .085, .03], [r, .03], [r - .015, .018], [r - .015, 0]], 30), bulon = K.cupula(.012, 7, 2);
/** Dobla una pieza plana (en XY, con Z hacia la sala) para que siga la curva de la pared alrededor de un punto. */
export function drapea(g, F, v, fi, y, lado, r) {
  g = g.clone(); const P = g.attributes.position, N = g.attributes.normal, e = .004, s = lado === 'patio' ? -1 : 1, V = (x, h) => F(fi + s * x / r, v(y + h));
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), h = P.getY(i), z = P.getZ(i), f = V(x, h), a = V(x + e, h).p, b = V(x, h + e).p, T = V3(...a).sub(V3(...f.p)).normalize(), B = V3(...b).sub(V3(...f.p)).normalize(), n = V3().addScaledVector(T, N.getX(i)).addScaledVector(B, N.getY(i)).addScaledVector(V3(...f.n), N.getZ(i)).normalize(); P.setXYZ(i, ...f.p.map((c, k) => c + f.n[k] * z)); N.setXYZ(i, n.x, n.y, n.z); } return g;
}
/** El forro de un ojo de buey: va del aro, que sigue la curva de la pared, al tubo, que es recto. Con el tubo solo quedaba una rendija por arriba. `borde(x, y, k)` da un punto de la pared, k metros hacia la sala; el tubo pasa por `m` con eje `N`. */
function forroOjo(r, borde, m, N, hondo) {
  const n = V3(...N), eje = (a, b) => { const e = V3(...a).sub(V3(...b)); return e.addScaledVector(n, -e.dot(n)).normalize(); }, X = eje(borde(.02, 0, 0), borde(-.02, 0, 0)), Y = eje(borde(0, .02, 0), borde(0, -.02, 0)), fondo = V3(...m).addScaledVector(n, -hondo);
  const f = (u, v) => { const a = u * TAU, A = borde(cos(a) * (r - .005), sin(a) * (r - .005), .031), B = fondo.clone().addScaledVector(X, cos(a) * (r - .003)).addScaledVector(Y, sin(a) * (r - .003)); return A.map((c, i) => mezcla(c, B.getComponent(i), v)); };
  const g = K.superficie(f, 40, 4), P = g.attributes.position, Q = g.attributes.normal, c = fondo.clone().sub(V3(P.getX(0), P.getY(0), P.getZ(0))); return c.x * Q.getX(0) + c.y * Q.getY(0) + c.z * Q.getZ(0) > 0 ? g : K.superficie(f, 40, 4, { gira: true });
}
function ojos(S, O) {
  for (const s of SALAS) for (const o of s.ojos) {
    const F = dentroF(s), C = cascoF(s), p = F(o.fi, o.patio ? vPatio(s, o.y) : vFuera(s, o.y)).p, q = C(o.fi, o.patio ? s.fuera.v(o.y) : 1 - s.fuera.v(o.y)).p, d = V3(...q).sub(V3(...p)), h = d.length(), m = p.map((x, i) => (x + q[i]) / 2), N = d.clone().normalize().toArray(), z = { zona: s.id };
    O.pon(aroOjo(o.r, h / 2 + .045), mat.metal('#a9b4c0'), K.orienta(m, N), z); { const v = y => o.patio ? vPatio(s, y) : vFuera(s, y), lado = o.patio ? 'patio' : 'fuera', R = o.patio ? RM - W : RM + W, D = g => drapea(g, F, v, o.fi, o.y, lado, R); O.pon(D(K.une([brida(o.r), lugar(0, 0, .022, PI / 2)])), mat.laton('#c9a067'), null, z); O.pon(forroOjo(o.r, (x, y, k) => { const f = F(o.fi + (o.patio ? -1 : 1) * x / R, v(o.y + y)); return f.p.map((c, i) => c + f.n[i] * k); }, m, N, h / 2 - .03), mat.metal('#a9b4c0'), null, z); O.pon(D(K.une(...Array.from({ length: 8 }, (_, i) => [bulon, lugar(sin(i * PI / 4) * (o.r + .058), cos(i * PI / 4) * (o.r + .058), .05, PI / 2)]))), mat.laton('#a9824e'), null, z); } for (const [c, k] of [[q, 1]]) { const M = K.orienta(c.map((x, i) => x + N[i] * k * .032), N.map(x => x * k)); O.pon(brida(o.r), mat.laton('#c9a067'), M, z); for (let i = 0; i < 8; i++) O.pon(bulon, mat.laton('#a9824e'), por(M, lugar(sin(i * PI / 4) * (o.r + .058), .026, cos(i * PI / 4) * (o.r + .058))), z); }
    S.cristal(K.disco(o.r + .01, 28), { color: '#cfeeff', opacidad: .05, en: K.orienta(m, N), zona: s.id, choca: true }); o.centro = m; o.n = N;
  }
}
/** El mirador de proa: cuatro cristales que siguen la curva. */
function mirador(S, O) {
  const s = S5.proa, F = dentroF(s), C = cascoF(s), a = VENTANA.a, z = { zona: 'proa' }, marco = mat.laton('#b98a4a'), medio = (fi, y) => { const i = F(fi, vFuera(s, y)).p, f = C(fi, 1 - s.fuera.v(y + (y > 1.6 ? .08 : -.02))).p; return [V3(...i.map((x, k) => (x + f[k]) / 2)), Math.hypot(...i.map((x, k) => x - f[k]))]; };
  a.forEach((fi, i) => { const pts = []; let h = 0; for (let k = 0; k <= 8; k++) { const [p, q] = medio(fi, mezcla(VENTANA.y0 - .05, VENTANA.y1 + .05, k / 8)); pts.push(p); h = max(h, q); } O.pon(K.barrido(pts, K.rect(h + .05, i % 4 ? .045 : .08, .012), { arriba: A(fi + PI / 2, 1, 0).map((x, k) => k === 2 ? x - CZ : x) }), marco, null, z); });
  for (const y of [VENTANA.y0 - .02, VENTANA.y1 + .03]) { const pts = []; let h = 0; for (let i = 0; i <= 18; i++) { const [p, q] = medio(mezcla(a[0], a[4], i / 18), y); pts.push(p); h = max(h, q); } O.pon(K.barrido(pts, K.rect(h + .06, .07, .016), { arriba: [0, 1, 0] }), marco, null, z); }
  S.cristal(K.superficie((u, v) => medio(mezcla(a[0], a[4], u), mezcla(VENTANA.y0, VENTANA.y1, v))[0].toArray(), 16, 4), { color: '#cfeeff', opacidad: .05, zona: 'proa', choca: true });
}
/** El fuelle que va de la escotilla de proa a la boca del agujero. */
function boca(S, O) {
  const { fi, y, r } = BOCA, z = { zona: 'fuelle', fino: .5 }, eje = q => por(en(fi, q, y), lugar(0, 0, 0, PI / 2)); // eje Y de la pieza = hacia fuera
  O.pon(K.torno([[r + .06, -.02], [r + .06, .52], [r, .52], [r, -.02], [r + .06, -.02]], 40), mat.metal('#8795a5'), eje(5.98), { zona: 'proa', choca: true, fino: .3 }); O.pon(K.torno([[r + .02, 0], [r + .34, 0], [r + .34, .05], [r + .28, .09], [r + .02, .09], [r + .02, 0]], 44), mat.metal('#a9b4c0'), eje(6.46), z);
  const n = 9, p = []; for (let i = 0; i <= n * 2; i++) p.push([r + (i % 2 ? .2 : .03), i * 2.75 / (n * 2)]); O.pon(K.torno([...p.map(([a, b]) => [a + .025, b]), ...p.slice().reverse(), [p[0][0] + .025, p[0][1]]], 34, { arista: 20 }), mat.tela('#d98a3a'), eje(6.47), z);
  for (let i = 0; i <= 3; i++) O.pon(K.rosquilla(r + .16, .03, 34, 7), mat.metal('#a9b4c0'), eje(6.47 + i * 2.75 / 3), z); O.pon(K.torno([[r + .0, 0], [r + .3, 0], [r + .3, .1], [r + .22, .16], [r + .04, .16], [r + .0, .1], [r + .0, 0]], 40), mat.laton('#c9a067'), eje(9.2), z);
  // pasarela: por dentro del fuelle se anda sobre tablas, una metida en cada pliegue. Más anchas o a otro paso, la lona les asoma por encima y las deja a mordiscos. Se pisa sobre una plancha lisa, para no notar los huecos
  for (let i = 0; i < n; i++) O.pon(K.caja(.92, .03, .18, .006), mat.madera(['#a87f5e', '#b68c66', '#94694e'][i % 3]), por(en(fi, 6.47 + (i + .5) * 2.75 / n, 1.27)), z); S.choque(K.superficie((u, v) => [mezcla(.66, -.66, u), 0, mezcla(-1.65, 1.65, v)], 1, 3), { en: en(fi, 7.75, 1.283) });
  S.choque(K.superficie((u, v) => { const a = mezcla(-.72 * PI, .72 * PI, u); return [(r + .03) * sin(a), (r + .03) * cos(a), mezcla(-.6, 3.0, v)]; }, 22, 4), { en: por(en(fi, 6.47, y)) });
}

/* --------------------------------------------------------- por dentro */
export function salas(S, azar) {
  const O = obra(S, { choca: false, fino: .8 }), T = TONOS;
  const listo = (F, u0, u1, v0, v1, zona, m, op = {}) => O.pon(K.panel(F, { u0, u1, v0, v1, nu: 4, nv: 3, grosor: .022, ...op }), m, null, { zona });
  const fondo = (F, u0, u1, v0, v1, nu, nv, zona) => { const g = K.superficie((s, t) => { const q = F(mezcla(u0, u1, s), mezcla(v0, v1, t)); return [0, 1, 2].map(k => q.p[k] - q.n[k] * .012); }, nu, nv), p = F(mezcla(u0, u1, .5), mezcla(v0, v1, .5)), n = g.attributes.normal, m = (nu + 1) * (nv >> 1) + (nu >> 1); if (n.getX(m) * p.n[0] + n.getY(m) * p.n[1] + n.getZ(m) * p.n[2] < 0) for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; O.pon(K.derecha(g), mat.mate('#3b4a63'), null, { zona, choca: true }); };
  const costilla = (F, fi, v0, v1, zona, m, ancho = .06, hondo = .05) => { const pts = []; for (let i = 0; i <= 18; i++) pts.push(V3(...F(fi, mezcla(v0, v1, i / 18)).p)); O.pon(K.barrido(pts, K.rect(hondo * 2, ancho, .01), { arriba: A(fi + PI / 2, 1, 0).map((x, k) => k === 2 ? x - CZ : x), tapas: false }), m, null, { zona }); };
  const junquillo = (F, u0, u1, v, zona, m, w = .036) => { const n = max(4, Math.round((u1 - u0) * 9)), p = []; for (let i = 0; i <= n; i++) p.push(V3(...F(mezcla(u0, u1, i / n), v).p)); const N = F((u0 + u1) / 2, v).n; O.pon(K.barrido(p, K.rect(.034, w, .008), { arriba: abs(N[1]) > .75 ? A((u0 + u1) / 2, 1, 0).map((x, k) => k === 2 ? x - CZ : x) : [0, 1, 0] }), m, null, { zona }); };
  // de qué va forrada cada sala: zócalo, pared y techo
  const ropa = {
    recibidor: { zoc: () => mat.chapa(uno(T.sol)), par: () => mat.madera(uno(T.papel), { grano: 2.4 }), tec: () => mat.liso(uno(T.mar)), jun: mat.laton('#b98a4a') },
    mapas: { zoc: () => mat.madera(uno(['#6b4a3a', '#7a5644', '#5f4335']), { grano: 1.8 }), par: () => mat.espuma?.('#b98d5f') || { tipo: 'tierra', color: uno(['#b98d5f', '#c29768', '#b08556', '#bb9063']), rugosidad: .95, grano: 3 }, tec: () => mat.liso(uno(T.noche)), jun: mat.laton('#c9a067') },
    cambusa: { zoc: () => mat.madera(uno(T.mar), { grano: 1.8 }), par: () => mat.madera(uno([...T.teja, '#d99a7a']), { grano: 1.8 }), tec: () => mat.tela(uno(['#cbb48a', '#c2a97f', '#d2bd95', '#bfa88a'])), jun: mat.madera('#6b4a3a') },
    taller: { zoc: () => mat.metal(uno(['#5a6b7d', '#66788a', '#4d5d70']), { metal: .5, rugosidad: .5 }), par: () => mat.chapa(uno(['#8a9a6a', '#7c8d60', '#97a578', '#a3a06a'])), tec: () => mat.metal(uno(['#7f8ea0', '#8b9aac', '#73839a']), { metal: .4, rugosidad: .5 }), jun: mat.metal('#4a5668') },
    proa: { zoc: () => mat.chapa(uno(T.noche)), par: () => mat.chapa(uno([...T.noche, '#3f8f94', '#8d6fd6'])), tec: () => mat.liso(uno(T.noche)), jun: mat.laton('#c9a067') },
  }, uno = l => tono(l[azar() * l.length | 0], (azar() - .5) * .12);
  for (const s of SALAS) {
    const F = dentroF(s), q = ropa[s.id], z = s.id, { u0, u1 } = s, y1 = .82, y2 = s.id === 'recibidor' ? 2.2 : 1.98, ojoP = s.ojos.find(o => o.patio), ojoF = s.ojos.find(o => !o.patio);
    // el patio
    { const c = [u0, ojoP.fi - .16, ojoP.fi + .16, u1], v0 = vPatio(s, 0), va = vPatio(s, y1), vb = vPatio(s, y2); fondo(F, c[0], c[1] + .013, 0, vb, 3, 8, z); fondo(F, c[2] - .013, c[3], 0, vb, 3, 8, z); fondo(F, c[1], c[2], 0, vPatio(s, y1 + .04), 2, 4, z); for (let i = 0; i < 3; i++) { const m = i === 1 ? 1 : 2; for (let k = 0; k < m; k++) { const a = mezcla(c[i], c[i + 1], k / m), b = mezcla(c[i], c[i + 1], (k + 1) / m); const v1 = vPatio(s, y1 - .012), v2 = vPatio(s, y1 + .012); listo(F, a, b, vPatio(s, .01), v1, z, q.zoc()); if (i === 1) listo(F, a, b, v2, vb, z, q.par(), { hueco: { r: ojoP.r + .02, n: 32, t: (vPatio(s, ojoP.y) - v2) / (vb - v2) }, nu: 3 }); else listo(F, a, b, v2, vb, z, q.par(), { nv: 6 }); } } for (const y of [.03, y1, y2 + .02]) junquillo(F, u0, u1, vPatio(s, y), z, q.jun); }
    // hacia fuera: columnas, con lo que cada sala lleve abierto
    const cols = s.id === 'recibidor' ? [u0, G(-6.4), G(6.4), G(22), u1] : s.id === 'proa' ? [u0, VENTANA.a[0], VENTANA.a[4], G(305.4), G(326.6), u1] : ojoF ? [u0, ojoF.fi - G(17), ojoF.fi - G(6), ojoF.fi + G(6), ojoF.fi + G(17), u1] : Array.from({ length: 6 }, (_, i) => mezcla(u0, u1, i / 5));
    for (let i = 0; i < cols.length - 1; i++) { const [a, b] = [cols[i], cols[i + 1]], V = y => vFuera(s, y), hoja = (y0, y3, m, op) => listo(F, a, b, V(y3), V(y0), z, m, op), nu = Math.ceil((b - a) * (RM + W) / .34);
      if (z === 'recibidor' && i === 1) { fondo(F, a, b, V(s.H - .3), V(2.16), 3, 4, z); hoja(2.2, 2.3, q.tec(), { nu }); continue; }   // solo hasta donde empieza el techo: más arriba eran dos forros en el mismo sitio, y uno asomaba por el otro
      if (z === 'proa' && i === 1) { fondo(F, a, b, V(VENTANA.y0 - .05), 1, 10, 3, z); fondo(F, a, b, V(2.34), V(VENTANA.y1 + .05), 10, 2, z); for (let k = 0; k < 4; k++) listo(F, VENTANA.a[k], VENTANA.a[k + 1], V(VENTANA.y0 - .07), V(.02), z, q.zoc()); continue; }
      if (z === 'proa' && i === 3) { mamparo(O, s); fondo(F, a, b, V(2.62), V(2.2), 4, 2, z); continue; }
      if (ojoF && i === 2) { O.pon(K.panel(F, { u0: a, u1: b, v0: V(y2), v1: 1, nu: 3, nv: 6, grosor: -.012, junta: 0, bisel: .001, hueco: { r: ojoF.r + .04, n: 28, t: (V(ojoF.y) - V(y2)) / (1 - V(y2)) } }), mat.mate('#3b4a63'), null, { zona: z, choca: true }); } else fondo(F, a, b, V(y2), 1, nu, 8, z); hoja(.01, y1 - .012, q.zoc(), { nu }); if (ojoF && i === 2) hoja(y1 + .012, y2, q.par(), { hueco: { r: ojoF.r + .02, n: 34, t: (V(ojoF.y) - V(y2)) / (V(y1 + .012) - V(y2)) }, nu: 3 }); else hoja(y1 + .012, y2, q.par(), { nu, nv: 7 });
    }
    const tramos = z === 'recibidor' ? [[u0, G(-6.4)], [G(6.4), u1]] : z === 'proa' ? [[u0, G(305.4)], [G(326.6), u1]] : [[u0, u1]]; for (const [a, b] of tramos) for (const y of [.03, y1, y2 + .02]) if (!(z === 'proa' && a === u0 && y > 1)) junquillo(F, a, b, vFuera(s, y), z, q.jun);
    // detrás de la junta entre pared y techo: los dos fondos acababan a la misma altura y, con distintos paños, quedaba una rendija por la que se veía el espacio
    { const k = Math.ceil((u1 - u0) * RM / .3), L = (p, a, b) => fondo(F, a, b, min(p(s, y2 - .1), p(s, y2 + .1)), max(p(s, y2 - .1), p(s, y2 + .1)), Math.ceil(k * (b - a) / (u1 - u0)), 1, z); L(vPatio, u0, u1); for (const [a, b] of tramos) if (!(z === 'proa' && a === u0)) L(vFuera, a, b); }
    // techo: gajos entre meridianos
    const n = Math.round((u1 - u0) * RM / 1.05), va = vPatio(s, y2 + .05), vb = vFuera(s, y2 + .05); fondo(F, u0, u1, va - .01, vb + .01, n * 3, 10, z); for (let i = 0; i < n; i++) for (const [p, r] of [[va, .497], [.503, vb]]) listo(F, mezcla(u0, u1, i / n), mezcla(u0, u1, (i + 1) / n), p, r, z, q.tec(), { nv: 5, nu: 3, junta: .003 });
    for (let i = 1; i < n; i++) costilla(F, mezcla(u0, u1, i / n), va, vb, z, z === 'cambusa' ? mat.madera('#6b4a3a') : q.jun, .035, .028); junquillo(F, u0, u1, .5, z, q.jun, .05);
    suelo(O, s, azar);
  }
  ojos(S, O); tabiques(S, O, azar);
}
/** El mamparo de la escotilla: una chapa plana metida en la pared curva, con su marco. */
function mamparo(O, s) {
  const M = por(en(BOCA.fi, 5.98, s.y, PI), lugar(0, 0, 0)), z = { zona: 'proa' }, w = 1.13, h = 2.36, c = [[w, 0], [w, h - .3], [w - .3, h], [-w + .3, h], [-w, h - .3], [-w, 0]], aro = K.arco(BOCA.r * 2, 2, BOCA.r, 30, .0), hueco = []; for (let i = 0; i < 40; i++) { const a = TAU * i / 40; hueco.push([(BOCA.r + .03) * cos(a), max(.0, BOCA.y - s.y + (BOCA.r + .03) * sin(a))]); } void aro;   // algo mayor que el aro: en el mismo sitio, su canto verde asomaba a trozos
  O.pon(K.chapa(c, .05, { huecos: [hueco.map(([x, y]) => [x, max(.002, y)])], b: .01 }), mat.chapa('#5aa9a6'), M, { ...z, choca: true, fino: .35 }); O.pon(K.barrido([...c, c[0]].slice(0, 6).map(([x, y]) => [x, y, -.14]), K.rect(.07, .4, .014), { arriba: [0, 0, 1], tapas: false }), mat.laton('#b98a4a'), M, z);
  O.pon(K.torno([[.99, -.02], [1.14, -.02], [1.14, .05], [1.1, .075], [1.01, .075], [.99, .05], [.99, -.02]], 40), mat.metal('#a9b4c0'), por(M, lugar(0, BOCA.y - s.y, .03, PI / 2)), z); for (let i = 0; i < 12; i++) { const a = TAU * i / 12 + .13; O.pon(bulon, mat.laton('#a9824e'), por(M, lugar(1.07 * cos(a), BOCA.y - s.y + 1.07 * sin(a), .105, PI / 2)), z); }
}
function suelo(O, s, azar) {
  const F = (fi, q) => ({ p: A(fi, mezcla(RM - W - .02, RM + W + .04, q), s.y), n: [0, 1, 0] }), n = 13, z = s.id, paleta = { recibidor: ['#8d6a4c', '#99755a', '#836046'], mapas: ['#7a5644', '#86604c', '#6f4d3d'], cambusa: ['#c49a72', '#b98f68', '#cfa67e'], taller: ['#8b8378', '#7f786e', '#979084'], proa: ['#5f6f8f', '#566684', '#6a7a9a'] }[z], ancho = 2 * W + .06;
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, r = mezcla(RM - W, RM + W, (a + b) / 2); if (i === 6) continue; let u = s.u0 - .06; const fin = s.u1 + .06; while (u < fin - .02) { let w = (.9 + azar() * 1.5) / r, v = min(fin, u + w); if (fin - v < .25 / r) v = fin; O.pon(K.panel(F, { u0: u, u1: v, v0: a, v1: b, nu: max(1, Math.round((v - u) * r / .5)), nv: 1, grosor: .001, junta: .002, bisel: .004 }), z === 'taller' || z === 'proa' ? mat.madera(tono(paleta[azar() * 3 | 0], (azar() - .5) * .1), { grano: 1.6 }) : mat.madera(tono(paleta[azar() * 3 | 0], (azar() - .5) * .1)), null, { zona: z, fino: .7 }); u = v; } }
  // en medio, la ruta: una tira clara con rayas de latón, como en los mapas
  const m = 6 / n, k = 7 / n; O.pon(K.panel(F, { u0: s.u0 - .06, u1: s.u1 + .06, v0: m, v1: k, nu: Math.round((s.u1 - s.u0) * 9), nv: 1, grosor: .001, junta: .002, bisel: .004 }), mat.madera({ recibidor: '#d8c19a', mapas: '#c9ae84', cambusa: '#efe0c4', taller: '#c2b9a8', proa: '#93a4c4' }[z]), null, { zona: z, fino: .7 }); const c = (m + k) / 2, L = .34 / RM; for (let u = s.u0 + .03; u < s.u1 - L * .6; u += L * 1.9) O.pon(K.panel(F, { u0: u, u1: min(u + L, s.u1), v0: c - .009, v1: c + .009, nu: 2, nv: 1, grosor: .0035, junta: 0, bisel: .002 }), mat.laton(), null, { zona: z }); void ancho;
  { const g = K.superficie((p, q) => A(mezcla(s.u0 - .06, s.u1 + .06, p), mezcla(RM - W - .02, RM + W + .04, q), s.y - .012), Math.round((s.b - s.a) * 8), 5), a = g.attributes.normal; if (a.getY(0) < 0) for (let i = 0; i < a.array.length; i++) a.array[i] *= -1; O.pon(K.derecha(g), mat.mate('#1d1a24'), null, { zona: z, fino: 1.6, sombra: false }); }
  O.choque(K.superficie((p, q) => A(mezcla(s.u0 - DEL, s.u1 + DEL, p), mezcla(RM - W - .1, RM + W + .1, q), s.y), Math.round((s.b - s.a) / .1), 1));
}
export const PASO = { ancho: 1.06, alto: 2.12, curva: .33 };
/** El marco de un arco, abierto en abanico como los dos tabiques que une: recto, por el lado de fuera quedaba detrás de las tablas. x, hacia fuera; z, a lo largo del pasillo. */
const abanico = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) / .3 * ((RM + p.getX(i)) * Math.tan(DEL) + .05)); return g; };
function tabiques(S, O, azar) {
  const pared = (s, M, puerta, tintes, zona, arco = K.holgado(puerta)) => { for (const g of K.tablas(s.sec, arco ? [arco] : [], { paso: .22 })) { g.computeBoundingBox(); const h = g.boundingBox.max.y - g.boundingBox.min.y; O.pon(g, mat.madera(tono(tintes[azar() * tintes.length | 0], (azar() - .5) * .08), { grano: 2.2 }), M, { zona, fino: h < .7 ? .13 : .4 }); } O.pon(K.tabique(s.sec, arco ? [arco] : [], { nx: 10, ny: 3 }), mat.mate('#3b4a63'), M, { zona, choca: true }); };
  const tinte = { recibidor: TONOS.papel, mapas: ['#8b6a4f', '#7d5d45', '#97755a'], cambusa: ['#e8d8bd', '#dfcba9', '#efe3cd'], taller: ['#b7b09f', '#a9a292', '#c4bdac'], proa: ['#3a4f86', '#324673', '#435a95'] };
  for (let k = 0; k < 4; k++) {
    const s = SALAS[k], q = SALAS[k + 1], sube = q.y - s.y, a0 = { x: 0, ...PASO, alto: PASO.alto + sube }, a1 = { x: 0, ...PASO };
    pared(s, en(s.u1, RM, s.y, PI / 2), a0, tinte[s.id], s.id); pared(q, en(q.u0, RM, q.y, -PI / 2), a1, tinte[q.id], q.id);
    O.pon(abanico(K.barrido(K.arco(PASO.ancho + .1, PASO.alto + sube + .05, PASO.curva + .05, 16).map(([x, y]) => [x, y, 0]), K.rect(.1, .6, .022, 2), { arriba: [0, 0, 1], tapas: false })), mat.madera(['#c9743a', '#24566b', '#c49a4a', '#4a5668'][k], { grano: 1.6 }), en(s.b, RM, s.y, -PI / 2), { zona: s.id, choca: true });
    // el arco sube más que el techo de la sala de abajo: una tabla con la forma de ese techo cierra lo que quedaba por encima, por donde se veía el casco
    { const l = []; for (let i = 0; i <= 12; i++) { const x = mezcla(-.6, .6, i / 12); l.push([x, s.sec.alto(x) - .006]); } if (PASO.alto + sube > s.sec.alto(.3)) O.pon(K.chapa([...l, [.6, PASO.alto + sube + .12], [-.6, PASO.alto + sube + .12]], .016, { b: .002 }), mat.madera(['#c9743a', '#24566b', '#c49a4a', '#4a5668'][k], { grano: 1.6 }), por(en(s.u1, RM, s.y, PI / 2), lugar(0, 0, -.03)), { zona: s.id }); }
    // dos peldaños: el segundo ya es el suelo de la sala siguiente
    O.pon(K.caja(PASO.ancho + .02, PELDA, .34, .012, { apoyada: true }), mat.madera('#a87f5e'), por(en(s.b, RM, s.y, -PI / 2), lugar(0, 0, -.13)), { zona: s.id, choca: true }); O.pon(K.caja(PASO.ancho + .02, PELDA * 2, .34, .012, { apoyada: true }), mat.madera('#94694e'), por(en(s.b, RM, s.y, -PI / 2), lugar(0, 0, .14)), { zona: s.id, choca: true });
    for (const [d, y] of [[-.302, PELDA], [-.032, PELDA * 2]]) O.pon(K.caja(PASO.ancho - .02, .012, .03, .003), mat.laton(), por(en(s.b, RM, s.y, -PI / 2), lugar(0, y, d)), { zona: s.id });
  }
  // el último tabique: a un lado la proa y al otro, 1,28 m más abajo, la puerta de la calle
  const r = S5.recibidor, p = S5.proa; pared(r, en(r.u0, RM, 0, -PI / 2), { x: 0, ancho: 1.0, alto: 1.28 + 1.96, curva: .3 }, tinte.recibidor, 'recibidor'); tapon(O); pared(p, en(p.u1, RM, p.y, PI / 2), { x: 0, ancho: 1.0, alto: 1.96, curva: .3 }, tinte.proa, 'proa');
  O.pon(abanico(K.barrido(K.arco(1.1, 2.01, .35, 16).map(([x, y]) => [x, y, 0]), K.rect(.1, .6, .022, 2), { arriba: [0, 0, 1], tapas: false })), mat.madera('#8d6fd6', { grano: 1.6 }), en(p.b, RM, p.y, -PI / 2), { zona: 'recibidor', choca: true }); O.pon(K.caja(1.12, .06, .62, .012), mat.madera('#6b4a3a'), en(p.b, RM, p.y - .032, -PI / 2), { zona: 'recibidor', choca: true });
}
/** Lo que hay debajo de la puerta alta del recibidor: tablas hasta el suelo, para que se vea que ahí no hay escalera. */
function tapon(O) { const n = 5; for (let i = 0; i < n; i++) { const w = 1.0 / n; O.pon(K.caja(w - .004, 1.24, .02, .005, { apoyada: true }), mat.madera(TONOS.papel[i % 4], { grano: 2.4 }), por(en(S5.recibidor.u0, RM, 0, -PI / 2), lugar(-.5 + w * (i + .5), 0, -.004)), { zona: 'recibidor', choca: true, fino: .3 }); } }
