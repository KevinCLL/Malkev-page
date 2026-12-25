//# allFunctionsCalledOnLoad
// comun.js · un solo programa para casi todos los materiales de la nave.
//
// Three compila un programa por cada combinación de mapa, mapa emisivo, colores de vértice, caras planas y parches. Con esta luz cada uno
// lleva unas 950 instrucciones y a Windows le cuesta casi medio segundo, aunque de uno a otro solo cambien diez líneas: eran 34, y sumaban
// más de la mitad de lo que compila la nave entera. Aquí todos esos materiales llevan de todo (un punto blanco donde no hay mapa) y lo que
// cada uno usa de verdad lo dice un uniform. Three ve la misma clave y compila uno.
//
//   uQue    x mapeo de la biblioteca · y su mapa de lo que brilla · z marco de puerta
//   uQue2   x colores de vértice · y caras planas · z opaco · w luna de ventana (1 / índice de refracción)
//   uLibro  solo en los que van con instancias: qué cara de los libros de la biblioteca es (1 portada · 2 lomo · 3 cantos)
//
// Hay una segunda versión, para lo raro: lleva además el espejo del suelo y el dibujo de los cuadros de mando, que son caros y usan muy pocos.
//
// Quedan aparte los físicos, los cristales gruesos, los que traen otros mapas y los que lleguen con el parche de otro módulo (su GLSL cuenta con
// lo que el material tenía), salvo que digan en `userData.ilumComun = { que, que2, u }` con qué piezas de aquí se hace lo mismo: es lo que hacen
// los libros. `material.userData.ilumAparte = true` deja fuera uno cualquiera.
//
// El material sigue siendo el de siempre para quien lo creó: puede cambiarle el mapa, el color o el brillo, y `clone()` da una copia limpia.
import * as THREE from 'three';
import { registroDe, conParcheAjeno, BLANCO, mapaPropio } from './parches.js';
import { TROZOS as T, detalleActual } from './materiales.js';

const OTROS_MAPAS = ['normalMap', 'bumpMap', 'displacementMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'aoMap', 'lightMap', 'envMap'];
const cabe = m => m.type === 'MeshStandardMaterial' && !m.userData.ilumAparte && m.side !== THREE.BackSide && !(m.alphaTest > 0) && !m.alphaHash && !m.dithering && !m.premultipliedAlpha
  && m.toneMapped !== false && !OTROS_MAPAS.some(k => m[k]) && Object.keys(m.defines || {}).every(k => k === 'STANDARD') && (m.userData.ilumComun || !conParcheAjeno(m));
const esRaro = m => !!(m.userData.ilumEspejo || m.userData.ilumRaro);

// lo que vale cada uniform en un material que no lo usa
const NADA = {
  uMapeo: new THREE.Vector4(1, 1, 0, 0), uMapeo2: new THREE.Vector4(1, 0, 0, 1), uMetalVisto: new THREE.Color(1, 1, 1), uVelo: 0, uMarco: new THREE.Vector4(0, 1, 0, 0),
  uMapA: BLANCO, uMapB: BLANCO, uMapE: BLANCO, uInst: new THREE.Vector2(0, 0), uLibro: 0,
};
const DEL_FONDO = '( uMarco.x < 1.0 ? vDibP.x : vDibP.z )';

const COLOR = THREE.ShaderChunk.color_vertex.replace('vColor *= color;', 'if ( uQue2.x > 0.5 ) vColor *= color;');
const CARAS = /* glsl */`#include <normal_fragment_begin>
	if ( uQue2.y > 0.5 ) { normal = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) ); nonPerturbedNormal = normal; }`;
// el mapeo entero en un bloque. Va detrás de los colores de vértice, así que el metal que asoma también los lleva
const mapeo = detalle => '#include <normal_fragment_maps>' + T.FRAG_OCL + `
	if ( uQue.x > 0.5 ) {${T.FRAG_MAPA.replace('uMetalVisto * mA.rgb', 'uMetalVisto * vColor.rgb * mA.rgb')}${T.FRAG_RUG}${T.FRAG_MET}${T.FRAG_NORMAL}
	if ( uQue.y > 0.5 ) ${T.fragEmisivo(detalle)}
	}`;

// Una luna de ventana solo deja ver lo que refleja, y más cuanto más de lado se mira. Los opacos salen con la transparencia a 1, como los deja Three.
const LUNA = /* glsl */`
	if ( uQue2.w > 0.0 ) {
		float nv = saturate( abs( dot( geometryNormal, geometryViewDir ) ) ), f0 = pow2( ( 1.0 - uQue2.w ) / ( 1.0 + uQue2.w ) ), alfa = diffuseColor.a;
		outgoingLight = totalSpecular + ( totalDiffuse + totalEmissiveRadiance ) * alfa;
		diffuseColor.a = min( 1.0, alfa + ( f0 + ( 1.0 - f0 ) * pow( 1.0 - nv, 5.0 ) ) * ( 1.0 - alfa ) );
	}
	if ( uQue2.z > 0.5 ) diffuseColor.a = 1.0;`;
// Cada libro es una caja que trae en sus atributos el trozo del atlas que le toca a cada cara (libreria-3d.js)
const LIBRO_PARS = /* glsl */`
#ifdef USE_INSTANCING
	attribute vec4 aLomo, aBanda, aPortada; uniform float uLibro;
#endif`;
const LIBRO = /* glsl */`
#ifdef USE_INSTANCING
	if ( uLibro > 2.5 ) vMapUv = vec2( uv.x * length( instanceMatrix[ 0 ].xyz ) / 0.05, uv.y );
	else if ( uLibro > 1.5 ) { vec4 r = normal.z > 0.5 ? aLomo : aBanda; vMapUv = mix( r.xy, r.zw, uv ); }
	else if ( uLibro > 0.5 ) vMapUv = mix( aPortada.xy, aPortada.zw, uv );
#endif`;

/**
 * Pasa un material al programa común, si cabe. Lo llama el motor cuando ya le ha puesto su parche, y otra vez si cambia el nivel. Devuelve
 * true si está dentro.
 * @param {THREE.Material} m
 */
export function juntar(m) {
  const r = registroDe(m), entra = () => cabe(m) && [...r.parches.values()].every(({ datos: d }) => d && (!d.vale || d.vale()));
  if (r?.comun) { r.comun.alDia(); return !!r.comun; }
  if (!r || !entra()) return false;
  const traia = { color: m.vertexColors, planas: m.flatShading, opaco: false }, uQue = new THREE.Vector3(), uQue2 = new THREE.Vector4(); let de = {};
  // Los uniforms son siempre los mismos objetos: al vestir un material que ya está compilado solo cambian de valor.
  const u = { uQue: { value: uQue }, uQue2: { value: uQue2 } };
  for (const k in NADA) u[k] = { get value() { const q = de[k]; return q ? q.value : NADA[k]; } };
  // Para Three, opaco es otro programa: el que no mezcla y no es transparente. Con `NoBlending` se pinta exactamente igual y deja de distinguirlo.
  // Si el dueño lo vuelve transparente, mezcla como siempre.
  const mezclar = () => {
    if (!m.transparent && m.blending === THREE.NormalBlending) { m.blending = THREE.NoBlending; traia.opaco = true; }
    else if (m.transparent && traia.opaco) { m.blending = THREE.NormalBlending; traia.opaco = false; }
    uQue2.z = traia.opaco ? 1 : 0;
  };
  const c = {
    traia,
    /** Lo que encienden los parches que lleve ahora. Si llega uno que el programa común no conoce, el material vuelve a tener el suyo. */
    alDia() {
      if (!entra()) return c.soltar();
      uQue.set(0, 0, 0); uQue2.w = 0; de = {};
      for (const d of [m.userData.ilumComun, ...[...r.parches.values()].map(p => p.datos)]) if (d) { Object.assign(uQue, d.que); Object.assign(uQue2, d.que2); Object.assign(de, d.u); }
    },
    juntar() {
      if (r.comun || !entra()) return;
      traia.color = m.vertexColors; traia.planas = m.flatShading; uQue2.set(traia.color ? 1 : 0, traia.planas ? 1 : 0, 0, 0); mezclar();
      m.map ||= BLANCO; m.emissiveMap ||= BLANCO; m.vertexColors = true; m.flatShading = false;
      m.clone = function () { const k = Object.getPrototypeOf(m).clone.call(m); limpiar(k, traia); return k; };
      r.comun = c; c.alDia(); m.needsUpdate = true;
    },
    // Three guarda los programas de cada material y solo escribe los uniforms al compilar: si no se sueltan, al volver a uno viejo usaría los del otro
    soltar() { if (r.comun !== c) return; r.comun = null; delete m.clone; limpiar(m, traia); m.dispose(); m.needsUpdate = true; },
    clave: () => { mezclar(); return (esRaro(m) ? 'comunR' : 'comun') + detalleActual() + '|' + r.parches.get('motor').clave(m); },
    escribir(shader, renderer) {
      const d = detalleActual(), raro = esRaro(m);
      Object.assign(shader.uniforms, u); shader.uniforms.uTiempoD = T.tiempo;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uQue2;' + T.VERT_PARS + '\nuniform vec3 uQue; uniform vec4 uMarco; varying float vIlumMarco;' + LIBRO_PARS).replace('#include <uv_vertex>', '#include <uv_vertex>' + LIBRO).replace('#include <color_vertex>', COLOR).replace('#include <project_vertex>', `#include <project_vertex>
	vIlumMarco = uMarco.x < 1.0 ? position.x : position.z; vIlumUVW = vec3( 0.0 ); vIlumPN = vec3( 0.0, 1.0, 0.0 );
	if ( uQue.x > 0.5 )${T.VERT}`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', CARAS).replace('#include <normal_fragment_maps>', mapeo(d))
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n	if ( uQue.z > 0.5 )' + T.MARCO.replace(DEL_FONDO, 'vIlumMarco') + (raro ? '\n	if ( uInst.x > 0.0 )' + T.INST : ''))
        .replace('#include <transmission_fragment>', '#include <transmission_fragment>\n	if ( uVelo > 0.0 )' + T.FRAG_VELO)
        .replace('#include <opaque_fragment>', LUNA + '\n	#include <opaque_fragment>')
        .replace('#include <common>', `#include <common>\nuniform vec4 uQue2; uniform vec3 uQue; varying float vIlumMarco;${T.VELO_PARS}\n${T.MARCO_PARS}\n#define ILUM_OPACO ( uQue2.z > 0.5 )\n#define ILUM_HOJA ( uQue2.w > 0.0 )\n#define ILUM_EMI\n#define ILUM_DETALLE ${d}` + T.FRAG_PARS + (raro ? '\n#define vDibUv vMapUv\nuniform float uTiempoD;' + T.INST_PARS : ''));
      r.parches.get('motor').fn(shader, renderer, m);
    },
  };
  c.juntar();
  return r.comun === c;
}
function limpiar(m, traia) {
  m.map = mapaPropio(m.map); m.emissiveMap = mapaPropio(m.emissiveMap); m.vertexColors = traia.color; if (traia.planas) m.flatShading = true;
  if (traia.opaco && m.blending === THREE.NoBlending) m.blending = THREE.NormalBlending;
}
/**
 * Three compila otro programa para las mallas con instancias que llevan color propio. A las que no lo traen se les pone el blanco, que es lo
 * mismo, y las dos comparten el suyo.
 */
export function vestirInstancias(o) {
  if (o.isInstancedMesh && !o.instanceColor && [].concat(o.material).every(m => m && registroDe(m)?.comun)) o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(o.instanceMatrix.count * 3).fill(1), 3);
}
/** Vuelve a dejar el material con su propio programa (para comparar, o si su dueño lo prefiere). */
export const separar = m => { registroDe(m)?.comun?.soltar(); };
/** Lo que el dueño de un material le puso: mapas (null si no hay) y si usa los colores de vértice. */
export const loSuyo = m => { const c = registroDe(m)?.comun; return { map: mapaPropio(m.map), emissiveMap: mapaPropio(m.emissiveMap), vertexColors: c ? c.traia.color : m.vertexColors }; };
