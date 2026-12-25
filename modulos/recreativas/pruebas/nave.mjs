#!/usr/bin/env node
/**
 * Prueba del montaje dentro de la nave unificada, en Chromium sin ventana.
 *   node pruebas/nave.mjs --nave DIR [--movil] [--juego kallax] [--salida DIR] [--sin] [--dev]
 * DIR es una copia de modulos/nave-unificada/. No se modifica: este módulo se sirve por encima en
 * modulos/recreativas/ y la línea de `recreativas` de unificada/extensiones.js se activa al vuelo.
 * --sin: carga la nave sin las recreativas (para comparar errores y rendimiento).
 * --dev: usa pruebas/recreativas-dev.js (juegos de ejemplo) en lugar de recreativas.js.
 * --enlace: solo prueba el enlace directo #recreativas-<juego> (te lleva y te sienta) y jugar(id) desde lejos.
 */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const AQUI = path.dirname(fileURLToPath(import.meta.url)), MODULO = path.resolve(AQUI, '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const NAVE = path.resolve(opt('nave', '/mnt/project-files/modulos/nave-unificada'));
const MOVIL = args.includes('--movil'), SIN = args.includes('--sin'), DEV = args.includes('--dev'), ENLACE = args.includes('--enlace'), JUEGO = opt('juego', 'kallax');
const TRABAJO = process.env.RECREATIVAS_TRABAJO || path.join(os.tmpdir(), 'recreativas');
const SALIDA = path.resolve(opt('salida', path.join(TRABAJO, 'capturas', MOVIL ? 'nave-movil' : 'nave')));
const THREE_DIR = process.env.RECREATIVAS_THREE || path.join(TRABAJO, 'tools/node_modules/three');
const FUENTES = process.env.RECREATIVAS_FUENTES || path.join(TRABAJO, 'fonts');
fs.mkdirSync(SALIDA, { recursive: true });

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (u === '/') u = '/index.html';
  let f = u.startsWith('/modulos/recreativas/') ? path.join(MODULO, u.slice('/modulos/recreativas/'.length)) : path.join(NAVE, u);
  if (DEV && u === '/modulos/recreativas/recreativas.js') f = path.join(AQUI, 'recreativas-dev.js');
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  if (u === '/unificada/extensiones.js' && !SIN) {
    res.end(fs.readFileSync(f, 'utf8').replace(/^\s*\/\/ \(omitida[^)]*\) (\{ id: 'recreativas'.*)$/m, '  $1'));
    return;
  }
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext(MOVIL ? { ...devices['Pixel 7'], deviceScaleFactor: 1 } : { viewport: { width: 1100, height: 680 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errores = [], t0 = Date.now();
const reloj = () => ((Date.now() - t0) / 1000).toFixed(1) + ' s';
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errores.push(`[${m.type()}] ${m.text()}`.slice(0, 300)); });
page.on('pageerror', e => errores.push('[pageerror] ' + (e.stack || e.message).slice(0, 600)));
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
const foto = async n => { await page.screenshot({ path: path.join(SALIDA, n + '.png'), timeout: 90000 }); console.log(reloj(), 'foto', n); };
const espera = ms => page.waitForTimeout(ms);
// la nave recorta dt a 0,05 s por fotograma: con SwiftShader conviene contar fotogramas y no segundos
const fotogramas = n => page.evaluate(n => new Promise(r => { const f = () => { if (n-- <= 0) r(); else requestAnimationFrame(f); }; f(); }), n);
const info = {};
try {
  await page.goto(base + (ENLACE ? '#recreativas-' + JUEGO : '?intro=0'), { timeout: 60000 });   // sin la cinemática: con un enlace se la salta sola
  await page.waitForFunction(() => window.Malkevnia?.unificada, null, { timeout: 90000 });
  if (!SIN) await page.waitForFunction(() => window.Malkevnia?.extensiones?.recreativas, null, { timeout: 90000 });
  info.carga = reloj();
  await page.waitForFunction(() => { const b = document.getElementById('go'); return b && !b.disabled; }, null, { timeout: 90000 });
  await page.evaluate(() => document.getElementById('go').click());
  await page.waitForFunction(() => document.getElementById('start').hidden, null, { timeout: 120000 });   // si aún no estaba lista, embarca cuando acabe
  if (ENLACE) {
    const sentado = id => page.waitForFunction(id => window.Malkevnia.player.seated && window.Malkevnia.extensiones.recreativas.sala.activa?.id === id, id, { timeout: 60000 });
    const donde = () => page.evaluate(() => { const M = window.Malkevnia, p = M.player; return { x: +p.x.toFixed(2), z: +p.z.toFixed(2), sala: M.extensiones.recreativas.sala.activa?.id ?? null, seated: !!p.seated, factor: M.luces?.find(l => l.sala === 'recreativa' && l.tipo === 'techo')?.factor }; });
    info.boton = await page.evaluate(() => document.getElementById('go').textContent);
    await sentado(JUEGO); await fotogramas(26); await foto('08-enlace'); info.enlace = await donde();
    await page.keyboard.press('Escape'); await fotogramas(24); info.dePie = await donde();
    await page.evaluate(() => window.Malkevnia.teleport(60, 12, 0)); await fotogramas(3);
    await page.evaluate(() => window.Malkevnia.extensiones.recreativas.jugar('atraque'));
    await sentado('atraque'); await fotogramas(26); await foto('09-desde-lejos'); info.lejos = await donde();
    await page.keyboard.press('Escape'); await fotogramas(24); info.dePie2 = await donde();
    throw Object.assign(new Error('fin'), { fin: true });
  }
  await page.evaluate(() => { const M = window.Malkevnia; window.__ev = []; for (const k of ['use', 'arcade', 'pause', 'mode']) M.bus?.on(k, d => window.__ev.push([k, d])); M.teleport(16.5, 8, 0); });
  await fotogramas(12); await foto('01-desde-la-puerta');
  info.llamadas = await page.evaluate(() => { const r = window.Malkevnia.renderer.info; return { llamadas: r.render.calls, triangulos: r.render.triangles, texturas: r.memory.textures, geometrias: r.memory.geometries }; });
  await page.evaluate(() => { window.Malkevnia.player.yaw = 0.95; }); await fotogramas(4); await foto('02-izquierda');
  await page.evaluate(() => { window.Malkevnia.player.yaw = -0.95; }); await fotogramas(4); await foto('03-derecha');
  if (!SIN) {
    // delante de la máquina, como quien ha llegado andando
    await page.evaluate(id => { const M = window.Malkevnia, S = M.extensiones.recreativas.sala, it = S.interacciones.find(i => i.maquina === id); M.teleport(it.x, it.z, it.x < 16.5 ? Math.PI / 2 : -Math.PI / 2); M.player.pitch = -0.12; }, JUEGO);
    await fotogramas(4); await foto('04-delante');
    info.aviso = await page.evaluate(() => { const p = document.getElementById('prompt'); return p.hidden ? null : p.textContent; });
    const antes = await page.evaluate(() => { const p = window.Malkevnia.player; return { x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch }; });
    if (MOVIL) await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Usar' && b.offsetParent)?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 5, isPrimary: true, pointerType: 'touch' })));
    else await page.keyboard.press('KeyE');
    await fotogramas(3);
    if (MOVIL && !(await page.evaluate(() => window.Malkevnia.player.seated))) { info.botonUsar = 'no respondió; se entra por la API'; await page.evaluate(id => window.Malkevnia.extensiones.recreativas.jugar(id), JUEGO); }
    await fotogramas(26); await espera(200);
    info.sentado = await page.evaluate(() => { const M = window.Malkevnia, S = M.extensiones.recreativas.sala; return { seated: M.player.seated, modal: M.modal, activa: S.activa?.id, estado: S.activa?.juego.state, eye: M.player.eye }; });
    await foto('05-titulo');
    if (MOVIL) await page.locator('.rm-mando .start').first().dispatchEvent('pointerdown', { pointerId: 7, isPrimary: true, pointerType: 'touch' }).catch(e => { info.start = String(e).slice(0, 200); });
    else await page.keyboard.press('Enter');
    await fotogramas(20);
    if (!MOVIL) { await page.keyboard.down('ArrowRight'); await fotogramas(4); await page.keyboard.up('ArrowRight'); await page.keyboard.press('Space'); }
    await fotogramas(14); await foto('06-jugando');
    info.jugando = await page.evaluate(() => { const S = window.Malkevnia.extensiones.recreativas.sala; return { estado: S.activa?.juego.state, puntos: S.activa?.juego.score, error: String(S.activa?.juego.error || '') }; });
    info.ms = await page.evaluate(async () => { const g = window.Malkevnia.extensiones.recreativas.sala.activa.juego; const t = performance.now(); for (let i = 0; i < 60; i++) g.update(1 / 60); return +((performance.now() - t) / 60).toFixed(2); });
    // el botón «Sonido» de la nave manda también sobre las máquinas (se mide la salida del bus compartido)
    info.sonido = await page.evaluate(async () => {
      const M = window.Malkevnia, ctx = M.audio?.context?.(), bus = M.audio?.bus?.('efectos'), g = M.extensiones.recreativas.sala.activa.juego;
      if (!ctx || !bus) return 'sin audio';
      const an = ctx.createAnalyser(); bus.connect(an); const b = new Float32Array(an.fftSize);
      const pico = async () => { let m = 0; for (let i = 0; i < 12; i++) { g._depurar.api.sonido.tono({ f: 440, dur: 0.3, vol: 0.2 }); await new Promise(r => setTimeout(r, 40)); an.getFloatTimeDomainData(b); for (const v of b) m = Math.max(m, Math.abs(v)); } return +m.toFixed(4); };
      const boton = document.getElementById('sound'), antes = boton.textContent, conSonido = await pico();
      boton.click(); await new Promise(r => setTimeout(r, 900)); const sinSonido = await pico();
      boton.click(); await new Promise(r => setTimeout(r, 500));
      return { boton: antes, estado: ctx.state, conSonido, sinSonido, despues: boton.textContent, vuelve: await pico() };
    });
    // teclas raras: no deben levantarte ni llegar a la nave
    if (!MOVIL) { await page.keyboard.press('KeyM'); await page.keyboard.press('Tab'); await page.keyboard.press('KeyW'); await fotogramas(2); info.sigueSentado = await page.evaluate(() => window.Malkevnia.player.seated); }
    if (MOVIL) await page.locator('.rm-mando .salir').first().dispatchEvent('pointerdown', { pointerId: 8, isPrimary: true, pointerType: 'touch' }).catch(e => { info.salirTactil = String(e).slice(0, 200); });
    else { await page.keyboard.press('Escape'); await page.keyboard.press('KeyW'); }
    await fotogramas(24);
    const despues = await page.evaluate(() => { const M = window.Malkevnia, p = M.player; return { x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch, seated: p.seated, eye: p.eye ?? null, modal: M.modal, pausa: !document.getElementById('pause').hidden, ayuda: document.getElementById('help')?.style.visibility }; });
    info.vuelta = { ...despues, desvio: +Math.hypot(despues.x - antes.x, despues.z - antes.z).toFixed(3) };
    await foto('07-de-pie');
    info.eventos = await page.evaluate(() => window.__ev);
  }
  info.fps = await page.evaluate(async () => { const t = performance.now(); let n = 0; await new Promise(r => { const f = () => { n++; if (performance.now() - t < 3000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); }); return +(n / ((performance.now() - t) / 1000)).toFixed(1); });
} catch (e) { if (!e.fin) info.fallo = String(e.stack || e).slice(0, 900); if (!e.fin) await foto('99-fallo').catch(() => {}); }
await browser.close(); server.close();
console.log(JSON.stringify({ info, errores: [...new Set(errores)].slice(0, 25), salida: SALIDA, total: reloj() }, null, 2));
