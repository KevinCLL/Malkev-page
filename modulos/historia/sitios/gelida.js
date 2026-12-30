// gelida.js · La Biblioteca de Hielo, en Gélida: un glaciar por dentro, con las hojas colgadas y seis auroras por techo.
// Se entra por una grieta (z = 0), se cruza la galería y se llega a la sala de lectura, que tiene seis lados como un copo.
import * as THREE from 'three';
import { glaciar, nevada, CZ } from './gelida/glaciar.js';
import { crearAuroras } from './gelida/auroras.js';
import { amuebla } from './gelida/sala.js';
import { papelDeHielo } from './gelida/textos.js';
import { crearHojas } from './gelida/hojas.js';
import { crearHaces } from './gelida/haces.js';
import { crearBlanco } from './gelida/blanco.js';
import { crearCatalejo } from './gelida/catalejo.js';
import { Bvh } from '../motor/bvh.js';
import { valla } from '../motor/formas.js';

export const ficha = {
  id: 'gelida', nombre: 'La Biblioteca de Hielo', clase: 'sitio', mundo: 'gelida', gravedad: 0.82, entorno: 'propio',
  entrada: { x: 0.4, y: 0, z: 15, yaw: 0.05, pitch: 0.12 }, celda: 16, finura: 0.5, polvo: 1.3, sondas: 5000,
  ventana: [-0.62, 0.30, -0.72],
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const ATRIL = V(0, 1.62, CZ), ASTRO = [0.11, 0.2, -1];

export async function construir(S) {
  S.zona('fuera', { nombre: 'El pie del glaciar', caja: [[-20, -2, -1.5], [20, 20, 28]], exterior: true, eco: 0.1, se_ve: ['fachada', 'boca', 'galeria', 'hornacinas'] });
  S.zona('galeria', { nombre: 'La galería', caja: [[-5, -1, -38], [5, 14, -1.5]], eco: 0.62, se_ve: ['boca', 'fuera', 'hornacinas', 'sala', 'mirador', 'lejos'] });
  S.zona('sala', { nombre: 'La sala de lectura', caja: [[-19.5, -1, -64.2], [19.5, 16, -35.8]], eco: 0.7, centro: [0, 2.4, CZ + 3.4], se_ve: ['galeria', 'hornacinas', 'boca', 'mirador', 'lejos'] });
  S.zona('umbral', { nombre: 'La sala de lectura', caja: [[-7, -1, -46], [7, 16, -37.6]], eco: 0.7, reflejo: 'sala', se_ve: ['sala', 'galeria', 'hornacinas', 'boca', 'mirador', 'lejos'] });
  S.zona('mirador', { nombre: 'El mirador', caja: [[-9, -2, -78], [9, 16, -64]], exterior: true, eco: 0.12, se_ve: ['sala', 'galeria', 'boca', 'fuera', 'lejos'] });
  const solidos = [], solido = (g, M = null) => { if (!S.horno) solidos.push([g, M]); }; const { punta, reflejos } = await glaciar(S, solido), PUNTA = V(...punta), { puntos, piezas } = amuebla(S, solido, punta);
  piezas.libelula = S.libelula({ en: { x: -6.4, y: nevada(-6.4, 12.5) + 0.02, z: 12.5, ry: 0.9 }, zona: 'fuera' });

  S.sol({ dir: ASTRO, color: '#dbe8ff', fuerza: 1.05, grosor: 0.4 });
  S.ambiente({ cielo: '#4f78dc', suelo: '#14264c', fuerza: 0.07 });
  for (const [d, c, f] of [[[-0.42, 1, 0.18], '#59ffa6', 0.17], [[-0.16, 1, -0.3], '#3fedff', 0.13], [[-0.3, 1, -0.12], '#c481ff', 0.17]]) S.sol({ dir: d, color: c, fuerza: f, grosor: 16, grupo: 'norte' });
  for (const [d, c, f] of [[[0.4, 1, 0.1], '#ff89d3', 0.17], [[0.24, 1, -0.25], '#ffb347', 0.24], [[0.5, 1, 0.3], '#ff5a3a', 0.18]]) S.sol({ dir: d, color: c, fuerza: f, grosor: 16, grupo: 'sur' });
  S.luz({ x: ATRIL.x, y: 2.3, z: ATRIL.z, color: '#fff6e8', fuerza: 40, alcance: 40, radio: 0.3, grupo: 'blanco' });
  S.luces.poner('blanco', 0, 0); S.niebla({ color: '#14305c', desde: 40, hasta: 800 }); S.exposicion(0.75, 1.2);
  const HORIZONTE = '#14305c', ARRIBA = '#030818'; let auroras = null;
  if (!S.horno) {
    const cielo = S.cielo({ arriba: ARRIBA, horizonte: HORIZONTE, abajo: '#0a1430', caida: 2.6, estrellas: 2600, brillo: 1.0, nebulosa: { a: '#28407a', b: '#6f62b8', eje: [0.6, 0.5, 0.4], fuerza: 0.15 }, sol: { dir: ASTRO, color: '#dbe8ff', fuerza: 1.0 }, planetas: [{ dir: [-0.5, 0.62, 0.7], radio: 0.85, a: '#cedde7', b: '#f1f6f9' }, { dir: [0.7, 0.5, 0.6], radio: 0.22, a: '#b3bccb', b: '#e1e7f1' }], luzPlanetas: ASTRO, ventana: ficha.ventana }); auroras = crearAuroras(S, cielo.ruido, { horizonte: HORIZONTE, arriba: ARRIBA, astro: ASTRO, colorAstro: '#dbe8ff', reflejos });
  }
  const papelito = S.pantalla({ ancho: 0.44, alto: 0.24, en: new THREE.Matrix4().compose(V(0, 1.268, CZ + 0.322), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5 - Math.PI / 2, 0, 0)), V(1, 1, 1)), px: 520, brillo: 0.16, zona: 'sala', pintar: (g, w, h) => { g.fillStyle = '#efe7d6'; g.fillRect(-2, -2, w + 4, h + 4); } });
  let hojas = null, haces = null, blanco = null, catalejo = null; if (!S.horno) {
    S.progreso(0.5, 'Colgando las hojas'); const papel = await papelDeHielo(); hojas = crearHojas(S, auroras.ruido, papel); await S.respiro(); let n = 0; for (const [g] of solidos) n += g.index ? g.index.count : g.attributes.position.count; const t = new Float32Array(n * 3), v = V(0, 0, 0); let o = 0; for (const [g, M] of solidos) { const p = g.attributes.position, x = g.index?.array, m = x ? x.length : p.count; for (let i = 0; i < m; i++) { v.fromBufferAttribute(p, x ? x[i] : i); if (M) v.applyMatrix4(M); t[o++] = v.x; t[o++] = v.y; t[o++] = v.z; } }
    const bvh = new Bvh(t); haces = crearHaces(S, { ruido: auroras.ruido, papel, solido: bvh, puerta: piezas.puerta, papelito, roseton: piezas.roseton }); await S.respiro();
    blanco = await crearBlanco(S, { solidos, bvh, papel, atril: haces.atril, hojas, haces, auroras, punta: PUNTA.clone().add(V(0, 0.75, 0)) }); catalejo = crearCatalejo(S, { ojo: puntos.lente, boca: puntos.catalejo, a: PUNTA.clone().add(V(0, 0.6, 0)) });
  }
  S.limite({ centro: { x: 0, y: 0, z: -24 }, radio: 52, blando: 8 });
  S.choque(valla((x, z) => z < -2 ? Math.abs(x) - 21 : nevada(x, z) - 3.4, [[-42, -7], [42, 44]], { paso: 0.8, y0: -2, y1: 12 }));   // más arriba, por las laderas, se rodeaba el hielo y se llegaba detrás del glaciar, donde no hay suelo
  // ——— lo que se oye ———  viento fuera, el zumbido del hielo dentro, algún crujido lejano y los Aurorales, que silban de agudo a grave
  if (!S.horno) { S.sonido.fondo({ tipo: 'viento', fuerza: 0.34, en: V(0, 3, 14), alcance: 26 }); S.sonido.fondo({ tipo: 'viento', fuerza: 0.3, en: V(0, 2, -73), alcance: 18 }); S.sonido.fondo({ tipo: 'hielo', fuerza: 0.5, en: V(0, 4, -24), alcance: 34 }); S.sonido.fondo({ tipo: 'hielo', fuerza: 0.4, en: V(0, 5, CZ), alcance: 26 });
    const r = S.azar('ruidos'); let silba = 6, cruje = 14; S.cada(dt => { silba -= dt; cruje -= dt; if (silba <= 0) { silba = r.entre(13, 27); if (S.quienHabla()) silba = 4; else piezas.silba(r.entero(0, haces.lentes.ambar.on ? 5 : 3)); } if (cruje <= 0) { cruje = r.entre(18, 40); const en = V(r.entre(-14, 14), r.entre(4, 11), r.entre(-60, -10)), hz = r.entre(52, 80); S.sonido.tono({ hz, a: hz * 0.6, dura: 0.7, fuerza: 0.05, en, alcance: 60 }); S.sonido.ruido({ hz: 900, a: 260, q: 1.2, dura: 0.35, fuerza: 0.03, en, alcance: 60, retraso: 0.05 }); } }); }
  /** Un Auroral silba, como silban ellos: de cinco mil a quinientos en dos segundos. */
  piezas.silba = (i, k = 1) => { const c = S.capitan.pos, en = V(c.x + [-7, 7, -12, 12, 14, -14][i], c.y + 11, c.z - 5); S.sonido.tono({ hz: 5000 - i * 380, a: 520 - i * 24, dura: 2, forma: 'sine', fuerza: 0.012 * k, en, ataque: 0.25, alcance: 60 }); S.sonido.tono({ hz: 2500 - i * 190, a: 262 - i * 12, dura: 2.1, forma: 'sine', fuerza: 0.010 * k, en, ataque: 0.3, retraso: 0.16, alcance: 60 }); auroras?.habla(i, 2.4, 0.9 * k); };
  /** Cuántas cortinas hay encendidas en el cielo y cuánto alumbran: `n` son las del otro polo (ámbar y brasa) que ya han bajado, de 0 a 2. */
  piezas.delOtroPolo = (n, seg = 0) => { S.luces.poner('sur', [0.34, 0.68, 1][n], seg); [4, 5].forEach((i, k) => { const v = n > k ? 1 : 0; if (!auroras) return; if (seg) auroras.pon(i, v, seg); else auroras.forma[i].x = v; haces.presta(k ? 'brasa' : 'ambar', !!v); }); }; piezas.delOtroPolo(2);
  const cam = V(0, 0, 0); return { puntos: { ...puntos, atril: ATRIL, punta: PUNTA }, piezas: { ...piezas, auroras, hojas, haces, blanco, catalejo }, actualizar(dt, t) { S.camara.getWorldPosition(cam); hojas?.paso(dt, t, cam); haces?.paso(dt, t); blanco?.paso(dt, t); catalejo?.paso(dt, t); } };
}
