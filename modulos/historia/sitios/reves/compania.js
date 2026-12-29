// compania.js · Quien va contigo por el papel. Aquí el suelo se dobla, da la vuelta y se cierra, así que Grulla y Sputnik van pegados a su trozo de hoja, en las medidas de ese trozo.
//   const co = crearCompania(C)       lo usa el capítulo; se va solo cuando se va el capítulo
//   co.posa(trozo, x, s) · await co.vuela(fin, { v, alto }) · co.trae() · co.esconde() · await co.porElCanto(paso)
//   co.lapiz.en = 'pico' | 'mano' | null · co.lapiz.punta = f(v) → a dónde apunta en la mano · co.lupa = 0…1 (guiñar un ojo)
import * as THREE from 'three';
import { GRUESO, TROZOS, PANEL, dentro } from './hoja.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = t => { t = lim(t); return t * t * (3 - 2 * t); }, sale = (k, dt) => 1 - Math.exp(-k * dt), giroA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k, Y = V(0, 1, 0);

/** El lápiz: seis caras, un aro, una goma mordida y la punta en el origen. El cuerpo va hacia +Z. */
export function partesDelLapiz() {
  const R = 0.0115, L = 0.3, cil = (r0, r1, a, b, n = 6, liso = false) => { const g = new THREE.CylinderGeometry(r1, r0, b - a, n, 1).translate(0, (a + b) / 2, 0).rotateX(Math.PI / 2); return liso ? g : g.toNonIndexed(); }, plano = g => { g.computeVertexNormals(); return g; };
  return [[cil(0.0004, 0.0032, 0, 0.012, 10, true), { tipo: 'liso', color: '#2b2440', rugosidad: 0.5 }], [plano(cil(0.0032, R, 0.012, 0.042, 12)), { tipo: 'liso', color: '#e9c793', rugosidad: 0.85 }], [plano(cil(R, R, 0.042, L - 0.03)), { tipo: 'liso', color: '#6b52c4', rugosidad: 0.42 }], [cil(R * 1.06, R * 1.06, L - 0.03, L - 0.012, 18, true), { tipo: 'latón', color: '#c9a25a', rugosidad: 0.35, metal: 0.9 }], [cil(R * 0.98, R * 0.9, L - 0.012, L + 0.008, 18, true), { tipo: 'liso', color: '#e58f9d', rugosidad: 0.9 }]];
}

export function crearCompania(C) {
  const { S, M, sonda, gato, cosas: { lapicero } } = C, { juego: J, hoja: H, mundo: W, lapiz } = C.piezas, G = { i: PANEL.pico, x: 2, s: 251.2, y: 0, suelta: false }, co = { G, K: null, lupa: 0, lapiz: { en: 'pico', punta: null, k: 0, fija: 0 } }, v = V(), a = V(), b = V(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), rel = new THREE.Quaternion(), r = sonda.raiz, cab = r.getObjectByName('cabeza') || r;
  let traer = 0, rueda = null, delante = 0;

  // ——— Grulla ———
  /** Dónde tiene la cabeza ahora. */
  co.cara = (z = V()) => cab.getWorldPosition(z);
  co.posa = (i, x, s) => { Object.assign(G, { i, x, s, y: 0, suelta: false }); J.punto(i, x, s, GRUESO, r.position); return co; };
  /** Hasta donde diga `fin(v)`, que puede ir cambiando. Se cumple al llegar, y ahí se queda flotando hasta que se pose. */
  co.vuela = async (fin, { v: vel = 9, alto = 2.2, mira = null } = {}) => {
    const de = r.position.clone(), z = V(), antes = de.clone(), T = Math.max(1.2, de.distanceTo(fin(z)) / vel); let t = 0, ala = 0; G.suelta = true; r.userData.choca = false; sonda.mirar(null); S.sonido.golpe({ tipo: 'tela', en: de, fuerza: 0.8, hz: 1.5, alcance: 40 });
    await C.hasta(dt => {
      t = Math.min(1, t + dt / T); const k = suave(t), p = r.position; fin(z); antes.copy(p); p.lerpVectors(de, z, k); p.y += Math.sin(Math.PI * k) * alto; const dx = p.x - antes.x, dz = p.z - antes.z, h = Math.hypot(dx, dz);
      if (h > 1e-3) r.rotation.y = giroA(r.rotation.y, t > 0.86 && mira ? Math.atan2(mira(a).x - p.x, a.z - p.z) : Math.atan2(dx, dz), sale(6, dt)); r.rotation.x += (lim(-(p.y - antes.y) / (h + 1e-3), -1, 1) * 0.45 * Math.min(1, (1 - t) * 5) - r.rotation.x) * sale(5, dt); sonda.vuela = Math.min(1, t * 9, (1 - t) * 7 + 0.12);
      if ((ala -= dt) < 0 && t < 0.97) { ala = 0.57; S.sonido.ruido({ hz: 620, a: 300, q: 0.7, dura: 0.2, ataque: 0.04, fuerza: 0.09, en: p, alcance: 46 }); } return t >= 1;
    });
  };
  co.descansa = () => { r.rotation.x = 0; sonda.vuela = 0; r.userData.choca = undefined; };

  // ——— Sputnik ———
  co.esconde = () => { gato.sigue(false); gato.visible = false; rueda = null; co.K = null; traer = 0; };
  /** Aparece al lado de quien anda, en cuanto pise firme. `lejos`: a cuántos metros por delante. */
  co.trae = (lejos = 0) => { co.K = null; traer = 3; delante = lejos; };
  function pon() {
    const A = J.aqui, c = M.capitan, l = [], sn = Math.sin(c.yaw), cs = Math.cos(c.yaw); if (!A) return false; for (const [d, h] of delante ? [[0.5, delante], [-0.8, delante], [0.9, 0.4]] : [[0.95, 0.35], [-0.95, 0.35], [0.8, -0.6], [-0.8, -0.6], [0, -1.1], [0, 1.1]]) l.push([d * cs - h * sn, -d * sn - h * cs]);
    m.multiplyMatrices(W.matrix, H.M[A.i]).invert(); for (const [x, z] of l) { a.set(c.pos.x + x, c.pos.y, c.pos.z + z); b.copy(a).applyMatrix4(m); if (!dentro(TROZOS[A.i], b.x, -b.z, 0.45)) continue; const g = S.sueloEn(a.x, a.y + 0.7, a.z, 1.8); if (g?.d === undefined) continue; gato.en({ x: a.x, y: a.y + 0.7 - g.d, z: a.z, ry: Math.atan2(c.pos.x - a.x, c.pos.z - a.z) }); gato.raiz.rotation.x = gato.raiz.rotation.z = 0; gato.sigue(true); gato.visible = true; return true; } return false;
  }
  /** Pasa a la otra cara andando por el canto, como si nada. `Q`: uno de `J.pasos`. Al acabar está debajo y ya no se le ve. */
  co.porElCanto = async Q => {
    const [x, s] = Q.en(), [hx, hs] = Q.hacia, D = 0.95, z = gato.raiz; J.punto(Q.trozo, x - hx * D, s - hs * D, GRUESO, a); await gato.ve(a.clone(), { v: 2.5 }); if (!gato.visible) return; const E = J.punto(Q.trozo, x, s, 0), o = J.rumbo(Q.trozo, hx, hs); o.y = 0; o.normalize(); const n = V(), f = V(), lado = V(), B = new THREE.Matrix4(), de = z.position.clone(); await gato.encara(E, 0.2); let d = -D; gato.sigue(false); gato.modelo.setEstado('andar');
    rueda = dt => { d += dt * 1.25; const g = Math.PI * suave((d + 0.34) / 0.68), c = Math.cos(g), i = Math.sin(g); n.copy(Y).multiplyScalar(c).addScaledVector(o, i); f.copy(o).multiplyScalar(c).addScaledVector(Y, -i); lado.crossVectors(n, f); z.position.copy(E).addScaledVector(o, -Math.abs(d)).addScaledVector(n, GRUESO); z.position.lerp(de, lim(1 - (d + D) * 5)); z.quaternion.setFromRotationMatrix(B.makeBasis(lado, n, f)); if (d < D * 0.9) return; rueda = null; gato.visible = false; };
    await C.hasta(() => !rueda);
  };
  const oye = que => { if (que === 'vuelta' || que === 'resbala') co.esconde(); else if (que === 'cara' || que === 'para' || que === 'caida' || que === 'cerrada' || que === 'abierta') co.trae(co.delante?.(que) || 0); else if (que === 'cierra') { const A = J.aqui; gato.sienta(); if (A && gato.visible) { m.multiplyMatrices(W.matrix, H.M[PANEL.pico]).invert(); a.copy(gato.raiz.position).applyMatrix4(m); co.K = { i: PANEL.pico, x: a.x, s: -a.z }; } } }; J.oyen.push(oye);

  // ——— el lápiz: en el pico, en la mano o por el aire de uno a otra ———
  lapicero.matrixAutoUpdate = true; const pp = V(), qp = new THREE.Quaternion(), pm = V(), qm = new THREE.Quaternion(), dir = V(), der = V(), arr = V(), eje = V(0, 0, 1), I = V(); let tt = 0;
  function pasoLapiz(dt) {
    const L = co.lapiz, cam = M.camara; tt += dt; L.k += ((L.en === 'mano' ? 1 : 0) - L.k) * sale(6, dt); if (Math.abs((L.en === 'mano' ? 1 : 0) - L.k) < 0.002) L.k = L.en === 'mano' ? 1 : 0; lapicero.visible = L.en !== null; if (!lapicero.visible) return;
    if (L.k < 1) { cab.updateWorldMatrix(true, false); m.copy(cab.matrixWorld); pp.set(0.13, 0.013, 0.172).applyMatrix4(m); qp.setFromRotationMatrix(m).multiply(q.setFromAxisAngle(Y, -Math.PI / 2 - 0.12)); }
    if (L.k > 0) {   // en la mano: la punta tapa justo el sitio que toca de allí abajo, como quien dibuja en un papel que tiene delante
      dir.set(0, 0, -1).applyQuaternion(cam.quaternion); der.set(1, 0, 0).applyQuaternion(cam.quaternion); arr.set(0, 1, 0).applyQuaternion(cam.quaternion); pm.copy(dir).addScaledVector(der, 0.2).addScaledVector(arr, -0.17).normalize(); const apunta = L.punta?.(b); L.fija += ((apunta && b.sub(cam.position).normalize().dot(dir) > 0.72 ? 1 : 0) - L.fija) * sale(7, dt); if (L.fija > 0.001) { if (!apunta) b.copy(pm); pm.lerp(b, L.fija).normalize(); }
      pm.multiplyScalar(0.46).add(cam.position); I.copy(dir).multiplyScalar(-0.62).addScaledVector(der, 0.62 + 0.03 * Math.sin(tt * 1.3)).addScaledVector(arr, -0.62 + 0.02 * Math.sin(tt * 1.7)).normalize(); qm.setFromUnitVectors(eje, I);
    }
    const k = suave(L.k); lapicero.position.lerpVectors(pp, pm, k); if (k > 0 && k < 1) lapicero.position.y += Math.sin(Math.PI * k) * 0.25; lapicero.quaternion.copy(qp).slerp(qm, k); lapicero.scale.setScalar(1.25 + (0.62 - 1.25) * k);
  }
  // guiñar un ojo: se ve de cerca lo de lejos
  let base = M.camara.fov, puesto = base, z = 0; function pasoLupa(dt) { const c = M.camara; if (c.fov !== puesto) base = c.fov; z += (co.lupa - z) * sale(co.lupa > z ? 2.6 : 3.4, dt); if (z < 1e-3 && !co.lupa) z = 0; const f = base * (1 - 0.56 * z); if (Math.abs(f - c.fov) > 1e-3) { c.fov = puesto = f; c.updateProjectionMatrix(); } else puesto = c.fov; M.mandos.sens = 0.0021 * (M.sens || 1) * (1 - 0.5 * z); }

  // ——— cada fotograma: después de que se mueva la hoja y antes de que ande nadie ———
  C.vigila(dt => {
    m.multiplyMatrices(W.matrix, H.M[G.i]); q.setFromRotationMatrix(m); if (!G.suelta) { if (J.ocupado) r.quaternion.copy(q).multiply(rel); r.position.copy(J.punto(G.i, G.x, G.s, GRUESO + G.y, v)); } if (!J.ocupado || G.suelta) rel.copy(q).invert().multiply(r.quaternion);
    if (co.K) gato.raiz.position.copy(J.punto(co.K.i, co.K.x, co.K.s, GRUESO, v)); else if (rueda) rueda(dt); else if (traer && !J.ocupado && !J.desliza && !J._lleva && J.aqui && --traer === 0 && !pon()) traer = 12;
  });
  M.alMover = dt => { if (!C.vive) { M.alMover = null; const c = M.camara; if (c.fov !== base) { c.fov = base; c.updateProjectionMatrix(); } const i = J.oyen.indexOf(oye); if (i >= 0) J.oyen.splice(i, 1); return; } pasoLupa(dt); pasoLapiz(dt); };
  /** Escribe un dibujo de los que no se hacen solos, en `seg` segundos. Promesa. */
  co.escribe = (d, seg) => { let k = d.k; return C.hasta(dt => { k += dt / seg; lapiz.lleva(d, Math.min(1, k), dt); return k >= 1; }); };
  return co;
}
