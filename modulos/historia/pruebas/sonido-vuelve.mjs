#!/usr/bin/env node
// sonido-vuelve.mjs · Que el sonido vuelva cuando vuelve la página. Un iPhone lo corta al irse a otra pestaña, bloquear la pantalla o coger una llamada, y después lo deja «interrupted», o en marcha pero sin avanzar. Aquí se hace pasar un navegador cualquiera por uno así.
//   NAVEGADOR=webkit node modulos/historia/pruebas/sonido-vuelve.mjs [http://…/index.html]      con la dirección de la página construida, además entra en ella y lo prueba con el motor en marcha. Firefox en Linux necesita CON_VENTANA=1 (con xvfb-run) y algo que haga de altavoz (pulseaudio con un module-null-sink)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url)), NAV = process.env.NAVEGADOR || 'chromium', { [NAV]: motor } = createRequire(import.meta.url)('playwright'), dir = process.argv[2];
const srv = http.createServer((q, r) => { if (q.url.startsWith('/sonido.js')) { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(fs.readFileSync(path.join(AQUI, '../motor/sonido.js'))); } r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end('<!doctype html><button id="b">suena</button>'); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const b = await motor.launch(NAV === 'chromium' ? { args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : NAV === 'firefox' ? { headless: !process.env.CON_VENTANA, firefoxUserPrefs: { 'webgl.force-enabled': true, ...(process.platform === 'win32' && { 'webgl.angle.force-warp': true }) } } : {}); let mal = 0; const dice = (ok, t) => { if (ok !== true) mal++; console.log(ok === true ? '✓' : '✗', t, typeof ok === 'string' ? `(${ok})` : ''); };
/** Va dentro de la página: `corta` deja el sonido como lo deja un iPhone. `terco`: no basta con pedirlo, hay que pararlo antes. `finge`: dice que está en marcha, y no avanza. */
const falso = () => { const de = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state').get; window.espera = s => new Promise(r => setTimeout(r, s * 1000));
  window.corta = async (c, { terco = false, finge = false } = {}) => { const R = AudioContext.prototype.resume, P = AudioContext.prototype.suspend; let roto = true, parado = false; await P.call(c); Object.defineProperty(c, 'state', { configurable: true, get: () => roto ? finge ? 'running' : 'interrupted' : de.call(c) }); c.suspend = () => { parado = true; return P.call(c); }; c.resume = () => { if (terco && !parado) return Promise.resolve(); roto = false; return R.call(c); }; };
  window.avanza = async c => { const t = c.currentTime; await espera(0.4); return de.call(c) === 'running' && c.currentTime > t + 0.1; };
  /** Espera a que vuelva a avanzar. Hay máquinas que tardan un segundo en abrir otra vez el sonido: lo que se tarda se apunta. */
  window.vuelve = async (c, tope = 5) => { const t0 = performance.now(), t = c.currentTime; for (;;) { await espera(0.05); const s = (performance.now() - t0) / 1000; if (de.call(c) === 'running' && c.currentTime > t + 0.05) { (window.tardan ||= []).push(+s.toFixed(2)); return true; } if (s > tope) return `no ha vuelto en ${tope} s, y dice ${de.call(c)}`; } };
  let oculta = false; Object.defineProperty(document, 'hidden', { configurable: true, get: () => oculta }); window.esconde = si => { oculta = si; document.dispatchEvent(new Event('visibilitychange')); }; };
const p = await b.newPage(); await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.evaluate(falso);
// Safari solo deja empezar a sonar justo después de un toque: cada caso lleva el suyo
await p.evaluate(async () => { const { Sonido } = await import('/sonido.js'), AC = window.AudioContext, nuevo = propio => { const c = new AC(), S = new Sonido(propio ? { crear: () => c } : { ctx: c }); S.despierta(); return [S, c]; }, sale = window.sale = {}, casos = window.casos = []; document.getElementById('b').onclick = () => casos.shift()();
  const tope = (p, s) => Promise.race([p, espera(s).then(() => { throw new Error('se queda esperando'); })]);
  const caso = (n, propio, f) => casos.push(async () => { const [S, c] = nuevo(propio); let en = 'al arrancar'; try { await tope(c.resume(), 6); en = 'en marcha'; await espera(0.2); if (!await avanza(c)) throw new Error('no llega a sonar'); en = 'en la prueba'; sale[n] = await tope(f(S, c), 9); } catch (e) { sale[n] = `${e.message}, ${en}: ${c.state}`; } c.close().catch(() => {}); });
  caso('el navegador solo, parar y seguir', true, async (S, c) => { await c.suspend(); await espera(0.4); c.resume(); return vuelve(c); });
  caso('propio, al esconderse calla', true, async (S, c) => { S.pagina(false); await espera(0.4); return !(await avanza(c)); });
  caso('propio, al volver suena', true, async (S, c) => { S.pagina(false); await espera(0.4); S.pagina(true); return vuelve(c); });
  caso('propio, ida y vuelta en un suspiro', true, async (S, c) => { S.pagina(false); S.pagina(true); await espera(0.3); return vuelve(c); });
  caso('el de la nave no se calla desde aquí', false, async (S, c) => { S.pagina(false); await espera(0.3); return avanza(c); });
  for (const [n, propio] of [['propio', true], ['el de la nave', false]]) {
    caso(`${n}, cortado: vuelve al verse`, propio, async (S, c) => { await corta(c); S.pagina(true); return vuelve(c); });
    caso(`${n}, cortado y terco: vuelve al verse`, propio, async (S, c) => { await corta(c, { terco: true }); S.pagina(true); return vuelve(c); });
    caso(`${n}, dice que suena y está parado: vuelve al verse`, propio, async (S, c) => { await corta(c, { terco: true, finge: true }); S.pagina(true); return vuelve(c); });
    caso(`${n}, cortado: vuelve con un toque`, propio, async (S, c) => { await corta(c); S.despierta(); return vuelve(c); });
  }
  caso('lo parado a propósito sigue parado', true, async (S, c) => { await c.suspend(); S.pagina(true); await espera(1); return !(await avanza(c)); });
  caso('si ya no hace falta, no insiste', true, async (S, c) => { await corta(c, { terco: true }); S.pagina(true, () => false); await espera(1.2); return !(await avanza(c)); });
});
for (let n = await p.evaluate(() => window.casos.length), i = 1; i <= n; i++) { await p.click('#b'); await p.waitForFunction(i => Object.keys(window.sale).length === i, i, { timeout: 60000 }); } for (const [n, ok] of Object.entries(await p.evaluate(() => window.sale))) dice(ok, n); console.log('  tarda en volver, en segundos:', (await p.evaluate(() => window.tardan || [])).join(' ')); await p.close();
if (dir) {
  const q = await b.newPage({ viewport: { width: 640, height: 360 } }); q.on('pageerror', e => dice(false, `error en la página: ${e.message}`)); await q.goto(dir); await q.evaluate(falso); await q.waitForFunction(() => { const e = document.getElementById('entra'); return e && !e.disabled; }, null, { timeout: 60000 }); await q.click('#entra');
  await q.waitForFunction(() => window.H?.M.enMarcha && window.H.M.sonido.ctx?.state === 'running', null, { timeout: 120000 }); await q.waitForFunction(() => window.H.M.sitio, null, { timeout: 120000 });
  dice(await q.evaluate(async () => { const c = H.M.sonido.ctx; esconde(true); await espera(0.6); const callado = !(await avanza(c)); esconde(false); return callado && await vuelve(c); }), 'en la página: calla al esconderse y suena al volver');
  dice(await q.evaluate(async () => { const c = H.M.sonido.ctx; await corta(c, { terco: true }); esconde(false); return vuelve(c); }), 'en la página: cortado y terco, vuelve al verse');
  dice(await q.evaluate(async () => { const c = H.M.sonido.ctx; esconde(true); await espera(0.4); H.M.stop(); esconde(false); await espera(1.2); const quieto = !(await avanza(c)); H.M.start(); H.M.sonido.despierta(); return quieto && await vuelve(c); }), 'en la página: con el motor parado no se toca, y un toque lo despierta');
}
console.log(`${NAV} ${b.version()} ${process.platform} · ${mal ? `${mal} MAL` : 'todo bien'}`); await b.close(); srv.close(); process.exit(mal ? 1 : 0);
