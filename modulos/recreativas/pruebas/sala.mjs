#!/usr/bin/env node
/**
 * Prueba de la sala 3D (index.html) en Chromium sin ventana.
 *   node pruebas/sala.mjs [--dev] [--movil] [--salida DIR] [--raiz DIR]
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
const DEV = args.includes('--dev'), MOVIL = args.includes('--movil');
const SALIDA = path.resolve(opt('salida', path.join(SCRATCH, 'capturas', MOVIL ? 'sala-movil' : 'sala')));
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
const ctx = await browser.newContext(MOVIL ? { ...devices['Pixel 7'] } : { viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errores = [];
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errores.push(`[${m.type()}] ${m.text()}`); });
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
try {
  await page.goto(base + (opt('pagina', 'index.html')));
  await page.waitForFunction(() => window.__sala && !document.getElementById('entrar').disabled, null, { timeout: 30000 });
  await espera(800); await foto('01-entrada');
  await page.click('#entrar');
  await espera(1500); await foto('02-sala-desde-puerta');
  // girarse a la izquierda y a la derecha
  await page.evaluate(() => { const j = window.__sala.jugador; j.yaw = 0.9; });
  await espera(900); await foto('03-izquierda');
  await page.evaluate(() => { const j = window.__sala.jugador; j.yaw = -0.9; });
  await espera(900); await foto('04-derecha');
  // acercarse a la primera máquina de la izquierda
  await page.evaluate(() => { const S = window.__sala, it = S.sala.interacciones[0]; Object.assign(S.jugador, { x: it.x + 0.2, z: it.z + 0.1, yaw: Math.PI / 2 - 0.1, pitch: -0.15 }); });
  await espera(900); await foto('05-cerca');
  info.prompt = await page.evaluate(() => !document.getElementById('prompt').hidden && document.getElementById('prompt').textContent);
  // jugar
  if (MOVIL) await page.tap('#c', { position: { x: 200, y: 400 } }).catch(() => {});
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__sala.modo === 'jugando', null, { timeout: 20000 });
  await espera(300); await foto('06-jugando-titulo');
  info.modo1 = await page.evaluate(() => window.__sala.modo);
  await page.keyboard.press('Enter'); await espera(300);
  await page.keyboard.down('ArrowUp'); await page.keyboard.down('Space'); await espera(700); await foto('07-jugando'); await page.keyboard.up('ArrowUp'); await page.keyboard.up('Space');
  info.estadoJuego = await page.evaluate(() => window.__sala.sala.activa?.juego.state);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__sala.modo === 'andar', null, { timeout: 20000 });
  await espera(300); await foto('08-tras-salir');
  info.modo2 = await page.evaluate(() => window.__sala.modo);
  // máquina vertical (la tercera)
  await page.evaluate(() => window.__sala.jugar('flipper'));
  await page.waitForFunction(() => window.__sala.modo === 'jugando', null, { timeout: 20000 });
  await espera(300); await foto('09-flipper');
  await page.evaluate(() => window.__sala.salir());
  await page.waitForFunction(() => window.__sala.modo === 'andar', null, { timeout: 20000 });
  // vista general desde el fondo
  await page.evaluate(() => { Object.assign(window.__sala.jugador, { x: 0, z: -1.2, yaw: Math.PI, pitch: -0.05 }); });
  await espera(900); await foto('10-hacia-la-puerta');
  await page.evaluate(() => { Object.assign(window.__sala.jugador, { x: 0.5, z: 0.6, yaw: 0, pitch: 0.05 }); });
  await espera(900); await foto('11-ventanal');
  info.rendimiento = await page.evaluate(async () => { const t0 = performance.now(); let n = 0; await new Promise(r => { const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); }); return { fps: +(n / ((performance.now() - t0) / 1000)).toFixed(1) }; });
} catch (e) { info.fallo = String(e.stack || e); }
await browser.close(); server.close();
console.log(JSON.stringify({ info, errores: errores.slice(0, 30), salida: SALIDA }, null, 2));
