import { expect } from '@playwright/test';
import { sinCandado } from '../fluidez/comun.mjs';
import { marcoDe, vigilarFallos } from '../lib/humo';
import { test } from '../lib/prueba3d';

/*
 * Con más de cuatro núcleos, lo que los módulos dibujan en lienzos 2D mientras la nave carga (rótulos, pantallas, carteles, lomos de
 * los libros…) se apunta, y lo pinta otro hilo (unificada/grabadora.js). Si algo de eso sale mal no hay ningún error: solo un rótulo en
 * blanco, a medias o con otra letra. Así que cada uno de esos lienzos lleva aquí un gemelo, donde la página pinta lo mismo a la vez y
 * como siempre, y con la nave ya cargada se comparan los dos.
 */

/** Al hilo se le escapa algún punto en el filo de lo que va recortado: siete en un cartel de un millón. */
const TOLERANCIA = 0.001;

type Lienzo2d = CanvasRenderingContext2D;
interface Grabadora {
  contexto: (lienzo: HTMLCanvasElement, opciones?: unknown) => Lienzo2d | null;
  medido: (lienzo: HTMLCanvasElement) => void;
  acabar: () => Promise<void>;
  cuenta: { vueltas: number };
  /** Lo que sabe de un lienzo: si ya es uno normal, su contexto; si no, los píxeles que ha devuelto el hilo. `vuelta`: vienen de abajo arriba. */
  lienzo: (lienzo: HTMLCanvasElement) => { real: Lienzo2d | null; foto: { w: number; h: number; d: Uint8Array; vuelta: boolean } | null } | null;
}

declare global {
  interface Window {
    MALKEVNIA_GRABADORA: Grabadora | null;
    __gemelos: Map<HTMLCanvasElement, { gemelo: Lienzo2d; doble: Lienzo2d; de: string }>;
  }
}

const ponerGemelos = () => {
  const pedir = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, tipo: '2d', o: object) => Lienzo2d;
  // Las del navegador, antes de que la grabadora cambie algunas.
  const ordenes = Object.getOwnPropertyDescriptors(CanvasRenderingContext2D.prototype) as Record<string, PropertyDescriptor>;
  const gemelos: Window['__gemelos'] = (window.__gemelos = new Map());
  const pinturas = new WeakMap<object, unknown>(); // de cada degradado o patrón apuntado, el que usa el gemelo
  const suyo = (x: unknown) => (x instanceof HTMLCanvasElement ? gemelos.get(x)?.gemelo.canvas : pinturas.get(x as object)) ?? x;

  const doblar = (apuntado: Lienzo2d, lienzo: HTMLCanvasElement) => {
    const { width, height } = lienzo;
    const gemelo = pedir.call(Object.assign(document.createElement('canvas'), { width, height }), '2d', { willReadFrequently: true });
    const doble = new Proxy(apuntado, {
      get(_, orden: string) {
        const hacer = Reflect.get(apuntado, orden, apuntado) as unknown;
        if (typeof hacer !== 'function' || !ordenes[orden]) return hacer;
        return (...datos: unknown[]) => {
          let real: unknown;
          try { real = ordenes[orden].value.apply(gemelo, datos.map(suyo)); } catch { /* si vale o no, que lo diga el apuntado */ }
          const dado = hacer.apply(apuntado, datos) as unknown;
          if (/^create.*(Gradient|Pattern)$/.test(orden) && dado) {
            pinturas.set(dado, real);
            const { addColorStop: parada } = dado as CanvasGradient;
            if (parada) {
              Object.assign(dado, {
                addColorStop: (...p: [number, string]) => {
                  (real as CanvasGradient).addColorStop(...p);
                  parada.apply(dado as CanvasGradient, p);
                },
              });
            }
          }
          return dado;
        };
      },
      set(_, que: string, valor: unknown) {
        ordenes[que]?.set?.call(gemelo, suyo(valor));
        return Reflect.set(apuntado, que, valor, apuntado);
      },
    });
    const de = new Error().stack!.match(/\/modulos\/([\w-]+)\/[\w-]+\.js/)?.[1] ?? 'nave';
    gemelos.set(lienzo, { gemelo, doble, de });
    return doble;
  };

  let abierta: Grabadora | null = null;
  Object.defineProperty(window, 'MALKEVNIA_GRABADORA', {
    configurable: true,
    get: () => abierta,
    set(g: Grabadora | null) {
      abierta = g;
      if (!g) return;
      const { contexto, medido } = g;
      g.contexto = (lienzo, opciones) => {
        const apuntado = contexto(lienzo, opciones);
        return apuntado && (gemelos.get(lienzo)?.doble ?? doblar(apuntado, lienzo));
      };
      g.medido = (lienzo) => {
        medido(lienzo);
        const canvas = gemelos.get(lienzo)?.gemelo.canvas;
        if (canvas) Object.assign(canvas, { width: lienzo.width, height: lienzo.height });
      };
    },
  });
};

/** De cada lienzo que se ha apuntado, cuántos de sus puntos se ven distintos de los de su gemelo. */
const comparar = async () => {
  const g = window.MALKEVNIA_GRABADORA;
  if (!g) return null;
  await g.acabar();
  const lienzos = [...window.__gemelos].flatMap(([lienzo, { gemelo, de }]) => {
    const { width: w, height: h } = lienzo;
    if (!w || !h) return [];
    const { real, foto } = g.lienzo(lienzo)!;
    const bien = gemelo.getImageData(0, 0, w, h).data;
    const hecho = real ? real.getImageData(0, 0, w, h).data : foto?.d;
    let pintados = 0, distintos = 0;
    for (let y = 0; y < h; y++) {
      const fila = (foto?.vuelta && !real ? h - 1 - y : y) * w * 4;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, k = fila + x * 4;
        const alfa = bien[i + 3], suyo = hecho?.[k + 3] ?? 0;
        if (!alfa && !suyo) continue;
        pintados++;
        let cambia = Math.abs(alfa - suyo);
        for (let c = 0; c < 3 && hecho; c++) cambia = Math.max(cambia, Math.abs(bien[i + c] * alfa - hecho[k + c] * suyo) / 255);
        if (cambia > 32) distintos++;
      }
    }
    return [{ de, tamano: `${w}×${h}`, pintados, distintos, en: real ? 'la página' : foto ? 'el hilo' : 'ningún sitio' }];
  });
  return { lienzos, vueltas: g.cuenta.vueltas };
};

test.use({ nucleos: 8 }); // también en Windows, que tiene otras letras

test('los rótulos que pinta otro hilo salen como los que pinta la página', async ({ page }, info) => {
  await page.addInitScript(sinCandado);
  await page.addInitScript(ponerGemelos);
  const fallos = vigilarFallos(page);
  await page.goto('/nave', { waitUntil: 'load' });
  const nave = await marcoDe(page);
  await nave.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 120_000 });
  await nave.evaluate(() => window.Malkevnia.preparada.then(() => {}));
  const visto = await nave.evaluate(comparar);
  expect(visto, 'la nave no abre la grabadora').not.toBeNull();
  const { lienzos, vueltas } = visto!;
  info.annotations.push({ type: 'lienzos', description: `${lienzos.length}, ${vueltas} pintados en el otro hilo` });
  expect(lienzos.length, 'lienzos que se pintan mientras la nave carga').toBeGreaterThan(150);
  expect(vueltas, 'los que ha pintado el otro hilo').toBeGreaterThan(150);
  const distintos = lienzos.filter((l) => l.distintos > l.pintados * TOLERANCIA);
  expect(distintos, 'lienzos que no se ven como los pinta la página').toEqual([]);
  expect([...fallos.peticiones, ...fallos.consola]).toEqual([]);
});

test('un lienzo que hace falta mientras el otro hilo lo está pintando no deja ningún error', async ({ page }) => {
  const fallos = vigilarFallos(page);
  await page.goto('/modulos/nave-unificada/version.json'); // cualquier página de la web vale: aquí solo se usa la grabadora
  const visto = await page.evaluate(async () => {
    const { abrirGrabadora } = (await import('/modulos/nave-unificada/unificada/grabadora.js' as string)) as { abrirGrabadora: () => Grabadora };
    const g = abrirGrabadora(), lienzo = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), ctx = g.contexto(lienzo)!;
    ctx.fillStyle = '#ff00aa';
    ctx.fillRect(0, 0, 64, 64);
    const recogido = g.acabar(); // como al embarcar: se le piden al hilo los que falten
    lienzo.toDataURL(); // y antes de que lleguen, la página necesita este, que es el último
    await recogido;
    await new Promise((listo) => setTimeout(listo, 300));
    return [...lienzo.getContext('2d')!.getImageData(32, 32, 1, 1).data];
  });
  expect(visto).toEqual([255, 0, 170, 255]);
  expect([...fallos.peticiones, ...fallos.consola]).toEqual([]);
});
