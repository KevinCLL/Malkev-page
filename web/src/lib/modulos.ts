import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NAVE_UNIFICADA, type Sala } from './salas';

/** Carpeta con la nave unificada y los módulos sueltos (la llena `npm run modulos:sync`). */
export const DIR_MODULOS = resolve(process.env.MODULOS_DIR ?? join(process.cwd(), 'modulos'));

const SEGURO = /^[a-z0-9-]+$/;
const ENTRADA_SEGURA = /^[a-zA-Z0-9_\-/]+\.html$/;

const existe = (modulo: string, entrada: string) =>
  SEGURO.test(modulo) && ENTRADA_SEGURA.test(entrada) && !entrada.includes('..') && existsSync(join(DIR_MODULOS, modulo, entrada));

/** URL de la página del módulo suelto de una sala, o null si aún no existe. */
export function urlModulo(s: Pick<Sala, 'modulo' | 'entrada'>): string | null {
  const entrada = s.entrada ?? 'index.html';
  return s.modulo && existe(s.modulo, entrada) ? `/modulos/${s.modulo}/${entrada}` : null;
}

export interface Montaje {
  /** Página que se carga en el iframe de la sala. */
  src: string;
  /** true si es la nave unificada (abierta en la sala con su fragmento). */
  unificada: boolean;
}

/** Qué se monta en una sala: la nave unificada si la sala vive en ella; si no, su módulo. */
export function montaje(s: Pick<Sala, 'modulo' | 'entrada' | 'nave'>): Montaje | null {
  if (s.nave !== undefined && existe(NAVE_UNIFICADA, 'index.html')) {
    return { src: `/modulos/${NAVE_UNIFICADA}/index.html${s.nave ? `#${s.nave}` : ''}`, unificada: true };
  }
  const src = urlModulo(s);
  return src ? { src, unificada: false } : null;
}

let mirada = { hasta: 0, version: '' };
/** Lo que había en cada fichero la última vez que se leyó. `marca` es su tamaño y su fecha: mientras no cambien no se vuelve a leer. */
const leidos = new Map<string, { marca: string; huella: string }>();
/**
 * Cambia con el contenido de cualquier fichero de `modulos/`, y solo con él: si se vuelven a escribir iguales, como al clonar el repo o al
 * construir la imagen de Docker, el navegador no tiene que bajar ni compilar otra vez la nave. La primera vez los lee todos (una décima de
 * segundo); después basta con mirar las fechas cada dos segundos, porque la carpeta se puede poner al día sin parar la web. Vacía si no se
 * puede leer entera.
 */
export function versionModulos(): string {
  const ahora = performance.now();
  if (ahora < mirada.hasta) return mirada.version;
  mirada = { hasta: ahora + 2000, version: '' };
  try {
    const todo = createHash('sha256');
    for (const f of (readdirSync(DIR_MODULOS, { recursive: true }) as string[]).sort()) {
      const ruta = join(DIR_MODULOS, f), datos = statSync(ruta);
      if (!datos.isFile()) continue;
      const marca = `${datos.size} ${datos.mtimeMs}`;
      let leido = leidos.get(f);
      if (leido?.marca !== marca) {
        leido = { marca, huella: createHash('sha256').update(readFileSync(ruta)).digest('hex') };
        leidos.set(f, leido);
      }
      todo.update(`${f} ${leido.huella}\n`);
    }
    mirada.version = todo.digest('hex').slice(0, 12);
  } catch {
    // la están copiando: por esta vez va sin versión
  }
  return mirada.version;
}

/**
 * La dirección de un módulo con la versión dentro: /modulos/~<versión>/nave-unificada/index.html. Todo lo que pide el módulo
 * cuelga de ella, así que el navegador puede guardarlo para siempre, sin preguntar en cada visita por los casi doscientos
 * ficheros de la nave, y al ponerla al día no se mezclan los nuevos con los de antes.
 */
export function conVersion(src: string): string {
  const version = versionModulos();
  return version ? src.replace('/modulos/', `/modulos/~${version}/`) : src;
}
