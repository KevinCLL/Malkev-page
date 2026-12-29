// umbra.js · La cara oculta de Umbra: dunas de ceniza casi negra donde no hay viento, un cielo sin un ruido y siete cosas que no pintan nada allí.
// Lo soñado solo se ve de reojo. El suelo lo pinta umbra/suelo.js con la forma de umbra/relieve.js.
import * as THREE from 'three';
import * as RE from './umbra/relieve.js';
import { tejerGrano, tejerHuellas, texturasCerca, texturasLejos } from './umbra/texturas.js';
import { espiar, siluetas, contactos } from './umbra/sombra.js';
import { crearSuelo, LH } from './umbra/suelo.js';
import { crearSol, pintarAtlas, crearCieloSueno } from './umbra/cielo.js';
import { piedra } from '../motor/formas.js';

export const ficha = {
  id: 'umbra', nombre: 'La cara oculta de Umbra', clase: 'sitio', mundo: 'umbra', gravedad: 0.171, entorno: 'propio', vacio: true, polvo: 0, huellas: true, ventana: [0.56, 0.24, -0.79],
  entrada: { x: 0.8, y: 0.6, z: 7.4, yaw: 0.04, pitch: -0.02 }, celda: 24, finura: 0.6, andar: 2.9, correr: 5.2, fondo: -30, sondas: 1200,
};
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = RE.lim, suave = RE.suave;
const deListas = (P, I, extra = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); for (const k in extra) g.setAttribute(k, extra[k]); return g; };

export async function construir(S) {
  const pausa = S.respiro, vivo = !S.horno, tiempos = {}, med = async (n, f) => { const t = performance.now(), r = await f(); tiempos[n] = Math.round(performance.now() - t); return r; };
  S.zona('umbra', { nombre: 'La cara oculta de Umbra', caja: [[-70, -20, -100], [70, 60, 40]], eco: 0, exterior: true, centro: [0, 1.6, -20], se_ve: () => [] });
  S.sol({ dir: RE.SOL, color: '#fff1e2', fuerza: 5.2, grosor: 0.6 }); S.ambiente({ cielo: '#7a68b8', suelo: '#2c2147', fuerza: 0.05, minimo: 0.02 }); S.exposicion(0.62, 2.0);

  const { malla, fino } = await med('levantar', () => RE.levantar(pausa)); S.progreso(0.25, 'Alisando la ceniza'); const alto = (x, z) => RE.altura(malla, x, z), E = espiar(S);
  const m = await med('mallar', () => RE.mallar(malla, (x, z) => { const d = Math.hypot(x, z); return d < 42 ? 0.016 : 0.016 + (d - 42) * 0.004; }, pausa)), gSuelo = deListas(m.P, m.I); S.choque(gSuelo, { suelo: 8 });
  // ——— piedras ———
  const formas = Array.from({ length: 6 }, (_, i) => piedra(S.azar('piedra' + i), { radio: 1, detalle: 2, bulto: 0.3, chata: 1 }));
  for (const q of RE.piedras()) E.pieza(formas[Math.floor(q.forma * 5.99)], { tipo: 'roca', color: q.tono > 0.5 ? '#3a2f52' : '#2c2342', rugosidad: 0.95 }, { en: { x: q.x, y: alto(q.x, q.z) + q.R * q.ey * 0.22, z: q.z, rx: q.inc, ry: q.giro, ex: q.R * q.ex, ey: q.R * q.ey, ez: q.R * q.ez }, fino: 0, choca: q.R > 0.22 });
  const puntos = {}; for (const [k, c] of Object.entries(RE.COSAS)) puntos[k] = V3(c.x, alto(c.x, c.z), c.z);
  if (!vivo) return { puntos };

  // ——— lo que se ve ———
  const M = RE.N + 1, bajo = S.calidad === 'bajo', kS = bajo ? 0.5 : 1; const sombra = await med('sombras', async () => RE.sombras(fino, M, RE.PASO)); await pausa(); const cielo = await med('cielos', () => RE.cielos(malla, pausa)); S.progreso(0.4, 'Buscando el sol');
  const contacto = await med('contactos', () => contactos(E.lista, alto, pausa)), aX = (a, b) => [RE.EA[0] * a + RE.EB[0] * b, RE.EA[1] * a + RE.EB[1] * b];
  const cerca = await med('texturas', () => texturasCerca({ fino, sombra, cielo, contacto, aX, tono: (i, j) => 0.5 + 0.16 * RE.ruido(i * 0.021 + 7, j * 0.021) + 0.12 * RE.ruido(i * 0.006, j * 0.0085 + 40) }, pausa)); S.progreso(0.55, 'Barriendo el horizonte');
  const nl = bajo ? 512 : RE.NL, H = await med('lejania', () => RE.lejania(pausa, nl)), lejos = await med('lejos', async () => texturasLejos(H, RE.sombras(H, nl, RE.LADO_L / nl), nl, RE.LADO_L / nl, aX, pausa));
  const grano = await med('grano', () => tejerGrano(bajo ? 256 : 512, pausa)), huella = tejerHuellas(), silueta = await med('siluetas', () => siluetas(E.lista, kS, pausa)), casillas = new Uint8Array(LH * LH * 4), pisa = new THREE.DataTexture(casillas, LH, LH); pisa.magFilter = pisa.minFilter = THREE.NearestFilter; pisa.needsUpdate = true;
  const suelo = crearSuelo(S, { cerca, lejos, grano, huella, pisa, sombra: silueta, kSombra: kS }); S.alAcabar(() => { for (const t of [cerca.relieve, cerca.alto, cerca.mate, lejos.relieve, lejos.alto, grano, huella, silueta, pisa]) t.dispose(); });
  { const T = Array.from({ length: 16 }, () => []), P = m.P, I = m.I; for (let i = 0; i < I.length; i += 3) { const x = (P[I[i] * 3] + P[I[i + 1] * 3] + P[I[i + 2] * 3]) / 3, z = (P[I[i] * 3 + 2] + P[I[i + 1] * 3 + 2] + P[I[i + 2] * 3 + 2]) / 3, [u, v] = RE.aRejilla(x, z); T[Math.min(3, Math.floor((u / RE.LADO + 0.5) * 4)) + 4 * Math.min(3, Math.floor((v / RE.LADO + 0.5) * 4))].push(I[i], I[i + 1], I[i + 2]); }
    for (const t of T) { const de = new Map(), Q = [], J = t.map(i => { let j = de.get(i); if (j === undefined) { de.set(i, j = Q.length / 3); Q.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } return j; }), g = deListas(Q, J); g.computeBoundingSphere(); S.propio(new THREE.Mesh(g, suelo.suelo)); } gSuelo.dispose();
    for (const { P: Q, I: J } of RE.mallarLejos(H, nl, malla, bajo ? { porGajo: 40, anillos: 40 } : undefined)) { const g = deListas(Q, J); g.computeBoundingSphere(); S.propio(new THREE.Mesh(g, suelo.fuera)); } }
  S.cielo({ arriba: '#010103', horizonte: '#020106', abajo: '#010103', estrellas: 4600, brillo: 1.05, semilla: 21, nebulosa: { a: '#3b2f72', b: '#9a6fd0', eje: [0.42, 0.62, 0.66], fuerza: 0.16 }, ventana: ficha.ventana });
  S.limite({ centro: { x: RE.CX, y: 0, z: RE.CZ }, radio: 41, blando: 8 }); console.info('[umbra]', JSON.stringify(tiempos), m.I.length / 3, 'triángulos');
  const C = suelo.comun; crearSol(S, C); const atlas = await med('atlas', async () => pintarAtlas(bajo ? 1024 : 2048)); S.alAcabar(() => atlas.dispose()); crearCieloSueno(S, suelo, atlas, ficha.ventana); C.uPuertaA.value.set(0, 0, 0, 0); return { puntos, piezas: { suelo, C, alto }, actualizar() {} };
}
