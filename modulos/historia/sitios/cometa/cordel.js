// cordel.js · Algo atado al capitán con un cordel: flota detrás, lo adelanta en las caídas y se posa si le dan tiempo. Sirve para un gato y para una sonda.
//   const c = crearCordel(S, { andares, largo, alto, nudo })     dentro de `preparar`
//   c.percha.add(gato.raiz)      quien va atado cuelga de la percha: su origen es el centro del cuerpo y +Y, su arriba
//   c.atado = false              se queda donde esté y el cordel no se ve; la percha es de quien quiera moverla
//   `hueco`: lo que se aparta del capitán, para no acabar debajo de sus botas
//   c.ancla = V3 | null          el otro cabo, clavado en un punto en vez de en la cintura del capitán
import * as THREE from 'three';
import { G } from './forma.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y0 = V3(0, 1, 0);
export function crearCordel(S, { andares: A, largo = 2.4, alto = 0.24, nudo = [0, 0, 0], nodos = 14, grueso = 0.0045, color = '#c8b189', cintura = [-0.19, 0.98, 0.12], bote = 0.3, atado = true, gira = 1.5, lado = 0.9, detras = 0.7, hueco = 0.75 }) {
  const N = nodos, P = Array.from({ length: N }, () => V3()), O = Array.from({ length: N }, () => V3()), raiz = new THREE.Object3D(), H = [], geo = new THREE.CylinderGeometry(grueso, grueso, 1, 6, 1, true).translate(0, 0.5, 0), mat = { tipo: 'liso', color, rugosidad: 0.95 };
  for (let i = 0; i < N - 1; i++) { const h = new THREE.Object3D(); h.userData.partes = [[geo, mat, null]]; if (!i || i === N - 2) h.userData.partes = [[geo, mat, null]]; raiz.add(h); H.push(h); } const lazo = new THREE.Object3D(); lazo.userData.partes = [[new THREE.TorusKnotGeometry(grueso * 2.1, grueso * 0.9, 26, 5, 2, 3), mat, null]]; raiz.add(lazo);
  const figura = S.figura(raiz, { radio: largo, ojo: 0 }), percha = new THREE.Object3D(), C = { percha, figura, atado, ancla: null, largo, alto, p: percha.position, v: V3(), suelo: false, tira: 0, posado: 0, calma: 0, mira: null }, up = V3(0, 1, 0), a = V3(), b = V3(), c = V3(), d = V3(), f = V3(), r = V3(), n = V3(...nudo), antes = V3(), q = new THREE.Quaternion(), qw = new THREE.Quaternion(), m = new THREE.Matrix4(), eu = new THREE.Euler(), cap = S.capitan; let t = Math.random() * 9, listo = false, par = 0, tenso = 0;
  const cabo = s => { if (C.ancla) return s.copy(C.ancla); f.copy(cap.mira).addScaledVector(A.up, -cap.mira.dot(A.up)); if (f.lengthSq() < 1e-3) f.set(1, 0, 0); f.normalize(); r.crossVectors(f, A.up); return s.copy(cap.pos).addScaledVector(A.up, cintura[1]).addScaledVector(r, cintura[0]).addScaledVector(f, -cintura[2]); };
  /** Lo deja a su lado, sin tirones: metros a la izquierda y hacia atrás. */
  C.junto = (iz = lado, atras = detras) => { cabo(a); A.verticalEn(cap.pos, up); C.p.copy(cap.pos).addScaledVector(r, -iz).addScaledVector(f, -atras).addScaledVector(up, 1); A.posa(C.p, C.alto); C.v.set(0, 0, 0); percha.quaternion.setFromUnitVectors(Y0, up); estira(); listo = true; };
  const estira = () => { cabo(a); b.copy(n).applyQuaternion(percha.quaternion).add(C.p); for (let i = 0; i < N; i++) { P[i].lerpVectors(a, b, i / (N - 1)); P[i].addScaledVector(A.up, -Math.sin(i / (N - 1) * Math.PI) * 0.25); O[i].copy(P[i]); } };
  C.estira = estira; C.paso = dt => {
    figura.visible = C.atado; if (!C.atado) { listo = false; return; } if (dt <= 0) return; if (!listo) { if (C.ancla || C.pegado) { estira(); listo = true; } else C.junto(); } cabo(a); if (a.distanceTo(P[0]) > 6 + C.largo) { if (C.ancla) estira(); else C.junto(); cabo(a); }
    t += dt; const s = Math.max(1, Math.ceil(dt / 0.0125)), h = dt / s, l0 = C.largo / (N - 1), ini = d.copy(P[0]).clone(); tenso = Math.max(0, tenso - dt);
    for (let k = 1; k <= s; k++) {
      A.verticalEn(C.p, up); antes.copy(C.p); if (!C.quieta) { C.v.addScaledVector(up, -G * h).multiplyScalar(Math.exp(-h * (C.suelo ? 2.6 : 0.10))); C.p.addScaledVector(C.v, h); } b.copy(n).applyQuaternion(percha.quaternion); const am = Math.exp(-h * 1.1);
      for (let i = 1; i < N; i++) { c.subVectors(P[i], O[i]).multiplyScalar(am); O[i].copy(P[i]); P[i].add(c).addScaledVector(up, -G * h * h); } P[0].lerpVectors(ini, a, k / s); let tir = 0;
      for (let v = 0; v < 9; v++) { for (let i = 0; i < N - 1; i++) { const A1 = P[i], B1 = P[i + 1]; c.subVectors(B1, A1); const L = c.length(); if (L <= l0) continue; c.multiplyScalar((L - l0) / L); if (i) { A1.addScaledVector(c, 0.5); B1.addScaledVector(c, -0.5); } else B1.sub(c); } c.copy(P[N - 1]).sub(C.p).sub(b); if (!C.quieta) { C.p.addScaledVector(c, 0.09); tir += c.length() * 0.09; } P[N - 1].copy(C.p).add(b); }
      if (!C.quieta) { C.v.subVectors(C.p, antes).divideScalar(h).clampLength(0, 9); const e = A.altura(C.p, true); C.suelo = e < C.alto + 0.02; if (e < C.alto) { C.p.addScaledVector(up, C.alto - e); const w = C.v.dot(up); if (w < 0) C.v.addScaledVector(up, -w); } c.subVectors(C.p, cap.pos); const al = c.dot(up); if (al > -0.5 && al < 1.9) { c.addScaledVector(up, -al); const l = c.length(); if (l < hueco) { if (l < 0.02) c.copy(r); c.normalize(); C.p.addScaledVector(c, (hueco - l) * (1 - Math.exp(-h * 9))); } } if (tir > 0.002 * h / 0.0125) { if (C.suelo && tenso <= 0) { C.v.addScaledVector(up, bote); C.suelo = false; } tenso = 0.8; } }
      for (let i = 1 + (par = 1 - par); i < N - 1; i += 2) { const e = A.altura(P[i], false); if (e < 0.012) P[i].addScaledVector(up, 0.012 - e); }
    } C.tira = tenso; C.calma = C.suelo && C.v.lengthSq() < 0.01 ? C.calma + dt : 0; C.posado += ((C.suelo ? 1 : 0) - C.posado) * (1 - Math.exp(-dt * 2.4));
    if (!C.quieta) { // cómo va puesto: de pie si pisa; en el aire, dando vueltas despacio hacia donde le tiran
      const k = 1 - C.posado; c.copy(C.mira || cap.cabeza || cap.pos).sub(C.p); if (!C.mira && k > 0.5 && C.v.lengthSq() > 1) c.copy(C.v); c.addScaledVector(up, -c.dot(up)); if (c.lengthSq() > 0.02) { c.normalize(); r.crossVectors(up, c); m.makeBasis(r, up, c); q.setFromRotationMatrix(m); qw.setFromEuler(eu.set(Math.sin(t * 0.63) * 0.42 * k, Math.sin(t * 0.21) * 0.5 * k, Math.sin(t * 0.47 + 1) * 0.46 * k)); q.multiply(qw); percha.quaternion.slerp(q, 1 - Math.exp(-dt * (k > 0.5 ? gira : 5))); } }
    raiz.position.copy(P[N >> 1]); for (let i = 0; i < N - 1; i++) { c.subVectors(P[i + 1], P[i]); const L = c.length(); H[i].position.subVectors(P[i], raiz.position); H[i].scale.set(1, Math.max(L, 1e-4), 1); if (L > 1e-5) H[i].quaternion.setFromUnitVectors(Y0, c.divideScalar(L)); } lazo.position.subVectors(P[N - 1], raiz.position); figura.radio = C.largo;
  }; const quita = S.cada(dt => C.paso(dt)); C.quita = () => { quita(); figura.visible = false; }; C.nodos = P; return C;
}
