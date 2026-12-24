// Varias capturas de la sala en una sola sesión de navegador.
// Uso: node pruebas/recorrido.mjs <pagina> <prefijo> <tomas.mjs> [--w 1120 --h 630] [--solo a,b]
//   tomas.mjs exporta por defecto [{ n, x, z, yaw, pitch, js, s (segundos simulados tras js), ms, ver }]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { servir } from './servidor.mjs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const [pagina, prefijo, fichero, ...r] = process.argv.slice(2);
const opt = (k, d) => { const i = r.indexOf('--' + k); return i >= 0 ? r[i + 1] : d; };
const solo = opt('solo', null)?.split(',');
const tomas = (await import(pathToFileURL(resolve(fichero)))).default.filter(t => !solo || solo.includes(t.n));
const navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const movil = opt('movil', null);
const ctx = await navegador.newContext({ viewport: { width: +opt('w', 1120), height: +opt('h', 630) }, deviceScaleFactor: 1, ...(movil ? { hasTouch: true, isMobile: true } : {}) });
const page = await ctx.newPage();
const logs = [];
page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels|KHR_parallel/.test(m.text())) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', e => logs.push(`[pageerror] ${e.message}\n${e.stack || ''}`));
const S = await servir('.');
const t0 = Date.now();
await page.goto(`${S.url}/${pagina}`);
await page.waitForFunction(() => globalThis.demo, null, { timeout: 150000 });
console.log(`lista en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
await page.evaluate(() => { document.getElementById('conSonido').checked = false; demo.ponerCalidad('alta'); demo.renderer.setPixelRatio(1); demo.composer.setPixelRatio(1); if (!location.hash.includes('portada')) demo.entrar(); });
for (const t of tomas) {
  const v = await page.evaluate(async ({ t }) => {
    const { sala, player } = demo;
    if (t.x !== undefined) { player.x = t.x; player.z = t.z; player.yaw = t.yaw ?? player.yaw; player.pitch = t.pitch ?? 0; player.bob = 0; }
    let out; if (t.js) out = await (0, eval)(`(async () => { const { sala, player } = demo, e = sala.state; ${t.js} })()`);
    for (let i = 0; i < (t.s || 0) * 30; i++) sala.update(1 / 30, player);
    return out;
  }, { t });
  await page.waitForTimeout(t.ms ?? 900);
  await page.screenshot({ path: `pruebas/capturas/${prefijo}-${t.n}.png` });
  const info = await page.evaluate(() => ({ llamadas: demo.renderer.info.render.calls, tri: demo.renderer.info.render.triangles, prompt: document.getElementById('aviso').hidden ? '' : document.getElementById('aviso').textContent, apuntado: demo.sala.apuntado, nivel: demo.sala.state.nivel }));
  console.log(t.n, v === undefined ? '' : JSON.stringify(v), JSON.stringify(info));
}
console.log(logs.length ? logs.join('\n') : '(sin errores en consola)');
await navegador.close(); S.cerrar();
