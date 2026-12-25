// Se mete en la página antes que nada. Cronometra las preguntas a la tarjeta gráfica que hacen esperar a la página, cuenta los
// programas y apunta los fotogramas, para saber cuánto y por qué estuvo parada.
(() => {
  const S = (window.__sonda = { h: {}, clases: {}, caras: [], enlaces: [], latidos: [], tareas: [], usos: [], fundido: [], tarjeta: null });
  for (const e of ['ready', 'modules', 'loaded', 'mode', 'modeready']) addEventListener(`malkevnia:${e}`, () => { (S.h[e] ||= []).push(Math.round(performance.now())); });
  const raf = requestAnimationFrame.bind(window), latir = (t) => { S.latidos.push(Math.round(t)); raf(latir); }; raf(latir);
  try { new PerformanceObserver((l) => { for (const x of l.getEntries()) S.tareas.push([Math.round(x.startTime), Math.round(x.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch { /* sin longtask */ }
  // cuándo se oscurece la imagen y cuándo vuelve: un viaje no se ha abierto hasta que se ve
  addEventListener('DOMContentLoaded', () => { const f = document.getElementById('fade'); if (f) new MutationObserver(() => S.fundido.push([Math.round(performance.now()), f.style.opacity])).observe(f, { attributes: true, attributeFilter: ['style'] }); });
  // por dónde va el montaje (lo dice la propia pantalla de carga) y qué ha tardado en contestar sin parar la página: letras, imágenes, descargas
  S.pasos = []; S.lentas = [];
  addEventListener('DOMContentLoaded', () => { const e = document.getElementById('loadStatus'); if (e) new MutationObserver(() => { const x = e.textContent; if (x !== S.pasos.at(-1)?.[1]) S.pasos.push([Math.round(performance.now()), x]); }).observe(e, { childList: true, characterData: true, subtree: true }); });
  const cronometrar = (O, k, nombre) => { const f = O?.[k]; if (typeof f !== 'function') return; O[k] = function (...a) { const t = performance.now(), r = f.apply(this, a), fin = () => { const d = performance.now() - t; if (d > 150) S.lentas.push([Math.round(t), Math.round(d), nombre(this, a)]); }; r?.then?.(fin, fin); return r; }; };
  cronometrar(Object.getPrototypeOf(document.fonts), 'load', (_, a) => `letra ${a[0]}`); cronometrar(window, 'createImageBitmap', (_, a) => `createImageBitmap ${a[0]?.constructor?.name}`); cronometrar(HTMLImageElement.prototype, 'decode', (x) => `decode ${String(x.src).slice(0, 80)}`); cronometrar(window, 'fetch', (_, a) => `fetch ${String(a[0]?.url ?? a[0]).slice(-60)}`);
  // sin ventana, el ratón atrapado inunda la página de movimientos que nadie ha hecho, y a bordo va a un fotograma por segundo
  Element.prototype.requestPointerLock = function () { return Promise.resolve(); };
  const P = WebGL2RenderingContext.prototype, NOMBRES = { 0x91b1: '¿listo?', 0x8b82: 'LINK_STATUS', 0x8b86: 'ACTIVE_UNIFORMS', 0x8b89: 'ACTIVE_ATTRIBUTES' };
  Error.stackTraceLimit = 40;   // con las 10 líneas de siempre, a menudo solo se ve Three
  const quien = () => (new Error().stack || '').split('\n').slice(3).map((l) => l.match(/([\w.-]+\.(?:js|html)):(\d+)/)).filter((m) => m && !/^(three|sonda|listos)/.test(m[1])).slice(0, 4).map((m) => `${m[1]}:${m[2]}`).join(' ← ');
  const medir = (clase, t, x) => {
    const d = performance.now() - t, c = (S.clases[clase] ||= { n: 0, ms: 0, peor: 0 });
    c.n++; c.ms += d; if (d > c.peor) c.peor = d;
    if (d > 30) S.caras.push([Math.round(t), Math.round(d), clase, quien()]);
    return x;
  };
  // el sonido: cuánto para la página cada AudioContext nuevo, y cuánto tarda Chrome en decir qué altavoces hay, que no la para
  S.sonido = [];
  for (const k of ['AudioContext', 'OfflineAudioContext']) { const A = window[k]; if (A) window[k] = class extends A { constructor(...a) { const t = performance.now(); super(...a); S.sonido.push([Math.round(t), Math.round(performance.now() - t), k]); medir(`new ${k}`, t); } }; }
  { const D = window.MediaDevices?.prototype, f = D?.enumerateDevices; if (f) D.enumerateDevices = function () { const t = performance.now(), r = f.call(this), fin = () => S.sonido.push([Math.round(t), Math.round(performance.now() - t), 'altavoces']); r.then(fin, fin); return r; }; }
  const { linkProgram, getProgramParameter, attachShader, shaderSource, bindAttribLocation } = P;
  P.linkProgram = function (p) { S.enlaces.push(Math.round(performance.now())); const x = piezas.get(p); if (x) textos.push([this, Math.round(performance.now()), ...x.s.map((h) => letra.get(h)), x.fijos]); return linkProgram.call(this, p); };
  // los textos de cada programa: medir.mjs los guarda con --textos
  const textos = (window.__textos = []), letra = new WeakMap(), piezas = new WeakMap(), de = (p) => piezas.get(p) || piezas.set(p, { s: [], fijos: [] }).get(p);
  P.shaderSource = function (h, t) { letra.set(h, t); return shaderSource.call(this, h, t); };
  P.attachShader = function (p, h) { de(p).s.push(h); return attachShader.call(this, p, h); };
  P.bindAttribLocation = function (p, i, n) { de(p).fijos.push([i, n]); return bindAttribLocation.call(this, p, i, n); };
  // la primera vez que Three pide los uniformes de un programa es su primer uso, y ahí la página espera a la cola entera
  const usados = new WeakSet();
  P.getProgramParameter = function (p, q) {
    const t = performance.now(), r = getProgramParameter.call(this, p, q);
    if (q === 0x8b86 && !usados.has(p)) { usados.add(p); S.usos.push([Math.round(t), Math.round((performance.now() - t) * 10) / 10, quien()]); }
    return medir(NOMBRES[q] || 'otro parámetro', t, r);
  };
  for (const k of ['getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getAttribLocation', 'getProgramInfoLog', 'getShaderInfoLog', 'getUniformBlockIndex', 'readPixels', 'finish', 'getError', 'checkFramebufferStatus', 'clientWaitSync', 'getSyncParameter', 'getQueryParameter', 'getBufferSubData', 'getParameter', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'texImage3D', 'texSubImage3D', 'texStorage3D', 'copyTexSubImage2D', 'generateMipmap', 'bufferData', 'bufferSubData', 'createProgram', 'shaderSource', 'compileShader', 'attachShader', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer', 'useProgram', 'fenceSync', 'flush', 'getExtension']) {
    const f = P[k]; if (f) P[k] = function (...a) { const t = performance.now(), r = f.apply(this, a); return medir(k, t, r); };
  }
  // «subidas»: qué imágenes se suben a la tarjeta, de qué tamaño y a partir de qué, y cuánto ocupa a la página cada clase
  if (window.__subidas) {
    S.subidas = {}; const gira = 0x9240, premul = 0x9241;
    for (const k of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D']) {
      const f = P[k], sub = /Sub/.test(k), tres = /3D/.test(k); P[k] = function (...a) {
        const que = a.find((x) => x && typeof x === 'object'); if (!que) return f.apply(this, a);
        const corto = a.length <= (tres ? 99 : sub ? 7 : 6) && !ArrayBuffer.isView(que), w = corto ? que.width : a[tres ? (sub ? 5 : 3) : sub ? 4 : 3], h = corto ? que.height : a[tres ? (sub ? 6 : 4) : sub ? 5 : 4], prof = tres ? a[sub ? 7 : 5] : 1;
        const giro = `${this.getParameter(gira) ? ' del revés' : ''}${this.getParameter(premul) ? ' premultiplicada' : ''}`, t = performance.now(), r = f.apply(this, a), d = performance.now() - t;
        const c = (S.subidas[`${que.constructor.name} ${w}×${h}${prof > 1 ? `×${prof}` : ''}${giro}`] ||= { n: 0, ms: 0, peor: 0, mp: 0, de: {} }); c.n++; c.ms += d; c.mp += (w * h * prof) / 1e6; if (d > c.peor) c.peor = d; const q = quien(); (c.de[q] ||= [0, 0])[0]++; c.de[q][1] += d; return r;
      };
    }
  }
  // lo que se lee de un lienzo normal o se copia de él también puede esperar a la tarjeta
  const C = CanvasRenderingContext2D.prototype;
  for (const k of ['getImageData', 'putImageData', 'drawImage']) { const f = C[k]; C[k] = function (...a) { const t = performance.now(), r = f.apply(this, a); return medir('2D ' + k, t, r); }; }
  // «lienzos»: también cuánto espera cada orden de un lienzo 2D, los tipos de letra y lo que se guarda en el navegador. Son miles de llamadas
  // y medirlas frena un poco, así que solo se hace con --lienzos.
  if (window.__lienzos) {
    const envolver = (O, k, nombre) => {
      const d = O && Object.getOwnPropertyDescriptor(O, k); if (!d?.configurable) return;
      if (typeof d.value === 'function') O[k] = function (...a) { const t = performance.now(), r = d.value.apply(this, a); return medir(nombre, t, r); };
      else if (d.set) Object.defineProperty(O, k, { ...d, set(v) { const t = performance.now(); d.set.call(this, v); medir(`${nombre} =`, t); } });
    };
    const ya = ['constructor', 'getImageData', 'putImageData', 'drawImage', 'canvas'];
    for (const O of [C, window.OffscreenCanvasRenderingContext2D?.prototype]) for (const k of O ? Object.getOwnPropertyNames(O) : []) if (O !== C || !ya.includes(k)) envolver(O, k, `2D ${k}`);
    for (const k of ['width', 'height', 'toBlob', 'toDataURL']) envolver(HTMLCanvasElement.prototype, k, `lienzo ${k}`);
    for (const k of ['getItem', 'setItem']) envolver(Storage.prototype, k, `almacén ${k}`);
    for (const L of [HTMLCanvasElement, window.OffscreenCanvas]) { const g = L?.prototype.getContext; if (g) L.prototype.getContext = function (...a) { const t = performance.now(), c = g.apply(this, a); return medir(`lienzo getContext ${a[0]}`, t, c); }; }
    for (const k of ['createObjectURL', 'revokeObjectURL']) envolver(URL, k, k);   // las dos preguntan al proceso del navegador
    { const H = window.Worker; if (H) window.Worker = class extends H { constructor(...a) { const t = performance.now(); super(...a); medir('new Worker', t); } }; }
    const oir = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (que, ...a) { if (que !== 'storage') return oir.call(this, que, ...a); const t = performance.now(); oir.call(this, que, ...a); medir('oír storage', t); };
  }
  // La nave se salta el paseo por las salas si la tarjeta gráfica va por software, y no guarda su nombre de una visita a otra. Aquí no hay
  // tarjeta, así que se le da el de una que no existe; la pregunta se hace igual, que también espera.
  const preguntar = P.getParameter;
  P.getParameter = function (q) { const v = preguntar.call(this, q); if (q !== 0x9246 || !v) return v; S.tarjeta = v; return /basic render|swiftshader|llvmpipe/i.test(v) ? 'ANGLE (Tarjeta de pruebas Direct3D11 vs_5_0 ps_5_0, D3D11)' : v; };
  // «mudo»: la tarjeta compila y recibe datos, pero no dibuja nada. En un ordenador sin tarjeta gráfica es la única forma de ver lo que
  // tarda la página de verdad: allí un fotograma de la nave cuesta medio segundo, que con tarjeta son unos milisegundos.
  if (window.__mudo) for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements', 'blitFramebuffer', 'generateMipmap', 'clear', 'clearBufferfv', 'invalidateFramebuffer']) P[k] = () => {};
  // «punto»: se dibuja todo, pero recortado a un solo píxel. Cuesta poco sin tarjeta y, al revés que mudo, cada sombreador se estrena.
  if (window.__punto) {
    const TIJERA = 0x0c11, { enable, disable, scissor } = P, vistos = new WeakSet();
    P.disable = function (que) { if (que !== TIJERA) disable.call(this, que); }; P.scissor = () => {};
    for (const L of [HTMLCanvasElement, window.OffscreenCanvas]) { const g = L?.prototype.getContext; if (g) L.prototype.getContext = function (...a) { const c = g.apply(this, a); if (c instanceof WebGL2RenderingContext && !vistos.has(c)) { vistos.add(c); enable.call(c, TIJERA); scissor.call(c, 0, 0, 1, 1); } return c; }; }
  }
})();
