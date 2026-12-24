import { expect, test } from '@playwright/test';
import { embarcar, esperarArranque, marcoDe, mensajesDeLaNave, ponerSondas, vigilarFallos } from '../lib/humo';
import { salas } from '../lib/salas';

/*
 * Cargar la nave cuesta de 10 a 17 segundos, así que se hace una vez por visita: al salir a la web se queda dormida, y
 * al volver a cualquier sala se despierta y va allí (web/src/scripts/nave-viva.ts).
 */

test('la nave se carga una vez: mientras se lee duerme, y al volver a otra sala ya está', async ({ page }, info) => {
  const sala = (slug: string) => salas.find((s) => s.slug === slug)!;
  await ponerSondas(page);
  const fallos = vigilarFallos(page);
  await page.goto('/biblioteca', { waitUntil: 'load' });
  const nave = await marcoDe(page);
  await esperarArranque(nave, fallos);
  await embarcar(page, nave, sala('biblioteca'));
  await nave.evaluate(() => Object.assign(window, { laMisma: true }));

  const viva = page.locator('#nave-viva');
  const porElMenu = async (ruta: string) => {
    const menu = page.getByRole('navigation', { name: 'Salas de la nave' });
    await menu.getByRole('button', { name: 'Salas' }).click();
    await menu.locator(`a[href="${ruta}"]`).click();
  };
  const fotogramas = () => nave.evaluate(() => window.__humo.fotogramas);
  const dormida = async () => {
    await expect(viva).toHaveAttribute('data-dormida', '');
    await expect(viva).toBeHidden();
    // El fotograma que ya tenía pedido al dormirse puede llegar un momento después. A partir de ahí, ni uno.
    const enSegundoYMedio = async () => {
      const antes = await fotogramas();
      await page.waitForTimeout(1_500);
      return (await fotogramas()) - antes;
    };
    await expect.poll(enSegundoYMedio, { message: 'dormida sigue pintando', timeout: 15_000 }).toBe(0);
  };
  const despierta = async (slug: string) => {
    const { ruta, nombre, nave: sitio } = sala(slug);
    const t = Date.now();
    await expect(viva).toBeVisible();
    await expect(viva).not.toHaveAttribute('data-dormida');
    const vista = Date.now() - t;
    await expect
      .poll(async () => (await mensajesDeLaNave(page)).filter((m) => m.evento === 'room').at(-1)?.detalle, { message: `no aparece en ${ruta}`, timeout: 45_000 })
      .toMatchObject({ id: sitio!.replace('sala=', '') });
    await expect(page).toHaveURL(ruta);
    await expect(page).toHaveTitle(`${nombre} · La Malkevnia`);
    info.annotations.push({ type: `volver a ${ruta}`, description: `a la vista en ${vista} ms, en su sitio en ${Date.now() - t} ms` });
    const antes = await fotogramas();
    await expect.poll(fotogramas, { message: 'no vuelve a pintar', timeout: 45_000 }).toBeGreaterThan(antes);
  };

  // A la web, por donde sale quien está a bordo.
  await page.keyboard.press('Escape');
  await nave.getByRole('link', { name: 'Volver a malkevnia.com' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Te damos la bienvenida a bordo');
  await dormida();

  await porElMenu('/bitacora');
  const entrada = page.locator('main a[href^="/bitacora/"]').first();
  const titulo = (await entrada.textContent())!.trim();
  await entrada.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo);
  await dormida();

  await porElMenu('/sala-de-juegos');
  await despierta('sala-de-juegos');

  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo);
  await dormida();
  await page.goForward();
  await despierta('sala-de-juegos');

  expect(await nave.evaluate(() => 'laMisma' in window), 'la nave se ha vuelto a cargar').toBe(true);
  expect([...fallos.peticiones, ...fallos.consola]).toEqual([]);
});
