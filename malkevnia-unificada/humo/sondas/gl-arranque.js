// Se inyecta antes que la página (visita.cjs --antes): apunta cada programa que se enlaza, con su hora, su lienzo y lo que mide su
// código, y los bytes que se suben. Sirve para ver si algo se compila dos veces mientras se prepara la nave.
(() => {
  const P = WebGL2RenderingContext.prototype, L = window.__glArr = { enlaces: [], cambios: [], subidas: {} }, fuente = new WeakMap(), partes = new WeakMap(), lienzos = new Map();
  const cual = gl => { if (!lienzos.has(gl)) lienzos.set(gl, lienzos.size); return lienzos.get(gl); };
  const env = (f, fn) => { const o = P[f]; P[f] = function (...a) { fn.call(this, ...a); return o.apply(this, a); }; };
  env('shaderSource', (s, t) => fuente.set(s, t));
  env('attachShader', (p, s) => { if (!partes.has(p)) partes.set(p, []); partes.get(p).push(s); });
  const h = s => { let x = 5381; for (let i = 0; i < s.length; i++) x = (x * 33 ^ s.charCodeAt(i)) >>> 0; return x; };
  env('linkProgram', function (p) {
    const t = (partes.get(p) || []).map(s => fuente.get(s) || ''), f = t.reduce((a, b) => (b.length > a.length ? b : a), '');
    const def = k => { const m = f.match(new RegExp('#define ' + k + ' (\\S+)')); return m ? m[1] : null; };
    L.enlaces.push({ t: Math.round(performance.now()), l: cual(this), n: t.reduce((a, b) => a + b.length, 0), h: h(t.join('|')), nombre: (f.match(/#define SHADER_NAME (.*)/) || [])[1] || '', luces: (f.match(/pointLights\[ ?(\d+) ?\]/) || [])[1] || 0, pistas: ['uMapeo', 'uMetalVisto', 'uCristal', 'uReflPar', 'BRILLOS', 'uWarp', 'USE_SHADOWMAP', 'USE_ENVMAP', 'USE_INSTANCING', 'USE_SKINNING', 'USE_MAP', 'USE_NORMALMAP'].filter(k => (k.startsWith('USE_') || k === 'BRILLOS' ? t.some(s => s.includes('#define ' + k)) : f.includes(k))).join(' ') });
  });
  for (const f of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texStorage2D']) env(f, function () { const s = Math.round(performance.now() / 500) * 500; L.subidas[s] = (L.subidas[s] || 0) + 1; });
})();
