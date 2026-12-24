// traje.js · Traje de paseo espacial: entrada, vuelo en gravedad cero con inercia, asideros, cable de seguridad, cámara y astronauta.
// createEVA({ scene, camera, dom, container, hull, opts }) → eva (ver CONTRATO.md §4)
import * as THREE from 'three';
import { Taller, materialChapa, MAT } from './casco.js';
import { guante } from './guante.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const suave = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const amort = (tau, dt) => 1 - Math.exp(-dt / tau);
const Y = V(0, 1, 0);

// ---------- ajustes de vuelo ----------
const F = {
  acel: 1.15, vMax: 5.5, freno: 1.9, minutosPropulsor: 3.2, // m/s², m/s, m/s², min a plena potencia
  amortSin: 3.0, amortLat: 1.6,                             // asistencia: frena la deriva sin entrada y la lateral
  radio: 0.42, rebote: 0.18, roce: 0.12,
  alcance: 1.35, brazo: 0.47, baja: 0.13, paso: 1.15, empuje: 1.6,      // asideros
  recoger: 1.7, ojo: V(0, 0.3, -0.05),
};
const NC = 56; // nudos del cable

export function createEVA({ scene, camera, dom, container, hull, opts = {} }) {
  const calidad = opts.calidad || 'alta', baja = calidad === 'baja';
  if (!camera.parent) scene.add(camera);
  const A = hull.anchors, maxCable = opts.tether?.max ?? 90, oxiTotal = opts.oxygen ?? 1200, sens = opts.sensibilidad ?? 0.0022, invY = opts.invertY ? -1 : 1;
  const state = {
    position: camera.getWorldPosition(V()), velocity: V(), quaternion: camera.quaternion.clone(), speed: 0,
    oxygen: 1, oxygenTime: oxiTotal, fuel: 1, thrust: V(),
    tether: { length: 0, max: maxCable, tension: 0, anchor: (opts.tether?.anchor || A.hatch.tetherPoint).clone(), points: [], attached: false },
    grab: null, view: 'casco', lamp: false, assist: true, bump: 0, braking: false, reeling: false, distHatch: 0, inside: true, suitPressure: 29.6,
  };
  const input = { useHeld: false, usePressed: false, locked: false, touch: false, move: V() };
  const aim = { origin: V(), direction: V(0, 0, -1) };
  const ev = {}, emit = (n, d) => { const l = ev[n]; if (l) for (const f of l.slice()) { try { f(d); } catch (e) { console.error(e); } } };
  const pos = state.position, vel = state.velocity, q = state.quaternion, qMeta = q.clone();
  let enabled = true, disposed = false, tiempo = 0;

  // ======================================================================== entrada
  const teclas = new Set(), toque = { mx: 0, my: 0, sube: false, baja: false, usa: false, frena: false, cable: false };
  const mirada = { dx: 0, dy: 0 }; let pulsado = false, raton = false, arrastra = false;
  const escribiendo = () => { const e = document.activeElement; return e && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.isContentEditable); };
  const TECLAS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyZ', 'KeyC', 'KeyF', 'KeyX', 'KeyR', 'KeyL', 'KeyV', 'KeyT', 'KeyE']);
  const alPulsar = e => {
    if (e.ctrlKey || e.metaKey || e.altKey || escribiendo() || !TECLAS.has(e.code)) return;
    e.preventDefault(); if (e.repeat) return; teclas.add(e.code);
    if (e.code === 'KeyE') pulsado = true;
    else if (e.code === 'KeyF') asidero(); else if (e.code === 'KeyL') eva.setLamp(!state.lamp); else if (e.code === 'KeyV') eva.setView(state.view === 'casco' ? 'exterior' : 'casco'); else if (e.code === 'KeyT') state.assist = !state.assist;
  };
  const alSoltar = e => { teclas.delete(e.code); }, alPerder = () => { teclas.clear(); raton = false; arrastra = false; };
  const alMover = e => { if (input.locked || arrastra) { mirada.dx += e.movementX || 0; mirada.dy += e.movementY || 0; } };
  const alBoton = e => { if (e.pointerType === 'touch') return; if (input.locked) { if (e.button === 0) { raton = true; pulsado = true; } } else if (e.button === 0 || e.button === 2) arrastra = true; };
  const alSubir = () => { raton = false; arrastra = false; };
  const alBloqueo = () => { input.locked = document.pointerLockElement === dom; if (!input.locked) raton = false; };
  const noMenu = e => e.preventDefault();
  addEventListener('keydown', alPulsar); addEventListener('keyup', alSoltar); addEventListener('blur', alPerder); addEventListener('mousemove', alMover); addEventListener('pointerup', alSubir);
  dom?.addEventListener('pointerdown', alBoton); dom?.addEventListener('contextmenu', noMenu); document.addEventListener('pointerlockchange', alBloqueo); alBloqueo();

  // táctil: controles-moviles sobre nuestro lienzo (o el controlador que nos pasen)
  const esTactil = opts.movil !== false && typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches));
  let movil = null, movilPropio = false;
  input.touch = esTactil;
  const pul = (k, extra) => ({ onPress: () => { toque[k] = true; extra?.(); }, onRelease: () => { toque[k] = false; } });
  const botones = () => [
    { id: 'pe-usar', label: 'Usar', ...pul('usa', () => { pulsado = true; }) }, { id: 'pe-agarrar', label: 'Agarrar', onPress: () => asidero(), onRelease() {} }, { id: 'pe-subir', label: 'Subir', ...pul('sube') }, { id: 'pe-bajar', label: 'Bajar', ...pul('baja') },
    { id: 'pe-frenar', label: 'Frenar', ...pul('frena') }, { id: 'pe-cable', label: 'Cable', ...pul('cable') }, { id: 'pe-camara', label: 'Cámara', onPress: () => eva.setView(state.view === 'casco' ? 'exterior' : 'casco'), onRelease() {} },
  ];
  const oyentesTactil = { onMove: (x, y) => { toque.mx = x; toque.my = y; }, onLook: (dy, dp) => { mirada.dx -= dy / sens; mirada.dy -= dp / sens; } };
  if (opts.movil !== false) {
    if (opts.movil && typeof opts.movil === 'object' && opts.movil.setButtons) { movil = opts.movil; movil.setButtons(botones()); }
    else if (esTactil) import(new URL('../controles-moviles/controles-moviles.js', import.meta.url).href).then(m => { if (disposed) return; movil = m.init(dom, { ...oyentesTactil, buttons: botones(), zIndex: 20 }); movilPropio = true; }).catch(() => { input.touch = false; });
  }

  function leerEntrada(dt) {
    const k = c => (teclas.has(c) ? 1 : 0), m = input.move;
    m.set(k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft') + toque.mx, k('Space') + (toque.sube ? 1 : 0) - Math.max(k('ShiftLeft'), k('ShiftRight')) - (toque.baja ? 1 : 0), k('KeyS') + k('ArrowDown') - k('KeyW') - k('ArrowUp') - toque.my);
    if (m.lengthSq() > 1) m.normalize(); if (!enabled) m.set(0, 0, 0);
    input.useHeld = enabledUse() && (k('KeyE') || raton || toque.usa) ? true : false; input.usePressed = enabledUse() && pulsado; pulsado = false;
    state.braking = !!(enabled && (k('KeyX') || toque.frena)); 
    state.reeling = !!(enabled && state.tether.attached && (k('KeyR') || toque.cable || state.oxygen <= 0));
    alabeo = enabled && !state.assist ? k('KeyZ') - k('KeyC') : 0;
  }
  const enabledUse = () => true; // las tareas deciden cuándo sirve (cerrar la compuerta también se hace sin propulsores)
  let alabeo = 0;

  // ======================================================================== orientación
  /** Orientación con la que el ojo (que va 30 cm por encima del centro del cuerpo) apunta al punto p. */
  const ap1 = V(), ap2 = V(), ap3 = V(), apM = new THREE.Matrix4();
  function apuntarA(p, destino) {
    destino.copy(q); ap2.subVectors(p, pos).normalize(); ap3.copy(Y);
    if (Math.abs(ap2.y) > 0.93) { ap3.copy(Y).applyQuaternion(q); if (Math.abs(ap3.dot(ap2)) > 0.9) ap3.set(0, 0, ap2.y < 0 ? -1 : 1).applyQuaternion(q); }  // casi en vertical: conserva el rumbo
    for (let k = 0; k < 4; k++) { ap1.copy(F.ojo).applyQuaternion(destino).add(pos); if (ap1.distanceToSquared(p) > 1e-6) destino.setFromRotationMatrix(apM.lookAt(ap1, p, ap3)); }
  }
  const f1 = V(), r1 = V(), u1 = V(), u2 = V(), dq = new THREE.Quaternion(); let giro = 0;
  function girar(dt) {
    const dx = -mirada.dx * sens, dy = -mirada.dy * sens * invY; mirada.dx = mirada.dy = 0; giro += (Math.hypot(dx, dy) / Math.max(dt, 1e-3) - giro) * amort(0.12, dt);
    qMeta.multiply(dq.setFromAxisAngle(Y, dx));
    let p = dy; if (state.assist) { f1.set(0, 0, -1).applyQuaternion(qMeta); const el = Math.asin(clamp(f1.y, -1, 1)), lim = 1.5; u1.copy(Y).applyQuaternion(qMeta); if (u1.y > 0) p = clamp(el + dy, Math.min(-lim, el), Math.max(lim, el)) - el; }
    qMeta.multiply(dq.setFromAxisAngle(r1.set(1, 0, 0), p));
    if (alabeo) qMeta.multiply(dq.setFromAxisAngle(r1.set(0, 0, 1), alabeo * 0.9 * dt));
    if (state.assist) { // quita el alabeo respecto a la cubierta sin mover la vista
      f1.set(0, 0, -1).applyQuaternion(qMeta); u2.copy(Y).addScaledVector(f1, -f1.y); const l = u2.length();
      if (l > 0.06) { u2.divideScalar(l); u1.copy(Y).applyQuaternion(qMeta); const an = Math.atan2(r1.crossVectors(u1, u2).dot(f1), u1.dot(u2)); if (Math.abs(an) > 1e-4) qMeta.premultiply(dq.setFromAxisAngle(f1, an * amort(0.35, dt) * Math.min(1, l * 1.6))); }
    }
    qMeta.normalize(); q.slerp(qMeta, amort(0.045, dt)).normalize();
  }

  // ======================================================================== asideros
  const red = hull.rails.map(r => { const s = [0]; for (let i = 1; i < r.points.length; i++) s.push(s[i - 1] + r.points[i].distanceTo(r.points[i - 1])); return { id: r.id, p: r.points, s, l: s[s.length - 1], cruces: [] }; });
  const enRail = (r, s, out, tan) => { s = clamp(s, 0, r.l); let i = 0; while (i < r.s.length - 2 && s > r.s[i + 1]) i++; const t = (s - r.s[i]) / Math.max(1e-6, r.s[i + 1] - r.s[i]); out.lerpVectors(r.p[i], r.p[i + 1], t); if (tan) tan.subVectors(r.p[i + 1], r.p[i]).normalize(); return out; };
  const cercano = (r, p) => { let mejor = 1e9, s = 0; const a = V(), b = V(); for (let i = 0; i < r.p.length - 1; i++) { a.subVectors(r.p[i + 1], r.p[i]); const l2 = a.lengthSq(), t = clamp(b.subVectors(p, r.p[i]).dot(a) / l2, 0, 1), d = b.addScaledVector(a, -t).length(); if (d < mejor) { mejor = d; s = r.s[i] + t * Math.sqrt(l2); } } return { d: mejor, s }; };
  for (const a of red) for (const b of red) if (a !== b) for (const s of [0, b.l]) { const c = cercano(a, enRail(b, s, V())); if (c.d < 0.5) { a.cruces.push({ s: c.s, r: b, so: s }); b.cruces.push({ s, r: a, so: c.s }); } }
  const ag = { r: null, s: 0, v: 0, n: V(0, 0, 1), manos: [{ s: 0, d: 0, t: 1, p: V() }, { s: 0, d: 0, t: 1, p: V() }], vista: 0, lado: 1, sentido: 1, espera: 0 };
  const t1 = V(), t2 = V(), t3 = V(), p1 = V(), p2 = V(), n1 = V();
  function asidero() {
    if (!enabled) return; if (ag.r) return soltar();
    let m = null; for (const r of red) { const c = cercano(r, pos); if (c.d < F.alcance && (!m || c.d < m.d)) m = { ...c, r }; }
    if (!m) { emit('sinAsidero'); return; }
    ag.r = m.r; ag.s = clamp(m.s, 0.02, m.r.l - 0.02); ag.v = 0; ag.manos.forEach((h, i) => { h.s = h.d = clamp(ag.s + (i ? 0.17 : -0.17), 0, m.r.l); h.t = 1; enRail(m.r, h.s, h.p); });
    enRail(ag.r, ag.s, p1); hull.normal(p1, ag.n); state.grab = { railId: ag.r.id, point: p1.clone() }; emit('grab', { railId: ag.r.id });
  }
  function soltar(impulso) { if (!ag.r) return; ag.r = null; state.grab = null; ag.espera = 0.25; if (impulso) { f1.set(0, 0, -1).applyQuaternion(q); vel.copy(f1).multiplyScalar(F.empuje).addScaledVector(ag.n, 0.35); } emit('release'); }
  function trepar(dt) {
    const m = t1.copy(input.move); m.y = 0; const andando = m.lengthSq() > 0.01; m.applyQuaternion(q);
    enRail(ag.r, ag.s, p1, t2); let al = andando ? m.dot(t2) / Math.max(1e-3, m.length()) : 0;
    ag.espera = Math.max(0, ag.espera - dt);
    if (andando && ag.espera <= 0) for (const c of ag.r.cruces) { // cambio de asidero en los cruces, hacia donde miras o empujas
      if (Math.abs(c.s - ag.s) > 0.3) continue; const enFin = c.so < 0.01 ? 1 : c.so > c.r.l - 0.01 ? -1 : 0; enRail(c.r, c.so, p2, t3); const am = t1.dot(t3) / Math.max(1e-3, t1.length()), util = enFin ? am * enFin : Math.abs(am), fin = (al > 0 && ag.s > ag.r.l - 0.08) || (al < 0 && ag.s < 0.08);
      if (util > (fin ? 0.12 : Math.abs(al) + 0.2)) { ag.r = c.r; ag.s = clamp(c.so + Math.sign(am) * 0.12, 0, c.r.l); ag.manos.forEach((h, i) => { h.d = clamp(ag.s + (i ? 0.17 : -0.17), 0, c.r.l); h.t = 0; h.de = h.p.clone(); }); ag.espera = 0.45; state.grab.railId = c.r.id; emit('grab', { railId: c.r.id }); enRail(ag.r, ag.s, p1, t2); al = t1.dot(t2) / Math.max(1e-3, t1.length()); break; }
    }
    const meta = andando && Math.abs(al) > 0.12 ? Math.sign(al) * Math.min(1, 0.35 + Math.abs(al)) * F.paso * Math.min(1, input.move.length()) : 0; ag.v += (meta - ag.v) * amort(0.18, dt);
    ag.s += ag.v * dt * (0.72 + 0.28 * Math.abs(Math.sin(ag.s * 5.2))); if (ag.s < 0 || ag.s > ag.r.l) { ag.s = clamp(ag.s, 0, ag.r.l); ag.v = 0; }
    enRail(ag.r, ag.s, p1, t2); hull.normal(p2.copy(p1).addScaledVector(ag.n, 0.05), n1); ag.n.lerp(n1, amort(0.22, dt)).normalize();
    // manos alternas, un poco por delante hacia donde miras
    f1.set(0, 0, -1).applyQuaternion(q); u1.set(1, 0, 0).applyQuaternion(q); const fre = f1.dot(t2), der = u1.dot(t2); if (Math.abs(der) > 0.2) ag.sentido = Math.sign(der);
    ag.lado += (ag.sentido * (1 - 0.8 * fre * fre) - ag.lado) * amort(0.25, dt); ag.vista += (clamp(fre * 0.60, -0.54, 0.54) - ag.vista) * amort(0.3, dt);
    for (let i = 0; i < 2; i++) { const h = ag.manos[i], ideal = clamp(ag.s + ag.vista + (i ? 0.17 : -0.17) * ag.lado + ag.v * 0.12, 0, ag.r.l), otra = ag.manos[1 - i]; if (h.t >= 1 && otra.t >= 0.6 && Math.abs(ideal - h.d) > 0.26) { h.de = h.p.clone(); h.d = clamp(ideal + Math.sign(ag.v) * 0.12, 0, ag.r.l); h.t = 0; } if (h.t < 1) { h.t = Math.min(1, h.t + dt / 0.24); enRail(ag.r, h.d, p2); h.p.lerpVectors(h.de || h.p, p2, suave(h.t)).addScaledVector(ag.n, Math.sin(h.t * Math.PI) * 0.09); } else enRail(ag.r, h.d, h.p); }
    state.grab.point.copy(p1); t3.copy(p1).addScaledVector(ag.n, F.brazo).addScaledVector(u1.set(0, 1, 0).applyQuaternion(q), -F.baja); const k = 26, c = 9.5; t3.sub(pos).multiplyScalar(k).addScaledVector(vel, -c); vel.addScaledVector(t3, dt); vel.addScaledVector(t2, 0);
    if (input.move.y > 0.5) soltar(true);
  }

  // ======================================================================== física
  const ac = V(), lat = V(); let sinProp = false, avisoO2 = false, enLimite = 0, esfuerzo = 0, golpe = V();
  const usoProp = 1 / (F.minutosPropulsor * 60);
  function mover(dt) {
    ac.set(0, 0, 0); state.thrust.set(0, 0, 0);
    const conProp = state.fuel > 0, m = input.move; ag.r && trepar(dt);
    if (!ag.r) {
      if (m.lengthSq() > 1e-4 && conProp) {
        state.thrust.copy(m); t1.copy(m).applyQuaternion(q); const vd = vel.dot(t1) / Math.max(1e-4, t1.length()), lim = clamp((F.vMax - vd) / (F.vMax * 0.22), 0, 1); ac.addScaledVector(t1, F.acel * lim); state.fuel = Math.max(0, state.fuel - usoProp * m.length() * (0.35 + 0.65 * lim) * dt);
        if (state.assist) { t2.copy(t1).normalize(); lat.copy(vel).addScaledVector(t2, -vel.dot(t2)); vel.addScaledVector(lat, -amort(F.amortLat, dt)); }
      } else if (state.assist && !state.braking) { const k = amort(F.amortSin, dt); vel.multiplyScalar(1 - k); if (vel.lengthSq() < 4e-5) vel.set(0, 0, 0); }
      if (state.braking && vel.lengthSq() > 1e-6) { if (conProp) { const v = vel.length(), d = Math.min(F.freno * dt, v); t1.copy(vel).divideScalar(v); vel.addScaledVector(t1, -d); state.thrust.copy(t1).applyQuaternion(dq.copy(q).invert()).multiplyScalar(-Math.min(1, v * 1.5)); state.fuel = Math.max(0, state.fuel - usoProp * Math.min(1, v) * dt); } }
      if (!conProp && (m.lengthSq() > 0.01 || state.braking)) { if (!sinProp) { sinProp = true; emit('sinPropulsor'); } } if (conProp && state.fuel > 0.02) sinProp = false;
    }
    tirarCable(dt); vel.addScaledVector(ac, dt); const v = vel.length(); if (v > 9) vel.multiplyScalar(9 / v);
    const n = Math.max(1, Math.min(8, Math.ceil(v * dt / 0.12))), h = dt / n; state.bump = Math.max(0, state.bump - dt * 2.2);
    for (let i = 0; i < n; i++) {
      pos.addScaledVector(vel, h);
      for (let j = 0; j < 2; j++) {
        const d = hull.sdf(pos) - F.radio; if (d >= 0) break; hull.normal(pos, n1); pos.addScaledVector(n1, Math.min(-d, 0.5)); const vn = vel.dot(n1);
        if (vn < 0) { vel.addScaledVector(n1, -vn * (1 + (vn < -0.25 ? F.rebote : 0))); t1.copy(vel).addScaledVector(n1, -vel.dot(n1)); vel.addScaledVector(t1, -F.roce * Math.min(1, -vn)); if (vn < -0.22) { const fz = clamp(-vn / 3.2, 0, 1); if (fz > state.bump) { state.bump = fz; golpe.copy(n1); emit('bump', { fuerza: fz }); } } }
      }
    }
    if (!Number.isFinite(pos.x + pos.y + pos.z + vel.x + vel.y + vel.z)) { pos.copy(A.hatch.inside); vel.set(0, 0, 0); }
    state.speed = vel.length();
  }

  // ======================================================================== cable de seguridad (verlet que se apoya en el casco)
  const cab = { p: new Float32Array(NC * 3), a: new Float32Array(NC * 3), largo: 1.5, real: 1.5 }, cintura = V(), c0 = V(), tira = V();
  const puntosCable = Array.from({ length: NC }, () => V());
  const ptoCintura = out => out.set(0.17, -0.3, -0.08).applyQuaternion(q).add(pos);
  function enganchar(b) {
    const T = state.tether; if (T.attached === b) return; T.attached = b;
    if (b) { ptoCintura(cintura); const d = cintura.distanceTo(T.anchor); cab.largo = d * 1.08 + 0.4; for (let i = 0; i < NC; i++) { const t = i / (NC - 1); c0.lerpVectors(T.anchor, cintura, t); c0.toArray(cab.p, i * 3); c0.toArray(cab.a, i * 3); } T.points = puntosCable; }
    else { T.length = 0; T.tension = 0; T.points = []; }
    emit('cable', { enganchado: b });
  }
  function simularCable(dt) {
    const T = state.tether, P = cab.p, Q = cab.a, w = NC - 1; if (!T.attached || dt <= 0) return;
    ptoCintura(cintura); const seg = cab.largo / w, am = Math.pow(0.35, dt);
    for (let i = 1; i < w; i++) for (let k = 0; k < 3; k++) { const j = i * 3 + k, v = (P[j] - Q[j]) * am; Q[j] = P[j]; P[j] += clamp(v, -0.4, 0.4); }
    const it = baja ? 7 : 12;
    for (let n = 0; n < it; n++) {
      T.anchor.toArray(P, 0); cintura.toArray(P, w * 3);
      const hacia = n & 1; for (let c = 0; c < w; c++) { const i = hacia ? w - 1 - c : c, a = i * 3, b = a + 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], l = Math.hypot(dx, dy, dz) || 1e-6; if (l <= seg) continue; const f = (l - seg) / l, wa = i === 0 ? 0 : i + 1 === w ? 1 : 0.5, wb = 1 - wa; P[a] += dx * f * wa; P[a + 1] += dy * f * wa; P[a + 2] += dz * f * wa; P[b] -= dx * f * wb; P[b + 1] -= dy * f * wb; P[b + 2] -= dz * f * wb; }
      if (n % 4 === 3) for (let i = 1; i < w; i++) { const j = i * 3; c0.set(P[j], P[j + 1], P[j + 2]); const d = hull.sdf(c0) - 0.045; if (d < 0) { hull.normal(c0, n1); P[j] += n1.x * -d; P[j + 1] += n1.y * -d; P[j + 2] += n1.z * -d; Q[j] += (P[j] - Q[j]) * 0.35; Q[j + 1] += (P[j + 1] - Q[j + 1]) * 0.35; Q[j + 2] += (P[j + 2] - Q[j + 2]) * 0.35; } }
    }
    let L = 0; for (let i = 0; i < NC; i++) { puntosCable[i].fromArray(P, i * 3); if (i) L += puntosCable[i].distanceTo(puntosCable[i - 1]); } cab.real = L;
    if (L > cab.largo * 1.002) cab.largo = Math.min(maxCable, Math.max(cab.largo, L * 1.001)); // el carrete suelta con una tensión suave…
    else if (!state.reeling) { const recto = cintura.distanceTo(T.anchor); if (cab.largo > recto * 1.05 + 0.5) cab.largo -= Math.min(0.7 * dt, cab.largo - recto * 1.05 - 0.5) * (L > cab.largo * 0.985 ? 0.15 : 1); } // …y recoge el sobrante
    T.length = cab.largo;
  }
  function tirarCable(dt) {
    const T = state.tether; if (!T.attached) { T.tension = 0; return; }
    const w = NC - 1, P = cab.p; tira.set(0, 0, 0); for (let i = w - 1, r = 0; i >= 0 && r < 1.2; i--) { tira.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); r = tira.distanceTo(cintura); } tira.sub(cintura); const lt = tira.length(); if (lt > 1e-4) tira.divideScalar(lt); else tira.subVectors(T.anchor, pos).normalize();
    let ten = 0.04 + 0.1 * clamp(cab.real / cab.largo - 0.97, 0, 0.03) / 0.03; const fuera = -vel.dot(tira);
    if (state.reeling) { cab.largo = Math.max(1.0, Math.min(cab.largo, cab.real) - F.recoger * dt); const va = vel.dot(tira); if (cab.real > 1.6) { ac.addScaledVector(tira, clamp((F.recoger - va) * 3.2, -1, 4)); t1.copy(vel).addScaledVector(tira, -va); ac.addScaledVector(t1, -0.9); } ten = 0.6; if (ag.r) soltar(); }
    else if (cab.largo >= maxCable - 0.02 && cab.real > maxCable * 1.001) { const ex = cab.real - maxCable; ac.addScaledVector(tira, Math.min(5, ex * 3.5)); if (fuera > 0) vel.addScaledVector(tira, fuera * amort(0.12, dt)); ten = clamp(0.8 + ex * 0.3, 0, 1); if (enLimite <= 0) emit('limite'); enLimite = 4; }
    enLimite = Math.max(0, enLimite - dt); T.tension += (ten - T.tension) * amort(0.12, dt);
  }
  // malla del cable: tubo suavizado (Catmull-Rom) que se actualiza en su sitio; engorda con la distancia para no desaparecer
  const SUB = baja ? 2 : 3, LADOS = 6, AN = (NC - 1) * SUB + 1, gC = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(new Float32Array(AN * (LADOS + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage), aN = new THREE.BufferAttribute(new Float32Array(AN * (LADOS + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage), aL = new THREE.BufferAttribute(new Float32Array(AN * (LADOS + 1) * 2), 2).setUsage(THREE.DynamicDrawUsage);
  { const ix = []; for (let i = 0; i < AN - 1; i++) for (let k = 0; k < LADOS; k++) { const a = i * (LADOS + 1) + k, b = a + LADOS + 1; ix.push(a, a + 1, b + 1, a, b + 1, b); } gC.setIndex(ix); gC.setAttribute('position', aP); gC.setAttribute('normal', aN); gC.setAttribute('aL', aL); }
  const mC = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.05 });
  mC.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n attribute vec2 aL; varying vec2 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vL = aL;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n varying vec2 vL;').replace('#include <color_fragment>', 'float tr = step(.5, fract(vL.x * 2.2 + vL.y)), rf = step(fract(vL.x / 5.), .05); diffuseColor.rgb = mix(mix(vec3(.80, .76, .9), vec3(.20, .09, .48), tr), vec3(1., .72, .3), rf);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1., .62, .22) * rf * .55 + vec3(.30, .20, .55) * .42;'); }; mC.customProgramCacheKey = () => 'mkv-cable-1';
  const cable = new THREE.Mesh(gC, mC); cable.frustumCulled = false; cable.castShadow = !baja; cable.visible = false; cable.name = 'cable'; scene.add(cable);
  const tg = V(), nA = V(0, 1, 0), bA = V(), cp = V();
  function dibujarCable() {
    cable.visible = state.tether.attached; if (!cable.visible) return; const p = aP.array, n = aN.array, l = aL.array; let largo = 0; const ant = c0.copy(puntosCable[0]); camera.getWorldPosition(cp); nA.set(0.3, 1, 0.2).normalize();
    for (let i = 0; i < AN; i++) {
      const s = i / SUB, j = Math.min(NC - 2, Math.floor(s)), t = s - j, a = puntosCable[Math.max(0, j - 1)], b = puntosCable[j], c = puntosCable[j + 1], d = puntosCable[Math.min(NC - 1, j + 2)], t2_ = t * t, t3_ = t2_ * t;
      const w0 = -0.5 * t3_ + t2_ - 0.5 * t, w1 = 1.5 * t3_ - 2.5 * t2_ + 1, w2 = -1.5 * t3_ + 2 * t2_ + 0.5 * t, w3 = 0.5 * t3_ - 0.5 * t2_;
      const x = a.x * w0 + b.x * w1 + c.x * w2 + d.x * w3, y = a.y * w0 + b.y * w1 + c.y * w2 + d.y * w3, z = a.z * w0 + b.z * w1 + c.z * w2 + d.z * w3;
      tg.subVectors(c, b); if (tg.lengthSq() < 1e-9) tg.set(0, 0, 1); tg.normalize(); nA.addScaledVector(tg, -nA.dot(tg)); if (nA.lengthSq() < 1e-6) nA.set(tg.y, -tg.x, 0.1).addScaledVector(tg, -0.1 * tg.z); nA.normalize(); bA.crossVectors(tg, nA);
      if (i) largo += Math.hypot(x - ant.x, y - ant.y, z - ant.z); ant.set(x, y, z); const r = Math.max(0.0155, Math.hypot(x - cp.x, y - cp.y, z - cp.z) * 0.0013);
      for (let k = 0; k <= LADOS; k++) { const an = k / LADOS * 6.2832, co = Math.cos(an), si = Math.sin(an), nx = nA.x * co + bA.x * si, ny = nA.y * co + bA.y * si, nz = nA.z * co + bA.z * si, o = (i * (LADOS + 1) + k) * 3; p[o] = x + nx * r; p[o + 1] = y + ny * r; p[o + 2] = z + nz * r; n[o] = nx; n[o + 1] = ny; n[o + 2] = nz; const u = (i * (LADOS + 1) + k) * 2; l[u] = largo; l[u + 1] = k / LADOS; }
    }
    aP.needsUpdate = aN.needsUpdate = aL.needsUpdate = true;
  }

  // ======================================================================== astronauta
  // el casco iluminado por el sol devuelve luz al traje: sin ese rebote, el lado que mira a la nave quedaría negro
  const uReb = { value: new THREE.Color(0, 0, 0) }, uRebDir = { value: V(0, 0, -1) }, SOL = (opts.sunDir ? opts.sunDir.clone() : V(0.4, 0.6, 0.7)).normalize(), nReb = V(), pReb = V(); let reb = 0;
  const conRebote = m => {
    const base = m.onBeforeCompile, clave = m.customProgramCacheKey();
    m.onBeforeCompile = sh => { base(sh); sh.uniforms.uReb = uReb; sh.uniforms.uRebDir = uRebDir; sh.fragmentShader = 'uniform vec3 uReb, uRebDir;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * (1. - .7 * gMet) * uReb * pow(.5 + .5 * dot(normal, uRebDir), 1.6) * gAo;'); };
    m.customProgramCacheKey = () => clave + '-rebote'; return m;
  };
  function rebotar(dt) {
    const d = hull.sdf(pos); let k = 0;
    if (isFinite(d) && d < 6 && !state.inside) {
      hull.normal(pos, nReb); const cos = nReb.dot(SOL);
      if (cos > 0.02) { let sol = 1, t = 0.3; pReb.copy(pos).addScaledVector(nReb, 0.12 - d); for (let i = 0; i < 9 && t < 26; i++) { const s = hull.sdf(p2.copy(pReb).addScaledVector(SOL, t)); if (s < 0.05) { sol = 0; break; } t += Math.max(0.35, s); } k = 0.48 * cos * sol * Math.exp(-Math.max(0, d - 0.5) / 2.4); }
      uRebDir.value.copy(nReb).negate().transformDirection(camera.matrixWorldInverse);
    }
    reb += (k - reb) * amort(0.4, dt); uReb.value.setRGB(reb, reb * 0.965, reb * 0.95);
  }
  const mTraje = conRebote(materialChapa(calidad)), invisible = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), astro = new THREE.Group(); astro.name = 'astronauta'; scene.add(astro);
  const mVisor = new THREE.MeshPhysicalMaterial({ color: 0xc58a4a, metalness: 1, roughness: 0.07, envMapIntensity: 1.5, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.7, iridescenceIOR: 1.6 });
  const mLuzCasco = new THREE.MeshBasicMaterial({ color: 0x3a3a44, toneMapped: false }), mTestigo = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.6, 1.9), toneMapped: false });
  const geos = [], partes = [];
  const eje = (sx = 1, sz = 1, x = 0, y = 0, z = 0) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeScale(sx, 1, sz)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
  const torneado = (T, perfil, seg, sx, sz, x, y, z) => T.con(eje(sx, sz, x, y, z), () => T.torno(perfil, 0, 0, seg, { suave: 0.4 }));
  const pieza = (fn, padre = astro, cuerpo = true) => { const T = new Taller(); T.usa(MAT.tela, partes.length); fn(T); const g = T.geometria(); geos.push(g); const m = new THREE.Mesh(g, mTraje); m.castShadow = m.receiveShadow = true; padre.add(m); if (cuerpo) partes.push(m); return m; };
  const S = baja ? 14 : 26;
  pieza(T => { // torso duro, cuello, cadera, pecho
    torneado(T, [[-0.36, 0.02], [-0.36, 0.17], [-0.3, 0.205], [-0.2, 0.205], [-0.13, 0.225], [0.02, 0.255], [0.13, 0.25], [0.2, 0.19], [0.225, 0.15]], S, 1.06, 0.8, 0, 0, 0);
    T.usa(MAT.metal, 3); torneado(T, [[0.205, 0.165], [0.205, 0.195], [0.235, 0.195], [0.235, 0.16]], S, 1, 0.95, 0, 0, 0); T.usa(MAT.violeta, 4); torneado(T, [[-0.225, 0.208], [-0.225, 0.217], [-0.19, 0.217], [-0.19, 0.208]], S, 1.06, 0.8, 0, 0, 0);
    T.usa(MAT.perlaLisa, 5); T.caja(0, -0.03, -0.215, 0.155, 0.105, 0.05, 0.022); T.usa(MAT.grafitoLiso, 6); T.caja(0, 0.015, -0.268, 0.11, 0.035, 0.008, 0.004); for (const x of [-0.09, -0.03, 0.03, 0.09]) T.cil(V(x, -0.075, -0.262), V(x, -0.075, -0.285), 0.017, 0.015, 10); T.usa(MAT.asidero, 6); T.cil(V(0.125, -0.02, -0.262), V(0.125, -0.02, -0.28), 0.014, 0.014, 10);
    T.usa(MAT.telaGris, 7); T.tubo([V(-0.12, -0.1, -0.24), V(-0.2, -0.17, -0.2), V(-0.25, -0.12, -0.05), V(-0.27, -0.02, 0.12)], 0.02, 8); T.tubo([V(0.12, -0.1, -0.24), V(0.2, -0.2, -0.2), V(0.25, -0.16, -0.05), V(0.27, -0.04, 0.12)], 0.02, 8);
    T.usa(MAT.metal, 8); T.con(new THREE.Matrix4().makeTranslation(0.17, -0.3, -0.1), () => { for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, b = (k + 1) / 10 * 6.283; T.cil(V(Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0), V(Math.cos(b) * 0.035, Math.sin(b) * 0.035, 0), 0.008, 0.008, 6, false); } });
  });
  const cabeza = pieza(T => { // casco
    T.usa(MAT.perlaLisa, 1); T.con(new THREE.Matrix4().makeTranslation(0, 0.36, 0).multiply(new THREE.Matrix4().makeScale(0.95, 1.02, 1.04)), () => T.bola(V(), 0.192, S + 6, 18)); T.usa(MAT.grafitoLiso, 2); for (const s of [-1, 1]) { T.cil(V(s * 0.17, 0.36, 0.01), V(s * 0.205, 0.36, 0.01), 0.075, 0.06, 18); T.caja(s * 0.165, 0.47, -0.085, 0.034, 0.028, 0.06, 0.012); }
    T.usa(MAT.violeta, 3); T.caja(0, 0.548, 0.03, 0.022, 0.012, 0.11, 0.008); T.usa(MAT.metal, 3); T.cil(V(0.12, 0.5, 0.08), V(0.14, 0.62, 0.1), 0.006, 0.003, 6);
  });
  const gVisor = new THREE.SphereGeometry(0.199, 36, 24, Math.PI * 1.17, Math.PI * 0.66, Math.PI * 0.26, Math.PI * 0.42); gVisor.scale(0.95, 1.02, 1.06); geos.push(gVisor); const visor = new THREE.Mesh(gVisor, mVisor); visor.position.y = 0.36; visor.castShadow = true; astro.add(visor); partes.push(visor);
  const gLuz = new THREE.BoxGeometry(0.045, 0.036, 0.012); geos.push(gLuz); const focos = [-1, 1].map(s => { const m = new THREE.Mesh(gLuz, mLuzCasco); m.position.set(s * 0.165, 0.47, -0.148); astro.add(m); partes.push(m); return m; });
  const gTes = new THREE.BoxGeometry(0.17, 0.026, 0.004); geos.push(gTes); const testigo = new THREE.Mesh(gTes, mTestigo); testigo.position.set(0, 0.016, -0.277); astro.add(testigo); partes.push(testigo);
  pieza(T => { // mochila propulsora
    T.usa(MAT.perlaLisa, 9); T.caja(0, 0.02, 0.33, 0.29, 0.38, 0.13, 0.05); T.caja(0, 0.14, 0.47, 0.2, 0.2, 0.03, 0.02); T.usa(MAT.grafitoLiso, 10); T.caja(0, -0.22, 0.465, 0.21, 0.11, 0.02, 0.012); T.usa(MAT.violeta, 10); T.caja(0, 0.415, 0.33, 0.19, 0.012, 0.08, 0.008); T.usa(MAT.radiador, 11); T.caja(0, 0.14, 0.502, 0.16, 0.15, 0.006, 0.004);
    for (const s of [-1, 1]) { T.usa(MAT.perlaLisa, 12); T.caja(s * 0.35, 0.05, 0.33, 0.07, 0.3, 0.09, 0.03); T.usa(MAT.grafitoLiso, 12); T.caja(s * 0.36, -0.2, 0.08, 0.035, 0.03, 0.26, 0.015); T.cil(V(s * 0.36, -0.17, -0.15), V(s * 0.36, -0.1, -0.15), 0.014, 0.018, 8); T.usa(MAT.tobera, 13); for (const y of [0.33, -0.23]) for (const d of [V(s, 0, 0), V(0, 0, 1), V(0, 0, -1), V(0, y > 0 ? 1 : -1, 0)]) { const o = V(s * 0.35, 0.05 + (y > 0 ? 0.27 : -0.27), 0.33).add(V(d.x * 0.05, d.y * 0.03, d.z * 0.07)); T.cil(o, o.clone().addScaledVector(d, 0.055), 0.012, 0.026, 10, false); } T.usa(MAT.plata, 14); T.cil(V(s * 0.13, -0.42, 0.33), V(s * 0.13, -0.28, 0.33), 0.085, 0.09, 16); }
  });
  // miembros: cada tramo nace en su articulación y cuelga hacia −Y
  const tramo = (r0, r1, l, franja, dedos) => T => {
    T.usa(MAT.tela, l * 40); torneado(T, [[-l - 0.01, r1 * 0.9], [-l * 0.86, r1], [-l * 0.45, (r0 + r1) / 2 * 1.04], [-l * 0.12, r0], [0.02, r0 * 0.93], [r0 * 0.7, r0 * 0.55], [r0 * 0.93, 0.004]], S - 6, 1, 1, 0, 0, 0);
    T.usa(MAT.telaGris, 2); for (let k = 0; k < 3; k++) { const y = -l + 0.012 + k * 0.022; torneado(T, [[y - 0.011, r1 * 0.96], [y, r1 * 1.1], [y + 0.011, r1 * 0.96]], S - 8, 1, 1, 0, 0, 0); }
    if (franja) { T.usa(MAT.violeta, 3); const y = -l * 0.42, r = (r0 + r1) / 2 * 1.05; torneado(T, [[y - 0.02, r], [y - 0.02, r + 0.004], [y + 0.02, r + 0.004], [y + 0.02, r]], S - 6, 1, 1, 0, 0, 0); }
    if (dedos) { T.usa(MAT.telaGris, 3); T.bola(V(0, -l + 0.004, 0), r1 * 1.0, 18, 12); T.usa(MAT.metal, 4); torneado(T, [[-l - 0.012, r1 * 0.95], [-l - 0.012, r1 * 1.12], [-l + 0.012, r1 * 1.12], [-l + 0.012, r1 * 0.95]], S - 6, 1, 1, 0, 0, 0); }
  };
  const LB = 0.31, LA = 0.29, LM = 0.42, LP = 0.41, lados = [-1, 1].map(s => {
    const br = pieza(tramo(0.082, 0.068, LB, true), astro, false), an = pieza(tramo(0.068, 0.054, LA, false, true), astro, false);
    const guanteEn = pose => T => { // guante: ver guante.js (la barra pasa por el origen, a lo largo de X)
      T.suma(guante(pose, s, { celda: baja ? 0.0042 : calidad === 'media' ? 0.0034 : 0.0027 }));
      T.usa(MAT.metal, 6); torneado(T, [[0.129, 0.045], [0.129, 0.0525], [0.143, 0.0525], [0.143, 0.045]], S, 1, 1, 0, 0, 0.0128); T.usa(MAT.violeta, 6); torneado(T, [[0.133, 0.0515], [0.133, 0.0538], [0.139, 0.0538], [0.139, 0.0515]], S, 1, 1, 0, 0, 0.0128);
    };
    const mano = pieza(guanteEn('puno'), astro, false), gPuno = mano.geometry, Tm = new Taller(); guanteEn('suelta')(Tm); const gSuelta = Tm.geometria(); geos.push(gSuelta);
    const mu = pieza(tramo(0.112, 0.09, LM, true)), pi = pieza(T => { tramo(0.092, 0.07, LP, false)(T); T.usa(MAT.grafitoLiso, 8); T.caja(0, -LP - 0.055, -0.045, 0.062, 0.05, 0.135, 0.025); T.usa(MAT.perlaLisa, 8); T.caja(0, -LP - 0.02, -0.03, 0.066, 0.04, 0.1, 0.025); });
    return { s, br, an, mano, gPuno, gSuelta, mu, pi, hombro: V(s * 0.255, 0.12, 0.0), cadera: V(s * 0.115, -0.36, 0.0), codo: V(), meta: V(s * 0.34, -0.26, -0.24), ahora: V(s * 0.34, -0.26, -0.24), qm: new THREE.Quaternion(), qa: new THREE.Quaternion() };
  });
  // herramienta (mano derecha) y objeto que se lleva (mano izquierda)
  const ASA = V(0, 0.96, -0.28).normalize(), PUNTA = V(0, 0.088, -0.286);   // eje de la empuñadura y punta del electrodo
  const soldador = pieza(T => { // pistola de soldar: se empuña con el pulgar arriba y apunta hacia delante
    const h = k => ASA.clone().multiplyScalar(k), z = (a, b, r0, r1, l = 18) => T.cil(V(0, 0.088, a), V(0, 0.088, b), r0, r1, l);
    T.usa(MAT.grafitoLiso, 1); T.cil(h(-0.066), h(0.064), 0.0165, 0.0180, 18); T.usa(MAT.perlaLisa, 1); T.cil(h(-0.082), h(-0.064), 0.0200, 0.0215, 18); T.usa(MAT.asidero, 2); T.cil(h(-0.0655), h(-0.0615), 0.0225, 0.0225, 18);
    T.usa(MAT.perlaLisa, 3); T.caja(0, 0.088, -0.018, 0.0235, 0.0265, 0.078, 0.011); T.usa(MAT.violeta, 3); for (const s of [-1, 1]) T.caja(s * 0.0236, 0.094, -0.022, 0.0012, 0.005, 0.052, 0.001); T.usa(MAT.grafitoLiso, 4); T.caja(0, 0.1165, -0.03, 0.009, 0.004, 0.045, 0.002); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) T.caja(s * 0.0236, 0.078, 0.018 + k * 0.011, 0.0012, 0.008, 0.0028, 0.001);
    T.usa(MAT.grafitoLiso, 5); z(-0.094, -0.124, 0.0235, 0.0205); z(0.058, 0.074, 0.0205, 0.0165); T.usa(MAT.asidero, 5); z(-0.124, -0.134, 0.0222, 0.0222, 22); T.usa(MAT.metal, 6); z(-0.134, -0.212, 0.0135, 0.0108); T.usa(MAT.tobera, 6); z(-0.206, -0.246, 0.0135, 0.0096); T.usa(MAT.metal, 7); z(-0.244, -0.286, 0.0030, 0.0012, 8);
    T.usa(MAT.asidero, 8); T.caja(0, 0.043, -0.040, 0.0055, 0.016, 0.0045, 0.003); T.usa(MAT.metal, 8); T.tubo([V(0, 0.064, -0.078), V(0, 0.030, -0.088), V(0, -0.030, -0.066), h(-0.074)], 0.0042, 8);
    T.usa(MAT.telaGris, 9); T.tubo([h(-0.082), V(0.012, -0.13, 0.055), V(0.05, -0.19, 0.13), V(0.10, -0.27, 0.22), V(0.12, -0.36, 0.30)], 0.0085, 10);
  }, astro, false);
  const gPant = new THREE.BoxGeometry(0.022, 0.013, 0.002); geos.push(gPant); const pantalla = new THREE.Mesh(gPant, mTestigo); pantalla.position.set(0, 0.088, 0.0745); soldador.add(pantalla);
  soldador.visible = false; const toolTip = new THREE.Object3D(); toolTip.position.copy(PUNTA); soldador.add(toolTip);
  const llevar = new THREE.Object3D(); astro.add(llevar); let llevado = null, herramienta = null, mezclaH = 0, mezclaL = 0;
  // linterna: un solo foco siempre presente (intensidad 0 apagada) para no recompilar materiales
  const linterna = new THREE.SpotLight(0xfff0dc, 0, 34, 0.5, 0.65, 1.5); linterna.position.copy(F.ojo).add(V(0.17, 0.12, -0.12)); linterna.target.position.set(0.05, 0.0, -8); astro.add(linterna, linterna.target);

  const ab = V(), e1 = V(), e2 = V(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), MENOS_Y = V(0, -1, 0);
  const dosHuesos = (o, t, a, b, polo, codo) => { ab.subVectors(t, o); let d = ab.length(); const m = (a + b) * 0.998; if (d > m) { t.copy(o).addScaledVector(ab, m / d); ab.subVectors(t, o); d = m; } if (d < 0.05) d = 0.05; ab.normalize(); const x = clamp((a * a - b * b + d * d) / (2 * d), -a, a), h = Math.sqrt(Math.max(0, a * a - x * x)); e1.copy(polo).addScaledVector(ab, -polo.dot(ab)); if (e1.lengthSq() < 1e-6) e1.set(0, -1, 0); e1.normalize(); return codo.copy(o).addScaledVector(ab, x).addScaledVector(e1, h); };
  const tender = (m, a, b) => { m.position.copy(a); m.quaternion.setFromUnitVectors(MENOS_Y, e2.subVectors(b, a).normalize()); };
  const Mq = new THREE.Matrix4(), ex = V(), ey = V(), ez = V(), w1 = V(), qInv = new THREE.Quaternion(), polo = V(); let primera = 1;
  function posar(dt) {
    astro.position.copy(pos); astro.quaternion.copy(q); qInv.copy(q).invert();
    if (golpe.lengthSq() > 0 && state.bump > 0.02) astro.position.addScaledVector(golpe, 0);
    mezclaH += ((herramienta ? 1 : 0) - mezclaH) * amort(0.16, dt); mezclaL += ((llevado ? 1 : 0) - mezclaL) * amort(0.16, dt);
    const t = tiempo, prop = Math.min(1, state.thrust.length());
    for (const L of lados) {
      const i = L.s < 0 ? 0 : 1, k = amort(0.11, dt); let agarra = false;
      // reposo: brazos flotando; con propulsión, a los mandos de la mochila
      L.meta.set(L.s * (0.34 + 0.02 * Math.sin(t * 0.7 + i)), -0.27 + 0.03 * Math.sin(t * 0.55 + i * 2), -0.24 + 0.03 * Math.cos(t * 0.5 + i)); if (prop > 0.05) L.meta.lerp(w1.set(L.s * 0.36, -0.12, -0.16), Math.min(1, prop * 1.5));
      ex.set(1, 0, 0); ey.set(0, 1, 0); let cruza = false;
      // si la barra queda al otro lado del cuerpo, esa mano no se cruza por delante de la cara: agarra solo la cercana
      if (ag.r) { w1.copy(ag.manos[i].p).sub(pos).applyQuaternion(qInv); cruza = w1.x * L.s < (L.cruza ? -0.06 : -0.16); } L.cruza = cruza;
      if (ag.r && !cruza && !(L.s > 0 && herramienta) && !(L.s < 0 && llevado)) { // por encima de la barra: el dorso queda arriba o hacia fuera
        agarra = true; L.meta.copy(ag.manos[i].p).sub(pos).applyQuaternion(qInv); enRail(ag.r, ag.manos[i].d, w1, ex); ex.applyQuaternion(qInv); ey.copy(ag.n).applyQuaternion(qInv); ez.crossVectors(ex, ey); if (ez.y + ez.x * L.s * 0.6 < 0) ex.negate();
      }
      else if (L.s > 0 && mezclaH > 0.02) { L.meta.lerp(w1.set(0.165 + 0.004 * Math.sin(t * 1.3), 0.055 + 0.005 * Math.sin(t * 0.9), -0.43), suave(mezclaH)); ex.copy(ASA).applyQuaternion(soldador.quaternion); ey.set(0.20, -0.16, 1).applyQuaternion(soldador.quaternion); }
      else if (L.s < 0 && mezclaL > 0.02) { L.meta.lerp(w1.set(-0.17, 0, 0.225).applyQuaternion(llevar.quaternion).add(llevar.position), suave(mezclaL)); ex.set(0, -1, 0).applyQuaternion(llevar.quaternion); ey.set(-0.12, 0.05, 1).applyQuaternion(llevar.quaternion); } // coge el asa izquierda del módulo
      else if (prop > 0.05) { ex.set(0, L.s, 0); ey.set(0.12 * L.s, 0, 1); }                                   // a los mandos de la mochila, pulgar arriba
      else { ey.set(0.12 * L.s, 0.32, 1); ez.set(0.75 * L.s, 0.66, 0); ex.crossVectors(ey, ez); }                  // en reposo: dedos hacia delante, dorso arriba y afuera
      { const g = agarra || (L.s > 0 ? mezclaH : mezclaL) > 0.25 || prop > 0.05 ? L.gPuno : L.gSuelta; if (L.mano.geometry !== g) L.mano.geometry = g; }
      L.ahora.lerp(L.meta, agarra ? amort(0.05, dt) : k);
      ex.normalize(); ez.crossVectors(ex, ey).normalize(); ey.crossVectors(ez, ex).normalize(); Mq.makeBasis(ex, ey, ez); L.qm.setFromRotationMatrix(Mq); L.qa.slerp(L.qm, agarra ? amort(0.06, dt) : k); L.mano.quaternion.copy(L.qa);
      w1.set(0, 0.13, 0.012).applyQuaternion(L.qa).add(L.ahora); polo.set(L.s * 0.55, -0.75, 0.35); dosHuesos(L.hombro, w1, LB, LA, polo, L.codo); L.mano.position.copy(w1).sub(ey.set(0, 0.13, 0.012).applyQuaternion(L.qa)); tender(L.br, L.hombro, L.codo); tender(L.an, L.codo, w1);
      // piernas: flotan con las rodillas dobladas y se retrasan al acelerar
      const pl = 0.42 + 0.07 * Math.sin(t * 0.43 + i * 1.7) - state.thrust.z * 0.16, ab2 = 0.09 * L.s; L.mu.position.copy(L.cadera); L.mu.rotation.set(pl, 0, ab2); w1.set(0, -LM, 0).applyEuler(L.mu.rotation).add(L.cadera); L.pi.position.copy(w1); L.pi.rotation.set(pl - 0.95 - 0.08 * Math.sin(t * 0.5 + i), 0, ab2);
    }
    const D = lados[1]; soldador.visible = mezclaH > 0.05 && !!(herramienta || mezclaH > 0.3); soldador.position.copy(D.ahora); soldador.quaternion.setFromUnitVectors(ez.set(0, 0, -1), ey.set(-0.215, 0.20, -0.95).normalize());
    llevar.position.set(-0.31, -0.10 - 0.25 * (1 - suave(mezclaL)), -0.68); llevar.rotation.set(0.14, 0.32, 0.04 * Math.sin(t * 0.6));
    // en primera persona el cuerpo solo proyecta sombra; brazos visibles si hacen algo
    const p1a = primera > 0.72; if (p1a !== posar.antes) { posar.antes = p1a; for (const m of partes) { m.userData.mat ||= m.material; m.material = p1a ? invisible : m.userData.mat; } }
    const verIzq = !p1a || (ag.r && !lados[0].cruza) || mezclaL > 0.05, verDer = !p1a || (ag.r && !lados[1].cruza) || mezclaH > 0.05; for (const L of lados) { const v = L.s < 0 ? verIzq : verDer, mt = v ? mTraje : invisible; L.br.material = p1a ? invisible : mt; L.an.material = L.mano.material = mt; }
  }

  // ======================================================================== chorros de gas de la mochila
  const NP = baja ? 60 : 220, ch = { p: new Float32Array(NP * 3), v: new Float32Array(NP * 3), t: new Float32Array(NP).fill(9), n: 0, acum: 0 }, gP = new THREE.BufferGeometry(), aPp = new THREE.BufferAttribute(ch.p, 3).setUsage(THREE.DynamicDrawUsage), aPt = new THREE.BufferAttribute(ch.t, 1).setUsage(THREE.DynamicDrawUsage); gP.setAttribute('position', aPp); gP.setAttribute('aT', aPt);
  const mP = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uE: { value: 500 } }, vertexShader: 'attribute float aT; uniform float uE; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); float k = clamp(aT / .42, 0., 1.); vA = pow(1. - k, 2.) * .2; gl_PointSize = min(90., (.02 + .2 * k) * uE / max(.1, -mv.z)); gl_Position = aT > .42 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv; }', fragmentShader: 'varying float vA; void main(){ vec2 c = gl_PointCoord * 2. - 1.; float r = dot(c, c); if (r > 1.) discard; gl_FragColor = vec4(vec3(.78, .84, 1.) * vA * (1. - r) * (1. - r), 1.); }' });
  const chorros = new THREE.Points(gP, mP); chorros.frustumCulled = false; chorros.renderOrder = 7; scene.add(chorros); const v2 = new THREE.Vector2(); chorros.onBeforeRender = (r, s, c) => { r.getDrawingBufferSize(v2); mP.uniforms.uE.value = v2.y / (2 * Math.tan(THREE.MathUtils.degToRad(c.fov || 60) / 2)); };
  const toberas = []; for (const s of [-1, 1]) for (const y of [0.36, -0.26]) toberas.push(V(s * 0.37, y, 0.33));
  function soplar(dt) {
    for (let i = 0; i < NP; i++) if (ch.t[i] < 1) { ch.t[i] += dt; const j = i * 3; ch.p[j] += ch.v[j] * dt; ch.p[j + 1] += ch.v[j + 1] * dt; ch.p[j + 2] += ch.v[j + 2] * dt; }
    const k = state.thrust.length(); if (k > 0.05) { ch.acum += dt * k * (baja ? 60 : 190); f1.copy(state.thrust).multiplyScalar(-1 / k); while (ch.acum > 1) { ch.acum--; const o = toberas[(Math.random() * 4) | 0], i = ch.n = (ch.n + 1) % NP, j = i * 3; t1.copy(o).addScaledVector(f1, 0.08).applyQuaternion(q).add(pos); t2.copy(f1).applyQuaternion(q).multiplyScalar(4 + Math.random() * 3); t2.x += (Math.random() - 0.5) * 1.3; t2.y += (Math.random() - 0.5) * 1.3; t2.z += (Math.random() - 0.5) * 1.3; t2.add(vel); ch.p[j] = t1.x; ch.p[j + 1] = t1.y; ch.p[j + 2] = t1.z; ch.v[j] = t2.x; ch.v[j + 1] = t2.y; ch.v[j + 2] = t2.z; ch.t[i] = Math.random() * 0.05; } }
    aPp.needsUpdate = aPt.needsUpdate = true;
  }

  // ======================================================================== cámara
  const cam3 = V(), ojo = V(), tm = V(); let botalon = 3.4;
  function mirarCamara(dt) {
    primera += ((state.view === 'casco' ? 1 : 0) - primera) * amort(0.14, dt); if (Math.abs(primera - (state.view === 'casco' ? 1 : 0)) < 0.002) primera = state.view === 'casco' ? 1 : 0;
    ojo.copy(F.ojo).applyQuaternion(q).add(pos); const resp = Math.sin(tiempo * 1.45) * 0.0035 + Math.sin(tiempo * 0.37) * 0.003; tm.set(Math.sin(tiempo * 0.61) * 0.003, resp, 0); if (state.bump > 0.01) { tm.x += (Math.random() - 0.5) * 0.035 * state.bump; tm.y += (Math.random() - 0.5) * 0.035 * state.bump; } ojo.add(tm.applyQuaternion(q));
    if (primera >= 1) { camera.position.copy(ojo); camera.quaternion.copy(q); }
    else { // tercera persona: el botalón se acorta si el casco estorba
      cam3.set(0.95, 0.78, 3.25).applyQuaternion(q); const L = cam3.length(); cam3.divideScalar(L); let d = 0.3; for (let i = 0; i < 24 && d < L; i++) { t1.copy(ojo).addScaledVector(cam3, d); const s = hull.sdf(t1); if (s < 0.22) break; d += Math.max(0.06, s * 0.85); } d = clamp(d - 0.1, 0.35, L); botalon += (d - botalon) * amort(d < botalon ? 0.05 : 0.35, dt); cam3.multiplyScalar(botalon * (1 - suave(primera))).add(ojo); camera.position.copy(cam3); camera.quaternion.copy(q);
    }
    camera.updateMatrixWorld(); aim.origin.copy(ojo); aim.direction.set(0, 0, -1).applyQuaternion(q);
  }

  // ======================================================================== estado
  const sala = A.sala, H = A.hatch;
  function anotar(dt) {
    const h = H.center; state.distHatch = pos.distanceTo(h); t1.subVectors(pos, h); const fuera = t1.dot(H.outward);
    state.inside = sala ? pos.x > sala.min.x - 0.2 && pos.x < sala.max.x + 0.2 && pos.y > sala.min.y - 0.2 && pos.y < sala.max.y + 0.2 && pos.z > sala.min.z - 0.2 && fuera < -0.35 : fuera < -0.35 && state.distHatch < 8;
    if (!state.tether.attached && fuera > 0.12 && state.distHatch < 6) enganchar(true); else if (state.tether.attached && state.inside) enganchar(false);
    esfuerzo += (Math.min(1, state.thrust.length() * 0.5 + (ag.r ? Math.abs(ag.v) * 0.6 : 0) + (state.bump > 0.2 ? 0.4 : 0)) - esfuerzo) * amort(1.5, dt); state.exertion = esfuerzo;
    if (state.consumir !== false) state.oxygenTime = Math.max(0, state.oxygenTime - dt * (1 + 0.35 * esfuerzo)); state.oxygen = state.oxygenTime / oxiTotal;
    if (state.oxygen < 0.15 && !avisoO2) { avisoO2 = true; emit('oxigenoBajo'); } else if (state.oxygen > 0.3) avisoO2 = false;
  }

  const eva = {
    state, input, aim, toolTip, object: astro, _lados: lados, _ag: ag,
    get enabled() { return enabled; }, get exertion() { return esfuerzo; }, get turning() { return giro; },
    setEnabled(b) { enabled = !!b; if (!enabled && ag.r) soltar(); },
    setView(v) { state.view = v === 'exterior' ? 'exterior' : 'casco'; },
    setLamp(b) { state.lamp = !!b; linterna.intensity = b ? 42 : 0; mLuzCasco.color.set(b ? 0xfff0dc : 0x3a3a44); if (b) mLuzCasco.color.multiplyScalar(3); },
    setTool(n) { herramienta = n || null; },
    carry(obj) { if (llevado && llevado.parent === llevar) llevar.remove(llevado); llevado = obj || null; if (obj) { llevar.add(obj); obj.position.set(0, 0, 0); obj.quaternion.identity(); } },
    teleport(p, mirarA) { pos.copy(p); vel.set(0, 0, 0); if (ag.r) soltar(); if (mirarA) { apuntarA(mirarA, qMeta); q.copy(qMeta); } ojo.copy(F.ojo).applyQuaternion(q).add(pos); if (state.tether.attached) { state.tether.attached = false; enganchar(true); } mirarCamara(1); posar(1); },
    lookAt(p) { apuntarA(p, qMeta); },
    setTetherAnchor(v) { state.tether.anchor.copy(v); },
    refill() { state.oxygenTime = oxiTotal; state.oxygen = 1; state.fuel = 1; sinProp = false; avisoO2 = false; },
    grab: asidero, release: () => soltar(false), attachTether: enganchar,
    on(n, f) { (ev[n] ||= []).push(f); return () => { const i = ev[n].indexOf(f); if (i >= 0) ev[n].splice(i, 1); }; },
    update(dt) {
      if (disposed) return; dt = clamp(dt, 0, 0.05); tiempo += dt; leerEntrada(dt); girar(dt); mover(dt); simularCable(dt); anotar(dt); mirarCamara(dt); rebotar(dt); posar(dt); soplar(dt); dibujarCable();
    },
    dispose() {
      if (disposed) return; disposed = true;
      removeEventListener('keydown', alPulsar); removeEventListener('keyup', alSoltar); removeEventListener('blur', alPerder); removeEventListener('mousemove', alMover); removeEventListener('pointerup', alSubir); dom?.removeEventListener('pointerdown', alBoton); dom?.removeEventListener('contextmenu', noMenu); document.removeEventListener('pointerlockchange', alBloqueo);
      if (movilPropio) movil?.dispose?.(); if (llevado) llevar.remove(llevado); scene.remove(astro, cable, chorros); geos.forEach(g => g.dispose()); [mTraje, mVisor, mLuzCasco, mTestigo, invisible, mC, mP].forEach(m => m.dispose()); gC.dispose(); gP.dispose(); linterna.dispose?.();
    },
  };
  eva.setLamp(false);
  return eva;
}
