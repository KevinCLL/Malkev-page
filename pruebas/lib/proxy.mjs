// Proxy inverso mínimo con el mismo reparto que el Caddy de web/DESPLIEGUE.md:
//   /admin, /api/v1 y /uploads → catálogo (panel del capitán, API con los comentarios e imágenes subidas)
//   todo lo demás              → web (Astro)
// Así las pruebas ven la web como en malkevnia.com: un solo origen.
// Uso: node lib/proxy.mjs <puerto> <url-web> <url-catálogo>
import http from 'node:http';

const [puerto, web, catalogo] = process.argv.slice(2);
if (!puerto || !web || !catalogo) {
  console.error('Uso: node lib/proxy.mjs <puerto> <url-web> <url-catálogo>');
  process.exit(1);
}
const alCatalogo = (ruta) => /^\/(admin|api\/v1|uploads)(\/|\?|$)/.test(ruta);

http
  .createServer((req, res) => {
    const destino = new URL(alCatalogo(req.url) ? catalogo : web);
    const salida = http.request(
      {
        hostname: destino.hostname,
        port: destino.port,
        method: req.method,
        path: req.url,
        headers: {
          ...req.headers,
          'x-forwarded-for': req.socket.remoteAddress,
          'x-forwarded-proto': 'http',
          'x-forwarded-host': req.headers.host,
        },
      },
      (r) => {
        res.writeHead(r.statusCode ?? 502, r.headers);
        r.pipe(res);
      },
    );
    salida.on('error', (e) => {
      if (res.headersSent) return res.destroy();
      res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`proxy: ${destino.origin} no responde (${e.message})`);
    });
    // El navegador que se va a mitad (cambia de página) no debe dejar la petición colgada detrás.
    res.on('close', () => salida.destroy());
    req.pipe(salida);
  })
  .listen(Number(puerto), '127.0.0.1', () => console.log(`[proxy] http://127.0.0.1:${puerto} → web ${web}, catálogo ${catalogo}`));
