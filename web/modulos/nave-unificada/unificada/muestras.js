//# allFunctionsCalledOnLoad
// Muestras de los paneles de la nave, para ensayarlos (paneles.js) antes de que hagan falta. Llevan las clases de los de verdad, así que se
// pintan con sus estilos, y poco texto: a Chrome solo le importa qué clase de cosa hay que pintar. Lo que ya está en la página se copia. Si un
// panel estrena algo distinto (otra máscara, otro degradado) y vuelve a dar un tirón al abrirse, se añade aquí. Solo letras y signos que
// traigan las letras de la casa: por uno que falte, Windows deja la página parada hasta que lo encuentra.

const dibujo = '<svg class="lg-svg" viewBox="0 0 24 24"><path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8zM4 21c4-3 12-3 16 0"/></svg>';
const aviso = (clase, tras) => `<div class="lg-aviso ${clase}"><div class="lg-ico">${dibujo}</div><div class="lg-aviso-t"><div class="lg-eb">Rumbo</div><b>La Malkevnia</b><p>Rumbo fijado</p></div>${tras}<i class="lg-t"></i></div>`;
const CERRAR = '<button type="button" class="lg-x" tabindex="-1">×</button>';

/** Los avisos de la nave: los dos que entran juntos al poco de embarcar, otro yéndose y un mensaje. */
export const AVISOS = `<div class="mk-toast on"><b>La Malkevnia</b><span>Rumbo fijado</span></div>
<div class="lg-avisos">${aviso('is-logro', '<kbd class="lg-kbd">L</kbd>')}${aviso('is-paso', CERRAR)}${aviso('is-paso is-sale', CERRAR)}</div>`;

// Los fenómenos del universo y del vuelo llegan medio minuto después de abrirse el viaje, con sus avisos y su ficha en el panel del clima, y
// nada de eso existe hasta entonces. Van tal como salen y acaban en su sitio: un cristal a menos de 24 px del borde de la pantalla ya necesita otro programa, así
// que hacen falta el primer aviso, pegado arriba, y el segundo. Con una interferencia (`fx-interf`) tiemblan y cambian de tono: otros dos.
const ASTEROIDE = '<div class="fx-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3.500l6-.5 5 4 1.500 6-3 6.500-7 1.500-5.500-4L3 10z"/><circle cx="10" cy="10" r="1.600"/><circle cx="15" cy="14.500" r="1.100"/></svg></div>';
const barra = ancho => `<div class="fx-bar"><i style="width:${ancho}"></i></div>`, escrito = (clase, titulo, texto, resto = '') => `<div class="fx-txt"><div class="${clase}">${titulo}</div>${texto}${resto}</div>`;
const avisa = clase => `<div class="fx-aviso ${clase}">${ASTEROIDE}${escrito('fx-tit', 'Tormenta de asteroides', '<div class="fx-msg">Rumbo fijado</div>')}<div class="fx-cta">3 s</div></div>`;
export const fenomeno = (modo, tiembla = '') => `<div class="fx-hud ${tiembla}" data-modo="${modo}"><div class="fx-avisos">${avisa('fx-prec')}${avisa('fx-pel')}</div>
<div class="fx-panel"><div class="fx-ph"><span>Clima espacial</span><span class="fx-pc">1</span></div><div class="fx-items"><div class="fx-it">${ASTEROIDE}${escrito('fx-in', 'Tormenta de asteroides', '<div class="fx-is">Aproximación</div>', barra('63.300%'))}</div></div>
<div class="fx-meds">${['1.200%', '7%', '100%'].map(n => `<div class="fx-med"><div class="fx-ml"><span>Rumbo</span><b>${n}</b></div>${barra(n)}</div>`).join('')}</div></div></div>`;

const logro = (clase, dentro) => `<article class="lg-logro ${clase}" style="--lg-c:#7fd6ff"><div class="lg-ico">${dibujo}</div><div><h3>Toma de guardia</h3><p>Embarca en La Malkevnia.</p>${dentro}</div></article>`;
const VITRINA = `<div class="lg-tablero is-entra"><div class="lg-fondo"></div><div class="lg-holo"><div class="lg-scan"></div>
<header class="lg-cab"><div class="lg-anillo"><svg viewBox="0 0 84 84"><defs><linearGradient id="mk-muestra-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--lg-accent)"/><stop offset="1" style="stop-color:var(--lg-glow)"/></linearGradient></defs><circle class="lg-a-f" cx="42" cy="42" r="36"/><circle class="lg-a-v" cx="42" cy="42" r="36" stroke="url(#mk-muestra-g)" stroke-dasharray="226.2" stroke-dashoffset="150"/></svg><b>3 %</b></div>
<div><div class="lg-eb">Tablero de a bordo</div><h2>Logros y misiones</h2><div class="lg-meta"><span class="lg-chip">${dibujo}Capitán en prácticas</span><span>2 de 59 logros</span></div><div class="lg-sig"><i style="width:25%"></i></div><div class="lg-sig-t">Capitán de guardia</div></div><button type="button" class="lg-x">x</button></header>
<nav class="lg-tabs"><button type="button" aria-selected="false">Misiones</button><button type="button" aria-selected="true">Logros</button></nav>
<div class="lg-cuerpo"><div class="lg-filtros"><button type="button" class="lg-chip-f is-on" style="--lg-c:var(--lg-accent)"><i></i>Todos<span>2/59</span></button><button type="button" class="lg-chip-f" style="--lg-c:#ffc27a"><i></i>Bitácora<span>0/5</span></button></div><h3 class="lg-grupo" style="--lg-c:#7fd6ff">A bordo<span>1/11</span></h3>
<div class="lg-rejilla">${(logro('is-ok', '<p class="lg-frase">La guardia es tuya.</p><div class="lg-pie-l"><span>Conseguido</span><span class="lg-pts">5</span></div>') + logro('', `<span class="lg-premio">${dibujo}Aurora</span><div class="lg-pie-l"><span class="lg-barra"><i style="width:40%"></i></span><span>4 / 11</span><span class="lg-pts">25</span></div>`) + logro('is-oculto', '<div class="lg-pie-l"><span class="lg-pts">30</span></div>')).repeat(4)}</div></div>
<footer class="lg-pie"><span><kbd class="lg-kbd">L</kbd> para cerrar</span></footer></div><div class="lg-proy"></div></div>`;

const BITACORA = `<div class="bx bx-reader bx-on"><article class="bx-sheet"><div class="bx-progress" style="transform:scaleX(.4)"></div>
<header class="bx-head"><div><div class="bx-eb">Entrada 100</div><h2>Diario de a bordo</h2><div class="bx-meta"><time>25 dic 2026</time><span>3 min de lectura</span><span><span class="bx-tag">#nave</span></span></div></div><button type="button" class="bx-x">x</button></header>
<div class="bx-body"><div class="bx-prose"><details class="bx-toc" open><summary>Índice</summary><ol><li><a href="#">Uno</a></li></ol></details><p><a href="#">Un viaje</a>, <a href="#">un pasaje</a>, <em>cursiva</em>, <strong>negrita</strong> y <code>código</code>.</p><blockquote>Una cita.</blockquote><ul><li>Una cosa</li></ul><a class="bx-media" href="#"><b>Imagen</b> ábrela aparte</a></div></div>
<footer class="bx-foot"><button type="button" class="bx-nav"><span>Anterior</span><strong>Una entrada</strong></button><a class="bx-ext" href="#">Ver en la web</a><button type="button" class="bx-nav bx-r" disabled><span>Siguiente</span><strong>Otra</strong></button></footer></article></div>`;

/** Una copia de algo que ya está en la página. Los degradados cambian de nombre: Chrome no usa los que están dentro de algo escondido, y el de verdad aún lo está. */
const copia = (e, clase) => { if (!e) return ''; const c = e.cloneNode(true); c.hidden = false; c.style.display = ''; if (clase) c.className = clase; return c.outerHTML.replace(/(\bid="|url\((?:&quot;)?#)(mn-)/g, '$1mk-$2'); };

/** Lo que sale nada más embarcar: el letrero de la sala, el plano, la mira, la ayuda, el sonido, la misión en curso con su destello, el aviso de lo que se puede usar y los de la nave. */
export const alEmbarcar = () => ['room', 'mini', 'cross', 'help', 'sound', 'act', 'mk-pildoras'].map(id => copia(document.getElementById(id))).join('').replace('is-compacto', 'is-compacto is-flash') + '<div id="prompt" class="hud"><kbd>E</kbd>Usar</div>' + AVISOS;

/** Lo que se repinta a trozos cuando algo cambia: el letrero de la sala con la misión en curso, y el plano. */
export const aTrozos = () => ['room', 'mk-pildoras', 'mini'].map(id => copia(document.getElementById(id))).join('');

/** Lo que se abre a mano, de uno en uno: la vitrina de logros, una entrada de la bitácora y el plano grande. La sala de máquinas ya ensaya sus paneles. */
export const aMano = () => { const plano = copia(document.querySelector('#mini .mn'), 'mn mn--expanded mn--bare'); return [['vitrina', VITRINA], ['bitacora', BITACORA], plano && ['plano', `<div class="mn-overlay">${plano}</div>`]].filter(Boolean); };
