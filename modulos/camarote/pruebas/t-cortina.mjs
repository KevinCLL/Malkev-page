// La barra de carga antes y después: mismas fotos con las animaciones paradas en el mismo punto, y si sigue moviéndose con la página parada.
//   node t-cortina.mjs <nave antes> <nave después> <carpeta de fotos>
import { createRequire } from 'module'; const { chromium } = createRequire('/home/user/x.mjs')('playwright'); import http from 'http'; import fs from 'fs'; import path from 'path';
const [,, A, B, FOTOS] = process.argv; fs.mkdirSync(FOTOS, { recursive: true });
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const sirve = (raiz) => new Promise((si) => { const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/barra.html') { r.writeHead(200, { 'content-type': TIPOS['.html'] }); return r.end(PAGINA); } fs.readFile(path.join(raiz, u), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TIPOS[path.extname(u)] || 'application/octet-stream' }); r.end(d); }); }).listen(0, () => si(s)); });
const PAGINA = `<!doctype html><meta charset=utf-8><style>body{margin:0;background:#07050f;color:#e9e2ff;--accent:#b59bff;--glow:#7fd6ff}#start{padding:40px}</style><div id=start><div id=loadStatus>0 de 12</div></div><div id=viaje style="position:relative;height:420px"></div>
<script type=module>import * as H from './unificada/hud.js'; import { loadingScreen } from './modulos/intro/carga.js';
H.crearHud(); const c = H.crearCarga({}); window.nave = c; window.viaje = loadingScreen(document.getElementById('viaje'), { titulo: 'Bajando al planeta', frases: ['Alineando el aro de salto…'] }); window.lista = 1;</script>`;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let mal = 0; const fotos = {};
for (const [n, raiz] of [['antes', A], ['despues', B]]) {
  const s = await sirve(raiz), pg = await b.newPage({ viewport: { width: 900, height: 620 }, deviceScaleFactor: 2 }); pg.on('pageerror', (e) => { console.log(n, 'error', e.message); mal++; }); pg.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && console.log(n, m.text()));
  await pg.goto(`http://localhost:${s.address().port}/barra.html`); await pg.waitForFunction('window.lista');
  for (const [f, t] of [[0, 0], [0.31, 700], [0.62, 1200], [1, 1900]]) {
    await pg.evaluate(([f]) => { document.getElementById('loadStatus').textContent = `${Math.round(f * 12)} de 12`; nave.preparacion(f); viaje.setProgress(f, "Prueba"); if (f === 1) nave.terminar(); }, [f]); await pg.waitForTimeout(1500);
    // todo parado en el mismo instante de cada animación; las estrellas, tapadas
    await pg.evaluate((t) => { for (const a of document.getAnimations({ subtree: true })) { a.pause(); try { a.currentTime = a.transitionProperty ? 1e4 : t; } catch {} } document.querySelector('.mkc-estrellas').style.visibility = 'hidden'; document.querySelector('.mkc-frase').style.visibility = 'hidden'; }, t); await pg.waitForTimeout(80);
    for (const [q, sel] of [['nave', '#mk-carga'], ['viaje', '.mkc-barra']]) { const r = await pg.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x - 8, y: r.y - 8, width: r.width + 16, height: r.height + 16 }; }, sel); fotos[`${n}-${q}-${f}`] = await pg.screenshot({ clip: r, path: `${FOTOS}/${q}-${Math.round(f * 100)}-${n}.png` }); }
    await pg.evaluate(() => { for (const a of document.getAnimations({ subtree: true })) a.play(); });
  }
  console.log(n, 'ancho que lee la cinemática:', await pg.evaluate(() => document.querySelector('#mk-carga i').style.width));
  // con la página parada 3 s: ¿cuántas imágenes distintas salen?
  const cd = await pg.context().newCDPSession(pg); let cuadros = []; cd.on('Page.screencastFrame', (e) => { cuadros.push([e.metadata.timestamp, e.data.length, e.data.slice(-4000)]); cd.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); });
  await pg.evaluate(() => { document.querySelector('.mkc-estrellas').remove(); }); await cd.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 }); await pg.waitForTimeout(400); cuadros = [];
  const t0 = await pg.evaluate(() => { const t = Date.now(); while (Date.now() - t < 3000); return t / 1000; }); const d = cuadros.filter((c) => c[0] > t0 + 0.15 && c[0] < t0 + 2.9); console.log(n, `con la página parada 3 s salen ${d.length} imágenes, ${new Set(d.map((c) => c[2])).size} distintas`);
  await pg.evaluate(() => document.getElementById('viaje').remove()); await pg.waitForTimeout(300); cuadros = []; const t1 = await pg.evaluate(() => { const t = Date.now(); while (Date.now() - t < 3000); return t / 1000; }); const e = cuadros.filter((c) => c[0] > t1 + 0.15 && c[0] < t1 + 2.9); console.log(n, `solo la de la nave: ${e.length} imágenes, ${new Set(e.map((c) => c[2])).size} distintas`);
  await cd.send('Page.stopScreencast'); await pg.close(); s.close();
}
await b.close();
process.exit(mal ? 1 : 0);
