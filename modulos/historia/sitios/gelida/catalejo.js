// catalejo.js · El catalejo del mirador: se sienta uno a él, el campo se cierra hasta tres grados y medio, y la cabeza se mueve veinte veces más despacio.
import * as THREE from 'three';

const TUBO_V = 'varying vec2 vP; uniform float uAsp; void main(){ vP = vec2(position.x*uAsp, position.y); gl_Position = vec4(position.xy, 0., 1.); }';
const TUBO_F = /* glsl */`varying vec2 vP; uniform float uK, uTiempo; void main(){ float r = length(vP - vec2(sin(uTiempo*.7)*.012, cos(uTiempo*.53)*.012)*uK), R = mix(3.2, .90, uK), a = smoothstep(R - .012, R + .012, r), s = smoothstep(R*.55, R, r)*.62*uK; gl_FragColor = vec4(vec3(.0009, .0007, .0012)*a, max(a, s)); }`;

/** `ojo`: dónde se pone el ojo. `a`: a qué mira de primeras. */
export function crearCatalejo(S, { ojo, boca = ojo, a, campo = 3.6, texto = 'Mirar por el catalejo' }) {
  const cam = S.camara, u = value => ({ value }), un = { uK: u(0), uAsp: u(1), uTiempo: S.uniformes.uTiempo }, q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: TUBO_V, fragmentShader: TUBO_F, uniforms: un, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); q.frustumCulled = false; q.renderOrder = 60; q.visible = false; S.propio(q);
  const T = { k: 0, quiere: 0, campo, mirando: false, a: new THREE.Vector3().copy(a) }; let fov = 0; const base = new THREE.Quaternion(), dev = new THREE.Quaternion(), uno = new THREE.Quaternion(), inv = new THREE.Quaternion(), M = new THREE.Matrix4(), ARR = new THREE.Vector3(0, 1, 0);
  const uso = S.asiento({ id: 'catalejo', en: { x: ojo.x, y: ojo.y - 0.78, z: ojo.z }, mira: T.a, texto, radio: 1.7, alSentarse() { T.quiere = 1; T.mirando = true; S.sonido.golpe({ tipo: 'metal', en: ojo, fuerza: 0.3 }); S.emitir('catalejo', { mirando: true }); }, alLevantarse() { T.quiere = 0; T.mirando = false; S.emitir('catalejo', { mirando: false }); } }); uso.en = new THREE.Vector3().copy(boca); uso.tol = 0.5;
  uso.asiento.gira = r => { const e = T.k * T.k * (3 - 2 * T.k); base.setFromRotationMatrix(M.lookAt(ojo, T.a, ARR)); inv.copy(base).invert(); dev.copy(inv).multiply(cam.quaternion); uno.identity().slerp(dev, 1 - 0.945 * e); inv.copy(cam.quaternion).invert(); return r.copy(base).multiply(uno).multiply(inv); };
  T.paso = dt => { if (!T.quiere && T.k <= 0) { if (fov) { cam.fov = fov; cam.updateProjectionMatrix(); fov = 0; q.visible = false; } return; } if (!fov) fov = cam.fov; T.k = Math.min(1, Math.max(0, T.k + (T.quiere ? dt / 0.9 : -dt / 0.45))); const e = T.k * T.k * (3 - 2 * T.k); cam.fov = fov * Math.pow(T.campo / fov, e); cam.updateProjectionMatrix(); un.uK.value = e; un.uAsp.value = cam.aspect; q.visible = T.k > 0.001; };
  return T;
}
