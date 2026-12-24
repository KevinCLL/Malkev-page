/* =====================================================================
   La Malkevnia · Montaje del modo realidad virtual en la nave
   ---------------------------------------------------------------------
   Extensión según malkevnia-unificada/CONTRATO.md (§2 y §7). No toca el código de la nave ni el de otros módulos:
   · lo que la nave pinta con su cámara sale por el casco (WebXR) o partido en dos (visor de cartón);
   · cada interacción {x, z, r, label, run} lleva una marca a la que se apunta;
   · el rayo del mando hace de mirilla en las Kallax, la biblioteca, la bitácora y el cine;
   · la caja o el libro que coges va en tu mano;
   · las recreativas se juegan con los sticks y los botones del casco;
   · los paneles y fichas HTML que abren la nave y los demás módulos se leen dentro del casco.
   Emite malkevnia:vr { active, tipo } y malkevnia:mode con mode: 'xr'. Publica M.vr (ver README.md).
   ===================================================================== */
import { init, soporte, GRUPOS, esMovil } from './vr.js';
import { crearSonidos, formularioAjustes } from './piezas.js';

const PRE = 'malkevnia:';
const VISTO = 'malkevnia.vr.ayuda';
// interacciones que abren otra escena en la pantalla del navegador: en VR se avisa antes
const FUERA = /^(Trazar rumbo|Tomar los mandos|Cartograf)/i;
// en estas se elige algo con la mirilla: en VR lo elige el rayo. [cuál, nombre de lejos, pista de cerca]
const MIRILLA = [
  [/libro de la mirilla|^Apunta a un libro|^Sacar «/i, 'Biblioteca', 'Apunta a un libro para sacarlo'],
  [/caja de la mirilla/i, 'Las Kallax', 'Apunta a una caja para cogerla'],
  [/holopanel/i, 'Bitácora del capitán', 'Apunta a una entrada para leerla'],
];
const ALTO_TRIPULANTE = { gato: 0.5, pulcro: 0.5, tuerca: 1.2 };   // hasta la cabeza; el resto, 1,75
const ORDENES = [['Ayuda', 'ayuda'], ['Estado', 'estado'], ['Salas', 'salas'], ['Tripulación', 'tripulacion'], ['Un juego al azar', 'sugerir'], ['Última entrada', 'leer ultima'], ['Fecha', 'fecha'], ['Tirar 1d20', 'tirar d20'], ['Cambiar color', 'tema'], ['Limpiar', 'limpiar']];

export default async function montar(M, N = M) {
  const { THREE, renderer, scene, camera, player } = M;
  if (!THREE || !renderer?.xr || !scene || !player) throw new Error('VR: la nave no expone renderer, scene o player');
  const $ = id => document.getElementById(id), raiz = document.documentElement;
  const T = M.tile || 1.5, OJOS = 1.65;
  const mods = () => M.modules || N.modules || {};
  const sala = () => N.lastRoom?.id ?? null;
  const bajas = [];                                    // lo que hay que deshacer en dispose()
  const oir = (ev, fn, op) => { const h = e => fn(e.detail, e); addEventListener(PRE + ev, h, op); bajas.push(() => removeEventListener(PRE + ev, h, op)); };
  const emitir = (ev, d) => (M.bus?.emit ? M.bus.emit(ev, d) : dispatchEvent(new CustomEvent(PRE + ev, { detail: d })));
  const visible = el => !!el && el.isConnected && !el.hidden && getComputedStyle(el).display !== 'none';

  /* ---------- plano de la nave: muros, puertas y suelo ---------- */
  const casilla = (x, z) => M.grid?.[Math.floor(z / T)]?.[Math.floor(x / T)] ?? 1;   // 1 muro, 2 suelo, 3 ventana, 4 puerta
  const choca = (x, z) => (N.hits ? N.hits(x, z) : casilla(x, z) === 1 || casilla(x, z) === 3);
  const muro = (x, z) => {
    const c = casilla(x, z);
    return c === 4 ? choca((Math.floor(x / T) + 0.5) * T, (Math.floor(z / T) + 0.5) * T) : c !== 2;   // una puerta es muro hasta que se abre
  };
  const suelo = (x, z) => { const c = casilla(x, z); return c === 2 || c === 4; };

  /* ---------- interacciones de la nave, vistas desde la VR ---------- */
  const envueltos = new WeakMap(), limpiador = document.createElement('template'), limpios = new Map();
  // las etiquetas de la nave se pintan como HTML: aquí hacen falta sin marcas ni entidades (&amp;…)
  const limpio = t => { if (!/[<&]/.test(t)) return t; let l = limpios.get(t); if (l === undefined) { limpiador.innerHTML = t; l = limpiador.content.textContent; if (limpios.size > 400) limpios.clear(); limpios.set(t, l); } return l; };
  const rotulo = it => limpio(String((typeof it.label === 'function' ? it.label() : it.label) ?? 'Usar'));
  const altoDe = it => ALTO_TRIPULANTE[it.tripulante] ?? 1.75;
  const envolver = it => {
    let w = envueltos.get(it); if (w) return w;
    const l = rotulo(it), poster = /^Ver «/.test(l) || !!it.maquina, mira = MIRILLA.find(m => m[0].test(l));   // carteles y máquinas: se apunta a la pieza, sin marca
    const lejos = () => Math.hypot(vr.head.x - it.x, vr.head.z - it.z) >= (it.r ?? 1.5);
    w = {
      get x() { return it.x; }, get z() { return it.z; }, get r() { return it.r; }, get disabled() { return !!it.disabled; },
      get label() { return mira ? (lejos() ? mira[1] : mira[2]) : rotulo(it); },
      y: it.y ?? (it.tripulante ? altoDe(it) + 0.3 : 1.15),
      baliza: poster ? false : mira || it.tripulante ? 'lejos' : undefined, pista: !!mira,   // de cerca se apunta a la persona, no a la marca
      run: info => usar(it, info),
    };
    envueltos.set(it, w); return w;
  };
  let lista = [], listaHasta = 0;
  const interactuables = () => {
    if (player.seated) return recre()?.sala?.activa ? [] : asiento();
    const t = performance.now(); if (t < listaHasta) return lista;
    listaHasta = t + 250; lista = (N.interact || []).map(envolver);
    if (sala() === 'bitacora') lista = lista.concat(paginasBitacora());
    return lista;
  };
  let manoUso = null;   // mano con la que se ha usado lo último ('left' | 'right' | null: con la mirada)
  function usar(it, info) {
    const l = rotulo(it), hacer = () => { emitir('use', { label: l, sala: sala(), via: 'vr' }); it.run(); };
    manoUso = info?.mano ?? null;
    if (FUERA.test(l)) { preguntarSalida(l.split(' · ')[0], hacer); return; }
    if (it.maquina) { sentarseAJugar(it, hacer); return; }
    hacer();
    if (/consola del capit/i.test(l)) abrirConsola();
  }
  const teclaEsc = () => ({ code: 'Escape', key: 'Escape', preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {} });
  const levantarse = () => { if (recre()?.sala?.activa) { dejarMaquina(); return true; } try { return (N.captures || []).some(f => f(teclaEsc())); } catch (e) { console.warn('VR: levantarse', e); return false; } };

  /* ---------- sentado en el cine (u otra butaca) ---------- */
  let ancla = null;
  const asiento = () => {
    if (!ancla) {
      const yaw = player.yaw, en = (a, d) => ({ x: player.x - Math.sin(yaw + a) * d, z: player.z - Math.cos(yaw + a) * d });
      // a la altura de los reposabrazos, fuera de la vista de la pantalla
      const y = (player.eye ?? 1.2) - 0.62, cosa = (a, d, extra) => Object.defineProperties({ ...en(a, d), y, r: 3, aviso: false }, Object.getOwnPropertyDescriptors(extra));
      ancla = [cosa(0.5, 0.78, { label: 'Levantarse', run: () => levantarse() })];
      if (sala() === 'proyeccion' && mods().cine?.toggleProjection) ancla.push(cosa(-0.5, 0.78, { get label() { return mods().cine.mode === 'proyeccion' ? 'Apagar el proyector' : 'Encender el proyector'; }, run: () => mods().cine.toggleProjection() }));
    }
    return ancla;
  };

  /* ---------- recreativas: los sticks y los botones van a la máquina ---------- */
  const recre = () => { const x = M.extensiones?.recreativas; return x?.sala ? x : null; };
  const pausaNegra = s => { let q = s; return dt => (q -= dt) > 0; };   // la nave acerca la cámara poco a poco: con el casco puesto eso marea, así que se hace a oscuras
  let maquina = null;
  function sentarseAJugar(it, hacer) {
    if (!vr.gamepad) {
      setTimeout(() => vr.showPanel('Sala recreativa', rotulo(it).replace(/^Jugar a /, ''), vr.active === 'carton' ? 'Para jugar con el visor de cartón hace falta un mando Bluetooth. Sin él, sal del visor y juega con los botones de la pantalla.' : 'Las máquinas se juegan con los mandos del casco: cógelos y vuelve a intentarlo.', { cierre: 'VALE' }), 0);
      return;
    }
    const sala = recre()?.sala, m = sala?.maquinas?.find(q => q.id === it.maquina), fov = camera.fov;
    vr.blink(() => {
      // la distancia a la pantalla la calcula la máquina con el campo de visión: se le pide la de unos 62 cm
      if (m?.tamPantalla) camera.fov = 2 * Math.atan(Math.max(m.tamPantalla.alto * 0.66, m.tamPantalla.ancho * 0.7 / camera.aspect) / 0.62) * 180 / Math.PI;
      try { hacer(); } finally { camera.fov = fov; }
    }, { hasta: pausaNegra(0.85) });
  }
  function dejarMaquina() { const x = recre(); if (x) vr.blink(() => x.salir(), { hasta: pausaNegra(0.7) }); }
  const BOTON_MAQUINA = { a: 'Gatillo, A o X', b: 'Agarre, B o Y' };
  function vigilarMaquina() {   // sentarse y levantarse también puede venir de fuera: un enlace, Esc o cambiar de sala
    const sala = recre()?.sala, a = sala?.activa || null; if (a === maquina) return;
    const antes = maquina; maquina = a;
    if (!a) { vr.capture(null); if (antes) vr.hidePanel(); return; }
    const pulsados = new Set(), poner = (b, si) => { if (si === pulsados.has(b)) return; si ? pulsados.add(b) : pulsados.delete(b); sala.input({ type: si ? 'down' : 'up', button: b }); };
    vr.capture(({ left: i = {}, right: d = {} }) => {
      const x = Math.abs(i.x || 0) > Math.abs(d.x || 0) ? i.x : d.x || 0, y = Math.abs(i.y || 0) > Math.abs(d.y || 0) ? i.y : d.y || 0;
      poner('left', x < -0.45); poner('right', x > 0.45); poner('up', y < -0.45); poner('down', y > 0.45);
      poner('a', !!(i.a || d.a || i.gatillo || d.gatillo)); poner('b', !!(i.b || d.b || i.agarre || d.agarre)); poner('start', !!(i.stick || d.stick));
    });
    const b = a.info?.mando?.botones || {}, pad = vr.active === 'carton', filas = ['Stick: mover', ...['a', 'b'].filter(k => b[k]).map(k => `${pad ? k.toUpperCase() : BOTON_MAQUINA[k]}: ${b[k].toLowerCase()}`), pad ? 'START: empezar y pausa' : 'Pulsar el stick: empezar y pausa'];
    setTimeout(() => { if (vr.active && maquina === a) vr.showPanel('Sala recreativa', a.info?.titulo || 'Recreativa', filas.join('\n'), { cierre: 'LEVANTARSE', sitio: { dist: 0.72, dy: -0.12, lado: -0.72, escala: 0.95 }, onClose: () => { if (maquina === a) dejarMaquina(); } }); }, 1000);
  }

  /* ---------- páginas del arco de la bitácora ---------- */
  let paginas = null;
  const paginasBitacora = () => {
    const w = mods().bitacora?.wall, g = w?.group?.position; if (!w?.nextPage || !g) return [];
    paginas ||= [
      { x: g.x - 0.95, z: g.z - 1.25, y: 0.62, r: 2.2, label: 'Entradas más recientes', get disabled() { return w.page <= 0; }, run: () => w.prevPage() },
      { x: g.x + 0.95, z: g.z - 1.25, y: 0.62, r: 2.2, label: 'Entradas más antiguas', get disabled() { return w.page >= w.pages - 1; }, run: () => w.nextPage() },
    ];
    return paginas;
  };

  /* ---------- el rayo del mando hace de mirilla ---------- */
  // Los módulos buscan lo que hay en el centro de la vista con setFromCamera({ x: 0, y: 0 }, cámara de la nave).
  // Mientras dura la VR, ese rayo es el del mando (o el de la cabeza, si se apunta con la mirada).
  const RC = THREE.Raycaster.prototype, desdeCamara = RC.setFromCamera, vigilados = new WeakSet();
  let cuadro = 0, golpeKallax = null;
  const vigilar = rc => {   // apunta a qué distancia queda la caja que señalan las Kallax
    if (vigilados.has(rc)) return; vigilados.add(rc);
    const f = rc.intersectObjects;
    rc.intersectObjects = function (...a) { const h = f.apply(this, a); if (vr.active && h[0] && (h[0].object.userData.kx || h[0].object.userData.batch)) golpeKallax = { dist: h[0].distance, normal: normalDe(h[0]), f: cuadro }; return h; };
  };
  const normalDe = h => (h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : null);
  const ponerRayo = () => { RC.setFromCamera = function (c, cam) {
    if (cam !== camera || Math.abs(c.x) > 1e-6 || Math.abs(c.y) > 1e-6) return desdeCamara.call(this, c, cam);
    const p = vr.pointer; this.ray.set(p.origin, p.direction); this.camera = cam; vigilar(this);
  }; };
  const quitarRayo = () => { RC.setFromCamera = desdeCamara; };

  const rc = new THREE.Raycaster(); let marca = null;
  { const f = rc.intersectObjects; rc.intersectObjects = function (...a) { const h = f.apply(this, a); marca = h[0] || marca; return h; }; }
  const acciones = new Map();   // misma identidad mientras se apunta a lo mismo: la mirada fija la necesita
  const accion = (id, label, run, maxDist = 6) => { let a = acciones.get(id); if (!a) { if (acciones.size > 500) acciones.clear(); acciones.set(id, a = { maxDist }); } a.label = label; a.run = info => { manoUso = info?.mano ?? null; run(); }; return a; };
  const usoComo = label => emitir('use', { label, sala: sala(), via: 'vr' });
  // a la tripulación se le habla apuntando a cualquier parte del cuerpo: un cilindro que la envuelve
  function tripulante(origen, dir) {
    let mejor = null; const a = dir.x * dir.x + dir.z * dir.z; if (a < 1e-4) return null;
    for (const it of N.interact || []) {
      if (!it.tripulante || !(it.r > 0)) continue;
      const ox = origen.x - it.x, oz = origen.z - it.z, bajo = altoDe(it) < 1, R = bajo ? 0.3 : 0.34;
      const b = ox * dir.x + oz * dir.z, c = ox * ox + oz * oz - R * R, q = b * b - a * c; if (q < 0 || c < 0) continue;
      const d = (-b - Math.sqrt(q)) / a, y = origen.y + dir.y * d; if (d < 0.1 || y < 0 || y > altoDe(it) + 0.12 || (mejor && d > mejor.dist)) continue;
      mejor = { dist: d, normal: new THREE.Vector3(ox + dir.x * d, 0, oz + dir.z * d).normalize(), it };
    }
    return mejor && { ...mejor, item: accion('trip:' + mejor.it.tripulante, rotulo(mejor.it), () => usar(mejor.it, { mano: manoUso }), 5) };
  }
  function apuntar(origen, dir) {
    const g = tripulante(origen, dir), h = apuntarModulo(origen, dir);
    return g && (!h || g.dist < h.dist) ? g : h;
  }
  function apuntarModulo(origen, dir) {
    if (player.seated) return null;
    const m = mods(), s = sala();
    const probar = fn => { marca = null; rc.set(origen, dir); rc.camera = camera; const r = fn(rc); return r && marca ? { r, dist: marca.distance, normal: normalDe(marca) } : null; };
    if (s === 'juegos' && m.kallax && !m.kallax.isOpen) {
      const h = m.kallax.hovered, g = golpeKallax; if (!h || !g || cuadro - g.f > 2) return null;
      return { dist: g.dist, normal: g.normal, item: accion('kx:' + h.id, `Coger «${h.name}»`, () => { usoComo('Coger la caja de la mirilla'); m.kallax.pickHovered(); }) };
    }
    if (s === 'biblioteca' && m.libreria?.pick && !m.libreria.abierto) {
      const h = probar(r => m.libreria.pick(r)); if (!h) return null;
      return { ...h, item: accion('lib:' + h.r.id, `Sacar «${h.r.titulo}»`, () => { usoComo('Sacar el libro de la mirilla'); m.libreria.abrir(h.r.id); }) };
    }
    if (s === 'bitacora' && m.bitacora?.wall?.pick && !m.bitacora.reader?.isOpen) {
      const h = probar(r => m.bitacora.wall.pick(r)); if (!h) return null;
      return { ...h, item: accion('bit:' + h.r.id, `Leer «${h.r.title}»`, () => { usoComo('Leer la entrada del holopanel'); m.bitacora.wall.focus(h.r); m.bitacora.reader.open(h.r); }) };
    }
    if (s === 'recreativa' && recre()?.sala.enRayo) {
      const sr = recre().sala; rc.set(origen, dir); const h = sr.enRayo(rc.ray, 4), k = h?.maquina || h?.extra; if (!k) return null;
      const it = h.maquina ? sr.interacciones.find(q => q.maquina === k.id) : sr.extras.find(q => q.id === k.id) || k, c = h.maquina ? k.centro : null; if (!it?.run) return null;
      const d = Math.max(0.3, c ? _p.copy(c).sub(origen).dot(dir) : Math.hypot(it.x - origen.x, it.z - origen.z) * 0.8);
      return { dist: d, normal: _d.copy(dir).negate().setY(0).normalize().clone(), item: accion('rec:' + k.id, rotulo(it), () => usar(it, { mano: manoUso }), 4) };
    }
    if (s === 'proyeccion' && m.cine?.pick) {
      const h = probar(r => { const c = m.cine.pick(r); return c?.type === 'poster' && c.film ? c : null; }); if (!h) return null;
      return { ...h, item: accion('cine:' + h.r.index, `Ver «${h.r.film.title}»`, () => { usoComo(`Ver «${h.r.film.title}»`); m.cine.select(h.r.index); }, 9) };
    }
    return null;
  }

  /* ---------- sonido y módulo VR ---------- */
  const sonido = crearSonidos(() => M.audio?.context?.() || null, () => M.audio?.bus?.('efectos') || null);
  const destinos = () => (M.layout?.rooms || N.layout?.rooms || []).filter(r => r.spawn).map(r => ({ id: r.id, label: r.name, x: r.spawn.x, z: r.spawn.z, yaw: r.spawn.yaw }));
  const vr = init(renderer, scene, camera, {
    interactables: interactuables, player, collide: choca, wall: muro, floor: suelo, apuntar, destinos, sonido,
    eyeHeight: OJOS, wallHeight: N.H || 3, radio: 0.32,
    ojos: () => (player.seated ? player.eye ?? null : null),
    puedeMoverse: () => !player.seated && !enConsola,
    composer: () => M.composer, ocultar: () => cuerpo,
  });
  // Unas piezas invisibles y lejanísimas evitan que la nave tome los paneles y las manos por muebles de una sala y los apague al salir de ella
  for (const g of [vr.rig, vr.world]) { const lejos = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3))); lejos.position.set(1e4, 0, 1e4); lejos.visible = false; lejos.name = 'vr-lejos'; g.add(lejos); }
  // manos y cuerpo de la vista en primera persona: en VR ya tienes los tuyos
  let cuerpo = [], cuerpoT = 0;
  const buscarCuerpo = () => { cuerpoT = 1; cuerpo = camera.children.filter(n => !n.isLight); for (const n of scene.children) if (n.userData.sinVR || /^cuerpo-fps/.test(n.name)) cuerpo.push(n); };
  vr.on('block', () => levantarse());
  vr.on('teleport', d => { if (d?.id) emitir('teleport', { id: d.id, via: 'vr' }); });

  /* ---------- la caja o el libro que coges va en tu mano ---------- */
  const cogido = { malla: null, marca: null, ctl: null, tipo: null, t: 0, giro: 0, giroMeta: 0, camP: new THREE.Vector3(), camQ: new THREE.Quaternion() };
  const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Matrix4(), _uno = new THREE.Vector3(1, 1, 1), _e = new THREE.Euler();
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), RECOSTADO = new THREE.Quaternion().setFromAxisAngle(X, -0.45);
  // giro que deja la portada mirando hacia ti, según en qué cara del objeto está
  const PORTADA = { arriba: new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2), derecha: new THREE.Quaternion().setFromAxisAngle(Y, -Math.PI / 2), izquierda: new THREE.Quaternion().setFromAxisAngle(Y, Math.PI / 2) };
  function buscarMalla(tipo, id) {
    let malla = null;
    if (tipo === 'kx') mods().kallax?.group?.traverse(o => { if (!malla && o.userData.kx?.id === id) malla = o.userData.kx.mesh || null; });
    else {   // la biblioteca puede tener varios libros en el aire: el tuyo es el que responde al rayo como libro abierto
      const lib = mods().libreria, abierto = lib?.abierto;
      for (const o of lib?.group?.children || []) {
        if (o.name !== 'libro-en-mano' || !o.visible) continue;
        o.updateWorldMatrix(true, false); _p.setFromMatrixPosition(o.matrixWorld);
        lib.group.getWorldQuaternion(_q); _d.set(0, 0, 1).applyQuaternion(_q);
        rc.set(_p.clone().addScaledVector(_d, 0.45), _d.clone().negate());
        if (!malla || lib.pick(rc) === abierto) malla = o;
      }
    }
    return malla;
  }
  function alCoger(tipo, id) {
    const c = cogido; c.tipo = tipo; c.malla = buscarMalla(tipo, id); c.t = tipo === 'lib' ? -0.4 : 0; c.giro = c.giroMeta = 0;
    c.ctl = manoUso ? vr.controllers.find(k => k.src && k.mano === manoUso) || null : null;
    const i = tipo === 'lib' && c.malla ? c.malla.parent.children.indexOf(c.malla) + 1 : 0, sig = i ? c.malla.parent.children[i] : null;
    c.marca = sig && sig.matrixAutoUpdate === false ? sig : null;   // el marcapáginas de lo que se está leyendo
    // con la mirada, la caja se queda quieta delante de ti: la nave la colgaría de la cabeza
    const h = vr.head; c.camP.set(h.x, h.y - 0.06, h.z); c.camQ.setFromEuler(_e.set(0, h.yaw, 0, 'YXZ'));
  }
  const enMano = () => !!(cogido.malla?.parent && cogido.ctl?.src);
  function ponerEnMano(dt) {
    const { malla, ctl, tipo } = cogido; if (!enMano()) return;
    const rec = malla.userData.kx, cara = rec?.coverFace;
    const local = tipo === 'kx' ? (cara === 2 ? PORTADA.arriba : cara === 0 ? PORTADA.derecha : null)
      : Array.isArray(malla.material) && malla.material[1].emissiveIntensity > malla.material[0].emissiveIntensity ? PORTADA.izquierda : PORTADA.derecha;   // el manga se abre al revés
    const alto = tipo === 'kx' ? (cara === 2 ? rec.dims.d : rec.dims.h) : malla.scale.y;
    ctl.ray.updateWorldMatrix(true, false); ctl.ray.matrixWorld.decompose(_p, _q, _s);
    _p.add(_d.set(0, 0.05 + alto * 0.5, -0.05 - alto * 0.12).applyQuaternion(_q)); _q.multiply(RECOSTADO);
    cogido.giro += (cogido.giroMeta - cogido.giro) * Math.min(1, dt * 9); if (cogido.giro) _q.multiply(_qg.setFromAxisAngle(Y, cogido.giro));
    if (local) _q.multiply(local);
    malla.parent.updateWorldMatrix(true, false);
    _m.copy(malla.parent.matrixWorld).invert().multiply(_mm.compose(_p, _q, _uno)).decompose(_p, _q, _s);
    cogido.t = Math.min(1, cogido.t + dt / 0.5); const u = Math.max(0, cogido.t), k = u * u * (3 - 2 * u);
    const marca = cogido.marca?.visible ? cogido.marca : null; if (marca) _mr.compose(malla.position, malla.quaternion, _uno).invert().multiply(marca.matrix);
    malla.position.lerp(_p, k); malla.quaternion.slerp(_q, k);
    if (marca) { marca.matrix.compose(malla.position, malla.quaternion, _uno).multiply(_mr); marca.matrixWorldNeedsUpdate = true; }
  }
  const _mm = new THREE.Matrix4(), _mr = new THREE.Matrix4(), _qg = new THREE.Quaternion(), guardaP = new THREE.Vector3(), guardaQ = new THREE.Quaternion();
  function envolverUpdate(modulo, abierto, fov) {   // su update() ve la cámara quieta donde estabas al coger la pieza
    if (!modulo?.update || modulo.__vr) return;
    const u0 = modulo.update; modulo.__vr = true;
    modulo.update = function (dt, ...a) {
      if (!vr.active || !abierto()) return u0.call(modulo, dt, ...a);
      guardaP.copy(camera.position); guardaQ.copy(camera.quaternion); const fov0 = camera.fov, asp = camera.aspect;
      camera.position.copy(cogido.camP);
      // si va en la mano, el módulo la imagina de espaldas al mueble: así no encoge la pieza por tenerlo cerca
      if (enMano()) modulo.group.getWorldQuaternion(camera.quaternion).multiply(MEDIA_VUELTA); else camera.quaternion.copy(cogido.camQ);
      camera.fov = fov; camera.aspect = 1.2; camera.updateMatrixWorld();
      try { return u0.call(modulo, dt, ...a); }
      finally { camera.position.copy(guardaP); camera.quaternion.copy(guardaQ); camera.fov = fov0; camera.aspect = asp; camera.updateMatrixWorld(); ponerEnMano(dt || 0); }
    };
    bajas.push(() => { modulo.update = u0; delete modulo.__vr; });
  }
  const MEDIA_VUELTA = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI);
  const darLaVuelta = () => { if (enMano()) cogido.giroMeta += Math.PI; else mods().libreria?.girarMano?.(Math.PI); };
  const engancharEstanterias = () => {
    const m = mods(); envolverUpdate(m.kallax, () => m.kallax.isOpen, 60); envolverUpdate(m.libreria, () => !!m.libreria.abierto, 44);
  };
  oir('item', d => { if (!vr.active) return; if (d?.kind === 'juego') alCoger('kx', d.id); else if (d?.kind === 'libro' || d?.kind === 'manga') alCoger('lib', d.id); });

  /* ---------- paneles y fichas HTML dentro del casco ---------- */
  const SIN_TEXTO = /^(BUTTON|INPUT|TEXTAREA|SELECT|SCRIPT|STYLE|SVG|IMG|CANVAS|VIDEO|TEMPLATE)$/i, BLOQUE = /^(P|LI|DT|DIV|SECTION|ARTICLE|HEADER|FOOTER|H[1-6]|UL|OL|DL|BLOCKQUOTE|PRE|FIGCAPTION|LABEL|FORM|TR)$/;
  function aTexto(nodo, { fuera = '', aire = false } = {}) {   // el texto de un trozo de página, con sus párrafos
    let out = '';
    const salto = () => { if (out && !out.endsWith('\n')) out = out.replace(/ +$/, '') + '\n'; };
    const andar = n => {
      if (n.nodeType === 3) { const t = n.nodeValue.replace(/\s+/g, ' '); out += !out || /\s$/.test(out) ? t.trimStart() : t; return; }
      if (n.nodeType !== 1 || SIN_TEXTO.test(n.tagName) || n.hidden || (fuera && n.matches(fuera))) return;
      if (n.tagName === 'BR') { salto(); return; }
      const chapa = /chip|pill|badge|tag/i.test(n.getAttribute('class') || ''), bloque = BLOQUE.test(n.tagName) && !chapa;
      if (bloque) { salto(); if (aire && out && n.tagName === 'P' && !out.endsWith('\n\n')) out += '\n'; }
      if (n.tagName === 'LI') out += '· ';
      else if (aire && /^H[1-6]$/.test(n.tagName)) { if (out && !out.endsWith('\n\n')) out += '\n'; out += '## '; }
      if (chapa && out && !out.endsWith('\n')) out = out.trimEnd() + ' · ';
      n.childNodes.forEach(andar);
      if (n.tagName === 'DT') out = out.trimEnd() + ': ';
      else if (/^(B|STRONG)$/.test(n.tagName) && n === n.parentNode.firstElementChild && BLOQUE.test(n.parentNode.tagName) && /^\S/.test(n.nextSibling?.nodeValue ?? n.nextElementSibling?.textContent ?? '')) out = out.trimEnd() + ': ';
      else if (bloque || n.tagName === 'DD') salto();
    };
    andar(nodo);
    return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  const ladoFicha = () => (cogido.ctl?.mano === 'right' ? -0.6 : 0.6);   // la ficha, al otro lado de la mano que lleva la pieza
  const util = b => !b.disabled && !b.hidden && getComputedStyle(b).display !== 'none' && !(b.matches('a') && (b.target === '_blank' || !b.getAttribute('href')));
  const nombreBoton = b => (b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim();
  const aBoton = b => ({ label: nombreBoton(b).slice(0, 34), run: () => b.click() });
  const CIERRA = 'button[data-cerrar],button[data-act="close"],button[data-r="close"],button[data-close],button[aria-label^="Cerrar" i]';
  const lectores = {
    panel(el) {
      const extra = [...el.querySelectorAll('#pBtns .extra')], eb = $('pEb').textContent, bs = extra.flatMap(n => (n.matches('button,a') ? [n] : [...n.querySelectorAll('button,a')])).filter(util);
      const mas = extra.filter(n => !n.matches('button,a')).map(n => aTexto(n)).filter(Boolean).join('\n');
      const lanzadera = /lanzadera/i.test(eb);
      return { eb, titulo: $('pTitle').textContent, texto: [$('pText').textContent, mas].filter(Boolean).join('\n\n'), cerrar: () => $('pClose').click(),
        botones: bs.map(b => { const a = aBoton(b); return lanzadera ? { ...a, run: () => preguntarSalida('Lanzadera · ' + a.label.split(' · ')[0], () => b.click()) } : a; }) };
    },
    kallax(el) {
      const filas = [...el.querySelectorAll('.kx-row')].filter(f => !f.querySelector('.kx-list')).map(f => aTexto(f, { fuera: 'label' }));
      const b = a => el.querySelector(`[data-act="${a}"]`), ant = b('prev'), sig = b('next');
      return { eb: el.querySelector('.kx-code')?.textContent, titulo: el.querySelector('h2')?.textContent, texto: [aTexto(el.querySelector('.kx-chips') || el), ...filas].filter(Boolean).join('\n\n'), sitio: { lado: ladoFicha() }, cierre: 'DEVOLVER',
        cerrar: () => mods().kallax.close(), botones: [ant && { label: 'Caja anterior', run: () => ant.click() }, sig && { label: 'Caja siguiente', run: () => sig.click() }].filter(Boolean) };
    },
    libreria(el) {
      const t = s => { const n = el.querySelector(s); return n ? aTexto(n) : ''; };
      const nav = [['anterior', '‹ Anterior'], ['siguiente', 'Siguiente ›']].map(([k, label]) => { const b = el.querySelector(`[data-accion="${k}"]`); return b && !b.disabled ? { label, run: () => b.click() } : null; });
      return { eb: t('.eti'), titulo: t('h3'), texto: [[t('.ori'), [t('.aut'), t('.pill')].filter(Boolean).join(' · ')].filter(Boolean).join('\n'), t('dl')].filter(Boolean).join('\n\n'), sitio: { lado: ladoFicha() }, cierre: 'DEVOLVER', cerrar: () => mods().libreria.cerrar(),
        botones: [{ label: 'Girar', run: darLaVuelta }, ...nav.filter(Boolean)] };
    },
    bitacora(el) {
      const r = k => el.querySelector(`[data-r="${k}"]`), nav = [['prev', 'Entrada anterior'], ['next', 'Entrada siguiente']].map(([k, label]) => { const b = r(k); return b && util(b) && b.style.visibility !== 'hidden' ? { label, run: () => b.click() } : null; });
      const meta = [...(r('meta')?.children || [])].map(n => aTexto(n)).filter(Boolean).join(' · ');
      return { eb: r('eb')?.textContent, titulo: r('title')?.textContent, texto: [meta, r('prose') && aTexto(r('prose'), { aire: true, fuera: '.bx-toc' })].filter(Boolean).join('\n\n'), lectura: true, cerrar: () => r('close').click(), botones: nav.filter(Boolean) };
    },
    generico(el) {   // cualquier otro diálogo: título, texto, campos y botones
      const h = el.querySelector('h1,h2,h3'), ant = h?.previousElementSibling, cierra = el.querySelector(CIERRA);
      const eb = ant && !ant.querySelector('button,input') && ant.textContent.trim().length < 60 ? ant : null;
      const campos = [...el.querySelectorAll('input:not([type=hidden]):not([type=password]),textarea,select')].filter(visible).map(i => `${(i.labels?.[0]?.firstChild?.nodeValue || i.getAttribute('aria-label') || i.placeholder || 'Campo').trim()}: ${i.value || '(vacío)'}`);
      const bs = [...el.querySelectorAll('button,a,[role=button],input[type=submit]')].filter(b => b !== cierra && util(b) && nombreBoton(b));
      const no = cierra ? null : bs.find(b => /^(ahora no|cancelar|seguir|no,|más tarde|cerrar)/i.test(nombreBoton(b)));
      const texto = [...el.childNodes].filter(n => n !== h && n !== eb).map(n => (n.nodeType === 1 ? aTexto(n, { fuera: 'h1,h2,h3,label' }) : n.nodeValue?.trim())).filter(Boolean).join('\n\n');
      return { eb: eb?.textContent.trim() || 'Aviso', titulo: h?.textContent.trim() || el.getAttribute('aria-label') || 'Aviso', texto: [texto, campos.join('\n')].filter(Boolean).join('\n\n'), botones: bs.filter(b => b !== no).map(aBoton),
        cierre: no ? nombreBoton(no).toUpperCase().slice(0, 18) : undefined, cerrar: () => { const b = cierra || no; if (b) b.click(); else el.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true })); } };
    },
  };
  function buscarDialogo() {
    const m = mods();
    if (m.bitacora?.reader?.isOpen) { const el = document.querySelector('.bx-reader:not([hidden])'); if (el) return { el, leer: lectores.bitacora }; }
    if (m.kallax?.isOpen) { const el = document.querySelector('.kx-card:not([hidden])'); if (el) return { el, leer: lectores.kallax }; }
    if (m.libreria?.abierto) { const el = document.querySelector('.lib3d-ficha:not([hidden])'); if (el) return { el, leer: lectores.libreria }; }
    for (const el of document.querySelectorAll('[aria-modal="true"],[role="alertdialog"]')) if (visible(el) && !el.matches('.bx-reader') && !el.closest('[data-vr],[data-emu-ui]')) return { el, leer: lectores.generico };
    return visible($('panel')) ? { el: $('panel'), leer: lectores.panel } : null;
  }
  let espejo = null, dialogoT = 0;
  function pintarEspejo(nuevo) {
    let c; try { c = espejo.leer(espejo.el); } catch (e) { console.warn('VR: ficha', e); return; }
    const firma = JSON.stringify([c.eb, c.titulo, c.texto, c.botones.map(b => b.label)]);
    if (!nuevo && firma === espejo.firma) return; espejo.firma = firma;
    const este = espejo;
    vr[nuevo ? 'showPanel' : 'updatePanel'](c.eb || '', c.titulo || '', c.texto || '', { buttons: c.botones, cierre: c.cierre, sitio: c.sitio, formato: c.lectura ? 'lectura' : undefined, onClose: () => { este.cerrado = true; try { c.cerrar?.(); } catch (e) { console.warn('VR: cerrar', e); } } });
  }
  function mirarDialogos() {
    const d = buscarDialogo();
    if (!d) { if (espejo) soltarEspejo(!espejo.cerrado); return; }
    if (espejo?.el === d.el) { if (espejo.sucio && !espejo.cerrado) { espejo.sucio = false; pintarEspejo(false); } return; }
    if (espejo) soltarEspejo(false);
    espejo = { ...d, sucio: false, cerrado: false, firma: '' };
    const este = espejo; este.obs = new MutationObserver(() => { este.sucio = true; });
    este.obs.observe(d.el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'disabled', 'style'] });
    pintarEspejo(true);
  }
  function soltarEspejo(ocultar) { espejo?.obs?.disconnect(); espejo = null; if (ocultar) vr.hidePanel(); }

  /* ---------- consola del capitán: órdenes a mano, sin teclado ---------- */
  let enConsola = false;
  function abrirConsola() {
    const t = mods().terminal; if (!vr.active || !t?.exec) return;
    enConsola = true;
    setTimeout(() => {   // cuando ya te has sentado
      if (!vr.active || !enConsola) return;
      vr.showPanel('Consola', 'Órdenes rápidas', '', {
        formato: 'botonera', buttons: ORDENES.map(([label, orden]) => ({ label, run: () => t.exec(orden) })), cierre: 'LEVANTARSE', sitio: { dist: 0.6, dy: -0.56, escala: 1.2, inclina: 0.9 },
        onClose: () => { enConsola = false; levantarse(); },
      });
    }, 420);
  }

  /* ---------- lo que se ve fuera del casco ---------- */
  let volver = false, fuera = false;   // has salido de la VR para ver algo en la pantalla · ya lo estás viendo
  function preguntarSalida(nombre, hacer) {
    if (!vr.active) { hacer(); return; }
    setTimeout(() => vr.showPanel('Fuera de la realidad virtual', nombre, 'Esta parte de la nave se ve en la pantalla del navegador, todavía no dentro del casco. Si sigues, saldrás de la realidad virtual y se abrirá allí.', {
      buttons: [{ label: 'SALIR Y ABRIR', run: async () => { vr.hidePanel(); volver = true; await vr.exit(); hacer(); } }], cierre: 'QUEDARME',
    }), 0);
  }
  if (M.modos?.entrar) {   // modos a pantalla completa abiertos por otros módulos: con el casco puesto no podrían entrar
    const entrar0 = M.modos.entrar;
    M.modos.entrar = (id, op = {}) => (!vr.active ? entrar0(id, op) : new Promise((si, no) => {
      preguntarSalida(op.titulo || String(id).replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase()), () => { entrar0(id, op).then(si, no); });
      const off = vr.on('panel', p => { if (!p.open) { off(); setTimeout(() => { if (vr.active) si(); }, 50); } });   // se queda: para quien lo abrió, el modo ya terminó
    }));
    bajas.push(() => { M.modos.entrar = entrar0; });
  }
  oir('mode', d => {
    const m = d?.mode || 'nave';
    const otra = m !== 'xr' && m !== 'nave';
    if (vr.active && otra) { volver = fuera = true; vr.exit(); }
    else if (volver && otra) fuera = true;
    else if (!vr.active && fuera && m === 'nave') { volver = fuera = false; setTimeout(() => M.hud?.toast?.('Para volver a la realidad virtual: pausa, Realidad virtual', { ms: 5200 }), 900); }
  });

  /* ---------- luces: en cascos autónomos y móviles, solo las más cercanas ---------- */
  // La nave tiene unas 19 luces puntuales y cada una cuesta en cada píxel, aunque esté tras tres muros.
  // Con un número fijo encendido no hay que recompilar materiales al cambiar de sala.
  const MAX_LUCES = esMovil() || /Quest|OculusBrowser|Pico|Android/i.test(navigator.userAgent) ? 6 : 0;
  let luces = null, lucesT = 0;
  const luzNueva = () => { const x = M.extensiones?.iluminacion; return !!(x && x !== true ? x.activa ?? true : x); };   // la iluminación nueva ya reparte las luces por salas
  const ponerLuces = () => { if (!MAX_LUCES || luzNueva()) return; luces = []; scene.traverse(l => { if ((l.isPointLight || l.isSpotLight) && l.visible) luces.push({ l, d: 0 }); }); if (luces.length <= MAX_LUCES) luces = null; lucesT = 0; };
  function elegirLuces(dt) {
    if (!luces || (lucesT -= dt) > 0) return; lucesT = 0.35; const h = vr.head;
    for (const e of luces) { e.l.getWorldPosition(_p); e.d = Math.hypot(_p.x - h.x, _p.z - h.z) - (e.on ? 0.6 : 0); }
    luces.sort((a, b) => a.d - b.d).forEach((e, i) => { e.on = i < MAX_LUCES; e.l.visible = e.on; });
  }
  const quitarLuces = () => { for (const e of luces || []) e.l.visible = true; luces = null; };
  // con otro número de luces cambian los shaders: en un casco autónomo se compilan antes de entrar, no al ponértelo
  async function compilarCasco() {
    if (!MAX_LUCES || !sop.xr || vr.active || luzNueva() || !renderer.compileAsync) return;
    ponerLuces(); if (!luces) return; elegirLuces(1); let p = null;
    try { p = renderer.compileAsync(scene, camera); } catch (e) { console.warn('VR: shaders', e); } finally { quitarLuces(); }
    await p?.catch?.(() => {});
  }

  /* ---------- calidad: si el casco no llega a su ritmo ni con la resolución al mínimo, baja un nivel; al salir, vuelve ---------- */
  let RP = null, nivelAntes = null;
  vr.on('slow', async () => {
    RP ||= await import(new URL('modulos/rendimiento/rendimiento.js', document.baseURI).href).catch(() => null);
    const n = RP?.ajustes?.()?.nombre, i = RP?.NIVELES?.indexOf(n) ?? -1; if (!vr.active || i <= 0 || (RP.preferencias?.().preset ?? 'auto') !== 'auto') return;
    nivelAntes ||= n; vr.blink(() => RP.applyPreset(null, null, RP.NIVELES[i - 1]));
  });
  const devolverCalidad = () => { if (!nivelAntes) return; const n = nivelAntes; nivelAntes = null; try { RP.applyPreset(null, null, n); } catch (e) { console.warn('VR: calidad', e); } };

  /* ---------- entrar y salir ---------- */
  const lienzo = renderer.domElement;
  const soltarRaton = si => { if (si) lienzo.requestPointerLock = () => Promise.reject(new DOMException('En realidad virtual no se captura el ratón', 'NotAllowedError')); else delete lienzo.requestPointerLock; };
  const movil = { setEnabled: null, valor: true };
  const callarMovil = si => {
    const c = M.movil; if (!c?.setEnabled) return;
    if (si && !movil.setEnabled) { movil.setEnabled = c.setEnabled; movil.valor = true; c.setEnabled.call(c, false); c.setEnabled = v => { movil.valor = v; }; }
    else if (!si && movil.setEnabled) { c.setEnabled = movil.setEnabled; movil.setEnabled = null; c.setEnabled(movil.valor); }
  };
  let ayudaT = 0;

  vr.on('enter', ({ modo }) => {
    raiz.classList.add('vr-dentro', modo === 'carton' ? 'vr-carton' : 'vr-casco'); volver = fuera = false;
    ponerRayo(); ponerLuces(); callarMovil(true); engancharEstanterias(); buscarCuerpo();
    ancla = null; enConsola = false; listaHasta = 0; ayudaT = visto() ? 0 : 1.4;
    (M.setMode || N.setMode)?.('xr', sala()); emitir('vr', { active: true, tipo: modo });
    const r = M.rooms?.[sala()]; vr.toast(r?.name || 'La Malkevnia', 'A bordo', 3000);
    pintarSeccion();
  });
  vr.on('exit', ({ modo }) => {
    raiz.classList.remove('vr-dentro', 'vr-carton', 'vr-casco');
    quitarRayo(); quitarLuces(); devolverCalidad(); maquina = null; callarMovil(false); soltarRaton(false); soltarEspejo(false);
    if (enConsola) { enConsola = false; levantarse(); }
    pasos(false); player.pitch = 0;
    N.setModal?.(!!buscarDialogo());
    if ((M.modo?.mode ?? M.modos?.actual) === 'xr') (M.setMode || N.setMode)?.('nave', sala());
    emitir('vr', { active: false, tipo: modo });
    dispatchEvent(new Event('resize'));   // la ventana ha podido cambiar mientras el casco dibujaba
    if (modo === 'xr' && !volver && !buscarDialogo()) setTimeout(() => { if (!vr.active && !M.modal) M.pausa?.abrir?.(); }, 60);
    pintarSeccion();
  });
  const visto = () => { try { return localStorage.getItem(VISTO) === '1'; } catch { return false; } };
  function ayuda() {
    if (vr.panelOpen || buscarDialogo()) { ayudaT = 1; return; }
    const manos = vr.inputs.some(i => i.esMano), mandos = vr.inputs.length > 0;
    const texto = vr.active === 'carton' || !mandos ? 'Mira fijo una marca o un objeto para usarlo, y mira fijo al suelo para ir hasta allí. Si tocas la pantalla lo hace al momento.\n\nMirando a tus pies salen los ajustes, la lista de salas y la salida.'
      : manos ? 'Pellizca para usar lo que apuntas. Si mantienes el pellizco hacia el suelo y sueltas, saltas allí.\n\nMírate el dorso de la muñeca izquierda, como si fueras a ver la hora: ahí están el giro, los ajustes y la lista de salas.'
      : 'Gatillo: usa lo que apuntas. Las marcas que flotan son cosas de la nave; si están lejos, te llevan a su lado.\nStick izquierdo: andar. Stick derecho: girar a los lados y, hacia delante, saltar.\nA o X: usar lo que tienes al lado.\nB o Y: ajustes de confort y lista de salas.';
    vr.showPanel('Realidad virtual', 'Cómo moverte por la nave', texto, { cierre: 'VAMOS' });
    try { localStorage.setItem(VISTO, '1'); } catch { /* sin almacenamiento */ }
  }

  async function entrar(tipo = 'xr', op = {}) {
    if (vr.active) return true;
    soltarRaton(true);
    let p; try { p = vr.enter(tipo, op); } catch (e) { p = Promise.reject(e); }   // el permiso se pide aquí, dentro del gesto
    if (visible($('start'))) $('go')?.click();
    if (visible($('pause'))) $('resume')?.click();
    try { await p; return true; } catch (e) {
      console.warn('VR', e); soltarRaton(false);
      M.hud?.toast?.('No se ha podido entrar en la realidad virtual. Revisa que el casco esté encendido y acepta el permiso.', { ms: 5200 });
      return false;
    }
  }

  /* ---------- cada fotograma, antes que los demás módulos ---------- */
  let andando = false;
  const pasos = si => { player.moving = si; if (si !== andando) { andando = si; try { window.AudioNave?.setWalking?.(si); } catch { /* sin audio */ } } };
  const bucle = (t, dt) => {
    if (!vr.active) return;
    cuadro++;
    N.setModal?.(true);          // el teclado y el ratón de la nave no mueven al jugador mientras tanto
    if (!player.seated) ancla = null;
    vr.update(dt);
    if (!vr.active) return;
    pasos(vr.moving); elegirLuces(dt); vigilarMaquina(); if ((cuerpoT -= dt) <= 0) buscarCuerpo();
    if ((dialogoT -= dt) <= 0) { dialogoT = 0.1; mirarDialogos(); }
    if (ayudaT > 0 && (ayudaT -= dt) <= 0) ayuda();
  };
  if (Array.isArray(N.anim)) { N.anim.unshift(bucle); bajas.push(() => { const i = N.anim.indexOf(bucle); if (i >= 0) N.anim.splice(i, 1); }); }
  else bajas.push(M.onFrame(bucle));
  oir('room', d => { if (!vr.active) return; listaHasta = 0; const r = M.rooms?.[d.id]; if (r) vr.toast(r.name, r.sub || 'Compartimento'); });
  if (M.hud?.toast) {   // los avisos de la nave también se leen dentro
    const t0 = M.hud.toast; M.hud.toast = (texto, op = {}) => { if (vr.active) vr.toast(String(texto), op.titulo || op.icono || 'A bordo', op.ms || 3200); return t0(texto, op); };
    bajas.push(() => { M.hud.toast = t0; });
  }

  /* ---------- botones: pantalla de inicio y menú de pausa ---------- */
  const st = document.createElement('style'); st.dataset.vr = 'css'; st.textContent = `
html.vr-carton body>:not(#c,#termIn,[data-vr]),html.vr-carton body>:not(#c,#termIn,[data-vr]) *{visibility:hidden!important}
.vr-sec{display:grid;gap:14px}.vr-sec p{margin:0;font-size:14px;line-height:1.5;color:var(--muted)}.vr-sec .btn{font-size:12px;padding:12px 20px}
.vr-sec details{border-top:1px solid var(--line);padding-top:10px}.vr-sec summary{cursor:pointer;font:600 12px var(--f-mono);letter-spacing:.06em;color:var(--text);padding:4px 0}.vr-sec summary:focus-visible{outline:2px solid var(--glow);outline-offset:3px;border-radius:4px}
.vr-sec details>div{margin-top:12px}@media (pointer:coarse){.vr-sec .btn{min-height:44px}.vr-sec summary{padding:10px 0}}`;
  document.head.appendChild(st); bajas.push(() => st.remove());
  const boton = (texto, fn, claro = false) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (claro ? ' ghost' : ''); b.textContent = texto; b.addEventListener('click', fn); return b; };
  const caja = document.createElement('div'); caja.className = 'vr-sec';
  const estado = document.createElement('p'); estado.setAttribute('aria-live', 'polite');
  const fila = document.createElement('div'); fila.className = 'row';
  const bCasco = boton('ENTRAR EN VR', () => entrar('xr')), bCarton = boton('VISOR DE CARTÓN', () => entrar('carton'), true), bEmu = boton('PROBAR SIN CASCO', () => emular(), true), bSalir = boton('SALIR DE VR', () => vr.exit(), true);
  fila.append(bCasco, bCarton, bEmu, bSalir);
  const plegable = (titulo, claves) => { const d = document.createElement('details'), s = document.createElement('summary'), c = document.createElement('div'); s.textContent = titulo; c.appendChild(formularioAjustes(vr, claves)); d.append(s, c); return d; };
  const dCasco = plegable('Ajustes de confort', GRUPOS.xr), dCarton = plegable('Ajustes del visor de cartón', GRUPOS.carton);
  caja.append(estado, fila, dCasco, dCarton);
  const bInicio = boton('ENTRAR EN VR', () => entrar('xr')); bInicio.hidden = true; bInicio.id = 'vrGo'; $('go')?.after(bInicio);
  bajas.push(() => bInicio.remove());
  const quitarSeccion = M.pausa?.seccion?.('Realidad virtual', caja); if (quitarSeccion) bajas.push(quitarSeccion);

  let sop = { xr: false, motivo: 'sin-webxr', texto: '', movil: esMovil() }, emu = null;
  function pintarSeccion() {
    const dentro = !!vr.active, m = sop.movil;
    estado.textContent = dentro ? 'Estás dentro.' : emu ? 'Casco simulado listo: ratón y teclado hacen de cabeza y de mandos.' : sop.xr ? 'Casco listo. Puedes entrar de pie o sentado.'
      : m ? 'Con unas gafas de cartón, el móvil hace de casco: gira la cabeza para mirar y mira fijo para usar las cosas.'
      : sop.motivo === 'sin-casco' ? 'No se detecta ningún casco. Conéctalo y vuelve a abrir la pausa, o prueba la nave con un casco simulado.' : sop.texto;
    bCasco.hidden = dentro || !sop.xr; bInicio.hidden = !sop.xr || !!emu; bCarton.hidden = dentro || !m; bEmu.hidden = dentro || m || sop.xr; bSalir.hidden = !dentro;
    dCarton.hidden = !m; dCasco.hidden = m && !sop.xr;
  }
  const revisar = async () => { sop = await soporte(); pintarSeccion(); };
  async function emular() {
    bEmu.disabled = true; estado.textContent = 'Cargando el casco simulado…';
    try {
      const E = await import('./emulador.js');
      emu ||= await E.activarEmulador({ distancia: () => vr.gazeDistance() });
      await revisar(); bEmu.disabled = false; return await entrar('xr');
    } catch (e) { console.warn('VR: emulador', e); bEmu.disabled = false; estado.textContent = 'No se ha podido cargar el casco simulado. Hace falta conexión a internet.'; return false; }
  }
  await revisar();
  oir('loaded', () => { Promise.resolve(M.preparada).then(compilarCasco); });
  const alCambiar = () => revisar(); navigator.xr?.addEventListener?.('devicechange', alCambiar); bajas.push(() => navigator.xr?.removeEventListener?.('devicechange', alCambiar));
  oir('pause', d => { if (d?.paused) revisar(); });

  const publico = {
    get active() { return vr.active; }, entrar, salir: () => vr.exit(), emular, soporte: () => ({ ...sop }),
    panel: (eb, titulo, texto, op) => vr.showPanel(eb, titulo, texto, op), cerrarPanel: () => vr.hidePanel(), toast: vr.toast, get puntero() { return vr.pointer; }, get cabeza() { return vr.head; }, nucleo: vr,
  };
  try { M.vr = publico; } catch { /* la nave la fijó */ }

  return {
    vr, get emulador() { return emu; }, entrar, emular,
    dispose() { vr.dispose(); emu?.dispose(); for (const f of bajas.splice(0).reverse()) { try { f?.(); } catch (e) { console.warn(e); } } quitarRayo(); soltarRaton(false); try { if (M.vr === publico) delete M.vr; } catch { /* nada */ } },
  };
}
