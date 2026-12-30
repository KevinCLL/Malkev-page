// Los vecinos de la calle: tres que pasean, cinco al sol o a la sombra en sus barreños, y quien lleva el quiosco.
import { V } from '../comun/formas.js';
import { crearArbol } from '../arboles.js';
import { ZC } from './obra.js';

/** Pone un árbol en su sitio y lo apunta para que se mueva, luzca de noche y se le pueda saludar. */
export function vecino(S, K, o, en, { zona = ZC, sombra = true, choca = false } = {}) { const a = crearArbol(S, { ...o, sombra: sombra ? K.rayas : null, choca: choca ? { zona } : null }); a.en(en); for (const q of a.objetos) S.propio(q, { zona }); K.arboles.push(a); a.id = o.id || o.nombre.toLowerCase(); a.zona = zona; return a; }

/** Saludar: se inclinan ocho grados en seis segundos y esperan. Al enderezarse, dicen algo. Con `arbol.callado = true` no se les puede saludar: lo usa quien tenga otra cosa que hablar con ellos. */
export function saludable(S, K, a, dice, { radio = null, alto = 1.75, en = null } = {}) {
  let n = 0, ocupado = false; const ry0 = a.ry, p = () => en || V(a.pos.x + Math.sin(a.ry) * 0.35, a.pos.y + alto, a.pos.z + Math.cos(a.ry) * 0.35), u = S.usar({ id: `corona-${a.id}`, en: p(), radio: radio ?? a.pisa + 2.3, tol: 0.55, atraves: true, texto: `Saludar a ${a.nombre}`, cuando: () => !ocupado && !a.callado, async hacer() { ocupado = true; const iba = a.anda; a.quedo = true; a.encara(S.capitan.pos); a.inclina(1); a.sacude(0.35); S.sonido.golpe({ tipo: 'madera', en: a.cara, fuerza: 0.12, hz: 0.42 }); S.emitir('saludo', { quien: a.id }); await S.espera(iba ? 3.4 : 2.6); a.habla(2.6); S.aviso(`«${dice[n++ % dice.length]}»`); await S.espera(3.2); a.inclina(0); a.quedo = false; if (!iba && !a.anda) a.gira(ry0); else a.gira(null); await S.espera(1.5); ocupado = false; } }); a.uso = u; K.cada.push(() => { if (!en) u.en?.copy?.(p()); }); return u;
}

export function vida(S, K) {
  if (S.horno) return; const G = {}, B = K.barrenos, sube = (p) => ({ x: p.x, y: p.y - 0.02, z: p.z });
  const pon = (o, en, op) => (G[o.id || o.nombre.toLowerCase()] = vecino(S, K, o, en, op));
  // --- sentados
  pon({ nombre: 'Olma', alto: 7.6, forma: 'bola', copa: 'magenta', lleva: ['gafas'], quieto: true }, { ...sube(B[0]), ry: -1.05 }); pon({ nombre: 'Laurel', alto: 6.6, forma: 'lloron', copa: 'violeta', quieto: true }, { ...sube(B[4]), ry: 1.35 }); pon({ nombre: 'Jacaranda', alto: 7.8, forma: 'pisos', copa: 'rosa', lleva: ['nido'], quieto: true }, { ...sube(B[2]), ry: -1.4 }); pon({ nombre: 'Enebro', alto: 5.4, forma: 'candelabro', copa: 'verde', lleva: ['bufanda'], quieto: true }, { ...sube(B[5]), ry: 1.2 }); pon({ nombre: 'Serbal', alto: 6.2, forma: 'columna', copa: 'ambar', quieto: true }, { ...sube(B[3]), ry: -0.9 });
  pon({ nombre: 'Ceiba', alto: 8.2, forma: 'sombrilla', copa: 'azul', lleva: ['cinta'], grueso: 0.9, quieto: true, pisa: 1.02 }, { x: K.quiosco.x, y: K.quiosco.y, z: K.quiosco.z, ry: -1.9 });
  // --- paseando
  const tilo = pon({ nombre: 'Tilo', alto: 6.4, forma: 'sombrilla', copa: 'magenta', lleva: ['farolillos'] }, { x: 6.6, y: 0, z: -24, ry: Math.PI }, { choca: true }), sabina = pon({ nombre: 'Sabina', alto: 8.2, forma: 'columna', copa: 'verde', lleva: ['cinta'] }, { x: -6.7, y: 0, z: -38, ry: Math.PI }, { choca: true }), majuelo = pon({ nombre: 'Majuelo', alto: 3.3, forma: 'bola', copa: 'rosa', lleva: ['regadera'], voz: 1.8 }, { x: 6.5, y: 0, z: -57, ry: 0 }, { choca: true });
  const pasea = async (a, L, v, para) => { let i = 0; for (;;) { const q = L[i++ % L.length]; if (await a.ve([V(q[0], 0, q[1])], { v }) === false) return; if (q[2]) { if (q[3] !== undefined) a.gira(q[3]); await S.espera(q[2] * para); } } }; const va = (p) => p.catch(() => {});
  va(pasea(tilo, [[6.6, -40], [6.3, -46, 9, 1.1], [6.6, -62], [6.6, -96, 7, 0], [6.6, -78], [6.6, -46], [6.6, -12, 8, 0]], 0.62, 1)); va(pasea(sabina, [[-6.7, -60, 6, -1.57], [-6.7, -98, 9, 0], [-6.7, -66], [-6.7, -15, 9, -1.57]], 0.70, 1)); va(pasea(majuelo, [[6.4, -58], [0, -58, 5, 0], [-6.4, -58], [-6.4, -20.2], [0, -20, 7, 3.1], [6.4, -20], [6.4, -34, 4, 1.57]], 0.95, 1));
  // --- lo que dicen
  const D = { olma: ['Pasa, pasa. Hoy hay sitio. Y ayer también.', 'Te toca mover. Piénsatelo bien.', 'Tu silla está en la sala de juegos. Es la que parece tuya.'], laurel: ['Aquí la luz viene con agua. No hay que elegir.', 'No dormía. Escuchaba con los ojos cerrados.'], jacaranda: ['Dos soles, dos sombras. La pequeña es la mía.', 'Tengo inquilinos en la copa. Pagan en canciones.'], enebro: ['La sombra también hay que cuidarla. Se queda sola.', 'La bufanda no es por el frío. Es por si alguien la pide.'], serbal: ['Mis votos no cuentan hasta la primavera. Voto igual.', 'El otoño es una opinión que dura tres meses.'], ceiba: ['La de mediodía viene doble. Siéntate antes.', 'La sombra es de la casa. Que aproveche.'], tilo: ['Voy despacio. Así llego a la hora que sea.', 'He quedado con alguien al otro lado. Mañana.'], sabina: ['Las puertas son bajas a propósito. Se entra saludando.', 'Abajo crecí yo. Desde aquí se ve mi charco.'], majuelo: ['Llevo agua. Se me cae la mitad, pero crece por donde paso.', '¡Sé andar desde el martes!'] };
  const donde = { ceiba: { en: V(K.quiosco.x - 1.9, 1.35, K.quiosco.z + 0.7), radio: 2.6 } }; for (const [id, d] of Object.entries(D)) saludable(S, K, G[id], d, donde[id]);
  K.gente = G; K.piezas.vecinos = G; K.puntos.vecinos = ['olma', 'laurel', 'ceiba', 'jacaranda', 'enebro', 'serbal'].map((id) => G[id].pos);
  K.cada.push((dt) => { for (const a of K.arboles) a.actualizar(dt); });
}
