// Temporal: por qué en Safari, tras faltar una pieza de la nave, REINTENTAR no la arranca. Uso: node reintentar.mjs <web> <navegador>
import http from 'node:http';
import * as pw from '@playwright/test';
const [, , web, cual = 'webkit'] = process.argv;
let falta = false, modo = 'corta', cortadas = 0;
const casos = [
  ['route de Playwright', { ruta: true }],
  ['route de Playwright, sin marco', { ruta: true, suelta: true }],
  ['el servidor corta', {}],
  ['el servidor corta, sin marco', { suelta: true }],
  ['un 503', { modo: '503' }],
  ['corta y se pulsa a los 6 s', { espera: 6000 }],
  ['corta y location.replace', { arreglo: () => { document.querySelector('#go').onclick = () => location.replace(location.href); } }],
  ['corta y recarga en otra tarea', { arreglo: () => { document.querySelector('#go').onclick = () => setTimeout(() => location.reload(), 50); } }],
  ['corta, window.stop y recarga', { arreglo: () => { document.querySelector('#go').onclick = () => { window.stop(); setTimeout(() => location.reload(), 300); }; } }],
];
const proxy = http.createServer((q, r) => {
  if (falta && /three\.module\.js/.test(q.url)) { cortadas++; if (modo === 'corta') return void q.socket.destroy(); r.writeHead(503, { 'content-type': 'text/plain' }); return void r.end('no'); }
  const s = http.request(new URL(q.url, web), { method: q.method, headers: q.headers }, (x) => { r.writeHead(x.statusCode, x.headers); x.pipe(r); });
  s.on('error', () => r.destroy()); q.pipe(s);
});
await new Promise((ok) => proxy.listen(0, '127.0.0.1', ok));
const aqui = `http://127.0.0.1:${proxy.address().port}`;
const b = await pw[cual].launch(); console.log(cual, b.version());
for (const [nombre, o] of casos) {
  console.log(`\n===== ${nombre}`); falta = true; modo = o.modo ?? 'corta'; cortadas = 0;
  const c = await b.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 }), p = await c.newPage(), t0 = Date.now(), dice = (...a) => console.log(`${((Date.now() - t0) / 1000).toFixed(2).padStart(6)}`, ...a);
  await c.addInitScript(() => {
    if (!/nave-unificada/.test(location.href)) return;
    window.__id = Math.random().toString(36).slice(2, 7); console.log('[doc]', window.__id, performance.getEntriesByType('navigation')[0]?.type);
    addEventListener('error', (e) => console.log('[error]', window.__id, (e.target?.outerHTML || '').replace(/\s+/g, ' ').slice(0, 130) || e.message), true);
    addEventListener('pagehide', () => console.log('[pagehide]', window.__id)); addEventListener('load', () => console.log('[load]', window.__id));
  });
  let fallidas = 0;
  p.on('console', (m) => dice('consola', m.type(), m.text().slice(0, 260))); p.on('pageerror', (e) => dice('pageerror', e.message.slice(0, 200)));
  p.on('request', (q) => { if (q.isNavigationRequest() || /three\.module\.js/.test(q.url())) dice('pide', q.url().split('/').slice(-2).join('/')); });
  p.on('requestfinished', (q) => { if (/three\.module\.js/.test(q.url())) dice('llega three.module.js'); });
  p.on('requestfailed', (q) => { if (fallidas++ < 6 || /three\.module|index\.html/.test(q.url())) dice('falla', q.url().split('/').slice(-2).join('/'), q.failure()?.errorText); });
  p.on('framenavigated', (f) => dice('navega', f.url().split('/').slice(-3).join('/')));
  if (o.ruta) await p.route('**/three.module.js', (r) => (falta ? r.abort() : r.continue()));
  try {
    await p.goto(o.suelta ? `${aqui}/modulos/nave-unificada/index.html?sala=biblioteca` : `${aqui}/biblioteca`, { waitUntil: 'commit' });
    const nave = o.suelta ? p : p.locator('iframe.modulo').contentFrame();
    await nave.getByRole('alert').waitFor({ timeout: 20_000 }); dice('--- sale el aviso;', cortadas, 'cortadas');
    if (o.espera) await p.waitForTimeout(o.espera);
    if (o.arreglo) await (o.suelta ? p : p.frames().find((f) => /nave-unificada/.test(f.url()))).evaluate(o.arreglo);
    falta = false; dice('--- REINTENTAR'); await nave.getByRole('button', { name: 'REINTENTAR' }).click({ timeout: 10_000 }); dice('--- pulsado');
    const sale = await nave.getByRole('button', { name: /^(EMBARCAR|Preparando)/ }).waitFor({ timeout: 15_000 }).then(() => true, () => false);
    let lista = false; if (sale) lista = await (o.suelta ? p : p.frames().find((f) => /nave-unificada/.test(f.url()))).waitForFunction(() => window.Malkevnia?.modos, null, { timeout: 45_000 }).then(() => true, () => false);
    dice(`=== ${nombre}: EMBARCAR ${sale ? 'vuelve' : 'NO VUELVE'}${sale ? `, la nave ${lista ? 'arranca' : 'NO ARRANCA'}` : ''}; fallidas ${fallidas}, cortadas ${cortadas}`);
    dice(JSON.stringify(await (o.suelta ? p : p.frames().find((f) => /nave-unificada/.test(f.url()))).evaluate(() => ({ id: window.__id, estado: document.readyState, boton: document.querySelector('#go')?.textContent, aviso: document.querySelector('[role=alert]')?.textContent?.slice(0, 60) })).catch((e) => e.message.split('\n')[0])));
  } catch (e) { dice('FALLA', e.message.split('\n')[0]); }
  await c.close();
}
await b.close(); proxy.closeAllConnections(); proxy.close(); process.exit(0);
