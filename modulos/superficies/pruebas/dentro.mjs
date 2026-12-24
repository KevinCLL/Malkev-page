// dentro.mjs "<query>"… : anda contra plantas, rocas y ruinas de cada clase desde cuatro lados y mira que la cámara no acabe dentro de ninguna.
// Con TODO=1 dice también a qué distancia se pasa de su superficie: si es mucha, hay una pared invisible.
// En cada paso lanza 26 rayos desde los ojos: si más del 72 % choca con esa misma pieza a menos de 0,7 m, se está dentro. MOD=<superficies.js> mide otra versión.
import { createRequire } from 'node:module'; import fs from 'node:fs'; const require = createRequire(import.meta.url); const { chromium } = require('playwright'); const E = process.env, DEPS = E.DEPS; let mal = 0;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function una(query) {
  const t0 = Date.now(), page = await browser.newPage({ viewport: { width: 160, height: 90 } }), err = []; page.on('pageerror', (e) => err.push(e.message.slice(0, 300)));
  await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\//, (r) => { const rel = r.request().url().split('three@0.160.0/')[1]; r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(DEPS + rel) }); });
  if (E.MOD) await page.route('**/modulos/superficies/superficies.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(E.MOD) }));
  await page.goto(`http://localhost:${E.PUERTO || 8790}/test/foto.html?${query}&tex=128&neb=64&bloom=0`); await page.waitForFunction(() => window.__pagina, null, { timeout: 60000 });
  const r = await page.evaluate(async () => {
    await window.cargar(); const S = window.sup, D = S.debug, J = D.jugador, F = D.flora; for (let i = 0; i < 1600 && S.estado !== 'a-pie'; i++) S.update(1 / 40, { pintar: false }); if (!F) return [];
    const tecla = (code, tipo = 'keydown') => dispatchEvent(new KeyboardEvent(tipo, { code, bubbles: true })), porEsp = new Map();
    for (const c of Object.values(F.CAPAS)) for (const q of c.casillas.values()) for (const it of q.it) { if (it.e.vuelo) continue; for (let k = 0; k < it.p.length / 6; k++) { const d = Math.hypot(it.p[k * 6], it.p[k * 6 + 2]); if (d < 40 || d > 900) continue; const l = porEsp.get(it.e) || []; if (!porEsp.has(it.e)) porEsp.set(it.e, l); l.push({ it, k, d, s: it.p[k * 6 + 3] }); } }
    const out = []; for (const [e, l] of porEsp) {
      l.sort((a, b) => a.s - b.s); const elegidas = l.length < 4 ? l : [l[0], l[l.length >> 1], l[l.length - 1], l[(l.length * 0.75) | 0]]; let peor = 0, dentro = 0, n = 0, donde = ''; const huecos = [];
      for (const { it, k, s } of elegidas) {
        const geo = e.lotes[it.v][0].geo, p = geo.attributes.position.array, ix = geo.index.array, m = it.m.subarray(k * 16, k * 16 + 16), X = it.p[k * 6], Z = it.p[k * 6 + 2], suelo = D.campo.suelo(X, Z), V = new Float32Array(p.length); let rm = 0;
        for (let i = 0; i < p.length; i += 3) { V[i] = m[0] * p[i] + m[4] * p[i + 1] + m[8] * p[i + 2] + m[12]; V[i + 1] = m[1] * p[i] + m[5] * p[i + 1] + m[9] * p[i + 2] + m[13]; V[i + 2] = m[2] * p[i] + m[6] * p[i + 1] + m[10] * p[i + 2] + m[14]; if (V[i + 1] > suelo - 2 && V[i + 1] < suelo + 5) rm = Math.max(rm, Math.hypot(V[i] - X, V[i + 2] - Z)); }
        const T = []; for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3; if (Math.max(V[a + 1], V[b + 1], V[c + 1]) < suelo - 3 || Math.min(V[a + 1], V[b + 1], V[c + 1]) > suelo + 8) continue; T.push([V[a], V[a + 1], V[a + 2], V[b], V[b + 1], V[b + 2], V[c], V[c + 1], V[c + 2]]); }
        const tapado = (x, y, z) => { let tap = 0; const cerca = T.filter((q) => Math.min(q[0], q[3], q[6]) < x + 0.7 && Math.max(q[0], q[3], q[6]) > x - 0.7 && Math.min(q[2], q[5], q[8]) < z + 0.7 && Math.max(q[2], q[5], q[8]) > z - 0.7 && Math.min(q[1], q[4], q[7]) < y + 0.7 && Math.max(q[1], q[4], q[7]) > y - 0.7); if (!cerca.length) return 0;
          for (let r = 0; r < 26; r++) { const v = 1 - 2 * (r + 0.5) / 26, w = Math.sqrt(1 - v * v), f = r * 2.39996, dx = w * Math.cos(f), dy = v, dz = w * Math.sin(f); for (const q of cerca) { // Möller–Trumbore
            const e1x = q[3] - q[0], e1y = q[4] - q[1], e1z = q[5] - q[2], e2x = q[6] - q[0], e2y = q[7] - q[1], e2z = q[8] - q[2], hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x, a = e1x * hx + e1y * hy + e1z * hz; if (Math.abs(a) < 1e-9) continue; const g = 1 / a, sx = x - q[0], sy = y - q[1], sz = z - q[2], u = g * (sx * hx + sy * hy + sz * hz); if (u < 0 || u > 1) continue; const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, vv = g * (dx * qx + dy * qy + dz * qz); if (vv < 0 || u + vv > 1) continue; const l = g * (e2x * qx + e2y * qy + e2z * qz); if (l > 0.01 && l < 0.7) { tap++; break; } } } return tap / 26; };
        const cerca = (x, y, z) => { // lo más cerca que está su superficie, en horizontal y a la altura de los ojos
          let min = 9; for (const q of T) { if (Math.min(q[1], q[4], q[7]) > y || Math.max(q[1], q[4], q[7]) < y) continue; const c = []; for (let a = 0; a < 3; a++) { const i = a * 3, j = (a + 1) % 3 * 3, ya = q[i + 1], yb = q[j + 1]; if ((ya - y) * (yb - y) > 0 || ya === yb) continue; const u = (y - ya) / (yb - ya); c.push(q[i] + (q[j] - q[i]) * u, q[i + 2] + (q[j + 2] - q[i + 2]) * u); }
            for (let k = 0; k + 3 < c.length; k += 2) { const ex = c[k + 2] - c[k], ez = c[k + 3] - c[k + 1], u = Math.max(0, Math.min(1, ((x - c[k]) * ex + (z - c[k + 1]) * ez) / (ex * ex + ez * ez || 1))); min = Math.min(min, Math.hypot(c[k] + ex * u - x, c[k + 1] + ez * u - z)); } } return min; };
        for (let lado = 0; lado < 4; lado++) {
          const an = lado * 1.571 + 0.4, R = rm + 2.5, x = X + Math.sin(an) * R, z = Z + Math.cos(an) * R; if (D.campo.liquido && D.campo.suelo(x, z) < 0.2) continue; J.teletransportar(x, z, an); J.st.pitch = 0; for (let i = 0; i < 4; i++) S.update(1 / 60, { pintar: false });
          let roce = 9; tecla('KeyW'); if (lado & 1) tecla('ShiftLeft'); const N = Math.min(420, (R + 2) / (lado & 1 ? 8 : 3.8) * 60 | 0); for (let i = 0; i < N; i++) { S.update(1 / 60, { pintar: false }); if (i % 3) continue; const c = window.camera.position, t = tapado(c.x, c.y, c.z); n++; if (!(i % 6)) roce = Math.min(roce, cerca(c.x, c.y, c.z)); if (t > 0.72) dentro++; if (t > peor) { peor = t; donde = [c.x, c.y, c.z].map((v) => v.toFixed(1)).join(' ') + ' s=' + s.toFixed(2); } } tecla('KeyW', 'keyup'); tecla('ShiftLeft', 'keyup');
          if (roce < 6) huecos.push(roce);
        }
      }
      out.push([e.palabra + ' · ' + e.nombre, n, dentro, peor, donde, huecos]);
    }
    return out;
  }).catch((e) => { err.push(e.message.slice(0, 400)); return []; });
  await page.close(); return { query, r, err, s: (Date.now() - t0) / 1000 };
}
const Q = process.argv.slice(2), res = []; let sig = 0; await Promise.all(Array.from({ length: +(E.A || 3) }, async () => { while (sig < Q.length) res.push(await una(Q[sig++])); }));
const T = new Map(); for (const { query, r, err, s } of res) { if (err.length) { mal++; console.log(query, 'ERRORES', err.slice(0, 3)); } for (const [k, n, d, p, donde, hu] of r) { const o = T.get(k) || { n: 0, d: 0, p: 0, h: [] }; o.n += n; o.d += d; o.h.push(...hu); if (p > o.p) { o.p = p; o.donde = query + ' ' + donde; } T.set(k, o); } }
for (const [k, o] of [...T].sort((a, b) => b[1].d / (b[1].n || 1) - a[1].d / (a[1].n || 1) || b[1].p - a[1].p)) { const k0 = 100 * o.d / (o.n || 1); if (k0 > 0.5) mal++; if (k0 > 0.5 || E.TODO) console.log(`${(100 * o.d / (o.n || 1)).toFixed(1).padStart(5)} % del paso dentro · lo peor ${(o.p * 100).toFixed(0)} % de la vista tapada · ${k} · ${o.donde || ''}${o.h.length ? ` · pasa a ${o.h.sort((x, y) => x - y)[o.h.length >> 1].toFixed(2)} m, como mucho a ${o.h[o.h.length - 1].toFixed(2)}` : ''}`); }
console.log(`${mal ? 'MAL' : 'BIEN'}: ${T.size} clases en ${res.length} mundos`); await browser.close(); process.exit(mal ? 1 : 0);
