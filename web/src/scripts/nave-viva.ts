/**
 * La nave sigue viva mientras se pasea por la web.
 *
 * Cargarla cuesta de 10 a 17 segundos, así que se hace una vez por visita. La web cambia de página sin tirar el
 * documento (el ClientRouter del layout) y el iframe de la nave (#nave-viva) se queda en él: al salir a la portada o a
 * leer una entrada se duerme, y al volver a cualquier sala se despierta y va allí. Y empieza a cargarse, dormida, en
 * cuanto parece que se va a entrar en ella. A quien ya ha embarcado otras veces, nada más abrir la portada, y el clic
 * con el que elige la sala lo deja ya dentro.
 *
 * Con la nave a la vista, la dirección y el título siguen al visitante: si recarga o comparte la página, se abre en el
 * mismo sitio.
 */
import { navigate, swapFunctions } from 'astro:transitions/client';
import { salas } from '../lib/salas';

/** Lo que la nave deja hacer desde fuera (unificada/ir.js y unificada/siesta.js, en su build). */
interface Malkevnia {
  /** Va a un sitio esté donde esté el visitante: 'sala=juegos', 'modo=universo', 'museo=thalassa'… '' solo quita la pausa. */
  ir(enlace: string): Promise<void>;
  /** Dormida no pide fotogramas ni suena. */
  dormir(si: boolean): void;
  /** Está desde que la nave termina de montarse, también en las builds que no traen lo de arriba. */
  modos: unknown;
  /** Desde que avisa de `loaded`; se cumple cuando ya se puede embarcar. */
  preparada?: Promise<unknown>;
}
type Ventana = Window & typeof globalThis & { Malkevnia?: Partial<Malkevnia> };

const caja = () => document.getElementById('nave-viva');
const marco = () => caja()?.querySelector('iframe') ?? null;
const ventana = () => (marco()?.contentWindow ?? null) as Ventana | null;
const direccion = () => location.pathname + location.hash;
const TACTIL = matchMedia('(pointer: coarse)').matches;

// Sitio de la nave (como en `nave` de salas.ts: 'sala=juegos', 'modo=universo'…) → su página. Lo que no tiene ruta propia
// (el pasillo, un museo…) es /nave, que abre en el puente.
const general = salas.find((s) => s.nave === '')!;
const paginas = new Map(salas.filter((s) => s.nave).map((s) => [s.nave!, s]));
paginas.set('sala=puente', general);

/** Por dónde va la visita: se estrena con cada nave que se carga. */
const nuevaVisita = () => ({ aBordo: false, sala: 'puente', donde: '', nombre: '' });
let visita = nuevaVisita();
/** El sitio que pide esta página; indefinido si no es de la nave. */
let pedido: string | undefined;
/** La dirección con la que se ha entrado en esta página y la que tiene ahora. */
let entrada = '';
let ultima = '';

/* ---------- dormir, despertar y moverla ---------- */

/** La nave, si ya atiende. */
function obediente() {
  const nave = ventana()?.Malkevnia;
  return nave?.ir && nave.dormir ? (nave as Malkevnia) : null;
}

let nacida = 0;
/** Recién puesta en la página, la nave tarda en atender. Si en un minuto no ha llegado a montarse, algo ha fallado. */
const naciendo = () => !!caja() && !ventana()?.Malkevnia?.modos && performance.now() - nacida < 60_000;

/** Lo último que se le ha pedido mientras tanto. */
let encargo: string | undefined;
let vigia = 0;
/** Una nave recién puesta en la página: en cuanto atienda, se le dice lo que se le haya pedido hasta entonces. */
function esperarla() {
  nacida = performance.now();
  encargo = undefined;
  visita = nuevaVisita();
  clearInterval(vigia);
  vigia = window.setInterval(() => {
    if (naciendo()) return;
    clearInterval(vigia);
    const viva = caja();
    const nave = obediente();
    if (!viva) return;
    if (viva.hasAttribute('data-dormida')) {
      if (nave) dormir(nave, true);
      else viva.remove(); // una build que no sabe dormir
    } else if (encargo !== undefined) {
      if (nave) mandar(encargo);
      else location.reload();
    }
  }, 100);
}

let caduca = 0;
/** Una nave olvidada ocupa memoria: pasado este rato dormida se suelta, y la próxima vez se carga de nuevo. */
const AGUANTE = TACTIL ? 3 * 60_000 : 20 * 60_000;

function dormir(nave: Malkevnia, si: boolean) {
  nave.dormir(si);
  clearTimeout(caduca);
  if (!si) return;
  marco()!.blur(); // si se ha ido con una tecla pulsada, la nave la suelta
  if (document.fullscreenElement) document.exitFullscreen();
  caduca = window.setTimeout(() => {
    caja()?.remove();
    adelantada = false; // y se vuelve a adelantar, si vuelve a acercarse
  }, AGUANTE);
}

let yendo: Promise<void> | undefined;
/** Por el camino la nave pasa por otros sitios (sale del atlas a la sala de antes…): la dirección espera a que llegue. */
async function ir(nave: Malkevnia, enlace: string) {
  const viaje = (yendo = nave.ir(enlace));
  await viaje.catch(() => {});
  if (yendo !== viaje) return; // entre tanto se le ha pedido otro sitio
  yendo = undefined;
  if (enlace === 'plano' && visita.aBordo) seguir(enlace); // se abre encima de donde se esté, y la nave no avisa
  else mostrar();
  embarcar();
}

/** Cuándo se ha elegido esta página en otra de la web. Cero si se ha llegado por la dirección o con «atrás». */
let elegida = 0;
document.addEventListener('astro:before-preparation', (e) => {
  elegida = e.navigationType === 'traverse' ? 0 : performance.now();
});
/** El navegador se acuerda de un clic cinco segundos. Medio se queda para que la nave encienda el sonido y pida el ratón. */
const RECUERDO = 4500;
/**
 * A quien ya conoce la nave no se le pide que pulse EMBARCAR: vale el clic con el que ha elegido la sala. Sin él, el navegador no dejaría
 * capturar el ratón: si la nave no está lista a tiempo, se queda el botón.
 */
async function embarcar() {
  const dentro = ventana();
  if (!elegida || visita.aBordo || pases() === null || !dentro?.Malkevnia?.preparada) return;
  await dentro.Malkevnia.preparada;
  const aTiempo = elegida && performance.now() - elegida < RECUERDO && dentro.navigator.userActivation?.isActive;
  const boton = dentro.document.getElementById('go');
  if (!aTiempo || pedido === undefined || !boton || boton.closest('[hidden]')) return;
  boton.click();
}

/** Al sitio que pide la página, o apuntado para cuando pueda atender. */
function mandar(enlace: string) {
  const nave = obediente();
  encargo = nave ? undefined : enlace;
  if (nave) ir(nave, enlace);
}

/* ---------- cambiar de página sin tirarla ---------- */

/** Lo que pide una dirección de la web a la nave: su fragmento o, si no trae, el sitio de esa página. */
const destino = (url: URL, sitio = '') => (url.hash.length > 1 ? url.hash.slice(1) : sitio);

document.addEventListener('astro:before-swap', (e) => {
  const viva = caja();
  const nueva = e.newDocument.getElementById('nave-viva');
  const modulo = e.newDocument.querySelector<HTMLIFrameElement>('iframe.modulo');
  if (modulo && e.to.hash.length > 1) modulo.src = modulo.src.split('#')[0] + e.to.hash; // antes de que empiece a cargar
  if (!viva && !nueva) return; // dos páginas sin nave: el cambio de siempre
  // En un móvil no caben dos mundos en 3D: si se va a /planetas o a /museos, la nave se suelta.
  const sobra = TACTIL && e.newDocument.querySelector('iframe.suelto');
  const nave = sobra ? null : obediente();
  const seQueda = !!nave || (!sobra && naciendo());
  e.swap = () => {
    pedido = undefined; // la dirección todavía es la de antes: no se toca hasta llegar()
    swapFunctions.deselectScripts(e.newDocument);
    swapFunctions.swapRootAttributes(e.newDocument);
    swapFunctions.swapHeadElements(e.newDocument);
    const devolverFoco = swapFunctions.saveFocus();
    // Solo cambia #pagina: si la nave se moviera de sitio en el documento, el iframe volvería a cargar.
    swapFunctions.swapBodyElement(e.newDocument.getElementById('pagina')!, document.getElementById('pagina')!);
    document.querySelectorAll('.astro-route-announcer').forEach((n) => n.remove());
    devolverFoco();
    if (viva && seQueda) {
      viva.toggleAttribute('data-dormida', !nueva);
      if (nave) dormir(nave, !nueva);
      if (!nueva) return;
      const sitio = (viva.dataset.nave = nueva.dataset.nave!);
      marco()!.title = nueva.querySelector('iframe')!.title;
      // Donde se la dejó no hay que moverla; el plano se abre siempre, que se puede haber cerrado sin cambiar de sala.
      const quieta = sitio !== 'plano' && e.to.pathname + e.to.hash === visita.donde;
      mandar(quieta ? '' : destino(e.to, sitio));
      return;
    }
    viva?.remove();
    clearTimeout(caduca);
    yendo = undefined;
    if (!nueva) return;
    document.body.prepend(nueva);
    esperarla();
  };
});

const suyas = new Set(salas.filter((s) => s.nave !== undefined).map((s) => s.ruta));
/**
 * Al salir a una página sin nave se duerme ya, sin esperar al cambio: antes de hacerlo, el navegador trae la página nueva y le saca una foto a la de
 * ahora, y todo eso aguarda a los fotogramas de la nave. Sin tarjeta gráfica, «atrás» tardaba más de cinco segundos.
 */
document.addEventListener('astro:before-preparation', (e) => {
  const nave = obediente();
  if (!nave || suyas.has(e.to.pathname)) return;
  nave.dormir(true);
  // Si se arrepiente por el camino, o el enlace era de un PDF y no de una página de la web, la nave sigue a la vista.
  const despertar = () => { if (nave === obediente() && !caja()!.hasAttribute('data-dormida')) nave.dormir(false); };
  e.signal.addEventListener('abort', despertar);
  const traer = e.loader;
  e.loader = async () => { await traer(); if (e.defaultPrevented) despertar(); };
});

function llegar() {
  const viva = caja();
  pedido = viva?.hasAttribute('data-dormida') ? undefined : viva?.dataset.nave;
  entrada = ultima = location.href;
  if (!yendo) mostrar();
}
llegar();
if (caja()) esperarla();
document.addEventListener('astro:after-swap', () => {
  llegar();
  if (pedido !== undefined) marco()!.focus();
});

// Enlace profundo estando ya en una página de la nave: /nave#museo=thalassa.
addEventListener('hashchange', () => {
  if (pedido === undefined) return;
  if (!obediente() && !naciendo()) return location.reload();
  entrada = ultima = location.href;
  mandar(destino(new URL(location.href), pedido));
});

/* ---------- cargarla antes de que la pidan ---------- */

let adelantada = false;

/** La nave empieza a cargarse dormida, detrás de la página que se está viendo. En las de un módulo suelto no: ya hay un mundo en marcha. */
async function adelantar() {
  if (adelantada || caja() || document.querySelector('iframe.suelto')) return;
  adelantada = true;
  const pagina = await fetch(general.ruta).then((r) => r.text()).catch(() => '');
  const nueva = new DOMParser().parseFromString(pagina, 'text/html').getElementById('nave-viva');
  if (!nueva || caja()) return;
  nueva.toggleAttribute('data-dormida', true);
  nueva.querySelector('script')?.remove(); // pone el fragmento de la dirección, que aquí es el de otra página
  nueva.querySelector('iframe')!.autofocus = false;
  document.body.prepend(nueva);
  esperarla();
}

const PASES = 'malkevnia.pases';
/**
 * En cuántas portadas más se le adelanta la nave a este visitante: en tres, desde la última vez que embarcó. Quien solo viene a leer deja de
 * cargarla. `null` si no ha embarcado nunca.
 */
function pases(n?: number) {
  try {
    if (n !== undefined) localStorage.setItem(PASES, String(n));
    // Quien embarcó antes de que se contaran, o ha traído su diario de otro navegador, tiene el logro de haber embarcado.
    const quedan = localStorage.getItem(PASES) ?? (localStorage.getItem('malkevnia.logros.v1')?.includes('"toma-de-guardia"') ? 3 : null);
    return quedan === null ? null : Number(quedan);
  } catch {
    return null; // sin almacenamiento es siempre la primera vez
  }
}

// Mientras carga comparte hilo con la página que se está viendo y la para a ratos. Desde la segunda visita no se nota (60 ms como mucho en el
// PC de Malkev), porque el navegador guarda compilado casi todo; en la primera sí, y se espera a ver que va a entrar: el ratón se posa en un
// enlace a la nave, o lo pulsa.
// Con el dedo no hay aviso. Y en un equipo justo o si se ahorran datos, al entrar.
const equipo = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
if (!TACTIL && !equipo.connection?.saveData && equipo.hardwareConcurrency >= 4 && (equipo.deviceMemory ?? 8) >= 4) {
  let posado: Element | null = null, espera = 0;
  const haciaLaNave = (e: PointerEvent) => {
    const a = (e.target as Element).closest('a');
    return a && e.pointerType === 'mouse' && suyas.has(a.getAttribute('href')?.split('#')[0] ?? '') ? a : null;
  };
  addEventListener('pointerover', (e) => {
    const a = haciaLaNave(e);
    if (a === posado) return;
    posado = a;
    clearTimeout(espera);
    if (a) espera = window.setTimeout(adelantar, 150);
  }, { passive: true });
  addEventListener('pointerdown', (e) => { if (haciaLaNave(e)) adelantar(); }, { passive: true });

  document.addEventListener('astro:page-load', function enLaPortada() {
    const quedan = pases();
    if (location.pathname !== '/' || !quedan || adelantada || caja()) return;
    if (document.hidden) return document.addEventListener('visibilitychange', enLaPortada, { once: true });
    pases(quedan - 1);
    setTimeout(adelantar, 200); // con la portada ya pintada. `requestIdleCallback` no llega: siempre hay algo moviéndose
  });
}

/* ---------- la dirección y el título siguen al visitante ---------- */

/** Solo con la nave a la vista y ya a bordo: dormida, no toca la página que se está leyendo. */
function mostrar() {
  // Si la dirección ha cambiado sola, se ha pulsado «atrás» y la página nueva está de camino: ya no es la de la nave.
  if (pedido === undefined || !visita.donde || location.href !== ultima) return;
  if (visita.donde !== direccion()) history.replaceState(history.state, '', visita.donde); // con su estado: lo usa el ClientRouter
  ultima = location.href;
  document.title = `${visita.nombre} · La Malkevnia`;
}

function seguir(sitio: string, enlace = paginas.has(sitio) ? '' : `#${sitio}`) {
  const { ruta, nombre } = paginas.get(sitio) ?? general;
  // Si ha llegado a lo que pedía la dirección, se queda como está.
  visita.donde = sitio === pedido && location.href === entrada ? direccion() : ruta + enlace;
  visita.nombre = nombre;
  if (!yendo) mostrar();
}

const oidas = new WeakSet<Document>();
/** «Volver a malkevnia.com» y los demás enlaces de la nave que cambian la página entera tampoco la tiran. */
function escucharEnlaces(d: Document) {
  if (oidas.has(d)) return;
  oidas.add(d);
  d.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[target="_top"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (new URL(a.href).origin !== location.origin) return;
    e.preventDefault();
    navigate(a.href);
  });
}

addEventListener('message', ({ origin, source, data }) => {
  if (origin !== location.origin || !source || source !== ventana() || data?.fuente !== 'malkevnia') return;
  escucharEnlaces(ventana()!.document);
  const { evento, detalle } = data;
  if (evento === 'loaded') embarcar();
  if (evento === 'room') visita.sala = detalle.id; // a la última que ha pisado se vuelve de cada viaje
  if (evento === 'start') {
    visita.aBordo = true; // antes de embarcar la nave ya está en marcha, con el visitante en el puente
    pases(3);
    caja()!.querySelector<HTMLElement>('.volver')!.hidden = true; // a bordo, la vuelta a la web está en la pausa
  }
  if (!visita.aBordo) return;
  if (evento === 'room' || (evento === 'mode' && detalle.mode === 'nave')) return seguir(`sala=${visita.sala}`);
  if (evento !== 'mode' || !detalle.enlace) return; // sin enlace no es un sitio: es la cinemática
  const { mode, id, enlace } = detalle; // el enlace vuelve a ese mismo mundo
  if (enlace.startsWith('#museo=')) seguir(enlace.slice(1));
  else seguir(`modo=${mode}`, id ? enlace : undefined);
});
