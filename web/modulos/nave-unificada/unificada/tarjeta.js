// Qué tarjeta gráfica hay, sin esperar a que despierte.
//
// Su nombre decide el nivel de calidad, y es lo primero que pregunta la nave. La respuesta no llega hasta que el navegador ha puesto en
// marcha la tarjeta: más de medio segundo con la página parada y todo lo demás detrás. De una visita a otra no cambia, así que se
// contesta con la de la última vez y se comprueba más tarde, cuando preguntar ya es gratis (arranque.js).
// Y en la primera visita se pregunta una sola vez, nada más abrir: a mitad de la carga la respuesta esperaba a que la tarjeta acabase de
// compilar, otros 0,7 s.

import { ligera, LADO } from './memoria.js';

const CLAVE = 'malkevnia.tarjeta.v1', NOMBRE = 0x9246, MARCA = 0x9245, MAYOR = 0x0D33;         // UNMASKED_RENDERER_WEBGL, UNMASKED_VENDOR_WEBGL y MAX_TEXTURE_SIZE
const POR_SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
const P = globalThis.WebGL2RenderingContext?.prototype;
let preguntar = null, sabida = null, sinComprobar = false;

/** Desde ahora quien pregunte recibe lo de la última visita o, si es la primera, lo que contestó la tarjeta la primera vez. */
export function recordarTarjeta() {
  if (!P || preguntar) return;
  try { sabida = JSON.parse(localStorage.getItem(CLAVE)); } catch { sabida = null; }
  preguntar = P.getParameter; if (!sabida?.nombre || sabida.navegador !== navigator.userAgent) sabida = null;
  sinComprobar = true; const oido = {};
  P.getParameter = function (que) {
    if (que === MAYOR && ligera()) return LADO;                    // lo que pase de ahí lo encoge Three al subirlo
    if (que !== NOMBRE && que !== MARCA) return preguntar.call(this, que);
    if (sabida) return que === NOMBRE ? sabida.nombre : sabida.marca;
    const r = oido[que] = preguntar.call(this, que); if (oido[NOMBRE] && oido[MARCA]) sabida = { nombre: String(oido[NOMBRE]), marca: String(oido[MARCA]) };
    return r;
  };
}

/** La pregunta de verdad. Devuelve true si la tarjeta no es la que se creía (otro equipo con el mismo perfil, un portátil con dos). */
export function comprobarTarjeta(gl) {
  if (!preguntar || !gl.getExtension('WEBGL_debug_renderer_info')) return false;
  const nombre = String(preguntar.call(gl, NOMBRE) || ''), marca = String(preguntar.call(gl, MARCA) || ''), otra = sinComprobar && !!sabida && nombre !== sabida.nombre, guardada = sabida?.navegador;
  sinComprobar = false;
  try {
    if (!nombre || POR_SOFTWARE.test(nombre)) localStorage.removeItem(CLAVE);     // sin tarjeta no se da nada por sabido: puede ser cosa de un día
    else if (sabida?.nombre !== nombre || guardada !== navigator.userAgent) localStorage.setItem(CLAVE, JSON.stringify({ nombre, marca, navegador: navigator.userAgent }));
  } catch { /* sin almacenamiento */ }
  if (nombre) sabida = { nombre, marca };
  return otra;
}
