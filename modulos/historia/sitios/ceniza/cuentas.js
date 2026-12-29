// cuentas.js · Lo que cuesta de levantar Ceniza y es solo números: el relieve, las rocas, la sombra y el rebote del sol, y los dibujos del suelo. Se hace en otro hilo mientras dura el viaje (motor/aparte.js).
import * as RE from './relieve.js';
import { esparcir, conRocas } from './rocas.js';
import { grano, huellas, bandejas, puntosCerca, puntosLejos } from './numeros.js';

/** El terreno en 5 × 5 trozos, para no dibujar lo que queda a la espalda. */
function trozos(P, I) {
  const T = Array.from({ length: 25 }, () => []); for (let i = 0; i < I.length; i += 3) { const x = (P[I[i] * 3] + P[I[i + 1] * 3] + P[I[i + 2] * 3]) / 3, z = (P[I[i] * 3 + 2] + P[I[i + 1] * 3 + 2] + P[I[i + 2] * 3 + 2]) / 3; T[Math.min(4, Math.floor((x - RE.X0) / RE.LADO * 5)) + 5 * Math.min(4, Math.floor((z - RE.Z0) / RE.LADO * 5))].push(I[i], I[i + 1], I[i + 2]); }
  return T.map(t => { const de = new Map(), Q = [], J = t.map(i => { let j = de.get(i); if (j === undefined) { de.set(i, j = Q.length / 3); Q.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } return j; }); return { P: new Float32Array(Q), I: new (de.size > 65535 ? Uint32Array : Uint16Array)(J) }; });
}
/** Lo de cerca: el relieve, sus rocas, hasta dónde llega la sombra, la luz que rebota, la malla (entera y en trozos) y lo que va en sus tres texturas. */
export async function cerca(respiro) {
  const { malla, fino } = await RE.levantar(respiro), rocas = esparcir(malla), sombra = RE.sombras(conRocas(fino, rocas), RE.N + 1, RE.PASO); await respiro?.(); const { luz, hielo } = await RE.rebote(malla, sombra, respiro);
  const { P, I } = await RE.mallar(malla, (x, z) => { const d = Math.hypot(x - RE.CX, z - RE.CZ); return d < 33 ? 0.032 : 0.04 + (d - 33) * 0.0025; }, respiro), puntos = await puntosCerca({ fino, sombra, luz, hielo }, respiro);
  return { malla, fino, rocas, sombra, luz, hielo, P: new Float32Array(P), I: new Uint32Array(I), trozos: trozos(P, I), ...puntos };
}
/** Lo lejano, en una rejilla de n × n: alturas (H) y lo que va en su textura (R). */
export async function lejos(n, respiro) { const H = await RE.lejania(respiro, n); return { H, R: await puntosLejos(H, RE.sombras(H, n, RE.LADO_L / n), n, respiro) }; }
/** Los dibujos pequeños: lo que deja quien pasa y lo que está marcado en las bandejas. */
export const dibujos = () => ({ huella: huellas(), bandeja: bandejas() });
export { grano };
