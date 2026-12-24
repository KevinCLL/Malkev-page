// Capturas del banco de pruebas con Chromium sin cabeza (WebGL por SwiftShader: lento pero fiel).
//   node pruebas/snap.mjs --tipo cometa --t 3,8,15 [--cam detras] [--v 90] [--params '{"intensidad":0.9}']
//        [--w 960] [--h 540] [--out DIR] [--calidad alta] [--semilla 7] [--extra "cp=0,5,20&cm=0,0,-40"] [--eventos 1]
//        [--pagina pruebas/banco.html] [--esperar 0] [--evento impacto:2 --tras 0.05,0.2,0.5]   (captura justo después del evento n.º 2)
//        [--hoja 1]  (además junta las capturas en una hoja de contactos, necesita Python con Pillow)
// Imprime errores de consola, el resumen de eventos y el tiempo de render de cada captura.
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
let pw; for (const c of [process.env.PW_PATH, 'playwright', '/opt/node-tools/node_modules/playwright']) { if (!c) continue; try { pw = req(c); break; } catch { } }
const { chromium } = pw;
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VENDOR = path.resolve(RAIZ, '..', 'vendor');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : '1']); return acc; }, []));
const tipo = args.tipo || 'asteroides';
const tiempos = String(args.t || '5').split(',').map(Number).sort((a, b) => a - b);
const cams = String(args.cam || 'detras').split(',');
const W = +(args.w || 960), H = +(args.h || 540);
const out = path.resolve(args.out || path.join(RAIZ, '..', 'capturas'));
fs.mkdirSync(out, { recursive: true });

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css' };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(RAIZ, u);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => { const t = m.type(); if (t === 'error' || t === 'warning') logs.push(`[${t}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + (e.stack || e.message)));
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => {
  const u = new URL(route.request().url()).pathname.replace('/npm/three@0.160.0/', '');
  const f = u.startsWith('build/') ? path.join(VENDOR, 'three.module.js') : path.join(VENDOR, 'addons', u.replace('examples/jsm/', ''));
  if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'falta ' + f });
  route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f) });
});
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());

const pagina = args.pagina || 'pruebas/banco.html';
const qs = new URLSearchParams({ tipo, cam: cams[0], v: args.v || '90', calidad: args.calidad || 'alta' });
if (args.params) qs.set('params', args.params);
if (args.semilla) qs.set('semilla', args.semilla);
if (args.U) qs.set('U', args.U);
if (args.giro) qs.set('giro', args.giro);
const url = `http://127.0.0.1:${port}/${pagina}?${qs}${args.extra ? '&' + args.extra : ''}`;
const t0 = Date.now();
await page.goto(url);
try { await page.waitForFunction(() => window.banco && window.banco.listo, null, { timeout: 120000 }); }
catch (e) { console.log('NO ARRANCA:', e.message); }
const ini = await page.evaluate(() => ({ error: window.banco?.error, tCrear: window.banco?.tCrear }));
console.log(`carga ${((Date.now() - t0) / 1000).toFixed(1)} s · crear ${ini.tCrear?.toFixed(0)} ms${ini.error ? ' · ERROR ' + ini.error : ''}`);
const hechas = [];
if (!ini.error) {
  for (const t of args.evento && !args.t ? [] : tiempos) {
    const a = Date.now();
    await page.evaluate((t) => window.banco.avanzarHasta(t), t);
    for (const cam of cams) {
      await page.evaluate((c) => window.banco.camara(c), cam);
      const ms = await page.evaluate(() => window.banco.render());
      if (+args.esperar) await page.waitForTimeout(+args.esperar);
      const f = path.join(out, `${tipo}-${cam}-t${String(t).replace('.', '_')}.png`);
      await page.screenshot({ path: f }); hechas.push(f);
      const est = await page.evaluate(() => window.banco.estado());
      console.log(`t=${t} cam=${cam} → ${f}  (render ${ms.toFixed(0)} ms, sim ${((Date.now() - a) / 1000).toFixed(1)} s) fase=${est.fase} int=${est.intensidad?.toFixed?.(2)} dentro=${est.dentro} escudos=${est.escudos.toFixed(2)} draws=${est.info.calls} tris=${est.info.triangles} geos=${est.mem.geometries} tex=${est.mem.textures} progs=${est.programas}`);
    }
  }
  if (args.evento) {   // capturas alrededor de un evento concreto
    const [tipoEv, nEv] = String(args.evento).split(':'); const n = +(nEv || 1);
    const cuando = await page.evaluate(({ tipoEv, n }) => { const b = window.banco; let v = 0, i = b.eventos.length; for (const e of b.eventos) if (e.tipo === tipoEv) v++; const lim = b.fen.tiempo + 90; while (b.fen.tiempo < lim) { b.avanzar(1 / 60, 1 / 60); for (; i < b.eventos.length; i++) if (b.eventos[i].tipo === tipoEv && ++v >= n) return b.fen.tiempo; } return null; }, { tipoEv, n });
    console.log(`evento ${tipoEv} n.º ${n} en t=${cuando?.toFixed?.(2)}`);
    if (cuando != null) for (const dt of String(args.tras || '0.05').split(',').map(Number)) {
      await page.evaluate((t) => window.banco.avanzarHasta(t, 1 / 60), cuando + dt);
      for (const cam of cams) { await page.evaluate((c) => window.banco.camara(c), cam); await page.evaluate(() => window.banco.render()); const f = path.join(out, `${tipo}-${cam}-${tipoEv}${n}-${String(dt).replace('.', '_')}.png`); await page.screenshot({ path: f }); hechas.push(f); console.log('  →', f); }
    }
  }
  const ms = await page.evaluate(() => window.banco.medir()); console.log(`coste del fotograma (SwiftShader, orientativo): ${ms.toFixed(0)} ms`);
  const ev = await page.evaluate(() => window.banco.eventos);
  const cuenta = {}; for (const e of ev) cuenta[e.tipo + (e.tipo === 'sonido' ? ':' + e.nombre : '')] = (cuenta[e.tipo + (e.tipo === 'sonido' ? ':' + e.nombre : '')] || 0) + 1;
  console.log('eventos:', JSON.stringify(cuenta));
  for (const e of ev.filter((e) => ['aviso', 'fase', 'inicio', 'fin', 'error', 'entrar', 'salir'].includes(e.tipo))) console.log(`  ${e.t}s ${e.tipo}${e.fase ? ' ' + e.fase : ''}${e.nivel ? ' [' + e.nivel + ']' : ''}${e.texto ? ' «' + e.texto + '»' : ''}${e.error ? ' ' + e.error : ''}`);
  if (+args.eventos) for (const e of ev) console.log('  ', JSON.stringify(e));
}
if (logs.length) { console.log('--- consola:'); for (const l of [...new Set(logs)].slice(0, 40)) console.log(l); }
await browser.close(); srv.close();
if (args.hoja && hechas.length) {
  const { execFileSync } = await import('node:child_process'); const hoja = path.join(out, `${tipo}-hoja${args.hoja !== '1' ? '-' + args.hoja : ''}.png`);
  const py = `import sys\nfrom PIL import Image\nfs=sys.argv[2:]\nims=[Image.open(f).convert('RGB') for f in fs]\nw,h=ims[0].size\nc=int(${args.columnas || 2})\nn=len(ims)\nr=(n+c-1)//c\nH=Image.new('RGB',(w*c,h*r))\nfor i,m in enumerate(ims): H.paste(m,((i%c)*w,(i//c)*h))\nH.save(sys.argv[1])`;
  try { execFileSync('python3', ['-c', py, hoja, ...hechas]); console.log('hoja →', hoja); } catch (e) { console.log('sin hoja:', String(e.message).slice(0, 200)); }
}
