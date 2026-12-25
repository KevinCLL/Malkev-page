// paneles.mjs · ¿Qué programas SUYOS compila Chrome al enseñar por primera vez cada panel de la sala? No son los de three: son los que usa para pintar y
// fundir el HTML (cristal esmerilado, esquinas redondas, avisos que aparecen). Mientras compila uno no salen fotogramas, aunque la página vaya libre:
// en el PC de Malkev eran 83 ms la primera vez que se cogía una válvula. Al lado va el hueco más largo entre dos fotogramas de cada paso:
// sin tarjeta solo dice algo con --quieto, que a bordo deja de dibujar el 3D. Con --carga dice lo que cuesta ensayarlos: cuándo se puede embarcar.
// Con --dormida la nave se carga como lo hace la web: en un iframe que no se ve, y se despierta diez segundos después de acabar.
//   xvfb-run -a -s "-screen 0 1400x900x24" node pruebas/paneles.mjs <nave construida> [--veces 1] [--css "…"] [--foto f.png] [--traza f.json] [--tam 1280x720] [--que valvula,aviso…] [--quien 1] [--quieto 1] [--carga 1] [--dormida 1]
// Tiene que ser un Chrome con ventana: el que va sin ella no pinta los paneles con la tarjeta. Los milisegundos son de una máquina sin tarjeta: solo valen
// para comparar. Cada vez se abre un navegador nuevo, porque Chrome guarda estos programas en el disco.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { createRequire } from 'node:module'; import { execSync } from 'node:child_process';
const requiere = createRequire(import.meta.url), playwright = () => { try { return requiere('playwright'); } catch { return requiere(path.join(execSync('npm root -g').toString().trim(), 'playwright')); } };
const args = process.argv.slice(2), op = {}; for (let i = 0; i < args.length;) if (args[i].startsWith('--')) op[args[i].slice(2)] = args.splice(i, 2)[1]; else i++;
const RAIZ = path.resolve(args[0] || '.'), VECES = +(op.veces || 1), [W, H] = (op.tam || '1280x720').split('x').map(Number), QUE = op.que?.split(',');
if (!fs.existsSync(path.join(RAIZ, 'unificada/capa.js'))) { console.error('Hace falta la carpeta de una nave construida.'); process.exit(2); }
if (process.platform === 'linux' && !process.env.DISPLAY) { console.error('En Linux hace falta una ventana: xvfb-run -a -s "-screen 0 1400x900x24" node pruebas/paneles.mjs …'); process.exit(2); }

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const WEB = '<!doctype html><title>la web</title><style>html,body{margin:0;height:100%;background:#0b0717;color:#fff}iframe{position:fixed;inset:0;width:100%;height:100%;border:0}iframe[data-dormida]{visibility:hidden}</style><p>Otra página</p><iframe data-dormida src="/index.html?intro=0"></iframe>';
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/web.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(WEB); } fs.readFile(path.join(RAIZ, u), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(u)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? undefined : d); }); });
await new Promise(r => srv.listen(0, '127.0.0.1', r));

// Antes de cargar: sin ratón atrapado y con un solo píxel de 3D, que aquí da igual y por software tarda mucho. Y con la vuelta por las salas de antes de
// embarcar, que por software la nave se salta.
const antes = () => {
  window.MALKEVNIA_MEDIR = true;
  // lo que tarda en llegar cada fotograma. Con la página libre, un hueco largo es la tarjeta, ocupada preparando algo
  const huecos = (window.__huecos = []); let u = 0; const cuenta = () => { const t = performance.now(); if (u && t - u > 34) huecos.push([u, t - u]); u = t; requestAnimationFrame(cuenta); }; requestAnimationFrame(cuenta);
  Element.prototype.requestPointerLock = function () {}; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); } catch {}
  const G = WebGL2RenderingContext.prototype, { enable, disable, scissor } = G, T = 0x0C11, vistos = new WeakSet(), pon = gl => { if (!vistos.has(gl)) { vistos.add(gl); enable.call(gl, T); scissor.call(gl, 0, 0, 1, 1); } };
  G.enable = function (q) { if (q !== T) enable.call(this, q); }; G.disable = function (q) { if (q !== T) disable.call(this, q); }; G.scissor = () => {};
  // Quién aparece y cuándo, para poder decir qué ha sido.
  const cosas = (window.__aparece = []), nombre = e => (e.id ? '#' + e.id : e.classList?.length ? '.' + [...e.classList].slice(0, 2).join('.') : e.localName), apunta = (e, por) => { if (e.nodeType === 1 && !/^(script|style|link|head|canvas)$/.test(e.localName)) cosas.push([performance.now(), nombre(e), por]); };
  addEventListener('transitionrun', e => apunta(e.target, e.propertyName), true); addEventListener('animationstart', e => apunta(e.target, 'animación'), true); addEventListener('focusin', e => apunta(e.target, 'foco'), true);
  addEventListener('DOMContentLoaded', () => new MutationObserver(l => { for (const m of l) if (m.type === 'childList') for (const n of m.addedNodes) apunta(n, 'nuevo'); else apunta(m.target, m.attributeName); }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'class'] }));
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear']) { const o = G[k]; G[k] = function (...a) { pon(this); return o.apply(this, a); }; }
};
// Lo que se enseña, por orden. Cada paso deja la sala como estaba.
const PASOS = {
  acercarse: async () => { const M = window.Malkevnia; M.teleport(8.05, 9.45, Math.PI - .68); M.player.pitch = -.2; },
  valvula: async () => { window.__tecla('KeyE', 'e'); }, soltar: async () => { window.__tecla('KeyE', 'e'); },
  aviso: async () => { window.Malkevnia.reactor.forzarAveria('contencion'); },
  alejarse: async () => { const M = window.Malkevnia; M.teleport(8.15, 14.65, .68); M.player.pitch = -.12; },
  calibracion: async () => { const r = window.Malkevnia.reactor; r.forzarAveria('contencion'); r.interact('contencion'); }, salir: async () => { window.Malkevnia.reactor.cerrarModo(); },
  turno: async () => { window.Malkevnia.reactor.sim.accion('turno'); },
  resumen: async () => { const t = window.Malkevnia.reactor.state.turno; t.tiempo = t.duracion; }, cerrar: async () => { window.Malkevnia.reactor.cerrarModo(); },
};
const programas = ev => {
  const por = new Map(), pilas = new Map(), sale = [], marcas = ev.filter(e => /^sala-/.test(e.name)).map(e => ({ n: e.name.slice(5), ts: e.ts })).sort((a, b) => a.ts - b.ts);
  for (const e of ev.filter(e => e.ts).sort((a, b) => a.ts - b.ts)) {
    const k = e.pid + ':' + e.tid, l = por.get(k) || por.set(k, []).get(k), q = pilas.get(k) || pilas.set(k, []).get(k);
    if (e.ph === 'X') l.push([e.ts, e.ts + (e.dur || 0), e.name]); else if (e.ph === 'B') q.push(e); else if (e.ph === 'E' && q.length) { const b = q.pop(); l.push([b.ts, e.ts, b.name]); }
  }
  for (const l of por.values()) for (const [a, b, n] of l) if (n === 'shader_compile') { let m = null; for (const x of marcas) if (x.ts <= a) m = x; sale.push({ paso: m?.n || 'antes', t: m ? (a - m.ts) / 1000 : 0, ms: (b - a) / 1000, pinta: l.some(([x, y, q]) => x <= a && y >= b && /DoEndRaster/.test(q)) }); }
  return sale;
};
const CAT = ['toplevel', 'gpu', 'viz', 'skia.gpu', 'disabled-by-default-skia.shaders', 'blink.user_timing'];
for (let v = 0; v < VECES; v++) {
  const b = await playwright().chromium.launch({ headless: false, ...(process.platform === 'win32' ? { channel: 'chrome' } : {}), args: [...(process.platform === 'linux' ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : process.env.CI ? ['--use-angle=d3d11-warp'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const p = await (await b.newContext({ viewport: { width: W, height: H }, locale: 'es-ES' })).newPage(); if (!op.letras) await p.route(/googleapis|gstatic|malkevnia\.com/, r => r.abort());
    p.on('pageerror', e => console.log('   error de la página: ' + e.message.slice(0, 200))); await p.addInitScript(antes);
    if (op.carga) await b.startTracing(p, { categories: CAT });
    await p.goto(`http://127.0.0.1:${srv.address().port}/${op.dormida ? 'web.html' : 'index.html?intro=0'}`, { waitUntil: op.dormida ? 'commit' : 'load' });
    let nave = p; if (op.dormida) { await p.waitForSelector('iframe', { state: 'attached' }); nave = await (await p.$('iframe')).contentFrame(); await nave.waitForFunction(() => window.Malkevnia?.dormir, null, { timeout: 60000, polling: 20 }); await nave.evaluate(() => window.Malkevnia.dormir(true)); }
    await nave.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 90000, polling: 100 }); if (op.css) await nave.addStyleTag({ content: op.css });
    await nave.evaluate(() => Promise.race([window.Malkevnia.preparada, new Promise(r => setTimeout(r, 120000))]));
    if (op.dormida) { await p.waitForTimeout(10000); await p.evaluate(() => { const f = document.querySelector('iframe'); f.removeAttribute('data-dormida'); f.contentWindow.Malkevnia.dormir(false); }); await p.waitForTimeout(1500); }
    const estreno = await nave.evaluate(() => window.Malkevnia.reactor?.estrenada);
    if (op.carga) {                                 // solo la carga: cuándo se puede embarcar y cuánto se va en programas de Chrome hasta entonces
      const f = await nave.evaluate(() => ({ lista: performance.now(), fases: window.Malkevnia.diagnostico.arranque.map(f => [f.fase.trim(), f.desde, f.ms]) })), sal = f.fases.find(x => x[0] === 'salas'); await p.waitForTimeout(1500);
      const l = programas(JSON.parse((await b.stopTracing()).toString()).traceEvents);
      console.log(`■ vez ${v + 1} · se puede embarcar a los ${(f.lista / 1000).toFixed(2)} s · la vuelta por las salas, ${Math.round(sal?.[2] ?? 0)} ms · Chrome prepara ${l.length} programas suyos en ${l.reduce((s, q) => s + q.ms, 0).toFixed(0)} ms · la sala, ${estreno ? 'estrenada' : 'sin estrenar'}`); continue;
    }
    await nave.click('#go'); await nave.waitForFunction(() => document.getElementById('start').hidden, null, { timeout: 60000 }); await p.waitForTimeout(4000);
    if (op.quieto) await nave.evaluate(() => { const M = window.Malkevnia; M.setRender(() => { M.scene.updateMatrixWorld(); M.camera.updateMatrixWorld(); }); });
    await nave.evaluate(() => { window.__tecla = (code, key) => { for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code, key, bubbles: true, cancelable: true })); }; });
    await b.startTracing(p, { categories: CAT }); const estados = {};
    for (const [n, f] of Object.entries(PASOS)) {
      await nave.evaluate(([n, f]) => { performance.mark('sala-' + n); (window.__pasos ||= {})[n] = performance.now(); return (0, eval)(`(${f})`)(); }, [n, f.toString()]); await p.waitForTimeout(n === 'aviso' ? 6000 : 1600);
      estados[n] = await nave.evaluate(() => window.Malkevnia.reactor.modo + (document.querySelector('.smq-resumen') ? '+resumen' : '') + (document.querySelectorAll('.smq-aviso').length ? '+aviso' : '') + (document.querySelector('.smq-pildora:not([hidden])') ? '+píldora' : ''));
      if (op.foto) await p.screenshot({ path: op.foto.replace(/(\.\w+)$/, `-${n}$1`) });
    }
    const [aparece, pasos, huecos] = await nave.evaluate(() => [window.__aparece, window.__pasos, window.__huecos]);
    const crudo = (await b.stopTracing()).toString(); if (op.traza) fs.writeFileSync(op.traza, crudo);
    const l = programas(JSON.parse(crudo).traceEvents); let total = 0;
    console.log(`■ vez ${v + 1} · piezas de la sala dibujadas antes de embarcar: ${estreno ? 'todas' : estreno === false ? 'NO' : 'no lo dice'}`);
    for (const n of Object.keys(PASOS)) { const x = l.filter(q => q.paso === n), ms = x.reduce((s, q) => s + q.ms, 0), hueco = Math.max(0, ...huecos.filter(h => h[0] + h[1] > pasos[n] && h[0] < pasos[n] + 1500).map(h => h[1])); total += x.length; if (!QUE || QUE.includes(n)) console.log(`   ${n.padEnd(12)} ${String(x.length).padStart(3)} programas ${ms.toFixed(0).padStart(5)} ms · hueco más largo ${hueco.toFixed(0).padStart(4)} ms   queda: ${estados[n]}${x.length ? '   a los ' + x.map(q => q.t.toFixed(0) + (q.pinta ? 'p' : 'c')).join(' ') : ''}`);
      if (op.quien) for (const q of x) { const h = pasos[n] + q.t; console.log(`        ${q.t.toFixed(0)} ${q.pinta ? 'al pintar' : 'al componer'} ${q.ms.toFixed(0)} ms ← ${aparece.filter(a => a[0] > h - 400 && a[0] < h).slice(-6).map(a => `${a[1]} (${a[2]}, ${(a[0] - h).toFixed(0)})`).join(' · ') || 'nada nuevo'}`); } }
    console.log(`   total ${total}`);
  } finally { await b.close(); }
}
srv.close();
