// @ts-check
import { defineConfig, envField } from 'astro/config';
import { loadEnv } from 'vite';
import node from '@astrojs/node';
import vue from '@astrojs/vue';
import modulosEnDesarrollo from './integraciones/modulos-en-desarrollo.mjs';

// En desarrollo, /api/v1 (comentarios), /admin (panel) y /uploads (imágenes) se reenvían al
// catálogo, igual que hará el proxy del servidor en producción. Sin changeOrigin: el catálogo tiene
// que ver el Host de la web (localhost:4321) para aceptar el login y los cambios del panel.
const { CATALOGO_API_URL } = loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), '');
const catalogo = CATALOGO_API_URL ? new URL(CATALOGO_API_URL).origin : null;

// La nave entera se sirve en SSR con Node (modo standalone): un único proceso
// que el contenedor Docker arranca con `node dist/server/entry.mjs`.
export default defineConfig({
  site: process.env.SITE_URL ?? 'https://malkevnia.com',
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [vue(), modulosEnDesarrollo()],
  trailingSlash: 'ignore',
  server: { host: true, port: 4321 },
  vite: {
    // Las letras, siempre en su fichero: las menudas irían metidas en la hoja de estilos, que retiene la página
    build: { assetsInlineLimit: (fichero) => (fichero.endsWith('.woff2') ? false : undefined) },
    ...(catalogo && { server: { proxy: Object.fromEntries(['/api/v1', '/admin', '/uploads'].map((ruta) => [ruta, { target: catalogo }])) } }),
  },
  // Secretos que se leen al arrancar el servidor (nunca se meten en el build).
  // En local salen de .env; en Docker, de las variables del contenedor.
  env: {
    schema: {
      DATABASE_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      CATALOGO_API_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
});
