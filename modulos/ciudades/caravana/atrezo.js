// Lo que se lleva en la mano y lo que se queda en la arena: el farol de Colorín, el garabato de Vega y las rodadas.
import * as THREE from 'three';
import { V, tubo, curva, torno, aro, suave, tope } from '../comun/formas.js';
import { M } from './casas.js';
import { farolillo } from './enseres.js';
import { G } from './plano.js';

/** El rumbo de Vega: tres intentos muy serios. Puntos de −1 a 1, con y hacia arriba. */
export const GARABATO = (() => { const p = [], n = 420; for (let i = 0; i <= n; i++) { const t = i / n, a = t * Math.PI * 2, e = Math.sin(Math.PI * t) ** 0.55; p.push([-1 + 2 * t + e * (0.30 * Math.sin(a * 3 + 0.4) + 0.15 * Math.sin(a * 7 + 1.1)), e * (0.62 * Math.sin(a * 2 - 0.5) * (0.55 + 0.45 * Math.cos(a * 1.0)) + 0.30 * Math.sin(a * 5 + 0.9) + 0.13 * Math.sin(a * 11))]); } return p; })();
/** Por dónde ha pasado Errante hoy: sale por el paso del este, se entretiene en el llano y vuelve por el oeste sin enterarse. [x, z] en metros, sin partir en el borde. */
export const HUELLA = { centro: [113, 26], medio: [23, 44] };
export const caminoDe = () => {
  const [cx, cz] = HUELLA.centro, [mx, mz] = HUELLA.medio, gar = GARABATO.map(([x, y]) => [cx + y * mx, cz + x * mz]), ini = gar[0], fin = gar[gar.length - 1], q = (l) => new THREE.CatmullRomCurve3(l.map(([x, z]) => V(x, 0, z)), false, 'centripetal').getSpacedPoints(Math.ceil(l.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0) / 0.5)).map((p) => [p.x, p.z]);
  const sale = q([[5.2, 3.4], [9.5, 2.2], [15.5, 5.6], [25, 9.5], [38, 11.5], [52, 17.5], [63, 20.6], [71, 21.5], [80, 12], [88, -4], [ini[0] - 4, ini[1] - 7], ini]), nudo = q(gar), vuelve = q([fin, [fin[0] + 3, fin[1] + 9], [128, 82], [140, 72], [150, 55], [168, 40], [190, 30], [208, 21], [221, 17.5], [232, 14.5], [246, 9.0], [259, 5.5], [268, 3.2], [276.5, 3.4]]); return { sale, nudo, vuelve, todo: [...sale, ...nudo.slice(1), ...vuelve.slice(1)] };
};
/** Una rodada: dos surcos a 53 centímetros. `paso(x, z, fuerza, ry)` se llama cuantas veces haga falta, con el centro del eje y hacia dónde mira (0 = +Z; si no se dice, hacia donde avanza). Cada rueda pone lo suyo cada 34 cm de los que rueda ella, y en las curvas, curvo. */
export const crearRodada = (arena, { ancho = 0.265, cada = 0.34 } = {}) => {
  const R = [-1, 1].map((l) => ({ l, x: null, z: 0, px: 0, pz: 0, h: 0, s: 0 })), vuelta = (a) => Math.atan2(Math.sin(a), Math.cos(a)); let ax = null, az = 0, ah = null;
  const uno = (x, z, h, fuerza) => {
    const c = Math.cos(h) * ancho, s = Math.sin(h) * ancho; for (const r of R) {
      const X = x + c * r.l, Z = z - s * r.l; if (r.x === null) { r.x = r.px = X; r.z = r.pz = Z; r.h = h; r.s = 0; continue; } r.s += Math.hypot(X - r.px, Z - r.pz); r.px = X; r.pz = Z; if (r.s < cada) continue;
      const dx = X - r.x, dz = Z - r.z, d = Math.hypot(dx, dz), k = tope(-vuelta(h - r.h) / r.s, -4.4, 4.4), n = Math.min(4, Math.round(Math.abs(k) / 1.1)), yaw = Math.atan2(-dx, -dz), f = k * r.s * r.s / 8; if (d > 0.10) arena.pisada((X + r.x) / 2 - Math.cos(yaw) * f, (Z + r.z) / 2 + Math.sin(yaw) * f, yaw, n ? 6 + n * 2 + (k > 0 ? 0 : 1) : 7, fuerza); r.x = X; r.z = Z; r.h = h; r.s = 0;
    }
  };
  return { corta() { ax = ah = null; for (const r of R) r.x = null; }, paso(x, z, fuerza = 0.8, ry = null) {
    if (ax === null) { ax = x; az = z; ah = ry; if (ry !== null) uno(x, z, ry, fuerza); return; } const dx = x - ax, dz = z - az, d = Math.hypot(dx, dz); if (d > 6) { ax = x; az = z; ah = ry; for (const r of R) r.x = null; return; } if (ry === null && d < 0.03) return;
    const h = ry ?? Math.atan2(dx, dz), h0 = ah ?? h, g = vuelta(h - h0), n = Math.max(1, Math.ceil(Math.max(d / 0.09, Math.abs(g) / 0.25))); for (let i = 1; i <= n; i++) uno(ax + dx * i / n, az + dz * i / n, h0 + g * i / n, fuerza); ax = x; az = z; ah = h;
  } };
};

/** El farol que se lleva en la mano: cuelga de su vara, se balancea al andar y alumbra de verdad. */
export function crearFarol(S) {
  const vara = [[tubo([V(0.10, -0.42, 0.30), V(0.05, -0.16, 0.08), V(0, 0.10, -0.16), V(-0.02, 0.21, -0.30), V(-0.03, 0.225, -0.37)], (k) => 0.015 - 0.005 * k, 7), M.clara], [aro(0.017, 0.004, 14, 5), M.laton, { x: 0.052, y: -0.17, z: 0.09, rx: 1.1 }]], cuelga = [[tubo([V(0, 0, 0), V(0, -0.075, 0)], 0.0035, 4), M.soga], ...farolillo(0.070, 0.150, { tipo: 'papel', color: '#ff9f45', rugosidad: 0.9, brillo: 0.50 }, 28).map(([g, m, d]) => [g, m, { ...d, y: (d.y || 0) - 0.075 }]), ...[2, 4, 6].map((i) => [aro(0.070 * 0.965 * (0.42 + 0.58 * Math.sin(Math.PI * (0.08 + 0.84 * i / 8)) ** 0.7) + 0.0006, 0.0016, 28, 4), M.oscura, { y: -0.075 - 0.150 + 0.150 * i / 8 }])];
  const a = S.movil(vara, null, { choca: false, zona: '', sombra: false, id: 'vara del farol' }), b = S.movil(cuelga, null, { choca: false, zona: '', sombra: false, id: 'farol de mano' }), luz = S.luzViva({ x: 0, y: -50, z: 0, color: '#ffae62', fuerza: 0, alcance: 10 }), cam = S.camara, p = V(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), ant = V(), vel = V(), pe = { x: 0, z: 0, vx: 0, vz: 0 }; a.visible = b.visible = false; let k = 0, meta = 0, clavado = null, t = 0;
  const pone = () => { if (clavado) return; e.setFromQuaternion(cam.quaternion, 'YXZ'); const yaw = e.y, pit = e.x * 0.55; q.setFromEuler(e.set(pit, yaw, 0, 'YXZ')); const an = Math.min(1, cam.aspect / 1.5); p.set(0.36 * an + 0.012 * Math.sin(t * 5.2) * vel.y, -0.31 - 0.75 * (1 - k) + 0.010 * Math.sin(t * 10.4) * vel.y, -0.40).applyQuaternion(q).add(cam.position); a.position.copy(p); a.quaternion.copy(q); p.set(-0.03, 0.225, -0.37).applyQuaternion(q).add(a.position); b.position.copy(p); b.quaternion.setFromEuler(e.set(pe.x, yaw, pe.z, 'YXZ')); };
  for (const o of [a, b]) { const f = o.updateWorldMatrix; o.updateWorldMatrix = function (x, y) { pone(); return f.call(this, x, y); }; }
  return { luz, vara: a, farol: b, /** Cuánto alumbra, de 0 a 1. */ brio: 1, get enMano() { return meta > 0 && !clavado; }, get k() { return k; },
    saca(ya = false) { meta = 1; if (ya) k = 1; else if (clavado) k = 0; clavado = null; a.visible = b.visible = true; }, guarda(ya = false) { meta = 0; if (ya) { k = 0; a.visible = b.visible = false; } },
    /** Clavado en la arena, junto a algo. */
    clava(x, y, z, ry = 0) { clavado = { x, y, z }; k = meta = 1; a.visible = b.visible = true; a.position.set(x, y + 0.62, z); a.quaternion.setFromEuler(e.set(0.62, ry, 0, 'YXZ')); p.set(-0.03, 0.225, -0.37).applyQuaternion(a.quaternion).add(a.position); b.position.copy(p); b.quaternion.setFromEuler(e.set(0, ry, 0, 'YXZ')); },
    actualizar(dt) { t += dt; k += (meta - k) * Math.min(1, dt * 5); if (!meta && k < 0.02) { a.visible = b.visible = false; } const c = S.capitan, h = Math.hypot(c.vel.x, c.vel.z); vel.y += (tope(h / 5.4) - vel.y) * Math.min(1, dt * 5); const sn = Math.sin(c.mira ? Math.atan2(-c.mira.x, -c.mira.z) : 0), cs = Math.cos(c.mira ? Math.atan2(-c.mira.x, -c.mira.z) : 0), ax = (c.vel.x - ant.x) / Math.max(dt, 1e-3), az = (c.vel.z - ant.z) / Math.max(dt, 1e-3); ant.copy(c.vel); const lx = ax * cs - az * sn, lz = ax * sn + az * cs, G2 = 34; pe.vx += (-G2 * pe.x - 2.6 * pe.vx - tope(lz, -14, 14) * 1.5 + 1.6 * vel.y * Math.sin(t * 10.4)) * dt; pe.vz += (-G2 * pe.z - 2.6 * pe.vz + tope(lx, -14, 14) * 1.5 + 2.0 * vel.y * Math.sin(t * 5.2)) * dt; pe.x = tope(pe.x + pe.vx * dt, -0.7, 0.7); pe.z = tope(pe.z + pe.vz * dt, -0.7, 0.7); luz.x = b.position.x; luz.y = b.position.y - 0.10; luz.z = b.position.z; if (!clavado) { luz.x += (cam.position.x - luz.x) * -0.35; luz.z += (cam.position.z - luz.z) * -0.35; luz.y += 0.12; } luz.fuerza = b.visible ? k * this.brio * ((clavado ? 2.3 : 3.4) + 0.16 * Math.sin(t * 9.1) + 0.10 * Math.sin(t * 23)) : 0; b.brillo = this.brio; } };
}
