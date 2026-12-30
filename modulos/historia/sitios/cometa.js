// cometa.js · El núcleo de un cometa: cuatrocientos metros de hielo negro y azul, dos colas en el cielo y géiseres que se encienden al sol. Un salto son treinta metros.
import * as THREE from 'three';
import * as FO from './cometa/forma.js';
import { cubos, tejerCostra } from './cometa/piel.js';
import { crearSuelo, CUERPOS } from './cometa/suelo.js';
import { crearCielo } from './cometa/cielo.js';
import { crearAndares } from './cometa/andares.js';
import { sembrar } from './cometa/rocas.js';
import { posarNave, crearSombras } from './cometa/cuerpos.js';
import { crearGeiseres } from './cometa/geiseres.js';
import { crearEspejo, crearTraje } from './cometa/espejo.js';
import { crearMalkevnia } from './cometa/malkevnia.js';
import { crearVistas, SITIOS } from './cometa/vistas.js';
import { crearSonidos } from './cometa/sonidos.js';
import { crearPiernas } from './cometa/piernas.js';
import { ruidoTex } from '../motor/cielo.js';

export const ficha = {
  id: 'cometa', nombre: 'El núcleo del cometa', clase: 'sitio', mundo: null, gravedad: 0.03, entorno: 'propio', vacio: true, polvo: 0, ventana: [-0.34, 0.52, -0.78],
  entrada: { x: 0, y: 0, z: 0, yaw: 0 }, fondo: -1e9, andar: 2.3, correr: 3.7,
};
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export async function construir(S) {
  const pausa = S.respiro, vivo = !S.horno, tiempos = {}, med = async (n, f) => { const t = performance.now(), r = await f(); tiempos[n] = Math.round(performance.now() - t); return r; }, bajo = S.calidad === 'bajo';
  S.zona('cometa', { nombre: 'El núcleo del cometa', caja: [[-260, -330, -330], [260, 200, 160]], eco: 0, exterior: true, reflejo: false }); S.exposicion(1.0, 2.6);
  const lugar = p => V3(p[0] + FO.CENTRO[0], p[1] + FO.CENTRO[1], p[2] + FO.CENTRO[2]), puntos = {}; for (const p of FO.PLANOS) puntos[p.id] = lugar(p.p); for (const p of FO.POZOS) puntos[p.id] = lugar(p.p); puntos.sonda = puntos.punta.clone(); if (!vivo) return { puntos };
  S.sol({ dir: [0, 0.4, -0.9], color: '#fff6ea', fuerza: 4.2 }); S.ambiente({ cielo: '#7f9be8', suelo: '#4a5a90', fuerza: 0.05, minimo: 0.02 });

  // ——— la forma ———
  const { R, T } = await med('levantar', () => FO.levantar(pausa)); S.progreso(0.25, 'Alcanzando un cometa'); const N = await med('normales', () => FO.normales(R, pausa)), en = id => (FO.PLANOS.find(p => p.id === id) || FO.POZOS.find(p => p.id === id)).p, medio = (a, b) => en(a).map((v, i) => (v + en(b)[i]) / 2), vistas0 = en => SITIOS.map(([, a, d]) => en(a).map((v, i) => v + d[i]));
  // rocas y cuchillas: entran en los trozos del suelo y dan su sombra a cualquier hora
  const m = await med('mallar', () => FO.mallar(R, bajo ? 70000 : 115000, 5, pausa)), puestas = await med('rocas', () => sembrar(R, { corteMalla: 5, bajo, claros: vistas0(en), campos: [[...medio('campo2', 'campo5'), 20, 110], [...en('charca'), 22, 60], [...en('cuello'), 15, 26], [...en('punta'), 18, 56], [...medio('proa', 'orilla'), 15, 24], [...en('alba'), 28, 74]] }, pausa)), D = await med('dias', () => FO.dias(puestas.estampar(), N, pausa)); S.progreso(0.5, 'Mirando a qué hora sale el sol'); const tex = await med('cubos', () => cubos({ N, T, D }, pausa)), costra = await med('costra', () => tejerCostra(bajo ? 256 : 512, pausa)); costra.anisotropy = bajo ? 2 : 8; const ruido = ruidoTex(256); S.alAcabar(() => { for (const t of [tex.forma, tex.dia, costra, ruido]) t.dispose(); });
  const charca = FO.PLANOS.find(p => p.id === 'charca'), suelo = crearSuelo(S, { forma: tex.forma, dia: tex.dia, costra, charca }); S.progreso(0.75, 'Pisando sin hacer ruido');
  const trozos = []; let tri = 0; for (const [k, t] of m.trozos.entries()) {
    const q = puestas.trozos.get(k), n0 = t.P.length / 3, np = n0 + (q ? q.P.length / 3 : 0), P = new Float32Array(np * 3), W = new Int8Array(np * 4), I = q ? t.I.concat(q.I.map(i => i + n0)) : t.I; P.set(t.P); if (q) { P.set(q.P, n0 * 3); for (let i = 0; i < q.N.length; i += 4) { const o = n0 * 4 + i; for (let j = 0; j < 3; j++) W[o + j] = Math.round(q.N[i + j] * 127); W[o + 3] = Math.round(q.N[i + 3] / 4 * 127); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aN', new THREE.BufferAttribute(W, 4, true)); g.setIndex(I); g.computeBoundingSphere(); const o = new THREE.Mesh(g, suelo.suelo), c = g.boundingSphere.center, r = g.boundingSphere.radius; S.propio(o); tri += I.length / 3; trozos.push({ o, c, r }); if (!(k & 15)) await pausa(); }
  const horizonte = FO.crearHorizonte(R, trozos);

  // ——— el cielo y la hora ———
  const cielo = crearCielo(S, { ruido }), L = S.uniformes.uSolDir.value, giro = { fase: S.estado.fase ?? -0.5, vel: Math.PI * 2 / 900, v: 0, tope: null }; function hora() { const f = giro.fase; L.set(0, Math.sin(f), -Math.cos(f)); suelo.comun.uFase.value.set(Math.cos(f), Math.sin(f)); cielo.gira(f); }
  const solV = V3(...S.lineal('#fff6ea')).multiplyScalar(4.2), d3 = [0, 0, 0];
  /** Cuánto sol hay en un punto del aire. */
  function solEn(p) { d3[0] = p.x - FO.CENTRO[0]; d3[1] = p.y - FO.CENTRO[1]; d3[2] = p.z - FO.CENTRO[2]; const l = Math.hypot(...d3), ax = Math.abs(d3[0]), ay = Math.abs(d3[1]), az = Math.abs(d3[2]); let f, s, t, k; if (ax >= ay && ax >= az) { k = ax; f = d3[0] > 0 ? 0 : 1; s = d3[0] > 0 ? -d3[2] : d3[2]; t = -d3[1]; } else if (ay >= az) { k = ay; f = d3[1] > 0 ? 2 : 3; s = d3[0]; t = d3[1] > 0 ? d3[2] : -d3[2]; } else { k = az; f = d3[2] > 0 ? 4 : 5; s = d3[2] > 0 ? d3[0] : -d3[0]; t = -d3[1]; } const i = Math.min(FO.Q, Math.round((s / k + 1) * 0.5 * FO.Q)), j = Math.min(FO.Q, Math.round((t / k + 1) * 0.5 * FO.Q)), o = (j * FO.M + i) * 4, E = D[f], h = Math.max(0, l - FO.radio(R, ...d3)), baja = Math.acos(lim(110 / (110 + h))), a = Math.acos(lim(E[o] * Math.cos(giro.fase) + E[o + 1] * Math.sin(giro.fase), -1, 1)); const cerca = suave(-0.03, 0.03, E[o + 2] + baja - a); if (h < 18) return cerca;
    // lejos del suelo, lo que tapan los dos bultos vistos como bolas
    let lejos = 1; for (const [c, r] of [[FO.A, FO.RA], [FO.B, FO.RB]]) { const x = d3[0] - c[0], y = d3[1] - c[1], z = d3[2] - c[2], s = -(y * L.y + z * L.z); if (s > 0) lejos = Math.min(lejos, suave(r - 9, r - 3, Math.sqrt(Math.max(0, x * x + y * y + z * z - s * s)))); } return cerca + (lejos - cerca) * suave(18, 40, h); }
  S.alumbra((p, a, d) => { const s = solEn(p), k = s * 0.62; const c = [L.x, L.y, L.z]; for (let i = 0; i < 3; i++) { for (const j of [0, 1]) { const w = 0.22 + 0.78 * Math.max(0, 0.5 - (j ? -0.5 : 0.5) * c[i]) ** 1.6; a[i * 2 + j].set(0.152 * w, 0.180 * w, 0.256 * w); } a[i * 2].addScaledVector(solV, Math.max(0, c[i]) * k + s * 0.02); a[i * 2 + 1].addScaledVector(solV, Math.max(0, -c[i]) * k + s * 0.02); } d.set(L.x, L.y, L.z, s * 0.8); return true; });

  // ——— andar ———
  const lib = V3(-5.0, 0, 1.2); { const h = V3(...FO.CENTRO).negate().add(lib), l = h.length(); lib.y = h.multiplyScalar(FO.piso(R, h.x, h.y, h.z) / l).y + FO.CENTRO[1]; } const nave = posarNave(S, lib, -0.42), andares = crearAndares(S, { R, rocas: puestas.rocas, hojas: puestas.hojas, topes: nave.topes }); S.andares(andares.paso); S.alAcabar(() => andares.suelta());
  const piernas = crearPiernas(S, { andares }), sombras = crearSombras(S, { comun: suelo.comun, andares, nave }); hora(); const geiseres = await med('geiseres', () => crearGeiseres(S, { andares, puntos, solEn, ruido, bajo }, pausa)); S.progreso(0.9, 'Encendiendo los géiseres');
  const traje = crearTraje(S, suelo, solEn), fondo = V3(...FO.CENTRO).add(V3(...charca.p)), espejo = crearEspejo(S, { suelo, centro: fondo, arriba: V3(...charca.u), r: charca.r, traje: traje.malla, seVe: (a, b) => FO.alcanza(R, a.x - FO.CENTRO[0], a.y - FO.CENTRO[1], a.z - FO.CENTRO[2], b.x - FO.CENTRO[0], b.y - FO.CENTRO[1], b.z - FO.CENTRO[2]) }); { const nada = new THREE.BufferGeometry(); nada.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3)); nada.setAttribute('aN', new THREE.BufferAttribute(new Int8Array(4), 4, true)); nada.setIndex([]); const o = new THREE.Mesh(nada, suelo.suelo); o.frustumCulled = false; o.renderOrder = -90; o.onBeforeRender = (r, e, c) => espejo.pinta(r, e, c); S.propio(o); }   // lo primero que se pinta: así el espejo no va un fotograma por detrás
  const malkevnia = crearMalkevnia(S, geiseres.luz), vistas = crearVistas(S, { andares, giro, puntos, suelo, cielo, espejo, malkevnia, geiseres }), sonidos = crearSonidos(S, { andares, geiseres, vistas });
  hora(); S.alAcabar(() => { S.estado.fase = giro.fase % (Math.PI * 2); }); console.info('[cometa]', JSON.stringify(tiempos), tri, 'triángulos');
  const cam = S.camara, aro = suelo.comun.uAro.value;
  return { puntos, piezas: { suelo, cielo, giro, andares, piernas, solEn, R, trozos, horizonte, puestas, nave, sombras, geiseres, espejo, malkevnia, vistas }, actualizar(dt) {
    vistas.paso(dt); hora(); aro.set(andares.aro.x, andares.aro.y, andares.aro.z, andares.hayAro * 0.8); cielo.uniformes.uArriba.value.copy(andares.up); piernas.paso(dt); if (!espejo.sin.length && piernas.figura.mallas) espejo.sin = piernas.figura.mallas; sombras.paso(dt); traje.paso(andares.up); malkevnia.paso(dt); geiseres.paso(dt); sonidos.paso(dt);
    horizonte.mira(cam.position);
  } };
}
