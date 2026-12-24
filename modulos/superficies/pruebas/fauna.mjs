// fauna.mjs "<query>" ["<query>"…]: dos minutos de vida de los animales, sin pintar; comprueba que nadie se
// queda atascado, ni en el agua, ni flotando, y mide lo que cuesta mover a todos
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const base = process.env.BASE || 'http://localhost:8790/test/foto.html'; let mal = 0;
await Promise.all(process.argv.slice(2).map(async (q) => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: 320, height: 200 } }); const err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') err.push(m.text().slice(0, 300)); });
  if (process.env.DEPS) await p.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => { const f = process.env.DEPS + r.request().url().split('three@0.160.0/')[1]; r.fulfill({ path: f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto(`${base}?${q}&tex=64&neb=32&bloom=0`); await p.waitForFunction(() => window.__pagina, null, { timeout: 40000 }); await p.evaluate(() => window.cargar());
  const r = await p.evaluate(async () => {
    const F = sup.debug.fauna, campo = sup.debug.campo, J = sup.debug.jugador; if (!F) return { nada: true }; const g = F.grupos, dt = 1 / 30, seg = 120, inf = []; const cam = { x: 0, y: campo.pad.y + 1.7, z: 0 }; const jug = { modo: 'a-pie', pos: cam, st: { yaw: 0, corriendo: false, propulsor: 0 } }; let ms = 0, peor = 0;
    const reg = new Map(); for (const G of g) for (const i of G.m) reg.set(i, { rec: 0, hundido: 0, agua: 0, vuelta: 0, x: i.x, z: i.z, y0: i.yaw, quieto: 0, salto: 0 });
    for (let f = 0; f < seg / dt; f++) {
      const t = f * dt; cam.x = Math.sin(t * 0.05) * 40; cam.z = 20 + t * 0.9; cam.y = campo.altura(cam.x, cam.z) + 1.65; const a = performance.now(); sup.debug.U.uT.value += dt; F.update(cam, dt, jug, sup.debug.ec); const m = performance.now() - a; ms += m; peor = Math.max(peor, m);
      for (const [i, R] of reg) { if (i.y < -5e3) continue; const d = Math.hypot(i.x - R.x, i.z - R.z); if (d > 12) R.salto++; else R.rec += d; R.x = i.x; R.z = i.z; if (!Number.isFinite(i.x + i.y + i.z + i.yaw + i.fase)) R.nan = 1; const dy = Math.abs(Math.atan2(Math.sin(i.yaw - R.y0), Math.cos(i.yaw - R.y0))); R.vuelta = Math.max(R.vuelta, dy / dt); R.y0 = i.yaw; if (f % 15 === 0 && i.e.plan === 'tierra') { const h = campo.altura(i.x, i.z); if (Math.abs(i.y - h) > 0.8 + (i.e.gigante ? 4 : 0)) R.hundido++; if (campo.liquido && campo.liquido.tipo !== 'hielo' && h < -0.05 && !i.e.gigante) R.agua++; } }
      if (f % 200 === 0) await new Promise((r) => setTimeout(r));
    }
    for (const e of F.especies) { const L = e.gs.flatMap((G) => G.m).map((i) => reg.get(i)); const n = L.length, s = (k) => L.reduce((a, b) => a + (b[k] || 0), 0); inf.push(`${e.nombre} (${e.tipo}) n=${n} grupos=${e.gs.map((G) => G.modo).join(',')} · recorrido ${(s('rec') / n).toFixed(0)} m · reapariciones ${(s('salto') / n).toFixed(1)} · desajuste ${s('hundido')} · agua ${s('agua')} · giro máx ${Math.max(...L.map((x) => x.vuelta)).toFixed(1)} rad/s · nan ${s('nan')}`); }
    // acercarse andando a cada grupo de tierra: ¿huyen, miran o pasan?
    for (const G of g) { if (G.e.plan !== 'tierra' || G.modo === 'dormido') continue; const a = Math.random() * 6.28; let d = 30, min = 1e9, vmax = 0; const est = [G.modo]; for (let f = 0; f < 30 * 12; f++) { d = Math.max(1.5, d - 2.6 * dt); cam.x = G.x + Math.sin(a) * d; cam.z = G.z + Math.cos(a) * d; cam.y = campo.altura(cam.x, cam.z) + 1.65; sup.debug.U.uT.value += dt; F.update(cam, dt, jug, sup.debug.ec); if (est.at(-1) !== G.modo) est.push(G.modo); for (const i of G.m) { min = Math.min(min, Math.hypot(i.x - cam.x, i.z - cam.z)); vmax = Math.max(vmax, i.v); } } inf.push(`  me acerco a ${G.e.nombre}: ${est.join(' > ')} · llego a ${min.toFixed(1)} m · corren a ${vmax.toFixed(1)} m/s`); await new Promise((r) => setTimeout(r)); }
    return { inf, ms: +(ms / (seg / dt)).toFixed(3), peor: +peor.toFixed(1), n: F.individuos };
  }).catch((e) => ({ error: e.message }));
  console.log(`== ${q}\n${r.nada ? 'sin fauna' : r.error || r.inf.join('\n') + `\nmedia ${r.ms} ms por fotograma, peor ${r.peor} ms, ${r.n} animales`}${err.length ? '\nERRORES ' + [...new Set(err)].join(' | ').slice(0, 600) : ''}`); if (err.length || r.error) mal++; await b.close();
})); process.exit(mal ? 1 : 0);
