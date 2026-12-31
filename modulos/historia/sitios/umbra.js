// umbra.js · La cara oculta de Umbra: dunas de ceniza casi negra donde no hay viento, un cielo sin un ruido y siete cosas que no pintan nada allí.
// Lo soñado solo se ve de reojo. Hay un sitio y dos maneras de verlo: despierto (ceniza negra, sol a ras, ni un sonido) y dormido (el Atlas por dentro: papel, lápiz y tinta).
//   relieve · la forma    texturas, sombra, suelo · la ceniza y su luz    cielo · el sol y el cielo de papel    cosas · lo de verdad    sonadas, vaso · lo que no se sabe
//   dibujo, mano · cómo se ve todo en sueños    sueno · dormirse, la puerta, la escalera y la tinta    dosel · un mundo que solo se ve de lado    polvo · huellas, polvo y sombras de quien pasa
import * as THREE from 'three';
import * as RE from './umbra/relieve.js';
import { tejerHuellas, texturaGrano, texturasCerca, texturasLejos } from './umbra/texturas.js';
import { espiar, siluetas, contactos } from './umbra/sombra.js';
import { crearSuelo, LH } from './umbra/suelo.js';
import { crearSol, pintarAtlas, crearCieloSueno } from './umbra/cielo.js';
import { ponerCosas, FICHAS, hojaDe, hojaRepaso } from './umbra/cosas.js';
import { crearDibujo } from './umbra/dibujo.js';
import { crearSonadas, ponHaciaPuerta } from './umbra/sonadas.js';
import { crearSueno } from './umbra/sueno.js';
import { crearDosel } from './umbra/dosel.js';
import { crearResplandor } from './umbra/resplandor.js';
import { crearPolvo, crearHuellas, crearSombras } from './umbra/polvo.js';
import { piedra } from '../motor/formas.js';
import { aparte } from '../motor/aparte.js';

export const ficha = {
  id: 'umbra', nombre: 'La cara oculta de Umbra', clase: 'sitio', mundo: 'umbra', gravedad: 0.171, entorno: 'propio', vacio: true, polvo: 0, huellas: true, ventana: [0.56, 0.24, -0.79],
  entrada: { x: 0.8, y: 0.6, z: 7.4, yaw: 0.04, pitch: -0.02 }, celda: 24, finura: 0.6, andar: 2.9, correr: 5.2, fondo: -30, sondas: 1200,
};
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = RE.lim, suave = RE.suave;
const deListas = (P, I, extra = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); for (const k in extra) g.setAttribute(k, extra[k]); return g; };

/** Lo que es solo números se hace en otro hilo mientras dura el viaje. */
const cuentas = aparte(new URL('./umbra/cuentas.js', import.meta.url), () => import('./umbra/cuentas.js')), tamanos = calidad => calidad === 'bajo' ? { nl: 512, ng: 256 } : { nl: RE.NL, ng: 512 };
export const adelanta = ({ calidad }) => { const { nl, ng } = tamanos(calidad); cuentas.pide('cerca').pide('lejos', nl).pide('grano', ng); };

export async function construir(S) {
  const pausa = S.respiro, vivo = !S.horno, tiempos = {}, med = async (n, f) => { const t = performance.now(), r = await f(); tiempos[n] = Math.round(performance.now() - t); return r; };
  S.zona('umbra', { nombre: 'La cara oculta de Umbra', caja: [[-70, -20, -100], [70, 60, 40]], eco: 0, exterior: true, centro: [0, 1.6, -20], se_ve: () => [] }); S.zona('debajo', { caja: [[-60, -60, -60], [-59, -59, -59]], sondas: false, reflejo: false });
  S.sol({ dir: RE.SOL, color: '#fff1e2', fuerza: 5.2, grosor: 0.6 }); S.ambiente({ cielo: '#7a68b8', suelo: '#2c2147', fuerza: 0.05, minimo: 0.02 }); S.exposicion(0.62, 2.0);

  cuentas.respiro = pausa; if (vivo) adelanta(S); const m = await med('cerca', () => cuentas.da('cerca')), { malla, sombra } = m; S.progreso(0.25, 'Alisando la ceniza'); const alto = (x, z) => RE.altura(malla, x, z), E = espiar(S);
  const gSuelo = deListas(m.P, Array.from(m.I)); S.choque(gSuelo, { suelo: 8 });
  const puntos = {}; for (const [k, c] of Object.entries(RE.COSAS)) puntos[k] = V3(c.x, alto(c.x, c.z), c.z);
  { // un suelo tosco que nadie ve: es el que devuelve a las cosas la luz de la ceniza
    const P = [], I = [], n = 40, L = 84; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = RE.CX + (i / n - 0.5) * L, z = RE.CZ + (j / n - 0.5) * L; P.push(x, alto(x, z) - 0.05, z); if (i && j) { const o = j * (n + 1) + i; I.push(o - n - 2, o - 1, o - n - 1, o - n - 1, o - 1, o); } } const g = deListas(P, I); g.computeVertexNormals(); S.pieza(g, { tipo: 'liso', color: '#4d455c', rugosidad: 1 }, { zona: 'debajo', choca: false, fino: 9 }); }
  const cosas = ponerCosas(E, S, puntos, alto);
  // ——— piedras: chocan y dan sombra; se pintan aparte ———
  const formas = Array.from({ length: 6 }, (_, i) => [1, 2, 3].map(d => piedra(S.azar('piedra' + i), { radio: 1, detalle: d, bulto: 0.3, chata: 1 }))), rocas = RE.piedras().map(q => { const f = Math.floor(q.forma * 5.99), M = S.matriz({ x: q.x, y: alto(q.x, q.z) + q.R * q.ey * 0.22, z: q.z, rx: q.inc, ry: q.giro, ex: q.R * q.ex, ey: q.R * q.ey, ez: q.R * q.ez }); if (q.R > 0.22) S.choque(formas[f][0], { en: M, suelo: 13 }); return { ...q, M, f }; });
  if (!vivo) return { puntos };

  // ——— lo que se ve ———
  for (const q of rocas) E.lista.push([formas[q.f][q.R > 0.3 ? 1 : 0], q.M, 1]);
  const M = RE.N + 1, bajo = S.calidad === 'bajo', kS = bajo ? 0.5 : 1, { nl, ng } = tamanos(S.calidad); S.progreso(0.4, 'Buscando el sol');
  const contacto = await med('contactos', () => contactos(E.lista, alto, pausa));
  const cerca = await med('texturas', () => texturasCerca({ R: m.R, A: m.A, cielo: m.cielo, contacto, tono: (i, j) => 0.5 + 0.16 * RE.ruido(i * 0.021 + 7, j * 0.021) + 0.12 * RE.ruido(i * 0.006, j * 0.0085 + 40) }, pausa)); S.progreso(0.5, 'Barriendo el horizonte');
  const L = await med('lejos', () => cuentas.da('lejos', nl)), { H } = L, lejos = texturasLejos(L, nl);
  const grano = texturaGrano(await med('grano', () => cuentas.da('grano', ng)), ng), huella = tejerHuellas(), silueta = await med('siluetas', () => siluetas(E.lista, kS, pausa)), casillas = new Uint8Array(LH * LH * 4), pisa = new THREE.DataTexture(casillas, LH, LH); pisa.magFilter = pisa.minFilter = THREE.NearestFilter; pisa.needsUpdate = true;
  const suelo = crearSuelo(S, { cerca, lejos, grano, huella, pisa, sombra: silueta, kSombra: kS }), C = suelo.comun; S.alAcabar(() => { for (const t of [cerca.relieve, cerca.alto, cerca.mate, lejos.relieve, lejos.alto, grano, huella, silueta, pisa]) t.dispose(); });
  { const T = Array.from({ length: 16 }, () => []), P = m.P, I = m.I; for (let i = 0; i < I.length; i += 3) { const x = (P[I[i] * 3] + P[I[i + 1] * 3] + P[I[i + 2] * 3]) / 3, z = (P[I[i] * 3 + 2] + P[I[i + 1] * 3 + 2] + P[I[i + 2] * 3 + 2]) / 3, [u, v] = RE.aRejilla(x, z); T[Math.min(3, Math.floor((u / RE.LADO + 0.5) * 4)) + 4 * Math.min(3, Math.floor((v / RE.LADO + 0.5) * 4))].push(I[i], I[i + 1], I[i + 2]); }
    for (const t of T) { const de = new Map(), Q = [], J = t.map(i => { let j = de.get(i); if (j === undefined) { de.set(i, j = Q.length / 3); Q.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } return j; }), g = deListas(Q, J); g.computeBoundingSphere(); S.propio(new THREE.Mesh(g, suelo.suelo)); } gSuelo.dispose();
    for (const { P: Q, I: J } of RE.mallarLejos(H, nl, malla, bajo ? { porGajo: 40, anillos: 40 } : undefined)) { const g = deListas(Q, J); g.computeBoundingSphere(); S.propio(new THREE.Mesh(g, suelo.fuera)); } }
  cuentas.respiro = null; S.progreso(0.62, 'Afilando el lápiz'); const D = crearDibujo(S, suelo);
  { // las piedras, en cuatro montones para no dibujar los que quedan detrás
    const T = [0, 1, 2, 3].map(() => ({ P: [], N: [], C: [], T: [], I: [] })), v = V3(), nm = new THREE.Matrix3(); for (const q of rocas) { const t = T[(q.x > 0 ? 1 : 0) + (q.z > -26 ? 2 : 0)], g = formas[q.f][bajo ? 0 : q.R > 0.5 ? 2 : q.R > 0.16 ? 1 : 0], p = g.attributes.position, n = g.attributes.normal, b = t.P.length / 3, y0 = alto(q.x, q.z); nm.getNormalMatrix(q.M); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(q.M); t.P.push(v.x, v.y, v.z); const h = (v.y - y0) / q.R; v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); t.N.push(v.x, v.y, v.z); t.C.push(1, 1, 1, q.tono); t.T.push(lim(0.40 + 0.25 * v.y + 0.75 * h), 0); } const I = g.index ? g.index.array : Array.from({ length: p.count }, (_, i) => i); for (const i of I) t.I.push(i + b); }
    for (const t of T) { const g = deListas(t.P, t.I, { normal: new THREE.Float32BufferAttribute(t.N, 3), aColor: new THREE.Float32BufferAttribute(t.C, 4), aTipo: new THREE.Float32BufferAttribute(t.T, 2) }); g.computeBoundingSphere(); S.propio(new THREE.Mesh(g, D.roca)); } }
  S.cielo({ arriba: '#010103', horizonte: '#020106', abajo: '#010103', estrellas: 4600, brillo: 1.05, semilla: 21, nebulosa: { a: '#3b2f72', b: '#9a6fd0', eje: [0.42, 0.62, 0.66], fuerza: 0.16 }, ventana: ficha.ventana });
  crearSol(S, C); const atlas = await med('atlas', async () => pintarAtlas(bajo ? 1024 : 2048)); S.alAcabar(() => atlas.dispose()); const papel = crearCieloSueno(S, suelo, atlas, ficha.ventana), dosel = crearDosel(S, suelo);
  await med('dibujo', () => D.pon(E.dibujos, { respiro: pausa })); S.progreso(0.8, 'Dejando el suelo sin pisar');

  // ——— lo soñado ———
  ponHaciaPuerta(0.92, -0.39); const luzFarola = S.luzViva({ x: puntos.farola.x, y: puntos.farola.y + 2.72, z: puntos.farola.z, color: '#ffc27a', fuerza: 0, alcance: 10 }), luzPuerta = S.luzViva({ x: puntos.puerta.x - 0.92 * 0.9, y: puntos.puerta.y + 1.0, z: puntos.puerta.z + 0.39 * 0.9, color: '#dfe3ff', fuerza: 0, alcance: 6 }), luzNido = S.luzViva({ x: puntos.sonda.x, y: puntos.sonda.y + 2.3, z: puntos.sonda.z, color: '#ffcf73', fuerza: 0, alcance: 14 });
  const sonadas = await med('sonadas', () => crearSonadas(S, D, suelo, puntos, { respiro: pausa, granos: bajo ? 0.35 : 1, al(id, paso, o) { const v = lim(1 - o.d / 26); if (v > 0) S.sonido.ruido({ hz: paso === 'cae' ? 3600 : 1200, a: paso === 'cae' ? 900 : 3400, q: 0.7, dura: paso === 'cae' ? 1.5 : 0.9, fuerza: 0.030 * v, eco: 0, ataque: 0.05 }); S.emitir('sonada', { id, paso, veces: o.veces || 0 }); } }));
  const polvo = crearPolvo(S, suelo, alto, bajo ? 300 : 900), huellas = crearHuellas(S, casillas, pisa), sombras = crearSombras(S, C, alto), resplandor = crearResplandor(S, suelo, puntos.sonda, bajo ? 30 : 80);
  const sueno = await med('sueno', () => crearSueno(S, { D, suelo, puntos, cosas, sonadas, atlas, alto, respiro: pausa, alCambiar(si) { huellas.olvida(); if (!si) S.sonido.ruido({ hz: 400, a: 90, dura: 1.2, fuerza: 0.05, eco: 0 }); } })); console.info('[umbra]', JSON.stringify(tiempos), m.I.length / 3, 'triángulos');

  // ——— las fichas ———
  S.estado.marcas ||= Array(8).fill(0); S.estado.vistas ||= Array(8).fill(false); const lapiz = en => { for (const [r, f] of [[0, 1], [0.11, 0.8]]) S.sonido.ruido({ hz: 3400, a: 2300, q: 1.6, dura: 0.10, fuerza: 0.05 * f, eco: 0, retraso: r, ataque: 0.02 }); void en; }, MARCA = ['Marcarla: visto', 'Marcarla: soñado', 'Dejarla en blanco'];
  const pon = (F, k, vista = true) => { F.marca = S.estado.marcas[F.n] = k; F.vista = S.estado.vistas[F.n] = vista; F.pantalla.repinta = true; if (F.usar) F.usar.texto = MARCA[k]; };
  for (const F of cosas.fichas) { if (!F.n) continue; F.id = FICHAS[F.n].id; F.usar = S.usar({ id: `ficha-${F.id}`, en: F.en, radio: 1.7, tol: 0.30, texto: MARCA[0], cuando: () => !sueno.dentro, hacer() { pon(F, (F.marca + 1) % 3); lapiz(F.en); S.guardar(); S.emitir('ficha', { n: F.n, id: F.id, marca: F.marca, vistas: cosas.fichas.filter(f => f.n && f.vista).length }); } }); pon(F, S.estado.marcas[F.n] || 0, !!S.estado.vistas[F.n]); }
  S.nota({ id: 'etiqueta', en: cosas.etiqueta, radio: 1.5, titulo: 'Una etiqueta', texto: 'Propiedad de la Biblioteca de Hielo.\nDevolver seco.', texto_accion: 'Mirar la etiqueta' });
  const uOido = S.usar({ id: 'vaso', en: cosas.mesa.clone().add(V3(0, 0.08, 0)), radio: 1.5, tol: 0.28, texto: 'Arrimar la oreja', cuando: () => !sueno.dentro && !S.estado.tintero, async hacer() { S.emitir('vaso', { paso: 'oreja' }); marea.fuerza(1.6, 0.6); sueno.vaso.agita.value = 1; await S.espera(3.2); marea.fuerza(0.45, 1.2); } }), marea = S.sonido.fondo({ tipo: 'mar', fuerza: S.estado.tintero ? 0 : 0.45, en: cosas.mesa, alcance: 2.3 }); S.cada(() => { if (S.estado.tintero && marea.v > 0) marea.fuerza(0, 1.5); }); // el mar era el del vaso: volcado, se calla

  // ——— la cama ———
  const cama = { listo: () => S.estado.tintero || S.estado.vistas.filter(Boolean).length >= 5, t: -1, tumbado: false }, al = cosas.cama.almohada, uCama = S.asiento({ id: 'cama', en: { x: al.x, y: al.y - 0.20, z: al.z }, alto: 0.24, radio: 2.3, texto: 'Tumbarse cinco minutos', mira: V3(al.x + 6, al.y + 13, al.z - 16), alSentarse() { cama.tumbado = true; cama.t = cama.recien ? -1 : 0; cama.recien = false; S.sonido.golpe({ tipo: 'tela', fuerza: 0.7 }); }, alLevantarse() { cama.tumbado = false; cama.t = -1; } }); uCama.en = V3(puntos.cama.x, puntos.cama.y + 0.62, puntos.cama.z + 0.1);
  sueno.alaCama = () => { const c = S.capitan, x = puntos.cama.x - 1.05, z = puntos.cama.z + 0.55; S.traslada({ de: { x: c.pos.x, y: c.pos.y, z: c.pos.z, ry: Math.atan2(-c.mira.x, -c.mira.z) }, a: { x, y: alto(x, z) + 0.02, z, ry: 0.6 } }); c.vel.set(0, 0, 0); cama.recien = true; uCama.hacer(uCama); };
  // ——— el teléfono: tres notas y un silencio ———
  let timbre = 3; const llama = () => { const d = puntos.telefono.distanceTo(S.camara.position), v = sueno.dentro ? 1 : lim(1 - d / 34) ** 1.6 * sonadas.de.telefono.ve; if (v < 0.01) return; [1318.5, 1046.5, 880].forEach((hz, i) => { for (let k = 0; k < 4; k++) S.sonido.campana({ hz: hz * (k % 2 ? 1.004 : 1), dura: 0.5, fuerza: 0.055 * v * (1 - k * 0.12), retraso: i * 0.62 + k * 0.085, eco: sueno.dentro ? 0.5 : 0, ...(sueno.dentro ? { en: puntos.telefono, alcance: 48 } : {}) }); }); S.emitir('timbre', { v }); }; const telefono = { suena: true, descolgado: false, llama };
  const uTel = S.usar({ id: 'telefono', en: puntos.telefono.clone().add(V3(0, 0.86, 0)), radio: 1.9, tol: 0.4, texto: 'Descolgar', cuando: () => sueno.dentro && !sueno.tinta.activa && !telefono.descolgado, hacer() { telefono.descolgado = true; timbre = 30; S.sonido.golpe({ tipo: 'madera', en: puntos.telefono, fuerza: 0.5 }); S.emitir('telefono', { paso: 'descuelga' }); } });

  // ——— la luz de lo que se mueve, y la del ojo ———
  const sol = V3(...S.lineal('#fff1e2')).multiplyScalar(5.2), solEn = p => { const [u, v] = RE.aRejilla(p.x, p.z), i = Math.round((u - RE.X0) / RE.PASO), j = Math.round((v - RE.Z0) / RE.PASO); if (i < 0 || j < 0 || i > RE.N || j > RE.N) return 1; const o = j * M + i; return suave(sombra.baja[o], Math.max(sombra.alta[o], sombra.baja[o] + 0.02), p.y); }, brillo = { k: 0 };
  S.alumbra((p, a, d) => {
    const ojo = p === S.camara.position, dentro = ojo ? sueno.dentro : sueno.dentro !== sueno.cruza(S.camara.position, p), claro = sueno.tinta.activa ? sueno.tinta.claro : 1;
    if (dentro) { const L = [[.62, .60, .66], [.72, .68, .68], [.80, .80, .90], [.52, .49, .54], [.70, .66, .66], [.60, .60, .68]]; for (let i = 0; i < 6; i++) a[i].set(...L[i]).multiplyScalar(ojo ? 0.62 * claro + 0.05 : 0.10 + 0.90 * claro); d.set(-0.55, 0.7, 0.46, 0.25); return true; }
    const s = solEn(p), f = 0.0042; for (let i = 0; i < 6; i++) a[i].set(f * sol.x * 0.6, f * sol.y * 0.55, f * sol.z * 0.75); a[1].addScaledVector(sol, s * -RE.SOL[0] * 0.5); a[5].addScaledVector(sol, s * -RE.SOL[2] * 0.5); a[2].addScaledVector(sol, s * RE.SOL[1] * 0.9); a[3].addScaledVector(sol, 0.012 + s * 0.014); d.set(RE.SOL[0], RE.SOL[1], RE.SOL[2], s * 0.9); if (brillo.k > 0) { const q = Math.hypot(p.x - puntos.sonda.x, p.z - puntos.sonda.z), w = brillo.k * 0.13 / (1 + q * q * 0.5); for (const x of a) { x.x += w; x.y += w * 0.76; x.z += w * 0.46; } } return true;
  });

  // ——— quien pasa ———
  S.alPisar(({ quien, en, yaw, pie, fuerza }) => { if (Math.abs(en.y - alto(en.x, en.z)) > 0.12) return; const s = Math.sin(yaw), c = Math.cos(yaw), gato = quien === 'gato', l = gato ? 0 : 0.105 * pie, x = en.x + c * l, z = en.z - s * l; huellas.marca(x, z, yaw, gato ? 3 : pie > 0 ? 2 : 1, sueno.dentro); if (sueno.dentro) return; if (gato) polvo.salta(x, z, 0, 0, 2, 0.35); else polvo.salta(x, z, S.capitan.vel.x * 0.14, S.capitan.vel.z * 0.14, bajo ? 5 : 14, 0.55 + 0.5 * (fuerza ?? 0.6)); });
  { const o = new THREE.Object3D(); o.userData.alto = h => { D.alto(h, h * S.camara.aspect); }; S.propio(o); }
  S.limite({ centro: { x: RE.CX, y: 0, z: RE.CZ }, radio: 41, blando: 8 });

  const dPuerta = V3(); let kF = 0, kP = 0; return { puntos, piezas: { suelo, C, alto, D, sueno, sonadas, fichas: cosas.fichas, ponFicha: pon, sombras, polvo, huellas, cosas, cama, telefono, vaso: sueno.vaso, brillo, luzNido, papel, solEn, dosel, hojaDe, hojaRepaso }, actualizar(dt) {
    const lin = S.uniformes.uLinternaColor.value.x > 0.4, den = sueno.dentro; sueno.paso(dt); dosel.paso(dt, den); sonadas.paso(dt, { dormido: den, linterna: lin }); D.paso(dt); polvo.paso(dt); sombras.paso(dt); { const w = C.uPuertaA.value.w > 0 && dPuerta.copy(puntos.puerta).sub(S.camara.position).dot(S.capitan.mira) > -1.5, ve = den || w || sueno.uCine.value > 0.5; D.ver(ve); if (papel?.isObject3D) papel.visible = den || w; }
    kF += ((den ? 0.32 * (sueno.tinta.activa ? 0.4 + 3 * (1 - sueno.tinta.claro) : 1) : sonadas.de.farola.ve) - kF) * (1 - Math.exp(-dt * 6)); luzFarola.fuerza = kF * 5.2; kP += ((den ? 0 : C.uPuertaA.value.w) - kP) * (1 - Math.exp(-dt * 6)); luzPuerta.fuerza = kP * 1.7; luzNido.fuerza = brillo.k * 5; C.uNido.value.set(puntos.sonda.x, puntos.sonda.y + 0.75, puntos.sonda.z, den ? 0 : brillo.k * 3); resplandor.pon(den ? 0 : brillo.k);
    if ((timbre -= dt) <= 0) { timbre = 7.3; if (telefono.suena && !telefono.descolgado && !sueno.tinta.activa) llama(); }
    if (cama.t >= 0 && cama.tumbado) { cama.t += dt; if (den) { if (cama.t > 1.6) { cama.t = -1; sueno.despierta('cama'); } } else if (cama.t > 2.4) { cama.t = -1; if (cama.listo()) sueno.duerme('cama'); else { S.emitir('cama', { listo: false }); if (!cama.calla) S.aviso('Todavía no hay sueño. Faltan cosas por mirar.'); } } } void uOido; void uTel;
  } };
}
