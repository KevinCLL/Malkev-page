// El navegador de las pruebas: el Chromium de esta máquina, pintando por software; en Windows, el Chrome instalado con el Direct3D que no necesita
// tarjeta gráfica. Usa el Playwright que haya junto a este fichero o por encima; si no, el de la carpeta desde la que se lanza, y si no, el que
// viene con la máquina.
import http from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { join, normalize, extname } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const deAqui = async () => { const m = await import(pathToFileURL(createRequire(join(process.cwd(), 'x.js')).resolve('playwright')).href); return m.chromium ? m : m.default; };
export const { chromium } = await import('playwright').catch(deAqui).catch(() => import('/opt/node-tools/node_modules/playwright/index.mjs'));
export const WINDOWS = process.platform === 'win32';
// `ventana`: con ventana de verdad y el HTML pintado con la tarjeta, que es como lo hace el Chrome de quien visita. En Linux, bajo xvfb-run.
export async function abrir({ ventana = false } = {}) {
  const args = [...(WINDOWS ? ['--use-angle=d3d11-warp'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-angle-features=enableParallelCompileAndLink']), '--ignore-gpu-blocklist', ...(ventana ? ['--enable-gpu-rasterization'] : [])];
  for (const channel of WINDOWS ? ['chrome', 'msedge', undefined] : [undefined]) try { return await chromium.launch({ channel, args, headless: !ventana }); } catch (e) { if (!channel) throw e; }
}

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/';
/**
 * Sirve la suma de varias carpetas: manda la última. Con `three`, la página lo pide aquí y no a jsDelivr: interceptar las peticiones con
 * `page.route` las haría pasar todas por el proceso principal del navegador, y en una medida de la carga eso las deja paradas segundos.
 */
export function servir(carpetas, { three = '' } = {}) {
  const orden = [...carpetas].reverse(), lee = f => (statSync(f, { throwIfNoEntry: false })?.isFile() ? readFileSync(f) : null), limpio = p => normalize(p).replace(/^(\.\.[/\\])+/, '');
  const s = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname), b = null; if (p.endsWith('/')) p += 'index.html';
    if (three && p.startsWith('/npm-three/')) b = lee(join(three, limpio(p.slice(11)))); else for (const d of orden) if ((b = lee(join(d, limpio(p))))) break;
    if (!b) { r.writeHead(404); return r.end(); }
    if (three && extname(p) === '.html') b = Buffer.from(b.toString('utf8').replaceAll(CDN, '/npm-three/'));
    r.writeHead(200, { 'content-type': TIPOS[extname(p).toLowerCase()] || 'application/octet-stream', 'content-length': b.length, 'cache-control': 'no-store' }); r.end(b);
  });
  return new Promise(ok => s.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}`, cerrar: () => { s.closeAllConnections?.(); s.close(); } })));
}
