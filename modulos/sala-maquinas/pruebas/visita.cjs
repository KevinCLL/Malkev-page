// Visita guiada con capturas: recorre la nave con los fotogramas bajo control.
//
//   node humo/visita.cjs <url> [--out dir] [--preset bajo|medio|alto|ultra] [--movil] [--ancho 1280] [--alto 720]
//                        [--salas puente,cine…] [--giros 0,180] [--fotogramas 4] [--guion fichero.cjs] [--sin-captura]
//                        [--preset auto --gpu "Intel UHD Graphics" --equipo bajo] [--con-intro]     (--movil con --ancho 750 --alto 340: en horizontal)
//                        [--hash modo=vuelo]  abre con ese enlace directo
//                        [--antes fichero.js]  lo mete en la página antes que nada (humo/sondas/)
//                        [--pila "texto"]  imprime la pila de los avisos de consola que lo contengan
//                        [--medir]  con el nivel fijo, hace también el paseo a escondidas de antes de embarcar, que por
//                                   software se salta: es como lo encuentra quien tiene tarjeta gráfica
//
// SwiftShader tarda segundos por fotograma, así que aquí requestAnimationFrame no corre solo: se encola y se
// avanza a mano (`pasos(n)`). Las capturas salen al momento y con la calidad que se pida, no con la que aguante
// la máquina de pruebas. `--guion` ejecuta un módulo CommonJS `async ({ page, foto, pasos, espera }) => {}`
// después de embarcar, para comprobar una interacción concreta. `--sin-captura` imita a los navegadores y visores
// que no dejan capturar el ratón.
const { chromium, devices } = require('/opt/node-tools/node_modules/playwright');
const path = require('path'), fs = require('fs');
const a = process.argv.slice(2);
const op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : (a[i + 1] ?? true); };
// la cinemática sale la primera vez en cada navegador, y aquí siempre lo es: se quita salvo con --con-intro
const url = (u => { const x = new URL(u); if (!x.searchParams.has('intro') && !process.argv.includes('--con-intro')) x.searchParams.set('intro', '0'); if (op('hash', null)) x.hash = op('hash'); return x.href; })(a.find(x => /^https?:/.test(x)) || 'http://localhost:8810/index.html');
const out = path.resolve(op('out', path.join(__dirname, 'visita')));
const preset = op('preset', 'alto'), movil = a.includes('--movil');
const ancho = +op('ancho', 1280), alto = +op('alto', 720);
const salas = op('salas', null), giros = String(op('giros', '0')).split(',').map(Number), guion = op('guion', null), nf = +op('fotogramas', 4);
fs.mkdirSync(out, { recursive: true });
const t0 = Date.now(), seg = () => ((Date.now() - t0) / 1000).toFixed(1) + ' s';

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext(movil ? { ...devices[process.env.APAISADO ? 'Pixel 7 landscape' : 'Pixel 7'], deviceScaleFactor: 1.5, locale: 'es-ES', ...(a.includes('--ancho') ? { viewport: { width: ancho, height: alto } } : {}) } : { viewport: { width: ancho, height: alto }, deviceScaleFactor: 1, locale: 'es-ES' });
  const page = await ctx.newPage();
  // Three.js de la máquina: las pruebas no dependen de la red
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', r => r.fulfill({ path: path.join(__dirname, '../node_modules/three/', new URL(r.request().url()).pathname.split('three@0.160.0/')[1]), headers: { 'access-control-allow-origin': '*' } }));
  await page.route(/fonts\.g(oogleapis|static)\.com/, r => r.abort());
  const logs = new Map();
  const apunta = t => logs.set(t, (logs.get(t) || 0) + 1);
  page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GL Driver Message|GPU stall/.test(m.text())) apunta(m.type() + ': ' + m.text().slice(0, 400)); });
  page.on('pageerror', e => apunta('excepción: ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
  page.on('response', r => { if (r.status() >= 400) apunta('http ' + r.status() + ' ' + r.url()); });
  // --preset auto: como un visitante cualquiera. --gpu "NVIDIA GeForce RTX 3090" hace creer que hay esa tarjeta; --equipo alto, que en la
  // última visita aguantó ese nivel
  await page.addInitScript(([p, equipo, medir, gpu]) => {
    try {
      if (medir) window.MALKEVNIA_MEDIR = true;
      if (p !== 'auto') localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: p, dinamica: false }));
      if (gpu) { const P = WebGL2RenderingContext.prototype, g = P.getParameter; P.getParameter = function (k) { return k === 0x9246 ? `ANGLE (Prueba, ${gpu} Direct3D11 vs_5_0 ps_5_0, D3D11)` : k === 0x9245 ? 'Google Inc. (Prueba)' : g.call(this, k); }; }
      if (equipo && !localStorage.getItem('malkevnia.equipo.v2')) localStorage.setItem('malkevnia.equipo.v2', JSON.stringify({ [`${gpu || 'SwiftShader'} @${Math.log2(innerWidth * innerHeight * devicePixelRatio ** 2 / 1e6).toFixed(2)}`]: { nivel: equipo, escala: 1, t: Date.now() } }));
    } catch { /* sin almacenamiento */ }
    // cola de fotogramas: nadie pinta hasta que se piden pasos
    const cola = new Map(); let id = 0, libre = false;
    const nativo = window.requestAnimationFrame.bind(window), cancela = window.cancelAnimationFrame.bind(window);
    window.requestAnimationFrame = f => { if (libre) return nativo(f); cola.set(++id, f); return -id; };
    window.cancelAnimationFrame = i => { if (i < 0) cola.delete(-i); else cancela(i); };
    // Avanzados a mano, los fotogramas no esperan a la tarjeta gráfica: por software se quedan en cola con todo lo que suben y el
    // navegador llega a 7 GB. Leer un píxel después de cada uno obliga a que termine antes de pedir el siguiente.
    const px = new Uint8Array(4), alDia = () => { const g = window.Malkevnia?.renderer?.getContext?.(); if (!g?.readPixels || !g.READ_FRAMEBUFFER || g.isContextLost()) return; const f = g.getParameter(g.READ_FRAMEBUFFER_BINDING); g.bindFramebuffer(g.READ_FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); g.bindFramebuffer(g.READ_FRAMEBUFFER, f); };
    window.__pasos = async n => { for (let k = 0; k < n; k++) { const l = [...cola.values()]; cola.clear(); for (const f of l) try { f(performance.now()); } catch (e) { console.error('fotograma: ' + (e?.stack || e)); } if (!window.__sinEsperar) alDia(); await new Promise(r => setTimeout(r, 0)); } return cola.size; };
    window.__libre = v => { libre = v; if (v) { const l = [...cola.values()]; cola.clear(); for (const f of l) nativo(f); } };
    window.__ev = [];
    const od = window.dispatchEvent.bind(window);
    // copia corta del detalle de cada evento; JSON.stringify solo ya no sirve: una textura se pone a serializarse entera (toJSON)
    const llano = (v, n = 0) => { if (v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v; if (n > 3 || v.isObject3D || v.isTexture || v.isMaterial || v.isBufferGeometry || v.isWebGLRenderer || v instanceof Node || v instanceof Event) return '·'; if (Array.isArray(v)) return v.slice(0, 12).map(x => llano(x, n + 1)); const o = {}; for (const k of Object.keys(v).slice(0, 24)) o[k] = llano(v[k], n + 1); return o; };
    window.dispatchEvent = e => { if (e.type?.startsWith('malkevnia:')) { let d = null; try { d = llano(e.detail); } catch { d = '…'; } window.__ev.push([e.type.slice(10), JSON.stringify(d)?.slice(0, 200)]); } return od(e); };
  }, [preset, op('equipo', null), a.includes('--medir'), op('gpu', null)]);
  if (op('antes', null)) await page.addInitScript({ path: path.resolve(op('antes')) });
  if (process.env.ESTRICTO) await page.addInitScript({ path: path.join(__dirname, 'estricto.js') });   // sombreadores que fallan como en una tarjeta de verdad
  if (a.includes('--sin-captura')) await page.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.reject(new DOMException('no permitido', 'NotAllowedError')); });
  // --pila "texto": de dónde sale un aviso de consola que contenga ese texto
  if (op('pila', null)) await page.addInitScript(b => { window.__pilas = []; for (const k of ['warn', 'error']) { const f = console[k].bind(console); console[k] = (...a) => { const t = a.map(String).join(' '); if (t.includes(b)) { const s = (new Error().stack || '').split('\n').slice(2, 11).join('\n'), q = window.__pilas.find(p => p.s === s); if (q) q.n++; else window.__pilas.push({ n: 1, t: t.slice(0, 160), s }); } f(...a); }; } }, op('pila'));
  const pasos = n => page.evaluate(n => window.__pasos(n), n);
  const espera = ms => page.waitForTimeout(ms);
  const foto = async nombre => { const f = path.join(out, nombre + '.png'); await page.screenshot({ path: f, timeout: 90000 }); console.log(seg(), 'foto', nombre); return f; };

  await page.goto(url, { waitUntil: 'load', timeout: 90000 });
  // la carga necesita algún fotograma suelto (módulos que esperan a rAF)
  for (let i = 0; i < 120; i++) { if (await page.evaluate(() => window.__ev.some(e => e[0] === 'loaded') || (!window.MALKEVNIA_EXTRA && window.Malkevnia?.loaded))) break; await pasos(1); await espera(250); }
  console.log(seg(), 'cargada', JSON.stringify(await page.evaluate(() => ({ fallos: window.Malkevnia?.failed, estado: document.getElementById('loadStatus')?.textContent, lista: [...document.querySelectorAll('#mk-carga-lista li')].map(l => (l.className || 'cargando') + ':' + l.textContent) }))));
  // la nave se prepara detrás de la pantalla de inicio (arranque.js): hasta entonces EMBARCAR solo toma nota
  for (let i = 0; i < 300; i++) { if (await page.evaluate(() => Promise.race([(window.Malkevnia?.preparada || Promise.resolve()).then(() => true), new Promise(r => setTimeout(() => r(false), 60))]))) break; await espera(200); }
  console.log(seg(), 'preparada', JSON.stringify(await page.evaluate(() => window.Malkevnia?.preparada)));
  await pasos(3); await page.evaluate(() => { document.getElementById('c').style.transition = 'none'; }); await foto('00-inicio');
  await page.click('#go'); await pasos(2); await espera(300);
  await page.evaluate(() => { const f = document.getElementById('fade'); if (f) f.style.transition = 'none'; });

  // cuenta un fotograma completo de la nave (con composer, render.calls solo guarda el último pase)
  const info = () => page.evaluate(async () => { const r = window.Malkevnia.renderer.info, auto = r.autoReset; r.autoReset = false; r.reset(); await window.__pasos(1); r.autoReset = auto; return { llamadas: r.render.calls, triangulos: r.render.triangles, geometrias: r.memory.geometries, texturas: r.memory.textures, programas: r.programs?.length }; });
  if (guion) await require(path.resolve(guion))({ page, foto, pasos, espera, info, seg, movil });
  else {
    const lista = await page.evaluate(s => (window.Malkevnia.layout?.rooms || []).filter(r => !s || s.split(',').includes(r.id)).map(r => [r.id, r.spawn]), salas);
    for (const [id, sp] of lista) for (const g of giros) {
      await page.evaluate(([x, z, yaw]) => { const M = window.Malkevnia; M.teleport(x, z, yaw); M.player.pitch = 0; }, [sp.x, sp.z, sp.yaw + g * Math.PI / 180]);
      await pasos(nf); await espera(150);
      const i = await info();
      await foto(`sala-${id}${g ? '-' + g : ''}`);
      console.log('   ', id, g, JSON.stringify(i), await page.evaluate(() => document.getElementById('prompt')?.hidden === false ? document.getElementById('prompt').textContent.trim() : '—'));
    }
  }
  console.log('eventos', (await page.evaluate(() => window.__ev.map(e => e[0]))).join(','));
  console.log(`AVISOS (${logs.size}):`); for (const [t, n] of logs) console.log(`  ×${n} ${t}`);
  for (const p of await page.evaluate(() => window.__pilas || [])) console.log(`PILA ×${p.n} ${p.t}\n${p.s}`);
  await browser.close();
  console.log(seg(), 'fin');
})().catch(e => { console.error('ERROR', e); process.exit(1); });
