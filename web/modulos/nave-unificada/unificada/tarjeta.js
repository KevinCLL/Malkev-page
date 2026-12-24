// Qué tarjeta gráfica hay, sin esperar a que despierte.
//
// Su nombre decide el nivel de calidad, y es lo primero que pregunta la nave. La respuesta no llega hasta que el navegador ha puesto en
// marcha la tarjeta: más de medio segundo con la página parada y todo lo demás detrás. De una visita a otra no cambia, así que se
// contesta con la de la última vez y se comprueba más tarde, cuando preguntar ya es gratis (arranque.js).

const CLAVE = 'malkevnia.tarjeta.v1', NOMBRE = 0x9246, MARCA = 0x9245;         // UNMASKED_RENDERER_WEBGL y UNMASKED_VENDOR_WEBGL
const POR_SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
const P = globalThis.WebGL2RenderingContext?.prototype;
let preguntar = null, sabida = null, sinComprobar = false;

/** Desde ahora y hasta `comprobarTarjeta`, quien pregunte recibe lo de la última visita. */
export function recordarTarjeta() {
  if (!P || preguntar) return;
  try { sabida = JSON.parse(localStorage.getItem(CLAVE)); } catch { sabida = null; }
  preguntar = P.getParameter; sinComprobar = !!sabida?.nombre && sabida.navegador === navigator.userAgent;
  P.getParameter = function (que) { return sinComprobar && (que === NOMBRE || que === MARCA) ? (que === NOMBRE ? sabida.nombre : sabida.marca) : preguntar.call(this, que); };
}

/** La pregunta de verdad. Devuelve true si la tarjeta no es la que se creía (otro equipo con el mismo perfil, un portátil con dos). */
export function comprobarTarjeta(gl) {
  if (!preguntar || !gl.getExtension('WEBGL_debug_renderer_info')) return false;
  const nombre = String(preguntar.call(gl, NOMBRE) || ''), marca = String(preguntar.call(gl, MARCA) || ''), otra = sinComprobar && nombre !== sabida.nombre;
  sinComprobar = false;
  try {
    if (!nombre || POR_SOFTWARE.test(nombre)) localStorage.removeItem(CLAVE);     // sin tarjeta no se da nada por sabido: puede ser cosa de un día
    else if (sabida?.nombre !== nombre || sabida.navegador !== navigator.userAgent) localStorage.setItem(CLAVE, JSON.stringify({ nombre, marca, navegador: navigator.userAgent }));
  } catch { /* sin almacenamiento */ }
  return otra;
}
