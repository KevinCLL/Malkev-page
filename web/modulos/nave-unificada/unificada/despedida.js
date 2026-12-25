// Devolver la tarjeta gráfica de un viaje sin que se note.
//
// Cada viaje pinta en un lienzo suyo y al cerrarse suelta su contexto (`forceContextLoss`), para que la tarjeta recupere la memoria. Esa
// orden para la página hasta que la tarjeta acaba todo lo que tenga en cola: 0,2 s de más en negro al despegar de un planeta, y varios si el
// viaje aún estaba preparando sombreadores. Aquí se apunta y ya está. Una valla dice, sin esperar, cuándo se ha vaciado la cola, y entonces
// se suelta en un momento en que nadie mira: el capitán quieto, un panel abierto o la página tapada.
const QUIETO = 1200, TOPE = 45000, CABEN = 3, CADA = 300;   // ms parado para darlo por quieto · ms como mucho · cuántos esperan a la vez
/** Los lienzos que se sueltan adrede: quedarse sin su 3D no es una avería (apagon.js). */
export const soltados = new WeakSet();

/**
 * despedirse({ lista, tapada, huella })
 *   lista()   ¿está ya la nave a bordo? Antes no se aplaza nada: la cortina de carga tapa la espera
 *   tapada()  ¿puede pararse la página ahora mismo sin que se vea?
 *   huella()  dónde está y a dónde mira el capitán, o null si no está en la nave
 */
export function despedirse({ lista, tapada, huella }) {
  const P = globalThis.WebGL2RenderingContext?.prototype; if (!P || P.mkDespedida) return; P.mkDespedida = true;
  const pedir = P.getExtension, dadas = new WeakMap(), cola = []; let reloj = 0, antes = null, desde = 0;

  function mirar() {
    const t = performance.now(), h = huella(), d = cola[0]; if (!d) { clearInterval(reloj); reloj = 0; return; }
    if (h === null || h !== antes) { antes = h; desde = t; }
    const { gl } = d; if (gl.isContextLost()) return void cola.shift();
    if (d.valla && gl.clientWaitSync(d.valla, 0, 0) !== gl.TIMEOUT_EXPIRED) { gl.deleteSync(d.valla); d.valla = null; }
    const calma = tapada() || (h !== null && t - desde > QUIETO);
    if ((!d.valla && calma) || cola.length > CABEN || t - d.t > TOPE) { cola.shift(); try { d.ext.loseContext(); } catch { /* ya no estaba */ } }
  }
  function dejar(gl, ext) {
    soltados.add(gl.canvas);
    if (!lista()) return ext.loseContext();
    if (gl.isContextLost() || cola.some(d => d.gl === gl)) return;
    // el lienzo se queda como está: encogerlo para devolver antes su memoria espera a la tarjeta igual que soltarlo (0,2 s al despegar)
    const valla = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    cola.push({ gl, ext, valla, t: performance.now() }); reloj ||= setInterval(mirar, CADA);
  }
  P.getExtension = function (nombre) {
    const ext = pedir.call(this, nombre); if (nombre !== 'WEBGL_lose_context' || !ext) return ext;
    if (!dadas.has(this)) dadas.set(this, { loseContext: () => dejar(this, ext), restoreContext: () => ext.restoreContext() });
    return dadas.get(this);
  };
}
