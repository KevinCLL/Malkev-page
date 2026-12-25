// Montaje del paseo espacial en la nave (contrato de malkevnia-unificada: export default async function montar(M)).
// 1) Amuebla la sala `esclusa` (trajes, panel de presión, compuerta) con M.registerModule('esclusa', …, { replace: true }).
// 2) «Ponerse el traje» o la compuerta abren el modo a pantalla completa 'paseo' (M.modos.entrar si existe; si no, a mano).
// 3) Al volver, el capitán sigue en la esclusa.
import * as THREE from 'three';
import { adelantar, preparar, LAYOUT_POR_DEFECTO, puntoDeRegreso, buildHatchDoor, liberarCompartido, densidad } from './paseo-espacial.js';
import { tallarEsclusa } from './esclusa.js';
import { porTandas, letras, marca } from './ritmo.js';

const esperar = ms => new Promise(r => setTimeout(r, ms));
const esTactil = () => matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches);

/** La pintura equipada en el hangar (módulo de logros): la nave de fuera es la misma que la del viaje y el vuelo libre. */
async function pinturaDelHangar(M) {
  const u = M.logros?.hangar?.equipped?.('casco'); if (!u?.paleta || u.id === 'casco:perla') return undefined;
  let dibujar;   // el dibujo es opcional: sin ese fichero la nave solo cambia de colores (la ruta va partida para que la construcción no lo exija)
  if (u.paleta.motivo) try { ({ dibujarCasco: dibujar } = await import(/* @vite-ignore */ new URL(['..', 'logros', 'pintura.js'].join('/'), import.meta.url).href)); } catch (e) { console.warn('[paseo] sin el dibujo de la pintura', e?.message || e); }
  return { paleta: u.paleta, dibujar };
}

/**
 * Renderer, escena y cámara propios sobre `canvas` (o uno nuevo dentro de `container`). Se resuelve con { paseo, renderer, start, stop, dispose } cuando ya está todo
 * preparado y con el primer fotograma hecho, sin parar la página mientras. Con `vivo()` falso a medio montar lo suelta todo y se resuelve con null.
 * `telon: false` si quien llama ya tapa la espera; `pintura` puede ser una promesa; `previo`, lo que ya esté adelantado (ver `adelantar`, en paseo-espacial.js).
 */
export async function crearModo({ container, canvas, calidad, audio, layout = LAYOUT_POR_DEFECTO, planeta, pintura, previo, onReturn, vivo = () => true, telon = true }) {
  marca('empieza'); const q = calidad || (esTactil() ? 'media' : 'alta');
  const propio = !canvas;
  const c = canvas || Object.assign(document.createElement('canvas'), { style: 'display:block;width:100%;height:100%;touch-action:none' });
  if (propio) container.appendChild(c);
  const renderer = new THREE.WebGLRenderer({ canvas: c, antialias: q === 'baja', powerPreference: 'high-performance' });   // en media y alta el suavizado va en el postproceso
  renderer.debug.checkShaderErrors = !!globalThis.MALKEVNIA_DEPURAR || /[?&]depurar=1/.test(location.search);   // mirar el registro de cada programa hace esperar a la tarjeta
  const scene = new THREE.Scene(); marca('dibujante');
  const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 6000);
  const ajustar = () => {
    const w = container.clientWidth || innerWidth, h = container.clientHeight || innerHeight;
    renderer.setPixelRatio(densidad(q, w, h)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  ajustar();
  // audio compartido de la nave: acepta { context, destination } o la API M.audio (context(), bus())
  let au;
  try {
    if (audio?.context instanceof (window.AudioContext || Object)) au = { context: audio.context, destination: audio.destination };
    else if (typeof audio?.context === 'function') au = { context: audio.context(), destination: audio.bus?.('efectos') };
  } catch { au = undefined; }
  const reloj = new THREE.Clock();
  addEventListener('resize', ajustar);
  let paseo = null, abierto = true;
  function dispose() {
    if (!abierto) return; abierto = false;
    removeEventListener('resize', ajustar);
    renderer.setAnimationLoop(null);
    paseo?.dispose(); liberarCompartido(renderer);   // corta el horneado del cielo si aún seguía
    renderer.dispose(); renderer.forceContextLoss();
    if (propio) c.remove();
  }
  try { paseo = await preparar(renderer, scene, camera, { layout, container, calidad: q, audio: au, planeta, pintura: await pintura, previo, onReturn, vivo, telon }); } catch (e) { dispose(); throw e; }
  if (!paseo) { dispose(); return null; }
  marca('listo');
  return {
    paseo, renderer,
    start() { reloj.getDelta(); renderer.setAnimationLoop(() => paseo.update(reloj.getDelta())); },
    stop() { renderer.setAnimationLoop(null); },
    dispose,
  };
}

export default async function montar(M) {
  const layout = M.layout || window.Malkevnia?.layout || LAYOUT_POR_DEFECTO;
  const hatch = (layout.hatches || [])[0] || LAYOUT_POR_DEFECTO.hatches[0];
  const calidad = () => M.calidad?.() || (esTactil() ? 'media' : 'alta');
  let sala = null, hoja = null, activo = false;

  const handle = await M.registerModule(hatch.room || 'esclusa', {
    async mount(ctx) {   // por tandas: la nave puede estar cargando detrás de otra página
      await letras();
      sala = await porTandas(tallarEsclusa(layout, { paredes: false, luces: false, calidad: calidad() }));
      hoja = buildHatchDoor(hatch, { calidad: calidad() });
      hoja.object.position.z = hatch.z + 0.02;   // en la nave no se ve el grueso del casco: la hoja asoma por dentro de la pared
      ctx.group.add(sala.object, hoja.object);
      for (const c of sala.colliders || []) ctx.addCollider(...c);
      const p = sala.interactPoint || new THREE.Vector3(hatch.x - 2.5, 0, hatch.z - 1.5);
      ctx.addInteract({ x: p.x, z: p.z, r: 1.6, label: 'Ponerse el traje · paseo espacial', run: entrar });
      ctx.addInteract({ x: hatch.x, z: hatch.z - 1.2, r: 1.5, label: 'Compuerta exterior · salir al espacio', run: entrar });
    },
    update(t, dt) { sala?.update?.(dt, t); },
    unmount() { sala?.dispose(); hoja?.dispose(); sala = hoja = null; },
  }, { replace: true });

  // ---------- estando en la esclusa se adelanta en ratos libres lo que el paseo no necesita de la tarjeta, y así se abre antes. Fuera de ella, a los 20 s se olvida
  let previo = null, dentro = false, olvido = 0;
  const cual = () => [calidad(), M.logros?.hangar?.equipped?.('casco')?.id].join('|'), rato = (f, timeout) => (globalThis.requestIdleCallback ? requestIdleCallback(f, { timeout }) : setTimeout(() => f({ didTimeout: true }), timeout / 2));
  async function adelanta(calma = 60) {   // ms: cada cuánto se avanza un poco si no hay ratos libres
    if (activo || !dentro) return;
    const clave = cual(); if (previo?.clave === clave) return;
    const p = previo = { clave, pintura: await pinturaDelHangar(M) }; p.obra = adelantar({ calidad: calidad(), layout, pintura: p.pintura });
    const paso = d => {
      if (previo !== p) return;   // ya lo está usando el paseo, o se ha olvidado
      const ms = d.didTimeout ? 4 : Math.min(6, d.timeRemaining() - 3);
      try { if (p.obra.avanza(performance.now() + ms)) return marca('adelantado'); } catch (e) { console.warn('[paseo] adelantar', e); p.obra = null; return; }
      rato(paso, calma);
    };
    rato(paso, calma);
  }
  const alCambiar = e => {
    dentro = e.detail?.id === (hatch.room || 'esclusa'); clearTimeout(olvido);
    if (dentro) setTimeout(adelanta, 700); else olvido = setTimeout(() => { previo = null; }, 20000);
  };
  addEventListener('malkevnia:room', alCambiar);
  const loPrevio = () => { const p = previo; previo = null; return p?.obra && p.clave === cual() ? p : null; };

  // enlace directo (#paseo): la capa avisa al embarcar; si embarcaste antes de que esto cargara, el aviso ya pasó. Lo del paseo se adelanta ya, sin estorbar a la carga de la nave
  const llevar = () => { const p = puntoDeRegreso(layout); M.teleport?.(p.x, p.z, p.yaw); entrar(); };
  const alDestino = e => { if (e.detail?.modo === 'paseo') llevar(); };
  addEventListener('malkevnia:destino', alDestino);

  async function entrar() {
    if (activo) return; activo = true; marca('pulsado');
    // Se monta en una caja suelta, que se cuelga cuando la nave ya está en negro: su fundido dura más de medio segundo y esa espera se aprovecha.
    const caja = document.createElement('div'); caja.style.cssText = 'position:absolute;inset:0;background:#000';
    let obra = null, colgada = false, fuera = false, volver = null; const hecho = loPrevio();
    const empezar = () => obra ||= crearModo({ container: caja, calidad: calidad(), audio: M.audio, layout, pintura: hecho ? hecho.pintura : pinturaDelHangar(M), previo: hecho?.obra, telon: false, onReturn: r => volver?.(r), vivo: () => !fuera && (!colgada || caja.isConnected) });
    const crear = ({ contenedor, salir }) => { volver = salir; contenedor.appendChild(caja); colgada = true; return empezar(); };
    const pronto = setTimeout(() => empezar().catch(() => {}), 120);   // con el fundido ya en marcha; si falla, se cuenta al esperarla en `crear`
    try {
      // La capa unificada hace el fundido, para la nave, pone el ambiente y nos devuelve a la esclusa.
      // El botón «⟵ Volver a la nave» y Esc los pone el HUD del traje (regreso por la esclusa).
      if (M.modos?.entrar) await M.modos.entrar('paseo', { ambiente: 'paseo', lienzo: false, botonSalir: false, salirConEsc: false, crear });
      else await aMano(crear);
    } catch (e) {
      console.error('[paseo]', e);
      M.showPanel?.('Esclusa', 'Compuerta bloqueada', 'El ciclo de la esclusa no ha respondido. Inténtalo de nuevo en un momento.');
    } finally { activo = false; fuera = true; clearTimeout(pronto); obra?.then(m => m?.dispose(), () => {}); setTimeout(adelanta, 2500); }
  }

  // Sin capa unificada: lo mismo que hacen el universo y el vuelo libre en la nave.
  async function aMano(crear) {
    const fade = document.getElementById('fade');
    const fundido = async v => { if (fade) { fade.style.opacity = v; await esperar(650); } };
    await fundido(1);
    if (document.pointerLockElement) document.exitPointerLock();
    M.suspend?.(); M.movil?.setEnabled?.(false);
    M.setMode ? M.setMode('paseo', 'esclusa') : dispatchEvent(new CustomEvent('malkevnia:mode', { detail: { mode: 'paseo', id: 'esclusa' } }));
    M.audio?.ambiente?.('paseo');
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:30;background:#000;overflow:hidden';
    document.body.appendChild(wrap);
    let fin; const terminado = new Promise(r => { fin = r; });
    let modo;
    try { modo = await crear({ contenedor: wrap, salir: fin }); modo.start(); }
    catch (e) { wrap.remove(); restaurar(); await fundido(0); throw e; }
    await fundido(0);
    const r = await terminado;
    await fundido(1);
    modo.dispose(); wrap.remove();
    restaurar();
    const p = Number.isFinite(r?.x) ? r : puntoDeRegreso(layout);
    M.teleport?.(p.x, p.z, p.yaw); if (M.player) M.player.pitch = 0;
    await fundido(0);
    function restaurar() {
      M.movil?.setEnabled?.(true);
      M.setMode ? M.setMode('nave', 'esclusa') : dispatchEvent(new CustomEvent('malkevnia:mode', { detail: { mode: 'nave', id: 'esclusa', prev: 'paseo' } }));
      M.audio?.ambiente?.('esclusa'); M.resume?.();
    }
  }

  const directo = globalThis.MALKEVNIA_DESTINO?.modo === 'paseo' || /^#?paseo$/i.test(location.hash) || /[#?&]modo=paseo\b/.test(location.hash + location.search);
  if (directo) { if (document.getElementById('start')?.hidden) llevar(); else { dentro = true; adelanta(250); } }
  return { entrar, dispose() { removeEventListener('malkevnia:destino', alDestino); removeEventListener('malkevnia:room', alCambiar); dentro = false; previo = null; handle?.unmount?.(); } };
}
