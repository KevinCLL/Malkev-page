// Uso: node herramientas/captura.mjs <url> <salida.png> [--w 1280] [--h 720] [--espera 3000] [--eval "js"] [--escala 1]
// Abre la página en Chromium headless (WebGL por SwiftShader), espera, ejecuta --eval (opcional) y guarda captura.
// Imprime los mensajes de consola (error/warning) y los errores de página.
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const args = process.argv.slice(2);
const url = args[0], out = args[1];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const w = +opt('w', 1280), h = +opt('h', 720), espera = +opt('espera', 3000), ev = opt('eval', null), escala = +opt('escala', 1);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: escala });
const logs = [];
page.on('console', m => { if (['error', 'warning'].includes(m.type()) || opt('todo', null)) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', e => logs.push(`[pageerror] ${e.message}\n${e.stack || ''}`));
page.on('requestfailed', r => logs.push(`[requestfailed] ${r.url()} ${r.failure()?.errorText}`));
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(espera);
if (ev) { try { const r = await page.evaluate(ev); if (r !== undefined) console.log('eval →', typeof r === 'string' ? r : JSON.stringify(r)); } catch (e) { logs.push('[eval] ' + e.message); } await page.waitForTimeout(+opt('espera2', 800)); }
await page.screenshot({ path: out });
console.log(logs.length ? logs.join('\n') : '(sin errores en consola)');
await browser.close();
