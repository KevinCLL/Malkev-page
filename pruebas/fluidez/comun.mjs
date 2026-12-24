// Lo que comparten las medidas de esta carpeta: el navegador y las rutas de la web que tienen algo en 3D.
import { chromium } from '@playwright/test';

/** El Chrome o el Edge instalados, sin enseñar ninguna ventana. `angle`: con qué dibuja (por defecto, la tarjeta gráfica). */
export async function navegador(angle = process.platform === 'win32' ? 'd3d11' : undefined) {
  const args = ['--ignore-gpu-blocklist', '--enable-gpu', ...(angle ? [`--use-angle=${angle}`] : [])];
  for (const channel of ['chrome', 'msedge', undefined]) {
    try {
      return await chromium.launch({ channel, args });
    } catch (e) {
      if (!channel) throw e;
    }
  }
}

/** Las rutas que enlaza el puente (o las pedidas) y lo que monta cada una. La cinemática se salta: aquí solo interesan las salas. */
export async function sitios(base, pedidas) {
  const pagina = async (ruta) => (await fetch(base + ruta)).text();
  const rutas = pedidas.length ? pedidas : new Set([...(await pagina('/')).matchAll(/href="(\/[a-z][a-z-]*)"/g)].map((m) => m[1]));
  const lista = [];
  for (const ruta of rutas) {
    const src = (await pagina(ruta)).match(/<iframe[^>]* src="(\/modulos\/[^"]+)"/)?.[1];
    if (src) lista.push({ ruta, src: src.replace('/nave-unificada/index.html', '/nave-unificada/index.html?intro=0') });
  }
  return lista;
}
