// rotos.mjs "<query>"… : busca píxeles rotos (NaN, infinitos, negativos o disparados) antes del resplandor, con el navegador portándose como una tarjeta de verdad (tarjeta.js).
// Recorre el descenso, muchas miradas al azar (la nave, el campo, la orilla, animales, cuevas, desde lo alto, hacia el sol) con todas las horas y climas, y el despegue.
// N = miradas por mundo (100) · BAJADA = 4, cuartos de fotograma por segundo de la bajada: 4 son 16 fotogramas por segundo, 15 son 60 · ANCHO y ALTO (480×270) · SEMILLA del azar (1) · DEPS y PUERTO, como en las demás
import { createRequire } from 'node:module'; import fs from 'node:fs'; const require = createRequire(import.meta.url); const { chromium } = require('playwright'); const E = process.env, DEPS = E.DEPS, AQUI = new URL('.', import.meta.url).pathname, N = +(E.N || 100);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let mal = 0;
for (const query of process.argv.slice(2)) {
  const t0 = Date.now(), page = await browser.newPage({ viewport: { width: +(E.ANCHO || 480), height: +(E.ALTO || 270) } }), err = new Set(); page.on('pageerror', (e) => err.add(e.message.slice(0, 200))); page.on('console', (m) => { if (m.type() === 'error') err.add(m.text().slice(0, 900)); });
  await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\//, (r) => { const rel = r.request().url().split('three@0.160.0/')[1]; r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(DEPS + rel) }); }); await page.addInitScript({ path: AQUI + 'tarjeta.js' });
  await page.goto(`http://localhost:${E.PUERTO || 8790}/test/direct3d/juego.html?${query}`); await page.waitForFunction(() => window.__pagina, null, { timeout: 60000 }); await page.evaluate(() => window.ir()); if (E.PR) await page.evaluate((k) => window.juego.renderer.setPixelRatio(k), +E.PR);
  await page.evaluate((semilla) => {
    let s = semilla * 7919 + 17; const az = (a = 0, b = 1) => { s = (s * 1103515245 + 12345) & 0x7fffffff; return a + (b - a) * (s / 0x7fffffff); }, uno = (l) => l[Math.floor(az(0, l.length - 1e-6))]; const S = window.sup, D = S.debug, C = D.campo, malas = (window.__malas = []); window.__vistas = 0;
    const apunta = (que) => { window.__vistas++; const r = window.__rotos.mirar(() => S.render(), malas.length < 24); if (r) malas.push({ que, ...r }); };
    window.pasos = (n, dt, cada, que) => { for (let i = 0; i < n; i++) { S.update(dt, { pintar: false }); if (i % cada === cada - 1) apunta(que + ' ' + S.estado + ' ' + ((i * dt).toFixed(1)) + ' s'); } return S.estado; };
    window.quieto = () => { for (let i = 0; i < 400 && S.pendiente > 0; i++) S.update(1 / 60, { pintar: false }); };
    const sol = () => { const d = D.U.uSunDir.value; return [Math.atan2(-d.x, -d.z), Math.asin(Math.max(-1, Math.min(1, d.y)))]; };
    window.mirada = (fija) => {
      let L, hora, tiempo, que; if (fija) ({ L, hora, tiempo, que } = fija); else {
        hora = uno([0, 3, 5.6, 6.2, 7, 9, 12, 15, 17.2, 18, 18.6, 19.5, 22]); tiempo = uno(S.climas); que = uno(['nave', 'nave', 'cerca', 'cerca', 'lejos', 'lejos', 'orilla', 'alto', 'cueva', 'animal', 'planta']); const a = az(0, 6.283); let x = 0, z = 0, alt = az(0.4, 2.2), y;
        if (que === 'nave') { const r = az(2.5, 14); x = Math.sin(a) * r; z = Math.cos(a) * r; alt = az(0.5, 5); } else if (que === 'cerca') { const r = az(14, 70); x = Math.sin(a) * r; z = Math.cos(a) * r; } else if (que === 'lejos' || que === 'planta') { const r = az(80, 480); x = Math.sin(a) * r; z = Math.cos(a) * r; }
        else if (que === 'alto') { const r = az(0, 300); x = Math.sin(a) * r; z = Math.cos(a) * r; alt = az(15, 420); } else if (que === 'orilla') { let m = 1e9; for (let i = 0; i < 400; i++) { const r = az(20, 900), b = az(0, 6.283), X = Math.sin(b) * r, Z = Math.cos(b) * r, h = Math.abs(C.altura(X, Z)); if (h < m) { m = h; x = X; z = Z; } } alt = az(0.3, 1.8); }
        else if (que === 'cueva') { const l = D.cuevas?.lista || []; if (!l.length) que = 'cerca'; else { const c = uno(l), q = uno(c.pl.salas); x = q.x; z = q.z; const p = D.cuevas.suelo(x, z, -1e4); y = (Number.isFinite(p) ? p : C.suelo(x, z)) + az(0.8, 2.5); } }
        else if (que === 'animal') { const l = []; D.fauna?.grupo?.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) l.push(o); }); const o = l.length && uno(l); if (o) { const e = (o.isInstancedMesh ? (() => { const m = o.matrixWorld.clone(); o.getMatrixAt(Math.floor(az(0, Math.max(1, o.count) - 0.001)), m); return m.elements; })() : o.matrixWorld.elements); x = e[12] + az(-3, 3); z = e[14] + az(-3, 3); } }
        let yaw = az(0, 6.283), pitch = az(-0.9, 0.7); S.setHora(hora); S.setClima(tiempo, true); L = { x, z, alt, y, yaw, pitch }; if (az() < 0.35) { D.libre = L; S.update(0, { pintar: false }); const [a1, b1] = sol(); L.yaw = a1 + az(-0.5, 0.5); L.pitch = b1 + az(-0.35, 0.35); que += ' al sol'; }
      }
      S.setHora(hora); S.setClima(tiempo, true); D.libre = L; for (let i = 0; i < 6; i++) S.update(1 / 20, { pintar: false }); window.quieto(); apunta(JSON.stringify({ que, hora, tiempo, L: Object.fromEntries(Object.entries(L).filter(([, v]) => v != null).map(([k, v]) => [k, +(+v).toFixed(3)])) }));
    };
  }, +(E.SEMILLA || 1));
  if (E.FIJA) { await page.evaluate((f) => window.mirada(f), JSON.parse(E.FIJA)); } else {
    const F = +(E.BAJADA || 4); for (let i = 0; i < 60 && (await page.evaluate((F) => window.pasos(12 * F, 1 / F / 4, 1, 'descenso'), F)) !== 'a-pie'; i++); await page.evaluate(() => window.pasos(20, 1 / 15, 10, 'llegada'));
    for (let i = 0; i < N; i++) await page.evaluate(() => window.mirada()); await page.evaluate(() => { window.sup.debug.libre = null; window.sup.setClima('calma', true); window.sup.teletransportar(8, 8, 0); window.sup.volver(); }); for (let i = 0; i < 14; i++) await page.evaluate(() => window.pasos(12, 1 / 15, 4, 'despegue'));
  }
  const [M, V] = await page.evaluate(() => [window.__malas, window.__vistas]); mal += M.length; console.log(`== ${query}: ${M.length} miradas con píxeles rotos de ${V} · ${Math.round((Date.now() - t0) / 1000)} s`); const Q = new Map();
  for (const m of M) for (const q of m.quien?.length ? m.quien : [{ tipo: 'sin dueño', uniformes: '', ...m }]) { const k = q.tipo + ' ' + q.nombre + ' · ' + q.uniformes, e = Q.get(k) || { veces: 0, nan: 0, inf: 0, neg: 0, alto: 0, max: 0, min: 0, ej: [] }; e.veces++; for (const c of ['nan', 'inf', 'neg', 'alto']) e[c] += q[c] || 0; e.max = Math.max(e.max, q.max || 0); e.min = Math.min(e.min, q.min || 0); if (e.ej.length < 3) e.ej.push(`${m.que} en ${q.donde}`); Q.set(k, e); }
  for (const [k, e] of [...Q].sort((a, b) => b[1].veces - a[1].veces)) { console.log(`  ${k}\n    ${e.veces} miradas · nan ${e.nan} · inf ${e.inf} · negativos ${e.neg} · disparados ${e.alto} · de ${e.min} a ${e.max}`); for (const x of e.ej) console.log('      ' + x); } if (err.size) console.log('  ERRORES', [...err].slice(0, 4)); await page.close();
}
await browser.close(); process.exitCode = mal ? 1 : 0;
