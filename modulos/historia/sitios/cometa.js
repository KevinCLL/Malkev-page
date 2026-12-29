// cometa.js · El núcleo de un cometa: cuatrocientos metros de hielo negro y azul, dos colas en el cielo y géiseres que se encienden al sol. Un salto son treinta metros.
import * as THREE from 'three';
import * as FO from './cometa/forma.js';
import { cubos, tejerCostra } from './cometa/piel.js';
import { crearSuelo, CUERPOS } from './cometa/suelo.js';
import { crearCielo } from './cometa/cielo.js';
import { crearAndares } from './cometa/andares.js';
import { ruidoTex } from '../motor/cielo.js';

export const ficha = {
  id: 'cometa', nombre: 'El núcleo del cometa', clase: 'sitio', mundo: null, gravedad: 0.03, entorno: 'propio', vacio: true, polvo: 0, ventana: [-0.34, 0.52, -0.78],
  entrada: { x: 0, y: 0, z: 0, yaw: 0 }, fondo: -1e9, andar: 2.3, correr: 3.7,
};
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export async function construir(S) {
  const pausa = S.respiro, vivo = !S.horno, tiempos = {}, med = async (n, f) => { const t = performance.now(), r = await f(); tiempos[n] = Math.round(performance.now() - t); return r; }, bajo = S.calidad === 'bajo';
  S.zona('cometa', { nombre: 'El núcleo del cometa', caja: [[-260, -330, -330], [260, 200, 160]], eco: 0, exterior: true, reflejo: false }); S.exposicion(0.55, 2.4);
  const lugar = p => V3(p[0] + FO.CENTRO[0], p[1] + FO.CENTRO[1], p[2] + FO.CENTRO[2]), puntos = {}; for (const p of FO.PLANOS) puntos[p.id] = lugar(p.p); for (const p of FO.POZOS) puntos[p.id] = lugar(p.p); puntos.sonda = puntos.punta.clone(); if (!vivo) return { puntos };
  S.sol({ dir: [0, 0.4, -0.9], color: '#fff6ea', fuerza: 4.2 }); S.ambiente({ cielo: '#7f9be8', suelo: '#4a5a90', fuerza: 0.05, minimo: 0.02 });

  // ——— la forma ———
  const { R, T } = await med('levantar', () => FO.levantar(pausa)); S.progreso(0.25, 'Alcanzando un cometa'); const N = await med('normales', () => FO.normales(R, pausa)), D = await med('dias', () => FO.dias(R, N, pausa)); S.progreso(0.5, 'Mirando a qué hora sale el sol'); const tex = await med('cubos', () => cubos({ N, T, D }, pausa)), costra = await med('costra', () => tejerCostra(bajo ? 256 : 512, pausa)); costra.anisotropy = bajo ? 2 : 8; const ruido = ruidoTex(256); S.alAcabar(() => { for (const t of [tex.forma, tex.dia, costra, ruido]) t.dispose(); });
  const charca = FO.PLANOS.find(p => p.id === 'charca'), suelo = crearSuelo(S, { forma: tex.forma, dia: tex.dia, costra, charca }), m = await med('mallar', () => FO.mallar(R, bajo ? 70000 : 170000, 5, pausa)); S.progreso(0.75, 'Pisando sin hacer ruido');
  const trozos = []; let tri = 0; for (const { P, I } of m.trozos) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aN', new THREE.Uint8BufferAttribute(new Uint8Array(P.length / 3 * 4), 4)); g.setIndex(I); g.computeBoundingSphere(); const o = new THREE.Mesh(g, suelo.suelo), c = g.boundingSphere.center, r = g.boundingSphere.radius; S.propio(o); tri += I.length / 3; const n = c.clone().sub(suelo.comun.uCentro.value).normalize(); trozos.push({ o, c, r, n }); }

  // ——— el cielo y la hora ———
  const cielo = crearCielo(S, { ruido }), L = S.uniformes.uSolDir.value, giro = { fase: S.estado.fase ?? 0.38, vel: Math.PI * 2 / 720 }; function hora() { const f = giro.fase; L.set(0, Math.sin(f), -Math.cos(f)); suelo.comun.uFase.value.set(Math.cos(f), Math.sin(f)); cielo.gira(f); }
  const solV = V3(...S.lineal('#fff6ea')).multiplyScalar(4.2), d3 = [0, 0, 0];
  /** Cuánto sol hay en un punto del aire. */
  function solEn(p) { d3[0] = p.x - FO.CENTRO[0]; d3[1] = p.y - FO.CENTRO[1]; d3[2] = p.z - FO.CENTRO[2]; const l = Math.hypot(...d3), ax = Math.abs(d3[0]), ay = Math.abs(d3[1]), az = Math.abs(d3[2]); let f, s, t, k; if (ax >= ay && ax >= az) { k = ax; f = d3[0] > 0 ? 0 : 1; s = d3[0] > 0 ? -d3[2] : d3[2]; t = -d3[1]; } else if (ay >= az) { k = ay; f = d3[1] > 0 ? 2 : 3; s = d3[0]; t = d3[1] > 0 ? d3[2] : -d3[2]; } else { k = az; f = d3[2] > 0 ? 4 : 5; s = d3[2] > 0 ? d3[0] : -d3[0]; t = -d3[1]; } const i = Math.min(FO.Q, Math.round((s / k + 1) * 0.5 * FO.Q)), j = Math.min(FO.Q, Math.round((t / k + 1) * 0.5 * FO.Q)), o = (j * FO.M + i) * 4, E = D[f], h = Math.max(0, l - FO.radio(R, ...d3)), baja = Math.acos(lim(110 / (110 + h))), a = Math.acos(lim(E[o] * Math.cos(giro.fase) + E[o + 1] * Math.sin(giro.fase), -1, 1)); return suave(-0.03, 0.03, E[o + 2] + baja - a); }
  S.alumbra((p, a, d) => { const s = solEn(p), k = s * 0.62; for (let i = 0; i < 6; i++) a[i].set(0.05, 0.08, 0.16); const c = [L.x, L.y, L.z]; for (let i = 0; i < 3; i++) { a[i * 2].addScaledVector(solV, Math.max(0, c[i]) * k + s * 0.02); a[i * 2 + 1].addScaledVector(solV, Math.max(0, -c[i]) * k + s * 0.02); } d.set(L.x, L.y, L.z, s * 0.8); return true; });

  // ——— andar ———
  const andares = crearAndares(S, { R }); S.andares(andares.paso);
  hora(); console.info('[cometa]', JSON.stringify(tiempos), tri, 'triángulos');
  const cam = S.camara, v = V3(), aro = suelo.comun.uAro.value;
  return { puntos, piezas: { suelo, cielo, giro, andares, solEn, R, trozos }, actualizar(dt) {
    giro.fase = (giro.fase + dt * giro.vel) % (Math.PI * 2); hora(); aro.set(andares.aro.x, andares.aro.y, andares.aro.z, andares.hayAro * 0.8); cielo.uniformes.uArriba.value.copy(andares.up);
    for (const t of trozos) { v.subVectors(cam.position, t.c); t.o.visible = v.dot(t.n) > -t.r * 0.95 || v.lengthSq() < t.r * t.r * 2; }
  } };
}
