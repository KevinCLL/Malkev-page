// Levanta la nueva malkevnia.com entera en tu ordenador: web, nave, catálogo, consola del capitán y base de datos.
// Desde la raíz del repo, sin instalar nada:
//
//   node probar
//
//   --puerto 5000             otro puerto (por defecto, 4480)
//   --sin-navegador           no abre el navegador al terminar
//   --importar catalogo.sql   carga además lo que sacan los importadores (packages/importadores)
//   --de-cero                 borra lo que hayas escrito aquí y empieza de nuevo
//   --datos carpeta           dónde guardarlo todo (por defecto, probar/datos)
//
// PostgreSQL viene en un paquete de npm y solo escucha en este ordenador. Con PROBAR_DATABASE_URL usa otro.
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { join, relative, resolve } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { conNodeAlDia } from './node.mjs';

await conNodeAlDia();

const { values: opciones } = parseArgs({
  options: {
    puerto: { type: 'string', default: '4480' },
    datos: { type: 'string' },
    importar: { type: 'string' },
    'de-cero': { type: 'boolean', default: false },
    'sin-navegador': { type: 'boolean', default: false },
  },
});

const WINDOWS = process.platform === 'win32';
const AQUI = import.meta.dirname;
const RAIZ = join(AQUI, '..');
const WEB = join(RAIZ, 'web');
const CATALOGO = join(RAIZ, 'packages', 'catalogo');
const DATOS = resolve(opciones.datos ?? join(AQUI, 'datos'));
const REGISTROS = join(DATOS, 'registros');
/** Cuenta de esta copia: la base de datos solo se ve desde este ordenador. */
const CAPITAN = { usuario: 'capitan', clave: 'calma-y-estrellas' };

/* ------------------------------------------------------------------ órdenes y servidores */

const ultimas = (registro, n = 25) => readFileSync(registro, 'utf8').trimEnd().split(/\r?\n/).slice(-n).join('\n');

/** Lanza un programa. Escribe a un fichero, no a esta consola: así PostgreSQL no se queda enganchado a ella. */
function lanzar(registro, orden, args, resto) {
  const fd = openSync(registro, 'a');
  // npm en Windows es un .cmd, que solo arranca con shell; las órdenes de npm van enteras, sin argumentos sueltos.
  const p = spawn(orden, args, { stdio: ['ignore', fd, fd], windowsHide: true, ...resto });
  closeSync(fd);
  return p;
}

/** Ejecuta un programa hasta que acaba. Si falla, el error lleva lo último que escribió. */
async function ejecutar(nombre, orden, args = [], resto = {}) {
  const registro = join(REGISTROS, `${nombre}.log`);
  writeFileSync(registro, '');
  const p = lanzar(registro, orden, args, resto);
  const codigo = await new Promise((bien, mal) => p.on('error', mal).on('exit', bien));
  if (codigo !== 0) throw new Error(`Ha fallado «${nombre}» (código ${codigo}):\n\n${ultimas(registro)}\n\nTodo lo que escribió está en ${registro}`);
}
const npm = (nombre, orden, cwd) => ejecutar(nombre, `npm ${orden}`, [], { cwd, shell: true });
const node = (nombre, script, cwd, env) => ejecutar(nombre, process.execPath, [script], { cwd, env });

const servidores = [];
/** Cómo acaba un programa al que se le ha pedido que se cierre: bien, con el código que pone Windows a Ctrl+C, o por un aviso. */
const PEDIDO = [0, 0xC000013A, 'SIGINT', 'SIGTERM', 'SIGHUP'];
/** Un servidor que se queda en marcha. Si se cae él solo, se cierra todo y se dice por qué. */
function servidor(nombre, args, cwd, env) {
  const registro = join(REGISTROS, `${nombre}.log`);
  writeFileSync(registro, '');
  const p = lanzar(registro, process.execPath, args, { cwd, env });
  p.on('exit', async (codigo, aviso) => {
    // Ctrl+C les llega a todos a la vez, y un servidor puede haberse ido antes de que se entere este programa. Eso no es caerse, y
    // decirlo sería peor que callar: con un clic dentro de la consola, quien escribe en ella se queda esperando y no se cierra nunca.
    if (PEDIDO.includes(aviso ?? codigo)) return cerrar();
    await esperar(2000); // y si lo que se le va es la base de datos, se cae de verdad
    if (cerrando) return;
    console.error(`\n  ✗ Se ha parado «${nombre}» (código ${codigo}):\n\n${ultimas(registro)}\n\n  Todo lo que escribió está en ${registro}`);
    cerrar(1);
  });
  servidores.push(p);
}

async function responde(url, plazo) {
  try {
    return await fetch(url, { signal: AbortSignal.timeout(plazo), redirect: 'manual' });
  } catch {
    return null;
  }
}
async function hastaQueResponda(url) {
  for (let i = 0; i < 240 && !cerrando; i++) {
    if ((await responde(url, 5000))?.ok) return;
    await esperar(250);
  }
  if (!cerrando) throw new Error(`${url} no responde después de un minuto. Los registros están en ${REGISTROS}`);
}

/** Un puerto que esté libre: el que se pide o, si es 0, el que diga el sistema. */
const puertoLibre = (puerto = 0) => new Promise((bien) => {
  const s = createServer().once('error', () => bien(null));
  s.listen(puerto, '127.0.0.1', () => {
    const { port } = s.address();
    s.close(() => bien(port));
  });
});

/* ------------------------------------------------------------------ preparar */

/** Con qué package-lock.json se instaló una carpeta, para no repetir `npm ci` si no ha cambiado. */
const selloDe = (carpeta) => join(carpeta, 'node_modules', '.probar');
const huellaDe = (carpeta) => createHash('sha256').update(readFileSync(join(carpeta, 'package-lock.json'))).digest('hex');
const sinInstalar = (carpeta) => !existsSync(selloDe(carpeta)) || readFileSync(selloDe(carpeta), 'utf8') !== huellaDe(carpeta);
async function instalar(carpeta) {
  await npm(`instalar-${relative(RAIZ, carpeta).replace(/\W+/g, '-')}`, 'ci --no-audit --no-fund', carpeta);
  writeFileSync(selloDe(carpeta), huellaDe(carpeta));
}

/** Nombre, tamaño y fecha de cada fichero: basta para saber si ha cambiado algo, también si se ha quitado. */
function ficheros(ruta) {
  const st = statSync(ruta);
  return st.isDirectory() ? readdirSync(ruta).map((f) => ficheros(join(ruta, f))).join('') : `${ruta} ${st.size} ${st.mtimeMs}\n`;
}
/** `npm run build`, solo si ha cambiado algo desde la última vez. */
async function construir(carpeta, fuentes) {
  const sello = join(carpeta, 'dist', '.probar');
  const estado = () => createHash('sha256').update(fuentes.map((f) => ficheros(join(carpeta, f))).join('')).digest('hex');
  if (existsSync(sello) && readFileSync(sello, 'utf8') === estado()) return;
  await npm(`construir-${relative(RAIZ, carpeta).replace(/\W+/g, '-')}`, 'run build', carpeta);
  writeFileSync(sello, estado()); // después de construir: la propia build deja las imágenes en public/
}

let postgres = null; // { pg_ctl, carpeta } mientras esté en marcha
const pararPostgres = ({ pg_ctl, carpeta }) =>
  ejecutar('postgres-parar', pg_ctl, ['stop', '-D', carpeta, '-m', 'fast', '-w']).catch(() => {}); // o no estaba en marcha

/** PostgreSQL de verdad, con sus datos en probar/datos/postgres. Devuelve su dirección. */
async function baseDeDatos() {
  if (process.env.PROBAR_DATABASE_URL) return process.env.PROBAR_DATABASE_URL;
  const paquete = `@embedded-postgres/${WINDOWS ? 'windows' : process.platform}-${process.arch}`;
  const { initdb, pg_ctl } = await import(paquete).catch(() => {
    throw new Error(`No hay PostgreSQL empaquetado para este sistema (${paquete}). Dale la dirección de uno en PROBAR_DATABASE_URL.`);
  });
  const carpeta = join(DATOS, 'postgres');
  const claveBd = join(DATOS, 'clave-postgres.txt');
  // Si la vez anterior se cerró de golpe, puede haberse quedado en marcha.
  await pararPostgres({ pg_ctl, carpeta });
  if (opciones['de-cero']) {
    for (const f of readdirSync(DATOS)) if (f !== 'registros' && f !== 'node') rmSync(join(DATOS, f), { recursive: true, force: true });
  }
  if (!existsSync(join(DATOS, 'postgres-listo'))) {
    rmSync(carpeta, { recursive: true, force: true });
    writeFileSync(claveBd, randomBytes(18).toString('base64url'), { mode: 0o600 });
    // Mismas reglas de texto en todos los sistemas, y que sepan pasar «Á» a «á» (las búsquedas lo usan).
    await ejecutar('postgres-crear', initdb, [
      '-D', carpeta, '-U', 'malkevnia', '-A', 'scram-sha-256', `--pwfile=${claveBd}`,
      '-E', 'UTF8', '--locale=C', '--locale-provider=builtin', '--builtin-locale=C.UTF-8',
    ]);
    appendFileSync(join(carpeta, 'postgresql.conf'), "\n# De «node probar»\nlisten_addresses = '127.0.0.1'\nunix_socket_directories = ''\n");
    writeFileSync(join(DATOS, 'postgres-listo'), '');
  }
  const puerto = await puertoLibre();
  await ejecutar('postgres-arrancar', pg_ctl, ['start', '-D', carpeta, '-w', '-l', join(REGISTROS, 'postgres.log'), '-o', `-p ${puerto}`]);
  postgres = { pg_ctl, carpeta };
  return `postgres://malkevnia:${readFileSync(claveBd, 'utf8').trim()}@127.0.0.1:${puerto}/postgres`;
}

/** El SQL de los importadores (una transacción que se puede repetir), sin necesidad de psql. */
async function importar(url, fichero) {
  const { Client } = createRequire(join(CATALOGO, 'package.json'))('pg');
  const cliente = new Client({ connectionString: url });
  await cliente.connect();
  try {
    await cliente.query(readFileSync(fichero, 'utf8'));
  } finally {
    await cliente.end();
  }
}

/* ------------------------------------------------------------------ arrancar y cerrar */

let cerrando = null;
/** Para los servidores y, el último, PostgreSQL, que así guarda todo y se cierra bien. */
function cerrar(codigo = 0) {
  cerrando ??= (async () => {
    const vivos = servidores.filter((p) => p.exitCode === null && p.signalCode === null);
    await Promise.all(vivos.map((p) => { const fin = once(p, 'exit'); p.kill(); return fin; }));
    if (postgres) await pararPostgres(postgres);
    process.exit(codigo);
  })();
  return cerrando;
}
// Aquí no se escribe nada: si alguien ha hecho clic dentro de una consola de Windows, el programa que escribe en ella se queda esperando.
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => cerrar());
// Quien la ha lanzado (las pruebas, o el Node antiguo de node.mjs) avisa así: en Windows no hay otra forma.
process.on('message', (m) => { if (m === 'cerrar') cerrar(); });
process.on('disconnect', () => cerrar()); // y si desaparece sin avisar, tampoco se queda nada en marcha

function abrirNavegador(url) {
  if (opciones['sin-navegador'] || !process.stdout.isTTY) return;
  const [orden, ...args] = WINDOWS ? ['cmd', '/c', 'start', '', url] : [process.platform === 'darwin' ? 'open' : 'xdg-open', url];
  spawn(orden, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

async function paso(texto, fn) {
  const desde = performance.now();
  process.stdout.write(`  … ${texto}${process.stdout.isTTY ? '\r' : '\n'}`);
  const resultado = await fn();
  if (!cerrando) console.log(`  ✓ ${texto} (${((performance.now() - desde) / 1000).toFixed(1)} s)`);
  return resultado;
}

async function arrancar() {
  console.log('\nLa Malkevnia, en tu ordenador\n');
  let puerto = Number(opciones.puerto);
  if ((await (await responde(`http://127.0.0.1:${puerto}/api/salud`, 1500))?.json().catch(() => null))?.estado) {
    console.log(`  Ya estaba en marcha: http://localhost:${puerto}\n`);
    abrirNavegador(`http://localhost:${puerto}`);
    if (process.connected) process.disconnect();
    return;
  }
  while (!(await puertoLibre(puerto))) puerto++;

  mkdirSync(REGISTROS, { recursive: true });

  const pendientes = [AQUI, WEB, CATALOGO].filter(sinInstalar);
  if (pendientes.length) await paso('Descargar lo que hace falta (solo la primera vez)', () => Promise.all(pendientes.map(instalar)));
  await paso('Web y consola del capitán', () => Promise.all([
    construir(WEB, ['src', 'public', 'integraciones', 'scripts', 'astro.config.mjs', 'package.json']),
    construir(CATALOGO, ['admin', 'vite.config.js', 'package.json']),
  ]));

  const url = await paso('Base de datos', baseDeDatos);
  const [puertoWeb, puertoCatalogo] = [await puertoLibre(), await puertoLibre()];
  // Todo escucha solo en este ordenador: la contraseña del capitán está a la vista de cualquiera en este fichero.
  const entorno = { ...process.env, NODE_ENV: 'production', TZ: 'Europe/Madrid', HOST: '127.0.0.1' };
  const entornoCatalogo = {
    ...entorno, DATABASE_URL: url, PORT: puertoCatalogo, UPLOADS_DIR: join(DATOS, 'subidas'),
    ADMIN_USER: CAPITAN.usuario, ADMIN_PASSWORD: CAPITAN.clave,
  };
  const cargada = join(DATOS, 'bitacora-y-coleccion-listas');
  await paso(existsSync(cargada) ? 'Tablas al día' : 'Tu bitácora, tu colección y tus Kallax', async () => {
    await node('migrar', 'scripts/migrate.js', CATALOGO, entornoCatalogo);
    // Solo la primera vez: así, lo que borres no vuelve.
    if (!existsSync(cargada)) await node('cargar', 'scripts/seed.js', CATALOGO, entornoCatalogo);
    writeFileSync(cargada, '');
  });
  if (opciones.importar) await paso(`Datos de ${opciones.importar}`, () => importar(url, resolve(opciones.importar)));

  await paso('Servidores', async () => {
    const [web, catalogo] = [`http://127.0.0.1:${puertoWeb}`, `http://127.0.0.1:${puertoCatalogo}`];
    servidor('catalogo', ['server/index.js'], CATALOGO, entornoCatalogo);
    servidor('web', ['dist/server/entry.mjs'], WEB, {
      ...entorno, PORT: puertoWeb, DATABASE_URL: '', CATALOGO_API_URL: `${catalogo}/api/v1`,
    });
    // A la web se le pide ya la nave: la primera vez la lee entera para saber su versión, y en Windows, con el antivirus mirando, es un segundo.
    await Promise.all([hastaQueResponda(`${catalogo}/api/v1`), hastaQueResponda(`${web}/nave`)]);
    // Delante, el mismo reparto que hará el Caddy del servidor (ver web/DESPLIEGUE.md).
    servidor('proxy', [join(RAIZ, 'pruebas', 'lib', 'proxy.mjs'), String(puerto), web, catalogo], RAIZ, entorno);
    await hastaQueResponda(`http://127.0.0.1:${puerto}/api/salud`);
  });
  if (cerrando) return;

  const sitio = `http://localhost:${puerto}`;
  console.log(`
  Ya está. Ábrela en ${sitio}

    La nave      ${sitio}/nave
    La bitácora  ${sitio}/bitacora
    La consola   ${sitio}/consola   usuario ${CAPITAN.usuario}, contraseña ${CAPITAN.clave}

  Lo que escribas se guarda en ${DATOS}
  Para cerrarla, pulsa Ctrl+C.
`);
  const puertos = [puerto, puertoWeb, puertoCatalogo, ...(postgres ? [Number(new URL(url).port)] : [])];
  process.send?.({ sitio, puertos, ...CAPITAN });
  abrirNavegador(sitio);
}

arrancar().catch((e) => {
  if (cerrando) return;
  console.error(`\n\n  ✗ ${e.message}\n`);
  cerrar(1);
});
