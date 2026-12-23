import { expect, test } from '@playwright/test';
import { vigilarConsola } from '../lib/consola';
import { modulos } from '../lib/salas';

/*
 * Prueba de humo de los módulos: cada carpeta de web/modulos/ se abre en Chromium sin GPU
 * (WebGL por software con SwiftShader, como en el CI) desde el servidor de la web, se deja
 * correr unos segundos y no puede haber errores en la consola, excepciones sin capturar,
 * peticiones fallidas ni contextos WebGL perdidos. Tampoco puede quedarse la escena vacía.
 *
 * Qué página se abre: la que monta su sala (web/src/lib/salas.ts) y, si ninguna sala lo monta,
 * su demo (index.html, demo.html o demo/index.html). Los módulos que solo son librerías se saltan.
 * Los módulos nuevos que lleguen con `npm run modulos:sync` entran solos en la prueba.
 */

/**
 * Errores conocidos que se aceptan, por módulo y con su motivo. Cada uno es una deuda:
 * en cuanto se arregle en el módulo, se quita de aquí.
 */
const TOLERADOS: Record<string, { patron: RegExp; motivo: string }[]> = {
  bitacora: [
    {
      patron: /\/modulos\/bitacora\/demo\/assets\/manifest\.json/,
      motivo: 'La demo sondea un manifest opcional de imágenes que no existe (si falta, usa las de malkevnia.com). Pendiente en el hilo de la bitácora.',
    },
  ],
};

/** Fotogramas que tiene que pintar un módulo para darlo por arrancado, y cuánto se deja correr después. */
const FOTOGRAMAS = 10;
const CORRER_MS = 4_000;

declare global {
  interface Window {
    __humo: { contextos: string[]; fotogramas: number; perdidos: number; muestras: number; colores: number };
  }
}

test.beforeEach(async ({ page }) => {
  // Antes de que cargue la página: apunta los contextos de dibujo que crea, cuántos fotogramas pinta y,
  // cuando se le pide (`muestras`), cuántos colores distintos hay en su lienzo más grande.
  await page.addInitScript(() => {
    const humo = (window.__humo = { contextos: [] as string[], fotogramas: 0, perdidos: 0, muestras: 0, colores: 0 });
    const vistos = new Set<HTMLCanvasElement>();
    // Contextos que el propio módulo suelta con WEBGL_lose_context (p. ej. rendimiento.js al
    // sondear la GPU con un canvas temporal): eso no es un fallo.
    const soltados = new WeakSet<HTMLCanvasElement | OffscreenCanvas>();
    const envueltas = new WeakSet<object>();

    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
      const ctx = (getContext as (...a: unknown[]) => RenderingContext | null).call(this, tipo, ...resto);
      if (ctx && !vistos.has(this)) {
        vistos.add(this);
        humo.contextos.push(tipo);
        this.addEventListener('webglcontextlost', () => {
          if (!soltados.has(this)) humo.perdidos++;
        });
      }
      return ctx;
    } as typeof getContext;

    for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
      const getExtension = proto.getExtension as (nombre: string) => WEBGL_lose_context | null;
      proto.getExtension = function (this: WebGLRenderingContext, nombre: string) {
        const ext = getExtension.call(this, nombre);
        if (ext && String(nombre).toLowerCase() === 'webgl_lose_context' && !envueltas.has(ext)) {
          envueltas.add(ext);
          const { canvas } = this;
          const loseContext = ext.loseContext.bind(ext);
          ext.loseContext = () => {
            soltados.add(canvas);
            loseContext();
          };
        }
        return ext;
      } as typeof proto.getExtension;
    }

    // Lo que hay pintado solo se puede leer justo después de pintarlo, en el mismo fotograma.
    const muestra = document.createElement('canvas');
    muestra.width = 96;
    muestra.height = 54;
    const contarColores = () => {
      const [lienzo] = [...vistos].filter((c) => c.isConnected && c.width).sort((a, b) => b.width * b.height - a.width * a.height);
      const ctx = lienzo && (getContext.call(muestra, '2d', { willReadFrequently: true }) as CanvasRenderingContext2D | null);
      if (!ctx) return 0;
      ctx.clearRect(0, 0, 96, 54);
      ctx.drawImage(lienzo, 0, 0, 96, 54);
      const { data } = ctx.getImageData(0, 0, 96, 54);
      const colores = new Set<number>();
      for (let i = 0; i < data.length; i += 4) colores.add(((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4));
      return colores.size;
    };

    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => raf((t) => {
      humo.fotogramas++;
      cb(t);
      if (humo.muestras > 0) {
        humo.muestras--;
        humo.colores = Math.max(humo.colores, contarColores());
      }
    });
  });
});

test('Chromium tiene WebGL por software (SwiftShader)', async ({ page }, info) => {
  await page.goto('/api/salud');
  const gpu = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'desconocido';
  });
  expect(gpu, 'sin WebGL2 no se puede probar ningún módulo 3D').not.toBeNull();
  info.annotations.push({ type: 'renderer', description: gpu! });
});

for (const m of modulos()) {
  test(`${m.nombre}${m.pagina ? ` · ${m.pagina}` : ''}`, async ({ page }, info) => {
    test.skip(!m.pagina, 'Solo es una librería (sin página propia): la prueban los módulos que la usan.');
    const tolerados = TOLERADOS[m.nombre] ?? [];
    const tolerado = (texto: string) => tolerados.some((t) => t.patron.test(texto));
    for (const t of tolerados) info.annotations.push({ type: 'tolerado', description: t.motivo });

    const errores = vigilarConsola(page, { ignorar: tolerados.map((t) => t.patron) });
    const fallidas: string[] = [];
    page.on('response', (r) => {
      if (r.status() >= 400 && !tolerado(r.url())) fallidas.push(`${r.status()} ${r.url()}`);
    });
    page.on('requestfailed', (r) => {
      const motivo = r.failure()?.errorText ?? '';
      // ERR_ABORTED: la página canceló la petición (o ya salió como 4xx arriba)
      if (motivo !== 'net::ERR_ABORTED' && !tolerado(r.url())) fallidas.push(`${motivo} ${r.url()}`);
    });

    const url = `/modulos/${m.nombre}/${m.pagina}`;
    const res = await page.goto(url, { waitUntil: 'load' });
    expect(res?.status(), url).toBe(200);

    // Arrancado = ya está pintando. Después se deja correr un rato: hay errores que salen al animar.
    // Si no llega a pintar, lo útil es saber por qué: se enseñan los errores que haya habido.
    await expect
      .poll(() => page.evaluate(() => window.__humo.fotogramas), {
        message: 'el módulo no llega a pintar',
        timeout: 60_000,
      })
      .toBeGreaterThanOrEqual(FOTOGRAMAS)
      .catch((e: Error) => {
        throw new Error([e.message, ...fallidas, ...errores].join('\n'));
      });
    await page.waitForTimeout(CORRER_MS);

    await page.evaluate(() => { window.__humo.muestras = 12; });
    await expect.poll(() => page.evaluate(() => window.__humo.muestras), { message: 'el módulo deja de pintar', timeout: 30_000 }).toBe(0);
    const humo = await page.evaluate(() => window.__humo);
    info.annotations.push(
      { type: 'contextos', description: humo.contextos.length ? [...new Set(humo.contextos)].join(', ') : 'ninguno' },
      { type: 'fotogramas', description: String(humo.fotogramas) },
      { type: 'colores', description: String(humo.colores) },
      { type: 'salas', description: m.salas.join(', ') || 'ninguna (demo)' },
    );
    await info.attach('captura', { body: await page.screenshot({ type: 'jpeg', quality: 70 }), contentType: 'image/jpeg' });

    expect(humo.perdidos, 'contextos WebGL perdidos').toBe(0);
    // En blanco o en negro sale 1. El módulo que menos tiene (audio-nave, que solo dibuja el volumen) da 10.
    if (humo.contextos.length) expect(humo.colores, 'colores en el lienzo: la escena sale vacía').toBeGreaterThan(4);
    expect(fallidas, 'peticiones que fallan').toEqual([]);
    expect(errores, 'errores en la consola').toEqual([]);
  });
}
