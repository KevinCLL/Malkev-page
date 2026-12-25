import { createHash } from 'node:crypto';
import { existsSync, readdirSync, statSync } from 'node:fs';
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
/**
 * Cambia con cualquier fichero de `modulos/`. Se mira en unos milisegundos, y otra vez a los dos segundos porque la carpeta
 * se puede poner al día sin parar la web. Vacía si no se puede leer entera.
 */
export function versionModulos(): string {
  const ahora = performance.now();
  if (ahora < mirada.hasta) return mirada.version;
  mirada = { hasta: ahora + 2000, version: '' };
  try {
    const huella = createHash('sha256');
    for (const f of readdirSync(DIR_MODULOS, { recursive: true }).sort()) {
      const { size, mtimeMs } = statSync(join(DIR_MODULOS, f as string));
      huella.update(`${f} ${size} ${mtimeMs}\n`);
    }
    mirada.version = huella.digest('hex').slice(0, 12);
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
