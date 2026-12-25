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

const HOJA = `
.mk-ensayo.mk-ensayo [hidden]{display:block!important}
.mk-ensayo [data-mk-ensayo]{opacity:.6!important;visibility:visible!important}
.mk-ensayo [data-mk-ensayo=cristal]{translate:.4px .4px!important}
.mk-ensayo.mk-puesto [data-mk-ensayo=cristal]{opacity:1!important;translate:none!important}
.mk-puesto .mk-muestras .fx-panel,.mk-puesto .mk-muestras .fx-aviso{transform:none!important}
.mk-ensayo *{pointer-events:none!important}
.mk-quieto *{transition:none!important}
.mk-muestras{position:absolute;inset:0;overflow:hidden;pointer-events:none}`;

// Los avisos de la nave salen en cualquier viaje, casi siempre al llegar: la primera vez se ensaya uno entrando, otro yéndose y un mensaje.
const aviso = (clase, tras) => `<div class="lg-aviso ${clase}"><div class="lg-ico"><svg class="lg-svg" viewBox="0 0 24 24"><path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/></svg></div><div class="lg-aviso-t"><div class="lg-eb">Rumbo</div><b>La Malkevnia</b><p>Rumbo fijado</p></div>${tras}<i class="lg-t"></i></div>`;
const MUESTRAS = `<div class="mk-toast on"><b>La Malkevnia</b><span>Rumbo fijado</span></div>
<div class="lg-avisos">${aviso('is-logro', '<kbd class="lg-kbd">L</kbd>')}${aviso('is-paso is-sale', '<button type="button" class="lg-x" tabindex="-1">×</button>')}</div>`;

// Los fenómenos del universo y del vuelo llegan medio minuto después, con sus avisos y su ficha en el panel del clima, y nada de eso existe
// hasta entonces. Van tal como salen y acaban en su sitio: un cristal a menos de 24 px del borde de la pantalla ya necesita otro programa, así
// que hacen falta el primer aviso, pegado arriba, y el segundo. Con una interferencia (`fx-interf`) tiemblan y cambian de tono: otros dos.
const ASTEROIDE = '<div class="fx-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3.500l6-.5 5 4 1.500 6-3 6.500-7 1.500-5.500-4L3 10z"/><circle cx="10" cy="10" r="1.600"/><circle cx="15" cy="14.500" r="1.100"/></svg></div>';
const barra = ancho => `<div class="fx-bar"><i style="width:${ancho}"></i></div>`, escrito = (clase, titulo, texto, resto = '') => `<div class="fx-txt"><div class="${clase}">${titulo}</div>${texto}${resto}</div>`;
const avisa = clase => `<div class="fx-aviso ${clase}">${ASTEROIDE}${escrito('fx-tit', 'Tormenta de asteroides', '<div class="fx-msg">Rumbo fijado</div>')}<div class="fx-cta">3 s</div></div>`;
const fenomeno = (modo, tiembla = '') => `<div class="fx-hud ${tiembla}" data-modo="${modo}"><div class="fx-avisos">${avisa('fx-prec')}${avisa('fx-pel')}</div>
<div class="fx-panel"><div class="fx-ph"><span>Clima espacial</span><span class="fx-pc">1</span></div><div class="fx-items"><div class="fx-it">${ASTEROIDE}${escrito('fx-in', 'Tormenta de asteroides', '<div class="fx-is">Aproximación</div>', barra('63.300%'))}</div></div>
<div class="fx-meds">${['1.200%', '7%', '100%'].map(n => `<div class="fx-med"><div class="fx-ml"><span>Rumbo</span><b>${n}</b></div>${barra(n)}</div>`).join('')}</div></div></div>`;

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
  const testigo = 'mk-ensayo-' + viaje, clima = caja.querySelector('.fx-hud[data-modo]'), muestra = Object.assign(document.createElement('div'), { className: 'mk-muestras', inert: true, innerHTML: (conAvisos ? MUESTRAS : '') + (clima ? fenomeno(clima.dataset.modo) + fenomeno(clima.dataset.modo, 'fx-interf') : '') });
  const tapan = [cortina, ...document.querySelectorAll('.mkc')], marcados = [], que = SOLOS.has(viaje) ? muestra : caja;   // .mkc: la pantalla de carga de un viaje que tarda

  // el testigo es un texto recién puesto, uno por paso: cuando el navegador dice que ha llegado a la pantalla, ya está compilado todo lo que se enseñó con él
  let salidos = 0; const mira = window.PerformanceObserver?.supportedEntryTypes?.includes('element') ? new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.identifier.startsWith(testigo + '-')) salidos = Math.max(salidos, +e.identifier.slice(testigo.length + 1)); }) : null;
  if (mira) mira.observe({ type: 'element', buffered: true });
  const atestiguar = paso => { muestra.insertAdjacentHTML('beforeend', `<p elementtiming="${testigo}-${paso}">La Malkevnia</p>`); if (!mira) setTimeout(() => { salidos = paso; }, 150); };

  muestra.setAttribute('aria-hidden', 'true'); caja.appendChild(muestra); caja.classList.add('mk-quieto'); que.classList.add('mk-ensayo');
  for (const e of que.querySelectorAll('*')) if (seFunde(getComputedStyle(e))) marcados.push(e);
  for (const e of marcados) e.setAttribute('data-mk-ensayo', getComputedStyle(e).backdropFilter === 'none' ? '' : 'cristal');
  for (const e of tapan) poner(e, CASI, 'important');
  try {
    const fin = performance.now() + tope;
    for (const paso of [1, 2]) {   // a medio fundir, y ya quieto
      que.classList.toggle('mk-puesto', paso === 2); atestiguar(paso);
      for (let n = 0; caja.isConnected && performance.now() < fin && (n < 2 || salidos < paso); n++) await cuadro();
    }
    await cuadro();
  } finally {
    mira?.disconnect(); muestra.remove(); que.classList.remove('mk-ensayo', 'mk-puesto'); for (const e of marcados) e.removeAttribute('data-mk-ensayo');
    void document.body.offsetWidth; caja.classList.remove('mk-quieto');      // ya está todo como estaba: al volver las transiciones no hay nada que fundir
    for (const e of tapan) if (+e.style.opacity === CASI) { if (e === cortina) poner(e, 1); else e.style.opacity = ''; }   // si la ha tocado otro, manda el otro
  }
}
