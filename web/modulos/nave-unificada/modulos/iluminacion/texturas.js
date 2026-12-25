// texturas.js · generación procedural de texturas PBR para la biblioteca de materiales de La Malkevnia.
//
// Cada «tipo» produce un juego de mapas que guardan la ESTRUCTURA del material, no su color final:
//   - color:   modulación de albedo en sRGB (gris con ligero matiz; el color real lo pone material.color)
//   - normal:  mapa de normales en espacio tangente (verde = +v), derivado de una altura en milímetros (Sobel)
//   - orm:     R = oclusión, G = rugosidad, B = metalicidad, A = máscara de «metal desnudo» (desgaste, remates, tornillos)
//   - emisivo: (opcional) mapa emisivo en sRGB
// Todas las medidas se definen en milímetros físicos, así la apariencia no cambia con la resolución.
// Las texturas son periódicas (se repiten sin costuras).
//
// El núcleo es una función autocontenida: se ejecuta en el hilo principal (generación síncrona) y también,
// convertida a texto, dentro de unos cuantos Workers (generación asíncrona al cargar y al cambiar de nivel de calidad).
import * as THREE from 'three';

/* ======================================================================================================
 * Núcleo autocontenido: SIN referencias a nada de fuera de esta función (se serializa para el Worker).
 * ==================================================================================================== */
function nucleo() {
  'use strict';

  // ---------- azar reproducible ----------
  function azar(semilla) {
    let a = (semilla * 2654435761) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const sat = x => (x < 0 ? 0 : x > 1 ? 1 : x);
  const mezclar = (a, b, t) => a + (b - a) * t;

  // ---------- ruido de gradiente periódico (Perlin), sumado sobre `out` ----------
  function sumarPerlin(out, W, H, cx, cy, peso, semilla) {
    const r = azar(semilla), n = cx * cy, gx = new Float32Array(n), gy = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = r() * 6.283185307; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
    const i0 = new Int32Array(W), i1 = new Int32Array(W), fxs = new Float32Array(W), uxs = new Float32Array(W);
    for (let x = 0; x < W; x++) {
      const t = (x + 0.5) * cx / W, i = Math.floor(t), f = t - i;
      i0[x] = i % cx; i1[x] = (i + 1) % cx; fxs[x] = f; uxs[x] = f * f * f * (f * (f * 6 - 15) + 10);
    }
    for (let y = 0; y < H; y++) {
      const t = (y + 0.5) * cy / H, j = Math.floor(t), fy = t - j, uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
      const r0 = (j % cy) * cx, r1 = ((j + 1) % cy) * cx, fy1 = fy - 1, o = y * W;
      for (let x = 0; x < W;) {                               // celda a celda: sus cuatro gradientes son los mismos para todos sus texeles
        const i = i0[x], a = r0 + i, b = r0 + i1[x], c = r1 + i, d = r1 + i1[x];
        const ax = gx[a], ay = gy[a] * fy, bx = gx[b], by = gy[b] * fy, dx = gx[c], dy = gy[c] * fy1, ex = gx[d], ey = gy[d] * fy1;
        do {
          const fx = fxs[x], fx1 = fx - 1, u = uxs[x], n00 = ax * fx + ay, n01 = dx * fx + dy;
          const s0 = n00 + (bx * fx1 + by - n00) * u, s1 = n01 + (ex * fx1 + ey - n01) * u;
          out[o + x] += peso * (s0 + (s1 - s0) * uy);
        } while (++x < W && i0[x] === i);
      }
    }
  }

  /** fbm periódico normalizado a 0..1. cx, cy: celdas de la primera octava (enteros). */
  function fbm(W, H, cx, cy, octavas, ganancia, semilla) {
    const out = new Float32Array(W * H);
    let amp = 1;
    for (let o = 0; o < octavas; o++) {
      if (cx > W / 2 || cy > H / 2) break;
      sumarPerlin(out, W, H, Math.max(1, Math.round(cx)), Math.max(1, Math.round(cy)), amp, semilla * 7 + o * 131);
      amp *= ganancia; cx *= 2; cy *= 2;
    }
    return normalizar(out);
  }
  function normalizar(a) {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < a.length; i++) { const v = a[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    const k = hi > lo ? 1 / (hi - lo) : 0;
    for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) * k;
    return a;
  }
  function blanco(W, H, semilla) { const r = azar(semilla), a = new Float32Array(W * H); for (let i = 0; i < a.length; i++) a[i] = r(); return a; }

  // ---------- desenfoque de caja periódico (separable) ----------
  function cajaH(src, dst, W, H, r) {
    if (r < 1) { dst.set(src); return; }
    const inv = 1 / (2 * r + 1);
    for (let y = 0; y < H; y++) {
      const o = y * W; let s = 0;
      for (let k = -r; k <= r; k++) s += src[o + (((k % W) + W) % W)];
      let entra = (r + 1) % W, sale = ((-r % W) + W) % W;
      for (let x = 0; x < W; x++) {
        dst[o + x] = s * inv;
        s += src[o + entra] - src[o + sale]; if (++entra === W) entra = 0; if (++sale === W) sale = 0;
      }
    }
  }
  function cajaV(src, dst, W, H, r) {
    if (r < 1) { dst.set(src); return; }
    const inv = 1 / (2 * r + 1), s = new Float64Array(W);      // fila a fila, con una suma por columna: bajando columna a columna, el procesador iba a buscar cada dato a la memoria
    for (let k = -r; k <= r; k++) { const o = (((k % H) + H) % H) * W; for (let x = 0; x < W; x++) s[x] += src[o + x]; }
    for (let y = 0; y < H; y++) {
      const o = y * W, entra = ((y + r + 1) % H) * W, sale = ((((y - r) % H) + H) % H) * W;
      for (let x = 0; x < W; x++) { dst[o + x] = s[x] * inv; s[x] += src[entra + x] - src[sale + x]; }
    }
  }
  /** Desenfoque aproximadamente gaussiano (3 pasadas de caja). rx, ry en texeles. */
  function desenfocar(src, W, H, rx, ry, pasadas = 3) {
    const a = new Float32Array(src), b = new Float32Array(src.length);
    rx = Math.max(0, Math.round(rx)); ry = Math.max(0, Math.round(ry));
    for (let p = 0; p < pasadas; p++) { cajaH(a, b, W, H, rx); cajaV(b, a, W, H, ry); }
    return a;
  }

  // ---------- formas ----------
  /** Distancia con signo a una caja de esquinas redondeadas (negativa dentro). */
  function sdCaja(px, py, cx, cy, hx, hy, r) {
    const qx = Math.abs(px - cx) - hx + r, qy = Math.abs(py - cy) - hy + r;
    const ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0;
    return Math.min(Math.max(qx, qy), 0) + Math.sqrt(ox * ox + oy * oy) - r;
  }
  /** Diferencia periódica (mm) entre dos coordenadas en un lienzo de periodo P. */
  const dper = (a, b, P) => { let d = a - b; d -= P * Math.round(d / P); return d; };

  /** Recorre los texeles de un disco (con envoltura) y llama fn(i, dNormalizada 0..1, dxmm, dymm). */
  function enDisco(L, cxmm, cymm, Rmm, fn) {
    const { W, H, mx, my } = L;
    const x0 = Math.floor((cxmm - Rmm) / mx), x1 = Math.ceil((cxmm + Rmm) / mx);
    const y0 = Math.floor((cymm - Rmm) / my), y1 = Math.ceil((cymm + Rmm) / my);
    for (let y = y0; y <= y1; y++) {
      const yy = ((y % H) + H) % H, dy = (y + 0.5) * my - cymm;
      for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5) * mx - cxmm, d = Math.sqrt(dx * dx + dy * dy) / Rmm;
        if (d < 1) fn(yy * W + (((x % W) + W) % W), d, dx, dy);
      }
    }
  }
  /** Traza un segmento suave (arañazo) con envoltura: fn(i, intensidad 0..1, t a lo largo 0..1). */
  function enSegmento(L, ax, ay, bx, by, anchoMM, fn) {
    const { W, H, mx, my } = L, r = anchoMM * 0.5 + Math.max(mx, my);
    const x0 = Math.floor((Math.min(ax, bx) - r) / mx), x1 = Math.ceil((Math.max(ax, bx) + r) / mx);
    const y0 = Math.floor((Math.min(ay, by) - r) / my), y1 = Math.ceil((Math.max(ay, by) + r) / my);
    const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1e-6;
    for (let y = y0; y <= y1; y++) {
      const py = (y + 0.5) * my, yy = ((y % H) + H) % H;
      for (let x = x0; x <= x1; x++) {
        const px = (x + 0.5) * mx;
        const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l2));
        const dx = px - ax - vx * t, dy = py - ay - vy * t, d = Math.sqrt(dx * dx + dy * dy);
        const k = 1 - sstep(anchoMM * 0.5 - Math.max(mx, my) * 0.5, anchoMM * 0.5 + Math.max(mx, my) * 0.5, d);
        if (k > 0) fn(yy * W + (((x % W) + W) % W), k, t);
      }
    }
  }

  // ---------- salidas ----------
  // tabla lineal → sRGB (8 bits)
  const LUT = new Uint8Array(4096);
  for (let i = 0; i < 4096; i++) {
    const l = i / 4095, s = l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055;
    LUT[i] = Math.round(Math.max(0, Math.min(1, s)) * 255);
  }
  const aSRGB = l => LUT[(l <= 0 ? 0 : l >= 1 ? 4095 : (l * 4095 + 0.5) | 0)];

  /** Mapa de normales (Sobel) desde altura en mm. mx, my: mm por texel. */
  function mapaNormal(h, W, H, mx, my, fuerza = 1) {
    const out = new Uint8Array(W * H * 4), kx = fuerza / (8 * mx), ky = fuerza / (8 * my);
    for (let y = 0; y < H; y++) {
      const ym = ((y - 1 + H) % H) * W, y0 = y * W, yp = ((y + 1) % H) * W;
      for (let x = 0; x < W; x++) {
        const xm = (x - 1 + W) % W, xp = (x + 1) % W;
        const a = h[ym + xm], b = h[ym + x], c = h[ym + xp], d = h[y0 + xm], e = h[y0 + xp], f = h[yp + xm], g = h[yp + x], i = h[yp + xp];
        const dx = ((c + 2 * e + i) - (a + 2 * d + f)) * kx;   // dh/du
        const dy = ((f + 2 * g + i) - (a + 2 * b + c)) * ky;   // dh/dv (fila +1 = +v)
        const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1), o = (y0 + x) * 4;
        out[o] = (-dx * inv * 0.5 + 0.5) * 255 + 0.5;
        out[o + 1] = (-dy * inv * 0.5 + 0.5) * 255 + 0.5;
        out[o + 2] = (inv * 0.5 + 0.5) * 255 + 0.5;
        out[o + 3] = 255;
      }
    }
    return out;
  }
  /** Oclusión por cavidad: compara la altura con su media local a dos escalas (radios en mm). */
  function cavidad(h, L, r1, r2, k1, k2) {
    const a = desenfocar(h, L.W, L.H, r1 / L.mx, r1 / L.my, 2), b = desenfocar(h, L.W, L.H, r2 / L.mx, r2 / L.my, 2);
    const ao = new Float32Array(h.length);
    for (let i = 0; i < h.length; i++) {
      const c1 = a[i] - h[i], c2 = b[i] - h[i];
      ao[i] = sat(1 - Math.max(0, c1) * k1 - Math.max(0, c2) * k2);
    }
    return ao;
  }
  /** Empaqueta modulación de albedo (lineal, con matiz opcional), ORM+A y normales. */
  function empaquetar(L, campos, fuerzaNormal = 1) {
    const { W, H } = L, n = W * H;
    const { mod, tinte, ao, rug, met, desg, h, emi } = campos;
    const color = new Uint8Array(n * 4), orm = new Uint8Array(n * 4);
    const tr = tinte ? tinte[0] : 1, tg = tinte ? tinte[1] : 1, tb = tinte ? tinte[2] : 1;
    for (let i = 0; i < n; i++) {
      const m = mod[i], o = i * 4;
      color[o] = aSRGB(m * tr); color[o + 1] = aSRGB(m * tg); color[o + 2] = aSRGB(m * tb); color[o + 3] = 255;
      orm[o] = sat(ao ? ao[i] : 1) * 255 + 0.5;
      orm[o + 1] = sat(rug[i]) * 255 + 0.5;
      orm[o + 2] = sat(met ? met[i] : 0) * 255 + 0.5;
      orm[o + 3] = sat(desg ? desg[i] : 0) * 255 + 0.5;
    }
    const res = { W, H, color, orm, normal: mapaNormal(h, W, H, L.mx, L.my, fuerzaNormal) };
    if (emi) res.emisivo = emi;
    return res;
  }
  function lienzo(W, H, anchoMM, altoMM) { return { W, H, n: W * H, mx: anchoMM / W, my: altoMM / H, A: anchoMM, B: altoMM }; }
  const nuevo = (L, v = 0) => { const a = new Float32Array(L.n); if (v) a.fill(v); return a; };

  // Arañazos finos: líneas cortas con orientaciones preferentes. Devuelve campo 0..1.
  function aranazos(L, cantidad, largoMin, largoMax, ancho, semilla, angBase = null, dispersion = Math.PI) {
    const r = azar(semilla), out = nuevo(L);
    for (let s = 0; s < cantidad; s++) {
      const x = r() * L.A, y = r() * L.B, len = largoMin + (largoMax - largoMin) * Math.pow(r(), 2);
      const ang = angBase === null ? r() * Math.PI : angBase + (r() - 0.5) * dispersion;
      const bx = x + Math.cos(ang) * len, by = y + Math.sin(ang) * len, fuerza = 0.35 + 0.65 * r(), w = ancho * (0.6 + 0.8 * r());
      enSegmento(L, x, y, bx, by, w, (i, k, t) => { const v = k * fuerza * Math.sin(Math.PI * t) ** 0.4; if (v > out[i]) out[i] = v; });
    }
    return out;
  }

  /* ================================== GENERADORES ================================== */
  const G = {};

  // ---------- Pared de la nave: módulo de 1,5 × 3 m con el diseño original (franjas a la misma altura) ----------
  G.pared = (W, H, p) => {
    const L = lienzo(W, H, 1500, 3000), n = L.n, sem = p.semilla || 1, desgaste = p.desgaste ?? 0.35;
    const h = nuevo(L), rug = nuevo(L), met = nuevo(L), mod = nuevo(L), desg = nuevo(L), emi = new Uint8Array(n * 4);
    // paneles (mm, origen abajo a la izquierda): zócalo, central y superior
    const P = [
      { x0: 12, x1: 1488, y0: 22, y1: 738, t: 0.97 },
      { x0: 12, x1: 1488, y0: 800, y1: 2028, t: 1.0 },
      { x0: 12, x1: 1488, y0: 2086, y1: 2988, t: 1.03 },
    ];
    const ruidoA = fbm(W, H, 3, 6, 5, 0.5, sem + 1);       // manchas grandes
    const ruidoB = fbm(W, H, 12, 24, 4, 0.55, sem + 2);    // detalle medio
    const ruidoC = fbm(W, H, 48, 96, 3, 0.6, sem + 3);     // grano (piel de naranja, desconchones)
    const goteo = fbm(W, H, 40, 3, 4, 0.5, sem + 4);       // churretes verticales
    for (let y = 0; y < H; y++) {
      const ym = (y + 0.5) * L.my;
      for (let x = 0; x < W; x++) {
        const xm = (x + 0.5) * L.mx, i = y * W + x;
        let hh = 0, r = 0.68, m = 0.25, a = 0.8, dsg = 0, borde = 0;
        // ¿dentro de qué panel?
        for (let k = 0; k < 3; k++) {
          const q = P[k];
          if (ym < q.y0 - 8 || ym > q.y1 + 8) continue;
          const d = sdCaja(xm, ym, (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, (q.x1 - q.x0) / 2, (q.y1 - q.y0) / 2, 10);
          if (d < 0) {
            const bis = sstep(0, 7, -d);
            hh = 3 * bis; r = 0.4; m = 0.3; a = 0.8 * q.t;
            borde = Math.max(borde, sstep(1.5, 4, -d) * (1 - sstep(4, 7.5, -d)));   // arista convexa del bisel
          }
        }
        // panel central: cuarterón rehundido y moldura clara
        if (ym > 800 && ym < 2028) {
          const d2 = sdCaja(xm, ym, 750, 1414, 1356 / 2, 1108 / 2, 18);
          if (d2 < 0) { hh -= 1.0 * sstep(0, 4, -d2); a *= 0.96; }
          const d3 = sdCaja(xm, ym, 750, 1927.5, 656, 17.5, 6);
          if (d3 < 0) { const b = sstep(0, 3, -d3); hh += 1.8 * b; r = mezclar(r, 0.26, b); m = mezclar(m, 0.9, b); dsg = Math.max(dsg, b * 0.85); a = mezclar(a, 0.95, b); }
        }
        // panel superior: indicadores (huecos para las luces) y rejilla de ventilación
        if (ym > 2380 && ym < 2680) {
          for (const cx of [181.5, 252]) {
            const d4 = sdCaja(xm, ym, cx, 2531, 21, 121, 4);
            if (d4 < 1.5) { const b = sstep(1.5, -2, d4); hh -= 2.4 * b; r = mezclar(r, 0.12, b); m = mezclar(m, 0, b); a = mezclar(a, 0.18, b); }
          }
          if (xm > 1040 && xm < 1360) {
            for (let s = 0; s < 5; s++) {
              const d5 = sdCaja(xm, ym, 1200, 2420 + s * 56, 150, 9, 9);
              if (d5 < 1) { const b = sstep(1, -2.5, d5); hh -= 4 * b; r = mezclar(r, 0.7, b); a = mezclar(a, 0.12, b); }
            }
          }
        }
        // canal de la franja luminosa (738–800 mm) y del encuentro superior (2028–2086)
        if (ym > 738 && ym < 800) { hh = Math.min(hh, 0) - 0.5; r = 0.55; m = 0.6; a = 0.5; if (ym > 777 && ym < 799) { r = 0.2; a = 0.9; m = 0.0; } }
        // degradado vertical como el original (arriba algo más claro, abajo más oscuro)
        a *= mezclar(0.86, 1.04, ym / 3000);
        // suciedad: churretes bajo los canales y zócalo gastado
        const bajoCanal = Math.max(sstep(160, 0, 738 - ym) * (ym < 738 ? 1 : 0), sstep(240, 0, 2028 - ym) * (ym < 2028 && ym > 800 ? 1 : 0));
        const sucio = bajoCanal * sstep(0.45, 0.85, goteo[i]) * 0.35;
        a *= 1 - sucio;
        r += sucio * 0.25;
        // manchas de rugosidad (huellas, limpieza) y variación suave de color
        r += (ruidoA[i] - 0.5) * 0.16 + (ruidoB[i] - 0.5) * 0.08;
        if (ym > 850 && ym < 1650) r += sstep(0.62, 0.8, ruidoB[i]) * 0.12;   // huellas a la altura de las manos
        a *= 0.94 + 0.1 * ruidoA[i];
        hh += (ruidoC[i] - 0.5) * 0.06;
        // desgaste de aristas: metal visto donde el bisel es convexo y el ruido lo permite
        const umbral = 1 - desgaste * 0.9;
        const w = borde * sstep(umbral - 0.06, umbral + 0.06, ruidoC[i] * 0.6 + ruidoB[i] * 0.4 + (ym < 400 ? 0.12 : 0));
        if (w > 0) { dsg = Math.max(dsg, w); r = mezclar(r, 0.3, w); m = mezclar(m, 1, w); hh -= 0.15 * w; }
        h[i] = hh; rug[i] = r; met[i] = m; mod[i] = a; desg[i] = dsg;
      }
    }
    // tornillos (posiciones del diseño original) y del zócalo
    const tornillos = [[94, 2906], [1406, 2906], [94, 2180], [1406, 2180], [60, 70], [1440, 70], [60, 690], [1440, 690], [60, 860], [1440, 860], [60, 1968], [1440, 1968]];
    for (const [tx, ty] of tornillos) {
      enDisco(L, tx, ty, 9, (i, d) => {
        const cupula = Math.sqrt(Math.max(0, 1 - d * d));
        const ranura = d < 0.45 ? 0.55 : 0;          // hueco hexagonal aproximado
        h[i] = Math.max(h[i], 3 + 1.4 * cupula - ranura); rug[i] = 0.3; met[i] = 0.95; desg[i] = 1; mod[i] = 0.85;
      });
      enDisco(L, tx, ty, 13, (i, d) => { if (d > 0.69) { h[i] -= 0.4 * Math.sin((d - 0.69) / 0.31 * Math.PI); } });
    }
    // rozaduras en el zócalo (pies, carros)
    const raya = aranazos(L, 140, 20, 160, 1.2, sem + 9, 0, 0.5);
    for (let y = 0; y < H; y++) {
      const ym = (y + 0.5) * L.my, k = sstep(560, 80, ym);
      if (k <= 0) continue;
      for (let x = 0; x < W; x++) { const i = y * W + x, s = raya[i] * k; if (s > 0.02) { mod[i] *= 1 + 0.35 * s; rug[i] = mezclar(rug[i], 0.55, s); desg[i] = Math.max(desg[i], s * 0.5); h[i] -= 0.08 * s; } }
    }
    const ao = cavidad(h, L, 6, 30, 0.25, 0.08);
    for (let i = 0; i < n; i++) { mod[i] *= 0.55 + 0.45 * ao[i]; rug[i] += (1 - ao[i]) * 0.2; }
    // emisivo propio (sólo se usa si no se reutiliza el de la nave): franja baja e indicadores
    for (let y = 0; y < H; y++) {
      const ym = (y + 0.5) * L.my;
      for (let x = 0; x < W; x++) {
        const xm = (x + 0.5) * L.mx, o = (y * W + x) * 4;
        let er = 0, eg = 0, eb = 0;
        if (ym > 779.3 && ym < 796.9) { er = 0x6b; eg = 0x4f; eb = 0xd8; }
        if (ym > 2414 && ym < 2648 && ((xm > 164 && xm < 199) || (xm > 234 && xm < 270))) { er = 0x8a; eg = 0x74; eb = 0xff; }
        emi[o] = er; emi[o + 1] = eg; emi[o + 2] = eb; emi[o + 3] = 255;
      }
    }
    return empaquetar(L, { mod, ao, rug, met, desg, h, emi, tinte: [0.99, 0.98, 1.0] });
  };

  // ---------- Casco: chapas escalonadas con remaches, escotilla y desgaste (2 × 2 m) ----------
  G.casco = (W, H, p) => {
    const L = lienzo(W, H, 2000, 2000), n = L.n, sem = p.semilla || 3, desgaste = p.desgaste ?? 0.35, r0 = azar(sem);
    const h = nuevo(L), rug = nuevo(L), met = nuevo(L), mod = nuevo(L), desg = nuevo(L);
    // filas de chapas de 500 mm con juntas verticales al tresbolillo
    const filas = [];
    for (let f = 0; f < 4; f++) {
      const cortes = [0]; let x = (f % 2) * 250 + r0() * 120;
      cortes[0] = x;
      while (true) { x += [500, 750, 1000][(r0() * 3) | 0]; if (x >= cortes[0] + 2000 - 300) break; cortes.push(x); }
      filas.push({ y0: f * 500, cortes, tintes: cortes.map(() => 0.93 + r0() * 0.12) });
    }
    const ruidoA = fbm(W, H, 4, 4, 5, 0.5, sem + 1), ruidoB = fbm(W, H, 16, 16, 4, 0.55, sem + 2), ruidoC = fbm(W, H, 64, 64, 3, 0.6, sem + 3);
    for (let y = 0; y < H; y++) {
      const ym = (y + 0.5) * L.my, f = Math.min(3, (ym / 500) | 0), fila = filas[f], dyS = Math.min(ym - fila.y0, fila.y0 + 500 - ym);
      for (let x = 0; x < W; x++) {
        const xm = (x + 0.5) * L.mx, i = y * W + x;
        // distancia a la junta vertical más cercana de la fila (periódica)
        let dx = 1e9, idx = 0;
        for (let c = 0; c < fila.cortes.length; c++) { const d = Math.abs(dper(xm, fila.cortes[c], 2000)); if (d < dx) { dx = d; idx = c; } }
        const tinte = fila.tintes[(dper(xm, fila.cortes[idx], 2000) < 0 ? idx - 1 + fila.cortes.length : idx) % fila.cortes.length];
        const d = Math.min(dx, dyS) - 5;   // junta de 10 mm
        const bis = sstep(0, 6, d);
        let hh = 2.5 * bis, r = mezclar(0.7, 0.4, bis), m = mezclar(0.2, 0.35, bis), a = 0.8 * tinte, dsg = 0;
        const borde = sstep(1, 3.5, d) * (1 - sstep(3.5, 7, d));
        const umbral = 1 - desgaste * 0.9;
        const w = borde * sstep(umbral - 0.06, umbral + 0.06, ruidoC[i] * 0.6 + ruidoB[i] * 0.4);
        if (w > 0) { dsg = w; r = mezclar(r, 0.3, w); m = mezclar(m, 1, w); hh -= 0.15 * w; }
        r += (ruidoA[i] - 0.5) * 0.18 + (ruidoB[i] - 0.5) * 0.08;
        a *= 0.92 + 0.12 * ruidoA[i];
        hh += (ruidoC[i] - 0.5) * 0.05;
        h[i] = hh; rug[i] = r; met[i] = m; mod[i] = a; desg[i] = dsg;
      }
    }
    // remaches a lo largo de las juntas horizontales
    for (let f = 0; f < 4; f++) for (const lado of [22, -22]) {
      const yy = f * 500 + (lado > 0 ? lado : 500 + lado);
      for (let xr = 25; xr < 2000; xr += 50) enDisco(L, xr, yy, 4.5, (i, d) => { const c = Math.sqrt(1 - d * d); h[i] = Math.max(h[i], 2.5 + 1.1 * c); rug[i] = 0.32; met[i] = 0.9; desg[i] = Math.max(desg[i], 0.8); });
    }
    // escotilla de servicio con cuatro tornillos
    const ex = 300 + r0() * 1200, ey = 1000 + 120;
    for (let y = 0; y < H; y++) {
      const ym = (y + 0.5) * L.my; if (Math.abs(ym - ey) > 130) continue;
      for (let x = 0; x < W; x++) {
        const xm = (x + 0.5) * L.mx, i = y * W + x, d = Math.abs(sdCaja(xm, ym, ex, ey, 160, 100, 14));
        if (d < 4) { const b = 1 - sstep(1, 4, d); h[i] -= 1.6 * b; rug[i] = mezclar(rug[i], 0.75, b); }
      }
    }
    for (const [sx, sy] of [[-138, -78], [138, -78], [-138, 78], [138, 78]]) enDisco(L, ex + sx, ey + sy, 7, (i, d) => { const c = Math.sqrt(1 - d * d); h[i] = Math.max(h[i], 2.5 + c - (d < 0.4 ? 0.5 : 0)); rug[i] = 0.3; met[i] = 0.95; desg[i] = 1; });
    const ao = cavidad(h, L, 5, 25, 0.28, 0.08);
    for (let i = 0; i < n; i++) { mod[i] *= 0.55 + 0.45 * ao[i]; rug[i] += (1 - ao[i]) * 0.2; }
    return empaquetar(L, { mod, ao, rug, met, desg, h });
  };

  // ---------- Pintura gastada sobre metal cepillado (1 × 1 m) ----------
  G.pintura = (W, H, p) => {
    const L = lienzo(W, H, 1000, 1000), n = L.n, sem = p.semilla || 5, desgaste = Math.max(0, Math.min(1, p.desgaste ?? 0.4));
    const h = nuevo(L), rug = nuevo(L), met = nuevo(L), mod = nuevo(L), desg = nuevo(L);
    const ruidoA = fbm(W, H, 3, 3, 5, 0.5, sem + 1), ruidoB = fbm(W, H, 10, 10, 5, 0.55, sem + 2), ruidoC = fbm(W, H, 40, 40, 3, 0.65, sem + 3);
    const veta = desenfocar(blanco(W, H, sem + 4), W, H, 60 / L.mx, 0.5, 2);   // cepillado bajo la pintura
    normalizar(veta);
    const ray = aranazos(L, 90 + desgaste * 260, 15, 140, 0.9, sem + 5);
    // juntas: dos chapas por tesela, con desconchones concentrados en las aristas
    const juntas = [0, 500];
    const pot = nuevo(L);   // potencial de desgaste
    for (let y = 0; y < H; y++) {
      const ym = (y + 0.5) * L.my;
      for (let x = 0; x < W; x++) {
        const xm = (x + 0.5) * L.mx, i = y * W + x;
        let dj = Math.min(Math.abs(dper(ym, juntas[0], 1000)), Math.abs(dper(ym, juntas[1], 1000)));
        dj = Math.min(dj, Math.abs(dper(xm, 0, 1000)));
        const arista = Math.exp(-Math.max(0, dj - 4) / 22);
        pot[i] = 0.55 * ruidoB[i] + 0.3 * ruidoC[i] + 0.38 * arista + 0.12 * ruidoA[i];
        h[i] = dj < 4 ? -1.2 * (1 - sstep(2, 4, dj)) : 0;
      }
    }
    const umbral = 1.12 - desgaste * 0.72;
    for (let i = 0; i < n; i++) {
      const chip = sstep(umbral - 0.015, umbral + 0.015, pot[i]);
      const imp = sstep(umbral - 0.06, umbral - 0.015, pot[i]) * (1 - chip);   // anillo de imprimación
      const s = ray[i] * (0.4 + desgaste);
      const metal = Math.max(chip, sstep(0.25, 0.6, s));
      const vt = veta[i];
      // pintura: piel de naranja suave
      let r = 0.42 + (ruidoA[i] - 0.5) * 0.14 + (ruidoC[i] - 0.5) * 0.05;
      let a = 0.8 * (0.94 + 0.1 * ruidoA[i]);
      let m = 0.0;
      // imprimación (más oscura y mate)
      a = mezclar(a, 0.42, imp); r = mezclar(r, 0.75, imp);
      // metal desnudo cepillado
      a = mezclar(a, 0.72 + 0.28 * vt, metal); r = mezclar(r, 0.24 + 0.16 * vt, metal); m = mezclar(m, 1, metal);
      h[i] += 0.12 * (1 - metal) + 0.04 * imp + (ruidoC[i] - 0.5) * 0.02 + vt * 0.004 * metal;
      rug[i] = r; met[i] = m; mod[i] = a; desg[i] = metal;
    }
    const ao = cavidad(h, L, 4, 18, 0.5, 0.15);
    for (let i = 0; i < n; i++) mod[i] *= 0.7 + 0.3 * ao[i];
    return empaquetar(L, { mod, ao, rug, met, desg, h }, 1.5);
  };

  // ---------- Metal cepillado (0,6 × 0,6 m), vetas a lo largo de u ----------
  G.cepillado = (W, H, p) => {
    const L = lienzo(W, H, 600, 600), n = L.n, sem = p.semilla || 7;
    const veta = desenfocar(blanco(W, H, sem), W, H, 90 / L.mx, 0.35 / L.my, 2); normalizar(veta);
    const vetaFina = desenfocar(blanco(W, H, sem + 1), W, H, 25 / L.mx, 0, 1); normalizar(vetaFina);
    const ruidoA = fbm(W, H, 3, 3, 4, 0.5, sem + 2), ruidoB = fbm(W, H, 12, 12, 3, 0.5, sem + 3);
    const ray = aranazos(L, 60, 10, 90, 0.5, sem + 4);
    const h = nuevo(L), rug = nuevo(L), met = nuevo(L, 1), mod = nuevo(L);
    for (let i = 0; i < n; i++) {
      const v = veta[i] * 0.6 + vetaFina[i] * 0.4, s = ray[i];
      h[i] = v * 0.012 + s * -0.01;
      rug[i] = 0.2 + v * 0.1 + (ruidoA[i] - 0.5) * 0.12 + sstep(0.6, 0.85, ruidoB[i]) * 0.06 + s * 0.12;
      mod[i] = 0.86 + 0.1 * v + 0.04 * ruidoA[i] - 0.06 * s;
    }
    return empaquetar(L, { mod, rug, met, h }, 1);
  };

  // ---------- Suelo de cubierta: 2 × 2 planchas de 1,5 m con juntas, banda antideslizante y tornillos ----------
  G.suelo = (W, H, p) => {
    const L = lienzo(W, H, 3000, 3000), n = L.n, sem = p.semilla || 11, r0 = azar(sem);
    const h = nuevo(L), rug = nuevo(L), met = nuevo(L), mod = nuevo(L), desg = nuevo(L);
    const ruidoA = fbm(W, H, 4, 4, 5, 0.5, sem + 1), ruidoB = fbm(W, H, 18, 18, 4, 0.55, sem + 2), ruidoC = fbm(W, H, 80, 80, 2, 0.6, sem + 3);
    const tintes = [0, 1, 2, 3].map(() => 0.92 + r0() * 0.12), giros = [0, 1, 2, 3].map(() => r0() < 0.5);
    const paso = 42, largo = 13, radio = 4.2;   // rombos antideslizantes (mm)
    for (let y = 0; y < H; y++) {
      const ym = (y + 0.5) * L.my, py = ym % 1500, fy = (ym / 1500) | 0;
      for (let x = 0; x < W; x++) {
        const xm = (x + 0.5) * L.mx, px = xm % 1500, fx = (xm / 1500) | 0, pl = fy * 2 + fx, i = y * W + x;
        const d = sdCaja(px, py, 750, 750, 745, 745, 6);          // junta de 10 mm entre planchas
        const bis = sstep(0, 3.5, -d);
        let hh = 2 * bis, r = mezclar(0.75, 0.3, bis), m = mezclar(0.2, 0.55, bis), a = 0.8 * tintes[pl], dsg = 0;
        // banda antideslizante (anillo de 130 mm a 70 mm del borde)
        const dIn = -d;
        const enBanda = sstep(66, 70, dIn) * (1 - sstep(196, 200, dIn));
        if (enBanda > 0) {
          let qx = px, qy = py; if (giros[pl]) { const t = qx; qx = qy; qy = t; }
          const cx = Math.floor(qx / paso), cy = Math.floor(qy / paso);
          const lx = qx - (cx + 0.5) * paso, ly = qy - (cy + 0.5) * paso, s = ((cx + cy) & 1) ? 1 : -1;
          // rombo alargado: cápsula girada ±45°
          const u = (lx + s * ly) * 0.7071, v = (s * lx - ly) * 0.7071;
          const uu = Math.max(Math.abs(u) - largo, 0), dd = Math.sqrt(uu * uu + v * v) - radio;
          const relieve = Math.sqrt(sat(-dd / radio)) * enBanda;
          hh += 0.9 * relieve; r = mezclar(r, 0.52, enBanda * 0.6) - 0.12 * relieve; dsg = Math.max(dsg, relieve * sstep(0.55, 0.8, ruidoB[i]) * 0.6);
          a *= 1 - 0.1 * enBanda + 0.1 * relieve;
          // línea rehundida que delimita la banda
        }
        const lin = Math.min(Math.abs(dIn - 64), Math.abs(dIn - 202));
        if (lin < 2.5) { const b = 1 - sstep(1, 2.5, lin); hh -= 0.7 * b; r = mezclar(r, 0.7, b); }
        // zona central pulida por el paso, con manchas suaves
        r += (ruidoA[i] - 0.5) * 0.14 + (ruidoB[i] - 0.5) * 0.06 - sstep(0.55, 0.85, ruidoA[i]) * 0.08 * bis;
        a *= 0.93 + 0.1 * ruidoA[i];
        hh += (ruidoC[i] - 0.5) * 0.03;
        h[i] = hh; rug[i] = r; met[i] = m; mod[i] = a; desg[i] = dsg;
      }
    }
    // tornillos avellanados en las esquinas de cada plancha y a media arista
    for (let fy = 0; fy < 2; fy++) for (let fx = 0; fx < 2; fx++) {
      for (const [tx, ty] of [[35, 35], [1465, 35], [35, 1465], [1465, 1465], [750, 35], [750, 1465], [35, 750], [1465, 750]]) {
        enDisco(L, fx * 1500 + tx, fy * 1500 + ty, 9, (i, dn, dx, dy) => {
          const cruz = (Math.abs(dx) < 1.1 || Math.abs(dy) < 1.1) && dn < 0.62 ? 0.8 : 0;
          h[i] = 2 - 0.3 * dn - cruz; rug[i] = 0.28; met[i] = 0.9; desg[i] = 1; mod[i] = 0.8;
        });
        enDisco(L, fx * 1500 + tx, fy * 1500 + ty, 11, (i, dn) => { if (dn > 0.8) h[i] -= 0.35; });
      }
    }
    const ao = cavidad(h, L, 5, 28, 0.3, 0.1);
    for (let i = 0; i < n; i++) { mod[i] *= 0.6 + 0.4 * ao[i]; rug[i] += (1 - ao[i]) * 0.25; }
    return empaquetar(L, { mod, ao, rug, met, desg, h });
  };

  // ---------- Techo: paneles mate de 1,5 m, microperforados ----------
  G.techo = (W, H, p) => {
    const L = lienzo(W, H, 1500, 1500), n = L.n, sem = p.semilla || 13;
    const h = nuevo(L), rug = nuevo(L), met = nuevo(L), mod = nuevo(L);
    const ruidoA = fbm(W, H, 3, 3, 4, 0.5, sem + 1), ruidoC = fbm(W, H, 50, 50, 2, 0.6, sem + 2);
    const paso = 20, rad = 3.2;
    for (let y = 0; y < H; y++) {
      const ym = (y + 0.5) * L.my;
      for (let x = 0; x < W; x++) {
        const xm = (x + 0.5) * L.mx, i = y * W + x;
        const d = sdCaja(xm, ym, 750, 750, 742, 742, 8);
        const bis = sstep(0, 5, -d);
        let hh = 2.5 * bis, r = mezclar(0.9, 0.82, bis), a = 0.8, m = 0.15;
        // marco interior en relieve y campo microperforado
        const dIn = sdCaja(xm, ym, 750, 750, 640, 640, 30);
        hh -= 0.6 * sstep(-2, 2, dIn) * bis;   // el campo queda un poco rehundido
        if (dIn < -6) {
          const lx = ((xm % paso) + paso) % paso - paso / 2, ly = ((ym % paso) + paso) % paso - paso / 2;
          const dd = Math.sqrt(lx * lx + ly * ly);
          const hueco = 1 - sstep(rad - 0.8, rad + 0.6, dd);
          hh -= 2.2 * hueco; a *= 1 - 0.75 * hueco; r = mezclar(r, 0.95, hueco);
        }
        r += (ruidoA[i] - 0.5) * 0.08; a *= 0.95 + 0.08 * ruidoA[i]; hh += (ruidoC[i] - 0.5) * 0.04;
        h[i] = hh; rug[i] = r; met[i] = m; mod[i] = a;
      }
    }
    for (const [tx, ty] of [[40, 40], [1460, 40], [40, 1460], [1460, 1460]]) enDisco(L, tx, ty, 7, (i, d) => { h[i] = 2.5 + 0.8 * Math.sqrt(1 - d * d); rug[i] = 0.4; met[i] = 0.8; mod[i] = 0.9; });
    const ao = cavidad(h, L, 4, 22, 0.3, 0.1);
    for (let i = 0; i < n; i++) mod[i] *= 0.6 + 0.4 * ao[i];
    return empaquetar(L, { mod, ao, rug, met, h });
  };

  // ---------- Terciopelo: tejido fino + pelo aplastado (0,4 m) ----------
  G.terciopelo = (W, H, p) => {
    const L = lienzo(W, H, 400, 400), n = L.n, sem = p.semilla || 17;
    const h = nuevo(L), rug = nuevo(L), mod = nuevo(L);
    const pelo = fbm(W, H, 3, 4, 5, 0.55, sem + 1), pelo2 = fbm(W, H, 9, 7, 4, 0.5, sem + 2);
    const fibra = desenfocar(blanco(W, H, sem + 3), W, H, 0, 4 / L.my, 1); normalizar(fibra);
    const paso = 2.4;   // mm por hilo
    for (let y = 0; y < H; y++) {
      const ym = (y + 0.5) * L.my;
      for (let x = 0; x < W; x++) {
        const xm = (x + 0.5) * L.mx, i = y * W + x;
        const cx = Math.floor(xm / paso), cy = Math.floor(ym / paso);
        const fx = xm / paso - cx, fy = ym / paso - cy;
        // sarga: el hilo de arriba alterna en diagonal
        const arriba = ((cx + cy * 1) % 4) < 2;
        const t = arriba ? Math.sin(fx * Math.PI) : Math.sin(fy * Math.PI);
        const tejido = 0.5 + 0.5 * t;
        const aplast = pelo[i] * 0.7 + pelo2[i] * 0.3;
        h[i] = tejido * 0.05 + aplast * 0.6 + fibra[i] * 0.03;
        rug[i] = 0.86 + aplast * 0.1;
        mod[i] = 0.8 * (0.86 + 0.2 * aplast + 0.04 * tejido);
      }
    }
    return empaquetar(L, { mod, rug, h }, 1);
  };

  // ---------- Madera lacada oscura: vetas y poro (1,2 m) ----------
  G.lacado = (W, H, p) => {
    const L = lienzo(W, H, 1200, 1200), n = L.n, sem = p.semilla || 19;
    const h = nuevo(L), rug = nuevo(L), mod = nuevo(L);
    const torsion = fbm(W, H, 2, 6, 4, 0.5, sem + 1), torsion2 = fbm(W, H, 4, 18, 3, 0.5, sem + 2);
    const poro = desenfocar(blanco(W, H, sem + 3), W, H, 2.2 / L.mx, 0, 1); normalizar(poro);
    const manchas = fbm(W, H, 3, 3, 3, 0.5, sem + 4);
    const anillos = 26;   // ciclos por tesela (entero: periódico)
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x, v = (y + 0.5) / H;
        const fase = v * anillos + torsion[i] * 2.2 + torsion2[i] * 0.6;
        const f = fase - Math.floor(fase);
        // madera tardía: banda oscura asimétrica
        const tardia = Math.pow(sstep(0.55, 0.95, f) * (1 - sstep(0.95, 1.0, f)), 0.8);
        const pr = sstep(0.82, 0.97, poro[i]) * (0.4 + 0.6 * tardia);
        mod[i] = 0.8 * (0.86 - 0.3 * tardia + 0.12 * manchas[i]) * (1 - 0.35 * pr);
        rug[i] = 0.5 + 0.2 * pr + 0.05 * tardia;
        h[i] = -0.05 * pr - 0.012 * tardia;
      }
    }
    return empaquetar(L, { mod, rug, h }, 1);
  };

  // ---------- Laminado satinado (estanterías tipo Kallax), 0,6 m ----------
  G.laminado = (W, H, p) => {
    const L = lienzo(W, H, 600, 600), n = L.n, sem = p.semilla || 23;
    const ruidoA = fbm(W, H, 2, 2, 4, 0.5, sem + 1), grano = fbm(W, H, 32, 32, 2, 0.5, sem + 2);
    const h = nuevo(L), rug = nuevo(L), mod = nuevo(L);
    for (let i = 0; i < n; i++) { h[i] = grano[i] * 0.01; rug[i] = 0.5 + (ruidoA[i] - 0.5) * 0.12; mod[i] = 0.8 * (0.97 + 0.04 * ruidoA[i] + 0.02 * grano[i]); }
    return empaquetar(L, { mod, rug, h }, 1);
  };

  // ---------- Panel de luz: difusor con malla de LED y marco (1,2 m) ----------
  G.panelLuz = (W, H, p) => {
    const L = lienzo(W, H, 1200, 1200), n = L.n, sem = p.semilla || 29;
    const h = nuevo(L), rug = nuevo(L), met = nuevo(L), mod = nuevo(L), emi = new Uint8Array(n * 4);
    const ruido = fbm(W, H, 6, 6, 3, 0.5, sem);
    const paso = 50;
    for (let y = 0; y < H; y++) {
      const ym = (y + 0.5) * L.my;
      for (let x = 0; x < W; x++) {
        const xm = (x + 0.5) * L.mx, i = y * W + x;
        const d = sdCaja(xm, ym, 600, 600, 560, 560, 20);       // borde del difusor (marco de 40 mm)
        const dentro = sstep(1, -1, d);
        // malla de LED que se intuye a través del difusor
        const lx = ((xm % paso) + paso) % paso - paso / 2, ly = ((ym % paso) + paso) % paso - paso / 2;
        const led = Math.exp(-(lx * lx + ly * ly) / (2 * 11 * 11));
        // microprismas: retícula fina a 45°
        const pr = 0.5 + 0.5 * Math.sin((xm + ym) * 0.9) * Math.sin((xm - ym) * 0.9);
        const borde = sstep(-40, 0, d);   // caída de luz hacia el marco
        let e = (0.8 + 0.16 * led + 0.04 * pr) * (1 - 0.35 * borde) * (0.97 + 0.06 * ruido[i]);
        e *= dentro;
        const eb = Math.round(Math.min(1, e) * 255);
        emi[i * 4] = eb; emi[i * 4 + 1] = eb; emi[i * 4 + 2] = eb; emi[i * 4 + 3] = 255;
        h[i] = dentro ? 0.02 * pr : 1.2 * sstep(0, 3, d);
        rug[i] = dentro ? 0.3 : 0.45; met[i] = dentro ? 0 : 0.8; mod[i] = dentro ? 0.9 : 0.35;
      }
    }
    for (let i = 0; i < n * 4; i += 4) { const e = emi[i] / 255; emi[i] = emi[i + 1] = emi[i + 2] = LUT[Math.min(4095, (e * 4095) | 0)]; }
    return empaquetar(L, { mod, rug, met, h, emi });
  };

  // ---------- Polvo y huellas para cristales (1 m): sólo rugosidad ----------
  G.polvo = (W, H, p) => {
    const L = lienzo(W, H, 1000, 1000), n = L.n, sem = p.semilla || 31;
    const a = fbm(W, H, 3, 3, 5, 0.55, sem + 1), b = fbm(W, H, 14, 14, 3, 0.5, sem + 2);
    const pasadas = desenfocar(blanco(W, H, sem + 3), W, H, 30 / L.mx, 2 / L.my, 2); normalizar(pasadas);
    const h = nuevo(L), rug = nuevo(L), mod = nuevo(L, 1);
    for (let i = 0; i < n; i++) {
      const m = sstep(0.5, 0.9, a[i]) * 0.7 + sstep(0.62, 0.9, b[i]) * 0.3 + sstep(0.7, 0.95, pasadas[i]) * 0.25;
      rug[i] = 0.04 + 0.5 * m;   // se escala por material.roughness
    }
    return empaquetar(L, { mod, rug, h });
  };

  // ---------- Variación «macro» (256²): ruido grande para romper la repetición en el shader ----------
  G.macro = (W, H, p) => {
    const sem = p.semilla || 37, a = fbm(W, H, 2, 2, 5, 0.55, sem + 1), b = fbm(W, H, 5, 5, 4, 0.5, sem + 2), c = fbm(W, H, 11, 11, 3, 0.5, sem + 3);
    const out = new Uint8Array(W * H * 4);
    for (let i = 0; i < W * H; i++) { out[i * 4] = a[i] * 255; out[i * 4 + 1] = b[i] * 255; out[i * 4 + 2] = c[i] * 255; out[i * 4 + 3] = 255; }
    return { W, H, datos: out };
  };

  return {
    generar(tipo, W, H, p = {}) {
      const g = G[tipo];
      if (!g) throw new Error('tipo de textura desconocido: ' + tipo);
      const r = g(W, H, p);
      if (!p.paquete) return r;
      // dos texturas en vez de tres: a = albedo + desgaste, b = normal.xy + rugosidad + oclusión
      // (el metal no hace falta: es el del material más el que asoma con el desgaste)
      const a = r.color, b = new Uint8Array(W * H * 4), n = r.normal, o = r.orm;
      for (let k = 0; k < b.length; k += 4) { a[k + 3] = o[k + 3]; b[k] = n[k]; b[k + 1] = n[k + 1]; b[k + 2] = o[k + 1]; b[k + 3] = o[k]; }
      return { W, H, a, b, emisivo: r.emisivo || null };
    },
    tipos: Object.keys(G),
  };
}

/* ======================================================================================================
 * Parte que sí depende de THREE: catálogo, caché, Worker y conversión a texturas.
 * ==================================================================================================== */

/** Tamaño físico de cada tipo (m), relación de resolución con el nivel (resTextura · factor) y tope: con 1024 ya hay más detalle del que se ve desde donde uno puede ponerse. */
export const CATALOGO = {
  pared: { ancho: 1.5, alto: 3.0, factor: 1, aspecto: 0.5 },   // W = N/2, H = N
  casco: { ancho: 2.0, alto: 2.0, factor: 1 },
  pintura: { ancho: 1.0, alto: 1.0, factor: 1, tope: 1024 },
  cepillado: { ancho: 0.6, alto: 0.6, factor: 0.5 },
  suelo: { ancho: 3.0, alto: 3.0, factor: 1 },
  techo: { ancho: 1.5, alto: 1.5, factor: 1, tope: 1024 },
  terciopelo: { ancho: 0.4, alto: 0.4, factor: 0.5 },
  lacado: { ancho: 1.2, alto: 1.2, factor: 1, tope: 1024 },
  laminado: { ancho: 0.6, alto: 0.6, factor: 0.25 },
  panelLuz: { ancho: 1.2, alto: 1.2, factor: 0.5 },
  polvo: { ancho: 1.0, alto: 1.0, factor: 0.25 },
};

let _nucleo = null;
const nucleoLocal = () => (_nucleo ||= nucleo());

/** Resolución (W, H) de un tipo para una resTextura dada. Mínimo 64 texeles. */
export function tamano(tipo, resTextura) {
  const c = CATALOGO[tipo] || { factor: 1 };
  const H = Math.max(64, Math.min(c.tope || 4096, Math.round(resTextura * c.factor)));
  const W = Math.max(32, Math.round(H * (c.aspecto || 1)));
  return { W, H };
}

/** Genera los datos de un tipo en el hilo principal (síncrono). */
export function generarDatos(tipo, W, H, params = {}) { return nucleoLocal().generar(tipo, W, H, params); }

// ---------- Workers (generación sin bloquear el hilo principal) ----------
// Un corro: en ultra cada textura son uno o dos segundos de procesador y la nave usa nueve. La cola es nuestra, con lo más grande
// delante, y un encargo que ya no hace falta (ha cambiado el nivel de calidad) se cae de ella sin hacerse.
const CORRO = Math.max(1, Math.min(6, (globalThis.navigator?.hardwareConcurrency || 4) - 2));
let corro = [], cola = [], fuente = null, workerFallo = false, avisado = false, jubilar = 0;
const enCasa = q => setTimeout(() => { try { q.si(generarDatos(q.tipo, q.W, q.H, q.p)); } catch (e) { q.no(e); } }, 0);
function contratar() {
  try {
    if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') throw 0;
    fuente ||= URL.createObjectURL(new Blob([`const N=(${nucleo.toString()})();
self.onmessage=e=>{const{tipo,W,H,p}=e.data;try{const r=N.generar(tipo,W,H,p);const t=[];for(const k of['color','normal','orm','emisivo','datos','a','b'])if(r[k])t.push(r[k].buffer);self.postMessage({r},t);}catch(err){self.postMessage({error:String(err&&err.message||err)});}};`], { type: 'text/javascript' }));
    const w = new Worker(fuente); w.q = null;
    w.onmessage = e => { const q = w.q; w.q = null; if (q) e.data.error ? q.no(new Error(e.data.error)) : q.si(e.data.r); repartir(); };
    w.onerror = () => { workerFallo = true; cerrarWorker(); };
    corro.push(w); return w;
  } catch (_) { workerFallo = true; return null; }
}
function repartir() {
  avisado = false; clearTimeout(jubilar);
  while (cola.length && !workerFallo) {
    const w = corro.find(x => !x.q) || (corro.length < CORRO ? contratar() : null); if (!w) break;
    const { tipo, W, H, p } = w.q = cola.shift(); w.postMessage({ tipo, W, H, p });
  }
  if (workerFallo) cerrarWorker();
  else if (corro.length && corro.every(x => !x.q)) jubilar = setTimeout(cerrarWorker, 4000);      // cada uno guarda decenas de MB
}

/** Genera los datos fuera del hilo principal si se puede (si no, en un setTimeout). Promesa; null si otro encargo del mismo tipo lo releva antes de empezar. */
export function generarDatosAsync(tipo, W, H, params = {}) {
  return new Promise((si, no) => {
    cola = cola.filter(q => q.tipo !== tipo || q.si(null));
    cola.push({ tipo, W, H, p: params, si, no }); cola.sort((a, b) => b.W * b.H - a.W * a.H);
    if (!avisado) { avisado = true; queueMicrotask(repartir); }
  });
}

/** Detiene los Workers. Lo que estuviera a medias se resuelve en el hilo principal, o se olvida. */
export function cerrarWorker(olvidar = false) {
  clearTimeout(jubilar); const quedan = [...corro.map(w => w.q).filter(Boolean), ...cola.splice(0)];
  for (const w of corro.splice(0)) { try { w.terminate(); } catch (_) {} }
  if (fuente) { URL.revokeObjectURL(fuente); fuente = null; }
  quedan.forEach(olvidar === true ? q => q.si(null) : enCasa);
}

// ---------- conversión a texturas de THREE ----------
function dataTex(datos, W, H, srgb, anis) {
  const t = new THREE.DataTexture(datos, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anis;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true; globalThis.MALKEVNIA_FIJA?.(t);
  return t;
}
/** Filtrado anisótropo por resolución (más caro cuanto más alto el nivel). */
export const anisotropiaPara = res => (res <= 256 ? 2 : res <= 512 ? 4 : res <= 1024 ? 8 : 16);

/** Texturas empaquetadas de un tipo: { a: albedo + desgaste, b: normal.xy + rugosidad + oclusión, emisivo? }. */
export function aPaquete(r, nombre = '', { simple = false } = {}) {
  // en el nivel bajo sólo hay una textura: la oclusión se mete en el color
  if (simple) for (let i = 0; i < r.a.length; i += 4) { const o = Math.pow(r.b[i + 3] / 255, .6); r.a[i] *= o; r.a[i + 1] *= o; r.a[i + 2] *= o; }
  const anis = Math.min(anisotropiaPara(Math.max(r.W, r.H)), 8), t = { a: dataTex(r.a, r.W, r.H, true, anis), b: simple ? null : dataTex(r.b, r.W, r.H, false, anis), emisivo: r.emisivo ? dataTex(r.emisivo, r.W, r.H, true, anis) : null };
  for (const k in t) if (t[k]) t[k].name = `ilum:${nombre}:${k}`;
  return t;
}
/** Convierte el resultado del generador en texturas: { color, normal, orm, emisivo? } (+ dispose()). */
export function aTexturas(r, nombre = '') {
  const anis = anisotropiaPara(Math.max(r.W, r.H));
  const juego = {
    color: dataTex(r.color, r.W, r.H, true, anis),
    normal: dataTex(r.normal, r.W, r.H, false, anis),
    orm: dataTex(r.orm, r.W, r.H, false, anis),
    emisivo: r.emisivo ? dataTex(r.emisivo, r.W, r.H, true, anis) : null,
    W: r.W, H: r.H,
    dispose() { for (const k of ['color', 'normal', 'orm', 'emisivo']) this[k]?.dispose(); },
  };
  for (const k of ['color', 'normal', 'orm', 'emisivo']) if (juego[k]) juego[k].name = `ilum:${nombre}:${k}`;
  return juego;
}

let macro = null;
/** Textura pequeña de ruido grande (R, G, B = tres escalas) para romper la repetición. Compartida. */
export function texturaMacro() {
  if (macro) return macro;
  const r = generarDatos('macro', 256, 256, {});
  macro = dataTex(r.datos, 256, 256, false, 4);
  macro.name = 'ilum:macro';
  return macro;
}

/** Contenido por defecto para una pantalla (interfaz tranquila en violeta y turquesa). CanvasTexture sRGB. */
export function contenidoPantalla({ ancho = 1024, alto = 576, titulo = 'LA MALKEVNIA', subtitulo = 'rumbo estable · todos los sistemas en calma' } = {}) {
  const c = document.createElement('canvas'); c.width = ancho; c.height = alto;
  const g = c.getContext('2d');
  const fondo = g.createLinearGradient(0, 0, ancho, alto); fondo.addColorStop(0, '#0d0820'); fondo.addColorStop(1, '#1c1240');
  g.fillStyle = fondo; g.fillRect(0, 0, ancho, alto);
  const k = ancho / 1024;
  g.strokeStyle = 'rgba(127,214,255,.18)'; g.lineWidth = 1;
  for (let x = 0; x < ancho; x += 32 * k) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, alto); g.stroke(); }
  for (let y = 0; y < alto; y += 32 * k) { g.beginPath(); g.moveTo(0, y); g.lineTo(ancho, y); g.stroke(); }
  // órbita
  g.strokeStyle = 'rgba(181,155,255,.8)'; g.lineWidth = 3 * k;
  g.beginPath(); g.ellipse(ancho * 0.72, alto * 0.55, 190 * k, 80 * k, -0.3, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#b59bff'; g.beginPath(); g.arc(ancho * 0.72, alto * 0.55, 34 * k, 0, 7); g.fill();
  g.fillStyle = '#7fd6ff'; g.beginPath(); g.arc(ancho * 0.72 + 150 * k, alto * 0.55 - 75 * k, 9 * k, 0, 7); g.fill();
  // curva de telemetría
  g.strokeStyle = '#6affc8'; g.lineWidth = 3 * k; g.beginPath();
  for (let i = 0; i <= 60; i++) { const x = 60 * k + i * 7 * k, y = alto * 0.78 - Math.sin(i * 0.31) * 26 * k - Math.sin(i * 0.11) * 18 * k; i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  g.fillStyle = '#f2ecff'; g.font = `700 ${56 * k}px Orbitron, "Segoe UI", sans-serif`; g.textBaseline = 'top';
  g.fillText(titulo, 60 * k, 60 * k);
  g.fillStyle = '#a99cd6'; g.font = `400 ${26 * k}px "JetBrains Mono", monospace`; g.fillText(subtitulo, 62 * k, 132 * k);
  g.fillStyle = 'rgba(127,214,255,.85)';
  for (let i = 0; i < 5; i++) g.fillRect(62 * k, (200 + i * 34) * k, (120 + ((i * 97) % 180)) * k, 12 * k);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.name = 'ilum:pantalla';
  return t;
}

export { nucleo as _nucleo };
