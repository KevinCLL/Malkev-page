// Cuadros negros al cambiar el tamaño de la ventana, en cualquier modo de la nave.
//
//   NODE_PATH=<donde esté playwright> node ventana.cjs <url de la nave> [enlace corto…]
//   node ventana.cjs http://localhost:8810/index.html nave vuelo sistema atlas orbitas museo-verdanza superficie universo-izaro
//
// Darle tamaño a un lienzo lo borra, aunque sea el que ya tenía (`renderer.setPixelRatio` lo hace). Si eso pasa con el fotograma ya
// pintado, el navegador lo enseña vacío: un cuadro negro que dura un fotograma. Ocurre al final de un requestAnimationFrame o en un
// ResizeObserver, que avisa después de pintar: pantalla completa, girar el móvil o arrastrar el borde de la ventana.
// Aquí se cambia la ventana ocho veces en cada modo y se cuenta cuántas acaba el fotograma con un lienzo 3D borrado y sin volver a pintar.
// Usa los fotogramas del navegador: con los avanzados a mano (visita.cjs) no vale, porque cada función recibe una hora distinta.
const { chromium } = require('playwright');
(async () => {
  const [url, ...pedidos] = process.argv.slice(2), modos = pedidos.length ? pedidos : ['nave', 'vuelo', 'sistema', 'atlas', 'orbitas', 'museo-verdanza', 'superficie', 'universo-izaro'];
  let mal = 0;
  for (const modo of modos) {
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    try {
      const cx = await b.newContext({ viewport: { width: 760, height: 440 }, deviceScaleFactor: 1 }), pg = await cx.newPage();
      await pg.addInitScript(() => {
        // la nave coge el ratón, y sin ventana Chromium inventa miles de movimientos por segundo: la prueba se quedaba colgada a ratos
        Element.prototype.requestPointerLock = function () {};
        try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); } catch { /* sin almacenamiento */ }
        const L = window.__ventana = { ultimo: new Map(), borrados: {}, cambios: {} }, P = HTMLCanvasElement.prototype, G = WebGL2RenderingContext.prototype, pedir = P.getContext;
        P.getContext = function (t, ...a) { const c = pedir.call(this, t, ...a); if (c && /webgl/.test(t)) this.__gl = c; return c; };
        const nombre = (c) => (c.closest('[id]')?.id || '') + '/' + (c.id || c.className || 'canvas'), suma = (o, k) => { o[k] = (o[k] || 0) + 1; };
        for (const k of ['width', 'height']) { const d = Object.getOwnPropertyDescriptor(P, k); Object.defineProperty(P, k, { ...d, set(v) { if (this.__gl && this.isConnected) { L.ultimo.set(this, 'borrado'); if (k === 'width') suma(L.cambios, nombre(this)); } d.set.call(this, v); } }); }
        for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const f = G[k]; G[k] = function (...a) { if (L.ultimo.get(this.canvas) === 'borrado' && !this.getParameter(this.DRAW_FRAMEBUFFER_BINDING)) L.ultimo.set(this.canvas, 'pintado'); return f.apply(this, a); }; }
        // lo que se pide desde un fotograma con setTimeout se atiende cuando ese fotograma ya está en la pantalla
        const raf = window.requestAnimationFrame.bind(window), mira = () => { raf(mira); setTimeout(() => { for (const [c, e] of L.ultimo) if (e === 'borrado') { L.ultimo.set(c, 'visto'); if (c.isConnected && c.getBoundingClientRect().width > 40 && getComputedStyle(c).visibility !== 'hidden') suma(L.borrados, nombre(c)); } }, 0); }; raf(mira);
      });
      pg.on('pageerror', (e) => console.log('excepción', e.message.slice(0, 200)));
      await pg.goto(url + '?intro=0' + (modo === 'nave' ? '' : '#' + modo), { waitUntil: 'load', timeout: 90000 }); await pg.waitForFunction(() => window.Malkevnia?.loaded || window.Malkevnia?.preparada, null, { timeout: 120000 }); await pg.evaluate(() => Promise.race([window.Malkevnia.preparada, new Promise((r) => setTimeout(r, 90000))]));
      await pg.click('#go'); await pg.waitForTimeout(1000);
      if (modo !== 'nave') await pg.waitForFunction(() => window.Malkevnia?.modos?.actual && window.Malkevnia.modos.actual !== 'nave', null, { timeout: 90000 });
      await pg.waitForTimeout(12000); await pg.evaluate(() => { __ventana.borrados = {}; __ventana.cambios = {}; });
      for (const [width, height] of [[740, 430], [700, 400], [680, 440], [760, 440], [640, 400], [760, 440], [720, 420], [760, 440]]) { await pg.setViewportSize({ width, height }); await pg.waitForTimeout(900); }
      const r = await pg.evaluate(() => { const B = { ...__ventana.borrados }; if (window.Malkevnia.modos.actual !== 'nave') delete B['c/c']; return { modo: window.Malkevnia.modos.actual, cambios: __ventana.cambios, borrados: B }; });   // en otro modo, el lienzo de la nave está detrás y no se ve
      const n = Object.values(r.borrados).reduce((s, x) => s + x, 0); mal += n; console.log((n ? 'FALLO ' : 'ok    ') + modo.padEnd(16), n, 'en negro', JSON.stringify(r));
    } catch (e) { mal++; console.log('FALLO ' + modo, e.message.slice(0, 200)); }
    await b.close();
  }
  process.exit(mal ? 1 : 0);
})();
