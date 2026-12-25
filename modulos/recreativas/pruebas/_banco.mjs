/** Abre banco.html de una copia del módulo en Chromium sin ventana, para las pruebas que miden o comparan juegos. */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');
export const MODULO = path.resolve(AQUI, '..');
export const TRABAJO = process.env.RECREATIVAS_TRABAJO || path.join(os.tmpdir(), 'recreativas');
const FUENTES = process.env.RECREATIVAS_FUENTES || path.join(TRABAJO, 'fonts');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };

// Chrome con ventana y con la gráfica por software; `graphite` es el motor de dibujo que usa en Windows y en Mac
const VENTANA = motor => ({ headless: false, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', motor === 'graphite' ? '--enable-skia-graphite' : '--disable-skia-graphite'] });
/**
 * Devuelve { page, base, navegador, errores, cerrar() }. Sin `id`, abre una página en blanco servida desde el mismo sitio.
 * `ventana`: 'graphite' o 'ganesh', para que los lienzos los pinte de verdad la gráfica con ese motor.
 * `letras`: con false, las de Google no llegan, como detrás de un bloqueador.
 */
export async function abrir(id, { raiz = MODULO, semilla = 1234, ventana = null, letras = true } = {}) {
  const servidor = http.createServer((req, res) => {
    const f = path.join(raiz, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (req.url === '/_vacia') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>x</title>'); return; }
    if (!f.startsWith(raiz) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${servidor.address().port}`, navegador = await chromium.launch(ventana ? VENTANA(ventana) : {}), errores = [];
  const page = await navegador.newPage({ viewport: { width: 900, height: 760 }, deviceScaleFactor: 1 });
  page.on('console', m => { if (m.type() === 'error' && !/404|ERR_FAILED/.test(m.text())) errores.push(m.text()); });
  page.on('pageerror', e => errores.push(e.stack || e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, ruta => {
    const u = ruta.request().url();
    if (!letras) return ruta.abort();
    try {
      if (u.includes('googleapis')) return ruta.fulfill({ contentType: 'text/css', body: fs.readFileSync(path.join(FUENTES, 'fonts.css'), 'utf8') });
      return ruta.fulfill({ contentType: 'font/woff2', body: fs.readFileSync(path.join(FUENTES, u.replace('https://fonts.gstatic.com/', '').replace(/\//g, '_'))) });
    } catch { return ruta.abort(); }
  });
  await page.goto(id ? `${base}/banco.html?juego=${id}&manual=1&semilla=${semilla}` : base + '/_vacia');
  if (id) await page.waitForFunction(() => window.__listo === true);
  return { page, base, navegador, errores, async cerrar() { await navegador.close(); servidor.close(); } };
}

export const TODOS = ['cinturon', 'kallax', 'flipper', 'pulsar', 'carrera', 'atraque'];
/** Los argumentos que no son opciones, o los seis juegos. */
export const pedidos = args => { const l = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--')); return l.length ? l : TODOS; };
export const opcion = (args, k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
