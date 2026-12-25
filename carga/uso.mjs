// Qué parte del código de cada fichero usa la nave mientras carga, para saber en cuáles compensa pedirle a Chrome que lo compile entero por adelantado
// (la primera línea «//# allFunctionsCalledOnLoad»; ver con-pista.mjs). Se cuenta por bytes de función, sin contar dos veces las que van dentro de otras.
//
//   node carga/uso.mjs <carpeta de la nave> [--three <carpeta>] [--corte 50] [--angle d3d11]
import path from 'node:path';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { servir } from './servidor.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const { values: op, positionals: [nave] } = parseArgs({ allowPositionals: true, options: { three: { type: 'string' }, corte: { type: 'string', default: '50' }, angle: { type: 'string' }, puerto: { type: 'string', default: '4950' } } });
const windows = process.platform === 'win32', corte = Number(op.corte) / 100;
await servir(nave, Number(op.puerto), { three: op.three });
const args = ['--ignore-gpu-blocklist', ...(op.angle ? [`--use-angle=${op.angle}`] : windows ? ['--use-angle=d3d11'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-angle-features=enableParallelCompileAndLink'])];
const b = await chromium.launch({ args, channel: windows ? 'chrome' : undefined }), c = await b.newContext({ viewport: { width: 640, height: 360 } }), p = await c.newPage(), cdp = await c.newCDPSession(p);
await p.addInitScript(() => localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'ultra', dinamica: false })));
await cdp.send('Profiler.enable'); await cdp.send('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
await p.goto(`http://localhost:${op.puerto}/index.html?intro=0&grabadora=1`); await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 200_000 }); await p.evaluate(() => window.Malkevnia.preparada);

const lista = [];
for (const s of (await cdp.send('Profiler.takePreciseCoverage')).result) {
  const ruta = s.url.match(/^http:\/\/localhost:\d+\/(?!terceros)(.+\.js)/)?.[1]; if (!ruta || !s.functions.length) continue;
  const f = s.functions.map(({ ranges: [r] }) => ({ a: r.startOffset, b: r.endOffset, veces: r.count, propio: r.endOffset - r.startOffset })).sort((x, y) => x.a - y.a || y.b - x.b), dentro = [];
  for (const x of f) { while (dentro.length && dentro.at(-1).b <= x.a) dentro.pop(); if (dentro.length) dentro.at(-1).propio -= x.b - x.a; dentro.push(x); }
  const suyas = f.slice(1), total = suyas.reduce((n, x) => n + x.propio, 0), usado = suyas.reduce((n, x) => n + (x.veces ? x.propio : 0), 0);   // la primera es el fichero entero
  lista.push({ ruta, total, usado, parte: total ? usado / total : 0 });
}
const suma = (l, k) => l.reduce((n, x) => n + x[k], 0) / 1000, si = lista.filter((x) => x.parte >= corte && x.total > 1500), porCarpeta = {};
for (const x of lista.sort((x, y) => y.total - x.total)) console.log(`${(x.total / 1000).toFixed(1).padStart(8)} KB  ${(x.parte * 100).toFixed(0).padStart(3)} %  ${x.ruta}`);
for (const { ruta } of si.sort((x, y) => (x.ruta < y.ruta ? -1 : 1))) (porCarpeta[path.posix.dirname(ruta)] ??= []).push(path.posix.basename(ruta, '.js'));
console.log(`\nSe usan ${suma(lista, 'usado').toFixed(0)} KB de ${suma(lista, 'total').toFixed(0)}. Con más de un ${op.corte} % hay ${si.length} ficheros: tienen ${suma(si, 'usado').toFixed(0)} KB de lo que se usa, y ${(suma(si, 'total') - suma(si, 'usado')).toFixed(0)} KB que se compilarían de más.\n`);
for (const [d, l] of Object.entries(porCarpeta)) console.log(`  '${d}': '${l.join(' ')}',`);
process.exit(0);
