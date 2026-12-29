// Lo que no está sujeto en un pecio dormido: flota, se aparta al tocarlo y se posa en su sitio cuando vuelve la gravedad.
import * as THREE from 'three';
import * as K from './kit.js';
import * as C from './cosas.js';
const { lugar } = K, { sin, min, max, PI } = Math, TAU = PI * 2;

/** Lo que no está sujeto flota hasta que vuelve la gravedad; entonces cada cosa cae a su sitio, y no al suelo. */
export function sueltos(S) {
  const L = [], q = new THREE.Quaternion(), v = new THREE.Vector3(), eje = new THREE.Vector3(); let posadas = false;
  return {
    pon(id, partes, casa, aire, op = {}) {
      const en = { x: aire[0], y: aire[1], z: aire[2] }, cosa = op.ficha && S.objeto({ id, partes: C.compacta(partes), en, zona: op.zona, ...op.ficha }), g = cosa ? cosa.grupo : S.movil(C.compacta(partes), { en, zona: op.zona, id });
      const a = S.azar(id), o = { id, g, op, cosa, p: new THREE.Vector3(...aire), aire: new THREE.Vector3(...aire), vel: new THREE.Vector3(), casa: casa && lugar(...casa), cp: new THREE.Vector3(), cq: new THREE.Quaternion(), giro: new THREE.Vector3(a() - .5, a() - .5, a() - .5).normalize(), w: .05 + a() * .12, f: a() * TAU, k: 0, espera: .2 + a() * 1.6, r: op.r || .16 };
      if (o.casa) o.casa.decompose(o.cp, o.cq, v); o.aq = new THREE.Quaternion().setFromEuler(op.calma ? new THREE.Euler(.1, op.calma, -.08) : new THREE.Euler(a() * 6, a() * 6, a() * 6)); g.quaternion.copy(o.aq); L.push(o); return g;
    },
    /** yaEstaba: al volver a entrar con la nave encendida, todo está ya en su sitio. */
    posar(yaEstaba) { posadas = true; if (yaEstaba) for (const o of L) if (o.casa) { o.k = 1; o.g.position.copy(o.cp); o.g.quaternion.copy(o.cq); } },
    de: id => L.find(x => x.id === id),
    tocar(id, fuerza = .5) { const o = L.find(x => x.id === id); if (o) o.vel.addScaledVector(S.capitan.mira, fuerza), o.w = min(1.6, o.w + .5); },
    actualizar(dt, t, sentado) {
      for (const o of L) {
        if (sentado === o.id) { o.vel.multiplyScalar(Math.exp(-dt)); mueve(o, dt, t, true); continue; }
        if (o.cosa && (o.cosa.enMano || o.cosa.llevado)) { o.p.copy(o.cosa.casa?.p || o.p); continue; }
        if (posadas && o.casa) { if (o.k >= 1) continue; if ((o.espera -= dt) > 0) { mueve(o, dt, t); continue; } if (!o.de) { o.de = o.g.position.clone(); o.dq = o.g.quaternion.clone(); } o.k = min(1, o.k + dt / (1.5 + (o.op.lento || 0))); const k = K.suave(0, .82, o.k), bote = o.k > .82 ? .018 * sin((o.k - .82) / .18 * PI) : 0; o.g.position.lerpVectors(o.de, o.cp, k); o.g.position.y += bote + .12 * sin(k * PI) * (o.de.y < o.cp.y ? 1 : .2); o.g.quaternion.slerpQuaternions(o.dq, o.cq, K.suave(0, .9, o.k)); if (o.k >= 1) { o.g.position.copy(o.cp); o.g.quaternion.copy(o.cq); S.sonido.golpe({ tipo: o.op.suena || 'madera', en: o.g.position }); } continue; }
        mueve(o, dt, t);
      }
    },
  };
  function mueve(o, dt, t, encima) {
    v.copy(S.capitan.cabeza || S.capitan.pos); v.y -= .3; const d = o.p.distanceTo(v), R = o.r + .42; if (!encima && d < R && d > 1e-3) o.vel.addScaledVector(v.sub(o.p).negate().normalize(), (R - d) * 5 * dt), o.w = min(1.2, o.w + dt);
    o.vel.addScaledVector(v.copy(o.aire).sub(o.p), dt * .12); o.vel.multiplyScalar(Math.exp(-dt * .5)); if (o.vel.lengthSq() > 1.4) o.vel.setLength(1.18); o.p.addScaledVector(o.vel, dt); if (o.op.caja) o.p.clamp(o.op.caja[0], o.op.caja[1]); o.w = max(.04, o.w - dt * .05);
    o.g.position.copy(o.p); o.g.position.y += .025 * sin(t * .5 + o.f); if (o.op.calma) { o.g.rotation.set(.1 + .07 * sin(t * .21), o.op.calma + .12 * sin(t * .09), -.08 + .06 * sin(t * .17)); return; } eje.copy(o.giro); q.setFromAxisAngle(eje, o.w * dt); o.g.quaternion.premultiply(q);
  }
}
export const cajaDe = (a, b) => [new THREE.Vector3(...a), new THREE.Vector3(...b)];
