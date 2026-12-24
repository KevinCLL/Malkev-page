// Preguntar si un sombreador ya está compilado no para la página.
//
// Chrome solo lleva la cuenta de los 128 últimos programas enlazados en cada contexto (kMaxProgramCompletionQueries). Por uno más
// viejo pregunta a la tarjeta y espera la respuesta, que llega cuando ha vaciado toda la cola. La nave pide 160 de golpe, y quien
// recorre `renderer.info.programs` empieza por los más viejos: la página se quedaba parada varios segundos en la primera visita, y
// los módulos que faltaban por montar esperaban con ella. Aquí, por uno que se ha caído de la lista no se pregunta hasta que esté
// listo el último que se pidió: mientras tanto la respuesta es «todavía no», que es gratis. Vale para la nave, para los viajes y
// para el `compileAsync` de Three, que preguntan todos por el mismo sitio.
const LISTO = 0x91B1, CABEN = 120;                                // COMPLETION_STATUS_KHR; a Chrome le caben 128

export function preguntarSinEsperar() {
  for (const C of [globalThis.WebGL2RenderingContext, globalThis.WebGLRenderingContext]) {
    const P = C?.prototype; if (!P?.linkProgram || P.mkListos) continue; P.mkListos = true;
    const { linkProgram, deleteProgram, getProgramParameter } = P, cuentas = new WeakMap();
    P.linkProgram = function (p) {
      if (p) {
        let c = cuentas.get(this); if (!c) cuentas.set(this, c = { n: 0, turno: new Map(), ultimo: null });
        c.turno.delete(p); c.turno.set(p, ++c.n); c.ultimo = p;
      }
      return linkProgram.call(this, p);
    };
    P.deleteProgram = function (p) {
      const c = cuentas.get(this);
      if (c?.turno.delete(p) && c.ultimo === p) c.ultimo = [...c.turno.keys()].pop() || null;
      return deleteProgram.call(this, p);
    };
    P.getProgramParameter = function (p, que) {
      if (que === LISTO) {
        const c = cuentas.get(this), t = c?.turno.get(p);
        if (t && c.n - t >= CABEN && getProgramParameter.call(this, c.ultimo, LISTO) === false) return false;
      }
      return getProgramParameter.call(this, p, que);
    };
  }
}
