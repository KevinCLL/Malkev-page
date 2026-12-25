// La nave en una pantalla rápida (144, 240, 360 Hz) o en la de siempre: si cada fotograma llega a su hora, y cuánto trabajan la página y la
// tarjeta para conseguirlo. A 360 Hz solo hay 2,8 ms para cada uno, y lo que en una de 60 va sobrado allí puede ir a trompicones.
//
//   npm run hercios                          la pantalla principal: dos minutos y medio, en una ventana
//   npm run hercios -- --en 3440,0           en otra: la esquina de esa pantalla, contando desde la principal
//   npm run hercios -- --web http://…  --calidad ultra  --angle swiftshader  biblioteca superficie
//
// «A destiempo» son los fotogramas que duran en pantalla más, o menos, que el anterior: es lo que se nota al mover la vista, aunque el
// número de fotogramas por segundo sea alto.
import { parseArgs } from 'node:util';
import { embarcar, navegador, pedirViaje, sinCandado, sondas, volver } from './comun.mjs';
import { piloto } from './piloto.mjs';

const { values: op, positionals } = parseArgs({
  allowPositionals: true,
  options: { web: { type: 'string', default: 'http://localhost:4480' }, en: { type: 'string' }, calidad: { type: 'string' }, angle: { type: 'string' } },
});
const SALAS = ['puente', 'biblioteca', 'proyeccion', 'recreativa', 'maquinas'], VIAJES = ['superficie', 'universo', 'vuelo', 'paseo'];
const sitios = positionals.length ? positionals : [...SALAS, ...VIAJES];

const b = await navegador(op.angle, { ventana: true, args: op.en ? [`--window-position=${op.en}`] : [] });
const contexto = await b.newContext({ viewport: null, locale: 'es-ES' });
await contexto.addInitScript(sinCandado); await contexto.addInitScript(sondas); await contexto.addInitScript(piloto);
if (op.calidad) await contexto.addInitScript((preset) => localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset })), op.calidad);
const p = await contexto.newPage(), filas = [];
p.on('pageerror', (e) => console.log(`error de la página: ${e.message.slice(0, 160)}`));

const centil = (l, x) => (l.length ? [...l].sort((a, z) => a - z)[Math.min(l.length - 1, Math.floor(l.length * x))] : NaN), ms = (x) => (Number.isFinite(x) ? +x.toFixed(1) : undefined);
/** Lo que dura un fotograma en esta pantalla, con la página vacía. */
const periodo = centil(await p.evaluate(() => new Promise((bien) => { const l = []; let antes = 0; const f = (t) => { if (antes) l.push(t - antes); antes = t; if (l.length < 300) requestAnimationFrame(f); else bien(l); }; requestAnimationFrame(f); })), 0.5);
await p.goto(`${op.web}/modulos/nave-unificada/index.html?intro=0`, { waitUntil: 'load' });
await embarcar(p);
const { lienzo, version } = await p.evaluate(() => ({ lienzo: `${window.Malkevnia.renderer.domElement.width}×${window.Malkevnia.renderer.domElement.height}`, version: window.Malkevnia.unificada }));
console.log(`nave ${version} · pantalla de ${Math.round(1000 / periodo)} Hz (${periodo.toFixed(2)} ms por fotograma) · lienzo ${lienzo}`);
await p.waitForTimeout(4000);

for (const sitio of sitios) {
  try {
    const viaje = VIAJES.includes(sitio);
    if (viaje) {
      if (sitio === 'paseo') { await p.evaluate(() => window.Malkevnia.irASala('esclusa')); await p.waitForTimeout(3500); }
      await p.evaluate(() => { window.__fluidez.listo = false; });
      await pedirViaje(p, sitio);
      await p.waitForFunction(() => window.__fluidez.listo && !window.__piloto.tapa(), null, { timeout: 180_000 });
      if (sitio === 'superficie') { await p.keyboard.press('Space'); await p.waitForFunction(() => window.Malkevnia.superficies.instancia?.superficie.estado === 'a-pie', null, { timeout: 120_000 }); }
      await p.waitForTimeout(4000);
    } else { await p.evaluate((id) => window.Malkevnia.irASala(id), sitio); await p.waitForTimeout(2500); }
    const desde = await p.evaluate(() => performance.now());
    if (viaje) { await p.keyboard.down('KeyW'); await p.waitForTimeout(8000); await p.keyboard.up('KeyW'); }
    else await p.evaluate(async (id) => { const P = window.__piloto; await P.mirar(Math.PI, 4500); for (const [x, z] of P.rincones(id).slice(0, 2)) await P.ir(x, z); }, sitio);
    await p.waitForTimeout(400); // que lleguen los tiempos de la tarjeta
    const cuadros = await p.evaluate((d) => [...window.__fluidez.cuadros.values()].filter((c) => c.t >= d).map((c) => [c.t, c.cpu, c.gpu]), desde);
    const pasos = cuadros.slice(1).map((c, i) => c[0] - cuadros[i][0]), veces = pasos.map((d) => Math.max(1, Math.round(d / periodo))), n = pasos.length, total = pasos.reduce((a, x) => a + x, 0), fps = (1000 * n) / total, gpu = cuadros.map((c) => c[2]).filter((x) => x != null), cpu = cuadros.map((c) => c[1]), pct = (x) => Math.round((100 * x) / n);
    filas.push({
      sitio, fps: Math.round(fps), 'a su hora %': pct(veces.filter((v) => v === 1).length), 'dura 2 %': pct(veces.filter((v) => v === 2).length), '3 %': pct(veces.filter((v) => v === 3).length), '4 o más %': pct(veces.filter((v) => v > 3).length), 'a destiempo %': pct(veces.filter((v, i) => i && v !== veces[i - 1]).length),
      'peor ms': Math.round(Math.max(...pasos)), 'página ms': `${ms(centil(cpu, 0.5))} / ${ms(centil(cpu, 0.95))}`, 'tarjeta ms': gpu.length ? `${ms(centil(gpu, 0.5))} / ${ms(centil(gpu, 0.95))}` : undefined,
      'página ocupada %': Math.round((100 * cpu.reduce((a, x) => a + x, 0)) / total), 'tarjeta ocupada %': gpu.length ? Math.round((fps * gpu.reduce((a, x) => a + x, 0)) / gpu.length / 10) : undefined,
    });
    console.log(`  ${sitio}: ${filas.at(-1).fps} fps`);
    if (viaje) { await volver(p); await p.waitForTimeout(1500); }
  } catch (e) { console.log(`  ${sitio}: FALLO ${e.message.split('\n')[0].slice(0, 160)}`); await volver(p).catch(() => {}); }
}
await b.close();
console.log('\nEn «página» y «tarjeta», lo normal y lo peor (centil 95) de cada fotograma.');
console.table(filas);
