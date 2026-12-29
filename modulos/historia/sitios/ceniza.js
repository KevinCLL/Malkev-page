// ceniza.js · El polo de Ceniza: un cráter de 60 m con el borde al sol y el fondo a oscuras desde siempre. Ahí abajo, una sonda mide una piedra.
// El suelo lo pinta ceniza/suelo.js con la forma de ceniza/relieve.js; las bandejas que llevan la luz están en ceniza/bandejas.js.
import * as THREE from 'three';
import * as RE from './ceniza/relieve.js';
import { tejerGrano, tejerHuellas, tejerBandejas, pintarNumeros } from './ceniza/grano.js';
import { crearSuelo, texturasCerca, texturaLejos, piedra, CELDA, LH, CUERPOS } from './ceniza/suelo.js';
import { ponerLibelula } from '../motor/libelula.js';
import { crearBandejas } from './ceniza/bandejas.js';
import { crearSol, espiar, silueta, crearPolvo, crearEscarcha, crearTraje } from './ceniza/cosas.js';

export const ficha = {
  id: 'ceniza', nombre: 'El polo de Ceniza', clase: 'sitio', mundo: 'ceniza', gravedad: 0.38, entorno: 'propio', vacio: true, polvo: 0, rayos: 4, huellas: true, ventana: [0.30, 0.86, -0.41],
  entrada: { x: 0.07, y: 0, z: 0.06, yaw: 0 }, fondo: -40, andar: 2.9, correr: 5.2,
};
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const deListas = (P, I, extra = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); for (const k in extra) g.setAttribute(k, extra[k]); return g; };

export async function construir(S) {
  const pausa = S.respiro, vivo = !S.horno, tiempos = {}, med = async (n, f) => { const t = performance.now(), r = await f(); tiempos[n] = Math.round(performance.now() - t); return r; };
  S.zona('polo', { nombre: 'El polo de Ceniza', caja: [[-110, -30, -160], [110, 60, 70]], eco: 0, exterior: true, reflejo: false });
  S.sol({ dir: RE.SOL, color: '#fff0dd', fuerza: 5.5, grosor: 1.3 }); S.ambiente({ cielo: '#8f9bc8', suelo: '#8a8a92', fuerza: 0.05, minimo: 0.012 }); S.exposicion(0.62, 2.9);

  // ——— el relieve ———
  const { malla, fino } = await med('levantar', () => RE.levantar(pausa)); S.progreso(0.25, 'Levantando el cráter'); const alto = (x, z) => RE.altura(malla, x, z);
  // rocas: de lo que saltó del cráter grande, y las que han ido rodando a la grieta
  const r = RE.dado(612), rocas = [], pon = (x, z, R, hundida = 0.38) => { rocas.push({ x, z, R, y: alto(x, z) - R * hundida, giro: r() * 6.28, inc: (r() - 0.5) * 0.9, ex: 0.8 + r() * 0.5, ey: 0.62 + r() * 0.34, ez: 0.8 + r() * 0.5, tono: r() }); };
  const G = {}; for (let i = 0; i < 1500 && rocas.length < 250; i++) {
    const a = r() * 6.283, d = 62 * Math.sqrt(r()), x = RE.CX + Math.sin(a) * d, z = RE.CZ + Math.cos(a) * d, R = 0.13 * Math.pow(1 - r() * 0.988, -0.62), g = RE.cercaGrieta(x, z, G), dh = Math.hypot(x - RE.HOYO.x, z - RE.HOYO.z); const cerca = Math.exp(-(((d - 31.5) / 5) ** 2)) + 0.22 + (d < 17 ? 0.25 : 0); if (R > 1.7 || r() > cerca) continue;
    if (Math.hypot(x, z) < 3.2 + R || Math.hypot(x - 3.6, z - 3) < 6 + R || (d > 23 && d < 31 && z < RE.CZ && R > 0.3) || dh < 6.5) continue; if (g.d < g.W + 0.5 + R && !(R < 0.42 && g.d > g.W * 0.55)) continue; if (g.d > g.W && g.d < g.W + 3.4 && R > 0.25) continue; pon(x, z, R);
  }
  // las que numeró Paciencia, de la 9 a la 1: de fuera adentro. [x, z, radio, número, hacia dónde mira la pintura]
  const NUM = [[5.7, -12.4, 0.62, 9, -0.43], [8.6, -25.5, 0.7, 8, -0.15], [12.4, -36.2, 0.66, 7, -0.28], [14.6, -46.8, 0.78, 6, -0.16], [13.6, -57.6, 0.74, 5, -0.3], [-4.6, -52.2, 0.66, 4, 1.33], [-3.75, -45.5, 0.46, 3, 2.93], [2.9, -36.6, 0.62, 2, 3.72]]; for (const [x, z, R, n, cara] of NUM) { pon(x, z, R, 0.24); Object.assign(rocas[rocas.length - 1], { num: n, cara, inc: 0.12 }); }
  pon(RE.HOYO.x, RE.HOYO.z, 0.50, -0.02); const P1 = Object.assign(rocas[rocas.length - 1], { num: 1, cara: 1.62, inc: 0.05, giro: 0.4, ex: 0.94, ey: 0.80, ez: 0.88, tono: 0.35 });
  for (const [x, z, R] of [[-12.9, -37.2, 0.95], [-11.6, -31.4, 1.15], [-6.4, -32.2, 0.7], [-13.4, -33.6, 0.62], [-4.4, -48.1, 0.6], [15.5, -52.2, 1.2], [-20.5, -51, 1.5], [21.5, -37, 1.35], [4.5, -61, 0.9]]) pon(x, z, R, 0.3);
  const O = Float32Array.from(fino), M = RE.N + 1; for (const q of rocas) { if (q.R < 0.15) continue; const R = q.R * 0.93, n = Math.ceil(R * 1.3 / RE.PASO), ci = Math.round((q.x - RE.X0) / RE.PASO), cj = Math.round((q.z - RE.Z0) / RE.PASO); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const I = ci + i, J = cj + j; if (I < 0 || J < 0 || I > RE.N || J > RE.N) continue; const d = Math.hypot(RE.X0 + I * RE.PASO - q.x, RE.Z0 + J * RE.PASO - q.z) / R; if (d < 1) O[J * M + I] = Math.max(O[J * M + I], q.y + Math.sqrt(1 - d * d) * R * q.ey); } }
  const sombra = await med('sombras', async () => RE.sombras(O, M, RE.PASO)); await pausa(); const reb = await med('rebote', () => RE.rebote(malla, sombra, pausa)); S.progreso(0.45, 'Buscando dónde no ha dado nunca el sol');
  const error = (x, z) => { const d = Math.hypot(x - RE.CX, z - RE.CZ); return d < 33 ? 0.032 : 0.04 + (d - 33) * 0.0025; }, m = await med('mallar', () => RE.mallar(malla, error, pausa)), gSuelo = deListas(m.P, m.I); S.choque(gSuelo, { suelo: 8 });
  // para chocar con las rocas basta una versión tosca; las pequeñas se pisan sin notarlas
  const enMundo = (q, f) => new THREE.Matrix4().compose(V3(q.x, q.y, q.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(q.inc, q.giro, q.inc * 0.6)), V3(q.R * q.ex, q.R * q.ey, q.R * q.ez).multiplyScalar(f)), formas = Array.from({ length: 7 }, (_, i) => [1, 2, 3, 9].map(d => piedra(RE.dado(900 + i), d)));
  for (const q of rocas) if (q.R > 0.24) { const f = formas[Math.floor(q.tono * 6.99)][0]; S.choque(deListas(f.P, f.I), { en: enMundo(q, 1), suelo: 13 }); }
  const puntos = { sonda: V3(RE.HOYO.x - 0.9, 0, RE.HOYO.z + 0.9), piedra: V3(RE.HOYO.x, 0, RE.HOYO.z) }; for (const p of Object.values(puntos)) p.y = alto(p.x, p.z);
  if (!vivo) return { puntos };

  // ——— lo que se ve ———
  const cerca = await med('texturas', () => texturasCerca({ fino, sombra, ...reb }, pausa)); S.progreso(0.6, 'Barriendo el horizonte'); const bajo = S.calidad === 'bajo', nl = bajo ? 512 : RE.NL, H = await med('lejania', () => RE.lejania(pausa, nl)), lejos = await med('texturaLejos', async () => texturaLejos(H, RE.sombras(H, nl, RE.LADO_L / nl), nl, pausa));
  const grano = await med('grano', () => tejerGrano(bajo ? 256 : 512, pausa)); grano.anisotropy = bajo ? 2 : 8; const huella = tejerHuellas(), bandeja = tejerBandejas(), numeros = pintarNumeros(), casillas = new Uint8Array(LH * LH * 4), pisa = new THREE.DataTexture(casillas, LH, LH); pisa.magFilter = pisa.minFilter = THREE.NearestFilter; pisa.needsUpdate = true; S.progreso(0.8, 'Dejando el suelo sin pisar');
  const suelo = crearSuelo(S, { cerca, lejos, grano, huella, bandeja, pisa, numeros }), texturas = [numeros, cerca.relieve, cerca.alto, cerca.mate, lejos, grano, huella, bandeja, pisa]; S.alAcabar(() => { for (const t of texturas) t.dispose(); });
  { // el terreno, en 5 × 5 trozos para no dibujar lo que queda a la espalda
    const T = Array.from({ length: 25 }, () => []), P = m.P, I = m.I; for (let i = 0; i < I.length; i += 3) { const x = (P[I[i] * 3] + P[I[i + 1] * 3] + P[I[i + 2] * 3]) / 3, z = (P[I[i] * 3 + 2] + P[I[i + 1] * 3 + 2] + P[I[i + 2] * 3 + 2]) / 3; T[Math.min(4, Math.floor((x - RE.X0) / RE.LADO * 5)) + 5 * Math.min(4, Math.floor((z - RE.Z0) / RE.LADO * 5))].push(I[i], I[i + 1], I[i + 2]); }
    for (const t of T) { const de = new Map(), Q = [], J = t.map(i => { let j = de.get(i); if (j === undefined) { de.set(i, j = Q.length / 3); Q.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } return j; }), g = deListas(Q, J); g.computeBoundingSphere(); S.propio(new THREE.Mesh(g, suelo.suelo)); } gSuelo.dispose();
    for (const { P: Q, I: J } of RE.mallarLejos(H, nl, malla, bajo ? { porGajo: 32, anillos: 36 } : undefined)) { const g = deListas(Q, J); g.computeBoundingSphere(); S.propio(new THREE.Mesh(g, suelo.fuera)); }
  }
  { // las rocas, juntas por trozos de 32 m
    const T = new Map(), nm = new THREE.Matrix3(), v = V3(); for (const q of rocas) { const k = `${Math.floor(q.x / 32)},${Math.floor(q.z / 32)}`, t = T.get(k) || { P: [], N: [], R: [], U: [], I: [] }; T.set(k, t); const f = formas[Math.floor(q.tono * 6.99)][q.num ? 3 : q.R > 0.6 && !bajo ? 2 : q.R > 0.26 ? 1 : 0], cx = Math.sin(q.cara || 0), cz = Math.cos(q.cara || 0), lado = q.R * 1.15, g = deListas(f.P, f.I); g.applyMatrix4(enMundo(q, 1)); g.computeVertexNormals(); const b = t.P.length / 3, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { t.P.push(p.getX(i), p.getY(i), p.getZ(i)); t.N.push(n.getX(i), n.getY(i), n.getZ(i)); t.R.push(q.R, q.tono + (q.num === 1 ? 2 : 0)); if (q.num) { const u = ((p.getX(i) - q.x) * cz - (p.getZ(i) - q.z) * cx) / lado + 0.5, w = 0.5 - (p.getY(i) - q.y - q.R * q.ey * 0.18) / lado; t.U.push((q.num - 1 + lim(u, 0.02, 0.98)) / 9, lim(w, 0.02, 0.98), u > 0 && u < 1 && w > 0 && w < 1 ? n.getX(i) * cx + n.getZ(i) * cz : 0); } else t.U.push(0, 0, 0); } for (const i of f.I) t.I.push(i + b); }
    for (const t of T.values()) { const g = deListas(t.P, t.I, { normal: new THREE.Float32BufferAttribute(t.N, 3), aRoca: new THREE.Float32BufferAttribute(t.R, 2), aPinta: new THREE.Float32BufferAttribute(t.U, 3) }); g.computeBoundingSphere(); S.propio(new THREE.Mesh(g, suelo.roca)); }
  }

  // ——— el cielo: negro a mediodía ———
  const ventana = V3(...ficha.ventana).normalize(); S.cielo({ arriba: '#000002', horizonte: '#000002', abajo: '#000001', estrellas: 4200, brillo: 1.1, semilla: 7, nebulosa: { a: '#3a3f6a', b: '#6a5a80', eje: [0.72, 0.36, 0.60], fuerza: 0.10 }, ventana: ventana.toArray() });

  // ——— el sol, la Libélula y su sombra de treinta y cinco metros ———
  crearSol(S); const LX = 3.9, LZ = 3.4, LY = alto(LX, LZ), espia = espiar(S), lib = ponerLibelula(espia, { en: { x: LX, y: LY, z: LZ, ry: 0.16 }, zona: 'polo', salida: { texto: 'Subir a la Libélula' } });
  { const c = V3(LX, LY + 1.1, LZ), t = await med('silueta', () => silueta(espia.lista, S.matriz, c)); suelo.comun.tNave.value = t; suelo.comun.uNave.value.set(c.x, c.y, c.z, 1); S.alAcabar(() => t.dispose()); }

  // ——— el cuerpo del capitán, que solo se ve en su sombra ———
  const A = suelo.comun.uCuerA.value, B = suelo.comun.uCuerB.value, caja = suelo.comun.uCuerCaja.value; let fase = 0, paso = 0; const pies = V3(); const capsula = (i, a, b, r0, r1 = r0) => { A[i].set(a[0], a[1], a[2], r0); B[i].set(b[0], b[1], b[2], r1); };
  function sombraCapitan(dt) {
    const c = S.capitan, suj = bandejas.sujeta, v = Math.hypot(c.vel.x, c.vel.z); fase += v * dt * 3.6; paso += ((c.sentado ? 0 : Math.min(1, v / 3)) - paso) * (1 - Math.exp(-dt * 8)); const yaw = Math.atan2(-c.mira.x, -c.mira.z), s = Math.sin(yaw), k = Math.cos(yaw), P = suj ? pies.set(bandejas.ojo.x, alto(bandejas.ojo.x, bandejas.ojo.z), bandejas.ojo.z) : c.pos, en = (x, y, z) => [P.x + x * k + z * s, P.y + y, P.z - x * s + z * k], m = Math.sin(fase) * 0.34 * paso, h = Math.abs(Math.cos(fase)) * 0.03 * paso;
    capsula(0, en(0, 1.62 + h, 0), en(0, 1.67 + h, -0.02), 0.172); capsula(1, en(0, 1.33 + h, 0.08), en(0, 0.98 + h, 0.07), 0.262, 0.205); capsula(2, en(0.11, 0.9, 0), en(0.12, 0.06 + Math.max(0, m) * 0.2, -m), 0.10, 0.075); capsula(3, en(-0.11, 0.9, 0), en(-0.12, 0.06 + Math.max(0, -m) * 0.2, m), 0.10, 0.075); capsula(4, en(0.3, 1.36 + h, 0), en(0.37, 0.86, m * 0.8), 0.092, 0.076); capsula(5, en(-0.3, 1.36 + h, 0), en(-0.37, 0.86, -m * 0.8), 0.092, 0.076); let x0 = P.x - 0.7, x1 = P.x + 0.7, z1 = P.z + 0.5, i = 6; for (const b of bandejas.lista) if (b.puesta && b.entra && b.entra.camino === 0 && i < 10) { const e = b.mat.uniforms.uEjeX.value; capsula(i++, [b.C.x - e.x * 0.17, b.C.y, b.C.z - e.z * 0.17], [b.C.x + e.x * 0.17, b.C.y, b.C.z + e.z * 0.17], 0.27); x0 = Math.min(x0, b.C.x - 0.6); x1 = Math.max(x1, b.C.x + 0.6); z1 = Math.max(z1, b.C.z + 0.5); } for (; i < 10; i++) A[i].w = 0; caja.set((x0 + x1) / 2, z1, (x1 - x0) / 2, 0);
  }

  // ——— pisadas: sin viento, ahí se quedan. Las tuyas se guardan de una visita a otra; las de ella llevan ochocientos ciclos ———
  const polvo = crearPolvo(S, suelo, alto, bajo ? 500 : 1400); const marca = (x, z, ang, tipo) => { const u = (x - (RE.X0 - RE.PASO / 2)) * CELDA, v = (z - (RE.Z0 - RE.PASO / 2)) * CELDA, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= LH || j >= LH) return -1; const o = (j * LH + i) * 4; casillas[o] = (u - i) * 255; casillas[o + 1] = (v - j) * 255; casillas[o + 2] = ((ang / 6.2831853) % 1 + 1) % 1 * 255; casillas[o + 3] = tipo; pisa.needsUpdate = true; return o / 4; };
  { const C = new THREE.CatmullRomCurve3([[9.5, 1.5], [7.4, -5], [6.9, -11.6], [7.6, -18], [9.4, -24.6], [11.2, -30], [13.2, -35.4], [14, -41], [13.4, -46.4], [12.2, -51.5], [12.6, -55.8], [10.8, -54.2], [6.6, -51.9], [1.6, -50.6], [-2.6, -50.8], [-2.9, -48.4], [-2.3, -45.2], [-0.4, -41.4], [0.8, -38.6], [-0.6, -37.3], [-3.2, -36.6], [-7, -35.0], [-9.4, -33.4], [-10.4, -33.9]].map(([x, z]) => V3(x, 0, z)), false, 'centripetal'), L = C.getLength(), q = RE.dado(200), p = V3(); for (let d = 0; d < L; d += 0.95 + 0.25 * q()) { C.getPointAt(Math.min(1, d / L), p); marca(p.x + (q() - 0.5) * 0.16, p.z + (q() - 0.5) * 0.16, q() * 6.28, 4); } for (let i = 0; i < 26; i++) { const a = q() * 6.28, d = 0.95 + 0.55 * q(); marca(RE.HOYO.x + Math.cos(a) * d, RE.HOYO.z + Math.sin(a) * d, q() * 6.28, 4); } }
  const MAX = 1200, rastro = []; const apunta = (o) => { if (o < 0) return; rastro.push(o & 255, o >> 8 & 255, o >> 16 & 255, casillas[o * 4], casillas[o * 4 + 1], casillas[o * 4 + 2], casillas[o * 4 + 3]); if (rastro.length > MAX * 7) rastro.splice(0, rastro.length - MAX * 7); };
  if (typeof S.estado.huellas === 'string') { try { const b = atob(S.estado.huellas); for (let i = 0; i + 6 < b.length; i += 7) { const o = b.charCodeAt(i) | b.charCodeAt(i + 1) << 8 | b.charCodeAt(i + 2) << 16; if (o < LH * LH) { for (let k = 0; k < 4; k++) casillas[o * 4 + k] = b.charCodeAt(i + 3 + k); for (let k = 0; k < 7; k++) rastro.push(b.charCodeAt(i + k)); } } } catch { /* unas huellas menos */ } }
  const guardaHuellas = () => { let t = ''; for (let i = 0; i < rastro.length; i += 4096) t += String.fromCharCode(...rastro.slice(i, i + 4096)); S.estado.huellas = btoa(t); }; S.alAcabar(() => { guardaHuellas(); S.guardar(); });
  S.alPisar(({ quien, en, yaw, pie, fuerza }) => { const s = Math.sin(yaw), c = Math.cos(yaw), gato = quien === 'gato', l = gato ? 0 : 0.105 * pie, x = en.x + c * l, z = en.z - s * l; apunta(marca(x, z, yaw, gato ? 3 : pie > 0 ? 2 : 1)); if (gato) polvo.salta(x, z, 0, 0, 2, 0.35); else polvo.salta(x, z, S.capitan.vel.x * 0.14, S.capitan.vel.z * 0.14, bajo ? 6 : 16, 0.55 + 0.5 * (fuerza ?? 0.6)); });

  // ——— la luz de lo que se mueve, y la del ojo ———
  const reE = (x, z) => { const i = Math.round((x - RE.X0) / RE.PK), j = Math.round((z - RE.Z0) / RE.PK); return i < 0 || j < 0 || i > RE.K || j > RE.K ? 0.012 : reb.luz[j * (RE.K + 1) + i]; }, solEn = p => { const i = Math.round((p.x - RE.X0) / RE.PASO), j = Math.round((p.z - RE.Z0) / RE.PASO); if (i < 0 || j < 0 || i > RE.N || j > RE.N) return 1; const o = j * M + i; return suave(sombra.baja[o], Math.max(sombra.alta[o], sombra.baja[o] + 0.02), p.y); };
  const sol = V3(...S.lineal('#fff0dd')).multiplyScalar(5.5); const alumbra = (p, a, d) => { const s = solEn(p), e = reE(p.x, p.z), f = 0.0035 + e * 0.6; for (let i = 0; i < 6; i++) a[i].set(f * sol.x * 0.5, f * sol.y * 0.5, f * sol.z * 0.55); a[4].addScaledVector(sol, s * RE.SOL[2] * 0.85); a[2].addScaledVector(sol, s * RE.SOL[1] + e * 0.3 + s * 0.012); a[5].addScaledVector(sol, e * 0.8 + s * 0.012); a[3].addScaledVector(sol, s * 0.02); d.set(RE.SOL[0], RE.SOL[1], RE.SOL[2], s * 0.9); return true; }; S.alumbra(alumbra);

  // ——— por dónde corre un rayo: el relieve punto a punto, y las rocas ———
  const duras = rocas.filter(q => q.R > 0.2 && q.num !== 1).map(q => ({ I: enMundo(q, 0.9).invert(), c: V3(q.x, q.y, q.z), r: q.R * 1.35 })), vo = V3(), vd = V3();
  function marcha(o, d, max, n = null) {
    let t = 0.04, a = 0, L = max; for (let k = 0; k < 500 && t < max; k++) { const x = o.x + d.x * t, z = o.z + d.z * t; if (x < RE.X0 || z < RE.Z0 || x > RE.X0 + RE.LADO || z > RE.Z0 + RE.LADO) break; const h = o.y + d.y * t - RE.altura(fino, x, z); if (h < 0) { let b = t; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (o.y + d.y * m < RE.altura(fino, o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } L = b; if (n) { const X = o.x + d.x * b, Z = o.z + d.z * b, e = 0.18; n.set(RE.altura(fino, X - e, Z) - RE.altura(fino, X + e, Z), 2 * e, RE.altura(fino, X, Z - e) - RE.altura(fino, X, Z + e)).normalize(); } break; } a = t; t += lim(h * 0.4, 0.05, 1.6); }
    for (const q of duras) { vo.subVectors(q.c, o); const s = vo.dot(d); if (s < 0 || s - q.r > L || vo.lengthSq() - s * s > q.r * q.r) continue; vo.copy(o).applyMatrix4(q.I); const c = vo.lengthSq() - 1; vd.copy(d).applyMatrix3(m3.setFromMatrix4(q.I)); const A2 = vd.lengthSq(), B2 = vo.dot(vd), D2 = B2 * B2 - A2 * c; if (D2 < 0) continue; const u = (-B2 - Math.sqrt(D2)) / A2; if (u > 0.05 && u < L) { L = u; if (n) n.copy(vo).addScaledVector(vd, u).applyMatrix3(m3.transpose()).normalize(); } } return L;
  }
  const m3 = new THREE.Matrix3(), piedra1 = { centro: V3(P1.x, P1.y + 0.02, P1.z), radio: 0.43, da(k, rgb, d) { this.k = k; if (d) this.de.copy(d).negate(); }, k: 0, de: V3(1, 0.1, 0) }, bandejas = crearBandejas(S, { suelo, alto, solEn, marcha, alumbra, diana: piedra1 });
  crearEscarcha(S, suelo, { hielo: reb.hielo, alto, n: bajo ? 350 : 1500, libre: (x, z) => { for (const q of rocas) if ((q.x - x) ** 2 + (q.z - z) ** 2 < (q.R * 1.05) ** 2) return false; return Math.hypot(x - RE.HOYO.x, z - RE.HOYO.z) > 1.3 || Math.random() < 0; } }); const traje = crearTraje(S, suelo); bandejas.soloEspejo.push(traje.malla);
  S.limite({ centro: { x: 0, y: 0, z: -38 }, radio: 52, blando: 9 }); console.info('[ceniza]', JSON.stringify(tiempos), m.I.length / 3, 'triángulos', rocas.length, 'rocas');
  return { puntos, piezas: { suelo, marca, solEn, alto, marcha, bandejas, polvo, piedra1, lib }, actualizar(dt) { bandejas.actualizar(dt); sombraCapitan(dt); traje.frente.copy(S.capitan.mira); polvo.paso(dt); } };
}
