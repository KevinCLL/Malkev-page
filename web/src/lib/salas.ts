/**
 * Registro de las salas de La Malkevnia.
 *
 * Cada sala tiene su ruta y dice qué se monta en ella a pantalla completa:
 *
 * - `nave`: la sala vive dentro de la nave unificada (`modulos/nave-unificada/`), que se abre
 *   directamente en su sitio con el fragmento de URL que entiende (`#sala=juegos`,
 *   `#modo=universo`…). Con ese mismo dato, la dirección de la web cambia cuando el visitante
 *   camina a otra sala.
 * - `modulo`: lo que aún no está en la nave, una carpeta de `modulos/` con su página de `entrada`.
 *
 * Una sala sin nada que montar enseña un marcador con lo que va a haber ahí.
 *
 * `npm run modulos:sync` trae a `modulos/` justo lo que piden las salas de este registro.
 */
export interface Sala {
  slug: string;
  ruta: string;
  nombre: string;
  /** En qué parte de la nave está. */
  cubierta: string;
  resumen: string;
  /** Carpeta del módulo suelto dentro de `modulos/`. */
  modulo?: string;
  /** Página del módulo que se monta (relativa a su carpeta). Por defecto `index.html`. */
  entrada?: string;
  /** Dónde abre la nave unificada para esta sala (fragmento sin `#`; '' = inicio). */
  nave?: string;
  icono: string;
}

/** Carpeta de la experiencia unificada (todos los módulos en una sola nave). */
export const NAVE_UNIFICADA = 'nave-unificada';

export const salas: Sala[] = [
  {
    slug: 'puente',
    ruta: '/',
    nombre: 'Puente de mando',
    cubierta: 'Cubierta principal',
    resumen: 'Desde aquí se ve todo el espacio. El punto de partida de cada visita.',
    icono: '◈',
  },
  {
    slug: 'nave',
    ruta: '/nave',
    nombre: 'Paseo por la nave',
    cubierta: 'Toda la nave',
    resumen: 'La Malkevnia en 3D: camina por el pasillo central y entra en cada sala.',
    nave: '',
    icono: '⬡',
  },
  {
    slug: 'bitacora',
    ruta: '/bitacora',
    nombre: 'Bitácora del capitán',
    cubierta: 'Cubierta principal',
    resumen: 'Notas, pensamientos y comentarios. El blog de siempre, ahora a bordo.',
    // Módulo de datos: lo usan las páginas Astro de /bitacora, no se monta tal cual.
    icono: '✎',
  },
  {
    slug: 'sala-de-juegos',
    ruta: '/sala-de-juegos',
    nombre: 'Sala de juegos',
    cubierta: 'Cubierta principal',
    resumen: 'Las Kallax con los juegos de mesa. Coge una caja y ábrela.',
    nave: 'sala=juegos',
    icono: '▦',
  },
  {
    slug: 'sala-recreativa',
    ruta: '/sala-recreativa',
    nombre: 'Sala recreativa',
    cubierta: 'Cubierta principal',
    resumen: 'Las máquinas recreativas de la nave, para echar una partida.',
    nave: 'sala=recreativa',
    icono: '◉',
  },
  {
    slug: 'sala-de-proyeccion',
    ruta: '/sala-de-proyeccion',
    nombre: 'Sala de proyección',
    cubierta: 'Cubierta principal',
    resumen: 'La filmoteca: pantalla, butacas y cartelera.',
    nave: 'sala=proyeccion',
    icono: '▶',
  },
  {
    slug: 'biblioteca',
    ruta: '/biblioteca',
    nombre: 'Biblioteca',
    cubierta: 'Cubierta principal',
    resumen: 'Libros y mangas con sus lomos de verdad.',
    nave: 'sala=biblioteca',
    icono: '▤',
  },
  {
    slug: 'ordenador',
    ruta: '/ordenador',
    nombre: 'Ordenador de a bordo',
    cubierta: 'Cubierta principal',
    resumen: 'Habla con MALK-OS: ir a una sala, buscar, leer la bitácora.',
    nave: 'sala=ordenador',
    icono: '⌨',
  },
  {
    slug: 'camarote',
    ruta: '/camarote',
    nombre: 'Camarote del capitán',
    cubierta: 'Cubierta principal',
    resumen: 'Donde duerme el capitán.',
    nave: 'sala=camarote',
    icono: '☾',
  },
  {
    slug: 'plano',
    ruta: '/plano',
    nombre: 'Plano de la nave',
    cubierta: 'Toda la nave',
    resumen: 'Dónde estás y adónde puedes ir.',
    nave: 'plano',
    icono: '⌗',
  },
  {
    slug: 'rumbo',
    ruta: '/rumbo',
    nombre: 'Trazar rumbo',
    cubierta: 'Exterior',
    resumen: 'Sal de la nave y recorre el universo de Malkevnia.',
    nave: 'modo=universo',
    icono: '✦',
  },
  {
    slug: 'vuelo-libre',
    ruta: '/vuelo-libre',
    nombre: 'Vuelo libre',
    cubierta: 'Exterior',
    resumen: 'Toma los mandos: pilota La Malkevnia y aterriza en planetas.',
    nave: 'modo=vuelo',
    icono: '➶',
  },
  {
    slug: 'cartografia',
    ruta: '/cartografia',
    nombre: 'Cartografía estelar',
    cubierta: 'Exterior',
    resumen: 'Otros sistemas: estrellas binarias, púlsares, agujeros negros y sus planetas.',
    nave: 'modo=sistema',
    icono: '✺',
  },
  {
    slug: 'planetario',
    ruta: '/planetario',
    nombre: 'Planetario',
    cubierta: 'Exterior',
    resumen: 'El sistema de la nave en órbita de verdad: viajes, eclipses y el tiempo a tu ritmo.',
    nave: 'modo=orbitas',
    icono: '⊚',
  },
  {
    slug: 'atlas',
    ruta: '/atlas',
    nombre: 'Atlas de mundos exóticos',
    cubierta: 'Exterior',
    resumen: 'Ciudades planeta, tableros de ajedrez, mundos de tinta: los más raros, uno a uno.',
    nave: 'modo=atlas',
    icono: '❖',
  },
  {
    slug: 'superficies',
    ruta: '/superficies',
    nombre: 'Superficies a pie',
    cubierta: 'Exterior',
    resumen: 'Baja en la lanzadera y camina por otros mundos.',
    nave: 'modo=superficie',
    icono: '◭',
  },
  {
    slug: 'paseo-espacial',
    ruta: '/paseo-espacial',
    nombre: 'Paseo espacial',
    cubierta: 'Exterior',
    resumen: 'Ponte el traje, sal por la esclusa y recorre el casco.',
    nave: 'modo=paseo',
    icono: '⚆',
  },
  {
    slug: 'planetas',
    ruta: '/planetas',
    nombre: 'Planetas sin fin',
    cubierta: 'Exterior',
    resumen: 'Mundos generados al vuelo, cada uno con su nombre y su leyenda. Si hay suelo, puedes bajar a caminar.',
    modulo: 'planetas-procedurales',
    entrada: 'demo.html',
    icono: '◍',
  },
  {
    slug: 'museos',
    ruta: '/museos',
    nombre: 'Museos de las aficiones',
    cubierta: 'Exterior',
    resumen: 'Aterriza en el planeta de cada afición y recorre su museo.',
    modulo: 'planetas-hobby',
    icono: '❂',
  },
  {
    slug: 'sala-de-maquinas',
    ruta: '/sala-de-maquinas',
    nombre: 'Sala de máquinas',
    cubierta: 'Cubierta principal',
    resumen: 'El reactor y el soporte vital de la nave.',
    nave: 'sala=maquinas',
    icono: '⚙',
  },
  {
    slug: 'esclusa',
    ruta: '/esclusa',
    nombre: 'Esclusa',
    cubierta: 'Cubierta principal',
    resumen: 'La compuerta al exterior y los trajes espaciales.',
    nave: 'sala=esclusa',
    icono: '◎',
  },
  {
    slug: 'consola',
    ruta: '/consola',
    nombre: 'Consola del capitán',
    cubierta: 'Cubierta principal',
    resumen: 'Panel de administración para escribir en la bitácora, moderar los comentarios y gestionar las colecciones. Solo entra el capitán.',
    icono: '⎈',
  },
];

export function sala(slug: string): Sala {
  const s = salas.find((x) => x.slug === slug);
  if (!s) throw new Error(`Sala desconocida: ${slug}`);
  return s;
}
