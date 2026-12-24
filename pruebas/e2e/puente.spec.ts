import { expect, test } from '@playwright/test';
import { vigilarConsola } from '../lib/consola';
import { ENTRADA_TESTIGO, FUENTE } from '../lib/entorno';
import { montajeEsperado, salas } from '../lib/salas';

// Salas que salen en el puente y en el menú (la consola es solo para el capitán).
const destinos = salas.filter((s) => !['puente', 'consola'].includes(s.slug));

test.describe('Puente de mando', () => {
  test('carga con una tarjeta por sala y sin errores en la consola', async ({ page }) => {
    const errores = vigilarConsola(page);
    const res = await page.goto('/');
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle('La Malkevnia');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bienvenido a bordo');

    const panel = page.getByRole('region', { name: 'Salas de la nave' });
    await expect(panel.getByRole('link')).toHaveCount(destinos.length);
    for (const s of destinos) {
      const tarjeta = panel.locator(`a[href="${s.ruta}"]`);
      await expect(tarjeta, s.slug).toContainText(s.nombre);
      // "Operativa" si su módulo existe (o es la bitácora, que es Astro); si no, "En obras".
      const operativa = s.slug === 'bitacora' || montajeEsperado(s) !== null;
      await expect(tarjeta, s.slug).toContainText(operativa ? 'Operativa' : 'En obras');
    }

    const menu = page.getByRole('navigation', { name: 'Salas de la nave' });
    for (const s of destinos) await expect(menu.locator(`a[href="${s.ruta}"]`), s.slug).toHaveText(s.nombre);

    expect(errores).toEqual([]);
  });

  test('enseña las últimas entradas de la bitácora', async ({ page }) => {
    await page.goto('/');
    const ultimas = page.getByRole('region', { name: 'Últimas entradas de la bitácora' }).getByRole('listitem');
    await expect(ultimas).toHaveCount(3);
    // Si sale la entrada testigo, la web lee de PostgreSQL o del catálogo. No tiene por qué ser la primera: las
    // pruebas del panel publican las suyas a la vez.
    if (FUENTE !== 'json') await expect(ultimas.getByRole('link', { name: ENTRADA_TESTIGO.titulo })).toBeVisible();
  });

  test('las salas se abren desde sus tarjetas', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('region', { name: 'Salas de la nave' }).locator('a[href="/bitacora"]').click();
    await expect(page).toHaveURL(/\/bitacora$/);
    await expect(page).toHaveTitle('Bitácora del capitán · La Malkevnia');
  });

  test('en el móvil cabe a lo ancho', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(sobra, 'píxeles que se salen de la pantalla').toBeLessThanOrEqual(0);
  });
});

test.describe('Servidor', () => {
  test('/api/salud dice qué hay detrás de la web', async ({ request }) => {
    const res = await request.get('/api/salud');
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({
      estado: 'ok',
      baseDeDatos: FUENTE === 'postgres' ? 'ok' : 'sin-configurar',
      catalogo: FUENTE === 'catalogo' ? 'ok' : 'sin-configurar',
    });
  });

  test('cabeceras de seguridad', async ({ request }) => {
    const h = (await request.get('/')).headers();
    expect(h['content-security-policy']).toContain("frame-ancestors 'self'");
    expect(h['x-content-type-options']).toBe('nosniff');
  });

  test('una ruta que no existe da la página 404', async ({ page }) => {
    const res = await page.goto('/sector-que-no-existe');
    expect(res?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Este sector no aparece en las cartas');
    await expect(page.getByRole('link', { name: 'Vuelve al puente' })).toHaveAttribute('href', '/');
  });

  test('el RSS de siempre sigue vivo', async ({ request }) => {
    const res = await request.get('/feed.xml');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('application/rss+xml');
    const xml = await res.text();
    expect(xml).toMatch(/<rss [^>]*version="2\.0"/);
    const items = xml.match(/<item>/g) ?? [];
    expect(items.length).toBeGreaterThan(0);
    expect(items.length).toBeLessThanOrEqual(30);
    if (FUENTE !== 'json') expect(xml).toContain(`/bitacora/${ENTRADA_TESTIGO.slug}</link>`);
  });

  test('el sitemap tiene todas las salas públicas y las entradas', async ({ request }) => {
    const res = await request.get('/sitemap.xml');
    expect(res.status()).toBe(200);
    const rutas = [...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
    for (const s of salas.filter((x) => x.slug !== 'consola')) expect(rutas, s.slug).toContain(s.ruta);
    expect(rutas).not.toContain('/consola');
    expect(rutas.filter((r) => r.startsWith('/bitacora/')).length).toBeGreaterThan(50);
  });
});
