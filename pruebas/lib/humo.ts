import { expect, type Frame, type Locator, type Page, type TestInfo } from '@playwright/test';
import { sinCandado } from '../fluidez/comun.mjs';
import { vigilarConsola } from './consola';
import { salas, type Sala } from './salas';

/*
 * Sondas de las pruebas WebGL: se meten en la página (y en sus iframes) antes de que cargue y
 * apuntan los contextos de dibujo que crea, cuántos fotogramas pinta, si pierde algún contexto,
 * cuántos colores hay en pantalla y lo que la nave le va contando a la web por postMessage.
 */

interface Sondas {
  contextos: string[];
  fotogramas: number;
  perdidos: number;
  /** Lo más que ha tardado en llegar un fotograma, en ms, y cuándo llegó el último. */
  paron: number;
  ultimo: number;
  /** Fotogramas que quedan por muestrear; al pedir una muestra se pone a un número y baja sola. */
  muestras: number;
  colores: number;
  /** Lo más que se ha quedado parada la página esperando a que se compilara un sombreador, en ms, y cuál era. */
  compilando: number;
  sombreador: string;
  /** Modos de la nave (universo, superficie…) cuya escena ya está en marcha. */
  listos: string[];
  mensajes: Mensaje[];
}

/** Aviso de la nave unificada a la página que la contiene: `room`, `mode`, `loaded`, `start`… */
export interface Mensaje {
  evento: string;
  detalle: Record<string, unknown> | null;
}

declare global {
  interface Window {
    __humo: Sondas;
  }
}

/** Fotogramas que tiene que pintar una escena para darla por arrancada, y cuánto se deja correr después. */
const FOTOGRAMAS = 10;
const CORRER_MS = 4_000;
/** Lo que se espera a que una escena enseñe algo. */
const CARGA_MS = 60_000;
/** En blanco o en negro sale un color. El módulo que menos tiene (audio-nave, que solo dibuja el volumen) da 10. */
export const VACIO = 4;
/**
 * Lo más que puede tardar un fotograma. Sin GPU, al embarcar se compilan de golpe los shaders de media nave,
 * y una máquina lenta del CI pasa más de 20 s en ese fotograma: va despacio, no está parada.
 */
const FOTOGRAMA_MS = 45_000;

export async function ponerSondas(page: Page): Promise<void> {
  // Con el ratón capturado, Chromium sin ventana inventa miles de movimientos por segundo: cada sala tardaba casi el doble.
  await page.addInitScript(sinCandado);
  await page.addInitScript(() => {
    const humo: Sondas = (window.__humo = { contextos: [], fotogramas: 0, perdidos: 0, paron: 0, ultimo: 0, muestras: 0, colores: 0, compilando: 0, sombreador: '', listos: [], mensajes: [] });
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

    // Three.js pregunta por el resultado antes de usar un programa, y hasta que no está compilado el navegador no contesta.
    for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
      for (const pregunta of ['getProgramInfoLog', 'getProgramParameter'] as const) {
        const original = proto[pregunta] as (p: WebGLProgram, ...resto: unknown[]) => unknown;
        (proto as unknown as Record<string, unknown>)[pregunta] = function (this: WebGLRenderingContext, programa: WebGLProgram, ...resto: unknown[]) {
          const antes = performance.now();
          const respuesta = original.call(this, programa, ...resto);
          const ms = performance.now() - antes;
          if (ms > humo.compilando) {
            humo.compilando = ms;
            const fuente = this.getShaderSource(this.getAttachedShaders(programa)!.at(-1)!) ?? '';
            humo.sombreador = [/#define SHADER_NAME (\S+)/, /#define SHADER_TYPE (\S+)/].map((r) => r.exec(fuente)?.[1]).filter(Boolean).join(' ')
              + ` · ${[...new Set([...fuente.matchAll(/\bu[A-Z]\w*/g)].map((m) => m[0]))].slice(0, 6).join(' ')}`;
          }
          return respuesta;
        };
      }
    }

    // El lienzo que se está viendo: el que queda encima en el centro de la pantalla (el universo y
    // el vuelo libre se abren sobre el de la nave, que se queda parado). Si ahí no hay ninguno, el mayor.
    const lienzoVisible = () => {
      const centro = document.elementsFromPoint(innerWidth / 2, innerHeight / 2).find((e) => e instanceof HTMLCanvasElement && vistos.has(e));
      if (centro) return centro as HTMLCanvasElement;
      const [mayor] = [...vistos].filter((c) => c.isConnected && c.width).sort((a, b) => b.width * b.height - a.width * a.height);
      return mayor as HTMLCanvasElement | undefined;
    };
    // Lo que hay pintado solo se puede leer justo después de pintarlo, en el mismo fotograma.
    const muestra = document.createElement('canvas');
    muestra.width = 96;
    muestra.height = 54;
    const contarColores = () => {
      const lienzo = lienzoVisible();
      const ctx = lienzo?.width ? (getContext.call(muestra, '2d', { willReadFrequently: true }) as CanvasRenderingContext2D | null) : null;
      if (!lienzo || !ctx) return 0;
      ctx.clearRect(0, 0, 96, 54);
      ctx.drawImage(lienzo, 0, 0, 96, 54);
      const { data } = ctx.getImageData(0, 0, 96, 54);
      const colores = new Set<number>();
      for (let i = 0; i < data.length; i += 4) colores.add(((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4));
      return colores.size;
    };

    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => raf((t) => {
      const ahora = performance.now();
      if (humo.ultimo) humo.paron = Math.max(humo.paron, ahora - humo.ultimo);
      humo.ultimo = ahora;
      humo.fotogramas++;
      cb(t);
      if (humo.muestras > 0) {
        humo.muestras--;
        humo.colores = Math.max(humo.colores, contarColores());
      }
    });

    window.addEventListener('malkevnia:modeready', (e) => humo.listos.push((e as CustomEvent<{ mode: string }>).detail.mode));
    window.addEventListener('message', (e: MessageEvent) => {
      if (e.origin === location.origin && e.data?.fuente === 'malkevnia') humo.mensajes.push({ evento: e.data.evento, detalle: e.data.detalle });
    });
  });
}

export interface Fallos {
  /** Errores de la consola y excepciones sin capturar. */
  consola: string[];
  /** Peticiones que dan 4xx o 5xx, o que no llegan. */
  peticiones: string[];
  /** Peticiones a otros servidores: si uno no contesta, lo que dependa de él tampoco se abre. Las imágenes del blog están en malkevnia.com. */
  fuera: string[];
}

/**
 * Chrome da 10 s a la máquina para abrir el sonido. Las de Windows de GitHub no tienen tarjeta y dibujan con el procesador: alguna vez contestan más
 * tarde, y ese contexto se queda callado. No es de la página: sale igual en una vacía si se para 13 s el proceso de sonido del navegador.
 */
const SIN_SONIDO = /^The AudioContext encountered an error from the audio device/;

/** Apunta lo que falle mientras carga y corre la página, iframes incluidos. */
export function vigilarFallos(page: Page): Fallos {
  const peticiones: string[] = [];
  const fuera: string[] = [];
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !['127.0.0.1', 'localhost', 'malkevnia.com'].includes(new URL(r.url()).hostname)) fuera.push(r.url());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) peticiones.push(`${r.status()} ${r.url()}`);
  });
  page.on('requestfailed', (r) => {
    const motivo = r.failure()?.errorText ?? '';
    // La página canceló la petición (o ya salió como 4xx arriba). Cada navegador lo dice a su manera
    if (/ERR_ABORTED|NS_BINDING_ABORTED|cancell?ed/i.test(motivo)) return;
    // y Firefox no lo dice si lo que se cancela es un marco a medio abrir, que es lo que pasa al entrar en /planetas#duna
    if (r.isNavigationRequest() && /NS_ERROR_FAILURE|<unknown error>/.test(motivo)) return;
    peticiones.push(`${motivo} ${r.url()}`);
  });
  return { consola: vigilarConsola(page, { ignorar: [SIN_SONIDO] }), peticiones, fuera };
}

/** Espera a que la escena esté pintando. Si no llega, el error enseña por qué: lo que haya fallado hasta entonces. */
export async function esperarArranque(escena: Frame, fallos: Fallos): Promise<void> {
  await expect
    .poll(() => escena.evaluate(() => window.__humo.fotogramas), { message: 'no llega a pintar', timeout: 60_000 })
    .toBeGreaterThanOrEqual(FOTOGRAMAS)
    .catch((e: Error) => {
      throw new Error([e.message, ...fallos.peticiones, ...fallos.consola].join('\n'));
    });
  await escena.evaluate(() => { window.__humo.paron = 0; });
}

/**
 * Deja correr la escena un rato (hay errores que salen al animar), mira lo que hay pintado y devuelve el recuento.
 * Un viaje puede seguir con su «Calculando órbitas…» cuando la nave ya lo da por abierto: se mira hasta que se ve algo.
 */
export async function dejarCorrer(page: Page, escena: Frame): Promise<Omit<Sondas, 'ultimo' | 'muestras' | 'listos' | 'mensajes'>> {
  await page.waitForTimeout(CORRER_MS);
  const limite = Date.now() + CARGA_MS;
  let vacia: boolean;
  do {
    let quedan = 12;
    await escena.evaluate((n) => { window.__humo.muestras = n; }, quedan);
    while (quedan > 0) {
      const antes = quedan;
      await expect
        .poll(async () => (quedan = await escena.evaluate(() => window.__humo.muestras)), { message: 'deja de pintar', timeout: FOTOGRAMA_MS })
        .toBeLessThan(antes);
    }
    vacia = await escena.evaluate((n) => window.__humo.contextos.length > 0 && window.__humo.colores <= n, VACIO);
  } while (vacia && Date.now() < limite);
  return escena.evaluate(() => {
    const { contextos, fotogramas, perdidos, paron, colores, compilando, sombreador } = window.__humo;
    return { contextos, fotogramas, perdidos, paron, colores, compilando, sombreador };
  });
}

/**
 * Adjunta una captura al informe. Es solo para verla: pintando por software, alguna vez Chromium no
 * llega a entregar la imagen, y entonces basta con que la escena siga viva.
 */
export async function capturar(page: Page, escena: Frame, info: TestInfo): Promise<void> {
  const imagen = await page.screenshot({ type: 'jpeg', quality: 70, scale: 'css', timeout: 15_000 }).catch(() => null);
  if (imagen) return info.attach('captura', { body: imagen, contentType: 'image/jpeg' });
  const antes = await escena.evaluate(() => window.__humo.fotogramas);
  await expect
    .poll(() => escena.evaluate(() => window.__humo.fotogramas), { message: 'la escena se queda congelada', timeout: 15_000 })
    .toBeGreaterThan(antes);
  info.annotations.push({ type: 'sin captura', description: 'Chromium no ha entregado la imagen a tiempo; la escena seguía pintando.' });
}

/**
 * Un clic de ratón en el centro de algo que está dentro del módulo. `locator.click()` le hace a la página unas treinta
 * preguntas antes de pulsar, y mientras la nave pinta por software cada una puede esperar más de un segundo.
 */
export async function pulsar(page: Page, donde: Locator, opciones: { timeout: number }): Promise<void> {
  const { x, y } = await donde.evaluate((e) => {
    const marco = window.frameElement?.getBoundingClientRect() ?? { x: 0, y: 0 };
    const caja = e.getBoundingClientRect();
    return { x: marco.x + caja.x + caja.width / 2, y: marco.y + caja.y + caja.height / 2 };
  }, null, opciones);
  await page.mouse.click(x, y);
}

/** Avisos de la nave que han llegado a la página de la web, del más antiguo al más reciente. */
export const mensajesDeLaNave = (page: Page): Promise<Mensaje[]> => page.evaluate(() => window.__humo.mensajes);

/** El documento que hay dentro del iframe de la sala. */
export async function marcoDe(page: Page): Promise<Frame> {
  const marco = await (await page.locator('iframe.modulo').elementHandle())?.contentFrame();
  if (!marco) throw new Error('la sala no tiene iframe.modulo');
  return marco;
}

/**
 * Pulsa EMBARCAR en la nave unificada y comprueba que el visitante acaba donde dice la ruta por la que
 * ha entrado, según lo que la nave le cuenta a la web (postMessage), y que la dirección y el título le siguen.
 */
export async function embarcar(page: Page, nave: Frame, sala: Sala): Promise<void> {
  await nave.getByRole('button', { name: /^EMBARCAR/ }).click({ timeout: 60_000 });
  const ultimo = async (evento: string) => (await mensajesDeLaNave(page)).filter((m) => m.evento === evento).at(-1)?.detalle;
  const esperar = { timeout: 45_000 };

  // La nave sigue adelante aunque un módulo no se deje montar: aquí sí cuenta como fallo.
  await expect.poll(() => ultimo('loaded'), { ...esperar, message: 'la nave no termina de cargar' }).toMatchObject({ fallos: [] });

  let destino = sala;
  if (sala.nave === 'plano') {
    // El plano se abre solo, y al tocar una estancia lleva hasta ella. En un móvil, además del dibujo, tiene un botón para cada una.
    destino = salas.find((s) => s.nave === 'sala=biblioteca')!;
    await pulsar(page, nave.getByRole('dialog').getByRole('button', { name: /^Biblioteca/ }).last(), esperar);
  }
  const [, tipo, id] = /^(sala|modo)=([^&]+)/.exec(destino.nave!) ?? [];
  if (tipo === 'sala') await expect.poll(() => ultimo('room'), { ...esperar, message: `no aparece en «${id}»` }).toMatchObject({ id });
  if (tipo === 'modo') {
    await expect.poll(() => ultimo('mode'), { ...esperar, message: `no se abre «${id}»` }).toMatchObject({ mode: id });
    // La nave lo anuncia antes de cargarlo, y mientras tanto el lienzo sigue vacío detrás de la pantalla de carga.
    await expect
      .poll(() => nave.evaluate(() => window.__humo.listos), { timeout: 90_000, message: `«${id}» no termina de cargar` })
      .toContain(id);
  }
  await expect(page).toHaveURL(destino.ruta);
  await expect(page).toHaveTitle(`${destino.nombre} · La Malkevnia`);
}
