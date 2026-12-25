import { expect, type FrameLocator, type Page } from '@playwright/test';
import { mensajesDeLaNave, ponerSondas } from '../lib/humo';
import { test } from '../lib/prueba3d';

/*
 * La pantalla de inicio de la nave antes de que lleguen sus módulos, y qué ve quien no puede abrirla. Va en su
 * index.html, no en un módulo.
 */
test.skip(() => process.platform === 'win32', 'No depende de la tarjeta gráfica ni del sistema.');

const naveDe = (page: Page): FrameLocator => page.locator('iframe.modulo').contentFrame();
const aBordo = async (page: Page) => (await mensajesDeLaNave(page)).some((m) => m.evento === 'start');

test.beforeEach(({ page }) => ponerSondas(page));

// El botón se ve antes de que nadie lo escuche: con una conexión de móvil, dos segundos. Ese clic se perdía.
test('pulsar EMBARCAR nada más verlo también embarca', async ({ page }) => {
  await page.route('**/unificada/previo.js', async (r) => {
    await new Promise((ok) => setTimeout(ok, 1_500));
    await r.continue();
  });
  await page.goto('/biblioteca', { waitUntil: 'commit' });
  const boton = naveDe(page).locator('#go');
  await boton.click();
  await expect(boton).toHaveText(/^Preparando la nave · \d+ %$/);
  await expect(boton).toHaveAttribute('aria-busy', 'true');
  await expect.poll(() => aBordo(page), { message: 'no embarca sola', timeout: 90_000 }).toBe(true);
});

test('si le falta una pieza lo dice, y al reintentar arranca', async ({ page }) => {
  let falta = true;
  await page.route('**/three.module.js', (r) => (falta ? r.abort() : r.continue()));
  await page.goto('/biblioteca', { waitUntil: 'commit' });
  const nave = naveDe(page);
  await expect(nave.getByRole('alert')).toContainText('Falta una pieza de la nave');
  falta = false;
  await nave.getByRole('button', { name: 'REINTENTAR' }).click();
  await nave.getByRole('button', { name: /^EMBARCAR/ }).click({ timeout: 60_000 });
  await expect.poll(() => aBordo(page), { message: 'no embarca', timeout: 90_000 }).toBe(true);
});

test('si el navegador tiene el 3D apagado lo dice', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext as (...a: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
      return /webgl/.test(tipo) ? null : getContext.call(this, tipo, ...resto);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto('/biblioteca', { waitUntil: 'commit' });
  const nave = naveDe(page);
  await nave.locator('#go').click();
  await expect(nave.getByRole('alert')).toContainText('Este navegador no puede dibujar la nave');
  await expect(nave.getByRole('button', { name: 'REINTENTAR' })).toBeVisible();
});
