#!/usr/bin/env node
/**
 * Prueba de la sala 3D (index.html) en Chromium sin ventana.
 *   node pruebas/sala.mjs [--dev] [--movil] [--solo paseo,jugar,extras] [--salida DIR] [--raiz DIR]
 * --movil [--apaisado]: emula un teléfono, en vertical o en horizontal.
 * --solo: qué partes se prueban (se pueden lanzar a la vez en procesos distintos). También `directo`:
 *   sentarse en una máquina desde la portada, pausa al perder el foco y volver a andar.
 * --dev: usa pruebas/recreativas-dev.js (juegos de ejemplo) en lugar de recreativas.js.
 * Las capturas van a $RECREATIVAS_TRABAJO/capturas (por defecto, <tmp>/recreativas).
 * Three.js se sirve desde $RECREATIVAS_THREE (por defecto $RECREATIVAS_TRABAJO/tools/node_modules/three)
 * y las fuentes desde $RECREATIVAS_FUENTES (por defecto $RECREATIVAS_TRABAJO/fonts).
 */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const RAIZ = path.resolve(opt('raiz', path.resolve(AQUI, '..')));
const SCRATCH = process.env.RECREATIVAS_TRABAJO || path.join(os.tmpdir(), 'recreativas');
const DEV = args.includes('--dev'), MOVIL = args.includes('--movil'), PARTES = opt('solo', 'paseo,jugar,extras').split(',');
const SALIDA = path.resolve(opt('salida', path.join(SCRATCH, 'capturas', MOVIL ? (args.includes('--apaisado') ? 'sala-apaisado' : 'sala-movil') : 'sala')));
const THREE_DIR = process.env.RECREATIVAS_THREE || path.join(SCRATCH, 'tools/node_modules/three');
const FUENTES = process.env.RECREATIVAS_FUENTES || path.join(SCRATCH, 'fonts');
const VECINOS = '/mnt/project-files/modulos';
fs.mkdirSync(SALIDA, { recursive: true });

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (u === '/') u = '/index.html';
  let f = path.join(RAIZ, u);
  if (DEV && u === '/recreativas.js') f = path.join(AQUI, 'recreativas-dev.js');
  // módulos vecinos (../controles-moviles, ../audio-nave) cuando la raíz es la carpeta del módulo
  if (!fs.existsSync(f) && /^\/(controles-moviles|audio-nave)\//.test(u)) f = path.join(VECINOS, u);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext(MOVIL ? { ...devices[args.includes('--apaisado') ? 'Pixel 7 landscape' : 'Pixel 7'] } : { viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errores = [];
page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall/.test(m.text())) errores.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', e => errores.push('[pageerror] ' + (e.stack || e.message)));
await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\//, route => {
  const p = route.request().url().split('three@0.160.0/')[1];
  try { return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(THREE_DIR, p)) }); } catch { return route.fulfill({ status: 404, body: '' }); }
});
await page.route(/fonts\.(googleapis|gstatic)\.com/, route => {
  const u = route.request().url();
  try {
    if (u.includes('googleapis')) return route.fulfill({ status: 200, contentType: 'text/css', body: fs.readFileSync(path.join(FUENTES, 'fonts.css'), 'utf8') });
    return route.fulfill({ status: 200, contentType: 'font/woff2', body: fs.readFileSync(path.join(FUENTES, u.replace('https://fonts.gstatic.com/', '').replace(/\//g, '_'))) });
  } catch { return route.fulfill({ status: 404, body: '' }); }
});
const foto = async n => { await page.screenshot({ path: path.join(SALIDA, n + '.png') }); console.log('foto', n); };
const espera = ms => page.waitForTimeout(ms);
const info = {};
const toca = parte => PARTES.includes(parte);
const poner = p => page.evaluate(p => Object.assign(window.__sala.jugador, p), p);
const modo = m => page.waitForFunction(m => window.__sala.modo === m, m, { timeout: 20000 });
try {
  await page.goto(base + (opt('pagina', 'index.html')));
  await page.waitForFunction(() => window.__sala && !document.getElementById('entrar').disabled, null, { timeout: 30000 });
  await espera(600);
  if (toca('paseo')) await foto('01-entrada');
  if (toca('directo')) {
    // desde la portada, sentarse en la quinta máquina; perder el foco pausa; al levantarse se puede andar
    await page.click('#lista li:nth-child(5) button');
    await modo('jugando');
    if (MOVIL) await page.tap('.rm-mando .start'); else await page.keyboard.press('Enter');
    await espera(500);
    const estado = () => page.evaluate(() => window.__sala.sala.activa?.juego.state);
    info.directo = { maquina: await page.evaluate(() => window.__sala.sala.activa.id), jugando: await estado() };
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    info.directo.sinFoco = await estado();
    // tocar la pantalla sigue la partida, y jugando no hace nada
    const { width, height } = page.viewportSize(), toque = async () => { await (MOVIL ? page.touchscreen.tap(width / 2, height * 0.3) : page.mouse.click(width / 2, height * 0.4)); await espera(400); return estado(); };
    info.directo.toques = [await toque(), await toque()];
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await espera(300); await foto('17-directo');
    if (MOVIL) await page.tap('.rm-mando .salir'); else await page.keyboard.press('Escape');
    await modo('andar');
    const pos = () => page.evaluate(() => [window.__sala.jugador.x, window.__sala.jugador.z]);
    const p0 = await pos();
    if (!MOVIL) { await page.keyboard.down('KeyS'); await espera(700); await page.keyboard.up('KeyS'); const p1 = await pos(); info.directo.anda = +Math.hypot(p1[0] - p0[0], p1[1] - p0[1]).toFixed(2); }
    await espera(200); await foto('18-directo-de-pie');
  } else await page.click('#entrar');
  await espera(900);
  if (toca('paseo')) {
    await espera(500); await foto('02-sala-desde-puerta');
    info.dibujo = await page.evaluate(() => { const r = window.__sala.renderer.info; return { llamadas: r.render.calls, triangulos: r.render.triangles, texturas: r.memory.textures, geometrias: r.memory.geometries, programas: r.programs.length }; });
    await poner({ yaw: 0.9 }); await espera(700); await foto('03-izquierda');
    await poner({ yaw: -0.9 }); await espera(700); await foto('04-derecha');
    await poner({ x: 0, z: -1.2, yaw: Math.PI, pitch: -0.05 }); await espera(700); await foto('10-hacia-la-puerta');
    await poner({ x: 0.5, z: 0.6, yaw: 0, pitch: 0.05 }); await espera(700); await foto('11-ventanal');
    info.rendimiento = await page.evaluate(async () => { const t0 = performance.now(); let n = 0; await new Promise(r => { const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); }); return { fps: +(n / ((performance.now() - t0) / 1000)).toFixed(1) }; });
  }
  if (toca('jugar')) {
    // acercarse a la primera máquina de la izquierda y jugar
    await page.evaluate(() => { const S = window.__sala, it = S.sala.interacciones[0]; Object.assign(S.jugador, { x: it.x + 0.2, z: it.z + 0.1, yaw: Math.PI / 2 - 0.1, pitch: -0.15 }); });
    await espera(700); await foto('05-cerca');
    info.prompt = await page.evaluate(() => !document.getElementById('prompt').hidden && document.getElementById('prompt').textContent);
    if (MOVIL) await page.tap('.cm-btn'); else await page.keyboard.press('KeyE');
    await modo('jugando');
    await espera(300); await foto('06-jugando-titulo');
    if (MOVIL) await page.tap('.rm-mando .start'); else await page.keyboard.press('Enter');
    await espera(300);
    await page.keyboard.down('ArrowUp'); await page.keyboard.down('Space'); await espera(900); await foto('07-jugando'); await page.keyboard.up('ArrowUp'); await page.keyboard.up('Space');
    info.estadoJuego = await page.evaluate(() => window.__sala.sala.activa?.juego.state);
    if (MOVIL) await page.tap('.rm-mando .salir'); else await page.keyboard.press('Escape');
    await modo('andar');
    await espera(300); await foto('08-tras-salir');
    // las otras cinco, a mitad de partida
    for (const id of await page.evaluate(() => window.__sala.sala.maquinas.map(m => m.id).slice(1))) {
      await page.evaluate(id => window.__sala.jugar(id), id);
      await modo('jugando');
      await page.evaluate(id => { const m = window.__sala.sala.maquinas.find(m => m.id === id), g = m.juego, P = g._depurar?.juego?.piloto; g.input({ type: 'down', button: 'start' }); g.input({ type: 'up', button: 'start' }); const S = {}; for (let i = 0; i < 60 * 14; i++) { const q = P && g.state === 'jugando' ? P.call(g._depurar.juego, 1 / 60, g._depurar.api) || {} : {}; for (const b of ['left', 'right', 'up', 'down', 'a', 'b']) if (!!q[b] !== !!S[b]) { S[b] = !!q[b]; g.input({ type: S[b] ? 'down' : 'up', button: b }); } g.update(1 / 60); } }, id);
      await espera(250); await foto('09-' + id);
      await page.evaluate(() => window.__sala.salir());
      await modo('andar');
    }
  }
  if (toca('extras')) {
    // refrescos y pinza: se fuerza primero un fallo y después un premio
    info.avisos = [];
    const aviso = () => page.evaluate(() => document.getElementById('aviso').textContent);
    const usar = async id => { await page.evaluate(id => { const S = window.__sala, e = S.sala.extras.find(q => q.id === id); Object.assign(S.jugador, { x: e.x, z: e.z, yaw: e.x < 0 ? Math.PI / 2 : -Math.PI / 2, pitch: -0.12 }); }, id); await espera(500); info['prompt_' + id] = await page.evaluate(() => document.getElementById('prompt').textContent); if (MOVIL) await page.evaluate(id => window.__sala.sala.extras.find(q => q.id === id).run(), id); else await page.keyboard.press('KeyE'); };
    // SwiftShader va a pocos fotogramas por segundo: se adelanta la simulación a mano
    const adelantar = seg => page.evaluate(seg => { const S = window.__sala; for (let t = 0; t < seg; t += 1 / 30) S.sala.actualizar(1 / 30, S.camera); }, seg);
    await usar('refrescos'); await adelantar(1); await espera(250); await foto('12-refrescos'); info.avisos.push(await aviso());
    await page.evaluate(() => { window.__azar = Math.random; Math.random = () => 0.6; });
    await usar('pinza'); await adelantar(2.75); await espera(150); await foto('13-pinza-agarra'); await adelantar(1.2); await espera(100); await foto('14-pinza-sube'); await adelantar(2.2); await espera(300); info.avisos.push(await aviso());
    await page.evaluate(() => { Math.random = () => 0.1; });
    for (let i = 0; i < 3; i++) { await page.evaluate(() => window.__sala.sala.extras.find(q => q.id === 'pinza').run()); await adelantar(9); }
    await espera(300); info.avisos.push(await aviso()); await foto('15-pinza-premio');
    await page.evaluate(() => { Math.random = window.__azar; });
    info.peluches = await page.evaluate(() => window.__sala.sala.peluches);
    await poner({ x: 0, z: 0.1, yaw: 0, pitch: -0.35 }); await espera(500); await foto('16-sofa');
  }
} catch (e) { info.fallo = String(e.stack || e); }
await browser.close(); server.close();
console.log(JSON.stringify({ info, errores: errores.slice(0, 30), salida: SALIDA }, null, 2));
