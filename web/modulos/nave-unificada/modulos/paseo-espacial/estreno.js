// estreno.js · La primera vez que se dibuja con un programa la tarjeta acaba de prepararlo, y mientras tanto la imagen se para.
// Aquí se dibuja todo una vez antes de que haga falta: también lo escondido, en un destino diminuto y por tandas.
import * as THREE from 'three';
import { porTandas } from './ritmo.js';

const CAPA = 31, vista = new THREE.Vector4();
const seVe = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };

/**
 * Lo primero que hace three con un programa es preguntar por sus variables, y la tarjeta no contesta hasta acabar lo que tenga pendiente: si se dibuja con varios
 * seguidos, la página se para en cada uno. Aquí se pregunta por todos con la cola vacía. Llámalo cuando ya estén compilados.
 */
export const preguntar = (renderer, vivo) => porTandas((function* () { for (const p of [...renderer.info.programs]) if (p.isReady()) { p.getUniforms(); p.getAttributes(); yield; } })(), { vivo });

/**
 * estrenar(renderer, escena, camara, { objetos, destino, turno, sombra, tapado, vivo }) → Promise
 *   objetos: lo que se dibuja (de serie, la escena entera); puede estar suelto y solo entra en la escena mientras se dibuja
 *   destino: un WebGLRenderTarget pequeño con el formato y las muestras de donde irá la imagen; null, una esquina del lienzo
 *   turno: función que espera a que la tarjeta termine lo pedido (cielo.horno.turno)
 *   sombra: luz cuyo mapa de sombras se pinta también, con lo primero que la proyecte
 *   tapado: con la pantalla en negro no se ve un parón corto, así que las tandas crecen mientras la tarjeta las despache deprisa: cada una cuesta una espera
 * Entre tanda y tanda la escena queda como estaba, así que se puede seguir pintando con ella.
 */
export async function estrenar(renderer, escena, camara, { objetos = escena, destino = null, turno, sombra = null, tapado = false, vivo = () => true } = {}) {
  const ojo = camara.clone(false), cosas = [], vistos = new Set(); ojo.layers.set(CAPA);
  objetos.traverse(o => { if (o.material) cosas.push(o); });
  let caben = 2;   // programas nuevos por tanda
  for (let i = 0; i < cosas.length;) {
    const tanda = [], t0 = performance.now(); let nuevos = 0;
    while (i < cosas.length && tanda.length < 12 * caben && nuevos < caben) { const o = cosas[i++], p = renderer.properties.get(o.userData.mat || o.material).currentProgram; tanda.push(o); if (!vistos.has(p)) { vistos.add(p); nuevos++; } }
    const suelto = objetos !== escena && !objetos.parent, antes = [], toca = new Set(), rt0 = renderer.getRenderTarget(); if (suelto) escena.add(objetos);
    escena.traverse(o => { if (o.isLight) { const v = seVe(o); antes.push([o, o.visible, o.frustumCulled, o.layers.mask]); o.userData.seVe = v; } });
    for (const o of tanda) for (let p = o; p; p = p.parent) toca.add(p);
    for (const o of toca) { const r = o.geometry?.drawRange; antes.push([o, o.visible, o.frustumCulled, o.layers.mask, o.material, r, r?.count]); o.visible = true; }
    for (const o of tanda) { o.frustumCulled = false; o.layers.enable(CAPA); o.material = o.userData.mat || o.material; if (o.geometry.drawRange.count === 0) o.geometry.drawRange.count = 2; }
    escena.traverse(o => { if (o.isLight) { o.visible = o.userData.seVe; delete o.userData.seVe; o.layers.enable(CAPA); } });   // las mismas luces que hay siempre: una más cambiaría todos los programas
    if (sombra && tanda.some(o => o.castShadow)) { sombra.shadow.needsUpdate = true; sombra = null; }
    renderer.setRenderTarget(destino); if (!destino) { renderer.getViewport(vista); renderer.setViewport(0, 0, 4, 4); }
    try { renderer.render(escena, ojo); }
    finally {
      if (!destino) renderer.setViewport(vista); renderer.setRenderTarget(rt0);
      while (antes.length) { const [o, v, f, m, mat, r, n] = antes.pop(); o.visible = v; o.frustumCulled = f; o.layers.mask = m; if (mat) o.material = mat; if (r) r.count = n; }
      if (suelto) escena.remove(objetos);
    }
    await turno(true); if (!vivo()) return;
    if (tapado) { const ms = performance.now() - t0; caben = ms < 25 ? Math.min(16, caben * 2) : ms > 80 ? Math.max(2, caben >> 1) : caben; }
  }
}
