// Abre la build unificada con los fotogramas bajo control (como humo/visita.cjs) y mi camarote dentro
import { createRequire } from 'module'; const { chromium, devices } = createRequire(import.meta.url)('playwright');
import http from 'http'; import fs from 'fs'; import path from 'path';
// una prueba que dice MAL, o que acaba con errores, sale con 1: al pasarlas todas seguidas solo se mira eso
{ const di = console.log; console.log = (...a) => { if (a.some((x, i) => typeof x === 'string' && (/\bMAL\b/.test(x) || (/errores$/.test(x) && Array.isArray(a[i + 1]) && a[i + 1].length)))) process.exitCode = 1; di(...a); }; }
export const S = '/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad';
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png' };
export async function abrirNave({ raiz = S + '/unif', pagina = 'index.html', w = 1280, h = 720, preset = 'alto', movil = false, extra = null, solo = null, raton = false } = {}) {
  const srv = http.createServer((q, r) => { const f = path.join(raiz, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { if (solo && f.endsWith('unificada/extensiones.js')) d = Buffer.from(String(d).split('\n').filter((l) => !/id: '/.test(l) || solo.some((k) => l.includes(`id: '${k}'`))).join('\n')); r.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
  const port = srv.address().port, t0 = Date.now(), seg = () => ((Date.now() - t0) / 1000).toFixed(1) + ' s';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext(movil ? { ...devices['Pixel 7'], deviceScaleFactor: 1, locale: 'es-ES' } : { viewport: { width: w, height: h }, deviceScaleFactor: 1, locale: 'es-ES' });
  const p = await ctx.newPage(), avisos = new Map(), apunta = (t) => avisos.set(t, (avisos.get(t) || 0) + 1);
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver Message|GPU stall|Automatic fallback/.test(m.text())) apunta(m.type() + ': ' + m.text().slice(0, 500)); });
  p.on('pageerror', (e) => apunta('excepción: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).join(' ')));
  p.on('response', (r) => { if (r.status() >= 400) apunta('http ' + r.status() + ' ' + r.url()); });
  await p.route('**://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => { const u = new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', ''); r.fulfill({ path: path.join(S, 'cdn/three', u), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route('**://fonts.googleapis.com/**', (r) => r.fulfill({ path: path.join(S, 'cdn/fuentes', /family=Caveat/.test(r.request().url()) && !/Orbitron/.test(r.request().url()) ? 'caveat.css' : 'base.css'), contentType: 'text/css', headers: { 'access-control-allow-origin': '*' } }));
  await p.route('**://fonts.gstatic.com/**', (r) => { const f = path.join(S, 'cdn/fuentes', new URL(r.request().url()).pathname.slice(1).replaceAll('/', '_')); fs.existsSync(f) ? r.fulfill({ path: f, contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' } }) : r.abort(); });
  await p.addInitScript((pr) => {
    try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: pr, dinamica: false })); } catch {}
    const cola = new Map(); let id = 0; const cancela = window.cancelAnimationFrame.bind(window); let reloj = 1000;
    const pn = performance.now.bind(performance); let extra = 0, ult = 0; performance.now = () => pn() + extra;      // cada paso adelanta el reloj al menos 33 ms, aunque no se pinte
    window.requestAnimationFrame = (f) => { cola.set(++id, f); return -id; }; window.cancelAnimationFrame = (i) => { if (i < 0) cola.delete(-i); else cancela(i); };
    window.__pasos = async (n) => { for (let k = 0; k < n; k++) { const l = [...cola.values()]; cola.clear(); { const v = pn() + extra; if (v - ult < 33) extra += 33 - (v - ult); ult = pn() + extra; } for (const f of l) try { f(performance.now()); } catch (e) { console.error('fotograma: ' + (e?.stack || e)); } await new Promise((r) => setTimeout(r, 0)); } };
    window.__ev = []; const od = window.dispatchEvent.bind(window);
    window.dispatchEvent = (e) => { if (e.type?.startsWith('malkevnia:')) { let d = null; try { d = JSON.parse(JSON.stringify(e.detail)); } catch { d = '·'; } if (e.type !== 'malkevnia:ready') window.__ev.push([e.type.slice(10), d]); } return od(e); };
  }, preset);
  // con el ratón capturado, Chromium sin ventana inventa miles de movimientos por segundo y todo va hasta cinco veces más lento
  if (!raton) await p.addInitScript(() => { Element.prototype.requestPointerLock = function () { return Promise.resolve(); }; });
  if (extra) await p.addInitScript(extra);
  await p.goto(`http://localhost:${port}/${pagina}`, { waitUntil: 'load', timeout: 90000 });
  // a oscuras: todo avanza pero no se pinta (con el pintor por software cada fotograma cuesta medio segundo)
  const pasos = (n, pinta = true) => p.evaluate(([k, si]) => { const r = window.Malkevnia?.renderer; if (r && !r.__orig) { r.__orig = r.render; r.render = function (...a) { return window.__mudo ? undefined : r.__orig.apply(this, a); }; } window.__mudo = !si; return window.__pasos(k).finally(() => { window.__mudo = false; }); }, [n, pinta]);
  for (let i = 0; i < 400; i++) { if (await p.evaluate(() => window.__ev.some((e) => e[0] === 'loaded'))) break; await pasos(1); await p.waitForTimeout(150); }
  console.log(seg(), 'cargada', JSON.stringify(await p.evaluate(() => ({ fallos: window.Malkevnia?.failed, estado: document.getElementById('loadStatus')?.textContent, ext: Object.keys(window.Malkevnia?.extensiones || {}) }))));
  return { p, b, srv, avisos, ctx, pasos, seg, ev: (f, ...a) => p.evaluate(f, ...a), foto: async (n) => { await p.screenshot({ path: `${S}/shots/${n}.png`, timeout: 90000 }); console.log(seg(), 'foto', n); }, embarcar: async () => { await p.click('#go'); await pasos(2); await p.evaluate(() => { const f = document.getElementById('fade'); if (f) f.style.transition = 'none'; }); }, ir: async (x, z, yaw, pitch = 0, n = 4) => { await p.evaluate(([x, z, y, q]) => { const M = window.Malkevnia; M.teleport(x, z, y); M.player.pitch = q; }, [x, z, yaw, pitch]); await pasos(n); }, fin: async () => { console.log(`AVISOS (${avisos.size}):`); for (const [t, n] of avisos) console.log(`  ×${n} ${t}`); await b.close(); srv.close(); console.log(seg(), 'fin'); } };
}
