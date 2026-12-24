// navegador.mjs : cómo se abre el navegador de las pruebas. En Linux dibuja por software; en Windows es el Chrome de la máquina con Direct3D (ANGLE=d3d11-warp si no hay
// tarjeta gráfica). REAL dice que las cuentas y los compiladores son los de verdad, así que no hay que imitar nada.
import { createRequire } from 'node:module';
export const REAL = process.platform === 'win32';
export const abrirNavegador = () => createRequire(import.meta.url)(REAL ? 'playwright-core' : 'playwright').chromium.launch(REAL
  ? { channel: 'chrome', args: ['--ignore-gpu-blocklist', `--use-angle=${process.env.ANGLE || 'd3d11'}`] }
  : { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...(process.env.CHROME_EXTRA || '').split(' ').filter(Boolean)] });
