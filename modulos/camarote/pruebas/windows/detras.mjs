// La nave cargándose detrás de otra página, como la adelanta la web: cuánto se para la página que se está leyendo.
//   node detras.mjs <nave construida> <carpeta de salida> <veces> <nombre=capa+capa…>…        desde la carpeta que contiene medidor/
// La web la duerme en cuanto le contesta (web/src/scripts/nave-viva.ts), con las salas montándose y la tarjeta compilando. Aquí se hace igual, y se
// cronometra cada hilo que alguien cierra. Nave y página comparten hilo: lo que hace esperar a una para a la otra.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const [, , nave, salida, veces, ...casos] = process.argv, H = path.resolve(process.env.MEDIDOR || 'medidor/carga'), windows = process.platform === 'win32';
const { servir } = await import(pathToFileURL(path.join(H, 'servidor.mjs'))), { chromium } = createRequire(path.join(H, 'x.mjs'))('playwright');
const portada = path.join(salida, 'portada'); fs.mkdirSync(portada, { recursive: true });
fs.writeFileSync(path.join(portada, 'portada.html'), `<!doctype html><meta charset="utf-8"><title>Portada</title><style>body{margin:0;background:#0a0614;color:#d2c0ff;font:20px sans-serif}
#nave-viva{position:fixed;inset:0}#nave-viva[data-dormida]{visibility:hidden}iframe{width:100%;height:100%;border:0}i{display:block;width:40px;height:40px;background:#a07cff;will-change:transform;animation:g 3s linear infinite}@keyframes g{to{transform:translateX(500px)}}</style><h1>Una página de la web</h1><i></i>`);
const lista = casos.map((c) => { const [n, k = ''] = c.split('='); return { n, capas: k.split('+').filter(Boolean) }; }); let puerto = 4900; for (const c of lista) await servir(nave, (c.puerto = ++puerto), { encima: [...c.capas, portada] });
const D = {}, med = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
for (let v = 0; v < +veces; v++) for (const c of v % 2 ? [...lista].reverse() : lista) {
  const args = ['--ignore-gpu-blocklist', ...(windows ? ['--use-angle=d3d11-warp'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-angle-features=enableParallelCompileAndLink'])];
  const b = await chromium.launch({ headless: !process.env.VENTANA, args, ...(windows ? { channel: 'chrome' } : {}) }), p = await (await b.newContext({ viewport: { width: 640, height: 360 }, locale: 'es-ES' })).newPage(), av = [];
  p.on('pageerror', (e) => av.push(e.message.slice(0, 200)));
  await p.addInitScript(() => { window.__punto = true; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'ultra', dinamica: false })); } catch { /* sin almacén */ } }); await p.addInitScript({ path: path.join(H, 'sonda.js') });
  await p.addInitScript(() => {
    if (window !== window.top) { const f = Worker.prototype.terminate; window.__cierres = [];
      const H = window.Worker; window.__hilos = []; window.Worker = class extends H { constructor(...x) { const t = performance.now(); super(...x); const h = [t, 0, 0, /pintarTarima/.test(x[0]) ? 'camarote' : String(x[0]).slice(0, 5) === 'data:' ? 'data' : String(x[0]).split('/').pop()]; window.__hilos.push(h); this.addEventListener('message', () => { h[1] ||= performance.now(); h[2] = performance.now(); }); } }; Worker.prototype.terminate = function () { const t = performance.now(); f.call(this); window.__cierres.push([performance.timeOrigin + t, performance.now() - t, (new Error().stack.match(/[\w.-]+\.js:\d+/g) || []).slice(0, 2).join(' ← ')]); }; return; }
    const S = (window.__p = { huecos: [], fotos: [] }); let a = performance.now(), f = 0;
    setInterval(() => { const t = performance.now(); if (t - a > 60) S.huecos.push([a, t - a]); a = t; }, 10);          // la página no atiende
    const m = (t) => { if (f && t - f > 60) S.fotos.push([f, t - f]); f = t; requestAnimationFrame(m); }; requestAnimationFrame(m);   // ni se mueve
  });
  if (process.env.THREE) await p.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => r.fulfill({ path: path.join(process.env.THREE, new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await p.goto(`http://127.0.0.1:${c.puerto}/portada.html`, { waitUntil: 'load', timeout: 60_000 }); await p.waitForTimeout(1500);
  const r = await p.evaluate(async () => {
    const S = window.__p; S.huecos.length = S.fotos.length = 0; const t0 = performance.now(), espera = (ms) => new Promise((r) => setTimeout(r, ms));
    const caja = Object.assign(document.createElement('div'), { id: 'nave-viva' }); caja.toggleAttribute('data-dormida', true); caja.innerHTML = '<iframe src="index.html"></iframe>'; document.body.append(caja); const w = () => caja.firstChild.contentWindow;
    while (!w()?.Malkevnia?.modos) { await espera(100); if (performance.now() - t0 > 120e3) return { mal: 'no se monta' }; }
    const M = w().Malkevnia, t = performance.now(); M.dormir(true); const dormir = performance.now() - t; while (!M.preparada) { await espera(100); if (performance.now() - t0 > 180e3) return { mal: 'no acaba de montarse' }; }
    const montada = performance.now(); await Promise.race([M.preparada, espera(180e3)]); const fin = performance.now(); await espera(1500);
    const dt = w().performance.timeOrigin - performance.timeOrigin, peor = (l) => Math.max(0, ...l.map((x) => x[1])), z = (l) => l.filter((x) => x[1] > 100);
    const fases = (M.diagnostico?.arranque || []).map((f) => [f.fase.trim(), f.desde + dt - t0, f.desde + (f.ms || 0) + dt - t0]).sort((a, b) => b[2] - a[2]), hilos = w().__hilos.map(([a, b, c, q]) => [q, a + dt - t0, b + dt - t0, c + dt - t0]);
    return { fases, hilos, dormida: t - t0, dormir, montada: montada - t0, lista: fin - t0, cierres: w().__cierres.map(([a, d, q]) => [a - performance.timeOrigin - t0, d, q]), parada: peor(S.huecos), paradas: z(S.huecos).length, suma: z(S.huecos).reduce((a, x) => a + x[1], 0), quieta: peor(S.fotos), peores: S.huecos.sort((a, b) => b[1] - a[1]).slice(0, 5).map(([a, d]) => [a - t0, d, w().__sonda.caras.filter(([c, e]) => c + dt < a + d && c + dt + e > a).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([, e, k, q]) => `${e} ms ${k} (${q.split(' ← ')[0]})`).join(' y ')]) };
  }).catch((e) => ({ mal: e.message.slice(0, 200) }));
  const s = (x) => (x / 1000).toFixed(2), cam = r.hilos?.find((h) => h[0] === 'camarote'); if (cam) { r.texturas = cam[3]; r.sala = r.fases.find((f) => f[0] === 'camarote')?.[2] ?? 0; }
  console.log(c.n.padEnd(8), r.mal || `se duerme a los ${s(r.dormida)}, y la página espera ${s(r.dormir)} · montada ${s(r.montada)} · lista ${s(r.lista)} · texturas del camarote, primera a los ${s(cam?.[2] ?? 0)} y última a los ${s(r.texturas ?? 0)} · acaban de montarse ${r.fases.filter((f) => f[2] <= r.montada + 50).slice(0, 7).map((f) => `${f[0]} ${s(f[2])}`).join(', ')} · lo más que se para ${s(r.parada)} · en total ${s(r.suma)} (${r.paradas}) · imagen quieta ${s(r.quieta)} · hilos cerrados: ${r.cierres.map(([a, d, q]) => `${s(d)} a los ${s(a)} (${q})`).join(', ') || 'ninguno'} · peores: ${r.peores.map(([a, d, q]) => `${s(d)} a los ${s(a)}${q ? `: ${q}` : ''}`).join(', ')}`, av.length ? av.slice(0, 3) : '');
  if (!r.mal) (D[c.n] ??= []).push(r); await b.close();
}
fs.writeFileSync(path.join(salida, 'detras.json'), JSON.stringify(D, null, 1));
for (const c of lista) if (D[c.n]) console.log(`\n${c.n}, mediana de ${D[c.n].length}:`, ['dormida', 'texturas', 'sala', 'montada', 'lista', 'parada', 'suma', 'quieta'].map((k) => `${k} ${(med(D[c.n].map((x) => x[k])) / 1000).toFixed(2)}`).join(' · '));
process.exit(0);
