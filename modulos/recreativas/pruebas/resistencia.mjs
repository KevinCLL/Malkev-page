#!/usr/bin/env node
/**
 * Prueba de resistencia: partidas largas y seguidas para cazar errores raros, estados que no se
 * reinician, partidas que no acaban nunca y fugas de memoria.
 *
 *   node pruebas/resistencia.mjs <id> [<id> …] [--minutos 8] [--semilla 7]
 *
 * Por cada juego, tres modos en paralelo (minutos simulados, no reales):
 *   piloto  juega el piloto automático, encadenando partidas
 *   azar    botones al azar
 *   nadie   se empieza la partida y no se toca nada
 * Informa de puntuaciones y duración de cada partida, errores y memoria al principio y al final.
 */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ids = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--'));
const MIN = Number(opt('minutos', 8)), SEMILLA = Number(opt('semilla', 7));

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const server = http.createServer((req, res) => {
  const f = path.join(RAIZ, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const PUERTO = server.address().port;
const browser = await chromium.launch({ args: ['--js-flags=--expose-gc', '--enable-precise-memory-info'] });

async function correr(id, modo) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 700 } });
  const page = await ctx.newPage();
  const errores = [];
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errores.push(m.text()); });   // las fuentes se bloquean a propósito
  page.on('pageerror', e => errores.push('[pageerror] ' + (e.stack || e.message)));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(`http://127.0.0.1:${PUERTO}/banco.html?juego=${id}&manual=1&semilla=${SEMILLA}`);
  await page.waitForFunction(() => window.__listo === true, null, { timeout: 20000 });
  const r = await page.evaluate(async ([modo, min]) => {
    const B = window.__banco, g = B.game, J = g._depurar.juego, api = g._depurar.api, dt = 1 / 40;
    const dirs = { cuatro: ['left', 'right', 'up', 'down'], horizontal: ['left', 'right'], vertical: ['up', 'down'], ninguna: [] }[g.info.mando.direcciones];
    const botones = [...dirs, ...Object.keys(g.info.mando.botones || {})];
    const memoria = () => { try { gc(); } catch {} return performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0; };
    let s = 4242; const azar = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const pulsado = {}; const partidas = []; let t0 = 0, raro = null;
    B.activo(true); B.paso(0.2, dt);
    const inicio = memoria();
    const soltar = () => { for (const b in pulsado) if (pulsado[b]) { g.input({ type: 'up', button: b }); pulsado[b] = 0; } };
    const total = Math.round(min * 60 / dt);
    for (let i = 0; i < total; i++) {
      if (g.state === 'jugando') {
        if (modo === 'piloto') {
          const q = J.piloto(dt, api) || {};
          for (const b of ['left', 'right', 'up', 'down', 'a', 'b']) {
            if (q[b] && !pulsado[b]) { g.input({ type: 'down', button: b }); pulsado[b] = 1; }
            else if (!q[b] && pulsado[b]) { g.input({ type: 'up', button: b }); pulsado[b] = 0; }
          }
        } else if (modo === 'azar') {
          for (const b of botones) {
            if (pulsado[b] > 0) { pulsado[b] -= dt; if (pulsado[b] <= 0) { pulsado[b] = 0; g.input({ type: 'up', button: b }); } }
            else if (azar() < 0.06) { pulsado[b] = 0.05 + azar() * 0.5; g.input({ type: 'down', button: b }); }
          }
        }
      } else {
        soltar();
        if (g.state === 'titulo') { t0 = i; g.input({ type: 'down', button: 'start' }); B.paso(dt, dt); g.input({ type: 'up', button: 'start' }); continue; }
        if (g.state === 'fin' && !partidas.some(p => p.i0 === t0)) partidas.push({ i0: t0, puntos: g.score, seg: Math.round((i - t0) * dt) });
        if (g.state === 'iniciales' || g.state === 'salon') { g.input({ type: 'down', button: 'start' }); B.paso(dt, dt); g.input({ type: 'up', button: 'start' }); continue; }
      }
      B.paso(dt, dt);
      if (g.error) break;
      if (!Number.isFinite(g.score)) { raro = 'puntuación no finita'; break; }
      if (i % 4000 === 3999) await new Promise(r => setTimeout(r));
    }
    soltar();
    return { modo, estado: g.state, enCurso: g.state === 'jugando' ? { puntos: g.score, seg: Math.round((total - t0) * dt) } : null, partidas: partidas.map(p => [p.puntos, p.seg]), memoriaMB: [+inicio.toFixed(1), +memoria().toFixed(1)], averia: g.error ? String(g.error.stack || g.error).slice(0, 600) : null, raro };
  }, [modo, MIN]);
  await ctx.close();
  return { id, ...r, errores: errores.slice(0, 5) };
}

let mal = 0;
for (const id of ids.length ? ids : ['ejemplo']) {
  const rs = await Promise.all(['piloto', 'azar', 'nadie'].map(m => correr(id, m).catch(e => ({ id, modo: m, fallo: String(e).slice(0, 400) }))));
  for (const r of rs) {
    if (r.fallo || r.averia || r.raro || r.errores?.length) mal++;
    console.log(JSON.stringify(r));
  }
}
await browser.close(); server.close();
process.exitCode = mal ? 1 : 0;
