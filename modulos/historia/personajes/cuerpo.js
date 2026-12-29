// cuerpo.js · Lo que comparten los personajes de la historia: huesos, piezas de instrumento antiguo, un ojo que mira y parpadea, una antena plegable y las cuatro cosas que hace cualquiera que está vivo.
import * as THREE from 'three';
import { deListas, torno, tubo, junta } from '../motor/formas.js';

export const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mez = (a, b, t) => a + (b - a) * t, suave = t => { t = lim(t); return t * t * (3 - 2 * t); }, hacia = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const Tr = (x, y, z, rx = 0, ry = 0, rz = 0, e = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(e) ? V(...e) : V(e, e, e));
/** Un hueso: se mueve a mano y arrastra lo que cuelga de él. */
export function hueso(padre, x = 0, y = 0, z = 0, nombre = '') { const o = new THREE.Object3D(); o.position.set(x, y, z); o.name = nombre; o.rotation.order = 'YXZ'; padre?.add(o); return o; }
/** Pone una pieza en un hueso. */
export function pon(h, geo, mat, en = null) { (h.userData.partes ||= []).push([geo, mat, en]); return h; }

/** Los materiales de un instrumento de hace mil ciclos: esmalte, latón, metal oscuro, cristal. */
export const ESMALTE = (color, extra = {}) => ({ tipo: 'liso', color, rugosidad: 0.34, metal: 0.03, ...extra }), OSCURO = { tipo: 'chapa', color: '#342b4c', rugosidad: 0.42, metal: 0.6 }, LATON = { tipo: 'latón', color: '#b78d48', rugosidad: 0.3, metal: 0.95 }, GOMA = { tipo: 'liso', color: '#201c2c', rugosidad: 0.8 }, LENTE = { tipo: 'vidrio', color: '#0c0919', rugosidad: 0.05, metal: 0 }, LUZ = (color, brillo = 2.4) => ({ tipo: 'liso', color, rugosidad: 0.4, brillo });
/** El color, más oscuro por abajo y con los cantos algo gastados: a una cosa pequeña le hace de sombra propia. */
export const usado = (hex, y0, y1, k = 0.4) => { const c = new THREE.Color(hex).convertLinearToSRGB(); return (x, y, z, nx, ny) => { const t = (1 - k) + k * suave((y - y0) / (y1 - y0)), a = t * (0.93 + 0.07 * Math.max(0, ny)); return [c.r * a, c.g * a, c.b * (a * 0.98 + 0.02)]; }; };

/** Prisma de `lados` caras planas con las esquinas matadas. perfil: [[apotema, y], …] de abajo arriba. Una cara mira a +Z. */
export function prisma(perfil, { lados = 6, bisel = 0.12, filo = 32, giro = 0 } = {}) {
  const S = [], m = Math.tan(Math.PI / lados); for (let i = 0; i < lados; i++) { const a = giro + i * TAU / lados, n = [Math.sin(a), Math.cos(a)], t = [Math.cos(a), -Math.sin(a)], h = m * (1 - bisel); for (const s of [-1, 1]) S.push([n[0] + t[0] * h * s, n[1] + t[1] * h * s, n[0], n[1]]); }
  const P = [], N = [], I = [], k = S.length, cos = Math.cos(filo * Math.PI / 180), tr = perfil.slice(1).map((p, i) => { const q = perfil[i], dx = p[0] - q[0], dy = p[1] - q[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
  tr.forEach((n, j) => { const a = perfil[j], b = perfil[j + 1], me = (x, y) => { if (!y || x[0] * y[0] + x[1] * y[1] < cos) return x; const u = x[0] + y[0], w = x[1] + y[1], l = Math.hypot(u, w) || 1; return [u / l, w / l]; }, na = me(n, tr[j - 1]), nb = me(n, tr[j + 1]), o = P.length / 3; for (let i = 0; i <= k; i++) { const s = S[i % k]; P.push(s[0] * a[0], a[1], s[1] * a[0], s[0] * b[0], b[1], s[1] * b[0]); N.push(s[2] * na[0], na[1], s[3] * na[0], s[2] * nb[0], nb[1], s[3] * nb[0]); } for (let i = 0; i < k; i++) { const q = o + i * 2; if (a[0] > 1e-6) I.push(q, q + 2, q + 1); if (b[0] > 1e-6) I.push(q + 1, q + 2, q + 3); } });
  return deListas(P, N, I);
}
/** Aro de latón con su moldura. */
export const aro = (r, y, g = 0.014, n = 40) => torno([[r - g, y - g * 0.6], [r + g * 0.4, y - g * 0.75], [r + g, y - g * 0.2], [r + g, y + g * 0.2], [r + g * 0.4, y + g * 0.75], [r - g, y + g * 0.6]], n, { filo: 50 });
/** El mismo aro para un cuerpo de caras planas. */
export const aroP = (r, y, g = 0.014, op) => prisma([[r - g, y - g * 0.6], [r + g * 0.4, y - g * 0.75], [r + g, y - g * 0.2], [r + g, y + g * 0.2], [r + g * 0.4, y + g * 0.75], [r - g, y + g * 0.6]], { filo: 50, ...op });
const remache = torno([[0.0075, 0], [0.0068, 0.003], [0.004, 0.0052], [0, 0.006]], 8, { filo: 80 }).rotateX(Math.PI / 2);
/** Remaches a lo largo de cada cara: r, la apotema; ys, a qué alturas; n por cara. */
export function remaches(r, ys, { lados = 6, n = 3, ancho = 0.8, giro = 0, e = 1 } = {}) { const l = [], h = Math.tan(Math.PI / lados) * r * ancho; for (const y of ys) for (let i = 0; i < lados; i++) for (let k = 0; k < n; k++) { const a = giro + i * TAU / lados, u = n > 1 ? (k / (n - 1) * 2 - 1) * h : 0; l.push([remache, Tr(Math.sin(a) * r + Math.cos(a) * u, y, Math.cos(a) * r - Math.sin(a) * u, 0, a, 0, e)]); } return junta(l); }
/** Una plancha fina de esquinas redondas y con el canto matado, centrada y mirando a +Z. */
export function placa(w, h, g = 0.012, r = 0.02, curva = 0) {
  const n = 5, c = []; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= n; i++) { const a = (a0 + i / n) * Math.PI / 2; c.push([sx * (w / 2 - r) + Math.cos(a) * r, sy * (h / 2 - r) + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); }
  const P = [], N = [], I = [], U = [], k = c.length, z = x => curva ? -x * x * curva : 0, b = Math.min(g * 0.5, 0.004), fila = (e, d, nz, nr) => { const o = P.length / 3; for (const p of c) { const x = p[0] - p[2] * e, y = p[1] - p[3] * e; P.push(x, y, d + z(x)); const l = Math.hypot(nr, nz) || 1; N.push(p[2] * nr / l + (curva ? 2 * x * curva * nz : 0), p[3] * nr / l, nz / l); U.push(x / w + 0.5, y / h + 0.5); } return o; };
  const f0 = fila(b, 0, 1, 0), m = P.length / 3; P.push(0, 0, 0); N.push(0, 0, 1); U.push(0.5, 0.5); for (let i = 0; i < k; i++) I.push(m, f0 + i, f0 + (i + 1) % k); const cose = (a, q) => { for (let i = 0; i < k; i++) { const j = (i + 1) % k; I.push(a + i, q + i, a + j, a + j, q + i, q + j); } }; cose(fila(b, 0, 1, 0.4), fila(0, -b, 0.4, 1)); cose(fila(0, -b, 0, 1), fila(0, -g, 0, 1)); const geo = deListas(P, N, I); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return geo;
}

/** Un ojo: tubo de latón, lente oscura, un iris que brilla y dos párpados. Mira a +Z. Devuelve huesos y `abre` (0 cerrado, 1 abierto). */
export function ponOjo(padre, x, y, z, { r = 0.085, color = '#ffd9a0', tubo: largo = 0.07, cuerpo = OSCURO, parpado = '#e9e2f5', pestañas = false } = {}) {
  const h = hueso(padre, x, y, z, 'ojo'), g = hueso(h, 0, 0, 0, 'globo'), giro = Math.PI / 2;
  pon(h, torno([[r * 1.02, -largo], [r * 1.12, -largo], [r * 1.12, -0.006], [r * 1.2, 0], [r * 1.2, 0.012], [r * 1.12, 0.02], [r * 1.0, 0.012]], 40).rotateX(giro), cuerpo); pon(h, torno([[r * 1.13, -0.002], [r * 1.235, 0.001], [r * 1.235, 0.011], [r * 1.13, 0.019]], 44).rotateX(giro), LATON); pon(h, torno([[r * 1.0, -largo * 0.7], [r * 1.14, -largo * 0.72], [r * 1.14, -largo * 0.55]], 36).rotateX(giro), LATON);
  pon(g, new THREE.SphereGeometry(r, 36, 22), LENTE); const iris = hueso(g, 0, 0, 0, 'iris'), R = r * 1.003, casq = (a0, a1, n = 40) => { const p = []; for (let i = 0; i <= 6; i++) { const a = mez(a0, a1, i / 6); p.push([Math.sin(a) * R, Math.cos(a) * R]); } return torno(p.reverse(), n, { filo: 60 }).rotateX(giro); };
  pon(iris, casq(0.24, 0.44), LUZ(color, 2)); pon(iris, casq(0.02, 0.07, 16), LUZ(color, 2.6)); const brillo = hueso(g); pon(brillo, new THREE.SphereGeometry(r * 0.085, 10, 8), LUZ('#ffffff', 1.8), Tr(r * 0.36, r * 0.42, r * 0.8)); pon(brillo, new THREE.SphereGeometry(r * 0.04, 8, 6), LUZ('#ffffff', 1.4), Tr(-r * 0.3, -r * 0.3, r * 0.9));
  // párpados: dos medias cáscaras que se cierran como un obturador
  const cas = s => { const n = 18, m = 9, P = [], N = [], I = [], q = r * 1.075; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = j / m * Math.PI / 2, b = i / n * Math.PI, d = [Math.cos(b), Math.sin(b) * Math.sin(a) * s, Math.sin(b) * Math.cos(a)]; P.push(d[0] * q, d[1] * q, d[2] * q); N.push(...d); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; s > 0 ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c); } return deListas(P, N, I); };
  const pa = hueso(g, 0, 0, 0, 'parpado'), pb = hueso(g, 0, 0, 0, 'parpado'), mp = { ...ESMALTE(parpado), dosCaras: true }; pon(pa, cas(1), mp); pon(pb, cas(-1), mp); pon(pa, tubo(Array.from({ length: 13 }, (_, i) => { const b = i / 12 * Math.PI; return [Math.cos(b) * r * 1.08, 0, Math.sin(b) * r * 1.08]; }), r * 0.03, { lados: 6, trozos: 26 }), LATON);
  const o = { h, g, iris, pa, pb, k: 1, abre(k) { o.k = k; pa.rotation.x = -mez(0.02, 1.15, lim(k)); pb.rotation.x = mez(0.02, 1.0, lim(k)); }, giraA(yaw, pitch) { g.rotation.set(-pitch, yaw, 0); } }; o.abre(1); return o;
}

/** Antena plegable de tres tramos con una luz en la punta. `k` de 0 (recogida) a 1. */
export function ponAntena(padre, x, y, z, { largo = 0.45, grueso = 0.009, color = '#ffd9a0', tramos = 3, inclina = 0, bola = 0.018 } = {}) {
  const base = hueso(padre, x, y, z, 'antena'); base.rotation.x = -inclina; pon(base, torno([[0.03, -0.004], [0.032, 0.008], [0.02, 0.02], [0.014, 0.034], [0, 0.036]], 20), LATON); const L = largo / tramos, hs = []; let p = base; for (let i = 0; i < tramos; i++) { const h = hueso(p, 0, i ? L : 0.02, 0), g = grueso * (1 - i * 0.24); pon(h, new THREE.CylinderGeometry(g * 0.9, g, L, 10).translate(0, L / 2, 0), i % 2 ? OSCURO : LATON); pon(h, new THREE.SphereGeometry(g * 1.5, 12, 8), LATON); hs.push(h); p = h; }
  const punta = hueso(p, 0, L + bola * 0.5, 0, 'punta'); pon(punta, new THREE.SphereGeometry(bola, 16, 12), LUZ(color, 2.6)); pon(p, torno([[bola * 0.5, L - 0.012], [bola * 0.9, L - 0.006], [bola * 0.7, L + 0.006]], 14), LATON);
  const a = { base, hs, punta, k: 1, fx: 0, fz: 0, vx: 0, vz: 0, L: largo, pon(k) { a.k = k; }, paso(dt, ax, az) { a.vx += (-190 * a.fx - 8 * a.vx - ax) * dt; a.fx = lim(a.fx + a.vx * dt, -0.5, 0.5); a.vz += (-190 * a.fz - 8 * a.vz - az) * dt; a.fz = lim(a.fz + a.vz * dt, -0.5, 0.5); hs.forEach((h, i) => { const q = 1 - a.k; h.rotation.set((i % 2 ? -1 : 1) * q * (i ? 2.75 : 1.45) + a.fx * (0.4 + i * 0.4), 0, a.fz * (0.4 + i * 0.4)); }); } }; return a;
}

/** El nombre pintado a mano: cada letra a su aire. Para una `placa(w, h)`. */
export function nombre(S, texto, w, h, { color = '#4a3a86', fondo = null, px = 300, tam = 0.74, brillo = 0, tuerce = 1, subraya = true } = {}) {
  const a = S.azar(texto), W = Math.round(w * px), H = Math.round(h * px);
  return S.lamina(W, H, (g, cw, ch) => { if (fondo) { g.fillStyle = fondo; g.fillRect(-2, -2, cw + 4, ch + 4); } g.fillStyle = color; g.strokeStyle = color; let t = ch * tam; const f = () => { g.font = `italic 700 ${t}px "Exo 2", system-ui, sans-serif`; }; f(); const an = g.measureText(texto).width * 1.06; if (an > cw * 0.92) { t *= cw * 0.92 / an; f(); } g.textBaseline = 'middle'; g.textAlign = 'left'; let x = cw / 2 - g.measureText(texto).width * 0.53; for (const l of texto) { g.save(); const q = g.measureText(l).width; g.translate(x + q / 2, ch * 0.47 + (a() - 0.5) * t * 0.13 * tuerce); g.rotate((a() - 0.5) * 0.16 * tuerce); g.globalAlpha = 0.86 + a() * 0.14; g.textAlign = 'center'; g.fillText(l, 0, 0); g.lineWidth = t * 0.03; g.strokeText(l, 0, 0); g.restore(); x += q * 1.06; } if (subraya) { g.globalAlpha = 0.8; g.lineCap = 'round'; g.lineWidth = Math.max(1.4, t * 0.055); g.beginPath(); g.moveTo(cw * 0.16, ch * 0.88); g.quadraticCurveTo(cw * 0.5, ch * (0.8 + a() * 0.1), cw * 0.84, ch * 0.86); g.stroke(); } }, { rugosidad: 0.55, opacidad: 1, color: fondo ? undefined : '#ffffff', brillo });
}

/**
 * La vida de una sonda: mira, parpadea, respira, habla y hace gestos. Quien la construye le pasa sus huesos:
 *   { raiz, cuerpo (sube y baja), cabeza (gira), ojos: [ponOjo…], antena, luces: [huesos con brillo], quien }
 */
export function vida(S, o, P) {
  const { raiz, cuerpo, cabeza, ojos, antena, luces = [], quien, giro = 1.0, alza = 0.55, vaiven = 0.008, sentido = V(0, 0.9, 0) } = P, y0 = cuerpo.position.y, az = S.azar(quien.nombre), cen = V(), dif = V(), q = new THREE.Quaternion(), antes = V(), vel = V(), vel0 = V();
  let yaw = 0, pitch = 0, oy = 0, op = 0, t = az() * 20, parp = 2 + az() * 3, pk = 0, obj = null, casa = null, ge = null, gt = 0, habla = 0, hk = 0, salta = 0, miraT = 0, mx = 0, my = 0, listo = false, fuera = false; // fuera: ya no se la ve y su luz propia, tampoco
  Object.assign(o, {
    raiz, quien, abierto: 1, ventana: P.ventana ?? null, luz: 1, visible: true,
    /** Mira despacio hacia un punto (x, y, z, o un Vector3, o algo que se mueve). Con null vuelve a lo suyo: a la ventana, si el sitio la tiene. */
    mirar(x, y, z) { obj = x === null || x === undefined ? null : x.isObject3D ? x : x.isVector3 ? x : typeof x === 'object' ? V(x.x, x.y, x.z) : V(x, y, z); return o; },
    /** 'si', 'no', 'salto', 'susto', 'saludo', 'duda'. Devuelve los segundos que dura. */
    gesto(n) { ge = n; gt = 0; return DURA[n] ?? 0.9; },
    /** La deja en un sitio: { x, y, z, ry }. */
    en(p) { raiz.position.set(p.x ?? raiz.position.x, p.y ?? raiz.position.y, p.z ?? raiz.position.z); if (p.ry !== undefined) raiz.rotation.y = p.ry; return o; },
    /** Se gira entera hacia un punto. Promesa. */
    encara(p, seg = 1.1) { const a = raiz.rotation.y, b = Math.atan2(p.x - raiz.position.x, p.z - raiz.position.z), d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return S.anima(seg, k => { raiz.rotation.y = a + d * k; }); },
    /** Va a un punto en línea recta, a su manera. Promesa. */
    ve(p, vMax = 0.8) { const a = raiz.position.clone(), b = V(p.x, p.y ?? a.y, p.z), d = a.distanceTo(b); return o.encara(b, 0.5).then(() => S.anima(Math.max(0.4, d / vMax), k => { raiz.position.lerpVectors(a, b, k); o.anda?.(d * k); })); },
    /** Va por varios puntos sin pararse en ninguno: escaleras, senderos. `alPasar(i)` avisa al llegar a cada uno. Promesa. */
    recorre(l, { v = 0.9, alPasar = null, giro = 5 } = {}) { const L = l.map(p => V(p.x, p.y ?? raiz.position.y, p.z)); return new Promise(ok => { let i = 0, vel = 0, va = 0; o.anda?.(0); const q = S.cada(dt => { vel += ((i >= L.length - 1 ? Math.min(v, raiz.position.distanceTo(L[i]) * 2.4 + 0.12) : v) - vel) * (1 - Math.exp(-dt * 4)); let s = vel * dt; const p = raiz.position; while (i < L.length) { const d = p.distanceTo(L[i]); if (s < d - 1e-4) break; s -= d; p.copy(L[i]); alPasar?.(i); i++; } if (i >= L.length) { q(); return ok(); } dif.subVectors(L[i], p); const d = dif.length(), h = Math.hypot(dif.x, dif.z); if (h > 0.02) { const y = Math.atan2(dif.x, dif.z), a = raiz.rotation.y; raiz.rotation.y = a + Math.atan2(Math.sin(y - a), Math.cos(y - a)) * (1 - Math.exp(-dt * giro)); } p.addScaledVector(dif, s / d); o.anda?.(va += vel * dt); }); }); },
    paso,
  }); Object.defineProperty(o, 'cara', { get: () => cabeza.getWorldPosition(new THREE.Vector3()), configurable: true, enumerable: true });
  function paso(dt) {
    t += dt; const f = o.figura; if (f) f.visible = o.visible; if (!o.visible) { if (!fuera) { fuera = true; P.paso?.(0, t, { habla: 0, pulso: 0 }); } return; } fuera = false; const callada = !(S.quienHabla?.() === quien); habla = hacia(habla, callada ? 0 : 1, 9, dt); hk += dt * (7 + 5 * Math.sin(t * 2.3)); const pulso = habla * (0.5 + 0.5 * Math.sin(hk * 2.1)) * (0.6 + 0.4 * Math.sin(hk * 0.9));
    // a dónde mira
    raiz.updateWorldMatrix(true, false); let ob = obj; if (!ob && o.ventana) ob = casa ||= V(...o.ventana).normalize(); cabeza.getWorldPosition(cen); let wy = 0, wp = 0; if (ob) { if (ob.isObject3D) ob.getWorldPosition(dif).sub(cen); else if (ob === casa) dif.copy(casa); else dif.copy(ob).sub(cen); raiz.getWorldQuaternion(q).invert(); dif.applyQuaternion(q); wy = Math.atan2(dif.x, dif.z); wp = Math.atan2(dif.y, Math.hypot(dif.x, dif.z)); if (ob === casa && Math.abs(wy) > 2.4) { wy = 0; } }
    if ((miraT -= dt) <= 0) { miraT = 0.7 + az() * 2.4; mx = (az() - 0.5) * (ob ? 0.16 : 0.5); my = (az() - 0.5) * (ob ? 0.1 : 0.24); }
    const ly = lim(wy, -giro, giro), lp = lim(wp, -alza, alza); yaw = hacia(yaw, ly * 0.8 + mx * 0.3, P.lenta ?? 3.2, dt); pitch = hacia(pitch, lp * 0.75 + my * 0.3, P.lenta ?? 3.2, dt); oy = hacia(oy, lim(wy - yaw, -0.5, 0.5) + mx, 12, dt); op = hacia(op, lim(wp - pitch, -0.4, 0.4) + my, 12, dt);
    // gestos
    let gx = 0, gy = 0, gz = 0, bote = 0, ab = 1, ay = 0; if (ge) { gt += dt; const D = DURA[ge] ?? 0.9, k = gt / D, e = Math.sin(Math.PI * lim(k)); if (ge === 'si') gx = Math.sin(k * TAU * 2) * 0.17 * e; else if (ge === 'no') gy = Math.sin(k * TAU * 2.2) * 0.3 * e; else if (ge === 'salto') { bote = Math.abs(Math.sin(k * Math.PI * 2)) * 0.09 * (1 - k * 0.4); } else if (ge === 'susto') { bote = Math.sin(Math.PI * lim(k * 3)) * 0.1; ab = 1.25; gx = -0.16 * e; ay = 3; } else if (ge === 'saludo') { gz = Math.sin(k * TAU * 1.5) * 0.2 * e; } else if (ge === 'duda') { gz = 0.24 * e; } if (gt >= D) ge = null; }
    cabeza.rotation.set(-pitch + gx + pulso * 0.05, yaw + gy, gz); cuerpo.position.y = y0 + (P.flota ? Math.sin(t * 1.1) * 0.03 : Math.sin(t * 1.7) * vaiven) + bote + pulso * 0.006;
    // parpadeo
    if ((parp -= dt) <= 0) { parp = az() < 0.2 ? 0.22 : 2.4 + az() * 4.5; pk = 1; } pk = Math.max(0, pk - dt / 0.17); const c = pk > 0 ? Math.sin(Math.PI * pk) : 0; ojos.forEach((j, i) => { j.abre(Math.min(1.2, o.abierto * ab) * (1 - c)); j.giraA(oy + (ojos.length > 1 ? (i ? 0.02 : -0.02) : 0), op); j.iris.scale.setScalar(1 + pulso * 0.1 + (ge === 'susto' ? 0.16 : 0)); j.iris.userData.brillo = o.luz * (0.85 + 0.15 * Math.sin(t * 1.3) + pulso * 0.8); });
    if (antena) { antena.punta.getWorldPosition(dif); if (!listo) { antes.copy(dif); listo = true; } vel.subVectors(dif, antes).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 6); antes.copy(dif); const ax = (vel.z - vel0.z) / Math.max(dt, 1e-3), aa = (vel.x - vel0.x) / Math.max(dt, 1e-3); vel0.copy(vel); antena.paso(Math.min(dt, 0.033), lim(-ax * 0.5, -30, 30) + ay * 6 * Math.sin(t * 40), lim(aa * 0.5, -30, 30)); antena.punta.userData.brillo = o.luz * (0.35 + 0.25 * Math.sin(t * 2.1) + pulso * 1.5); }
    luces.forEach((l, i) => { l.userData.brillo = o.luz * (l.userData.fijo ?? (0.55 + 0.35 * Math.sin(t * 1.4 + i * 1.7))) + pulso * 0.9; }); if (quien.voz) quien.voz.en = cen; P.paso?.(dt, t, { habla, pulso });
  }
  return o;
}
const DURA = { si: 1.0, no: 1.15, salto: 0.85, susto: 0.9, saludo: 1.5, duda: 1.4 };
