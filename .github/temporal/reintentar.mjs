// Temporal: si falta una pieza de la nave, ¿REINTENTAR la arranca? Uso: node reintentar.mjs <web tal cual> <web con el arreglo> <navegador>
import http from 'node:http';
import * as pw from '@playwright/test';
const [, , tal, arreglada, cual = 'webkit'] = process.argv;
let web = tal, falta = false, modo = 'corta', cortadas = 0, apagada = false;
const casos = [
  ['tal cual, el servidor corta', { web: tal }],
  ['tal cual, y se recarga con el botón del navegador', { web: tal, navegador: true }],
  ['con el arreglo, el servidor corta', {}],
  ['con el arreglo, el servidor corta, sin marco', { suelta: true }],
  ['con el arreglo, un 503', { modo: '503' }],
  ['con el arreglo, se va la conexión', { modo: 'apagón' }],
  ['con el arreglo, se va la conexión, sin marco', { modo: 'apagón', suelta: true }],
];
const proxy = http.createServer((q, r) => {
  if (falta && modo === 'apagón' && /unificada\/previo\.js/.test(q.url)) apagada = true;
  if (falta && (modo === 'apagón' ? apagada && /\/modulos\//.test(q.url) : /three\.module\.js/.test(q.url))) { cortadas++; if (modo !== '503') return void q.socket.destroy(); r.writeHead(503, { 'content-type': 'text/plain' }); return void r.end('no'); }
  const s = http.request(new URL(q.url, web), { method: q.method, headers: q.headers }, (x) => { r.writeHead(x.statusCode, x.headers); x.pipe(r); });
  s.on('error', () => r.destroy()); q.pipe(s);
});
await new Promise((ok) => proxy.listen(0, '127.0.0.1', ok));
const aqui = `http://127.0.0.1:${proxy.address().port}`;
const b = await pw[cual].launch(); console.log(cual, b.version());
for (const [nombre, o] of casos) {
  console.log(`\n===== ${nombre}`); web = o.web ?? arreglada; falta = true; apagada = false; modo = o.modo ?? 'corta'; cortadas = 0;
  const c = await b.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 }), p = await c.newPage(), t0 = Date.now(), dice = (...a) => console.log(`${((Date.now() - t0) / 1000).toFixed(2).padStart(6)}`, ...a);
  let pide = 0; p.on('request', (q) => { if (/three\.module\.js/.test(q.url())) pide++; }); p.on('pageerror', (e) => dice('pageerror', e.message.slice(0, 200)));
  const marco = () => (o.suelta ? p : p.frames().find((f) => /nave-unificada/.test(f.url())));
  try {
    await p.goto(o.suelta ? `${aqui}/modulos/nave-unificada/index.html?sala=biblioteca` : `${aqui}/biblioteca`, { waitUntil: 'commit' });
    const nave = o.suelta ? p : p.locator('iframe.modulo').contentFrame();
    await nave.getByRole('alert').waitFor({ timeout: 20_000 }); await p.waitForTimeout(700); dice('sale el aviso;', cortadas, 'cortadas, three.module.js pedido', pide, 'veces');
    falta = false; pide = 0; const t1 = Date.now();
    if (o.navegador) await p.reload({ waitUntil: 'commit' }); else await nave.getByRole('button', { name: 'REINTENTAR' }).click({ timeout: 10_000 });
    let bien = false; for (const fin = Date.now() + 40_000; !bien && Date.now() < fin;) { bien = await marco()?.evaluate(() => !!window.Malkevnia?.modos).catch(() => false) ?? false; await p.waitForTimeout(100); if (!bien && Date.now() - t1 > 12_000 && await nave.getByRole('alert').isVisible().catch(() => false)) break; }
    dice(`=== ${nombre}: la nave ${bien ? `ARRANCA, a los ${((Date.now() - t1) / 1000).toFixed(1)} s` : 'NO arranca'}; three.module.js pedido ${pide} veces; aviso: ${await nave.getByRole('alert').textContent({ timeout: 1000 }).catch(() => 'no').then((x) => x.slice(0, 30))}`);
  } catch (e) { dice('FALLA', e.message.split('\n')[0]); }
  await c.close();
}
await b.close(); proxy.closeAllConnections(); proxy.close(); process.exit(0);
