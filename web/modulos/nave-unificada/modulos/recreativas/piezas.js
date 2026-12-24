/**
 * Piezas comunes de la sala 3D: lienzos, texturas y fusión de geometría.
 *
 * Una máquina son unas cuarenta cajitas; seis máquinas, más de doscientas llamadas de dibujo.
 * Lo que no se mueve se marca con `fijar(malla)` y `fundir(grupo)` lo junta en una malla por material.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

export function texturaDe(canvas, { repetir = false, srgb = true, mip = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repetir) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.generateMipmaps = mip;
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.anisotropy = 4;
  return t;
}

/** Marca una malla como inmóvil para que `fundir` la junte con las de su material. */
export const fijar = m => { m.userData.fijo = true; return m; };

/** Pinta toda la geometría de un color (atributo `color`, para materiales con vertexColors). Admite brillo > 1. */
export function colorear(geo, color, brillo = 1) {
  const c = new THREE.Color(color).multiplyScalar(brillo), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

/**
 * Colores de vértice a prueba de multimuestreo. Una tira de neón vista de lejos es más fina que un píxel, y ahí la
 * gráfica lee el color fuera del triángulo: puede salir un número disparado que el resplandor de la nave convierte en
 * una mancha o en un cuadro negro. Con `centroid` se lee siempre dentro, y el tope quita lo que quede.
 */
export function colorSeguro(material) {
  const dentro = t => t.replaceAll('varying', 'centroid varying');
  material.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <color_pars_vertex>', dentro(THREE.ShaderChunk.color_pars_vertex));
    s.fragmentShader = s.fragmentShader.replace('#include <color_pars_fragment>', dentro(THREE.ShaderChunk.color_pars_fragment))
      .replace('#include <color_fragment>', THREE.ShaderChunk.color_fragment.replaceAll('vColor', 'clamp(vColor, 0.0, 4.0)'));
  };
  material.customProgramCacheKey = () => 'recreativas:color-seguro';
  return material;
}

/** Junta geometrías (con o sin índice) que tengan los mismos atributos y suelta las originales. */
export function unir(geos) {
  const planas = geos.map(g => (g.index ? g.toNonIndexed() : g));
  const r = mergeGeometries(planas, false);
  geos.forEach(g => g.dispose()); planas.forEach(g => g.dispose());
  return r;
}

/** Tubo que sigue una línea quebrada con esquinas nítidas. puntos: Vector3[] */
export function tubo(puntos, radio, lados = 6) {
  const trozos = [], eje = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), q = new THREE.Quaternion();
  for (let i = 0; i < puntos.length - 1; i++) {
    d.subVectors(puntos[i + 1], puntos[i]);
    const largo = d.length();
    if (largo < 1e-5) continue;
    const g = new THREE.CylinderGeometry(radio, radio, largo + radio, lados, 1, true);
    q.setFromUnitVectors(eje, d.normalize());
    g.applyQuaternion(q);
    g.translate((puntos[i].x + puntos[i + 1].x) / 2, (puntos[i].y + puntos[i + 1].y) / 2, (puntos[i].z + puntos[i + 1].z) / 2);
    trozos.push(g);
  }
  return unir(trozos);
}

// el trozo de una geometría que corresponde a un grupo de material
function trozo(geo, { start, count }) {
  const n = geo.index ? geo.toNonIndexed() : geo, g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv', 'color']) {
    const a = n.attributes[k];
    if (a) g.setAttribute(k, new THREE.BufferAttribute(a.array.slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize));
  }
  if (n !== geo) n.dispose();
  return g;
}

/**
 * Sustituye todas las mallas marcadas con `fijar` dentro de `raiz` por una sola por material.
 * Devuelve cuántas quedaron. Las geometrías nuevas se añaden a `disponer`.
 */
export function fundir(raiz, disponer) {
  raiz.updateMatrixWorld(true);
  const inversa = raiz.matrixWorld.clone().invert(), lotes = new Map(), quitar = [];
  raiz.traverse(m => {
    if (!m.isMesh || !m.userData.fijo) return;
    quitar.push(m);
    const matriz = inversa.clone().multiply(m.matrixWorld);
    const partes = Array.isArray(m.material)
      ? m.geometry.groups.map(q => [trozo(m.geometry, q), m.material[q.materialIndex]])
      : [[m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(), m.material]];
    for (const [g, mat] of partes) {
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k) && !(k === 'color' && mat.vertexColors)) g.deleteAttribute(k);
      g.clearGroups();
      g.applyMatrix4(matriz);
      if (!lotes.has(mat)) lotes.set(mat, []);
      lotes.get(mat).push(g);
    }
  });
  quitar.forEach(m => m.removeFromParent());
  for (const [mat, geos] of lotes) {
    const geo = mergeGeometries(geos, false);
    geos.forEach(g => g.dispose());
    if (!geo) throw new Error('recreativas: piezas incompatibles al fundir');
    disponer.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.name = 'fijo';
    raiz.add(m);
  }
  return lotes.size;
}
