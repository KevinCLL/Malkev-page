// Lo que en Windows no se pinta y no da error: Direct3D rechaza la orden y solo queda un aviso en la consola (los que empiezan por «[.WebGL»). También los avisos del compilador (X4008…).
//   node mudos.cjs nave [viaje …]              la nave entera (PUERTO=8941), a ultra y en una ventana pequeña: embarca, entra en cada viaje y lista los avisos nuevos. Sin viajes, todos
//   node mudos.cjs carto <carpeta> [semilla …]  la cartografía suelta, con los mundos exóticos. Sin semillas, los veinte destinos
// SEG=10: cuánto se queda en cada sitio. DEPURAR=1: además, lo que dice el compilador de cada programa (X4008: división por cero…) y la línea de HLSL de la que se queja
// En Linux no sale casi nada: hay que correrlo en Windows (ver README)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const T3 = path.join(__dirname, 'node_modules/three');
const [que = 'nave', ...resto] = process.argv.slice(2), E = process.env, SEG = +(E.SEG || (que === 'nave' ? 10 : 3));
const VIAJES = ['puente', 'universo', 'vuelo', 'superficie', 'atlas', 'orbitas', 'paseo', 'museo-verdanza', 'sistema-gargantua', 'sistema-itaca'];
(async () => {
  const browser = await chromium.launch(require('./navegador.cjs')); const t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(0) + ' s';
  let avisos = new Map(), hlsl = new Map(); const corto = (t) => t.replace(/0x[0-9a-f]+/g, '·').replace(/\(\d+,[\d-]+\)/g, '(línea)').slice(0, 300);
  const abre = async () => {
    const page = await browser.newPage({ viewport: { width: +(E.W || 480), height: +(E.H || 270) } });
    page.on('console', (m) => { const t = m.text(); if (t.startsWith('[hlsl] ')) hlsl.set(t.slice(7), (hlsl.get(t.slice(7)) || 0) + 1); else if (['error', 'warning'].includes(m.type()) && !/404|ERR_FAILED|GPU stall|KHR_parallel|AudioContext/.test(t)) { const k = corto(t); avisos.set(k, (avisos.get(k) || 0) + 1); } }); page.on('pageerror', (e) => avisos.set('excepción: ' + corto(e.message), 1));
    await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => { const f = path.join(T3, new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')); r.fulfill({ path: f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); }); await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    if (E.DEPURAR) await page.addInitScript(() => {
      window.MALKEVNIA_DEPURAR = true; const P = WebGL2RenderingContext.prototype, pide = P.getProgramInfoLog;
      P.getProgramInfoLog = function (p) {
        const t = pide.call(this, p) || '', vistas = new Set();
        for (const [, l, x] of t.matchAll(/\((\d+),[\d-]+\): \w+ (X\d+)/g)) if (!vistas.has(l + x)) { vistas.add(l + x);
          for (const s of this.getAttachedShaders(p)) { const todo = this.getExtension('WEBGL_debug_shaders')?.getTranslatedShaderSource(s) || '', i = todo.indexOf('HLSL BEGIN'), h = (i < 0 ? todo : todo.slice(todo.indexOf('\n\n', i) + 2)).split('\n');
            let f = +l; while (f > 0 && !/^\w[\w ]* \w+\(.*\)\s*$/.test(h[f])) f--;
            console.log(`[hlsl] ${x} ${this.getShaderParameter(s, this.SHADER_TYPE) === this.FRAGMENT_SHADER ? 'fragmentos' : 'vértices'} · en ${(h[f] || '?').slice(0, 160)}\n` + h.slice(+l - 4, +l + 2).map((r) => '        | ' + r.slice(0, 200)).join('\n')); } }
        return t;
      };
    });
    return page;
  };
  const lista = (donde, extra = '') => { console.log(`${T()} ${donde}${extra}: ${avisos.size ? '' : 'ningún aviso'}`); for (const [t, n] of [...avisos].sort((a, b) => b[1] - a[1])) console.log(`    ×${n} ${t}`); avisos = new Map(); for (const [t, n] of hlsl) console.log(`    ×${n} ${t}`); hlsl = new Map(); };
  if (que === 'nave') for (const v of resto.length ? resto : VIAJES) {
    const page = await abre(); await page.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.reject(new DOMException('no', 'NotAllowedError')); localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'ultra', dinamica: false })); window.__ev = []; for (const n of ['loaded', 'start', 'modeready']) addEventListener('malkevnia:' + n, (e) => __ev.push([n, e.detail?.mode ?? null])); });
    try {
      await page.goto(`http://localhost:${E.PUERTO || 8941}/index.html?intro=0#${v}`); await page.waitForFunction(() => __ev.some((e) => e[0] === 'loaded'), null, { timeout: 90000 }); await page.evaluate(() => Promise.race([Malkevnia.preparada, new Promise((r) => setTimeout(r, 60000))]));
      if (v === 'puente' || E.TODO) lista('cargar la nave'); else avisos = new Map();          // lo de la nave se cuenta una vez
      await page.evaluate(() => document.getElementById('go').click()); if (v !== 'puente') await page.waitForFunction(() => Malkevnia.modos?.actual && Malkevnia.modos.actual !== 'nave', null, { timeout: 60000 }).catch(() => console.log('    no se abre'));
      await page.waitForTimeout(SEG * 1000); lista(v, ` (${await page.evaluate(() => `${Malkevnia.modos?.actual} · ${Malkevnia.renderer.info.programs.length} programas`)})`);
    } catch (e) { console.log(`${T()} ${v}: FALLO ${e.message.split('\n')[0]}`); lista(v); }
    await page.close();
  } else {
    const [mod = 'sistemas-estelares', ...sem] = resto, page = await abre(); await page.goto(`http://localhost:${E.PUERTO || 8931}/test.html?nave=1&exo=1&mod=${mod}&c=alta#malkevnia`); await page.waitForFunction(() => window.listo && visor.sistema);
    const todas = sem.length ? sem : await page.evaluate(async (m) => (await import(`./modulos/${m}/destinos.js`)).DESTINOS.map((d) => d.semilla ?? d.seed ?? d[0]), mod);
    for (const s of todas) { await page.evaluate(async ([s, seg]) => { const pausa = (n) => new Promise((r) => setTimeout(r, n)); visor.cargar(s); while (visor.root.classList.contains('saltando') || !visor.sistema.time) await pausa(20); await pausa(seg * 1000); }, [s, SEG]); lista(s); }
  }
  await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });
