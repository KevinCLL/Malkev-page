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

export function preguntarSinEsperar() {
  const P = globalThis.WebGL2RenderingContext?.prototype; if (!P?.linkProgram || P.mkListos) return; P.mkListos = true;
  const { linkProgram, getExtension, getProgramParameter, getParameter } = P, cuentas = new WeakMap(), nombres = new WeakMap();
  // PRUEBA. En la primera visita, los sombreadores esperan a que estén montados los módulos: mientras la tarjeta los compila con todos los núcleos,
  // a la página le queda poco procesador y tarda más del doble en montarlos.
  //   ?cola=final  ninguno se compila hasta entonces    ?cola=k2  los dos más largos que lleguen salen ya, y el resto espera
  //   ?cola=mira3  salen todos, pero tres a la vez como mucho (vigilándolos, y Chrome no los guarda bien: solo para ver cuánto da)
  //   ?cola=g3     salen por goteo, a ojo: como si hubiese tres obreros y cada sombreador tardase lo que suele tardar uno de su largo. Sin vigilar nada
  // Al soltarlos, primero los más largos. Con &siempre=1, también en la segunda visita.
  const q = new URLSearchParams(location.search), modo = q.get('cola') || '', MARCA = 'malkevnia.compilados', LARGO = 100000;
  let visto = null; try { visto = localStorage.getItem(MARCA); } catch { /* prohibido */ }
  const ENCOLA = !!modo && (!visto || q.has('siempre')), VIGILA = modo.startsWith('mira'), GOTEA = /^g\d/.test(modo), ritmo = +q.get('ritmo') || 1; let cupo = +(modo.match(/\d+/) || [0])[0];
  const F = {}; for (const k of ['compileShader', 'shaderSource', 'getAttachedShaders', 'deleteProgram', 'deleteShader', 'getShaderParameter', 'getShaderInfoLog', 'useProgram', 'getProgramInfoLog', 'getUniformLocation', 'getAttribLocation', 'getActiveUniform', 'getActiveAttrib', 'getUniformBlockIndex', 'uniformBlockBinding', 'detachShader', 'validateProgram', 'getActiveUniforms', 'getActiveUniformBlockParameter', 'getActiveUniformBlockName', 'getUniformIndices', 'getUniform', 'getFragDataLocation']) F[k] = P[k];
  const sinCompilar = new WeakSet(), largo = new WeakMap(), espera = new WeakSet(), cola = [], vuelo = new Map(), dicho = (globalThis.MALKEVNIA_COLA = { modo, encola: ENCOLA, pedidos: 0, antes: 0, forzados: [], alaVez: 0, suelta: null, tras: 0 }); let suelta = !ENCOLA, reloj = 0;
  const compila = (gl, s) => { if (s && sinCompilar.delete(s)) F.compileShader.call(gl, s); };
  function lanza(gl, p) {
    if (!espera.delete(p)) return; for (const s of F.getAttachedShaders.call(gl, p) || []) compila(gl, s); const c = cuenta(gl);
    if (VIGILA && !suelta && !c.deVerdad && getExtension.call(gl, PARALELO)) c.deVerdad = true;
    c.turno.set(p, ++c.n); c.hechos.delete(p); linkProgram.call(gl, p); if (VIGILA && !suelta) { vuelo.set(p, gl); dicho.alaVez = Math.max(dicho.alaVez, vuelo.size); }
  }
  function mirar() {                                       // solo con ?cola=mira
    reloj = 0; if (suelta) return; for (const [p, gl] of vuelo) if (gl.isContextLost() || gl.getProgramParameter(p, LISTO)) vuelo.delete(p);
    let g = null; while (cola.length && vuelo.size < cupo) { const [gl, p] = cola.shift(); lanza(g = gl, p); dicho.antes++; } g?.flush();
    if (cola.length || vuelo.size) reloj = setTimeout(mirar, 2);
  }
  // Lo que suele tardar en compilarse, en milisegundos de un núcleo: los de los materiales con luz, de 0,55 a 1,1 s; los del camarote son casi igual de
  // largos, pero se quedan en 0,08; los demás, según lo que midan.
  const tarda = n => ritmo * (n > LARGO ? 750 : n > 60000 ? 80 : Math.min(300, Math.max(30, n / 40))), obrero = new Float64Array(Math.max(1, cupo));
  function gotear() {
    reloj = 0; if (suelta) return; const t = performance.now(), gls = new Set();
    while (cola.length) {
      let k = 0; for (let i = 1; i < obrero.length; i++) if (obrero[i] < obrero[k]) k = i; if (obrero[k] > t + 40) break;
      let j = 0; for (let i = 1; i < cola.length; i++) if (cola[i][2] > cola[j][2]) j = i;
      const [gl, p, n] = cola.splice(j, 1)[0]; if (!espera.has(p)) continue;
      obrero[k] = Math.max(obrero[k], t) + tarda(n); lanza(gl, p); gls.add(gl); dicho.antes++;
    }
    for (const gl of gls) gl.flush(); if (cola.length) reloj = setTimeout(gotear, Math.max(4, Math.min(...obrero) - t - 40));
  }
  function soltar() {
    if (suelta) return; suelta = true; clearTimeout(reloj); dicho.suelta = Math.round(performance.now()); const gls = new Set(), t = performance.now();
    cola.sort((a, b) => b[2] - a[2]); for (const [gl, p] of cola.splice(0)) if (espera.has(p)) { lanza(gl, p); gls.add(gl); dicho.tras++; } for (const gl of gls) gl.flush(); dicho.ms = Math.round(performance.now() - t);
  }
  const ya = (gl, p) => { if (p && espera.has(p)) { dicho.forzados.push(Math.round(performance.now())); lanza(gl, p); } };
  if (ENCOLA) {
    P.shaderSource = function (s, t) { largo.set(s, t.length); return F.shaderSource.call(this, s, t); };
    P.compileShader = function (s) { if (s && !suelta) sinCompilar.add(s); else return F.compileShader.call(this, s); };
    for (const k of ['getShaderParameter', 'getShaderInfoLog', 'deleteShader']) P[k] = function (s, ...a) { compila(this, s); return F[k].call(this, s, ...a); };
    for (const k of ['useProgram', 'getProgramInfoLog', 'getUniformLocation', 'getAttribLocation', 'getActiveUniform', 'getActiveAttrib', 'getUniformBlockIndex', 'uniformBlockBinding', 'detachShader', 'validateProgram', 'getActiveUniforms', 'getActiveUniformBlockParameter', 'getActiveUniformBlockName', 'getUniformIndices', 'getUniform', 'getFragDataLocation']) P[k] = function (p, ...a) { ya(this, p); return F[k].call(this, p, ...a); };
    P.deleteProgram = function (p) { if (p) { espera.delete(p); vuelo.delete(p); } return F.deleteProgram.call(this, p); };
    addEventListener('malkevnia:loaded', soltar, { once: true }); setTimeout(soltar, 40000);
  }
  if (modo) addEventListener('malkevnia:start', () => { try { localStorage.setItem(MARCA, '1'); } catch { /* prohibido */ } }, { once: true });
  // n: cuántos se han pedido; llega: hasta cuál se sabe que ha llegado la tarjeta; valla: la que está puesta detrás del número `hasta`
  const cuenta = gl => { let c = cuentas.get(gl); if (!c) cuentas.set(gl, c = { n: 0, llega: 0, hasta: 0, valla: null, turno: new WeakMap(), hechos: new WeakSet(), cerrar: [], deMentira: undefined, deVerdad: false }); return c; };

  P.getExtension = function (nombre) {
    if (nombre !== PARALELO) return getExtension.call(this, nombre);
    const c = cuenta(this); if (c.deMentira === undefined) c.deMentira = this.getSupportedExtensions()?.includes(PARALELO) ? { COMPLETION_STATUS_KHR: LISTO } : null;
    return c.deMentira;
  };
  P.linkProgram = function (p) {
    if (p && !suelta) {
      let n = 0; for (const s of F.getAttachedShaders.call(this, p) || []) n += largo.get(s) || 0; dicho.pedidos++; espera.add(p);
      if (VIGILA) { cola.push([this, p, n]); if (!reloj) reloj = setTimeout(mirar, 0); }
      else if (GOTEA) { cola.push([this, p, n]); if (!reloj) reloj = setTimeout(gotear, 0); }
      else if (cupo > 0 && n > LARGO) { cupo--; dicho.antes++; lanza(this, p); this.flush(); } else cola.push([this, p, n]);
      return;
    }
    if (p) { const c = cuenta(this); c.turno.set(p, ++c.n); c.hechos.delete(p); if (ENCOLA) for (const s of F.getAttachedShaders.call(this, p) || []) compila(this, s); }
    return linkProgram.call(this, p);
  };
  P.getProgramParameter = function (p, que) {
    if (ENCOLA && espera.has(p)) { if (que === LISTO && !this.isContextLost()) return false; ya(this, p); }
    if (que !== LISTO || this.isContextLost()) return getProgramParameter.call(this, p, que);
    const c = cuenta(this); if (!c.deMentira) return getProgramParameter.call(this, p, que);
    if (c.hechos.has(p)) return true;
    if (c.valla && this.clientWaitSync(c.valla, 0, 0) !== this.TIMEOUT_EXPIRED) { this.deleteSync(c.valla); c.valla = null; c.llega = c.hasta; }
    if (!vuelo.has(p) && (c.turno.get(p) || 0) > c.llega) {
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
