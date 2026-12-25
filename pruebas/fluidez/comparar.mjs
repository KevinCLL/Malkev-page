// Cuál de dos naves carga antes en este ordenador, en la primera visita (perfil vacío) y en la segunda (con lo que guardó el navegador).
//
//   npm run comparar -- --a http://localhost:4491 --b http://localhost:4492
//   npm run comparar -- --a … --b …  --parejas 6  --visitas 1  --pantalla 3440x1440  --calidad ultra  --ventana
//   npm run comparar -- --a … --b …  --perfil      y qué tuvo parada la página en cada visita: su función y lo que hacía la tarjeta
//
// De un ordenador a otro la misma nave puede tardar el doble, y en uno mismo cambia con lo que tenga entre manos. Por eso van por parejas,
// una detrás de otra y empezando cada vez por una, y lo que cuenta es la diferencia dentro de cada pareja. Cada nave la sirve su web:
// `MODULOS_DIR=… PORT=4491 node dist/server/entry.mjs`, desde web/.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { borrarPerfil, navegadorConPerfil, sinCandado } from './comun.mjs';
import { describir, horaDeLaMarca, marcar, resumir } from './perfil.mjs';
import { leer, marcarTraza, reparto } from './traza.mjs';

const { values: op } = parseArgs({
  options: {
    a: { type: 'string' }, b: { type: 'string' }, parejas: { type: 'string', default: '4' }, visitas: { type: 'string', default: '2' },
    pantalla: { type: 'string', default: '1920x1080' }, ventana: { type: 'boolean' }, angle: { type: 'string' },
    calidad: { type: 'string' }, perfil: { type: 'boolean' },
  },
});
if (!op.a || !op.b) throw new Error('Faltan las dos direcciones: npm run comparar -- --a http://… --b http://…');
const [width, height] = op.pantalla.split('x').map(Number), s = (ms) => +(ms / 1000).toFixed(2);
const mediana = (l) => { const o = l.toSorted((x, y) => x - y), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };

/** Se mete en la página antes que nada: cada latido, para saber cuánto estuvo parada. */
const sondas = () => {
  const latidos = (window.__latidos = []), raf = window.requestAnimationFrame.bind(window), latir = (t) => { latidos.push(t); raf(latir); };
  raf(latir);
};

/** Los ratos sin un latido, de más de `min` ms: desde cuándo y hasta cuándo. */
const huecos = (l, min) => l.slice(1).map((t, i) => [l[i], t]).filter(([de, a]) => a - de > min);

/** Graba la página y el proceso de la tarjeta. Al pararla da una función que cuenta, de cada parón, en qué estaban los dos. */
async function grabar(c, p) {
  const b = c.browser(), cdp = await c.newCDPSession(p);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 1000 });
  await cdp.send('Profiler.start');
  await b.startTracing(p, { categories: ['gpu', 'gpu.angle', 'blink.user_timing'] });
  return async () => {
    const marca = await marcar(p), { profile } = await cdp.send('Profiler.stop'), cero = horaDeLaMarca(profile) - marca - profile.startTime / 1000;
    const enTraza = await marcarTraza(p), sucesos = leer((await b.stopTracing()).toString(), enTraza);
    return (parones) => parones.map(([de, a]) => [describir(Math.round(a - de), `a los ${s(de)} s`, resumir(profile, de + cero, a + cero, 4)), ...reparto(sucesos, de, a).map((r) => `           ${String(r.ms).padStart(5)}  la tarjeta: ${r.que} ×${r.n}`)].join('\n'));
  };
}

/**
 * Espera a que la nave se vea: el primer fotograma sin la pantalla de inicio, ya dibujado por la tarjeta. La página lo da por hecho en cuanto
 * lo manda, y en un ordenador sin tarjeta faltan aún unos segundos; mirarle solo a ella daba, al azar, el antes o el después.
 */
const aLaVista = async () => {
  const cuadro = () => new Promise((r) => { requestAnimationFrame(r); }), { renderer } = window.Malkevnia, gl = renderer.getContext();
  while (!document.querySelector('#start')?.hidden) await cuadro();
  for (const antes = renderer.info.render.frame; renderer.info.render.frame === antes;) await cuadro();
  const valla = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  while (gl.getSyncParameter(valla, gl.SYNC_STATUS) !== gl.SIGNALED) await new Promise((r) => { setTimeout(r, 4); });
  return performance.now();
};

/** Embarca con prisa, en cuanto sale el botón, y dice cuándo salió, cuándo se vio la nave y cuánto estuvo parada la página, en ms. */
async function visita(web, perfil) {
  const c = await navegadorConPerfil(perfil, op.angle, { ventana: op.ventana, pantalla: { width, height } });
  try {
    await c.addInitScript(sondas);
    await c.addInitScript(sinCandado);
    if (op.calidad) await c.addInitScript((preset) => localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset })), op.calidad);
    const p = c.pages()[0] ?? (await c.newPage()), ahora = () => p.evaluate(() => performance.now()), parar = op.perfil && (await grabar(c, p));
    await p.goto(`${web}/modulos/nave-unificada/index.html?intro=0`, { waitUntil: 'commit' });
    await p.waitForFunction(() => window.Malkevnia?.modos && /^EMBARCAR/.test(document.getElementById('go')?.textContent), null, { timeout: 180_000 });
    const lista = await ahora();
    await p.getByRole('button', { name: /^EMBARCAR/ }).click({ timeout: 180_000 });
    const aBordo = await p.evaluate(aLaVista), latidos = await p.evaluate(() => window.__latidos);
    const parada = huecos(latidos, 100).reduce((x, [de, a]) => x + a - de, 0), porque = parar ? (await parar())(huecos(latidos, 400)) : [];
    return { nave: await p.evaluate(() => window.Malkevnia.unificada), lista, aBordo, parada, porque };
  } finally {
    await c.close();
  }
}

const medidas = [];
for (let n = 0; n < Number(op.parejas); n++) {
  for (const cual of n % 2 ? ['b', 'a'] : ['a', 'b']) {
    const perfil = mkdtempSync(join(tmpdir(), 'malkevnia-comparar-'));
    for (let v = 1; v <= Number(op.visitas); v++) {
      const m = { pareja: n + 1, cual, visita: v, ...(await visita(op[cual], perfil)) };
      medidas.push(m);
      console.log(`pareja ${m.pareja} · ${cual} (${m.nave}) · visita ${v}: botón a los ${s(m.lista)} s, a bordo a los ${s(m.aBordo)} s, parada ${s(m.parada)} s`);
      for (const x of m.porque) console.log(x);
    }
    borrarPerfil(perfil);
  }
}

const filas = [];
for (let v = 1; v <= Number(op.visitas); v++) {
  for (const [que, titulo] of [['lista', 'botón'], ['aBordo', 'a bordo'], ['parada', 'parada']]) {
    const de = (cual) => medidas.filter((m) => m.cual === cual && m.visita === v).sort((x, y) => x.pareja - y.pareja).map((m) => m[que]);
    const a = de('a'), b = de('b'), cambio = b.map((x, i) => x - a[i]);
    filas.push({ visita: v, qué: titulo, 'a s': s(mediana(a)), 'b s': s(mediana(b)), 'b − a s': s(mediana(cambio)), 'de una pareja a otra': `${s(Math.min(...cambio))} … ${s(Math.max(...cambio))}`, 'gana b': `${cambio.filter((x) => x < 0).length} de ${cambio.length}` });
  }
}
console.table(filas);
