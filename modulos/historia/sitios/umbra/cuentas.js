// cuentas.js · Lo que cuesta de levantar Umbra y es solo números: el relieve de cerca, el de lejos y el dibujo de la ceniza. Se hace en otro hilo mientras dura el viaje (motor/aparte.js).
import * as RE from './relieve.js';
import { grano, pendientesCerca, pendientesLejos } from './numeros.js';
const aX = (a, b) => [RE.EA[0] * a + RE.EB[0] * b, RE.EA[1] * a + RE.EB[1] * b];

/** El relieve de cerca, su malla, hasta dónde llega la sombra de las dunas, cuánto cielo ve cada punto y lo que va en sus dos texturas. */
export async function cerca(respiro) {
  const { malla, fino } = await RE.levantar(respiro), { P, I } = await RE.mallar(malla, (x, z) => { const d = Math.hypot(x, z); return d < 42 ? 0.016 : 0.016 + (d - 42) * 0.004; }, respiro), sombra = RE.sombras(fino, RE.N + 1, RE.PASO), { R, A } = await pendientesCerca(fino, sombra, aX, respiro);
  return { malla, P: new Float32Array(P), I: new Uint32Array(I), sombra, R, A, cielo: await RE.cielos(malla, respiro) };
}
/** Lo lejano, en una rejilla de n × n, con sus pendientes y su sombra. */
export async function lejos(n, respiro) { const p = RE.LADO_L / n, H = await RE.lejania(respiro, n); return { H, ...await pendientesLejos(H, RE.sombras(H, n, p), n, p, aX, respiro) }; }
export { grano };
