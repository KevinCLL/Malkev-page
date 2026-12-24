// Preguntarle algo a la tarjeta gráfica no para la página.
//
// Si un sombreador ya está compilado.
// Chrome solo lleva la cuenta de los 128 últimos programas enlazados en cada contexto (kMaxProgramCompletionQueries). Por uno más
// viejo pregunta a la tarjeta y espera la respuesta, que llega cuando ha vaciado toda la cola. La nave pide 160 de golpe, y quien
// recorre `renderer.info.programs` empieza por los más viejos: la página se quedaba parada varios segundos en la primera visita, y
// los módulos que faltaban por montar esperaban con ella. Aquí, por uno que se ha caído de la lista no se pregunta hasta que esté
// listo el último que se pidió: mientras tanto la respuesta es «todavía no», que es gratis. Vale para la nave, para los viajes y
// para el `compileAsync` de Three, que preguntan todos por el mismo sitio.
//
// Cómo se llama la tarjeta. No cambia nunca, pero Chrome lo pregunta de nuevo cada vez y también espera a la cola entera. La calidad
// automática lo mira al empezar y otra vez al acabar la carga: la segunda se contesta aquí con lo que salió en la primera.
const LISTO = 0x91B1, CABEN = 120;                                // COMPLETION_STATUS_KHR; a Chrome le caben 128
const FIJO = new Set([0x9245, 0x9246]);                           // UNMASKED_VENDOR_WEBGL y UNMASKED_RENDERER_WEBGL

export function preguntarSinEsperar() {
  for (const C of [globalThis.WebGL2RenderingContext, globalThis.WebGLRenderingContext]) {
    const P = C?.prototype; if (!P?.linkProgram || P.mkListos) continue; P.mkListos = true;
    const { linkProgram, deleteProgram, getProgramParameter, getParameter } = P, cuentas = new WeakMap(), nombres = new WeakMap();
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
    P.getParameter = function (que) {
      if (!FIJO.has(que)) return getParameter.call(this, que);
      let n = nombres.get(this); if (!n) nombres.set(this, n = new Map());
      if (!n.has(que)) { const v = getParameter.call(this, que); if (!v) return v; n.set(que, v); }   // sin la extensión o con el contexto perdido, no hay nombre que guardar
      return n.get(que);
    };
  }
}
