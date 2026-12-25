//# allFunctionsCalledOnLoad
// Arranque: el telón, la preparación de la nave y la elección de la calidad.
//
// La nave empezaba a pintar en cuanto arrancaba, con los módulos todavía llegando. Cada módulo trae luces y
// materiales, y cada cambio obligaba a la tarjeta gráfica a compilar otra vez casi toda la nave detrás de la
// pantalla de inicio (187 programas compilados para usar 77). Ahora:
//
//   1. con el telón echado no se dibuja nada hasta que todos los módulos están en su sitio;
//   2. la tarjeta compila mientras se montan (adelanto.js). A la vez se calcula la luz, se manda la geometría y otros hilos
//      hacen las texturas de paredes y suelos. Nadie estrena un sombreador hasta que la cola se ha vaciado;
//   3. cada pieza se dibuja una vez a escondidas, en pequeño, y se hacen las fotos de los reflejos (estreno.js): es lo que quita
//      los tirones de la primera visita a cada sala;
//   4. la calidad es la que le toca a la tarjeta gráfica o la que aguantó en la última visita (calidad.js); solo se mide una
//      tarjeta que nadie conoce. Durante la visita se mueve la resolución: cambiar de nivel recompila la nave y se nota;
//   5. se levanta el telón. Quien pulse EMBARCAR antes de tiempo entra solo en cuanto esté lista.

import { NIVELES, recordado, anotar, enAuto, desconocida, techo, escalaInicial } from './calidad.js';
import { empieza, acaba, hito, apuntar } from './diagnostico.js';
import { aplazarReflejos } from './adelanto.js';
import { crearEstreno } from './estreno.js';
import { comprobarTarjeta } from './tarjeta.js';
import { turno } from './ritmo.js';
import { ensayarAbordo, ensayarAMano } from './paneles.js';

const espera = ms => new Promise(r => setTimeout(r, ms));
const HOLGURA = 13;                      // ms de tarjeta gráfica por fotograma: deja sitio para llegar a 60 por segundo

/* ---------- 1 · el telón ---------- */
let telon = null;
export const elTelon = () => telon;

/** Se llama en cuanto existe la nave y antes de su primer fotograma (previo.js). */
export function echarTelon(M) {
  const raiz = document.documentElement, ponerEnNave = M.setRender;
  if (!ponerEnNave) return null;
  let propio = null, abierto = false, retenido = false, tiempo = 0, RP = null;
  import(new URL('modulos/rendimiento/rendimiento.js', document.baseURI).href).then(m => {
    RP = m;
    // se empieza en el nivel que aguantó este equipo la última vez: ahora que no hay nada compilado, cambiarlo no cuesta
    if (enAuto(RP) && !abierto) {
      const info = RP.detect(M.renderer), r = recordado(info.gpu);
      if (r && RP.ajustes()?.nombre !== r.nivel) RP.applyPreset(null, null, r.nivel);
      RP.setEscala(r?.escala || escalaInicial(info, RP.ajustes()));
    }
    // y con el nivel decidido ya se pueden hacer las paredes y los suelos, en otros hilos: si se piden al vestir la nave, la carga acaba esperándolos
    return import(new URL('modulos/iluminacion/materiales.js', document.baseURI).href).then(m => m.materiales.adelantar?.(RP.ajustes()?.nombre));
  }).catch(() => {});
  const pintar = (dt = 1 / 60, t = tiempo) => {
    if (propio) { try { propio(dt, t); return; } catch (e) { console.error('setRender', e); propio = null; } }
    const c = M.composer;
    if (RP) RP.render(M.renderer, M.scene, M.camera, c); else if (c) c.render(); else M.renderer.render(M.scene, M.camera);
  };
  M.setRender = fn => { propio = typeof fn === 'function' ? fn : null; };
  try { aplazarReflejos(M.THREE, M.renderer); } catch (e) { console.warn('reflejos', e); }
  ponerEnNave((dt, t) => { tiempo = t; if (!abierto || retenido) return; const a = performance.now(); pintar(dt, t); apuntar('dibujar', performance.now() - a); });
  // con el telón echado nadie ve moverse nada, y cada fotograma de la nave es tiempo que se le quita a la carga: se dan unos pocos, por si
  // algún módulo cuenta con ellos para acabar lo suyo
  const r = M.renderer, girar = r.setAnimationLoop; let ultimo = 0;
  r.setAnimationLoop = f => girar.call(r, f && ((t, x) => { if (!abierto && t - ultimo < 200) return; ultimo = t; f(t, x); }));
  raiz.classList.add('mk-telon');
  const abrir = () => { if (abierto) return; abierto = true; clearTimeout(seguro); requestAnimationFrame(() => requestAnimationFrame(() => raiz.classList.remove('mk-telon'))); };
  const seguro = setTimeout(abrir, 90000);                       // si la capa no llegara a cargar
  addEventListener('malkevnia:start', abrir, { once: true });
  return telon = { pintar, abrir, get abierto() { return abierto; }, retener(v) { retenido = !!v; } };
}

/* ---------- 2 · EMBARCAR antes de tiempo ---------- */
let embarque = null;
export const elEmbarque = () => embarque;

/** Quien pulsa antes de que la nave esté lista no entra a trompicones: el botón cuenta lo que falta y luego embarca solo. */
export function vigilarEmbarque(boton, { tope = 30000 } = {}) {
  if (!boton) return null;
  let lista = false, pedido = 0, f = 0, rotulo = '';
  const pintar = () => { boton.textContent = `Preparando la nave · ${Math.round(f * 100)} %`; };
  const alPulsar = e => {
    if (lista || e.target?.closest?.('#go') !== boton) return;
    e.stopPropagation(); e.preventDefault(); pedir();
  };
  const pedir = () => { if (pedido) return; pedido = setTimeout(terminar, tope); rotulo = boton.textContent; boton.setAttribute('aria-busy', 'true'); pintar(); };
  const terminar = () => {
    if (lista) return; lista = true; document.removeEventListener('click', alPulsar, true);
    if (!pedido) return;
    clearTimeout(pedido); boton.textContent = rotulo; boton.removeAttribute('aria-busy'); boton.click();
  };
  document.addEventListener('click', alPulsar, true);
  // quien pulsó antes de que esto llegara: lo apuntó el guion que va junto al botón, en index.html
  boton.removeEventListener('click', boton.mkPronto); if (boton.mkRotulo) { boton.textContent = boton.mkRotulo; pedir(); }
  return embarque = { avance(v) { f = v; if (pedido && !lista) pintar(); }, terminar, get lista() { return lista; } };
}

/* ---------- 3 · preparación ---------- */
const TURNO = { inicio: 14, jugando: 3 };   // ms por turno: con la pantalla de inicio delante y ya a bordo

const texturasDe = (escena, renderer) => {
  const l = new Set();
  const mete = t => { if (t?.isTexture && !t.isRenderTargetTexture && !t.isVideoTexture) l.add(t); };
  escena.traverse(o => {
    for (const m of [].concat(o.material || [])) {
      for (const k in m) mete(m[k]);
      const u = m.uniforms || renderer.properties.get(m).uniforms;       // las que pone un parche al compilar solo salen ahí
      for (const k in u) { const v = u[k]?.value; if (Array.isArray(v)) v.forEach(mete); else mete(v); }
    }
  });
  return [...l];
};
const cargada = t => { const i = t.image; if (!i || t.version === 0) return false; if (i.complete === false) return false; return Array.isArray(i) ? i.every(x => x && x.complete !== false) : (i.width ?? i.videoWidth ?? 1) > 0; };

export async function preparar({ M, RP, adelanto = null, jugando = () => false, alAvanzar = () => {}, alCambiar = () => {}, fuera = () => false }) {
  const { renderer, scene, camera, player } = M, gl = renderer.getContext(), T = M.THREE;
  const t0 = performance.now(), res = { nivel: null, ms: 0, programas: 0, texturas: 0, medidas: [] };
  let equipo = RP?.detect?.(renderer) || {};
  const respiro = () => (jugando() ? espera(60) : turno());
  // hasta que la tarjeta gráfica haya acabado lo pedido. Sin esperarla, una modesta acumula la nave entera en la cola y se
  // congela justo al embarcar, con la barra ya en el 100 %
  const acabe = () => new Promise(ok => {
    const s = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return ok(); gl.flush(); const t1 = performance.now();
    const mira = () => { const e = gl.clientWaitSync(s, 0, 0), t = performance.now() - t1; if (e === gl.TIMEOUT_EXPIRED && t < 4000) return void (t < 6 ? turno().then(mira) : setTimeout(mira, 4)); gl.deleteSync(s); ok(); };
    turno().then(mira);
  });
  const luz = () => M.extensiones?.iluminacion?.pipeline || null;
  const nivelActual = () => RP?.ajustes?.()?.nombre || 'medio';

  // ¿Están los sombreadores? Se pregunta empezando por el último: el navegador solo lleva la cuenta de los 128 más nuevos, y por los demás
  // pregunta a la tarjeta, que para la página hasta que vacía su cola. Cuando los nuevos están, la cola ya ha pasado.
  async function listos(tope = 60000) {
    for (const t1 = performance.now(); performance.now() - t1 < tope;) {
      const l = renderer.info.programs || []; let i = l.length - 1;
      while (i >= 0 && (!l[i].isReady || l[i].isReady())) i--;
      if (i < 0) return; alAvanzar(.7 * (1 - (i + 1) / l.length)); await espera(8);
    }
  }

  // La primera vez que dibuja con un sombreador, Three le pregunta a la tarjeta qué variables tiene, y ella contesta cuando acaba lo que tenga
  // delante: entre dibujo y dibujo, la página los esperaba uno a uno. Con la cola recién vaciada no hay nada delante, y se pregunta por todos.
  async function conocer() {
    const l = [...(renderer.info.programs || [])];
    while (l.length && !jugando()) { const t1 = performance.now(); do { const p = l.pop(); p.getUniforms?.(); p.getAttributes?.(); } while (l.length && performance.now() - t1 < 8); await respiro(); }
  }

  /* --- shaders: el programa depende de a dónde se pinte (búfer lineal con postproceso, pantalla sin él) --- */
  async function compilar() {
    try {
      const il = luz();
      if (il?.objetivoHDR || !il) {
        const conPost = conHDR(), destino = renderer.getRenderTarget();
        const bufer = conPost ? (il ? il.objetivoHDR() : new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType })) : null;   // basta uno mínimo del mismo tipo
        il?.pedirInternos?.();                     // los de sus pases, que no cuelgan de ninguna pieza
        try { renderer.setRenderTarget(bufer); renderer.compile(scene, camera); } finally { renderer.setRenderTarget(destino); if (!il) bufer?.dispose(); }
      } else await il.preparar?.();
      await listos();
    } catch (e) { console.warn('preparar: shaders', e); }
  }

  /* --- luz rebotada: se calculó con la nave a medio montar --- */
  // El módulo de iluminación la rehace solo a los 12 s de llegar los últimos muebles, y detrás van las fotos de los reflejos de
  // toda la nave: eran unos cinco segundos de trabajo doble recién embarcado. Se adelanta aquí, mientras compila la gráfica.
  async function rehacerLuz() {
    const mo = luz()?.motor; if (!mo?.hornear || !mo.sondas?.avanzar || jugando()) return;
    try {
      mo.escanear?.(); if (!mo.sondas.horneando && !(mo.estado?.nuevos > 2)) return;
      const fin = mo.hornear(), t = performance.now();
      while (mo.sondas.horneando && !jugando() && performance.now() - t < 8000) { mo.sondas.avanzar(TURNO.inicio); await respiro(); }
      if (!mo.sondas.horneando) await fin;
    } catch (e) { console.warn('preparar: luz', e); }
  }

  /* --- texturas: se decodifican fuera del hilo principal y se suben unas pocas por turno --- */
  // Van detrás de los sombreadores: mientras la tarjeta compila no recoge imágenes, y con el búfer lleno la página se quedaba parada
  async function subirTexturas(desde, hasta) {
    const todas = texturasDe(scene, renderer).filter(cargada);
    await Promise.race([Promise.allSettled(todas.map(t => (t.image instanceof HTMLImageElement && t.image.decode ? t.image.decode() : null))), espera(6000)]);
    for (let i = 0; i < todas.length;) {
      const t1 = performance.now(), tope = jugando() ? TURNO.jugando : TURNO.inicio;
      do { try { renderer.initTexture(todas[i]); res.texturas++; } catch { /* textura rara: ya la subirá Three */ } i++; } while (i < todas.length && performance.now() - t1 < tope);
      alAvanzar(desde + (hasta - desde) * i / todas.length);
      await respiro();
    }
  }

  /* --- dibujar desde otro sitio sin que nadie se entere: todo pasa dentro de una misma tarea --- */
  const desde = (p, fn) => {
    const j = { x: player.x, z: player.z }, pos = camera.position.clone(), rot = camera.rotation.clone();
    try {
      player.x = p.x; player.z = p.z; camera.position.set(p.x, 1.65, p.z); camera.rotation.set(0, p.yaw, 0); camera.updateMatrixWorld();
      M.visibilidad?.colocar?.(); fn();
    } finally { player.x = j.x; player.z = j.z; camera.position.copy(pos); camera.rotation.copy(rot); camera.updateMatrixWorld(); M.visibilidad?.colocar?.(); }
  };
  const salas = M.layout?.rooms || [];
  const vistas = salas.flatMap(r => r.spawn ? [{ sala: r.id, x: r.spawn.x, z: r.spawn.z, yaw: r.spawn.yaw }] : []);
  const conHDR = () => { const il = luz(); return il ? !!il.rasgos.hdr : !!M.composer && RP?.ajustes?.()?.postproceso !== false; };
  const estreno = crearEstreno(M, { respiro, acabe, jugando, conHDR, comunes: () => adelanto?.comunes || [] });
  /** Cada pieza dibujada una vez, un fotograma de verdad (pone la luz al día), las fotos de los reflejos y otro fotograma con ellas. */
  async function pasearASolas(de, a) {
    const il = luz(), tramo = (x, y) => f => alAvanzar(de + (a - de) * (x + (y - x) * f));
    try {
      il?.set?.({ carasPorFrame: 0 });
      Object.assign(res, await estreno.piezas({ alAvanzar: tramo(0, .55) }));
      if (!jugando()) { telon.pintar(); await acabe(); res.fotos = await estreno.fotos({ alAvanzar: tramo(.55, 1) }); }
      if (!jugando()) { telon.pintar(); await acabe(); }
    } finally { il?.set?.({ carasPorFrame: null }); }
  }

  /* --- cuánto tarda una tarjeta gráfica que nadie conoce --- */
  async function medir() {
    // las tres vistas que más cuestan: el puente con sus ventanales, el pasillo entero y una sala llena
    const p = M.rooms?.pasillo, sitios = [vistas.find(v => v.sala === 'puente'), p && { x: p.x0 + 6, z: p.cz, yaw: -Math.PI / 2 }, vistas.find(v => v.sala === 'recreativa')].filter(Boolean);
    // parada, la tarjeta baja de velocidad y tarda el triple en lo mismo: primero se calienta
    for (const t1 = performance.now(); performance.now() - t1 < 700 && !jugando();) { desde(sitios[0], () => { telon.pintar(); telon.pintar(); }); await acabe(); }
    let peor = 0;
    for (const s of sitios) {
      desde(s, () => { telon.pintar(); telon.pintar(); }); await acabe();
      // se queda con la tanda más rápida: la cinemática prepara lo suyo a la vez en la misma tarjeta y estorba a ratos
      let n = 3, ms = Infinity;
      for (let v = 0; v < 4 && !jugando(); v++) { const t1 = performance.now(); desde(s, () => { for (let k = 0; k < n; k++) telon.pintar(); }); await acabe(); const x = (performance.now() - t1) / n; ms = Math.min(ms, x); if (v === 1 && x > 40) break; n = x > 8 ? 3 : 10; }
      if (Number.isFinite(ms)) peor = Math.max(peor, ms); if (jugando()) break;
    }
    return peor;
  }

  /** Las texturas de paredes y suelos las genera la iluminación en otro hilo, y los rótulos y pantallas los pinta el suyo (grabadora.js). Si llegaran a bordo, cada una sería un tirón. */
  async function obra(tope = 9000) { const m = M.extensiones?.iluminacion?.materiales; await Promise.race([Promise.all([m?.pendientes ? m.listas() : null, window.MALKEVNIA_GRABADORA?.acabar()]), espera(tope)]); }
  const fase = (nombre, promesa) => { empieza(nombre); return Promise.resolve(promesa).catch(e => console.warn('preparar:', nombre, e)).then(() => acaba(nombre)); };

  // mientras la tarjeta compila, el procesador calcula la luz y manda la geometría
  const sombreadores = fase('sombreadores', (luz() && adelanto ? Promise.resolve() : compilar()).then(() => adelanto?.terminar({ listos, acabe })).catch(e => { console.warn('adelanto', e); return compilar(); }).then(conocer));
  await Promise.all([
    sombreadores,
    fase('luz', rehacerLuz().then(() => fase('geometría', jugando() ? null : estreno.geometrias().then(n => { res.geometrias = n; })))),
    fase('obra', obra()),
    // y se monta el sonido, callado: hacerlo en el clic de EMBARCAR lo dejaba parado 0,1 s (`preparar`, en audio-nave.js). Pero con la cola de la
    // tarjeta ya vacía: con ella llena, crear el primer AudioContext deja la página parada hasta que se vacía (en Windows, de 3 a 4 s)
    fase('sonido', sombreadores.then(() => window.AudioNave?.preparar?.({ ceder: respiro, sigue: () => !jugando() }))),
  ]);
  // con la cola vacía preguntar es gratis. Si no era la tarjeta de la última visita, se empieza de nuevo con la buena
  if (comprobarTarjeta(gl)) { equipo = RP?.detect?.(renderer) || {}; if (enAuto(RP) && !jugando()) { RP.applyPreset(null, null, recordado(equipo.gpu)?.nivel || equipo.recomendado); await compilar(); } }
  empieza('texturas'); await subirTexturas(.7, .85); acaba('texturas');
  // por software cada fotograma cuesta segundos y ya va en «bajo»: ni se pasea ni se mide
  if (!jugando() && telon && (!equipo.software || window.MALKEVNIA_MEDIR)) {
    telon.retener(true);
    try {
      empieza('salas'); await pasearASolas(.85, .97); acaba('salas');
      if (enAuto(RP) && !jugando() && (desconocida(equipo) || window.MALKEVNIA_MEDIR === 'nivel') && !recordado(equipo.gpu)?.medido) {
        empieza('medida');
        for (let intento = 0; !jugando() && intento < 3; intento++) {
          const nivel = nivelActual(), i = NIVELES.indexOf(nivel), minima = RP.ajustes()?.escalaMin ?? .6, escala = RP.escala?.() ?? 1;
          const ms = (await medir()) / (escala * escala); if (jugando()) break;      // referido a la resolución completa
          res.medidas.push({ nivel, ms: +ms.toFixed(2) });
          const cabe = Math.sqrt(HOLGURA / Math.max(ms, .1));
          const cambiar = async n => { RP.applyPreset(null, null, n); estreno.olvidar(); await compilar(); await subirTexturas(.7, .9); await pasearASolas(.9, .97); };
          if (cabe < minima && i > 0) { await cambiar(NIVELES[i - 1]); continue; }     // ni con la resolución al mínimo
          if (ms < 4 && i < NIVELES.indexOf(techo(equipo)) && !res.medidas.some(m => NIVELES.indexOf(m.nivel) > i)) { await cambiar(NIVELES[i + 1]); continue; }
          RP.setEscala?.(Math.min(1, Math.max(minima, cabe)));
          anotar(equipo.gpu, { nivel, escala: RP.escala(), medido: true, ms: +ms.toFixed(1) }); break;
        }
        acaba('medida');
      }
    } catch (e) { console.warn('preparar: salas', e); } finally { telon.retener(false); }
  }
  // lo último, con la tarjeta ya libre: lo que prepara Chrome para pintar los paneles de a bordo (paneles.js)
  const enTierra = () => !jugando(), sinPaneles = e => console.warn('paneles', e);
  empieza('paneles'); await ensayarAbordo({ sigue: enTierra }).catch(sinPaneles); acaba('paneles');
  res.nivel = nivelActual(); res.escala = RP?.escala?.() ?? 1; res.programas = renderer.info.programs?.length || 0; res.ms = Math.round(performance.now() - t0);
  hito('lista'); alAvanzar(1);
  if (!document.querySelector('#go[aria-busy]')) ensayarAMano({ sigue: enTierra }).catch(sinPaneles);   // quien ya ha pulsado EMBARCAR no espera a esto

  // Cambiar de nivel a bordo (a mano en la pausa, o porque no se puede jugar) recompila la nave. Mientras, se queda el último
  // fotograma y la tarjeta compila en paralelo: hacerlo dibujando la dejaba congelada muchos segundos.
  let ajustes = RP?.ajustes?.(), enCola = false;
  const huella = a => a && [a.nombre, a.sombras, a.postproceso, a.antialias].join();
  RP?.onChange?.(ev => {
    if (ev.tipo !== 'preset') return; const era = huella(ajustes); ajustes = ev.ajustes;
    if (huella(ajustes) === era || enCola || !telon?.abierto || fuera()) return;
    enCola = true; telon.retener(true); alCambiar(ajustes.nombre, true);
    setTimeout(async () => { try { await compilar(); } finally { enCola = false; telon.retener(false); alCambiar(ajustes.nombre, false); } }, 30);
  });
  return res;
}

/**
 * El afinador de rendimiento.js sigue al lienzo de la nave para contar los fotogramas por segundo (los enseña el menú de calidad), pero siempre
 * en pausa: la resolución a bordo la lleva `timon` (calidad.js), que la mueve muchas menos veces.
 */
export function afinar(RP, renderer) {
  if (!RP?.autoTune) return null;
  const c = RP.autoTune(renderer, 60, { cambiarPreset: false });
  c?.pausar?.(true);
  return c;
}
