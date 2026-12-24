// Vida completa de uno o varios fenómenos en el banco: del aviso al final, con un render cada pocos segundos simulados.
//   node pruebas/vida.mjs --tipos nebulosa,pulsar [--semillas 1,2,3] [--v 90,340] [--calidad alta] [--params '{}'] [--max 110] [--cada 3] [--giro 0]
// Imprime duración, fases, rango de los medidores, eventos, recursos de GPU sin liberar y errores de consola. Sale con código 1 si algo falla.
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
let pw; for (const c of [process.env.PW_PATH, 'playwright', '/opt/node-tools/node_modules/playwright']) { if (!c) continue; try { pw = req(c); break; } catch { } }
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), VENDOR = path.resolve(RAIZ, '..', 'vendor');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : '1']); return acc; }, []));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8' };
const srv = http.createServer((q, r) => { const f = path.join(RAIZ, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port;
const nav = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
let mal = 0;
async function prueba(tipo, semilla, v) {
  const page = await nav.newPage({ viewport: { width: 256, height: 144 } }); const logs = [];
  page.on('console', (m) => { const t = m.type(), x = m.text(); if ((t === 'error' || t === 'warning') && !/GL Driver Message|ERR_FAILED/.test(x)) logs.push(`[${t}] ${x}`); }); page.on('pageerror', (e) => logs.push('[pageerror] ' + (e.stack || e.message)));
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (rt) => { const u = new URL(rt.request().url()).pathname.replace('/npm/three@0.160.0/', ''); const f = u.startsWith('build/') ? path.join(VENDOR, 'three.module.js') : path.join(VENDOR, 'addons', u.replace('examples/jsm/', '')); rt.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f) }); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const qs = new URLSearchParams({ tipo, v, semilla, calidad: args.calidad || 'alta', cam: args.cam || 'detras', giro: args.giro || '0' }); if (args.params) qs.set('params', args.params);
  await page.goto(`http://127.0.0.1:${port}/pruebas/banco.html?${qs}`); await page.waitForFunction(() => window.banco?.listo, null, { timeout: 90000 });
  const r = await page.evaluate(async ({ max, cada }) => {
    const b = window.banco; if (b.error) return { error: b.error };
    const fin = () => b.eventos.some((e) => e.tipo === 'fin'); let prox = 0;
    while (!fin() && b.fen.tiempo < max) { b.avanzar(0.25); if (b.fen.tiempo >= prox) { b.render(); prox += cada; await new Promise((r) => setTimeout(r)); } }
    b.avanzar(0.5); b.render(); const mem = { ...b.renderer.info.memory };
    const med = {}, cuenta = {}; for (const e of b.eventos) { cuenta[e.tipo] = (cuenta[e.tipo] || 0) + 1; if (e.tipo === 'medidor') { const m = med[e.clave] ||= [1e9, -1e9, 0, 0]; m[0] = Math.min(m[0], e.valor); m[1] = Math.max(m[1], e.valor); m[2] += e.valor; m[3]++; } }
    // recursos: se lanza y se quita otra vez; la segunda vuelta no debe dejar nada
    const h = b.fen.spawn(b.h.tipo, {}); await h.listo; b.avanzar(0.3); b.render(); b.fen.terminarTodos(true); b.avanzar(0.1); b.render(); const mem2 = { ...b.renderer.info.memory };
    return { fin: fin(), t: b.fen.tiempo, ev: b.eventos.filter((e) => ['aviso', 'fase', 'entrar', 'salir', 'fin', 'error'].includes(e.tipo)).map((e) => `${e.t}${e.tipo === 'fase' ? '→' + e.fase : e.tipo === 'aviso' ? '«' + e.texto + '»' : ' ' + e.tipo + (e.error ? ' ' + e.error : '')}`), med: Object.fromEntries(Object.entries(med).map(([k, m]) => [k, `${m[0].toFixed(2)}..${m[1].toFixed(2)} media ${(m[2] / m[3]).toFixed(2)}`])), cuenta, mem, mem2, escudos: b.fen.escudos.nivel };
  }, { max: +(args.max || 110), cada: +(args.cada || 3) });
  await page.close(); const fallo = r.error || !r.fin || logs.length || r.mem2.geometries > r.mem.geometries || r.mem2.textures > r.mem.textures; if (fallo) mal++;
  console.log(`${fallo ? '✗' : '✓'} ${tipo} s=${semilla} v=${v} · ${r.error || `fin=${r.fin}`} · ${JSON.stringify(r.med)} · escudos ${r.escudos?.toFixed?.(2)} · ${JSON.stringify(r.cuenta)} · geos ${r.mem?.geometries}→${r.mem2?.geometries} tex ${r.mem?.textures}→${r.mem2?.textures}`);
  if (r.ev) console.log('    ' + r.ev.join(' | ')); for (const l of [...new Set(logs)].slice(0, 6)) console.log('    ' + l.slice(0, 600));
}
const cola = []; for (const t of (args.tipos || 'asteroides').split(',')) for (const s of String(args.semillas || '1').split(',')) for (const v of String(args.v || '90').split(',')) cola.push([t, s, v]);
await Promise.all(Array.from({ length: Math.min(3, cola.length) }, async () => { while (cola.length) { const c = cola.shift(); try { await prueba(...c); } catch (e) { mal++; console.log('✗', c.join(' '), e.message.slice(0, 300)); } } }));
await nav.close(); srv.close(); process.exit(mal ? 1 : 0);
