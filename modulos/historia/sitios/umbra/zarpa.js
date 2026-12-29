// zarpa.js · La pata delantera de Sputnik, para empujar lo que está en el borde de algo. Se pone encima de la pose del modelo, sin tocarlo: hombro y codo se doblan hasta que la almohadilla llega a un punto.
//   const z = zarpa(gato, 0)      0, la izquierda; 1, la derecha
//   z.en.copy(punto) · z.k = 0…1  cuánto llega
import * as THREE from 'three';

const lim = (x, a, b) => Math.min(b, Math.max(a, x));
export function zarpa(gato, lado = 0) {
  const z = { k: 0, en: new THREE.Vector3() }, m = gato.modelo, fin = m.root.getObjectByName('pata' + lado), inf = fin?.parent, sup = inf?.parent, pecho = sup?.parent, v = new THREE.Vector3(); if (!pecho) return z;
  const A = Math.abs(inf.position.y), B = Math.abs(fin.position.y), antes = m.update; m.update = (dt, o) => {
    antes.call(m, dt, o); if (z.k <= 0.001) return; pecho.updateWorldMatrix(true, false); pecho.worldToLocal(v.copy(z.en)).sub(sup.position);
    const giro = lim(Math.atan2(v.x, Math.max(0.05, -v.y)), -0.8, 0.8), h = v.x * Math.sin(giro) - v.y * Math.cos(giro), d = lim(Math.hypot(h, v.z), Math.abs(A - B) + 1e-3, (A + B) * 0.995), a = Math.acos(lim((A * A + d * d - B * B) / (2 * A * d), -1, 1)), b = Math.acos(lim((A * A + B * B - d * d) / (2 * A * B), -1, 1)), k = z.k;
    sup.rotation.z += (giro - sup.rotation.z) * k; sup.rotation.x += (Math.atan2(-v.z, h) + a - sup.rotation.x) * k; inf.rotation.x += (b - Math.PI - inf.rotation.x) * k; fin.rotation.x += (0.25 - fin.rotation.x) * k;
  }; return z;
}
