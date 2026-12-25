import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { api, hayCatalogo } from './catalogo';
import { DIR_MODULOS } from './modulos';
import { NAVE_UNIFICADA } from './salas';

/*
 * La colección a bordo. El cine, la biblioteca, las Kallax y el ordenador de la nave sacan sus datos de cuatro
 * ficheros de su build. Con el catálogo detrás, la web contesta a esos ficheros con lo que hay ahora en la consola
 * del capitán:
 *   - lo que está en los dos sitios lleva los datos de la consola y las portadas de la build, que van empaquetadas en ella;
 *   - lo nuevo se añade, y lo borrado u oculto desaparece.
 * Con el catálogo recién sembrado sale lo mismo que trae la build.
 * Sin catálogo, si está vacío o si algo falla, vale el fichero de la build.
 */

/** Una cosa del catálogo, como la da su API (packages/catalogo/API.md). */
interface Ficha {
  id: number;
  kind: string;
  slug: string;
  title: string;
  original_title: string | null;
  creator: string;
  year: number | null;
  synopsis: string;
  cover_url: string | null;
  color: string | null;
  rating: number | null;
  status: string;
  featured: boolean;
  external_ids: Record<string, string | number | undefined>;
  meta: {
    genres?: string[];
    runtime?: number;
    tagline?: string;
    backdrop_url?: string;
    pages?: number;
    chapters?: number;
    chapters_read?: number;
    origin?: string;
    sticker?: string;
    doubt?: unknown;
    portada?: string;
  };
}

/** El mismo tope que pone la API a cada petición. */
const POR_PAGINA = 200;

/** Todas las fichas de uno o varios tipos (separados por comas). */
async function fichas(tipos: string): Promise<Ficha[]> {
  const pagina = async (n: number) =>
    (await api<{ total: number; items: Ficha[] }>(`/items?kind=${tipos}&limit=${POR_PAGINA}&offset=${n * POR_PAGINA}`)) ?? { total: 0, items: [] };
  const primera = await pagina(0);
  const faltan = Math.max(0, Math.ceil(primera.total / POR_PAGINA) - 1);
  const resto = await Promise.all(Array.from({ length: faltan }, (_, i) => pagina(i + 1)));
  return [primera, ...resto].flatMap((p) => p.items);
}

const deLaNave = (rel: string) => join(DIR_MODULOS, NAVE_UNIFICADA, rel);

/** Un fichero de datos de la build, ya leído. Con la fecha detrás, una build nueva se nota sin reiniciar la web. */
async function leer<T>(rel: string): Promise<T> {
  const { mtimeMs } = await stat(deLaNave(rel));
  return import(/* @vite-ignore */ `${pathToFileURL(deLaNave(rel)).href}?v=${Math.floor(mtimeMs)}`);
}

/** La regla con la que el catálogo hace los slugs (packages/catalogo/server/lib/text.js). */
const slugDe = (texto: string) =>
  texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/g, '');

/** Cómo reconocer una ficha en la build: lo que tienen que tener igual las dos. */
type Regla<T> = [deLaFicha: (x: Ficha) => unknown, deLaBuild: (cosa: T) => unknown];

/**
 * Busca cada ficha en la lista de la build. Las reglas van de la más segura a la menos, y nada de la build se usa dos
 * veces. Las fichas que no salen son nuevas.
 */
function emparejar<T, X extends Ficha>(actuales: X[], build: T[], reglas: Regla<T>[]): Map<X, T> {
  const pareja = new Map<X, T>();
  const libres = new Set(build);
  for (const [deLaFicha, deLaBuild] of reglas) {
    const porClave = new Map<string, T[]>();
    for (const cosa of libres) {
      const clave = deLaBuild(cosa);
      if (clave) porClave.set(String(clave), [...(porClave.get(String(clave)) ?? []), cosa]);
    }
    for (const x of actuales) {
      if (pareja.has(x)) continue;
      const cosa = porClave.get(String(deLaFicha(x) || ''))?.shift();
      if (!cosa) continue;
      pareja.set(x, cosa);
      libres.delete(cosa);
    }
  }
  return pareja;
}

/** Sin los campos vacíos, para que no tapen lo que trae la build. */
const conValor = <T extends object>(campos: T) =>
  Object.fromEntries(Object.entries(campos).filter(([, v]) => v != null && v !== '')) as Partial<T>;
/** De unos campos, los que no son como en la build. */
const cambiados = (campos: object, build: object) => {
  const igual = new Map(Object.entries(build).map(([k, v]) => [k, JSON.stringify(v)]));
  return Object.fromEntries(Object.entries(campos).filter(([k, v]) => JSON.stringify(v ?? null) !== (igual.get(k) ?? 'null')));
};
/**
 * La portada que ha puesto el capitán en lugar de la que trae la build. Las de Filmaffinity y Goodreads no: son las que
 * venían con la colección, y esas webs no dejan usar sus imágenes desde otra.
 */
const portadaPropia = (x: Ficha) =>
  x.meta.portada === 'capitan' && !/^https?:\/\/(pics\.filmaffinity|i\.gr-assets)\.com\//.test(x.cover_url ?? '') ? x.cover_url : null;

/**
 * TMDB solo da permiso para dibujar una imagen en 3D si se le pide, y la consola la enseña sin pedirlo. Con la dirección
 * algo distinta, el navegador no le pasa a la nave la copia que guardó de la consola, que ahí no sirve.
 */
const paraDibujar = (url?: string | null) => url?.replace(/^https:\/\/image\.tmdb\.org\/[^?]+$/, '$&?nave');

const CABECERA = '// Lo contesta la web con lo que hay ahora en la consola del capitán (web/src/lib/coleccion.ts).\n';

/* ------------------------------------------------------------------ Sala de cine */

interface Pelicula {
  title: string;
  year?: number | null;
  rating?: number | null;
  tmdb?: number;
}

const REGLAS_CINE: Regla<Pelicula>[] = [
  [(x) => `${x.slug} ${x.year}`, (p) => `${slugDe(p.title)} ${p.year}`],
  // De dos con el mismo título, el slug de la segunda lleva el año.
  [(x) => x.slug, (p) => `${slugDe(p.title)}-${p.year}`],
  [(x) => x.external_ids.tmdb, (p) => p.tmdb],
  // Con el año corregido. Solo si vino de Filmaffinity: una añadida a mano puede ser otra versión de la misma historia.
  [(x) => x.external_ids.filmaffinity && x.slug, (p) => slugDe(p.title)],
];

const datosDePelicula = (x: Ficha) => ({
  title: x.title,
  director: x.creator,
  year: x.year,
  rating: x.rating,
  ...conValor({
    original: x.original_title === x.title ? null : x.original_title,
    genres: x.meta.genres,
    runtime: x.meta.runtime,
    tagline: x.meta.tagline,
    synopsis: x.synopsis,
    color: x.color,
  }),
});

/**
 * datos/filmoteca.js prepara las películas de la build con sus carteles. Se deja como está y, detrás, va la lista de
 * ahora: cada una es [su sitio en la build, lo que cambia], o [null, la película] si es nueva.
 */
async function cine(): Promise<string | null> {
  const fichero = await readFile(deLaNave('datos/filmoteca.js'), 'utf8');
  const preparada = fichero.replace(/^export const CINE\b/m, 'const CINE_DE_LA_BUILD');
  const actuales = await fichas('film');
  if (preparada === fichero || !actuales.length) return null;
  const { FILMOTECA } = await leer<{ FILMOTECA: Pelicula[] }>('modulos/sala-cine/filmoteca.js');
  const sitio = new Map(FILMOTECA.map((p, i) => [p, i]));
  const build = emparejar(actuales, FILMOTECA, REGLAS_CINE);
  const lista = actuales.map((x) => {
    const p = build.get(x);
    const cambios = p
      ? cambiados({ ...datosDePelicula(x), ...conValor({ poster: paraDibujar(portadaPropia(x)) }) }, p)
      : { ...datosDePelicula(x), ...conValor({ poster: paraDibujar(x.cover_url), backdrop: paraDibujar(x.meta.backdrop_url?.replace('/t/p/w1280/', '/t/p/w780/')) }) };
    return { sitio: p ? sitio.get(p)! : null, cambios, nota: x.rating ?? 0, anio: x.year ?? 0 };
  });
  // El mismo orden que la build: por nota y por año. Los empates, como están en ella, y lo nuevo detrás.
  lista.sort((a, b) => b.nota - a.nota || b.anio - a.anio || (a.sitio ?? Infinity) - (b.sitio ?? Infinity) || 0);
  return `${CABECERA}${preparada}
export const CINE = ${JSON.stringify(lista.map((x) => [x.sitio, x.cambios]))}
  .map(([sitio, cambios]) => ({ ...CINE_DE_LA_BUILD[sitio], ...cambios }));
`;
}

/* ------------------------------------------------------------------ Biblioteca */

interface Libro {
  id: number | string;
  tipo: string;
  titulo: string;
  serie?: string;
  autor: string;
  color?: string | null;
  destacado?: boolean;
  goodreads?: number;
  anilist?: number;
}

const REGLAS_BIBLIOTECA: Regla<Libro>[] = [
  [(x) => x.external_ids.goodreads, (l) => l.goodreads],
  [(x) => x.external_ids.anilist, (l) => l.anilist],
  [(x) => slugDe(`${tituloYSerie(x).titulo} ${x.creator}`), (l) => slugDe(`${l.titulo} ${l.autor}`)],
];

const ESTADOS: Record<string, string> = {
  reading: 'leyendo', done: 'leido', owned: 'en-estanteria', wishlist: 'pendiente', paused: 'Aparcado', dropped: 'Abandonado',
};

/** Goodreads mete la serie en el título: «Pies de barro (Discworld, #19; Watch, #3)». A bordo van aparte. */
function tituloYSerie(x: Ficha): { titulo: string; serie?: string } {
  const titulo = x.title.replace(/\s*\((Spanish|English) Edition\)/, '');
  const m = /\s*\(([^()]*#\s*[\d.]+[^()]*)\)\s*$/.exec(titulo);
  if (!m) return { titulo };
  const serie = m[1].split(';').map((s) => s.replace(/^\s*(.*?),?\s*#\s*([\d.]+)\s*$/, '$1 #$2').trim()).filter(Boolean).join(' · ');
  return { titulo: titulo.slice(0, m.index).trim(), serie };
}

const datosDeLibro = (x: Ficha) => ({
  autor: x.creator,
  anio: x.year,
  nota: x.rating,
  estado: ESTADOS[x.status] ?? 'en-estanteria',
  ...(x.featured && { destacado: true }), // «Invariantes» lo está de fábrica, sin decirlo la consola
  ...conValor({
    ...tituloYSerie(x),
    paginas: x.meta.pages,
    capitulosLeidos: x.meta.chapters_read,
    capitulos: x.meta.chapters,
    tituloOriginal: x.original_title,
  }),
});

async function biblioteca(): Promise<string | null> {
  const actuales = await fichas('book,manga');
  if (!actuales.length) return null;
  const { LIBROS, ATLAS } = await leer<{ LIBROS: Libro[]; ATLAS: unknown }>('modulos/libreria-3d/libreria-datos.js');
  const build = emparejar(actuales, LIBROS, REGLAS_BIBLIOTECA);
  const ficha = new Map([...build].map(([x, l]) => [l, x]));
  // Primero los de la build, en su orden: de él dependen el grosor y el sitio de cada lomo.
  const conocidos = LIBROS.flatMap((l) => {
    const x = ficha.get(l);
    // El color de los mangas lo puso AniList: el lomo se queda con el de su portada.
    return x ? [{ ...l, ...datosDeLibro(x), ...conValor({ color: l.tipo === 'manga' ? null : x.color, imagen: portadaPropia(x) }) }] : [];
  });
  const nuevos = actuales.filter((x) => !build.has(x)).map((x) => ({
    id: `c${x.id}`,
    tipo: x.kind === 'manga' ? 'manga' : 'libro',
    ...datosDeLibro(x),
    ...conValor({ color: x.color, origen: x.meta.origin, goodreads: x.external_ids.goodreads, anilist: x.external_ids.anilist, imagen: x.cover_url }),
  }));
  return `${CABECERA}export const ATLAS = ${JSON.stringify(ATLAS)};\nexport const LIBROS = ${JSON.stringify([...conocidos, ...nuevos])};\n`;
}

/* ------------------------------------------------------------------ Las Kallax y el inventario del ordenador */

interface Caja {
  name: string;
  /** No es un juego: la tele, un peluche… */
  prop?: boolean;
  /** Lo que no se pudo leer bien en las fotos. */
  doubt?: number;
  doubtText?: string;
  postit?: string;
  dot?: string;
}
interface Grupo {
  type: string;
  items: Caja[];
  /** Lo que tiene encima. */
  on: Grupo[];
  cover?: boolean;
}
interface Hueco {
  label: string;
  top?: boolean;
  empty?: boolean;
  /** Los huecos de los libros de rol, que van de pie. */
  books?: boolean;
  rows?: [number, number];
  cols?: [number, number];
  groups: Grupo[];
  /** Con organizador: un grupo por balda y, a veces, algo al lado. */
  shelves?: Grupo[][];
  beside?: Grupo[];
}
interface Kallax {
  name: string;
  cells: Hueco[];
}
interface Colocada extends Ficha {
  slot: { row: number | null; col: number | null; note: string };
}

const REGLAS_KALLAX: Regla<{ nombre: string }>[] = [
  [(x) => x.slug, (c) => slugDe(c.nombre)],
  [(x) => x.title, (c) => c.nombre],
  // De dos con el mismo título, el slug de la segunda acaba en -2.
  [(x) => x.slug.replace(/-\d+$/, ''), (c) => slugDe(c.nombre)],
];

/** Las cajas de unos grupos, con lo que llevan encima. */
const cajas = (grupos: Grupo[]): Caja[] => grupos.flatMap((g) => [...g.items, ...cajas(g.on)]);
const gruposDe = (h: Hueco) => [...h.groups, ...(h.shelves ?? []).flat(), ...(h.beside ?? [])];
const enHueco = (h: Hueco, { row, col }: Colocada['slot']) =>
  h.top ? row == null || col == null
    : row != null && col != null && row >= h.rows![0] && row <= h.rows![1] && col >= h.cols![0] && col <= h.cols![1];

/** Una caja con lo que dice ahora la consola. Si se le ha puesto nombre, deja de estar en duda. */
function alDia({ doubt, doubtText, ...caja }: Caja, x: Colocada): Caja {
  const enDuda = Boolean(doubt && x.meta.doubt) && x.title === caja.name;
  return { ...caja, ...(enDuda && { doubt, doubtText }), name: x.title, ...conValor({ postit: x.slot.note, dot: x.meta.sticker }) };
}

/** Pone una caja donde se pondría de verdad: encima de la pila más baja, o de pie con los demás libros. */
function guardar(h: Hueco, caja: Caja): void {
  const alto = (grupos: Grupo[]) => cajas(grupos).length;
  const grupos = h.shelves ? h.shelves.reduce((a, b) => (alto(b) < alto(a) ? b : a)) : h.groups;
  delete h.empty;
  const deLibros = h.books && grupos.findLast((g) => g.type === 'standing');
  const pilas = grupos.filter((g) => (g.type === 'stack' || g.type === 'flat') && !g.cover && !g.items.some((c) => c.prop));
  const pila = pilas.length ? pilas.reduce((a, b) => (alto([b]) < alto([a]) ? b : a)) : null;
  if (deLibros) deLibros.items.push(caja);
  else if (pila) Object.assign(pila, { type: 'stack', items: [...pila.items, caja] });
  else grupos.push({ type: h.books ? 'standing' : 'stack', items: [caja], on: [] });
}

/** Una Kallax como está ahora en la consola. */
function colocar(kallax: Kallax, actuales: Colocada[]): Kallax {
  const build = kallax.cells.flatMap((h) => cajas(gruposDe(h)).filter((c) => !c.prop).map((caja) => ({ nombre: caja.name, caja, hueco: h })));
  const pareja = emparejar(actuales, build, REGLAS_KALLAX);
  const huecoDe = (x: Colocada) => kallax.cells.find((h) => enHueco(h, x.slot)) ?? kallax.cells.find((h) => h.top);
  const siguen = new Map<Caja, Colocada>();
  for (const [x, { caja, hueco }] of pareja) if (huecoDe(x) === hueco) siguen.set(caja, x);

  // Lo que ya no está deja su sitio, y lo que tuviera encima baja.
  const repasar = (grupos: Grupo[]): Grupo[] => grupos.flatMap((g) => {
    const items = g.items.flatMap((c) => (c.prop ? c : siguen.has(c) ? alDia(c, siguen.get(c)!) : []));
    const on = repasar(g.on);
    return items.length ? [{ ...g, items, on }] : on;
  });
  const cells = kallax.cells.map((h) => ({
    ...h,
    groups: repasar(h.groups),
    ...(h.shelves && { shelves: h.shelves.map(repasar) }),
    ...(h.beside && { beside: repasar(h.beside) }),
  }));
  // Y lo nuevo, o lo que ha cambiado de hueco, va al suyo.
  const seQuedan = new Set(siguen.values());
  for (const x of actuales) {
    const hueco = huecoDe(x);
    if (hueco && !seQuedan.has(x)) guardar(cells[kallax.cells.indexOf(hueco)], alDia(pareja.get(x)?.caja ?? { name: x.title }, x));
  }
  return { ...kallax, cells };
}

/** Las Kallax de la build puestas al día, o null si la consola no tiene ninguna. */
async function kallaxDeAhora(): Promise<{ kallax: Kallax[] } | null> {
  const { default: build } = await leer<{ default: { kallax: Kallax[] } }>('modulos/kallax-3d/kallax-data.js');
  const colecciones = await Promise.all(build.kallax.map((k) => api<{ items: Colocada[] }>(`/collections/${slugDe(k.name)}`)));
  if (!colecciones.some((c) => c?.items.length)) return null;
  return { ...build, kallax: build.kallax.map((k, i) => (colecciones[i] ? colocar(k, colecciones[i].items) : k)) };
}

async function estanterias(): Promise<string | null> {
  const ahora = await kallaxDeAhora();
  return ahora && `${CABECERA}export default ${JSON.stringify(ahora)};\n`;
}

/** Lo que el ordenador de a bordo sabe encontrar («donde azul»): las cajas de las Kallax, menos las que siguen sin nombre. */
async function inventario(): Promise<string | null> {
  const ahora = await kallaxDeAhora();
  if (!ahora) return null;
  const { games, posts } = await leer<{ games: { n: string }[]; posts: unknown }>('modulos/ordenador-abordo/datos-base.js');
  const conNombre = new Set(games.map((g) => g.n));
  const { default: build } = await leer<{ default: { kallax: Kallax[] } }>('modulos/kallax-3d/kallax-data.js');
  const sinNombre = new Set(build.kallax.flatMap((k) => k.cells.flatMap((h) => cajas(gruposDe(h)).map((c) => c.name))).filter((n) => !conNombre.has(n)));
  const juegos = ahora.kallax.flatMap((k) => k.cells.flatMap((h) => {
    const d = `${k.name} · ${h.top ? 'encima' : h.label.replace(/ \(.*\)$/, '').toLowerCase()}`;
    return cajas(gruposDe(h))
      .filter((c) => !c.prop && !sinNombre.has(c.name))
      .map((c) => ({ n: c.name, d, ...conValor({ p: c.postit, j: c.dot }) }));
  }));
  return `${CABECERA}export const games = ${JSON.stringify(juegos)};\nexport const posts = ${JSON.stringify(posts)};\nexport default { games, posts };\n`;
}

/* ------------------------------------------------------------------ */

const FICHEROS = new Map([
  ['datos/filmoteca.js', cine],
  ['modulos/libreria-3d/libreria-datos.js', biblioteca],
  ['modulos/kallax-3d/kallax-data.js', estanterias],
  ['modulos/ordenador-abordo/datos-base.js', inventario],
]);

/** El fichero de datos de la nave con lo que hay ahora en la consola. Null si vale el de la build, e indefinido si no es uno de ellos. */
export async function coleccionDeLaNave(rel: string): Promise<string | null | undefined> {
  const contestar = FICHEROS.get(rel);
  if (!contestar) return undefined;
  if (!hayCatalogo) return null;
  try {
    return await contestar();
  } catch (e) {
    console.warn(`[colección] ${rel} sale como en la build: ${(e as Error).message}`);
    return null;
  }
}
