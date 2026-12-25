// parches.js · utilidades compartidas por todo el módulo de iluminación de La Malkevnia.
// - parchear(): encadena onBeforeCompile sin pisar lo que ya tenga el material (de otros módulos o de este).
// - asegurarPosMundo(): añade una sola vez el varying vIlumPosMundo (posición en mundo, con instancing).
// - U: uniformes compartidos que el pipeline actualiza cada frame (misma referencia en todos los materiales).
// - CAPAS: capas de Three.js reservadas por el módulo.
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

const registro = new WeakMap(); // material → { parches: Map(id → { fn, clave }), obc, key }
const OBC_BASE = THREE.Material.prototype.onBeforeCompile;
const KEY_BASE = THREE.Material.prototype.customProgramCacheKey;

/**
 * Añade (o sustituye) un parche de shader identificado por `id`.
 * @param {THREE.Material} material
 * @param {string} id             nombre único del parche (p. ej. 'sondas', 'pcss', 'triplanar')
 * @param {(shader, renderer, material) => void} fn  modifica shader.vertexShader / fragmentShader / uniforms
 * @param {string|((material) => string)} [clave=id] parte de la clave de caché del programa: cámbiala
 *        si el código GLSL generado depende de opciones (por ejemplo, 'pcss:16').
 */
export function parchear(material, id, fn, clave = id) {
  let r = registro.get(material);
  if (!r) {
    r = { parches: new Map(), obc: material.onBeforeCompile, key: material.customProgramCacheKey };
    registro.set(material, r);
    material.onBeforeCompile = function (shader, renderer) {
      if (r.obc && r.obc !== OBC_BASE) r.obc.call(this, shader, renderer);
      for (const p of r.parches.values()) p.fn(shader, renderer, this);
    };
    material.customProgramCacheKey = function () {
      // un parche ajeno sin clave propia: vale su texto, como hace Three. Si no, compartiría programa con los que no lo llevan
      let k = r.key && r.key !== KEY_BASE ? String(r.key.call(this)) : r.obc && r.obc !== OBC_BASE ? r.obc.toString() : '';
      for (const [pid, p] of r.parches) k += '|' + pid + ':' + (typeof p.clave === 'function' ? p.clave(this) : p.clave);
      return k;
    };
  }
  r.parches.set(id, { fn, clave });
  material.needsUpdate = true;
  return material;
}

/** Quita un parche. Devuelve true si existía. */
export function quitarParche(material, id) {
  const r = registro.get(material);
  if (!r || !r.parches.delete(id)) return false;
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
