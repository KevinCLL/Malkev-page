// `node probar`: la web entera en el ordenador de cualquiera con una orden, desde el repo recién clonado.
// El CI lo prueba también en Windows. Guarda sus datos en una carpeta temporal: no toca los de probar/datos.
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { connect } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { setTimeout as esperar } from 'node:timers/promises';
import { abrirEnConsola } from './consola.mjs';

const RAIZ = join(import.meta.dirname, '..', '..');
const DATOS = mkdtempSync(join(tmpdir(), 'malkevnia probar ')); // con espacios, como muchas carpetas de Windows
const SITIO = 'http://127.0.0.1:4470';

async function arrancar(...args) {
  const p = fork(join(RAIZ, 'probar', 'arrancar.mjs'), ['--sin-navegador', '--puerto', '4470', '--datos', DATOS, ...args], { silent: true });
  let salida = '';
  for (const flujo of [p.stdout, p.stderr]) flujo.setEncoding('utf8').on('data', (t) => { salida += t; });
  const cierre = once(p, 'exit').then(([codigo]) => codigo);
  const cuenta = await Promise.race([
    once(p, 'message').then(([m]) => m),
    cierre.then((codigo) => { throw new Error(`se ha cerrado sin arrancar (código ${codigo}):\n${salida}`); }),
  ]);
  console.log(salida);
  return { cuenta, cerrar: () => { if (p.connected) p.send('cerrar'); return cierre; } };
}

/** Si alguien contesta en esa dirección y ese puerto. */
const contesta = (host, port) => new Promise((bien) => {
  const s = connect({ host, port, timeout: 5000 });
  const acabar = (si) => { s.destroy(); bien(si); };
  s.on('connect', () => acabar(true)).on('error', () => acabar(false)).on('timeout', () => acabar(false));
});

const pedir = (ruta, opciones) => fetch(SITIO + ruta, { redirect: 'manual', signal: AbortSignal.timeout(15_000), ...opciones });

describe('La web entera con «node probar»', { timeout: 600_000 }, () => {
  let copia;
  before(async () => { copia = await arrancar(); });
  after(async () => {
    await copia?.cerrar();
    rmSync(DATOS, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  });

  it('sirve las salas, la nave, los archivos de las entradas y la consola', async () => {
    for (const ruta of ['/', '/nave', '/biblioteca', '/bitacora', '/bitacora/proyecto-arca-trasfondo', '/modulos/nave-unificada/index.html', '/assets/img/Malkevnia.png', '/admin/']) {
      assert.equal((await pedir(ruta)).status, 200, ruta);
    }
    assert.equal((await (await pedir('/api/salud')).json()).catalogo, 'ok');
  });

  it('solo se ve desde este ordenador', async (t) => {
    const { puertos } = copia.cuenta;
    assert.equal(puertos.length, 4, 'web con su proxy, catálogo y PostgreSQL');
    for (const puerto of puertos) assert.equal(await contesta('127.0.0.1', puerto), true, `nadie en el puerto ${puerto}`);
    const enLaRed = Object.values(networkInterfaces()).flat().filter((i) => !i.internal && i.family === 'IPv4').map((i) => i.address);
    if (!enLaRed.length) return t.skip('este ordenador no está en ninguna red');
    await Promise.all(enLaRed.flatMap((ip) => puertos.map(async (puerto) => assert.equal(await contesta(ip, puerto), false, `${ip}:${puerto} se ve desde la red`))));
  });

  it('trae la bitácora, la colección y las Kallax', async () => {
    const total = async (ruta) => (await (await pedir(ruta)).json()).total;
    assert.ok(await total('/api/v1/posts?limit=1') >= 100, 'faltan entradas');
    assert.ok(await total('/api/v1/items?limit=1') >= 3900, 'faltan cosas de la colección');
    const { collections } = await (await pedir('/api/v1/collections')).json();
    assert.ok(collections.find((c) => c.slug === 'kallax-1').item_count > 0, 'la Kallax está vacía');
    // Y la nave enseña esa colección, no la que trae su build.
    for (const datos of ['datos/filmoteca.js', 'modulos/libreria-3d/libreria-datos.js', 'modulos/kallax-3d/kallax-data.js', 'modulos/ordenador-abordo/datos-base.js']) {
      assert.match(await (await pedir(`/modulos/nave-unificada/${datos}`)).text(), /^\/\/ Lo contesta la web/, datos);
    }
  });

  it('el capitán entra con la cuenta que se le enseña, publica y se le encuentra', async () => {
    const entrar = await pedir('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: copia.cuenta.usuario, password: copia.cuenta.clave }),
    });
    assert.equal(entrar.status, 200);
    const { csrf } = await entrar.json();
    const publicar = await pedir('/api/v1/admin/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, Cookie: entrar.headers.get('set-cookie').split(';')[0] },
      body: JSON.stringify({ title: 'Ávila y el ÑANDÚ', content_html: '<p>Escrito en esta copia.</p>', status: 'published' }),
    });
    assert.equal(publicar.status, 201);
    assert.match(await (await pedir('/bitacora/avila-y-el-nandu')).text(), /Escrito en esta copia/);
    // Las tildes y las mayúsculas dan igual también con el PostgreSQL empaquetado.
    for (const q of ['ávila', 'NANDU']) {
      const { posts } = await (await pedir(`/api/v1/posts?q=${encodeURIComponent(q)}`)).json();
      assert.ok(posts.some((p) => p.slug === 'avila-y-el-nandu'), `no sale al buscar «${q}»`);
    }
  });

  it('al cerrarla no deja nada en marcha, y lo escrito sigue ahí al volver', async () => {
    assert.equal(await copia.cerrar(), 0);
    assert.equal(existsSync(join(DATOS, 'postgres', 'postmaster.pid')), false, 'PostgreSQL sigue en marcha');
    await assert.rejects(pedir('/'), 'el puerto sigue ocupado');
    copia = await arrancar();
    assert.equal((await pedir('/bitacora/avila-y-el-nandu')).status, 200);
  });

  const WINDOWS = process.platform === 'win32';
  for (const [aunque, como] of [
    ['', {}],
    [', aunque alguien haya hecho clic dentro de su consola', { clic: true }],
    [', aunque sus servidores se enteren antes que ella', { clic: WINDOWS, antes: true }],
  ]) {
    it(`con Ctrl+C se cierra sola y tampoco deja nada${aunque}`, { skip: como.clic && !WINDOWS }, async () => {
      await copia.cerrar();
      const consola = abrirEnConsola([join(RAIZ, 'probar', 'arrancar.mjs'), '--sin-navegador', '--puerto', '4470', '--datos', DATOS], como);
      let lista = false;
      for (let i = 0; i < 240 && !lista; i++) { lista = (await pedir('/api/salud').catch(() => null))?.ok; if (!lista) await esperar(500); }
      assert.ok(lista, `no arranca:\n${consola.dicho.join('\n')}`);
      const codigo = await consola.ctrlC(), dicho = consola.dicho.join('\n');
      assert.equal(codigo, 0, `no se cierra bien:\n${dicho}`);
      if (como.clic) assert.match(dicho, /^seleccionando [1-9]/m, 'el clic no ha tenido efecto, así que esto no prueba nada');
      assert.equal(existsSync(join(DATOS, 'postgres', 'postmaster.pid')), false, 'PostgreSQL sigue en marcha');
      await assert.rejects(pedir('/'), 'el puerto sigue ocupado');
      copia = await arrancar();
    });
  }

  it('con --de-cero vuelve a estar como el primer día', async () => {
    await copia.cerrar();
    copia = await arrancar('--de-cero');
    assert.equal((await pedir('/bitacora/avila-y-el-nandu')).status, 404);
    assert.equal((await pedir('/bitacora/proyecto-arca-trasfondo')).status, 200);
  });
});
