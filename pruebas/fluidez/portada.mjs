// Si se nota en la portada que la nave se está cargando detrás. Dos cosas distintas: que la página no atienda (un clic tarda en hacer algo) y
// que la imagen se pare (las estrellas y los motores del plano se mueven sin la página, así que solo se paran si se atasca Chrome entero).
//
//   npm run portada                               http://localhost:4480, en una ventana: medio minuto
//   npm run portada -- --web http://…  --visitas 2  --mira 14  --pantalla 1920x1080  --angle swiftshader
//
// A quien ya ha embarcado la nave se le carga sola al abrir la portada; aquí se hace pasar por uno de ellos. La visita 1 es con el navegador
// recién instalado: dice cómo sería cargársela también a quien entra por primera vez. Tiene que ser en una ventana (en Linux, xvfb-run): sin
// ella Chrome no enseña fotogramas.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { borrarPerfil, navegadorConPerfil, sinCandado } from './comun.mjs';

const { values: op } = parseArgs({
  options: { web: { type: 'string', default: 'http://localhost:4480' }, visitas: { type: 'string', default: '2' }, mira: { type: 'string', default: '14' }, pantalla: { type: 'string', default: '1920x1080' }, calidad: { type: 'string' }, angle: { type: 'string' } },
});
const [width, height] = op.pantalla.split('x').map(Number), PARON = 50, s = (ms) => +(ms / 1000).toFixed(2);

/** En la web: hace como que ya ha embarcado otras veces y apunta las tareas que la paran y cuándo está lista la nave. */
const apuntador = (preset) => {
  try {
    localStorage.setItem('malkevnia.pases', '3');
    if (preset) localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset }));
  } catch {}
  if (window.top !== window) return;
  const P = (window.__portada = { largas: [], puesta: 0, lista: 0 });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) P.largas.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
  setInterval(() => {
    const w = document.querySelector('#nave-viva iframe')?.contentWindow;
    if (w) P.puesta ||= performance.now();
    if (w?.Malkevnia?.modos && w.document.getElementById('go')?.disabled === false) P.lista ||= performance.now();
  }, 20);
};

/** Los fotogramas que Chrome ha enseñado, con el reloj de la página. */
function enseñados(traza, marca) {
  const { traceEvents: todos } = JSON.parse(traza), T = todos.filter((e) => e.name === 'portada-reloj').at(-1);
  const gpu = new Set(todos.filter((e) => e.ph === 'M' && e.name === 'process_name' && /gpu/i.test(e.args.name)).map((e) => e.pid)), por = new Map();
  for (const e of todos) if (gpu.has(e.pid) && /^(X|B)$/.test(e.ph) && /SwapBuffers|DrawAndSwap/.test(e.name)) (por.get(e.name) ?? por.set(e.name, []).get(e.name)).push((e.ts + (e.dur ?? 0) - T.ts) / 1000 + marca);
  // Hay varios sucesos por fotograma: vale el más tardío de la cadena, cuando la tarjeta ya lo ha enseñado
  const cual = ['SkiaOutputSurfaceImplOnGpu::SwapBuffers', 'SkiaOutputSurfaceImplOnGpu::SwapBuffersInternal', 'Display::DrawAndSwap'].find((n) => por.has(n)) ?? [...por.keys()][0];
  return { cual, cuadros: (por.get(cual) ?? []).sort((a, b) => a - b), hay: [...por].map(([n, l]) => `${n} ×${l.length}`) };
}

const perfil = mkdtempSync(join(tmpdir(), 'malkevnia-portada-')), filas = [];
for (let visita = 1; visita <= Number(op.visitas); visita++) {
  const c = await navegadorConPerfil(perfil, op.angle, { ventana: true, pantalla: { width, height } });
  try {
    await c.addInitScript(sinCandado); await c.addInitScript(apuntador, op.calidad);
    const p = c.pages()[0] ?? (await c.newPage()); p.on('pageerror', (e) => console.log(`error de la página: ${e.message.slice(0, 200)}`));
    await c.browser().startTracing(p, { categories: ['viz', 'gpu', 'blink.user_timing'] });
    await p.goto(op.web, { waitUntil: 'load' });
    const marca = await p.evaluate(() => { performance.mark('portada-reloj'); return performance.getEntriesByName('portada-reloj').at(-1).startTime; });
    await p.waitForTimeout(Number(op.mira) * 1000);
    const d = await p.evaluate(() => ({ ...window.__portada, hasta: performance.now(), alto: innerHeight, ancho: innerWidth })), { cual, cuadros, hay } = enseñados((await c.browser().stopTracing()).toString(), marca);
    if (!d.puesta) { console.log(`visita ${visita}: la portada no ha empezado a cargar la nave`); continue; }
    const fin = d.lista || d.hasta, dentro = d.largas.filter(([t]) => t >= d.puesta && t <= fin), pasos = cuadros.slice(1).map((t, i) => [cuadros[i], t]).filter(([a, z]) => z > d.puesta && a < fin), parones = pasos.filter(([a, z]) => z - a > PARON);
    filas.push({ visita, 'nave lista s': d.lista ? s(d.lista - d.puesta) : `más de ${s(fin - d.puesta)}`, 'sin atender: peor ms': Math.round(Math.max(0, ...dentro.map(([, x]) => x))), 'en total s': s(dentro.reduce((n, [, x]) => n + x, 0)), 'imagen: fotogramas por s': +(pasos.length / ((fin - d.puesta) / 1000)).toFixed(0), 'peor hueco ms': Math.round(Math.max(0, ...pasos.map(([a, z]) => z - a))), [`huecos de más de ${PARON} ms`]: parones.length, 'suman s': s(parones.reduce((n, [a, z]) => n + z - a, 0)) });
    console.log(`\nvisita ${visita}, ${d.ancho}×${d.alto}, fotogramas contados con ${cual} (${hay.join(', ')})`);
    console.log('  sin atender:', dentro.filter(([, x]) => x > 100).map(([t, x]) => `${Math.round(x)} ms a los ${s(t - d.puesta)} s`).join(' · ') || 'nada de más de 100 ms');
    console.log('  imagen parada:', parones.filter(([a, z]) => z - a > 100).map(([a, z]) => `${Math.round(z - a)} ms a los ${s(a - d.puesta)} s`).join(' · ') || 'nada de más de 100 ms');
  } finally {
    await c.close();
  }
}
borrarPerfil(perfil);
console.log('\nLa portada, desde que empieza a cargarse la nave detrás hasta que está lista:');
console.table(filas);
process.exit(0);
