// Cuál de dos naves carga antes en este ordenador, en la primera visita (perfil vacío) y en la segunda (con lo que guardó el navegador).
//
//   npm run comparar -- --a http://localhost:4491 --b http://localhost:4492
//   npm run comparar -- --a … --b …  --parejas 6  --visitas 1  --pantalla 3440x1440  --ventana
//
// De un ordenador a otro la misma nave puede tardar el doble, y en uno mismo cambia con lo que tenga entre manos. Por eso van por parejas,
// una detrás de otra y empezando cada vez por una, y lo que cuenta es la diferencia dentro de cada pareja. Cada nave la sirve su web:
// `MODULOS_DIR=… PORT=4491 node dist/server/entry.mjs`, desde web/.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { borrarPerfil, navegadorConPerfil, sinCandado } from './comun.mjs';

const { values: op } = parseArgs({
  options: {
    a: { type: 'string' }, b: { type: 'string' }, parejas: { type: 'string', default: '4' }, visitas: { type: 'string', default: '2' },
    pantalla: { type: 'string', default: '1920x1080' }, ventana: { type: 'boolean' }, angle: { type: 'string' },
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

/** Embarca con prisa, en cuanto sale el botón, y dice cuándo salió, cuándo se llegó a bordo y cuánto estuvo parada la página, en ms. */
async function visita(web, perfil) {
  const c = await navegadorConPerfil(perfil, op.angle, { ventana: op.ventana, pantalla: { width, height } });
  try {
    await c.addInitScript(sondas);
    await c.addInitScript(sinCandado);
    const p = c.pages()[0] ?? (await c.newPage()), ahora = () => p.evaluate(() => performance.now());
    await p.goto(`${web}/modulos/nave-unificada/index.html?intro=0`, { waitUntil: 'commit' });
    await p.waitForFunction(() => window.Malkevnia?.modos && /^EMBARCAR/.test(document.getElementById('go')?.textContent), null, { timeout: 180_000 });
    const lista = await ahora();
    await p.getByRole('button', { name: /^EMBARCAR/ }).click({ timeout: 180_000 });
    await p.waitForFunction(() => document.querySelector('#start')?.hidden, null, { timeout: 180_000 });
    const aBordo = await ahora(), latidos = await p.evaluate(() => window.__latidos);
    const parada = latidos.slice(1).map((t, i) => t - latidos[i]).filter((ms) => ms > 100).reduce((x, y) => x + y, 0);
    return { nave: await p.evaluate(() => window.Malkevnia.unificada), lista, aBordo, parada };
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
