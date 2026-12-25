import { expect } from '@playwright/test';
import { embarcar, esperarArranque, marcoDe, mensajesDeLaNave, ponerSondas, vigilarFallos } from '../lib/humo';
import { test } from '../lib/prueba3d';
import { salas } from '../lib/salas';

/*
 * Cargar la nave cuesta de 10 a 17 segundos, así que se hace una vez por visita: al salir a la web se queda dormida, y
 * al volver a cualquier sala se despierta y va allí (web/src/scripts/nave-viva.ts).
 */

/** Sin tarjeta gráfica, mientras la nave pinta o se despierta la página tarda segundos en atender: va despacio, no está parada. */
const sinPrisa = expect.configure({ timeout: 45_000 });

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
    await sinPrisa(viva).toHaveAttribute('data-dormida', '');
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
    await sinPrisa(viva).toBeVisible();
    await sinPrisa(viva).not.toHaveAttribute('data-dormida');
    const vista = Date.now() - t;
    await expect
      .poll(async () => (await mensajesDeLaNave(page)).filter((m) => m.evento === 'room').at(-1)?.detalle, { message: `no aparece en ${ruta}`, timeout: 45_000 })
      .toMatchObject({ id: sitio!.replace('sala=', '') });
    await sinPrisa(page).toHaveURL(ruta);
    await sinPrisa(page).toHaveTitle(`${nombre} · La Malkevnia`);
    info.annotations.push({ type: `volver a ${ruta}`, description: `a la vista en ${vista} ms, en su sitio en ${Date.now() - t} ms` });
    const antes = await fotogramas();
    await expect.poll(fotogramas, { message: 'no vuelve a pintar', timeout: 45_000 }).toBeGreaterThan(antes);
  };

  // A la web, por donde sale quien está a bordo.
  await page.keyboard.press('Escape');
  await nave.getByRole('link', { name: 'Volver a malkevnia.com' }).click();
  await sinPrisa(page).toHaveURL('/');
  await sinPrisa(page.getByRole('heading', { level: 1 })).toHaveText('Te damos la bienvenida a bordo');
  await dormida();

  await porElMenu('/bitacora');
  const entrada = page.locator('main a[href^="/bitacora/"]').first();
  const titulo = (await entrada.textContent())!.trim();
  await entrada.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo);
  await dormida();

  await porElMenu('/sala-de-juegos');
  await despierta('sala-de-juegos');

  // Se duerme nada más salir, antes de que llegue la otra página: sin tarjeta gráfica, cada fotograma suyo retrasa el cambio.
  const deCamino = page.evaluate(() => new Promise<boolean>((r) => {
    document.addEventListener('astro:after-preparation', () => r(document.querySelector('iframe')!.contentDocument!.hidden), { once: true });
  }));
  const t = Date.now();
  await page.goBack();
  expect(await deCamino, 'la nave sigue pintando mientras llega la otra página').toBe(true);
  await sinPrisa(page.getByRole('heading', { level: 1 })).toHaveText(titulo);
  info.annotations.push({ type: 'volver atrás', description: `en ${Date.now() - t} ms` });
  await dormida();
  await page.goForward();
  await despierta('sala-de-juegos');

  expect(await nave.evaluate(() => 'laMisma' in window), 'la nave se ha vuelto a cargar').toBe(true);
  expect([...fallos.peticiones, ...fallos.consola]).toEqual([]);
});

test('a quien ya ha embarcado alguna vez le basta con elegir la sala en la portada', async ({ page }) => {
  const { ruta, nombre } = salas.find((s) => s.slug === 'biblioteca')!;
  await ponerSondas(page);
  const fallos = vigilarFallos(page);
  await page.addInitScript(() => {
    localStorage.setItem('malkevnia.pases', '3');
    // La portada solo la carga detrás en un ordenador normal, y las máquinas del CI no siempre lo parecen.
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 8 });
    Object.defineProperty(navigator, 'deviceMemory', { value: 8 });
  });
  await page.goto('/', { waitUntil: 'load' });
  const nave = await marcoDe(page);
  const ultimo = async (evento: string) => (await mensajesDeLaNave(page)).filter((m) => m.evento === evento).at(-1)?.detalle;
  await expect.poll(() => ultimo('loaded'), { message: 'la nave no termina de cargar', timeout: 90_000 }).toMatchObject({ fallos: [] });
  await nave.evaluate(() => (window as unknown as { Malkevnia: { preparada: Promise<unknown> } }).Malkevnia.preparada.then(() => {}));
  await expect(page.locator('#nave-viva')).toBeHidden();

  await page.getByRole('region', { name: 'Salas de la nave' }).locator(`a[href="${ruta}"]`).click();
  await expect.poll(() => ultimo('room'), { message: 'no embarca sola', timeout: 45_000 }).toMatchObject({ id: 'biblioteca' });
  await sinPrisa(nave.getByRole('button', { name: /^EMBARCAR/ })).toBeHidden();
  await sinPrisa(page).toHaveURL(ruta);
  await sinPrisa(page).toHaveTitle(`${nombre} · La Malkevnia`);
  expect([...fallos.peticiones, ...fallos.consola]).toEqual([]);
});

/*
 * Con «atrás» se sale de un viaje sin cerrarlo: la nave se duerme con él abierto. Al elegir otro en la portada tiene que
 * cerrar el que dejó y abrir el nuevo; mientras tanto la pantalla está en negro, así que se mira que no se quede así.
 */
test('de un viaje a otro pasando por la portada', async ({ page }, info) => {
  test.slow();
  const viajes = salas.filter((s) => s.nave?.startsWith('modo='));
  const [primero] = viajes;
  await ponerSondas(page);
  const fallos = vigilarFallos(page);
  await page.goto('/', { waitUntil: 'load' });
  const elegir = (ruta: string) => page.getByRole('region', { name: 'Salas de la nave' }).locator(`a[href="${ruta}"]`).click();
  await elegir(primero.ruta);
  const nave = await marcoDe(page);
  await esperarArranque(nave, fallos);
  await embarcar(page, nave, primero);

  type Nave = { Malkevnia: { modos: { actual: string }; ir(enlace: string): Promise<void> } };
  const portada = async () => {
    await page.goBack();
    await sinPrisa(page.getByRole('heading', { level: 1 })).toHaveText('Te damos la bienvenida a bordo');
  };
  const listos = () => nave.evaluate(() => window.__humo.listos.length);
  /** Lo elige en la portada y espera a verlo. `ya`: es el que se ha dejado abierto. */
  const abrir = async ({ ruta, nombre, nave: sitio }: (typeof viajes)[number], ya = false) => {
    const antes = await listos();
    const t = Date.now();
    await elegir(ruta);
    if (!ya) await expect.poll(listos, { message: `${ruta} no se abre`, timeout: 60_000 }).toBe(antes + 1);
    await expect
      .poll(() => nave.evaluate(() => [document.documentElement.classList.contains('mk-negro'), (window as unknown as Nave).Malkevnia.modos.actual]), { message: `${ruta} se queda en negro`, timeout: 45_000 })
      .toEqual([false, sitio!.replace('modo=', '')]);
    info.annotations.push({ type: ruta, description: `a la vista en ${Date.now() - t} ms` });
    await sinPrisa(page).toHaveURL(ruta);
    await sinPrisa(page).toHaveTitle(`${nombre} · La Malkevnia`);
    expect(await listos()).toBe(antes + (ya ? 0 : 1));
  };

  for (const viaje of [...viajes.slice(1), primero]) {
    await portada();
    await abrir(viaje);
  }
  await portada();
  await abrir(primero, true);

  // Si dentro de un viaje se ha ido a un sitio concreto, su página ya no es la que se elige en la portada: se cierra y se abre de nuevo.
  await nave.evaluate(() => { (window as unknown as Nave).Malkevnia.ir('sistema-duna'); });
  await sinPrisa(page).toHaveURL('/cartografia#sistema-duna');
  await portada();
  await abrir(viajes.find((s) => s.slug === 'cartografia')!);
  expect([...fallos.peticiones, ...fallos.consola]).toEqual([]);
});
