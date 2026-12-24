// Dos versiones, píxel a píxel: para cambiar cómo se hace algo sin que cambie lo que se ve.
//
//   node dev/comparar.cjs variantes <anterior> [ini] [fin]   las 88 variantes, un planeta de cada una
//   node dev/comparar.cjs planetas  <anterior> [ini] [fin]   planetas tal como salen de su semilla, con lunas, anillos y compañeros
//   node dev/comparar.cjs civ       <anterior> [ini] [fin]   60 civilizaciones, montadas de golpe, subiendo de nivel, por adelantado y a trozos
//   node dev/comparar.cjs ratos     - [ini] [fin]            la versión de ahora consigo misma: pintada entre fotogramas y de una vez
//
//   <anterior>   un fichero o una versión de git: 4cfc01c, HEAD~3, origin/master…
//   CARA=256     lado de los mapas de cada planeta      TODO=1   enseña también los que salen iguales
//
// Conviene ir por tandas (0 30, 30 60…): por software cada planeta tarda un par de segundos.
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const { abrir } = require('./navegador.cjs');

(async () => {
  const [modo = 'variantes', otra = 'HEAD', ini = 0, fin = { planetas: 30, ratos: 10 }[modo] ?? Infinity] = process.argv.slice(2);
  if (!['variantes', 'planetas', 'civ', 'ratos'].includes(modo)) throw new Error(`No hay ningún «${modo}»: variantes, planetas, civ o ratos.`);
  const fichero = modo === 'civ' ? '../civilizaciones/civilizaciones.js' : './planetas.js';
  const aqui = path.resolve(__dirname, '..');
  const antes = modo === 'ratos' ? '' : fs.existsSync(otra) ? fs.readFileSync(otra, 'utf8') : execFileSync('git', ['show', `${otra}:${fichero}`], { cwd: aqui, encoding: 'utf8', maxBuffer: 1e8 });
  const n = await abrir('/planetas-procedurales/dev/comparar.html', { args: ['--enable-angle-features=enableParallelCompileAndLink'] });
  await n.page.route('**/*anterior.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: antes }));
  await n.page.waitForFunction('window.prepara');
  const total = await n.page.evaluate((m) => window.prepara(m), modo);
  let casos = 0, distintos = 0;
  for (let i = +ini; i < Math.min(+fin, total); i++) {
    const r = await n.page.evaluate(([m, i, c]) => window.caso(m, i, c), [modo, i, +(process.env.CARA || 256)]);
    casos++; const mal = r.difs.some((d) => d.max); if (mal) distintos++;
    if (mal || process.env.TODO) console.log(i, r.nombre, r.difs.map((d) => `${d.que ? d.que + ': ' : ''}${d.max ? `hasta ${d.max} de 255 en ${d.n} valores` : 'igual'}`).join(' · '), `· luz ${r.luz}`);
  }
  console.log(`${modo}: ${casos} casos, ${distintos} distintos`, await n.page.evaluate(() => window.resto()));
  const avisos = [...new Set(n.consola)].filter((t) => !/GL Driver|KHR_parallel/.test(t)); if (avisos.length) console.log('CONSOLA', avisos.slice(0, 4).join('\n').slice(0, 2000));
  await n.cerrar();
  process.exitCode = distintos || avisos.length ? 1 : 0;
})().catch((e) => { console.error(e.message); process.exit(1); });
