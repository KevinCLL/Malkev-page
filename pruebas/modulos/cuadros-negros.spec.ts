import { expect, type Frame, type Page } from '@playwright/test';
import { embarcar, pedirViaje, sinCandado, volver } from '../fluidez/comun.mjs';
import { marcoDe } from '../lib/humo';
import { test } from '../lib/prueba3d';

/*
 * Las dos cosas que dejan en negro un fotograma, o un cuadrado enorme de él:
 *
 * - Un solo píxel roto (NaN) que entre en el resplandor. Solo pasa en una tarjeta gráfica de verdad: por software, las cuentas que
 *   lo provocan dan un número cualquiera y aquí no se vería. Por eso la nave pasa cada sombreador de color por una red
 *   (unificada/sano.js), y lo que se comprueba es la red: que funciona y que ningún módulo dibuja sin ella. Para dar con el
 *   sombreador que rompe un píxel está `npm run cuadros`.
 * - Cambiar de tamaño un lienzo, que lo borra. Si ya estaba pintado, ese fotograma se ve vacío: pasaba en todos los viajes al mover
 *   el borde de la ventana o girar el móvil. La nave deja el cambio para el fotograma siguiente (unificada/lienzos.js) y los
 *   módulos que van sueltos vuelven a pintar.
 */

declare global {
  interface Window {
    __red: { sueltos: string[]; listos: number };
    __lienzos: { fotograma: number; negros: number; cambios: WeakMap<Element, number>; visible: () => HTMLCanvasElement | undefined };
  }
}

/** El último paso, de la imagen ya hecha a la pantalla: lo que saliera mal ahí se quedaría en su píxel. */
const DE_SALIDA = 'OutputShader';
// En la primera se mira también la nave misma. Bajar a un planeta va aparte porque cuesta lo que otros tres viajes juntos.
const PARTES = [['superficie'], ['universo', 'vuelo', 'sistema'], ['orbitas', 'atlas', 'paseo', 'museo']];

const VENTANA = { width: 320, height: 180 }; // no se mira la imagen: cuantos menos píxeles, antes acaba
const VENTANAS = [{ width: 300, height: 170 }, VENTANA];

test.use({ viewport: VENTANA });
test.describe.configure({ timeout: 300_000 }); // todos los sombreadores de unos cuantos viajes: un minuto, y en las máquinas de GitHub, tres
test.skip(() => process.platform === 'win32', 'Mira lo que la página le pide a la tarjeta, que es lo mismo en todos los sistemas.');

/** Cuenta los fotogramas que llegan a la pantalla con el lienzo 3D que se ve borrado y sin volver a pintar. */
const vigilarLienzos = () => {
  const con3d = new WeakSet<Element>();
  const borrados = new Map<HTMLCanvasElement, { fotograma: number; dentro: boolean }>();
  // Debajo del lienzo de un viaje sigue el de la nave, parado: lo que le pase no se ve
  const visible = () => document.elementsFromPoint(innerWidth / 2, innerHeight / 2).find((e): e is HTMLCanvasElement => con3d.has(e));
  const lienzos: Window['__lienzos'] = (window.__lienzos = { fotograma: 0, negros: 0, cambios: new WeakMap(), visible });
  let dentro = 0; // de los avisos que se reparten justo antes de enseñar el fotograma: requestAnimationFrame y ResizeObserver

  const { getContext } = HTMLCanvasElement.prototype;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
    const contexto = (getContext as (...a: unknown[]) => RenderingContext | null).call(this, tipo, ...resto);
    if (contexto && tipo.startsWith('webgl')) con3d.add(this);
    return contexto;
  } as typeof getContext;
  for (const lado of ['width', 'height'] as const) {
    const original = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, lado)!;
    Object.defineProperty(HTMLCanvasElement.prototype, lado, {
      ...original,
      set(this: HTMLCanvasElement, valor: number) {
        if (con3d.has(this)) {
          borrados.set(this, { fotograma: lienzos.fotograma, dentro: dentro > 0 });
          lienzos.cambios.set(this, (lienzos.cambios.get(this) ?? 0) + 1);
        }
        original.set!.call(this, valor);
      },
    });
  }
  const gl = WebGL2RenderingContext.prototype as unknown as Record<string, (...a: unknown[]) => void>;
  for (const orden of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer']) {
    const original = gl[orden];
    gl[orden] = function (this: WebGL2RenderingContext, ...a) {
      const lienzo = this.canvas as HTMLCanvasElement;
      if (borrados.has(lienzo) && !this.getParameter(this.DRAW_FRAMEBUFFER_BINDING)) borrados.delete(lienzo);
      original.apply(this, a);
    };
  }

  const alAvisar = <A extends unknown[]>(f: (...a: A) => void) => (...a: A) => {
    dentro++;
    try { f(...a); } finally { dentro--; }
  };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => raf(alAvisar(f));
  window.ResizeObserver = class extends ResizeObserver {
    constructor(f: ResizeObserverCallback) { super(alAvisar(f)); }
  };
  const mirar = () => {
    raf(mirar);
    const fotograma = ++lienzos.fotograma;
    // Lo que se pide así desde un fotograma llega cuando ese fotograma ya está en la pantalla
    setTimeout(() => {
      for (const [lienzo, cuando] of borrados) {
        if (cuando.fotograma === fotograma && !cuando.dentro) continue; // borrado después de enseñarlo: al siguiente le da tiempo a pintar
        borrados.delete(lienzo);
        if (lienzo === visible()) lienzos.negros++;
      }
    });
  };
  raf(mirar);
};

/** Mueve el borde de la ventana y devuelve cuántas cambió de tamaño el lienzo que se ve y cuántos fotogramas salieron en negro. */
async function moverLaVentana(page: Page, escena: Page | Frame) {
  const cuenta = () => escena.evaluate(() => ({ cambios: window.__lienzos.cambios.get(window.__lienzos.visible()!) ?? 0, negros: window.__lienzos.negros }));
  const antes = await cuenta();
  for (const ventana of VENTANAS) {
    await page.setViewportSize(ventana);
    await page.waitForFunction((ancho) => innerWidth === ancho, ventana.width);
    const fotograma = await escena.evaluate(() => window.__lienzos.fotograma);
    await escena.waitForFunction((n) => window.__lienzos.fotograma > n, fotograma + 4, { timeout: 60_000 });
  }
  const despues = await cuenta();
  return { cambios: despues.cambios - antes.cambios, negros: despues.negros - antes.negros };
}

/** Sin la pantalla de carga ni el fundido por encima. Detrás de ellos, un lienzo vacío no lo ve nadie. */
const aLaVista = () => !document.querySelector('.mkc') && !document.documentElement.classList.contains('mk-negro') && Number(getComputedStyle(document.getElementById('fade')!).opacity) < 0.05;

/** Lo mismo, y no puede salir ninguno. */
async function sinFogonazos(page: Page, escena: Page | Frame, donde: string) {
  const { cambios, negros } = await moverLaVentana(page, escena);
  expect.soft(cambios, `la vigilancia no ve cambiar de tamaño el lienzo de «${donde}»`).toBeGreaterThanOrEqual(VENTANAS.length);
  expect.soft(negros, `fotogramas en negro al cambiar el tamaño de la ventana en «${donde}»`).toBe(0);
}

/** Pinta un píxel roto a propósito y lee lo que queda de él. */
const pintarUnRoto = () => {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2')!;
  const programa = gl.createProgram()!;
  for (const [tipo, texto] of [
    [gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_PointSize = 1.0; gl_Position = vec4(0.0, 0.0, 0.0, 1.0); }'],
    [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;\nuniform uint uRoto;\nout vec4 color;\nvoid main() { color = vec4(uintBitsToFloat(uRoto), 1.0, 1.0, 1.0); }'],
  ] as const) {
    const sombreador = gl.createShader(tipo)!;
    gl.shaderSource(sombreador, texto);
    gl.compileShader(sombreador);
    gl.attachShader(programa, sombreador);
  }
  gl.linkProgram(programa);
  gl.useProgram(programa);
  gl.uniform1ui(gl.getUniformLocation(programa, 'uRoto'), 0x7fc00000); // los bits de un NaN
  gl.getExtension('EXT_color_buffer_float');
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 1, 1);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.getParameter(gl.TEXTURE_BINDING_2D), 0);
  gl.drawArrays(gl.POINTS, 0, 1);
  const pixel = new Float32Array(4);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, pixel);
  return [...pixel];
};

for (const [parte, viajes] of PARTES.entries()) {
  // «@viajes»: en el CI van en máquinas aparte: tardan mucho más que las demás
  test(`ni píxeles rotos sin red ni fogonazos al mover la ventana: ${viajes.join(', ')}`, { tag: '@viajes' }, async ({ page }) => {
    await page.addInitScript(sinCandado);
    await page.addInitScript(vigilarLienzos);
    await page.addInitScript(() => {
      // Con «bajo», que es lo que la nave elige aquí, no hay ni resplandor ni posproceso.
      localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'alto' }));
      const red: Window['__red'] = (window.__red = { sueltos: [], listos: 0 });
      window.addEventListener('malkevnia:modeready', () => { red.listos++; });
      // La nave pone su red por delante de esta función, así que aquí llega el texto que se va a compilar.
      const { shaderSource } = WebGL2RenderingContext.prototype;
      WebGL2RenderingContext.prototype.shaderSource = function (sombreador, texto) {
        if (!/\bgl_Position\b/.test(texto) && !texto.includes('mkMain')) {
          red.sueltos.push(/#define SHADER_NAME (\S+)/.exec(texto)?.[1] ?? [...new Set([...texto.matchAll(/\bu[A-Z]\w*/g)].map((m) => m[0]))].slice(0, 6).join(' '));
        }
        shaderSource.call(this, sombreador, texto);
      };
    });
    await page.goto('/modulos/nave-unificada/index.html?intro=0');
    await embarcar(page);

    const sueltos = async () => [...new Set(await page.evaluate(() => window.__red.sueltos.splice(0)))].filter((s) => s !== DE_SALIDA);
    expect(await sueltos(), 'sombreadores sin red a bordo').toEqual([]);
    if (parte === 0) {
      expect(await page.evaluate(pintarUnRoto), 'la red no quita un píxel roto').toEqual([0, 1, 1, 1]);
      await sinFogonazos(page, page, 'la nave');
    }
    for (const [i, viaje] of viajes.entries()) {
      await pedirViaje(page, viaje);
      await page.waitForFunction((n) => window.__red.listos >= n, i + 1, { timeout: 90_000 });
      await page.waitForFunction(aLaVista, null, { timeout: 60_000 });
      await page.waitForTimeout(3000); // hay cosas que aparecen con el viaje ya en marcha
      expect.soft(await sueltos(), `sombreadores sin red en «${viaje}»`).toEqual([]);
      await sinFogonazos(page, page, viaje);
      await volver(page);
    }
  });
}

for (const ruta of ['/planetas#duna', '/museos', '/museos#thalassa']) {
  test(`sin fogonazos al mover la ventana: ${ruta}`, async ({ page }) => {
    await page.addInitScript(vigilarLienzos);
    await page.goto(ruta, { waitUntil: 'load' });
    const modulo = await marcoDe(page);
    await modulo.waitForFunction(() => window.__lienzos.visible(), null, { timeout: 60_000 });
    await page.waitForTimeout(3000); // al abrirse se prepara detrás de una cortina
    await sinFogonazos(page, modulo, ruta);
  });
}
