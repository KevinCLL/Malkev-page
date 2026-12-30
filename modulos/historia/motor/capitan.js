// capitan.js · El cuerpo del capitán: anda, sube escalones, salta, flota, se sienta y trepa. Choca con los triángulos de verdad, quietos o en marcha.
import * as THREE from 'three';
import { Bvh, cercano } from './bvh.js';

export const OJO = 1.65, RADIO = 0.34, ALTO = 1.8, ESCALON = 0.36;
const v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), S = [0, 0, 0], lim = (x, a, b) => Math.min(b, Math.max(a, x));

/** Quita los triángulos sin área (los polos de una esfera o una cápsula traen un montón): no tapan nada, y sin ancho no se puede dividir. */
function conArea(t, s) { const n = t.length / 9, si = []; for (let i = 0; i < n; i++) { const q = i * 9, x = t[q + 3] - t[q], y = t[q + 4] - t[q + 1], z = t[q + 5] - t[q + 2], X = t[q + 6] - t[q], Y = t[q + 7] - t[q + 1], Z = t[q + 8] - t[q + 2]; if (Math.hypot(y * Z - z * Y, z * X - x * Z, x * Y - y * X) > 1e-10) si.push(i); } if (si.length === n || !si.length) return [t, s]; const T = new t.constructor(si.length * 9), U = s ? new s.constructor(si.length) : s; si.forEach((i, k) => { for (let j = 0; j < 9; j++) T[k * 9 + j] = t[i * 9 + j]; if (s) U[k] = s[i]; }); return [T, U]; }
/** Todo lo que para al capitán. Lo quieto va en un árbol; cada móvil con `choca`, en el suyo, y se le pregunta en sus propias medidas. */
export class Choques {
  constructor(tris, suelos) { [tris, suelos] = conArea(tris, suelos); this.b = new Bvh(tris); this.suelos = suelos; this.vallas = suelos?.includes(255); this.moviles = []; this.golpe = { d: -1, nx: 0, ny: 1, nz: 0, suelo: 0, movil: null }; }
  /** `tris` en coordenadas del grupo. */
  movil(grupo, tris, suelo = 0) { [tris] = conArea(tris); const m = { grupo, b: new Bvh(tris), suelo, M: new THREE.Matrix4(), I: new THREE.Matrix4(), e: 1, antes: new THREE.Matrix4(), radio: 0, c: new THREE.Vector3() }; const N = m.b.nodos; m.c.set((N[0] + N[3]) / 2, (N[1] + N[4]) / 2, (N[2] + N[5]) / 2); m.radio = Math.hypot(N[3] - N[0], N[4] - N[1], N[5] - N[2]) / 2; m.cw = new THREE.Vector3(); this.moviles.push(m); this._pon(m); m.antes.copy(m.M); return m; }
  _pon(m) { m.grupo.updateWorldMatrix(true, false); m.M.copy(m.grupo.matrixWorld); m.I.copy(m.M).invert(); m.e = m.M.getMaxScaleOnAxis(); m.cw.copy(m.c).applyMatrix4(m.M); }
  refresca() { for (const m of this.moviles) { m.antes.copy(m.M); this._pon(m); m.vale = m.grupo.choca !== false && m.grupo.visible; } }
  rayo(x, y, z, dx, dy, dz, max = 100) {
    const g = this.golpe; let d = this.b.rayo(x, y, z, dx, dy, dz, max); g.movil = null; g.d = d; if (d >= 0) { this._normal(this.b, g, null); g.suelo = this.suelos[this.b.i]; max = d; }
    for (const m of this.moviles) {
      if (!m.vale) continue; const cx = m.cw.x - x, cy = m.cw.y - y, cz = m.cw.z - z, t = cx * dx + cy * dy + cz * dz, r = m.radio * m.e; if (t < -r || t - r > max || cx * cx + cy * cy + cz * cz - t * t > r * r) continue;
      v.set(x, y, z).applyMatrix4(m.I); w.set(dx, dy, dz).transformDirection(m.I); const k = m.b.rayo(v.x, v.y, v.z, w.x, w.y, w.z, max / m.e); if (k >= 0) { d = max = g.d = k * m.e; this._normal(m.b, g, m); g.suelo = m.suelo; g.movil = m; }
    }
    return d < 0 ? null : g;
  }
  _normal(b, g, m) {
    if (!b.lugar) { b.lugar = new Uint32Array(b.orden.length); for (let i = 0; i < b.orden.length; i++) b.lugar[b.orden[i]] = i; }
    const T = b.t, j = b.lugar[b.i] * 9; let nx = T[j + 4] * T[j + 8] - T[j + 5] * T[j + 7], ny = T[j + 5] * T[j + 6] - T[j + 3] * T[j + 8], nz = T[j + 3] * T[j + 7] - T[j + 4] * T[j + 6]; const l = (Math.hypot(nx, ny, nz) || 1) * b.cara; nx /= l; ny /= l; nz /= l;
    if (m) { v.set(nx, ny, nz).transformDirection(m.M); nx = v.x; ny = v.y; nz = v.z; } g.nx = nx; g.ny = ny; g.nz = nz; g.cara = b.cara;
  }
  libre(x, y, z, dx, dy, dz, max) { if (this.b.tapa(x, y, z, dx, dy, dz, max)) return false; for (const m of this.moviles) { if (!m.vale) continue; v.set(x, y, z).applyMatrix4(m.I); w.set(dx, dy, dz).transformDirection(m.I); if (m.b.tapa(v.x, v.y, v.z, w.x, w.y, w.z, max / m.e)) return false; } return true; }
  /** Saca una bola de lo que toque; de una valla, siempre hacia dentro, esté a un lado o al otro. Mueve p y devuelve cuántas veces ha tocado; deja en `n` la última normal. */
  saca(p, r, n) {
    let toques = 0;
    const uno = (b, m) => {
      let x = p.x, y = p.y, z = p.z, R = r; if (m) { v.set(x, y, z).applyMatrix4(m.I); x = v.x; y = v.y; z = v.z; R = r / m.e; } let hay = false;
      b.caja(x - R, y - R, z - R, x + R, y + R, z + R, j => {
        if (!m && this.vallas && this.suelos[b.orden[j]] === 255) { const T = b.t, q = j * 9, bx = T[q + 3], by = T[q + 4], bz = T[q + 5], cx = T[q + 6], cy = T[q + 7], cz = T[q + 8], l = Math.hypot(by * cz - bz * cy, bx * cy - by * cx) || 1, nx = (by * cz - bz * cy) / l, nz = (bx * cy - by * cx) / l, u = x - T[q], v = z - T[q + 2], a = bz * nx - bx * nz, c = cz * nx - cx * nz, k = v * nx - u * nz, s = u * nx + v * nz; if (s >= R) return; const e = s < 0 ? 0.12 : 0; if (k >= Math.min(0, a, c) - e && k <= Math.max(0, a, c) + e) { x += nx * (R - s); z += nz * (R - s); w.set(nx, 0, nz); hay = true; toques++; return; } }
        const d2 = cercano(b, j, x, y, z, S); if (d2 >= R * R || d2 < 1e-12) return; const d = Math.sqrt(d2), k = (R - d) / d, dx = (x - S[0]) * k, dy = (y - S[1]) * k, dz = (z - S[2]) * k; x += dx; y += dy; z += dz; const l = Math.hypot(dx, dy, dz) || 1; w.set(dx / l, dy / l, dz / l); hay = true; toques++; });
      if (hay) { if (m) { v.set(x, y, z).applyMatrix4(m.M); p.copy(v); n?.copy(w.transformDirection(m.M)); } else { p.set(x, y, z); n?.copy(w); } }
    };
    uno(this.b, null); for (const m of this.moviles) if (m.vale && m.cw.distanceToSquared(p) < (m.radio * m.e + r) ** 2) uno(m.b, m); return toques;
  }
}

export class Capitan {
  constructor(camara) {
    this.camara = camara; this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.pitch = 0; this.g = 1; this.modo = 'andar'; this.enSuelo = false; this.suelo = 0; this.andar = 3.1; this.correr = 5.4; this.quieto = false;
    this.ojo = OJO; this.balanceo = 0; this.fase = 0; this.hundido = 0; this.vhund = 0; this.altura = 0; this.seguro = new THREE.Vector3(); this.seguroEn = null; this.tSeguro = 0; this.apoyo = null; this.limite = null; this.mira = new THREE.Vector3(0, 0, -1); this.calma = false; this.avance = 0; this.asiento = null; this.escala = null; this.transito = 0; this.desde = new THREE.Vector3(); this.pisa = () => {}; this.cae = () => {}; this.fondo = -1e9; this.cabeza = new THREE.Vector3();
    this.cx = this.cz = 0; this.tapado = false; this.base = new THREE.Quaternion(); this.girada = false; this.andares = null;   // `base`: hacia dónde cae «arriba» (S.andares); quieta, no cambia nada
  }
  coloca(x, y, z, yaw = this.yaw, pitch = 0) { this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.yaw = yaw; this.pitch = pitch; this.altura = y; this.seguro.copy(this.pos); this.seguroEn = null; this.apoyo = null; if (this.modo === 'sentado' || this.modo === 'escala') this.modo = this.g > 0.02 ? 'andar' : 'flotar'; this.asiento = null; this.escala = null; this.transito = 0; this.camaraYa(); }
  get sentado() { return this.modo === 'sentado'; }
  gira(dyaw, dpitch) { this.yaw += dyaw; this.pitch = lim(this.pitch + dpitch, -1.5, 1.5); }
  gravedad(g) { this.g = g; if (this.modo === 'andar' && g <= 0.02) { this.modo = 'flotar'; this.enSuelo = false; } else if (this.modo === 'flotar' && g > 0.02) { this.modo = 'andar'; this.altura = this.pos.y; } }
  sienta(a) { this.asiento = a; this.desde.copy(this.camara.position); this.vuelta = this.pos.clone(); this.modo = 'sentado'; this.transito = 1; this.vel.set(0, 0, 0); this.yaw0 = this.yaw; this.pitch0 = this.pitch; this.suelto = false; }
  levanta() { if (this.modo !== 'sentado') return; const a = this.asiento; this.modo = this.g > 0.02 ? 'andar' : 'flotar'; this.asiento = null; this.transito = 0; this.pos.copy(this.vuelta); this.desde.copy(this.camara.position); this.transito = 1; this.altura = this.pos.y; a?.alLevantarse?.(); }
  trepa(e) { this.escala = e; this.modo = 'escala'; this.vel.set(0, 0, 0); const l = w.subVectors(e.arriba, e.abajo).length(); e.k = lim(v.subVectors(this.pos, e.abajo).dot(w) / (l * l), 0.02, 0.98); this.desde.copy(this.camara.position); this.transito = 1; e.fijo = e.k < 0.5 && this.pitch < -0.55 ? this.pitch : null; }
  suelta(k = 0) { const e = this.escala; if (!e) return; this.modo = this.g > 0.02 ? 'andar' : 'flotar'; this.escala = null; if (k > 0) this.pos.copy(e.arriba).addScaledVector(e.hacia, 0.62); else if (k < 0) this.pos.copy(e.abajo).addScaledVector(e.hacia, -0.35); this.altura = this.pos.y; this.desde.copy(this.camara.position); this.transito = 1; e.alSoltar?.(); }

  /** Lo lleva a otra parte tal como va (velocidad, mirada y vaivén del paso), con el cambio T: si los dos sitios se ven iguales, no se nota. */
  traslada(T) {
    T.decompose(v, q, w); const e = T.elements, giro = Math.atan2(e[8], e[10]), y0 = this.pos.y; this.pos.applyMatrix4(T); this.vel.applyQuaternion(q); this.desde.applyMatrix4(T); this.altura += this.pos.y - y0; if (this.girada) this.base.premultiply(q); else this.yaw += giro;
    this.seguro.copy(this.pos); this.seguroEn = null; this.apoyo = null; if (this.vuelta) this.vuelta.applyMatrix4(T); this._camara(0); return q;
  }
  /** Si se apoya en algo que se mueve, va con ello. Hay que llamarlo después de choques.refresca(). */
  arrastra(ch) {
    const a = this.apoyo; if (!a || this.modo !== 'andar') return; const m = a.movil; if (!m.vale) { this.apoyo = null; return; }
    v.copy(this.pos).applyMatrix4(w4.copy(m.antes).invert()).applyMatrix4(m.M); const dy = v.y - this.pos.y; this.pos.copy(v); this.altura += dy;
    const e = m.M.elements, f = m.antes.elements, giro = Math.atan2(e[8], e[10]) - Math.atan2(f[8], f[10]); if (Math.abs(giro) < 0.5) this.yaw += giro;
  }
  /** o: { x (derecha), y (adelante), corre, salta, sube (−1..1) } */
  paso(dt, o, ch) {
    this.transito = Math.max(0, this.transito - dt * 2.6); if (this.quieto) o = NADA;
    if (this.andares && (this.modo === 'andar' || this.modo === 'flotar')) this.andares(dt, o, this); else if (this.modo === 'andar') this._anda(dt, o, ch); else if (this.modo === 'flotar') this._flota(dt, o, ch); else if (this.modo === 'escala') this._trepa(dt, o); else if (this.modo === 'sentado') { const m = Math.abs(o.x) + Math.abs(o.y); if (m < 0.3 && !o.salta) this.suelto = true; else if (this.suelto && this.transito <= 0 && (m > 0.5 || o.salta)) this.levanta(); }
    if (!(Math.abs(this.pos.x + this.pos.y + this.pos.z + this.vel.x + this.vel.y + this.vel.z) < 1e9)) { this.vel.set(0, 0, 0); this.coloca(this.seguro.x, this.seguro.y, this.seguro.z, this.yaw, this.pitch); }   // un número roto no se arregla solo: se vuelve al último sitio bueno
    if (this.pos.y < this.fondo) { this.cae(); const e = this.seguroEn; if (e?.m.vale) this.seguro.copy(e.p).applyMatrix4(e.m.M); this.coloca(this.seguro.x, this.seguro.y, this.seguro.z, this.yaw, this.pitch); }
    this._camara(dt);
  }
  _anda(dt, o, ch) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), m = Math.hypot(o.x, o.y), k = m > 1 ? 1 / m : 1, r = (o.corre ? this.correr : this.andar) * k, vx = (o.x * c - o.y * s) * r, vz = (-o.x * s - o.y * c) * r, a = 1 - Math.exp(-dt * (this.enSuelo ? 11 : 2.2)); const G = this.g * 9.81;
    this.vel.x += (vx - this.vel.x) * a; this.vel.z += (vz - this.vel.z) * a;
    if (o.salta && this.enSuelo && !this._salto) { this.vel.y = Math.min(3.4, Math.sqrt(2 * G * Math.min(0.62, 0.34 / Math.max(this.g, 0.2) + 0.12))); this.enSuelo = false; this.aire = 0; this._salto = true; } if (!o.salta) this._salto = false;
    if (!this.enSuelo) { this.vel.y = Math.max(-26, this.vel.y - G * dt); this.aire = (this.aire || 0) + dt; }
    if (this.limite) this._limita(dt);
    const pasos = Math.max(1, Math.ceil(Math.hypot(this.vel.x, this.vel.y, this.vel.z) * dt / 0.09)), h = dt / pasos, x0 = this.pos.x, z0 = this.pos.z;
    for (let i = 0; i < pasos; i++) {
      const xa = this.pos.x, za = this.pos.z; this.pos.x += this.vel.x * h; this.pos.z += this.vel.z * h; if (!this.enSuelo) this.pos.y += this.vel.y * h; this.sobre = false;
      // el cuerpo: cuatro bolas por encima de la altura de un escalón
      for (let k = 0; k < 4; k++) { const y = lerp(ESCALON + RADIO, ALTO - RADIO, k / 3); p.set(this.pos.x, this.pos.y + y, this.pos.z); if (ch.saca(p, RADIO, n)) { if (!k && Math.hypot(n.x, n.z) > 0.08) { const l = Math.hypot(n.x, n.z); this.cx = n.x / l; this.cz = n.z / l; } const dx = p.x - this.pos.x, dy = p.y - this.pos.y - y, dz = p.z - this.pos.z; this.pos.x += dx; this.pos.z += dz; if (dy < -0.001 && this.vel.y > 0) { this.vel.y = 0; this.pos.y += dy; } else if (!this.enSuelo && dy > 0 && n.y > 0.4) { this.pos.y += dy; if (!k) this.sobre = true; } const q = this.vel.x * n.x + this.vel.z * n.z; if (q < 0) { const l = n.x * n.x + n.z * n.z || 1; this.vel.x -= n.x * q / l; this.vel.z -= n.z * q / l; } } }
      // un banco es más alto que un escalón y más bajo que la primera bola: por ahí se colaban los pies, y dentro no siempre hay suelo. Se queda en el canto y a lo largo de él se sigue andando; si ya estaba dentro (lo dejaron ahí), que salga por donde quiera
      if (this._pisa(ch) && !this._debajo(ch, xa, za)) {
        const dx = this.pos.x - xa, dz = this.pos.z - za, l = Math.hypot(dx, dz) || 1, g = ch.rayo(xa, this.canto - 0.04, za, dx / l, 0, dz / l, 0.6); let nx = this.cx, nz = this.cz; if (g && Math.hypot(g.nx, g.nz) > 0.3) { const m = Math.hypot(g.nx, g.nz) * (g.nx * dx + g.nz * dz > 0 ? -1 : 1); nx = g.nx / m; nz = g.nz / m; }
        this.pos.x = xa; this.pos.z = za; this.tapado = false; const q = dx * nx + dz * nz; if (this.enSuelo && q < 0) { const X = xa + dx - nx * q, Z = za + dz - nz * q; if (!this._debajo(ch, X, Z)) { this.pos.x = X; this.pos.z = Z; } const w = this.vel.x * nx + this.vel.z * nz; if (w < 0) { this.vel.x -= nx * w; this.vel.z -= nz * w; } }
      }
    }
    // sacarlo de una pared son centímetros. Si de golpe es más de medio metro, lo han dejado metido dentro de algo y saldría por el lado malo, debajo del suelo: se vuelve al último sitio bueno (una vez; si no era eso, que siga)
    this.tMetido = Math.max(0, (this.tMetido || 0) - dt); if (!this.tMetido && !this.seguroEn && Math.hypot(this.pos.x - x0, this.pos.z - z0) > 0.55 + this.correr * dt && this.seguro.distanceTo(this.pos) < 12) { this.tMetido = 1.5; this.pos.copy(this.seguro); this.vel.set(0, 0, 0); this.enSuelo = false; this.altura = this.pos.y; this.metido?.(Math.hypot(this.pos.x - x0, this.pos.z - z0)); }
    const d = Math.hypot(this.pos.x - x0, this.pos.z - z0); if (this.enSuelo) { this.avance += d; const z = o.corre ? 1.28 : 0.86; if (this.avance > z) { this.avance %= z; this.pisa(this.suelo, o.corre ? 1 : 0.6); } } else this.avance = 0.4;
    this.rapidez = d / dt; if (this.enSuelo && (this.tSeguro += dt) > 0.8) { this.tSeguro = 0; const m = this.apoyo?.movil; if (!m) { this.seguro.copy(this.pos); this.seguroEn = null; } else this.seguroEn = { m, p: this.pos.clone().applyMatrix4(m.I) }; }
  }
  /** ¿Quedarían ahí los pies por debajo de la tapa de algo más alto que un escalón? */
  _debajo(ch, x, z) { const g = ch.rayo(x, this.pos.y + 0.62, z, 0, -1, 0, 0.62); return !!g && g.ny > 0.62 && g.cara > 0 && 0.62 - g.d > this.subida; }
  /** Lo que suben los pies de una vez. En el aire, si la bola de abajo ya se ha apoyado en la tapa de algo, lo que les falta para llegar a ella. Los 2 mm son para que un escalón de 40 cm justos no dependa del redondeo. */
  get subida() { return this.enSuelo || this.sobre ? ESCALON + 0.042 : 0.12; }
  /** Pone los pies en el suelo, si lo hay. Dice si acaban de meterse por debajo de la tapa de algo demasiado alto para subirlo de un paso. */
  _pisa(ch) {
    const { x, y, z } = this.pos, subida = this.subida, bajada = this.enSuelo ? 0.42 : 0.02; let mejor = -1e9, su = 0, mo = null, tapa = false;
    for (let i = 0; i < 5; i++) { const a = i * Math.PI / 2, r = i ? 0.17 : 0, g = ch.rayo(x + Math.cos(a) * r, y + 0.62, z + Math.sin(a) * r, 0, -1, 0, 0.62 + bajada + (this.enSuelo ? 0 : Math.max(0, -this.vel.y * 0.02))); if (g && g.ny > 0.62 && g.cara > 0) { const h = y + 0.62 - g.d; if (h > y + subida) { if (!i) { tapa = true; this.canto = h; } } else if (h > mejor) { mejor = h; su = g.suelo; mo = g.movil; } } }
    const entra = tapa && !this.tapado; this.tapado = tapa; if (entra) return true;
    if (mejor > -1e8 && (this.enSuelo || this.vel.y <= 0.01)) {
      if (!this.enSuelo) { const f = -this.vel.y; this.vhund = -Math.min(2.2, f * 0.32); if (f > 1.2) this.pisa(su, Math.min(1.15, 0.35 + f * 0.2)); } this.enSuelo = true; this.pos.y = mejor; this.vel.y = 0; this.suelo = su; this.apoyo = mo ? { movil: mo } : null;
    } else { if (this.enSuelo) { this.enSuelo = false; this.vel.y = Math.min(0, this.vel.y); this.aire = 0; } this.apoyo = null; }
    return false;
  }
  _flota(dt, o, ch) {
    const cp = Math.cos(this.pitch), s = Math.sin(this.yaw), c = Math.cos(this.yaw), r = o.corre ? 3.6 : 2.1, sube = (o.sube || 0) + (o.salta ? 1 : 0); v.set(o.x * c - o.y * s * cp, o.y * Math.sin(this.pitch) + sube, -o.x * s - o.y * c * cp); if (v.lengthSq() > 1) v.normalize();
    this.vel.addScaledVector(v, dt * r * 1.5); this.vel.multiplyScalar(Math.exp(-dt * (v.lengthSq() > 0.01 ? 0.9 : 0.55))); if (this.vel.length() > r) this.vel.setLength(lerp(this.vel.length(), r, 1 - Math.exp(-dt * 4))); if (this.limite) this._limita(dt);
    const pasos = Math.max(1, Math.ceil(this.vel.length() * dt / 0.08)); for (let i = 0; i < pasos; i++) { this.pos.addScaledVector(this.vel, dt / pasos); for (const y of [OJO, OJO - 0.42]) { p.set(this.pos.x, this.pos.y + y, this.pos.z); if (ch.saca(p, 0.3, n)) { this.pos.set(p.x, p.y - y, p.z); const q = this.vel.dot(n); if (q < 0) { this.vel.addScaledVector(n, -q * 1.25); if (q < -0.6) this.pisa(0, Math.min(1, -q * 0.5)); } } } }
    this.rapidez = this.vel.length(); this.enSuelo = false; this.altura = this.pos.y;
  }
  _trepa(dt, o) {
    const e = this.escala, l = w.subVectors(e.arriba, e.abajo).length(); if (e.fijo != null && (this.pitch > -0.55 || this.pitch < e.fijo - 0.15)) e.fijo = null;   // quien la agarra desde abajo suele estar mirándose los pies: hasta que mueva la vista, adelante es subir
    const dir = this.pitch < -0.55 && e.fijo == null ? -1 : 1, a = o.y * dir * 1.5 * dt / l; e.k += a; this.avance += Math.abs(a) * l; if (this.avance > 0.34) { this.avance = 0; this.pisa(2, 0.5); } this.pos.lerpVectors(e.abajo, e.arriba, lim(e.k, 0, 1)); this.altura = this.pos.y;
    if (e.k >= 1) this.suelta(1); else if (e.k <= 0) this.suelta(-1); else if (o.salta && this.transito <= 0) this.suelta(0);
  }
  _limita(dt) { const L = this.limite, C = v.set(this.pos.x - L.centro.x, this.modo === 'flotar' ? this.pos.y + OJO - L.centro.y : 0, this.pos.z - L.centro.z), d = C.length(); if (d > L.radio) { C.divideScalar(d); const f = this.vel.dot(C), k = lim((d - L.radio) / (L.blando ?? 6), 0, 1); if (f > 0) this.vel.addScaledVector(C, -f * Math.min(1, k * 1.6 + dt)); this.vel.addScaledVector(C, -dt * 2.4 * k); L.toca?.(); } }
  camaraYa() { this.altura = this.pos.y; this.hundido = this.vhund = 0; this._camara(0); }
  _camara(dt) {
    const cam = this.camara; let y; this.altura += (this.pos.y - this.altura) * (dt ? 1 - Math.exp(-dt * 16) : 1); if (Math.abs(this.pos.y - this.altura) > 0.6) this.altura = this.pos.y + Math.sign(this.altura - this.pos.y) * 0.6;
    this.vhund += (-this.hundido * 170 - this.vhund * 17) * Math.min(dt, 0.033); this.hundido += this.vhund * Math.min(dt, 0.033);
    if (this.modo === 'sentado') { const a = this.asiento; a.punto(cam.position); cam.quaternion.setFromEuler(eu.set(this.pitch, this.yaw, 0)); if (a.gira) cam.quaternion.premultiply(a.gira(q)); if (this.girada) cam.quaternion.premultiply(this.base); }
    else {
      const an = this.modo === 'andar' && this.enSuelo && !this.calma ? Math.min(1, (this.rapidez || 0) / 5) : 0; this.balanceo += (an - this.balanceo) * (1 - Math.exp(-dt * 8)); this.fase += (this.rapidez || 0) * dt * 3.6; const b = this.balanceo; y = this.altura + this.ojo + this.hundido + Math.sin(this.fase * 2) * 0.026 * b;
      const lado = Math.cos(this.fase) * 0.018 * b; if (this.girada) cam.position.set(Math.cos(this.yaw) * lado, y - this.altura, -Math.sin(this.yaw) * lado).applyQuaternion(this.base).add(this.pos); else cam.position.set(this.pos.x + Math.cos(this.yaw) * lado, y, this.pos.z - Math.sin(this.yaw) * lado); cam.quaternion.setFromEuler(eu.set(this.pitch, this.yaw, 0)); if (this.girada) cam.quaternion.premultiply(this.base);
    }
    if (this.transito > 0) { const t = this.transito, k = t * t * (3 - 2 * t); cam.position.lerp(this.desde, k); }
    this.mira.set(0, 0, -1).applyQuaternion(cam.quaternion); this.cabeza.copy(cam.position);
  }
}
const NADA = { x: 0, y: 0, corre: false, salta: false, sube: 0 }, p = new THREE.Vector3(), n = new THREE.Vector3(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), w4 = new THREE.Matrix4(), lerp = (a, b, t) => a + (b - a) * t;
