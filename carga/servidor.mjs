// Sirve la nave construida, con unos ficheros cambiados por encima: así se compara el antes y el después sin construir otra.
//
//   node carga/servidor.mjs <carpeta de la nave> <puerto> [--encima <carpeta>]… [--gzip] [--three <carpeta>]
//
// Con varias carpetas por encima manda la última: «a» y luego «b» es la nave, con lo de «a» encima y lo de «b» encima de todo.
// Contesta como la web (web/src/pages/modulos): ETag, 304 y «no-cache». `--gzip` comprime los ficheros de texto.
// `--three` da three desde una carpeta (la que en la web se llama three@0.160.0), para probar sin salir a la red. Así, y no con las rutas de
// Playwright: con una sola ruta puesta, Chrome apaga su caché, y la segunda visita vuelve a bajarlo y a compilarlo todo.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };

const CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/', CASA = '/terceros/three/';

export function servir(nave, puerto, { encima = [], gzip = false, three = null } = {}) {
  const capas = [nave, ...encima].reverse().map((d) => path.resolve(d)), memo = new Map();
  const buscar = (ruta) => {
    for (const d of capas) {
      const f = path.join(d, ruta);
      if (f.startsWith(d) && fs.statSync(f, { throwIfNoEntry: false })?.isFile()) return f;
    }
    return null;
  };
  const servidor = http.createServer((q, r) => {
    let ruta = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (ruta.endsWith('/')) ruta += 'index.html';
    const f = three && ruta.startsWith(CASA) ? path.join(three, ruta.slice(CASA.length)) : buscar(ruta);
    if (!f || !fs.existsSync(f)) return r.writeHead(404).end();
    const st = fs.statSync(f), x = path.extname(f), etag = `W/"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
    const h = { 'Content-Type': TIPOS[x] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: etag };
    if (q.headers['if-none-match'] === etag) return r.writeHead(304, h).end();
    let b = fs.readFileSync(f);
    if (three && x === '.html') b = Buffer.from(b.toString('utf8').replaceAll(CDN, CASA));
    if (gzip && /\.(js|mjs|css|json|html|svg)$/.test(x) && /gzip/.test(q.headers['accept-encoding'] || '')) {
      const k = f + etag;
      if (!memo.has(k)) memo.set(k, zlib.gzipSync(b, { level: 6 }));
      b = memo.get(k);
      h['Content-Encoding'] = 'gzip';
    }
    r.writeHead(200, { ...h, 'Content-Length': b.length }).end(b);
  });
  return new Promise((ok) => servidor.listen(puerto, '127.0.0.1', () => ok(servidor)));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [nave, puerto, ...resto] = process.argv.slice(2), encima = resto.flatMap((a, i) => (a === '--encima' ? [resto[i + 1]] : []));
  await servir(nave, Number(puerto), { encima, gzip: resto.includes('--gzip'), three: resto.includes('--three') ? resto[resto.indexOf('--three') + 1] : null });
  console.log('sirviendo', nave, 'en el puerto', puerto, encima.length ? `con ${encima.join(', ')} por encima` : '');
}
