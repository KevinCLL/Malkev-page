// andares.js · Andar por un mundo de cuatrocientos metros con dos centésimas de gravedad: pasos largos, saltos que duran medio minuto y ninguna forma de caerse.
//   Espacio apretado carga el salto; al soltarlo se sale hacia donde se mira. En el aire, las teclas de andar dan soplidos y Ctrl o C baja antes.
//   Los farallones son paredes: andando contra ellos se trepan, y arriba se pasa el filo de un saltito.
import * as THREE from 'three';
import { CENTRO, G, piso, vertical } from './forma.js';
import { alturaRoca } from './rocas.js';
import { OJO } from '../../motor/capitan.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const V_MIN = 0.85, V_MAX = 3.35;

/** `rocas` y `hojas`: las de rocas.js, medidas desde el centro del cometa. `topes`: bolas en el mundo, { x, y, z, r }. */
export function crearAndares(S, { R, rocas = [], hojas = [], topes = [] }) {
  const [CX, CY, CZ] = CENTRO, u3 = [0, 1, 0], casillas = new Map(), clave = (x, y, z) => ((x + 512) >> 3) * 16384 + ((y + 512) >> 3) * 128 + ((z + 512) >> 3), guarda = (p, r, q) => { const v = new Set(), n = Math.ceil(r / 8); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) v.add(clave(p[0] + lim(i * 8, -r, r), p[1] + lim(j * 8, -r, r), p[2] + lim(k * 8, -r, r))); for (const c of v) { let L = casillas.get(c); if (!L) casillas.set(c, L = { rocas: [], hojas: [] }); (q.H ? L.hojas : L.rocas).push(q); } }; for (const q of rocas) guarda(q.c, q.w + 0.9, q); for (const q of hojas) guarda(q.p, Math.max(q.H, 1.2), q);
  const A = { up: V3(0, 1, 0), carga: 0, aire: 0, metros: 0, vuelo: null, pared: false, andar: 2.3, correr: 3.7, fuerzas: null, meta: null, chorro: null, alRozar: null, alSaltar: null, alCaer: null, aro: V3(), hayAro: 0, quieto: 0, libre: true, fuerzaSalto: 1, frente: V3(0, 0, -1), derecha: V3(1, 0, 0), baja: 0, fase: 0 };
  const nor = V3(), f = V3(), r = V3(), want = V3(), a = V3(), b = V3(), q = new THREE.Quaternion(), desde = V3(), t1 = V3(), t2 = V3(), p = V3(), v = V3(), sal = V3(), emp = V3();
  /** Altura sobre el suelo (o sobre una roca) a lo largo de la vertical. Deja la vertical en u3. Se baja (o se sube) a pasos hasta cruzar el suelo y se afina entre los dos últimos: junto a un farallón no vale ir a ojo. Con `aojo`, lejos del suelo basta con un número parecido. */
  function altura(x, y, z, conRocas = true, aojo = false) {
    x -= CX; y -= CY; z -= CZ; vertical(x, y, z, u3); const ux = u3[0], uy = u3[1], uz = u3[2], F = h => { const X = x - ux * h, Y = y - uy * h, Z = z - uz * h; return Math.sqrt(X * X + Y * Y + Z * Z) - piso(R, X, Y, Z); }; let h = 0, e = F(0);
    if (aojo && e > 5) return e * Math.max(0.3, (x * ux + y * uy + z * uz) / Math.sqrt(x * x + y * y + z * z));
    if (Math.abs(e) > 0.002) { const s = e > 0 ? 1 : -1; let a = 0, Fa = e, k = 0; for (; k < 48; k++) { h = a + s * Math.max(Math.abs(Fa) * 0.8, 0.03 + 0.01 * k); e = F(h); if (e * s <= 0.002) break; a = h; Fa = e; if (h < -1.5) return h; } if (k > 47) return h; let b = h, Fb = e; for (k = 0; k < 14 && Math.abs(e) > 0.002; k++) { h = k % 3 === 2 ? (a + b) / 2 : a + (b - a) * Fa / (Fa - Fb); e = F(h); if (e * s > 0) { a = h; Fa = e; } else { b = h; Fb = e; } } }
    if (conRocas) { const L = casillas.get(clave(x, y, z)); if (L) for (const q of L.rocas) { const dx = x - q.c[0], dy = y - q.c[1], dz = z - q.c[2], U = q.u, X = q.X, Z = q.Z, e = dx * U[0] + dy * U[1] + dz * U[2] - alturaRoca(q, dx * X[0] + dy * X[1] + dz * X[2], dx * Z[0] + dy * Z[1] + dz * Z[2]); if (e < h && e > -0.55) h = e; } } return h;
  }
  /** La cuesta: hacia dónde sube el suelo y cuánto. */
  function cuesta(P, up) { t1.set(up.y, -up.x, 0); if (t1.lengthSq() < 0.05) t1.set(0, up.z, -up.y); t1.normalize(); t2.crossVectors(up, t1); const e = 0.55, h1 = altura(P.x + t1.x * e, P.y + t1.y * e, P.z + t1.z * e, false) - altura(P.x - t1.x * e, P.y - t1.y * e, P.z - t1.z * e, false), h2 = altura(P.x + t2.x * e, P.y + t2.y * e, P.z + t2.z * e, false) - altura(P.x - t2.x * e, P.y - t2.y * e, P.z - t2.z * e, false); return sal.copy(t1).multiplyScalar(-h1 / (2 * e)).addScaledVector(t2, -h2 / (2 * e)); }
  /** Lo que hay de un punto al suelo, por el radio: negativo, dentro. Así se tocan las paredes, que a veces se vencen hacia fuera. */
  const alla = V3(), RONDA = Array.from({ length: 8 }, (_, k) => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]), BRAZO = 0.32, fondo = (P, e, k, l, u, F, D) => { const [i, j] = RONDA[k], x = P.x + u.x * e + (F.x * i + D.x * j) * l - CX, y = P.y + u.y * e + (F.y * i + D.y * j) * l - CY, z = P.z + u.z * e + (F.z * i + D.z * j) * l - CZ; return Math.sqrt(x * x + y * y + z * z) - piso(R, x, y, z); };
  /** Hacia dónde se sale de una pared (en t1), y cuánto de `vel` se llevaba contra ella. Se mira alrededor de un punto a `e` metros del suelo, con la vertical `up` de allí. */
  const ex = V3(), ez = V3(), hueco = (x, y, z) => Math.sqrt(x * x + y * y + z * z) - piso(R, x, y, z);
  function rebota(P, vel, e, up) { ex.set(up.y, -up.x, 0); if (ex.lengthSq() < 0.05) ex.set(0, up.z, -up.y); ex.normalize(); ez.crossVectors(up, ex); const X = P.x + up.x * e - CX, Y = P.y + up.y * e - CY, Z = P.z + up.z * e - CZ; t1.set(0, 0, 0); for (const [i, j] of RONDA) { const d = lim(hueco(X + (ex.x * i + ez.x * j) * 0.8, Y + (ex.y * i + ez.y * j) * 0.8, Z + (ex.z * i + ez.z * j) * 0.8), -1, 1); t1.addScaledVector(ex, i * d).addScaledVector(ez, j * d); } const l = t1.length(); if (l < 1e-3) return 0; t1.divideScalar(l); const vn = -vel.dot(t1); if (vn > 0) vel.addScaledVector(t1, vn * 1.1); return Math.max(0, vn); }
  /** Con los brazos extendidos en ocho direcciones, a la altura de la rodilla y a la de los ojos: lo que quede dentro del hielo, fuera. `u`, `F` y `D`: arriba, delante y a la derecha. Deja en `m` hacia dónde está la pared, y en `pega` si se toca. */
  const mur = V3(), DOS = [0.5, 1.5], TRES = [0.12, 0.5, 1.5]; let pega = false; function roza(P, vel, u, F, D, L, m) {
    let da = 0; pega = false; m.set(0, 0, 0); for (let vez = 0; vez < 2; vez++) { let peor = 0, cual = 0; for (const e of L) { if (fondo(P, e, 0, 0, u, F, D) < 0) { const vn = rebota(P, vel, e, u); P.addScaledVector(t1, 0.12); m.addScaledVector(t1, -1); pega = true; da = Math.max(da, vn); continue; } for (let k = 0; k < 8; k++) { if (fondo(P, e, k, BRAZO + 0.1, u, F, D) >= 0) continue; if (!vez) { pega = true; m.addScaledVector(F, RONDA[k][0]).addScaledVector(D, RONDA[k][1]); } if (fondo(P, e, k, BRAZO, u, F, D) >= 0) continue; let a = 0, b = BRAZO; for (let n = 0; n < 5; n++) { const q = (a + b) / 2; if (fondo(P, e, k, q, u, F, D) >= 0) a = q; else b = q; } if (BRAZO - a > peor) { peor = BRAZO - a; cual = k; } } }
      if (!peor) break; b.copy(F).multiplyScalar(RONDA[cual][0]).addScaledVector(D, RONDA[cual][1]); P.addScaledVector(b, -peor); const vn = vel.dot(b); if (vn > 0) { vel.addScaledVector(b, -vn); da = Math.max(da, vn); } } if (pega) m.normalize(); return da;
  }
  const palpa = (c, L = DOS) => { const da = roza(c.pos, c.vel, A.up, f, r, L, mur); A.pared = pega; return da; };
  /** ¿Se anda contra la pared que se toca? Deja en b hacia dónde se quiere ir. */
  const aprieta = (o, m) => m > 0.1 && A.pared && b.copy(f).multiplyScalar(o.y / m).addScaledVector(r, o.x / m).dot(mur) > 0.35;
  function ejes(c) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw); f.set(-s, 0, -k).applyQuaternion(c.base); r.set(k, 0, -s).applyQuaternion(c.base); }
  /** Hacia dónde saldría el salto con lo que hay cargado. */
  function impulso(c, o, k, s) {
    const m = Math.hypot(o.x, o.y), E = 0.80 + 0.55 * suave(0.35, 1.25, c.pitch), v0 = (V_MIN + (V_MAX - V_MIN) * Math.pow(k, 0.85)) * A.fuerzaSalto; ejes(c); if (m > 0.25) s.copy(f).multiplyScalar(o.y / m).addScaledVector(r, o.x / m); else s.copy(f); s.multiplyScalar(Math.cos(E)).addScaledVector(A.up, Math.sin(E)).multiplyScalar(v0); return s;
  }
  /** Dónde y cuándo se caería saliendo de `P0` con `V0`. Donde los brazos vayan a tocar una pared, se vuelve un paso atrás y se sigue despacio, tocándola igual que de verdad. */
  const p1 = V3(), v1 = V3(), pf = V3(), pd = V3(), pm = V3(), marco = () => { alla.set(u3[0], u3[1], u3[2]); pf.copy(v).addScaledVector(alla, -v.dot(alla)); if (pf.lengthSq() < 1e-4) { pf.set(alla.y, -alla.x, 0); if (pf.lengthSq() < 0.05) pf.set(0, alla.z, -alla.y); } pd.crossVectors(pf.normalize(), alla); }, roce = () => { marco(); if (fondo(p, 0.5, 0, 0, alla, pf, pd) < 0) return true; for (const e of DOS) for (let k = 0; k < 8; k += k ? 4 : 2) if (fondo(p, e, k, BRAZO + 0.1, alla, pf, pd) < 0) return true; return false; };
  function prever(P0, V0, s, maximo = 150) {
    p.copy(P0); v.copy(V0); let t = 0, paso = 0, cerca = 0; const cae = m => { v.x -= u3[0] * m; v.y -= u3[1] * m; v.z -= u3[2] * m; };
    for (let k = 0; k < 600 && t < maximo; k++) {
      let h = altura(p.x, p.y, p.z, k > 6, true); cae(G * paso / 2);
      if (k > 1 && cerca <= 0 && h < 16 && roce()) { p.copy(p1); v.copy(v1); t -= paso; cerca = 0.8; altura(p.x, p.y, p.z, false, true); }
      if (cerca > 0) { marco(); roza(p, v, alla, pf, pd, DOS, pm); cerca = pega ? 0.8 : cerca - paso; h = altura(p.x, p.y, p.z, k > 6); }
      if (k > 1 && h <= 0.015 && v.x * u3[0] + v.y * u3[1] + v.z * u3[2] < 0.02) { s.copy(p); s.x -= u3[0] * h; s.y -= u3[1] * h; s.z -= u3[2] * h; return t; }
      if (k > 1 && h < 0) { alla.set(u3[0], u3[1], u3[2]); p.addScaledVector(alla, -h); pm.copy(alla).sub(cuesta(p, alla)).normalize(); const vn = v.dot(pm); if (vn < 0) v.addScaledVector(pm, -vn * 1.05); u3[0] = alla.x; u3[1] = alla.y; u3[2] = alla.z; h = 0; }   // un salto contra una cuesta la sube resbalando
      paso = cerca > 0 ? 0.06 : lim(h / 4, 0.12, 0.4); p1.copy(p); v1.copy(v); cae(G * paso / 2); p.addScaledVector(v, paso); t += paso;
    } return -1;
  }
  /** Lo que no se atraviesa: la Libélula, los costados de las rocas y las cuchillas de hielo. */
  let toca = 0; function choca(c, h) {
    const P = c.pos, fuera = (k, tope = 0.3) => { P.addScaledVector(b, Math.min(k, tope)); const n = c.vel.dot(b); if (n < 0) c.vel.addScaledVector(b, -n); return -n; };
    for (const t of topes) for (const e of [0.35, 1.2]) { b.set(P.x + A.up.x * e - t.x, P.y + A.up.y * e - t.y, P.z + A.up.z * e - t.z); const d = b.length(), k = t.r + 0.33 - d; if (k > 0 && d > 1e-3) { b.divideScalar(d); if (c.enSuelo) b.addScaledVector(A.up, -b.dot(A.up)).normalize(); fuera(k); } }
    const x = P.x - CX, y = P.y - CY, z = P.z - CZ, L = casillas.get(clave(x, y, z)); toca -= h; if (!L) return;
    for (const q of L.rocas) { const dx = x - q.c[0], dy = y - q.c[1], dz = z - q.c[2], U = q.u, X = q.X, Z = q.Z, s = dx * U[0] + dy * U[1] + dz * U[2]; if (s > q.alto - 0.55 || s < -q.r - 2) continue; const a = dx * X[0] + dy * X[1] + dz * X[2], e = dx * Z[0] + dy * Z[1] + dz * Z[2], d = Math.hypot(a, e) || 1e-3; if (d > q.w + 0.4) continue; let k = 0; while (k < 0.35 && alturaRoca(q, a * Math.max(0, d + k - 0.34) / d, e * Math.max(0, d + k - 0.34) / d) - s > 0.55) k += 0.05; if (k > 0) { b.set(X[0] * a + Z[0] * e, X[1] * a + Z[1] * e, X[2] * a + Z[2] * e).divideScalar(d); fuera(k, h * 9); } }
    for (const q of L.hojas) { const dx = x - q.p[0], dy = y - q.p[1], dz = z - q.p[2], U = q.u, W = q.w, s = dx * U[0] + dy * U[1] + dz * U[2]; if (s > q.H * 0.86 || s < -1.4) continue; const a = dx * W[0] + dy * W[1] + dz * W[2], m = q.W * 0.46 * Math.pow(1 - Math.max(0, s) / q.H, 0.7), g = a - lim(a, -m, m), nx = U[1] * W[2] - U[2] * W[1], ny = U[2] * W[0] - U[0] * W[2], nz = U[0] * W[1] - U[1] * W[0], n = dx * nx + dy * ny + dz * nz, d = Math.hypot(g, n), k = 0.36 - d; if (k <= 0) continue; if (d > 1e-3) b.set(W[0] * g + nx * n, W[1] * g + ny * n, W[2] * g + nz * n).divideScalar(d); else b.set(nx, ny, nz); const f = fuera(k, h * 9); if (f > 0.25 && toca <= 0) { toca = 0.5; A.alRozar?.(q, f); } }
  }
  function salta(c, V0, motivo = 'salto') { c.vel.copy(V0); c.enSuelo = false; A.aire = 0; desde.copy(c.pos); A.vuelo = motivo; c.pos.addScaledVector(A.up, 0.02); A.alSaltar?.({ motivo, v: V0.length() }); }
  let zancada = 0, mano = 0; const TREPA = 1.9, traga = (c, m) => { if (m > 0) c.hundido = Math.max(-0.7, c.hundido - m); };   // lo que el suelo sube de golpe lo tragan las rodillas, no los ojos
  A.paso = (dt, o, c) => {
    quien = c;
    if (!A.listo) { A.listo = true; altura(c.pos.x, c.pos.y, c.pos.z); a.set(...u3); q.setFromUnitVectors(A.up, a); c.base.premultiply(q); A.up.copy(a); c.enSuelo = true; }
    if (!A.libre) { c.vel.set(0, 0, 0); c.rapidez = 0; return; }
    const n = Math.max(1, Math.ceil(dt / 0.0125)), h = dt / n; for (let i = 0; i < n; i++) {
      const alt = altura(c.pos.x, c.pos.y, c.pos.z); a.set(u3[0], u3[1], u3[2]); q.setFromUnitVectors(A.up, b.copy(A.up).lerp(a, 1 - Math.exp(-h * 7)).normalize()); c.base.premultiply(q).normalize(); A.up.copy(b); ejes(c); const m = Math.hypot(o.x, o.y), k = m > 1 ? 1 / m : 1;
      emp.set(0, 0, 0); const sopla = A.fuerzas ? A.fuerzas(c.pos, c.vel, emp, c.enSuelo) : 0;
      if (c.enSuelo) {
        if (sopla > 0.4) { salta(c, b.copy(c.vel).addScaledVector(emp, 0.1), 'chorro'); continue; }
        const g = cuesta(c.pos, A.up), s = g.length(); want.copy(f).multiplyScalar(o.y * k).addScaledVector(r, o.x * k).multiplyScalar(o.corre ? A.correr : A.andar); const sube = s > 1e-4 ? want.dot(g) / s : 0; if (sube > 0) want.addScaledVector(g, -sube / s * suave(0.75, 1.5, s)); want.multiplyScalar(1 / (1 + 0.35 * Math.max(0, sube) * s)); if (A.carga > 0) want.multiplyScalar(0.35);
        c.vel.lerp(want, 1 - Math.exp(-h * (m > 0.1 ? 3.4 : 4.5))); c.vel.addScaledVector(A.up, -c.vel.dot(A.up)); c.pos.addScaledVector(c.vel, h); palpa(c); if (A.carga === 0 && aprieta(o, m)) { c.enSuelo = false; A.aire = 0; desde.copy(c.pos); A.vuelo = 'trepa'; c.vel.copy(A.up).multiplyScalar(0.7); continue; } const d = altura(c.pos.x, c.pos.y, c.pos.z);
        if (d > 0.9) { c.enSuelo = false; A.aire = 0; desde.copy(c.pos); A.vuelo = 'paso'; } else { const w = c.vel.length() * h, k = d < 0 ? -d * (1 - Math.exp(-h * 40)) : -Math.min(d * (1 - Math.exp(-h * 14)), 1.1 * h + w * 1.4), brusco = k - w * 1.7;   // hacia abajo, sin prisa: un escalón no es una caída
          c.pos.addScaledVector(A.up, k); traga(c, brusco); } choca(c, h);
        const w = c.vel.length() * h; zancada += w; A.fase += w * Math.PI / 1.25; if (zancada > 1.25) { zancada = 0; A.fase = Math.round(A.fase / Math.PI) * Math.PI; c.pisa(13, 0.5); }
        if (o.salta && !A.usado) A.carga = Math.min(1, A.carga + h / 1.5); else if (A.carga > 0) { const V0 = impulso(c, o, A.carga, want); A.carga = 0; salta(c, V0); } if (!o.salta) A.usado = false;
      } else {
        A.aire += h; if (sopla > 0.4 && A.vuelo !== 'chorro') { A.vuelo = 'chorro'; A.alSaltar?.({ motivo: 'chorro', v: 0 }); } A.empuja = sopla; c.vel.addScaledVector(a, -G * h).add(b.copy(emp).multiplyScalar(h)); if ((m > 0.1 || o.sube < -0.1) && sopla < 0.4) A.meta = null; if (m > 0.1) { b.copy(f).multiplyScalar(o.y * k).addScaledVector(r, o.x * k); const va = c.vel.dot(b); if (va < (o.corre ? 4.2 : 3.2)) c.vel.addScaledVector(b, h * (o.corre ? 0.75 : 0.42)); A.sopla = 1; } if (o.sube < -0.1) { c.vel.addScaledVector(a, -h * 0.75); A.sopla = 1; }
        c.pos.addScaledVector(c.vel, h).addScaledVector(a, G * h * h / 2); { const v = palpa(c, A.vuelo === 'trepa' ? TRES : DOS); if (v > 0.5 && toca <= 0) { toca = 0.5; c.pisa(13, Math.min(1, v * 0.35)); }
          if (sopla < 0.4 && aprieta(o, m)) { A.vuelo = 'trepa'; A.meta = null; const vy = c.vel.dot(a); c.vel.copy(mur).multiplyScalar(0.25).addScaledVector(a, vy < TREPA ? vy + (TREPA - vy) * (1 - Math.exp(-h * 6)) : vy); if ((mano += h * TREPA) > 0.9) { mano = 0; c.pisa(13, 0.45); } } else if (A.vuelo === 'trepa' && !A.pared) { A.vuelo = 'paso'; if (m > 0.1) c.vel.copy(f).multiplyScalar(o.y / m).addScaledVector(r, o.x / m).multiplyScalar(1.7).addScaledVector(a, 0.12); else c.vel.multiplyScalar(0.3); } } const d = altura(c.pos.x, c.pos.y, c.pos.z), vy = c.vel.dot(a); choca(c, h); if (o.salta) A.usado = true;
        if (d <= 0.015 && vy < 0.02) { const seg = A.aire, met = desde.distanceTo(c.pos), fu = -vy; c.enSuelo = true; c.pos.addScaledVector(a, -d); traga(c, -d); c.vel.addScaledVector(a, -vy).multiplyScalar(0.55); c.vhund = -Math.min(1.5, 0.35 + fu * 0.45); c.pisa(13, Math.min(1.2, 0.4 + fu * 0.35)); if (seg > 0.6) A.alCaer?.({ segundos: seg, metros: met, motivo: A.vuelo, fuerza: fu }); A.vuelo = null; A.meta = null; zancada = 0; }
        else if (d < 0) { c.pos.addScaledVector(a, -d); traga(c, -d - c.vel.length() * h * 1.7); const g = cuesta(c.pos, A.up); nor.copy(A.up).sub(g).normalize(); const vn = c.vel.dot(nor); if (vn < 0) c.vel.addScaledVector(nor, -vn * 1.05); }
      }
    }
    // al cargar el salto uno se encoge; `baja` es lo que han bajado los ojos, y con ellos el cinturón
    c.ojo += (OJO - 0.4 * A.carga - c.ojo) * (1 - Math.exp(-dt * (A.carga > 0 ? 9 : 6))); A.baja = lim(OJO - c.ojo - c.hundido, -0.03, 0.6); ejes(c); A.frente.copy(f); A.derecha.copy(r);
    c.rapidez = c.enSuelo ? c.vel.length() : 0; A.quieto = c.enSuelo && c.vel.lengthSq() < 0.03 && A.carga === 0 ? A.quieto + dt : 0;
    // dónde se va a caer
    let hay = 0, vuela = false; if (c.enSuelo && A.carga > 0.02) { impulso(c, o, A.carga, want); b.copy(c.pos).addScaledVector(A.up, 0.03); A.prev = prever(b, want, A.aro); hay = A.prev > 0 ? 1 : 0; } else if (!c.enSuelo && A.aire > 0.4 && A.vuelo !== 'trepa') { vuela = true;
      if (turno) A.prev -= A.prev > 0 ? dt : 0; else { b.copy(c.vel); A.prev = prever(c.pos, b, adonde); }   // en el aire basta con echar la cuenta un fotograma de cada dos
      if (A.prev > 0) { const lejos = A.aro.distanceTo(adonde); duda = lejos > 3 ? duda + dt : 0; if (!duda || duda > 0.15 || A.hayAro < 0.05) { A.aro.lerp(adonde, lejos > 3 ? 1 : 1 - Math.exp(-dt * 10)); duda = 0; } hay = suave(0.3, 1.2, A.prev) * 0.8;
        // quien se deja llevar por un chorro cae donde toca: se le endereza el vuelo poco a poco
        if (A.vuelo === 'chorro' && A.meta && !A.empuja && A.prev > 1) { t2.copy(adonde).sub(A.meta); t2.addScaledVector(A.up, -t2.dot(A.up)); const k = Math.min(0.35, t2.length() / (A.prev * 1.6)); if (k > 1e-3) c.vel.addScaledVector(t2.normalize(), -k * dt); } } } turno = vuela && !turno; A.hayAro += (hay - A.hayAro) * (1 - Math.exp(-dt * 7));
  };
  const adonde = V3(); let quien = null, turno = false, duda = 0;   // `duda`: cuánto lleva la cuenta diciendo otro sitio. Quien pasa rozando un filo cae aquí o treinta metros más allá, y el aro no parpadea entre los dos
  A.suelta = () => { if (quien) quien.ojo = OJO; };   // al irse, los ojos a su sitio
  A.altura = (P, rocas = false) => altura(P.x, P.y, P.z, rocas); A.verticalEn = (P, s = V3()) => { vertical(P.x - CX, P.y - CY, P.z - CZ, u3); return s.set(...u3); }; A.prever = prever; A.salta = salta; A.cuesta = P => cuesta(P, A.verticalEn(P)).clone();
  /** Pone de pie al capitán `c` en `p`, mirando hacia `hacia`. Devuelve la postura, para `C.coloca` o para el `en` de un paso. */
  A.pon = (c, P, hacia = null, alza = 0) => { const s = A.posa(P.clone()); vertical(s.x - CX, s.y - CY, s.z - CZ, u3); A.up.set(...u3); c.base.setFromUnitVectors(b.set(0, 1, 0), A.up); A.listo = true; A.carga = 0; A.vuelo = null; A.meta = null; A.quieto = 0; A.usado = true; c.enSuelo = true; let yaw = 0, pitch = 0; if (hacia) { t1.copy(hacia).sub(t2.copy(s).addScaledVector(A.up, 1.65)).applyQuaternion(q.copy(c.base).invert()); yaw = Math.atan2(-t1.x, -t1.z); pitch = Math.atan2(t1.y, Math.hypot(t1.x, t1.z)); } return { x: s.x, y: s.y, z: s.z, yaw, pitch: pitch + alza }; };
  /** Baja un punto hasta el suelo. */
  A.posa = (P, sobre = 0) => { const h = altura(P.x, P.y, P.z, false); P.x -= u3[0] * (h - sobre); P.y -= u3[1] * (h - sobre); P.z -= u3[2] * (h - sobre); return P; }; return A;
}
