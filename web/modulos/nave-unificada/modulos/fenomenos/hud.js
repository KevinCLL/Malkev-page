// hud.js · avisos en español, panel de clima espacial, medidores y efectos de pantalla en DOM (sin Three.js)
// Capas: .fx-hud (avisos, panel) y .fx-luz (destello, tinte y estática, que suman luz), ambas con z-index 5 (capa HUD del contrato).
// Posición configurable con variables CSS en el contenedor: --fx-x, --fx-top y --fx-ancho (avisos); --fx-panel-top, --fx-panel-right,
// --fx-panel-bottom y --fx-panel-left (panel). Con `modo` 'vuelo' o 'universo' ocupa los huecos libres de los HUD de esos modos de la nave.

// Lo difuso, ya dibujado (paseo-espacial/pruebas/dibujos/dibujos.py): cada sombra, desenfoque o filtro es un programa que el navegador prepara al pintarlo por primera vez, con la imagen
// parada. Por lo mismo el filete de los paneles es un outline: con un borde translúcido, un fondo y esquinas redondas, cada caja se pinta en una imagen aparte y con cuatro muestras.
const DIB = {
  alarma: 'iVBORw0KGgoAAAANSUhEUgAAACEAAAAhCAYAAABX5MJvAAACOElEQVR42q1Yy3LDMAhEWGly6Q/3E/q7vSStJXpBnjUBPZp6hlEs27BCy0NJ8vFJE1eanJPJudOVJw2ngXH7LDIsKyCSMyZnvmdIjFHR72QGhGeYzb0HxhpvUs2zJyDZAZAcACgemMh41XeqeXbamtzxQDO6qTCMbN5Hxc14gbHA/JNHcgdAM57N2CTyRAHZAXDR9yoASEQkOdgKBsMXkAxg2AFRwfhORD8qFugpijxOWABvKjsRfekoQbi1RWQiuqr0eHNwInV40EA8iOgO+yoOENRTFexNgSBXqgeCAkI2T+wKAAk2AtEWcofFtO/Z8CIEgaT8clguTuyjDoH7BxG9g85iST2KjqyeqIE7I0+Q2RZL5lN4j6Jjc8gkJt5tymbn/c0BcXiCnTpgwUjA6t5ohYMsS0SUOABgf0tQmKRTtMRww9N7eGK2fyCnKs4+6+rllbo/6CvS4iJCEKvujPqO2e08QEgARCCp9HqJXgOUOqX8sJc7xotJLF7UjHqRBBU0zLY5YDdWw6z33ImCqBdhSHhRtiXPE9X0A1cdN9PEzNQOhu+jtB+CqNAPXLUa3gf761Xjm9p4mPT/BAIVVdhDVhBJgWygbLafyET0rXpsm3csJDuRUYGQOH/RarjSWT2gu7K8oGg7rDL0UPljj1kCYrrRkYIqKQbEq932MDpQYTUgOMgbo3NHXTl3kBP7qZM9V09gLoDoGCiOi+WFs2hU9ocHYu/MKBMARmV96VQ+c7z/t/8nfgHm5XMsPQsEmQAAAABJRU5ErkJggg==',
  luz: 'iVBORw0KGgoAAAANSUhEUgAAACAAAAABCAYAAAC/iqxnAAAAHElEQVR42mP8+Po/AwMDAwcUcyKxsfGJUUOSHgCoawPc1DTKKgAAAABJRU5ErkJggg==',
};
const img = k => `url(data:image/png;base64,${DIB[k]})`;

const CSS = `
.fx-hud{position:absolute;inset:0;pointer-events:none;z-index:5;overflow:hidden;font-family:"Exo 2","Jura",system-ui,sans-serif;color:#ece6ff;
  --fx-info:#b59bff;--fx-prec:#ffcf6a;--fx-pel:#ff7a8a;--fx-bg:rgba(14,9,30,.74);--fx-borde:rgba(181,155,255,.32)}
.fx-hud.fx-fijo{position:fixed}
.fx-ef,.fx-luz{position:absolute;inset:0;pointer-events:none}
.fx-pase .fx-ef{display:none}   /* los pinta el postproceso (pase.js) */
.fx-luz{z-index:5;overflow:hidden;mix-blend-mode:screen;display:none}
.fx-luz.fx-fijo{position:fixed}
.fx-luz.fx-on{display:block}
.fx-ef>div,.fx-luz>div,.fx-luz>canvas{position:absolute;inset:0;opacity:0;will-change:opacity}
.fx-estatica{width:100%;height:100%}
.fx-banda{position:absolute;left:-4%;right:-4%;height:3%;opacity:0;backdrop-filter:hue-rotate(28deg) saturate(1.35) brightness(1.25);-webkit-backdrop-filter:hue-rotate(28deg) saturate(1.35) brightness(1.25);background:rgba(127,214,255,.05)}
.fx-avisos{position:absolute;left:var(--fx-x,50%);top:var(--fx-top,calc(14px + env(safe-area-inset-top,0px)));transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;align-items:center;width:var(--fx-ancho,min(460px,calc(100% - 32px)))}
.fx-aviso{position:relative;display:flex;gap:12px;align-items:center;width:100%;box-sizing:border-box;padding:10px 14px 10px 12px;border-radius:12px;background:var(--fx-bg);outline:1px solid var(--fx-borde);outline-offset:-1px;
  transform:translateY(-10px);opacity:0;transition:transform .45s cubic-bezier(.2,.8,.2,1),opacity .45s;--c:var(--fx-info)}
.fx-aviso.fx-on{transform:none;opacity:1}
.fx-aviso.fx-prec{--c:var(--fx-prec);outline-color:rgba(255,207,106,.45)}
.fx-aviso.fx-pel{--c:var(--fx-pel);outline-color:rgba(255,122,138,.55)}
.fx-aviso.fx-pel::before{content:"";position:absolute;inset:-24px;border:0 solid transparent;border-image:${img('alarma')} 16/48px;pointer-events:none;animation:fx-latido 1.1s ease-in-out infinite}
@keyframes fx-latido{0%,100%{opacity:0}50%{opacity:1}}
.fx-ico{flex:0 0 34px;height:34px;border-radius:50%;display:grid;place-items:center;color:var(--c);position:relative}
.fx-ico::before{content:"";position:absolute;inset:-14px;background:radial-gradient(closest-side,color-mix(in srgb,var(--c) 14%,transparent) 0,color-mix(in srgb,var(--c) 14%,transparent) calc(100% - 14px),color-mix(in srgb,var(--c) 4.5%,transparent) calc(100% - 7px),transparent)}   /* el disco y su halo en un solo degradado, que de cuatro paradas no pasa: con más, Chrome compila otro programa */
.fx-ico svg{width:20px;height:20px;will-change:transform}   /* en su propia capa: los trazos de un SVG obligan a pintar con cuatro muestras todo lo que vaya en la suya */
.fx-txt{min-width:0;flex:1}
.fx-tit{font:600 11px "JetBrains Mono",ui-monospace,monospace;letter-spacing:.16em;text-transform:uppercase;color:var(--c)}
.fx-msg{font:500 14px/1.35 "Exo 2","Jura",system-ui,sans-serif;color:#f1ebff;margin-top:2px}
.fx-cta{flex:0 0 auto;font:600 18px "JetBrains Mono",ui-monospace,monospace;color:var(--c);min-width:38px;text-align:right;font-variant-numeric:tabular-nums}
.fx-panel{position:absolute;right:var(--fx-panel-right,max(16px,env(safe-area-inset-right,0px)));left:var(--fx-panel-left,auto);top:var(--fx-panel-top,34%);bottom:var(--fx-panel-bottom,auto);width:min(230px,42vw);padding:10px 12px;border-radius:12px;
  background:var(--fx-bg);outline:1px solid var(--fx-borde);outline-offset:-1px;opacity:0;transform:translateX(12px);transition:opacity .5s,transform .5s}
.fx-panel.fx-on{opacity:1;transform:none}
.fx-ph{font:600 11px "JetBrains Mono",ui-monospace,monospace;letter-spacing:.2em;color:#a99cd6;text-transform:uppercase;display:flex;justify-content:space-between}
.fx-it{display:flex;gap:9px;align-items:flex-start;margin-top:9px}
.fx-it .fx-ico{flex-basis:26px;height:26px}
.fx-it .fx-ico svg{width:15px;height:15px}
.fx-in{font:600 13px "Exo 2","Jura",system-ui,sans-serif;color:#f1ebff;line-height:1.2}
.fx-is{font:400 12px "JetBrains Mono",ui-monospace,monospace;color:#a99cd6;margin-top:2px}
.fx-bar{height:4px;border-radius:2px;background:rgba(170,140,255,.16);margin-top:5px}
.fx-bar i{display:block;height:100%;width:0;background:${img('luz')} 0 0/100% 100% no-repeat,var(--c,#b59bff);border-radius:2px;transition:width .25s}
.fx-med{margin-top:10px}
.fx-ml{display:flex;justify-content:space-between;font:500 12px "JetBrains Mono",ui-monospace,monospace;color:#cbbff0}
.fx-hud.fx-interf .fx-avisos,.fx-hud.fx-interf .fx-panel{animation:fx-tiembla .09s steps(2) infinite}
@keyframes fx-tiembla{0%{transform:translate(calc(-50% + var(--fx-dx,0px)),var(--fx-dy,0px));opacity:1}100%{transform:translate(calc(-50% - var(--fx-dx,0px)),0);opacity:.8}}
.fx-hud.fx-interf .fx-panel{animation-name:fx-tiembla2}
@keyframes fx-tiembla2{0%{transform:translate(var(--fx-dx,0px),var(--fx-dy,0px))}100%{transform:translate(calc(0px - var(--fx-dx,0px)),0)}}
@media (max-width:640px),(max-height:480px){.fx-aviso:not(:last-child){display:none}}
@media (max-width:640px){.fx-panel{top:var(--fx-panel-top,auto);bottom:var(--fx-panel-bottom,calc(150px + env(safe-area-inset-bottom,0px)));width:min(200px,46vw)}.fx-msg{font-size:13px}}
/* vuelo libre: los mismos tres repartos que su HUD (normal; ventana estrecha; apaisada y baja). «Volver a la nave» y el objetivo quedan a la derecha */
.fx-hud[data-modo="vuelo"]{--fx-ancho:min(460px,calc(100% - 440px));--fx-x:min(50%,calc(100% - 274px - var(--fx-ancho) / 2));--fx-top:calc(14px + env(safe-area-inset-top,0px));--fx-panel-top:clamp(191px,34%,calc(100% - 384px))}
.fx-hud[data-modo="vuelo"] .fx-panel{box-sizing:border-box;width:250px}
.fx-hud[data-modo="universo"]{--fx-panel-top:calc(74px + env(safe-area-inset-top,0px));--fx-panel-right:auto;--fx-panel-left:max(18px,env(safe-area-inset-left,0px))}
@media (max-width:759px) and (orientation:portrait),(max-width:759px) and (min-height:500px){
  .fx-hud[data-modo="vuelo"]{--fx-x:50%;--fx-ancho:min(420px,calc(100% - 32px));--fx-top:calc(214px + env(safe-area-inset-top,0px));--fx-panel-top:calc(75px + env(safe-area-inset-top,0px));--fx-panel-bottom:auto;--fx-panel-right:auto;--fx-panel-left:max(16px,env(safe-area-inset-left,0px))}
  .fx-hud[data-modo="vuelo"] .fx-panel{width:min(230px,calc(100% - 216px))}}
@media (max-height:499px) and (orientation:landscape){
  .fx-hud[data-modo="vuelo"]{--fx-x:50%;--fx-ancho:min(420px,calc(100% - 416px));--fx-top:calc(56px + env(safe-area-inset-top,0px));--fx-panel-top:calc(76px + env(safe-area-inset-top,0px));--fx-panel-bottom:auto;--fx-panel-right:auto;--fx-panel-left:max(16px,env(safe-area-inset-left,0px))}
  .fx-hud[data-modo="vuelo"] .fx-panel{width:184px}}
@media (max-height:499px) and (orientation:landscape) and (max-width:759px){
  .fx-hud[data-modo="vuelo"]{--fx-ancho:min(420px,calc(100% - 224px));--fx-x:calc(max(16px,env(safe-area-inset-left,0px)) + var(--fx-ancho) / 2);--fx-panel-top:calc(130px + env(safe-area-inset-top,0px))}
  .fx-hud[data-modo="vuelo"] .fx-panel{width:216px}}
@media (max-width:759px),(max-height:499px) and (orientation:landscape){
  .fx-hud[data-modo="vuelo"] .fx-ph,.fx-hud[data-modo="vuelo"] .fx-med{display:none}
  .fx-hud[data-modo="vuelo"] .fx-panel{padding:0 10px 8px}
  .fx-hud[data-modo="vuelo"] .fx-panel:not(:has(.fx-it)){opacity:0}}
@media (max-height:499px) and (orientation:landscape) and (min-width:760px){
  .fx-hud[data-modo="vuelo"] .fx-med[data-c="nucleo:escudos"]{display:block}
  .fx-hud[data-modo="vuelo"] .fx-panel.fx-on:has([data-c="nucleo:escudos"]){opacity:1}}
@media (max-width:880px){
  .fx-hud[data-modo="universo"]{--fx-top:calc(146px + env(safe-area-inset-top,0px));--fx-panel-top:calc(66px + env(safe-area-inset-top,0px));--fx-panel-bottom:auto}
  .fx-hud[data-modo="universo"] .fx-ph,.fx-hud[data-modo="universo"] .fx-med{display:none}
  .fx-hud[data-modo="universo"] .fx-panel{width:min(250px,66vw);padding-top:2px}}
@media (max-height:480px){
  .fx-hud[data-modo="universo"]{--fx-top:calc(88px + env(safe-area-inset-top,0px));--fx-ancho:min(380px,calc(100% - 390px));--fx-x:calc(100% - 16px - min(190px,50% - 195px));--fx-panel-top:calc(14px + env(safe-area-inset-top,0px));--fx-panel-left:auto;--fx-panel-right:max(16px,env(safe-area-inset-right,0px))}
  .fx-hud[data-modo="universo"] .fx-med:not([data-c="nucleo:escudos"]){display:none}}
@media (prefers-reduced-motion:reduce){.fx-aviso{transition:none}.fx-hud.fx-interf .fx-avisos,.fx-hud.fx-interf .fx-panel{animation:none}}
`;

const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICONOS = {
  asteroides: P('<path d="M8 3.5l6-.5 5 4 1.5 6-3 6.5-7 1.5-5.5-4L3 10z"/><circle cx="10" cy="10" r="1.6"/><circle cx="15" cy="14.5" r="1.1"/>'),
  cometa: P('<circle cx="16.5" cy="7.5" r="3"/><path d="M14 10L4 20M13 8.2L5 13M15.8 10.5L10.5 19"/>'),
  nebulosa: P('<path d="M6.5 18a4 4 0 0 1-.6-7.95A5.5 5.5 0 0 1 16.6 8.6 4.5 4.5 0 1 1 17.5 18z"/><path d="M9 14.5h6" opacity=".6"/>'),
  pulsar: P('<circle cx="12" cy="12" r="2.2"/><path d="M12 2v5M12 17v5M5.5 5.5l2.3 2.3M16.2 16.2l2.3 2.3" /><path d="M3 12h3M18 12h3" opacity=".5"/>'),
  erupcion: P('<circle cx="10" cy="14" r="5"/><path d="M14.5 10.5c2-3 5-3.5 6.5-2.5-1 .3-2.6 1.4-3 3.2M10 6V3.5M4.3 8.3L2.8 6.8M3 14H1.5"/>'),
  tormenta: P('<path d="M13 2L5 13.5h6L10 22l9-12.5h-6.2z"/>'),
  chatarra: P('<path d="M3.5 11.5L8.6 4l4.6 2.6-2 3.4 1.8 2-4.4 5.6z"/><path d="M16 9.6l4.6 1.8-.2 6.2-5.6 2.6-2.4-3.2 2.4-2.4-1-2z"/><path d="M4.8 20.2h.01M9.4 21h.01M17.6 4.6l1.4-1M21 7.4h.01"/>'),
  aviso: P('<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4.5M12 17.5v.5"/>'),
  escudo: P('<path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z"/>'),
};
const FASES = { cargando: 'Calculando trayectoria…', aviso: 'Aproximación', activo: 'En curso', disipando: 'Disipándose' };
const NIVEL_CLASE = { info: '', precaucion: 'fx-prec', peligro: 'fx-pel' };
const COLOR_NIVEL = { info: 'var(--fx-info)', precaucion: 'var(--fx-prec)', peligro: 'var(--fx-pel)' };

function hexCss(c) { // THREE.Color lineal → css sRGB aproximado
  const g = (x) => Math.round(255 * Math.min(1, Math.max(0, x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055)));
  return `rgb(${g(c.r)},${g(c.g)},${g(c.b)})`;
}

export function crearHUD({ contenedor, efectosDOM = true, tipos = [], modo = null }) {
  if (!document.querySelector('style[data-fx-hud]')) { const st = document.createElement('style'); st.dataset.fxHud = '1'; st.textContent = CSS; document.head.appendChild(st); }
  const fijo = contenedor === document.body;
  if (!fijo && getComputedStyle(contenedor).position === 'static') contenedor.style.position = 'relative';
  const root = document.createElement('div'); root.className = 'fx-hud' + (fijo ? ' fx-fijo' : '');
  root.setAttribute('aria-live', 'polite'); if (modo) root.dataset.modo = modo;
  // Las capas que suman luz van en un hermano del HUD: mix-blend-mode solo se mezcla con el lienzo si no hay otro contexto de apilamiento en medio.
  const luz = document.createElement('div'); luz.className = 'fx-luz' + (fijo ? ' fx-fijo' : ''); luz.setAttribute('aria-hidden', 'true');
  luz.innerHTML = '<div class="fx-tinte"></div><canvas class="fx-estatica" width="320" height="180"></canvas><div class="fx-flash"></div>';
  root.innerHTML = `<div class="fx-ef"><div class="fx-vineta"></div><i class="fx-banda"></i><i class="fx-banda"></i><i class="fx-banda"></i></div>
    <div class="fx-avisos"></div><div class="fx-panel"><div class="fx-ph"><span>Clima espacial</span><span class="fx-pc"></span></div><div class="fx-items"></div><div class="fx-meds"></div></div>`;
  contenedor.append(luz, root);
  const $ = (s) => root.querySelector(s) || luz.querySelector(s);
  const ef = { tinte: $('.fx-tinte'), est: $('.fx-estatica'), vin: $('.fx-vineta'), flash: $('.fx-flash'), bandas: [...root.querySelectorAll('.fx-banda')] };
  const avisosEl = $('.fx-avisos'), panel = $('.fx-panel'), items = $('.fx-items'), meds = $('.fx-meds'), pc = $('.fx-pc');
  const nombres = Object.fromEntries(tipos.map((t) => [t.id, t.nombre]));
  let usarDOM = efectosDOM;

  // ruido de estática (se redibuja pocas veces por segundo y solo con interferencia)
  const EW = 320, EH = 180, eg = ef.est.getContext('2d', { willReadFrequently: true }); const img = eg.createImageData(EW, EH);
  function pintarEstatica() {   // interferencia analógica: trazos horizontales con filas más y menos cargadas, no un mosaico de píxeles
    const d = img.data; let g = 0.1, i = 0;
    for (let y = 0; y < EH; y++) {
      if (Math.random() < 0.12) g = 0.05 + Math.pow(Math.random(), 4) * 0.95;
      let v = 0, queda = 0;
      for (let x = 0; x < EW; x++, i += 4) {
        if (queda-- <= 0) { queda = 1 + (Math.random() * (g > 0.4 ? 14 : 4)) | 0; v = Math.random() < 0.45 ? 0 : Math.random() * 255 * g; }
        d[i] = v * 0.78; d[i + 1] = v * 0.86; d[i + 2] = v; d[i + 3] = 255;
      }
    }
    eg.putImageData(img, 0, 0);
  }

  /* --- avisos */
  const avisos = new Map(); // clave → { el, t, dur, cuenta, inicio, texto }
  function aviso({ clave, titulo = 'Aviso', texto = '', nivel = 'info', duracion = 4.5, cuenta, tipo }) {
    let a = avisos.get(clave);
    if (!a) {
      const el = document.createElement('div'); el.className = 'fx-aviso';
      el.innerHTML = `<div class="fx-ico"></div><div class="fx-txt"><div class="fx-tit"></div><div class="fx-msg"></div></div><div class="fx-cta"></div>`;
      avisosEl.appendChild(el);
      a = { el, tit: el.querySelector('.fx-tit'), msg: el.querySelector('.fx-msg'), cta: el.querySelector('.fx-cta'), ico: el.querySelector('.fx-ico') };
      avisos.set(clave, a);
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('fx-on')));
      // como mucho 3 a la vista
      if (avisos.size > 3) { const [k] = avisos.keys(); quitarAviso(k, true); }
    }
    a.el.className = 'fx-aviso ' + (a.el.classList.contains('fx-on') ? 'fx-on ' : '') + (NIVEL_CLASE[nivel] || '');
    a.ico.innerHTML = ICONOS[tipo] || ICONOS[nivel === 'info' ? 'aviso' : 'aviso'];
    if (a.tit.textContent !== titulo) a.tit.textContent = titulo;
    a.texto = texto; a.msg.textContent = texto.replace('{cuenta}', cuenta != null ? Math.ceil(cuenta) + ' s' : '');
    a.t = 0; a.dur = Math.max(duracion, cuenta != null ? cuenta + 1.2 : 0); a.cuenta = cuenta; a.saliendo = false;
    a.cta.textContent = cuenta != null && !texto.includes('{cuenta}') ? Math.ceil(cuenta) + ' s' : '';
  }
  function quitarAviso(clave, inmediato = false) {
    const a = avisos.get(clave); if (!a) return;
    avisos.delete(clave);
    if (inmediato) { a.el.remove(); return; }
    a.el.classList.remove('fx-on'); setTimeout(() => a.el.remove(), 480);
  }

  /* --- panel de activos */
  const filas = new Map(); let firma = '';
  function activos(lista) {
    const f = lista.map((x) => x.id + x.fase + Math.round((x.intensidad || 0) * 20) + (x.texto || '')).join('|');
    if (f === firma) return; firma = f;
    panel.classList.toggle('fx-on', lista.length > 0 || medidores.size > 0);
    pc.textContent = lista.length ? String(lista.length) : '';
    const vistos = new Set();
    for (const x of lista) {
      vistos.add(x.id);
      let r = filas.get(x.id);
      if (!r) {
        const el = document.createElement('div'); el.className = 'fx-it';
        el.innerHTML = `<div class="fx-ico">${ICONOS[x.tipo] || ICONOS.aviso}</div><div class="fx-txt"><div class="fx-in"></div><div class="fx-is"></div><div class="fx-bar"><i></i></div></div>`;
        items.appendChild(el);
        r = { el, n: el.querySelector('.fx-in'), s: el.querySelector('.fx-is'), b: el.querySelector('.fx-bar i') };
        filas.set(x.id, r);
      }
      const nom = x.nombre || nombres[x.tipo] || x.tipo; if (r.n.textContent !== nom) r.n.textContent = nom;
      const sub = x.texto || FASES[x.fase] || x.fase || ''; if (r.s.textContent !== sub) r.s.textContent = sub;
      r.el.style.setProperty('--c', x.fase === 'activo' ? 'var(--fx-prec)' : 'var(--fx-info)');
      r.b.style.width = Math.round(Math.max(0, Math.min(1, x.intensidad || 0)) * 100) + '%';
    }
    for (const [id, r] of filas) if (!vistos.has(id)) { r.el.remove(); filas.delete(id); }
  }

  /* --- medidores */
  const medidores = new Map();
  function medidor(clave, valor, o = {}) {
    let m = medidores.get(clave);
    if (valor == null) { if (m) { m.el.remove(); medidores.delete(clave); panel.classList.toggle('fx-on', filas.size > 0 || medidores.size > 0); } return; }
    if (!m) {
      const el = document.createElement('div'); el.className = 'fx-med'; el.dataset.c = clave;
      el.innerHTML = `<div class="fx-ml"><span></span><b></b></div><div class="fx-bar"><i></i></div>`;
      m = { el, l: el.querySelector('span'), v: el.querySelector('b'), b: el.querySelector('i'), orden: o.orden ?? 0, ultimo: -1 };
      medidores.set(clave, m);
      const orden = [...medidores.values()].sort((a, b) => a.orden - b.orden); orden.forEach((x) => meds.appendChild(x.el));
      panel.classList.add('fx-on');
    }
    const et = o.etiqueta || clave; if (m.l.textContent !== et) m.l.textContent = et;
    const v = Math.max(0, Math.min(1, valor)); const pct = Math.round(v * 100);
    if (pct !== m.ultimo) { m.ultimo = pct; m.v.textContent = o.formato ? o.formato(v) : pct + ' %'; m.b.style.width = pct + '%'; }
    if (o.color) m.el.style.setProperty('--c', o.color);
  }

  /* --- efectos */
  let estT = 0, vis = true;
  const ultimo = { f: -1, t: -1, v: -1, e: -1 };
  function update(dt, efectos) {
    // avisos con cuenta atrás y caducidad
    for (const [k, a] of avisos) {
      a.t += dt;
      if (a.cuenta != null) {
        const rest = Math.max(0, a.cuenta - a.t); const s = Math.ceil(rest) + ' s';
        if (a.texto.includes('{cuenta}')) { const m = rest ? a.texto.replace('{cuenta}', s) : a.texto.replace('en {cuenta}', 'ahora'); if (a.msg.textContent !== m) a.msg.textContent = m; }
        else if (a.cta.textContent !== s) a.cta.textContent = rest > 0 ? s : '';
      }
      if (a.t > a.dur && !a.saliendo) { a.saliendo = true; quitarAviso(k); }
    }
    if (!efectos) return;
    const i = efectos.interferencia || 0;
    root.classList.toggle('fx-interf', i > 0.08);
    if (i > 0.08) { root.style.setProperty('--fx-dx', (Math.random() * 6 * i).toFixed(1) + 'px'); root.style.setProperty('--fx-dy', (Math.random() * 3 * i).toFixed(1) + 'px'); }
    if (!usarDOM) { if (ultimo.dom !== false) { ultimo.dom = false; ultimo.f = ultimo.t = ultimo.v = ultimo.e = -1; for (const k of ['tinte', 'est', 'vin', 'flash']) ef[k].style.opacity = 0; ef.bandas.forEach((b) => (b.style.opacity = 0)); luz.classList.remove('fx-on'); } return; }
    ultimo.dom = true;
    const d = efectos.destello;
    const fo = Math.min(1, d.intensidad * 0.9);
    if (Math.abs(fo - ultimo.f) > 0.01) { ultimo.f = fo; ef.flash.style.opacity = fo.toFixed(3); ef.flash.style.background = hexCss(d.color); }
    const t = efectos.tinte; const to = Math.min(0.5, t.intensidad * 0.4);
    if (Math.abs(to - ultimo.t) > 0.005) { ultimo.t = to; ef.tinte.style.opacity = to.toFixed(3); ef.tinte.style.background = `radial-gradient(ellipse at center, transparent 20%, ${hexCss(t.color)} 120%)`; }
    const v = efectos.vineta; const vo = Math.min(1, v.intensidad);
    if (Math.abs(vo - ultimo.v) > 0.01) { ultimo.v = vo; ef.vin.style.opacity = vo.toFixed(3); ef.vin.style.background = `radial-gradient(ellipse at center, transparent 45%, ${hexCss(v.color)} 130%)`; }
    const eo = Math.min(0.5, i * 0.5);
    if (eo > 0.01) { estT += dt; if (estT > 0.05) { estT = 0; pintarEstatica(); } }
    if (Math.abs(eo - ultimo.e) > 0.01) { ultimo.e = eo; ef.est.style.opacity = eo.toFixed(3); }
    const hay = fo > 0.01 || to > 0.005 || eo > 0.01; if (hay !== ultimo.luz) { ultimo.luz = hay; luz.classList.toggle('fx-on', hay); }   // la mezcla solo cuesta mientras hay algo que pintar
    ef.bandas.forEach((b, k) => {
      if (i > 0.25 && Math.random() < i * 0.6) { b.style.opacity = '1'; b.style.top = (Math.random() * 96).toFixed(1) + '%'; b.style.height = (1 + Math.random() * 5 * i).toFixed(1) + '%'; b.style.transform = `translateX(${((Math.random() - 0.5) * 30 * i).toFixed(1)}px)`; }
      else b.style.opacity = '0';
    });
  }

  return {
    root, aviso, quitarAviso, activos, medidor, update,
    usarPase(si) { usarDOM = !si && efectosDOM; root.classList.toggle('fx-pase', !usarDOM); },
    visible(v) { vis = v; root.style.display = luz.style.display = v ? '' : 'none'; },
    get visibleAhora() { return vis; },
    dispose() { root.remove(); luz.remove(); avisos.clear(); filas.clear(); medidores.clear(); },
  };
}
