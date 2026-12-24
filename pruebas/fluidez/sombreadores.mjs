// Qué sombreadores tardan en compilarse, sala por sala. En Windows los navegadores los pasan a Direct3D, y ahí uno grande
// puede tener la página parada un minuto aunque en Linux o en Mac salga al momento.
//
//   npm run sombreadores -- superficies           los de esa ruta en http://localhost:4480, la de «node probar»
//   npm run sombreadores                          los de todas
//   npm run sombreadores -- --web http://…        otra copia de la web
//   npm run sombreadores -- --angle d3d11-warp    con el Direct3D que no necesita tarjeta gráfica (el CI)
import { parseArgs } from 'node:util';
import { navegador, sitios } from './comun.mjs';

const { values: opciones, positionals: pedidas } = parseArgs({
  allowPositionals: true,
  options: { web: { type: 'string', default: 'http://localhost:4480' }, angle: { type: 'string' }, bucles: { type: 'boolean' }, foto: { type: 'string' } },
});

/** Se mete en la página antes que nada: compila cada programa él solo y apunta lo que tarda. */
function sonda() {
  const lista = (window.__sombreadores = []);
  addEventListener('malkevnia:modeready', () => { window.__listo = true; });
  const { linkProgram, getProgramParameter, getAttachedShaders, getShaderSource, LINK_STATUS } = WebGL2RenderingContext.prototype;
  WebGL2RenderingContext.prototype.linkProgram = function (programa) {
    const antes = performance.now();
    linkProgram.call(this, programa);
    const bien = getProgramParameter.call(this, programa, LINK_STATUS); // no contesta hasta que ha terminado
    const s = (performance.now() - antes) / 1000;
    const fuentes = getAttachedShaders.call(this, programa).map((x) => getShaderSource.call(this, x));
    lista.push({ s, bien, fuentes });
  };
}

/** Cómo llamar a un sombreador: el nombre que le puso su autor, su tipo de material y los uniformes propios que usa. */
function nombre(fuentes) {
  const f = fuentes.at(-1);
  const suyo = f.slice(f.indexOf('linearToOutputTexel'));
  const uniformes = [...new Set([...suyo.matchAll(/uniform \w+ \w+ (u[A-Z]\w*)|uniform \w+ (u[A-Z]\w*)/g)].map((m) => m[1] ?? m[2]))];
  return [
    f.match(/#define SHADER_NAME (\S+)/)?.[1] ?? f.match(/#define SHADER_TYPE (\S+)/)?.[1],
    `${Math.round(f.length / 1000)} mil letras`,
    uniformes.slice(0, 8).join(' '),
  ].filter(Boolean).join(' · ');
}

const b = await navegador(opciones.angle);
const contexto = await b.newContext({ viewport: { width: 640, height: 360 }, locale: 'es-ES' });
// EXPERIMENTO: que ningún bucle tenga un número de vueltas que Direct3D sepa de antemano, para que no los despliegue
if (opciones.bucles) {
  await contexto.addInitScript(() => {
    const { shaderSource } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.shaderSource = function (s, f) {
      const de = f.lastIndexOf('linearToOutputTexel');
      if (de > 0 && /for\s*\(\s*int/.test(f.slice(de))) {
        const suyo = f.slice(de).replace(/for\s*\(\s*int\s+(\w+)\s*=\s*([^;,]+);/g, 'for(int $1=($2)+uCeroD3D;');
        f = f.slice(0, de).replace(/(precision highp int;)/, '$1\nuniform int uCeroD3D;') + suyo;
      }
      shaderSource.call(this, s, f);
    };
  });
}
await contexto.addInitScript(sonda);
for (const { ruta, src } of await sitios(opciones.web, pedidas)) {
  const p = await contexto.newPage();
  const t0 = performance.now();
  let fallo = '';
  try {
    await p.goto(opciones.web + src, { waitUntil: 'load' });
    if (src.includes('/nave-unificada/')) {
      await p.getByRole('button', { name: /^EMBARCAR/ }).click({ timeout: 300_000 });
      await p.waitForFunction(() => window.Malkevnia?.modos && document.querySelector('#start')?.hidden, null, { timeout: 300_000 });
      if (src.includes('#modo=')) await p.waitForFunction(() => window.__listo, null, { timeout: 300_000 });
    }
    await p.waitForTimeout(5000);
  } catch (e) {
    fallo = ` · ${e.message.split('\n')[0]}`;
  }
  if (opciones.foto) await p.screenshot({ path: `${opciones.foto}${ruta.replace(/\W+/g, '-')}.png` });
  const lista = await p.evaluate(() => window.__sombreadores).catch(() => []);
  const total = lista.reduce((s, x) => s + x.s, 0);
  console.log(`\n${ruta}: ${lista.length} programas, ${total.toFixed(1)} s compilando, ${((performance.now() - t0) / 1000).toFixed(0)} s en total${fallo}`);
  for (const x of lista.sort((a, c) => c.s - a.s).slice(0, 12)) console.log(`  ${x.s.toFixed(2).padStart(6)} s  ${x.bien ? '' : 'NO ENLAZA  '}${nombre(x.fuentes)}`);
  await p.close();
}
await b.close();
