// Guarda de la web actual (malkevnia.com en GitHub Pages): compara la página que sale de este PR
// con la que sale de la rama base.
//
//   node pruebas/jekyll/comparar.mjs <repo-base> <repo-pr> <sitio-base> <sitio-pr>
//
//  - Lo nuevo (web/, packages/, pruebas/, probar/ o cualquier otra carpeta que se añada) no se publica en ella.
//  - Si el PR no toca nada de la web actual, la página tiene que salir idéntica.
//  - Si la toca (una entrada nueva, un estilo), lista lo que cambia, sin fallar.
import { appendFileSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const [repoBase, repoPr, sitioBase, sitioPr] = process.argv.slice(2);
if (!sitioPr) {
  console.error('Uso: node pruebas/jekyll/comparar.mjs <repo-base> <repo-pr> <sitio-base> <sitio-pr>');
  process.exit(2);
}

/** Carpetas del repo que no son de la web actual. */
const NUEVAS = ['web', 'packages', 'pruebas', 'probar'];
/** Carpetas que todavía no publica la web actual y que sí se quieren publicar en ella (p. ej. una sección nueva). */
const PERMITIDAS = [];

/** Todos los ficheros de una carpeta, con su ruta relativa. `saltar` son nombres del primer nivel. */
function ficheros(raiz, saltar = []) {
  return readdirSync(raiz, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => join(f.parentPath, f.name).slice(raiz.length).replace(/\\/g, '/').replace(/^\/+/, ''))
    .filter((ruta) => !saltar.includes(ruta.split('/')[0]));
}

/** Rutas que están solo en un lado o que cambian de contenido. */
function diferencias(a, b, { saltar, normalizar = (_ruta, datos) => datos } = {}) {
  const enA = new Set(ficheros(a, saltar));
  const enB = new Set(ficheros(b, saltar));
  const leer = (raiz, ruta) => normalizar(ruta, readFileSync(join(raiz, ruta)));
  return [...new Set([...enA, ...enB])].sort().flatMap((ruta) => {
    if (!enB.has(ruta)) return [`falta ${ruta}`];
    if (!enA.has(ruta)) return [`sobra ${ruta}`];
    return leer(a, ruta).equals(leer(b, ruta)) ? [] : [`cambia ${ruta}`];
  });
}

/** _config.yml sin comentarios ni la lista `exclude`, que es lo único que la web nueva necesita tocar. */
const sinExclude = (texto) => texto
  .replace(/^exclude:.*\n(?:(?:[ \t].*|#.*|- .*)?\n)*/m, '')
  .split('\n').map((l) => l.replace(/(^|\s)#.*$/, '').trimEnd()).filter(Boolean).join('\n');

const fuentes = diferencias(repoBase, repoPr, {
  saltar: [...NUEVAS, '.git', '.github'],
  normalizar: (ruta, datos) => (ruta === '_config.yml' ? Buffer.from(sinExclude(datos.toString())) : datos),
});
const pagina = diferencias(sitioBase, sitioPr, {
  // jekyll-feed apunta la hora a la que se construye: es lo único que cambia entre dos builds iguales.
  normalizar: (ruta, datos) => (ruta === 'feed.xml' ? Buffer.from(datos.toString().replace(/<updated>[^<]*<\/updated>/, '')) : datos),
});
const carpetas = (raiz) => new Set(ficheros(raiz).filter((ruta) => ruta.includes('/')).map((ruta) => ruta.split('/')[0]));
const yaPublicadas = carpetas(sitioBase);
const coladas = [...carpetas(sitioPr)].filter((c) => NUEVAS.includes(c) || !(yaPublicadas.has(c) || PERMITIDAS.includes(c)));

const lista = (l) => l.slice(0, 40).map((x) => `  - ${x}`).concat(l.length > 40 ? [`  - … y ${l.length - 40} más`] : []).join('\n');
const partes = [`La web actual: ${ficheros(sitioBase).length} ficheros en la rama base, ${ficheros(sitioPr).length} con este PR.`];
let codigo = 0;

if (ficheros(sitioBase).length === 0 || ficheros(sitioPr).length === 0) {
  codigo = 1;
  partes.push('❌ Jekyll no ha construido nada: no hay página que comparar.');
}
if (coladas.length) {
  codigo = 1;
  partes.push(`❌ Se publicaría en malkevnia.com una carpeta que no es suya: ${coladas.map((c) => `${c}/`).join(', ')}. Añádela a \`exclude\` en _config.yml.`);
}
if (fuentes.length) {
  partes.push(`ℹ️ Este PR toca la web actual:\n${lista(fuentes)}`);
  partes.push(pagina.length ? `Con eso cambia lo publicado:\n${lista(pagina)}` : 'Aun así, lo publicado sale idéntico.');
} else if (pagina.length) {
  codigo = 1;
  partes.push(`❌ Este PR no toca la web actual, pero lo publicado cambia:\n${lista(pagina)}`);
} else {
  partes.push('✅ malkevnia.com sale idéntica con este PR.');
}

console.log(partes.join('\n\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${partes.join('\n\n')}\n`);
process.exitCode = codigo;
