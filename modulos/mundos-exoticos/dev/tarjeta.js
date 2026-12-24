// tarjeta.js : hace que el navegador de pruebas se porte como una tarjeta de verdad. Se carga antes que three.
// Por software, pow(-1.0, 2.0), sqrt(-1.0), normalize(vec3(0.0)) o acos(1.01) dan un número normal; en casi cualquier tarjeta dan NaN,
// y un solo píxel NaN se vuelve un cuadrado negro al pasar por el resplandor. La idea es de modulos/superficies/pruebas/rotos/tarjeta.js.
// window.__tarjeta: estricto (imita a la tarjeta) · sinGuardia (quita la red de seguridad de asegura(), para ver qué rompe cada sombreador por sí mismo)
// · apura (normalize() se pasa siempre un pelo de 1, y no solo cuando toca por redondeo; la idea es del hilo de los planetas)
(() => {
  const G = WebGL2RenderingContext.prototype, original = G.shaderSource, V = ['vec2', 'vec3', 'vec4'], X = ['x', 'y', 'z', 'w'];
  const una = (n) => V.map((v, i) => `highp ${v} ${n}(highp ${v} a){return ${v}(${X.slice(0, i + 2).map((c) => `${n}(a.${c})`).join(',')});}`).join('\n');
  const dos = (n) => V.map((v, i) => `highp ${v} ${n}(highp ${v} a,highp ${v} b){return ${v}(${X.slice(0, i + 2).map((c) => `${n}(a.${c},b.${c})`).join(',')});}`).join('\n');
  const cab = () => `uniform highp float _cero;
const highp float _pelo=${T.apura ? '1.0000004' : '1.0'};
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
${['float', ...V].map((v) => `highp ${v} _no(highp ${v} a){return dot(a,a)==0.0?${v}(_nn()):normalize(a)*_pelo;}`).join('\n')}
#define pow _pw
#define sqrt _sq
#define inversesqrt _iq
#define log _lo
#define log2 _l2
#define acos _ac
#define asin _as
#define atan _at
#define normalize _no`;
  const T = (window.__tarjeta = { estricto: false, sinGuardia: false, apura: false });
  G.shaderSource = function (s, t) {
    if (T.sinGuardia) t = t.replace(/\/\*red\*\/[\s\S]*?\/\*\/red\*\//g, '');
    if (T.estricto && /^\s*#version 300 es/.test(t)) { const L = t.split('\n'); let i = 0; L.forEach((l, k) => { if (/^\s*#(version|extension)/.test(l)) i = k; }); L.splice(i + 1, 0, cab()); t = L.join('\n'); }
    return original.call(this, s, t);
  };
})();
