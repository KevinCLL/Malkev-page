//# allFunctionsCalledOnLoad
// Ningún píxel roto llega a la pantalla.
//
// Una cuenta imposible en un sombreador (la raíz o la potencia de un número negativo, dividir entre cero, normalizar un vector
// nulo) da NaN o infinito. Suelto sería un punto que nadie ve, pero el resplandor lo reparte por sus niveles y sale convertido en
// un cuadrado negro de cientos de píxeles; los reflejos y la luz rebotada lo guardan y lo repiten. Y no se ve probando por
// software, donde esas mismas cuentas dan un número cualquiera: solo sale en una tarjeta de verdad.
//
// La red va donde pasa todo: cada sombreador de color de la página, sea del módulo que sea y del lienzo que sea, cambia lo que no
// es un número por nada antes de escribirlo. Cuesta un par de operaciones por píxel. El fallo de origen hay que arreglarlo igual,
// en su módulo: con ?rotos=1 cada píxel en el que salta la red se pinta de magenta.
import { ShaderChunk as TROZOS } from 'three';
import { LuminosityHighPassShader as FILTRO } from 'three/addons/shaders/LuminosityHighPassShader.js';

const ver = /[?&]rotos=1/.test(globalThis.location?.search || '');

/** El mismo sombreador de fragmentos, con la red puesta al final. Los que escriben datos o en varios destinos se quedan como están. */
export function sanear(fuente) {
  if (/\bgl_Position\b/.test(fuente)) return fuente;                                                     // es de vértices
  const salidas = [...fuente.matchAll(/\bout\s+(?:(?:highp|mediump|lowp)\s+)?(\w+)\s+(\w+)\s*;/g)];
  if (salidas.length !== 1 || salidas[0][1] !== 'vec4') return fuente;
  const antes = fuente.slice(0, salidas[0].index), abre = (antes.match(/^\s*#\s*if/gm) || []).length, cierra = (antes.match(/^\s*#\s*endif/gm) || []).length;
  let n = 0; const f = fuente.replace(/\bvoid\s+main\s*\(\s*(?:void\s*)?\)/g, () => { n++; return 'void mkMain()'; });
  if (n !== 1 || abre !== cierra) return fuente;
  const c = salidas[0][2];
  // Se mira por sus bits y no comparando: el compilador de Windows da por hecho que no hay NaN y se salta esas comparaciones.
  // El tope cabe dos veces en media precisión: dos capas de luz sumadas tampoco se desbordan.
  return f + `
void main() {
	mkMain();
	bvec4 mkRoto = greaterThanEqual( floatBitsToUint( ${c} ) & 0x7fffffffu, uvec4( 0x7f800000u ) );
	${ver ? `if ( any( mkRoto ) ) { ${c} = vec4( 8.0, 0.0, 8.0, 1.0 ); return; }
	` : ''}${c} = clamp( mix( ${c}, vec4( 0.0 ), mkRoto ), vec4( -32000.0 ), vec4( 32000.0 ) );
}
`;
}

/** Una vez, antes de que nadie compile nada. */
export function ponerRed() {
  const P = globalThis.WebGL2RenderingContext?.prototype; if (!P || P.mkSano) return; P.mkSano = true;
  const poner = P.shaderSource;
  P.shaderSource = function (s, f) { return poner.call(this, s, typeof f === 'string' && f.includes('#version 300 es') ? sanear(f) : f); };
  // el filtro del resplandor de three (UnrealBloomPass) tampoco deja pasar colores negativos, que hacen halos oscuros, ni destellos sin límite
  const antes = 'vec4 texel = texture2D( tDiffuse, vUv );';
  if (FILTRO?.fragmentShader?.includes(antes)) FILTRO.fragmentShader = FILTRO.fragmentShader.replace(antes, antes + ' texel = clamp( texel, vec4( 0.0 ), vec4( 60.0 ) );');
  else console.warn('[sano] el filtro del resplandor ha cambiado');
  // y el relieve de three (bumpMap) normaliza un vector nulo en los triángulos muy finos: ahí manda la normal lisa (hallazgo del hilo del universo)
  const liso = 'return normalize( abs( fDet ) * surf_norm - vGrad );', r = TROZOS.bumpmap_pars_fragment;
  if (r?.includes(liso)) TROZOS.bumpmap_pars_fragment = r.replace(liso, 'vec3 mkN = abs( fDet ) * surf_norm - vGrad; float mkL = dot( mkN, mkN ); return mkL > 1e-20 ? mkN * inversesqrt( mkL ) : surf_norm;');
  else console.warn('[sano] el relieve de three ha cambiado');
}
