// HUD común de la capa unificada: avisos breves, píldoras de estado (el menú de pausa está en pausa.js)
// y barra de progreso de la pantalla de carga. Todo con los tokens de la nave (--panel, --line…).

const CSS = `
#mk-toasts{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(140px + env(safe-area-inset-bottom,0px));z-index:45;display:grid;gap:8px;justify-items:center;pointer-events:none;width:min(520px,calc(100vw - 32px))}
.mk-toast{display:flex;align-items:center;gap:10px;padding:10px 16px;background:var(--panel-hud,rgba(18,12,36,.8));border:1px solid var(--accent,#b59bff);border-radius:999px;font:600 13px var(--f-mono,monospace);letter-spacing:.04em;color:var(--text,#e9e2ff);box-shadow:0 0 24px rgba(181,155,255,.25);opacity:0;transform:translateY(8px);transition:opacity .35s,transform .35s;max-width:100%}
.mk-toast.on{opacity:1;transform:none}
.mk-toast b{font-family:var(--f-display,sans-serif);letter-spacing:.06em;color:var(--glow,#7fd6ff)}
#mk-pildoras{position:fixed;left:max(16px,env(safe-area-inset-left,0px));top:calc(96px + env(safe-area-inset-top,0px));z-index:6;display:flex;flex-direction:column;align-items:flex-start;gap:6px;pointer-events:none}
#mk-pildoras>*{pointer-events:auto}
#mk-barra{position:fixed;z-index:6;top:calc(14px + env(safe-area-inset-top,0px));right:max(16px,env(safe-area-inset-right,0px));display:flex;gap:8px;pointer-events:none}
#mk-barra[hidden]{display:none}
#mk-barra button{pointer-events:auto;width:46px;height:46px;display:grid;place-items:center;padding:0;border-radius:14px;border:1px solid var(--line,#46386f);background:var(--panel-hud,rgba(18,12,36,.8));color:var(--text,#e9e2ff);-webkit-tap-highlight-color:transparent}
#mk-barra button:active{border-color:var(--accent,#b59bff);color:var(--glow,#7fd6ff)}
#mk-barra button:focus-visible{outline:2px solid var(--glow,#7fd6ff);outline-offset:2px}
#mk-barra svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
@media (prefers-reduced-motion:reduce){.mk-toast{transition:none}}
@media (max-width:640px) and (min-height:481px){#mk-pildoras{top:calc(84px + env(safe-area-inset-top,0px))}#mk-toasts{bottom:calc(170px + env(safe-area-inset-bottom,0px))}}
`;

const FICHAS = '.cmr-ficha,.lib3d-ficha,.kx-card';   // las de coger algo: un recorte del corcho, un libro, una caja

export function crearHud() {
  const st = document.createElement('style'); st.dataset.mk = 'hud'; st.textContent = CSS; document.head.appendChild(st);
  const toasts = document.createElement('div'); toasts.id = 'mk-toasts'; toasts.setAttribute('aria-live', 'polite'); document.body.appendChild(toasts);
  const pildoras = document.createElement('div'); pildoras.id = 'mk-pildoras'; document.body.appendChild(pildoras);

  // los avisos del visor abierto (la ayuda del atlas) salen en el mismo sitio: los de la nave se ponen encima. Y al llegar a un mundo
  // del universo está su ficha, con el botón de bajar: se ponen a su derecha si caben, y si no, encima
  function colocar() {
    toasts.style.bottom = toasts.style.left = toasts.style.width = '';
    let yo = toasts.getBoundingClientRect(); if (!yo.height) return;
    const f = document.querySelector('.uv-card'), r = f?.getBoundingClientRect(), mios = [...toasts.children].map(e => e.getBoundingClientRect()), izq = Math.min(...mios.map(m => m.left)), ancho = Math.max(...mios.map(m => m.width));
    if (r?.height && r.right > izq - 8 && r.top < yo.bottom + 8 && r.bottom > yo.top - 8 && getComputedStyle(f).visibility !== 'hidden') {
      if (r.right + 10 + ancho <= innerWidth - 16) toasts.style.left = Math.round(r.right + 10 + ancho / 2) + 'px'; else toasts.style.bottom = Math.round(innerHeight - r.top + 10) + 'px';
    }
    // con una ficha al lado que lo taparía (el móvil tumbado), en el hueco que deja a su izquierda
    const lado = [...document.querySelectorAll(FICHAS)].filter(e => e.checkVisibility?.({ checkVisibilityCSS: true }) !== false).map(e => e.getBoundingClientRect()).find(c => c.height && c.left > innerWidth * .4 && c.left < Math.max(...mios.map(m => m.right)) + 8 && c.top < yo.bottom && c.bottom > yo.top);
    if (lado) { toasts.style.left = Math.round(lado.left / 2) + 'px'; toasts.style.width = Math.round(lado.left - 32) + 'px'; yo = toasts.getBoundingClientRect(); }
    // y por encima del aviso de la E y de los de levantarse de un asiento, que en el móvil están más arriba
    const otros = [...document.querySelectorAll('.mx-aviso:not([hidden]),#prompt:not([hidden]),body>.hud:not([id])')].map(e => e.getBoundingClientRect()).filter(r => r.height).sort((a, b) => b.bottom - a.bottom);
    for (const r of otros) if (r.top < yo.bottom + 8 && r.bottom > yo.top - 8) { toasts.style.bottom = Math.round(innerHeight - r.top + 10) + 'px'; yo = toasts.getBoundingClientRect(); }
  }
  const pausa = document.getElementById('pause'); if (pausa) new MutationObserver(() => { if (!pausa.hidden) toasts.replaceChildren(); }).observe(pausa, { attributes: true, attributeFilter: ['hidden'] });   // el que hubiera tapaba el menú
  const aviso = document.getElementById('prompt'); if (aviso) new MutationObserver(() => { if (toasts.children.length) colocar(); }).observe(aviso, { attributes: true, attributeFilter: ['hidden'] });
  // y si lo que llega después es la ayuda del atlas o una ficha, también
  for (const n of ['animationstart', 'transitionrun']) document.addEventListener(n, e => { if (toasts.firstChild && ((e.animationName === 'mx-aparece' && e.target.matches('.mx-aviso')) || e.target.matches?.(FICHAS))) { colocar(); setTimeout(colocar, 350); } });
  function toast(texto, { icono = '', titulo = '', ms = 3200 } = {}) {
    const el = document.createElement('div'); el.className = 'mk-toast';
    if (icono) { const i = document.createElement('span'); i.textContent = icono; el.appendChild(i); }
    if (titulo) { const b = document.createElement('b'); b.textContent = titulo; el.appendChild(b); }
    const s = document.createElement('span'); s.textContent = texto; el.appendChild(s);
    toasts.appendChild(el);
    while (toasts.children.length > (innerHeight > 480 ? 3 : 1)) toasts.firstChild.remove();   // con el móvil tumbado, de uno en uno: apilados llegaban a las píldoras
    colocar(); setTimeout(colocar, 350);
    requestAnimationFrame(() => el.classList.add('on'));
    setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 400); }, ms);
    return el;
  }
  function pildora(id, nodo) {
    pildoras.querySelector(`[data-mk="${CSS.escape ? CSS.escape(id) : id}"]`)?.remove();
    nodo.dataset.mk = id; pildoras.appendChild(nodo);
    return () => nodo.remove();
  }
  // los indicadores no tienen sentido fuera de la nave ni con la pantalla de inicio delante
  const visible = v => { pildoras.style.display = v ? '' : 'none'; };
  return { toast, pildora, visible, el: { toasts, pildoras } };
}

/**
 * «Volver a la nave» en los dos modos que abre la propia nave. El universo solo tenía una flecha entre los mandos y el vuelo
 * libre, la opción de su pausa, que se abre con Esc: en un móvil no había forma de salir. La píldora pulsa el botón del módulo.
 */
export function vigilarVolver(bus) {
  const RAICES = { universo: ['.uv-root', '[data-k="exit"]'], vuelo: ['.vl-root', '[data-a="exit"]'] };
  let obs = null;
  const poner = modo => {
    const [raiz, salida] = RAICES[modo], r = document.querySelector('#uniWrap ' + raiz), b = r?.querySelector(salida); if (!b) return false;
    if (r.querySelector('.mk-volver')) return true;
    const p = document.createElement('button'); p.type = 'button'; p.className = 'mk-salir mk-volver'; p.textContent = '⟵ Volver a la nave'; p.title = 'Volver a la nave (Esc)';
    // el vuelo escucha el ratón y el dedo en toda la pantalla para dirigir la nave
    for (const e of ['pointerdown', 'mousedown', 'touchstart']) p.addEventListener(e, x => x.stopPropagation(), { passive: true });
    p.addEventListener('click', e => { e.stopPropagation(); b.click(); });
    r.appendChild(p); r.classList.add('mk-con-volver'); return true;
  };
  bus.on('mode', d => {
    obs?.disconnect(); obs = null; const m = d?.mode; if (!RAICES[m] || poner(m)) return;
    obs = new MutationObserver(() => { if (poner(m)) { obs?.disconnect(); obs = null; } }); obs.observe(document.body, { childList: true, subtree: true });
  });
}

/** Los avisos de logros salen arriba, en el centro. Con la ventana estrecha (una tableta, el artefacto junto al chat) ahí llegan el
 *  nombre de la sala, el plano o el título de un modo: se ponen en el primer hueco libre, de arriba abajo, cerca del centro. */
export function vigilarLogros(bus) {
  const M = 10, VIAJE = '#uniWrap,.mk-modo,#surf', bajo = () => (innerHeight > 480 ? 1 : 1.7);   // con el móvil tumbado se busca también más abajo, sin pisar los avisos breves: arriba no queda sitio
  // lo que va pegado a la escena (rótulos de planetas y averías, mirilla, marco del casco) no estorba
  const SUELTO = '.lg-avisos,.vl-marks,.vl-br,.vl-arrow,.vl-cross,.vl-stick,.vl-stickline,.pe-marks,.pe-ret,.pe-frame,.mkor .ns,.mkv-carto .labels,.mx-marcas';
  const ENTERAS = '.uv-card,' + FICHAS;   // las fichas cuentan enteras, con su margen
  // un panel ancho y bajo, con su filete (borde u outline), cuenta entero: dentro de él no hay hueco que valga
  const panel = (e, r) => { if (r.height > innerHeight * .3 || r.height < 24) return false; const s = getComputedStyle(e); return (parseFloat(s.borderTopWidth) > 0 && parseFloat(s.borderBottomWidth) > 0) || (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0); };
  // las cajas que hay por arriba; los marcos que ocupan media pantalla no cuentan, pero lo que llevan dentro sí
  const rotulos = (nodo, l = [], hondo = 0) => {
    const tapado = nodo === document.body && document.querySelector(VIAJE);   // con un viaje abierto, los letreros de la nave siguen ahí, pero debajo
    for (const e of nodo.children) {
      if (/^(SCRIPT|STYLE|CANVAS|IMG|VIDEO)$/.test(e.tagName) || e.matches(SUELTO) || (e.id === 'mk-toasts' && innerHeight > 480) || (tapado && e.matches('.hud'))) continue;
      if (!e.getClientRects().length) { if (hondo < 7 && getComputedStyle(e).display === 'contents') rotulos(e, l, hondo + 1); continue; }   // «contents» no tiene caja, pero lo que lleva dentro sí
      let r = e.getBoundingClientRect();
      if (!e.matches(ENTERAS) && ((r.width > innerWidth * .6 && !panel(e, r)) || r.height > innerHeight * .6) || !r.width || !r.height) {
        if (hondo < 7) rotulos(e, l, hondo + 1);
        if (![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue;   // letra en una caja a lo ancho (el nombre de un mundo, en el móvil): cuenta lo que ocupa la letra
        const g = document.createRange(); g.selectNodeContents(e); r = g.getBoundingClientRect();
      }
      if (r.top < innerHeight * .5 * bajo() && r.width > 8 && r.height > 8 && r.bottom > 0 && e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false) l.push(r);
    }
    return l;
  };
  let cont = null;
  const tapa = (yo, l, y = yo.top) => l.some(r => r.left < yo.right && r.right > yo.left && r.top < y + yo.height && r.bottom > y);
  const colocar = () => {
    if (!cont) return; cont.style.left = cont.style.top = cont.style.width = '';
    const yo = cont.getBoundingClientRect(), W = innerWidth, medio = W / 2; if (!yo.height) return;
    const l = rotulos(document.body), alturas = [yo.top, ...l.map(r => r.bottom + M).filter(y => y > yo.top && y < innerHeight * .45 * bajo()).sort((a, b) => a - b)];
    if (W <= 640 && innerHeight > 480 && !document.querySelector(VIAJE)) {      // en vertical, andando por la nave, ya tiene su lado: solo baja si ahí hay algo
      const y = alturas.find(y => !tapa(yo, l, y));
      if (y > yo.top) cont.style.top = Math.round(y) + 'px'; return;
    }
    // si a lo ancho no cabe en ningún lado, algo más estrecho; y si tampoco, más pegado a lo que haya
    for (const aire of [M, 4]) for (const ancho of [yo.width, 330, ...(innerHeight > 480 ? [] : [270])].filter((a, i) => !i || a < yo.width)) for (const y of alturas) {
      let x = 16, c = null;
      for (const r of [...l.filter(r => r.top < y + yo.height + aire && r.bottom > y - aire).sort((a, b) => a.left - b.left), { left: W - 16 + aire, right: W }]) {
        const fin = r.left - aire; if (fin - x >= ancho) { const p = Math.min(Math.max(medio, x + ancho / 2), fin - ancho / 2); if (c === null || Math.abs(p - medio) < Math.abs(c - medio)) c = p; }
        x = Math.max(x, r.right + aire);
      }
      if (c === null) continue;
      if (y !== yo.top) cont.style.top = Math.round(y) + 'px'; if (c !== medio) cont.style.left = Math.round(c) + 'px'; if (ancho !== yo.width) cont.style.width = ancho + 'px';
      return;
    }
    // sin hueco libre, en el centro y a la altura en que menos tapa
    const cubre = y => l.reduce((n, r) => n + Math.max(0, Math.min(r.right, yo.right) - Math.max(r.left, yo.left)) * Math.max(0, Math.min(r.bottom, y + yo.height) - Math.max(r.top, y)), 0), y = alturas.reduce((a, b) => (cubre(b) < cubre(a) ? b : a));
    if (y !== yo.top) cont.style.top = Math.round(y) + 'px';
  };
  const otraVez = () => { if (document.querySelector('.mk-ensayo')) return void setTimeout(otraVez, 120); if (cont?.children.length) colocar(); };   // mientras los paneles se ensayan (paneles.js) están todos a la vista
  const pisa = () => cont?.children.length && tapa(cont.getBoundingClientRect(), rotulos(document.body));
  // al abrirse un viaje, sus paneles aún están apareciendo, y en un equipo lento tardan más: se mira cuatro veces, y en las dos últimas solo se mueve si pisa algo
  const variasVeces = () => { otraVez(); setTimeout(otraVez, 350); for (const ms of [900, 1800]) setTimeout(() => { if (!document.querySelector('.mk-ensayo') && pisa()) colocar(); }, ms); };
  const mirar = () => { const c = document.querySelector('.lg-avisos'); if (!c) return false; cont = c; new MutationObserver(l => { if (l.some(m => m.addedNodes.length)) variasVeces(); }).observe(c, { childList: true }); colocar(); return true; };
  if (!mirar()) { const o = new MutationObserver(() => { if (mirar()) o.disconnect(); }); o.observe(document.body, { childList: true }); }
  for (const e of ['modeready', 'phenomenon']) bus.on(e, variasVeces); addEventListener('resize', otraVez);
  bus.on('planet', () => setTimeout(otraVez, 350));   // al llegar a un mundo del universo aparece su ficha
  // a bordo, algo que aparece donde ya había un aviso (la pista de la terminal del camarote, con su botón de salir): el aviso se aparta. Si no lo tapa, se
  // queda quieto. En los viajes no se mira: allí hay rótulos que van con la escena. En el atlas sí, porque al ir de un mundo a otro esconde su título.
  // Se mira dos veces: si a la primera aún no ha salido ningún fotograma, lo que aparece sigue transparente del todo y no se cuenta
  let ya = 0; const siTapa = otra => { ya = otra ? setTimeout(siTapa, 300) : 0; if ((!document.querySelector(VIAJE) || document.querySelector('.mx-visor')) && pisa()) colocar(); };
  document.addEventListener('transitionrun', e => { if (!ya && e.propertyName === 'opacity' && cont?.children.length && !cont.contains(e.target)) ya = setTimeout(siTapa, 60, true); });
  // al abrir un panel el foco entra en él: durante el segundo que tarda en aparecer, los avisos se apartan de su título
  let vez = 0; const apartar = (yo, quedan) => requestAnimationFrame(() => { if (yo !== vez) return; otraVez(); if (quedan) setTimeout(apartar, 300, yo, quedan - 1); });
  document.addEventListener('focusin', e => { if (e.target.closest?.('[role=dialog],dialog,#panel,#pause')) apartar(++vez, 3); });
}

/**
 * Con un pulgar en la palanca, ningún navegador da `click` al toque del otro, y casi todo lo que se pulsa andando (el plano, la pausa,
 * el reloj, los logros, el sonido) solo escucha eso: no hacía nada hasta soltar la palanca. Aquí se le da, también en los viajes y con las
 * reglas de uno de verdad, para que nada se pulse dos veces:
 *   - lleva `detail` a 1, como cualquier toque. Los botones que ya responden al apoyar el dedo (los de controles-moviles, los de las
 *     recreativas) solo hacen caso al clic del teclado, que lleva 0;
 *   - si alguien ha anulado el toque no hay clic, y si otro se ha adelantado a darlo (la historia, con los suyos), tampoco;
 *   - dos dedos que se posan a la vez son un pellizco: hace falta que el primero lleve ya un momento. En un lienzo, nunca.
 */
export function otroPulgar() {
  const MANDOS = 'button,a[href],summary,label,input,[role=button],[role=tab],[role=switch]', SUYOS = 'canvas,select,textarea,input:not([type=checkbox],[type=radio],[type=button])';   // SUYOS: los que se entienden solos con los dedos
  const apoyados = new Map(), vivos = new Set(); let ult = null, mio = false;
  const mando = n => {
    if (n.closest(SUYOS)) return null; const b = n.closest(MANDOS); if (b) return b; if (getComputedStyle(n).cursor !== 'pointer') return null;
    while (n.parentElement && getComputedStyle(n.parentElement).cursor === 'pointer') n = n.parentElement; return n;
  };
  addEventListener('touchstart', e => {
    // los que siguen puestos de antes. El que se posa ahora puede llevar el número de uno que ya se levantó
    const nuevos = [...e.changedTouches].map(t => t.identifier), siguen = [...e.touches].map(t => t.identifier).filter(id => !nuevos.includes(id));
    for (const id of apoyados.keys()) if (!siguen.includes(id)) apoyados.delete(id);
    const andando = [...apoyados.values()].some(t => e.timeStamp - t > 150);
    for (const { identifier: id, target: el, clientX: x, clientY: y } of e.changedTouches) {
      apoyados.set(id, e.timeStamp); const b = andando && el instanceof Element ? mando(el) : null; if (!b) continue;
      const q = { b, hecho: false }; vivos.add(q);
      // se escucha en el propio elemento: si lo quitan de la página con el dedo encima, el final del toque ya no pasa por `window`
      const fin = f => {
        const u = [...f.changedTouches].find(u => u.identifier === id); if (!u) return; for (const n of ['touchend', 'touchcancel']) el.removeEventListener(n, fin, true);
        const vale = f.type === 'touchend' && f.timeStamp - e.timeStamp < 900 && Math.hypot(u.clientX - x, u.clientY - y) < 24, { clientX, clientY } = u;
        setTimeout(() => {
          vivos.delete(q); if (!vale || q.hecho || e.defaultPrevented || f.defaultPrevented || !b.isConnected || b.disabled) return;
          mio = true; try { (el.isConnected ? el : b).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX, clientY })); } finally { mio = false; }
          ult = { x: clientX, y: clientY, t: performance.now() };
        });
      };
      for (const n of ['touchend', 'touchcancel']) el.addEventListener(n, fin, { capture: true, passive: true });
    }
  }, { capture: true, passive: true });
  addEventListener('click', e => {
    if (mio) return; for (const q of vivos) if (q.b.contains(e.target)) q.hecho = true;
    // por si algún navegador sí lo diera, con retraso. Por el sitio y no por el botón: si al pulsarlo ha salido algo encima, caería ahí
    if (e.isTrusted && e.detail && ult && performance.now() - ult.t < 400 && Math.hypot(e.clientX - ult.x, e.clientY - ult.y) < 24) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
}

/** Botones de arriba a la derecha en pantallas táctiles: sin teclado no hay M ni Esc para el plano y la pausa. */
export function crearBarraTactil({ plano, menu }) {
  const nav = document.createElement('div'); nav.id = 'mk-barra'; nav.hidden = true;
  const boton = (k, rotulo, dibujo, fn) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-label', rotulo); b.title = rotulo;
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${dibujo}</svg>`;
    b.addEventListener('click', e => { e.stopPropagation(); fn(); });
    nav.appendChild(b); return b;
  };
  // plano: casco de la nave con sus compartimentos; menú: tres mandos deslizantes
  const bp = boton('plano', 'Plano de la nave', '<path d="M3 6.5h12.5L21.5 12l-6 5.500H3z"/><path d="M8 6.500v4M13 6.500v4M8 17.500v-4M13 17.500v-4M3 12h11.500"/>', plano);
  boton('menu', 'Pausa y ajustes', '<path d="M4 7h9M18 7h2M4 12h2M11 12h9M4 17h7M16 17h4"/><circle cx="15.500" cy="7" r="2"/><circle cx="8.500" cy="12" r="2"/><circle cx="13.500" cy="17" r="2"/>', menu);
  document.body.appendChild(nav);
  return { el: nav, mostrar: v => { nav.hidden = !v; }, conPlano: v => { bp.hidden = !v; bp.style.display = v ? '' : 'none'; } };
}

/**
 * Lista de salas debajo del plano ampliado. En una pantalla estrecha el casco entero mide 11 cm y sus rótulos no se
 * leen ni se aciertan con el dedo; la hoja de estilo (.mk-salas) solo la enseña ahí.
 */
export function crearListaSalas({ mapa, salas, actual }) {
  const nav = document.createElement('nav'); nav.className = 'mk-salas'; nav.setAttribute('aria-label', 'Ir a una sala');
  const botones = salas.map(r => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.sala = r.id; b.textContent = r.name;
    b.addEventListener('click', e => { e.stopPropagation(); mapa.teleportTo(r.id); });
    nav.appendChild(b); return b;
  });
  return mapa.onToggle(abierto => {
    if (!abierto) return;
    const marco = document.querySelector('.mn-overlay .mn-frame'); if (marco && !marco.contains(nav)) marco.appendChild(nav);
    const id = actual();
    for (const b of botones) { const aqui = b.dataset.sala === id; b.toggleAttribute('aria-current', aqui); b.title = aqui ? 'Estás aquí' : ''; }
  });
}

/**
 * Barra y lista de sistemas en la pantalla de inicio. Lee el contador de la nave y suma las extensiones; el último tramo de la barra es la
 * preparación de las salas. `alAvanzar(0..1)` recibe el total. La página ya trae las dos (`poner_portada`, en construir.py) y su estilo está en
 * estilo.css: creadas aquí, al segundo de abrirse la página la portada entera y el botón EMBARCAR se movían de sitio.
 */
export function crearCarga({ alAvanzar = () => {} } = {}) {
  const estado = document.getElementById('loadStatus');
  const barra = document.getElementById('mk-carga') || Object.assign(document.createElement('div'), { id: 'mk-carga', innerHTML: '<i></i>' });
  const lista = document.getElementById('mk-carga-lista') || Object.assign(document.createElement('ul'), { id: 'mk-carga-lista', ariaLabel: 'Sistemas de a bordo' });
  if (!barra.isConnected) estado?.after(barra, lista);
  const nave = { hechos: 0, total: 12 };
  const extra = new Map();   // id → { nombre, estado }
  let listas = 0;            // 0..1: salas preparadas, el último tramo de la barra
  let esperan = 0, montado = false, lleno = 0;   // cuántas extensiones habrá, si ya están todas, y lo que enseña la barra
  // Al final (desde .85) la nave dibuja cada sala una vez y mide la tarjeta: ahí la barra va a pasos y el brillo se para al acabar su pasada, para no estorbar.
  // Moviéndose a la vez, sin tarjeta gráfica se embarcaba un segundo más tarde.
  const DIBUJA = .85; barra.addEventListener('animationiteration', () => { if (listas >= DIBUJA) barra.classList.add('lista'); });
  const pintar = () => {
    // Cada parte ocupa en la barra lo que suele ocupar en el reloj: la nave, un 15 %; montar las salas, un 55 %; prepararlas, un 30 %. Nunca retrocede.
    const ex = [...extra.values()], montadas = montado ? 1 : ex.filter(e => e.estado !== 'cargando').length / Math.max(1, esperan, ex.length);
    const f = lleno = Math.max(lleno, Math.min(1, .15 * Math.min(1, nave.hechos / nave.total) + .55 * montadas + .3 * listas));
    // El relleno y el brillo se mueven con `transform`: los lleva el compositor y siguen aunque la página, o los hilos que la pintan, estén ocupados.
    // El ancho no se ve (la hoja lo pisa): es de donde lee el avance la cinemática (modulos/intro/apertura.js).
    const r = barra.firstChild.style; r.width = Math.round(100 * f) + '%'; r.transform = `scaleX(${Math.max(.02, f).toFixed(4)})`; alAvanzar(f);
  };
  if (estado) {
    const leer = () => {
      const m = estado.textContent.match(/(\d+)\s+de\s+(\d+)/);
      if (m) { nave.hechos = +m[1]; nave.total = +m[2]; }
      else if (/todos los sistemas|salvo/i.test(estado.textContent)) nave.hechos = nave.total;
      pintar();
    };
    new MutationObserver(leer).observe(estado, { childList: true, characterData: true, subtree: true });
    leer();
  }
  return {
    /** Cuántas extensiones se van a montar. La nave ya ha dicho que todo está en línea, y aún faltan ellas. */
    faltan(n) { esperan = n; if (estado && n && nave.hechos >= nave.total) estado.textContent = 'Abriendo las salas…'; pintar(); },
    paso(id, nombre) {
      extra.set(id, { nombre, estado: 'cargando' });
      if (!lista.querySelector(`li[data-id="${id}"]`)) { const li = document.createElement('li'); li.dataset.id = id; li.textContent = nombre; lista.appendChild(li); }
      pintar();
    },
    estado(id, e) {
      const x = extra.get(id); if (!x) return; x.estado = e;
      const li = lista.querySelector(`li[data-id="${id}"]`); if (li) li.className = e === 'listo' ? 'ok' : e === 'error' ? 'err' : '';
      pintar();
    },
    texto(t) { if (estado) estado.textContent = t; },
    preparacion(f) { listas = f; barra.classList.toggle('pasos', f >= DIBUJA); if (f < DIBUJA) barra.classList.remove('lista'); pintar(); },
    terminar() { nave.hechos = nave.total; montado = true; for (const li of [...lista.children]) if (!extra.has(li.dataset.id)) li.remove(); pintar(); },   // los que no se han montado (`activa`) no se quedan a medias
  };
}
