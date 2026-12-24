import { expect, test, type Frame, type Page } from '@playwright/test';
import { VACIO, capturar, dejarCorrer, esperarArranque, mensajesDeLaNave, ponerSondas, pulsar, vigilarFallos } from '../lib/humo';
import { casos, salas, type Sala } from '../lib/salas';

/*
 * Prueba de humo de los módulos: cada carpeta de web/modulos/ se abre en Chromium sin GPU
 * (WebGL por software: SwiftShader o, en Windows, el Direct3D de WARP) desde el servidor de la web,
 * se deja correr unos segundos y no puede haber errores en la consola, excepciones sin capturar,
 * peticiones fallidas ni contextos WebGL perdidos. Tampoco puede quedarse la escena vacía.
 *
 * Se entra por donde entra el visitante: por la ruta de cada sala que lo monta (web/src/lib/salas.ts),
 * con el módulo dentro de su iframe. Si no lo monta ninguna, se abre su demo (index.html, demo.html o
 * demo/index.html), y los que no tienen página se saltan. Los módulos nuevos que lleguen con
 * `npm run modulos:sync` entran solos en la prueba.
 *
 * Las salas de la nave unificada, además, embarcan y tienen que acabar donde dice su ruta.
 */

test.beforeEach(({ page }) => ponerSondas(page));

test('el navegador tiene WebGL por software', async ({ page }, info) => {
  await page.goto('/api/salud');
  const gpu = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'desconocido';
  });
  expect(gpu, 'sin WebGL2 no se puede probar ningún módulo 3D').not.toBeNull();
  info.annotations.push({ type: 'renderer', description: gpu! });
});

for (const { modulo, sala, url } of casos()) {
  test(`${modulo}${url ? ` · ${url}` : ''}`, async ({ page }, info) => {
    test.skip(!url, 'No tiene página propia (es una librería o solo datos): la prueba quien la usa.');
    const fallos = vigilarFallos(page);

    const res = await page.goto(url!, { waitUntil: 'load' });
    expect(res?.status(), url!).toBe(200);
    const escena = sala ? await marcoDe(page) : page.mainFrame();
    await esperarArranque(escena, fallos);
    if (sala?.nave !== undefined && modulo === 'nave-unificada') await embarcar(page, escena, sala);

    const humo = await dejarCorrer(page, escena);
    info.annotations.push(
      { type: 'contextos', description: humo.contextos.length ? [...new Set(humo.contextos)].join(', ') : 'ninguno' },
      { type: 'fotogramas', description: String(humo.fotogramas) },
      { type: 'parón más largo', description: `${(humo.paron / 1000).toFixed(1)} s` },
      { type: 'colores', description: String(humo.colores) },
      { type: 'sombreador más lento', description: `${(humo.compilando / 1000).toFixed(1)} s · ${humo.sombreador}` },
    );
    await capturar(page, escena, info);

    expect(humo.perdidos, 'contextos WebGL perdidos').toBe(0);
    // En las máquinas de Windows del CI, embarcar llega a 8 s. La nave 1.6, que congelaba la bajada a los planetas, daba 67.
    expect(humo.compilando, `la página se queda parada compilando «${humo.sombreador}» (ms)`).toBeLessThan(25_000);
    if (humo.contextos.length) expect(humo.colores, 'colores en el lienzo: la escena sale vacía').toBeGreaterThan(VACIO);
    expect(fallos.peticiones, 'peticiones que fallan').toEqual([]);
    expect(fallos.consola, 'errores en la consola').toEqual([]);
  });
}

test('el enlace de un planeta lo abre, y al viajar a otro cambia la dirección', async ({ page }) => {
  const fallos = vigilarFallos(page);
  await page.goto('/planetas#duna', { waitUntil: 'load' });
  const modulo = await marcoDe(page);
  const planeta = () => modulo.evaluate(() => (window as unknown as { visor?: { P?: { semilla: string } } }).visor?.P?.semilla);
  await expect.poll(planeta, { message: 'no abre el del enlace', timeout: 60_000 }).toBe('duna');
  await modulo.getByRole('button', { name: 'Siguiente planeta' }).click({ timeout: 60_000 });
  await expect.poll(planeta, { message: 'no viaja', timeout: 60_000 }).not.toBe('duna');
  await expect(page).toHaveURL(`/planetas#${encodeURIComponent((await planeta())!)}`);
  expect([...fallos.peticiones, ...fallos.consola]).toEqual([]);
});

test('el enlace de un museo aterriza en él, y al despegar vuelve a la entrada', async ({ page }) => {
  const fallos = vigilarFallos(page);
  await page.goto('/museos#thalassa', { waitUntil: 'load' });
  const modulo = await marcoDe(page);
  await modulo.locator('#volver').click({ timeout: 60_000 });
  await expect(page).toHaveURL('/museos');
  expect([...fallos.peticiones, ...fallos.consola]).toEqual([]);
});

/** El documento que hay dentro del iframe de la sala. */
async function marcoDe(page: Page): Promise<Frame> {
  const marco = await (await page.locator('iframe.modulo').elementHandle())?.contentFrame();
  if (!marco) throw new Error('la sala no tiene iframe.modulo');
  return marco;
}

/**
 * Pulsa EMBARCAR en la nave unificada y comprueba que el visitante acaba donde dice la ruta por la que
 * ha entrado, según lo que la nave le cuenta a la web (postMessage), y que la dirección y el título le siguen.
 */
async function embarcar(page: Page, nave: Frame, sala: Sala): Promise<void> {
  await nave.getByRole('button', { name: /^EMBARCAR/ }).click({ timeout: 60_000 });
  const ultimo = async (evento: string) => (await mensajesDeLaNave(page)).filter((m) => m.evento === evento).at(-1)?.detalle;
  const esperar = { timeout: 45_000 };

  // La nave sigue adelante aunque un módulo no se deje montar: aquí sí cuenta como fallo.
  await expect.poll(() => ultimo('loaded'), { ...esperar, message: 'la nave no termina de cargar' }).toMatchObject({ fallos: [] });

  let destino = sala;
  if (sala.nave === 'plano') {
    // El plano se abre solo, y al tocar una estancia lleva hasta ella.
    destino = salas.find((s) => s.nave === 'sala=biblioteca')!;
    await pulsar(page, nave.getByRole('dialog').getByRole('button', { name: /^Biblioteca/ }), esperar);
  }
  const [, tipo, id] = /^(sala|modo)=([^&]+)/.exec(destino.nave!) ?? [];
  if (tipo === 'sala') await expect.poll(() => ultimo('room'), { ...esperar, message: `no aparece en «${id}»` }).toMatchObject({ id });
  if (tipo === 'modo') {
    await expect.poll(() => ultimo('mode'), { ...esperar, message: `no se abre «${id}»` }).toMatchObject({ mode: id });
    // La nave lo anuncia antes de cargarlo, y mientras tanto el lienzo sigue vacío detrás de la pantalla de carga.
    await expect
      .poll(() => nave.evaluate(() => window.__humo.listos), { timeout: 90_000, message: `«${id}» no termina de cargar` })
      .toContain(id);
  }
  await expect(page).toHaveURL(destino.ruta);
  await expect(page).toHaveTitle(`${destino.nombre} · La Malkevnia`);
}
