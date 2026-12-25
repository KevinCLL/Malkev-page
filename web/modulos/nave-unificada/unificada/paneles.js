// Paneles: que la primera ficha o el primer aviso de un viaje no paren la imagen.
//
// Además de los sombreadores de Three, Chrome compila programas suyos para pintar y fundir el HTML: uno para el cristal esmerilado, otro
// para una esquina redonda, otro para algo que aparece poco a poco. Lo hace la primera vez que le hacen falta y, mientras, no enseña
// fotogramas, aunque la página vaya libre. Lo que tapa una cortina opaca no lo dibuja, así que los compilaba todos al abrirla: 42 en el
// paseo espacial.
//
// Aquí se deja la cortina al 99,6 %, que se ve igual de negra, y se enseña un momento todo lo que trae el viaje, también lo que tiene
// escondido. Es solo con CSS: ningún panel cambia de estado, y si el viaje mueve uno mientras tanto, manda el viaje.

const HOJA = `
.mk-ensayo.mk-ensayo [hidden]{display:block!important}
.mk-ensayo [data-mk-ensayo]{opacity:.6!important;visibility:visible!important}
.mk-ensayo *{pointer-events:none!important}
.mk-quieto *{transition:none!important}
.mk-muestras{position:absolute;inset:0;overflow:hidden;pointer-events:none}`;

// Los avisos de la nave salen en cualquier viaje, casi siempre al llegar: la primera vez se ensaya uno entrando, otro yéndose y un mensaje.
const aviso = (clase, tras) => `<div class="lg-aviso ${clase}"><div class="lg-ico"><svg class="lg-svg" viewBox="0 0 24 24"><path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/></svg></div><div class="lg-aviso-t"><div class="lg-eb">Rumbo</div><b>La Malkevnia</b><p>Rumbo fijado</p></div>${tras}<i class="lg-t"></i></div>`;
const MUESTRAS = `<div class="mk-toast on"><b>La Malkevnia</b><span>Rumbo fijado</span></div>
<div class="lg-avisos">${aviso('is-logro', '<kbd class="lg-kbd">L</kbd>')}${aviso('is-paso is-sale', '<button type="button" class="lg-x" tabindex="-1">×</button>')}</div>`;

const CASI = .996;   // en pantalla no pasa de 1 sobre 255
const cuadro = () => new Promise(r => { const t = setTimeout(r, 250); requestAnimationFrame(() => { clearTimeout(t); r(); }); });
/** Cambia la opacidad de golpe, sin que la vea la transición del elemento. `si` gana también a los !important de la hoja (html.mk-negro). */
const poner = (e, v, si = '') => { const t = e.style.transition; e.style.transition = 'none'; e.style.setProperty('opacity', v, si); void getComputedStyle(e).opacity; e.style.transition = t; };
/** Lo que se funde, y lo que está escondido por estilo: se enseña a medias, que es como lo compone la tarjeta mientras aparece. */
const seFunde = c => +c.opacity < 1 || c.visibility !== 'visible' || c.animationName !== 'none' || (/opacity|all/.test(c.transitionProperty) && /[1-9]/.test(c.transitionDuration));

let hoja = null, avisos = false; const vistos = new Set();
const SOLOS = new Set(['atlas']);   // viajes que ya ensayan lo suyo antes de darse por abiertos: aquí, solo los avisos de la nave

/**
 * Ensaya los paneles de `caja` con la cortina echada, y acaba cuando ya han salido por pantalla. Una vez por viaje: lo compilado se queda.
 * `tope`, en ms, es lo más que se hace esperar: un viaje que aún está cargando no da fotogramas y no tiene que quedarse en negro por esto.
 * Si el capitán se va mientras tanto, lo deja todo como estaba y la cortina, como la haya puesto la vuelta.
 */
export async function ensayarPaneles(caja, viaje, { tope = 1200 } = {}) {
  const cortina = document.getElementById('fade'); if (!caja?.isConnected || !(cortina?.style.opacity > .9) || vistos.has(viaje)) return;
  vistos.add(viaje); if (!hoja) document.head.appendChild(hoja = Object.assign(document.createElement('style'), { textContent: HOJA }));
  const conAvisos = !avisos && !!document.querySelector('.lg-avisos'); avisos ||= conAvisos;   // si «Logros» aún no ha llegado, otra vez será
  const testigo = 'mk-ensayo-' + viaje, muestra = Object.assign(document.createElement('div'), { className: 'mk-muestras', inert: true, innerHTML: `<p elementtiming="${testigo}">La Malkevnia</p>` + (conAvisos ? MUESTRAS : '') });
  const tapan = [cortina, ...document.querySelectorAll('.mkc')], marcados = [], que = SOLOS.has(viaje) ? muestra : caja;   // .mkc: la pantalla de carga de un viaje que tarda

  // el testigo es un texto recién puesto: cuando el navegador dice que ha llegado a la pantalla, ya está compilado todo lo que se enseñó con él
  let salido = false; const mira = window.PerformanceObserver?.supportedEntryTypes?.includes('element') ? new PerformanceObserver(l => { salido ||= l.getEntries().some(e => e.identifier === testigo); }) : null;
  if (mira) mira.observe({ type: 'element', buffered: true }); else setTimeout(() => { salido = true; }, 300);

  muestra.setAttribute('aria-hidden', 'true'); caja.appendChild(muestra); caja.classList.add('mk-quieto'); que.classList.add('mk-ensayo');
  for (const e of que.querySelectorAll('*')) if (seFunde(getComputedStyle(e))) marcados.push(e);
  for (const e of marcados) e.setAttribute('data-mk-ensayo', '');
  for (const e of tapan) poner(e, CASI, 'important');
  try {
    for (let n = 0, fin = performance.now() + tope; caja.isConnected && performance.now() < fin && (n < 2 || !salido); n++) await cuadro();
    await cuadro();
  } finally {
    mira?.disconnect(); muestra.remove(); que.classList.remove('mk-ensayo'); for (const e of marcados) e.removeAttribute('data-mk-ensayo');
    void document.body.offsetWidth; caja.classList.remove('mk-quieto');      // ya está todo como estaba: al volver las transiciones no hay nada que fundir
    for (const e of tapan) if (+e.style.opacity === CASI) { if (e === cortina) poner(e, 1); else e.style.opacity = ''; }   // si la ha tocado otro, manda el otro
  }
}
