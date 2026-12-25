// Sesión de pruebas con guion: ejecuta un fichero de pasos dentro de la página
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'http'; import fs from 'fs'; import path from 'path';
// una prueba que dice MAL, o que acaba con errores, sale con 1: al pasarlas todas seguidas solo se mira eso
{ const di = console.log; console.log = (...a) => { if (a.some((x, i) => typeof x === 'string' && (/\bMAL\b/.test(x) || (/errores$/.test(x) && Array.isArray(a[i + 1]) && a[i + 1].length)))) process.exitCode = 1; di(...a); }; }
export const S = '/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad';
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
export async function abrir({ pagina = 'completa.html', raiz = S + '/camarote', w = 1280, h = 720, tactil = false, quieto = false, escala = 1, espera = '!!window.listo', antes = null } = {}) {
  const srv = http.createServer((q, r) => { const f = path.join(raiz, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
  const port = srv.address().port;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: tactil, isMobile: tactil, deviceScaleFactor: escala, reducedMotion: quieto ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(), errores = [];
  p.on('console', (m) => { const t = m.text(); if (/GPU stall|GL Driver|Automatic fallback/.test(t)) return; if (m.type() === 'error' || m.type() === 'warning') errores.push(t.slice(0, 400)); console.log('[' + m.type() + ']', t.slice(0, 900)); });
  p.on('pageerror', (e) => { errores.push(e.message); console.log('[pageerror]', e.message, e.stack?.slice(0, 900)); });
  await p.route('**://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => { const u = new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', ''); r.fulfill({ path: path.join(S, 'cdn/three', u), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route('**://fonts.googleapis.com/**', (r) => r.fulfill({ path: path.join(S, 'cdn/fuentes', /family=Caveat/.test(r.request().url()) && !/Orbitron/.test(r.request().url()) ? 'caveat.css' : 'base.css'), contentType: 'text/css', headers: { 'access-control-allow-origin': '*' } }));
  await p.route('**://fonts.gstatic.com/**', (r) => { const f = path.join(S, 'cdn/fuentes', new URL(r.request().url()).pathname.slice(1).replaceAll('/', '_')); fs.existsSync(f) ? r.fulfill({ path: f, contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' } }) : r.abort(); });
  if (antes) await p.addInitScript(antes);
  await p.goto(`http://localhost:${port}/${pagina}`);
  if (espera) await p.waitForFunction(espera, null, { timeout: 240000, polling: 300 });
  return { p, b, srv, errores, ctx, foto: (n) => p.screenshot({ path: `${S}/shots/${n}.png` }), cerrar: async () => { await b.close(); srv.close(); } };
}
