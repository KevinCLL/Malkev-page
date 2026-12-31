#!/usr/bin/env node
// abiertas.mjs · Pantallas, cuencos, campanas y conos construidos del revés. Sin abrir el navegador.
//   node pruebas/reves/abiertas.mjs sitios/telmo.js …      [MIN=0.35] qué parte de lo que se ve de una cosa tiene que ser revés para que salga   [LISTA=40]
//   PUNTOS=/tmp/puntos-%.json GUION=/tmp/abiertas-%.js …     mira solo desde donde se anda (los puntos los saca pruebas/alcance.mjs) y escribe un guion para foto.cjs que le hace una foto a cada una
// El motor no dibuja el revés de una cara. piezas.mjs mide volúmenes y solo sirve para lo que está cerrado; una pantalla de lámpara tiene la boca abierta, y si su perfil se escribió de arriba abajo no se ve por fuera, solo su fondo por dentro. Aquí se mira cada trozo desde varios
// sitios y se cuenta cuántas veces lo primero que se encuentra de él es el revés. Lo que está bien hecho y se ve por la boca también sale: ahí falta un forro.
import { construye, THREE } from './taller.mjs'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const { Bvh } = await import(pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../motor/bvh.js')).href), MIN = +process.env.MIN || 0.35, OJO = 1.65, V = THREE.Vector3;
const seVe = r => { for (let o = r; o; o = o.parent) if (o.visible === false) return false; return true; }, linea = p => p.de.map(x => x.replace(/^historia\//, '')).filter((x, i, l) => l.indexOf(x) === i).slice(0, 3).join(' < ');
for (const f of process.argv.slice(2)) {
  const t0 = Date.now(), { id, piezas } = await construye(f), nombre = f.split('/').pop().replace('.js', ''), tri = [], de = [], partes = [], v = new V();
  piezas.forEach((p, k) => {   // cada pieza, en sus trozos sueltos
    const P = p.geo?.attributes?.position; if (!P || p.doble || p.mt?.invisible || (p.r && !seVe(p.r))) return; const I = p.geo.index?.array, N = I ? I.length : P.count, pos = new Float32Array(P.count * 3), casa = new Map(), rep = new Int32Array(P.count);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(p.M); pos.set([v.x, v.y, v.z], i * 3); const c = `${Math.round(v.x * 5e3)}|${Math.round(v.y * 5e3)}|${Math.round(v.z * 5e3)}`; let r = casa.get(c); if (r === undefined) casa.set(c, r = i); rep[i] = r; }
    const pa = new Int32Array(P.count).map((_, i) => i), halla = i => { while (pa[i] !== i) i = pa[i] = pa[pa[i]]; return i; }, mia = new Map(), vira = p.M.determinant() < 0; for (let j = 0; j < N; j += 3) { const a = halla(rep[I ? I[j] : j]); for (const q of [1, 2]) pa[halla(rep[I ? I[j + q] : j + q])] = a; }
    for (let j = 0; j < N; j += 3) {
      const q = (vira ? [0, 2, 1] : [0, 1, 2]).map(i => (I ? I[j + i] : j + i) * 3), [a, b, c] = q, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2], ar = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2; if (ar < 1e-10) continue;
      const r = halla(rep[I ? I[j] : j]); let n = mia.get(r); if (n === undefined) { mia.set(r, n = partes.length); partes.push({ p, area: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], tri: [], sum: [] }); } const x = partes[n]; x.area += ar; x.tri.push(de.length); x.sum.push(x.area); de.push(n);
      for (const i of q) { tri.push(pos[i], pos[i + 1], pos[i + 2]); for (let e = 0; e < 3; e++) { if (pos[i + e] < x.lo[e]) x.lo[e] = pos[i + e]; if (pos[i + e] > x.hi[e]) x.hi[e] = pos[i + e]; } }
    }
  });
  const T = new Float32Array(tri), b = new Bvh(T), fich = process.env.PUNTOS?.replace('%', nombre), ojos = fich && fs.existsSync(fich) ? JSON.parse(fs.readFileSync(fich)).map(q => [q[0], q[1] + OJO, q[2]]) : null, sale = []; let vistas = 0;
  partes.forEach((x, n) => {
    if (x.p.mt?.dosCaras || x.area < 4e-4) return; const c = x.lo.map((l, e) => (l + x.hi[e]) / 2), tam = Math.hypot(...x.hi.map((h, e) => h - x.lo[e])); if (tam < 0.025 || tam > 5) return; let sitios = [];
    if (ojos) { const cerca = []; for (const o of ojos) { const d = Math.hypot(o[0] - c[0], o[1] - c[1], o[2] - c[2]); if (d > Math.max(0.45, tam * 0.6) && d < Math.min(11, 1.5 + tam * 22)) cerca.push([d, o]); } cerca.sort((q, w) => q[0] - w[0]); for (const [d, o] of cerca) { const u = [0, 1, 2].map(e => (o[e] - c[e]) / d); if (sitios.every(s => s.u[0] * u[0] + s.u[1] * u[1] + s.u[2] * u[2] < 0.9)) { sitios.push({ o, u, d }); if (sitios.length > 13) break; } } }
    else { const r = Math.max(0.6, tam * 0.75 + 0.35); for (let k = 0; k < 26; k++) { const y = 0.8 - 1.5 * (k + 0.5) / 26, q = Math.sqrt(1 - y * y), g = k * 2.399963, u = [Math.cos(g) * q, y, Math.sin(g) * q], o = u.map((w, e) => c[e] + w * r); if (![[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(e => b.tapa(...o, ...e, 0.22))) sitios.push({ o, u, d: r }); } }
    let ve = 0, mal = 0, peor = null; const M = 26;
    for (const s of sitios) { let a = 0, z = 0; for (let i = 0; i < M; i++) {
      const w = x.area * ((i + 0.5) / M), h = x.sum; let l = 0, g = h.length - 1; while (l < g) { const m = (l + g) >> 1; if (h[m] < w) l = m + 1; else g = m; } const o = x.tri[l] * 9, k1 = Math.sqrt((i * 0.754877) % 1), k2 = (i * 0.569840) % 1, m = [0, 1, 2].map(e => T[o + e] * (1 - k1) + T[o + 3 + e] * k1 * (1 - k2) + T[o + 6 + e] * k1 * k2), dx = m[0] - s.o[0], dy = m[1] - s.o[1], dz = m[2] - s.o[2], L = Math.hypot(dx, dy, dz);
      if (b.rayo(s.o[0], s.o[1], s.o[2], dx / L, dy / L, dz / L, L + 0.004) < 0 || de[b.i] !== n) continue; a++; if (b.cara < 0) z++; }
      ve += a; mal += z; const peso = z / M * x.area / (s.d * s.d); if (z && (!peor || peso > peor.peso)) peor = { peso, o: s.o, z, a }; }
    vistas += ve; if (ve >= 10 && mal / ve >= MIN && peor.peso > 2e-4) sale.push({ x, c, tam, ve, mal, peor, k: linea(x.p) });
  });
  const por = new Map(); for (const s of sale.sort((q, w) => w.peor.peso * w.mal / w.ve - q.peor.peso * q.mal / q.ve)) { if (!por.has(s.k)) por.set(s.k, []); por.get(s.k).push(s); } const li = [...por.values()].slice(0, +process.env.LISTA || 40);
  console.log(`${id}: ${partes.length} trozos, ${sale.length} que se ven por el revés${ojos ? ' desde donde se anda' : ''}, de ${por.size} líneas · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  li.forEach((g, i) => { const s = g[0], p = s.x.p; console.log(`  ${String(i + 1).padStart(2, '0')} ${(s.mal / s.ve * 100).toFixed(0)} % · mide ${(s.tam * 100).toFixed(0)} cm · en ${s.c.map(q => q.toFixed(2)).join(' ')} · ${p.id} ${p.mt.tipo || ''} ${p.mt.color || ''}${g.length > 1 ? ` · ×${g.length}` : ''} [${s.k}]`); });
  if (process.env.GUION && li.length) { const pre = "// prep\nconst m = window.motor || sitio.motor; window.va = v => { m.capitan.calma = true; const pon = () => { sitio.poner(v[0], v[1], v[2], v[3]); m.capitan.pitch = v[4]; }; pon(); for (let k = 0; k < 16; k++) m.avanzar(1 / 30, false); pon(); for (let k = 0; k < 3; k++) m.avanzar(1 / 60, false); return 1; }; (m.hud.raiz || m.hud.caja || document.querySelector('.hud'))?.style.setProperty('visibility', 'hidden'); return 1;"; fs.writeFileSync(process.env.GUION.replace('%', nombre), [pre, ...li.map((g, i) => { const s = g[0], o = s.peor.o, dx = s.c[0] - o[0], dy = s.c[1] - o[1], dz = s.c[2] - o[2]; return `// ${String(i + 1).padStart(2, '0')}\nreturn va([${o[0].toFixed(2)}, ${(o[1] - OJO).toFixed(2)}, ${o[2].toFixed(2)}, ${Math.atan2(-dx, -dz).toFixed(3)}, ${Math.atan2(dy, Math.hypot(dx, dz)).toFixed(3)}]);`; })].join('\n---\n')); }
}
process.exit(0);
