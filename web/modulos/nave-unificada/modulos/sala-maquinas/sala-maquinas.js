//# allFunctionsCalledOnLoad
// sala-maquinas.js · Sala de máquinas interactiva de La Malkevnia.
// Reactor de fusión con plasma y refrigerante simulados en GPU, tuberías, manómetros, paneles holográficos,
// averías aleatorias y el minijuego de mantener estable el reactor con la tecla E.
//
//   import { init } from './modulos/sala-maquinas/sala-maquinas.js';
//   const sala = init(scene, { x0: 1.5, x1: 10.5, z0: 1.5, z1: 22.5 }, { renderer, camera });
//   // cada frame: sala.update(dt, player)   (player = { x, z, yaw, pitch } de la nave)
//   // tecla E sobre un control: sala.interact(id)  (o usa sala.interactions como el array `interact` de la nave)
//   sala.getState();  sala.dispose();
//
// API completa en README.md. La nave usa montaje.js, que envuelve todo esto.
import * as THREE from 'three';
import { PALETA, liberar, sanear, clamp01, suavizar, deGolpe, porPartes, tirarMoldes, textosListos } from './comun.js';
import { crearSimulacion, NOMBRES, UNIDADES } from './simulacion.js';
import { reactorPorPartes } from './reactor.js';
import * as P from './paneles.js';
import { crearSonidos } from './audio.js';
import { crearInterfaz } from './interfaz.js';
import { crearPantallas } from './pantallas.js';
import { construir } from './distribucion.js';
import { crearDetalle, encargarNiveles } from './detalle.js';
import { alDia } from './fuera.js';

export const VERSION = '1.3.6';
const CLAVE = 'malkevnia.sala-maquinas.v1';
const MEDIDAS = { ancho: 9, fondo: 21, alto: 3 };    // la sala para la que está pensada la distribución
const ALCANCE = 2.7;                                  // metros desde la cámara para apuntar a un control
const OJOS = 1.65;

/** Construye la sala de una vez: unas décimas de segundo con la página parada. */
export const init = (scene, roomTransform, opts) => deGolpe(levantar(scene, roomTransform, opts));
/** Lo mismo, soltando la página cada pocos milisegundos para que la pantalla de carga siga viva. Devuelve una promesa. Las piezas van
    apareciendo: si la escena ya se está dibujando, pásale un `parent` suelto y cuélgalo al terminar. */
export const initPorPartes = (scene, roomTransform, opts) => porPartes(levantar(scene, roomTransform, opts));

function* levantar(scene, roomTransform = {}, opts = {}) {
  /* ---------- sala y transformaciones ---------- */
  const S = leerSala(roomTransform);
  // `base` está siempre en la escena y lleva la luz: apagar una luz recompila todos los materiales de la nave.
  // `raiz` lleva todo lo demás y se oculta cuando la sala no se ve.
  const base = new THREE.Group(); base.name = 'sala-maquinas';
  base.position.set(S.cx, S.y, S.cz); base.rotation.y = S.rot;
  const raiz = new THREE.Group(); raiz.name = 'sala-maquinas-contenido'; base.add(raiz);
  (opts.parent || scene)?.add(base);
  base.updateMatrixWorld(true);
  const aMundo = (v, out = new THREE.Vector3()) => base.localToWorld(out.copy(v));
  const punto = v => { const w = aMundo(v); return { x: +w.x.toFixed(3), y: +w.y.toFixed(3), z: +w.z.toFixed(3) }; };

  const renderer = opts.renderer || null;
  let camera = opts.camera || null;
  const entorno = opts.entorno ?? true;       // si los metales reflejan la sala
  const leerCalidad = () => (typeof opts.calidad === 'function' ? opts.calidad() : opts.calidad) || 'alta';
  let calidad = leerCalidad();
  const conDom = typeof document !== 'undefined';
  const tactil = opts.tactil ?? (typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches)));

  const colliders = [];          // [[x0, z0, x1, z1]] en el mundo
  const interactions = [];       // [{ x, z, r, label, run }] en el mundo
  const piezas = [];             // todo lo que tiene dispose()
  const actualizar = [];         // funciones (dt, t) de las piezas animadas
  const registrar = (p, fn) => { piezas.push(p); if (fn) actualizar.push(fn); return p; };

  /* ---------- eventos ---------- */
  const oyentes = new Map();
  const emitir = (ev, d = {}) => {
    for (const fn of oyentes.get(ev) || []) { try { fn(d); } catch (e) { console.error(e); } }
    for (const fn of oyentes.get('*') || []) { try { fn(ev, d); } catch (e) { console.error(e); } }
    if (opts.eventos !== false && typeof dispatchEvent === 'function') dispatchEvent(new CustomEvent('malkevnia:reactor', { detail: { evento: ev, ...d } }));
  };

  /* ---------- colisiones ---------- */
  // Las cajas de la nave van alineadas con los ejes del mundo: una huella girada se trocea para que no abulte de más.
  const esq = new THREE.Vector3();
  function colision([a0, b0, a1, b1], px = 0, pz = 0, r = 0) {
    const c = Math.cos(r), s = Math.sin(r), porX = a1 - a0 >= b1 - b0;
    const recta = Math.abs(Math.sin(2 * (r + S.rot))) < 1e-3;
    const n = recta ? 1 : Math.max(1, Math.ceil((porX ? a1 - a0 : b1 - b0) / 0.3));
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n;
      const q = porX ? [a0 + (a1 - a0) * u0, b0, a0 + (a1 - a0) * u1, b1] : [a0, b0 + (b1 - b0) * u0, a1, b0 + (b1 - b0) * u1];
      let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
      for (const [lx, lz] of [[q[0], q[1]], [q[2], q[1]], [q[0], q[3]], [q[2], q[3]]]) {
        aMundo(esq.set(px + lx * c + lz * s, 0, pz - lx * s + lz * c), esq);
        x0 = Math.min(x0, esq.x); z0 = Math.min(z0, esq.z); x1 = Math.max(x1, esq.x); z1 = Math.max(z1, esq.z);
      }
      colliders.push([x0, z0, x1, z1]);
    }
  }
  function colisionCirculo(px, pz, radio, franjas = 5) {
    aMundo(esq.set(px, 0, pz), esq);
    const x = esq.x, z = esq.z, h = 2 * radio / franjas;
    for (let i = 0; i < franjas; i++) {
      const z0 = -radio + h * i, m = z0 + h / 2, w = Math.sqrt(Math.max(0, radio * radio - m * m));
      colliders.push([x - w, z + z0, x + w, z + z0 + h]);
    }
  }

  /* ---------- simulación ---------- */
  let record = 0;
  try { record = JSON.parse(localStorage.getItem(CLAVE) || '{}').mejorTurno || 0; } catch { /* sin almacenamiento */ }
  const sim = crearSimulacion({ semilla: opts.semilla, averias: opts.averias === false ? 'nunca' : opts.averias || 'auto', mejorTurno: record, duracionTurno: opts.duracionTurno });
  const e = sim.estado;
  // estado visual que comparten las piezas
  const vis = {
    densidad: 0, temperatura: 0, contencion: 1, inestabilidad: 0, scram: 0, alerta: 0,
    anillos: e.anillos, flujoRefrigerante: 0, nivel: 'estable',
    luzSala: 1,                   // atenuación de las luminarias propias y sus charcos de luz
  };
  const factor = f => { const v = typeof f === 'function' ? f() : f; return Number.isFinite(v) ? Math.max(0, v) : 1; };

  /* ---------- reactor, luz y resto de la sala ---------- */
  yield;
  const reactor = registrar(yield* reactorPorPartes({ entorno, calidad, radioPozo: 1.6, profundidadPozo: 4.5 }));
  raiz.add(reactor.group); encargarNiveles(reactor.group); yield;
  let luz = null;
  if (opts.luzReactor !== false) { luz = new THREE.PointLight(0x9b7bff, 14, 0, 1.6); luz.position.set(0, 1.5, 0); base.add(luz); }
  raiz.updateMatrixWorld(true);
  const C = yield* construir({ raiz, reactor, e, sim, vis, entorno, calidad, registrar, actualizar, colision, colisionCirculo }); tirarMoldes();
  yield; raiz.updateMatrixWorld(true);
  const detalle = registrar(crearDetalle(raiz, { calidad }));      // lo que está lejos se dibuja con menos triángulos
  yield; const pantallas = yield* crearPantallas({ P, C, e, sim, NOMBRES, UNIDADES }); yield;
  sanear(base);                    // ningún píxel imposible llega al resplandor de la nave
  yield;
  const interfaz = opts.ui === false || !conDom ? null : crearInterfaz({ contenedor: opts.contenedor || document.body, tactil });
  const conUi = () => interfaz && !renderer?.xr?.isPresenting;      // dentro de las gafas no hay HTML
  yield;
  // Lo que empieza escondido (fugas, chispas, arcos, balizas…) se dibujaría por primera vez en mitad de una avería, y ahí es cuando la
  // tarjeta gráfica termina de preparar su sombreador y sube su textura: un tirón. Se deja a la vista para que el anfitrión lo
  // dibuje mientras carga (la nave en su vuelta por las salas; la demo, con estrenar()), y cada pieza se esconde sola en cuanto se
  // ha dibujado, para que no salga en las fotos de reflejo que se hacen después.
  const porEstrenar = new Map();        // lo escondido → cuántas de sus mallas faltan por dibujarse
  raiz.traverse(o => { if (!o.visible) porEstrenar.set(o, 0); });
  for (const o of [...porEstrenar.keys()]) o.traverse(q => {
    if (!q.material) return;
    porEstrenar.set(o, porEstrenar.get(o) + 1); const antes = q.onAfterRender;
    q.onAfterRender = function () { if (Object.hasOwn(this, 'onAfterRender')) delete this.onAfterRender; antes.call(this); const n = porEstrenar.get(o) - 1; porEstrenar.set(o, n); if (!n) { o.visible = false; porEstrenar.delete(o); if (!porEstrenar.size) estrenada(); } };
  });
  for (const o of porEstrenar.keys()) o.visible = true;
  // El anfitrión ha dibujado ya cada pieza: su cola de sombreadores está vacía y la pantalla de carga sigue puesta. Es el momento de los paneles.
  let seEstreno = false;
  const estrenada = () => { seEstreno = true; setTimeout(() => interfaz?.pintarEnsayo()); };
  const esconder = () => { for (const o of porEstrenar.keys()) { o.visible = false; o.traverse(q => { if (q.material && Object.hasOwn(q, 'onAfterRender')) delete q.onAfterRender; }); } porEstrenar.clear(); };

  /* ---------- sonido ---------- */
  // En la nave comparte el AudioContext, que no existe hasta que el jugador enciende el sonido: se crea cuando aparece.
  // Suelto (sin opts.audio) crea el suyo en activarSonido(), que hay que llamar desde un gesto.
  let sonidos = null, sonidoPropio = false, sinSonido = opts.audio === false, callado = false;
  function prepararSonidos() {
    if (sonidos || sinSonido) return;
    const contexto = opts.audio?.context?.() || null;
    if (!contexto && !sonidoPropio) return;
    try {
      sonidos = crearSonidos({ contexto, destino: contexto ? opts.audio.bus?.('efectos') || null : null, volumen: opts.volumen ?? 0.8 });
      Promise.resolve(sonidos.activar?.()).catch(() => {});
      if (callado) sonidos.suspender?.();
    } catch (err) { sinSonido = true; sonidos = null; console.warn('sala-maquinas: sin sonido', err); }
  }
  const sonar = (nombre, donde = null, extra = null) => { if (sonidos && !callado) sonidos.disparar(nombre, { ...(donde ? punto(donde) : null), ...extra }); };

  /* ---------- avisos y eventos de la simulación ---------- */
  let presente = false, visible = true, pausado = false;
  const avisar = (texto, tipo = 'info') => { if (opts.toast) opts.toast(texto, tipo); else interfaz?.aviso(texto, tipo); };
  const offs = [
    sim.on('mensaje', m => { if (presente || e.turno?.activo) avisar(m.texto, m.tipo); emitir('mensaje', m); }),
    sim.on('averia', a => { sonar('averia', a.tipo === 'fuga' ? C.juntas[a.lugar].pos : a.tipo === 'sobrecalentamiento' ? C.bombaPos : C.reactorPos); emitir('averia', a); }),
    sim.on('reparada', a => { if (presente) sonar('sellado-ok'); emitir('reparada', a); }),
    sim.on('nivel', n => {
      if (presente || e.turno?.activo) { if (n.nivel === 'critico') sonar('critico'); else if (n.nivel === 'atencion' && n.anterior === 'estable') sonar('aviso'); }
      emitir('nivel', n);
    }),
    sim.on('scram', d => { sonar('scram', C.reactorPos); emitir('scram', d); }),
    sim.on('arranque', d => { sonar('arranque', C.reactorPos); emitir('arranque', d); }),
    sim.on('reactivado', d => emitir('reactivado', d)),
    sim.on('demanda', d => { sonar('demanda'); emitir('demanda', d); }),
    sim.on('anillo', d => { sonar(d.ok ? 'anillo-fijado' : 'anillo-fallo', C.reactorPos, { indice: d.indice }); emitir('anillo', d); }),
    sim.on('alivio-auto', d => { sonar('averia', C.ventPos); emitir('alivio-auto', d); }),
    sim.on('turno', d => {
      const r = d.resultado;
      sonar(d.fase === 'inicio' ? 'turno-inicio' : 'turno-fin', null, { exito: !!r && r.razon === 'fin' });
      if (d.fase === 'fin') {
        interfaz?.turno(null);
        if (r.record) { try { localStorage.setItem(CLAVE, JSON.stringify({ mejorTurno: e.mejorTurno })); } catch { /* sin almacenamiento */ } }
        if (conUi() && presente && r.razon !== 'abandono') { salirModo(); entrarModo('resumen'); interfaz.resumen({ ...r, mejor: e.mejorTurno }, salirModo); }
      }
      emitir('turno', d);
    }),
  ];

  /* ---------- modos: válvula agarrada, calibración y resumen del turno ---------- */
  let modo = null;                  // { tipo, ctrl, raton }
  let jugador = null;               // último player recibido en update
  let mirar = null;                 // ayuda de cámara al agarrar un control
  let girado = 0, cierre = 0;
  const alSoltarRaton = () => { if (modo?.raton && !document.pointerLockElement) salirModo(); };   // Esc suelta el ratón: también suelta el control
  function entrarModo(tipo, ctrl = null) {
    modo = { tipo, ctrl, raton: !!document.pointerLockElement };
    document.addEventListener('pointerlockchange', alSoltarRaton);
    opts.suspend?.(); opts.movil?.setEnabled?.(false);
    emitir('modo', { modo: tipo, id: ctrl?.id || null });
  }
  function salirModo() {
    if (!modo) return;
    const m = modo; modo = null; mirar = null; clearTimeout(cierre);
    document.removeEventListener('pointerlockchange', alSoltarRaton);
    if (m.tipo === 'calibracion') sim.accion('calibrando', false);
    if (m.tipo === 'valvula') sonar('valvula-soltar', m.ctrl.pos);
    interfaz?.cerrar();
    opts.movil?.setEnabled?.(true); opts.resume?.();
    emitir('modo', { modo: null, id: m.ctrl?.id || null });
  }
  // gira la cámara con suavidad hacia un punto; `alza` lo deja por encima del centro para que no lo tape el panel (o a su
  // izquierda, si el panel va a un lado)
  function mirarHacia(v, alza = 0) {
    if (!jugador) return;
    const w = aMundo(v), dx = w.x - jugador.x, dz = w.z - jugador.z, lado = alza && interfaz?.alLado;
    const giro = lado ? Math.atan(0.44 * Math.tan((camera?.fov ?? 72) * Math.PI / 360) * (camera?.aspect ?? 2)) : 0;
    mirar = { yaw: Math.atan2(-dx, -dz) - giro, pitch: Math.max(-1.35, Math.min(1.35, Math.atan2(w.y - OJOS, Math.hypot(dx, dz)) - (lado ? alza * 0.15 : alza))), t: 0 };
  }

  /* ---------- acciones de los controles ---------- */
  function usar(ctrl, datos = {}) {
    if (modo && datos.valor == null && datos.delta == null) return { ok: false, motivo: 'ocupado' };
    switch (ctrl.tipo) {
      case 'valvula': {
        if (ctrl.valvula === 'inyector' && e.enParada) { avisar('El inyector está bloqueado durante la parada de emergencia', 'aviso'); sonar('anillo-fallo', ctrl.pos); return { ok: false }; }
        if (datos.valor != null || datos.delta != null) return sim.accion('valvula', { id: ctrl.valvula, valor: datos.valor, delta: datos.delta, directo: true });
        if (!conUi()) {
          const v = e.objetivo[ctrl.valvula]; sonar('valvula-giro', ctrl.pos, { velocidad: 1 });
          return sim.accion('valvula', { id: ctrl.valvula, valor: v >= 0.99 ? 0 : Math.min(1, Math.round((v + 0.25) * 4) / 4) });
        }
        entrarModo('valvula', ctrl);
        sonar('valvula-agarrar', ctrl.pos);
        mirarHacia(ctrl.pos, 0.27);
        interfaz.abrirValvula({ titulo: ctrl.nombre, sub: ctrl.sub, efecto: ctrl.efecto(), color: ctrl.colorCss, valor: e.valvulas[ctrl.valvula], objetivo: ctrl.recomendado(), onSalir: salirModo });
        return { ok: true, modo: 'valvula' };
      }
      case 'calibracion': {
        if (e.enParada) { avisar('Sin plasma no hay campo que calibrar', 'info'); return { ok: false }; }
        if (!e.anillos.some(a => a.desalineacion > 0)) { avisar('Los tres anillos magnéticos están alineados', 'ok'); sonar('boton', ctrl.pos); return { ok: false }; }
        if (!conUi()) return fijar();
        entrarModo('calibracion', ctrl);
        sim.accion('calibrando', true);
        mirarHacia(C.anclas.nucleo, 0.34);
        interfaz.abrirCalibracion({ onFijar: fijar, onSalir: salirModo });
        return { ok: true, modo: 'calibracion' };
      }
      case 'consola':
        sonar('boton', ctrl.pos);
        if (e.enParada) return sim.accion('arrancar');            // si aún no se puede, la simulación avisa del motivo
        return sim.accion('turno', e.turno?.activo ? 'terminar' : 'iniciar');
      case 'regulador': {
        if (e.turno?.activo) { avisar('Durante el turno de guardia el regulador queda desconectado', 'info'); return { ok: false }; }
        if (e.enParada) { avisar('El regulador volverá a conectarse cuando arranque el reactor', 'info'); return { ok: false }; }
        sonar('valvula-soltar', ctrl.pos);
        return sim.accion('regulador', e.modo !== 'auto');
      }
      case 'bomba': {
        const r = sim.accion('rearmarBomba');
        if (!r.ok) { avisar(`La bomba P-1 gira con normalidad (${UNIDADES.porcentaje(e.bomba.rpm)})`, 'ok'); return r; }
        sonar('bomba-rearme', ctrl.pos);
        ctrl.palanca.tirar();
        return r;
      }
      case 'fuga': {
        const r = sim.accion('sellar', { lugar: ctrl.lugar });
        if (!r.ok) return r;
        sonar('sellado-paso', ctrl.pos);
        C.chispas.emitir(ctrl.pos, 36, { color: PALETA.ambar, velocidad: 2.4 });
        return r;
      }
    }
    return { ok: false };
  }
  function fijar() {
    const r = sim.accion('fijarAnillo');
    if (r.ok && r.acierto) {
      C.chispas.emitir(C.anclas.anillos[r.indice], 20, { color: PALETA.cian, velocidad: 1.6 });
      if (!e.anillos.some(a => a.desalineacion > 0)) cierre = setTimeout(() => { if (modo?.tipo === 'calibracion') salirModo(); }, 900);
    }
    return r;
  }

  /* ---------- controles: interacciones de la nave y objetivos para apuntar ---------- */
  const ray = new THREE.Raycaster(); ray.far = ALCANCE;
  const centro = new THREE.Vector2(0, 0), impactos = [];
  const golpes = [];             // esferas invisibles para apuntar a los controles
  const geoGolpe = new THREE.SphereGeometry(1, 10, 8), matGolpe = new THREE.MeshBasicMaterial({ visible: false });
  let apuntado = null;
  // La nave da la E a lo que el capitán tiene más cerca, y la tripulación anda por la sala: con Tuerca al lado de una avería, la E servía
  // para hablar con él y el reactor acababa parándose. Por eso el sitio que se le dice a la nave se acerca al capitán: un poco si está
  // mirando el mando, y del todo si además hay algo que arreglar o está de guardia. A quien se mira a la cara lo acerca su módulo al 6 %.
  const roto = c => c.tipo === 'fuga' || (c.tipo === 'bomba' && e.bomba.atascada) || (c.tipo === 'calibracion' && !e.enParada && e.anillos.some(a => a.desalineacion > 0));
  function cercania(ctrl, w) {
    const urge = roto(ctrl), guardia = !!e.turno?.activo && ctrl.tipo !== 'consola' && ctrl.tipo !== 'regulador';
    if (apuntado === ctrl) return urge || guardia ? 0.01 : 0.25;
    if (apuntado || !(urge || guardia) || !ctrl.activo() || Math.hypot(w.x - jugador.x, w.z - jugador.z) >= ctrl.r) return 1;
    return urge ? 0.3 : 0.5;
  }
  for (const ctrl of C.controles) {
    const w = punto(ctrl.pos);
    interactions.push({
      id: ctrl.id,
      get x() { return jugador ? jugador.x + (w.x - jugador.x) * cercania(ctrl, w) : w.x; },
      get z() { return jugador ? jugador.z + (w.z - jugador.z) * cercania(ctrl, w) : w.z; },
      // si la mira está sobre un control, solo cuenta ese; si no, el más cercano al jugador
      get r() { return !ctrl.activo() ? 0 : apuntado ? (apuntado === ctrl ? ALCANCE + 0.5 : 0) : ctrl.r; },
      get label() { return ctrl.etiqueta(); },
      run: () => usar(ctrl),
    });
    const g = new THREE.Mesh(geoGolpe, matGolpe);
    g.position.copy(ctrl.pos); g.scale.setScalar(ctrl.radioGolpe); g.userData.ctrl = ctrl; raiz.add(g); golpes.push(g);
  }
  raiz.updateMatrixWorld(true);
  const apuntar = rc => {
    impactos.length = 0; rc.intersectObjects(golpes, false, impactos);
    for (const h of impactos) if (h.object.userData.ctrl.activo()) return h.object.userData.ctrl;
    return null;
  };

  /* ---------- sonidos continuos (parámetros reutilizados: ni una reserva por frame) ---------- */
  const reactorMundo = punto(C.anclas.nucleo);
  const pReactor = { ...reactorMundo, potencia: 0, temperatura: 0 }, pPlasma = { ...reactorMundo, inestabilidad: 0 }, pArcos = { ...reactorMundo };
  const pBomba = { ...punto(C.bombaPos), rpm: 0 }, pAlivio = punto(C.ventPos), pAlarma = {}, pOyente = { x: 0, y: OJOS, z: 0, yaw: 0 };
  const pFuga = Object.fromEntries(Object.entries(C.juntas).map(([k, j]) => [k, punto(j.pos)]));
  let ultimaFuga = 'junta-1';
  function sonarContinuos(px, pz) {
    const v = visible ? 1 : 0, on = 1 - e.scram;
    pOyente.x = px; pOyente.z = pz; pOyente.yaw = jugador?.yaw ?? 0; sonidos.oyente(pOyente);
    pReactor.potencia = e.potencia; pReactor.temperatura = e.temperatura; pPlasma.inestabilidad = vis.inestabilidad; pBomba.rpm = e.bomba.rpm;
    sonidos.bucle('reactor', v * (0.25 + 0.75 * e.densidad) * on, pReactor);
    sonidos.bucle('plasma', v * (0.15 + 0.85 * vis.inestabilidad) * on * Math.min(1, e.densidad * 2), pPlasma);
    sonidos.bucle('arcos', v * clamp01((vis.inestabilidad - 0.3) * 1.4), pArcos);
    sonidos.bucle('bomba', v * (0.2 + 0.8 * e.bomba.rpm), pBomba);
    let nivelFuga = 0;
    for (const a of e.averias) if (a.tipo === 'fuga') { ultimaFuga = a.lugar; nivelFuga = a.gravedad * (1 - a.progreso * 0.8); }
    sonidos.bucle('fuga', v * nivelFuga, pFuga[ultimaFuga]);
    sonidos.bucle('alivio', v * Math.max(e.valvulas.alivio, e.alivioAuto > 0 ? 1 : 0), pAlivio);
    sonidos.bucle('alarma', e.nivel === 'critico' && !pausado && (presente || e.turno?.activo) ? 0.7 : 0, pAlarma);
  }

  /* ---------- bucle ---------- */
  let t = 0, tPantallas = 0, tLento = 0;
  const donde = { presente: false, camera: null, modo: null };
  function update(dt, player) {
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    t += dt;
    if (player) { jugador = player; if (player.camera) camera = player.camera; }
    const px = jugador?.x ?? S.cx, pz = jugador?.z ?? S.cz, r = S.rect;
    presente = px >= r.x0 && px <= r.x1 && pz >= r.z0 && pz <= r.z1;
    visible = presente || (opts.visibleDesde ? !!opts.visibleDesde(px, pz) : Math.hypot(Math.max(r.x0 - px, 0, px - r.x1), Math.max(r.z0 - pz, 0, pz - r.z1)) < (opts.distanciaVisible ?? 12));
    if (raiz.visible !== visible) raiz.visible = visible;
    if (!pausado) sim.paso(dt, { presente });

    if ((tLento += dt) > 1) {
      tLento = 0;
      prepararSonidos();
      const c = leerCalidad();
      if (c !== calidad) { calidad = c; for (const p of piezas) p.setCalidad?.(c); }
    }

    // estado visual
    const critico = e.nivel === 'critico';
    vis.densidad = e.densidad; vis.temperatura = e.temperatura; vis.contencion = e.contencion; vis.scram = e.scram;
    vis.inestabilidad = clamp01((1 - e.contencion) * 1.35 + Math.max(0, e.temperatura - 0.72) * 2.2 + (critico ? 0.15 : 0)) * (1 - e.scram);
    vis.alerta = suavizar(vis.alerta, e.enParada ? 0.35 : critico ? 1 : e.nivel === 'atencion' ? 0.5 : 0, dt, 0.4);
    vis.flujoRefrigerante = e.caudal; vis.nivel = e.nivel;
    // si otro motor de luz se ha hecho cargo del punto de luz (lo cambia de capa), el rebote lo pone él: los charcos solo matizan
    vis.luzSala = factor(opts.intensidadSala) * (luz && luz.layers.mask !== 1 ? 0.35 : 1);

    // volantes: tres vueltas de cerrada a abierta; el control que se mira o se agarra se ilumina
    apuntado = null;
    if (presente && camera && !modo) { camera.updateMatrixWorld(); ray.setFromCamera(centro, camera); apuntado = apuntar(ray); }

    // Durante la carga la nave enciende un momento todas las salas para mandar su geometría. Si la sala se actualizara entonces, lo que está
    // a la vista para estrenarse se escondería sin que nadie lo hubiera dibujado: hasta que se juega, primero el estreno.
    if (visible && (!porEstrenar.size || opts.jugando?.() !== false)) {
      if (porEstrenar.size) { esconder(); interfaz?.quitarEnsayo(); }       // se está jugando y nadie la ha estrenado: ya no se ensaya nada
      reactor.update(dt, t, vis);
      for (const fn of actualizar) fn(dt, t);
      for (const c of C.controles) {
        if (c.volante) { c.volante.setGiro(-e.valvulas[c.valvula] * Math.PI * 6); c.volante.setResaltado(modo?.ctrl === c ? 1 : apuntado === c ? 0.6 : 0); }
        c.palanca?.setResaltado(apuntado === c ? 0.6 : 0);
      }
      if (luz) { luz.color.copy(reactor.luz.color); luz.intensity = reactor.luz.intensidad * factor(opts.intensidadLuz); }
      if ((tPantallas += dt) > 0.12) { pantallas.redibujar(tPantallas); tPantallas = 0; }
      donde.presente = presente; donde.camera = camera; donde.modo = modo?.tipo || null;
      pantallas.update(dt, t, vis, donde);
    }

    // control agarrado
    if (modo?.tipo === 'valvula') {
      const c = modo.ctrl, ent = interfaz.entradaValvula(), delta = ent.dir * (ent.fino ? 0.12 : 0.36) * dt + ent.rueda;
      if (delta && !pausado) {
        const antes = e.valvulas[c.valvula];
        if (sim.accion('valvula', { id: c.valvula, delta, directo: true }).ok) {
          girado += Math.abs(e.valvulas[c.valvula] - antes);
          if (girado > 0.035) { girado = 0; sonar('valvula-giro', c.pos, { velocidad: ent.fino ? 0.4 : 1 }); }
        } else salirModo();                 // el inyector se bloquea si salta la parada mientras se gira
      }
      if (modo) interfaz.actualizarValvula(e.valvulas[c.valvula], c.recomendado(), c.efecto());
    } else if (modo?.tipo === 'calibracion') {
      if (e.enParada) salirModo();
      else interfaz.dibujarCalibracion(e.anillos, e.anillos.findIndex(a => a.desalineacion > 0), sim.VENTANA_ANILLO, Math.max(e.anillos[0].fijado, e.anillos[1].fijado, e.anillos[2].fijado));
    }

    if (mirar && jugador) {
      mirar.t += dt; const k = 1 - Math.exp(-dt / 0.12), dy = mirar.yaw - jugador.yaw;
      jugador.yaw += Math.atan2(Math.sin(dy), Math.cos(dy)) * k; jugador.pitch += (mirar.pitch - jugador.pitch) * k;
      if (mirar.t > 0.7) mirar = null;
    }

    if (e.turno?.activo && interfaz) interfaz.turno({ restante: e.turno.duracion - e.turno.tiempo, puntos: e.turno.puntos, nivel: NOMBRES.niveles[e.nivel], tipo: e.nivel === 'estable' ? 'ok' : e.nivel === 'atencion' ? 'aviso' : 'critico' });
    if (sonidos && !callado) sonarContinuos(px, pz);
  }

  /* ---------- API ---------- */
  const porId = id => C.controles.find(c => c.id === (typeof id === 'string' ? id : id?.id));
  return {
    VERSION, group: base, luz, sim, colliders, interactions, detalle,
    get state() { return e; },
    // puntos de interés en el mundo (tripulación, logros, cámaras…)
    puntos: { reactor: punto(C.reactorPos), consola: punto(C.anclas.consola), camaGato: punto(C.camaGato), accesoGato: punto(C.accesoGato) },
    update,
    // se cumple cuando han llegado las texturas y los niveles de detalle que se calculan en otro hilo
    lista: alDia().then(() => { try { interfaz?.ensayar(); } catch (e) { console.warn('sala-maquinas: ensayo de los paneles', e); } }),
    // se cumple cuando están dibujados todos los rótulos, que esperan a las letras de la nave. No hace falta para meterla en la escena
    rotulada: textosListos(),
    // para anfitriones sin vuelta de reconocimiento: `pintar` dibuja la escena una vez con todo lo de la sala, también lo que
    // queda a la espalda y lo que aún no ha salido
    estrenar(pintar) {
      const l = []; raiz.traverse(o => { if (o.frustumCulled) { l.push(o); o.frustumCulled = false; } });
      const v = raiz.visible; raiz.visible = true;
      try { pintar(); } finally { for (const o of l) o.frustumCulled = true; raiz.visible = v; if (porEstrenar.size) { esconder(); estrenada(); } }
    },
    interact(target, datos) { const c = porId(target); return c ? usar(c, datos) : { ok: false, motivo: 'control desconocido' }; },
    // id del control que toca un rayo, para anfitriones con su propio sistema de selección (mandos de RV, ratón libre)
    pick: rc => apuntar(rc)?.id || null,
    get apuntado() { return apuntado?.id || null; },
    get modo() { return modo?.tipo || null; },
    // si el anfitrión llegó a dibujar cada pieza antes de jugar (ver `estrenar` y la opción `jugando`)
    get estrenada() { return seEstreno; },
    controles: () => C.controles.map(c => ({ id: c.id, tipo: c.tipo, activo: c.activo(), etiqueta: c.etiqueta(), ...punto(c.pos) })),
    getState: () => ({ ...sim.serializar(), presente, pausado, apuntado: apuntado?.id || null, modoInterfaz: modo?.tipo || null, version: VERSION }),
    on(ev, fn) { if (!oyentes.has(ev)) oyentes.set(ev, new Set()); oyentes.get(ev).add(fn); return () => oyentes.get(ev)?.delete(fn); },
    forzarAveria: (tipo, lugar) => sim.forzarAveria(tipo, lugar),
    pausar(v) { pausado = !!v; },
    activarSonido() { sonidoPropio = true; prepararSonidos(); return sonidos?.activar?.(); },
    silenciar: v => sonidos?.silenciar?.(v),
    suspenderSonido(v) { v = !!v; if (v === callado) return; callado = v; if (v) sonidos?.suspender?.(); else sonidos?.reanudar?.(); },
    cerrarModo: salirModo,
    dispose() {
      salirModo();
      offs.forEach(f => f());
      pantallas.dispose();
      for (const p of piezas) { try { p.dispose?.(); } catch (err) { console.warn(err); } }
      interfaz?.dispose(); sonidos?.dispose?.(); sonidos = null; sinSonido = true;
      geoGolpe.dispose(); matGolpe.dispose();
      liberar(base);
      oyentes.clear();
    },
  };
}

/* ---------- utilidades ---------- */
// Acepta el rectángulo de una sala de la nave { x0, x1, z0, z1 } o { origen: {x, y, z}, rotacionY }.
function leerSala(rt) {
  if (rt?.x0 !== undefined) return { cx: (rt.x0 + rt.x1) / 2, cz: (rt.z0 + rt.z1) / 2, y: rt.y ?? 0, rot: rt.rotacionY ?? 0, rect: { x0: rt.x0, x1: rt.x1, z0: rt.z0, z1: rt.z1 } };
  const o = rt?.origen || rt?.origin || { x: 0, y: 0, z: 0 }, rot = rt?.rotacionY ?? rt?.rotationY ?? 0;
  const g = Math.abs(Math.sin(rot)) > 0.5;           // girada 90°: el rectángulo del mundo intercambia los lados
  const hx = (g ? MEDIDAS.fondo : MEDIDAS.ancho) / 2, hz = (g ? MEDIDAS.ancho : MEDIDAS.fondo) / 2;
  return { cx: o.x, cz: o.z, y: o.y ?? 0, rot, rect: { x0: o.x - hx, x1: o.x + hx, z0: o.z - hz, z1: o.z + hz } };
}

export default { init, VERSION };
