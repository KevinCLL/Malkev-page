// toca-todo.cjs · Toca una por una todas las cosas de un sitio y mide lo fuerte que suena cada una. Los robots de capítulo solo tocan las que hacen falta.
//   cd <carpeta de modulos/historia> && NODE_PATH=$(npm root -g) node …/toca-todo.cjs ../pecios/rodeo.js salida.json      con el servidor de pruebas en marcha (PU=8123)
//   PREP="T.piezas.enciende(true);"  lo que haya que hacer antes (M, el motor; T, el sitio)      VECES=3  cuántas veces cada cosa      SEG=3.4  cuánto se escucha después
// Saca, de más fuerte a más floja: pico (dB sobre el tope), el segundo más fuerte (LUFS), cuánto sube sobre lo que ya sonaba, y qué cosa es. Con música y voces entre -34 y -28 LUFS, algo que pase de -20 sobresalta.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [, , sitio, sal] = process.argv, PU = process.env.PU || 8123, dir = process.env.HISTORIA || process.cwd(), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--max-old-space-size=6000'] }), p = await b.newPage({ viewport: { width: 320, height: 180 }, deviceScaleFactor: 1 });
  await p.addInitScript({ path: path.join(dir, 'pruebas/grabador.js') }); await p.addInitScript(() => { Element.prototype.requestPointerLock = function () {}; }); p.on('pageerror', e => console.log('[error de página]', String(e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error') console.log('[error]', m.text().slice(0, 300)); });
  await p.goto(`http://localhost:${PU}/modulos/historia/banco.html?prueba=1&limpio=1&calidad=bajo&sitio=${sitio}`); await p.waitForFunction(() => window.listo || window.fallo, null, { timeout: 120000 });
  const r = await p.evaluate(async ({ prep, veces, seg }) => {
    if (window.fallo) throw new Error(window.fallo.slice(0, 300));
    const M = window.motor, O = window.__oido, T = M.sitio, c = M.capitan, a = M.avanzar, S = M.sonido; M.avanzar = (dt, ...r) => { O.t += dt || 0; return a(dt, ...r); }; S.despierta?.(); S._pisada = () => {}; let n = 0; const corre = async s => { for (let t = 0; t < s; t += 1 / 30) { M.avanzar(1 / 30, false); if (++n % 30 === 0) await new Promise(r => setTimeout(r, 0)); } };
    const libre = () => { if (M.hud.abiertos.size) M.hud.cierraPanel(); if (M.hud.habla) { M.hud._acaba?.(); M.hud.sigue?.(); } };
    if (prep) await new Function('M', 'T', 'return (async () => {' + prep + '})()')(M, T); await corre(3);
    const hechas = new Map(), lista = [], fuera = /^(salir|salida|volver|libelula|nave)$/;
    const cerca = u => { const f = c.modo === 'flotar', y = u.y - 1.4, yaw = Math.random() * 6.28; for (let k = 0; k < 12; k++) { const g = yaw + k * Math.PI / 6, x = u.x + Math.sin(g) * 0.95, z = u.z + Math.cos(g) * 0.95; c.coloca(x, f ? y : Math.max(y, u.y - 1.6), z, g, 0); M.avanzar(1 / 60, false); const d = Math.hypot(c.pos.x - x, c.pos.z - z); if (d < 0.12) return true; } return false; };
    const zonas = [null, ...(T.R.zonas || [])]; let pasa = 0;
    for (const z of zonas) {
      if (z?.a) { c.coloca((z.a.x + z.b.x) / 2, Math.max(z.a.y, z.b.y - 3) + 0.1, (z.a.z + z.b.z) / 2, 0, 0); await corre(0.5); }
      for (let v = 0; v < veces; v++) for (;;) {
        libre(); const u = M.usables().find(u => !fuera.test(u.id) && (hechas.get(u.id) || 0) <= v && (!z || u.d < 14)); if (!u || ++pasa > 700) break;
        hechas.set(u.id, (hechas.get(u.id) || 0) + 1); cerca(u); await corre(0.25); O.marca(`${u.id}#${hechas.get(u.id)}|${u.texto}`); try { M.usarId(u.id); } catch (e) { lista.push([u.id, String(e).slice(0, 80)]); } await corre(seg); libre(); if (c.modo === 'sentado' || c.asiento) try { M.levanta?.(); c.levanta?.(); } catch { /* ya de pie */ }
      }
    }
    const t0 = performance.now(), q = await O.mide(O.t + 1); return { ...q, calculo: performance.now() - t0, usadas: hechas.size, raras: lista, quedan: M.usables().length };
  }, { prep: process.env.PREP || '', veces: +(process.env.VECES || 3), seg: +(process.env.SEG || 3.4) });
  await b.close(); if (sal) fs.writeFileSync(sal, JSON.stringify(r));
  const M = r.marcas.filter(m => m[1]?.includes('#')), filas = M.map(([t, m], i) => { const a = Math.floor(t), z = Math.min(r.seg.length - 1, Math.ceil(i + 1 < M.length ? M[i + 1][0] : t + 3.4) - 1), l = r.seg.slice(a, z + 1), antes = r.seg[a - 1]?.[1] ?? -99; return { id: m.split('|')[0], texto: m.split('|')[1], pico: Math.max(...l.map(x => x[0])), lu: Math.max(...l.map(x => x[1])), antes }; }), por = {};
  for (const f of filas) { const k = f.id.split('#')[0]; if (!por[k] || f.pico > por[k].pico) por[k] = { ...f, lu: Math.max(f.lu, por[k]?.lu ?? -99) }; }
  const L = Object.values(por).sort((a, b) => b.pico - a.pico); console.log(`${sitio}: ${r.usadas} cosas, ${M.length} toques, ${r.dura} s; todo ${r.lufs} LUFS, pico ${r.pico}, segundos pasados de tope ${r.pasados}`, Object.keys(r.malos).length ? JSON.stringify(r.malos).slice(0, 300) : '', r.raras.length ? JSON.stringify(r.raras).slice(0, 300) : '');
  console.log('  pico    LUFS'); for (const f of L) console.log(`${f.pico.toFixed(1).padStart(6)} ${f.lu.toFixed(1).padStart(7)}  ${f.id.padEnd(22)} ${f.texto}`);
})();
