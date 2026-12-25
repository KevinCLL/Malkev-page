//# allFunctionsCalledOnLoad
// parches.js · utilidades compartidas por todo el módulo de iluminación de La Malkevnia.
// - parchear(): encadena onBeforeCompile sin pisar lo que ya tenga el material (de otros módulos o de este).
// - asegurarPosMundo(): añade una sola vez el varying vIlumPosMundo (posición en mundo, con instancing).
// - U: uniformes compartidos que el pipeline actualiza cada frame (misma referencia en todos los materiales).
// - CAPAS: capas de Three.js reservadas por el módulo.
// - BLANCO: el mapa que llevan, para compartir programa, los materiales que no tienen ninguno (ver comun.js).
import * as THREE from 'three';

/** Capas de cámara reservadas. La 0 es la normal de la escena. */
export const CAPAS = {
  VOLUMEN: 3,      // volumétricos (hologramas, haces, polvo): se pintan en un pase aparte a media resolución
  SIN_REFLEJO: 4,  // objetos que no deben salir en los reflejos planos (por ejemplo el propio suelo reflectante)
  OPACO: 5,        // todo lo opaco: es lo que se pinta en la profundidad previa y en los mapas de sombra
};

/**
 * Uniformes compartidos. Cualquier parche puede hacer `shader.uniforms.uTiempo = U.uTiempo`
 * y el pipeline los mantiene al día. Si el pipeline no está activo, conservan valores seguros.
 */
export const U = {
  uTiempo: { value: 0 },                                  // segundos desde el arranque
  uResolucion: { value: new THREE.Vector2(1, 1) },        // tamaño en píxeles reales (con pixel ratio) del lienzo
  uProfundidad: { value: null },                          // DepthTexture de la escena (del G-buffer), o null
  uTieneProfundidad: { value: 0 },                        // 1 si uProfundidad es válida este frame
  uResProfundidad: { value: new THREE.Vector2(1, 1) },    // tamaño en píxeles de uProfundidad
  uCamCerca: { value: 0.05 },
  uCamLejos: { value: 3000 },
  uProyInversa: { value: new THREE.Matrix4() },           // inversa de la proyección de la cámara principal
  uCamMundo: { value: new THREE.Matrix4() },              // matrixWorld de la cámara principal
  uNivel: { value: 2 },                                   // nivel de calidad 0..3
};

/** Un punto blanco: multiplicar por él no cambia nada. Es compartido, así que nadie lo libera aunque suelte sus mapas. */
export const BLANCO = (() => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.name = 'ilum:blanco'; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.dispose = () => {}; return t; })();
/** El mapa de verdad: null si lo que hay puesto es el blanco. */
export const mapaPropio = t => (t && t !== BLANCO ? t : null);

const registro = new WeakMap(); // material → { parches: Map(id → { fn, clave, datos }), obc, key, comun }
export const registroDe = material => registro.get(material);
const OBC_BASE = THREE.Material.prototype.onBeforeCompile;
const KEY_BASE = THREE.Material.prototype.customProgramCacheKey;

/**
 * Añade (o sustituye) un parche de shader identificado por `id`.
 * @param {THREE.Material} material
 * @param {string} id             nombre único del parche (p. ej. 'sondas', 'pcss', 'triplanar')
 * @param {(shader, renderer, material) => void} fn  modifica shader.vertexShader / fragmentShader / uniforms
 * @param {string|((material) => string)} [clave=id] parte de la clave de caché del programa: cámbiala
 *        si el código GLSL generado depende de opciones (por ejemplo, 'pcss:16').
 * @param {object} [datos] si el programa común (comun.js) ya lleva este parche dentro: { que: qué enciende en uQue, u: sus uniformes }.
 *        Con un parche que no los trae, el material se queda con su propio programa.
 */
export function parchear(material, id, fn, clave = id, datos = null) {
  let r = registro.get(material);
  if (!r) {
    r = { parches: new Map(), obc: material.onBeforeCompile, key: material.customProgramCacheKey, comun: null };
    registro.set(material, r);
    material.onBeforeCompile = function (shader, renderer) {
      if (r.comun) return r.comun.escribir(shader, renderer);
      if (r.obc && r.obc !== OBC_BASE) r.obc.call(this, shader, renderer);
      for (const p of r.parches.values()) p.fn(shader, renderer, this);
    };
    material.customProgramCacheKey = function () {
      if (r.comun) return r.comun.clave();
      // un parche ajeno sin clave propia: vale su texto, como hace Three. Si no, compartiría programa con los que no lo llevan
      let k = r.key && r.key !== KEY_BASE ? String(r.key.call(this)) : r.obc && r.obc !== OBC_BASE ? r.obc.toString() : '';
      for (const [pid, p] of r.parches) k += '|' + pid + ':' + (typeof p.clave === 'function' ? p.clave(this) : p.clave);
      return k;
    };
  }
  r.parches.set(id, { fn, clave, datos });
  r.comun?.alDia();
  material.needsUpdate = true;
  return material;
}
/** true si otro módulo le había puesto ya su propio onBeforeCompile o su clave: su GLSL cuenta con lo que el material tuviera. */
export const conParcheAjeno = material => { const r = registro.get(material); return (r ? r.obc : material.onBeforeCompile) !== OBC_BASE || (r ? r.key : material.customProgramCacheKey) !== KEY_BASE; };
/** Hace algo con el material tal como lo dejó su dueño: si comparte programa, lo suelta mientras tanto. */
export function comoEra(material, hacer) {
  const c = registro.get(material)?.comun; c?.soltar();
  try { return hacer(); } finally { c?.juntar(); }
}

/** Quita un parche. Devuelve true si existía. */
export function quitarParche(material, id) {
  const r = registro.get(material);
  if (!r || !r.parches.has(id)) return false;
  if (r.comun && r.parches.get(id).datos && id !== 'motor') { r.parches.delete(id); r.comun.alDia(); return true; }      // en el programa común es un uniform
  r.comun?.soltar(); r.parches.delete(id);
  // Se sueltan sus programas: Three guarda los ya compilados por material y, al volver a parchear, reutilizaría el
  // shader viejo con los uniformes nuevos (o al revés) sin pasar por onBeforeCompile.
  material.dispose(); material.needsUpdate = true;
  return true;
}

export const tieneParche = (material, id) => !!registro.get(material)?.parches.has(id);
export const parchesDe = material => [...(registro.get(material)?.parches.keys() || [])];

/**
 * Añade una sola vez `centroid varying vec3 vIlumPosMundo;` (posición en mundo, con instancing y batching)
 * a un shader de material de Three (Standard, Physical, Lambert, Phong, Basic…).
 * Es «centroid» porque con multimuestreo un varying normal se calcula en el centro del píxel aunque el triángulo no lo tape: en
 * una pared vista de canto, el punto cae a metros de ella o detrás de la cámara. (Lo mismo le pasa a vViewPosition, de Three.)
 * Llamar desde dentro de un parche. En el fragment shader queda disponible `vIlumPosMundo`.
 * Para la normal en mundo dentro del fragment usa:  inverseTransformDirection( normal, viewMatrix ).
 */
export function asegurarPosMundo(shader) {
  if (shader.vertexShader.includes('vIlumPosMundo')) return;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\ncentroid varying vec3 vIlumPosMundo;')
    .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
	{
		vec4 ilumP = vec4( transformed, 1.0 );
		#ifdef USE_BATCHING
			ilumP = batchingMatrix * ilumP;
		#endif
		#ifdef USE_INSTANCING
			ilumP = instanceMatrix * ilumP;
		#endif
		vIlumPosMundo = ( modelMatrix * ilumP ).xyz;
	}`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\ncentroid varying vec3 vIlumPosMundo;');
  // Y el color por vértice, por lo mismo: en un canto fino salía negativo o disparado. Si falta uno de los trozos es que otro parche ya los ha desplegado: se dejan como estén
  const lados = [['vertexShader', 'color_pars_vertex'], ['fragmentShader', 'color_pars_fragment']];
  if (lados.every(([s, t]) => shader[s].includes(`#include <${t}>`))) for (const [s, t] of lados) shader[s] = shader[s].replace(`#include <${t}>`, THREE.ShaderChunk[t].replaceAll('varying', 'centroid varying'));
}

/**
 * La misma geometría, vista también por detrás: cada triángulo, repetido del revés. Con `DoubleSide` se ve igual, pero para Three es otro
 * programa, y uno con esta luz tarda más de medio segundo en compilarse.
 */
export function dosCaras(g) {
  const n = g.attributes.position.count, r = new THREE.BufferGeometry(), i0 = g.index?.array || Uint32Array.from({ length: n }, (_, i) => i), m = i0.length, i1 = new Uint32Array(m * 2);
  for (const k in g.attributes) {
    const a = g.attributes[k], l = a.array.length, b = new a.array.constructor(l * 2); b.set(a.array); b.set(a.array, l);
    if (k === 'normal') for (let i = l; i < l * 2; i++) b[i] = -b[i];
    r.setAttribute(k, new THREE.BufferAttribute(b, a.itemSize, a.normalized));
  }
  i1.set(i0); for (let i = 0; i < m; i += 3) { i1[m + i] = i0[i] + n; i1[m + i + 1] = i0[i + 2] + n; i1[m + i + 2] = i0[i + 1] + n; }
  r.setIndex(new THREE.BufferAttribute(i1, 1)); return r;
}

/** Recorre los materiales de una escena (o de un objeto) una vez cada uno. */
export function cadaMaterial(raiz, fn) {
  const vistos = new Set();
  raiz.traverse(o => {
    if (!o.material) return;
    for (const m of [].concat(o.material)) if (m && !vistos.has(m)) { vistos.add(m); fn(m, o); }
  });
  return vistos;
}

/** true para los materiales con iluminación física de Three (los que reciben sondas y reflejos). */
export const esPBR = m => !!(m && (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial));
