// bvh.js · Árbol de cajas para un montón de triángulos quietos: rayos (luz, mirada, suelo) y cajas (choques del capitán).
// Sin dependencias: lo usan la página, el horno de luz y sus hilos.
//   const b = new Bvh(tri)          tri: Float32Array con 9 números por triángulo (tres esquinas)
//   b.rayo(ox,oy,oz, dx,dy,dz, max) → distancia o −1; deja en b.i (triángulo), b.u, b.v (baricéntricas) y b.cara (1 de frente, −1 por detrás) lo que ha tocado
//   b.tapa(ox,oy,oz, dx,dy,dz, max) → true si hay algo por medio (más barato: para en lo primero)
//   b.caja(x0,y0,z0, x1,y1,z1, (i) => …)   los triángulos cuya caja toca esa caja
const HOJA = 4, CUBOS = 16;

export class Bvh {
  constructor(tri) {
    const n = this.n = tri.length / 9 | 0;
    this.i = -1; this.u = 0; this.v = 0; this.cara = 1; this.pila = new Int32Array(96);
    this.nodos = new Float32Array(Math.max(1, 2 * n) * 6); this.que = new Int32Array(Math.max(1, 2 * n) * 2);   // que: [primero|hijo izquierdo, cuántos (0 = rama)]
    const orden = this.orden = new Uint32Array(n), cen = new Float32Array(n * 3), cajas = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      orden[i] = i;
      for (let k = 0; k < 3; k++) {
        const a = tri[i * 9 + k], b = tri[i * 9 + 3 + k], c = tri[i * 9 + 6 + k], lo = Math.min(a, b, c), hi = Math.max(a, b, c);
        cajas[i * 6 + k] = lo; cajas[i * 6 + 3 + k] = hi; cen[i * 3 + k] = (lo + hi) / 2;
      }
    }
    this.usados = 1; this.hondura = 0;
    if (n) this._parte(0, 0, n, cajas, cen, 1); else { this.nodos.fill(0); this.que[1] = 0; this.vacio = true; }
    // en el orden de las hojas: esquina y dos lados, listo para el rayo
    const t = this.t = new Float32Array(n * 9);
    for (let j = 0; j < n; j++) {
      const i = orden[j] * 9, o = j * 9;
      for (let k = 0; k < 3; k++) { t[o + k] = tri[i + k]; t[o + 3 + k] = tri[i + 3 + k] - tri[i + k]; t[o + 6 + k] = tri[i + 6 + k] - tri[i + k]; }
    }
  }
  _parte(nodo, a, b, cajas, cen, hondo) {
    const N = this.nodos, o = nodo * 6, ord = this.orden; this.hondura = Math.max(this.hondura, hondo);
    let x0 = 1e30, y0 = 1e30, z0 = 1e30, x1 = -1e30, y1 = -1e30, z1 = -1e30, c0x = 1e30, c0y = 1e30, c0z = 1e30, c1x = -1e30, c1y = -1e30, c1z = -1e30;
    for (let j = a; j < b; j++) {
      const i = ord[j], q = i * 6, c = i * 3;
      if (cajas[q] < x0) x0 = cajas[q]; if (cajas[q + 1] < y0) y0 = cajas[q + 1]; if (cajas[q + 2] < z0) z0 = cajas[q + 2];
      if (cajas[q + 3] > x1) x1 = cajas[q + 3]; if (cajas[q + 4] > y1) y1 = cajas[q + 4]; if (cajas[q + 5] > z1) z1 = cajas[q + 5];
      if (cen[c] < c0x) c0x = cen[c]; if (cen[c] > c1x) c1x = cen[c]; if (cen[c + 1] < c0y) c0y = cen[c + 1]; if (cen[c + 1] > c1y) c1y = cen[c + 1]; if (cen[c + 2] < c0z) c0z = cen[c + 2]; if (cen[c + 2] > c1z) c1z = cen[c + 2];
    }
    N[o] = x0; N[o + 1] = y0; N[o + 2] = z0; N[o + 3] = x1; N[o + 4] = y1; N[o + 5] = z1;
    const n = b - a, hoja = () => { this.que[nodo * 2] = a; this.que[nodo * 2 + 1] = n; };
    if (n <= HOJA || hondo > 60) return hoja();
    const dx = c1x - c0x, dy = c1y - c0y, dz = c1z - c0z, eje = dx > dy ? (dx > dz ? 0 : 2) : (dy > dz ? 1 : 2), lo = eje === 0 ? c0x : eje === 1 ? c0y : c0z, ancho = eje === 0 ? dx : eje === 1 ? dy : dz;
    let corte = (a + b) >> 1;
    if (ancho > 1e-7) {
      const num = Bvh._num, cj = Bvh._cj, esc = CUBOS / ancho * 0.99999; num.fill(0); for (let k = 0; k < CUBOS; k++) { cj[k * 6] = cj[k * 6 + 1] = cj[k * 6 + 2] = 1e30; cj[k * 6 + 3] = cj[k * 6 + 4] = cj[k * 6 + 5] = -1e30; }
      for (let j = a; j < b; j++) {
        const i = ord[j], k = (cen[i * 3 + eje] - lo) * esc | 0, q = i * 6, p = k * 6; num[k]++;
        for (let e = 0; e < 3; e++) { if (cajas[q + e] < cj[p + e]) cj[p + e] = cajas[q + e]; if (cajas[q + 3 + e] > cj[p + 3 + e]) cj[p + 3 + e] = cajas[q + 3 + e]; }
      }
      const area = (u) => { const x = u[3] - u[0], y = u[4] - u[1], z = u[5] - u[2]; return x < 0 ? 0 : x * y + y * z + z * x; }, izq = Bvh._izq, u = Bvh._u;
      u[0] = u[1] = u[2] = 1e30; u[3] = u[4] = u[5] = -1e30; let m = 0;
      for (let k = 0; k < CUBOS - 1; k++) { m += num[k]; for (let e = 0; e < 3; e++) { u[e] = Math.min(u[e], cj[k * 6 + e]); u[3 + e] = Math.max(u[3 + e], cj[k * 6 + 3 + e]); } izq[k] = m * area(u); }
      u[0] = u[1] = u[2] = 1e30; u[3] = u[4] = u[5] = -1e30; m = 0; let mejor = 1e30, en = -1;
      for (let k = CUBOS - 1; k > 0; k--) { m += num[k]; for (let e = 0; e < 3; e++) { u[e] = Math.min(u[e], cj[k * 6 + e]); u[3 + e] = Math.max(u[3 + e], cj[k * 6 + 3 + e]); } const c = izq[k - 1] + m * area(u); if (m && m < n && c < mejor) { mejor = c; en = k; } }
      if (en > 0) {
        if (n <= 12 && mejor >= n * ((x1 - x0) * (y1 - y0) + (y1 - y0) * (z1 - z0) + (z1 - z0) * (x1 - x0))) return hoja();
        let i = a, j = b - 1; while (i <= j) { if (((cen[ord[i] * 3 + eje] - lo) * esc | 0) < en) i++; else { const s = ord[i]; ord[i] = ord[j]; ord[j] = s; j--; } } corte = i;
      }
    }
    if (corte <= a || corte >= b) corte = (a + b) >> 1;
    const h = this.usados; this.usados += 2; this.que[nodo * 2] = h; this.que[nodo * 2 + 1] = 0;
    this._parte(h, a, corte, cajas, cen, hondo + 1); this._parte(h + 1, corte, b, cajas, cen, hondo + 1);
  }
  rayo(ox, oy, oz, dx, dy, dz, max = 1e9) { return this._rayo(ox, oy, oz, dx, dy, dz, max, false); }
  tapa(ox, oy, oz, dx, dy, dz, max = 1e9) { return this._rayo(ox, oy, oz, dx, dy, dz, max, true) >= 0; }
  _rayo(ox, oy, oz, dx, dy, dz, max, basta) {
    if (this.vacio) return -1;
    const N = this.nodos, Q = this.que, T = this.t, P = this.pila, ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
    let sp = 0, nodo = 0, cerca = max, cual = -1, bu = 0, bv = 0, cara = 1;
    for (;;) {
      const o = nodo * 6;
      let a = (N[o] - ox) * ix, b = (N[o + 3] - ox) * ix, t0 = a < b ? a : b, t1 = a < b ? b : a;
      a = (N[o + 1] - oy) * iy; b = (N[o + 4] - oy) * iy; if (a > b) { const s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < t1) t1 = b;
      a = (N[o + 2] - oz) * iz; b = (N[o + 5] - oz) * iz; if (a > b) { const s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < t1) t1 = b;
      if (t1 >= (t0 > 0 ? t0 : 0) * 0.9999999 && t0 < cerca) {
        const m = Q[nodo * 2 + 1], pri = Q[nodo * 2];
        if (m === 0) {   // baja primero por el hijo que cae más cerca
          const c = pri * 6, dl = (N[c] + N[c + 3] - N[c + 6] - N[c + 9]) * dx + (N[c + 1] + N[c + 4] - N[c + 7] - N[c + 10]) * dy + (N[c + 2] + N[c + 5] - N[c + 8] - N[c + 11]) * dz;
          if (dl < 0) { P[sp++] = pri + 1; nodo = pri; } else { P[sp++] = pri; nodo = pri + 1; }
          continue;
        }
        for (let j = pri; j < pri + m; j++) {
          const q = j * 9, e1x = T[q + 3], e1y = T[q + 4], e1z = T[q + 5], e2x = T[q + 6], e2y = T[q + 7], e2z = T[q + 8];
          const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
          if (det > -1e-12 && det < 1e-12) continue;
          const inv = 1 / det, sx = ox - T[q], sy = oy - T[q + 1], sz = oz - T[q + 2], u = (sx * px + sy * py + sz * pz) * inv; if (u < 0 || u > 1) continue;
          const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
          const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
          if (t > 1e-6 && t < cerca) { cerca = t; cual = j; bu = u; bv = v; cara = det > 0 ? 1 : -1; if (basta) { this.i = this.orden[j]; return t; } }
        }
      }
      if (sp === 0) break; nodo = P[--sp];
    }
    if (cual < 0) return -1;
    this.i = this.orden[cual]; this.u = bu; this.v = bv; this.cara = cara; return cerca;
  }
  caja(x0, y0, z0, x1, y1, z1, cb) {
    if (this.vacio) return;
    const N = this.nodos, Q = this.que, P = this.pila; let sp = 0, nodo = 0;
    for (;;) {
      const o = nodo * 6;
      if (N[o] <= x1 && N[o + 3] >= x0 && N[o + 1] <= y1 && N[o + 4] >= y0 && N[o + 2] <= z1 && N[o + 5] >= z0) {
        const m = Q[nodo * 2 + 1], pri = Q[nodo * 2];
        if (m === 0) { P[sp++] = pri + 1; nodo = pri; continue; }
        for (let j = pri; j < pri + m; j++) cb(j);
      }
      if (sp === 0) break; nodo = P[--sp];
    }
  }
}
Bvh._num = new Int32Array(CUBOS); Bvh._cj = new Float64Array(CUBOS * 6); Bvh._izq = new Float64Array(CUBOS); Bvh._u = new Float64Array(6);

/** Punto del triángulo j (en el orden de las hojas) más cercano a p. Deja el resultado en `s` (tres números) y devuelve la distancia al cuadrado. */
export function cercano(b, j, px, py, pz, s) {
  const T = b.t, q = j * 9, ax = T[q], ay = T[q + 1], az = T[q + 2], bx = T[q + 3], by = T[q + 4], bz = T[q + 5], cx = T[q + 6], cy = T[q + 7], cz = T[q + 8];
  const wx = px - ax, wy = py - ay, wz = pz - az, d1 = bx * wx + by * wy + bz * wz, d2 = cx * wx + cy * wy + cz * wz;
  let u = 0, v = 0;
  if (d1 <= 0 && d2 <= 0) { u = v = 0; }
  else {
    const bb = bx * bx + by * by + bz * bz, cc = cx * cx + cy * cy + cz * cz, bc = bx * cx + by * cy + bz * cz, d3 = d1 - bb, d4 = d2 - bc, d5 = d1 - bc, d6 = d2 - cc;
    if (d3 >= 0 && d4 <= d3) { u = 1; v = 0; }
    else if (d6 >= 0 && d5 <= d6) { u = 0; v = 1; }
    else {
      const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) { u = d1 / (d1 - d3 || 1); v = 0; }
      else if (vb <= 0 && d2 >= 0 && d6 <= 0) { u = 0; v = d2 / (d2 - d6 || 1); }
      else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6) || 1); u = 1 - w; v = w; }
      else { const d = 1 / (va + vb + vc || 1); u = vb * d; v = vc * d; }
    }
  }
  s[0] = ax + bx * u + cx * v; s[1] = ay + by * u + cy * v; s[2] = az + bz * u + cz * v;
  const x = px - s[0], y = py - s[1], z = pz - s[2]; return x * x + y * y + z * z;
}
