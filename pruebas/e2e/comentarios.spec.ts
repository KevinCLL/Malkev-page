import { expect, test, type Page } from '@playwright/test';
import { vigilarConsola } from '../lib/consola';
import { CAPITAN, FUENTE } from '../lib/entorno';

/*
 * El camino entero de un comentario: el visitante lo escribe en la entrada, queda pendiente, el capitán
 * lo aprueba y lo contesta en la consola, y entonces sale en la web. Cada vez usa un texto distinto,
 * para poder repetir la prueba sobre la misma base de datos (el mismo comentario dos veces da 409).
 */
const ENTRADA = '/bitacora/proyecto-arca-trasfondo';

async function abrirComentarios(page: Page) {
  await page.goto(ENTRADA);
  const zona = page.getByRole('region', { name: 'Transmisiones de la tripulación' });
  await zona.scrollIntoViewIfNeeded(); // la isla Vue se hidrata al verse (client:visible)
  await expect(zona.getByRole('button', { name: 'Enviar' })).toBeVisible();
  return zona;
}

test('un comentario no sale en la web hasta que el capitán lo aprueba', async ({ page, browser, baseURL }) => {
  test.skip(FUENTE !== 'catalogo', 'Los comentarios viven en el catálogo');
  const texto = `Permiso para subir a bordo (${Date.now()})`;
  const respuesta = `Concedido (${Date.now()})`;
  const errores = vigilarConsola(page);

  let zona = await abrirComentarios(page);
  await zona.getByLabel('Nombre').fill('Tripulante de prueba');
  await zona.getByLabel('Comentario').fill(texto);
  await page.waitForTimeout(3200); // el servidor no se cree a quien envía antes de 3 segundos
  await zona.getByRole('button', { name: 'Enviar' }).click();
  await expect(zona.getByText('Tu comentario aparecerá en cuanto el capitán lo revise.')).toBeVisible();
  zona = await abrirComentarios(page);
  await expect(zona.getByText(texto)).toHaveCount(0);

  const consola = await (await browser.newContext({ baseURL, locale: 'es-ES' })).newPage();
  await consola.goto('/admin/comentarios');
  await consola.getByLabel('Usuario').fill(CAPITAN.usuario);
  await consola.getByLabel('Contraseña').fill(CAPITAN.clave);
  await consola.getByRole('button', { name: 'Entrar' }).click();
  // Contestar a un comentario pendiente también lo aprueba
  const suyo = consola.getByRole('listitem').filter({ hasText: texto });
  await suyo.getByRole('button', { name: 'Responder' }).click();
  await suyo.getByRole('textbox').fill(respuesta);
  await suyo.getByRole('button', { name: 'Publicar respuesta' }).click();
  await expect(suyo).toHaveCount(0);
  await consola.context().close();

  zona = await abrirComentarios(page);
  await expect(zona.getByText(texto)).toBeVisible();
  await expect(zona.getByRole('article').filter({ hasText: respuesta })).toContainText('capitán');
  expect(errores).toEqual([]);
});
