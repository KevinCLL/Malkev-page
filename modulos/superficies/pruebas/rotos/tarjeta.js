// tarjeta.js : se inyecta antes de la página (page.addInitScript). Vale para cualquier módulo que pinte con three y UnrealBloomPass.
// 1. Hace que el navegador de pruebas se porte como una tarjeta de verdad: pow de un negativo, sqrt de un negativo, normalize(0), acos(1.01)… dan NaN o infinito.
//    Por software esas cuentas dan un número normal y el fallo no se ve; en una tarjeta, un solo píxel así se convierte en un cuadrado negro al pasar por el resplandor.
// 2. Justo antes de cada resplandor lee la imagen en coma flotante y apunta los píxeles rotos: NaN, infinitos, negativos o disparados.
// 3. __rotos.mirar(pintar) pinta un fotograma y, si hay píxeles rotos, lo repite programa a programa para decir cuál los pinta.
(() => {
  const G = WebGL2RenderingContext.prototype, o = {}; for (const k of ['shaderSource', 'attachShader', 'useProgram', 'texStorage2D', 'texImage2D', 'colorMask', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) o[k] = G[k];
  const V = ['float', 'vec2', 'vec3', 'vec4'], X = ['x', 'y', 'z', 'w'], una = (n) => V.slice(1).map((v, i) => `highp ${v} ${n}(highp ${v} a){return ${v}(${X.slice(0, i + 2).map((c) => `${n}(a.${c})`).join(',')});}`).join('\n'), dos = (n) => V.slice(1).map((v, i) => `highp ${v} ${n}(highp ${v} a,highp ${v} b){return ${v}(${X.slice(0, i + 2).map((c) => `${n}(a.${c},b.${c})`).join(',')});}`).join('\n');
  const CAB = `uniform highp float _cero;
highp float _nn(){return _cero/_cero;}
highp float _ii(){return 1.0/_cero;}
highp float _pw(highp float a,highp float b){return a<0.0?_nn():a==0.0?(b>0.0?0.0:b==0.0?_nn():_ii()):pow(a,b);}
${dos('_pw')}
highp float _sq(highp float a){return a<0.0?_nn():sqrt(a);}
${una('_sq')}
highp float _iq(highp float a){return a<0.0?_nn():a==0.0?_ii():inversesqrt(a);}
${una('_iq')}
highp float _lo(highp float a){return a<0.0?_nn():a==0.0?-_ii():log(a);}
${una('_lo')}
highp float _l2(highp float a){return a<0.0?_nn():a==0.0?-_ii():log2(a);}
${una('_l2')}
highp float _ac(highp float a){return abs(a)>1.0?_nn():acos(a);}
${una('_ac')}
highp float _as(highp float a){return abs(a)>1.0?_nn():asin(a);}
${una('_as')}
highp float _at(highp float a){return atan(a);}
${una('_at')}
highp float _at(highp float y,highp float x){return x==0.0&&y==0.0?_nn():atan(y,x);}
${dos('_at')}
${V.map((v) => `highp ${v} _no(highp ${v} a){return dot(a,a)==0.0?${v}(_nn()):normalize(a);}`).join('\n')}
#define pow _pw
#define sqrt _sq
#define inversesqrt _iq
#define log _lo
#define log2 _l2
#define acos _ac
#define asin _as
#define atan _at
#define normalize _no`;
  const src = new WeakMap(), partes = new WeakMap(), ficha = new WeakMap(), tam = new WeakMap(), lista = []; let act = null, solo = null, tapando = false, usados = null, leido = null; const mascara = [true, true, true, true];
  const R = (window.__rotos = { estricto: true, alto: 4096, lista, marca: 'luminosityThreshold' });
  G.shaderSource = function (s, t) { src.set(s, t); if (R.estricto && /^\s*#version 300 es/.test(t)) { const L = t.split('\n'); let i = 0; L.forEach((l, k) => { if (/^\s*#(version|extension)/.test(l)) i = k; }); L.splice(i + 1, 0, CAB); t = L.join('\n'); } return o.shaderSource.call(this, s, t); };
  G.attachShader = function (p, s) { const l = partes.get(p) || []; l.push(s); partes.set(p, l); return o.attachShader.call(this, p, s); };
  const datos = (p) => { let f = ficha.get(p); if (!f) { const t = (partes.get(p) || []).map((s) => src.get(s) || ''), fr = t.find((x) => /pc_fragColor|gl_FragColor|out\s+(highp\s+)?vec4/.test(x)) || t[1] || ''; const un = [...new Set([...fr.matchAll(/^\s*uniform\s+(?:lowp |mediump |highp )?\w+\s+(\w+)/gm)].map((m) => m[1]))].filter((n) => !/^(viewMatrix|cameraPosition|isOrthographic|diffuse|emissive|roughness|metalness|opacity|toneMappingExposure|receiveShadow|ambientLightColor|lightProbe|directionalLights|pointLights|spotLights|hemisphereLights|directionalShadowMap|fogColor|fogDensity|fogNear|fogFar)$/.test(n)); f = { n: lista.length, tipo: (/#define SHADER_TYPE (\S+)/.exec(fr) || [])[1] || '?', nombre: (/#define SHADER_NAME (.*)/.exec(fr) || [])[1] || '', uniformes: un.slice(0, 14).join(' '), fr, p }; ficha.set(p, f); lista.push(f); } return f; };
  G.useProgram = function (p) { act = p; return o.useProgram.call(this, p); };
  G.texStorage2D = function (t, n, f, w, h) { const x = this.getParameter(this.TEXTURE_BINDING_2D); if (t === this.TEXTURE_2D && x) tam.set(x, [w, h]); return o.texStorage2D.apply(this, arguments); };
  G.texImage2D = function (t, n, f, w, h) { if (t === this.TEXTURE_2D && !n && arguments.length > 6) { const x = this.getParameter(this.TEXTURE_BINDING_2D); if (x) tam.set(x, [w, h]); } return o.texImage2D.apply(this, arguments); };
  G.colorMask = function (r, g, b, a) { mascara.splice(0, 4, r, g, b, a); return o.colorMask.call(this, r, g, b, a); };
  function leer(gl) { // la textura que entra en el resplandor, en coma flotante
    const u = gl.getUniformLocation(act, 'tDiffuse'); if (!u) return null; const un = gl.getUniform(act, u), a0 = gl.getParameter(gl.ACTIVE_TEXTURE); gl.activeTexture(gl.TEXTURE0 + un); const t = gl.getParameter(gl.TEXTURE_BINDING_2D); gl.activeTexture(a0); const d = t && tam.get(t); if (!d) return null;
    const fb0 = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), pb = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (pb) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const [w, h] = d, px = new Float32Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, px); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb0); gl.deleteFramebuffer(fb); if (pb) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pb);
    const r = { w, h, nan: 0, inf: 0, neg: 0, alto: 0, vacio: 0, max: 0, min: 0, donde: null }; for (let i = 0; i < px.length; i += 4) { const a = px[i], b = px[i + 1], c = px[i + 2]; let m = 0; if (a !== a || b !== b || c !== c) { r.nan++; m = 4; } else if (Math.abs(a) === Infinity || Math.abs(b) === Infinity || Math.abs(c) === Infinity) { r.inf++; m = 3; } else { const mx = Math.max(a, b, c), mn = Math.min(a, b, c); if (mn < -0.02) { r.neg++; m = 2; } if (mx > R.alto) { r.alto++; m = Math.max(m, 1); } if (mx === 0 && mn === 0) r.vacio++; r.max = Math.max(r.max, mx); r.min = Math.min(r.min, mn); } if (m && (!r.donde || m > r.donde[2])) r.donde = [(i >> 2) % w, h - 1 - Math.floor((i >> 2) / w), m]; }
    return (R.ultimo = r); // vacio: píxeles que no ha pintado nadie
  }
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) G[k] = function (...a) {
    if (!usados) return o[k].apply(this, a); const f = datos(act); if (f.fr.includes(R.marca)) { leido = leer(this); usados.fin = true; }
    if (!usados.fin && !usados.has(f)) usados.add(f); const tapa = solo && !usados.fin && f !== solo; if (tapa) o.colorMask.call(this, false, false, false, false); const r = o[k].apply(this, a); if (tapa) o.colorMask.call(this, ...mascara); return r;
  };
  const malo = (r) => r && (r.nan || r.inf || r.neg || r.alto); R.malo = malo;
  const una1 = (pintar, s) => { solo = s; usados = new Set(); leido = null; try { pintar(); } finally { solo = null; } const q = [leido, usados]; usados = null; return q; };
  /** Pinta con `pintar()` (síncrona) y mira la imagen que entra en el resplandor. null si está limpia. Con `buscar`, dice qué programas pintan lo roto. */
  R.mirar = (pintar, buscar = true) => { const [r, us] = una1(pintar, null); if (!r) return { error: 'no ha pasado por el resplandor' }; if (!malo(r)) return null; r.quien = []; if (buscar) for (const f of us) { const [q] = una1(pintar, f); if (malo(q)) r.quien.push({ n: f.n, tipo: f.tipo, nombre: f.nombre, uniformes: f.uniformes, nan: q.nan, inf: q.inf, neg: q.neg, alto: q.alto, max: +q.max.toFixed(1), min: +q.min.toFixed(2), donde: q.donde }); } return r; };
})();
