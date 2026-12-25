// Lo que se espera al pasear por la web: del clic en una sala de la portada a estar dentro, y de una página a otra con la nave ya
// cargada. Y si la portada se para mientras la nave se carga detrás.
//
//   npm run paginas                                   http://localhost:4480, en una ventana: unos siete minutos
//   npm run paginas -- --web http://…  --ventaja 0,0.5,2  --portada 2,5  --sin-ventana  --pantalla 1920x1080  --calidad ultra
//
// «Ventaja» son los segundos que el visitante deja el ratón puesto en la sala antes de pulsar: la nave empieza a cargarse a los
// 0,15. En «sin ratón» se elige con el teclado y no hay aviso. La cinemática se salta: dura lo que dura.
//
// «Portada» son los segundos que mira la portada, sin tocar nada, antes de elegir. A quien ya ha embarcado alguna vez la nave se le
// carga sola al abrirla, así que aquí se hace pasar por uno de ellos: la visita 2 es la suya, y la 1, con el navegador recién
// instalado, dice cuánto se pararía la portada si se hiciera también con quien entra por primera vez. Y le basta con elegir la sala:
// «sola» en la columna de EMBARCAR es que la web lo ha embarcado con ese clic. Si no, se pulsa el botón medio segundo después.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { borrarPerfil, navegadorConPerfil, sinCandado } from './comun.mjs';

const { values: op } = parseArgs({
  options: {
    web: { type: 'string', default: 'http://localhost:4480' }, ventaja: { type: 'string', default: '0,0.5,2' }, portada: { type: 'string', default: '2,5' }, visitas: { type: 'string', default: '2' },
    'sin-ventana': { type: 'boolean' }, pantalla: { type: 'string', default: '1920x1080' }, calidad: { type: 'string' }, angle: { type: 'string' },
  },
});
const [width, height] = op.pantalla.split('x').map(Number);

/** Antes que nada, en la web: las tareas que la paran y cada fotograma. */
function sondas(preset) {
  try {
    localStorage.setItem('malkevnia.intro.v1', '{"modo":"nunca"}');
    if (preset) localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset }));
  } catch {}
  if (window.top !== window) return;
  const latidos = (window.__latidos = []), latir = (t) => { latidos.push(t); requestAnimationFrame(latir); };
  requestAnimationFrame(latir);
  window.__largas = [];
  new PerformanceObserver((l) => window.__largas.push(...l.getEntries().map((x) => x.duration))).observe({ type: 'longtask', buffered: true });
}

/** Sigue a la nave desde la página de fuera hasta que se está en `sala` (o en el viaje `modo`), y embarca si hace falta. */
const llegar = (p, { ruta, sala, modo }, desde) => p.evaluate(async ({ ruta, sala, modo, desde }) => {
  const r = {}, ya = () => Math.round(performance.now() - desde), limite = desde + 240_000;
  let conocido = false, lista = 0, esperada;
  try { conocido = localStorage.getItem('malkevnia.pases') !== null; } catch {}
  while (performance.now() < limite) {
    const marco = document.querySelector('#nave-viva iframe, iframe.modulo'), caja = marco?.closest('#nave-viva'), w = marco?.contentWindow, M = w?.Malkevnia;
    if (location.pathname === ruta && marco && !caja?.hasAttribute('data-dormida')) {
      r.vista ??= ya();
      const go = w.document?.getElementById('go'), inicio = w.document?.getElementById('start');
      if (M?.modos && go && !inicio.hidden && /^EMBARCAR/.test(go.textContent) && !go.disabled && !r.boton) {
        // A quien ya ha embarcado alguna vez lo embarca la web en cuanto la nave está lista. Solo se pulsa si medio segundo después sigue ahí el botón.
        if (conocido && M.preparada && esperada !== M) (esperada = M).preparada.then(() => { lista = performance.now(); });
        if (!conocido || (lista && performance.now() - lista > 500)) { r.boton = ya(); go.click(); }
      }
      if (M?.modos && inicio?.hidden) {
        const q = M.layout.rooms.find((x) => x.id === sala), { x, z } = M.player;
        const dentro = modo ? M.modos.actual === modo : M.modos.actual === 'nave' && x >= q.x && x <= q.x + q.width && z >= q.z && z <= q.z + q.depth;
        if (dentro && +w.getComputedStyle(w.document.getElementById('fade')).opacity < 0.5 && !w.document.documentElement.classList.contains('mk-negro')) {
          r.dentro = ya();
          // Cada fotograma se cuenta desde aquí. Desde la carga no vale: el marco empieza en una página en blanco, y a veces la cuenta se quedaba en ella.
          const l = [w.performance.now()], latir = (t) => { l.push(t); if (!r.peor) w.requestAnimationFrame(latir); };
          w.requestAnimationFrame(latir);
          await new Promise((s) => setTimeout(s, 2500));
          l.push(w.performance.now()); // si no ha pintado en todo ese rato, el parón es ese
          r.peor = Math.round(Math.max(...l.slice(1).map((x, i) => x - l[i])));
          return r;
        }
      }
    }
    await new Promise((s) => setTimeout(s, 16));
  }
  return { ...r, dentro: null };
}, { ruta, sala, modo, desde });

const s = (ms) => (ms == null ? '' : +(ms / 1000).toFixed(1));
const PASEO = [
  { nombre: 'portada → sala de juegos', ruta: '/sala-de-juegos', sala: 'juegos' },
  { nombre: 'portada → biblioteca', ruta: '/biblioteca', sala: 'biblioteca' },
  { nombre: 'portada → atlas', ruta: '/atlas', modo: 'atlas' },
  { nombre: 'portada → camarote', ruta: '/camarote', sala: 'camarote' },
];
const lista = (t) => t.split(',').filter(Boolean).map(Number);
const CASOS = [{ caso: 'sin ratón' }, ...lista(op.ventaja).map((x) => ({ caso: `${x} s`, raton: true, segundos: x })), ...lista(op.portada).map((x) => ({ caso: `portada ${x} s`, segundos: x }))];
const entradas = [], paseo = [];
/** Cada cosa se cuenta al medirla: son varios minutos, y si una se atasca se ve cuál. */
const va = (que, r) => console.log(`${que}: ${r.dentro == null ? 'NO LLEGA en cuatro minutos' : `dentro en ${s(r.dentro)} s`}`);
for (const { caso, raton, segundos } of CASOS) {
  const perfil = mkdtempSync(join(tmpdir(), 'malkevnia-paginas-'));
  for (let v = 1; v <= Number(op.visitas); v++) {
    const c = await navegadorConPerfil(perfil, op.angle, { ventana: !op['sin-ventana'], pantalla: { width, height } });
    await c.addInitScript(sinCandado);
    await c.addInitScript(sondas, op.calidad);
    if (segundos !== undefined && !raton) await c.addInitScript(() => { try { localStorage.setItem('malkevnia.pases', '3'); } catch {} });
    const p = c.pages()[0] ?? (await c.newPage()), errores = [];
    p.on('pageerror', (e) => errores.push(e.message.slice(0, 160)));
    await p.goto(op.web, { waitUntil: 'load' });
    const elegir = (ruta) => p.evaluate((r) => { const t = performance.now(); document.querySelector(`main a[href="${r}"]`).click(); return t; }, ruta);
    let peor = 0, suma = 0, quieta = 0;
    if (segundos !== undefined) {
      if (raton) await p.locator(`main a[href="${PASEO[0].ruta}"]`).last().hover();
      await p.evaluate(() => { window.__latidos.length = 0; });
      await p.waitForTimeout(segundos * 1000);
      [peor, suma, quieta] = await p.evaluate(() => [Math.max(0, ...window.__largas), window.__largas.reduce((a, x) => a + x, 0), Math.max(0, ...window.__latidos.slice(1).map((x, i) => x - window.__latidos[i]))]);
    }
    const r = await llegar(p, PASEO[0], await elegir(PASEO[0].ruta));
    va(`${caso}, visita ${v}`, r);
    entradas.push({ ventaja: caso, visita: v, 'sala a la vista s': s(r.vista), 'EMBARCAR s': r.dentro != null && r.boton == null ? 'sola' : s(r.boton), 'dentro s': s(r.dentro), 'peor fotograma al llegar ms': r.peor, 'portada: peor parón ms': Math.round(peor), 'portada: parada en total s': s(suma), 'portada: peor fotograma ms': Math.round(quieta) });
    if (raton && segundos === 0) for (const d of PASEO.slice(1)) {
      await p.evaluate(() => document.querySelector('a[href="/"]').click());
      await p.waitForFunction(() => location.pathname === '/' && document.querySelector('main a[href="/atlas"]'));
      await p.waitForTimeout(1500);
      const x = await llegar(p, d, await elegir(d.ruta));
      va(`  ${d.nombre}`, x);
      paseo.push({ visita: v, paso: d.nombre, 'a la vista s': s(x.vista), 'dentro s': s(x.dentro), 'peor fotograma al llegar ms': x.peor });
    }
    if (errores.length) console.log(`errores con ventaja ${caso}, visita ${v}:`, [...new Set(errores)]);
    // Chrome guarda el código compilado cuando la página se queda tranquila: cerrada antes, la visita siguiente carga más despacio de lo normal.
    if (v < Number(op.visitas)) await p.waitForTimeout(8000);
    await c.close();
  }
  borrarPerfil(perfil);
}
console.log('\nDe la portada a la sala de juegos, según lo que se tarda en elegir. «Visita 1» es con el navegador recién instalado.');
console.table(entradas);
console.log('De una página a otra, con la nave ya cargada:');
console.table(paseo);
