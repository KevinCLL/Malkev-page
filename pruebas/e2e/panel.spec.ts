import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { vigilarConsola } from '../lib/consola';
import { CAPITAN, FUENTE, HAY_CATALOGO } from '../lib/entorno';

/*
 * El panel del capitán por dentro: escribir, subir imágenes, programar, puntuar y ordenar una colección
 * sin perder nada por el camino. Cada prueba crea lo suyo, con un título propio, y lo borra al acabar.
 */
test.describe('Panel del capitán, por dentro', () => {
  test.skip(!HAY_CATALOGO, 'Sin CATALOGO_DATABASE_URL no se levanta el catálogo');

  let api: ReturnType<typeof cliente>;
  test.beforeEach(async ({ page }) => {
    api = cliente(page.request);
    await api.entrar(); // la cookie es del mismo contexto: el navegador ya está dentro
  });
  test.afterEach(() => api.recoger());

  test('dos imágenes subidas a la vez se quedan las dos, y se ven', async ({ page }) => {
    const errores = vigilarConsola(page);
    const titulo = api.titulo('Dos imágenes');
    await page.goto('/admin/bitacora/nueva');
    await page.getByPlaceholder('Título de la entrada').fill(titulo);
    const texto = page.getByRole('textbox', { name: 'Contenido de la entrada' });
    await texto.click();
    await page.keyboard.type('Antes de las fotos.');
    const fotos = [await foto(page, '#a184ff'), await foto(page, '#8be3e0')].map((buffer, i) => ({ name: `foto-${i + 1}.png`, mimeType: 'image/png', buffer }));
    const elegir = page.locator('.rich-editor input[type=file]');
    await elegir.setInputFiles(fotos);
    await expect(texto.locator('img')).toHaveCount(2);
    // Una más después: tampoco sustituye a la que se acaba de poner.
    await elegir.setInputFiles({ name: 'foto-3.png', mimeType: 'image/png', buffer: await foto(page, '#ffcf8a') });
    await expect(texto.locator('img')).toHaveCount(3);
    await expect(texto).toContainText('Antes de las fotos.');

    await page.getByRole('button', { name: 'Guardar borrador' }).click();
    await expect(page.getByText('Borrador guardado.')).toBeVisible();
    await page.reload();
    await expect(texto.locator('img')).toHaveCount(3);
    const direcciones = await texto.locator('img').evaluateAll((imgs) => imgs.map((i) => (i as HTMLImageElement).src));
    expect(new Set(direcciones).size, 'cada imagen es la suya').toBe(3);
    await expect.poll(() => texto.locator('img').evaluateAll((imgs) => imgs.every((i) => (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
    expect(errores).toEqual([]);
  });

  test('guardar una entrada nueva no corta la escritura, y dos Ctrl+S no crean dos', async ({ page }) => {
    const titulo = api.titulo('Cuaderno');
    await page.goto('/admin/bitacora/nueva');
    await page.getByPlaceholder('Título de la entrada').fill(titulo);
    const texto = page.getByRole('textbox', { name: 'Contenido de la entrada' });
    await texto.click();
    await page.keyboard.type('Día uno.');
    // Las dos pulsaciones en el mismo instante, sin esperar a la respuesta del servidor.
    await page.evaluate(() => {
      for (let i = 0; i < 2; i++) window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true }));
    });
    await expect(page).toHaveURL(/\/admin\/bitacora\/\d+$/);
    // El cursor sigue donde estaba: se puede seguir escribiendo sin tocar nada.
    await page.keyboard.type(' Día dos.');
    await expect(texto).toHaveText('Día uno. Día dos.');
    await expect(page.getByText('sin guardar')).toBeVisible();
    await page.keyboard.press('Control+s');
    await expect(page.getByText('sin guardar')).toBeHidden();

    const guardadas = await api.entradas(titulo);
    expect(guardadas).toHaveLength(1);
    expect((await api.pedir('GET', `/admin/posts/${guardadas[0].id}`)).content_html).toContain('Día uno. Día dos.');

    // «Escribir» abre otra en blanco, no la que se acaba de guardar.
    await page.getByRole('link', { name: 'Escribir' }).click();
    await expect(page).toHaveURL(/\/admin\/bitacora\/nueva$/);
    await expect(texto).toHaveText('');
    await expect(page.getByPlaceholder('Título de la entrada')).toHaveValue('');
  });

  test('programar, publicar ya, corregir y retirar una entrada', async ({ page }) => {
    test.slow(); // cada cambio se espera a verlo en la web, que guarda unos segundos lo que lee del catálogo
    const titulo = api.titulo('Rumbo a Izaro');
    await page.goto('/admin/bitacora/nueva');
    await page.getByPlaceholder('Título de la entrada').fill(titulo);
    await page.getByRole('textbox', { name: 'Contenido de la entrada' }).click();
    await page.keyboard.type('Dungeons & Dragons a bordo.');
    await page.getByLabel('Fecha y hora').fill(`${new Date().getFullYear() + 1}-01-15T10:30`);
    // Pone «Publicar» con fecha futura: es programar, y lo dice.
    await page.getByRole('button', { name: 'Programar' }).click();
    await expect(page.getByText(/^Programada: sale sola el 15 ene/)).toBeVisible();
    await expect(page.getByLabel('Estado')).toHaveValue('scheduled');
    const [entrada] = await api.entradas(titulo);
    expect(entrada.description, 'la entradilla conserva el «&»').toBe('Dungeons & Dragons a bordo.');
    let enLaWeb = `/bitacora/${entrada.slug}`;
    const estado = async () => (await page.request.get(FUENTE === 'catalogo' ? enLaWeb : `/api/v1/posts/${entrada.slug}`)).status();
    expect(await estado()).toBe(404);

    await page.getByRole('button', { name: 'Publicar ya' }).click();
    await expect(page.getByText('Publicada: ya se ve en la web.')).toBeVisible();
    // La web guarda lo que lee del catálogo unos segundos: lo publicado se tiene que ver enseguida.
    await expect.poll(estado, { message: 'lo recién publicado tarda en verse', timeout: 10_000 }).toBe(200);
    await expect(page.getByRole('link', { name: 'ver en la web' })).toHaveAttribute('href', enLaWeb);
    // Y a bordo: la bitácora 3D de la nave también la recibe.
    if (FUENTE === 'catalogo') {
      const aBordo = async () => {
        const { posts } = await (await page.request.get('/modulos/nave-unificada/modulos/bitacora/posts.json')).json();
        return posts.find((p: { id: string }) => p.id === entrada.slug)?.html;
      };
      await expect.poll(aBordo, { timeout: 10_000 }).toBe('<p>Dungeons &amp; Dragons a bordo.</p>');
    }

    // En una entrada publicada no hay un «Guardar borrador» que la retire sin querer.
    await expect(page.getByRole('button', { name: 'Guardar borrador' })).toHaveCount(0);
    await page.getByPlaceholder('Si la dejas vacía').fill('Corregida.');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByText('Cambios guardados: ya se ven en la web.')).toBeVisible();

    // Si le cambia la dirección, los enlaces a la de antes llevan a la nueva.
    const nueva = `${entrada.slug}-ii`;
    await page.getByLabel('Slug').fill(nueva);
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByRole('link', { name: 'ver en la web' })).toHaveAttribute('href', `/bitacora/${nueva}`);
    if (FUENTE === 'catalogo') {
      const alaVieja = () => page.request.get(enLaWeb, { maxRedirects: 0 }).then((r) => `${r.status()} ${r.headers()['location']}`);
      await expect.poll(alaVieja, { timeout: 10_000 }).toBe(`301 /bitacora/${nueva}`);
    }
    entrada.slug = nueva;
    enLaWeb = `/bitacora/${nueva}`;
    await expect.poll(estado, { timeout: 10_000 }).toBe(200);

    await page.getByLabel('Estado').selectOption('draft');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByText('Guardada como borrador: ya no se ve en la web.')).toBeVisible();
    await expect.poll(estado, { timeout: 10_000 }).toBe(404);
  });

  test('apuntar una nota o colocar algo no borra lo que está a medio escribir', async ({ page }) => {
    const titulo = unico('Solaris');
    const item = await api.crear('/admin/items', { kind: 'film', title: titulo });
    const lista = await api.crear('/admin/collections', { name: unico('Estante'), kind: 'list' });
    await page.goto(`/admin/catalogo/${item.id}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo);
    const sinopsis = page.getByLabel('Sinopsis');
    await sinopsis.fill('Un océano que piensa.');

    await page.getByRole('slider').fill('9');
    await page.getByRole('button', { name: 'Apuntar nota' }).click();
    await expect(page.getByText('Nota apuntada.')).toBeVisible();
    await expect(page.locator('.big-rating')).toHaveText('9/10');
    await expect(sinopsis).toHaveValue('Un océano que piensa.');

    await page.getByRole('combobox').filter({ hasText: 'Colocar en…' }).selectOption({ label: lista.name });
    await page.getByRole('button', { name: 'Añadir', exact: true }).click();
    await expect(page.getByRole('link', { name: lista.name })).toBeVisible();
    await expect(sinopsis).toHaveValue('Un océano que piensa.');

    // Sin guardar no se va sin preguntar.
    await noSaleSinPreguntar(page, 'Colecciones');
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.getByText('Guardado.')).toBeVisible();
    expect((await api.pedir('GET', `/admin/items/${item.id}`)).synopsis).toBe('Un océano que piensa.');
  });

  test('una portada que no carga no estropea la siguiente', async ({ page }) => {
    const item = await api.crear('/admin/items', { kind: 'book', title: unico('Portada') });
    const subida = await api.subir(await foto(page, '#e39be0'));
    await page.goto(`/admin/catalogo/${item.id}`);
    const portada = page.locator('.cover-box .thumb');
    await expect(portada).toHaveJSProperty('tagName', 'SPAN');
    const url = page.getByLabel('URL de la portada');
    await url.fill('/uploads/no-existe.png');
    await expect(portada).toHaveJSProperty('tagName', 'SPAN');
    await url.fill(subida);
    await expect(portada).toHaveJSProperty('tagName', 'IMG');
  });

  test('una búsqueda que tarda no pisa a la siguiente', async ({ page }) => {
    const lenta = await api.crear('/admin/items', { kind: 'film', title: unico('Lenta') });
    const rapida = await api.crear('/admin/items', { kind: 'film', title: unico('Rápida') });
    const busca = (titulo: string, url: string) => {
      const { pathname, searchParams } = new URL(url);
      return pathname.endsWith('/admin/items') && searchParams.get('q') === titulo;
    };
    let soltar = () => {};
    const retenida = new Promise<void>((ok) => (soltar = ok));
    await page.route((url) => busca(lenta.title, url.href), async (ruta) => {
      const respuesta = await ruta.fetch();
      await retenida;
      await ruta.fulfill({ response: respuesta });
    });

    await page.goto('/admin/catalogo');
    const buscador = page.getByPlaceholder('Buscar por título, autor, director…');
    const pedida = page.waitForRequest((r) => busca(lenta.title, r.url()));
    await buscador.fill(lenta.title);
    await pedida;
    await buscador.fill(rapida.title);
    const filas = page.locator('.table tbody tr');
    await expect(filas).toHaveCount(1);
    await expect(filas).toContainText(rapida.title);

    const tarde = page.waitForResponse((r) => busca(lenta.title, r.url()));
    soltar();
    await (await tarde).finished();
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    await expect(filas).toContainText(rapida.title);
  });

  test('una colección guarda a la vez el orden y los datos, y avisa si se sale sin guardar', async ({ page }) => {
    const marca = unico('');
    const col = await api.crear('/admin/collections', { name: `Mesa${marca}`, kind: 'list' });
    for (const t of ['Azul', 'Brass', 'Catán']) {
      const { id } = await api.crear('/admin/items', { kind: 'boardgame', title: t + marca });
      await api.pedir('POST', `/admin/collections/${col.id}/items`, { item_id: id });
    }
    await page.goto(`/admin/colecciones/${col.id}`);
    const titulos = () => page.locator('.list .row-title').allInnerTexts().then((ts) => ts.map((t) => t.replace(marca, '')));
    await expect.poll(titulos).toEqual(['Azul', 'Brass', 'Catán']);
    const filas = page.locator('.list li');
    await expect(page.getByRole('button', { name: 'Sin cambios' })).toBeDisabled();

    await filas.nth(0).locator('.grip').dragTo(filas.nth(2));
    await expect.poll(titulos).toEqual(['Brass', 'Catán', 'Azul']);
    // Soltar una fila en su sitio no la deja apagada.
    await filas.nth(1).locator('.grip').dragTo(filas.nth(1));
    await expect(page.locator('.list li.dragging')).toHaveCount(0);
    await filas.nth(1).getByRole('button', { name: 'Subir' }).click();
    await expect.poll(titulos).toEqual(['Catán', 'Brass', 'Azul']);
    await noSaleSinPreguntar(page, 'Etiquetas');

    await page.getByLabel('Descripción').fill('Los de siempre.');
    await page.getByRole('button', { name: 'Guardar cambios' }).last().click(); // el del formulario de datos
    await expect(page.getByText('Colección guardada.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sin cambios' })).toBeDisabled();
    await page.reload();
    await expect.poll(titulos).toEqual(['Catán', 'Brass', 'Azul']);
    await expect(page.getByLabel('Descripción')).toHaveValue('Los de siempre.');
  });

  test('la Kallax se maneja entera desde el móvil', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { collections } = await api.pedir('GET', '/admin/collections');
    const kallax = collections.find((c: { slug: string }) => c.slug === 'kallax-1');
    await page.goto(`/admin/colecciones/${kallax.id}`);
    await expect(page.locator('.cube').first()).toBeVisible();
    await expect(page.locator('.list li').first()).toBeVisible();
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(sobra, 'píxeles que se salen por la derecha').toBeLessThanOrEqual(0);
    for (const pieza of [page.locator('.cube').last(), page.locator('.list li').first().getByRole('button', { name: 'Sacar' })]) {
      const caja = (await pieza.boundingBox())!;
      expect(caja.x + caja.width).toBeLessThanOrEqual(390);
    }
  });
});

/* ------------------------------------------------------------------ ayudas */

const unico = (texto: string) => `${texto} ${Math.random().toString(36).slice(2, 8)}`;

/** Un PNG de verdad de un color, hecho en el navegador. */
async function foto(page: Page, color: string): Promise<Buffer> {
  const base64 = await page.evaluate((c) => {
    const lienzo = document.createElement('canvas');
    lienzo.width = 32;
    lienzo.height = 24;
    const ctx = lienzo.getContext('2d')!;
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 32, 24);
    return lienzo.toDataURL('image/png').split(',')[1];
  }, color);
  return Buffer.from(base64, 'base64');
}

/** Pulsa un enlace del menú con cambios pendientes: pregunta y, si se dice que no, se queda. */
async function noSaleSinPreguntar(page: Page, enlace: string): Promise<void> {
  const aqui = page.url();
  const aviso = page.waitForEvent('dialog').then(async (d) => {
    const texto = d.message();
    await d.dismiss();
    return texto;
  });
  await page.getByRole('navigation').getByRole('link', { name: enlace, exact: true }).click();
  expect(await aviso).toBe('Hay cambios sin guardar. ¿Salir igualmente?');
  expect(page.url()).toBe(aqui);
}

/** La API del panel con la misma sesión que el navegador. Apunta lo que crea y lo borra al final. */
function cliente(request: APIRequestContext) {
  const base = '/api/v1';
  let csrf = '';
  const titulos = new Set<string>();
  const creadas: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- respuestas JSON de la API, sin tipos propios
  async function pedir(method: string, ruta: string, data?: unknown): Promise<any> {
    const res = await request.fetch(base + ruta, { method, data, headers: { 'X-CSRF-Token': csrf } });
    expect(res.ok(), `${method} ${ruta}: HTTP ${res.status()}`).toBe(true);
    return res.status() === 204 ? null : res.json();
  }
  const entradas = async (titulo: string) => {
    const { posts } = await pedir('GET', `/admin/posts?limit=100&q=${encodeURIComponent(titulo)}`);
    return posts.filter((p: { title: string }) => p.title === titulo);
  };
  return {
    pedir,
    entradas,
    /** Título propio para una entrada que se va a escribir en el navegador: al acabar se borra. */
    titulo(texto: string) {
      const t = unico(texto);
      titulos.add(t);
      return t;
    },
    async entrar() {
      const res = await request.post(`${base}/auth/login`, { data: { username: CAPITAN.usuario, password: CAPITAN.clave } });
      expect(res.ok(), 'el capitán no puede entrar').toBe(true);
      ({ csrf } = await res.json());
    },
    async crear(ruta: string, data: unknown) {
      const nuevo = await pedir('POST', ruta, data);
      creadas.push(`${ruta}/${nuevo.id}`);
      return nuevo;
    },
    async subir(buffer: Buffer): Promise<string> {
      const res = await request.post(`${base}/admin/media?name=portada.png`, { data: buffer, headers: { 'Content-Type': 'image/png', 'X-CSRF-Token': csrf } });
      expect(res.ok()).toBe(true);
      return (await res.json()).url;
    },
    async recoger() {
      for (const t of titulos) creadas.push(...(await entradas(t)).map((p: { id: number }) => `/admin/posts/${p.id}`));
      for (const ruta of creadas) await request.fetch(base + ruta, { method: 'DELETE', headers: { 'X-CSRF-Token': csrf } });
    },
  };
}
