/**
 * Configuración compartida por las pruebas: dónde está cada cosa y contra qué se prueba.
 *
 * FUENTE elige de dónde saca la web la bitácora (las tres fuentes de web/src/lib/bitacora.ts):
 *   postgres  (por defecto) la web con su PostgreSQL propio: DATABASE_URL, migraciones y seed de web/
 *   catalogo  la configuración de producción: la web lee de la API de packages/catalogo
 *             (docker-compose.catalogo.yml), que usa CATALOGO_DATABASE_URL
 *   json      sin base de datos: la web tira de modulos/bitacora/posts.json (humo WebGL y Lighthouse)
 */
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = fileURLToPath(new URL('../..', import.meta.url));
export const DIR_WEB = join(RAIZ, 'web');
export const DIR_MODULOS = resolve(process.env.MODULOS_DIR ?? join(DIR_WEB, 'modulos')); // la misma que usa la web
export const DIR_CATALOGO = join(RAIZ, 'packages', 'catalogo');

export type Fuente = 'postgres' | 'catalogo' | 'json';
export const FUENTE = (process.env.FUENTE ?? 'postgres') as Fuente;
if (!['postgres', 'catalogo', 'json'].includes(FUENTE)) {
  throw new Error(`FUENTE=${FUENTE} no vale: usa postgres, catalogo o json.`);
}

export const PUERTO_WEB = Number(process.env.PUERTO_WEB ?? 4321);
export const PUERTO_CATALOGO = Number(process.env.PUERTO_CATALOGO ?? 4400);
export const PUERTO_PROXY = Number(process.env.PUERTO_PROXY ?? 4480);
export const WEB = `http://127.0.0.1:${PUERTO_WEB}`;
export const CATALOGO = `http://127.0.0.1:${PUERTO_CATALOGO}`;

/** Base de datos de la web (FUENTE=postgres). */
export const DATABASE_URL = process.env.DATABASE_URL ?? '';
/** Base de datos del catálogo. Si está, se levanta el catálogo y se prueba la consola del capitán. */
export const CATALOGO_DATABASE_URL = process.env.CATALOGO_DATABASE_URL ?? '';
export const HAY_CATALOGO = CATALOGO_DATABASE_URL !== '' && existsSync(join(DIR_CATALOGO, 'package.json'));

/**
 * La dirección que abre el navegador. Con catálogo, un proxy delante (lib/proxy.mjs) reparte
 * /admin, /api/v1 y /uploads al catálogo y lo demás a la web, como el Caddy de producción.
 */
export const SITIO = HAY_CATALOGO ? `http://127.0.0.1:${PUERTO_PROXY}` : WEB;

/** Cuenta del capitán que crea el catálogo al arrancar. Solo vale para la base de datos de usar y tirar de las pruebas. */
export const CAPITAN = { usuario: 'capitan', clave: process.env.CAPITAN_CLAVE ?? 'clave-de-pruebas-del-ci' };

/**
 * Entrada que se crea al empezar (global-setup.ts) en la fuente que use la web: si aparece en la
 * bitácora, la web está leyendo de verdad de PostgreSQL o de la API, y no del JSON de reserva.
 */
export const ENTRADA_TESTIGO = {
  slug: 'prueba-de-humo-del-ci',
  titulo: 'Prueba de humo del CI',
  descripcion: 'Entrada que crean las pruebas automáticas para comprobar de dónde lee la web.',
  html: '<p>Si lees esto, la bitácora sale de la base de datos.</p><p><a href="https://malkevnia.com/blog/2026/05/25/proyecto-arca-trasfondo/">Enlace antiguo</a></p>',
};
