// Se inyecta antes que la página: hace que los sombreadores fallen como en una tarjeta de verdad.
// SwiftShader es benévolo (pow de un número negativo da un número normal); Direct3D, Metal y casi todas las tarjetas dan NaN.
// Aquí pow, sqrt, log, acos, normalize, atan, mod y smoothstep dan NaN donde la norma los deja sin definir.
(() => {
  const F = ['float', 'vec2', 'vec3', 'vec4'], C = ['x', 'y', 'z', 'w'];
  let g = 'float zNaN(){ return intBitsToFloat(2143289344); }\n';
  const porComponente = (nom, args, cuerpo) => {            // args: nombres; cuerpo(a…) para float
    g += `float ${nom}(${args.map(a => 'float ' + a).join(', ')}){ ${cuerpo} }\n`;
    for (let n = 2; n <= 4; n++) g += `${F[n - 1]} ${nom}(${args.map(a => F[n - 1] + ' ' + a).join(', ')}){ return ${F[n - 1]}(${C.slice(0, n).map(c => `${nom}(${args.map(a => a + '.' + c).join(', ')})`).join(', ')}); }\n`;
  };
  porComponente('zPow', ['a', 'b'], 'return a < 0. || (a == 0. && b <= 0.) ? zNaN() : pow(a, b);');
  porComponente('zSqrt', ['a'], 'return a < 0. ? zNaN() : sqrt(a);');
  porComponente('zInvS', ['a'], 'return a <= 0. ? zNaN() : inversesqrt(a);');
  porComponente('zLog', ['a'], 'return a <= 0. ? zNaN() : log(a);');
  porComponente('zLog2', ['a'], 'return a <= 0. ? zNaN() : log2(a);');
  porComponente('zAcos', ['a'], 'return abs(a) > 1. ? zNaN() : acos(a);');
  porComponente('zAsin', ['a'], 'return abs(a) > 1. ? zNaN() : asin(a);');
  porComponente('zAtan', ['a'], 'return atan(a);');
  porComponente('zAtan', ['a', 'b'], 'return a == 0. && b == 0. ? zNaN() : atan(a, b);');
  porComponente('zMod', ['a', 'b'], 'return b == 0. ? zNaN() : mod(a, b);');
  for (let n = 2; n <= 4; n++) g += `${F[n - 1]} zMod(${F[n - 1]} a, float b){ return zMod(a, ${F[n - 1]}(b)); }\n`;
  porComponente('zSmooth', ['a', 'b', 'x'], 'return a == b ? zNaN() : smoothstep(a, b, x);');
  for (let n = 2; n <= 4; n++) g += `${F[n - 1]} zSmooth(float a, float b, ${F[n - 1]} x){ return zSmooth(${F[n - 1]}(a), ${F[n - 1]}(b), x); }\n`;
  for (let n = 1; n <= 4; n++) g += `${F[n - 1]} zNorm(${F[n - 1]} a){ return ${n === 1 ? 'a == 0.' : 'dot(a, a) == 0.'} ? ${n === 1 ? 'zNaN()' : F[n - 1] + '(zNaN())'} : normalize(a); }\n`;
  const D = { pow: 'zPow', sqrt: 'zSqrt', inversesqrt: 'zInvS', log: 'zLog', log2: 'zLog2', acos: 'zAcos', asin: 'zAsin', atan: 'zAtan', mod: 'zMod', smoothstep: 'zSmooth', normalize: 'zNorm' };
  g += Object.entries(D).map(([a, b]) => `#define ${a} ${b}`).join('\n') + '\n';
  const G = WebGL2RenderingContext.prototype, o = G.shaderSource;
  G.shaderSource = function (s, t) {
    const m = 'precision highp int;', i = t.indexOf(m);
    if (window.__benevolo || i < 0) { if (i < 0) (window.__sinEstricto ||= []).push(t.slice(0, 200)); return o.call(this, s, t); }
    // las constantes globales (const float a = sqrt(2.)) no admiten funciones propias: con ellas se deja como está
    const resto = t.slice(i + m.length).replace(/^(\s*const\s[^;]*);/gm, (l) => l);
    return o.call(this, s, t.slice(0, i + m.length) + '\n' + g + resto);
  };
})();
