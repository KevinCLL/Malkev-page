/**
 * Butacas y cartelera de la sala de proyección a bordo (extensión de la nave unificada, ver CONTRATO.md).
 *
 *   export default async function montar(M) → { cartelera, sentarse(), levantarse(), dispose() }
 *
 * La nave ya crea la sala (integracion.js) y la deja en M.modules.cine. Aquí se cambia lo de sentarse:
 * - La cámara va a la butaca y encuadra la pantalla entera, en cualquier ventana, en el hueco que dejan los mandos (`hueco`). Mira
 *   siempre de frente y descentra la lente en vez de girarse: así la película sale recta también desde una butaca de lado, o con la
 *   cartelera abierta. Si miras a otro sitio, la lente vuelve a ser la de la nave.
 * - Desde la butaca se elige cualquier película (la cartelera, en cartelera.js), se pasa de una a otra y se enciende el proyector,
 *   con el teclado o con los botones de abajo, que se retiran cuando empieza la película.
 * - Mientras estás sentado, los rótulos, el plano y los botones de la nave se esconden, y sus avisos salen fuera de la pantalla.
 *
 * No hace falta para arrancar: si falla, queda la butaca de integracion.js.
 */
import { crearCartelera } from './cartelera.js';

const OJO = 1.65;                                       // altura de los ojos de la nave (EYE en nave-3d/index.html)
const SENTARSE = .8, LEVANTARSE = .6, ENCUADRAR = .4;   // segundos que tarda la cámara
const CALMA = 3.4;                                      // lo que tardan los mandos en retirarse con la película en marcha
const ROTULO = 'Sentarse en una butaca';                // el de la nave: con él se encuentra su butaca, y así se sigue llamando

const CSS = `
html[data-mc-butaca] :is(#room,#mini,#cross,#help,#prompt,#act,#joy,#mk-barra,#mk-pildoras,.cm-root>div){visibility:hidden!important}
html[data-mc-quieto] #sound{visibility:hidden}
html[data-mc-quieto] #c{cursor:none}
#cine-barra{position:fixed;z-index:calc(var(--z-tactil,20) + 1);left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);box-sizing:border-box;display:flex;align-items:center;gap:4px;width:max-content;max-width:calc(100vw - 24px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px));padding:5px;border-radius:15px;background:#130d26;outline:1px solid #40346b;outline-offset:-1px;color:var(--text,#e9e2ff);transition:opacity .3s,visibility .3s}
#cine-barra[hidden]{display:none}
#cine-barra.fuera{opacity:0;visibility:hidden}
#cine-barra p{flex:0 1 auto;min-width:0;max-width:270px;margin:0;padding:0 12px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:600 14px/1.3 var(--f-body,"Exo 2",system-ui,sans-serif)}
#cine-barra button{flex:none;display:flex;align-items:center;justify-content:center;gap:8px;min-height:36px;margin:0;padding:0 11px;border:0;border-radius:10px;background:none;color:inherit;font:600 13px/1.2 var(--f-body,"Exo 2",system-ui,sans-serif);white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
#cine-barra button:focus-visible{outline:2px solid var(--glow,#7fd6ff);outline-offset:1px}
#cine-barra kbd{min-width:22px;box-sizing:border-box;padding:0 6px;border-radius:6px;background:#2a1f52;color:var(--glow,#7fd6ff);font:600 12px/22px var(--f-mono,"JetBrains Mono",ui-monospace,monospace);text-align:center}
@media (hover:hover){#cine-barra button:hover{background:#241a47}}
@media (pointer:coarse){
#cine-barra button{min-height:46px;padding:0 14px;background:#241a47;font-size:14px}
#cine-barra [data-a=ver]{background:var(--accent,#b59bff);color:#120a26}
#cine-barra :is([data-a=antes],[data-a=otra]){min-width:46px;padding:0 0 4px;font-size:26px;line-height:1}
#cine-barra p{max-width:200px}
html[data-mc-butaca] #sound{visibility:hidden}}
@media (max-aspect-ratio:1/1){
#cine-barra{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;width:min(380px,calc(100vw - 24px));padding:8px}
#cine-barra p{grid-column:1/-1;max-width:none;padding:3px 6px 4px;text-align:center}
#cine-barra :is([data-a=ver],[data-a=cartelera],[data-a=levantarse]){grid-column:span 2}
#cine-barra [data-a=antes]{order:1}#cine-barra [data-a=ver]{order:2}#cine-barra [data-a=otra]{order:3}#cine-barra [data-a=cartelera]{order:4}#cine-barra [data-a=levantarse]{order:5}}

/* los avisos de la nave: debajo de la película los breves y encima los logros, en una línea. vigilarLogros los coloca en línea, de ahí los !important.
   Los logros van pegados a un lado, con las esquinas de siempre y todos del mismo ancho: centrados, o a la medida de su texto, caen a medio píxel, y
   Windows tendría que preparar otros programas para pintarlos justo al empezar la película */
html[data-mc-butaca] #mk-toasts{left:50%!important;bottom:calc(72px + env(safe-area-inset-bottom,0px))!important}
html[data-mc-butaca] .lg-avisos{left:calc(16px + env(safe-area-inset-left,0px))!important;right:auto!important;top:calc(12px + env(safe-area-inset-top,0px))!important;width:min(392px,calc(100vw - 32px))!important;max-width:none;transform:none!important;justify-items:stretch;gap:6px}
html[data-mc-butaca] .lg-aviso{grid-template-columns:auto minmax(0,1fr);gap:9px;max-width:100%;box-sizing:border-box;padding:5px 16px 5px 5px}
html[data-mc-butaca] .lg-aviso .lg-ico{width:32px;height:32px;box-sizing:border-box}
html[data-mc-butaca] .lg-aviso .lg-ico svg{width:17px;height:17px}
html[data-mc-butaca] .lg-aviso b{margin:0;font-size:13px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html[data-mc-butaca] .lg-aviso :is(.lg-eb,p,.lg-x,.lg-kbd){display:none}
html[data-mc-butaca=pelicula] .mk-toast:not(:last-child){display:none}
@media (pointer:coarse){html[data-mc-butaca] #mk-toasts{bottom:calc(82px + env(safe-area-inset-bottom,0px))!important}
html[data-mc-butaca] .lg-avisos{justify-items:start}}
@media (max-aspect-ratio:1/1){html[data-mc-butaca] #mk-toasts{bottom:calc(172px + env(safe-area-inset-bottom,0px))!important}}
@media (max-height:500px) and (min-aspect-ratio:1/1){
html[data-mc-butaca] #mk-toasts{left:calc(14px + env(safe-area-inset-left,0px))!important;top:calc(12px + env(safe-area-inset-top,0px));bottom:auto!important;transform:none;justify-items:start;width:min(46vw,420px)}
html[data-mc-butaca] .mk-toast{padding:8px 14px;border-radius:14px;font-size:12px;line-height:1.35;letter-spacing:0}
html[data-mc-butaca] .lg-avisos{left:auto!important;right:calc(14px + env(safe-area-inset-right,0px))!important;width:min(392px,44vw)!important;justify-items:end}}
html[data-mc-cartelera] #mk-toasts{left:calc((100vw - var(--mc-panel,0px))/2)!important;right:auto!important;bottom:20px!important;top:auto;transform:translateX(-50%)!important;justify-items:center;max-width:calc(100vw - var(--mc-panel,0px) - 24px)}
@media (max-aspect-ratio:1/1){html[data-mc-cartelera] #mk-toasts{top:calc(12px + env(safe-area-inset-top,0px));bottom:auto!important}}
@media (prefers-reduced-motion:reduce){#cine-barra{transition:none}}
`;

const entre = (v, a, b) => Math.min(b, Math.max(a, v));
const giro = a => Math.atan2(Math.sin(a), Math.cos(a));   // la vuelta corta
const suave = (a, b, v) => { const t = entre((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const visible = n => !!n && !n.hidden && getComputedStyle(n).display !== 'none';

export default async function montar(M) {
  const cine = M.modules?.cine, sala = M.rooms?.proyeccion, { player, camera } = M;
  if (!cine?.seats?.length || !cine.screen || !sala) throw new Error('la nave no ha montado la sala de cine');
  const TOUCH = !!M.TOUCH, raiz = document.documentElement, menosMovimiento = matchMedia('(prefers-reduced-motion: reduce)');

  let butaca = null;       // dónde tienes los ojos en la butaca, también mientras la cámara va o vuelve
  let dePie = null;        // dónde estabas
  let saliendo = false;
  let encuadre = null;     // cómo se ve la pantalla entera en su hueco (`vista`)
  let anim = null;
  let tocado = 0;          // cuándo se tocaron los mandos por última vez
  const mirada = { yaw: 0, pitch: 0, t: 0 };   // hacia dónde miras, y cuánto llevas sin moverla
  let puesta = null, enMarcha = null, retirada = null;   // lo que enseña la barra

  /* ---------- la cámara ---------- */
  const { center: CENTRO, width: ANCHO, height: ALTO } = cine.screen, GIRO = cine.group?.rotation.y || 0;   // la pantalla
  // lo que hay de unos ojos a la pantalla: a la derecha, hacia arriba y de fondo
  const distancia = o => { const x = CENTRO.x - o.x, z = CENTRO.z - o.z, s = Math.sin(GIRO), c = Math.cos(GIRO); return { x: x * c - z * s, y: CENTRO.y - o.y, fondo: -(x * s + z * c) }; };
  const vertical = () => innerWidth <= innerHeight;

  // los bordes que se comen la cámara y la barra de gestos del móvil
  let sonda = null;
  function bordes() {
    if (!sonda) { sonda = document.createElement('div'); sonda.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; document.body.append(sonda); }
    const s = getComputedStyle(sonda), n = l => parseFloat(s['padding' + l]) || 0;
    return { t: n('Top'), r: n('Right'), b: n('Bottom'), l: n('Left') };
  }
  /** El rectángulo de la ventana donde va la pantalla: lo que dejan libre los mandos y los avisos o, con la cartelera abierta, el panel. */
  function hueco() {
    const W = innerWidth, H = innerHeight, s = bordes(), baja = H < 500, panel = cartelera.abierta ? cartelera.el : null;
    if (panel) {
      const m = baja ? 8 : 16;
      return vertical() ? { x0: s.l + 8, x1: W - s.r - 8, y0: s.t + m, y1: H - panel.offsetHeight - m } : { x0: s.l + m, x1: W - panel.offsetWidth - m, y0: s.t + m, y1: H - s.b - m };
    }
    if (vertical()) return { x0: s.l + 8, x1: W - s.r - 8, y0: s.t + 84, y1: H - s.b - 180 };
    // un móvil apaisado: la película, en toda la ventana y con los mandos encima; mientras eliges, por encima de ellos
    if (baja) return { x0: s.l + 8, x1: W - s.r - 8, y0: s.t + 6, y1: H - s.b - (cine.mode === 'proyeccion' ? 6 : 78) };
    return { x0: s.l + W * .055, x1: W - s.r - W * .055, y0: s.t + 70, y1: H - s.b - (TOUCH ? 142 : 132) };
  }
  /** Cómo se ve entera y centrada en el rectángulo `r` desde los ojos `o`: de frente, con este zoom y la lente corrida esto. */
  function vista(o, r) {
    const W = innerWidth, H = innerHeight, ty = Math.tan(camera.fov * Math.PI / 360), tx = ty * W / H, { x, y, fondo } = distancia(o);
    const zoom = entre(Math.min(2 * Math.max(40, r.x1 - r.x0) / W * tx / ANCHO, 2 * Math.max(40, r.y1 - r.y0) / H * ty / ALTO) * fondo, .4, 3);
    return { yaw: GIRO, pitch: 0, zoom, ox: (x / fondo * zoom / tx - (r.x0 + r.x1) / W + 1) / 2, oy: (1 - (r.y0 + r.y1) / H - y / fondo * zoom / ty) / 2 };
  }
  // `camera.view` corre la imagen sin girar la cámara; lo respeta quien use su matriz de proyección, y sigue puesto si la nave cambia el tamaño
  const lente = () => { const v = camera.view; return { zoom: camera.zoom, ox: v?.enabled ? v.offsetX : 0, oy: v?.enabled ? v.offsetY : 0 }; };
  function ponerLente({ zoom, ox, oy }) {
    const l = lente(); if (Math.abs(zoom - l.zoom) + Math.abs(ox - l.ox) + Math.abs(oy - l.oy) < 1e-5) return;
    camera.zoom = zoom; camera.view = ox || oy ? { enabled: true, fullWidth: 1, fullHeight: 1, offsetX: ox, offsetY: oy, width: 1, height: 1 } : null;
    camera.updateProjectionMatrix();
  }
  const NORMAL = { zoom: 1, ox: 0, oy: 0 }, mezcla = (a, b, k) => ({ zoom: a.zoom + (b.zoom - a.zoom) * k, ox: a.ox + (b.ox - a.ox) * k, oy: a.oy + (b.oy - a.oy) * k });

  function mover(hasta, dur, fin = null, bajar = null) {
    const desde = { x: player.x, z: player.z, eye: player.eye ?? OJO, yaw: player.yaw, pitch: player.pitch, ...lente() };
    anim = { t: 0, dur: menosMovimiento.matches ? 0 : dur, desde, hasta: { ...desde, ...hasta }, fin, bajar, x: player.x, z: player.z };
    if (!anim.dur) animar(0);
  }
  function animar(dt) {
    const a = anim, { desde: p, hasta: q } = a;
    if (a.x !== player.x || a.z !== player.z) return levantarse(true);   // te han llevado a otro sitio
    a.t = a.dur ? Math.min(1, a.t + dt / a.dur) : 1;
    const k = a.t < .5 ? 4 * a.t ** 3 : 1 - (2 - 2 * a.t) ** 3 / 2;
    // al sentarse se baja al final, y al levantarse se sube al principio: así no se cruza el respaldo de delante
    const e = a.bajar === true ? k * k : a.bajar === false ? 1 - (1 - k) ** 2 : k;
    a.x = player.x = p.x + (q.x - p.x) * k; a.z = player.z = p.z + (q.z - p.z) * k; player.eye = p.eye + (q.eye - p.eye) * e;
    player.yaw = p.yaw + giro(q.yaw - p.yaw) * k; player.pitch = p.pitch + (q.pitch - p.pitch) * k;
    ponerLente(mezcla(p, q, k));
    if (a.t >= 1) { anim = null; a.fin?.(); }
  }
  // lleva la cámara a la butaca con la pantalla en su hueco; si ya iba hacia ella, sigue desde donde esté
  function encuadrar(dur = ENCUADRAR, bajar = anim?.bajar) {
    encuadre = vista(butaca, hueco());
    mover({ x: butaca.x, z: butaca.z, eye: butaca.y, ...encuadre }, anim ? Math.max(dur, (1 - anim.t) * anim.dur) : dur, null, bajar);
  }
  const desvio = () => Math.hypot(giro(player.yaw - encuadre.yaw) * Math.cos(encuadre.pitch), player.pitch - encuadre.pitch);

  /* ---------- los mandos ---------- */
  let barra = null, rotulo, ver, apretado = null;
  function hacerBarra() {
    if (barra) return;
    const s = document.createElement('style'); s.id = 'cine-barra-css'; s.textContent = CSS; document.head.append(s);
    barra = document.createElement('div'); barra.id = 'cine-barra'; barra.hidden = true; barra.setAttribute('role', 'toolbar'); barra.setAttribute('aria-label', 'Sala de proyección');
    rotulo = document.createElement('p'); barra.append(rotulo);
    const boton = (a, tecla, texto, etiqueta) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.a = a; if (etiqueta) b.setAttribute('aria-label', etiqueta);
      if (!TOUCH) { const k = document.createElement('kbd'); k.textContent = tecla; b.append(k); }
      const t = document.createElement('span'); if (texto) { t.textContent = texto; b.append(t); }
      barra.append(b); return t;
    };
    boton('cartelera', 'C', 'Cartelera');
    boton('antes', '←', TOUCH ? '‹' : '', 'Película anterior'); boton('otra', '→', TOUCH ? '›' : '', 'Película siguiente');
    ver = boton('ver', 'Espacio', 'Proyectar'); boton('levantarse', 'E', 'Levantarse');
    // solo cuenta el clic que empieza en ella: el del dedo que acaba de tocar «Usar» llega cuando la barra ya está debajo, y te levantaría
    barra.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || e.detail && b !== apretado) return; if (e.detail) b.blur(); hacer(b.dataset.a); });
    document.body.append(barra);
  }
  const despertar = () => { tocado = performance.now(); };
  function hacer(que) {
    if (!butaca || saliendo) return;
    despertar();
    if (que === 'cartelera') abrirCartelera();
    else if (que === 'levantarse') levantarse();
    else if (que === 'ver') proyectar(cine.mode !== 'proyeccion');
    // pasar de una a otra con el proyector apagado es mirar: la nave cuenta como elegida la que se proyecta
    else cine.select(cine.state.index + (que === 'otra' ? 1 : -1), { notify: cine.mode === 'proyeccion' });
  }
  function proyectar(si, i = cine.state.index) {
    if (si) cine.select(i);
    cine.setProjection(si); if (!cartelera.abierta) encuadrar();
  }

  /* ---------- la cartelera ---------- */
  const cartelera = crearCartelera({
    films: cine.films, cartel: i => cine.poster(i),
    alElegir: i => cine.select(i, { notify: cine.mode === 'proyeccion' }),
    alProyectar: i => { cartelera.cerrar(); proyectar(true, i); },
    alCerrar() {
      delete raiz.dataset.mcCartelera;
      if (TOUCH) M.movil?.setEnabled?.(true);
      M.resume?.(); despertar();
      if (butaca && !saliendo) encuadrar();
    },
  });
  const medirPanel = () => raiz.style.setProperty('--mc-panel', vertical() ? '0px' : `${cartelera.el.offsetWidth}px`);
  function abrirCartelera() {
    if (cartelera.abierta) return;
    M.suspend?.();   // suelta el ratón, para poder señalar
    if (TOUCH) M.movil?.setEnabled?.(false);
    cartelera.abrir(cine.state.index); raiz.dataset.mcCartelera = ''; medirPanel(); encuadrar();
  }

  /* ---------- sentarse y levantarse ---------- */
  // la más cercana; en una ventana vertical, la de la última fila junto al pasillo, que es la que ve la pantalla entera con menos deformación
  function elegirButaca() {
    const mejor = cine.seats[cine.bestSeat], lejos = s => (s.x - player.x) ** 2 + (s.z - player.z) ** 2;
    return ojos(vertical() && mejor ? mejor : cine.seats.reduce((a, b) => (lejos(b) < lejos(a) ? b : a)));
  }
  // Los ojos de quien se sienta en ella, estirándose lo justo (hasta 25 cm) para que los respaldos de delante no le tapen la pantalla por
  // abajo. Un respaldo llega casi a la altura de los ojos de su butaca, 25 cm por detrás de ellos.
  function ojos(s) {
    const { fondo } = distancia(s), abajo = CENTRO.y - ALTO / 2; let y = s.y;
    for (const q of cine.seats) { const k = (fondo - distancia(q).fondo - .25) / fondo; if (k > .1) y = Math.max(y, (q.y - .01 - abajo * k) / (1 - k)); }
    return { x: s.x, y: Math.min(y, s.y + .25), z: s.z };
  }
  function sentarse() {
    if (butaca || player.seated) return false;
    hacerBarra(); cartelera.preparar();
    dePie = { x: player.x, z: player.z }; butaca = elegirButaca(); saliendo = false; despertar();
    player.seated = true; repasar(); barra.hidden = false;
    encuadrar(SENTARSE, true);
    return true;
  }
  function levantarse(deGolpe = false) {
    if (!butaca || (saliendo && !deGolpe)) return;
    saliendo = true; if (cartelera.abierta) cartelera.cerrar();
    barra.hidden = true;
    const fin = () => {
      saliendo = false; butaca = encuadre = anim = null; enMarcha = null;
      player.seated = false; player.eye = undefined; ponerLente(NORMAL);
      delete raiz.dataset.mcButaca; delete raiz.dataset.mcQuieto;
    };
    if (deGolpe) return fin();
    mover({ ...dePie, eye: OJO, yaw: player.yaw, pitch: player.pitch * .4, ...NORMAL }, LEVANTARSE, fin, false);
  }

  // lo que enseñan los mandos: la película puesta, si está en marcha y si toca retirarlos
  function repasar() {
    const f = cine.current, on = cine.mode === 'proyeccion';
    if (f !== puesta) { puesta = f; rotulo.textContent = [f?.title, f?.year].filter(Boolean).join(' · '); cartelera.marcar(cine.state.index); }
    if (on !== enMarcha) { enMarcha = on; raiz.dataset.mcButaca = on ? 'pelicula' : 'sala'; ver.textContent = on ? 'Parar' : 'Proyectar'; despertar(); }
    const quieto = on && performance.now() - tocado > CALMA * 1000 && !barra.contains(document.activeElement), fuera = quieto || cartelera.abierta;
    if (fuera !== retirada) { retirada = fuera; barra.classList.toggle('fuera', fuera); }
    if (quieto !== 'mcQuieto' in raiz.dataset) { if (quieto) raiz.dataset.mcQuieto = ''; else delete raiz.dataset.mcQuieto; }
  }
  const soltarCuadro = M.onFrame((t, dt) => {
    if (!butaca) return;
    if (anim) animar(dt);
    else if (Math.hypot(player.x - butaca.x, player.z - butaca.z) > .3) levantarse(true);   // te han llevado a otro sitio
    if (!butaca || saliendo) return;
    // si la mirada se ha ido un poco (un codazo al ratón), a los dos segundos vuelve a la pantalla
    if (anim || player.yaw !== mirada.yaw || player.pitch !== mirada.pitch) mirada.t = 0; else mirada.t += dt;
    if (mirada.t > 2 && desvio() < .25 && !M.cuerpo?.relojAbierto) { const k = Math.min(1, dt * 3); player.yaw += giro(encuadre.yaw - player.yaw) * k; player.pitch += (encuadre.pitch - player.pitch) * k; }
    mirada.yaw = player.yaw; mirada.pitch = player.pitch;
    // la lente es para la pantalla: mirando a otro lado, o al reloj de la muñeca, se ve como de pie
    if (!anim) ponerLente(mezcla(lente(), M.cuerpo?.relojAbierto ? NORMAL : mezcla(encuadre, NORMAL, suave(.3, .85, desvio())), Math.min(1, dt * 8)));
    repasar();
  });

  /* ---------- teclado, ratón y dedo ---------- */
  // con otra cosa encima (la pausa, el plano, el diario) las teclas son suyas
  const tapada = () => (M.modo?.mode ?? 'nave') !== 'nave' || visible(document.getElementById('pause')) || visible(document.getElementById('panel')) || !!M.modules.mapa?.isExpanded?.()
    || [...document.querySelectorAll('[aria-modal="true"]')].some(n => n !== cartelera.el && visible(n));
  const TECLAS = { Space: 'ver', Enter: 'ver', NumpadEnter: 'ver', KeyC: 'cartelera', ArrowLeft: 'antes', ArrowRight: 'otra' };
  for (const k of ['KeyE', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown']) TECLAS[k] = 'levantarse';
  function tecla(e) {
    if (!butaca || !e.isTrusted && e.code !== 'Escape') return;
    if (e.code === 'Escape' && !e.isTrusted) { e.preventDefault(); return levantarse(true); }   // ir.js, que despeja la nave para llevarte a otro sitio
    if (cartelera.abierta) {
      if (cartelera.el.contains(e.target)) return;   // el panel atiende las suyas
      e.stopImmediatePropagation(); cartelera.tecla(e); return;
    }
    if (tapada()) return;
    if (e.code === 'Escape') {
      if (document.pointerLockElement) return;       // el navegador suelta el ratón y la nave abre la pausa, como en cualquier sala
      e.preventDefault(); e.stopImmediatePropagation(); levantarse(); return;
    }
    const que = TECLAS[e.code]; if (!que || e.ctrlKey || e.metaKey || e.altKey) return;
    if (que === 'ver' && barra.contains(document.activeElement)) return;   // con el tabulador en un botón, Intro es para él
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) hacer(que);
  }
  let dedo = null;
  const alPulsar = e => { apretado = e.target.closest?.('#cine-barra button'); if (!butaca || cartelera.abierta) return; if (e.pointerType === 'mouse') return despertar(); if (!barra.contains(e.target)) dedo = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, veia: !retirada }; };
  // un toque en la película saca los mandos, y otro los quita
  const alSoltar = e => {
    if (!dedo || e.pointerId !== dedo.id) return;
    const d = dedo; dedo = null; if (!butaca || e.timeStamp - d.t > 350 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) return;
    tocado = d.veia ? 0 : performance.now();
  };
  const alMover = e => { if (butaca && !document.pointerLockElement && e.pointerType === 'mouse' && (e.movementX || e.movementY)) despertar(); };
  const alRedimensionar = () => {
    if (!butaca || saliendo) return;
    if (cartelera.abierta) medirPanel();
    const b = vertical() ? elegirButaca() : butaca, cerca = desvio() < .3 || b.z !== butaca.z; butaca = b;
    if (anim) return encuadrar();
    encuadre = vista(b, hueco());
    if (cerca) { Object.assign(player, { x: b.x, z: b.z, eye: b.y, yaw: encuadre.yaw, pitch: encuadre.pitch }); ponerLente(encuadre); }
  };
  // si la nave cambia de modo (universo, vuelo…), de sala o te teletransporta, te levantas donde estés
  const alModo = e => { if (e.detail?.mode && e.detail.mode !== 'nave') levantarse(true); };
  const alIrse = () => levantarse(true);
  const alSala = e => { if (e.detail?.id && e.detail.id !== sala.id) levantarse(true); };
  const OYENTES = [['keydown', tecla, true], ['pointerdown', alPulsar, true], ['pointerup', alSoltar, true], ['pointermove', alMover, { passive: true }], ['resize', alRedimensionar], ['malkevnia:mode', alModo], ['malkevnia:teleport', alIrse], ['malkevnia:room', alSala]];
  for (const o of OYENTES) addEventListener(...o);

  /* ---------- la butaca de la nave, cambiada por esta ---------- */
  const k = M.interact.findIndex(q => q.label === ROTULO), vieja = k >= 0 ? M.interact[k] : null;
  if (vieja) M.interact.splice(k, 1);
  const media = e => cine.seats.reduce((a, s) => a + s[e], 0) / cine.seats.length;
  const punto = { x: vieja?.x ?? media('x'), z: vieja?.z ?? media('z'), r: vieja?.r ?? 3.2, label: ROTULO, module: true, run: sentarse };
  M.interact.push(punto);

  return {
    cartelera, sentarse, levantarse,
    get sentado() { return !!butaca; },
    dispose() {
      levantarse(true); soltarCuadro?.();
      for (const o of OYENTES) removeEventListener(...o);
      const i = M.interact.indexOf(punto); if (i >= 0) M.interact.splice(i, 1);
      if (vieja) M.interact.push(vieja);
      cartelera.dispose(); barra?.remove(); sonda?.remove(); document.getElementById('cine-barra-css')?.remove(); raiz.style.removeProperty('--mc-panel');
    },
  };
}
