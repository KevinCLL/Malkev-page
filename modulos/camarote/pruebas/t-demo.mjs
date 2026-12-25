// La demo suelta, con los fotogramas bajo control: node t-demo.mjs <pc|movil> <prefijo> [calidad] [guion]
import { createRequire } from 'module'; const { chromium, devices } = createRequire(import.meta.url)('playwright');
import http from 'http'; import fs from 'fs'; import path from 'path';
const S = '/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad', [, , disp = 'pc', pre = 'dm', calidad = '', guion = 'todo', w = '1280', h = '720'] = process.argv, movil = disp === 'movil';
const tipos = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(S, 'demo-pub', u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
const t0 = Date.now(), seg = () => ((Date.now() - t0) / 1000).toFixed(1) + ' s';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext(movil ? { ...devices['Pixel 7'], deviceScaleFactor: 1, locale: 'es-ES' } : { viewport: { width: +w, height: +h }, deviceScaleFactor: 1, locale: 'es-ES' });
const p = await ctx.newPage(), avisos = new Map(), apunta = (t) => avisos.set(t, (avisos.get(t) || 0) + 1);
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver Message|GPU stall|Automatic fallback|KHR_parallel/.test(m.text())) apunta(m.type() + ': ' + m.text().slice(0, 500)); });
p.on('pageerror', (e) => apunta('excepción: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).join(' ')));
p.on('response', (r) => { if (r.status() >= 400) apunta('http ' + r.status() + ' ' + r.url()); });
await p.route('**://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => { const u = new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', ''); r.fulfill({ path: path.join(S, 'cdn/three', u), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
await p.route('**://fonts.googleapis.com/**', (r) => r.fulfill({ path: path.join(S, 'cdn/fuentes', /family=Caveat/.test(r.request().url()) && !/Orbitron/.test(r.request().url()) ? 'caveat.css' : 'base.css'), contentType: 'text/css', headers: { 'access-control-allow-origin': '*' } }));
await p.route('**://fonts.gstatic.com/**', (r) => { const f = path.join(S, 'cdn/fuentes', new URL(r.request().url()).pathname.slice(1).replaceAll('/', '_')); fs.existsSync(f) ? r.fulfill({ path: f, contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' } }) : r.abort(); });
// El ratón capturado, de mentira: con el de verdad, Chromium sin ventana inventa miles de movimientos por segundo y se come la memoria en dos minutos
await p.addInitScript(() => {
  let quien = null; const avisa = () => setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 0);
  Object.defineProperty(document, 'pointerLockElement', { get: () => quien, configurable: true });
  Element.prototype.requestPointerLock = function () { if (quien !== this) { quien = this; avisa(); } return Promise.resolve(); }; document.exitPointerLock = () => { if (quien) { quien = null; avisa(); } };
});
await p.addInitScript((cal) => {
  if (cal) try { localStorage.setItem('camarote.calidad', cal); } catch {}
  const cola = new Map(); let id = 0; const pn = performance.now.bind(performance); let extra = 0, ult = 0; performance.now = () => pn() + extra;
  window.requestAnimationFrame = (f) => { cola.set(++id, f); return id; }; window.cancelAnimationFrame = (i) => cola.delete(i);
  window.__pasos = async (n) => { for (let k = 0; k < n; k++) { const l = [...cola.values()]; cola.clear(); { const v = pn() + extra; if (v - ult < 33) extra += 33 - (v - ult); ult = pn() + extra; } for (const f of l) try { f(performance.now()); } catch (e) { console.error('fotograma: ' + (e?.stack || e)); } await new Promise((r) => setTimeout(r, 0)); } };
}, calidad);
await p.goto(`http://localhost:${srv.address().port}/`, { waitUntil: 'load', timeout: 90000 });
const pasos = (n, pinta = true) => p.evaluate(([k, si]) => { const r = window.demo?.renderer; if (r && !r.__orig) { r.__orig = r.render; r.render = function (...a) { return window.__mudo ? undefined : r.__orig.apply(this, a); }; } window.__mudo = !si; return window.__pasos(k).finally(() => { window.__mudo = false; }); }, [n, pinta]);
const foto = async (n) => { await p.screenshot({ path: `${S}/shots/${pre}-${n}.png`, timeout: 90000 }); console.log(seg(), 'foto', n); }, ev = (f, ...a) => p.evaluate(f, ...a);
const estado = () => ev(() => { const { cam: C, jugador: j } = window.demo; return { modo: C.modo, ocupado: C.ocupado, etiqueta: C.etiqueta, objetivo: C.objetivo, x: +j.x.toFixed(2), z: +j.z.toFixed(2), yaw: +j.yaw.toFixed(2), eye: j.eye, lock: !!document.pointerLockElement, pausa: !document.getElementById('pausa').hidden, boton: document.getElementById('usar').hidden ? null : document.getElementById('usar').innerText, prop: document.documentElement.scrollWidth - innerWidth }; });
for (let i = 0; i < 400; i++) { if (await ev(() => !document.getElementById('entrar').disabled)) break; await pasos(1); await p.waitForTimeout(100); }
console.log(seg(), 'cargada', await ev(() => document.getElementById('entrar').innerText), JSON.stringify(await estado()));
await p.waitForTimeout(1400); await pasos(3); await foto('inicio');
if (guion !== 'inicio') {
  if (movil) await p.tap('#entrar'); else await p.click('#entrar');
  await p.waitForTimeout(700); await pasos(3); await p.waitForTimeout(800); await pasos(2); await foto('dentro'); console.log(seg(), 'dentro', JSON.stringify(await estado()));
  if (guion === 'todo') {
    if (!movil) {
      await p.keyboard.down('w'); await pasos(25, false); await p.keyboard.up('w'); console.log('tras andar 25 pasos', JSON.stringify(await estado()));
      await p.keyboard.down('w'); await pasos(90, false); await p.keyboard.up('w'); console.log('hasta chocar', JSON.stringify(await estado()));
      await p.mouse.move(700, 300); await pasos(1, false); await p.mouse.move(800, 300); await pasos(2, false); console.log('girar con ratón', JSON.stringify(await estado()));
    } else {
      const c = await ctx.newCDPSession(p), pt = (type, l) => c.send('Input.dispatchTouchEvent', { type, touchPoints: l });
      await pt('touchStart', [{ x: 90, y: 640, id: 1 }]); await pt('touchMove', [{ x: 90, y: 585, id: 1 }]); await pasos(30, false); console.log('palanca', JSON.stringify(await estado())); await pasos(1); await foto('palanca');
      await pt('touchStart', [{ x: 90, y: 585, id: 1 }, { x: 320, y: 420, id: 2 }]); await pt('touchMove', [{ x: 90, y: 585, id: 1 }, { x: 260, y: 420, id: 2 }]); await pt('touchEnd', []); await pasos(3, false); console.log('girar con el dedo', JSON.stringify(await estado()));
    }
    // a la litera
    await ev(() => { const { jugador: j, cam } = window.demo; const o = cam.objetivos.find((q) => q.id === 'litera' || q.id === 'cama') || null; j.x = -0.4; j.z = -1.05; j.yaw = 0.35; j.pitch = -0.45; return o; }); await pasos(4); await foto('litera'); console.log(seg(), 'litera', JSON.stringify(await estado()));
    if (movil) await p.tap('#usar'); else await p.keyboard.press('e');
    let n = 0; for (; n < 700; n += 10) { await pasos(10, false); if (await ev(() => window.demo.cam.durmiendo)) break; } console.log(seg(), 'durmiendo tras', n, JSON.stringify(await estado()));
    await pasos(110, false); await pasos(2); await foto('sueno'); await p.keyboard.press('Escape'); await pasos(5, false); console.log('esc', JSON.stringify(await estado()));
    for (n = 0; n < 900; n += 10) { await pasos(10, false); if (await ev(() => window.demo.cam.modo === 'tumbado')) break; } await pasos(2); await foto('tumbado'); console.log(seg(), 'tumbado tras', n, JSON.stringify(await estado()));
    if (movil) { await p.touchscreen.tap(206, 300); } await ev(() => window.demo.cam.interact()); for (n = 0; n < 400; n += 10) { await pasos(10, false); if (await ev(() => window.demo.cam.modo === 'libre')) break; } await pasos(3); await foto('pie'); console.log(seg(), 'de pie tras', n, JSON.stringify(await estado()));
    // terminal
    await ev(() => { const { jugador: j, cam } = window.demo; cam.interact('terminal'); }); await pasos(70, false); await pasos(2); await p.waitForTimeout(300); await foto('terminal'); console.log(seg(), 'terminal', JSON.stringify(await estado()));
    if (!movil) { await p.keyboard.type('dormir'); await p.keyboard.press('Enter'); await pasos(20, false); await foto('orden'); await p.waitForTimeout(1200); await pasos(20, false); console.log('dormir escrito en la terminal', JSON.stringify(await estado())); for (n = 0; n < 900; n += 10) { await pasos(10, false); if (await ev(() => window.demo.cam.durmiendo)) break; } console.log(seg(), 'durmiendo tras', n, JSON.stringify(await estado())); await p.keyboard.press('Escape'); for (n = 0; n < 900; n += 10) { await pasos(10, false); if (await ev(() => window.demo.cam.modo === 'tumbado')) break; } await ev(() => window.demo.cam.interact()); } else await ev(() => window.demo.cam.interact());
    for (n = 0; n < 400; n += 10) { await pasos(10, false); if (await ev(() => window.demo.cam.modo === 'libre')) break; } console.log('libre', JSON.stringify(await estado()));
    // pausa y ajustes
    if (movil) await p.tap('#bPausa'); else { await ev(() => document.exitPointerLock()); await p.waitForTimeout(200); await pasos(1, false); if (!(await estado()).pausa) await p.click('#bPausa'); } await pasos(2); await foto('pausa'); console.log(seg(), 'pausa', JSON.stringify(await estado()));
    for (const q of ['media', 'baja', 'alta']) { await p.click(`#sCalidad [data-v=${q}]`); await pasos(2); await p.waitForTimeout(400); await pasos(2); console.log(seg(), 'calidad', q, JSON.stringify(await ev(() => ({ dpr: demo.renderer.getPixelRatio(), pases: demo.compositor?.passes.length ?? 0, prog: demo.renderer.info.programs.length })))); if (q === 'baja') { await p.click('#seguir'); await pasos(3); await foto('baja'); await p.click('#bPausa', { force: true }).catch(() => {}); await pasos(1); if (!(await estado()).pausa) await ev(() => document.getElementById('bPausa').click()); } }
    await p.click('#sSonido [data-v=no]'); console.log('sonido', await ev(() => [...document.querySelectorAll('[aria-pressed=true]')].map((e) => e.textContent).join(', '))); await p.click('#seguir'); await pasos(3); console.log('seguir', JSON.stringify(await estado()));
  }
}
console.log(`AVISOS (${avisos.size}):`); for (const [t, n] of avisos) console.log(`  ×${n} ${t}`); await b.close(); srv.close(); console.log(seg(), 'fin');
