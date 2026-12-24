/**
 * Lo que las pruebas esperan de cada sala y de cada módulo, sacado del registro de la web
 * (web/src/lib/salas.ts, que no importa nada de Astro) y de lo que hay en web/modulos/.
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { NAVE_UNIFICADA, salas, type Sala } from '../../web/src/lib/salas';
import { DIR_MODULOS } from './entorno';

export { salas, type Sala };

const existe = (...partes: string[]) => existsSync(join(DIR_MODULOS, ...partes));

/**
 * Página que debería montar una sala, según la regla de web/src/lib/modulos.ts: la nave unificada
 * si existe y la sala vive en ella; si no, la entrada de su módulo si existe; si no, nada (en obras).
 */
export function montajeEsperado(s: Sala): string | null {
  if (s.nave !== undefined && existe(NAVE_UNIFICADA, 'index.html')) {
    return `/modulos/${NAVE_UNIFICADA}/index.html${s.nave ? `#${s.nave}` : ''}`;
  }
  const entrada = s.entrada ?? 'index.html';
  return s.modulo && existe(s.modulo, entrada) ? `/modulos/${s.modulo}/${entrada}` : null;
}

/** Lo que se abre para probar un módulo. */
export interface Caso {
  modulo: string;
  /** Sala que lo monta: se entra por su ruta y el módulo va en su iframe. Sin sala, se abre la página suelta. */
  sala?: Sala;
  /** Ruta que se abre, o null si el módulo es solo una librería y no hay nada que abrir. */
  url: string | null;
}

/** Páginas que se prueban en los módulos que no monta ninguna sala, por orden de preferencia. */
const DEMOS = ['index.html', 'demo.html', 'demo/index.html'];

/**
 * Todos los módulos que hay en el repo (web/modulos/<nombre>/), cada uno por donde entra el visitante:
 * por cada sala que lo monta (la nave unificada, por muchas) o, si no lo monta ninguna, por su demo.
 */
export function casos(): Caso[] {
  if (!existsSync(DIR_MODULOS)) return [];
  return readdirSync(DIR_MODULOS)
    .filter((n) => /^[a-z0-9-]+$/.test(n) && statSync(join(DIR_MODULOS, n)).isDirectory())
    .sort()
    .flatMap((modulo): Caso[] => {
      const suyas = salas.filter((s) => montajeEsperado(s)?.startsWith(`/modulos/${modulo}/`));
      if (suyas.length) return suyas.map((sala) => ({ modulo, sala, url: sala.ruta }));
      // Una sala puede tener su propia página de entrada y estar ocupada ahora por la nave unificada.
      const entradas = salas.filter((s) => s.modulo === modulo).map((s) => s.entrada ?? 'index.html');
      const pagina = [...entradas, ...DEMOS].find((e) => existe(modulo, e));
      return [{ modulo, url: pagina ? `/modulos/${modulo}/${pagina}` : null }];
    });
}
