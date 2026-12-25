import { expect, type Page } from '@playwright/test';
import { embarcar, sinCandado } from '../fluidez/comun.mjs';
import { vigilarFallos, type Fallos } from '../lib/humo';
import { test } from '../lib/prueba3d';

/*
 * Todo lo que se usa a bordo, como lo usa quien entra: se llega andando desde donde se embarca, el rótulo ofrece eso y no lo de al
 * lado, la E lo pone en marcha, y con Esc se vuelve a andar. Los módulos comparten el teclado y el sitio, y lo que rompe uno se nota
 * en otro: en la nave 1.9, pulsar una tecla de andar desde la cama del camarote te llevaba a la butaca del cine.
 *
 * Se hace sin pintar: con la nave ya cargada, el dibujo se cambia por poner al día las posiciones. Así va a 60 fotogramas por
 * segundo sin tarjeta gráfica. Lo que se ve lo miran humo-webgl y cuadros-negros, y allí van también los viajes.
 */

interface Punto {
  x: number;
  z: number;
  r: number;
  label: string;
}
interface Camarote {
  grupo: { updateMatrixWorld: () => void; matrixWorld: { elements: number[] } };
  objetivo: { id: string } | null;
  objetivos: { id: string; caja: number[]; etiqueta: string }[];
}

declare global {
  interface Window {
    /** La rejilla del suelo a la que se llega andando desde donde se embarca. */
    __suelo: [number, number][];
    pulsarEsc: () => Promise<void>;
    __nave: {
      player: { x: number; z: number; yaw: number; pitch: number };
      hits: (x: number, z: number) => boolean;
      interact: Punto[];
    };
    Malkevnia: {
      modal: boolean;
      grid: number[][];
      scene: { updateMatrixWorld: () => void };
      camera: { updateMatrixWorld: () => void; position: { y: number } };
      extensiones: { camarote: { camarote: Camarote } };
      logros: { toast: (aviso: { titulo: string; texto: string; ms: number }) => void };
      preparada: Promise<unknown>;
      setRender: (pintar: () => void) => void;
      teleport: (x: number, z: number, yaw: number) => void;
    };
  }
}

const VIAJES = /viajar por el universo|vuelo libre|paseo espacial|salir al espacio|bajar a un museo|Cartografía|Planetario|Atlas/;
const TRIPULACION = /^(Hablar con|Acariciar)/;
/** Lo que tiene que abrir algo o sentar al capitán. Lo demás hace lo suyo sin quitarle el paso, o depende de a qué se apunte. */
const ABREN = /^(Sentarse|Leer|Escanear|Consultar|Jugar|Válvula|Inyector|Dormir|Asomarse|Usar la terminal|Mirar «|Coger «|Tecla [ML]|Tecla Escape)/;

// Una ventana de ordenador, que es para lo que están hechos los paneles, con pocos píxeles.
test.use({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 0.2 });
test.describe.configure({ timeout: 300_000 }); // andar por toda la nave lleva un minuto, y en las máquinas de GitHub hasta cargarla tarda más
test.skip(() => process.platform === 'win32', 'No se pinta nada: es lo mismo en todos los sistemas.');

const sinPintar = () => {
  const { Malkevnia: M } = window;
  M.setRender(() => {
    M.scene.updateMatrixWorld();
    M.camera.updateMatrixWorld();
  });
};

async function aBordo(page: Page): Promise<Fallos> {
  await page.addInitScript(sinCandado);
  const fallos = vigilarFallos(page);
  await page.goto('/modulos/nave-unificada/index.html?intro=0');
  await embarcar(page);
  await page.evaluate(sinPintar);
  await page.evaluate(() => {
    const { Malkevnia: M, __nave: N } = window;
    // Un aviso de logro que no se va: tiene que apartarse de todo lo que se abra.
    M.logros.toast({ titulo: 'Aviso de prueba', texto: 'Se queda puesto hasta el final.', ms: 600_000 });
    // Una puerta cerrada no deja pasar, pero se abre al acercarse: mientras se mide el suelo cuentan como tal.
    const [SUELO, PUERTA] = [2, 4];
    const puertas = M.grid.flatMap((fila, z) => [...fila].flatMap((casilla, x) => (casilla === PUERTA ? [{ fila, x, z }] : [])));
    for (const { fila, x } of puertas) fila[x] = SUELO;
    const PASO = 0.15;
    const { x: x0, z: z0 } = N.player;
    const vistas = new Set<string>();
    const porMirar = [[0, 0]];
    window.__suelo = [];
    for (let casilla = porMirar.pop(); casilla; casilla = porMirar.pop()) {
      const [a, b] = casilla;
      if (vistas.has(`${a},${b}`)) continue;
      vistas.add(`${a},${b}`);
      if (N.hits(x0 + a * PASO, z0 + b * PASO)) continue;
      window.__suelo.push([x0 + a * PASO, z0 + b * PASO]);
      porMirar.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
    }
    for (const { fila, x } of puertas) fila[x] = PUERTA;
  });
  return fallos;
}

const rotulo = () => {
  const cartel = document.querySelector<HTMLElement>('#prompt')!;
  return cartel.hidden ? '' : cartel.textContent!.replace(/^E/, '');
};

/** Se pone a un paso de algo, donde no haya otra cosa más cerca: la E usa la más cercana. Espera si alguien de la tripulación está en medio. */
const ponerseDelante = (page: Page, i: number) =>
  page.waitForFunction((n) => {
    const { interact, player } = window.__nave;
    const punto = interact[n];
    const hasta = (q: Punto, [x, z]: number[]) => Math.hypot(q.x - x, q.z - z);
    const suyo = (sitio: number[]) => {
      const d = hasta(punto, sitio);
      return d < punto.r && interact.every((q) => q === punto || hasta(q, sitio) >= Math.min(q.r, d));
    };
    const [sitio] = window.__suelo.filter(suyo).sort((a, b) => Math.abs(hasta(punto, a) - 1) - Math.abs(hasta(punto, b) - 1));
    if (!sitio) {
      player.pitch = 1.4; // En la sala de máquinas, mientras se mira un mando solo se alcanza ese: se mira al techo.
      return false;
    }
    window.Malkevnia.teleport(sitio[0], sitio[1], Math.atan2(sitio[0] - punto.x, sitio[1] - punto.z));
    player.pitch = 0;
    return true;
  }, i, { timeout: 20_000, polling: 250 });

/** Prueba a andar hacia cada lado, con la tecla pulsada hasta que se mueva: la imagen puede estar un rato quieta mientras el navegador pinta algo por primera vez. */
async function anda(page: Page): Promise<boolean> {
  for (const tecla of ['s', 'a', 'd', 'w']) {
    const antes = await page.evaluate(() => [window.__nave.player.x, window.__nave.player.z]);
    await page.keyboard.down(tecla);
    const seMueve = page.waitForFunction(([x, z]) => Math.hypot(window.__nave.player.x - x, window.__nave.player.z - z) > 0.05, antes, { timeout: 3000 });
    const anda = await seMueve.then(() => true, () => false);
    await page.keyboard.up(tecla);
    if (anda) return true;
  }
  return false;
}

/** Los títulos de lo que está abierto que tienen encima un aviso de logro. */
const titulosTapados = () => {
  const avisos = [...document.querySelectorAll('.lg-aviso')].map((aviso) => aviso.getBoundingClientRect());
  return [...document.querySelectorAll('[role=dialog] :is(h1, h2, h3), #panel h2')].flatMap((titulo) => {
    const t = titulo.getBoundingClientRect();
    const tapado = avisos.some((a) => a.left < t.right && a.right > t.left && a.top < t.bottom && a.bottom > t.top);
    return tapado && titulo.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? [titulo.textContent] : [];
  });
};

const ocupado = (page: Page) => page.evaluate(() => window.Malkevnia.modal);
const sala = (page: Page) => page.evaluate(() => document.querySelector('#roomName')!.textContent);

/** Pulsa la tecla que lo abre, prueba a andar con ello abierto y sale. */
async function usar(page: Page, fallos: Fallos, que: string, tecla = 'e'): Promise<void> {
  const antes = await sala(page);
  await page.keyboard.press(tecla);
  await page.waitForTimeout(600);
  if (ABREN.test(que)) await expect.soft.poll(() => ocupado(page), { message: `«${que}» no abre nada` }).toBe(true);
  const abierto = await ocupado(page);
  if (abierto) await expect.soft.poll(() => page.evaluate(titulosTapados), { message: `un aviso tapa el título de «${que}»`, timeout: 3000 }).toEqual([]);
  await page.keyboard.press('s', { delay: 120 });
  if (abierto) expect.soft(await sala(page), `con «${que}» abierto, una tecla de andar te lleva a otra sala`).toBe(antes);
  // Con una suele bastar. Para levantarse de la cama hay que despertar primero.
  for (let i = 0; i < 12 && (await ocupado(page)); i++) {
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.Malkevnia.modal, null, { timeout: 1500 }).catch(() => {});
  }
  expect.soft(await anda(page), `no se puede volver a andar después de «${que}»`).toBe(true);
  expect.soft([...fallos.peticiones.splice(0), ...fallos.consola.splice(0)], `errores con «${que}»`).toEqual([]);
}

test('todo lo de las salas y los menús se usa andando y se deja con Esc', async ({ page }) => {
  const fallos = await aBordo(page);
  for (const tecla of ['m', 'l', 'h', 'Escape']) await usar(page, fallos, `Tecla ${tecla === 'Escape' ? tecla : tecla.toUpperCase()}`, tecla);

  // Los que no tienen rótulo o alcance todavía no están: las fugas del reactor, hasta que haya una, y el del camarote, que va aparte.
  const puntos = await page.evaluate(() => window.__nave.interact.flatMap(({ label, r }, i) => (label && r > 0 ? [{ i, label }] : [])));
  // Primero la tripulación, que pasea y se pone delante de lo demás. Lo último, el turno de guardia, que estropea el reactor.
  const turno = (label: string) => (TRIPULACION.test(label) ? 0 : /turno/.test(label) ? 2 : 1);
  puntos.sort((a, b) => turno(a.label) - turno(b.label));
  for (const { i, label } of puntos) {
    const llega = await ponerseDelante(page, i).then(() => true, () => false);
    expect.soft(llega, `no se llega andando a «${label}»`).toBe(true);
    if (!llega) continue;
    const suyo = () => page.evaluate((n) => window.__nave.interact[n].label, i);
    await expect.soft.poll(() => page.evaluate(rotulo), { message: `delante de «${label}» se ofrece otra cosa` }).toBe(await suyo());
    if (!VIAJES.test(label)) await usar(page, fallos, label);
    // Con ellos ya se ha hablado. Se quedan sin alcance en una copia, porque su módulo lo vuelve a poner en cada fotograma.
    if (TRIPULACION.test(label)) await page.evaluate((n) => { window.__nave.interact[n] = { ...window.__nave.interact[n], r: 0 }; }, i);
  }
});

test('todo lo del camarote se usa andando y se deja con Esc', async ({ page }) => {
  const fallos = await aBordo(page);
  // De los libros y las películas de la balda, que son iguales, uno.
  const objetivos = await page.evaluate(() => {
    const todos = window.Malkevnia.extensiones.camarote.camarote.objetivos.map(({ id, etiqueta }, i) => ({ i, id, etiqueta }));
    return todos.filter(({ id }, i) => !id.startsWith('fav:') || i === todos.findIndex((o) => o.id.startsWith('fav:')));
  });
  for (const { i, etiqueta } of objetivos) {
    // Aquí se usa lo que se está mirando, así que se prueba desde varios sitios.
    const llega = await page.evaluate(async (n) => {
      const { Malkevnia: M, __nave: { player } } = window;
      const { camarote } = M.extensiones.camarote;
      const { id, caja } = camarote.objetivos[n];
      camarote.grupo.updateMatrixWorld();
      const m = camarote.grupo.matrixWorld.elements;
      const centro = [0, 2, 4].map((k) => (caja[k] + caja[k + 1]) / 2);
      const [x, y, z] = [0, 1, 2].map((f) => m[f] * centro[0] + m[4 + f] * centro[1] + m[8 + f] * centro[2] + m[12 + f]);
      const hasta = ([a, b]: number[]) => Math.hypot(a - x, b - z);
      const cerca = window.__suelo.filter((s) => hasta(s) > 0.35 && hasta(s) < 2.2).sort((a, b) => Math.abs(hasta(a) - 1.1) - Math.abs(hasta(b) - 1.1));
      for (let k = 0; k < cerca.length; k += Math.ceil(cerca.length / 40)) {
        M.teleport(cerca[k][0], cerca[k][1], Math.atan2(cerca[k][0] - x, cerca[k][1] - z));
        player.pitch = Math.atan2(y - M.camera.position.y, hasta(cerca[k]));
        for (let f = 0; f < 3; f++) await new Promise((sigue) => requestAnimationFrame(sigue));
        if (camarote.objetivo?.id === id) return true;
      }
      return false;
    }, i);
    expect.soft(llega, `no se alcanza «${etiqueta}» desde ningún sitio`).toBe(true);
    if (!llega) continue;
    await expect.soft.poll(() => page.evaluate(rotulo), { message: `mirando «${etiqueta}» se ofrece otra cosa` }).toBe(etiqueta);
    await usar(page, fallos, etiqueta);
  }
});

// Con tarjeta gráfica se llega en 50 ms, y quien embarca sin querer pulsa Esc en el acto: durante medio segundo la nave no le hacía caso.
test('Esc nada más embarcar abre la pausa', async ({ page }) => {
  await page.addInitScript(sinCandado);
  await page.exposeFunction('pulsarEsc', () => page.keyboard.press('Escape'));
  await page.goto('/modulos/nave-unificada/index.html?intro=0#sala=biblioteca');
  await page.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 180_000 });
  await page.evaluate(() => window.Malkevnia.preparada);
  await page.evaluate(sinPintar);
  await page.evaluate(() => {
    const inicio = document.querySelector<HTMLElement>('#start')!;
    new MutationObserver((_, yo) => {
      if (!inicio.hidden) return;
      yo.disconnect();
      void window.pulsarEsc();
    }).observe(inicio, { attributes: true });
  });
  await page.getByRole('button', { name: /^EMBARCAR/ }).click();
  await expect(page.locator('#pause')).toBeVisible();
});
