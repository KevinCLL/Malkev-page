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

export interface Modulo {
  nombre: string;
  /** Página con la que se prueba (relativa a la carpeta del módulo), o null si es solo una librería. */
  pagina: string | null;
  /** Salas que lo montan. */
  salas: string[];
}

/** Páginas que se prueban en los módulos que no monta ninguna sala, por orden de preferencia. */
const DEMOS = ['index.html', 'demo.html', 'demo/index.html'];

/**
 * Todos los módulos que hay en el repo (web/modulos/<nombre>/) y la página con la que arrancan:
 * la de su sala si alguna lo monta; si no, su demo.
 */
export function modulos(): Modulo[] {
  if (!existsSync(DIR_MODULOS)) return [];
  return readdirSync(DIR_MODULOS)
    .filter((n) => /^[a-z0-9-]+$/.test(n) && statSync(join(DIR_MODULOS, n)).isDirectory())
    .sort()
    .map((nombre) => {
      const suyas = salas.filter((s) => s.modulo === nombre || (nombre === NAVE_UNIFICADA && s.nave !== undefined));
      const deSala = suyas.map((s) => (s.modulo === nombre ? s.entrada : undefined) ?? 'index.html').find((e) => existe(nombre, e));
      const pagina = deSala ?? DEMOS.find((e) => existe(nombre, e)) ?? null;
      return { nombre, pagina, salas: suyas.map((s) => s.slug) };
    });
}
