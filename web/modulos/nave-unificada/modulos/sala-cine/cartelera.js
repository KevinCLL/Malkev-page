/**
 * Cartelera de la sala de proyección: todas las películas, con sus pósters, para elegir cuál poner.
 *
 *   const cartelera = crearCartelera({ films, alElegir, alProyectar, alCerrar, cartel });
 *   cartelera.abrir(indice);      // con esa película marcada y a la vista
 *   cartelera.marcar(indice);     // si cambia desde fuera
 *   cartelera.cerrar();
 *   cartelera.preparar();         // hace las fichas en ratos libres, para que la primera vez se abra en el acto
 *
 * No sabe nada de la nave ni de Three: es un panel de HTML que avisa de lo que se elige. `indice` es siempre la posición en `films`.
 * A la derecha en una ventana apaisada; desde abajo en una vertical. Los pósters salen de las mismas láminas que usa la sala
 * (filmoteca/posters-NNN.webp), de fondo en cada ficha, y solo se piden los que están a la vista.
 *
 * Teclado: escribir busca; las flechas van de una ficha a otra y la enseñan; Intro la proyecta; Esc cierra.
 */

const LAMINAS = new URL('./filmoteca/', import.meta.url).href;
const HUECO = 12, PIE = 52;   // separación entre fichas y alto de su título, en píxeles (los mismos que en el CSS)
const RECORTE = 1.015;        // cada póster se agranda un poco: en los bordes no asoma el de al lado de la lámina

const CSS = `
.mc{--mc-fondo:#130d26;--mc-alto:#1c1338;--mc-linea:#40346b;--mc-toque:36px;position:fixed;z-index:var(--z-ficha,45);top:0;right:0;bottom:0;width:clamp(min(380px,50vw),34vw,600px);box-sizing:border-box;display:flex;flex-direction:column;padding-right:env(safe-area-inset-right,0px);background:var(--mc-fondo);color:var(--text,#e9e2ff);outline:1px solid var(--mc-linea);font:400 14px/1.4 var(--f-body,"Exo 2",system-ui,sans-serif);text-align:left;color-scheme:dark;transform:translateX(102%);transition:transform .3s cubic-bezier(.2,.8,.2,1);will-change:transform}
.mc.on{transform:none}
.mc[hidden]{display:none}
.mc *{box-sizing:border-box}
.mc button{font:inherit;color:inherit;border:0;margin:0;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.mc :is(button:not(.mc-peli),input,select):focus-visible{outline:2px solid var(--glow,#7fd6ff);outline-offset:2px}
.mc-cab{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px 12px;padding:calc(14px + env(safe-area-inset-top,0px)) 16px 12px 18px}
.mc-cab h2{margin:0;font:700 20px/1.2 var(--f-display,"Orbitron",system-ui,sans-serif);letter-spacing:.04em}
.mc-cab p{margin:3px 0 0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:500 12px/1.3 var(--f-mono,"JetBrains Mono",ui-monospace,monospace);color:var(--muted,#a99cd6)}
.mc .mc-x{width:38px;height:38px;padding:0 0 2px;display:grid;place-items:center;border-radius:12px;background:var(--mc-alto);font:400 22px/1 var(--f-body,"Exo 2",system-ui,sans-serif)}
.mc-busca{width:100%;min-height:40px;text-overflow:ellipsis;padding:8px 44px 8px 13px;border:0;border-radius:11px;background:#080513;color:inherit;font:400 15px/1.3 var(--f-body,"Exo 2",system-ui,sans-serif);outline:1px solid var(--mc-linea);outline-offset:-1px;-webkit-appearance:none;appearance:none}
.mc-busca::placeholder{color:var(--muted,#a99cd6);opacity:1}
.mc-busca::-webkit-search-cancel-button{display:none;-webkit-appearance:none}
.mc-campo{grid-column:1/-1;position:relative;display:grid}
.mc .mc-borra{position:absolute;right:0;top:0;bottom:0;width:44px;padding:0 0 2px;border-radius:11px;background:none;color:var(--muted,#a99cd6);font:400 20px/1 var(--f-body,"Exo 2",system-ui,sans-serif)}
.mc-borra[hidden]{display:none}
.mc-lista{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 18px 22px;scrollbar-width:thin;scrollbar-color:#54468a transparent;outline:none}
.mc-orden{position:sticky;top:0;z-index:2;display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin:0 -18px;padding:2px 18px 10px;background:var(--mc-fondo)}
.mc-modos{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:3px;padding:3px;border-radius:12px;background:#080513}
.mc-modos button{min-height:var(--mc-toque);padding:0 8px;border-radius:9px;background:none;font:600 13px/1.2 var(--f-body,"Exo 2",system-ui,sans-serif);color:var(--muted,#a99cd6)}
.mc-modos button[aria-pressed=true]{background:#35286a;color:var(--text,#e9e2ff)}
.mc-orden[hidden]{display:none}
.mc-fila{display:contents}
.mc-orden select{display:none}
.mc-saltos{display:flex;flex-wrap:wrap;gap:4px}
.mc-saltos button{flex:none;min-width:30px;min-height:28px;padding:0 7px;border-radius:8px;background:var(--mc-alto);font:600 12px/1 var(--f-mono,"JetBrains Mono",ui-monospace,monospace);color:var(--muted,#a99cd6)}
.mc-saltos button[aria-current=true]{background:#35286a;color:var(--glow,#7fd6ff)}
.mc-tmdb{margin:0;padding-top:12px;font-size:12px;line-height:1.45;color:var(--muted,#a99cd6)}
.mc-grupo{content-visibility:auto;margin:0 -18px;padding:0 18px 20px;scroll-margin-top:var(--mc-orden,0px)}
.mc-grupo h3{display:flex;align-items:baseline;gap:10px;height:42px;margin:0;padding-top:14px;font:700 15px/1.3 var(--f-display,"Orbitron",system-ui,sans-serif);letter-spacing:.04em}
.mc-grupo h3 span{font:500 12px/1.3 var(--f-mono,"JetBrains Mono",ui-monospace,monospace);letter-spacing:0;color:var(--muted,#a99cd6)}
.mc-rejilla{display:grid;grid-template-columns:repeat(var(--mc-col,3),minmax(0,1fr));grid-auto-rows:var(--mc-fila,auto);align-items:start;gap:${HUECO}px}
.mc .mc-peli{display:block;min-width:0;padding:0;background:none;text-align:left;border-radius:9px;outline:none;scroll-margin:calc(var(--mc-orden,0px) + 16px) 0 16px}
.mc-cartel{display:block;position:relative;aspect-ratio:2/3;border-radius:9px;background-repeat:no-repeat}
.mc-cartel canvas{display:block;width:100%;height:100%;border-radius:9px}
.mc-peli i{position:absolute;right:6px;top:6px;min-width:22px;height:20px;padding:0 5px;border-radius:6px;background:var(--mc-fondo);color:var(--glow,#7fd6ff);font:600 12px/20px var(--f-mono,"JetBrains Mono",ui-monospace,monospace);text-align:center}
.mc-peli b,.mc-peli small{display:block;overflow:hidden}
.mc-peli b{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;max-height:32px;margin-top:6px;font:600 13px/16px var(--f-body,"Exo 2",system-ui,sans-serif)}
.mc-peli small{height:14px;font:400 12px/14px var(--f-body,"Exo 2",system-ui,sans-serif);color:var(--muted,#a99cd6);white-space:nowrap;text-overflow:ellipsis}
@media (hover:hover){.mc-peli:hover .mc-cartel{outline:2px solid var(--accent,#b59bff);outline-offset:1px}.mc-x:hover,.mc-saltos button:hover,.mc-pie button:hover{background:#35286a}.mc-modos button:hover{color:var(--text,#e9e2ff)}}
.mc-peli:focus-visible .mc-cartel{outline:2px solid var(--accent,#b59bff);outline-offset:1px}
.mc-peli[aria-current=true] .mc-cartel{outline:3px solid var(--glow,#7fd6ff);outline-offset:1px}
.mc-nada{padding:26px 0;color:var(--muted,#a99cd6)}
.mc-nada button{display:block;min-height:var(--mc-toque);margin-top:14px;padding:0 14px;border-radius:10px;background:var(--mc-alto);color:var(--text,#e9e2ff)}
.mc-pie{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;align-items:center;padding:12px 16px calc(12px + env(safe-area-inset-bottom,0px)) 18px;background:var(--mc-alto)}
.mc-pie div{min-width:0}
.mc-pie :is(b,small){display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.mc-pie b{font:600 15px/1.3 var(--f-body,"Exo 2",system-ui,sans-serif)}
.mc-pie small{font:400 12.5px/1.4 var(--f-body,"Exo 2",system-ui,sans-serif);color:var(--muted,#a99cd6)}
.mc-pie p{grid-column:1/-1;margin:0;max-height:60px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#54468a transparent;font-size:13.5px;line-height:20px;color:#cfc4f2}
.mc-pie p:empty{display:none}
.mc-pie button{min-height:40px;padding:0 14px;border-radius:11px;background:#2a1f52;font:600 13.5px/1.2 var(--f-body,"Exo 2",system-ui,sans-serif);white-space:nowrap}
.mc-pie .mc-ver{background:var(--accent,#b59bff);color:#120a26}
@media (hover:hover){.mc-pie .mc-ver:hover{background:var(--accent-claro,#c7b4ff)}}
@media (pointer:coarse){
.mc{--mc-toque:44px}
.mc .mc-x{width:44px;height:44px}
.mc-busca{min-height:44px;font-size:16px}
.mc-pie button{min-height:46px}
.mc-saltos{flex-wrap:nowrap;margin:0 -18px;padding:0 18px;overflow-x:auto;scrollbar-width:none}
.mc-saltos button{min-width:44px;min-height:44px}}
@media (max-width:560px),(max-height:560px){.mc-pie p{display:none}}
/* ventana baja o vertical: el orden y los saltos, en una sola fila, para dejar sitio a los pósters */
@media (max-height:560px),(max-aspect-ratio:1/1){
.mc-modos{display:none}
.mc-fila{display:flex;align-items:center;gap:8px}
.mc-orden select{display:block;flex:none;min-height:var(--mc-toque);margin:0;padding:0 32px 0 13px;border:0;border-radius:11px;background:#35286a right 12px center/10px no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23e9e2ff' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");color:inherit;font:600 14px/1.2 var(--f-body,"Exo 2",system-ui,sans-serif);-webkit-appearance:none;appearance:none;cursor:pointer}
.mc-saltos{flex:1;min-width:0;flex-wrap:nowrap;margin:0 -18px 0 0;padding:0 18px 0 0;overflow-x:auto;scrollbar-width:none}
.mc-saltos button{min-height:var(--mc-toque)}}
/* y en las más bajas, el título deja su sitio al buscador */
@media (max-height:560px) and (min-aspect-ratio:1/1),(max-height:700px) and (max-aspect-ratio:1/1){
.mc-cab{padding-block:calc(8px + env(safe-area-inset-top,0px)) 8px}
.mc-cab>div:first-child{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.mc-campo{grid-column:1;grid-row:1}
.mc-pie{padding-block:7px calc(7px + env(safe-area-inset-bottom,0px))}}
@media (max-aspect-ratio:1/1){
.mc{top:auto;left:0;width:auto;height:64vh;height:64dvh;padding-inline:env(safe-area-inset-left,0px) env(safe-area-inset-right,0px);border-radius:18px 18px 0 0;transform:translateY(102%)}
.mc-cab{padding-top:14px}}
@media (prefers-reduced-motion:reduce){.mc{transition:none}}
`;

const llano = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
// para ordenar por título: sin «¡» ni «¿» delante y sin artículo («El club de la lucha» va en la C)
const sinArticulo = t => llano(t).replace(/^[^\p{L}\p{N}]+/u, '').replace(/^(?:el|la|los|las|lo|un|una|unos|unas|the)\s+(?=\S)/, '');
const cuantas = n => `${n} película${n === 1 ? '' : 's'}`;
const duracion = m => (!m ? '' : m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`);

// cada forma de ordenar: en qué grupo cae una película, cómo se titula el grupo y qué pone su botón
const ORDENES = {
  nota: {
    nombre: 'Por nota', grupo: e => e.f.rating || 0, antes: (a, b) => (b.f.rating || 0) - (a.f.rating || 0) || a.i - b.i,
    titulo: g => (g ? `Nota ${g}` : 'Sin nota'), corto: g => g || '–',
  },
  decada: {
    nombre: 'Por década', grupo: e => (e.f.year ? Math.floor(e.f.year / 10) * 10 : 0), antes: (a, b) => (b.f.year || 0) - (a.f.year || 0) || a.i - b.i,
    titulo: g => (!g ? 'Sin fecha' : `Años ${g < 2000 ? g % 100 : g}`), corto: g => (!g ? '–' : g < 2000 ? g % 100 : g),
  },
  titulo: {
    nombre: 'Por título', grupo: e => (/^[a-z]/.test(e.clave) ? e.clave[0].toUpperCase() : '0-9'), antes: (a, b) => (a.clave < b.clave ? -1 : a.clave > b.clave ? 1 : a.i - b.i),
    titulo: g => g, corto: g => g,
  },
};

function crear(etiqueta, clase, texto) {
  const n = document.createElement(etiqueta);
  if (clase) n.className = clase;
  if (etiqueta === 'button') n.type = 'button';
  if (texto != null) n.textContent = texto;
  return n;
}

/**
 * films: como las de la sala (`title, original, director, year, rating, genres, runtime, synopsis, type, color`) con `p: [lámina, casilla]`
 *        o `poster` con una URL. `cartel(i)`: un lienzo para las que no tienen ninguno (la sala los dibuja).
 */
export function crearCartelera({ films, alElegir = () => {}, alProyectar = () => {}, alCerrar = () => {}, cartel = null, laminas = LAMINAS, contenedor = document.body } = {}) {
  const tactil = matchMedia('(pointer: coarse)').matches;
  const entradas = films.map((f, i) => ({
    f, i, nodo: null, clave: sinArticulo(f.title),
    texto: llano([f.title, f.original, f.director, f.year, f.type, ...(f.genres || [])].filter(Boolean).join(' · ')),
  }));
  // la última lámina puede tener menos filas que las demás
  const filasDe = new Map();
  for (const { p } of films) if (p) filasDe.set(p[0], Math.max(filasDe.get(p[0]) || 0, Math.floor(p[1] / 4) + 1));

  let el = null, lista, busca, borra, cuenta, orden, menu, saltos, credito, titulo, datos, sinopsis, vigia = null;
  let abierta = false, modo = 'nota', elegida = -1, foco = null, columnas = 3, grupos = [], sitio = new Map(), queda = 0, relojVer = 0, relojBusca = 0;

  /* ---------- las fichas ---------- */
  function ficha(e) {
    if (e.nodo) return e.nodo;
    const { f, i } = e, b = crear('button', 'mc-peli'), c = crear('span', 'mc-cartel');
    b.dataset.i = i; b.tabIndex = -1;
    b.setAttribute('aria-label', [f.title, f.year, f.director, f.rating && `nota ${f.rating}`].filter(Boolean).join(', '));
    c.style.backgroundColor = f.color || '#2a1f52';
    if (f.rating) c.append(crear('i', '', f.rating));
    b.append(c, crear('b', '', f.title), crear('small', '', [f.year, f.director].filter(Boolean).join(' · ')));
    if (i === elegida) b.setAttribute('aria-current', 'true');
    return (e.nodo = b);
  }
  function pintarCartel(e) {
    const { f, i } = e, c = e.nodo.firstChild;
    if (f.p) {
      const [n, k] = f.p, filas = filasDe.get(n), x = (k % 4 + .5) * RECORTE, y = (Math.floor(k / 4) + .5) * RECORTE;
      c.style.backgroundImage = `url("${laminas}posters-${String(n).padStart(3, '0')}.webp")`;
      c.style.backgroundSize = `${400 * RECORTE}% ${filas * 100 * RECORTE}%`;
      c.style.backgroundPosition = `${(.5 - x) / (1 - 4 * RECORTE) * 100}% ${(.5 - y) / (1 - filas * RECORTE) * 100}%`;
    } else if (typeof f.poster === 'string') { c.style.backgroundImage = `url("${encodeURI(decodeURI(f.poster))}")`; c.style.backgroundSize = 'cover'; c.style.backgroundPosition = 'center'; }
    else {
      const o = cartel?.(i); if (!o) return;
      const l = crear('canvas'); l.width = 256; l.height = 384; l.getContext('2d', { willReadFrequently: true }).drawImage(o, 0, 0, 256, 384); c.prepend(l);
    }
  }

  /* ---------- la lista ---------- */
  function medir() {
    const ancho = lista.clientWidth - 36; if (ancho <= 0) return;
    const minimo = Math.min(116, Math.max(84, ancho * .27));
    columnas = Math.max(2, Math.floor((ancho + HUECO) / (minimo + HUECO)));
    lista.style.setProperty('--mc-col', columnas);
    lista.style.setProperty('--mc-orden', getComputedStyle(orden).position === 'sticky' && !orden.hidden ? `${orden.offsetHeight}px` : '0px');
    // el alto exacto de cada grupo aunque aún no se haya pintado: así la barra de la derecha no da saltos y los botones llegan a su sitio
    const alto = (ancho - HUECO * (columnas - 1)) / columnas * 1.5 + PIE;
    lista.style.setProperty('--mc-fila', `${alto}px`);
    for (const g of grupos) { const filas = Math.ceil(g.l.length / columnas); g.nodo.style.containIntrinsicSize = `auto ${42 + filas * alto + (filas - 1) * HUECO}px`; }
  }
  function pintar() {
    const q = llano(busca.value).split(/\s+/).filter(Boolean), O = ORDENES[modo];
    let l = entradas.slice().sort(q.length ? ORDENES.nota.antes : O.antes);
    if (q.length) {
      const todo = q.join(' '), peso = e => { const t = llano(e.f.title); return t === todo || e.clave === todo ? 0 : t.startsWith(todo) || e.clave.startsWith(todo) ? 1 : t.includes(todo) ? 2 : 3; };
      l = l.filter(e => q.every(p => e.texto.includes(p))).map(e => [peso(e), e]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    }
    const por = new Map();
    for (const e of l) { const g = q.length ? 'hallazgos' : O.grupo(e); por.has(g) ? por.get(g).push(e) : por.set(g, [e]); }
    grupos = [...por].map(([g, l]) => {
      const nodo = crear('section', 'mc-grupo'), h = crear('h3', '', q.length ? 'Resultados' : O.titulo(g)), r = crear('div', 'mc-rejilla');
      h.append(crear('span', '', cuantas(l.length))); r.append(...l.map(ficha)); nodo.append(h, r);
      return { g, l, nodo };
    });
    sitio = new Map(); grupos.forEach((g, n) => g.l.forEach((e, k) => sitio.set(e, [n, k])));
    saltos.replaceChildren(...(q.length ? [] : grupos.map((g, n) => {
      const b = crear('button', '', O.corto(g.g)); b.dataset.g = n; b.setAttribute('aria-label', `${O.titulo(g.g)}, ${cuantas(g.l.length)}`); return b;
    })));
    orden.hidden = !!q.length; borra.hidden = !busca.value;
    for (const b of orden.querySelectorAll('[data-o]')) b.setAttribute('aria-pressed', b.dataset.o === modo);
    menu.value = modo;
    cuenta.textContent = q.length && l.length !== entradas.length ? `${l.length} de ${cuantas(entradas.length)}` : cuantas(entradas.length);
    for (const n of [...lista.children]) if (n !== orden && n !== credito) n.remove();
    if (l.length) credito.before(...grupos.map(g => g.nodo));
    else {
      const n = crear('div', 'mc-nada', `Ninguna película coincide con «${busca.value.trim()}».`), b = crear('button', '', 'Borrar la búsqueda');
      b.onclick = borrar; n.append(b); credito.before(n);
    }
    medir();
    enfocable(sitio.has(entradas[elegida]) ? entradas[elegida] : l[0] || null);
    espiar();
  }
  // qué botón de salto toca: el del grupo que se está viendo
  function espiar() {
    const arriba = lista.offsetTop + lista.scrollTop + orden.offsetHeight + 60; let n = 0;   // `offsetTop` cuenta desde el borde del panel
    grupos.forEach((g, k) => { if (g.nodo.offsetTop <= arriba) n = k; });
    for (const b of saltos.children) {
      const si = +b.dataset.g === n; if (si === b.hasAttribute('aria-current')) continue;
      if (si) { b.setAttribute('aria-current', 'true'); if (saltos.scrollWidth > saltos.clientWidth) saltos.scrollLeft = b.offsetLeft - saltos.offsetLeft - (saltos.clientWidth - b.offsetWidth) / 2; } else b.removeAttribute('aria-current');
    }
  }
  const enfocable = e => { if (foco?.nodo) foco.nodo.tabIndex = -1; foco = e; if (e) ficha(e).tabIndex = 0; };
  // en el centro de la lista, salvo que ya asome sin bajar: entonces se ve también cómo ordenarla
  function aLaVista(i, donde = 'center') {
    const e = entradas[i]; if (!e || !sitio.has(e)) return;
    if (donde === 'center') lista.scrollTop = 0;
    if (donde !== 'center' || e.nodo.getBoundingClientRect().top - lista.getBoundingClientRect().top > lista.clientHeight * .66) e.nodo.scrollIntoView({ block: donde });
    espiar();
  }

  /* ---------- elegir ---------- */
  function marcar(i) {
    if (!entradas[i] || (i === elegida && el)) return;
    entradas[elegida]?.nodo?.removeAttribute('aria-current'); elegida = i;
    if (!el) return;
    const { f } = entradas[i]; entradas[i].nodo?.setAttribute('aria-current', 'true');
    titulo.textContent = f.title; datos.textContent = [f.year, f.director, duracion(f.runtime)].filter(Boolean).join(' · ');
    sinopsis.textContent = f.synopsis || f.tagline || ''; sinopsis.scrollTop = 0;
  }
  function elegir(i) { clearTimeout(relojVer); if (i === elegida) return; marcar(i); enfocable(entradas[i]); alElegir(i); }
  function proyectar(i) { clearTimeout(relojVer); if (i < 0) return; marcar(i); alProyectar(i); }
  function alAzar() {
    const l = grupos.flatMap(g => g.l).filter(e => e.i !== elegida); if (!l.length) return;
    const e = l[Math.floor(Math.random() * l.length)]; elegir(e.i); aLaVista(e.i);
  }
  // con las flechas, la película sale en la pantalla cuando te paras en ella
  function irA(e) { enfocable(e); e.nodo.focus({ preventScroll: true }); aLaVista(e.i, 'nearest'); clearTimeout(relojVer); relojVer = setTimeout(() => elegir(e.i), 170); }
  function mover(dx, dy) {
    const [n, k] = sitio.get(foco) || [0, 0], g = grupos[n]; if (!g) return;
    if (dx) { const m = k + dx, otro = grupos[n + dx]; irA(g.l[m] || (otro && otro.l[dx > 0 ? 0 : otro.l.length - 1]) || foco); return; }
    const col = k % columnas, m = k + dy * columnas, fila = Math.floor(k / columnas), ultima = Math.floor((g.l.length - 1) / columnas);
    if (g.l[m]) return irA(g.l[m]);
    if (dy > 0 && fila < ultima) return irA(g.l[g.l.length - 1]);
    const otro = grupos[n + dy];
    if (!otro) { if (dy < 0) busca.focus(); return; }
    irA(dy > 0 ? otro.l[Math.min(col, otro.l.length - 1)] : otro.l[Math.min(Math.floor((otro.l.length - 1) / columnas) * columnas + col, otro.l.length - 1)]);
  }

  /** Las teclas mientras está abierta. Quien la monta le pasa también las que caen fuera del panel. */
  function tecla(e) {
    if (!abierta || e.type !== 'keydown') return;
    const enFicha = e.target?.classList?.contains('mc-peli'), enBusca = e.target === busca, atajo = e.ctrlKey || e.metaKey || e.altKey;
    const FLECHA = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
    if (e.code === 'Escape') { e.preventDefault(); cerrar(); }
    else if (atajo) return;
    else if (enFicha && FLECHA) { e.preventDefault(); mover(...FLECHA); }
    else if (enBusca && e.code === 'ArrowDown' && foco) { e.preventDefault(); irA(foco); }
    else if (enBusca && e.key === 'Enter') { e.preventDefault(); buscar(); if (tactil) busca.blur(); else if (grupos[0]) irA(grupos[0].l[0]); }
    else if (e.key === 'Tab') {
      const l = [...el.querySelectorAll('button,input,select')].filter(n => n.tabIndex >= 0 && n.getClientRects().length), a = l.indexOf(document.activeElement);
      if (a < 0 || (e.shiftKey ? a === 0 : a === l.length - 1)) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0]?.focus(); }
    } else if (!enBusca && e.target !== menu && e.key?.length === 1 && e.key !== ' ') busca.focus();   // escribir busca, se esté donde se esté
  }

  /* ---------- el panel ---------- */
  function buscar() { clearTimeout(relojBusca); lista.scrollTop = 0; pintar(); }
  function borrar() { clearTimeout(relojBusca); busca.value = ''; pintar(); aLaVista(elegida); if (!tactil) busca.focus(); }
  function montar() {
    if (el) return;
    if (!document.getElementById('mc-css')) { const s = crear('style'); s.id = 'mc-css'; s.textContent = CSS; document.head.append(s); }
    el = crear('section', 'mc'); el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Cartelera');
    const cab = crear('header', 'mc-cab'), rot = crear('div'), x = crear('button', 'mc-x', '×'), pie = crear('footer', 'mc-pie'), ficha0 = crear('div'), azar = crear('button', 'mc-azar', 'Al azar'), ver = crear('button', 'mc-ver', 'Proyectar');
    const p = crear('p'); cuenta = crear('span'); cuenta.setAttribute('role', 'status'); p.append(cuenta, ' · Carteles de TMDB'); rot.append(crear('h2', '', 'Cartelera'), p); x.setAttribute('aria-label', 'Cerrar la cartelera');
    busca = crear('input', 'mc-busca'); Object.assign(busca, { type: 'search', placeholder: 'Título, director, género o año', autocomplete: 'off', spellcheck: false, enterKeyHint: 'search' }); busca.setAttribute('aria-label', 'Buscar en la cartelera');
    borra = crear('button', 'mc-borra', '×'); borra.hidden = true; borra.setAttribute('aria-label', 'Borrar la búsqueda');
    const campo = crear('div', 'mc-campo'); campo.append(busca, borra); cab.append(rot, x, campo);
    lista = crear('div', 'mc-lista'); lista.tabIndex = -1; orden = crear('div', 'mc-orden');
    const modos = crear('div', 'mc-modos'); modos.setAttribute('role', 'group'); modos.setAttribute('aria-label', 'Ordenar');
    modos.append(...Object.entries(ORDENES).map(([k, o]) => { const b = crear('button', '', o.nombre); b.dataset.o = k; return b; }));
    saltos = crear('div', 'mc-saltos'); saltos.setAttribute('role', 'group'); saltos.setAttribute('aria-label', 'Ir a');
    // lo mismo que los tres botones, para donde no caben
    menu = crear('select'); menu.setAttribute('aria-label', 'Ordenar'); menu.append(...Object.entries(ORDENES).map(([k, o]) => new Option(o.nombre, k)));
    const fila = crear('div', 'mc-fila'); fila.append(menu, saltos); orden.append(modos, fila);
    // lo pide TMDB allí donde se vean sus imágenes
    credito = crear('p', 'mc-tmdb', 'Carteles e imágenes de TMDB. Este producto usa la API de TMDB pero no está avalado ni certificado por TMDB.');
    lista.append(orden, credito);
    titulo = crear('b'); datos = crear('small'); sinopsis = crear('p'); ficha0.append(titulo, datos); pie.append(ficha0, azar, ver, sinopsis);
    el.append(cab, lista, pie); contenedor.append(el);

    x.onclick = () => cerrar(); borra.onclick = borrar; azar.onclick = alAzar; ver.onclick = () => proyectar(elegida);
    const ordenar = o => { if (!ORDENES[o] || o === modo) return; modo = o; pintar(); aLaVista(elegida); };
    modos.onclick = e => ordenar(e.target.dataset.o); menu.onchange = () => ordenar(menu.value);
    // la rueda, sobre una fila de saltos que no cabe, la corre de lado
    saltos.addEventListener('wheel', e => { if (saltos.scrollWidth <= saltos.clientWidth) return; e.preventDefault(); saltos.scrollLeft += e.deltaY || e.deltaX; }, { passive: false });
    saltos.onclick = e => { const g = grupos[e.target.dataset.g]; if (!g) return; g.nodo.scrollIntoView({ block: 'start' }); enfocable(g.l[0]); espiar(); };
    // un clic la enseña en la pantalla; otro sobre la misma la proyecta
    lista.addEventListener('click', e => { const b = e.target.closest?.('.mc-peli'); if (!b) return; const i = +b.dataset.i; if (i === elegida) proyectar(i); else elegir(i); });
    busca.addEventListener('input', () => { borra.hidden = !busca.value; clearTimeout(relojBusca); relojBusca = setTimeout(buscar, 110); });
    let cuadro = 0; lista.addEventListener('scroll', () => { cuadro ||= requestAnimationFrame(() => { cuadro = 0; if (abierta) espiar(); }); }, { passive: true });
    // lo que se escribe o se toca aquí no llega a la nave
    for (const t of ['keydown', 'keyup', 'keypress']) el.addEventListener(t, e => { tecla(e); e.stopPropagation(); });
    for (const t of ['pointerdown', 'mousedown', 'touchstart', 'touchmove', 'wheel']) el.addEventListener(t, e => e.stopPropagation(), { passive: true });
    vigia = new IntersectionObserver(l => { for (const o of l) if (o.isIntersecting) { vigia.unobserve(o.target); pintarCartel(entradas[o.target.dataset.i]); } }, { root: lista, rootMargin: '60% 0px' });
    const i = elegida; elegida = -1; marcar(Math.max(i, 0));
  }
  // hace fichas hasta que se acaba el rato; devuelve si ya están todas
  function hacer(plazo = Infinity) {
    for (const t = performance.now(); queda < entradas.length; queda++) { if (queda % 16 === 0 && performance.now() - t > plazo) return false; vigia.observe(ficha(entradas[queda])); }
    return true;
  }
  const alRato = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 60));
  function preparar() { montar(); const paso = () => { if (el && !hacer(5)) alRato(paso); else if (el && !grupos.length) pintar(); }; alRato(paso); }

  let esconder = 0;
  function abrir(i = elegida) {
    if (abierta) return;
    montar(); hacer(); clearTimeout(esconder); abierta = true;
    marcar(i); el.hidden = false; void el.offsetWidth; el.classList.add('on');
    if (busca.value || !grupos.length) { busca.value = ''; pintar(); } else { medir(); enfocable(entradas[elegida]); }
    aLaVista(elegida);
    if (tactil) lista.focus({ preventScroll: true }); else busca.focus({ preventScroll: true });
  }
  function cerrar() {
    if (!abierta) return;
    abierta = false; clearTimeout(relojVer); clearTimeout(relojBusca);
    if (el.contains(document.activeElement)) document.activeElement.blur();
    el.classList.remove('on'); esconder = setTimeout(() => { el.hidden = true; }, 320);
    alCerrar();
  }
  const alRedimensionar = () => { if (abierta) { medir(); aLaVista(elegida); } };
  addEventListener('resize', alRedimensionar);

  return {
    abrir, cerrar, marcar, preparar, tecla,
    get abierta() { return abierta; }, get el() { return el; }, get elegida() { return elegida; },
    dispose() { removeEventListener('resize', alRedimensionar); clearTimeout(relojVer); clearTimeout(relojBusca); clearTimeout(esconder); vigia?.disconnect(); el?.remove(); el = null; abierta = false; },
  };
}
