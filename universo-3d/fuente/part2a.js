
// ============================================================ warp path planning (pure, testable)
const _UP = new THREE.Vector3(0, 1, 0);
// rotate unit vector a toward unit vector b by at most maxAng radians
function rotateToward(a, b, maxAng) {
  const ang = Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1));
  if (ang < 1e-5) return a.clone();
  let axis = new THREE.Vector3().crossVectors(a, b);
  if (axis.lengthSq() < 1e-10) { axis = new THREE.Vector3().crossVectors(a, Math.abs(a.y) < 0.9 ? _UP : new THREE.Vector3(1, 0, 0)); }
  return a.clone().applyAxisAngle(axis.normalize(), Math.min(ang, maxAng));
}
/**
 * Warp route from S (current camera) to A (arrival point of `to`), as an arc-length parametrised curve.
 * It first pulls away from `from` (sweeping around it if the destination lies behind it), cruises,
 * then swings around `to` so it never crosses a world, its rings or its disk.
 * to = { pos, viewDistance, viewDir }, from = { pos, viewDistance } | null. Returns THREE.CatmullRomCurve3.
 */
export function planWarpPath(S, A, to, from) {
  const pts = [S.clone()];
  if (from) {
    const s = S.clone().sub(from.pos), dS = s.length(), sh = s.clone().normalize();
    const g = A.clone().sub(from.pos).normalize();
    const e = rotateToward(sh, g, Math.PI / 2);
    pts.push(from.pos.clone().addScaledVector(e, Math.max(dS * 1.3, from.viewDistance * 1.25)));
  }
  const h = (from ? pts[1] : S).clone().sub(to.pos).normalize();
  const gdir = rotateToward(to.viewDir.clone().normalize(), h, Math.PI / 2);
  const G = to.pos.clone().addScaledVector(gdir, to.viewDistance * 1.7);
  const E = pts[pts.length - 1];
  const L = E.distanceTo(G);
  if (L > to.viewDistance * 2) {
    const dir = G.clone().sub(E).normalize();
    const side = new THREE.Vector3().crossVectors(dir, _UP); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize();
    pts.push(E.clone().lerp(G, 0.5).addScaledVector(side, L * 0.06).addScaledVector(_UP, L * 0.035));
  }
  pts.push(G, A.clone());
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  curve.arcLengthDivisions = 600;
  return curve;
}

