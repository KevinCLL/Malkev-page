// node llegadas.cjs <ancho> <alto> [prefijo cuántos]: simula la llegada a cada destino (o a <cuántos> sistemas con ese prefijo) sin pintar,
// y dice en cuáles otro cuerpo se pone delante, cuánto tapa y durante cuánto tiempo, y si la cámara se mete dentro de alguno.
const { chromium } = require('playwright');
(async () => {
  const [w, h, pre, n] = [+process.argv[2] || 390, +process.argv[3] || 780, process.argv[4], +process.argv[5] || 0], seg = +(process.env.SEG || 6);
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript(() => {
    let t = 1000; const cola = []; performance.now = () => t; window.requestAnimationFrame = (f) => cola.push(f); window.cancelAnimationFrame = () => {};
    window.__paso = (ms) => { t += ms; for (const f of cola.splice(0)) f(t); }; window.__mudo = true;
    const P = WebGL2RenderingContext.prototype; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer', 'generateMipmap', 'clear']) { const o = P[k]; P[k] = function (...a) { if (!window.__mudo) return o.apply(this, a); }; }
  });
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?c=baja${process.env.EXO ? '&exo=1' : ''}#crisol`); await page.waitForFunction(() => window.listo, null, { timeout: 60000, polling: 100 });
  const lista = pre ? Array.from({ length: n }, (_, i) => ({ semilla: pre + i })) : await page.evaluate(async () => (await import('./modulos/sistemas-estelares/destinos.js')).DESTINOS.map(({ semilla, llegada }) => ({ semilla, llegada })));
  let malos = 0;
  for (const d of lista) {
    const r = await page.evaluate(async ([d, seg]) => {
      visor.cargar(d.semilla, d.llegada);
      for (let i = 0; i < 400; i++) { __paso(0.01); await new Promise((r) => setTimeout(r, 4)); if (visor.sistema.time > 0) break; __paso(i > 60 ? 100 : 0.01); }
      const s = visor.sistema, cam = visor.camera, tgt = d.llegada || s.portada(), f = s.getBody(tgt.id) || s.bodies[0], cuerpos = s.bodies.filter((b) => b !== f && (b.tipo === 'estrella' || b.tipo === 'planeta'));
      const e = cam.matrixWorld.elements, V = f.position.constructor, dir = new V(), sale = { peor: 0, cuando: 0, quien: '', dentro: '', tapado: 0, focoTapado: 0, min: 1e9 };
      const N = 12, M = 12, dt = 1 / 20, radio = (b) => b.radioVista || b.radio || 0.3;
      for (let k = 0; k < seg / dt; k++) {
        __paso(dt * 1000); cam.updateMatrixWorld(); const c = cam.position, df = c.distanceTo(f.position), tan = Math.tan(cam.fov * Math.PI / 360);
        const cerca = cuerpos.map((b) => { const o = b.position.clone().sub(c); return { b, o, d: o.length(), r: b.radio || 0.3 }; }).filter((x) => x.d - x.r < df + 1e-6);
        for (const x of cerca) { if (x.d / x.r < sale.min) sale.min = x.d / x.r; if (x.d < x.r * 1.01 && !sale.dentro) sale.dentro = `${x.b.id} en ${(k * dt).toFixed(1)} s`; }
        let toca = 0, quien = {}; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
          dir.set(((i + 0.5) / N * 2 - 1) * tan * cam.aspect, ((j + 0.5) / M * 2 - 1) * tan, -1).normalize().applyQuaternion(cam.quaternion);
          for (const x of cerca) { const a = x.o.dot(dir); if (a <= 0 && x.d > x.r) continue; const q = x.d * x.d - a * a; if (q < x.r * x.r) { toca++; quien[x.b.id] = (quien[x.b.id] || 0) + 1; break; } }
        }
        const fr = toca / (N * M); if (fr > sale.peor) { sale.peor = fr; sale.cuando = k * dt; sale.quien = Object.entries(quien).sort((a, b) => b[1] - a[1])[0][0]; }
        if (fr > 0.3) sale.tapado += dt;
        const u = f.position.clone().sub(c).normalize(); if (cerca.some((x) => { const a = x.o.dot(u); return a > 0 && a < df && x.d * x.d - a * a < x.r * x.r * 0.98; })) sale.focoTapado += dt;
      }
      return { ...sale, foco: f.id, tipo: f.datos?.clase || f.datos?.tipo || f.tipo, dist: +cam.position.distanceTo(f.position).toFixed(1), t: +s.time.toFixed(1) };
    }, [d, seg]);
    const mal = r.peor > 0.3 || r.focoTapado > 0.2 || r.dentro; if (mal) malos++;
    if (!pre || mal) console.log((mal ? '! ' : '  ') + d.semilla.padEnd(11), `foco ${r.foco} (${r.tipo})`.padEnd(34), `peor ${(r.peor * 100).toFixed(0)} % a ${r.cuando.toFixed(1)} s por ${r.quien || '-'}`.padEnd(34), `>30 %: ${r.tapado.toFixed(1)} s · foco tapado ${r.focoTapado.toFixed(1)} s · más cerca ${r.min > 1e8 ? '-' : r.min.toFixed(2) + ' radios'}`, r.dentro ? 'DENTRO de ' + r.dentro : '');
  }
  console.log(`${w}×${h}: ${malos} de ${lista.length} con algo delante`); await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });
