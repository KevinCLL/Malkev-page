// Preguntarle algo a la tarjeta gráfica no para la página, y lo que compila se guarda entero para la próxima visita.
//
// Si un sombreador ya está compilado.
// Hay que pedir la extensión KHR_parallel_shader_compile, y Chrome vigila desde entonces cada programa que se enlaza. Eso cuesta dos cosas:
//   - solo lleva la cuenta de los 128 últimos. Por uno más viejo pregunta a la tarjeta y espera a que vacíe toda la cola;
//   - el programa que encuentra acabado mientras vigila no lo guarda en el disco: lo da por hecho antes de decir de qué página es. En la
//     primera visita se perdía así entre un tercio y tres cuartas partes de los 190, y la segunda volvía a compilarlos.
// La tarjeta compila en paralelo con la extensión y sin ella, así que no se pide de verdad hasta la primera pregunta. Quien pregunta antes
// de que la tarjeta haya llegado a ese programa recibe «todavía no», que es gratis (una valla dice hasta dónde ha llegado). Y los que están
// listos se cierran con una orden que no espera respuesta: ahí es donde Chrome los guarda. Van juntos, detrás de las preguntas, porque
// cada una esperaría a que acabase el cierre anterior.
//
// Cómo se llama la tarjeta y cuánto afila las texturas vistas de lado. No cambia nunca, pero Chrome lo pregunta de nuevo cada vez y también espera
// a la cola entera. La calidad automática lo mira al empezar y otra vez al acabar la carga: la segunda se contesta aquí con lo que salió en la primera.
const PARALELO = 'KHR_parallel_shader_compile', LISTO = 0x91B1;    // COMPLETION_STATUS_KHR
const FIJO = new Set([0x9245, 0x9246, 0x84FF]);                    // UNMASKED_VENDOR_WEBGL, UNMASKED_RENDERER_WEBGL y MAX_TEXTURE_MAX_ANISOTROPY_EXT
// Todo eso es de Chrome. Safari solo compila en paralelo desde que alguien pide la extensión: si se retrasa, hace los sombreadores de uno en uno y la primera
// pregunta los espera a todos. A los 15 segundos de espera da el 3D por perdido. En los navegadores que no son Chrome se pide en cuanto Three la busca.
const CHROME = /Chrom(e|ium)\//.test(globalThis.navigator?.userAgent || '');

export function preguntarSinEsperar() {
  const P = globalThis.WebGL2RenderingContext?.prototype; if (!P?.linkProgram || P.mkListos) return; P.mkListos = true;
  const { linkProgram, getExtension, getProgramParameter, getParameter } = P, cuentas = new WeakMap(), nombres = new WeakMap();
  // n: cuántos se han pedido; llega: hasta cuál se sabe que ha llegado la tarjeta; valla: la que está puesta detrás del número `hasta`
  const cuenta = gl => { let c = cuentas.get(gl); if (!c) cuentas.set(gl, c = { n: 0, llega: 0, hasta: 0, valla: null, turno: new WeakMap(), hechos: new WeakSet(), cerrar: [], deMentira: undefined, deVerdad: false }); return c; };

  P.getExtension = function (nombre) {
    if (nombre !== PARALELO || !CHROME) return getExtension.call(this, nombre);
    const c = cuenta(this); if (c.deMentira === undefined) c.deMentira = this.getSupportedExtensions()?.includes(PARALELO) ? { COMPLETION_STATUS_KHR: LISTO } : null;
    return c.deMentira;
  };
  P.linkProgram = function (p) { if (p) { const c = cuenta(this); c.turno.set(p, ++c.n); c.hechos.delete(p); } return linkProgram.call(this, p); };
  P.getProgramParameter = function (p, que) {
    if (que !== LISTO || !CHROME || this.isContextLost()) return getProgramParameter.call(this, p, que);
    const c = cuenta(this); if (!c.deMentira) return getProgramParameter.call(this, p, que);
    if (c.hechos.has(p)) return true;
    if (c.valla && this.clientWaitSync(c.valla, 0, 0) !== this.TIMEOUT_EXPIRED) { this.deleteSync(c.valla); c.valla = null; c.llega = c.hasta; }
    if ((c.turno.get(p) || 0) > c.llega) {
      if (!c.valla) { c.valla = this.fenceSync(this.SYNC_GPU_COMMANDS_COMPLETE, 0); c.hasta = c.n; this.flush(); }
      return false;
    }
    if (!c.deVerdad) { getExtension.call(this, PARALELO); c.deVerdad = true; }
    if (!getProgramParameter.call(this, p, LISTO)) return false;
    c.hechos.add(p); if (c.cerrar.push(p) === 1) queueMicrotask(() => { for (const q of c.cerrar.splice(0)) this.bindAttribLocation(q, 0, 'mk_listo'); this.flush(); });   // un nombre que ningún sombreador usa
    return true;
  };
  P.getParameter = function (que) {
    if (!FIJO.has(que)) return getParameter.call(this, que);
    let n = nombres.get(this); if (!n) nombres.set(this, n = new Map());
    if (!n.has(que)) { const v = getParameter.call(this, que); if (!v) return v; n.set(que, v); }   // sin la extensión o con el contexto perdido, no hay nombre que guardar
    return n.get(que);
  };
}
