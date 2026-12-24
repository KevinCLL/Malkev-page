// Trae a web/modulos/ lo que sirve la web de lo que hacen los demás hilos del proyecto. Uso:
//   npm run modulos:sync                 # origen por defecto: /mnt/project-files/modulos
//   npm run modulos:sync -- /otra/ruta   # o MODULOS_ORIGEN=/otra/ruta
//
// Qué hace falta sale del registro de salas: la nave unificada y los módulos sueltos que aún no están
// en ella. Los demás no se traen: la build de la nave ya lleva dentro los que usa y aquí solo serían
// decenas de MB repetidos.
import { cp, readdir, rename, rm, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { NAVE_UNIFICADA, salas } from '../src/lib/salas.ts';

const origen = process.argv[2] ?? process.env.MODULOS_ORIGEN ?? '/mnt/project-files/modulos';
const destino = join(import.meta.dirname, '..', 'modulos');

if (!existsSync(origen)) {
  console.error(`[modulos] no existe ${origen}`);
  process.exit(1);
}

/** Lo que no hace falta para servir un módulo: capturas, pruebas, trabajo a medias y scripts de generación. */
const SOBRA = /(^|[\\/])(\.[^\\/]+|capturas|pruebas|dev|__pycache__|node_modules)([\\/]|$)|captura[^\\/]*\.(png|jpe?g|webp)$|\.(py|rb|pyc|tgz|zip)$/i;
const todo = (f) => !SOBRA.test(f);

/** Carpetas que no monta ninguna sala pero leen las páginas Astro, y qué ficheros usan de ellas. */
const DATOS = {
  bitacora: (f) => f === '' || f === 'posts.json', // las entradas, para cuando no hay base de datos
  i18n: todo, // textos traducidos (hilo "PWA, inglés y SEO")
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

// Lo que ya no pide ninguna sala desaparece de la web.
if (fallos === 0) {
  for (const e of await readdir(destino, { withFileTypes: true })) {
    if (!e.isDirectory() || quiero.has(e.name)) continue;
    await rm(join(destino, e.name), { recursive: true, force: true });
    console.log(`[modulos] ${e.name}: quitado, no lo usa ninguna sala`);
  }
}
process.exitCode = fallos ? 1 : 0;
