import { spawn, type ChildProcess } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { CATALOGO, DIR_MODULOS, DIR_WEB, FUENTE, PUERTO_WEB } from '../lib/entorno';
import { montajeEsperado, salas } from '../lib/salas';

/*
 * `npm run dev`, que es como se trabaja en local. El servidor de desarrollo de Astro intercepta las
 * URL /modulos/… por su cuenta, y web/integraciones/modulos-en-desarrollo.mjs lo evita: aquí se
 * comprueba que los módulos llegan tal cual están en disco, igual que en producción.
 */
const PUERTO = PUERTO_WEB + 10;
const DEV = `http://127.0.0.1:${PUERTO}`;
let dev: ChildProcess | undefined;
let salida = '';

test.beforeAll(async () => {
  test.setTimeout(90_000);
  // --ignore-lock: en primer plano y sin chocar con el `npm run dev` que haya abierto en la misma carpeta.
  dev = spawn(process.execPath, ['node_modules/astro/bin/astro.mjs', 'dev', '--ignore-lock', '--host', '127.0.0.1', '--port', String(PUERTO)], {
    cwd: DIR_WEB,
    env: { ...process.env, NODE_ENV: 'development', DATABASE_URL: '', CATALOGO_API_URL: FUENTE === 'catalogo' ? `${CATALOGO}/api/v1` : '', ASTRO_TELEMETRY_DISABLED: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  dev.stdout?.on('data', (d) => (salida += d));
  dev.stderr?.on('data', (d) => (salida += d));
  await expect
    .poll(() => fetch(`${DEV}/api/salud`).then((r) => r.status, () => 0), { message: 'astro dev no arranca', timeout: 60_000 })
    .toBe(200);
});

test.afterAll(async () => {
  if (test.info().status !== test.info().expectedStatus) console.log(salida.slice(-4000));
  dev?.kill();
});

test('las salas y sus módulos funcionan con `npm run dev`', async ({ request }) => {
  expect((await request.get(`${DEV}/nave`)).status()).toBe(200);

  // Como lo pide un iframe (Accept: text/html), que es lo que Astro bloqueaba
  const nave = montajeEsperado(salas.find((s) => s.slug === 'nave')!)!;
  const pagina = await request.get(DEV + nave, { headers: { Accept: 'text/html' } });
  expect(pagina.status()).toBe(200);
  expect(pagina.headers()['content-type']).toContain('text/html');

  // Y los .js sin transformar por Vite (importan 'three', que solo resuelve el import map del navegador)
  const kallax = 'nave-unificada/modulos/kallax-3d/kallax-3d.js';
  const js = await request.get(`${DEV}/modulos/${kallax}`);
  expect(js.status()).toBe(200);
  expect(await js.text()).toBe(await readFile(join(DIR_MODULOS, kallax), 'utf8'));

  // La colección de la consola llega a la nave también aquí
  if (FUENTE === 'catalogo') {
    const cine = await request.get(`${DEV}/modulos/nave-unificada/datos/filmoteca.js`);
    expect(await cine.text()).toContain('Lo contesta la web con lo que hay ahora en la consola del capitán');
  }
});
