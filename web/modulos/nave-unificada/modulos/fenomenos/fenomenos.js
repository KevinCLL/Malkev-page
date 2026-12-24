// fenomenos.js · Clima espacial y fenómenos en vuelo para La Malkevnia (Three.js r160)
//
//   const fen = init(scene, camera, { nave: shipObject3D, renderer, sol: { direccion: [x, y, z] } });
//   fen.spawn('asteroides', { intensidad: 0.8 });
//   fen.onEvent((e) => console.log(e.tipo, e));
//   // en tu bucle, antes de renderizar:
//   fen.update(dt);            // o fen.update(dt, posicionNave)
//   fen.dispose();
//
// Tipos: asteroides, cometa, nebulosa, pulsar, erupcion, tormenta, chatarra (se cargan bajo demanda de ./tipos/).
// Ver README.md para la API completa, los eventos y la integración con vuelo-libre, universo-3d y la nave unificada.
import * as THREE from 'three';
import * as N from './nucleo.js';
import { crearEscudo, medirNave } from './escudo.js';
import { estrenar } from './estreno.js';
import { crearHUD } from './hud.js';
import { crearAudio, SOSTENIDOS } from './audio.js';

export const VERSION = '1.1.1';

/** Catálogo de tipos (metadatos para menús). El código de cada uno vive en ./tipos/<id>.js */
export const TIPOS = [
  { id: 'asteroides', nombre: 'Tormenta de asteroides', corto: 'Asteroides', descripcion: 'Lluvia de rocas con impactos en el casco.' },
  { id: 'cometa', nombre: 'Cometa', corto: 'Cometa', descripcion: 'Un cometa cruza el rumbo con su cola de iones y su cola de polvo.' },
  { id: 'nebulosa', nombre: 'Nebulosa', corto: 'Nebulosa', descripcion: 'Nube de gas volumétrica que se puede atravesar.' },
  { id: 'pulsar', nombre: 'Púlsar', corto: 'Púlsar', descripcion: 'Estrella de neutrones cuyos haces barren la nave y hacen parpadear los sistemas.' },
  { id: 'erupcion', nombre: 'Erupción solar', corto: 'Erupción solar', descripcion: 'Fulguración de la estrella y frente de radiación que alcanza la nave.' },
  { id: 'tormenta', nombre: 'Tormenta iónica', corto: 'Tormenta iónica', descripcion: 'Nubes cargadas con relámpagos que pueden descargar sobre el casco.' },
  { id: 'chatarra', nombre: 'Campo de chatarra', corto: 'Chatarra', descripcion: 'Restos de un pecio a la deriva con placas, vigas y contenedores.' },
];
const IDS = TIPOS.map((t) => t.id);
const nuevaSemilla = () => (Math.random() * 2 ** 32) >>> 0;
// Semilla del próximo fenómeno de cada tipo: al saberla de antemano se pueden ir haciendo sus rocas, su carguero… Es de la página, no de un viaje: lo que
// quede preparado al volver a la nave sirve para la salida siguiente.
const proximas = new Map();

export const CALIDADES = {
  baja: { nivel: 0, nombre: 'baja', particulas: 0.25 },
  media: { nivel: 1, nombre: 'media', particulas: 0.5 },
  alta: { nivel: 2, nombre: 'alta', particulas: 0.8 },
  ultra: { nivel: 3, nombre: 'ultra', particulas: 1 },
};
const ALIAS_CALIDAD = { bajo: 'baja', medio: 'media', alto: 'alta', low: 'baja', medium: 'media', high: 'alta' };
/** Acepta 'baja'|'media'|'alta'|'ultra', los nombres del módulo rendimiento ('bajo'…), un número 0..3 o un objeto ajustes. */
export function normalizarCalidad(c, particulas) {
  let base;
  if (c && typeof c === 'object') {
    if (typeof c.nivel === 'number') base = Object.values(CALIDADES)[N.clamp(Math.round(c.nivel), 0, 3)];
    else if (c.nombre) base = CALIDADES[ALIAS_CALIDAD[c.nombre] || c.nombre];
    if (typeof c.particulas === 'number') particulas = c.particulas;
  } else if (typeof c === 'number') base = Object.values(CALIDADES)[N.clamp(Math.round(c), 0, 3)];
  else if (typeof c === 'string') base = CALIDADES[ALIAS_CALIDAD[c] || c];
  if (!base) base = (typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches) ? CALIDADES.media : CALIDADES.alta;
  return { ...base, particulas: typeof particulas === 'number' ? N.clamp(particulas, 0.05, 1) : base.particulas };
}

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const aV3 = (v, out = V3()) => (v == null ? null : Array.isArray(v) ? out.fromArray(v) : out.copy(v));

/**
 * Crea el gestor de fenómenos sobre una escena y una cámara ya existentes.
 * @param {THREE.Scene} scene
 * @param {THREE.Camera} camera
 * @param {object} opts ver README
 */
export function init(scene, camera, opts = {}) {
  if (!scene || !camera) throw new Error('fenomenos: init(scene, camera, opts) necesita escena y cámara');
  const U = opts.escala ?? 1;
  const renderer = opts.renderer || null;
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- raíz en la escena */
  const raiz = new THREE.Group(); raiz.name = 'fenomenos'; scene.add(raiz);

  /* ---------------- calidad */
  let calidad = normalizarCalidad(opts.calidad);
  let quitarRend = null;
  if (opts.rendimiento?.onChange && opts.rendimiento?.ajustes) {
    const R = opts.rendimiento;
    const leer = () => { const a = R.ajustes(); if (a) api.setCalidad(normalizarCalidad(a.nombre, a.particulas)); };
    quitarRend = R.onChange((e) => { if (e?.tipo !== 'escala') leer(); });
    queueMicrotask(leer);
  }

  /* ---------------- la nave */
  const naveObj = opts.nave && opts.nave.isObject3D ? opts.nave : null;
  const naveFn = typeof opts.nave === 'function' ? opts.nave : null;
  const velFn = typeof opts.velocidad === 'function' ? opts.velocidad : null;
  const adelanteLocal = aV3(opts.adelanteLocal ?? [0, 0, -1]).normalize();
  const medida = naveObj ? medirNave(naveObj) : null;
  const radios = opts.escudo?.radios ? aV3(opts.escudo.radios) : medida ? medida.radios : V3(6.2 * U, 3.4 * U, 7.6 * U);
  const centroLocal = opts.escudo?.centro ? aV3(opts.escudo.centro) : medida ? medida.centro : V3();
  const nave = {
    posicion: V3(), velocidad: V3(), adelante: V3(0, 0, -1), arriba: V3(0, 1, 0), derecha: V3(1, 0, 0),
    cuaternion: new THREE.Quaternion(), rapidez: 0, radio: opts.radioNave ?? Math.max(radios.x, radios.y, radios.z) * 0.85,
    radios, centro: centroLocal, objeto: naveObj, salto: false, hiperespacio: false,
  };
  const prevPos = V3(); let primerFrame = true, ultimoCuadro = -Infinity;
  const _a = V3(), _b = V3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _mi = new THREE.Matrix4();

  function leerNave(dt, posArg) {
    if (posArg) nave.posicion.copy(posArg);
    else if (naveObj) naveObj.getWorldPosition(nave.posicion);
    else if (naveFn) aV3(naveFn(), nave.posicion);
    else camera.getWorldPosition(nave.posicion);
    if (naveObj) naveObj.getWorldQuaternion(nave.cuaternion);
    else camera.getWorldQuaternion(nave.cuaternion);
    nave.adelante.copy(adelanteLocal).applyQuaternion(nave.cuaternion).normalize();
    nave.arriba.set(0, 1, 0).applyQuaternion(nave.cuaternion).normalize();
    nave.derecha.crossVectors(nave.adelante, nave.arriba).normalize();
    nave.salto = false;
    if (primerFrame) { prevPos.copy(nave.posicion); primerFrame = false; }
    const d = _a.copy(nave.posicion).sub(prevPos);
    if (velFn) aV3(velFn(), nave.velocidad);
    else if (dt > 0) {
      const lim = Math.max(400 * U, nave.rapidez * dt * 8 + 60 * U);
      if (d.length() > lim) nave.salto = true;
      else nave.velocidad.lerp(_b.copy(d).divideScalar(dt), N.amortiguar(10, dt));
    }
    nave.rapidez = nave.velocidad.length();
    nave.hiperespacio = !!opts.hiperespacio?.() || nave.rapidez > (opts.velocidadHiperespacio ?? 2500 * U);
    prevPos.copy(nave.posicion);
  }

  /** Colisión de una esfera (centro en mundo, radio) con el escudo elipsoidal de la nave. → null | { punto, normal, profundidad } */
  function colision(puntoMundo, radioObjeto = 0) {
    _m.compose(_a.copy(centroLocal).applyQuaternion(nave.cuaternion).add(nave.posicion), nave.cuaternion, _b.set(1, 1, 1));
    _mi.copy(_m).invert();
    const l = _a.copy(puntoMundo).applyMatrix4(_mi);
    const rx = radios.x + radioObjeto, ry = radios.y + radioObjeto, rz = radios.z + radioObjeto;
    const k = Math.sqrt((l.x / rx) ** 2 + (l.y / ry) ** 2 + (l.z / rz) ** 2);
    if (k >= 1) return null;
    const s = l.clone().divideScalar(Math.max(k, 1e-4)); // punto en la superficie (con radio ampliado)
    const sup = V3(s.x * radios.x / rx, s.y * radios.y / ry, s.z * radios.z / rz);
    const normal = V3(sup.x / (radios.x ** 2), sup.y / (radios.y ** 2), sup.z / (radios.z ** 2)).normalize().applyQuaternion(nave.cuaternion);
    return { punto: sup.applyMatrix4(_m), normal, profundidad: 1 - k };
  }

  /* ---------------- sol */
  const sol = { direccion: V3(0.5, 0.25, 0.83).normalize(), color: new THREE.Color(1, 0.92, 0.82), posicion: null, radio: null };
  const solFn = typeof opts.sol === 'function' ? opts.sol : null;
  let luzSol = null, buscaSol = 0;
  function leerSol() {
    const s = solFn ? solFn() : opts.sol;
    if (!s) {   // sin opts.sol, la estrella es la luz direccional más fuerte de la escena
      if (--buscaSol < 0) { buscaSol = 240; let m = 0; luzSol = null; scene.traverse((o) => { if (o.isDirectionalLight && o.visible && o.intensity > m) { m = o.intensity; luzSol = o; } }); }
      if (luzSol) { luzSol.getWorldPosition(_a).sub(luzSol.target.getWorldPosition(_b)); if (_a.lengthSq() > 1e-8) sol.direccion.copy(_a).normalize(); sol.color.copy(luzSol.color); }
      return;
    }
    if (s.isVector3 || Array.isArray(s)) { aV3(s, sol.direccion).normalize(); return; }
    if (s.posicion) { sol.posicion = aV3(s.posicion, sol.posicion || V3()); sol.direccion.copy(sol.posicion).sub(nave.posicion).normalize(); }
    else if (s.direccion) aV3(s.direccion, sol.direccion).normalize();
    if (s.color != null) sol.color.set(s.color);
    if (s.radio != null) sol.radio = s.radio;
  }

  /* ---------------- uniformes compartidos */
  const uniformes = {
    uTiempo: { value: 0 },
    uPixelRatio: { value: 1 },
    uResolucion: { value: new THREE.Vector2(1280, 720) },
  };
  function leerPantalla() {
    if (renderer) { renderer.getDrawingBufferSize(uniformes.uResolucion.value); uniformes.uPixelRatio.value = renderer.getPixelRatio(); }
    else { const pr = Math.min(window.devicePixelRatio || 1, 2); uniformes.uPixelRatio.value = pr; uniformes.uResolucion.value.set(innerWidth * pr, innerHeight * pr); }
  }

  /* ---------------- efectos de pantalla (estado compartido con hud.js y pase.js) */
  const efectos = {
    trauma: 0, temblor: 0, temblorHasta: 0,
    destello: { color: new THREE.Color(1, 1, 1), intensidad: 0, caida: 2 },
    interferencia: 0, interfHasta: 0,
    tinte: { color: new THREE.Color(0, 0, 0), intensidad: 0 },
    vineta: { color: new THREE.Color(1, 0.25, 0.35), intensidad: 0 },
    onda: { t: 99, intensidad: 0 },
    aberracion: 0,
  };
  let tiempo = 0;
  function sacudir(intensidad = 0.4, duracion = 0) {
    intensidad = N.clamp(intensidad, 0, 1);
    if (duracion > 0) { efectos.temblor = Math.max(efectos.temblor, intensidad); efectos.temblorHasta = Math.max(efectos.temblorHasta, tiempo + duracion); }
    else efectos.trauma = Math.min(1, efectos.trauma + intensidad);
  }
  function destello(color = 0xffffff, intensidad = 0.5, duracion = 0.4) {
    intensidad = N.clamp(intensidad, 0, 1) * (reduceMotion ? 0.4 : 1);
    if (intensidad >= efectos.destello.intensidad * 0.8) efectos.destello.color.set(color);
    efectos.destello.intensidad = Math.max(efectos.destello.intensidad, intensidad);
    efectos.destello.caida = 1 / Math.max(0.05, duracion);
  }
  function interferencia(intensidad = 0.5, duracion = 0.3) {
    efectos.interferencia = Math.max(efectos.interferencia, N.clamp(intensidad, 0, 1) * (reduceMotion ? 0.4 : 1));
    efectos.interfHasta = Math.max(efectos.interfHasta, tiempo + duracion);
  }
  function onda(intensidad = 0.6) { efectos.onda.t = 0; efectos.onda.intensidad = N.clamp(intensidad, 0, 1); }

  /* ---------------- luz compartida para destellos (se crea una vez: cambiar el número de luces recompila todo) */
  const luzDeCasa = scene.getObjectByName('fenomenos-luz');   // si el anfitrión ya tiene una con ese nombre se usa esa, y la cuenta de luces no cambia al llegar ni al marcharnos
  const luz = opts.luz === false ? null : luzDeCasa || new THREE.PointLight(0xffffff, 0, 100 * U, 2);
  if (luz && !luzDeCasa) { luz.name = 'fenomenos-luz'; raiz.add(luz); }
  let luzPedida = null;
  function pedirLuz(posicion, color = 0xffffff, intensidad = 1, alcance = 100 * U) {
    if (!luz) return;
    if (!luzPedida || intensidad > luzPedida.intensidad) luzPedida = { posicion: aV3(posicion, V3()), color, intensidad, alcance };
  }

  /* ---------------- escudo, HUD, audio */
  const escudo = crearEscudo({ raiz, radios, centro: centroLocal, U });
  let escudos = 1, ultimoGolpe = -99, avisoEscudos = false;

  const hudCont = opts.hud === false ? null : (opts.hud instanceof HTMLElement ? opts.hud : (renderer?.domElement?.parentElement || document.body));
  const hud = hudCont ? crearHUD({ contenedor: hudCont, efectosDOM: opts.efectosPantalla !== false, tipos: TIPOS, modo: opts.modo }) : null;

  let audio = null;
  if (opts.audio) {
    try { audio = crearAudio(typeof opts.audio === 'object' ? opts.audio : {}); } catch (e) { console.warn('fenomenos: audio no disponible', e); }
  }

  /* ---------------- eventos */
  const oyentes = new Set();
  function emitir(ev) {
    for (const cb of oyentes) { try { cb(ev); } catch (e) { console.error('fenomenos: oyente', e); } }
  }
  const sostenidos = new Map();
  function sonar(nombre, params = {}) {
    if (audio) { try { audio.reproducir(nombre, params); } catch (e) { console.warn('fenomenos: audio', e); } }
    if (!SOSTENIDOS.has(nombre)) { emitir({ tipo: 'sonido', nombre, ...params }); return; }
    // los sostenidos se piden en cada fotograma: el evento sale al empezar, cuatro veces por segundo mientras duran y al apagarse
    const k = nombre + ':' + (params.clave ?? ''), u = sostenidos.get(k), nivel = N.clamp(params.nivel ?? params.intensidad ?? 0.5, 0, 1), suena = nivel > 0.001;
    if (!suena && u == null) return;
    if (suena && u != null && tiempo - u < 0.25) return;
    if (suena) sostenidos.set(k, tiempo); else sostenidos.delete(k);
    emitir({ tipo: 'sonido', nombre, sostenido: true, ...params, nivel });
  }
  function panDe(punto) {
    camera.getWorldPosition(_a); const d = _b.copy(punto).sub(_a).normalize();
    const der = V3(1, 0, 0).applyQuaternion(camera.getWorldQuaternion(_q));
    return N.clamp(d.dot(der), -1, 1);
  }

  /* ---------------- instancias */
  const cargados = new Map();   // id → definición del tipo
  const cargando = new Map();   // id → Promise
  const activos = [];           // instancias vivas
  let contador = 0;

  function cargarTipo(tipo) {
    if (cargados.has(tipo)) return Promise.resolve(cargados.get(tipo));
    if (cargando.has(tipo)) return cargando.get(tipo);
    const url = opts.rutaTipos ? new URL(tipo + '.js', opts.rutaTipos) : new URL('./tipos/' + tipo + '.js', import.meta.url);
    const p = import(url.href).then((m) => { const def = m.default || m; cargados.set(tipo, def); cargando.delete(tipo); return def; })
      .catch((e) => { cargando.delete(tipo); throw e; });
    cargando.set(tipo, p); return p;
  }

  function crearInstancia(h, def, params) {
    const grupo = new THREE.Group(); grupo.name = 'fenomeno-' + h.tipo + '-' + h.id;
    const semilla = params.semilla ?? nuevaSemilla();
    const reg = { h, def, grupo, inst: null, estado: { fase: 'aviso', intensidad: 0, dentro: false, distancia: null }, tinte: null, carga: null, avisos: new Set(), medidores: new Set(), terminado: false, nombre: def.nombre || h.tipo, mostrado: false, previos: [], sueltos: [], cola: [] };
    const ctx = {
      THREE, scene, camera, renderer, grupo, U, nave, sol, uniformes, glsl: N.GLSL, util: N,
      get calidad() { return calidad; },
      get tiempo() { return tiempo; },
      rnd: N.azar(semilla), semilla,
      emitir: (tipo, detalle = {}) => emitir({ tipo, fenomeno: h.tipo, id: h.id, ...detalle }),
      fase(nombre) { if (reg.estado.fase !== nombre) { reg.estado.fase = nombre; emitir({ tipo: 'fase', fenomeno: h.tipo, id: h.id, fase: nombre }); } },
      avisar(texto, nivel = 'info', o = {}) {
        const clave = h.id + ':' + (o.clave || texto);
        reg.avisos.add(clave);
        hud?.aviso({ clave, titulo: o.titulo || reg.nombre, texto, nivel, duracion: o.duracion ?? 4.5, cuenta: o.cuenta, tipo: h.tipo });
        if ((nivel === 'precaucion' || nivel === 'peligro') && o.sonido !== false && !reg.avisos.has(clave + '#s')) { reg.avisos.add(clave + '#s'); sonar('alarma', { nivel }); }
        emitir({ tipo: 'aviso', fenomeno: h.tipo, id: h.id, texto, nivel, titulo: o.titulo || reg.nombre });
      },
      quitarAviso(clave) { hud?.quitarAviso(h.id + ':' + clave); },
      medidor(clave, valor, o = {}) {
        const k = clave; reg.medidores.add(k);
        hud?.medidor(k, valor, o);
        if (valor != null) emitir({ tipo: 'medidor', fenomeno: h.tipo, id: h.id, clave: k, valor, etiqueta: o.etiqueta });
      },
      sacudir: (i, d) => { sacudir(i, d); emitir({ tipo: 'sacudida', fenomeno: h.tipo, id: h.id, intensidad: i, duracion: d || 0 }); },
      destello: (c, i, d) => { destello(c, i, d); emitir({ tipo: 'destello', fenomeno: h.tipo, id: h.id, color: new THREE.Color(c).getHex(), intensidad: i, duracion: d }); },
      interferencia: (i, d) => { interferencia(i, d); emitir({ tipo: 'interferencia', fenomeno: h.tipo, id: h.id, intensidad: i, duracion: d }); },
      onda: (i) => { onda(i); emitir({ tipo: 'onda', fenomeno: h.tipo, id: h.id, intensidad: i }); },
      tinte(color, intensidad = 0) { reg.tinte = intensidad > 0.001 ? { color: new THREE.Color(color), intensidad: N.clamp(intensidad, 0, 1) } : null; },
      luz: pedirLuz,
      sonido: (nombre, params = {}) => sonar(nombre, { clave: h.id, fenomeno: h.tipo, ...params }),
      pan: panDe,
      colision,
      escudo: {
        impacto: (punto, color, intensidad) => escudo.impacto(punto, color, intensidad, nave),
        carga: (color, intensidad = 0) => { reg.carga = intensidad > 0.001 ? { color: new THREE.Color(color), intensidad: N.clamp(intensidad, 0, 1) } : null; },
      },
      impacto({ punto, intensidad = 0.5, color = 0xb59bff, material = 'roca', normal = null, sacudida = true } = {}) {
        intensidad = N.clamp(intensidad, 0, 1);
        const p = punto ? aV3(punto, V3()) : V3().copy(nave.posicion).addScaledVector(nave.adelante, radios.z);
        escudo.impacto(p, color, 0.35 * Math.min(1, intensidad * 4) + intensidad * 0.65, nave);   // los golpecitos (hielo, polvo) apenas marcan la burbuja
        const sinEscudo = escudos <= 0.001;
        if (sacudida) sacudir(Math.min(1, intensidad * (sinEscudo ? 1.1 : 0.75)));
        if (intensidad > 0.55) destello(color, 0.12 + intensidad * 0.18, 0.25);
        efectos.vineta.intensidad = Math.max(efectos.vineta.intensidad, sinEscudo ? 0.9 * intensidad + 0.2 : 0.45 * intensidad);
        efectos.aberracion = Math.max(efectos.aberracion, intensidad * 0.8);
        if (sinEscudo) interferencia(0.35 * intensidad + 0.15, 0.25);
        escudos = Math.max(0, escudos - intensidad * (opts.danoImpacto ?? 0.1));
        ultimoGolpe = tiempo;
        sonar('impacto', { clave: h.id, fenomeno: h.tipo, intensidad, material, pan: panDe(p) });
        emitir({ tipo: 'impacto', fenomeno: h.tipo, id: h.id, intensidad, punto: p, color: new THREE.Color(color).getHex(), material, normal, escudos });
      },
      /** Ejecuta fn(renderer, camera) justo antes de cada render del anfitrión, con la cámara definitiva (desde que el fenómeno se ve y hasta que termina). */
      antesDeRenderizar(fn) { reg.previos.push(fn); },
      /** Avisa de una escena que el fenómeno dibuja por su cuenta en otra imagen (el gas volumétrico): también se prepara antes de salir. */
      aparte(escena) { reg.sueltos.push(escena); },
      /** Ejecuta fn() dentro de `seg` segundos de simulación (se cancela solo si el fenómeno termina antes). */
      luego(seg, fn) { reg.cola.push({ t: tiempo + seg, fn }); },
      terminado() { reg.terminado = true; },
    };
    reg.ctx = ctx;
    const p = { intensidad: 0.7, ...(def.defaults || {}), ...params };
    if (p.posicion != null) p.posicion = aV3(p.posicion, V3());
    reg.inst = def.crear(ctx, p) || {};
    if (reg.inst.estado && typeof reg.inst.estado === 'object') reg.estado = reg.inst.estado;
    if (reg.inst.nombre) reg.nombre = reg.inst.nombre;
    h._reg = reg;
    activos.push(reg);
    // Compilación asíncrona de sombreadores (evita tirones): el grupo entra en escena cuando está listo.
    const meter = () => { if (!reg.terminado && !reg.quitado) { raiz.add(grupo); reg.mostrado = true; } };
    if (renderer?.compileAsync && opts.compilarAsync !== false) compilar(grupo, reg.sueltos, () => !reg.quitado).then(meter); else meter();
    emitir({ tipo: 'inicio', fenomeno: h.tipo, id: h.id, nombre: reg.nombre, params: p });
    return reg;
  }

  /* ---------------- preparar en la tarjeta lo que va a salir */
  const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
  /** Espera, sin parar la página, a que la tarjeta acabe lo que tiene pedido. */
  async function turno() {
    const gl = renderer.getContext(), f = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) return; gl.flush();
    for (const fin = performance.now() + 4000; !disposed && gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() < fin;) await espera(4);
    gl.deleteSync(f);
  }
  /**
   * Compila y estrena un grupo antes de que entre en escena, sin parar la página. Si el anfitrión sabe hacerlo, lo hace él: `opts.preparar(objeto, { aparte })`,
   * con `aparte` para lo que se dibuja solo, sin las luces de la escena. Si no, aquí: `opts.destino()` dice en qué imagen se pinta la escena, porque con un
   * composer no es el lienzo, y un programa preparado para el lienzo no sirve (Three compilaría otro en el primer fotograma, de golpe).
   */
  async function compilar(grupo, sueltos = [], vivo = () => true) {
    try {
      if (opts.preparar) { await Promise.all([grupo && opts.preparar(grupo), ...sueltos.map((e) => opts.preparar(e, { aparte: true }))]); return; }
      const rt0 = renderer.getRenderTarget(), destino = opts.destino?.() || null, mats = [];
      // sus luces cuentan si aún no cuelga de la escena; si ya cuelga (el escudo), three las contaría dos veces y el programa sería otro
      const pieza = grupo && { traverse: (f) => grupo.traverse(f), traverseVisible: (f) => { if (!dentro(grupo)) grupo.traverseVisible(f); } };
      try { if (pieza) { renderer.setRenderTarget(destino); mats.push(...renderer.compile(pieza, camera, scene)); } if (sueltos.length) { renderer.setRenderTarget(cuadrito()); for (const e of sueltos) mats.push(...renderer.compile(e, camera)); } } finally { renderer.setRenderTarget(rt0); }
      let faltan = []; for (const m of mats) for (const p of renderer.properties?.get(m).programs?.values() ?? []) faltan.push(p);
      for (const fin = performance.now() + 9000; ; await espera(10)) { faltan = faltan.filter((p) => renderer.info.programs.includes(p) && !p.isReady()); if (!faltan.length || disposed || performance.now() > fin) break; }
      if (disposed || !vivo()) return;
      // y se dibuja una vez, por tandas, también lo que empieza escondido: es entonces cuando la tarjeta acaba de preparar cada programa y sube mallas y texturas
      const sigue = () => !disposed && vivo();
      if (destino && grupo) await estrenar(renderer, scene, camera, { objetos: grupo, destino: cuadrito(destino.samples), turno, vivo: sigue });
      if (destino) for (const e of sueltos) if (sigue()) await estrenar(renderer, e, ojo0, { destino: cuadrito(), turno, vivo: sigue });
    } catch (e) { console.warn('fenomenos: preparar', e); }
  }
  const dentro = (o) => { for (; o; o = o.parent) if (o === scene) return true; return false; };
  const minis = new Map(), ojo0 = new THREE.Camera();   // imágenes de 4×4 donde se estrena, una por número de muestras
  const cuadrito = (muestras = 0) => { let m = minis.get(muestras); if (!m) minis.set(muestras, m = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: muestras })); return m; };

  /* ---------------- trabajo adelantado: ruidos, rocas, el carguero… se hacen por partes, entre fotograma y fotograma */
  const horno = [];
  function hornear() {
    for (const fin = performance.now() + 3; horno.length && performance.now() < fin;) { try { if (horno[0].next().done) horno.shift(); } catch (e) { console.warn('fenomenos: previo', e); horno.shift(); } }
  }
  function adelantarTipo(tipo) {
    cargarTipo(tipo).then((def) => { if (disposed || !def.previo) return; if (!proximas.has(tipo)) proximas.set(tipo, nuevaSemilla()); horno.push(def.previo(proximas.get(tipo))); }).catch(() => {});
  }
  if (renderer) horno.push(N.previoRuido2D(), N.previoRuido3D());

  function quitar(reg, motivo = 'fin') {
    if (reg.quitado) return;
    reg.quitado = true;
    const i = activos.indexOf(reg); if (i >= 0) activos.splice(i, 1);
    reg.previos.length = 0;
    try { reg.inst.dispose?.(); } catch (e) { console.error('fenomenos: dispose', reg.h.tipo, e); }
    raiz.remove(reg.grupo); N.liberar(reg.grupo);
    for (const k of reg.avisos) if (!k.endsWith('#s')) hud?.quitarAviso(k, true);
    for (const k of reg.medidores) hud?.medidor(k, null);
    audio?.soltar?.(reg.h.id);
    for (const k of [...sostenidos.keys()]) if (k.endsWith(':' + reg.h.id)) { sostenidos.delete(k); emitir({ tipo: 'sonido', nombre: k.split(':')[0], sostenido: true, nivel: 0, fenomeno: reg.h.tipo, clave: reg.h.id }); }
    reg.h._vivo = false; if (clima.activo && !disposed) adelantarTipo(reg.h.tipo);
    emitir({ tipo: 'fin', fenomeno: reg.h.tipo, id: reg.h.id, motivo });
  }

  function spawn(tipo, params = {}) {
    if (!IDS.includes(tipo) && !opts.tiposExtra?.includes(tipo)) throw new Error('fenomenos: tipo desconocido «' + tipo + '». Tipos: ' + IDS.join(', '));
    const h = {
      id: 'f' + (++contador), tipo, _vivo: true, _reg: null, _pendienteFin: false,
      get nombre() { return this._reg?.nombre || TIPOS.find((t) => t.id === tipo)?.nombre || tipo; },
      get estado() { return this._reg?.estado || { fase: 'cargando', intensidad: 0 }; },
      get vivo() { return this._vivo; },
      get instancia() { return this._reg?.inst || null; },
      terminar() { if (this._reg) { try { this._reg.inst.terminar ? this._reg.inst.terminar() : (this._reg.terminado = true); } catch (e) { this._reg.terminado = true; } } else this._pendienteFin = true; },
    };
    const semilla = params.semilla ?? proximas.get(tipo) ?? nuevaSemilla(); if (params.semilla == null) proximas.delete(tipo);
    const crear = (d) => {
      if (disposed || h._pendienteFin) { h._vivo = false; return h; }
      if (performance.now() - ultimoCuadro > 250) { leerNave(0); leerSol(); }   // aún sin fotogramas (o parados hace rato): la nave, donde esté ahora
      try { crearInstancia(h, d, { ...params, semilla }); } catch (e) { console.error('fenomenos: error al crear', tipo, e); h._vivo = false; emitir({ tipo: 'error', fenomeno: tipo, id: h.id, error: String(e?.message || e) }); }
      return h;
    };
    // lo que no estuviera ya adelantado se hace ahora, a trozos; con todo a punto, el fenómeno se crea en el acto
    const def = cargados.get(tipo), previo = def?.previo?.(semilla);
    if (def && (!previo || previo.next().done)) { crear(def); h.listo = Promise.resolve(h); }
    else h.listo = cargarTipo(tipo).then(async (d) => {
      const g = previo || d.previo?.(semilla);
      for (let fin = performance.now() + 4; g && !g.next().done;) if (performance.now() > fin) { await espera(0); fin = performance.now() + 4; }
      return crear(d);
    }).catch((e) => { console.error('fenomenos: no se pudo cargar', tipo, e); h._vivo = false; emitir({ tipo: 'error', fenomeno: tipo, id: h.id, error: String(e?.message || e) }); return h; });
    return h;
  }

  /* ---------------- director de clima (fenómenos al azar) */
  const clima = { activo: false, tipos: IDS.slice(), pausa: [18, 40], intensidad: [0.5, 0.9], puede: null, siguiente: 0, actual: null, ultimo: null };
  function configurarClima(on = true, o = {}) {
    if (typeof on === 'object') { o = on; on = o.activo ?? true; }
    clima.activo = !!on;
    if (o.tipos) clima.tipos = o.tipos.filter((t) => IDS.includes(t));
    if (o.pausa) clima.pausa = o.pausa;
    if (o.intensidad) clima.intensidad = o.intensidad;
    if (o.puede !== undefined) clima.puede = o.puede;      // () => boolean: si devuelve false no se lanza nada y lo que haya se despide
    if (clima.activo) clima.tipos.forEach(adelantarTipo);
    clima.siguiente = tiempo + (o.primero ?? N.lerp(clima.pausa[0], clima.pausa[1], Math.random()) * 0.4);
  }
  function pasoClima() {
    if (!clima.activo || nave.hiperespacio) return;
    if (clima.puede && !clima.puede()) {
      if (clima.actual?.vivo && clima.actual.estado.fase !== 'disipando') clima.actual.terminar();
      clima.siguiente = Math.max(clima.siguiente, tiempo + 8); return;
    }
    if (clima.actual && clima.actual.vivo) return;
    if (clima.actual && !clima.actual.vivo) { clima.actual = null; clima.siguiente = tiempo + N.lerp(clima.pausa[0], clima.pausa[1], Math.random()); return; }
    if (activos.length) { clima.siguiente = Math.max(clima.siguiente, tiempo + 6); return; }   // hay algo lanzado a mano: se espera
    if (tiempo < clima.siguiente) return;
    const opciones = clima.tipos.filter((t) => t !== clima.ultimo);
    const tipo = opciones[Math.floor(Math.random() * opciones.length)] || clima.tipos[0];
    clima.ultimo = tipo;
    clima.actual = spawn(tipo, { intensidad: N.lerp(clima.intensidad[0], clima.intensidad[1], Math.random()) });
  }
  if (opts.clima) configurarClima(true, typeof opts.clima === 'object' ? opts.clima : {});

  /* ---------------- sacudida de cámara (justo antes de renderizar, sin tocar la lógica del anfitrión) */
  const sacudirCamara = opts.sacudirCamara !== false;
  const camGuardada = { p: V3(), q: new THREE.Quaternion(), activa: false };
  const prevAntes = scene.onBeforeRender, prevDespues = scene.onAfterRender;
  let ultimoAuto = 0;
  const amplitud = { pos: (opts.sacudida?.posicion ?? 0.12) * U, rot: opts.sacudida?.rotacion ?? 0.028 };
  function nSuave(t, f, s) { return Math.sin(t * f + s) * 0.6 + Math.sin(t * f * 2.17 + s * 1.7) * 0.3 + Math.sin(t * f * 4.31 + s * 0.3) * 0.1; }
  scene.onBeforeRender = function (rend, sc, cam, target) {
    if (prevAntes && prevAntes !== scene.onBeforeRender) { try { prevAntes.call(this, rend, sc, cam, target); } catch (e) { console.error(e); } }
    if (opts.auto && cam === camera) {   // con EffectComposer siempre hay render target: se filtra por cámara y por tiempo
      const ahora = performance.now();
      if (ahora - ultimoAuto > 4) { const dt = ultimoAuto ? Math.min(0.1, (ahora - ultimoAuto) / 1000) : 1 / 60; ultimoAuto = ahora; update(dt); }
    }
    if (cam !== camera || disposed) return;
    aplicarSacudida();
    // pases previos de los fenómenos (raymarching a menor resolución) con la cámara definitiva del fotograma. Los que aún se están preparando no
    // dibujan: usar un programa a medio compilar deja la página parada hasta que la tarjeta lo acaba
    let rt, ac;
    for (const r of activos) if (r.mostrado) for (let i = r.previos.length; i--;) {
      if (rt === undefined) { rt = rend.getRenderTarget(); ac = rend.autoClear; }
      try { r.previos[i](rend, cam); } catch (e) { console.error('fenomenos: pase previo', e); r.previos.splice(i, 1); }
    }
    if (rt !== undefined) { rend.autoClear = ac; rend.setRenderTarget(rt); }
  };
  function aplicarSacudida() {
    if (!sacudirCamara) return;
    const tr = Math.max(efectos.trauma, efectos.temblorHasta > tiempo ? efectos.temblor : 0);
    if (tr < 0.002) return;
    const s = tr * tr * (reduceMotion ? 0.25 : 1);
    camGuardada.p.copy(camera.position); camGuardada.q.copy(camera.quaternion); camGuardada.activa = true;
    const t = tiempo;
    camera.translateX(nSuave(t, 23, 1.3) * s * amplitud.pos);
    camera.translateY(nSuave(t, 21, 4.1) * s * amplitud.pos);
    camera.rotateX(nSuave(t, 17, 7.7) * s * amplitud.rot);
    camera.rotateY(nSuave(t, 19, 2.9) * s * amplitud.rot);
    camera.rotateZ(nSuave(t, 13, 5.3) * s * amplitud.rot * 1.4);
    camera.updateMatrixWorld();
  }
  scene.onAfterRender = function (rend, sc, cam) {
    if (prevDespues && prevDespues !== scene.onAfterRender) { try { prevDespues.call(this, rend, sc, cam); } catch (e) { console.error(e); } }
    if (camGuardada.activa) { camera.position.copy(camGuardada.p); camera.quaternion.copy(camGuardada.q); camera.updateMatrixWorld(); camGuardada.activa = false; }
  };

  /* ---------------- bucle */
  let pausado = false, disposed = false;
  const tinteAcum = new THREE.Color(), cargaAcum = new THREE.Color();
  function update(dt = 1 / 60, posNave) {
    if (disposed) return;
    dt = N.clamp(dt || 0, 0, 0.1); ultimoCuadro = performance.now();
    leerNave(dt, posNave);
    if (pausado) { hud?.update(0, efectos); return; }
    tiempo += dt;
    leerSol(); leerPantalla();
    uniformes.uTiempo.value = tiempo;

    // fenómenos
    for (let i = activos.length - 1; i >= 0; i--) {
      const reg = activos[i];
      if (reg.h._pendienteFin) { reg.h._pendienteFin = false; try { reg.inst.terminar ? reg.inst.terminar() : (reg.terminado = true); } catch { reg.terminado = true; } }
      if (!reg.terminado) {
        try {
          for (let k = 0; k < reg.cola.length; k++) if (reg.cola[k].t <= tiempo) { const [c] = reg.cola.splice(k--, 1); c.fn(); }
          reg.inst.update?.(dt, tiempo);
        } catch (e) { console.error('fenomenos: error en', reg.h.tipo, e); reg.terminado = true; emitir({ tipo: 'error', fenomeno: reg.h.tipo, id: reg.h.id, error: String(e?.message || e) }); }
      }
      if (reg.terminado) quitar(reg);
    }

    // tintes y carga del escudo agregados
    let ti = 0, ci = 0; tinteAcum.setRGB(0, 0, 0); cargaAcum.setRGB(0, 0, 0);
    for (const reg of activos) {
      if (reg.tinte) { tinteAcum.r += reg.tinte.color.r * reg.tinte.intensidad; tinteAcum.g += reg.tinte.color.g * reg.tinte.intensidad; tinteAcum.b += reg.tinte.color.b * reg.tinte.intensidad; ti = Math.max(ti, reg.tinte.intensidad); }
      if (reg.carga) { cargaAcum.r += reg.carga.color.r * reg.carga.intensidad; cargaAcum.g += reg.carga.color.g * reg.carga.intensidad; cargaAcum.b += reg.carga.color.b * reg.carga.intensidad; ci = Math.max(ci, reg.carga.intensidad); }
    }
    if (ti > 0) { const sum = tinteAcum.r + tinteAcum.g + tinteAcum.b; if (sum > 0) tinteAcum.multiplyScalar(1 / Math.max(sum / 3, 1e-3) / 3); }
    efectos.tinte.color.lerp(ti > 0 ? tinteAcum : efectos.tinte.color, N.amortiguar(4, dt));
    efectos.tinte.intensidad += (ti - efectos.tinte.intensidad) * N.amortiguar(3, dt);

    // decaimientos
    efectos.trauma = Math.max(0, efectos.trauma - dt * 1.15);
    if (efectos.temblorHasta < tiempo) efectos.temblor = Math.max(0, efectos.temblor - dt * 2);
    efectos.destello.intensidad = Math.max(0, efectos.destello.intensidad - dt * efectos.destello.caida);
    if (tiempo > efectos.interfHasta) efectos.interferencia = Math.max(0, efectos.interferencia - dt * 3.5);
    efectos.vineta.intensidad = Math.max(0, efectos.vineta.intensidad - dt * 1.4);
    efectos.aberracion = Math.max(0, efectos.aberracion - dt * 2.5);
    efectos.onda.t += dt;

    // escudos: recarga lenta tras 3 s sin golpes
    if (tiempo - ultimoGolpe > 3 && escudos < 1) escudos = Math.min(1, escudos + dt * (opts.recargaEscudos ?? 0.06));
    if (escudos <= 0.001 && !avisoEscudos) { avisoEscudos = true; hud?.aviso({ clave: 'nucleo:escudos', titulo: 'Escudos', texto: 'Escudos a cero. El casco aguanta; mejor cambiar de rumbo.', nivel: 'peligro', duracion: 4 }); sonar('alarma', { nivel: 'peligro' }); emitir({ tipo: 'aviso', texto: 'Escudos agotados', nivel: 'peligro', titulo: 'Escudos' }); }
    if (escudos > 0.3) avisoEscudos = false;
    const hayActivos = activos.some((r) => r.estado.fase !== 'aviso');
    hud?.medidor('nucleo:escudos', (hayActivos || escudos < 0.999) ? escudos : null, { etiqueta: 'Escudos', color: escudos < 0.25 ? '#ff7a8a' : '#9fe3ff', orden: -1 });

    // escudo visual
    escudo.update(dt, tiempo, nave, ci > 0 ? cargaAcum.multiplyScalar(1 / Math.max(ci, 1e-3)) : null, ci, efectos.interferencia);

    // luz compartida
    if (luz) {
      if (luzPedida) {
        luz.position.copy(luzPedida.posicion); luz.color.set(luzPedida.color); luz.intensity = luzPedida.intensidad; luz.distance = luzPedida.alcance; luzPedida = null;
        // desde la cabina, un destello pegado al cristal quemaría el salpicadero: se aleja y se modera
        camera.getWorldPosition(_a); const dc = _a.distanceTo(luz.position), min = 14 * U;
        if (dc < min && _a.distanceTo(nave.posicion) < nave.radio * 1.4) { luz.position.sub(_a).multiplyScalar(min / Math.max(dc, 1e-3)).add(_a); luz.intensity = Math.min(luz.intensity * (min / Math.max(dc, 0.5 * U)) ** 2, 200 * U * U); luz.distance = Math.max(luz.distance, 60 * U); }
      }
      else luz.intensity *= Math.exp(-dt * 12);
    }

    pasoClima();
    hud?.activos(activos.map((r) => ({ id: r.h.id, tipo: r.h.tipo, nombre: r.nombre, ...r.estado })));
    hud?.update(dt, efectos);
    audio?.update?.(dt);
    raiz.updateMatrixWorld(true);
    if (horno.length) hornear();
  }

  /* ---------------- API */
  const api = {
    VERSION, TIPOS, U,
    get nave() { return nave; },
    get sol() { return sol; },
    get efectos() { return efectos; },
    get calidad() { return calidad; },
    get tiempo() { return tiempo; },
    get raiz() { return raiz; },
    get hud() { return hud; },
    get audio() { return audio; },
    /** Trauma de cámara actual 0..1, para anfitriones que prefieren aplicar su propia sacudida (y pasan sacudirCamara:false). */
    get sacudida() { return Math.max(efectos.trauma, efectos.temblorHasta > tiempo ? efectos.temblor : 0); },
    spawn,
    update,
    /** Compila y estrena sin parar la página algo que saldrá más tarde: `aparte` si se dibuja por su cuenta (el pase de efectos) y no con la escena. */
    preparar: (objeto, { aparte = false } = {}) => (renderer?.compileAsync ? (aparte ? compilar(null, [objeto]) : compilar(objeto)) : Promise.resolve()),
    onEvent(cb) { oyentes.add(cb); return () => oyentes.delete(cb); },
    precargar(tipos = IDS) { return Promise.all(tipos.map((t) => cargarTipo(t).catch((e) => { console.warn('fenomenos: precarga', t, e); return null; }))); },
    activos() { return activos.map((r) => r.h); },
    terminarTodos(inmediato = false) { for (const r of activos.slice()) { if (inmediato) quitar(r, 'cancelado'); else r.h.terminar(); } },
    clima: configurarClima,
    get climaActivo() { return clima.activo; },
    setCalidad(c) { calidad = normalizarCalidad(c, c?.particulas); for (const r of activos) { try { r.inst.setCalidad?.(calidad); } catch (e) { console.warn(e); } } emitir({ tipo: 'calidad', calidad }); },
    setSol(s) { opts.sol = s; leerSol(); },
    pausar(p = true) { pausado = !!p; audio?.pausar?.(pausado); },
    setVisible(v) { raiz.visible = !!v; hud?.visible(!!v); },
    activarAudio(o = {}) { if (!audio) { try { audio = crearAudio(o); } catch (e) { console.warn('fenomenos: audio no disponible', e); } } else audio.reanudar?.(); return audio; },
    silenciar(s = true) { audio?.silenciar?.(s); },
    escudos: { get nivel() { return escudos; }, recargar() { escudos = 1; } },
    colision,
    efectosPantalla: { sacudir, destello, interferencia, onda },
    dispose() {
      if (disposed) return; disposed = true;
      for (const r of activos.slice()) quitar(r, 'dispose');
      if (scene.onBeforeRender && prevAntes !== undefined) scene.onBeforeRender = prevAntes || function () {};
      if (scene.onAfterRender && prevDespues !== undefined) scene.onAfterRender = prevDespues || function () {};
      quitarRend?.();
      if (luzDeCasa) luz.intensity = 0;
      horno.length = 0; for (const m of minis.values()) m.dispose();
      escudo.dispose(); scene.remove(raiz); N.liberar(raiz); N.soltarCompartidas();
      hud?.dispose(); audio?.dispose?.();
      oyentes.clear();
    },
  };
  return api;
}

export default init;
