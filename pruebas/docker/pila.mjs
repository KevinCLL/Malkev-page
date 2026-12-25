// Lo común de las pruebas de despliegue: levantar los docker-compose de verdad, pedir páginas y
// mirar los puertos.
//
// No toca lo que ya esté desplegado en la misma máquina: cada pila tiene su nombre de proyecto,
// sus imágenes, sus puertos y sus volúmenes, y al acabar solo borra los suyos.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));

/** Ejecuta un comando desde la raíz del repo y devuelve lo que escribe; si falla, el error lleva su salida. */
function ejecutar(orden, args, env) {
  return new Promise((bien, mal) => {
    const p = spawn(orden, args, { cwd: RAIZ, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let salida = '';
    for (const flujo of [p.stdout, p.stderr]) flujo.setEncoding('utf8').on('data', (t) => { salida += t; });
    p.on('error', mal);
    p.on('close', (codigo) => {
      if (codigo === 0) bien(salida);
      else mal(new Error(`\`${orden} ${args.join(' ')}\` ha fallado (código ${codigo}):\n${salida.slice(-6000)}`));
    });
  });
}

/** Una clave de un solo uso, para bases de datos que se borran al terminar. */
export const clave = () => randomBytes(12).toString('hex');

/** Un grupo de servicios de docker compose: los archivos se dan desde la raíz del repo. */
export function pila(nombre, archivos, env = {}) {
  const base = ['compose', '-p', `malkevnia-pruebas-${nombre}`, ...archivos.flatMap((a) => ['-f', a])];
  const compose = (...args) => ejecutar('docker', [...base, ...args], env);
  return {
    compose,
    levantar: () => compose('up', '-d', '--build', '--wait', '--wait-timeout', '120'),
    parar: () => compose('down', '--timeout', '5'),
    borrar: () => compose('down', '-v', '--timeout', '5', '--remove-orphans'),
    /** Los servicios con su estado y los puertos que publican. */
    servicios: async () => (await compose('ps', '--format', 'json')).split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)),
  };
}

/** `describe` que levanta la pila, la borra al acabar y, si algo falla, enseña los registros de los contenedores. */
export function conPila(titulo, p, pruebas) {
  describe(titulo, () => {
    let fallos = 0;
    const apuntando = (fn) => async () => {
      try {
        await fn();
      } catch (e) {
        fallos++;
        throw e;
      }
    };
    before(apuntando(async () => {
      await p.borrar(); // por si la vez anterior se cortó a medias
      await p.levantar();
    }));
    after(async () => {
      if (fallos) console.error(`\n----- registros de «${titulo}» -----\n${await p.compose('logs', '--no-color', '--tail', '80')}`);
      await p.borrar();
    });
    pruebas((nombre, fn) => it(nombre, apuntando(fn)));
  });
}

/** Pide una dirección sin seguir redirecciones ni reutilizar la conexión (los contenedores se reinician por medio). */
export const pedir = (url, { headers, ...resto } = {}) =>
  fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15_000), headers: { Connection: 'close', ...headers }, ...resto });

/** Cuántas entradas hay en el feed de la web. */
export const entradasDelFeed = async (web) => ((await (await pedir(`${web}/feed.xml`)).text()).match(/<(item|entry)[\s>]/g) ?? []).length;

/** Rutas que tienen que funcionar en cualquier modo de despliegue, con el código que devuelven. */
const RUTAS = [
  ['/', 200],
  ['/bitacora', 200],
  ['/bitacora/proyecto-arca-trasfondo', 200],
  ['/bitacora/no-existe', 404],
  ['/blog/2026/05/25/proyecto-arca-trasfondo/', 301],
  ['/feed.xml', 200],
  ['/modulos/nave-unificada/index.html', 200],
  ['/assets/img/Malkevnia.png', 200],
];

export function rutasDeLaWeb(prueba, web) {
  for (const [ruta, codigo] of RUTAS) {
    prueba(`${ruta} responde ${codigo}`, async () => {
      assert.equal((await pedir(web + ruta)).status, codigo);
    });
  }
  prueba('no se puede salir de la carpeta de módulos', async () => {
    // Codificados, porque fetch resuelve los «..» antes de pedirlos.
    for (const ruta of ['/modulos/%2e%2e/package.json', '/modulos/..%2fpackage.json', '/modulos/nave-unificada/%2e%2e%2f%2e%2e%2fpackage.json']) {
      assert.notEqual((await pedir(web + ruta)).status, 200, ruta);
    }
  });
}

/** Docker se salta el cortafuegos del servidor: lo que no se publique en 127.0.0.1 queda abierto a internet. */
export function soloPuertosLocales(prueba, p) {
  prueba('solo publica puertos en 127.0.0.1, y el de PostgreSQL nunca', async () => {
    const servicios = await p.servicios();
    assert.ok(servicios.length > 0, 'no hay ningún servicio en marcha');
    for (const s of servicios) {
      const publicados = (s.Publishers ?? []).filter((x) => x.PublishedPort);
      if (s.Service === 'db') assert.deepEqual(publicados, [], 'PostgreSQL no debe publicar puertos');
      for (const x of publicados) assert.equal(x.URL, '127.0.0.1', `${s.Service} publica el puerto ${x.PublishedPort} en ${x.URL}`);
    }
  });
}
