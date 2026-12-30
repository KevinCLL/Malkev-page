#!/usr/bin/env node
// sonido-vuelve.mjs · Que el sonido vuelva cuando vuelve la página. Un iPhone lo corta al irse a otra pestaña, bloquear la pantalla o coger una llamada, y después lo deja «interrupted», o en marcha pero sin avanzar. Aquí se hace pasar un navegador cualquiera por uno así.
//   NAVEGADOR=webkit node modulos/historia/pruebas/sonido-vuelve.mjs [http://…/index.html]      con la dirección de la página construida, además entra en ella y lo prueba con el motor en marcha
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url)), NAV = process.env.NAVEGADOR || 'chromium', { [NAV]: motor } = createRequire(import.meta.url)('playwright'), dir = process.argv[2];
const srv = http.createServer((q, r) => { if (q.url.startsWith('/sonido.js')) { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(fs.readFileSync(path.join(AQUI, '../motor/sonido.js'))); } r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end('<!doctype html><button id="b">suena</button>'); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const b = await motor.launch(NAV === 'chromium' ? { args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {}); let mal = 0; const dice = (ok, t) => { if (!ok) mal++; console.log(ok ? '✓' : '✗', t); };
/** Va dentro de la página: `corta` deja el sonido como lo deja un iPhone. `terco`: no basta con pedirlo, hay que pararlo antes. `finge`: dice que está en marcha, y no avanza. */
const falso = () => { const de = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state').get; window.espera = s => new Promise(r => setTimeout(r, s * 1000));
  window.corta = async (c, { terco = false, finge = false } = {}) => { const R = AudioContext.prototype.resume, P = AudioContext.prototype.suspend; let roto = true, parado = false; await P.call(c); Object.defineProperty(c, 'state', { configurable: true, get: () => roto ? finge ? 'running' : 'interrupted' : de.call(c) }); c.suspend = () => { parado = true; return P.call(c); }; c.resume = () => { if (terco && !parado) return Promise.resolve(); roto = false; return R.call(c); }; };
  window.avanza = async c => { const t = c.currentTime; await espera(0.4); return de.call(c) === 'running' && c.currentTime > t + 0.1; };
  let oculta = false; Object.defineProperty(document, 'hidden', { configurable: true, get: () => oculta }); window.esconde = si => { oculta = si; document.dispatchEvent(new Event('visibilitychange')); }; };
const p = await b.newPage(); await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.evaluate(falso);
await p.evaluate(() => { document.getElementById('b').onclick = async () => { const { Sonido } = await import('/sonido.js'), AC = window.AudioContext, nuevo = propio => { const c = new AC(), S = new Sonido(propio ? { crear: () => c } : { ctx: c }); S.despierta(); return [S, c]; }, sale = {};
  const caso = async (n, propio, f) => { const [S, c] = nuevo(propio); await c.resume(); await espera(0.2); sale[n] = await f(S, c); await c.close().catch(() => {}); };
  await caso('propio, al esconderse calla', true, async (S, c) => { S.pagina(false); await espera(0.4); return !(await avanza(c)); });
  await caso('propio, al volver suena', true, async (S, c) => { S.pagina(false); await espera(0.4); S.pagina(true); await espera(0.4); return avanza(c); });
  await caso('propio, ida y vuelta en un suspiro', true, async (S, c) => { S.pagina(false); S.pagina(true); await espera(1.4); return avanza(c); });
  await caso('el de la nave no se calla desde aquí', false, async (S, c) => { S.pagina(false); await espera(0.3); return avanza(c); });
  for (const [n, propio] of [['propio', true], ['el de la nave', false]]) {
    await caso(`${n}, cortado: vuelve al verse`, propio, async (S, c) => { await corta(c); S.pagina(true); await espera(0.3); return avanza(c); });
    await caso(`${n}, cortado y terco: vuelve al verse`, propio, async (S, c) => { await corta(c, { terco: true }); S.pagina(true); await espera(1.3); return avanza(c); });
    await caso(`${n}, dice que suena y está parado: vuelve al verse`, propio, async (S, c) => { await corta(c, { terco: true, finge: true }); S.pagina(true); await espera(1.3); return avanza(c); });
    await caso(`${n}, cortado: vuelve con un toque`, propio, async (S, c) => { await corta(c); S.despierta(); await espera(0.3); return avanza(c); });
  }
  await caso('lo parado a propósito sigue parado', true, async (S, c) => { await c.suspend(); S.pagina(true); await espera(1); return !(await avanza(c)); });
  await caso('si ya no hace falta, no insiste', true, async (S, c) => { await corta(c, { terco: true }); S.pagina(true, () => false); await espera(1.2); return !(await avanza(c)); });
  window.sale = sale; }; });
await p.click('#b'); await p.waitForFunction(() => window.sale, null, { timeout: 60000 }); for (const [n, ok] of Object.entries(await p.evaluate(() => window.sale))) dice(ok, n); await p.close();
if (dir) {
  const q = await b.newPage({ viewport: { width: 640, height: 360 } }); q.on('pageerror', e => dice(false, `error en la página: ${e.message}`)); await q.goto(dir); await q.evaluate(falso); await q.waitForFunction(() => { const e = document.getElementById('entra'); return e && !e.disabled; }, null, { timeout: 60000 }); await q.click('#entra');
  await q.waitForFunction(() => window.H?.M.enMarcha && window.H.M.sonido.ctx?.state === 'running', null, { timeout: 120000 }); await q.waitForFunction(() => window.H.M.sitio, null, { timeout: 120000 });
  dice(await q.evaluate(async () => { const c = H.M.sonido.ctx; esconde(true); await espera(0.6); const callado = !(await avanza(c)); esconde(false); await espera(0.6); return callado && await avanza(c); }), 'en la página: calla al esconderse y suena al volver');
  dice(await q.evaluate(async () => { const c = H.M.sonido.ctx; await corta(c, { terco: true }); esconde(false); await espera(1.6); return avanza(c); }), 'en la página: cortado y terco, vuelve al verse');
  dice(await q.evaluate(async () => { const c = H.M.sonido.ctx; esconde(true); await espera(0.4); H.M.stop(); esconde(false); await espera(1.2); const quieto = !(await avanza(c)); H.M.start(); H.M.sonido.despierta(); await espera(0.4); return quieto && await avanza(c); }), 'en la página: con el motor parado no se toca, y un toque lo despierta');
}
console.log(`${NAV} ${b.version()} ${process.platform} · ${mal ? `${mal} MAL` : 'todo bien'}`); await b.close(); srv.close(); process.exit(mal ? 1 : 0);
