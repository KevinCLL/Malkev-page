// Lo que calcula el otro hilo (texturas de ruido y niveles de detalle) tiene que salir idéntico, byte a byte, a otra versión del módulo.
// Uso: node pruebas/igualdad.mjs <carpeta A> <carpeta B> [modo]
// modo prueba el plan de reserva en B: sin-hilo (el navegador no tiene Worker), hilo-roto (falla al abrirse), hilo-mudo (no contesta nunca),
// solo-blob (la página no deja abrir hilos desde data:, como puede pasar donde manda una política de seguridad)
// o hilo-lento (contesta a los 9 s, como en una máquina ahogada). Dice además cuánto dura la tarea más larga desde que la sala está construida.
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { servir } from './servidor.mjs';
const [A, B, MODO = ''] = process.argv.slice(2), nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function huella(dir, sinHilo) {
  const S = await servir(dir), page = await (await nav.newContext({ viewport: { width: 320, height: 180 } })).newPage(); page.on('pageerror', e => console.log(dir, e.message));
  if (sinHilo === 'sin-hilo') await page.addInitScript(() => { delete window.Worker; }); if (sinHilo === 'hilo-roto') await page.addInitScript(() => { const W = window.Worker; window.Worker = function () { return new W('data:text/javascript,throw 1'); }; });
  if (sinHilo === 'hilo-mudo') await page.addInitScript(() => { const W = window.Worker; window.Worker = function () { return new W('data:text/javascript,onmessage=()=>{}'); }; });
  if (sinHilo === 'hilo-lento') await page.addInitScript(() => { const W = window.Worker; window.Worker = function (u) { const w = new W(u); return { postMessage: m => setTimeout(() => w.postMessage(m), 9000), terminate: () => w.terminate(), set onmessage(f) { w.onmessage = f; }, set onerror(f) { w.onerror = f; } }; }; });
  if (sinHilo === 'solo-blob') await page.route('**/*.html*', async r => { const x = await r.fetch(); r.fulfill({ response: x, headers: { ...x.headers(), 'content-security-policy': 'worker-src blob:' } }); });
  await page.addInitScript(() => { const W = window.Worker; window.__abiertos = []; if (W) window.Worker = new Proxy(W, { construct(T, x) { window.__abiertos.push(String(x[0]).slice(0, 5)); return Reflect.construct(T, x); } }); });
  await page.addInitScript(() => { window.__largas = []; new PerformanceObserver(l => { for (const x of l.getEntries()) window.__largas.push([Math.round(x.startTime), Math.round(x.duration)]); }).observe({ type: 'longtask', buffered: true }); });
  const t0 = Date.now(); await page.goto(S.url + '/pruebas/sala.html#' + (process.env.CALIDAD || 'alta')); await page.waitForFunction(() => globalThis.demo, null, { timeout: 120000 }); console.log(dir, sinHilo || '', 'lista a los', ((Date.now() - t0) / 1000).toFixed(1), 's · tareas de más de 50 ms [cuándo, cuánto]', JSON.stringify(await page.evaluate(() => window.__largas)), '· hilos abiertos con', await page.evaluate(() => window.__abiertos.join(' ') || 'nada'));
  const r = await page.evaluate(() => { const fnv = a => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let h = 2166136261; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619); return (h >>> 0).toString(16) + '/' + b.length; };
    const t = new Set(), g = new Set(); demo.sala.group.traverse(o => { const m = [].concat(o.material || []); for (const q of m) for (const v of [...Object.values(q), ...Object.values(q.uniforms || {}).map(u => u?.value), ...Object.values(q.userData?.u || {}).map(u => u?.value)]) if (v?.isTexture && v.image?.data) t.add(v.image.width + '×' + v.image.height + ' ' + fnv(v.image.data)); if (o.geometry?.index) g.add(o.geometry.index.count + ' ' + fnv(o.geometry.index.array) + ' ' + fnv(o.geometry.attributes.position.array) + ' ' + (o.geometry.attributes.normal ? fnv(o.geometry.attributes.normal.array) : '') + ' ' + JSON.stringify(o.geometry.userData.tramos || '')); }); return { t: [...t].sort(), g: [...g].sort() }; });
  await page.context().close(); S.cerrar(); return r;
}
const [a, b] = [await huella(A), await huella(B, MODO)]; for (const [k, n] of [['t', 'texturas de datos'], ['g', 'mallas']]) { const x = new Set(b[k]), y = new Set(a[k]); console.log(n, a[k].length, b[k].length, 'iguales', a[k].filter(q => x.has(q)).length); for (const q of a[k]) if (!x.has(q)) console.log('  solo en A', q.slice(0, 160)); for (const q of b[k]) if (!y.has(q)) console.log('  solo en B', q.slice(0, 160)); }
await nav.close();
