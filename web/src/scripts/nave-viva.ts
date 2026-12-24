/**
 * La nave sigue viva mientras se pasea por la web.
 *
 * Cargarla cuesta de 10 a 17 segundos, así que se hace una vez por visita. La web cambia de página sin tirar el
 * documento (el ClientRouter del layout) y el iframe de la nave (#nave-viva) se queda en él: al salir a la portada o a
 * leer una entrada se duerme, y al volver a cualquier sala se despierta y va allí.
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

/** La nave que se puede quedar: la que ha cargado lo bastante para obedecer. */
function obediente() {
  const nave = ventana()?.Malkevnia;
  return nave?.ir && nave.dormir ? (nave as Malkevnia) : null;
}

let caduca = 0;
/** Una nave olvidada ocupa memoria: pasado este rato dormida se suelta, y la próxima vez se carga de nuevo. */
const AGUANTE = TACTIL ? 3 * 60_000 : 20 * 60_000;

function dormir(nave: Malkevnia, si: boolean) {
  nave.dormir(si);
  caja()!.toggleAttribute('data-dormida', si);
  clearTimeout(caduca);
  if (!si) return;
  marco()!.blur(); // si se ha ido con una tecla pulsada, la nave la suelta
  if (document.fullscreenElement) document.exitFullscreen();
  caduca = window.setTimeout(() => caja()?.remove(), AGUANTE);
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
  const nave = TACTIL && e.newDocument.querySelector('iframe.suelto') ? null : obediente();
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
    if (viva && nave) {
      dormir(nave, !nueva);
      if (!nueva) return;
      const sitio = (viva.dataset.nave = nueva.dataset.nave!);
      marco()!.title = nueva.querySelector('iframe')!.title;
      // Donde se la dejó no hay que moverla; el plano se abre siempre, que se puede haber cerrado sin cambiar de sala.
      const quieta = sitio !== 'plano' && e.to.pathname + e.to.hash === visita.donde;
      ir(nave, quieta ? '' : destino(e.to, sitio));
      return;
    }
    viva?.remove();
    clearTimeout(caduca);
    yendo = undefined;
    visita = nuevaVisita();
    if (nueva) document.body.prepend(nueva);
  };
});

function llegar() {
  const viva = caja();
  pedido = viva?.hasAttribute('data-dormida') ? undefined : viva?.dataset.nave;
  entrada = ultima = location.href;
  if (!yendo) mostrar();
}
llegar();
document.addEventListener('astro:after-swap', () => {
  llegar();
  if (pedido !== undefined) marco()!.focus();
});

// Enlace profundo estando ya en una página de la nave: /nave#museo=thalassa.
addEventListener('hashchange', () => {
  if (pedido === undefined) return;
  const nave = obediente();
  if (!nave) return location.reload();
  entrada = ultima = location.href;
  ir(nave, destino(new URL(location.href), pedido));
});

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
  if (evento === 'room') visita.sala = detalle.id; // a la última que ha pisado se vuelve de cada viaje
  if (evento === 'start') {
    visita.aBordo = true; // antes de embarcar la nave ya está en marcha, con el visitante en el puente
    caja()!.querySelector<HTMLElement>('.volver')!.hidden = true; // a bordo, la vuelta a la web está en la pausa
  }
  if (!visita.aBordo) return;
  if (evento === 'room' || (evento === 'mode' && detalle.mode === 'nave')) return seguir(`sala=${visita.sala}`);
  if (evento !== 'mode' || !detalle.enlace) return; // sin enlace no es un sitio: es la cinemática
  const { mode, id, enlace } = detalle; // el enlace vuelve a ese mismo mundo
  if (enlace.startsWith('#museo=')) seguir(enlace.slice(1));
  else seguir(`modo=${mode}`, id ? enlace : undefined);
});
