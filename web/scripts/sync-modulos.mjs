// Trae a web/modulos/ lo que sirve la web de lo que hacen los demás hilos del proyecto. Uso:
//   npm run modulos:sync                 # origen por defecto: /mnt/project-files/modulos
//   npm run modulos:sync -- /otra/ruta   # o MODULOS_ORIGEN=/otra/ruta
//
// Qué hace falta sale del registro de salas: la nave unificada y los módulos sueltos que aún no están
// en ella. Los demás no se traen: la build de la nave ya lleva dentro los que usa y aquí solo serían
// decenas de MB repetidos.
import { spawnSync } from 'node:child_process';
import { cp, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { NAVE_UNIFICADA, salas } from '../src/lib/salas.ts';

const origen = process.argv[2] ?? process.env.MODULOS_ORIGEN ?? '/mnt/project-files/modulos';
const destino = join(import.meta.dirname, '..', 'modulos');

if (!existsSync(origen)) {
  console.error(`[modulos] no existe ${origen}`);
  process.exit(1);
}

/** Lo que no hace falta para servir un módulo: capturas, pruebas, versiones anteriores (_algo) y scripts de generación. */
const SOBRA = /(^|[\\/])([._][^\\/]+|capturas|pruebas|dev|node_modules)([\\/]|$)|captura[^\\/]*\.(png|jpe?g|webp)$|\.(py|rb|pyc|tgz|zip)$/i;
const todo = (f) => !SOBRA.test(f);

/** Carpetas que no monta ninguna sala pero leen las páginas Astro, y qué ficheros usan de ellas. */
const DATOS = {
  bitacora: (f) => f === '' || f === 'posts.json', // las entradas, para cuando no hay base de datos
};

const quiero = new Map(Object.entries(DATOS));
for (const s of salas) {
  const nombre = s.nave === undefined ? s.modulo : NAVE_UNIFICADA;
  if (nombre) quiero.set(nombre, todo);
}

/** Huella de una carpeta (ruta, tamaño y fecha de cada fichero), para saber si cambia mientras se copia. */
async function huella(dir) {
  const ficheros = (await readdir(dir, { recursive: true, withFileTypes: true })).filter((e) => e.isFile());
  const lineas = await Promise.all(ficheros.map(async (e) => {
    const f = join(e.parentPath, e.name);
    const { size, mtimeMs } = await stat(f);
    return `${f} ${size} ${mtimeMs}`;
  }));
  return lineas.sort().join('\n');
}

let fallos = 0;
for (const [nombre, sirve] of quiero) {
  const de = join(origen, nombre);
  const a = join(destino, nombre);
  if (!existsSync(de)) {
    if (!existsSync(a) && !(nombre in DATOS)) console.warn(`[modulos] ${nombre}: no está en ${origen}`);
    continue;
  }
  // Se copia aparte y se cambia de golpe: si algo falla a medias, se queda lo que había.
  const nuevo = join(destino, `.${nombre}.nuevo`);
  await rm(nuevo, { recursive: true, force: true });
  let entera = false;
  try {
    const antes = await huella(de);
    await cp(de, nuevo, { recursive: true, filter: (f) => sirve(f.slice(de.length).replace(/^[\\/]/, '')) });
    entera = (await huella(de)) === antes;
  } catch (e) {
    if (e.code !== 'ENOENT') throw e; // un fichero que desaparece a media copia: también estaba cambiando
  }
  if (!entera) {
    await rm(nuevo, { recursive: true, force: true });
    console.error(`[modulos] ${nombre}: su hilo lo estaba publicando mientras se copiaba; repite la orden en un minuto`);
    fallos++;
    continue;
  }
  await rm(a, { recursive: true, force: true });
  await rename(nuevo, a);
  console.log(`[modulos] ${nombre}`);
}

// Los nombres y los textos del canon (la biblia de lore): a la nave se los pone su construcción y a los
// módulos sueltos, esto. Si falta algo, el módulo se queda con los suyos y la orden no falla.
const canon = join(origen, '..', 'lore', 'aplicar.py');
const sueltos = salas.filter((s) => s.nave === undefined && s.modulo).map((s) => s.modulo);
const { status } = spawnSync('python3', [canon, join(destino, '..'), '--solo', sueltos.join()], { stdio: 'inherit' });
if (status !== 0) console.warn(`[modulos] ${sueltos.join(' y ')}: sin los textos del canon (${canon})`);

// La nave trae sus letras y Three.js. Los módulos sueltos usan esos mismos ficheros en vez de pedirlos a Google y a jsDelivr: si esos servidores
// no contestan se abren igual, y quien ya ha pasado por la nave no los baja otra vez.
const deCasa = [];
if (existsSync(join(destino, NAVE_UNIFICADA, 'index.html'))) {
  const portada = await readFile(join(destino, NAVE_UNIFICADA, 'index.html'), 'utf8');
  const { imports = {} } = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(portada)?.[1] ?? '{}');
  const DE_FUERA = { three: 'build/three.module.js', 'three/addons/': 'examples/jsm/' };
  for (const [nombre, ruta] of Object.entries(DE_FUERA)) {
    if (imports[nombre]?.startsWith('./')) deCasa.push([`https://cdn.jsdelivr.net/npm/three@0.160.0/${ruta}`, `../${NAVE_UNIFICADA}/${imports[nombre].slice(2)}`]);
  }
  if (existsSync(join(destino, NAVE_UNIFICADA, 'letras/letras.css'))) {
    deCasa.push([/<link rel="preconnect" href="https:\/\/fonts\.[^>]+>\s*/g, ''], [/https:\/\/fonts\.googleapis\.com\/css2\?[^"']+/g, `../${NAVE_UNIFICADA}/letras/letras.css`]);
  }
}

// Sus enlaces a malkevnia.com van a esta misma web, también en local y en preproducción (como en src/lib/bitacora.ts).
for (const nombre of sueltos.filter((n) => existsSync(join(destino, n)))) {
  for (const f of await readdir(join(destino, nombre), { recursive: true })) {
    if (!/\.(js|html)$/.test(f)) continue;
    const ruta = join(destino, nombre, f);
    const texto = await readFile(ruta, 'utf8');
    let local = texto.replaceAll('https://malkevnia.com/', '/');
    if (f.endsWith('.html')) for (const [fuera, aqui] of deCasa) local = local.replaceAll(fuera, aqui);
    if (local !== texto) await writeFile(ruta, local);
  }
}

// Lo que ya no pide ninguna sala desaparece de la web.
if (fallos === 0) {
  for (const e of await readdir(destino, { withFileTypes: true })) {
    if (!e.isDirectory() || quiero.has(e.name)) continue;
    await rm(join(destino, e.name), { recursive: true, force: true });
    console.log(`[modulos] ${e.name}: quitado, no lo usa ninguna sala`);
  }
}
process.exitCode = fallos ? 1 : 0;
