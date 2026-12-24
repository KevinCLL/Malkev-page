// Se mete en la página antes que nada. Cronometra las preguntas a la tarjeta gráfica que hacen esperar a la página, cuenta los
// programas y apunta los fotogramas, para saber cuánto y por qué estuvo parada.
(() => {
  const S = (window.__sonda = { h: {}, clases: {}, caras: [], enlaces: [], latidos: [], tareas: [] });
  for (const e of ['ready', 'modules', 'loaded', 'mode', 'modeready']) addEventListener(`malkevnia:${e}`, () => { (S.h[e] ||= []).push(Math.round(performance.now())); });
  const raf = requestAnimationFrame.bind(window), latir = (t) => { S.latidos.push(Math.round(t)); raf(latir); }; raf(latir);
  try { new PerformanceObserver((l) => { for (const x of l.getEntries()) S.tareas.push([Math.round(x.startTime), Math.round(x.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch { /* sin longtask */ }
  const P = WebGL2RenderingContext.prototype, NOMBRES = { 0x91b1: '¿listo?', 0x8b82: 'LINK_STATUS', 0x8b86: 'ACTIVE_UNIFORMS', 0x8b89: 'ACTIVE_ATTRIBUTES' };
  Error.stackTraceLimit = 40;   // con las 10 líneas de siempre, a menudo solo se ve Three
  const quien = () => (new Error().stack || '').split('\n').slice(3).map((l) => l.match(/([\w.-]+\.(?:js|html)):(\d+)/)).filter((m) => m && !/^(three|sonda|listos)/.test(m[1])).slice(0, 4).map((m) => `${m[1]}:${m[2]}`).join(' ← ');
  const medir = (clase, t, x) => {
    const d = performance.now() - t, c = (S.clases[clase] ||= { n: 0, ms: 0, peor: 0 });
    c.n++; c.ms += d; if (d > c.peor) c.peor = d;
    if (d > 30) S.caras.push([Math.round(t), Math.round(d), clase, quien()]);
    return x;
  };
  const { linkProgram, getProgramParameter } = P;
  P.linkProgram = function (p) { S.enlaces.push(Math.round(performance.now())); return linkProgram.call(this, p); };
  P.getProgramParameter = function (p, q) { const t = performance.now(), r = getProgramParameter.call(this, p, q); return medir(NOMBRES[q] || 'otro parámetro', t, r); };
  for (const k of ['getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getAttribLocation', 'getProgramInfoLog', 'getShaderInfoLog', 'getUniformBlockIndex', 'readPixels', 'finish', 'getError', 'checkFramebufferStatus', 'clientWaitSync', 'getSyncParameter', 'getQueryParameter', 'getBufferSubData', 'getParameter', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'bufferData', 'compileShader', 'drawElements', 'drawArrays', 'useProgram']) {
    const f = P[k]; if (f) P[k] = function (...a) { const t = performance.now(), r = f.apply(this, a); return medir(k, t, r); };
  }
  // «mudo»: la tarjeta compila y recibe datos, pero no dibuja nada. En un ordenador sin tarjeta gráfica es la única forma de ver lo que
  // tarda la página de verdad: allí un fotograma de la nave cuesta medio segundo, que con tarjeta son unos milisegundos.
  if (window.__mudo) for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements', 'blitFramebuffer', 'generateMipmap', 'clear', 'clearBufferfv', 'invalidateFramebuffer']) P[k] = () => {};
})();
