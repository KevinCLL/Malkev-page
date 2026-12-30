// telmo.js · El faro apagado de Telmo, en los Pliegues (capítulo de Farolillo). Un lomo de roca que asoma de un mar de niebla, un sendero, y al final dieciocho metros a oscuras.
// Lo que la historia mueve: puntos { sonda, gato, puertaGato, campanas, balcon… } y piezas { faro, musgo, mar, lejanas, tiradores, campanas, puerta, escalones, lampara(k) }.
import * as THREE from 'three';
import { levantarFaro, TORRE, RE } from './faro.js';
import { terreno, piedra, risco, lomas, junta, torno, valla, sobre, cajaRedonda, tubo } from '../motor/formas.js';


const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), esc = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mez = (a, b, t) => a + (b - a) * t;
export const PLAT = { x: 17, y: -3.2, z: 60, r: 5.4 };
/** Hacia dónde está la estrella que no titila. */
export const VENTANA = [-0.8, 0.1, 0.62];
export const ficha = { id: 'telmo', nombre: 'El faro de Telmo', clase: 'faro', mundo: 'telmo', gravedad: 0.8, entorno: 'propio', entrada: { x: PLAT.x - 3.1, y: PLAT.y, z: PLAT.z - 1.6, yaw: 0.62, pitch: 0.06 }, polvo: 0.7, celda: 26, ventana: VENTANA };
const CURVA = new THREE.CatmullRomCurve3([[15.2, -3.2, 54.6], [12.2, -3.15, 47.5], [3.4, -2.95, 41.5], [-6.6, -2.5, 35.2], [-10.2, -1.95, 27.2], [-5.6, -1.25, 19.6], [1.8, -0.62, 13.6], [1.4, -0.12, 7.6], [0, 0, 3]].map(p => V(...p)), false, 'catmullrom', 0.5), N = 140, FINO = Array.from({ length: N + 1 }, (_, i) => CURVA.getPoint(i / N));
/** Lo cerca que queda el sendero: distancia, altura a la que pasa y por dónde va (0..1). */
export function sendero(x, z) { let d = 1e9, y = 0, t = 0; for (let i = 0; i < N; i++) { const a = FINO[i], b = FINO[i + 1], ux = b.x - a.x, uz = b.z - a.z, k = lim(((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz)), e = Math.hypot(x - a.x - ux * k, z - a.z - uz * k); if (e < d) { d = e; y = mez(a.y, b.y, k); t = (i + k) / N; } } return { d, y, t }; }
export const puntoSendero = t => CURVA.getPoint(lim(t));
/** Cuánto se ha salido uno de lo llano (negativo: dentro). */
function fuera(x, z, s = sendero(x, z)) { return Math.min(s.d - 1.45, Math.hypot(x, z) - 6.6, Math.hypot(x - PLAT.x, z - PLAT.z) - PLAT.r - 0.5); }
export function altura(x, z) {
  const s = sendero(x, z), a = Math.hypot(x, z), b = Math.hypot(x - PLAT.x, z - PLAT.z), f = fuera(x, z, s), wa = Math.pow(1 / (0.6 + Math.max(0, a - 5)), 3), wb = Math.pow(1 / (0.6 + Math.max(0, b - PLAT.r)), 3), ws = Math.pow(1 / (0.6 + s.d), 3), base = (s.y * ws + (PLAT.y - 0.03) * wb) / (wa + wb + ws);
  const g = lomas(x * 0.55, 3, z * 0.55, { octavas: 4, s: 5 }) - 0.5, G = lomas(x * 0.13, 7, z * 0.13, { octavas: 5, s: 11, cresta: 0.7 }) - 0.5, llano = esc(-0.9, 0.5, f); let y = base + g * mez(0.07, 0.5, llano);
  const labio = Math.exp(-Math.pow((f - 1.1) / 0.85, 2)) * lim(0.5 + G * 3.4, 0, 1.5) * 0.95, cae = f > 0 ? 15 * Math.pow(esc(0.7, 12 + G * 7, f), 1.15) : 0, corte = esc(1.2, 5, f) * (lomas(x * 0.32, y * 0.5, z * 0.32, { octavas: 4, s: 23, cresta: 0.8 }) - 0.5) * 3.6;
  const pies = esc(TORRE.r0 + 1.3, TORRE.r0 + 0.25, a) + esc(PLAT.r + 0.9, PLAT.r + 0.1, b); y = mez(y + labio - cae + corte, base - (b < PLAT.r + 1 ? 0.12 : 0.015), lim(pies)); return y;
}

export async function construir(S) {
  const r = S.azar('telmo'), F = levantarFaro(S, {}), T = TORRE, fueraZ = { zona: 'fuera' };
  S.zona('fuera', { nombre: '', caja: [[-60, -20, -50], [60, 45, 100]], eco: 0.12, exterior: true, centro: [0.6, 1.9, 9] }); S.zona('torre', { nombre: 'La torre', caja: [[-2.15, -0.1, -2.15], [2.15, 13.35, 2.15]], eco: 0.95, centro: [0.9, 1.7, 0.9] }); S.zona('sala', { nombre: 'La lámpara', caja: [[-2, 13.35, -2], [2, 16.6, 2]], eco: 0.55, centro: [0.95, 15.1, 0.95] });
  S.progreso(0.2, 'Levantando la torre'); await S.respiro();

  // ——— el lomo de roca ———
  const color = (x, y, z, nx, ny) => { const s = sendero(x, z), f = fuera(x, z, s), k = lomas(x * 0.4, y * 0.4, z * 0.4, { octavas: 3, s: 3 }), pisado = (1 - esc(0.35, 1.25, s.d + (k - 0.5) * 0.9)) * (y > -6 ? 1 : 0), b = mez(0.72, 1.16, k) * mez(0.72, 1, esc(0.35, 0.8, ny)); return [mez(0.375, 0.82, pisado) * b, mez(0.33, 0.76, pisado) * b, mez(0.5, 0.86, pisado) * b * (f > 0 ? 1.04 : 1)]; };
  const suelo = terreno(altura, { radio: 49, paso0: 0.95, paso1: 1.05, x: 3.5, z: 29, hasta: (P, a, b, c) => Math.max(P[a * 3 + 1], P[b * 3 + 1], P[c * 3 + 1]) > -9.5 }); S.pieza(suelo, { tipo: 'roca', color, rugosidad: 0.93, grano: 0.8 }, { fino: 1.5, ...fueraZ }); await S.respiro();
  S.choque(valla((x, z) => fuera(x, z) - 2.1, [[-20, -11], [28, 70]], { paso: 0.7, y0: -9, y1: 9 }));
  // piedras sueltas por los bordes
  const molde = Array.from({ length: 7 }, (_, i) => piedra(r, { radio: 1, detalle: i < 3 ? 3 : 2, bulto: 0.42, chata: 0.62 + 0.2 * r(), caras: 6 })), grupos = new Map(), matas = [], enSuelo = sobre(suelo);
  for (let i = 0, k = 0; i < 1400 && k < 88; i++) { const x = r.entre(-19, 27), z = r.entre(-10, 69), f = fuera(x, z); if (f < 0.55 || f > 3.4 || Math.hypot(x, z) < 4.2) continue; const t = f < 1 ? r.entre(0.16, 0.42) : r.entre(0.28, 1.25), y = Math.min(altura(x, z), enSuelo(x, z).y), m = new THREE.Matrix4().compose(V(x, y + t * 0.12, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r.entre(-0.3, 0.3), r() * TAU, r.entre(-0.3, 0.3))), V(t * r.entre(0.8, 1.2), t, t * r.entre(0.8, 1.2))), c = `${Math.floor(x / 20)},${Math.floor(z / 20)}`; if (!grupos.has(c)) grupos.set(c, []); grupos.get(c).push([r.uno(molde), m]); k++; if (t > 0.5) for (let j = 0; j < 3; j++) { const a = r() * TAU, q = t * 0.95; const p = enSuelo(x + Math.cos(a) * q, z + Math.sin(a) * q); if (fuera(p.x, p.z) < 2.4) matas.push({ ...p, r: r.entre(0.09, 0.2) }); } }
  for (const l of grupos.values()) S.pieza(junta(l), { tipo: 'roca', color: (x, y, z, nx, ny) => { const k = 0.75 + 0.45 * lomas(x * 1.1, y * 1.1, z * 1.1, { octavas: 3, s: 9 }); return [0.45 * k, 0.4 * k, 0.57 * k * (ny > 0.4 ? 1.05 : 0.95)]; }, rugosidad: 0.9 }, { fino: 0, ...fueraZ });
  await S.respiro();
  // riscos que asoman a lo lejos
  const lejos = []; for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + r.entre(-0.16, 0.16), d = 95 + r() * r() * 420, t = d * r.entre(0.05, 0.12); lejos.push([risco(r, { radio: t * r.entre(0.5, 1.1), alto: t * r.entre(1.1, 2.7) + 9 }), new THREE.Matrix4().compose(V(Math.sin(a) * d + 5, -15, Math.cos(a) * d + 28), new THREE.Quaternion().setFromEuler(new THREE.Euler(r.entre(-0.06, 0.06), r() * TAU, r.entre(-0.06, 0.06))), V(1, 1, 1))]); }
  S.pieza(junta(lejos), { tipo: 'roca', color: '#3a3158', rugosidad: 0.95, grano: 0.05 }, { fino: 0, choca: false, sombra: false, ...fueraZ });

  // ——— la plataforma ———  un disco farero con siete amarres
  const P = PLAT, en = { x: P.x, y: P.y, z: P.z }; S.pieza(torno([[0, -0.02], [P.r - 0.62, -0.02], [P.r - 0.6, 0], [0, 0]].slice(1, 3).concat([[0, 0]]), 56), 'piedra-farera', { en, fino: 0.6, ...fueraZ });
  S.pieza(torno([[P.r - 0.2, -1.1], [P.r + 0.12, -0.5], [P.r + 0.12, -0.03], [P.r + 0.06, 0.02], [P.r - 0.56, 0.02], [P.r - 0.6, 0]], 64), 'metal-farero', { en, fino: 0.6, ...fueraZ }); S.pieza(torno([[P.r - 0.95, 0.006], [P.r - 1.0, 0.006]], 64), { base: 'eter', brillo: 0, color: '#1c4a46', rugosidad: 0.25 }, { en, choca: false, sombra: false, fino: 0.8, ...fueraZ });
  for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + 0.2, x = P.x + Math.sin(a) * (P.r - 0.22), z = P.z + Math.cos(a) * (P.r - 0.22); S.pieza(torno([[0.13, 0.02], [0.13, 0.07], [0.075, 0.1], [0.07, 0.3], [0.13, 0.33], [0.13, 0.38], [0, 0.4]], 18), 'metal-farero', { en: { x, y: P.y, z }, fino: 0.4, ...fueraZ }); }
  const lib = S.libelula({ en: { x: P.x + 0.7, y: P.y + 0.01, z: P.z + 0.3, ry: 0.55 }, zona: 'fuera', salida: S.sinSalida ? false : { cuando: () => P.libre !== false } });

  // ——— la puerta mediana ———  dos hojas de metal que se apartan; en medio, a la altura de un gato, un hueco redondo
  const Rp = RE(1.1) - 0.215, hoja = s => { const f = new THREE.Shape(), w = 0.6, h = 2.3; f.moveTo(0, 0.01); f.lineTo(s * (w + 0.05), 0.01); f.lineTo(s * (w + 0.05), h - w); f.absarc(0, h - w, w + 0.05, s > 0 ? 0 : Math.PI, Math.PI / 2, s < 0); f.lineTo(0, 0.01); const c = new THREE.Path(); void c; return f; };
  // por las dos caras, un tablero esmaltado con su filete de latón y siete remaches: el metal solo, a oscuras, parecía un agujero negro
  const tablero = (s, cara) => {
    const w = 0.52, y0 = 0.62, yc = 1.7, z = 0.035, borde = (d, n) => { const W = w + d, X = 0.075 - d, A = Math.acos(X / W), l = [[X, y0 - d], [W, y0 - d], [W, yc]]; for (let i = 1; i <= n; i++) l.push([Math.cos(A * i / n) * W, yc + Math.sin(A * i / n) * W]); return l; };
    const lado = s * cara, gira = g => cara > 0 ? g : g.rotateY(Math.PI), filo = borde(0.02, 18).map(([x, y]) => [lado * x, y, z + 0.004]);
    const chapa = new THREE.ExtrudeGeometry(new THREE.Shape(borde(0, 14).map(([x, y]) => new THREE.Vector2(lado * x, y))), { depth: 0.01, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }).translate(0, 0, z);
    const remaches = junta(Array.from({ length: 7 }, (_, i) => [torno([[0.017, 0], [0.014, 0.007], [0.006, 0.011], [0, 0.012]], 12).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(lado * (w - 0.055), y0 + 0.07 + i * 0.165, z + 0.015)]));
    return [[gira(chapa), { tipo: 'chapa', color: '#6e6394', rugosidad: 0.5 }], [gira(tubo([...filo, filo[0]], 0.007, { trozos: 120, lados: 6, tension: 0.05 })), 'latón'], [gira(remaches), 'latón']];
  };
  const hojas = [-1, 1].map(s => { const f = hoja(s), g = new THREE.ExtrudeGeometry(f, { depth: 0.07, bevelEnabled: false, curveSegments: 14 }); g.translate(0, 0, -0.035); const bisel = tubo([[s * 0.02, 0.52, 0.045], [s * 0.02, 1.4, 0.045], [s * 0.02, 2.24, 0.045]], 0.012, { lados: 5 }); return S.movil([[g, 'metal-farero'], [bisel, { base: 'eter', brillo: 0.35 }], ...tablero(s, 1), ...tablero(s, -1)], null, { en: { x: 0, y: 0, z: Rp }, choca: true, zona: 'torre', fino: 0.3 }); });
  // el hueco: un ojo de buey de cristal a 28 cm del suelo
  const ojo = S.movil([[new THREE.TorusGeometry(0.15, 0.03, 12, 36), 'latón'], [new THREE.CircleGeometry(0.14, 30), { tipo: 'vidrio', color: '#0b0820', rugosidad: 0.1 }], [new THREE.TorusGeometry(0.15, 0.03, 12, 36).translate(0, 0, -0.1), 'latón'], [new THREE.CircleGeometry(0.14, 30).rotateY(Math.PI).translate(0, 0, -0.1), { tipo: 'vidrio', color: '#2c2f6e', rugosidad: 0.1 }]], null, { en: { x: 0, y: 0.32, z: Rp + 0.05 }, zona: 'torre' });
  const puerta = { k: 0, hojas, ojo, punto: V(0, 1.1, Rp + 0.05), pon(k) {   // se meten en el muro, que mide treinta centímetros: cada hoja gira y se tumba lo justo para seguirlo, y el ojo de buey se va rodando con la suya
    puerta.k = k; const R = Rp + k * (2.45 - Rp); hojas.forEach((h, i) => { const s = i ? 1 : -1, a = s * k * 0.64 / R; h.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); h.rotation.set(-k * 0.0735, a + s * k * 0.138, 0, 'YXZ'); h.choca = k < 0.6; h.visible = k < 0.999; });
    const r = Rp + 0.05 + k * (2.47 - Rp - 0.05), b = -k * 0.86 / r; ojo.position.set(Math.sin(b) * r, 0.32, Math.cos(b) * r); ojo.rotation.set(0, b, k * 4.6); ojo.visible = k < 0.999;
  }, async abre(seg = 2.4) { await S.anima(seg, k => puerta.pon(k)); } };

  // ——— tres tiradores, a tres alturas ———  0,6 para quien mida eso; 2,3; y 9
  // la varilla llega casi arriba de la caja: al tirar baja dieciséis centímetros, y si fuera más corta se saldría y el tirador quedaría en el aire
  const PERA = [[0, -0.1], ...new THREE.SplineCurve([[0.012, -0.0995], [0.036, -0.093], [0.054, -0.073], [0.059, -0.052], [0.05, -0.03], [0.03, -0.013], [0.017, -0.003]].map(p => new THREE.Vector2(...p))).getPoints(14).map(p => [p.x, p.y]), [0.0125, 0.002]];
  const tira = (id, a, y, tam) => {
    const w = RE(y) - T.muro, c = F.en(a, w - 0.085, y), g = S.movil([[torno([[0, -0.02], [0.013, -0.02], [0.0115, 0.235], [0, 0.235]], 16), 'latón'], [torno(PERA, 28, { filo: 60 }).scale(tam, tam, tam), 'latón']], null, { en: { x: c.x, y: c.y, z: c.z }, zona: 'torre', fino: 0 }), b = F.en(a, w - 0.05, y + 0.16);
    S.pieza(cajaRedonda(0.16, 0.2, 0.12, 0.025), 'metal-farero', { en: { x: b.x, y: b.y, z: b.z, ry: a }, zona: 'torre', choca: false, fino: 0.2 }); S.pieza(torno([[0.055, 0], [0.066, 0.006], [0.055, 0.012], [0.055, 0]], 24).rotateX(Math.PI / 2), 'latón', { en: { ...pos(F.en(a, w - 0.112, y + 0.18)), ry: a + Math.PI }, zona: 'torre', choca: false, fino: 1 });
    const luz = S.movil([[new THREE.SphereGeometry(0.034, 28, 20), { base: 'eter', brillo: 2.2 }]], null, { en: pos(F.en(a, w - 0.114, y + 0.18)), zona: 'torre' }); luz.brillo = 0; return { id, a, y, g, luz, punto: c.clone(), pon(k) { g.position.y = y - k * 0.16; luz.brillo = k; } };
  };
  const aP = i => (F.ang[i] + F.ang[i + 1]) / 2, alto = F.alto, i9 = Math.round(9 / alto) - 1, tiradores = [tira('bajo', 5.0, 0.6, 0.8), tira('medio', 5.35, 2.3 - 0.25, 1), tira('alto', aP(i9), 9 + 1.15, 1.25)]; tiradores[2].peldano = i9; tiradores[1].punto.y = 1.95;

  // ——— las tres campanas de vidrio, colgadas junto a la lámpara ———
  // una campana soplada: hombro redondo, cintura y labio. Por fuera el perfil sube y por dentro baja: así el vidrio tiene grueso y se ve por las dos caras
  const campanaDeVidrio = t => { const c = new THREE.SplineCurve([[0.103, -0.219], [0.098, -0.209], [0.084, -0.184], [0.073, -0.15], [0.067, -0.11], [0.063, -0.07], [0.057, -0.036], [0.044, -0.013], [0.024, -0.002], [0.004, 0]].map(([r, y]) => new THREE.Vector2(r * t, y))), fuera = c.getPoints(26), dentro = fuera.map((p, i) => { const q = c.getTangent(i / 26); return [Math.max(0, p.x - q.y * 0.004), p.y + q.x * 0.004]; }); return torno([...fuera.map(p => [p.x, p.y]), ...dentro.reverse()], 44, { filo: 70 }); };
  const campanas = [1318.5, 1046.5, 880].map((hz, i) => { const a = F.fin + 2.05 + i * 0.34, t = 1 + i * 0.22, c = F.en(a, 1.18, F.lampara.y + 0.36 - i * 0.03), g = S.movil([[campanaDeVidrio(t), { tipo: 'vidrio', color: '#cdbcff', rugosidad: 0.05, opacidad: 0.3 }], [torno([[0, -0.014], [0.03 * t, -0.012], [0.026 * t, 0.006], [0.012, 0.012], [0.01, 0.03], [0, 0.034]], 24), 'latón'], [new THREE.CylinderGeometry(0.004, 0.004, 0.47 + i * 0.03, 8).translate(0, 0.265 + i * 0.015, 0), 'latón'], [new THREE.CylinderGeometry(0.0022, 0.0022, 0.16, 6).translate(0, -0.092, 0), 'latón'], [new THREE.SphereGeometry(0.016 * t, 16, 12).translate(0, -0.178, 0), 'latón']], null, { en: pos(c), zona: 'sala' }); return { hz, a, g, p: c, punto: c.clone().add(V(0, -0.1, 0)), k: 0, brillo: 0 }; });
  { const ps = Array.from({ length: 12 }, (_, i) => F.en(F.fin + 1.7 + i * 0.125, 1.18, F.lampara.y + 0.86)); S.pieza(tubo(ps, 0.018, { lados: 8 }), 'latón', { zona: 'sala', choca: false, fino: 1 }); for (const q of [ps[0], ps[11]]) S.pieza(new THREE.CylinderGeometry(0.012, 0.012, 0.83, 6), 'latón', { en: { x: q.x, y: q.y + 0.41, z: q.z }, zona: 'sala', choca: false, sombra: false, fino: 2 }); }

  // ——— la luz de la escalera ———  doce bombillas chicas; se encienden cuando alguien se ocupa
  const escalones = F.focos.map(({ j, y, a, w }) => { const p = F.en(a, w - 0.05, y); S.pieza(torno([[0.05, -0.02], [0.058, 0], [0.03, 0.018], [0, 0.02]], 16).rotateX(-Math.PI / 2), 'latón', { en: { ...pos(F.en(a, w - 0.012, y)), ry: a }, zona: 'torre', choca: false, sombra: false, fino: 1 }); S.luz({ ...pos(F.en(a, w - 0.2, y)), color: '#ffc27a', fuerza: 0.16, alcance: 3.4, grupo: 'escalera', radio: 0.05 }); const g = S.movil([[new THREE.SphereGeometry(0.03, 24, 16), { tipo: 'liso', color: '#ffd39a', brillo: 2.6 }]], null, { en: pos(p), zona: 'torre' }); g.brillo = 0; return { g, p, peldano: j, k: 0 }; });

  // ——— musgo ———  más tupido por donde va el sendero: de noche es lo único que enseña el camino
  for (let i = 0; i < 9000 && matas.length < 610; i++) { const t = r(), c = puntoSendero(t), a = r() * TAU, d = 0.85 + r() * r() * 2.4, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, s = sendero(x, z), f = fuera(x, z, s); if (s.d < 0.72 + 0.25 * r() || f > 1.5 || Math.hypot(x, z) < T.r0 + 0.55 || Math.hypot(x - P.x, z - P.z) < P.r + 0.35) continue; const cl = lomas(x * 0.5, 1, z * 0.5, { octavas: 2, s: 31 }); if (cl < 0.5) continue; const p = enSuelo(x, z); if (p.n[1] < 0.6) continue; matas.push({ ...p, r: r.entre(0.05, 0.17) * (0.7 + cl * 0.6) }); }
  for (let i = 0; i < 46; i++) { const a = r() * TAU, d = T.r0 + r.entre(0.14, 0.75), x = Math.sin(a) * d, z = Math.cos(a) * d; if (Math.abs(a) < 0.34 || Math.abs(a - TAU) < 0.34) continue; matas.push({ ...enSuelo(x, z), r: r.entre(0.06, 0.18) }); }
  for (let i = 0; i < 26; i++) { const a = T.puertas.gato + (r() - 0.5) * (0.35 + i * 0.03), d = 2.05 - i * 0.045 + r.entre(-0.12, 0.12); matas.push({ ...pos(F.en(a, Math.max(0.75, d), 0.0)), n: [0, 1, 0], r: r.entre(0.035, 0.1) }); }
  const musgo = S.musgo({ matas, color: '#5cf2b8', frio: '#3f5cff', guarda: 19 }); musgo.cuantas = matas.length;

  // ——— luz ———  la de fuera es un planeta en cuarto; dentro, ninguna
  S.ambiente({ cielo: '#4a3d94', suelo: '#1d1540', fuerza: 0.34, minimo: 0.03 }); S.sol({ dir: [0.75, 0.42, 0.6], color: '#9a6fe0', fuerza: 0.13, grosor: 14 }); S.sol({ dir: [-0.62, 0.5, -0.9], color: '#a9b2ff', fuerza: 0.32, grosor: 7 });
  S.luz({ x: 0, y: F.lampara.y, z: 0, color: '#fff1c8', fuerza: 5.5, alcance: 34, grupo: 'lampara', radio: 0.3 }); S.luz({ x: 0, y: H0 + 2.2, z: 0, color: '#a48bff', fuerza: 1.2, alcance: 9, grupo: 'lampara', radio: 0.4, sinSombra: true });
  for (let i = 0; i < 5; i++) S.luz({ x: 0, y: 0.9 + i * 2.7, z: 0, color: '#9fe8dc', fuerza: 0.15, alcance: 5, grupo: 'eter', radio: 0.09, sinSombra: true });
  S.luces.poner('lampara', 0, 0); S.luces.poner('eter', 0, 0); S.luces.poner('escalera', 0, 0); S.exposicion(0.62, 2.6);
  S.cielo({ arriba: '#04030c', horizonte: '#1b1040', abajo: '#0a0618', caida: 3.2, estrellas: 3000, brillo: 0.9, titilan: true, nebulosa: { fuerza: 0.13, a: '#4a35a0', b: '#9a4fc0', eje: [0.7, 0.6, 0.2] }, planetas: [{ dir: [-0.72, 0.26, -1], radio: 8.5, a: '#3b2c70', b: '#a989e6', anillo: 2.15, eje: [0.3, 1, 0.22], brillo: 0.5 }], luzPlanetas: [-0.9, 0.42, 0.35], ventana: VENTANA });
  const mar = S.marNiebla({ x: 3.5, z: 29, y: -9.4, alto: 3.1, capas: 5, color: '#4a3c86', hondo: '#120c2c', horizonte: '#1b1040', lampara: { x: 0, y: F.lampara.y, z: 0 }, alcance: 0.0011 }, { zona: '' }), chispas = S.destellos(18, '#fff1c8', { zona: '' }), LEJOS = [[-0.86, 330], [-0.2, 460], [0.5, 380], [1.15, 520], [1.75, 300], [2.35, 430], [2.9, 560], [-1.6, 410], [-2.4, 500]].map(([a, d]) => V(Math.sin(a) * d, -2 + (d % 7) * 1.3, Math.cos(a) * d)); /** Los faros de lejos: una chispa y su resplandor en la niebla. */
  const lejanas = { pon(i, { k }) { const { x, y, z } = LEJOS[i]; chispas.pon(i, { x, y, z, tam: 9.5, k: k * 1.3 }); chispas.pon(9 + i, { x, y, z, tam: 46, k: k * 0.34 }); } }; LEJOS.forEach((_, i) => lejanas.pon(i, { k: 0 }));

  // ——— la lámpara, encendida o no ———
  const L = F.lampara; const lampara = { k: 0, late: 0, pon(k) { lampara.k = k; } }; L.luz.visible = false; F.tubo.forEach(t => { t.brillo = 0; t.visible = false; });
  const chispa = S.luzViva({ x: 0, y: L.y, z: 0, color: '#8f7bff', fuerza: 0, alcance: 6 }), brillos = S.destellos(1, '#a48bff', { zona: '' }); brillos.pon(0, { x: 0, y: L.y, z: 0, tam: 3.4, k: 0 });
  return {
    puntos: { sonda: F.en(F.sale + 0.5, 2.36, H0 + 0.02), balcon: F.en(F.sale, 2.4, H0), puertaGato: F.en(T.puertas.gato, RE(0) + 0.35, 0), dentroGato: F.en(T.puertas.gato, 1.7, 0), centro: V(0, 0, 0), libelula: lib.suelo, puerta: puerta.punto },
    piezas: { faro: F, musgo, mar, lejanas, LEJOS, tiradores, campanas, puerta, escalones, lampara, libelula: lib, plataforma: P },
    actualizar(dt, t) {
      const c = (t % 7.3) / 7.3, ch = lampara.k < 0.02 ? Math.exp(-c * 26) : 0; chispa.fuerza = ch * 0.9; L.nucleo.brillo = 1 + ch * 14; L.nucleo.tinte = [1, 1, 1]; const s = t % 7.3, tres = s < 2.7 ? Math.pow(Math.sin(Math.PI * (s % 0.9) / 0.9), 2) : 0, k = lampara.k * (0.8 + 0.2 * tres);
      L.nucleo.visible = lampara.k < 0.03; L.luz.visible = !L.nucleo.visible; L.luz.brillo = k; L.tambor.brillo = 1; mar.luz = k * 1.25 + ch * 0.02; { const c = S.camara?.position, x = c?.x || 0, y = c ? c.y - L.y : 1, z = c?.z || 0, l = 0.45 / Math.max(0.6, Math.hypot(x, y, z)); brillos.pon(0, { x: x * l, y: L.y + y * l, z: z * l, k: k * 0.5 + ch * 0.12 }); }   // el resplandor, siempre por delante de la bola: si la corta, se ve un círculo dentro
      for (const q of campanas) { q.k = Math.max(0, q.k - dt * 0.55); q.g.rotation.z = Math.sin(t * 7 + q.a) * q.k * 0.13; q.g.brillo = 1; }
    },
  };
}
const pos = v => ({ x: v.x, y: v.y, z: v.z }), H0 = TORRE.fuste;
