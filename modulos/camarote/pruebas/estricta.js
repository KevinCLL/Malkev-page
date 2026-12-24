// Imita a una tarjeta de verdad en el navegador de pruebas: pow, sqrt, log, normalize, inversesqrt, asin y acos dan NaN o infinito donde
// deben. SwiftShader los disimula, y por eso aquí no se ven los cuadrados negros. Se inyecta antes que la página.
// Con window.__windows = 1, como en Chrome de Windows: un exponente entero escrito a mano (de −5 a 8) se convierte en multiplicaciones y no falla.
(() => {
  const G = WebGL2RenderingContext.prototype, o = G.shaderSource;
  const F = (t) => `${t} _cPow(${t} a, ${t} b) { ${t} r = pow(max(a, ${t}(0.0)), b); ${t === 'float' ? 'return a < 0.0 || (a == 0.0 && b <= 0.0) ? _cNan() : r;' : `bvec${t.slice(3)} m = lessThan(a, ${t}(0.0)); return mix(r, ${t}(_cNan()), m);`} }
${t} _cSqrt(${t} a) { ${t === 'float' ? 'return a < 0.0 ? _cNan() : sqrt(a);' : `return mix(sqrt(max(a, ${t}(0.0))), ${t}(_cNan()), lessThan(a, ${t}(0.0)));`} }
${t} _cLog2(${t} a) { ${t === 'float' ? 'return a < 0.0 ? _cNan() : log2(a);' : `return mix(log2(max(a, ${t}(0.0))), ${t}(_cNan()), lessThan(a, ${t}(0.0)));`} }
${t} _cLog(${t} a) { ${t === 'float' ? 'return a < 0.0 ? _cNan() : log(a);' : `return mix(log(max(a, ${t}(0.0))), ${t}(_cNan()), lessThan(a, ${t}(0.0)));`} }
${t} _cIsq(${t} a) { ${t === 'float' ? 'return a < 0.0 ? _cNan() : a == 0.0 ? _cInf() : inversesqrt(a);' : 'return inversesqrt(a);'} }
${t} _cAcos(${t} a) { ${t === 'float' ? 'return abs(a) > 1.0 ? _cNan() : acos(a);' : `return mix(acos(clamp(a, -1.0, 1.0)), ${t}(_cNan()), greaterThan(abs(a), ${t}(1.0)));`} }
${t} _cAsin(${t} a) { ${t === 'float' ? 'return abs(a) > 1.0 ? _cNan() : asin(a);' : `return mix(asin(clamp(a, -1.0, 1.0)), ${t}(_cNan()), greaterThan(abs(a), ${t}(1.0)));`} }
${t === 'float' ? '' : `${t} _cNorm(${t} v) { float l = dot(v, v); return l > 0.0 ? v * inversesqrt(l) : ${t}(_cNan()); }`}`;
  const cab = `
uniform highp float _cCero;
float _cNan() { return uintBitsToFloat(0x7fc00000u); }
float _cInf() { return uintBitsToFloat(0x7f800000u); }
${['float', 'vec2', 'vec3', 'vec4'].map((t) => `${t} _cEnt(${t} a, ${t} b) { ${t} r = pow(abs(a), b); return mix(r, r * sign(a), mod(b, 2.0)); }`).join('\n')}
${['float', 'vec2', 'vec3', 'vec4'].map(F).join('\n')}
#define pow _cPow
#define sqrt _cSqrt
#define log2 _cLog2
#define log _cLog
#define inversesqrt _cIsq
#define acos _cAcos
#define asin _cAsin
#define normalize _cNorm
`.replace('uniform highp float _cCero;\n', '');
  window.__estricta = { n: 0, enteros: 0 };
  // pow(base, 2.0) → _cEnt(base, 2.0): se busca el paréntesis que cierra y se mira si el exponente es un entero escrito a mano
  const enteros = (t) => { let i = 0; while ((i = t.indexOf('pow(', i)) >= 0) { if (/[\w]/.test(t[i - 1] || ' ')) { i += 4; continue; } let n = 1, j = i + 4, coma = -1; for (; j < t.length && n; j++) { const c = t[j]; if (c === '(') n++; else if (c === ')') n--; else if (c === ',' && n === 1) coma = j; } const e = t.slice(coma + 1, j - 1).trim(); if (coma > 0 && /^-?\d+\.0*$/.test(e) && +e >= -5 && +e <= 8) { t = t.slice(0, i) + '_cEnt(' + t.slice(i + 4); window.__estricta.enteros++; } i += 4; } return t; };
  G.shaderSource = function (s, t) {
    if (!window.__laxa && /^#version 300 es/.test(t)) {
      if (window.__windows) t = enteros(t);
      // detrás de la última línea «precision» de la cabecera de three
      const i = t.lastIndexOf('precision ', t.indexOf('void main') < 0 ? t.length : t.indexOf('void main')), j = t.indexOf('\n', i); t = t.slice(0, j + 1) + cab + t.slice(j + 1); window.__estricta.n++;
    }
    return o.call(this, s, t);
  };
})();
