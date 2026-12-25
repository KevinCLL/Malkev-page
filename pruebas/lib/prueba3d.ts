import { test as deSiempre } from '@playwright/test';

const WINDOWS = process.platform === 'win32';

/*
 * Cómo se porta la nave depende de los núcleos del ordenador: con más de cuatro, mientras carga pinta sus rótulos y pantallas en
 * otro hilo (unificada/grabadora.js). Las máquinas del CI tienen cuatro, y casi cualquier ordenador de ahora más. Así que en Linux
 * el navegador dice que tiene ocho y en Windows dice la verdad, y se prueban los dos caminos. Con NUCLEOS=0 dice siempre la verdad.
 */
export const test = deSiempre.extend<{ nucleos: number }>({
  nucleos: [Number(process.env.NUCLEOS ?? (WINDOWS ? 0 : 8)), { option: true }],
  page: async ({ page, nucleos, browserName }, usar) => {
    // Safari nunca dice qué tarjeta hay. En Linux pinta con el procesador y contesta «Apple GPU»: la nave lo toma por un Mac, se pone en un
    // nivel alto y cada sala tarda un minuto en abrirse. Aquí dice lo que hay, como Chromium y Firefox.
    if (browserName === 'webkit' && process.platform === 'linux') {
      await page.addInitScript(() => {
        for (const { prototype } of [WebGLRenderingContext, WebGL2RenderingContext]) {
          const { getParameter } = prototype;
          prototype.getParameter = function (this: WebGLRenderingContext, que: number) {
            const UNMASKED_RENDERER_WEBGL = 0x9246;
            return que === UNMASKED_RENDERER_WEBGL ? 'llvmpipe' : (getParameter.call(this, que) as unknown);
          };
        }
      });
    }
    if (nucleos) {
      await page.addInitScript((n) => {
        Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { configurable: true, get: () => n });
      }, nucleos);
    }
    await usar(page);
  },
});
