#!/usr/bin/env node
/**
 * Prueba automática de una recreativa en Chromium sin ventana.
 *
 *   node pruebas/probar.mjs <id> [--salida DIR] [--azar 25] [--piloto 90] [--semilla 1234]
 *
 * Recorre: atracción (título, salón de la fama, demo) → título con jugador → partida con
 * pulsaciones al azar → partida con el piloto automático del juego → pausa → fin forzado
 * con récord → iniciales → salón. Guarda capturas del canvas y escribe un resumen JSON
 * (errores de consola, tiempos por fotograma, eventos malkevnia:arcade).
 *
 * Las capturas van a $RECREATIVAS_TRABAJO/capturas/<id>/ (por defecto, <tmp>/recreativas).
 * Fuentes: si existe $RECREATIVAS_FUENTES (por defecto $RECREATIVAS_TRABAJO/fonts, con fonts.css y
 * los .woff2 de Google Fonts), se sirven en local; si no, se usa la fuente de reserva.
 */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const id = args.find(a => !a.startsWith('--')) || 'ejemplo';
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
// carpeta de trabajo de las pruebas (capturas, fuentes y Three.js locales)
const SCRATCH = process.env.RECREATIVAS_TRABAJO || path.join(os.tmpdir(), 'recreativas');
const base = path.join(SCRATCH, 'capturas');
const SALIDA = path.resolve(opt('salida', path.join(base, id)));
const SEG_AZAR = Number(opt('azar', 25));
const SEG_PILOTO = Number(opt('piloto', 90));
const SEMILLA = Number(opt('semilla', 1234));
const FUENTES = process.env.RECREATIVAS_FUENTES || path.join(SCRATCH, 'fonts');
fs.mkdirSync(SALIDA, { recursive: true });

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(RAIZ, u);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const PUERTO = server.address().port;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 760 }, deviceScaleFactor: 1 });
const errores = [];
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errores.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', e => errores.push('[pageerror] ' + (e.stack || e.message)));

// Google Fonts servidas en local (si las tenemos)
await page.route(/fonts\.(googleapis|gstatic)\.com/, async route => {
  const u = route.request().url();
  try {
    if (u.includes('googleapis')) {
      const css = fs.readFileSync(path.join(FUENTES, 'fonts.css'), 'utf8');
      return route.fulfill({ status: 200, contentType: 'text/css', body: css });
    }
    const f = u.replace('https://fonts.gstatic.com/', '').replace(/\//g, '_');
    return route.fulfill({ status: 200, contentType: 'font/woff2', body: fs.readFileSync(path.join(FUENTES, f)) });
  } catch { return route.fulfill({ status: 404, body: '' }); }
});

const capturas = [];
const foto = async nombre => {
  const f = path.join(SALIDA, nombre + '.png');
  await page.locator('#c').screenshot({ path: f });
  capturas.push(f);
};
const paso = s => page.evaluate(s => window.__banco.paso(s), s);
const estado = () => page.evaluate(() => window.__banco.game.state);
const pulsar = (b, s = 0.1) => page.evaluate(([b, s]) => window.__banco.pulsar(b, s), [b, s]);

const resumen = { juego: id, salida: SALIDA, pasos: [], errores, capturas, eventosArcade: [], tiempos: {} };
const nota = t => { resumen.pasos.push(t); console.log('·', t); };

try {
  await page.goto(`http://127.0.0.1:${PUERTO}/banco.html?juego=${id}&manual=1&semilla=${SEMILLA}`);
  await page.waitForFunction(() => window.__listo === true, null, { timeout: 15000 });
  const info = await page.evaluate(() => ({ ...window.__banco.game.info, piloto: typeof window.__banco.game._depurar.juego.piloto === 'function' }));
  resumen.info = info;
  nota(`ficha: ${info.titulo} (${info.ancho}×${info.alto}, ${info.orientacion}) · piloto: ${info.piloto}`);

  await paso(1); await foto('01-atraccion-titulo');
  await paso(8); await foto('02-atraccion-salon');
  if (info.piloto) {
    await paso(7); await foto('03-demo-a');
    await paso(12); await foto('04-demo-b');
    nota('demo: estado ' + await estado());
  }

  await page.evaluate(() => window.__banco.activo(true));
  await paso(0.5); await foto('05-titulo-jugador');
  nota('con jugador: ' + await estado());
  await pulsar('start');
  await paso(1); await foto('06-partida-inicio');
  nota('tras START: ' + await estado());

  // 1) pulsaciones al azar
  const botones = await page.evaluate(() => {
    const m = window.__banco.game.info.mando;
    const d = m.direcciones === 'horizontal' ? ['left', 'right'] : m.direcciones === 'vertical' ? ['up', 'down'] : m.direcciones === 'ninguna' ? [] : ['left', 'right', 'up', 'down'];
    return [...d, ...Object.keys(m.botones || {})];
  });
  await page.evaluate(([seg, botones]) => {
    const B = window.__banco, g = B.game;
    const pulsado = {};
    let s = 77;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < seg * 60; i++) {
      for (const b of botones) {
        if (pulsado[b] > 0) { pulsado[b] -= 1 / 60; if (pulsado[b] <= 0) g.input({ type: 'up', button: b }); }
        else if (r() < 0.04) { pulsado[b] = 0.05 + r() * 0.5; g.input({ type: 'down', button: b }); }
      }
      if (g.state === 'fin' || g.state === 'iniciales' || g.state === 'salon' || g.state === 'titulo') {
        for (const b of botones) { g.input({ type: 'up', button: b }); pulsado[b] = 0; }
        if (g.state === 'titulo') { g.input({ type: 'down', button: 'start' }); B.paso(1 / 60); g.input({ type: 'up', button: 'start' }); }
        else if (g.state === 'iniciales') { g.input({ type: 'down', button: 'start' }); B.paso(1 / 60); g.input({ type: 'up', button: 'start' }); }
      }
      B.paso(1 / 60);
    }
    for (const b of botones) g.input({ type: 'up', button: b });
  }, [SEG_AZAR, botones]);
  await foto('07-partida-azar');
  nota(`tras ${SEG_AZAR} s al azar: ${await estado()} · ${await page.evaluate(() => window.__banco.game.score)} puntos`);

  // 2) piloto automático del propio juego (si lo tiene), con la partida de verdad
  if (info.piloto && SEG_PILOTO > 0) {
    let st = await estado();
    if (st !== 'jugando') {
      for (let k = 0; k < 6 && st !== 'jugando'; k++) { await pulsar('start'); await paso(1.5); st = await estado(); }
    }
    const tramos = Math.max(1, Math.round(SEG_PILOTO / 30));
    for (let k = 0; k < tramos; k++) {
      const r = await page.evaluate(seg => {
        const B = window.__banco, g = B.game, J = g._depurar.juego, api = g._depurar.api;
        const sost = {}; let partidas = 0;
        for (let i = 0; i < seg * 60; i++) {
          if (g.state === 'jugando') {
            const q = J.piloto(1 / 60, api) || {};
            for (const b of ['left', 'right', 'up', 'down', 'a', 'b']) {
              if (q[b] && !sost[b]) { g.input({ type: 'down', button: b }); sost[b] = true; }
              else if (!q[b] && sost[b]) { g.input({ type: 'up', button: b }); sost[b] = false; }
            }
          } else {
            for (const b in sost) if (sost[b]) { g.input({ type: 'up', button: b }); sost[b] = false; }
            if (g.state === 'titulo' || g.state === 'iniciales' || g.state === 'salon' || g.state === 'fin') {
              if (g.state === 'titulo') partidas++;
              g.input({ type: 'down', button: 'start' }); B.paso(1 / 60); g.input({ type: 'up', button: 'start' });
            }
          }
          B.paso(1 / 60);
        }
        for (const b in sost) if (sost[b]) g.input({ type: 'up', button: b });
        return { estado: g.state, puntos: g.score, partidas };
      }, 30);
      await foto(`08-piloto-${k + 1}`);
      nota(`piloto tramo ${k + 1}: ${JSON.stringify(r)}`);
    }
  }

  // 3) pausa
  let st = await estado();
  for (let k = 0; k < 6 && st !== 'jugando'; k++) { await pulsar('start'); await paso(1.5); st = await estado(); }
  await pulsar('start'); await paso(0.3);
  nota('pausa: ' + await estado()); await foto('09-pausa');
  await pulsar('start'); await paso(0.3);
  nota('reanudar: ' + await estado());

  // 4) fin forzado con récord → iniciales → salón
  await page.evaluate(() => window.__banco.game._depurar.api.fin(987654));
  await paso(0.6); await foto('10-fin');
  await paso(3.2);
  nota('tras el fin: ' + await estado()); await foto('11-iniciales');
  await pulsar('up'); await pulsar('a'); await pulsar('down'); await pulsar('a'); await pulsar('a');
  await paso(0.5); await foto('12-salon');
  nota('tras iniciales: ' + await estado());
  resumen.records = await page.evaluate(() => window.__banco.game.highscores());
  resumen.eventosArcade = await page.evaluate(() => window.__banco.eventos);

  // 5) jugador se va: vuelve a atracción
  await page.evaluate(() => window.__banco.activo(false));
  await paso(7);
  nota('sin jugador: ' + await estado());

  resumen.tiempos = await page.evaluate(() => {
    const t = window.__banco.tiempos.slice().sort((a, b) => a - b);
    const m = t.reduce((a, b) => a + b, 0) / Math.max(1, t.length);
    return { fotogramas: t.length, mediaMs: +m.toFixed(3), p95Ms: +(t[Math.floor(t.length * 0.95)] || 0).toFixed(3), maxMs: +(t[t.length - 1] || 0).toFixed(3) };
  });
  resumen.averia = await page.evaluate(() => window.__banco.game.error ? String(window.__banco.game.error.stack || window.__banco.game.error) : null);
} catch (e) {
  resumen.fallo = String(e.stack || e);
} finally {
  await browser.close();
  server.close();
}
fs.writeFileSync(path.join(SALIDA, 'resumen.json'), JSON.stringify(resumen, null, 2));
console.log(JSON.stringify({ errores: resumen.errores, averia: resumen.averia || null, fallo: resumen.fallo || null, tiempos: resumen.tiempos, eventosArcade: resumen.eventosArcade, records: resumen.records, salida: SALIDA }, null, 2));
