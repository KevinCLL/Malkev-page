// Lo que suena en la Corona y lo que se puede hacer por la calle: esperar a la pausa, probar la luz del quiosco, echar una hoja al buzón,
// ponerse una bufanda que da once vueltas y beber de una fuente que cae despacio.
import { V } from '../comun/formas.js';
import { ASAMBLEA, JUEGOS, VIVERO } from './plano.js';

export function usos(S, K) {
  if (S.horno) return; const az = S.azar('sonidos de la corona'), son = S.sonido, cap = S.capitan, cerca = (p, d) => Math.hypot(cap.pos.x - p.x, cap.pos.z - p.z) < d;
  // --- fondos: el aire del anillo, la obra que gira, el agua, y dos sitios donde se habla bajito
  const FU = { aire: 0.13, obra: 0.09, asamblea: 0.08, juegos: 0.10 }, F = { aire: son.fondo({ tipo: 'viento', fuerza: FU.aire }), obra: son.fondo({ tipo: 'maquina', fuerza: FU.obra }), asamblea: son.fondo({ tipo: 'voces', fuerza: FU.asamblea, en: V(ASAMBLEA.x, 3, ASAMBLEA.z), alcance: 34 }), juegos: son.fondo({ tipo: 'voces', fuerza: FU.juegos, en: V(JUEGOS.x, 3, JUEGOS.z), alcance: 15 }) };
  for (const [i, p] of (K.aguas || []).entries()) { FU[`agua${i}`] = 0.15; F[`agua${i}`] = son.fondo({ tipo: 'lluvia', fuerza: 0.15, en: p, alcance: 8 }); }
  const musica = () => son.musica({ raiz: 73.42, acordes: [[0, 7, 11, 14], [5, 9, 12, 16], [-3, 4, 7, 12], [2, 6, 9, 14]], compas: 11, densidad: 0.30, brillo: 680, fuerza: 0.40 }); musica(); let callado = 0;
  K.piezas.calla = (k) => { callado = k; for (const n in F) F[n]?.fuerza?.(k ? 0 : FU[n], k ? 0.8 : 2.5); if (k) son.musica(null); else musica(); };
  // --- lo suelto: maderas que crujen, hojas que se rozan, inquilinos en la copa de Jacaranda, el móvil del vivero y alguna ficha sobre el tablero
  let cruje = 3, pia = 6, suena = 4, ficha = 9, abierta = 0; const movil = V(VIVERO.x, 6.5, VIVERO.z), mesa = V(JUEGOS.x, 1.2, JUEGOS.z), q = V();
  K.cada.push((dt) => {
    const ab = (K.piezas.asamblea?.abre ?? 0) > 0.05 || cerca(ASAMBLEA, 17) ? 1 : 0; if (ab !== abierta) { abierta = ab; FU.asamblea = ab ? 0.30 : 0.08; if (!callado) F.asamblea?.fuerza?.(FU.asamblea, 1.2); } if (callado) return;
    if ((cruje -= dt) <= 0) { cruje = 3.5 + 6 * az(); const L = K.arboles.filter((a) => cerca(a.pos, 17)); if (L.length) { const a = L[Math.floor(az() * L.length)]; q.copy(a.pos).setY(a.pos.y + 3.4); if (az() < 0.55) son.golpe({ tipo: 'madera', en: q, fuerza: 0.05 + 0.05 * az(), hz: 0.28 + 0.2 * az() }); son.ruido({ hz: 2300 + 1500 * az(), q: 0.7, dura: 0.9 + 0.9 * az(), fuerza: 0.035, en: q, ataque: 0.3 }); } }
    if ((pia -= dt) <= 0) { pia = 7 + 10 * az(); const j = K.gente?.jacaranda; if (j && cerca(j.pos, 26)) { q.copy(j.pos).setY(j.pos.y + 6); const n = 2 + Math.floor(az() * 4), h = 1750 + 700 * az(); for (let i = 0; i < n; i++) son.tono({ hz: h * (1 + 0.08 * i), a: h * (1.35 - 0.1 * i), dura: 0.09 + 0.04 * az(), forma: 'sine', fuerza: 0.07, retraso: i * (0.13 + 0.05 * az()), eco: 0.6, en: q }); } }
    if ((suena -= dt) <= 0) { suena = 4 + 6 * az(); if (cerca(movil, 15)) son.campana({ hz: 1174.7 * [1, 1.125, 1.25, 1.5, 1.6875][Math.floor(az() * 5)], dura: 3.2, fuerza: 0.06, en: movil }); }
    if ((ficha -= dt) <= 0) { ficha = 14 + 16 * az(); if (cerca(mesa, 13)) { son.golpe({ tipo: 'madera', en: mesa, fuerza: 0.16, hz: 1.5 }); son.golpe({ tipo: 'madera', en: mesa, fuerza: 0.10, hz: 1.7 }); } }
  });
  // --- usos de la calle: cada uno tiene sus tres respuestas, por turno
  const turno = (id, en, texto, dice, { radio = 2, suena: s = null, ...mas } = {}) => { let i = 0; return S.usar({ id, en, radio, tol: 0.5, texto, ...mas, hacer() { S.aviso(dice[i++ % dice.length]); s?.(i); S.emitir(id.replace('corona-', ''), { veces: i }); } }); };
  // la pausa: Verdanza tapa los dos soles, abajo se encienden los bosques y todo el mundo merienda. Nadie lo llama eclipse
  if (K.quiosco) {
    let en = false; const O = K.quiosco; K.piezas.esperaPausa = async (dura = 36) => { if (en) return; en = true; S.emitir('pausa', { empieza: true }); S.aviso('Verdanza tapa los soles. Quien estaba votando deja de votar.'); son.campana({ hz: 293.7, dura: 7, fuerza: 0.13 }); son.campana({ hz: 440, dura: 6, fuerza: 0.076, retraso: 0.5 }); await K.piezas.pausa(1, 9); S.aviso('La pausa. Se encienden los bosques de abajo y sale la merienda.'); K.gente?.ceiba?.habla?.(2.4); await S.espera(dura); if (K.piezas.sinPausa) { en = false; return; } son.campana({ hz: 440, dura: 6, fuerza: 0.10 }); await K.piezas.pausa(0, 9); S.aviso('Vuelve la luz. Nadie ha terminado de merendar.'); S.emitir('pausa', { empieza: false }); en = false; };
    S.usar({ id: 'corona-pausa', en: V(O.x - 1.75, 1.2, O.z - 0.95), radio: 2.5, tol: 0.45, texto: 'Esperar a la pausa', cuando: () => !en && K.piezas.enPausa < 0.01 && !K.piezas.sinPausa, hacer: () => { K.piezas.esperaPausa(); } });
    turno('corona-luz', V(O.x + 0.2, 1.2, O.z + 1.95), 'Probar una luz', ['«Mañana tibia». Sabe a las siete y media.', '«Mediodía doble». Llena mucho. Se comparte.', '«Luz de Brizna». Se toma fría y a sorbos.', '«La de ayer, a mitad». Sigue estando buena.'], { radio: 2.4, suena: (i) => son.campana({ hz: 523.3 * [1, 1.25, 1.5, 1.125][i % 4], dura: 2.4, fuerza: 0.10, en: O }) });
  }
  if (K.buzon) turno('corona-buzon', K.buzon, 'Echar una hoja al buzón', ['Cae encima de otras muchas. El buzón suena a lleno.', 'Tu idea entra en el orden del día. Detrás de las hojas.', 'Esa ya la habían tenido, en 871. Les sigue pareciendo buena.'], { suena: () => { son.golpe({ tipo: 'madera', en: K.buzon, fuerza: 0.35, hz: 1.3 }); son.ruido({ hz: 3000, q: 0.6, dura: 0.5, fuerza: 0.05, en: K.buzon }); } });
  (K.perchas || []).forEach((p, i) => turno(`corona-bufanda-${i}`, p, 'Probarse una bufanda', i ? ['Mide lo que una escalera. Se la pone la escalera.', 'La devuelves mejor doblada de como estaba.', 'Esta es de Enebro. Te la prestaría.'] : ['Te da once vueltas. Abriga hasta las ideas.', 'Pica un poco. La lana es de liquen.', 'Es de verano. Se nota en que pesa la mitad.'], { suena: () => son.golpe({ tipo: 'tela', en: p, fuerza: 0.5 }) }));
  (K.aguas || []).forEach((p, i) => turno(`corona-fuente-${i}`, p, 'Beber de la fuente', ['Fría, y sabe un poco a hoja.', 'Cae tan despacio que da tiempo a cambiar de idea.', 'Un cartel diría «agua potable». Aquí se da por hecho.'], { radio: 2.1, suena: () => son.golpe({ tipo: 'agua', en: p, fuerza: 0.35, hz: 1.4 }) }));
}
