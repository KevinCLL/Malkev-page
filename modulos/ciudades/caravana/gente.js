// Quién vive en la Caravana, dónde está cada cual y qué sombra echa.
// En el corro esperan al que llega el último: la hoguera la enciende quien acaba de llegar, y esta noche es el capitán.
import * as THREE from 'three';
import { V, torno } from '../comun/formas.js';
import { crearReptil } from './reptiles.js';
import { CUERPOS } from './arena.js';
import { enRumbo } from './plano.js';

export const FICHAS = {
  haceMucho: { nombre: 'Hace Mucho', alto: 1.42, piel: 'ceniza', ropa: 'capa', dibujo: 'caravana', rep: 0.55, colores: ['#5a2f6b', '#e6b45a', '#f2e6c6'], cresta: 'flecos', altoCresta: 1.25, papada: 1.25, papadaA: '#e6a23c', papadaB: '#a02c5a', acento: '#d9a441', tocado: 'turbante', colorTocado: ['#e9d7b0', '#8c2f3c'], broche: '#d9a441', collar: true, morro: 0.92, iris: '#d8b050', bandas: 44, motas: 0.8 },
  erase: { nombre: 'Érase', alto: 1.56, piel: 'uva', ropa: 'poncho', dibujo: 'dunas', rep: 0.5, colores: ['#1c6f7c', '#d9a441', '#f2e6c6'], cresta: 'vela', altoCresta: 1.15, papada: 1.15, papadaA: '#f2a02e', papadaB: '#d23a6e', acento: '#f0a03c', collar: true, iris: '#f0b040', bandas: 62 },
  resulta: { nombre: 'Resulta', alto: 1.50, piel: 'rosada', ropa: 'poncho', dibujo: 'zigzag', rep: 0.5, colores: ['#8c2f3c', '#e6b45a', '#f4e6c8'], cresta: 'puntas', papadaA: '#e8c23c', papadaB: '#2f8a8c', acento: '#c9506a', tocado: 'panuelo', flecos: 5, iris: '#c9d060', bandas: 52, pecas: 0.8 },
  mientras: { nombre: 'Mientras', alto: 1.47, piel: 'azul', ropa: 'poncho', dibujo: 'rayas', rep: 0.42, colores: ['#c9783a', '#5a2350', '#f6e3c0'], cresta: 'perlas', acento: '#e6b45a', papadaA: '#6fb0d8', papadaB: '#7a3aa8', bufanda: '#d9a441', iris: '#9fd0c0', bandas: 74, morro: 1.08 },
  yEntonces: { nombre: 'Y Entonces', alto: 0.93, piel: 'malva', ropa: 'poncho', dibujo: 'retales', rep: 0.55, largo: 1.12, colores: ['#e0a33c', '#3f8a7c', '#c24a5a'], cresta: 'puntas', altoCresta: 0.8, papada: 0.8, papadaA: '#f0d040', papadaB: '#e2622e', acento: '#e0a33c', tocado: 'gorro', iris: '#f0c050', bandas: 50, morro: 0.80, flecos: 3 },
  total: { nombre: 'Total', alto: 1.53, piel: 'arena', ropa: 'poncho', dibujo: 'rombos', rep: 0.48, colores: ['#5a2350', '#c04a6b', '#f1dcc0'], cresta: 'puntas', altoCresta: 0.7, acento: '#c04a6b', papadaA: '#e07a9a', papadaB: '#5a2350', tocado: 'sombrero', mano: 'taza', iris: '#d89a50', bandas: 40, morro: 1.10 },
  paraEmpezar: { nombre: 'Para Empezar', alto: 1.50, gordo: 1.16, piel: 'vino', ropa: false, delantal: '#e9d7b0', collar: true, colores: ['#b5452f', '#e6b45a', '#f4e6c8'], cresta: 'perlas', acento: '#f0c27a', papadaA: '#f0b040', papadaB: '#b5452f', tocado: 'panuelo', mano: 'cucharon', iris: '#e8a03c', bandas: 56, motas: 0.9 },
  deRepente: { nombre: 'De Repente', alto: 1.45, piel: 'ceniza', ropa: 'poncho', largo: 0.72, dibujo: 'triangulos', rep: 0.42, delantal: '#6b3f2f', colores: ['#b03a35', '#f2a65a', '#ffe2ad'], cresta: 'flecos', acento: '#f2a65a', papadaA: '#f2a65a', papadaB: '#b03a35', gafas: 'lupa', mano: 'farolillo', iris: '#a0c8e0', bandas: 66, morro: 1.04 },
  porCierto: { nombre: 'Por Cierto', alto: 1.52, piel: 'azul', ropa: 'capa', dibujo: 'lunas', rep: 0.5, colores: ['#1e2a5c', '#e6c36a', '#f2e6c6'], cresta: 'vela', acento: '#e6c36a', papadaA: '#e6c36a', papadaB: '#33439c', tocado: 'turbante', colorTocado: ['#2f3f86', '#e6c36a'], collar: true, iris: '#e6d070', bandas: 60 },
  alFinal: { nombre: 'Al Final', alto: 1.50, piel: 'malva', ropa: 'poncho', dibujo: 'estrellas', rep: 0.6, largo: 1.15, colores: ['#2f3f86', '#d9a441', '#f0dcb0'], cresta: 'flecos', altoCresta: 0.9, acento: '#d9a441', papadaA: '#8a9ae0', papadaB: '#4a3a9a', tocado: 'gorro', iris: '#d0b8f0', bandas: 48 },
  colorin: { nombre: 'Colorín', alto: 1.54, piel: 'uva', ropa: 'poncho', dibujo: 'fila', rep: 0.62, colores: ['#e9d7b0', '#5a2f6b', '#e08a3a'], cresta: 'puntas', altoCresta: 1.1, acento: '#ffb45c', papadaA: '#ffb45c', papadaB: '#8c2f4a', vara: 2, fardo: 0.9, iris: '#ffc060', bandas: 58 },
};

export async function gente(S, K) {
  const F = K.fuego0 = V(0, 0.9, 0), G = K.gente = {}, P = K.puntos, lista = K.lista = [], corro = (az, r, dentro = 0) => { const q = enRumbo(az, r); return { x: q.x, z: q.z, ry: Math.atan2(-q.x, -q.z) + dentro }; }, mete = async (id, zona, mas = {}) => { const g = G[id] = crearReptil(S, K, { ...FICHAS[id], ...mas }); g.id = id; g.zona = zona; g.objetos.forEach((o) => S.propio(o, { zona })); g.manta = S.sombra?.(0.46 * g.e, 0.55); if (g.manta) S.propio(g.manta, { zona }); g.bulto = S.movil([[torno([[0.17 * g.e, -0.2], [0.17 * g.e, 1.35 * g.e], [0, 1.4 * g.e]], 8), { tipo: 'liso', color: '#8a6aa0' }]], null, { choca: true, invisible: true, zona, en: { x: 0, y: -30, z: 0 }, id: `bulto-${id}` }); lista.push(g); await S.respiro(); return g; };
  K.pisa = (x, z, yaw, tipo, e, g) => { if (Math.hypot(x, z) > 3.4 && g.zona !== 'en-linterna') K.arena.pisada(x, z, yaw, tipo, 0.7 * Math.min(1, e)); };
  const sentada = async (id, az, r, alto = 0.17, dentro = 0) => { const g = await mete(id, '', { punto: F }); g.en(corro(az, r, dentro)); g.sienta(alto, true); return g; };
  await sentada('haceMucho', 243, 2.55); await sentada('erase', 292, 2.6); await sentada('resulta', 58, 2.55); await sentada('mientras', 98, 2.5);
  { const c = K.casas.chica, p = c.p(0.55, 0, 0.75), g = await mete('yEntonces', '', { punto: F }); g.en({ x: p.x, z: p.z, ry: Math.atan2(-p.x, -p.z) }); }
  { const c = K.casas.paraguas, p = c.p(0.20, 0, 0.15), g = await mete('total', 'campo'); g.en({ x: p.x, z: p.z, ry: c.ry + 0.55 }); g.reposo = 'sirve'; g.gesto('sirve'); }
  { const c = K.casas.fuelle, p = c.p(0.12, 0, -1.02), g = await mete('paraEmpezar', 'en-fuelle', { punto: K.sitios.olla }); g.en({ x: p.x, z: p.z, ry: c.ry + Math.PI / 2 + 0.45 }); g.reposo = 'remueve'; g.gesto('remueve'); g.inclina(0.14); }
  { const c = K.casas.linterna, p = c.p(-0.42, 0, 0.42), g = await mete('deRepente', 'en-linterna', { punto: K.sitios.taller }); g.en({ x: p.x, z: p.z, ry: c.ry + 5.35 }); g.reposo = 'sostiene'; g.gesto('sostiene'); }
  { const c = K.casas.abanico, p = c.p(0.02, 0, 0.0), g = await mete('porCierto', 'campo', { punto: K.sitios.juego }); g.en({ x: p.x, z: p.z, ry: c.ry }); g.sienta(0.10, true); g.reposo = null; }
  { const c = K.casas.yurta, p = c.p(-0.95, 0, -0.42), g = await mete('alFinal', 'en-yurta'); g.en({ x: p.x, z: p.z, ry: c.ry + 0.75 }); g.sienta(0.16, true); g.duerme(1); }
  { const g = await mete('colorin', ''); g.en({ x: 8.2, z: -21.5, ry: -0.35 }); }

  // ——— las sombras: dos cápsulas por cuerpo, las de quien esté más cerca ———
  const A = K.arena.uniformes.uCuerA.value, B = K.arena.uniformes.uCuerB.value, caja = K.arena.uniformes.uCuerCaja.value, cap = S.capitan, orden = [], otros = K.otrosCuerpos = K.piezas.cuerpos = [];   // `piezas.cuerpos`: quien traiga a alguien más (la sonda, el gato) mete aquí una función que devuelve { x, y, z, r, x2, y2, z2, r2 }, y echa sombra
  K.cada.push((dt) => {
    for (const g of lista) { g.actualizar(dt); if (g.bulto) g.bulto.position.set(g.st.x, g.st.y, g.st.z); }
    const c = cap.pos, h = cap.cabeza ?? c; let k = 0; A[k].set(c.x, c.y + 0.12, c.z, 0.13); B[k].set(h.x, Math.max(h.y - 0.36, c.y + 0.3), h.z, 0.20); k++; A[k].set(h.x, h.y - 0.28, h.z, 0.075); B[k].set(h.x, h.y + 0.02, h.z, 0.115); k++;
    for (const q of otros) { if (k > 8) break; const o = q(); if (!o) continue; A[k].set(o.x, o.y, o.z, o.r); B[k].set(o.x2 ?? o.x, o.y2 ?? o.y + 0.01, o.z2 ?? o.z, o.r2 ?? o.r); k++; }
    orden.length = 0; for (const g of lista) { const d = Math.hypot(g.st.x - c.x, g.st.z - c.z); if (d < 24) orden.push([d - (Math.hypot(g.st.x, g.st.z) < 4 ? 3 : 0), g]); } orden.sort((a, b) => a[0] - b[0]);
    for (const [, g] of orden) { if (k > CUERPOS - 2) break; const q = g.cuerpo, e = g.e; A[k].set(q.a.x, q.a.y, q.a.z, 0.155 * e); B[k].set(q.b.x, q.b.y, q.b.z, 0.12 * e); k++; A[k].set(q.c.x, q.c.y, q.c.z, 0.060 * e); B[k].set(q.d.x, q.d.y, q.d.z, 0.062 * e); k++; }
    for (; k < CUERPOS; k++) A[k].w = 0; caja.set(c.x, c.z, 28, 0);
  });
}
