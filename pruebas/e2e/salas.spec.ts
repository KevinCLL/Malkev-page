import { utimesSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { vigilarConsola } from '../lib/consola';
import { DIR_MODULOS, FUENTE } from '../lib/entorno';
import { montajeEsperado, salas } from '../lib/salas';

/*
 * Cada ruta del registro de salas responde y monta lo que le toca: la página de su módulo en
 * un iframe a pantalla completa o, si aún no hay módulo, la sala "en obras". Aquí el iframe se
 * sustituye por una página vacía, para ir rápido: que el módulo arranque de verdad dentro de su
 * sala lo prueba modulos/humo-webgl.spec.ts.
 */
test.beforeEach(async ({ page }) => {
  await page.route('**/modulos/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>módulo</title>' }));
});

// Con el catálogo, /consola no es una sala: lleva al panel del capitán (consola.spec.ts).
for (const s of salas.filter((x) => x.slug !== 'puente' && !(x.slug === 'consola' && FUENTE === 'catalogo'))) {
  test(`${s.nombre} (${s.ruta})`, async ({ page, request }) => {
    const errores = vigilarConsola(page);
    const res = await page.goto(s.ruta);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(`${s.nombre} · La Malkevnia`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(s.nombre);

    const esperado = montajeEsperado(s);
    const marco = page.locator('iframe.modulo');
    if (esperado) {
      expect((await marco.getAttribute('src'))!.replace(/\/~\w{12}\//, '/')).toBe(esperado);
      await expect(marco).toHaveAttribute('title', s.nombre);
      await expect(marco).toBeVisible();
      // Y la página del módulo existe de verdad en el servidor
      const pagina = await request.get(esperado.split('#')[0]);
      expect(pagina.status(), esperado).toBe(200);
      expect(pagina.headers()['content-type']).toContain('text/html');
    } else {
      await expect(marco).toHaveCount(0);
      await expect(page.getByRole('navigation', { name: 'Salas de la nave' })).toBeVisible();
      if (s.modulo || s.nave !== undefined) await expect(page.getByText('Sala en obras')).toBeVisible();
    }
    expect(errores).toEqual([]);
  });
}

// Los módulos sueltos llevan en su dirección el mundo que enseñan, y la de la web va siempre a la par.
for (const s of salas.filter((x) => x.nave === undefined && montajeEsperado(x))) {
  test(`${s.ruta}: cada mundo tiene su enlace`, async ({ page }) => {
    const modulo = page.frameLocator('iframe.modulo').locator(':root');
    const suHash = () => modulo.evaluate(() => location.hash);
    await page.goto(`${s.ruta}#uno`);
    await expect.poll(suHash, 'el enlace llega al módulo').toBe('#uno');

    await modulo.evaluate(() => { location.hash = 'dos'; });
    await expect(page, 'viaja a otro mundo').toHaveURL(`${s.ruta}#dos`);
    await modulo.evaluate(() => history.replaceState(null, '', '#tres'));
    await expect(page, 'y también si no deja rastro en el historial').toHaveURL(`${s.ruta}#tres`);

    await page.evaluate(() => { location.hash = 'cuatro'; });
    await expect.poll(suHash, 'cambia la dirección de la web').toBe('#cuatro');
    await page.reload();
    await expect.poll(suHash, 'al recargar sigue ahí').toBe('#cuatro');

    await modulo.evaluate(() => history.replaceState(null, '', location.pathname));
    await expect(page, 'sale del mundo').toHaveURL(s.ruta);
  });
}

test('no falta en web/modulos/ nada de lo que montan las salas', () => {
  const vacias = salas.filter((s) => (s.nave !== undefined || s.modulo) && !montajeEsperado(s)).map((s) => s.slug);
  expect(vacias, 'salas en obras porque no está su módulo: npm run modulos:sync').toEqual([]);
});

/** Lo que le dice la web al navegador que haga con un fichero de modulos/ cuando lo guarda. */
const PARA_SIEMPRE = 'public, max-age=31536000, immutable';
const PREGUNTA = 'no-cache';

test('el navegador guarda la nave para siempre, y una versión nueva se ve al momento', async ({ request }) => {
  const nave = (await (await request.get('/nave')).text()).match(/<iframe[^>]* src="([^"#]+)/)![1];
  expect(nave, 'la versión va en la dirección, y con ella en la de todo lo que pide').toMatch(/^\/modulos\/~\w{12}\/nave-unificada\/index\.html$/);
  expect((await request.get(nave)).headers()['cache-control']).toBe(PARA_SIEMPRE);
  expect((await request.get(new URL('integracion.js', `http://nave${nave}`).pathname)).headers()['cache-control']).toBe(PARA_SIEMPRE);

  // Sin versión, o con la de una página abierta desde antes de ponerla al día, el navegador pregunta cada vez.
  for (const url of ['/modulos/nave-unificada/index.html', nave.replace(/~\w+/, '~deantes')]) {
    const res = await request.get(url);
    expect(res.status(), url).toBe(200);
    expect(res.headers()['cache-control'], url).toBe(PREGUNTA);
    expect((await request.get(url, { headers: { 'If-None-Match': res.headers()['etag'] } })).status(), url).toBe(304);
  }

  // Y por lo que sale de la consola también, haya contestado ella o el fichero de la nave.
  for (const datos of ['datos/filmoteca.js', 'modulos/libreria-3d/libreria-datos.js', 'modulos/kallax-3d/kallax-data.js', 'modulos/ordenador-abordo/datos-base.js', 'modulos/bitacora/posts.json']) {
    const res = await request.get(nave.replace('index.html', datos));
    expect(res.status(), datos).toBe(200);
    expect(res.headers()['cache-control'], datos).toBe(PREGUNTA);
  }
});

test('si los ficheros de la nave se vuelven a escribir iguales, su versión no cambia y nadie la baja otra vez', async ({ request }) => {
  const version = async () => (await (await request.get('/nave')).text()).match(/\/modulos\/~(\w{12})\//)![1];
  const antes = await version();
  const ahora = new Date();
  utimesSync(join(DIR_MODULOS, 'nave-unificada', 'index.html'), ahora, ahora); // como al clonar el repo o construir la imagen de Docker
  await new Promise((r) => setTimeout(r, 2_100)); // la web mira la carpeta cada dos segundos
  expect(await version()).toBe(antes);
});

test('los módulos no dejan salir de su carpeta', async ({ request }) => {
  for (const ruta of ['/modulos/%2e%2e/package.json', '/modulos/..%2f..%2fpackage.json', '/modulos/nave-unificada/%2e%2e/%2e%2e/package.json', '/modulos/~1/%2e%2e/%2e%2e/package.json', '/modulos/~1/..%2f..%2fpackage.json']) {
    const res = await request.get(ruta);
    expect(res.status(), ruta).toBe(404);
    expect(await res.text(), ruta).not.toContain('"dependencies"');
  }
});
