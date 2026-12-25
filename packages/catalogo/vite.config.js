import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// El panel vive en admin/ y se sirve en /admin/ desde el propio servidor de la API.
export default defineConfig({
  root: 'admin',
  base: '/admin/',
  plugins: [vue()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    // Las letras, siempre en su fichero: metidas en la hoja de estilos, la Content-Security-Policy del servidor no las deja pasar
    assetsInlineLimit: (fichero) => (fichero.endsWith('.woff2') ? false : undefined),
  },
})
