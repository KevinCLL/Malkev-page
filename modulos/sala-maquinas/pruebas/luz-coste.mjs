// Lo que cuesta pintar la nave con los materiales en el programa común de la luz (iluminacion/comun.js) y con cada uno por su cuenta: el pase de
// la escena, en el mismo fotograma, con el reloj parado y alternando las dos formas. Con la tarjeta de verdad da milisegundos de verdad.
//
//   node pruebas/luz-coste.mjs <carpeta de la nave[+encima…]> [--nivel ultra] [--salas juegos,puente] [--giros 0,180] [--ancho 1280 --alto 720]
//                              [--vueltas 8] [--angle d3d11] [--ventana 1] [--three <carpeta>]
//
// Dos relojes: lo que dice la tarjeta (EXT_disjoint_timer_query_webgl2, si la hay) y lo que tarda la página en recibir un píxel del resultado.
import { servir, abrir, chromium, WINDOWS } from './navegador.mjs';
const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; }, nivel = op('nivel', 'ultra'), W = +op('ancho', 1280), H = +op('alto', 720), vueltas = +op('vueltas', 8);
const con = async () => {
  if (!op('angle', '')) return abrir({ ventana: !!op('ventana', '') });
  for (const channel of WINDOWS ? ['chrome', 'msedge', undefined] : [undefined]) try { return await chromium.launch({ channel, headless: !op('ventana', ''), args: ['--use-angle=' + op('angle'), '--ignore-gpu-blocklist'] }); } catch (e) { if (!channel) throw e; }
};
const S = await servir(a[0].split('+'), { three: op('three', '') }), nav = await con(), page = await (await nav.newContext({ viewport: { width: W, height: H }, locale: 'es-ES' })).newPage(); page.on('pageerror', e => console.log('ERROR', e.message));
await page.addInitScript(nivel => {
  window.MALKEVNIA_DEPURAR = true; Element.prototype.requestPointerLock = async () => {};      // sin ventana, Chromium inventa miles de movimientos de ratón por segundo si lo consigue
  try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: nivel, dinamica: false })); } catch { /* sin almacén */ }
  const real = performance.now.bind(performance), dreal = Date.now.bind(Date); let quieto = null; window.__quieto = v => { quieto = v ? [real(), dreal()] : null; }; window.__reloj = real;
  performance.now = () => (quieto ? quieto[0] : real()); Date.now = () => (quieto ? quieto[1] : dreal());
  const cola = new Map(), nativo = window.requestAnimationFrame.bind(window), cancela = window.cancelAnimationFrame.bind(window); let id = 0, libre = true;
  window.requestAnimationFrame = f => { if (libre) return nativo(f); cola.set(++id, f); return -id; }; window.cancelAnimationFrame = i => { if (i < 0) cola.delete(-i); else cancela(i); };
  window.__a_mano = () => { libre = false; }; window.__pasos = async n => { for (let k = 0; k < n; k++) { const l = [...cola.values()]; cola.clear(); for (const f of l) f(performance.now()); await new Promise(q => setTimeout(q, 4)); } };
}, nivel);
await page.goto(`${S.url}/index.html?intro=0`, { waitUntil: 'commit' }); await page.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 400000 }); await page.evaluate(() => window.Malkevnia.preparada); await page.evaluate(() => window.__a_mano()); await page.waitForTimeout(300);
await page.evaluate(() => document.querySelector('#go').click()); await page.evaluate(() => window.__pasos(4));
console.log(await page.evaluate(() => { const g = window.Malkevnia.renderer.getContext(), d = g.getExtension('WEBGL_debug_renderer_info'); return `${window.Malkevnia.unificada} · ${d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : '¿tarjeta?'} · ${g.drawingBufferWidth}×${g.drawingBufferHeight} · reloj de la tarjeta: ${g.getExtension('EXT_disjoint_timer_query_webgl2') ? 'sí' : 'no'}`; }), '·', nivel);
const salas = op('salas', 'juegos,puente').split(','), giros = op('giros', '0,180').split(',').map(Number), med = l => { const s = l.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; }, todo = [];
for (const id of salas) for (const giro of giros) {
  const r = await page.evaluate(async ({ id, giro, vueltas }) => {
    const M = window.Malkevnia, R = M.renderer, G = R.getContext(), T = G.getExtension('EXT_disjoint_timer_query_webgl2'), p = M.extensiones.iluminacion.pipeline, mo = p.motor, s = M.layout.rooms.find(q => q.id === id).spawn;
    window.__quieto(false); M.teleport(s.x, s.z, s.yaw + giro * Math.PI / 180); M.player.pitch = 0; for (let k = 0, t = performance.now(); k < 6 || performance.now() - t < 3500; k++) { await window.__pasos(1); await new Promise(q => setTimeout(q, 20)); }
    for (let k = 0; k < 60 && mo.reflejos.pendientes; k++) await window.__pasos(1);
    window.__quieto(true); await window.__pasos(8);
    const retener = () => { for (const q of R.info.programs) if (!q.__mio) { q.__mio = 1; q.usedTimes++; } }, un = new Uint8Array(4), unH = new Uint16Array(4), espera = () => { const hdr = R.getRenderTarget()?.texture?.type === M.THREE.HalfFloatType; G.readPixels(0, 0, 1, 1, G.RGBA, hdr ? G.HALF_FLOAT : G.UNSIGNED_BYTE, hdr ? unH : un); };
    // el pase de la escena: hacia ilum.hdr en alto y ultra, a la pantalla en bajo y medio
    const pinta = R.render, tomas = []; let apunta = null;
    R.render = function (sc, c) {
      const rt = R.getRenderTarget(); if (!apunta || sc !== M.scene || sc.overrideMaterial || !(rt === null || rt.texture?.name === 'ilum.hdr')) return pinta.call(this, sc, c);
      espera(); const q = T && G.createQuery(); if (q) G.beginQuery(T.TIME_ELAPSED_EXT, q); const t = window.__reloj(); pinta.call(this, sc, c); if (q) G.endQuery(T.TIME_ELAPSED_EXT); espera(); apunta.push({ ms: window.__reloj() - t, q, llamadas: R.info.render.calls });
    };
    try {
      for (const si of [false, true]) { retener(); mo.juntar(si); await window.__pasos(3); } retener();
      for (let v = 0; v < vueltas; v++) for (const si of v % 2 ? [true, false] : [false, true]) { mo.juntar(si); await window.__pasos(2); apunta = []; await window.__pasos(4); tomas.push({ si, l: apunta }); apunta = null; }
      mo.juntar(true); await window.__pasos(1);
    } finally { R.render = pinta; }
    await new Promise(q => setTimeout(q, 200));
    const lee = q => { if (!q) return NaN; const ok = G.getQueryParameter(q, G.QUERY_RESULT_AVAILABLE) && !G.getParameter(T.GPU_DISJOINT_EXT); return ok ? G.getQueryParameter(q, G.QUERY_RESULT) / 1e6 : NaN; };
    const de = si => tomas.filter(t => t.si === si).flatMap(t => t.l).map(x => [x.ms, lee(x.q)]); return { juntos: de(true), sueltos: de(false), llamadas: tomas[0]?.l[0]?.llamadas };
  }, { id, giro, vueltas });
  const f = (l, k) => med(l.map(x => x[k])), x = { j: f(r.juntos, 0), s: f(r.sueltos, 0), gj: f(r.juntos, 1), gs: f(r.sueltos, 1) }; todo.push(x);
  const pon = (s, j) => Number.isFinite(s) ? `${s.toFixed(2)} → ${j.toFixed(2)} ms (${j >= s ? '+' : ''}${((j / s - 1) * 100).toFixed(1)} %)` : 'sin dato';
  console.log(`${id.padEnd(11)}${String(giro).padStart(4)}°  tarjeta, sueltos → juntos: ${pon(x.gs, x.gj)} · página: ${pon(x.s, x.j)} · ${r.sueltos.length} tomas de cada`);
}
const suma = k => todo.reduce((t, x) => t + x[k], 0); console.log(`en total: tarjeta ${((suma('gj') / suma('gs') - 1) * 100).toFixed(1)} % · página ${((suma('j') / suma('s') - 1) * 100).toFixed(1)} %`);
await nav.close(); S.cerrar();
