// node fugas.mjs "<query>" … : abre, pinta, cierra y vuelve a abrir el mismo planeta en el mismo renderer; la memoria de vídeo tiene que volver a cero. MOD = otro superficies.js, para comparar
import { createRequire } from 'node:module'; import fs from 'node:fs';
const require = createRequire(import.meta.url); const { chromium } = require('playwright'); const DEPS = process.env.DEPS, PUERTO = process.env.PUERTO || 8790;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function una(query) {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } }); const logs = [];
  await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\//, (route) => { const rel = route.request().url().split('three@0.160.0/')[1]; try { route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(DEPS + rel) }); } catch { route.fulfill({ status: 404, body: '' }); } });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  if (process.env.MOD) await page.route('**/modulos/superficies/superficies.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(process.env.MOD) }));
  page.on('console', (m) => { const x = m.text(); if (/GPU stall|GL Driver/.test(x)) return; if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${x.slice(0, 500)}`); }); page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message));
  await page.goto(`http://localhost:${PUERTO}/test/foto.html?${query}&hud=1&tex=128&neb=64`, { waitUntil: 'load' });
  for (let i = 0; i < 160 && !(await page.evaluate(() => window.__pagina === true)); i++) await new Promise((r) => setTimeout(r, 200));
  const res = await page.evaluate(async () => {
    const mem = () => [renderer.info.memory.geometries, renderer.info.memory.textures, renderer.info.programs.length]; const o = { ini: mem() }; const mod = await import('../modulos/superficies/superficies.js');
    await window.cargar(); const P = sup.perfil; sup.debug.jugador.teletransportar(40, 20, 1); for (let i = 0; i < 30; i++) sup.update(1 / 30, { pintar: false }); const marcas = []; await sup.precalentar((k) => marcas.push(k)); const pr0 = mem()[2]; sup.render(); o.abierto = mem(); o.programasTarde = o.abierto[2] - pr0; o.barra = marcas.length > 2 && marcas.every((k, i) => !i || k >= marcas[i - 1]) && marcas.at(-1) === 1; sup.dispose(); o.cerrado = mem(); o.escena = scene.children.length; o.dom = document.querySelectorAll('.sp-hud').length;
    const s2 = mod.init(renderer, scene, camera, { meta: { seed: 'otra-vez', tipo: 'vergel', nombre: 'Segundo' } }, { calidad: 'baja', llegada: 'directa', ajustes: { texturas: 128, nebulosa: 64 }, sonido: false }); let l = false; s2.ready.then(() => { l = true; }); for (let i = 0; i < 900 && !l; i++) { s2.update(1 / 30, { pintar: false }); if (i % 10 === 0) await new Promise((r) => setTimeout(r)); } s2.update(1 / 30); o.segundo = [s2.estado, ...mem()]; s2.dispose(); o.fin = mem(); return o;
  }).catch((e) => ({ fallo: e.message.slice(0, 500) })); await page.close(); return [query, res, logs];
}
for (const [q, r, l] of await Promise.all(process.argv.slice(2).map(una))) { console.log('==', q, JSON.stringify(r)); if (l.length) console.log(l.slice(0, 6).join('\n')); } await browser.close();
