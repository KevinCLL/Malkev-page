// paneles.mjs · ¿Qué programas SUYOS compila Chrome a la vista al entrar en un viaje de la nave o al abrir un panel? No son los de three: son los que usa para pintar y fundir
// el HTML (cristal esmerilado, esquinas redondas, avisos que aparecen) y los lienzos 2D. Mientras compila uno, la tarjeta no enseña fotogramas, aunque la página vaya libre.
//   xvfb-run -a -s "-screen 0 1400x900x24" node paneles.mjs <carpeta de la nave construida> [qué …] [opciones]
// Viajes: embarcar, atlas, sistema, orbitas, paseo, superficie, universo, vuelo. Sin ninguno, los mira todos (un minuto cada uno).
// A bordo: vitrina, misiones, bitacora, plano, pausa, reloj, consola, valvula, mensaje, y nada (lo que sale solo, para restarlo).
// Por un enlace, como hace la web: «embarcar --enlace atlas-coralino» embarca con él en la dirección, e «ir --enlace museo-gelida» va a él estando ya a bordo.
//   --mira 8        segundos que se mira después de abrir
//   --antes 3       segundos en la pantalla de inicio antes de pulsar EMBARCAR; «ensayos»: hasta que la nave ha ensayado lo que se abre a mano; «prisa»: en cuanto se deja
//                   pulsar, sin esperar a que acabe de cargar
//   --espera 14     segundos a bordo antes de abrir nada: los avisos y las recreativas estrenan lo suyo en los primeros
//   --cine entera   deja la cinemática, que sin esto no sale. «--cine 3»: la salta con Escape a los 3 s. Con «embarcar» cuenta lo que pide ella y dice cuándo se vuelve al
//                   puente (entera, con --mira 50); con lo demás, lo abre al volver
//   --css "…"       añade estilos: para esconder un panel y ver si la cuenta baja
//   --motor graphite  con qué motor pinta Chrome. Sin decirlo, el suyo: en Linux Ganesh, el de antes; en el PC de Malkev Graphite, el nuevo. Cada uno pide sus programas.
//                   Con Graphite se ve qué dibuja cada uno, pero en Linux salen «repetidos» que en Windows no: la nave se compone con otro orden de colores que la pantalla
//                   de inicio (RGBA8 y BGRA8), y para Graphite es otro programa
//   --fuentes dir   solo con Ganesh: guarda el sombreador de cada programa y dice de qué se sirve, para saber qué clase de dibujo es
//   --foto f.png  --traza f.json  --tam 1280x720        DETALLE=1 en el entorno: cada programa y cada cosa que aparece, con su hora
// Cada programa lleva quién lo pidió: «de panel» (HTML), «de lienzo» (un canvas 2D) o «al componer» (la tarjeta, al juntar cristales y fundidos).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { createRequire } from 'node:module'; import { execSync } from 'node:child_process';
const requiere = createRequire(import.meta.url), playwright = () => { try { return requiere('playwright'); } catch { return requiere(path.join(execSync('npm root -g').toString().trim(), 'playwright')); } };
const args = process.argv.slice(2), op = {}; for (let i = 0; i < args.length;) if (args[i].startsWith('--')) op[args[i].slice(2)] = args.splice(i, 2)[1]; else i++;
const ABORDO = { vitrina: "M.extensiones.logros.abrir('logros')", misiones: "M.extensiones.logros.abrir('misiones')", bitacora: "usa(/holopanel/i)", valvula: "usa(/v[aá]lvula/i)", pausa: "M.pausa.abrir()",
  plano: "tecla('KeyM')", reloj: "tecla('KeyH')", consola: "usa(/consola del capit/i)", mensaje: "M.hud.toast('La Malkevnia', 'Rumbo fijado')", nada: ';' };
const TODOS = ['embarcar', 'atlas', 'sistema', 'orbitas', 'paseo', 'superficie', 'universo', 'vuelo'], RAIZ = path.resolve(args[0] || '.'), VIAJES = args.length > 1 ? args.slice(1) : TODOS, MIRA = +(op.mira || 8), ESPERA = +(op.espera || 14), [W, H] = (op.tam || '1280x720').split('x').map(Number);
if (!fs.existsSync(path.join(RAIZ, 'unificada/capa.js'))) { console.error('Hace falta la carpeta de una nave construida (la que deja construir.py).'); process.exit(2); }
if (process.platform === 'linux' && !process.env.DISPLAY) { console.error('En Linux hace falta una ventana: xvfb-run -a -s "-screen 0 1400x900x24" node paneles.mjs …'); process.exit(2); }

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); fs.readFile(path.join(RAIZ, u), (e, d) => {
  r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(u)] || 'application/octet-stream', 'cache-control': 'no-store' }); if (e) return r.end();
  if (u.endsWith('unificada/capa.js')) { d = String(d).replace(/(export default async function \w+\(N\) \{)/, '$1 globalThis.__N = N;'); }
  r.end(d); }); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));

// Lo que se hace antes de cargar: sin ratón atrapado (sin ventana de verdad inventa movimientos) y con un solo píxel de 3D, que aquí da igual y por software tarda mucho.
const antes = () => {
  Element.prototype.requestPointerLock = function () {}; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); } catch {}
  const G = WebGL2RenderingContext.prototype, { enable, disable, scissor } = G, T = 0x0C11, vistos = new WeakSet(), pon = (gl) => { if (!vistos.has(gl)) { vistos.add(gl); enable.call(gl, T); scissor.call(gl, 0, 0, 1, 1); } };
  G.enable = function (q) { if (q !== T) enable.call(this, q); }; G.disable = function (q) { if (q !== T) disable.call(this, q); }; G.scissor = () => {};
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear']) { const o = G[k]; G[k] = function (...a) { pon(this); return o.apply(this, a); }; }
  // Quién aparece y cuándo, para poder decir qué panel ha sido.
  const cosas = (window.__aparece = []), nombre = (e) => (e.id ? '#' + e.id : e.classList?.length ? '.' + [...e.classList].slice(0, 2).join('.') : e.localName), apunta = (e, por) => { if (e.nodeType === 1 && !/^(script|style|link|head|canvas)$/.test(e.localName)) cosas.push([performance.now(), nombre(e), por]); };
  addEventListener('transitionrun', (e) => apunta(e.target, e.propertyName), true); addEventListener('animationstart', (e) => apunta(e.target, 'animación'), true);
  window.__cajas = []; const esCaja = (n) => n.nodeType === 1 && /^mk-(abordo|muestras)$/.test(n.className);
  addEventListener('DOMContentLoaded', () => new MutationObserver((l) => { for (const m of l) for (const [q, ns] of [['pone', m.addedNodes], ['quita', m.removedNodes]]) for (const n of ns || []) if (esCaja(n)) window.__cajas.push([performance.now(), q, n.innerText.trim().slice(0, 24).replace(/\s+/g, ' ')]);
    for (const m of l) if (m.type === 'childList') for (const n of m.addedNodes) apunta(n, 'nuevo'); else apunta(m.target, m.attributeName); }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'class'] }));
};
const entrar = async ([viaje, mira, abordo, enlace, prisa, cine]) => {
  const M = window.Malkevnia, espera = (ms) => new Promise((r) => setTimeout(r, ms)); let ok; const listo = new Promise((r) => { ok = r; });
  addEventListener('malkevnia:modeready', () => ok(true), { once: true }); window.__t0 = performance.now(); performance.mark('px-sale');
  if (abordo) { const usa = (re) => globalThis.__N.interact.find((i) => re.test(typeof i.label === 'function' ? i.label() : i.label || '')).run(), tecla = (code) => { for (const t of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(t, { code, key: code.slice(3).toLowerCase(), bubbles: true, cancelable: true })); }; new Function('M', 'usa', 'tecla', abordo)(M, usa, tecla); ok(true); }
  else if (viaje === 'embarcar') { if (prisa) while (!document.getElementById('start').hidden) await espera(2); else document.getElementById('go').click(); if (!enlace) ok(true);
    if (cine) { M.bus.on('mode', (d) => { if (d?.mode === 'nave') window.__vuelta ??= performance.now(); }); if (+cine) setTimeout(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })), cine * 1000); } } else if (viaje === 'ir') M.ir(enlace); else if (viaje === 'atlas') M.exoticos.abrir(); else if (viaje === 'universo') M.openUniverse();
  else if (viaje === 'vuelo') globalThis.__N.interact.find((i) => /vuelo libre/i.test(typeof i.label === 'string' ? i.label : ''))?.run(); else M.bus.emit('destino', { modo: viaje, id: null });
  const bien = await Promise.race([listo, espera(45000)]), cortina = document.getElementById('fade'), tapa = () => !abordo && (viaje !== 'embarcar' || enlace) && (cortina?.style.opacity > 0.9 || document.documentElement.classList.contains('mk-negro')) || !abordo && [...document.querySelectorAll('.mkc:not(.mkc-dentro)')].some((e) => !e.classList.contains('mkc-fuera') && getComputedStyle(e).opacity > 0.9 && e.offsetWidth);
  window.__listo = performance.now(); while (tapa() && performance.now() - window.__listo < 20000) await espera(2); window.__t1 = performance.now(); performance.mark('px-abre'); await espera(mira * 1000); performance.mark('px-fin');
  return { abre: performance.timeOrigin + window.__t1, bien: !!bien, vuelta: window.__vuelta - window.__t1, tarda: window.__t1 - window.__t0, listo: window.__listo - window.__t0, aparece: window.__aparece.filter((x) => x[0] >= window.__t0 - 50).map((x) => [x[0] - window.__t1, x[1], x[2]]) };
};
// Quién pidió un programa, por lo que lo envuelve en la traza: la página (un lienzo 2D), los obreros que pintan el HTML (un panel) o quien junta la pantalla (un fundido, un cristal)
const de = (pila) => (pila.includes('RendererMainThread') ? 'lienzo' : pila.includes('RendererRasterWorker') ? 'panel' : 'componer');
const reparto = (l) => ['panel', 'lienzo', 'componer'].map((q) => [q, l.filter((x) => x.de === q).length]).filter((x) => x[1]).map(([q, n]) => `${n} ${q === 'componer' ? 'al componer' : 'de ' + q}`).join(', ');
const PROGRAMA = /^(shader_compile|createGraphicsPipeline|CreateGraphicsPipeline)$/; // como lo llaman Ganesh, Graphite y Ganesh con Vulkan
/** Lo que Graphite dice de un programa, en corto: «RP((RGBA8+D16 x1).rgba) + AnalyticBlurRenderStep + SolidColor SrcOver» → «AnalyticBlur · SolidColor SrcOver» */
const dibujo = (e) => (e.args?.desc || '').replace(/^RP\(.*?\)\.?\w*\)? \+ /, '').replace(/RenderStep/g, '').replace(/ \+ /g, ' · ').trim();
/** El mismo dibujo en una imagen igual salvo por el orden de los colores: en Linux lo ya ensayado se compila otra vez por eso */
const clave = (e) => (e.args?.desc || '').replace(/\b(RGBA8|BGRA8)\b/g, '8888');
const programas = (ev) => { // los programas de Skia desde que se abre la cortina, con su duración y quién los pidió
  const T1 = ev.filter((e) => e.name === 'px-abre').at(-1)?.ts, por = new Map(), pilas = new Map(), sale = [];
  for (const e of ev.filter((e) => e.ts).sort((a, b) => a.ts - b.ts)) {
    const k = e.pid + ':' + e.tid, l = por.get(k) || por.set(k, []).get(k), q = pilas.get(k) || pilas.set(k, []).get(k);
    if (e.ph === 'X') l.push([e.ts, e.ts + (e.dur || 0), e.name, e]); else if (e.ph === 'B') q.push(e); else if (e.ph === 'E' && q.length) { const b = q.pop(); l.push([b.ts, e.ts, b.name]); }
  }
  for (const l of por.values()) for (const [a, b, n, q = {}] of l) if (PROGRAMA.test(n)) sale.push({ que: dibujo(q), clave: clave(q), t: (a - T1) / 1000, ms: (b - a) / 1000, de: de(l.filter(([x, y]) => x <= a && y >= b).map((x) => x[2])) });
  return sale.sort((a, b) => a.t - b.t);
};

/** Las fuentes de esos programas (con --fuentes), por orden, y de qué datos se sirve cada una: dice qué clase de dibujo es. */
const fuentes = (dir, abre) => fs.readdirSync(dir).filter((f) => f.endsWith('.essl')).map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs - abre, x: fs.readFileSync(path.join(dir, f), 'utf8') })).filter((q) => q.t > 0 && /sk_FragColor/.test(q.x)).sort((a, b) => a.t - b.t)
  .map((q) => ({ ...q, de: [...new Set((q.x.match(/(uniform|in) (highp|mediump) \w+ \w+/g) || []).map((z) => z.split(' ').at(-1)))].join(' ') }));

const PRISA = op.antes === 'prisa', MOTOR = op.fuentes ? 'ganesh' : op.motor, CAT = ['toplevel', 'gpu', 'viz', 'skia.gpu', 'disabled-by-default-skia.shaders', 'blink.user_timing'], s = (ms) => (ms / 1000).toFixed(2).replace('.', ',');
for (const viaje of VIAJES) {
  const VUELCO = op.fuentes && path.resolve(op.fuentes); if (VUELCO) { fs.rmSync(VUELCO, { recursive: true, force: true }); fs.mkdirSync(VUELCO, { recursive: true }); }
  const b = await playwright().chromium.launch({ headless: false, ...(VUELCO ? { env: { ...process.env, ANGLE_SHADER_DUMP_PATH: VUELCO } } : {}), ...(process.platform === 'win32' ? { channel: 'chrome' } : {}), args: [...(VUELCO ? ['--enable-angle-features=dumpShaderSource,dump_shader_source', '--disable-gpu-sandbox'] : []), ...(process.platform === 'linux' ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []), ...(MOTOR === 'graphite' ? ['--enable-skia-graphite'] : MOTOR ? ['--disable-skia-graphite'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const p = await (await b.newContext({ viewport: { width: W, height: H }, locale: 'es-ES' })).newPage(); await p.route(/googleapis|gstatic|malkevnia\.com/, (r) => r.abort());
    p.on('pageerror', (e) => console.log('   error de la página: ' + e.message.slice(0, 200))); await p.addInitScript(antes); const GRAPHITE = MOTOR === 'graphite', sabidos = new Set(); if (GRAPHITE) await b.startTracing(p, { categories: ['disabled-by-default-skia.shaders'] }); await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?intro=${op.cine ? 1 : 0}${viaje === 'embarcar' && op.enlace ? '#' + op.enlace : ''}`, { waitUntil: 'load' });
    if (PRISA) await p.click('#go', { timeout: 60000 }); else { await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 60000 }); await p.evaluate(() => Promise.race([window.Malkevnia.preparada, new Promise((r) => setTimeout(r, 45000))])); if (op.antes === 'ensayos') await p.waitForFunction(() => { const o = JSON.parse(localStorage.getItem('malkevnia.paneles') || '{}'); return ['abordo', 'vitrina', 'bitacora', 'plano'].every((k) => o[k]); }, null, { timeout: 30000 }).catch(() => console.log('   no ha ensayado todo en 30 s')); await p.waitForTimeout((+op.antes >= 0 ? op.antes : 3) * 1000); } // `loaded` llega bastante antes; y nadie pulsa en el mismo instante
    if (viaje !== 'embarcar') { if (!PRISA) await p.click('#go'); await p.waitForFunction(() => document.getElementById('start').hidden, null, { timeout: 45000 });
      if (op.cine) { if (+op.cine) { await p.waitForTimeout(op.cine * 1000); await p.keyboard.press('Escape'); } await p.waitForFunction(() => !document.querySelector('#mk-intro, .mki-fundido'), null, { timeout: 90000 }); } await p.waitForTimeout(ESPERA * 1000); } // ya a bordo, y con sus propios paneles vistos
    if (op.css) await p.addStyleTag({ content: op.css });
    if (GRAPHITE) for (const e of JSON.parse((await b.stopTracing()).toString()).traceEvents) if (PROGRAMA.test(e.name)) sabidos.add(clave(e));
    await b.startTracing(p, { categories: CAT }); const ens = await p.evaluate(() => ({ cajas: window.__cajas, sabe: localStorage.getItem('malkevnia.paneles') })), d = await p.evaluate(entrar, [viaje, MIRA, ABORDO[viaje], op.enlace, PRISA, op.cine]), crudo = (await b.stopTracing()).toString(); if (op.traza) fs.writeFileSync(op.traza, crudo); if (op.foto) await p.screenshot({ path: op.foto });
    const l = programas(JSON.parse(crudo).traceEvents), vista = l.filter((x) => x.t > 0); if (GRAPHITE) for (const x of l) if (x.t <= 0) sabidos.add(x.clave); const otraVez = vista.filter((x) => sabidos.has(x.clave)), suma = (l) => Math.round(l.reduce((n, x) => n + x.ms, 0));
    console.log(`■ ${viaje}${op.enlace && /^(ir|embarcar)$/.test(viaje) ? ' ' + op.enlace : ''} (${/GraphitePipelineUse|createGraphicsPipeline/.test(crudo) ? 'Graphite' : 'Ganesh'})${d.bien ? ` · listo a los ${s(d.listo)} s, y la cortina se abre a los ${s(d.tarda)}` : ' · NO se ha abierto en 45 s'} · detrás de la cortina: ${l.length - vista.length} · a la vista: ${vista.length} programas${vista.length ? ` (${reparto(vista)})` : ''}, ${suma(vista)} ms${otraVez.length ? ` · ${otraVez.length} repetidos, ${suma(otraVez)} ms` : ''}${op.cine && viaje === 'embarcar' ? d.vuelta ? ` · al puente a los ${s(d.vuelta)} s` : ' · la cinemática no ha acabado' : ''}`);
    if (process.env.DETALLE) { const cs = []; for (const [t, q, x] of ens.cajas) if (q === 'pone') cs.push([t, null, x]); else if (cs.length) cs.at(-1)[1] = t; console.log('   ensayos: ' + cs.map(([a, z, x]) => `«${x}» a los ${s(a)} s, ${z ? Math.round(z - a) + ' ms' : 'sin quitar'}`).join(' · ') + ' · acabados: ' + (Object.keys(JSON.parse(ens.sabe || '{}')).filter((k) => k !== 'version').join(', ') || 'ninguno'));
      let u = null; for (const x of d.aparece) { const k = Math.round(x[0] / 50) * 50; if (k !== u) { u = k; process.stdout.write(`\n      ${k} ms: `); } process.stdout.write(`${x[1]}(${x[2]}) `); } console.log(""); for (const x of l) console.log("      programa " + Math.round(x.t) + " ms " + x.de + " " + x.ms.toFixed(1) + ' ' + x.que); }
    const golpes = []; for (const x of vista) { const g = golpes.at(-1); if (g && x.t - g.at(-1).t - g.at(-1).ms < 120) g.push(x); else golpes.push([x]); }
    for (const g of golpes) { const quien = [...new Set(d.aparece.filter(([t]) => t > g[0].t - 160 && t <= g.at(-1).t + 5).map((x) => `${x[1]} (${x[2]})`))]; console.log(`   a los ${s(g[0].t)} s: ${g.length} en ${Math.round(g.at(-1).t + g.at(-1).ms - g[0].t)} ms · ${reparto(g)}${quien.length ? ' · justo antes aparece ' + quien.slice(0, 7).join(', ') + (quien.length > 7 ? ` y ${quien.length - 7} más` : '') : ''}`); for (const q of new Set(g.map((x) => x.que && x.que + (sabidos.has(x.clave) ? ' · repetido' : '')).filter(Boolean))) console.log(`      ${q}`); }
    if (VUELCO) for (const x of fuentes(VUELCO, d.abre)) console.log(`      fuente a los ${Math.round(x.t)} ms ${x.f} · ${x.de}`);
  } finally { await b.close(); }
}
srv.close(); process.exit(0);
