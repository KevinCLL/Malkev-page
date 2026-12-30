// alterna.cjs · Un cambio de dibujo que no se debe notar, puesto y quitado en la misma página y en el mismo instante: si la imagen sale idéntica y lo que tarda la tarjeta en cada fotograma.
//   BANDERA=__junta NIVEL=alto node pruebas/alterna.cjs URL        la nave servida tiene que mirar window[BANDERA]: con true hace lo de antes; con false, lo nuevo
//   SITIOS=puente,biblioteca,vuelo,paseo,sistema-duna… · VECES=8 (fotogramas de cada forma, alternados; 0, solo la imagen) · ANCHO, ALTO · MOVIL=1 · NAVEGADOR y CON_VENTANA, con otro-navegador.cjs
const { chromium, devices } = require('playwright'), E = process.env, NIVEL = E.NIVEL || 'alto', B = E.BANDERA || '__junta', VECES = +(E.VECES ?? 8), url = process.argv.slice(2).find(x => /^https?:/.test(x));
const SITIOS = (E.SITIOS || 'puente,biblioteca,camarote,maquinas,pasillo,superficie,museo-thalassa,vuelo,universo-izaro,paseo,sistema-duna,orbitas,atlas').split(','), A_BORDO = new Set(['puente', 'biblioteca', 'camarote', 'maquinas', 'pasillo', 'recreativa', 'proyeccion', 'bitacora', 'juegos', 'ordenador', 'esclusa']);
const orden = l => [...l].sort((a, b) => a - b), med = l => l.length ? orden(l)[l.length >> 1] : NaN, f2 = x => x.toFixed(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext(E.MOVIL ? { ...devices['Pixel 7'], locale: 'es-ES' } : { viewport: { width: +E.ANCHO || 640, height: +E.ALTO || 360 }, locale: 'es-ES' })).newPage(); p.on('pageerror', e => console.log('EXCEPCIÓN', e.message.slice(0, 200))); p.setDefaultTimeout(300000);
  await p.addInitScript(([n, B]) => {
    window[B] = true; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: n, dinamica: false })); localStorage.setItem('malkevnia.intro.v1', JSON.stringify({ modo: 'nunca', vista: '2026-12-29T00:00:00Z' })); } catch { /* sin almacenamiento */ }
    const nat = requestAnimationFrame.bind(window), qui = cancelAnimationFrame.bind(window), ahora = performance.now.bind(performance), fecha = Date.now.bind(Date), azar = Math.random, cola = new Map(); let id = 0, mano = false, quieto = 0, dia = 0;
    window.requestAnimationFrame = f => { if (!mano) return nat(f); cola.set(++id, f); return -id; }; window.cancelAnimationFrame = i => { if (i < 0) cola.delete(-i); else qui(i); };
    performance.now = () => quieto || ahora(); Date.now = () => dia || fecha(); window.__ahora = ahora;
    window.__mano = si => { mano = si; quieto = si ? ahora() : 0; dia = si ? fecha() : 0; Math.random = si ? () => 0.5 : azar; if (!si) { const l = [...cola.values()]; cola.clear(); for (const f of l) nat(f); } };
    window.__uno = () => { const l = [...cola.values()]; cola.clear(); for (const f of l) f(performance.now()); };
  }, [NIVEL, B]);
  await p.goto(url + '?intro=0', { waitUntil: 'commit' }); await p.waitForFunction(() => window.Malkevnia?.preparada); await p.evaluate(() => window.Malkevnia.preparada); await p.click('#go'); await p.waitForFunction(() => document.getElementById('start').hidden); await p.waitForTimeout(4000);
  let mal = 0, con = 0, sin = 0;
  for (const s of SITIOS) {
    const viaje = !A_BORDO.has(s); await p.evaluate(s => { if (s === 'superficie') Malkevnia.bus.emit('destino', { modo: s, id: null }); else Malkevnia.ir(s); }, s); if (viaje) await p.waitForFunction(() => Malkevnia.modos.actual !== 'nave'); await p.waitForTimeout(+E.ESPERA || (viaje ? 9000 : 5000));
    const r = await p.evaluate(async ([B, veces]) => {
      const respira = () => new Promise(r => setTimeout(r, 0)), lienzos = [...document.querySelectorAll('canvas')].filter(c => c.getClientRects().length && c.width > 300).map(c => [c, c.getContext('webgl2')]).filter(x => x[1]), g = (lienzos.find(([c]) => c.closest('.mk-modo, #uniWrap')) || lienzos.find(([c]) => c === Malkevnia.renderer.domElement) || lienzos[0])[1], w = g.drawingBufferWidth, h = g.drawingBufferHeight, px = new Uint8Array(4);
      const lee = (n, a, b, B) => { g.bindFramebuffer(g.READ_FRAMEBUFFER, null); g.readPixels(0, 0, n, a, g.RGBA, g.UNSIGNED_BYTE, B); }, foto = () => { window.__uno(); const B = new Uint8Array(w * h * 4); lee(w, h, 0, B); return B; }, acaba = () => lee(1, 1, 0, px);
      // cuántas veces por fotograma se junta la profundidad
      const blit = g.blitFramebuffer; let hondas = 0, juntas = 0; g.blitFramebuffer = function (...a) { juntas++; if (a[8] & g.DEPTH_BUFFER_BIT) hondas++; return blit.apply(g, a); };
      window.__mano(true); for (let i = 0; i < 6; i++) { window.__uno(); acaba(); await respira(); }
      // con el reloj parado, algo aún cambia de un fotograma a otro (lo que cuenta fotogramas): se mira qué valores toma cada píxel con lo de antes, y cuántos se salen de ahí, otra vez con lo de antes y con lo nuevo
      const lo = new Uint8Array(w * h * 4).fill(255), hi = new Uint8Array(w * h * 4), N = 8; let b2; const tanda = async si => { window[B] = si; window.__uno(); await respira(); const peor = new Uint8Array(w * h); for (let k = 0; k < N; k++) { b2 = foto(); for (let i = 0, j = 0; j < peor.length; i += 4, j++) for (let c = i; c < i + 3; c++) { const d = b2[c] < lo[c] ? lo[c] - b2[c] : b2[c] > hi[c] ? b2[c] - hi[c] : 0; if (d > peor[j]) peor[j] = d; } if (si === 'mide') for (let c = 0; c < b2.length; c++) { if (b2[c] < lo[c]) lo[c] = b2[c]; if (b2[c] > hi[c]) hi[c] = b2[c]; } await respira(); } let n = 0, m = 0; for (const d of peor) { if (d) n++; if (d > m) m = d; } return [n, m]; }, cuenta = async si => { window[B] = si; window.__uno(); hondas = juntas = 0; window.__uno(); await respira(); return [juntas, hondas]; };
      await tanda('mide'); await tanda('mide'); const igual = await tanda(true), cambia = await tanda(false), igual2 = await tanda(true), antes = await cuenta(true), luego = await cuenta(false); window[B] = true; delete g.blitFramebuffer;
      const T = { true: [], false: [] }; for (let i = 0; i < veces * 2; i++) { const si = i % 4 === 0 || i % 4 === 3; window[B] = si; const t = window.__ahora(); window.__uno(); acaba(); T[si].push(window.__ahora() - t); await respira(); } window[B] = true; window.__mano(false);
      let vivo = 0; for (let i = 0; i < b2.length; i += 4 * 97) vivo = Math.max(vivo, b2[i], b2[i + 1], b2[i + 2]);
      return { modo: Malkevnia.modos.actual, w, h, igual, igual2, cambia, antes, luego, vivo, T };
    }, [B, VECES]);
    const suyo = Math.max(r.igual[0], r.igual2[0]), ok = r.cambia[0] <= suyo * 1.3 + (suyo ? 20 : 0) && r.vivo > 8; if (!ok) mal++; const a = med(r.T.true), z = med(r.T.false); con += a || 0; sin += z || 0;
    console.log(ok ? '✓' : '✗ FALLA', s.padEnd(15), `${r.modo} ${r.w}×${r.h} · píxeles distintos: ${r.cambia[0]} (hasta ${r.cambia[1]}); sin cambiar nada, ${r.igual[0]} y ${r.igual2[0]} (hasta ${Math.max(r.igual[1], r.igual2[1])}) · juntas por fotograma ${r.antes[0]} (${r.antes[1]} con profundidad) → ${r.luego[0]} (${r.luego[1]})${VECES ? ` · ${f2(a)} → ${f2(z)} ms (${f2(z - a)})` : ''}`);
    if (viaje) { await p.evaluate(() => { Malkevnia.ir('puente'); }); await p.waitForFunction(() => Malkevnia.modos.actual === 'nave'); await p.waitForTimeout(2500); }
  }
  if (VECES) console.log(`en total ${f2(con)} → ${f2(sin)} ms`); console.log(mal ? `FALLOS: ${mal}` : 'TODO BIEN'); await b.close();
})().catch(e => { console.error('ERROR', e.message.slice(0, 600)); process.exit(1); });
