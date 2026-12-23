// STUB de traje.js (misma API) para probar tareas y HUD sin el traje real.
// Cámara libre: WASD + arrastre con el ratón. Desde las pruebas: eva.input.useHeld = true, eva.teleport(pos, mirarA)...
import * as THREE from 'three';
export function createEVA({ scene, camera, dom, container, hull, opts = {} }) {
  if (!camera.parent) scene.add(camera);
  const max = opts.tether?.max ?? 90, anchor = (opts.tether?.anchor || hull.anchors.hatch.tetherPoint).clone();
  const state = { position: camera.position.clone(), velocity: new THREE.Vector3(), quaternion: camera.quaternion.clone(), speed: 0,
    oxygen: 1, oxygenTime: opts.oxygen ?? 1200, fuel: 1, thrust: new THREE.Vector3(), tether: { length: 0, max, tension: 0, anchor, points: [] },
    grab: null, view: 'casco', lamp: false, assist: true, bump: 0, braking: false, reeling: false, distHatch: 0, inside: true };
  const input = { useHeld: false, usePressed: false, locked: false, touch: false };
  const aim = { origin: new THREE.Vector3(), direction: new THREE.Vector3(0, 0, -1) };
  const keys = {}, ev = {};
  let enabled = true, pendingPress = false;
  const kd = e => { keys[e.code] = true; if (e.code === 'KeyE' && !e.repeat) pendingPress = true; };
  const ku = e => { keys[e.code] = false; };
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  let yaw = 0, pitch = 0;
  const mm = e => { if (e.buttons & 1) { yaw -= e.movementX * 0.004; pitch = Math.max(-1.5, Math.min(1.5, pitch - e.movementY * 0.004)); } };
  dom?.addEventListener('mousemove', mm);
  const toolTip = new THREE.Object3D(); toolTip.position.set(0.22, -0.2, -0.65); camera.add(toolTip);
  const welder = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.3, 10), new THREE.MeshStandardMaterial({ color: 0x8a86a0, metalness: 0.7, roughness: 0.3 }));
  welder.rotation.x = Math.PI / 2; welder.position.set(0.22, -0.2, -0.5); welder.visible = false; camera.add(welder);
  const carryAt = new THREE.Object3D(); carryAt.position.set(-0.3, -0.28, -0.75); camera.add(carryAt);
  let carried = null;
  const eva = {
    state, input, aim, toolTip,
    get enabled() { return enabled; },
    setEnabled(b) { enabled = b; },
    setTool(n) { welder.visible = n === 'soldador'; },
    carry(obj) { if (carried) carryAt.remove(carried); carried = obj; if (obj) { carryAt.add(obj); obj.position.set(0, 0, 0); obj.quaternion.identity(); } },
    teleport(p, look) { state.position.copy(p); camera.position.copy(p); if (look) { camera.lookAt(look); const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); yaw = e.y; pitch = e.x; } state.velocity.set(0, 0, 0); },
    setTetherAnchor(v) { anchor.copy(v); },
    refill() { state.oxygen = 1; state.fuel = 1; },
    on(n, f) { (ev[n] ||= []).push(f); return () => ev[n].splice(ev[n].indexOf(f), 1); },
    emit(n, d) { (ev[n] || []).forEach(f => f(d)); },
    update(dt) {
      input.usePressed = pendingPress; pendingPress = false; if (keys.KeyE) input.useHeld = true; else if (!eva._forceUse) input.useHeld = false;
      if (eva._forceUse) input.useHeld = true;
      camera.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
      if (enabled) {
        const f = new THREE.Vector3((keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), (keys.Space ? 1 : 0) - (keys.ShiftLeft ? 1 : 0), (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0)).applyQuaternion(camera.quaternion);
        state.position.addScaledVector(f, dt * 3);
      }
      camera.position.copy(state.position); state.quaternion.copy(camera.quaternion);
      camera.updateMatrixWorld();
      aim.origin.copy(camera.position); aim.direction.set(0, 0, -1).applyQuaternion(camera.quaternion);
      state.tether.length = Math.min(max, state.position.distanceTo(anchor)); state.tether.tension = state.tether.length / max;
      state.tether.points = [anchor.clone(), state.position.clone()];
      state.distHatch = state.position.distanceTo(hull.anchors.hatch.center);
      state.oxygenTime = Math.max(0, state.oxygenTime - dt); state.oxygen = state.oxygenTime / (opts.oxygen ?? 1200);
    },
    dispose() { removeEventListener('keydown', kd); removeEventListener('keyup', ku); dom?.removeEventListener('mousemove', mm); camera.remove(toolTip, welder, carryAt); },
  };
  return eva;
}
