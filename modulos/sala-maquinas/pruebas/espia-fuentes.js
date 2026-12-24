// Se mete en la página antes que nada: guarda el código de cada programa que se enlaza, para sacarlo luego a ficheros.
(() => { const G = WebGL2RenderingContext.prototype, src = new WeakMap(), sh = new WeakMap(), P = []; window.__P = P;
  const { shaderSource, attachShader, linkProgram } = G;
  G.shaderSource = function (s, t) { src.set(s, t); return shaderSource.call(this, s, t); };
  G.attachShader = function (p, s) { const l = sh.get(p) || []; l.push(s); sh.set(p, l); return attachShader.call(this, p, s); };
  G.linkProgram = function (p) { const [v, f] = (sh.get(p) || []).map(s => src.get(s)); if (v && f) P.push({ p, v, f }); return linkProgram.call(this, p); };
})();
