// faro.js · La torre de los Fareros, por fuera y por dentro. La misma para Telmo (apagada) y para Lumen (girando): cambian la luz y lo que hay dentro.
// Canon (lore/04): planta redonda, 18 m de alto, 2,6 m de radio abajo y 1,6 arriba, siete costillas, tres anillos, linterna de 2,4 m, cúpula en punta y tres puertas: 0,6, 2,3 y 9 m.
// El centro de la torre es el origen; la puerta mediana mira a +Z. Ángulos desde +Z hacia +X.
import * as THREE from 'three';
import { plancha, arco, rectangulo, torno, tubo, caracol, angulosCaracol, cajaRedonda, junta, deListas } from '../motor/formas.js';

const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), pol = (a, r, y) => V(Math.sin(a) * r, y, Math.cos(a) * r), caja = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const TORRE = { fuste: 13.6, sala: 2.4, r0: 2.6, r1: 1.6, muro: 0.3, linterna: 1.95, galeria: 2.95, pozo: 0.42, ancho: 0.92, pasos: 72, puertas: { gato: -0.8976, mia: 0, alta: 2.6928 } };
const H = TORRE.fuste; export const RE = y => { const t = Math.min(1, Math.max(0, y / H)); return TORRE.r1 + (TORRE.r0 - TORRE.r1) * Math.pow(1 - t, 1.25); }, RI = y => RE(y) - TORRE.muro, R0 = y => Math.max(TORRE.pozo + 0.02, RI(y) - TORRE.ancho);
const NODE = s => s;

/** Levanta la torre con S. op: { franjas (color o null), puertaCerrada, musgo } → sitios y piezas con nombre. */
export function levantarFaro(S, op = {}) {
  const T = TORRE, alto = H / T.pasos, ang = angulosCaracol({ pasos: T.pasos, alto, huella: 0.27, a0: 0.62, r0: R0, r1: RI }), fin = ang[T.pasos], F = { ang, alto, fin }, P = T.puertas, Z = z => ({ zona: z });
  const metal = 'metal-farero', eter = { base: 'eter', grupo: 'eter', brillo: 1.5 };
  // los peldaños que cruzan la puerta de nueve metros, y los que llevan una bombilla en la pared (donde hay barandilla, un peldaño más allá)
  F.cruce = Array.from({ length: T.pasos }, (_, i) => i).filter(i => Math.abs(((ang[i] % TAU) + TAU) % TAU - P.alta) < 0.34 && i * alto < 9);
  F.focos = Array.from({ length: 12 }, (_, i) => { const j = 3 + i * 6 + (F.cruce.includes(3 + i * 6) ? 1 : 0), y = (j + 1) * alto + 0.62; return { j, y, a: (ang[j] + ang[j + 1]) / 2, w: RI(y) }; });
  // la malla se hace menuda alrededor de cada bombilla: con caras grandes, su luz en la pared salía a cuadros
  const juntoAFoco = (lejos, cerca) => { const q = F.focos.map(f => pol(f.a, f.w, f.y)); return (x, y, z) => { let d = 9; for (const p of q) if (Math.abs(p.y - y) < d) d = Math.min(d, Math.hypot(p.x - x, p.y - y, p.z - z)); return d < 0.25 ? cerca : Math.min(lejos, cerca + (d - 0.25) * 0.4); }; };

  // ——— el muro ———  en dos planchas: la que tiene las puertas y la de arriba, lisa
  const seg = 1 / T.r0, PU = [[P.mia, 0.33, 2.8, arco(P.mia * T.r0, 0.0001, 1.2, 2.3)], [P.gato, 0.17, 0.95, arco(P.gato * T.r0, 0.0001, 0.46, 0.6)], [P.alta, 0.32, 9.6, arco(P.alta * T.r0, 0.0001, 1.5, 9)]], NIV = [0, 3.62, 7.22, 9.6, 10.82, H], blanco = [], color = [];
  // con las puertas va una plancha recortada; lo demás es de torno, que gasta la sexta parte. Las rayas cambian justo debajo de cada anillo
  const lienzo = (a0, a1, y0, y1, n) => { if (y1 - y0 < 0.01) return; const k = Math.max(1, Math.ceil((y1 - y0) / 0.5)), ys = Array.from({ length: k + 1 }, (_, i) => y0 + (y1 - y0) * i / k), g = [torno(ys.map(y => [RE(y), y]), n, { a0, a1 }), torno(ys.slice().reverse().map(y => [RI(y), y]), n, { a0, a1 })], raya = NIV.findIndex((v, i) => y0 >= v - 1e-3 && y0 < NIV[i + 1] - 1e-3); (op.franjas && raya % 2 ? color : blanco).push([g[0], null]); blanco.push([g[1], null]); }, tramo = (a0, a1, y0, n) => { for (let i = 0; i < NIV.length - 1; i++) if (NIV[i + 1] > y0 + 0.01) lienzo(a0, a1, Math.max(NIV[i], y0), NIV[i + 1], n); }, orden = PU.slice().sort((a, b) => a[0] - b[0]);
  orden.forEach(([c, w, alt, hueco], i) => {
    let f = rectangulo((c - w) * T.r0, 0, (c + w) * T.r0, alt); if (alt < 9) f.holes.push(hueco);
    else {   // la de nueve metros: dos jambas rectas y, arriba, la plancha del arco
      const y1 = 8.2, h = 0.75 / T.r0, x = c * T.r0, n = 17; for (const d of [-1, 1]) { lienzo(d < 0 ? c - w : c + h, d < 0 ? c - h : c + w, 0, y1, 1); const l = [], I = []; for (let k = 0; k <= n; k++) { const y = y1 * k / n; for (const r of [RE(y), RI(y)]) { const p = pol(c + d * h, r, y); l.push(p.x, y, p.z); } if (k) { const o = k * 2 - 2; d < 0 ? I.push(o, o + 1, o + 3, o, o + 3, o + 2) : I.push(o, o + 3, o + 1, o, o + 2, o + 3); } } blanco.push([deListas(l, null, I), null]); }
      f = new THREE.Shape(); f.moveTo(x - w * T.r0, y1); f.lineTo(x - 0.75, y1); f.lineTo(x - 0.75, 8.25); f.absarc(x, 8.25, 0.75, Math.PI, 0, true); f.lineTo(x + 0.75, y1); f.lineTo(x + w * T.r0, y1); f.lineTo(x + w * T.r0, alt); f.lineTo(x - w * T.r0, alt); f.closePath();
    }
    const deHueco = p => Math.abs(p.x - c * T.r0) < (alt < 9 ? w * T.r0 - 1e-3 : 0.7501) && p.y < alt - 1e-3 && p.y > (alt < 9 ? 1e-5 : 0); blanco.push([plancha(f, { fino: 0.42, lados: 10, cantos: (p, q) => deHueco(p) && deHueco(q), curva: (x, y, z, v) => { const r = RE(y) - z * T.muro, a = x * seg; return v.set(Math.sin(a) * r, y, Math.cos(a) * r); } }), null]); tramo(c - w, c + w, alt, Math.max(1, Math.ceil(2 * w * T.r0 / 0.42 - 1e-4)));
    const [d, e] = orden[i + 1] || [orden[0][0] + TAU, orden[0][1]]; tramo(c + w - 0.006, d - e + 0.006, 0, Math.ceil((d - e - c - w) / 0.115)); });
  S.pieza(junta(blanco), 'piedra-farera', { fino: juntoAFoco(0.45, 0.11), ...Z('torre') }); if (color.length) S.pieza(junta(color), { base: 'piedra-farera', color: op.franjas }, { fino: 0.6, ...Z('fuera') });
  // zócalo, tres anillos y siete costillas con su línea de éter
  const bandas = (y, h, s, a0, a1) => torno([[RE(y) - 0.02, y], [RE(y) + s, y + 0.03], [RE(y + h) + s, y + h - 0.03], [RE(y + h) - 0.02, y + h]], 56, { a0, a1, tapas: true }), hueco = 0.31;
  for (const [a0, a1] of [[P.mia + 0.27, P.alta - 0.33], [P.alta + 0.33, TAU + P.gato - 0.13], [TAU + P.gato + 0.13, TAU + P.mia - 0.27]]) S.pieza(bandas(-0.4, 0.75, 0.12, a0, a1), metal, Z('fuera'));
  for (const y of [3.5, 7.1]) S.pieza(bandas(y, 0.26, 0.09, P.alta + hueco, TAU + P.alta - hueco), metal, Z('fuera')); S.pieza(bandas(10.7, 0.26, 0.09, 0, TAU), metal, Z('fuera'));
  F.costillas = Array.from({ length: 7 }, (_, i) => (i + 0.5) * TAU / 7); for (const a of F.costillas) { const ps = Array.from({ length: 12 }, (_, k) => { const y = -0.3 + k * (H + 0.1) / 11; return pol(a, RE(y) + 0.05, y); }); S.pieza(tubo(ps, 0.085, { trozos: 30, lados: 7 }), metal, { fino: 1, ...Z('fuera') }); const e = ps.map((p, k) => pol(a, RE(p.y) + 0.128, p.y)); S.pieza(tubo(e, 0.014, { trozos: 24, lados: 4 }), eter, { choca: false, sombra: false, fino: 2, ...Z('fuera') }); }
  // marcos de las tres puertas
  const marco = (a, ancho, alt, r = 0.05) => { const ps = [], w = ancho / 2, n = 12, q = (x, y) => { const e = RE(y) + 0.015, t = a + x / T.r0; return pol(t, e, y); }; ps.push(q(-w, 0.02), q(-w, (alt - w) * 0.5)); for (let i = 0; i <= n; i++) { const t = Math.PI - Math.PI * i / n; ps.push(q(Math.cos(t) * w, alt - w + Math.sin(t) * w)); } ps.push(q(w, (alt - w) * 0.5), q(w, 0.02)); return tubo(ps, r, { trozos: 40, lados: 8, tension: 0.1 }); };
  S.pieza(marco(P.mia, 1.2, 2.3), metal, { fino: 1, ...Z('fuera') }); S.pieza(marco(P.gato, 0.46, 0.6, 0.035), metal, { fino: 1, ...Z('fuera') }); S.pieza(marco(P.alta, 1.5, 9, 0.07), metal, { fino: 1, ...Z('fuera') });

  // ——— por dentro ———  suelo, escalera, pasamanos y el tubo por el que sube el éter
  S.pieza(torno([[0, -0.3], [T.r0 + 0.02, -0.3], [T.r0 + 0.02, 0], [0, 0]], 56), 'piedra-farera', { fino: 0.5, ...Z('torre') });
  S.pieza(caracol({ pasos: T.pasos, alto, angulos: ang, r0: R0, r1: y => RI(y) + 0.06, trozos: 3 }), 'piedra-farera', { fino: juntoAFoco(0.5, 0.35), ...Z('torre') });
  // el pasamanos sigue la escalera y, en los seis últimos peldaños, se tumba y muere en el pie de la lámpara: si siguiera subiendo, lo atravesaría
  const bajo = i => R0(i * alto) + 0.05, FINAL = [[0, bajo(66)], [0.173, bajo(67)], [0.318, bajo(68)], [0.423, bajo(69)], [0.488, 0.472], [0.523, 0.375], [0.54, 0.225]], enMano = i => { const k = Math.max(0, i - 66), j = Math.min(5, Math.floor(k)), f = k - j, a = ang[Math.min(T.pasos - 1, Math.floor(i))], b = ang[Math.min(T.pasos, Math.floor(i) + 1)], t = i >= T.pasos ? 1 : i % 1, y = Math.min(i, 66) * alto + 0.98 + FINAL[j][0] + (FINAL[j + 1][0] - FINAL[j][0]) * f; return pol(a + (b - a) * t, k ? FINAL[j][1] + (FINAL[j + 1][1] - FINAL[j][1]) * f : bajo(i), y); };
  const manos = []; for (let i = 0; i <= T.pasos; i += i < 66 ? 3 : 1) manos.push(enMano(i)); S.pieza(tubo(manos, 0.03, { trozos: 288, lados: 12, tapas: true }), 'latón', { fino: 1, choca: false, ...Z('torre') });
  // cada poste acaba dentro del pasamanos, que en mitad de un peldaño va medio peldaño más bajo que en su borde
  const palos = []; for (let k = 2; k <= T.pasos; k += 3) { const i = Math.min(k, T.pasos - 2), p = enMano(i - 0.5), palo = p.y - i * alto; palos.push([new THREE.CylinderGeometry(0.013, 0.013, palo, 8), new THREE.Matrix4().makeTranslation(p.x, i * alto + palo / 2, p.z)]); } S.pieza(junta(palos), metal, { choca: false, sombra: false, fino: 2, ...Z('torre') });
  // muro invisible por el lado del pozo, para no caerse
  { const p = [], I = []; for (let i = 0; i <= T.pasos; i++) { const a = pol(ang[i], bajo(i) - 0.02, i * alto - 0.1), b = pol(ang[i], bajo(i) - 0.02, i * alto + 1.7); p.push(a.x, a.y, a.z, b.x, b.y, b.z); if (i) { const o = i * 2; I.push(o - 2, o, o - 1, o - 1, o, o + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(I); S.choque(g); }
  // barandilla donde la escalera cruza la puerta de nueve metros
  const medio = i => (ang[i] + ang[i + 1]) / 2, pasa = 0.95, sep = 0.045; F.enBaranda = i => { const y = (i + 1) * alto + pasa; return pol(medio(i), RI(y) - sep, y); };
  if (F.cruce.length) { const trozos = []; let t = []; for (const i of F.cruce) { if (t.length && i !== t[t.length - 1] + 1) { trozos.push(t); t = []; } t.push(i); } trozos.push(t); for (const t of trozos) {
    // sigue la inclinación del muro, a cuatro dedos de él, y sus puntas se meten en la piedra a los lados del hueco
    const a = t[0], b = t[t.length - 1], ps = [], q = []; for (let i = a - 2; i <= b + 2; i++) { const y = (i + 1) * alto + pasa; ps.push(pol(medio(i), RI(y) + (i === a - 2 || i === b + 2 ? 0.05 : -sep), y)); }
    S.pieza(tubo(ps, 0.026, { trozos: ps.length * 5, lados: 12, tapas: true }), 'latón', { fino: 1, choca: false, ...Z('torre') });
    for (let i = a; i <= b; i++) { const y = (i + 1) * alto; q.push([tubo([pol(medio(i), RI(y) - sep, y - 0.01), pol(medio(i), RI(y + pasa) - sep, y + pasa)], 0.012, { trozos: 1, lados: 8 }), null]); } S.pieza(junta(q), metal, { sombra: false, choca: false, fino: 2, ...Z('torre') });
    const g = new THREE.BufferGeometry(), p = [], I = []; for (let i = a - 1, k = 0; i <= b + 2; i++, k++) { const y = i * alto, m = pol(ang[i], RI(y) - 0.02, y - 0.2), n = pol(ang[i], RI(y + 1.9) - 0.02, y + 1.9); p.push(m.x, m.y, m.z, n.x, n.y, n.z); if (k) I.push(k * 2 - 2, k * 2, k * 2 - 1, k * 2 - 1, k * 2, k * 2 + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(I); S.choque(g); } }
  // y un tope al nivel del suelo, para que nadie se caiga por la puerta alta
  { const g = new THREE.CylinderGeometry(T.r0 + 0.05, T.r0 + 0.05, 2, 12, 1, true, P.alta - 0.36, 0.72); S.choque(g, { en: { y: 1 } }); }

  // ——— arriba ———  el suelo de la sala, con el hueco por el que llega la escalera
  const abre = 3.78, gr = 0.16, rh = RI(H) - 0.02, corona = (r0, r1, a0, a1, n) => { const k = Math.max(1, Math.ceil((r1 - r0) / 0.34)), rs = Array.from({ length: k + 1 }, (_, i) => r0 + (r1 - r0) * i / k); return torno([...rs.map(r => [r, H - gr]), ...rs.slice().reverse().map(r => [r, H]), [r0, H - gr]], n, { a0, a1 }); };
  { const m = fin + TAU - abre, canto = (a, d) => { const [p, q] = [pol(a, T.pozo + 0.03, H), pol(a, rh, H)], l = [p.x, H, p.z, q.x, H, q.z, q.x, H - gr, q.z, p.x, H - gr, p.z]; return deListas(l, null, d ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]); }; S.pieza(junta([[corona(rh, T.galeria, fin - abre, fin, 34), null], [corona(rh, T.galeria, fin, m, 23), null], [corona(T.pozo - 0.02, rh, fin, m, 23), null], [corona(T.pozo - 0.02, T.pozo + 0.03, fin - abre, fin, 34), null], [canto(fin, false), null], [canto(m, true), null]]), 'piedra-farera', { fino: 0.45, ...Z('sala') }); }
  S.pieza(torno([[RE(H - 0.9) - 0.02, H - 0.9], [RE(H) + 0.35, H - 0.45], [T.galeria - 0.1, H - gr], [T.galeria + 0.04, H - gr + 0.02], [T.galeria + 0.04, H + 0.03], [T.galeria - 0.083, H + 0.03], [T.galeria - 0.083, H - 0.01]], 56), metal, { fino: 0.7, ...Z('fuera') });
  // barandilla del hueco
  { const ps = [], r = RI(H) + 0.03, n = 14, a1 = fin - 0.1, a0 = fin - abre; for (let i = 0; i <= n; i++) ps.push(pol(a0 + (a1 - a0) * i / n, r, H + 0.95)); ps.unshift(pol(a0, T.pozo + 0.16, H + 0.95)); S.pieza(tubo(ps, 0.026, { trozos: 50, lados: 8, tension: 0.2, tapas: true }), 'latón', { fino: 1, choca: false, ...Z('sala') }); const q = []; for (let i = 0; i <= n; i += 1) q.push([new THREE.CylinderGeometry(0.012, 0.012, 0.95, 6), new THREE.Matrix4().setPosition(pol(a0 + (a1 - a0) * i / n, r, H + 0.475))]); S.pieza(junta(q), metal, { choca: false, sombra: false, fino: 2, ...Z('sala') }); { const u = F.focos[F.focos.length - 1], v = (a1 - a0) / n; if (u.y > H) { u.a = a0 + v * Math.min(n, Math.max(0, Math.round((((u.a - a0) % TAU + TAU) % TAU) / v))); u.w = r - 0.006; } } const p = [], I = []; ps.forEach((c, k) => { p.push(c.x, H - 0.1, c.z, c.x, H + 1.9, c.z); if (k) I.push(k * 2 - 2, k * 2, k * 2 - 1, k * 2 - 1, k * 2, k * 2 + 1); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(I); S.choque(g); }
  // cristalera: catorce montantes, un hueco para salir a la galería y vidrio en lo demás
  const rl = T.linterna, sale = F.sale = fin + 1.35, paso = TAU / 14, vanos = Array.from({ length: 14 }, (_, i) => sale + paso / 2 + i * paso), mont = []; for (const a of vanos) { const p = pol(a, rl, H + T.sala / 2); mont.push([cajaRedonda(0.07, T.sala, 0.09, 0.015, 1), new THREE.Matrix4().makeRotationY(a).setPosition(p)]); } S.pieza(junta(mont), metal, { fino: 0.8, ...Z('sala') });
  S.pieza(torno([[rl - 0.06, H], [rl + 0.06, H], [rl + 0.06, H + 0.34], [rl - 0.06, H + 0.34], [rl - 0.06, H]], 42, { a0: sale + paso / 2, a1: sale - paso / 2 + TAU, tapas: true }), 'piedra-farera', { fino: 0.6, ...Z('sala') });
  S.pieza(torno([[rl - 0.07, H + T.sala - 0.12], [rl + 0.07, H + T.sala - 0.12], [rl + 0.07, H + T.sala + 0.1], [rl - 0.07, H + T.sala + 0.1], [rl - 0.07, H + T.sala - 0.12]], 56), metal, { fino: 1, ...Z('sala') });
  S.cristal(torno([[rl, H + 0.34], [rl, H + T.sala - 0.12]], 56, { a0: sale + paso / 2, a1: sale - paso / 2 + TAU }), { color: '#cfe0ff', opacidad: 0.05, rugosidad: 0.05, fino: 1, ...Z('sala') });
  for (const y of [H + 0.98, H + 1.96]) S.pieza(torno([[rl - 0.02, y], [rl + 0.025, y + 0.015], [rl - 0.02, y + 0.03], [rl - 0.02, y]], 56, { a0: sale + paso / 2, a1: sale - paso / 2 + TAU }), metal, { fino: 1, choca: false, sombra: false, ...Z('sala') });
  // cúpula en punta, por fuera y por dentro
  const cup = [[rl + 0.28, 0], [rl + 0.3, 0.08], [rl + 0.1, 0.32], [1.62, 0.72], [1.1, 1.14], [0.62, 1.5], [0.26, 1.86], [0.08, 2.2], [0.03, 2.6], [0, 2.62]].map(([r, h]) => [r, H + T.sala + h]); S.pieza(torno(cup, 56), metal, { fino: 0.6, ...Z('fuera') }); S.pieza(new THREE.SphereGeometry(0.13, 20, 14), 'latón', { en: { y: H + T.sala + 2.02 }, ...Z('fuera') });
  S.pieza(torno([[0, H + T.sala + 1.3], [0.55, H + T.sala + 1.05], [1.15, H + T.sala + 0.62], [1.6, H + T.sala + 0.24], [rl + 0.28, H + T.sala]], 56), { base: 'piedra-farera', dosCaras: false }, { fino: 0.5, ...Z('sala') });
  // barandilla de la galería
  const rg = T.galeria - 0.08, gal = []; for (let i = 0; i < 28; i++) gal.push([new THREE.CylinderGeometry(0.016, 0.016, 1, 6), new THREE.Matrix4().setPosition(pol(i * TAU / 28, rg, H + 0.5))]); S.pieza(junta(gal), metal, { choca: false, sombra: false, fino: 2, ...Z('fuera') }); for (const [h, r] of [[1.02, 0.034], [0.55, 0.018], [0.12, 0.018]]) S.pieza(new THREE.TorusGeometry(rg, r, 8, 64), h > 1 ? 'latón' : metal, { en: { y: H + h, rx: Math.PI / 2 }, choca: false, fino: 1, ...Z('fuera') }); S.choque(new THREE.CylinderGeometry(rg, rg, 2.2, 32, 1, true), { en: { y: H + 1 } });

  // ——— la lámpara ———  el tubo del éter, el pie, el tambor de cristal y el núcleo
  const L = F.lampara = { y: H + 1.32 }; S.pieza(torno([[0.2, 0], [0.3, 0.02], [0.32, 0.12], [0.2, 0.22], [0.16, 0.3], [0.07, 0.3]], 32), metal, { fino: 1, ...Z('torre') });
  F.tubo = [0, 1, 2].map(k => { const y0 = 0.25 + k * (H - 0.2) / 3, y1 = y0 + (H - 0.2) / 3; S.pieza(torno([[0.175, y1 - 0.14], [0.19, y1 - 0.1], [0.19, y1 - 0.02], [0.175, y1], [0.155, y1], [0.155, y1 - 0.14], [0.175, y1 - 0.14]], 24), 'latón', { fino: 2, choca: false, ...Z('torre') }); return S.movil([[new THREE.CylinderGeometry(0.075, 0.075, y1 - y0 - 0.04, 16, 6), { tipo: 'liso', color: '#40ffd0', brillo: 2.4 }]], null, { en: { y: (y0 + y1) / 2 }, zona: 'torre' }); });
  S.cristal(new THREE.CylinderGeometry(0.15, 0.15, H, 24, 8, true), { color: '#9fe8dc', opacidad: 0.1, rugosidad: 0.05, choca: false, fino: 1.2, en: { y: H / 2 }, ...Z('torre') }); S.choque(new THREE.CylinderGeometry(0.3, 0.3, H + 2.6, 12), { en: { y: (H + 2.6) / 2 } });
  S.pieza(torno([[0, H], [0.44, H], [0.44, H + 0.06], [0.3, H + 0.2], [0.24, H + 0.5], [0.36, H + 0.62], [0.52, H + 0.66], [0.52, H + 0.74], [0, H + 0.74]], 40), metal, { fino: 0.6, ...Z('sala') }); S.pieza(torno([[0.515, H + 0.68], [0.54, H + 0.7], [0.515, H + 0.72]], 40), eter, { choca: false, sombra: false, ...Z('sala') });
  // tambor: anillos de cristal tallado, más cerrados hacia el centro. Los dientes no llegan a las barras de la jaula, que van a 0,515: si las tocan, las cortan a trozos
  const perfil = []; for (let i = 0; i <= 14; i++) { const t = i / 14 * 2 - 1, h = t * 0.56, r = 0.452 - 0.04 * t * t; perfil.push([r, h]); if (i < 14) perfil.push([r + 0.045 * (1 - Math.abs(t)), h + 0.012]); }
  L.tambor = S.movil([[torno(perfil, 48, { filo: 5 }), { tipo: 'vidrio', color: '#b9a9f2', rugosidad: 0.05, opacidad: 0.2, brillo: 0 }]], null, { en: { y: L.y }, zona: 'sala' });
  L.nucleo = S.movil([[new THREE.SphereGeometry(0.26, 48, 32), { tipo: 'vidrio', color: '#4a3a78', rugosidad: 0.1, brillo: 0.12 }]], null, { en: { y: L.y }, zona: 'sala' });
  L.luz = S.movil([[new THREE.SphereGeometry(0.2, 24, 18), { tipo: 'liso', color: '#fff1c8', brillo: 4 }]], null, { en: { y: L.y }, zona: 'sala' });
  S.pieza(torno([[0, H + 1.9], [0.5, H + 1.9], [0.54, H + 1.93], [0.5, H + 2.0], [0.16, H + 2.06], [0, H + 2.08]], 40), metal, { fino: 1, ...Z('sala') }); for (let i = 0; i < 7; i++) { const a = i * TAU / 7; S.pieza(new THREE.CylinderGeometry(0.014, 0.014, 1.2, 6), 'latón', { en: { ...xyz(pol(a, 0.515, L.y)) }, choca: false, sombra: false, ...Z('sala') }); }
  F.cima = H + 2.08; F.en = (a, r, h) => pol(a, r, h); F.peldano = i => pol((ang[i] + ang[i + 1]) / 2, (R0((i + 1) * alto) + RI((i + 1) * alto)) / 2, (i + 1) * alto);
  return F;
}
const xyz = v => ({ x: v.x, y: v.y, z: v.z }); void NODE; void caja;
