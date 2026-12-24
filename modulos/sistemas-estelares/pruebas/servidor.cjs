// node servidor.cjs [puerto=8931] [carpeta=.]: sirve la carpeta de las pruebas. En Windows, el de Python rechaza conexiones cuando el navegador pide muchos ficheros a la vez, y la página se queda a medias
const http = require('http'), fs = require('fs'), path = require('path');
const [puerto = 8931, base = '.'] = process.argv.slice(2), raiz = path.resolve(base), T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.cjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
http.createServer((q, r) => {
  const f = path.join(raiz, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(raiz)) { r.writeHead(403).end(); return; }
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': T[path.extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(b); });
}).listen(+puerto, () => console.log(`http://localhost:${puerto}/ → ${raiz}`));
