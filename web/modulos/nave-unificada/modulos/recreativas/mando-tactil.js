/**
 * Mando táctil de las recreativas: cruceta (o dos flechas grandes), botones A y B, START y Salir.
 * Multitáctil con Pointer Events. Se adapta a la ficha de cada juego (info.mando).
 *
 *   const pad = crearMandoTactil({ onInput: evt => juego.input(evt), onSalir: salir });
 *   pad.mostrar(juego.info);   // al empezar a jugar
 *   pad.ocultar();             // al salir
 */
import { SIGNOS, signo } from './nucleo.js';

/** Un signo a puntos en un PNG cuadrado, de `n` puntos de lado. */
function icono(s, n = 9) {
  const c = document.createElement('canvas'), f = SIGNOS[s]; c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#efe9ff'; signo(g, s, (n - f[0].length) / 2, (n - f.length) / 2, 1);
  return `url(${c.toDataURL()})`;
}

// Todo liso y casi opaco, con el borde opaco: el cristal esmerilado y los brillos paran la imagen la primera vez que salen, y un borde translúcido, siempre
const css = () => `
.rm-mando{position:fixed;inset:0;pointer-events:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;font-family:"VT323","JetBrains Mono",ui-monospace,monospace;--rm-color:#b59bff;--rm-fondo:rgba(24,16,46,.92);--rm-linea:#66589a;--rm-texto:#efe9ff}
.rm-mando[hidden]{display:none}
.rm-mando button,.rm-mando .rm-cruz{pointer-events:auto;touch-action:none;-webkit-tap-highlight-color:transparent}
.rm-mando button,.rm-cruz i{box-sizing:border-box;color:var(--rm-texto);background:var(--rm-fondo) center/27px no-repeat;image-rendering:pixelated;border:2px solid var(--rm-linea)}
.rm-mando button{font:inherit;cursor:pointer;padding:0;display:grid;place-items:center}
.rm-mando button.on,.rm-cruz i.on{background-color:color-mix(in srgb,var(--rm-color) 58%,#180f30);border-color:var(--rm-color)}
.rm-mando button:focus-visible{outline:2px solid var(--rm-color);outline-offset:2px}
${[['up', '▲'], ['down', '▼'], ['left', '◀'], ['right', '▶']].map(([b, s]) => `.rm-mando [data-b=${b}]{background-image:${icono(s)}}`).join('')}
.rm-cruz{box-sizing:border-box;position:absolute;left:calc(18px + env(safe-area-inset-left,0px));bottom:calc(22px + env(safe-area-inset-bottom,0px));width:156px;height:156px;border-radius:50%;background:rgba(13,8,28,.92);border:2px solid #372a62}
.rm-cruz i{position:absolute;width:50px;height:50px;border-radius:11px}
.rm-cruz i[data-b=up]{left:51px;top:1px}.rm-cruz i[data-b=down]{left:51px;bottom:1px}.rm-cruz i[data-b=left]{left:1px;top:51px}.rm-cruz i[data-b=right]{right:1px;top:51px}
.rm-flecha{position:absolute;bottom:calc(22px + env(safe-area-inset-bottom,0px));width:96px;height:96px;border-radius:50%;background-size:45px!important}
.rm-flecha.izq{left:calc(18px + env(safe-area-inset-left,0px))}
.rm-flecha.der{right:calc(18px + env(safe-area-inset-right,0px))}
.rm-acciones{position:absolute;right:calc(18px + env(safe-area-inset-right,0px));bottom:calc(26px + env(safe-area-inset-bottom,0px));width:170px;height:150px}
.rm-acciones.alto{bottom:calc(130px + env(safe-area-inset-bottom,0px));height:86px}
.rm-acciones button{position:absolute;border-radius:50%;line-height:1;border-color:color-mix(in srgb,var(--rm-color) 66%,#180f30)}
.rm-acciones .a{right:0;bottom:6px;width:90px;height:90px;font-size:36px;padding-bottom:4px}
.rm-acciones .b{left:0;top:0;width:76px;height:76px;font-size:30px;padding-bottom:6px}
.rm-acciones.alto .a{width:76px;height:76px;font-size:30px;right:4px;bottom:0;padding-bottom:6px}
.rm-acciones.alto .b{width:70px;height:70px;font-size:28px;top:4px;left:12px}
.rm-acciones small{display:block;font-size:14px;line-height:11px;color:#cbbdf2;white-space:nowrap}.rm-acciones:not(.alto) .a small{font-size:16px;line-height:13px}
.rm-acciones .on small{color:inherit}
.rm-arriba{position:absolute;top:calc(12px + env(safe-area-inset-top,0px));right:calc(12px + env(safe-area-inset-right,0px));display:flex;gap:8px}
.rm-arriba button{border-radius:999px;padding:8px 15px;font-size:20px;letter-spacing:.06em;min-height:44px}
.rm-arriba .salir{border-color:#a05a86;padding-left:37px;background:var(--rm-fondo) 15px 50%/14px no-repeat;background-image:${icono('✕', 7)}}
@media (orientation:landscape) and (max-height:500px){.rm-arriba{flex-direction:column-reverse;align-items:flex-end}}
@media (max-height:420px){.rm-cruz{transform:scale(.86);transform-origin:left bottom}.rm-acciones{transform:scale(.85);transform-origin:right bottom}.rm-flecha{width:84px;height:84px}.rm-acciones.alto{bottom:calc(114px + env(safe-area-inset-bottom,0px))}}
`;

function inyectarCSS() {
  if (document.getElementById('rm-mando-css')) return;
  const s = document.createElement('style');
  s.id = 'rm-mando-css';
  s.textContent = css();
  document.head.appendChild(s);
}

/**
 * opciones: { contenedor=document.body, onInput({type:'down'|'up', button}), onSalir(), zIndex=20, vibrar=true }
 * Devuelve { mostrar(info), ocultar(), dispose(), elemento, visible }
 */
export function crearMandoTactil({ contenedor = document.body, onInput = () => {}, onSalir = () => {}, zIndex = 20, vibrar = true } = {}) {
  const raiz = document.createElement('div');
  raiz.className = 'rm-mando';
  raiz.hidden = true;
  raiz.style.zIndex = String(zIndex);
  raiz.setAttribute('aria-label', 'Mando de la recreativa');
  contenedor.appendChild(raiz);

  const pulsados = new Map(); // botón → número de dedos
  const zumbido = () => { if (vibrar) try { navigator.vibrate?.(8); } catch {} };
  const bajar = b => { const n = pulsados.get(b) || 0; pulsados.set(b, n + 1); if (!n) { onInput({ type: 'down', button: b }); zumbido(); } };
  const subir = b => { const n = pulsados.get(b) || 0; if (!n) return; pulsados.set(b, n - 1); if (n === 1) onInput({ type: 'up', button: b }); };
  const soltarTodo = () => { for (const [b, n] of pulsados) if (n) onInput({ type: 'up', button: b }); pulsados.clear(); raiz.querySelectorAll('.on').forEach(e => e.classList.remove('on')); };

  function boton(clase, texto, b, etiqueta) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = clase;
    el.innerHTML = texto; el.dataset.b = typeof b === 'string' ? b : 'salir';
    if (etiqueta) el.setAttribute('aria-label', etiqueta);
    const dedos = new Set();
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch {}
      dedos.add(e.pointerId); el.classList.add('on');
      if (typeof b === 'function') b(); else bajar(b);
    });
    const fin = e => {
      if (!dedos.delete(e.pointerId)) return;
      if (!dedos.size) el.classList.remove('on');
      if (typeof b !== 'function') subir(b);
    };
    el.addEventListener('pointerup', fin);
    el.addEventListener('pointercancel', fin);
    el.addEventListener('lostpointercapture', fin);
    el.addEventListener('contextmenu', e => e.preventDefault());
    // teclado o lector de pantalla: el clic llega sin puntero
    el.addEventListener('click', e => {
      if (e.detail !== 0) return;
      if (typeof b === 'function') b(); else { bajar(b); setTimeout(() => subir(b), 90); }
    });
    return el;
  }

  // cruceta: un único elemento que calcula la dirección según la posición del dedo (8 direcciones)
  function cruceta() {
    const el = document.createElement('div');
    el.className = 'rm-cruz';
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', 'Cruceta');
    const marcas = {};
    for (const b of ['up', 'down', 'left', 'right']) { const i = document.createElement('i'); i.dataset.b = b; el.appendChild(i); marcas[b] = i; }
    const dedos = new Map(); // pointerId → Set de direcciones
    const calcular = e => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      const s = new Set();
      if (Math.hypot(dx, dy) < 0.22) return s;
      const ax = Math.abs(dx), ay = Math.abs(dy);
      if (ax > 0.38 || ax > ay) s.add(dx < 0 ? 'left' : 'right');
      if (ay > 0.38 || ay > ax) s.add(dy < 0 ? 'up' : 'down');
      if (ax > ay * 2.4) { s.delete('up'); s.delete('down'); }
      if (ay > ax * 2.4) { s.delete('left'); s.delete('right'); }
      return s;
    };
    const aplicar = (id, nuevo) => {
      const viejo = dedos.get(id) || new Set();
      for (const b of viejo) if (!nuevo.has(b)) subir(b);
      for (const b of nuevo) if (!viejo.has(b)) bajar(b);
      dedos.set(id, nuevo);
      const activos = new Set([...dedos.values()].flatMap(s => [...s]));
      for (const b in marcas) marcas[b].classList.toggle('on', activos.has(b));
    };
    el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch {} aplicar(e.pointerId, calcular(e)); });
    el.addEventListener('pointermove', e => { if (dedos.has(e.pointerId)) aplicar(e.pointerId, calcular(e)); });
    const fin = e => { if (!dedos.has(e.pointerId)) return; aplicar(e.pointerId, new Set()); dedos.delete(e.pointerId); };
    el.addEventListener('pointerup', fin);
    el.addEventListener('pointercancel', fin);
    el.addEventListener('lostpointercapture', fin);
    el.addEventListener('contextmenu', e => e.preventDefault());
    return el;
  }

  function montar(info) {
    inyectarCSS(); soltarTodo();
    raiz.textContent = '';
    raiz.style.setProperty('--rm-color', info?.color || '#b59bff');
    const m = info?.mando || { direcciones: 'cuatro', botones: { a: 'A' } };
    const dir = m.direcciones || 'cuatro';
    const bot = m.botones || {};
    if (dir === 'cuatro') raiz.appendChild(cruceta());
    else if (dir === 'horizontal') {
      raiz.appendChild(boton('rm-flecha izq', '', 'left', 'Izquierda'));
      raiz.appendChild(boton('rm-flecha der', '', 'right', 'Derecha'));
    } else if (dir === 'vertical') {
      raiz.appendChild(boton('rm-flecha izq', '', 'up', 'Arriba'));
      raiz.appendChild(boton('rm-flecha der', '', 'down', 'Abajo'));
    }
    const acc = document.createElement('div');
    acc.className = 'rm-acciones' + (dir === 'horizontal' || dir === 'vertical' ? ' alto' : '');
    if (bot.a) acc.appendChild(boton('a', `<span>A<small>${esc(bot.a)}</small></span>`, 'a', `A: ${bot.a}`));
    if (bot.b) acc.appendChild(boton('b', `<span>B<small>${esc(bot.b)}</small></span>`, 'b', `B: ${bot.b}`));
    raiz.appendChild(acc);
    const arriba = document.createElement('div');
    arriba.className = 'rm-arriba';
    arriba.appendChild(boton('start', 'START', 'start', 'Start: empezar o pausar'));
    arriba.appendChild(boton('salir', 'Salir', () => { soltarTodo(); onSalir(); }, 'Salir de la máquina'));
    raiz.appendChild(arriba);
  }

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  return {
    elemento: raiz,
    get visible() { return !raiz.hidden; },
    mostrar(info) { montar(info); raiz.hidden = false; },
    ocultar() { soltarTodo(); raiz.hidden = true; },
    dispose() { soltarTodo(); raiz.remove(); },
  };
}

/**
 * Avisa de cada toque (o clic) corto fuera de los botones: con él se empieza o se sigue la partida tocando la propia pantalla.
 *   const quitar = alTocar(() => sala.input({ type: 'toque' }));
 */
export function alTocar(hacer) {
  const dedos = new Map();
  const baja = e => { if (e.button === 0 && !e.target.closest?.('button,a,input,select,textarea,[role=group],[role=dialog]')) dedos.set(e.pointerId, e); };
  const sube = e => {
    const d = dedos.get(e.pointerId); dedos.delete(e.pointerId);
    if (d && e.type === 'pointerup' && Math.hypot(e.clientX - d.clientX, e.clientY - d.clientY) < 14 && e.timeStamp - d.timeStamp < 600) hacer(e);
  };
  addEventListener('pointerdown', baja, true); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, sube, true);
  return () => { removeEventListener('pointerdown', baja, true); for (const t of ['pointerup', 'pointercancel']) removeEventListener(t, sube, true); };
}

/** true si la entrada principal es táctil. */
export function esTactil() {
  try { return matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches); } catch { return false; }
}
