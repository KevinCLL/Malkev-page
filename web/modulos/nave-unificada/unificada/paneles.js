//# allFunctionsCalledOnLoad
// Paneles: que la primera ficha o el primer aviso de un viaje no paren la imagen.
//
// Además de los sombreadores de Three, Chrome compila programas suyos para pintar y fundir el HTML: uno para el cristal esmerilado, otro
// para una esquina redonda, otro para algo que aparece poco a poco. Lo hace la primera vez que le hacen falta y, mientras, no enseña
// fotogramas, aunque la página vaya libre. Lo que tapa una cortina opaca no lo dibuja, así que los compilaba todos al abrirla: 42 en el
// paseo espacial.
//
// Aquí se deja la cortina al 99,6 %, que se ve igual de negra, y se enseña un momento todo lo que trae el viaje, también lo que tiene
// escondido. Es solo con CSS: ningún panel cambia de estado, y si el viaje mueve uno mientras tanto, manda el viaje.
//
// Son dos pasos, porque Chrome no usa el mismo programa para un cristal a medio fundir que para el mismo cristal ya quieto: primero todo a
// medias y luego los cristales del todo. Sin el segundo, el parón llegaba justo al acabar de aparecer el panel. Lo que no es cristal se queda a
// medias: un panel opaco a pantalla completa taparía a los demás, y lo que está tapado no se dibuja.
//
// Los paneles de a bordo no tienen cortina: se ensayan con muestras (muestras.js), al final de la carga y con la pantalla de inicio delante.

import { AVISOS, fenomeno, alEmbarcar, aMano, aTrozos } from './muestras.js';

// lo que pintarán las pantallas de las recreativas, que se repintan sin parar y las lleva la tarjeta: también tienen su ensayo
const deRecreativas = que => import('../modulos/recreativas/ensayo.js').then(m => m[que], () => null), recreativas = deRecreativas('ensayar');
// Para pintar solo un trozo de algo que ya estaba pintado, Chrome usa programas aparte. Le pasa al plano al cambiar de sala, a la misión en curso cuando
// avanza, y a una recreativa en plena partida si un panel se repinta a la vez: su pantalla le sale en dos mitades. Van los últimos y no los espera nadie.
const mitades = deRecreativas('ensayarMitades');

const HOJA = `
.mk-ensayo.mk-ensayo [hidden]{display:block!important}
.mk-ensayo [data-mk-ensayo]{opacity:.6!important;visibility:visible!important}
.mk-ensayo [data-mk-ensayo=cristal]{translate:.4px .4px!important}
.mk-ensayo.mk-puesto [data-mk-ensayo=cristal]{opacity:1!important;translate:none!important}
.mk-puesto .mk-muestras .fx-panel,.mk-puesto .mk-muestras .fx-aviso{transform:none!important}
.mk-ensayo *{pointer-events:none!important}
.mk-quieto *{transition:none!important}
.mk-muestras{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.mk-abordo .mn-room rect{transition:none!important}
.mk-otro .lg-rastreo *{color:#fff!important}
.mk-abordo{position:fixed;inset:0;z-index:2147483000;overflow:hidden;opacity:.004;pointer-events:none}`;

const CASI = .996;   // en pantalla no pasa de 1 sobre 255
const cuadro = () => new Promise(r => { const t = setTimeout(r, 250); requestAnimationFrame(() => { clearTimeout(t); r(); }); });
/** Cambia la opacidad de golpe, sin que la vea la transición del elemento. `si` gana también a los !important de la hoja (html.mk-negro). */
const poner = (e, v, si = '') => { const t = e.style.transition; e.style.transition = 'none'; e.style.setProperty('opacity', v, si); void getComputedStyle(e).opacity; e.style.transition = t; };
/** Lo que se funde, y lo que está escondido por estilo: se enseña a medias, que es como lo compone la tarjeta mientras aparece. */
const seFunde = c => +c.opacity < 1 || c.visibility !== 'visible' || c.animationName !== 'none' || (/opacity|all/.test(c.transitionProperty) && /[1-9]/.test(c.transitionDuration));

// Chrome guarda sus programas en el disco: basta con ensayar cada cosa en la primera visita, y en las demás no se hace esperar a nadie. Se repite
// si cambia la nave o Chrome, y a la semana por si los ha tirado. HUELLA la pone construir.py, y cambia con cualquier cambio del código.
const CLAVE = 'malkevnia.paneles', HUELLA = '8ce7ab9d5766', SEMANA = 7 * 864e5, version = () => `${HUELLA || window.Malkevnia?.unificada} ${navigator.userAgent}`, vistos = new Set();
const memoria = () => { try { const o = JSON.parse(localStorage.getItem(CLAVE)); return o?.version === version() ? o : {}; } catch { return {}; } };
const sabido = que => vistos.has(que) || Date.now() - memoria()[que] < SEMANA;
const recordar = que => { vistos.add(que); try { localStorage.setItem(CLAVE, JSON.stringify({ ...memoria(), version: version(), [que]: Date.now() })); } catch { /* sin memoria: se ensaya siempre */ } };

let hoja = null, cajas = 0;
// Viajes a los que les sobra: sus paneles ya no piden programas, o los ensayan por su cuenta (el atlas). De ellos, aquí solo los avisos de la nave, si al embarcar no dio tiempo.
// Se comprueba con herramientas/costes-de-css/sobra-el-ensayo.cjs. Un panel con cristal esmerilado sí lo necesita: sin ensayo, sus programas saldrían a la vista.
const SOLOS = new Set(['atlas', 'paseo', 'vuelo', 'orbitas', 'museo', 'universo', 'superficie', 'sistema']);

/**
 * Una caja con muestras, que ni se toca ni se lee, y sus testigos: textos recién puestos, uno por paso, que avisan cuando han llegado a la
 * pantalla. Para entonces ya está compilado todo lo que se enseñó con ellos. Contar fotogramas no vale: una tarjeta con cola va varios por detrás.
 */
function conTestigos(clase, html) {
  if (!hoja) document.head.appendChild(hoja = Object.assign(document.createElement('style'), { textContent: HOJA }));
  const yo = `mk-ensayo-${++cajas}-`, caja = Object.assign(document.createElement('div'), { className: clase, inert: true, innerHTML: html }); caja.setAttribute('aria-hidden', 'true');
  let puestos = 0, salidos = 0; const mira = window.PerformanceObserver?.supportedEntryTypes?.includes('element') ? new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.identifier.startsWith(yo)) salidos = Math.max(salidos, +e.identifier.slice(yo.length)); }) : null;
  mira?.observe({ type: 'element', buffered: true });
  return {
    caja, quitar() { mira?.disconnect(); caja.remove(); },
    /** Pone otro testigo y dice si ha salido. Deja de esperarlo a la hora `fin`, o cuando `sigue` dice que no. */
    async paso(fin, sigue) {
      const este = ++puestos; caja.insertAdjacentHTML('beforeend', `<p elementtiming="${yo}${este}">La Malkevnia</p>`); if (!mira) setTimeout(() => { salidos = este; }, 150);
      for (let n = 0; sigue() && performance.now() < fin && (n < 2 || salidos < este); n++) await cuadro();
      return salidos >= este;
    },
  };
}

/**
 * Ensaya los paneles de `caja` con la cortina echada, y acaba cuando ya han salido por pantalla. Una vez por viaje: lo compilado se queda, y
 * de una visita a otra también.
 * `tope`, en ms, es lo más que se hace esperar: un viaje que aún está cargando no da fotogramas y no tiene que quedarse en negro por esto.
 * Si el capitán se va mientras tanto, lo deja todo como estaba y la cortina, como la haya puesto la vuelta.
 */
export async function ensayarPaneles(caja, viaje, { tope = 1200 } = {}) {
  const cortina = document.getElementById('fade'); if (!caja?.isConnected || !(cortina?.style.opacity > .9) || sabido(viaje)) return; vistos.add(viaje);
  const conAvisos = !sabido('abordo') && !sabido('avisos') && !!document.querySelector('.lg-avisos');   // si «Logros» aún no ha llegado, otra vez será
  if (SOLOS.has(viaje) && !conAvisos) return;
  const clima = caja.querySelector('.fx-hud[data-modo]')?.dataset.modo, m = conTestigos('mk-muestras', (conAvisos ? AVISOS : '') + (clima ? fenomeno(clima) + fenomeno(clima, 'fx-interf') : ''));
  const tapan = [cortina, ...document.querySelectorAll('.mkc')], marcados = [], que = SOLOS.has(viaje) ? m.caja : caja;   // .mkc: la pantalla de carga de un viaje que tarda

  caja.appendChild(m.caja); caja.classList.add('mk-quieto'); que.classList.add('mk-ensayo');
  for (const e of que.querySelectorAll('*')) { const c = getComputedStyle(e); if (seFunde(c)) marcados.push([e, c.backdropFilter === 'none' ? '' : 'cristal']); }
  for (const [e, clase] of marcados) e.setAttribute('data-mk-ensayo', clase);
  for (const e of tapan) poner(e, CASI, 'important');
  try {
    const fin = performance.now() + tope, sigue = () => caja.isConnected;
    for (const puesto of [false, true]) { que.classList.toggle('mk-puesto', puesto); await m.paso(fin, sigue); }   // a medio fundir, y ya quieto
    await cuadro(); if (sigue()) { recordar(viaje); if (conAvisos) recordar('avisos'); }
  } finally {
    m.quitar(); que.classList.remove('mk-ensayo', 'mk-puesto'); for (const [e] of marcados) e.removeAttribute('data-mk-ensayo');
    void document.body.offsetWidth; caja.classList.remove('mk-quieto');      // ya está todo como estaba: al volver las transiciones no hay nada que fundir
    for (const e of tapan) if (+e.style.opacity === CASI) { if (e === cortina) poner(e, 1); else e.style.opacity = ''; }   // si la ha tocado otro, manda el otro
  }
}

/**
 * Lo mismo cuando no hay cortina: unas muestras encima de todo, tan transparentes que no se ven. También en dos pasos: sus animaciones a la mitad, tan
 * despacio que ahí siguen cuando la tarjeta las dibuja, y luego acabadas. Al terminar la caja ya no está y la página ha salido del fotograma. Si
 * no, en un equipo sin tarjeta el primer dibujo de la nave, que es muy largo, compartiría el procesador con esas animaciones.
 */
async function alUno(html, tope, sigue, lienzos = [], trozos = false) {
  const m = conTestigos('mk-abordo', html); document.body.appendChild(m.caja);
  for (const c of lienzos) { c.style.cssText = 'position:absolute;left:0;top:0;width:2px;height:2px'; m.caja.appendChild(c); }
  const fin = performance.now() + tope, mueve = m.caja.getAnimations({ subtree: true }).map(a => [a, a.effect.getComputedTiming()]).filter(([, t]) => t.endTime < Infinity);
  try {
    for (const [a, t] of mueve) { a.currentTime = t.delay + t.activeDuration / 2; a.playbackRate = .01; }
    const medias = await m.paso(fin, sigue); for (const [a] of mueve) a.finish();
    for (let n = trozos ? 4 : 0; n--;) {   // varias veces: Chrome no pinta a trozos hasta la segunda
      m.caja.classList.toggle('mk-otro'); for (const s of m.caja.querySelectorAll('.mn-room')) s.classList.toggle('mn-room--here'); await m.paso(fin, sigue);
    }
    return await m.paso(fin, sigue) && medias;
  } finally { m.quitar(); await cuadro(); await new Promise(r => setTimeout(r)); }
}

/**
 * Lo que sale nada más embarcar. La carga lo espera, `tope` ms como mucho y solo la primera vez.
 * Quien ya ha pulsado EMBARCAR no va a estar en la pantalla de inicio, que es donde se ensaya lo que se abre a mano. Para él va detrás, todo de una vez
 * y con otro tope igual, pero solo si lo primero ha salido a tiempo: a una tarjeta que no llega a eso no se le pide más, ni se hace esperar a nadie.
 * Y si va a salir la cinemática, la carga no espera a nada de esto: lo que falte al embarcar se ensaya en su primer segundo, que es negro, o detrás de su
 * propia pantalla de carga si aún no está lista.
 */
export async function ensayarAbordo({ sigue = () => true, tope = 600 } = {}) {
  if (document.hidden || !sigue() || sabido('abordo')) return;
  const todo = async (sigue, prisa) => {
    const aTiempo = sabido('abordo') || await alUno(alEmbarcar(), tope, sigue, (await recreativas)?.()); recordar('abordo');
    const faltan = aTiempo && prisa ? aMano().filter(([que]) => !sabido(que)) : [];
    if (faltan.length && await alUno(faltan.map(([, html]) => html).join(''), tope, sigue)) for (const [que] of faltan) recordar(que);
  };
  const cine = await Promise.race([window.MALKEVNIA_APERTURA, null]);   // si aún no ha llegado, no se espera
  if (!cine?.saldra?.()) return todo(sigue, !!document.querySelector('#go[aria-busy]'));
  addEventListener('malkevnia:start', async () => { for (let n = 0; n < 3; n++) await cuadro(); await todo(() => true, true).catch(e => console.warn('paneles', e)); }, { once: true });
}

/** Lo que se abre a mano, de uno en uno, en los ratos libres de la pantalla de inicio y sin que lo espere nadie. Se deja al pulsar EMBARCAR. */
export async function ensayarAMano({ sigue = () => true } = {}) {
  let pulsa = false; const alPulsar = e => { pulsa ||= !!e.target.closest?.('#go'); }, aqui = () => sigue() && !pulsa;
  const alVolver = () => new Promise(r => (document.hidden ? document.addEventListener('visibilitychange', r, { once: true }) : r()));   // en otra pestaña no se pinta nada
  const rato = () => new Promise(r => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 5000 }) : setTimeout(r, 200)));
  addEventListener('pointerdown', alPulsar, true);
  for (const [que, html] of [['abordo', alEmbarcar()], ...aMano(), ['trozos', aTrozos()]]) {   // el primero, si la carga no lo ha esperado
    if (sabido(que)) continue;
    await alVolver(); await rato(); if (!aqui()) break;
    const lienzos = await { abordo: recreativas, trozos: mitades }[que];
    if (await alUno(html, 10000, aqui, lienzos?.(), que === 'trozos')) recordar(que);
  }
  removeEventListener('pointerdown', alPulsar, true);
}
