// Plano de Primera Voz: dónde está cada cosa, en metros. Este es x > 0, el norte es z < 0; los azimutes van de este a sur.
export const MAR = -0.8, G = Math.PI / 180;
export const PLAZA = { x: 0, z: -28, R: 14, r: 5 };
const desde = (az, d) => ({ az: az * G, x: PLAZA.x + Math.cos(az * G) * d, z: PLAZA.z + Math.sin(az * G) * d });
export const SALA = { x: 0, z: -66, R: 17, alto: 15.5, y0: 2.4, ojo: 2.6, pozo: 10, puertas: [{ az: Math.PI / 2, ancho: 3, alto: 3.5 }, { az: -Math.PI / 2, ancho: 2, alto: 2.7 }] };
/** Cúpulas fijas. `puerta` es el azimut de la puerta visto desde su propio centro: siempre mira a la plaza. */
export const CONCHAS = { ...desde(141, 24.6), R: 7.4, alto: 7.6, y0: 1.3, ojo: 0.9 };
export const TALLER = { ...desde(41, 23.4), R: 6.6, alto: 6.0, y0: 1.5, ojo: 1.5 };
export const MIRADOR = { ...desde(-43, 23), R: 5.6, alto: 8.2, y0: 1.4, ojo: 4.4, piso: 4.6 };
export const DESPENSA = { ...desde(-137, 18.6), R: 3.1, alto: 3.9, y0: 1.1, ojo: 0, sala: { x: -20.5, z: -49.5, R: 5.6, y: -7.2, alto: 4.2 } };
for (const c of [CONCHAS, TALLER, MIRADOR, DESPENSA]) { c.puerta = c.az + Math.PI; c.ancho = 1.7; c.altoPuerta = 2.6; }
export const TERRAZA = { x: 0, z: -90.2, R: 4.6 };
/** Cúpulas sueltas: dónde se quedan amarradas y desde dónde vienen. `mira` es hacia dónde queda su puerta. */
export const SUELTAS = {
  este: { x: 20.6, z: -28, mira: Math.PI, lejos: { x: 47, z: -40, mira: Math.PI + 0.75 }, torno: { x: 12.1, z: -30.6 }, noray: { x: 13.6, z: -28 }, hz: 98, color: '#89bcff' },
  oeste: { x: -20.6, z: -28, mira: 0, lejos: { x: -49, z: -22, mira: -0.6 }, torno: { x: -12.1, z: -25.4 }, noray: { x: -13.6, z: -28 }, hz: 73.4, color: '#ff61e1' },
  norte: { x: 0, z: -101.4, mira: Math.PI / 2, lejos: { x: 9, z: -131, mira: Math.PI / 2 + 0.8 }, torno: { x: 2.7, z: -91.6 }, noray: { x: 0, z: -94.4 }, hz: 123.5, color: '#3fffed' },
};
export const SUELTA = { R: 4.3, alto: 4.7, y0: 1.2, ojo: 0.5, ancho: 1.5, altoPuerta: 2.35 };
export const EMBARCADERO = { x: 0, z: 11.2, R: 7 };
