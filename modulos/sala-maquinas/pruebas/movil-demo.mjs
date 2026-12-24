// La demo en un móvil de verdad (táctil): portada, sala, palanca, válvula, calibración, menú y resumen del turno.
// Uso: node pruebas/movil-demo.mjs <prefijo> <ancho> <alto>
import { chromium, devices } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { servir } from './servidor.mjs';
const [pre = 'mv', w = 412, h = 839] = process.argv.slice(2);
const S = await servir('.'), nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await nav.newContext({ ...devices['Pixel 7'], viewport: { width: +w, height: +h }, deviceScaleFactor: 1 }), page = await ctx.newPage(), logs = [];
page.on('pageerror', e => logs.push(e.stack)); page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels|KHR_parallel|GPU stall/.test(m.text())) logs.push(m.text()); });
await page.goto(S.url + '/pruebas/sala.html'); await page.waitForFunction(() => globalThis.demo, null, { timeout: 60000 });
const foto = async n => { await page.waitForTimeout(350); await page.screenshot({ path: `pruebas/capturas/${pre}-${n}.png` }); };
const desborda = () => page.evaluate(() => { const l = []; for (const e of document.querySelectorAll('body *')) { const r = e.getBoundingClientRect(); if (r.width && getComputedStyle(e).visibility !== 'hidden' && (r.right > innerWidth + 1 || r.x < -1) && !['CANVAS', 'STYLE', 'SCRIPT'].includes(e.tagName)) l.push(e.tagName + '#' + e.id + '.' + e.className); if (['BUTTON', 'LABEL', 'A'].includes(e.tagName) && r.width && r.height < 43.5) l.push('bajo ' + Math.round(r.height) + ': ' + (e.id || e.textContent.trim().slice(0, 18))); } return [...new Set(l)].slice(0, 12).concat('scroll ' + document.documentElement.scrollWidth + '/' + innerWidth); });
await foto('portada'); console.log('portada', JSON.stringify(await desborda()));
await page.tap('#entrar'); await page.waitForTimeout(300); await page.evaluate(() => { demo.ponerCalidad('baja'); demo.player.x = 9.3; demo.player.z = 12; }); await foto('sala'); console.log('sala', JSON.stringify(await desborda()));
// palanca: arrastrar hacia arriba con el pulgar izquierdo
const cdp = await ctx.newCDPSession(page), x0 = await page.evaluate(() => demo.player.x);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 70, y: h * .7 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 70, y: h * .7 - 50 }] }); await page.waitForTimeout(700); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
console.log('camina', x0, '→', await page.evaluate(() => +demo.player.x.toFixed(2)));
await page.evaluate(() => { demo.player.x = 8.05; demo.player.z = 9.45; demo.player.yaw = Math.PI - .68; demo.player.pitch = -.2; }); await page.waitForTimeout(500); await page.tap('#usar'); await page.waitForTimeout(500); await foto('valvula'); console.log('válvula', await page.evaluate(() => demo.sala.modo), JSON.stringify(await desborda()));
await page.locator('.smq-modo button', { hasText: 'Soltar' }).tap(); await page.waitForTimeout(200); console.log('soltada', await page.evaluate(() => demo.sala.modo));
await page.evaluate(() => { demo.sala.forzarAveria('contencion'); demo.player.x = 8.15; demo.player.z = 14.65; demo.player.yaw = .68; demo.player.pitch = -.12; }); await page.waitForTimeout(500); await page.tap('#usar'); await page.waitForTimeout(400); await foto('calibrar'); console.log('calibración', await page.evaluate(() => demo.sala.modo), JSON.stringify(await desborda()));
await page.locator('.smq-modo button', { hasText: 'Salir' }).tap(); await page.waitForTimeout(200);
await page.tap('#menu'); await foto('menu'); console.log('menú', JSON.stringify(await desborda())); await page.tap('#seguir'); await page.waitForTimeout(200);
// resumen: turno corto y terminado
await page.evaluate(() => { demo.player.x = 3.45; demo.player.z = 12; demo.player.yaw = Math.PI / 2; demo.player.pitch = 0; demo.sala.sim.accion('turno', 'iniciar'); for (let i = 0; i < 700; i++) demo.sala.update(1 / 30, demo.player); demo.sala.sim.accion('turno', 'terminar'); }); await foto('turno-tras'); console.log('modo', await page.evaluate(() => demo.sala.modo), JSON.stringify(await desborda()));
console.log(logs.length ? logs.join('\n') : '(sin errores)'); await nav.close(); S.cerrar();
