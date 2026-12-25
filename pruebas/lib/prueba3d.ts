import { test as deSiempre } from '@playwright/test';

const WINDOWS = process.platform === 'win32';

/*
 * Cómo se porta la nave depende de los núcleos del ordenador: con más de cuatro, mientras carga pinta sus rótulos y pantallas en
 * otro hilo (unificada/grabadora.js). Las máquinas del CI tienen cuatro, y casi cualquier ordenador de ahora más. Así que en Linux
 * el navegador dice que tiene ocho y en Windows dice la verdad, y se prueban los dos caminos. Con NUCLEOS=0 dice siempre la verdad.
 */
export const test = deSiempre.extend<{ nucleos: number }>({
  nucleos: [Number(process.env.NUCLEOS ?? (WINDOWS ? 0 : 8)), { option: true }],
  page: async ({ page, nucleos }, usar) => {
    if (nucleos) {
      await page.addInitScript((n) => {
        Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { configurable: true, get: () => n });
      }, nucleos);
    }
    await usar(page);
  },
});
