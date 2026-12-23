// Arranca la web ya construida (web/dist) para que Lighthouse mida la portada.
// Va sin base de datos: la portada enseña entonces las entradas de
// web/src/data, así que la medida no depende de lo que haya en un PostgreSQL.
import { fileURLToPath } from 'node:url';

// La web busca los módulos de la nave en ./modulos, relativo a su carpeta.
process.chdir(fileURLToPath(new URL('../../web/', import.meta.url)));

Object.assign(process.env, {
  NODE_ENV: 'production',
  HOST: '127.0.0.1',
  PORT: process.env.PUERTO_WEB ?? '4321',
  TZ: 'Europe/Madrid',
  DATABASE_URL: '',
  CATALOGO_API_URL: '',
});

await import(new URL('../../web/dist/server/entry.mjs', import.meta.url).href);
