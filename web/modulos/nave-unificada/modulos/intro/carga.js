// carga.js · Pantalla de carga de La Malkevnia
// Sin Three.js ni dependencias: se puede enseñar antes de que llegue nada pesado.
//
//   import { loadingScreen, crearCarga } from './modulos/intro/carga.js';
//   const carga = loadingScreen(document.body, { titulo: 'Sala de proyección' });
//   carga.setProgress(0.4, 'Cargando carteles…');
//   await carga.hide();
//
// También cumple el contrato de la nave unificada (CONTRATO.md, sección 7):
//   crearCarga({ titulo }) → { paso(id, texto), estado(id, 'cargando'|'listo'|'error'), progreso(0..1), terminar() → Promise }
// Ver README.md para la API completa.

const ESTILO = `
.mkc{position:fixed;inset:0;z-index:var(--mkc-z,90);display:grid;place-items:center;overflow:hidden;
  background:radial-gradient(ellipse 120% 90% at 50% 58%,#1d1240 0%,#0d0820 46%,#07050f 78%);
  color:#ece6ff;font-family:"Exo 2",system-ui,sans-serif;-webkit-font-smoothing:antialiased;
  padding:max(24px,env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) max(24px,env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px));
  opacity:1;transition:opacity var(--mkc-fade,700ms) ease;
  --mkc-lila:#b59bff;--mkc-cian:#7fd6ff;--mkc-rosa:#ff7ab8;--mkc-tenue:#a99cd6;--mkc-linea:rgba(181,155,255,.22);
  --mkc-display:"Orbitron","Exo 2",system-ui,sans-serif;--mkc-mono:"JetBrains Mono",ui-monospace,Consolas,monospace}
.mkc.mkc-dentro{position:absolute}
.mkc.mkc-fuera{opacity:0;pointer-events:none}
.mkc *{box-sizing:border-box}
.mkc [hidden]{display:none!important}
.mkc-estrellas{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}
.mkc-caja{position:relative;width:min(560px,100%);display:grid;gap:16px;text-align:left}
.mkc-eb{font:600 11px/1.4 var(--mkc-mono);letter-spacing:.3em;text-transform:uppercase;color:var(--mkc-tenue)}
.mkc-titulo{margin:0;font:700 clamp(26px,6vw,44px)/1.08 var(--mkc-display);letter-spacing:.05em;text-wrap:balance;
  background:linear-gradient(180deg,#fff 10%,#b9a6ff 95%);-webkit-background-clip:text;background-clip:text;color:transparent}
.mkc-barra{position:relative;height:3px;border-radius:3px;background:rgba(181,155,255,.14);overflow:hidden}
.mkc-barra i{position:absolute;inset:0 auto 0 0;width:100%;transform-origin:0 50%;transform:scaleX(0);will-change:transform;
  background:linear-gradient(90deg,var(--mkc-lila),var(--mkc-cian));box-shadow:0 0 14px var(--mkc-lila)}
.mkc-barra b{position:absolute;top:0;bottom:0;width:22%;left:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);
  transform:translateX(-100%);animation:mkc-brillo 2.4s cubic-bezier(.5,0,.5,1) infinite;will-change:transform}
@keyframes mkc-brillo{to{transform:translateX(455%)}}
.mkc-fila{display:flex;justify-content:space-between;align-items:baseline;gap:16px;font:500 12px/1.5 var(--mkc-mono);letter-spacing:.04em}
.mkc-estado{color:#d9d0f5;min-height:1.5em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mkc-pct{color:var(--mkc-cian);font-variant-numeric:tabular-nums;flex:none}
.mkc-frase{font:300 italic 14px/1.5 "Exo 2",system-ui,sans-serif;color:var(--mkc-tenue);min-height:1.5em;transition:opacity .5s ease}
.mkc-frase.mkc-oculta{opacity:0}
.mkc-pasos{list-style:none;margin:2px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:6px;max-height:132px;overflow:hidden}
.mkc-pasos li{display:inline-flex;align-items:center;gap:7px;padding:4px 10px 4px 8px;border:1px solid var(--mkc-linea);border-radius:999px;
  font:500 11px/1.3 var(--mkc-mono);letter-spacing:.03em;color:var(--mkc-tenue);background:rgba(18,12,36,.55);transition:color .3s,border-color .3s}
.mkc-pasos li i{width:7px;height:7px;border-radius:50%;background:rgba(169,156,214,.45);flex:none}
.mkc-pasos li[data-e="cargando"]{color:#e3dbff;border-color:rgba(181,155,255,.45)}
.mkc-pasos li[data-e="cargando"] i{background:var(--mkc-lila);box-shadow:0 0 8px var(--mkc-lila);animation:mkc-latido 1.1s ease-in-out infinite}
.mkc-pasos li[data-e="listo"]{color:#d6f4ff}
.mkc-pasos li[data-e="listo"] i{background:var(--mkc-cian);box-shadow:0 0 6px var(--mkc-cian)}
.mkc-pasos li[data-e="error"]{color:#ffd0e6;border-color:rgba(255,122,184,.45)}
.mkc-pasos li[data-e="error"] i{background:var(--mkc-rosa);box-shadow:0 0 6px var(--mkc-rosa)}
@keyframes mkc-latido{50%{opacity:.35}}
.mkc-boton{justify-self:start;margin-top:6px;font:700 14px/1 var(--mkc-display);letter-spacing:.16em;color:#07050f;background:var(--mkc-lila);
  border:0;border-radius:999px;padding:15px 28px;cursor:pointer;box-shadow:0 0 26px rgba(181,155,255,.55);animation:mkc-aparece .6s ease both}
.mkc-boton:hover{box-shadow:0 0 40px rgba(181,155,255,.8)}
.mkc-boton:focus-visible{outline:2px solid var(--mkc-cian);outline-offset:3px}
@keyframes mkc-aparece{from{opacity:0;transform:translateY(6px)}}
.mkc-enlace{justify-self:start;margin:-2px 0 0 -10px;padding:10px;font:500 12px/1.2 var(--mkc-mono);letter-spacing:.04em;color:var(--mkc-tenue);background:none;border:0;border-radius:8px;
  cursor:pointer;text-decoration:underline;text-decoration-color:rgba(181,155,255,.4);text-underline-offset:4px}
.mkc-enlace:hover{color:#ece6ff;text-decoration-color:currentColor}
.mkc-enlace:focus-visible{outline:2px solid var(--mkc-cian);outline-offset:0}
.mkc.mkc-indet:not(.mkc-avance) .mkc-pct{display:none}
.mkc.mkc-indet:not(.mkc-avance) .mkc-barra i{width:34%;border-radius:3px;animation:mkc-vaiven 1.9s cubic-bezier(.45,0,.55,1) infinite alternate}
.mkc.mkc-indet .mkc-barra b{display:none}
@keyframes mkc-vaiven{from{transform:none}to{transform:translateX(194.1%)}}
/* La indeterminada es la de los viajes, y sale mientras la tarjeta compila sus sombreadores: cualquier programa que Chrome necesitara para pintarla se pondría detrás de todos, y ni saldría la
   pantalla ni acabaría antes el viaje. Por eso no lleva degradados, sombras ni recortes redondos: el cielo, el título y la luz de la barra son dibujos ya hechos, y los mueve el compositor, aunque la página esté ocupada. */
.mkc.mkc-indet{background:#07050f}
.mkc.mkc-indet .mkc-barra{overflow:visible}
.mkc.mkc-indet .mkc-barra i{background:none;box-shadow:none}
.mkc-titulo canvas{position:absolute;left:0;top:0}
.mkc.mkc-indet .mkc-copiado{position:relative;background:none}
.mkc:not(.mkc-indet) .mkc-titulo canvas{display:none}
.mkc-barra canvas{display:block;width:100%;height:100%}
.mkc:not(.mkc-indet) .mkc-barra canvas{display:none}
.mkc.mkc-indet .mkc-estrellas{object-fit:cover;animation:mkc-avanza 26s ease-out both;will-change:transform}
@keyframes mkc-avanza{from{transform:scale(1.02)}to{transform:scale(1.4)}}
.mkc.mkc-quieta .mkc-estrellas{animation:none}
.mkc.mkc-tarde{animation:mkc-tarde var(--mkc-retardo,.35s) step-end}
@keyframes mkc-tarde{from{opacity:0;visibility:hidden}}
/* con poca espera sale seguro: se pinta desde el principio, a oscuras, y la enseña el compositor a su hora, esté como esté la página */
.mkc.mkc-pronto{animation-name:mkc-pronto}
@keyframes mkc-pronto{from{opacity:0}}
/* sale de la pantalla en negro que tapa: un velo que se aparta, porque su propia opacidad la usa el fundido de salida */
.mkc.mkc-tarde::after{content:"";position:absolute;inset:0;background:#000;pointer-events:none;animation:mkc-velo .5s var(--mkc-retardo,.35s) ease-out both}
@keyframes mkc-velo{to{opacity:0}}
@media (prefers-reduced-motion:reduce){.mkc-barra b,.mkc-pasos li[data-e="cargando"] i,.mkc.mkc-indet .mkc-estrellas{animation:none}.mkc{transition-duration:1ms}}
`;

const FRASES = [
  'Presurizando la cubierta…',
  'Alineando el aro de salto…',
  'Calibrando el sensor de proa…',
  'Calentando los motores de plasma…',
  'Ordenando las Kallax…',
  'Rebobinando la sala de proyección…',
  'Desempolvando la biblioteca…',
  'Afinando la radio de a bordo…',
  'Trazando la carta estelar…',
  'Regando el potus del camarote…',
];

const ESTADOS = new Set(['pendiente', 'cargando', 'listo', 'error']);
const NBSP = ' ';

function ponEstilo() {
  if (document.querySelector('style[data-mkc]')) return;
  const s = document.createElement('style');
  s.dataset.mkc = '1';
  s.textContent = ESTILO;
  document.head.appendChild(s);
}

function reducido() {
  try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

// Fondo de estrellas en un canvas 2D (barato: ~150 puntos, 30 fps, se para al ocultar la pestaña).
function cieloEstrellado(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { parar() {} };
  const N = 150;
  const est = Array.from({ length: N }, () => ({
    x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(),
    f: Math.random() * 6.28, c: Math.random(),
  }));
  let raf = 0, ult = 0, vivo = true;
  const quieto = reducido();
  const dibuja = (ms) => {
    if (!vivo) return;
    raf = requestAnimationFrame(dibuja);
    if (ms - ult < 33 && !quieto) return;
    const dt = Math.min(0.1, (ms - ult) / 1000 || 0.016);
    ult = ms;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth | 0, h = canvas.clientHeight | 0;
    if (!w || !h) return;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h * 0.56, esc = Math.max(w, h) * 0.6;
    for (const s of est) {
      if (!quieto) {
        s.z -= dt * 0.035;
        if (s.z < 0.05) { s.z = 1; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; }
      }
      const px = cx + (s.x / s.z) * esc * 0.35, py = cy + (s.y / s.z) * esc * 0.35;
      if (px < -4 || py < -4 || px > w + 4 || py > h + 4) { s.z = 1; continue; }
      const b = Math.min(1, (1 - s.z) * 1.4) * (0.65 + 0.35 * Math.sin(ms * 0.002 + s.f));
      const r = 0.4 + (1 - s.z) * 1.3;
      ctx.fillStyle = s.c < 0.2 ? `rgba(127,214,255,${b})` : s.c < 0.45 ? `rgba(196,176,255,${b})` : `rgba(240,236,255,${b})`;
      ctx.beginPath(); ctx.arc(px, py, r, 0, 6.2832); ctx.fill();
    }
    if (quieto) { vivo = false; cancelAnimationFrame(raf); }
  };
  raf = requestAnimationFrame(dibuja);
  const vis = () => { if (document.hidden) { cancelAnimationFrame(raf); } else if (vivo) { ult = 0; raf = requestAnimationFrame(dibuja); } };
  document.addEventListener('visibilitychange', vis);
  return { parar() { vivo = false; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); } };
}

/** La luz que va y viene por la barra, dibujada una sola vez y con el procesador: ni programas ni trabajo para la tarjeta mientras prepara un viaje. */
function luzQuieta(barra) {
  const c = document.createElement('canvas'), W = c.width = 380, H = c.height = 6, ctx = c.getContext('2d', { willReadFrequently: true }); if (!ctx) return;
  const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#b59bff'); g.addColorStop(1, '#7fd6ff');
  ctx.fillStyle = g; ctx.fillRect(H / 2, 0, W - H, H); for (const x of [H / 2, W - H / 2]) { ctx.beginPath(); ctx.arc(x, H / 2, H / 2, 0, 6.2832); ctx.fill(); }
  barra.appendChild(c);
}
/** El título, copiado palabra a palabra de donde lo ha puesto la página: su degradado (`background-clip: text`) es otro programa. Si algo no se puede copiar, se queda como estaba. */
function tituloQuieto(h1) {
  h1.classList.remove('mkc-copiado'); h1.querySelector('canvas')?.remove();
  const caja = h1.getBoundingClientRect(), cs = getComputedStyle(h1), nodo = h1.firstChild, k = Math.min(2, devicePixelRatio || 1);
  const c = document.createElement('canvas'), W = c.width = Math.ceil(caja.width * k), H = c.height = Math.ceil((caja.height + 8) * k), ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx || !('letterSpacing' in ctx) || !W || nodo?.nodeType !== 3) return;
  ctx.scale(k, k); ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; ctx.letterSpacing = cs.letterSpacing;
  const g = ctx.fillStyle = ctx.createLinearGradient(0, 0, 0, caja.height), r = document.createRange(), alto = ctx.measureText('M').fontBoundingBoxAscent; g.addColorStop(0.1, '#fff'); g.addColorStop(0.95, '#b9a6ff');
  for (const m of nodo.data.matchAll(/\S+/g)) { r.setStart(nodo, m.index); r.setEnd(nodo, m.index + m[0].length); const d = r.getClientRects(); if (d.length !== 1) return; ctx.fillText(m[0], d[0].left - caja.left, d[0].top - caja.top + alto); }
  c.style.width = `${W / k}px`; c.style.height = `${H / k}px`; h1.append(c); h1.classList.add('mkc-copiado');
}
/** El mismo cielo, igual de quieto. */
function cieloQuieto(canvas) {
  const k = Math.min(1.5, devicePixelRatio || 1, 2200 / Math.max(1, innerWidth)), w = canvas.width = Math.round(innerWidth * k), h = canvas.height = Math.round(innerHeight * k);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }); if (!ctx) return;
  ctx.save(); ctx.translate(w * 0.5, h * 0.58); ctx.scale(w * 1.2, h * 0.9);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, '#1d1240'); g.addColorStop(0.46, '#0d0820'); g.addColorStop(0.78, '#07050f'); ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  for (let i = 0; i < 130; i++) {
    const z = Math.random(), c = Math.random(), b = (0.12 + 0.7 * z * z).toFixed(2);
    ctx.fillStyle = c < 0.2 ? `rgba(127,214,255,${b})` : c < 0.45 ? `rgba(196,176,255,${b})` : `rgba(240,236,255,${b})`;
    ctx.beginPath(); ctx.arc(Math.random() * w, Math.random() * h, (0.4 + z * 0.9) * k, 0, 6.2832); ctx.fill();
  }
}

/**
 * loadingScreen(container = document.body, opciones)
 * opciones: { titulo, antetitulo, texto, frases (array o false), pasos (bool, por defecto true), zIndex, t(clave, porDefecto),
 *             indeterminada (la de los viajes: la barra va y viene hasta que llegue un progreso, y sigue sin pedir programas), quieta (su cielo no se mueve: sin tarjeta gráfica,
 *             moverlo se lleva medio núcleo del procesador), retardo (ms: no se ve si se quita antes) }
 * Devuelve el controlador (métodos en inglés y en español, son los mismos).
 */
export function loadingScreen(container = document.body, opciones = {}) {
  ponEstilo();
  const t = typeof opciones.t === 'function' ? opciones.t : (k, d) => (window.Malkevnia?.i18n?.t?.(k, d) ?? d);
  const raiz = document.createElement('div');
  raiz.className = 'mkc' + (opciones.indeterminada ? ' mkc-indet' : '') + (opciones.quieta ? ' mkc-quieta' : '') + (opciones.retardo ? ' mkc-tarde' + (opciones.retardo > 600 ? '' : ' mkc-pronto') : '');
  if (opciones.retardo) raiz.style.setProperty('--mkc-retardo', `${opciones.retardo}ms`);
  raiz.setAttribute('role', 'dialog');
  raiz.setAttribute('aria-label', t('carga.aria', 'Cargando La Malkevnia'));
  if (opciones.zIndex != null) raiz.style.setProperty('--mkc-z', String(opciones.zIndex));
  const dentro = container && container !== document.body;
  if (dentro) {
    raiz.classList.add('mkc-dentro');
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
  }
  raiz.innerHTML = `
    <canvas class="mkc-estrellas" aria-hidden="true"></canvas>
    <div class="mkc-caja">
      <div class="mkc-eb"></div>
      <h1 class="mkc-titulo"></h1>
      <div class="mkc-barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i><b></b></div>
      <div class="mkc-fila"><span class="mkc-estado" aria-live="polite"></span><span class="mkc-pct">0${NBSP}%</span></div>
      <ol class="mkc-pasos" hidden></ol>
      <div class="mkc-frase" aria-hidden="true"></div>
      <button type="button" class="mkc-boton" hidden></button>
    </div>`;
  const $ = (s) => raiz.querySelector(s);
  const barra = $('.mkc-barra'), relleno = $('.mkc-barra i'), pct = $('.mkc-pct'), estadoEl = $('.mkc-estado');
  const fraseEl = $('.mkc-frase'), lista = $('.mkc-pasos'), boton = $('.mkc-boton');
  $('.mkc-eb').textContent = opciones.antetitulo ?? t('carga.antetitulo', 'La Malkevnia · Sistemas de a bordo');
  $('.mkc-titulo').textContent = opciones.titulo ?? t('carga.titulo', 'Encendiendo la nave');
  estadoEl.textContent = opciones.texto ?? t('carga.texto', 'Preparando los sistemas…');
  (container || document.body).appendChild(raiz);
  let cielo = null, tCielo = 0; const quietos = () => { cieloQuieto($('.mkc-estrellas')); luzQuieta(relleno); tituloQuieto($('.mkc-titulo')); }, otraVez = () => { if ($('.mkc-copiado')) tituloQuieto($('.mkc-titulo')); };
  if (!opciones.indeterminada) cielo = cieloEstrellado($('.mkc-estrellas')); else if (opciones.retardo > 600) tCielo = setTimeout(quietos, opciones.retardo / 2); else quietos();   // un viaje que se abre enseguida no llega a dibujarlos
  if (opciones.indeterminada) addEventListener('resize', otraVez);

  // ---- frases que rotan mientras carga
  const frases = opciones.frases === false ? [] : (Array.isArray(opciones.frases) ? opciones.frases : FRASES);
  let fraseI = Math.floor(Math.random() * Math.max(1, frases.length)), fraseTimer = 0;
  const siguienteFrase = () => {
    if (!frases.length) return;
    fraseEl.classList.add('mkc-oculta');
    setTimeout(() => { fraseI = (fraseI + 1) % frases.length; fraseEl.textContent = frases[fraseI]; fraseEl.classList.remove('mkc-oculta'); }, 450);
  };
  if (frases.length) { fraseEl.textContent = frases[fraseI]; fraseTimer = setInterval(siguienteFrase, 2600); }

  // ---- progreso (manual o calculado con los pasos), animado y sin retroceder
  const pasos = new Map();
  let manual = null, objetivo = 0, mostrado = 0, escrito = -1, raf = 0, ultimo = 0, vivo = true;
  const deLosPasos = () => {
    if (!pasos.size) return 0;
    let s = 0;
    for (const p of pasos.values()) s += p.e === 'listo' || p.e === 'error' ? 1 : p.e === 'cargando' ? 0.4 : 0;
    return s / pasos.size;
  };
  const recalcula = () => {
    const v = manual != null ? manual : deLosPasos();
    objetivo = Math.max(objetivo, Math.min(1, Math.max(0, v)));
    if (!raf && vivo) { ultimo = performance.now(); raf = requestAnimationFrame(anima); }
  };
  const pinta = () => {
    relleno.style.transform = `scaleX(${mostrado.toFixed(4)})`;
    const n = Math.round(mostrado * 100); if (n === escrito) return; escrito = n;
    pct.textContent = `${n}${NBSP}%`;
    barra.setAttribute('aria-valuenow', String(n));
  };
  function anima(ms) {
    const dt = Math.min(0.1, (ms - ultimo) / 1000); ultimo = ms;
    mostrado += (objetivo - mostrado) * (1 - Math.exp(-dt * (reducido() ? 60 : 7)));
    if (Math.abs(objetivo - mostrado) < 0.0015) mostrado = objetivo;
    pinta();
    raf = mostrado === objetivo ? 0 : requestAnimationFrame(anima);
  }

  const api = {
    el: raiz,
    get progress() { return objetivo; },
    /** Todavía no se ha visto: está en su `retardo`. */
    get escondida() { const s = getComputedStyle(raiz); return s.visibility === 'hidden' || s.opacity === '0'; },
    /** p en 0..1; texto opcional para la línea de estado */
    setProgress(p, texto) { if (opciones.indeterminada) raiz.classList.add('mkc-avance'); manual = Number(p) || 0; if (texto != null) api.setLabel(texto); recalcula(); return api; },
    setLabel(texto) { const s = String(texto ?? ''); if (estadoEl.textContent !== s) estadoEl.textContent = s; return api; },
    setTitle(texto) { $('.mkc-titulo').textContent = String(texto ?? ''); otraVez(); return api; },
    /** Registra un sistema que se está cargando (se ve como una pastilla con su estado). */
    paso(id, texto) {
      id = String(id);
      let p = pasos.get(id);
      if (!p) {
        const li = document.createElement('li');
        li.innerHTML = '<i></i><span></span>';
        li.dataset.e = 'pendiente';
        lista.appendChild(li);
        lista.hidden = opciones.pasos === false;
        p = { li, e: 'pendiente' };
        pasos.set(id, p);
      }
      p.li.querySelector('span').textContent = texto ?? id;
      p.texto = texto ?? id;
      recalcula();
      return api;
    },
    /** estado: 'cargando' | 'listo' | 'error' (o 'pendiente') */
    estado(id, estado) {
      id = String(id);
      if (!pasos.has(id)) api.paso(id, id);
      const p = pasos.get(id);
      p.e = ESTADOS.has(estado) ? estado : 'cargando';
      p.li.dataset.e = p.e;
      p.li.title = p.e === 'error' ? t('carga.error', 'No ha arrancado; la nave sigue sin él') : '';
      if (p.e === 'cargando') api.setLabel(`${p.texto}…`);
      if (p.e === 'error') api.setLabel(`${p.texto}: ${t('carga.fallo', 'con fallos')}`);
      recalcula();
      return api;
    },
    /** Sigue promesas: track(promesa) o track([{ id, texto, promesa }, …]). Resuelve con Promise.allSettled. */
    track(tareas, texto) {
      const arr = Array.isArray(tareas) ? tareas : [{ promesa: tareas, texto }];
      return Promise.allSettled(arr.map((x, i) => {
        const tarea = x && typeof x.then === 'function' ? { promesa: x } : x;
        const id = tarea.id ?? `tarea-${pasos.size + i}`;
        api.paso(id, tarea.texto ?? texto ?? id);
        api.estado(id, 'cargando');
        return Promise.resolve(tarea.promesa).then(
          (v) => { api.estado(id, 'listo'); return v; },
          (e) => { api.estado(id, 'error'); throw e; });
      }));
    },
    /** Engancha un THREE.LoadingManager (o cualquier objeto con onProgress/onLoad). */
    attachManager(gestor) {
      if (!gestor) return api;
      const prev = gestor.onProgress;
      gestor.onProgress = (url, cargados, total) => { api.setProgress(total ? cargados / total : 0); prev?.(url, cargados, total); };
      return api;
    },
    /** Enseña un botón y espera a que lo pulsen (sirve como gesto de usuario para el audio). onStart se llama dentro del clic. */
    waitForStart({ texto, label, onStart } = {}) {
      boton.textContent = texto ?? label ?? t('carga.embarcar', 'Embarcar');
      boton.hidden = false;
      fraseEl.hidden = true;
      api.setProgress(1, t('carga.lista', 'Todo listo. La nave te espera.'));
      setTimeout(() => boton.focus({ preventScroll: true }), 50);
      return new Promise((resolve) => {
        const ir = (ev) => {
          ev?.preventDefault?.();
          boton.removeEventListener('click', ir);
          boton.disabled = true;
          try { onStart?.(); } catch (e) { console.error(e); }
          resolve();
        };
        boton.addEventListener('click', ir);
      });
    },
    /** Un enlace discreto debajo de todo («Entrar sin cinemática», «Cancelar»…). Devuelve quitar(). */
    addLink(texto, fn) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'mkc-enlace'; b.textContent = texto;
      b.addEventListener('click', () => fn?.());
      $('.mkc-caja').appendChild(b);
      return () => b.remove();
    },
    /** Funde y quita la pantalla. Resuelve cuando ya no se ve. */
    hide({ duracion = 700, quitar = true } = {}) {
      if (!raiz.isConnected) return Promise.resolve();
      if (quitar && api.escondida) { api.dispose(); return Promise.resolve(); }   // nadie la ha visto aún
      objetivo = Math.max(objetivo, manual != null ? manual : deLosPasos());
      raiz.style.setProperty('--mkc-fade', `${duracion}ms`);
      raiz.classList.add('mkc-fuera');
      return new Promise((resolve) => setTimeout(() => { if (quitar) api.dispose(); resolve(); }, reducido() ? 0 : duracion));
    },
    show() { raiz.classList.remove('mkc-fuera'); if (!raiz.isConnected) (container || document.body).appendChild(raiz); return api; },
    dispose() {
      vivo = false;
      cancelAnimationFrame(raf); raf = 0;
      clearInterval(fraseTimer);
      clearTimeout(tCielo); cielo?.parar(); removeEventListener('resize', otraVez);
      raiz.remove();
    },
  };
  // nombres del contrato de la nave unificada y alias en español
  api.progreso = (p, texto) => api.setProgress(p, texto);
  api.texto = api.setLabel;
  api.titulo = api.setTitle;
  api.seguir = api.track;
  api.gestor = api.attachManager;
  api.esperarInicio = api.waitForStart;
  api.enlace = api.addLink;
  api.terminar = (o) => api.hide(o);
  api.mostrar = api.show;
  api.destruir = api.dispose;
  pinta();
  return api;
}

/** Contrato de la nave unificada: crearCarga({ titulo, contenedor, … }) */
export function crearCarga(opciones = {}) {
  return loadingScreen(opciones.contenedor || document.body, opciones);
}

/**
 * Envuelve la carga de cualquier módulo: enseña la pantalla, ejecuta fn(carga) y la quita al acabar.
 *   const sala = await conCarga(() => import('./sala-cine/sala-cine.js'), { titulo: 'Sala de proyección' });
 */
export async function conCarga(fn, opciones = {}) {
  const carga = loadingScreen(opciones.contenedor || document.body, opciones);
  try {
    const r = await fn(carga);
    carga.setProgress(1);
    await carga.hide();
    return r;
  } catch (e) {
    carga.setLabel(opciones.textoError ?? 'No se ha podido cargar. Prueba a recargar la página.');
    throw e;
  }
}

export default loadingScreen;
