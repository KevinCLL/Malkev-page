// Se inyecta antes que la página: apunta cada programa que se dibuja por primera vez y lo que se sube a la gráfica.
(() => {
  const G = WebGL2RenderingContext.prototype, vistos = new WeakSet(), o = {}; let actual = null; const C = window.__gl = { nuevos: [], compila: 0, tex: 0, buf: 0, det: [], limpiar() { C.nuevos = []; C.compila = C.tex = C.buf = 0; C.det = []; } };
  const poner = (k, f) => { if (G[k]) { o[k] = G[k]; G[k] = f(G[k]); } };
  poner('useProgram', f => function (p) { actual = p; return f.call(this, p); }); poner('linkProgram', f => function (p) { C.compila++; return f.call(this, p); });
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) poner(k, f => function (...a) { if (actual && !vistos.has(actual)) { vistos.add(actual); C.nuevos.push(actual); } return f.apply(this, a); });
  const peso = a => { for (const x of a) if (x && typeof x === 'object') { if (x.byteLength) return x.byteLength; if (x.width) return x.width * x.height * 4; } return 0; };
  for (const k of ['bufferData', 'bufferSubData']) poner(k, f => function (...a) { const b = peso(a) || (typeof a[1] === 'number' ? a[1] : 0); C.buf += b; if (b > 262144) C.det.push(k + ' ' + (b >> 10) + ' KB'); return f.apply(this, a); });
  for (const k of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D']) poner(k, f => function (...a) { const b = peso(a); C.tex += b; if (b > 262144) { const c = a.find(x => x && x.width); C.det.push(k + ' ' + (b >> 10) + ' KB' + (c ? ' ' + c.width + '×' + c.height : '')); } return f.apply(this, a); });
})();
