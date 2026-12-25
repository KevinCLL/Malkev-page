// Un apagón: la tarjeta gráfica se reinicia (un controlador que se cuelga o se actualiza, el ordenador que vuelve de suspenderse), o el móvil le
// quita el 3D a la página mientras se está en otra aplicación. Todos los lienzos se quedan vacíos de golpe.
//
// La nave vuelve sola: Three sube otra vez lo suyo y los módulos rehacen lo que tenían horneado. Pero hay que compilar de nuevo los sombreadores, y
// entretanto se veía una pantalla negra con los letreros encima, sin que nada dijera por qué. Aquí la tapa la pantalla de carga de siempre hasta que
// vuelve a dibujar. Si el navegador no devuelve el 3D (lo niega cuando se cuelga varias veces seguidas), ofrece encender la nave desde cero.
import { soltados } from './despedida.js';
import { sinCopia, ligera, aligerar } from './memoria.js';

const PACIENCIA = 8000, CADA = 250;   // ms a la vista sin que vuelva el 3D, y cada cuánto se mira
const fotograma = () => new Promise(r => requestAnimationFrame(r));

/**
 * `sitio()`: el enlace del sitio donde está el capitán, para volver a él si hay que cargar la página otra vez.
 * `rehacer()`: lo que haya que hacer, ya con el 3D de vuelta, para que un viaje que no sepa recuperarse solo vuelva a estar como estaba.
 */
export function vigilarApagones({ sitio, rehacer }) {
  const vacios = new Set(); let abierta = null;
  const desdeCero = () => { try { history.replaceState(history.state, '', '#' + sitio()); } catch { /* sin permiso: se empieza por donde diga la dirección */ } location.reload(); };

  async function tapar(aLaVista) {
    const { loadingScreen } = await import('../modulos/intro/carga.js');
    const carga = loadingScreen(document.body, { titulo: 'Volviendo a encender la nave', texto: 'La tarjeta gráfica se ha reiniciado…', pasos: false, indeterminada: true, retardo: 350 });
    carga.el.dataset.viaje = 'apagon';   // si se vuelve a abrir un viaje, que no saque otra (intro/montaje.js)
    let esperando = 0, ofrecido = false;
    // en un móvil hay imágenes que solo estaban en la tarjeta. Si se ha reiniciado con la nave a la vista será que no le cabía: a la próxima, ligera. Y si
    // ya lo era, no se insiste: se ofrece el botón
    if (sinCopia() && !(aLaVista && ligera())) {
      while (document.hidden || esperando < 1200) { await new Promise(r => setTimeout(r, CADA)); esperando += CADA; }
      if (aLaVista) aligerar(); return desdeCero();
    }
    // un viaje que no sepa seguir se cierra, y con él su lienzo: ya no hay que esperarlo
    while (sinCopia() || [...vacios].some(c => c.isConnected)) {
      await new Promise(r => setTimeout(r, CADA)); if (!document.hidden) esperando += CADA;
      if (esperando < PACIENCIA || ofrecido) continue; ofrecido = true;
      carga.setLabel('El navegador no devuelve el 3D');
      carga.addLink('Encender la nave desde cero', desdeCero);
    }
    vacios.clear(); await rehacer?.();
    // el primer fotograma compila todo lo que se ve, con la página parada; con el tercero ya se ha enseñado
    for (let i = 0; i < 3; i++) await fotograma();
    await carga.hide({ duracion: 650 });
  }
  // estos avisos no suben por el documento, pero sí bajan: así se oyen los de todos los lienzos, también los de los viajes que aún no se han abierto
  addEventListener('webglcontextlost', ({ target: c }) => { if (soltados.has(c)) return; vacios.add(c); abierta ||= tapar(!document.hidden).catch(e => console.warn('apagón', e)).finally(() => { abierta = null; }); }, true);
  addEventListener('webglcontextrestored', ({ target: c }) => vacios.delete(c), true);
}
