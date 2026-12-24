import { expect, test } from '@playwright/test';
import { embarcar, pedirViaje, sinCandado, volver } from '../fluidez/comun.mjs';

/*
 * Un solo píxel roto (NaN) que entre en el resplandor sale en pantalla como un cuadrado negro enorme. Solo pasa en una tarjeta
 * gráfica de verdad: por software, las cuentas que lo provocan dan un número cualquiera y aquí no se vería. Por eso la nave pasa
 * cada sombreador de color por una red (unificada/sano.js), y lo que se comprueba es la red: que funciona y que ningún módulo
 * dibuja sin ella. Para dar con el sombreador que rompe un píxel está `npm run cuadros`.
 */

declare global {
  interface Window {
    __red: { sueltos: string[]; listos: number };
  }
}

/** El último paso, de la imagen ya hecha a la pantalla: lo que saliera mal ahí se quedaría en su píxel. */
const DE_SALIDA = 'OutputShader';
const VIAJES = [['superficie', 'universo', 'vuelo', 'sistema'], ['orbitas', 'atlas', 'paseo', 'museo']];

test.use({ viewport: { width: 320, height: 180 } }); // no se mira la imagen: cuantos menos píxeles, antes acaba
test.describe.configure({ timeout: 300_000 }); // cuatro viajes con todos sus sombreadores: un minuto y medio, y en una máquina lenta, más

for (const viajes of VIAJES) {
  test(`ningún sombreador se libra de la red contra píxeles rotos: ${viajes.join(', ')}`, async ({ page }) => {
    test.skip(process.platform === 'win32', 'Mira el texto de los sombreadores, que es el mismo en todos los sistemas.');
    await page.addInitScript(sinCandado);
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

    const pintado = await page.evaluate(() => {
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
    });
    expect(pintado, 'la red no quita un píxel roto').toEqual([0, 1, 1, 1]);

    const sueltos = async () => [...new Set(await page.evaluate(() => window.__red.sueltos.splice(0)))].filter((s) => s !== DE_SALIDA);
    expect(await sueltos(), 'sombreadores sin red a bordo').toEqual([]);
    for (const [i, viaje] of viajes.entries()) {
      await pedirViaje(page, viaje);
      await page.waitForFunction((n) => window.__red.listos >= n, i + 1, { timeout: 90_000 });
      await page.waitForTimeout(3000); // hay cosas que aparecen con el viaje ya en marcha
      expect.soft(await sueltos(), `sombreadores sin red en «${viaje}»`).toEqual([]);
      await volver(page);
    }
  });
}
