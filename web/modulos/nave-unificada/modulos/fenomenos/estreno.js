// estreno.js · (el mismo fichero que en paseo-espacial/) La primera vez que se dibuja con un programa la tarjeta acaba de prepararlo, y mientras tanto la imagen se para.
// Aquí se dibuja todo una vez antes de que haga falta: también lo escondido, en un destino diminuto y por tandas.
import * as THREE from 'three';

const CAPA = 31, vista = new THREE.Vector4();
const seVe = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };

/**
 * estrenar(renderer, escena, camara, { objetos, destino, turno, sombra, vivo }) → Promise
 *   objetos: lo que se dibuja (de serie, la escena entera); puede estar suelto y solo entra en la escena mientras se dibuja
 *   destino: un WebGLRenderTarget pequeño con el formato y las muestras de donde irá la imagen; null, una esquina del lienzo
 *   turno: función que espera a que la tarjeta termine lo pedido
 *   sombra: luz cuyo mapa de sombras se pinta también, con lo primero que la proyecte
 * Entre tanda y tanda la escena queda como estaba, así que se puede seguir pintando con ella.
 */
export async function estrenar(renderer, escena, camara, { objetos = escena, destino = null, turno, sombra = null, vivo = () => true } = {}) {
  const ojo = camara.clone(false), cosas = [], vistos = new Set(); ojo.layers.set(CAPA);
  objetos.traverse(o => { if (o.material) cosas.push(o); });
  for (let i = 0; i < cosas.length;) {
    const tanda = []; let nuevos = 0;   // dos programas nuevos por tanda, como mucho
    while (i < cosas.length && tanda.length < 24 && nuevos < 2) { const o = cosas[i++], p = renderer.properties.get(o.userData.mat || o.material).currentProgram; tanda.push(o); if (!vistos.has(p)) { vistos.add(p); nuevos++; } }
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
  }
}
