//# allFunctionsCalledOnLoad
// Menú de pausa de La Malkevnia unificada.
// A la izquierda, lo que se hace (seguir, ir al plano, abrir el tablero o el atlas); a la derecha, los ajustes en
// bloques plegables, de uno en uno, para que quepa todo sin una columna interminable. En el móvil, una sola columna.
// Los módulos añaden lo suyo con M.pausa.seccion(titulo, nodo, { lugar?: 'ir' | 'ajustes', orden? }).
// El aspecto está en estilo.css (sección 12): controles, botones y desplegables salen iguales sea quien sea el módulo.

const GUIA = {   // título → [columna, orden]; lo que no esté aquí va a los ajustes, al final
  'Plano de la nave': ['ir', 1], 'Logros y misiones': ['ir', 2], 'Atlas de mundos exóticos': ['ir', 3], 'La web': ['ir', 9],
  'Rendimiento': ['ajustes', 1], 'Iluminación': ['ajustes', 2], 'Sonido': ['ajustes', 3], 'Tu cuerpo': ['ajustes', 4],
  'Clima espacial': ['ajustes', 5], 'Cinemática de arranque': ['ajustes', 6], 'Controles': ['ajustes', 9],
};
const crear = (et, clase, texto) => { const e = document.createElement(et); if (clase) e.className = clase; if (texto) e.textContent = texto; return e; };

export function crearPausa() {
  const pantalla = document.getElementById('pause'), tarjeta = pantalla?.querySelector('.card'), rendimiento = document.getElementById('ajustes');
  if (!tarjeta) return { seccion: () => () => {}, alAbrir: () => () => {}, cerrar() {} };
  const izq = crear('div', 'mk-p-izq'), der = crear('div', 'mk-p-der'), ir = crear('div', 'mk-p-ir'), sitio = crear('p', 'mk-p-sitio');
  for (const h of [...tarjeta.children]) if (h !== rendimiento) izq.append(h);
  izq.querySelector('h1')?.after(sitio); izq.append(ir); tarjeta.classList.add('mk-p'); tarjeta.append(izq, der);
  pantalla.setAttribute('role', 'dialog'); pantalla.setAttribute('aria-label', 'Pausa');
  const estrecha = matchMedia('(max-width:820px)');

  const colocar = (donde, el, orden) => { el.dataset.orden = orden; donde.insertBefore(el, [...donde.children].find(h => +h.dataset.orden > orden) || null); };
  function seccion(titulo, nodo, { lugar, orden } = {}) {
    const [col, n] = GUIA[titulo] || ['ajustes', 7]; lugar = lugar === 'ir' || lugar === 'ajustes' ? lugar : col; orden = orden ?? n;
    if (lugar === 'ir') {
      const caja = crear('section', 'mk-ir');
      if (/^(BUTTON|A)$/.test(nodo.tagName)) { if (nodo.tagName === 'BUTTON') nodo.textContent = titulo; caja.append(nodo); }   // un solo botón: el título ya dice a dónde va
      else caja.append(crear('h3', '', titulo), nodo);
      colocar(ir, caja, orden); return () => caja.remove();
    }
    const d = crear('details', 'mk-sec'), s = crear('summary'), c = crear('div', 'mk-cont');
    s.append(crear('span', '', titulo)); c.append(nodo); d.append(s, c); colocar(der, d, orden);
    d.addEventListener('toggle', () => { if (d.open) for (const o of der.children) if (o !== d) o.open = false; });
    return () => d.remove();
  }
  if (rendimiento) { seccion('Rendimiento', rendimiento); der.firstElementChild.open = !estrecha.matches && innerHeight >= 860; }   // abierto solo si cabe sin desplazarse

  // la parte llena de los deslizadores (algunos valores los mueve el propio módulo: se repasan mientras está abierta)
  const relleno = () => { for (const r of tarjeta.querySelectorAll('input[type=range]')) r.style.setProperty('--v', 100 * (r.value - r.min) / ((r.max || 100) - r.min || 1) + '%'); };
  tarjeta.addEventListener('input', relleno); let reloj = 0;
  const alAbrir = new Set(); let abierta = !pantalla.hidden, desde = 0;
  new MutationObserver(() => {
    if (pantalla.hidden === !abierta) return; abierta = !pantalla.hidden; desde = performance.now();
    document.documentElement.classList.toggle('mk-pausa', abierta); clearInterval(reloj);
    if (!abierta) return;
    reloj = setInterval(relleno, 500); setTimeout(relleno, 0);
    pantalla.scrollTop = 0; for (const f of alAbrir) try { f(); } catch (e) { console.warn(e); }
    if (matchMedia('(hover:hover)').matches) document.getElementById('resume')?.focus({ preventScroll: true });
  }).observe(pantalla, { attributes: true, attributeFilter: ['hidden'] });
  const cerrar = () => { if (!pantalla.hidden) document.getElementById('resume')?.click(); };
  // Esc también continúa, salvo que haya algo abierto encima (el tablero de logros, por ejemplo)
  addEventListener('keydown', e => {
    if (e.code !== 'Escape' || e.defaultPrevented || e.repeat || pantalla.hidden || performance.now() - desde < 350) return;
    if ([...document.querySelectorAll('[aria-modal="true"]')].some(m => m.offsetParent || getComputedStyle(m).position === 'fixed' && getComputedStyle(m).display !== 'none' && !m.hidden)) return;
    cerrar();
  });
  return { seccion, cerrar, alAbrir(fn) { alAbrir.add(fn); return () => alAbrir.delete(fn); }, sitio: t => { sitio.textContent = t || ''; sitio.hidden = !t; } };
}

/** Botón «Plano de la nave»: cierra la pausa y abre el plano a toda pantalla. */
export function botonPlano({ pausa, mapa }) {
  const b = crear('button', 'btn ghost'); b.type = 'button';
  b.addEventListener('click', () => { pausa.cerrar(); setTimeout(() => mapa.expand(), 60); });
  return b;
}

/** Volúmenes por capas; el interruptor es el mismo botón «Sonido» del HUD. */
export function ajustesSonido({ audio, boton }) {
  const caja = crear('div', 'mk-aj'), filas = [];
  const fila = (texto, control) => { const l = crear('label'); l.append(crear('span', '', texto), control); caja.append(l); return control; };
  const si = fila('Sonido a bordo', Object.assign(crear('input'), { type: 'checkbox' }));
  si.addEventListener('change', () => { if (si.checked !== audio.on) boton?.click(); });
  for (const [capa, texto] of [['master', 'Volumen general'], ['musica', 'Música'], ['ambiente', 'Ambiente y motores'], ['efectos', 'Efectos y voces']]) {
    const r = fila(texto, Object.assign(crear('input'), { type: 'range', min: 0, max: 100, step: 5 }));
    r.addEventListener('input', () => audio.volumen(capa, r.value / 100)); filas.push(() => { r.value = Math.round(audio.volumen(capa) * 100); r.disabled = !audio.on; });
  }
  const pintar = () => { si.checked = audio.on; for (const f of filas) f(); };
  audio.onChange(pintar); pintar();
  return caja;
}

/** Los mandos, siempre a mano: los de la portada y las teclas que añaden los módulos. */
export function listaControles({ extra = [] } = {}) {
  const dl = document.getElementById('ctrls')?.cloneNode(true) || crear('dl'); dl.removeAttribute('id'); dl.classList.add('mk-teclas');
  for (const [tecla, que] of extra) dl.append(crear('dt', '', tecla), crear('dd', '', que));
  return dl;
}
