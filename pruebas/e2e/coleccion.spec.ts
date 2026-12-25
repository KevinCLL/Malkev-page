import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { NAVE_UNIFICADA } from '../../web/src/lib/salas';
import { cliente, foto, unico } from '../lib/capitan';
import { DIR_MODULOS, FUENTE } from '../lib/entorno';

/*
 * La colección a bordo. El cine, la biblioteca, las Kallax y el ordenador de la nave leen sus datos de cuatro ficheros
 * de la build. Con el catálogo detrás, la web los contesta con lo que hay en la consola (web/src/lib/coleccion.ts).
 */
const FICHEROS = [
  'datos/filmoteca.js',
  'modulos/libreria-3d/libreria-datos.js',
  'modulos/kallax-3d/kallax-data.js',
  'modulos/ordenador-abordo/datos-base.js',
];
const enDisco = (f: string) => join(DIR_MODULOS, NAVE_UNIFICADA, f);

interface Caja { name: string; postit?: string }
interface Hueco { label: string }
interface ABordo {
  cine: { title: string; rating: number | null; poster?: string }[];
  libros: { id: number | string; titulo: string }[];
  kallax: { name: string; cells: Hueco[] }[];
  juegos: { n: string; d: string; p?: string }[];
}

/** Lee los cuatro como la nave, importándolos. Vale en el navegador, con los de la web, y aquí, con los de la build. */
async function importar(urls: string[]): Promise<ABordo> {
  const [cine, biblioteca, estanterias, ordenador] = await Promise.all(urls.map((u) => import(u)));
  // Los carteles de la build son funciones, que los recortan de una lámina.
  const imagen = (v: unknown) => (typeof v === 'function' ? 'de la build' : v);
  return JSON.parse(JSON.stringify({
    cine: cine.CINE.map((p: Record<string, unknown>) => ({ ...p, poster: imagen(p.poster), backdrop: imagen(p.backdrop) })),
    libros: biblioteca.LIBROS,
    kallax: estanterias.default.kallax,
    juegos: ordenador.games,
  }));
}

/** Las cajas que hay en cualquier trozo de una Kallax, también las que están encima de otras. */
const cajas = (algo: unknown): Caja[] =>
  algo === null || typeof algo !== 'object' ? [] : 'name' in algo ? [algo as Caja] : Object.values(algo).flatMap(cajas);
const hueco = (a: ABordo, donde: string) => cajas(a.kallax[0].cells.find((h) => h.label === donde));

test.describe('Con el catálogo', () => {
  test.skip(FUENTE !== 'catalogo', 'Sin catálogo, la nave lleva la colección de su build');

  let api: ReturnType<typeof cliente>;
  test.beforeEach(async ({ page }) => {
    api = cliente(page.request);
    await api.entrar();
  });
  test.afterEach(() => api.recoger());

  test('lo que cambia el capitán en su colección cambia en la nave', async ({ page }) => {
    test.slow(); // cada cambio se espera a verlo: la web guarda unos segundos lo que lee del catálogo
    const build = await importar(FICHEROS.map((f) => pathToFileURL(enDisco(f)).href));
    let visita = 0;
    const aBordo = () => {
      visita++; // un módulo ya importado no se vuelve a pedir: cada vez, otra dirección
      return page.evaluate(importar, FICHEROS.map((f) => `/modulos/${NAVE_UNIFICADA}/${f}?visita=${visita}`));
    };
    /** Sin las pelis y los libros que añaden a la vez otras pruebas. */
    const deSiempre = (a: ABordo): ABordo => ({
      ...a,
      cine: a.cine.filter((p) => build.cine.some((q) => q.title === p.title)),
      libros: a.libros.filter((l) => typeof l.id === 'number'),
    });
    const veces = { timeout: 20_000 };

    // Con la colección tal como vino, sale lo mismo que trae la nave.
    await page.goto('/bitacora');
    await expect(async () => expect(deSiempre(await aBordo())).toEqual(build)).toPass(veces);

    const busca = async (kind: string, title: string): Promise<number> => {
      const { items } = await api.pedir('GET', `/admin/items?kind=${kind}&limit=100&q=${encodeURIComponent(title)}`);
      return items.find((x: { title: string }) => x.title === title).id;
    };
    const { collections } = await api.pedir('GET', '/admin/collections');
    const kallax1 = collections.find((c: { slug: string }) => c.slug === 'kallax-1').id;

    // Cine: una con otra nota y otro cartel, una que se oculta y una nueva.
    const otro = 'https://image.tmdb.org/t/p/w500/otro-cartel.jpg';
    await api.cambiar(await busca('film', 'Primer'), { rating: 4, cover_url: otro });
    await api.cambiar(await busca('film', 'El club de la lucha'), { hidden: true });
    const cartel = await api.subir(await foto(page, '#a184ff'));
    const peli = await api.crear('/admin/items', { kind: 'film', title: unico('Stalker'), creator: 'Andréi Tarkovski', year: 2031, rating: 10, cover_url: cartel });
    // Biblioteca: uno que se acaba y uno que se empieza.
    await api.cambiar(await busca('book', 'La biblioteca de Babel'), { status: 'done', rating: 9 });
    const libro = await api.crear('/admin/items', { kind: 'book', title: unico('Solaris'), creator: 'Stanisław Lem', status: 'reading', meta: { pages: 304 } });
    // Kallax: una caja nueva con su nota, y una que se va y tenía otras encima.
    const juego = await api.crear('/admin/items', { kind: 'boardgame', title: unico('Everdell') });
    await api.pedir('POST', `/admin/collections/${kallax1}/items`, { item_id: juego.id, row: 2, col: 1, note: 'aún con el plástico' });
    const subbuteo = 'Subbuteo: UEFA Champions League';
    await api.sacar(kallax1, await busca('boardgame', subbuteo));

    await expect(async () => {
      const ahora = await aBordo();
      const encontrar = <T, K extends keyof T>(lista: T[], campo: K, valor: T[K]) => lista.find((x) => x[campo] === valor);

      expect(ahora.cine[0], 'la mejor nota y la más reciente, la primera').toMatchObject({ title: peli.title, director: 'Andréi Tarkovski', rating: 10, poster: cartel });
      expect(encontrar(ahora.cine, 'title', 'Primer'), 'el resto de su ficha no cambia').toEqual({ ...encontrar(build.cine, 'title', 'Primer'), rating: 4, poster: `${otro}?nave` });
      expect(ahora.cine.map((p) => p.title)).not.toContain('El club de la lucha');

      const babel = 'La biblioteca de Babel';
      expect(encontrar(ahora.libros, 'titulo', babel)).toEqual({ ...encontrar(build.libros, 'titulo', babel), estado: 'leido', nota: 9 });
      expect(encontrar(ahora.libros, 'titulo', libro.title)).toMatchObject({ tipo: 'libro', autor: 'Stanisław Lem', estado: 'leyendo', paginas: 304 });

      expect(hueco(ahora, 'Fila 2, columna 1')).toContainEqual({ name: juego.title, postit: 'aún con el plástico' });
      expect(hueco(ahora, 'Fila 4, columna 2'), 'lo que tenía encima baja').toEqual(hueco(build, 'Fila 4, columna 2').filter((c) => c.name !== subbuteo));
      expect(ahora.juegos).toContainEqual({ n: juego.title, d: 'Kallax 1 · fila 2, columna 1', p: 'aún con el plástico' });
      expect(ahora.juegos.map((j) => j.n)).not.toContain(subbuteo);
    }).toPass(veces);

    // El cartel subido se puede dibujar en la pantalla del cine.
    expect(await page.evaluate(async (src) => {
      const imagen = new Image();
      imagen.crossOrigin = 'anonymous';
      imagen.src = src;
      await imagen.decode();
      return imagen.naturalWidth;
    }, cartel)).toBe(32);

    // Y al deshacerlo, todo vuelve a su sitio.
    await api.recoger();
    await expect(async () => expect(deSiempre(await aBordo())).toEqual(build)).toPass(veces);
  });
});

test('sin catálogo, la nave lleva la colección de su build', async ({ request }) => {
  test.skip(FUENTE === 'catalogo', 'Con el catálogo la contesta la web');
  for (const f of FICHEROS) {
    expect(await (await request.get(`/modulos/${NAVE_UNIFICADA}/${f}`)).text(), f).toBe(await readFile(enDisco(f), 'utf8'));
  }
});
