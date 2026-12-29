// ceniza.js · El polo de Ceniza: un cráter de 60 m con el borde al sol y el fondo a oscuras desde siempre. Ahí abajo, una sonda mide una piedra.
// El suelo lo pinta ceniza/suelo.js con la forma de ceniza/relieve.js; las bandejas que llevan la luz están en ceniza/bandejas.js. Lo que es solo números lo hace ceniza/cuentas.js en otro hilo, mientras dura el viaje.
import * as THREE from 'three';
import * as RE from './ceniza/relieve.js';
import { aparte } from '../motor/aparte.js';
import { texturaGrano, texturaHuellas, texturaBandejas, pintarNumeros } from './ceniza/grano.js';
import { crearSuelo, texturasCerca, texturaLejos, piedra, CELDA, LH, CUERPOS } from './ceniza/suelo.js';
import { ponerLibelula } from '../motor/libelula.js';
import { crearBandejas } from './ceniza/bandejas.js';
import { crearMochila, crearAlfombra } from './ceniza/utiles.js';
import { crearSol, espiar, silueta, crearPolvo, crearEscarcha, crearTraje } from './ceniza/cosas.js';

export const ficha = {
  id: 'ceniza', nombre: 'El polo de Ceniza', clase: 'sitio', mundo: 'ceniza', gravedad: 0.38, entorno: 'propio', vacio: true, polvo: 0, rayos: 4, huellas: true, ventana: [0.30, 0.86, -0.41],
  entrada: { x: 0.07, y: 0, z: 0.06, yaw: 0 }, fondo: -40, andar: 2.9, correr: 5.2,
};
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const deListas = (P, I, extra = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new (Array.isArray(P) ? THREE.Float32BufferAttribute : THREE.BufferAttribute)(P, 3)); g.setIndex(Array.isArray(I) ? I : new THREE.BufferAttribute(I, 1)); for (const k in extra) g.setAttribute(k, extra[k]); return g; };
const cuentas = aparte(new URL('./ceniza/cuentas.js', import.meta.url), () => import('./ceniza/cuentas.js')), tamanos = calidad => calidad === 'bajo' ? { nl: 512, ng: 256 } : { nl: RE.NL, ng: 512 };
export const adelanta = ({ calidad }) => { const { nl, ng } = tamanos(calidad); cuentas.pide('cerca').pide('dibujos').pide('lejos', nl).pide('grano', ng); };

export async function construir(S) {
  const pausa = S.respiro, vivo = !S.horno, tiempos = {}, med = async (n, f) => { const t = performance.now(), r = await f(); tiempos[n] = Math.round(performance.now() - t); return r; };
  S.zona('polo', { nombre: 'El polo de Ceniza', caja: [[-110, -30, -160], [110, 60, 70]], eco: 0, exterior: true, centro: [1.6, 1.5, -0.6] });
  S.sol({ dir: RE.SOL, color: '#fff0dd', fuerza: 3, grosor: 1.3 }); S.ambiente({ cielo: '#8f9bc8', suelo: '#8a8a92', fuerza: 0.05, minimo: 0.018 }); S.exposicion(0.54, 2.9);

  // ——— el relieve ———
  cuentas.respiro = pausa; if (vivo) adelanta(S); S.progreso(0.05, 'Levantando el cráter'); const m = await med('cerca', () => cuentas.da('cerca')), { malla, fino, rocas, sombra, luz, hielo } = m; S.progreso(0.45, 'Buscando dónde no ha dado nunca el sol'); const alto = (x, z) => RE.altura(malla, x, z), M = RE.N + 1, P1 = rocas.find(q => q.num === 1), banco = rocas.at(-1), gSuelo = deListas(m.P, m.I); S.choque(gSuelo, { suelo: 8 });
  // para chocar con las rocas basta una versión tosca; las pequeñas se pisan sin notarlas
  const enMundo = (q, f) => new THREE.Matrix4().compose(V3(q.x, q.y, q.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(q.inc, q.giro, q.inc * 0.6)), V3(q.R * q.ex, q.R * q.ey, q.R * q.ez).multiplyScalar(f)), formas = Array.from({ length: 7 }, (_, i) => [1, 2, 3, 9].map(d => piedra(RE.dado(900 + i), d)));
  for (const q of rocas) if (q.R > 0.24) { const f = formas[Math.floor(q.tono * 6.99)][0]; S.choque(deListas(f.P, f.I), { en: enMundo(q, 1), suelo: 13 }); }
  const puntos = { sonda: V3(RE.HOYO.x - 0.48, 0, RE.HOYO.z + 0.375), piedra: V3(RE.HOYO.x, 0, RE.HOYO.z), mochila: V3(-1.32, 0, -2.25), abierta: V3(-8.0, 0, -35.7), gato: V3(-7.7, 0, -33.6) }; for (const p of Object.values(puntos)) p.y = alto(p.x, p.z);
  // la Libélula va antes de lo demás: es lo único que pasa por el horno
  const LX = 3.9, LZ = 3.4, LY = alto(LX, LZ), espia = espiar(S), lib = ponerLibelula(espia, { en: { x: LX, y: LY, z: LZ, ry: 0.16 }, zona: 'polo', salida: { texto: 'Subir a la Libélula' } });
  if (!vivo) return { puntos };

  // ——— lo que se ve ———
  const bajo = S.calidad === 'bajo', { nl, ng } = tamanos(S.calidad), cerca = texturasCerca(m), { huella: hu, bandeja: ba } = await med('dibujos', () => cuentas.da('dibujos')); S.progreso(0.6, 'Barriendo el horizonte'); const { H, R } = await med('lejos', () => cuentas.da('lejos', nl)), lejos = texturaLejos(R, nl);
  const grano = texturaGrano(await med('grano', () => cuentas.da('grano', ng)), ng); cuentas.respiro = null; grano.anisotropy = bajo ? 2 : 8; const huella = texturaHuellas(hu), bandeja = texturaBandejas(ba), numeros = pintarNumeros(), casillas = new Uint8Array(LH * LH * 4), pisa = new THREE.DataTexture(casillas, LH, LH); pisa.magFilter = pisa.minFilter = THREE.NearestFilter; pisa.needsUpdate = true; S.progreso(0.8, 'Dejando el suelo sin pisar');
  const suelo = crearSuelo(S, { cerca, lejos, grano, huella, bandeja, pisa, numeros }), texturas = [numeros, cerca.relieve, cerca.alto, cerca.mate, lejos, grano, huella, bandeja, pisa]; S.alAcabar(() => { for (const t of texturas) t.dispose(); });
  { // el terreno, en 5 × 5 trozos para no dibujar lo que queda a la espalda
    for (const { P, I } of m.trozos) { const g = deListas(P, I); g.computeBoundingSphere(); S.propio(new THREE.Mesh(g, suelo.suelo)); } gSuelo.dispose();
    for (const { P: Q, I: J } of RE.mallarLejos(H, nl, malla, bajo ? { porGajo: 32, anillos: 36 } : undefined)) { const g = deListas(Q, J); g.computeBoundingSphere(); S.propio(new THREE.Mesh(g, suelo.fuera)); }
  }
  { // las rocas, juntas por trozos de 32 m
    const T = new Map(), nm = new THREE.Matrix3(), v = V3(); for (const q of rocas) { const k = `${Math.floor(q.x / 32)},${Math.floor(q.z / 32)}`, t = T.get(k) || { P: [], N: [], R: [], U: [], I: [] }; T.set(k, t); const f = formas[Math.floor(q.tono * 6.99)][q.num ? 3 : q.R > 0.6 && !bajo ? 2 : q.R > 0.26 ? 1 : 0], cx = Math.sin(q.cara || 0), cz = Math.cos(q.cara || 0), lado = q.R * 1.15, g = deListas(f.P, f.I); g.applyMatrix4(enMundo(q, 1)); g.computeVertexNormals(); const b = t.P.length / 3, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { t.P.push(p.getX(i), p.getY(i), p.getZ(i)); t.N.push(n.getX(i), n.getY(i), n.getZ(i)); t.R.push(q.R, q.tono + (q.num === 1 ? 2 : 0)); if (q.num) { const u = ((p.getX(i) - q.x) * cz - (p.getZ(i) - q.z) * cx) / lado + 0.5, w = 0.5 - (p.getY(i) - q.y - q.R * q.ey * 0.18) / lado; t.U.push((q.num - 1 + lim(u, 0.02, 0.98)) / 9, lim(w, 0.02, 0.98), u > 0 && u < 1 && w > 0 && w < 1 ? n.getX(i) * cx + n.getZ(i) * cz : 0); } else t.U.push(0, 0, 0); } for (const i of f.I) t.I.push(i + b); }
    for (const t of T.values()) { const g = deListas(t.P, t.I, { normal: new THREE.Float32BufferAttribute(t.N, 3), aRoca: new THREE.Float32BufferAttribute(t.R, 2), aPinta: new THREE.Float32BufferAttribute(t.U, 3) }); g.computeBoundingSphere(); S.propio(new THREE.Mesh(g, suelo.roca)); }
  }

  // ——— el cielo: negro a mediodía ———
  const ventana = V3(...ficha.ventana).normalize(); S.cielo({ arriba: '#000002', horizonte: '#000002', abajo: '#000001', estrellas: 4200, brillo: 1.1, semilla: 7, nebulosa: { a: '#3a3f6a', b: '#6a5a80', eje: [0.72, 0.36, 0.60], fuerza: 0.10 }, ventana: ventana.toArray() });

  // ——— el sol, la Libélula y su sombra de treinta y cinco metros ———
  crearSol(S);
  const mochila = crearMochila(S, alto); if (!S.estado.mochila) mochila.apoya(puntos.mochila.x, puntos.mochila.z, 0.42); const alfombra = crearAlfombra(S, alto, { uno: (...a) => polvo.uno(...a) }, { x: LX + 1.95, z: LZ - 0.98, arriba: LY + 2.42 }); espia.lista.push([alfombra.caja[0], alfombra.caja[1], 1]);
  { const c = V3(LX, LY + 1.1, LZ), t = await med('silueta', () => silueta(espia.lista, S.matriz, c)); suelo.comun.tNave.value = t; suelo.comun.uNave.value.set(c.x, c.y, c.z, 1); S.alAcabar(() => t.dispose()); }

  // ——— el cuerpo del capitán, que solo se ve en su sombra ———
  const A = suelo.comun.uCuerA.value, B = suelo.comun.uCuerB.value, caja = suelo.comun.uCuerCaja.value; let fase = 0, paso = 0; const pies = V3(), cA = V3(), cB = V3(), sombras = { gato: null, sonda: null }, FORMA = { gato: [[0, 0.17, -0.13, 0.085, 0, 0.19, 0.12, 0.08], [0, 0.27, 0.2, 0.062, 0, 0.29, 0.22, 0.058]], sonda: [[0, 0.30, 0, 0.17, 0, 0.72, 0, 0.19], [0, 0.95, 0, 0.12, 0, 1.12, 0, 0.11]] }; const capsula = (i, a, b, r0, r1 = r0) => { A[i].set(a[0], a[1], a[2], r0); B[i].set(b[0], b[1], b[2], r1); };
  function sombraCapitan(dt) {
    const c = S.capitan, suj = bandejas.sujeta, v = Math.hypot(c.vel.x, c.vel.z); fase += v * dt * 3.6; paso += ((c.sentado ? 0 : Math.min(1, v / 3)) - paso) * (1 - Math.exp(-dt * 8)); const yaw = Math.atan2(-c.mira.x, -c.mira.z), s = Math.sin(yaw), k = Math.cos(yaw), P = suj ? pies.set(bandejas.ojo.x, alto(bandejas.ojo.x, bandejas.ojo.z), bandejas.ojo.z) : c.pos, en = (x, y, z) => [P.x + x * k + z * s, P.y + y, P.z - x * s + z * k], m = Math.sin(fase) * 0.34 * paso, h = Math.abs(Math.cos(fase)) * 0.03 * paso;
    capsula(0, en(0, 1.62 + h, 0), en(0, 1.67 + h, -0.02), 0.172); capsula(1, en(0, 1.33 + h, 0.08), en(0, 0.98 + h, 0.07), 0.262, 0.205); capsula(2, en(0.11, 0.9, 0), en(0.12, 0.06 + Math.max(0, m) * 0.2, -m), 0.10, 0.075); capsula(3, en(-0.11, 0.9, 0), en(-0.12, 0.06 + Math.max(0, -m) * 0.2, m), 0.10, 0.075); capsula(4, en(0.3, 1.36 + h, 0), en(0.37, 0.86, m * 0.8), 0.092, 0.076); capsula(5, en(-0.3, 1.36 + h, 0), en(-0.37, 0.86, -m * 0.8), 0.092, 0.076); let x0 = P.x - 0.7, x1 = P.x + 0.7, z1 = P.z + 0.5, i = 6; for (const q of ['gato', 'sonda']) { const o = sombras[q]; for (const c of FORMA[q]) { if (o?.visible) { cA.fromArray(c).applyMatrix4(o.matrixWorld); cB.fromArray(c, 4).applyMatrix4(o.matrixWorld); A[i].set(cA.x, cA.y, cA.z, c[3]); B[i].set(cB.x, cB.y, cB.z, c[7]); x0 = Math.min(x0, cA.x - 0.4); x1 = Math.max(x1, cA.x + 0.4); z1 = Math.max(z1, cA.z + 0.4); } else A[i].w = 0; i++; } } if (mochila.dePie) { const p = mochila.malla.position; capsula(i++, [p.x - 0.06, p.y + 0.02, p.z], [p.x + 0.06, p.y - 0.02, p.z], 0.36); x0 = Math.min(x0, p.x - 0.5); x1 = Math.max(x1, p.x + 0.5); z1 = Math.max(z1, p.z + 0.3); } for (const b of bandejas.lista) if (b.puesta && b.entra && b.entra.camino === 0 && i < CUERPOS) { const e = b.mat.uniforms.uEjeX.value; capsula(i++, [b.C.x - e.x * 0.17, b.C.y, b.C.z - e.z * 0.17], [b.C.x + e.x * 0.17, b.C.y, b.C.z + e.z * 0.17], 0.27); x0 = Math.min(x0, b.C.x - 0.6); x1 = Math.max(x1, b.C.x + 0.6); z1 = Math.max(z1, b.C.z + 0.5); } for (; i < CUERPOS; i++) A[i].w = 0; caja.set((x0 + x1) / 2, z1, (x1 - x0) / 2, 0);
  }

  // ——— pisadas: sin viento, ahí se quedan. Las tuyas se guardan de una visita a otra; las de ella llevan ahí treinta y siete ciclos ———
  const polvo = crearPolvo(S, suelo, alto, bajo ? 500 : 1400); const marca = (x, z, ang, tipo) => { const u = (x - (RE.X0 - RE.PASO / 2)) * CELDA, v = (z - (RE.Z0 - RE.PASO / 2)) * CELDA, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= LH || j >= LH) return -1; const o = (j * LH + i) * 4; casillas[o] = (u - i) * 255; casillas[o + 1] = (v - j) * 255; casillas[o + 2] = ((ang / 6.2831853) % 1 + 1) % 1 * 255; casillas[o + 3] = tipo; pisa.needsUpdate = true; return o / 4; };
  { const q = RE.dado(200), p = V3(), sigue = l => { const C = new THREE.CatmullRomCurve3(l.map(([x, z]) => V3(x, 0, z)), false, 'centripetal'), L = C.getLength(); for (let d = 0; d < L; d += 0.95 + 0.25 * q()) { C.getPointAt(Math.min(1, d / L), p); marca(p.x + (q() - 0.5) * 0.16, p.z + (q() - 0.5) * 0.16, q() * 6.28, 4); } };
    sigue([[9.5, 1.5], [7.4, -5], [6.9, -11.6], [7.6, -18], [9.4, -24.6], [11.2, -30], [13.2, -35.4], [14, -41], [13.4, -46.4], [12.2, -51.5], [12.6, -55.8], [10.8, -54.2], [6.6, -51.9], [1.6, -50.6], [-2.6, -50.8], [-2.9, -48.4], [-2.3, -45.2], [-0.4, -41.4], [0.8, -38.6], [-0.6, -37.3], [-3.2, -36.6], [-7, -35.0], [-9.4, -33.4], [-10.4, -33.9]]);
    // y dos veces hasta el rellano del sol, de ida y de vuelta, para comprobar si se veía
    sigue([[13.0, -56.2], [14.6, -59.6], [15.4, -63.2], [14.6, -66.7], [11.4, -69.0], [7.4, -70.7], [3.6, -71.6], [1.1, -71.7]]); sigue([[13.4, -55.6], [15.6, -59.4], [16.2, -63.4], [15.2, -67.3], [11.6, -69.6], [7.3, -71.2], [3.4, -72.1], [1.0, -72.3]]); for (let i = 0; i < 26; i++) { const a = q() * 6.28, d = 0.95 + 0.55 * q(); marca(RE.HOYO.x + Math.cos(a) * d, RE.HOYO.z + Math.sin(a) * d, q() * 6.28, 4); } }
  const MAX = 1200, rastro = []; const apunta = (o) => { if (o < 0) return; rastro.push(o & 255, o >> 8 & 255, o >> 16 & 255, casillas[o * 4], casillas[o * 4 + 1], casillas[o * 4 + 2], casillas[o * 4 + 3]); if (rastro.length > MAX * 7) rastro.splice(0, rastro.length - MAX * 7); };
  if (typeof S.estado.huellas === 'string') { try { const b = atob(S.estado.huellas); for (let i = 0; i + 6 < b.length; i += 7) { const o = b.charCodeAt(i) | b.charCodeAt(i + 1) << 8 | b.charCodeAt(i + 2) << 16; if (o < LH * LH) { for (let k = 0; k < 4; k++) casillas[o * 4 + k] = b.charCodeAt(i + 3 + k); for (let k = 0; k < 7; k++) rastro.push(b.charCodeAt(i + k)); } } } catch { /* unas huellas menos */ } }
  const guardaHuellas = () => { let t = ''; for (let i = 0; i < rastro.length; i += 4096) t += String.fromCharCode(...rastro.slice(i, i + 4096)); S.estado.huellas = btoa(t); }; S.alAcabar(() => { guardaHuellas(); S.guardar(); });
  S.alPisar(({ quien, en, yaw, pie, fuerza }) => { const s = Math.sin(yaw), c = Math.cos(yaw), gato = quien === 'gato', l = gato ? 0 : 0.105 * pie, x = en.x + c * l, z = en.z - s * l; apunta(marca(x, z, yaw, gato ? 3 : pie > 0 ? 2 : 1)); if (gato) polvo.salta(x, z, 0, 0, 2, 0.35); else polvo.salta(x, z, S.capitan.vel.x * 0.14, S.capitan.vel.z * 0.14, bajo ? 6 : 16, 0.55 + 0.5 * (fuerza ?? 0.6)); });

  // ——— la luz de lo que se mueve, y la del ojo ———
  const reE = (x, z) => { const i = Math.round((x - RE.X0) / RE.PK), j = Math.round((z - RE.Z0) / RE.PK); return i < 0 || j < 0 || i > RE.K || j > RE.K ? 0.012 : luz[j * (RE.K + 1) + i]; }, solEn = p => { const i = Math.round((p.x - RE.X0) / RE.PASO), j = Math.round((p.z - RE.Z0) / RE.PASO); if (i < 0 || j < 0 || i > RE.N || j > RE.N) return 1; const o = j * M + i; return suave(sombra.baja[o], Math.max(sombra.alta[o], sombra.baja[o] + 0.02), p.y); };
  const sol = V3(...S.lineal('#fff0dd')).multiplyScalar(5.5); const alumbra = (p, a, d) => { const s = solEn(p), e = reE(p.x, p.z), f = 0.0035 + e * 0.6; for (let i = 0; i < 6; i++) a[i].set(f * sol.x * 0.5, f * sol.y * 0.5, f * sol.z * 0.55); a[4].addScaledVector(sol, s * RE.SOL[2] * 0.5); a[2].addScaledVector(sol, s * RE.SOL[1] + e * 0.3 + s * 0.012); a[5].addScaledVector(sol, e * 0.8 + s * 0.012); a[3].addScaledVector(sol, s * 0.02); d.set(RE.SOL[0], RE.SOL[1], RE.SOL[2], s * 0.9); return true; }; S.alumbra(alumbra);

  // ——— por dónde corre un rayo: el relieve punto a punto, y las rocas ———
  const duras = rocas.filter(q => q.R > 0.2 && q.num !== 1).map(q => ({ I: enMundo(q, 0.9).invert(), c: V3(q.x, q.y, q.z), r: q.R * 1.35 })), vo = V3(), vd = V3();
  function marcha(o, d, max, n = null) {
    let t = 0.04, a = 0, L = max; for (let k = 0; k < 500 && t < max; k++) { const x = o.x + d.x * t, z = o.z + d.z * t; if (x < RE.X0 || z < RE.Z0 || x > RE.X0 + RE.LADO || z > RE.Z0 + RE.LADO) break; const h = o.y + d.y * t - RE.altura(fino, x, z); if (h < 0) { let b = t; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (o.y + d.y * m < RE.altura(fino, o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } L = b; if (n) { const X = o.x + d.x * b, Z = o.z + d.z * b, e = 0.18; n.set(RE.altura(fino, X - e, Z) - RE.altura(fino, X + e, Z), 2 * e, RE.altura(fino, X, Z - e) - RE.altura(fino, X, Z + e)).normalize(); } break; } a = t; t += lim(h * 0.4, 0.05, 1.6); }
    for (const q of duras) { vo.subVectors(q.c, o); const s = vo.dot(d); if (s < 0 || s - q.r > L || vo.lengthSq() - s * s > q.r * q.r) continue; vo.copy(o).applyMatrix4(q.I); const c = vo.lengthSq() - 1; vd.copy(d).applyMatrix3(m3.setFromMatrix4(q.I)); const A2 = vd.lengthSq(), B2 = vo.dot(vd), D2 = B2 * B2 - A2 * c; if (D2 < 0) continue; const u = (-B2 - Math.sqrt(D2)) / A2; if (u > 0.05 && u < L) { L = u; if (n) n.copy(vo).addScaledVector(vd, u).applyMatrix3(m3.transpose()).normalize(); } } return L;
  }
  const m3 = new THREE.Matrix3(), piedra1 = { centro: V3(P1.x, P1.y + 0.02, P1.z), radio: 0.43, da(k, rgb, d) { this.k = k; if (d) this.de.copy(d).negate(); }, k: 0, de: V3(1, 0.1, 0) }, bandejas = crearBandejas(S, { suelo, alto, solEn, marcha, alumbra, diana: piedra1 });
  crearEscarcha(S, suelo, { hielo, alto, n: bajo ? 350 : 1500, libre: (x, z) => { for (const q of rocas) if ((q.x - x) ** 2 + (q.z - z) ** 2 < (q.R * 1.05) ** 2) return false; return Math.hypot(x - RE.HOYO.x, z - RE.HOYO.z) > 1.3 || Math.random() < 0; } }); const traje = crearTraje(S, suelo); bandejas.soloEspejo.push(traje.malla);

  // ——— la piedra 1: la luz le va quitando la escarcha, y lo que se suelta salta en chispas ———
  const UR = suelo.roca.uniforms, tibia = { k: +S.estado.deshielo || 0, con: false, cuenta: 0, pon(k) { tibia.k = k; UR.uDeshielo.value = k; if (k > 0 && !tibia.con && !S.estado.luzDe) UR.uLuzDe.value.set(0.96, 0.05, -0.27).normalize(); } }, chispa = V3(), eje1 = V3(P1.R * P1.ex, P1.R * P1.ey, P1.R * P1.ez); UR.uDeshielo.value = tibia.k; if (Array.isArray(S.estado.luzDe)) UR.uLuzDe.value.fromArray(S.estado.luzDe);
  // la primera luz del hoyo: lo que rebota en la piedra alumbra alrededor, y crece según se entera
  const brasa = S.luzViva({ x: P1.x, y: P1.y + 0.9, z: P1.z, color: '#ffcf9e', fuerza: 0, alcance: 10 });
  function deshiela(dt) {
    const da = bandejas.enPiedra || 0, con = da > 0.2, meta = con ? (0.12 + 0.5 * tibia.k) * Math.min(1.2, da / 0.9) : 0; brasa.fuerza += (meta - brasa.fuerza) * (1 - Math.exp(-dt * (con ? 0.9 : 5))); brasa.x += (P1.x + piedra1.de.x * 0.95 - brasa.x) * Math.min(1, dt * 6); brasa.z += (P1.z + piedra1.de.z * 0.95 - brasa.z) * Math.min(1, dt * 6); if (con !== tibia.con) { tibia.con = con; S.emitir('piedra', { paso: con ? 'luz' : 'sombra', k: tibia.k }); } if (!con || tibia.k >= 1) return; UR.uLuzDe.value.lerp(piedra1.de, 1 - Math.exp(-dt * (tibia.k < 0.05 ? 30 : 1.5))).normalize(); tibia.k = Math.min(1, tibia.k + dt / 24 * Math.min(1, da / 0.6)); UR.uDeshielo.value = tibia.k; tibia.cuenta += dt * (bajo ? 14 : 34);
    while (tibia.cuenta > 1) { tibia.cuenta--; for (let i = 0; i < 12; i++) { chispa.set(Math.random() * 2 - 1, Math.random() * 1.6 - 0.6, Math.random() * 2 - 1).normalize(); if (Math.abs(chispa.dot(UR.uLuzDe.value) * 0.5 + 0.5 - 1.22 + tibia.k * 1.12) < 0.09) break; } const v = 0.10 + 0.42 * Math.random(), up = 0.25 + 0.65 * Math.random(); polvo.uno(P1.x + chispa.x * eje1.x * 0.95, P1.y + chispa.y * eje1.y * 0.95, P1.z + chispa.z * eje1.z * 0.95, chispa.x * v, chispa.y * v * 0.5 + up, chispa.z * v, 2 * up / 3.728 + 0.12 + (Math.random() < 0.3 ? 10 : 0)); }
    if (tibia.k >= 1) { S.estado.deshielo = 1; S.estado.luzDe = UR.uLuzDe.value.toArray().map(v => +v.toFixed(4)); S.guardar(); S.emitir('piedra', { paso: 'tibia', k: 1 }); }
  }
  const cima = P1.y + P1.R * P1.ey * 0.86; puntos.tibia = V3(P1.x, cima, P1.z); const asiento = S.asiento({ id: 'piedra-banco', en: { x: banco.x, y: banco.y + banco.R * banco.ey * 0.88, z: banco.z }, mira: { x: P1.x, y: P1.y + 0.5, z: P1.z }, texto: 'Sentarse a esperar', radio: 1.9 });
  S.limite({ centro: { x: 0, y: 0, z: -38 }, radio: 52, blando: 9 }); console.info('[ceniza]', JSON.stringify(tiempos), m.I.length / 3, 'triángulos', rocas.length, 'rocas');
  return { puntos, piezas: { suelo, marca, solEn, alto, marcha, bandejas, polvo, piedra1, lib, mochila, alfombra, sombras, tibia, asiento }, actualizar(dt) { bandejas.actualizar(dt); deshiela(dt); alfombra.paso(dt); sombraCapitan(dt); traje.frente.copy(S.capitan.mira); polvo.paso(dt); } };
}
