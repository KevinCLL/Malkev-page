// Lo que comparten las medidas de esta carpeta: el navegador y las rutas de la web que tienen algo en 3D.
import { rmSync } from 'node:fs';
import { chromium } from '@playwright/test';

const WINDOWS = process.platform === 'win32', TARJETA = WINDOWS ? 'd3d11' : undefined;
/** El Chrome o el Edge instalados y, si no hay, el Chromium de Playwright. */
async function elQueHaya(abrir) {
  for (const channel of ['chrome', 'msedge', undefined]) {
    try {
      return await abrir(channel);
    } catch (e) {
      if (!channel) throw e;
    }
  }
}
// En Windows los sombreadores se compilan en segundo plano. En Linux hay que pedirlo: si no, la página los da por hechos y se para al usarlos.
const argumentos = (angle, ventana) => ['--ignore-gpu-blocklist', '--enable-gpu', ...(angle ? [`--use-angle=${angle}`] : []), ...(WINDOWS ? [] : ['--enable-angle-features=enableParallelCompileAndLink']), ...(ventana ? ['--start-maximized', '--mute-audio'] : [])];

/** `angle`: con qué dibuja (por defecto, la tarjeta gráfica). `ventana`: a la vista, a pantalla completa y sin sonido; si no, sin enseñar nada. */
export const navegador = (angle = TARJETA, { ventana = false, args = [] } = {}) =>
  elQueHaya((channel) => chromium.launch({ channel, args: [...argumentos(angle, ventana), ...args], headless: !ventana }));

/** Lo mismo, con un perfil que conserva lo que el navegador guarde de una visita a otra. `pantalla`: el tamaño de la página si va sin ventana. */
export const navegadorConPerfil = (perfil, angle = TARJETA, { ventana = false, pantalla } = {}) =>
  elQueHaya((channel) => chromium.launchPersistentContext(perfil, { channel, args: argumentos(angle, ventana), headless: !ventana, viewport: ventana ? null : pantalla, locale: 'es-ES' }));

/** Borra un perfil. En Windows el navegador tarda en soltar sus ficheros, y por uno que se resista no se pierden las medidas. */
export function borrarPerfil(perfil) {
  try {
    rmSync(perfil, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  } catch (e) {
    console.log(`No se ha podido borrar el perfil de la medida: ${e.message}`);
  }
}

/** Las rutas que enlaza el puente (o las pedidas) y lo que monta cada una. La cinemática se salta: aquí solo interesan las salas. */
export async function sitios(base, pedidas) {
  const pagina = async (ruta) => (await fetch(base + ruta)).text();
  // Sin barra también valen: Git Bash, en Windows, cambia «/biblioteca» por una carpeta suya
  const rutas = pedidas.length ? pedidas.map((r) => `/${r.replace(/^\//, '')}`) : new Set([...(await pagina('/')).matchAll(/href="(\/[a-z][a-z-]*)"/g)].map((m) => m[1]));
  const lista = [];
  for (const ruta of rutas) {
    const src = (await pagina(ruta)).match(/<iframe[^>]* src="(\/modulos\/[^"]+)"/)?.[1];
    const destino = ruta.split('#')[1]; // planetas#duna: como en la web, el módulo abre ese mundo
    if (src) lista.push({ ruta, src: src.replace('/nave-unificada/index.html', '/nave-unificada/index.html?intro=0') + (destino ? `#${destino}` : '') });
  }
  return lista;
}

/** Que ningún módulo capture el ratón: quien esté usando el ordenador se quedaría sin él. Se mira arrastrando. */
export const sinCandado = () => {
  Element.prototype.requestPointerLock = () => Promise.reject(new DOMException('Medida en marcha', 'NotAllowedError'));
};

/** Se mete en la página antes que nada: cronometra cada fotograma en el procesador y, si el navegador deja, en la tarjeta. Queda en `__fluidez`. */
export function sondas() {
  const s = (window.__fluidez = { cuadros: new Map(), latidos: [], listo: false });
  addEventListener('malkevnia:modeready', () => { s.listo = true; }); // el universo, un planeta a pie… ya han cargado
  const contextos = [];
  const { getContext } = HTMLCanvasElement.prototype;
  HTMLCanvasElement.prototype.getContext = function (tipo, ...resto) {
    const gl = getContext.call(this, tipo, ...resto);
    if (gl instanceof WebGL2RenderingContext && !contextos.some((c) => c.gl === gl)) {
      contextos.push({ gl, ext: gl.getExtension('EXT_disjoint_timer_query_webgl2'), pendientes: [] });
    }
    return gl;
  };
  const recoger = ({ gl, pendientes }) => {
    while (pendientes.length && gl.getQueryParameter(pendientes[0].q, gl.QUERY_RESULT_AVAILABLE)) {
      const { q, cuadro } = pendientes.shift();
      cuadro.gpu = (cuadro.gpu ?? 0) + gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(q);
    }
  };
  const raf = window.requestAnimationFrame.bind(window);
  const latir = (t) => { s.latidos.push(t); raf(latir); }; // lo que se para la página, pinte algo la nave o no
  raf(latir);
  window.requestAnimationFrame = (cb) => raf((t) => {
    const cuadro = s.cuadros.get(t) ?? { t, cpu: 0, gpu: null };
    s.cuadros.set(t, cuadro);
    const conReloj = contextos.filter((c) => c.ext && !c.gl.isContextLost());
    const consultas = conReloj.map((c) => {
      const q = c.gl.createQuery();
      c.gl.beginQuery(c.ext.TIME_ELAPSED_EXT, q);
      return q;
    });
    const antes = performance.now();
    try {
      cb(t);
    } finally {
      cuadro.cpu += performance.now() - antes;
      conReloj.forEach((c, i) => {
        c.gl.endQuery(c.ext.TIME_ELAPSED_EXT);
        c.pendientes.push({ q: consultas[i], cuadro });
        recoger(c);
      });
    }
  });
}

/** Espera a que la nave esté lista y embarca. Devuelve los segundos que ha tardado desde `desde`. */
export async function embarcar(p, desde = performance.now()) {
  await p.getByRole('button', { name: /^EMBARCAR/ }).click({ timeout: 180_000 });
  await p.waitForFunction(() => window.Malkevnia?.modos && document.querySelector('#start')?.hidden, null, { timeout: 180_000 });
  return (performance.now() - desde) / 1000;
}

/** Pide un viaje como lo pide la nave: superficie, universo, vuelo, sistema, orbitas, atlas, paseo, museo o museo-<mundo>. Devuelve la hora de la página. */
export const pedirViaje = (p, id) => p.evaluate((x) => {
  const M = window.Malkevnia, ya = performance.now();
  if (x === 'universo') M.openUniverse();
  else if (x === 'vuelo') window.__nave.interact.find((i) => /vuelo libre/i.test(typeof i.label === 'string' ? i.label : ''))?.run();
  else if (x.startsWith('museo')) M.descender(x.slice(6) || 'verdanza');
  else M.bus.emit('destino', { modo: x, id: null });
  return ya;
}, id);

/** Vuelve a la nave desde cualquier viaje, por su botón o con Esc. */
export async function volver(p) {
  const fuera = () => p.evaluate(() => window.Malkevnia.modos.actual !== 'nave');
  for (let i = 0; i < 5 && (await fuera()); i++) {
    await p.evaluate(() => { const M = window.Malkevnia; if (M.modos.actual === 'superficie' && M.superficies?.abierta) return M.superficies.cerrar(); (document.querySelector('.mk-salir') ?? document.querySelector('#uniWrap [data-k="exit"], #uniWrap [data-a="exit"]'))?.click(); });
    await p.waitForFunction(() => window.Malkevnia.modos.actual === 'nave', null, { timeout: 2500 }).catch(() => {});
    if (await fuera()) await p.keyboard.press('Escape');
    await p.waitForTimeout(600);
  }
  await p.waitForFunction(() => window.Malkevnia.modos.actual === 'nave', null, { timeout: 60_000 });
}

/** Gira la vista arrastrando, como con el ratón. `dx` y `dy`, en píxeles. */
export async function arrastrar(p, dx, dy = 0, pasos = 24) {
  const { ancho, alto } = await p.evaluate(() => ({ ancho: innerWidth, alto: innerHeight })), x = ancho / 2 - dx / 2, y = alto / 2 - dy / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + dx, y + dy, { steps: pasos });
  await p.mouse.up();
}
