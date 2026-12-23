// STUB de casco.js (misma API, geometría simple) para que traje, tareas y HUD trabajen en paralelo.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
function sdBox(p, c, h, r = 0) { // caja redondeada centrada en c con semiejes h
  const qx = Math.abs(p.x - c.x) - h.x + r, qy = Math.abs(p.y - c.y) - h.y + r, qz = Math.abs(p.z - c.z) - h.z + r;
  const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
  return Math.hypot(ox, oy, oz) + Math.min(Math.max(qx, qy, qz), 0) - r;
}

export function buildHatchDoor(hatch, opts = {}) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(hatch.width, hatch.height, 0.12), new THREE.MeshStandardMaterial({ color: 0xcfc8dc, metalness: 0.4, roughness: 0.5 }));
  m.position.set(hatch.x, hatch.height / 2, hatch.z + 1.35); g.add(m);
  return { object: g, setOpen(t) { m.position.x = hatch.x - t * (hatch.width + 0.1); }, dispose() { m.geometry.dispose(); m.material.dispose(); } };
}

export function buildHull(layout, opts = {}) {
  const L = layout.ship.width, W = layout.ship.depth, H = layout.ship.height ?? 3;
  const object = new THREE.Group(); object.name = 'CascoStub';
  const mat = new THREE.MeshStandardMaterial({ color: 0xe9e6ef, metalness: 0.25, roughness: 0.45 });
  const hullC = V(L / 2, 1.5, W / 2), hullH = V(L / 2 + 0.6, 3.0, W / 2);
  const body = new THREE.Mesh(new RoundedBoxGeometry(hullH.x * 2, hullH.y * 2, hullH.z * 2, 4, 1.2), mat);
  body.position.copy(hullC); body.castShadow = body.receiveShadow = true; object.add(body);
  const engC = V(-4, 1.5, W / 2), engH = V(4, 2.4, 8.5);
  const eng = new THREE.Mesh(new RoundedBoxGeometry(engH.x * 2, engH.y * 2, engH.z * 2, 3, 0.8), new THREE.MeshStandardMaterial({ color: 0x2e2c38, metalness: 0.6, roughness: 0.4 }));
  eng.position.copy(engC); eng.castShadow = eng.receiveShadow = true; object.add(eng);
  const hz = (layout.hatches || [])[0] || { room: 'esclusa', x: 48, z: 22.5, facing: '+z', width: 2, height: 2.3 };
  const room = (layout.rooms || []).find(r => r.id === (hz.room || 'esclusa')) || { x: 43.5, z: 15, width: 9, depth: 7.5 };
  const roomC = V(room.x + room.width / 2, H / 2, room.z + room.depth / 2), roomH = V(room.width / 2, H / 2, room.depth / 2);
  const tunC = V(hz.x, hz.height / 2, (hz.z + W) / 2 + 0.3), tunH = V(hz.width / 2, hz.height / 2, (W - hz.z) / 2 + 0.6);
  // hueco visible de la compuerta (oscuro) y franja
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(hz.width, hz.height), new THREE.MeshBasicMaterial({ color: 0x120c22 }));
  hole.position.set(hz.x, hz.height / 2, W + 0.01); object.add(hole);
  const door = buildHatchDoor(hz); object.add(door.object);
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(L - 4, 0.25), new THREE.MeshStandardMaterial({ color: 0x7a4fd0, emissive: 0x6a3cff, emissiveIntensity: 0.6 }));
  stripe.position.set(L / 2, -0.4, W + 0.02); object.add(stripe);

  const yTop = hullC.y + hullH.y; // 4.5
  const rails = [
    { id: 'flanco-estribor', points: [V(36, 2.75, W + 0.12), V(60, 2.75, W + 0.12)] },
    { id: 'subida-esclusa', points: [V(50.4, 0.4, W + 0.12), V(50.4, 2.75, W + 0.12), V(50.4, yTop - 0.5, W + 0.12), V(50.4, yTop + 0.12, W - 1.0)] },
    { id: 'lomo', points: [V(2, yTop + 0.12, W / 2 + 1.2), V(L - 2, yTop + 0.12, W / 2 + 1.2)] },
    { id: 'lomo-estribor', points: [V(50.4, yTop + 0.12, W - 1.0), V(50.4, yTop + 0.12, W / 2 + 1.2)] },
  ];
  const railMat = new THREE.MeshStandardMaterial({ color: 0xffc27a, metalness: 0.3, roughness: 0.4 });
  for (const r of rails) for (let i = 0; i < r.points.length - 1; i++) {
    const a = r.points[i], b = r.points[i + 1], len = a.distanceTo(b);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, len, 8), railMat);
    c.position.copy(a).add(b).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); object.add(c);
  }
  const anchors = {
    hatch: { center: V(hz.x, hz.height / 2, W), outward: V(0, 0, 1), up: V(0, 1, 0), width: hz.width, height: hz.height,
      tetherPoint: V(hz.x + hz.width / 2 + 0.35, hz.height - 0.2, W + 0.15), inside: V(hz.x, 1.3, hz.z - 1.5) },
    locker: { position: V(hz.x + 3.2, 1.2, W + 0.05), normal: V(0, 0, 1) },
    sensor: { position: V(L - 9.5, yTop + 1.4, W / 2), normal: V(1, 0, 0), up: V(0, 1, 0) },
    welds: [
      { id: 'soldadura-1', position: V(hz.x - 4.5, 1.6, W), normal: V(0, 0, 1), tangent: V(1, 0, 0), length: 1.2, zona: 'Flanco de estribor, junto a la esclusa' },
      { id: 'soldadura-2', position: V(L * 0.42, yTop, W / 2 + 3), normal: V(0, 1, 0), tangent: V(1, 0, 0), length: 1.4, zona: 'Lomo dorsal, sobre la sala de proyección' },
      { id: 'soldadura-3', position: V(L - 6, yTop, W / 2 - 3), normal: V(0, 1, 0), tangent: V(0, 0, 1), length: 1.0, zona: 'Lomo dorsal, sobre el puente' },
    ],
    vistas: [],
  };
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.6, 10), mat); mast.position.set(anchors.sensor.position.x - 0.3, yTop + 0.8, W / 2); object.add(mast);
  let hatchT = 0;
  const free = p => Math.min(sdBox(p, roomC, roomH), hatchT > 0.95 ? sdBox(p, tunC, tunH) : 1e9);
  const sdf = p => Math.max(Math.min(sdBox(p, hullC, hullH, 1.2), sdBox(p, engC, engH, 0.8)), -free(p));
  const e = 0.01, t1 = V(), t2 = V();
  const normal = (p, out = V()) => {
    const d = (dx, dy, dz) => sdf(t1.set(p.x + dx, p.y + dy, p.z + dz)) - sdf(t2.set(p.x - dx, p.y - dy, p.z - dz));
    return out.set(d(e, 0, 0), d(0, e, 0), d(0, 0, e)).normalize();
  };
  return {
    object, bounds: new THREE.Box3().setFromObject(object), dims: { L, W, H }, sdf, normal, rails, anchors,
    setHatch(t) { hatchT = t; door.setOpen(t); },
    update() {},
    dispose() { object.parent?.remove(object); object.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); },
  };
}
