import { expect, test } from '@playwright/test';
import { enElMenu } from '../lib/capitan';
import { letrasCargadas, vigilarConsola } from '../lib/consola';
import { CAPITAN, FUENTE, HAY_CATALOGO } from '../lib/entorno';

/*
 * La consola del capitán es el panel de packages/catalogo, publicado en /admin (en producción por
 * el proxy; aquí por lib/proxy.mjs, con el mismo reparto de rutas). Si la web lee del catálogo,
 * /consola lleva aquí; si no, es una sala más y la prueba salas.spec.ts.
 */
test.describe('Consola del capitán (/admin)', () => {
  test.skip(!HAY_CATALOGO, 'Sin CATALOGO_DATABASE_URL no se levanta el catálogo');

  test('/consola lleva al panel', async ({ page }) => {
    test.skip(FUENTE !== 'catalogo', 'Sin el catálogo detrás de la web, /consola es una sala');
    await page.goto('/consola');
    await expect(page).toHaveURL(/\/admin\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Consola del capitán');
  });

  test('pide la contraseña y deja entrar al capitán', async ({ page }) => {
    // Una contraseña mala da 401 y el navegador lo apunta en la consola: es lo esperado.
    const errores = vigilarConsola(page, { ignorar: [/status of 401/] });
    const res = await page.goto('/admin/');
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Consola del capitán');

    await page.getByLabel('Usuario').fill(CAPITAN.usuario);
    await page.getByLabel('Contraseña').fill('esta-no-es');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('Usuario o contraseña incorrectos.')).toBeVisible();

    await page.getByLabel('Contraseña').fill(CAPITAN.clave);
    await page.getByRole('button', { name: 'Entrar' }).click();
    // El puente del panel: saludo y recuentos que vienen de PostgreSQL (el seed carga las entradas y la colección)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/, capitán$/);
    await expect(page.getByText(/A bordo hay [\d.]+ cosas catalogadas y \d+ entradas en la bitácora\./)).toBeVisible();
    // Con las letras de la casa, que sirve la propia consola
    expect(await letrasCargadas(page)).toEqual(expect.arrayContaining(['Exo 2 Variable', 'Orbitron Variable']));

    // La bitácora del panel lista las entradas (borradores incluidos) y busca en ellas
    await (await enElMenu(page, 'Bitácora')).click();
    await expect(page).toHaveURL(/\/admin\/bitacora$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bitácora');
    await expect(page.getByRole('row').nth(10)).toBeVisible();
    await page.getByRole('searchbox').fill('Izaro');
    await expect(page.getByRole('link', { name: 'Proyecto Arca — El mundo de Izaro' })).toBeVisible();

    expect(errores).toEqual([]);
  });

  test('la API de administración no responde sin sesión', async ({ request }) => {
    expect((await request.get('/api/v1/admin/items')).status()).toBe(401);
    expect((await request.get('/api/v1/admin/posts')).status()).toBe(401);
  });

  test('la API pública del catálogo responde', async ({ request }) => {
    const res = await request.get('/api/v1/posts?limit=1');
    expect(res.status()).toBe(200);
    expect((await res.json()).total).toBeGreaterThanOrEqual(100);
    const kallax = await request.get('/api/v1/collections/kallax-1');
    expect(kallax.status()).toBe(200);
    expect((await kallax.json()).total).toBeGreaterThan(50);
  });
});
