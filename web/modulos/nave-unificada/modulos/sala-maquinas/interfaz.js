//# allFunctionsCalledOnLoad
// interfaz.js · capa HTML de la sala de máquinas: girar válvulas, calibrar los anillos, avisos, píldora del turno y resumen.
// Solo escucha el teclado mientras hay un modo abierto (regla de la nave). Estilo de la nave: paneles violeta translúcidos,
// Orbitron para títulos, JetBrains Mono para datos, Exo 2 para texto. z-index 44–47 (paneles y fichas, contrato §1.8).
import { conLetras } from './comun.js';

const CSS = `
.smq{--smq-panel:rgba(18,12,36,.86);--smq-linea:rgba(170,140,255,.32);--smq-texto:#e9e2ff;--smq-tenue:#a99cd6;--smq-acento:#b59bff;--smq-cian:#7fd6ff;
  --smq-ok:#6affc8;--smq-aviso:#ffc27a;--smq-critico:#ff5c8a;--smq-display:"Orbitron","Exo 2",system-ui,sans-serif;--smq-mono:"JetBrains Mono",ui-monospace,monospace;--smq-cuerpo:"Exo 2",system-ui,sans-serif;
  font-family:var(--smq-cuerpo);color:var(--smq-texto)}
.smq [hidden]{display:none!important}
.smq-modo{position:fixed;left:50%;bottom:calc(58px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:46;width:min(560px,calc(100vw - 32px));box-sizing:border-box;
  background:var(--smq-panel);border:1px solid var(--smq-linea);border-radius:14px;padding:14px 16px 16px;display:grid;gap:10px;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);
  box-shadow:0 10px 40px rgba(5,3,12,.55),0 0 0 1px rgba(255,255,255,.02) inset;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none}
.smq-eb{font:500 13px var(--smq-mono);color:var(--smq-tenue)}
.smq-tit{font:700 17px/1.15 var(--smq-display);letter-spacing:.05em;margin:0;text-wrap:balance}
.smq-txt{font:400 13px/1.45 var(--smq-cuerpo);color:var(--smq-tenue);margin:0}
.smq-fila{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.smq-medidor{position:relative;flex:1 1 220px;min-width:0;height:14px;border-radius:999px;background:rgba(127,214,255,.08);border:1px solid var(--smq-linea);overflow:hidden}
.smq-medidor i{position:absolute;inset:0 auto 0 0;width:50%;background:linear-gradient(90deg,rgba(127,214,255,.35),var(--smq-color,var(--smq-cian)));box-shadow:0 0 14px var(--smq-color,var(--smq-cian))}
.smq-medidor b{position:absolute;top:-3px;bottom:-3px;width:2px;background:#fff;opacity:.75;left:50%}
.smq-valor{font:600 20px var(--smq-mono);font-variant-numeric:tabular-nums;min-width:4.2ch;text-align:right}
.smq-btn{font:700 13px var(--smq-display);letter-spacing:.05em;color:var(--smq-texto);background:rgba(181,155,255,.12);border:1px solid var(--smq-linea);border-radius:999px;
  padding:12px 16px;min-height:44px;cursor:pointer;touch-action:none;display:inline-flex;align-items:center;gap:8px;justify-content:center;white-space:nowrap}
.smq-btn:hover{background:rgba(181,155,255,.22)}
.smq-btn:focus-visible{outline:2px solid var(--smq-cian);outline-offset:2px}
.smq-btn.on{background:var(--smq-acento);color:#120c22;box-shadow:0 0 18px rgba(181,155,255,.55)}
.smq-btn.prim{background:var(--smq-acento);color:#120c22;border-color:transparent}
.smq-btn kbd{font:600 12px var(--smq-mono);color:inherit;background:none;border:1px solid currentColor;border-radius:4px;padding:1px 6px;opacity:.85}
.smq-gira{flex:1 1 0}
.smq-efecto{font:500 13px var(--smq-mono);color:var(--smq-cian);letter-spacing:.02em}
.smq-dial{display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:center}
.smq-dial canvas{width:150px;height:150px;display:block}
.smq-anillos{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.smq-anillos em{font:500 13px var(--smq-mono);color:var(--smq-tenue);margin-right:2px}
.smq-anillos span{font:600 13px var(--smq-mono);padding:4px 12px;border-radius:999px;border:1px solid var(--smq-linea);color:var(--smq-tenue)}
.smq-anillos span.ok{color:#120c22;background:var(--smq-ok);border-color:transparent}
.smq-anillos span.act{color:var(--smq-aviso);border-color:var(--smq-aviso)}
.smq-avisos{position:fixed;left:50%;top:calc(16px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:45;display:grid;gap:8px;width:min(520px,calc(100vw - 32px));pointer-events:none}
.smq-aviso{background:var(--smq-panel);border:1px solid var(--smq-linea);border-left:3px solid var(--smq-c,var(--smq-acento));border-radius:10px;padding:9px 14px;font:500 13px/1.4 var(--smq-cuerpo);
  box-shadow:0 6px 24px rgba(5,3,12,.5);animation:smq-entra .35s ease-out both}
.smq-aviso.saliendo{animation:smq-sale .4s ease-in both}
@keyframes smq-entra{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}
@keyframes smq-sale{to{opacity:0;transform:translateY(-6px)}}
.smq-pildora{position:fixed;left:50%;top:calc(16px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:44;pointer-events:none;
  background:var(--smq-panel);border:1px solid var(--smq-linea);border-radius:999px;padding:7px 16px;font:600 12px var(--smq-mono);letter-spacing:.08em;font-variant-numeric:tabular-nums;white-space:nowrap;
  display:flex;gap:12px;align-items:center;max-width:calc(100vw - 32px);overflow:hidden}
.smq-pildora i{width:8px;height:8px;border-radius:50%;background:var(--smq-c,var(--smq-ok));box-shadow:0 0 10px var(--smq-c,var(--smq-ok));flex:none}
.smq-con-pildora .smq-avisos{top:calc(58px + env(safe-area-inset-top,0px))}
.smq-resumen{position:fixed;inset:0;z-index:47;display:grid;place-items:center;background:rgba(7,5,15,.55);padding-inline:max(16px,env(safe-area-inset-left,0px)) max(16px,env(safe-area-inset-right,0px));pointer-events:auto}
.smq-resumen .smq-carta{width:min(440px,100%);background:var(--smq-panel);border:1px solid var(--smq-linea);border-radius:16px;padding:22px;display:grid;gap:14px;box-shadow:0 20px 60px rgba(5,3,12,.6)}
.smq-resumen dl{display:grid;grid-template-columns:1fr auto;gap:6px 18px;margin:0;font:500 13px var(--smq-mono);font-variant-numeric:tabular-nums}
.smq-resumen dt{color:var(--smq-tenue)} .smq-resumen dd{margin:0;text-align:right}
@media (max-width:640px){.smq-modo{bottom:calc(16px + env(safe-area-inset-bottom,0px));padding:12px}.smq-dial canvas{width:120px;height:120px}.smq-tit{font-size:15px}
  .smq-pildora,.smq-avisos{top:calc(72px + env(safe-area-inset-top,0px))}.smq-con-pildora .smq-avisos{top:calc(114px + env(safe-area-inset-top,0px))}}
@media (max-height:520px) and (min-aspect-ratio:4/3){.smq-modo{left:auto;right:calc(16px + env(safe-area-inset-right,0px));bottom:50%;transform:translateY(50%);width:min(380px,50vw);max-height:calc(100vh - 24px);overflow:auto;padding:12px}
  .smq-modo .smq-fila{gap:8px}.smq-modo .smq-btn{padding:12px 9px;gap:5px}.smq-btn svg{width:15px;height:15px}
  .smq-dial canvas{width:112px;height:112px}.smq-tit{font-size:15px}.smq-avisos{width:min(400px,calc(100vw - 440px))}}
@media (prefers-reduced-motion:reduce){.smq-aviso,.smq-aviso.saliendo{animation:none}}
/* ensayo: por encima de la pantalla de carga, porque el navegador no pinta lo que tapa algo opaco, y tan transparente que no se nota */
.smq-ensayo{position:fixed;inset:0;z-index:2147483000;visibility:hidden;pointer-events:none}
.smq-ensayo:not(.smq-pintado) .smq-aviso{animation:none}
.smq-ensayo.smq-pintado{visibility:visible;opacity:.01}
.smq-ensayo .prim{outline:2px solid var(--smq-cian);outline-offset:2px}        /* el cerco del foco, que una copia inerte no puede tener */
`;

// Flechas de giro dibujadas. Las letras de la nave no traen esos signos: el navegador se los pediría al sistema, y en Windows la página
// se para hasta que contesta.
const giro = (izquierda = false) => `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"${izquierda ? ' style="transform:scaleX(-1)"' : ''}><path d="M19.6 14.4A8 8 0 1 1 18 6.7l2.4 2.5M20.6 3.4v5.8h-5.8"/></svg>`;

const COLOR_TIPO = { info: 'var(--smq-acento)', aviso: 'var(--smq-aviso)', critico: 'var(--smq-critico)', ok: 'var(--smq-ok)' };

export function crearInterfaz({ contenedor = document.body, tactil = false } = {}) {
  const raiz = document.createElement('div');
  raiz.className = 'smq';
  const estilo = document.createElement('style'); estilo.textContent = CSS; raiz.appendChild(estilo);
  contenedor.appendChild(raiz);
  // En el móvil, el toque que abre un panel deja caer su `click` sobre el botón que aparezca bajo el dedo: solo valen los
  // clics cuyo toque empezó dentro del panel (y los de teclado, que llegan con detail 0).
  let tocado = null;
  raiz.addEventListener('pointerdown', e => { tocado = e.target.closest?.('button') || null; }, true);
  raiz.addEventListener('click', e => { const b = e.target.closest?.('button'); if (b && e.detail > 0 && tocado !== b) { e.stopPropagation(); e.preventDefault(); } tocado = null; }, true);
  const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
  const kbd = k => (tactil ? '' : ` <kbd>${k}</kbd>`);

  /* ---------- avisos ---------- */
  const avisos = el('div', 'smq-avisos'); avisos.setAttribute('aria-live', 'polite'); raiz.appendChild(avisos);
  function aviso(texto, tipo = 'info', ms = 4600) {
    const n = el('div', 'smq-aviso'); n.textContent = texto; n.style.setProperty('--smq-c', COLOR_TIPO[tipo] || COLOR_TIPO.info);
    avisos.prepend(n);
    while (avisos.children.length > 3) avisos.lastChild.remove();
    setTimeout(() => { n.classList.add('saliendo'); setTimeout(() => n.remove(), 420); }, ms);
  }

  /* ---------- píldora del turno ---------- */
  const pildora = el('div', 'smq-pildora'); pildora.hidden = true; raiz.appendChild(pildora);
  const pPunto = el('i'), pTexto = el('span'); pildora.append(pPunto, pTexto);
  function turno(d) {
    if (!d) { pildora.hidden = true; raiz.classList.remove('smq-con-pildora'); return; }
    if (pildora.hidden) { pildora.hidden = false; raiz.classList.add('smq-con-pildora'); }
    const rest = Math.max(0, Math.ceil(d.restante)); const mm = Math.floor(rest / 60), ss = String(rest % 60).padStart(2, '0');
    const s = `GUARDIA · ${mm}:${ss} · ${Math.round(d.puntos)} PTS · ${d.nivel.toUpperCase()}`;
    if (pTexto.lastChild?.data !== s) { pTexto.innerHTML = '<span class="smq-turno">TURNO DE </span>'; pTexto.append(s); pildora.style.setProperty('--smq-c', COLOR_TIPO[d.tipo] || COLOR_TIPO.ok); }
  }

  /* ---------- teclado de los modos ---------- */
  let modo = null, abiertoEn = 0;
  const teclas = new Set();
  function alTeclaAbajo(e) {
    if (!modo) return;
    const ahora = performance.now();
    const k = e.code;
    const usar = k === 'KeyE' || k === 'Space' || k === 'Enter' || k === 'NumpadEnter';
    if (usar && (e.repeat || ahora - abiertoEn < 260)) { e.preventDefault(); return; }   // la misma pulsación que abrió el modo
    if (modo.tipo === 'valvula') {
      if (k === 'KeyA' || k === 'ArrowLeft' || k === 'KeyQ') { teclas.add(-1); e.preventDefault(); }
      else if (k === 'KeyD' || k === 'ArrowRight' || k === 'KeyR') { teclas.add(1); e.preventDefault(); }
      else if (k === 'ShiftLeft' || k === 'ShiftRight') modo.fino = true;
      else if (usar || k === 'Escape') { e.preventDefault(); modo.onSalir?.(); }
    } else if (modo.tipo === 'calibracion') {
      if (usar) { e.preventDefault(); modo.onFijar?.(); }
      else if (k === 'Escape') { e.preventDefault(); modo.onSalir?.(); }
    } else if (modo.tipo === 'resumen') {
      if (usar || k === 'Escape') { e.preventDefault(); modo.onSalir?.(); }
    }
    e.stopPropagation();
  }
  function alTeclaArriba(e) {
    if (!modo) return;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft' || e.code === 'KeyQ') teclas.delete(-1);
    if (e.code === 'KeyD' || e.code === 'ArrowRight' || e.code === 'KeyR') teclas.delete(1);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') modo.fino = false;
  }
  let rueda = 0;
  function alRueda(e) { if (modo?.tipo !== 'valvula') return; rueda += -Math.sign(e.deltaY) * (e.shiftKey ? 0.01 : 0.03); e.preventDefault(); }
  // con el ratón capturado no se pueden pulsar los botones: arrastrar con el botón izquierdo gira el volante
  function alRaton(e) { if (modo?.tipo === 'valvula' && document.pointerLockElement && e.buttons & 1) rueda += e.movementX * 0.0014; }
  function alPulsar(e) { if (modo?.tipo === 'calibracion' && document.pointerLockElement && e.button === 0) { e.preventDefault(); modo.onFijar?.(); } }
  function escuchar(on) {
    const f = on ? addEventListener : removeEventListener;
    f('keydown', alTeclaAbajo, true); f('keyup', alTeclaArriba, true); f('wheel', alRueda, { passive: false }); f('mousemove', alRaton); f('mousedown', alPulsar, true);
    if (!on) teclas.clear();
  }
  function abrirModo(m) { if (modo) cerrarModo(); modo = m; abiertoEn = performance.now(); escuchar(true); }
  function cerrarModo() { if (!modo) return; const m = modo; modo = null; escuchar(false); m.nodo?.remove(); botones.clear(); }

  // botones mantenidos (girar con el ratón o el dedo)
  const botones = new Set();
  function mantener(btn, dir) {
    const on = e => { e.preventDefault(); botones.add(dir); btn.classList.add('on'); btn.setPointerCapture?.(e.pointerId); };
    const off = () => { botones.delete(dir); btn.classList.remove('on'); };
    btn.addEventListener('pointerdown', on); btn.addEventListener('pointerup', off); btn.addEventListener('pointercancel', off); btn.addEventListener('lostpointercapture', off);
    btn.addEventListener('contextmenu', e => e.preventDefault());
  }

  /* ---------- modo válvula ---------- */
  function abrirValvula({ titulo, sub, efecto, color = '#7fd6ff', valor = 0, objetivo = null, onSalir }) {
    const n = el('div', 'smq-modo'); n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true'); n.setAttribute('aria-label', titulo);
    n.innerHTML = `<div class="smq-eb">${sub || 'Válvula'}</div><h2 class="smq-tit"></h2>
      <div class="smq-fila"><div class="smq-medidor"><i></i><b hidden></b></div><div class="smq-valor">0 %</div></div>
      <div class="smq-efecto"></div>
      <div class="smq-fila"><button class="smq-btn smq-gira" data-d="-1" aria-label="Cerrar la válvula">${giro(true)}Cerrar${kbd('A')}</button>
        <button class="smq-btn prim" data-s aria-label="Soltar el volante">Soltar${kbd('E')}</button>
        <button class="smq-btn smq-gira" data-d="1" aria-label="Abrir la válvula">Abrir${giro()}${kbd('D')}</button></div>
      <p class="smq-txt">${tactil ? 'Mantén pulsado Cerrar o Abrir para girar el volante.' : 'Mantén A o D, usa la rueda o arrastra con el ratón para girar. Con Mayús giras más fino.'}</p>`;
    n.querySelector('.smq-tit').textContent = titulo;
    n.querySelector('.smq-efecto').textContent = efecto || '';
    n.style.setProperty('--smq-color', color);
    raiz.appendChild(n);
    const m = { tipo: 'valvula', nodo: n, onSalir, fino: false,
      barra: n.querySelector('.smq-medidor i'), marca: n.querySelector('.smq-medidor b'), valor: n.querySelector('.smq-valor'), efecto: n.querySelector('.smq-efecto') };
    for (const b of n.querySelectorAll('[data-d]')) mantener(b, +b.dataset.d);
    n.querySelector('[data-s]').addEventListener('click', () => m.onSalir?.());
    abrirModo(m);
    actualizarValvula(valor, objetivo);
    n.querySelector('[data-s]').focus({ preventScroll: true });
  }
  function actualizarValvula(valor, objetivo = null, efecto = null) {
    if (modo?.tipo !== 'valvula') return;
    modo.barra.style.width = (valor * 100).toFixed(1) + '%';
    const v = Math.round(valor * 100) + ' %';
    if (modo.valor.textContent !== v) modo.valor.textContent = v;
    if (objetivo != null) { modo.marca.hidden = false; modo.marca.style.left = `calc(${(objetivo * 100).toFixed(1)}% - 1px)`; } else modo.marca.hidden = true;
    if (efecto != null && modo.efecto.textContent !== efecto) modo.efecto.textContent = efecto;
  }
  // dirección de giro pedida ahora (−1, 0, 1), si es fino, y lo acumulado por la rueda desde la última llamada
  function entradaValvula() {
    if (modo?.tipo !== 'valvula') return { dir: 0, fino: false, rueda: 0 };
    let dir = 0; for (const d of teclas) dir += d; for (const d of botones) dir += d;
    const r = rueda; rueda = 0;
    return { dir: Math.max(-1, Math.min(1, dir)), fino: modo.fino, rueda: r };
  }

  /* ---------- modo calibración ---------- */
  function abrirCalibracion({ onFijar, onSalir }) {
    const n = el('div', 'smq-modo'); n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true'); n.setAttribute('aria-label', 'Calibración del campo de contención');
    n.innerHTML = `<div class="smq-eb">Campo de contención · calibración</div><h2 class="smq-tit">Alinea los anillos magnéticos</h2>
      <div class="smq-dial"><canvas width="300" height="300" aria-hidden="true"></canvas>
        <div style="display:grid;gap:10px;min-width:0"><p class="smq-txt">Pulsa Fijar cuando la marca del anillo pase por la ventana luminosa. Si fallas, el anillo se suelta un poco más.</p>
        <div class="smq-anillos"><em>Anillos</em><span>1</span><span>2</span><span>3</span></div></div></div>
      <div class="smq-fila"><button class="smq-btn prim" data-f style="flex:2 1 0">Fijar${kbd('E')}</button><button class="smq-btn" data-x style="flex:1 1 0">Salir${kbd('Esc')}</button></div>`;
    raiz.appendChild(n);
    const m = { tipo: 'calibracion', nodo: n, onFijar, onSalir, cv: n.querySelector('canvas'), chips: [...n.querySelectorAll('.smq-anillos span')] };
    m.g = m.cv.getContext('2d');
    n.querySelector('[data-f]').addEventListener('pointerdown', e => { e.preventDefault(); m.onFijar?.(); });
    n.querySelector('[data-x]').addEventListener('click', () => m.onSalir?.());
    abrirModo(m);
  }
  // anillos: [{ fase, desalineacion, fijado }], activo: índice del anillo que toca, ventana en rad
  function dibujarCalibracion(anillos, activo, ventana, destello = 0, m = modo) {
    if (m?.tipo !== 'calibracion') return;
    const g = m.g, W = 300, c = W / 2;
    g.clearRect(0, 0, W, W);
    const radios = [128, 100, 72];
    for (let i = 0; i < 3; i++) {
      const a = anillos[i], r = radios[i], ok = a.desalineacion === 0, act = i === activo;
      // pista
      g.lineWidth = act ? 10 : 6; g.strokeStyle = ok ? 'rgba(106,255,200,.25)' : act ? 'rgba(255,194,122,.22)' : 'rgba(181,155,255,.14)';
      g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke();
      // ventana objetivo arriba (ángulo 0 de la simulación = arriba en el dial)
      const a0 = -Math.PI / 2 - ventana / 2, a1 = -Math.PI / 2 + ventana / 2;
      g.lineWidth = act ? 12 : 7; g.strokeStyle = ok ? 'rgba(106,255,200,.9)' : act ? 'rgba(127,214,255,.95)' : 'rgba(127,214,255,.35)';
      g.shadowColor = '#7fd6ff'; g.shadowBlur = act ? 14 : 0;
      g.beginPath(); g.arc(c, c, r, a0, a1); g.stroke(); g.shadowBlur = 0;
      // marca del anillo
      const ang = -Math.PI / 2 + a.fase;
      const x = c + Math.cos(ang) * r, y = c + Math.sin(ang) * r;
      g.fillStyle = ok ? '#6affc8' : act ? '#ffc27a' : '#b59bff';
      g.shadowColor = g.fillStyle; g.shadowBlur = 12 + destello * 20;
      g.beginPath(); g.arc(x, y, act ? 9 : 6, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
    }
    g.fillStyle = '#e9e2ff'; g.font = '600 26px "JetBrains Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const n = anillos.filter(a => a.desalineacion === 0).length;
    g.fillText(`${n}/3`, c, c);
    m.chips.forEach((s, i) => { s.className = anillos[i].desalineacion === 0 ? 'ok' : i === activo ? 'act' : ''; });
  }

  /* ---------- resumen del turno ---------- */
  function resumen(r, onCerrar) {
    const n = el('div', 'smq-resumen');
    n.innerHTML = `<div class="smq-carta" role="dialog" aria-modal="true" aria-label="Resumen del turno"><div class="smq-eb">Fin del turno de guardia</div><h2 class="smq-tit"></h2>
      <dl><dt>Puntos</dt><dd data-k="puntos"></dd><dt>Tiempo estable</dt><dd data-k="estable"></dd><dt>Averías reparadas</dt><dd data-k="resueltas"></dd><dt>Peticiones del puente</dt><dd data-k="demandas"></dd><dt>Mejor turno</dt><dd data-k="mejor"></dd></dl>
      <p class="smq-txt" data-k="nota"></p><div class="smq-fila"><button class="smq-btn prim" data-c>Cerrar${kbd('E')}</button></div></div>`;
    n.querySelector('.smq-tit').textContent = r.rango;
    const put = (k, v) => { n.querySelector(`[data-k="${k}"]`).textContent = v; };
    put('puntos', r.puntos); put('estable', Math.round(r.estable * 100) + ' %'); put('resueltas', r.resueltas); put('demandas', r.demandas); put('mejor', r.mejor ?? r.puntos);
    put('nota', r.record ? 'Nuevo récord de la nave.' : r.razon === 'scram' ? 'El reactor entró en parada de emergencia. Arráncalo desde esta consola cuando se enfríe.' : '');
    raiz.appendChild(n);
    const cerrar = () => { cerrarModo(); onCerrar?.(); };
    n.querySelector('[data-c]').addEventListener('click', cerrar);
    abrirModo({ tipo: 'resumen', nodo: n, onSalir: cerrar });
    n.querySelector('[data-c]').focus({ preventScroll: true });
  }

  // El primer panel cuesta mucho más que los siguientes: el navegador prepara entonces sus estilos, sus letras y los programas con los que la
  // tarjeta gráfica lo pinta (el cristal esmerilado, las esquinas, la sombra), y mientras tanto no salen fotogramas: 83 ms al coger la primera
  // válvula en una tarjeta de gama alta. Se ensaya una copia de cada uno durante la carga, en dos tiempos. Son copias inertes: no se llevan ni
  // el foco ni el teclado.
  let ensayo = null, pasada = false;
  /** Monta las copias, sin que se vean: estilos, medidas y letras. */
  function ensayar() { conLetras(montarEnsayo); }
  function montarEnsayo() {
    if (ensayo || modo || !raiz.isConnected) return;
    const caja = ensayo = el('div', 'smq smq-ensayo'); caja.inert = true; caja.setAttribute('aria-hidden', 'true');
    const copia = () => caja.appendChild(modo.nodo.cloneNode(true));
    raiz.style.visibility = 'hidden';
    try {
      abrirValvula({ titulo: 'Válvula de refrigerante', efecto: 'Enfría el núcleo y sube la presión · 6,8 MK · 8,8 MPa', objetivo: 0.5 }); copia().querySelector('h2').setAttribute('elementtiming', 'smq-ensayo');
      abrirCalibracion({}); copia();
      resumen({ rango: 'Guardia impecable', puntos: 0, estable: 0, resueltas: 0, demandas: '0/0' }); copia();
    } finally { cerrarModo(); raiz.style.visibility = ''; }
    const p = caja.appendChild(pildora.cloneNode(true)); p.hidden = false; p.lastChild.textContent = 'TURNO DE GUARDIA · 3:00 · 0 PTS · ESTABLE';
    caja.appendChild(el('div', 'smq-avisos', '<div class="smq-aviso">Todo en orden</div>'));
    for (const n of caja.querySelectorAll('[role]')) { n.removeAttribute('role'); n.removeAttribute('aria-modal'); }      // la nave mira aria-modal para saber si hay un panel abierto
    contenedor.appendChild(caja); void caja.offsetHeight;
    if (pasada) quitarEnsayo();                       // las letras han llegado tarde: con haberlas medido basta
  }
  /** Pinta las copias casi transparentes hasta que han salido de verdad por pantalla. Se llama con la pantalla de carga puesta y la cola de la
      tarjeta vacía: mientras compila los sombreadores de la nave, esto esperaría detrás de todos y congelaría la página. En otra pestaña, o con
      la nave dormida detrás de la web, no se pinta nada: se deja para cuando se vuelva a ver, que es otro momento en el que no se nota. */
  function pintarEnsayo() {
    if (pasada) return;
    if (document.hidden) return void document.addEventListener('visibilitychange', pintarEnsayo, { once: true });
    const caja = ensayo; pasada = true; if (!caja) return;
    dibujarCalibracion([0.4, 1.9, 0].map((fase, i) => ({ fase, desalineacion: i < 2 ? 1 : 0 })), 0, 0.5, 0, { tipo: 'calibracion', g: caja.querySelector('canvas').getContext('2d'), chips: [...caja.querySelectorAll('.smq-anillos span')] });
    // contar fotogramas no basta: una tarjeta con cola va varios por detrás. El navegador avisa cuando el texto marcado ha salido
    const sabe = globalThis.PerformanceObserver?.supportedEntryTypes?.includes('element');
    const o = sabe && new PerformanceObserver(l => { if (l.getEntries().some(e => e.identifier === 'smq-ensayo')) setTimeout(fin, 60); });
    const fin = () => { clearTimeout(tope); o && o.disconnect(); quitarEnsayo(caja); }, tope = setTimeout(fin, sabe ? 8000 : 700);
    o && o.observe({ type: 'element' });
    caja.classList.add('smq-pintado');
  }
  function quitarEnsayo(caja = ensayo) { pasada = true; caja?.remove(); if (ensayo === caja) ensayo = null; }

  return {
    raiz, aviso, turno, resumen, ensayar, pintarEnsayo, quitarEnsayo,
    // en un móvil apaisado el panel va a la derecha: la cámara deja el control en la mitad izquierda
    get alLado() { return typeof matchMedia === 'function' && matchMedia('(max-height:520px) and (min-aspect-ratio:4/3)').matches; },
    get modo() { return modo?.tipo || null; },
    abrirValvula, actualizarValvula, entradaValvula,
    abrirCalibracion, dibujarCalibracion,
    cerrar: cerrarModo,
    dispose() { cerrarModo(); quitarEnsayo(); raiz.remove(); },
  };
}
