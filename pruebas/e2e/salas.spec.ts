import { expect, test } from '@playwright/test';
import { vigilarConsola } from '../lib/consola';
import { FUENTE } from '../lib/entorno';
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
      await expect(marco).toHaveAttribute('src', esperado);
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

test('no falta en web/modulos/ nada de lo que montan las salas', () => {
  const vacias = salas.filter((s) => (s.nave !== undefined || s.modulo) && !montajeEsperado(s)).map((s) => s.slug);
  expect(vacias, 'salas en obras porque no está su módulo: npm run modulos:sync').toEqual([]);
});

test('una versión nueva de la nave se ve al momento, y lo que no cambia no se descarga otra vez', async ({ request }) => {
  const url = '/modulos/nave-unificada/index.html';
  const res = await request.get(url);
  expect(res.status()).toBe(200);
  expect(res.headers()['cache-control'], 'el navegador pregunta cada vez').toBe('no-cache');
  expect((await request.get(url, { headers: { 'If-None-Match': res.headers()['etag'] } })).status()).toBe(304);
});

test('los módulos no dejan salir de su carpeta', async ({ request }) => {
  for (const ruta of ['/modulos/%2e%2e/package.json', '/modulos/..%2f..%2fpackage.json', '/modulos/nave-unificada/%2e%2e/%2e%2e/package.json']) {
    const res = await request.get(ruta);
    expect(res.status(), ruta).toBe(404);
    expect(await res.text(), ruta).not.toContain('"dependencies"');
  }
});
