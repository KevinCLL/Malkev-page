import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { vigilarConsola } from '../lib/consola';
import { DIR_MODULOS, ENTRADA_TESTIGO, FUENTE, SITIO } from '../lib/entorno';

const cuerpo = 'article.entrada > div.cuerpo';

/** Lo que lee la bitácora 3D de la nave, dentro de modulos/. */
const POSTS_DE_LA_NAVE = 'nave-unificada/modulos/bitacora/posts.json';
interface PostDeLaNave {
  id: string; title: string; description: string; tags: string[]; cover: string | null; date: string; datetime: string; year: number; html: string;
}

function* enTandas<T>(lista: T[], n: number): Generator<T[]> {
  for (let i = 0; i < lista.length; i += n) yield lista.slice(i, i + n);
}

test.describe('Bitácora', () => {
  test('la lista agrupa las entradas por año, de la más nueva a la más vieja', async ({ page }) => {
    const errores = vigilarConsola(page);
    await page.goto('/bitacora');
    const entradas = page.locator('main a[href^="/bitacora/"]');
    expect(await entradas.count()).toBeGreaterThanOrEqual(100);
    const anyos = (await page.locator('main h2').allTextContents()).filter((t) => /^\d{4}$/.test(t.trim())).map(Number);
    expect(anyos.length).toBeGreaterThan(5);
    expect(anyos).toEqual([...anyos].sort((a, b) => b - a));
    if (FUENTE !== 'json') await expect(page.getByRole('link', { name: ENTRADA_TESTIGO.titulo })).toBeVisible();
    expect(errores).toEqual([]);
  });

  test('se abre una entrada desde la lista', async ({ page }) => {
    const errores = vigilarConsola(page);
    await page.goto('/bitacora');
    const enlace = page.locator('main a[href^="/bitacora/"]').nth(1);
    const titulo = (await enlace.textContent())!.trim();
    await enlace.click();
    await expect(page).toHaveURL(/\/bitacora\/[^/]+$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo);
    await expect(page.locator(cuerpo)).not.toBeEmpty();
    await page.getByRole('link', { name: '◂ Bitácora' }).click();
    await expect(page).toHaveURL(/\/bitacora$/);
    expect(errores).toEqual([]);
  });

  test('una entrada real con todo su contenido', async ({ page }) => {
    const errores = vigilarConsola(page);
    const res = await page.goto('/bitacora/proyecto-arca-trasfondo');
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle('Proyecto Arca — El mundo de Izaro · La Malkevnia');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Proyecto Arca — El mundo de Izaro');
    expect(await page.locator(`${cuerpo} p`).count()).toBeGreaterThan(20);
    await expect(page.locator('article.entrada time').first()).toHaveAttribute('datetime', /^2026-05-25T/);
    expect(errores).toEqual([]);
  });

  test('la entrada testigo sale de la base de datos, con los enlaces antiguos ya locales', async ({ page }) => {
    test.skip(FUENTE === 'json', 'Sin base de datos no hay entrada testigo');
    const errores = vigilarConsola(page);
    const res = await page.goto(`/bitacora/${ENTRADA_TESTIGO.slug}`);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(ENTRADA_TESTIGO.titulo);
    await expect(page.locator(cuerpo)).toContainText('Si lees esto, la bitácora sale de la base de datos.');
    // https://malkevnia.com/blog/AAAA/MM/DD/slug/ → /bitacora/slug (localizar() en web/src/lib/bitacora.ts)
    await expect(page.locator(cuerpo).getByRole('link', { name: 'Enlace antiguo' })).toHaveAttribute('href', '/bitacora/proyecto-arca-trasfondo');
    if (FUENTE === 'catalogo') {
      // Con el catálogo detrás, las entradas llevan comentarios (contra /api/v1, en el mismo origen)
      const comentarios = page.getByRole('region', { name: 'Transmisiones de la tripulación' });
      await comentarios.scrollIntoViewIfNeeded(); // la isla Vue se hidrata al verse (client:visible)
      await expect(comentarios.getByText('Aún no hay comentarios.')).toBeVisible();
    }
    expect(errores).toEqual([]);
  });

  test('cargan las imágenes, los audios y los archivos de todas las entradas', async ({ request }) => {
    // Los sirve la propia web: están en assets/, en la raíz del repo, y se enlazan al compilarla.
    const lista = await (await request.get('/bitacora')).text();
    const entradas = [...new Set([...lista.matchAll(/href="(\/bitacora\/[^"]+)"/g)].map((m) => m[1]))];
    expect(entradas.length).toBeGreaterThanOrEqual(100);
    const archivos = new Map<string, string>();
    for (const tanda of enTandas(entradas, 10)) {
      await Promise.all(tanda.map(async (ruta) => {
        const html = (await (await request.get(ruta)).text()).split('<article class="entrada"')[1] ?? '';
        for (const [, , src, href] of html.matchAll(/<(img|audio|video|source|a)\b[^>]*?\s(?:src="(\/[^"]+)"|href="(\/assets\/[^"]+)")/g)) archivos.set(src ?? href, ruta);
      }));
    }
    expect(archivos.size).toBeGreaterThan(50);
    const rotos: string[] = [];
    for (const tanda of enTandas([...archivos], 10)) {
      await Promise.all(tanda.map(async ([archivo, ruta]) => {
        const res = await request.head(archivo.replaceAll('&amp;', '&'));
        if (!res.ok()) rotos.push(`${res.status()} ${archivo} (en ${ruta})`);
      }));
    }
    expect(rotos).toEqual([]);
  });

  test('una entrada que no existe da 404', async ({ page }) => {
    const res = await page.goto('/bitacora/esta-entrada-no-existe');
    expect(res?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Este sector no aparece en las cartas');
  });
});

test.describe('La bitácora 3D de la nave', () => {
  test('lee a bordo las mismas entradas que la web, con lo que hay ahora en la base de datos', async ({ request }) => {
    test.skip(FUENTE === 'json', 'sin base de datos, la nave lee el fichero que trae');
    const fichero = JSON.parse(readFileSync(join(DIR_MODULOS, POSTS_DE_LA_NAVE), 'utf8')) as { posts: PostDeLaNave[] };
    const res = await request.get(`/modulos/${POSTS_DE_LA_NAVE}`);
    expect(res.status()).toBe(200);
    const { posts } = (await res.json()) as { posts: PostDeLaNave[] };
    const enVivo = new Map(posts.map((p) => [p.id, p]));
    for (const p of fichero.posts) {
      const v = enVivo.get(p.id)!;
      expect(v, p.id).toMatchObject({
        title: p.title,
        description: p.description,
        cover: p.cover?.replace('https://malkevnia.com', '') ?? null, // la misma imagen, servida por esta web
        tags: expect.arrayContaining(p.tags),
      });
      expect(+new Date(v.datetime), p.id).toBe(+new Date(p.datetime));
      expect(v.year, p.id).toBe(Number(v.date.slice(0, 4)));
      expect(v.html.length, p.id).toBeGreaterThan(0);
      // El lector de la nave abre dentro los enlaces a otras entradas solo si llevan la dirección de siempre.
      const fuera = [...v.html.matchAll(/href="\/bitacora\/([^"/]+)"/g)].filter(([, slug]) => enVivo.has(slug));
      expect(fuera.map(([enlace]) => enlace), p.id).toEqual([]);
    }
    // Se vuelve a preguntar cada vez, pero si no ha cambiado no se descarga otra vez.
    expect(res.headers()['cache-control']).toBe('no-cache');
    const otra = await request.get(`/modulos/${POSTS_DE_LA_NAVE}`, { headers: { 'If-None-Match': res.headers()['etag'] } });
    if (FUENTE === 'postgres') expect(otra.status()).toBe(304); // con el catálogo, el panel publica a la vez en otra prueba
  });
});

test.describe('Enlaces de siempre', () => {
  const redirige = async (request: APIRequestContext, antigua: string, nueva: string) => {
    const res = await request.get(antigua, { maxRedirects: 0 });
    expect(res.status(), antigua).toBe(301);
    expect(new URL(res.headers()['location'], SITIO).pathname, antigua).toBe(nueva);
  };

  test('las URL de Jekyll redirigen a la bitácora', async ({ request }) => {
    await redirige(request, '/blog/2026/05/25/proyecto-arca-trasfondo/', '/bitacora/proyecto-arca-trasfondo');
    await redirige(request, '/blog/2012/07/07/alta-fidelidad-high-fidelity/', '/bitacora/alta-fidelidad-high-fidelity');
    // Con el día de después: hay enlaces escritos con otra zona horaria.
    await redirige(request, '/blog/2013/04/19/creando-un-juego-de-rol-panacea/', '/bitacora/creando-un-juego-de-rol-panacea');
    await redirige(request, '/blog.html', '/bitacora');
    await redirige(request, '/archivo.html', '/bitacora');
  });

  test('los enlaces de WordPress (/?p=) llegan a su entrada', async ({ request }) => {
    // Solo la API del catálogo conoce los alias de WordPress; sin ella se va a la lista.
    await redirige(request, '/?p=3566', FUENTE === 'catalogo' ? '/bitacora/alta-fidelidad-high-fidelity' : '/bitacora');
  });
});
