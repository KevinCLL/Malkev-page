#!/usr/bin/env node
// hundidas.mjs · Cosas medio metidas dentro de otra: la pala de un remo que atraviesa la pared, la tapa de un tarro que asoma por encima del techo. Lo contrario de flotan.mjs. Sin abrir el navegador.
// Uso, desde modulos/pecios: node dev/hundidas.mjs rodeo.js ../ciudades/coro.js …     [HONDO=0.035] cuánto tiene que hundirse, en metros   [SIN='casco|marco'] líneas que no interesan   [TODAS=1] cada caso, y no uno por línea   [SOLAS=1] también lo que se mete en una pieza de su misma línea
// Parte cada pieza en trozos sueltos y toma puntos de su superficie. Un punto está dentro si casi todo lo que se ve desde él, mirando hacia fuera, es el revés de otra cosa. Ordena por lo que se nota: lo hondo, por la parte metida, por el tamaño.
// Avisos falsos que se miran y se dejan: marcos, vigas y tablas que entran en la obra a propósito, un abrigo cuya espalda queda dentro de la pared, las partes de un mismo mueble. Lo que importa es lo que debería verse entero.
import { existsSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const DE = [process.env.TALLER, '/tmp/taller', '/mnt/project-files'].find(c => c && existsSync(c + '/modulos/historia/pruebas/reves/taller.mjs')); process.env.TALLER = '/tmp/taller-hundidas';
const { construye, THREE } = await import(pathToFileURL(DE + '/modulos/historia/pruebas/reves/taller.mjs').href), { Bvh } = await import(pathToFileURL(DE + '/modulos/historia/motor/bvh.js').href);
const HONDO = +process.env.HONDO || .035, NP = +process.env.PUNTAS || 48, SIN = process.env.SIN ? new RegExp(process.env.SIN) : null, V = THREE.Vector3, seVe = r => { for (let o = r; o; o = o.parent) if (o.visible === false) return false; return true; }, linea = p => p.de.map(x => x.replace(/^historia\//, '').replace(/^pecios\//, '')).filter(x => !/^(obra|sueltos)\.js/.test(x)).filter((x, i, l) => l.indexOf(x) === i).slice(0, 2).join(' < ');
const DIR = Array.from({ length: 40 }, (_, k) => { const y = 1 - 2 * (k + .5) / 40, q = Math.sqrt(1 - y * y), g = k * 2.399963; return [Math.cos(g) * q, y, Math.sin(g) * q]; });
for (const f of process.argv.slice(2)) {
  const t0 = Date.now(), { id, piezas } = await construye(f), tri = [], de = [], partes = [], v = new V();
  piezas.forEach((p, k) => {
    const P = p.geo?.attributes?.position; if (!P || p.mt?.invisible || (p.r && !seVe(p.r))) return; const I = p.geo.index?.array, N = I ? I.length : P.count, pos = new Float32Array(P.count * 3), casa = new Map(), rep = new Int32Array(P.count);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(p.M); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; const c = `${Math.round(v.x * 5e3)}|${Math.round(v.y * 5e3)}|${Math.round(v.z * 5e3)}`; let r = casa.get(c); if (r === undefined) casa.set(c, r = i); rep[i] = r; }
    const pa = new Int32Array(P.count).map((_, i) => i), halla = i => { while (pa[i] !== i) i = pa[i] = pa[pa[i]]; return i; }, mia = new Map();
    for (let j = 0; j < N; j += 3) { const a = halla(rep[I ? I[j] : j]); for (const q of [1, 2]) pa[halla(rep[I ? I[j + q] : j + q])] = a; }
    for (let j = 0; j < N; j += 3) {
      const q = [0, 1, 2].map(i => (I ? I[j + i] : j + i) * 3), [a, b, c] = q, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2], ar = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2; if (ar < 1e-10) continue;
      const r = halla(rep[I ? I[j] : j]); let n = mia.get(r); if (n === undefined) { mia.set(r, n = partes.length); partes.push({ k, p, area: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], tri: [], ar: [] }); } const x = partes[n]; x.area += ar; x.tri.push(de.length); x.ar.push(ar); de.push(n);
      for (const i of q) { tri.push(pos[i], pos[i + 1], pos[i + 2]); for (let e = 0; e < 3; e++) { if (pos[i + e] < x.lo[e]) x.lo[e] = pos[i + e]; if (pos[i + e] > x.hi[e]) x.hi[e] = pos[i + e]; } }
    }
  });
  const T = new Float32Array(tri), b = new Bvh(T), nor = i => { const o = i * 9, ux = T[o + 3] - T[o], uy = T[o + 4] - T[o + 1], uz = T[o + 5] - T[o + 2], wx = T[o + 6] - T[o], wy = T[o + 7] - T[o + 1], wz = T[o + 8] - T[o + 2]; let x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
  const mide = x => Math.hypot(x.hi[0] - x.lo[0], x.hi[1] - x.lo[1], x.hi[2] - x.lo[2]), sale = [], tr = new THREE.Triangle(), w = new V(), q = new V(); let miradas = 0;
  const cerca = (p, n, tope) => { let m = 1e9; for (const R of [.03, .08, .2, .45]) { b.caja(p[0] - R, p[1] - R, p[2] - R, p[0] + R, p[1] + R, p[2] + R, j => { const u = b.orden[j]; if (de[u] === n) return; tr.a.fromArray(T, u * 9); tr.b.fromArray(T, u * 9 + 3); tr.c.fromArray(T, u * 9 + 6); q.set(...p); tr.closestPointToPoint(q, w); const D = w.distanceTo(q); if (D < m) m = D; }); if (m <= R || R > tope) break; } return m; };
  partes.forEach((x, n) => {
    const tam = mide(x); if (tam < .06 || tam > 3.2 || x.area < 8e-4) return; miradas++; let s = 7 + n; const r = () => (s = s * 16807 % 2147483647) / 2147483647; const cum = []; let ac = 0; for (const a of x.ar) cum.push(ac += a);
    let dentro = 0, hondo = 0, donde = null, con = -1; const total = NP; for (let k = 0; k < NP; k++) {
      const z = (k + r()) / NP * ac; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < z) lo = m + 1; else hi = m; } const t = x.tri[lo], o = t * 9, nn = nor(t); let u = r(), vv = r(); if (u + vv > 1) { u = 1 - u; vv = 1 - vv; } const p = [0, 1, 2].map(e => T[o + e] * (1 - u - vv) + T[o + 3 + e] * u + T[o + 6 + e] * vv + nn[e] * .002);
      let si = 0, no = 0, vacio = 0, c0 = -1; for (const d of DIR) { if (d[0] * nn[0] + d[1] * nn[1] + d[2] * nn[2] < .12) continue; let a = [...p], queda = 1.2, propio = false; for (let e = 0; e < 4; e++) { const tt = b.rayo(a[0], a[1], a[2], d[0], d[1], d[2], queda); if (!(tt >= 0)) { vacio++; break; } const i = b.i; if (de[i] === n) { propio = true; break; } const g = nor(i); if (d[0] * g[0] + d[1] * g[1] + d[2] * g[2] > 0) { si++; if (c0 < 0) c0 = de[i]; } else no++; break; } }
      if (si >= 4 && si > (si + no) * .72) { dentro++; const D = cerca(p, n, .5); if (D > hondo && D < 1) { hondo = D; donde = p; con = c0; } }
    }
    const fr = dentro / total; if (hondo < HONDO || fr < .06 || (fr > .93 && !process.env.ENTERAS)) return; const k = linea(x.p); if (SIN?.test(k) || (!process.env.SOLAS && con >= 0 && linea(partes[con].p) === k)) return; sale.push({ x, n, fr, hondo, donde, con, tam });
  });
  const por = new Map(); for (const s of sale.sort((a, b) => b.hondo * b.fr * b.x.area - a.hondo * a.fr * a.x.area)) { const k = linea(s.x.p); if (!por.has(k)) por.set(k, []); por.get(k).push(s); }
  console.log(`${id}: ${partes.length} trozos, ${miradas} mirados, ${sale.length} hundidos, de ${por.size} líneas · ${((Date.now() - t0) / 1000).toFixed(1)} s`); let i = 0;
  for (const [k, g] of por) for (const s of process.env.TODAS ? g : [g[0]]) { const p = s.x.p, c = s.x.lo.map((a, e) => (a + s.x.hi[e]) / 2); console.log(`  ${String(++i).padStart(2, '0')} ${(s.fr * 100).toFixed(0)}% dentro, a ${(s.hondo * 100).toFixed(1)} cm · mide ${(s.tam * 100).toFixed(0)} cm · en ${c.map(a => a.toFixed(2)).join(' ')} · ${p.id} ${p.mt.tipo || ''} ${p.mt.color || ''}${g.length > 1 ? ` ×${g.length}` : ''} · hondo en ${s.donde.map(a => a.toFixed(2)).join(' ')} [${k}] en [${s.con >= 0 ? linea(partes[s.con].p) : ''}]`); }
}
process.exit(0);
