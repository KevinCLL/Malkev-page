import { devices, expect, type Frame, type Page } from '@playwright/test';
import { sinCandado } from '../fluidez/comun.mjs';
import { marcoDe } from '../lib/humo';
import { test } from '../lib/prueba3d';

/*
 * La tarjeta gráfica se reinicia con el visitante a bordo: el controlador se cuelga o se actualiza, el ordenador vuelve de suspenderse, o a un
 * móvil no le cabe la nave. En un ordenador el 3D vuelve solo. En un móvil la nave ya ha soltado las imágenes que subió a la tarjeta, así que se
 * enciende desde cero en el mismo sitio, y la visita siguiente va ligera (unificada/memoria.js).
 */
test.skip(() => process.platform === 'win32', 'No depende de la tarjeta gráfica ni del sistema.');

interface Ventana {
  Malkevnia: { renderer: { getContext: () => WebGL2RenderingContext } };
  /** La de verdad, guardada antes de que la nave envuelva la suya. */
  pedirExtension: (this: WebGL2RenderingContext, nombre: string) => WEBGL_lose_context;
  devolver: () => void;
}

const CLAVE = 'malkevnia.memoria.v1';
const embarcar = async (nave: Frame) => {
  await nave.getByRole('button', { name: /^EMBARCAR/ }).click({ timeout: 60_000 });
  await nave.waitForFunction(() => document.querySelector<HTMLElement>('#start')?.hidden, null, { timeout: 90_000 });
};
/** Le quita el 3D a la nave como se lo quitaría el sistema: si se hace con la extensión que ella vigila, cree que lo ha soltado a propósito. */
const reiniciar = (nave: Frame) =>
  nave.evaluate(() => {
    const ventana = window as unknown as Ventana;
    const tarjeta = ventana.pedirExtension.call(ventana.Malkevnia.renderer.getContext(), 'WEBGL_lose_context');
    ventana.devolver = () => tarjeta.restoreContext();
    tarjeta.loseContext();
  });
/** El rótulo de la sala cambia con el primer fotograma a bordo, que sin tarjeta gráfica puede tardar. */
const estaEn = (nave: Frame, sala: string) => expect(nave.locator('#roomName')).toHaveText(sala);
const apuntado = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null') as { desde: number; abierta: boolean } | null, CLAVE);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(sinCandado);
  await page.addInitScript(() => {
    (window as unknown as Ventana).pedirExtension = WebGL2RenderingContext.prototype.getExtension;
    // Un iPhone no dice cuánta memoria tiene. Chrome sí, y con más de 4 GB la nave no suelta nada
    Object.defineProperty(Navigator.prototype, 'deviceMemory', { configurable: true, get: () => undefined });
  });
});

test('en un ordenador, si la tarjeta se reinicia la nave lo cuenta y vuelve sola', async ({ page }) => {
  await page.goto('/biblioteca');
  const nave = await marcoDe(page);
  await embarcar(nave);
  await reiniciar(nave);
  await expect(nave.getByText('La tarjeta gráfica se ha reiniciado…')).toBeVisible();
  await nave.evaluate(() => (window as unknown as Ventana).devolver());
  await expect(nave.locator('[data-viaje=apagon]')).toHaveCount(0, { timeout: 90_000 });
  await estaEn(nave, 'Biblioteca');
  expect(await apuntado(page), 'en un ordenador no se apunta nada').toBeNull();
});

test.describe('en un móvil', () => {
  const { userAgent, viewport } = devices['iPhone 15'];
  test.use({ userAgent, viewport, hasTouch: true });

  test('si la tarjeta se reinicia, la nave se enciende desde cero en la misma sala y va ligera', async ({ page }) => {
    await page.goto('/biblioteca');
    const nave = await marcoDe(page);
    await embarcar(nave);
    await page.waitForTimeout(3_000); // que suelte lo que ya está en la tarjeta
    await reiniciar(nave);
    await expect(nave.getByText('La tarjeta gráfica se ha reiniciado…')).toBeVisible();
    await expect(nave.getByRole('button', { name: /^EMBARCAR/ })).toBeVisible({ timeout: 60_000 });
    expect((await apuntado(page))?.desde, 'la visita siguiente va ligera').toBeGreaterThan(0);
    await embarcar(nave);
    await estaEn(nave, 'Biblioteca');
    await expect(page).toHaveURL('/biblioteca');
  });

  test('irse, recargar o ponerse a leer no cuenta como que se haya cortado', async ({ page }) => {
    await page.goto('/biblioteca');
    await embarcar(await marcoDe(page));
    expect((await apuntado(page))?.abierta, 'con la nave a la vista').toBe(true);
    await page.reload({ waitUntil: 'commit' });
    await page.goto('/bitacora');
    expect(await apuntado(page)).toBeNull();
  });
});
