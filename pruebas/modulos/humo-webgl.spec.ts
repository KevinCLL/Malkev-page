import { expect, test, type Frame, type Page } from '@playwright/test';
import { capturar, dejarCorrer, esperarArranque, mensajesDeLaNave, ponerSondas, vigilarFallos } from '../lib/humo';
import { casos, salas, type Sala } from '../lib/salas';

/*
 * Prueba de humo de los módulos: cada carpeta de web/modulos/ se abre en Chromium sin GPU
 * (WebGL por software con SwiftShader, como en el CI) desde el servidor de la web, se deja
 * correr unos segundos y no puede haber errores en la consola, excepciones sin capturar,
 * peticiones fallidas ni contextos WebGL perdidos. Tampoco puede quedarse la escena vacía.
 *
 * Se entra por donde entra el visitante: por la ruta de cada sala que lo monta (web/src/lib/salas.ts),
 * con el módulo dentro de su iframe. Si no lo monta ninguna, se abre su demo (index.html, demo.html o
 * demo/index.html), y los que solo son librerías se saltan. Los módulos nuevos que lleguen con
 * `npm run modulos:sync` entran solos en la prueba.
 *
 * Las salas de la nave unificada, además, embarcan y tienen que acabar donde dice su ruta.
 */

/**
 * Errores conocidos que se aceptan, por módulo y con su motivo. Cada uno es una deuda:
 * en cuanto se arregle en el módulo, se quita de aquí.
 */
const TOLERADOS: Record<string, { patron: RegExp; motivo: string }[]> = {
  bitacora: [
    {
      patron: /\/modulos\/bitacora\/demo\/assets\/manifest\.json/,
      motivo: 'La demo sondea un manifest opcional de imágenes que no existe (si falta, usa las de malkevnia.com). Pendiente en el hilo de la bitácora.',
    },
  ],
};

test.beforeEach(({ page }) => ponerSondas(page));

test('Chromium tiene WebGL por software (SwiftShader)', async ({ page }, info) => {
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
    test.skip(!url, 'Solo es una librería (sin página propia): la prueban los módulos que la usan.');
    const tolerados = TOLERADOS[modulo] ?? [];
    for (const t of tolerados) info.annotations.push({ type: 'tolerado', description: t.motivo });
    const fallos = vigilarFallos(page, tolerados.map((t) => t.patron));

    const res = await page.goto(url!, { waitUntil: 'load' });
    expect(res?.status(), url!).toBe(200);
    const escena = sala ? await marcoDe(page) : page.mainFrame();
    await esperarArranque(escena, fallos);
    if (sala?.nave !== undefined && modulo === 'nave-unificada') await embarcar(page, escena, sala);

    const humo = await dejarCorrer(page, escena);
    info.annotations.push(
      { type: 'contextos', description: humo.contextos.length ? [...new Set(humo.contextos)].join(', ') : 'ninguno' },
      { type: 'fotogramas', description: String(humo.fotogramas) },
      { type: 'colores', description: String(humo.colores) },
    );
    await capturar(page, escena, info);

    expect(humo.perdidos, 'contextos WebGL perdidos').toBe(0);
    // En blanco o en negro sale 1. El módulo que menos tiene (audio-nave, que solo dibuja el volumen) da 10.
    if (humo.contextos.length) expect(humo.colores, 'colores en el lienzo: la escena sale vacía').toBeGreaterThan(4);
    expect(fallos.peticiones, 'peticiones que fallan').toEqual([]);
    expect(fallos.consola, 'errores en la consola').toEqual([]);
  });
}

/** El documento que hay dentro del iframe de la sala. */
async function marcoDe(page: Page): Promise<Frame> {
  const marco = await (await page.locator('iframe.modulo').elementHandle())?.contentFrame();
  if (!marco) throw new Error('la sala no tiene iframe.modulo');
  return marco;
}

/**
 * Pulsa EMBARCAR en la nave unificada y comprueba que el visitante acaba donde dice la ruta por la que
 * ha entrado. Se mira lo que la nave le cuenta a la web (postMessage), que es de lo que vive Sala.astro.
 */
async function embarcar(page: Page, nave: Frame, sala: Sala): Promise<void> {
  await nave.getByRole('button', { name: /^EMBARCAR/ }).click({ timeout: 60_000 });
  const ultimo = async (evento: string) => (await mensajesDeLaNave(page)).filter((m) => m.evento === evento).at(-1)?.detalle;
  const esperar = { timeout: 45_000 };

  // La nave sigue adelante aunque un módulo no se deje montar: aquí sí cuenta como fallo.
  await expect.poll(() => ultimo('loaded'), { ...esperar, message: 'la nave no termina de cargar' }).toMatchObject({ fallos: [] });

  const [, tipo, id] = /^(sala|modo)=([^&]+)/.exec(sala.nave!) ?? [];
  if (tipo === 'sala') {
    await expect.poll(() => ultimo('room'), { ...esperar, message: `no aparece en la sala «${id}»` }).toMatchObject({ id });
    await expect(page).toHaveURL(sala.ruta);
  } else if (tipo === 'modo') {
    await expect.poll(() => ultimo('mode'), { ...esperar, message: `no se abre el modo «${id}»` }).toMatchObject({ mode: id });
  } else if (sala.nave === 'plano') {
    // El plano se abre solo; al tocar una estancia lleva hasta ella, y la URL y el título de la web van detrás.
    const biblioteca = salas.find((s) => s.nave === 'sala=biblioteca')!;
    await nave.getByRole('dialog').getByRole('button', { name: /^Biblioteca/ }).click({ timeout: 45_000 });
    await expect.poll(() => ultimo('room'), { ...esperar, message: 'el plano no lleva a la biblioteca' }).toMatchObject({ id: 'biblioteca' });
    await expect(page).toHaveURL(biblioteca.ruta);
    await expect(page).toHaveTitle(`${biblioteca.nombre} · La Malkevnia`);
  }
}
