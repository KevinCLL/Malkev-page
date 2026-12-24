// La web pide un Node reciente (web/package.json). Si el de este ordenador es anterior, «node probar» descarga el
// oficial en probar/datos/node y sigue con él. El del sistema se queda como está.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = '22.24.0';
/** Para qué sistemas hay descarga, con su SHA-256 de https://nodejs.org/dist/v22.24.0/SHASUMS256.txt */
const DESCARGAS = {
  'win32-x64': ['win-x64', 'zip', '4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366'],
  'darwin-x64': ['darwin-x64', 'tar.gz', 'c31d8e8e0312aa534472f9bbc08745cc00df11ec32038a29a52c34a486478741'],
  'darwin-arm64': ['darwin-arm64', 'tar.gz', '3c50870c74752340f1413be9b5005f1b1d71dbbe8e1a890a9425568614a75b5b'],
  'linux-x64': ['linux-x64', 'tar.gz', '041b90ba23e6cdf953295aa9eb437e4eba1e161eb492d52b63c1860ae428a463'],
  'linux-arm64': ['linux-arm64', 'tar.gz', 'c43161714546e5d65752727747aa2cec49248b03429bc26d406a8c1b097cee85'],
};

const AQUI = fileURLToPath(new URL('.', import.meta.url));
const MINIMA = JSON.parse(readFileSync(join(AQUI, '..', 'web', 'package.json'), 'utf8')).engines.node.replace('>=', '');
const sirve = (version) => version.localeCompare(MINIMA, 'en', { numeric: true }) >= 0;

/** Deja el Node oficial en probar/datos/node, si no está ya, y devuelve la carpeta de sus programas. */
async function descargar() {
  const [sistema, extension, sha256] = DESCARGAS[`${process.platform}-${process.arch}`] ?? [];
  if (!sistema) throw new Error(`no hay descarga para este sistema (${process.platform}-${process.arch})`);
  if (!sirve(VERSION)) throw new Error(`el ${VERSION}, que es el que descarga probar/node.mjs, tampoco sirve`);
  const nombre = `node-v${VERSION}-${sistema}`;
  const datos = join(AQUI, 'datos', 'node');
  const carpeta = join(datos, nombre);
  const aMedias = join(datos, `a-medias.${extension}`); // se borra al terminar: si sigue ahí, la última vez se cortó
  if (!existsSync(carpeta) || existsSync(aMedias)) {
    console.log(`\nTu Node es el ${process.versions.node} y la web pide el ${MINIMA} o posterior.\nDescargando el ${VERSION}, solo para esta carpeta…`);
    const respuesta = await fetch(`https://nodejs.org/dist/v${VERSION}/${nombre}.${extension}`);
    if (!respuesta.ok) throw new Error(`nodejs.org contesta ${respuesta.status}`);
    const archivo = Buffer.from(await respuesta.arrayBuffer());
    if (createHash('sha256').update(archivo).digest('hex') !== sha256) throw new Error('la descarga ha llegado mal');
    mkdirSync(datos, { recursive: true });
    writeFileSync(aMedias, archivo);
    // El tar de Windows abre también los .zip; el de Git, que puede ir antes en el PATH, no.
    const tar = process.platform === 'win32' ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar';
    const { status, stderr, error } = spawnSync(tar, ['-xf', `a-medias.${extension}`], { cwd: datos, encoding: 'utf8' });
    if (status !== 0) throw error ?? new Error(stderr);
    rmSync(aMedias, { recursive: true, maxRetries: 10, retryDelay: 200 }); // el antivirus puede tenerlo cogido un momento
  }
  return process.platform === 'win32' ? carpeta : join(carpeta, 'bin');
}

/** Con un Node que sirve no hace nada. Con uno anterior, el trabajo lo hace otro proceso y este espera a que acabe. */
export async function conNodeAlDia() {
  if (sirve(process.versions.node)) return;
  let programas;
  try {
    programas = await descargar();
  } catch (e) {
    console.error(`\n  ✗ Hace falta Node ${MINIMA} o posterior, tienes el ${process.versions.node} y no he podido descargar otro: ${e.message}\n    Instálalo desde https://nodejs.org y vuelve a probar.\n`);
    process.exit(1);
  }
  process.env.PATH = programas + delimiter + process.env.PATH; // el npm que se use después, también de aquí
  const relevo = spawn(join(programas, 'node'), process.argv.slice(1), { stdio: ['inherit', 'inherit', 'inherit', 'ipc'] });
  relevo.on('message', (m) => process.send?.(m));
  process.on('message', (m) => relevo.send(m));
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => relevo.connected && relevo.send('cerrar'));
  process.exit(await new Promise((bien, mal) => relevo.on('error', mal).on('exit', bien)) ?? 1);
}
