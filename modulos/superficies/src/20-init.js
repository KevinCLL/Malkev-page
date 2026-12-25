
/* ---------------------------------------------------------------------
   init(): monta la superficie en la escena del anfitrión.
   --------------------------------------------------------------------- */
const CALIDADES = {
  alta:  { texturas: 1024, nebulosa: 768, mapa: 256, res: 32, minSize: 16, niveles: 9, vista: 7000, maxNodos: 1100, presupuesto: 6, sombras: 2048, sombraExt: 70, bloom: true, muestras: 4, pr: 1.6, estrellas: 5200, flora: 1, hierba: 1, fauna: 1, particulas: 1, radioFlora: 520, radioHierba: 70 },
  media: { texturas: 1024, nebulosa: 512, mapa: 128, res: 24, minSize: 24, niveles: 8, vista: 5000, maxNodos: 700, presupuesto: 4, sombras: 1024, sombraExt: 50, bloom: true, muestras: 2, pr: 1.25, estrellas: 3200, flora: 0.7, hierba: 0.55, fauna: 0.75, particulas: 0.6, radioFlora: 380, radioHierba: 48 },
  baja:  { texturas: 512, nebulosa: 256, mapa: 64, res: 16, minSize: 32, niveles: 7, vista: 3500, maxNodos: 450, presupuesto: 3, sombras: 0, sombraExt: 40, bloom: false, pr: 1, estrellas: 1800, flora: 0.45, hierba: 0, fauna: 0.5, particulas: 0.3, radioFlora: 260, radioHierba: 0 },
};
const esTactil = () => typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches));

/**
 * UnrealBloomPass de r160 corta la gaussiana en 1σ y deja un cuadrado alrededor de cada brillo: pesos para un halo redondo.
 * Además, un solo píxel roto (NaN o infinito) se convierte en un cuadrado negro de media pantalla al pasar por el desenfoque: aquí no entra ninguno.
 */
function haloRedondo(pase, corte = 2.3) {
  const f = pase.materialHighPassFilter; if (f) f.fragmentShader = f.fragmentShader.replace('texture2D( tDiffuse, vUv )', 'min( max( texture2D( tDiffuse, vUv ), vec4( 0.0 ) ), vec4( 256.0 ) )');
  for (const m of pase.separableBlurMaterials || []) { const c = m.uniforms?.gaussianCoefficients?.value, r = m.defines?.KERNEL_RADIUS; if (!Array.isArray(c) || !r) continue; const s = r / corte; for (let i = 0; i < c.length; i++) c[i] = 0.39894 * Math.exp(-0.5 * i * i / (s * s)) / s; }
  return pase;
}
const HILOS = () => navigator.hardwareConcurrency || 4;
const LADO_SOMBRA = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
/**
 * Lista, sin repetir, de los programas que va a pedir un fotograma: el terreno (que es el más caro), la escena, las sombras y el postproceso. Los encarga la función que devuelve.
 * En Windows el navegador los traduce a Direct3D y cada uno puede tardar medio segundo: si se piden al pintar, se para la página. Y si se encargan los cincuenta de golpe, ocupan todos los hilos
 * del procesador y la página se queda sin ninguno durante 0,2 s. Por eso se le dice cuántos puede tener en marcha: encarga hasta ahí, sin esperar, y devuelve qué parte lleva pedida (1, todos).
 */
function crearLanzador(renderer, scene, camera, composer, prof, suelo) {
  const cola = [], mats = new Set(), vistos = new Set(), antes = renderer.getRenderTarget(); let suelto = null, k = 0, enMarcha = [], donde = 0;
  const papel = (e) => { const luces = []; e.traverseVisible((o) => { if (o.isLight) luces.push(o); }); return { isScene: true, background: null, fog: e.fog ?? null, environment: e.environment ?? null, overrideMaterial: null, pieza: null, traverse(f) { f(this.pieza); }, traverseVisible: (f) => luces.forEach(f) }; }; // una escena con las luces de la de verdad y una sola pieza
  const apuntar = (o, m, h, c, pon) => { const q = [m.uuid, donde, o.isInstancedMesh ? (o.instanceColor ? 'c' : 'i') : o.type, o.geometry?.attributes.color?.itemSize, pon?.side, pon?.map?.uuid].join(); if (!vistos.has(q)) { vistos.add(q); cola.push({ o: Object.create(o, { material: { value: m } }), m, h, c, pon, d: renderer.getRenderTarget() }); } };
  const reunir = (e, c) => { donde = renderer.getRenderTarget() ? 1 : 0; const h = papel(e), mira = (o) => { if (o.material) for (const m of [].concat(o.material)) apuntar(o, m, h, c); }; if (e === scene) mira(suelo); e.traverse(mira); };
  try {
    renderer.compile({ traverse() {}, traverseVisible() {} }, camera, scene); // deja contadas las luces de la escena: three pinta las sombras antes de contarlas, y la primera vez pediría otro programa, para cero luces
    if (composer) { const pintar = renderer.render; renderer.render = reunir; try { composer.render(0); } finally { renderer.render = pintar; } } // cada pase pide lo suyo con el destino que de verdad usa
    else { renderer.setRenderTarget(null); reunir(scene, camera); }
    if (renderer.shadowMap.enabled) { // los de sombra: three los elige al pintar (WebGLShadowMap), según la cara y el mapa del material y el tipo de malla
      const L = [], clases = new Map(), lado = (m) => m.shadowSide ?? LADO_SOMBRA[m.side], mira = (o) => { if (!o.castShadow || !o.geometry || !o.material || Array.isArray(o.material)) return; L.push(o); if (!o.customDepthMaterial) clases.set(lado(o.material) + (o.material.map ? 'm' : ''), o.material); }; mira(suelo); scene.traverse(mira);
      for (const [q, m] of clases) prof[q] ||= new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: lado(m), map: m.map || null });
      renderer.setRenderTarget(composer ? composer.readBuffer : (suelto = new THREE.WebGLRenderTarget(1, 1))); donde = 2; const h = { ...papel(scene), fog: null, environment: null };
      for (const o of L) { const d = o.customDepthMaterial; if (d) apuntar(o, d, h, camera, { side: lado(o.material), map: o.material.map }); else for (const q of clases.keys()) apuntar(o, prof[q], h, camera); }
    }
  } finally { renderer.setRenderTarget(antes); }
  return { mats, encargar(aLaVez = Infinity) {
    const t = now(), L = renderer.info.programs, destino = renderer.getRenderTarget(); let n = L.length; if (aLaVez < Infinity) enMarcha = enMarcha.filter((p) => !p.isReady());
    try { while (k < cola.length && enMarcha.length < aLaVez && (aLaVez === Infinity || now() - t < 8)) { const { o, m, h, c, pon, d } = cola[k++]; if (pon) Object.assign(m, pon); renderer.setRenderTarget(d); h.pieza = o; for (const q of renderer.compile(h, c)) mats.add(q); while (n < L.length) enMarcha.push(L[n++]); } } finally { renderer.setRenderTarget(destino); }
    if (k < cola.length) return k / cola.length; suelto?.dispose(); suelto = null; return 1;
  } };
}
/** Espera a que terminen de compilarse sin parar la página. Hace lo que renderer.compileAsync, pero sin la excepción suelta de r160 si se cierra a medias. */
function esperarProgramas(renderer, mats, vivo, alAvanzar) {
  if (!renderer.properties || !renderer.extensions.has('KHR_parallel_shader_compile')) return Promise.resolve();
  const faltan = new Set(); for (const m of mats) for (const p of renderer.properties.get(m).programs?.values() || []) faltan.add(p);
  const limite = now() + 60000, total = faltan.size; return new Promise((r) => { const mirar = () => { if (!vivo()) return r(); for (const p of faltan) if (p.isReady()) faltan.delete(p); alAvanzar?.(total ? 1 - faltan.size / total : 1); if (!faltan.size || now() > limite) r(); else setTimeout(mirar, 12); }; mirar(); });
}

/**
 * Pregunta de una vez por las variables de todos los programas, con la tarjeta ya libre. Three lo hace al usar cada uno por primera vez, y entonces la página se
 * queda esperando a que la tarjeta acabe lo que se acaba de dibujar con el anterior, que también era nuevo.
 */
async function preguntar(renderer, mats, vivo) {
  const todos = new Set(); for (const m of mats) for (const p of renderer.properties?.get(m).programs?.values() || []) todos.add(p);
  await despejar(renderer, vivo); let t = now();
  for (const p of todos) { if (!vivo()) return; p.getUniforms(); p.getAttributes(); if (now() - t > 8) { await respiro(); t = now(); } }
}

/** Suelta la página para que pinte y atienda, y sigue enseguida: con setTimeout, el navegador añade 4 ms a cada vuelta, y en una carga son cuarenta. */
const respiro = () => new Promise((r) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); r(); }; port2.postMessage(0); });
/** Espera a que la tarjeta termine lo que tiene encargado, sin parar la página: así la pantalla de carga puede pintarse entre un encargo y otro. */
async function despejar(renderer, vivo) {
  const gl = renderer.getContext(), f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), limite = now() + 4000; gl.flush();
  do await new Promise((r) => setTimeout(r, 4)); while (f && vivo() && now() < limite && !gl.isContextLost() && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED);
  if (f) gl.deleteSync(f);
}

/** Perfil del planeta sin montar nada (para fichas, listados o comprobar si se puede aterrizar). */
export function perfilSuperficie(planeta, opts = {}) { return crearPerfil(planeta, opts); }

const deUnTiron = (g) => { let p; do p = g.next(); while (!p.done); return p.value; };
export function init(renderer, scene, camera, planeta, opts = {}) { return deUnTiron(montar(renderer, scene, camera, planeta, opts)); }

/** init() por pasos: explorar() respira entre uno y otro para que la pantalla de carga no se quede quieta. */
function* montar(renderer, scene, camera, planeta, opts) {
  if (!renderer || !scene || !camera) throw new Error('superficies.init(renderer, scene, camera, planeta, opciones)');
  const calidad = CALIDADES[opts.calidad] ? opts.calidad : (esTactil() ? 'media' : 'alta');
  const Q = { ...CALIDADES[calidad], nivelCueva: calidad, ...(opts.ajustes || {}) };
  const P = opts._perfil || crearPerfil(planeta, opts);
  if (!P) throw new Error('Este destino no tiene superficie en la que aterrizar.');
  const U = crearUniformsComunes();
  const Rvis = clamp(P.radioKm * 1000 / 6, 120e3, 1.2e6);
  U.uCurv.value = 1 / (2 * Rvis);
  U.uViewDist.value = Q.vista;
  const t0 = now();
  const debug = { libre: null, exposicion: 1 };
  const campo = crearCampo(P);
  const raiz = new THREE.Group(); raiz.name = 'superficies';
  scene.add(raiz);

  // estado del anfitrión que se restaura en dispose()
  const guardado = {
    bg: scene.background, env: scene.environment, fog: scene.fog, tm: renderer.toneMapping, exp: renderer.toneMappingExposure,
    sombras: renderer.shadowMap.enabled, sombraTipo: renderer.shadowMap.type, sombraAuto: renderer.shadowMap.autoUpdate, near: camera.near, far: camera.far, fov: camera.fov, orden: camera.rotation.order,
    pos: camera.position.clone(), rot: camera.rotation.clone(),
  };
  scene.background = null; scene.fog = null;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = Q.sombras > 0;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  camera.near = 0.1; camera.far = Q.vista * 1.25 + 600; camera.fov = opts.fov || 72; camera.rotation.order = 'YXZ';
  camera.updateProjectionMatrix();

  /* --- uniforms del perfil (terreno) --- */
  const pal = P.pal;
  const roca = pal.tierra[2].clone().lerp(pal.tierra[3], 0.45).multiplyScalar(0.62).lerp(new THREE.Color(0.3, 0.28, 0.3), 0.18);
  const arena = P.liquido?.tipo === 'agua' || P.liquido?.tipo === 'exotico' ? mixColor(pal.tierra[0], new THREE.Color(0.93, 0.86, 0.68), 0.55) : pal.tierra[0].clone().multiplyScalar(1.1);
  const emis = (pal.emisivo || (P.biolum > 0.3 ? hsl(colorHSL(pal.atmo).h + 0.35, 0.9, 0.6) : hsl(0.78, 0.8, 0.6))).clone();
  const capA = Array.from({ length: 6 }, () => new THREE.Vector4()), capB = Array.from({ length: 6 }, () => new THREE.Vector4());
  const umbralRoca = { desierto: 0.25, vergel: 0.23, hongos: 0.25, oceano: 0.23, archipielago: 0.23, tundra: 0.19, pantano: 0.34, volcan: 0.20, hielo: 0.26, rocoso: 0.18, cristal: 0.16, nubes: 9 }[P.arq] ?? 0.22;
  yield; const tex = hornearTexturas(renderer, P, Q); yield;
  U.uTexN.value = tex.ruido;
  U.uWind.value.set(campo.viento.x, campo.viento.z);
  const uPerfil = {
    uTexS: { value: tex.suelo }, uTexR: { value: tex.roca }, uEsc: { value: new THREE.Vector4(1 / tex.tamSuelo, 1 / tex.tamRoca, umbralRoca, { musgo: 0.28, arena: 0.55, nieve: 0.5, nubes: 0.6, placas: 0.35, baldosas: 0.2 }[tex.nombreSuelo] ?? 0.62) },
    uBosque: { value: P.florCol.hoja[0].clone().lerp(P.florCol.hoja[1], 0.35).multiplyScalar(0.62) }, uLejos: { value: new THREE.Vector2(Q.radioFlora * 0.72, Q.radioFlora * 1.1) },
    uSea: { value: campo.liquido ? 0 : -1e5 }, uLiqTipo: { value: campo.liquido ? ({ agua: 1, lava: 2, hielo: 3, exotico: 4 })[campo.liquido.tipo] || 1 : 0 },
    uC0: { value: pal.tierra[0].clone() }, uC1: { value: pal.tierra[1].clone() }, uC2: { value: pal.tierra[2].clone() }, uC3: { value: pal.tierra[3].clone() },
    uRoca: { value: roca }, uArena: { value: arena }, uNieve: { value: pal.hielo.clone() }, uMar0: { value: pal.mar[0].clone() }, uMar1: { value: pal.mar[1].clone() },
    uEmis: { value: emis }, uEmisK: { value: P.arq === 'volcan' ? 1.6 : 1 }, uBiolum: { value: P.biolum },
    uHMin: { value: campo.hMin }, uHMax: { value: campo.hMax }, uSnow: { value: campo.nieve }, uArq: { value: campo.arqId }, uRug: { value: P.rug },
    uVeg: { value: P.flora.densidad }, uCapA: { value: capA }, uCapB: { value: capB }, uNumCap: { value: 0 },
  };
  const matTerreno = crearMaterialTerreno(U, P, campo, uPerfil); yield;

  /* --- piezas --- */
  const cuevas = opts.cuevas === false ? null : yield* crearCuevas(P, U, campo, Q, uPerfil); yield;
  const terreno = crearTerreno(campo, matTerreno, { res: Q.res, minSize: Q.minSize, niveles: Q.niveles, vista: Q.vista, maxNodos: Q.maxNodos, presupuesto: Q.presupuesto });
  raiz.add(terreno.grupo);
  if (cuevas) raiz.add(cuevas.grupo);
  const mapa = crearMapaLocal(campo, Q.mapa); yield; const sombraRel = crearSombraRelieve(campo, U); yield;
  const cielo = crearCielo(P, U, { tex, radio: camera.far * 0.9, estrellas: Q.estrellas, sombras: Q.sombras, sombraExt: Q.sombraExt, px: renderer.getPixelRatio() > 1.2 ? 2.0 : 1.6 });
  raiz.add(cielo.grupo); yield;
  const liquido = crearLiquido(P, U, campo, { radio: Q.vista * 1.15, tex, mapa });
  if (liquido) raiz.add(liquido.mesh); yield;
  const flora = yield* crearFlora(P, U, campo, Q, cuevas, uPerfil, mapa);
  if (flora) { raiz.add(flora.grupo); flora.usarCamara(camera); } yield;
  const hierba = crearHierba(P, U, Q, uPerfil, mapa, campo);
  if (hierba) raiz.add(hierba.grupo); yield;
  const fauna = crearFauna(P, U, campo, Q, flora);
  if (fauna) raiz.add(fauna.grupo); yield;
  const clima = crearParticulas(P, U, campo, Q, mapa);
  if (clima) raiz.add(clima.grupo); yield;
  const base = crearBase(P, U, campo, opts, uPerfil, Q);
  raiz.add(base.grupo); yield;

  const listeners = [];
  const audio = opts.sonido === false ? null : yield* montarAudio(P, opts); // el último paso que se puede dejar a medias: lo de aquí abajo pone cosas en la página
  const hud = opts.hud === false ? null : crearHUD(renderer.domElement, P, opts);
  const evento = (tipo, detalle = {}) => { try { opts.onEvento?.(tipo, detalle); } catch (e) { console.warn(e); } };
  opts._tiempo = (k) => { multTiempo = k; }; opts._salir = () => terminar(); opts._lista = () => terreno.faltan(jugador.sitio) === 0;
  const jugador = crearJugador({ P, U, campo, camera, renderer, cuevas, flora, base, fauna, hud, audio, opts, Q, evento });

  /* --- render --- */
  let composer = null, bloom = null; const matProf = {}; // matProf: los de profundidad que comparten programa con los de three
  const tam = new THREE.Vector2();
  function montarComposer() {
    if (composer || opts.render === false || !Q.bloom) return;
    renderer.getSize(tam);
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(Math.max(1, tam.x), Math.max(1, tam.y), { type: THREE.HalfFloatType, samples: Q.muestras ?? 4 }));
    composer.addPass(new RenderPass(scene, camera));
    bloom = haloRedondo(new UnrealBloomPass(tam.clone(), 0.42, 0.6, 1.0));
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }
  montarComposer();

  /* --- tiempo --- */
  // horas locales por segundo real: un día ≈ 24 min, algo más corto o más largo según lo que dure en el planeta
  const escalaTiempo = opts.escalaTiempo ?? (24 / 1440) * clamp(Math.pow(24 / P.duracionDia, 0.35), 0.45, 2.2);
  let multTiempo = 1;
  let hora = Number.isFinite(opts.hora) ? opts.hora : horaDeLlegada();
  /** La última hora de la tarde, hasta las 16,6, en la que a la plataforma le queda un minuto de sol después de bajar. Con una montaña a poniente se llega antes, y así no se pisa el suelo ya a oscuras. */
  function horaDeLlegada() {
    const { x, z } = campo.pad, y = campo.suelo(x, z) + 1.6, L = V3(), ritmo = P.acopladoMarea && !P.esLuna ? 0 : escalaTiempo * (P.esLuna ? 0.5 : 1);
    const daElSol = (h) => { cielo.haciaSol(h, L); if (L.y < 0.05) return false; for (let d = 12; d < 4000; d = d * 1.04 + 2) if (campo.altura(x + L.x * d, z + L.z * d) - d * d * U.uCurv.value > y + L.y * d) return false; return true; };
    let h = 16.6; while (h > 12 && ![20, 45, 70].every((s) => daElSol(h + s * ritmo))) h -= 0.2; return h;
  }
  let tiempo = 0;
  let pausado = false, destruido = false, terminado = false;
  let estado = 'cargando', lento = false; // lento: el equipo no daría abasto a hacer durante la bajada el terreno de la llegada, y se hace antes de abrir

  let resolverListo;
  const ready = new Promise((r) => { resolverListo = r; });
  const camPos = V3(); let tapado = false, hierbaOn = true, tPie = 0;
  const extraC = clima ? clima.extra : { nubes: 0 }; extraC.onRayo = (k) => { clima?.rayo(k, camPos); audio?.trueno(k); };
  const extraCielo = (s, foco) => { extraC.sombraCueva = s; extraC.foco = foco; return extraC; };
  if (clima) clima.avisar = (a) => { if (estado === 'a-pie') hud?.aviso(a.texto, 'clima'); evento('clima', a); };

  function update(dtIn, o = {}) {
    if (destruido) return;
    const dt = Math.min(Math.max(dtIn || 0, 0), 0.1);
    if (!pausado) {
      tiempo += dt;
      U.uT.value = tiempo;
      if (!P.acopladoMarea || P.esLuna) hora = (hora + dt * escalaTiempo * multTiempo * (P.esLuna ? 0.5 : 1)) % 24;
    }
    // jugador y cámara (o secuencia de aterrizaje)
    const j = jugador.update(pausado ? 0 : dt, estado);
    if (j && j.estado && j.estado !== estado) { estado = j.estado; evento('estado', { estado }); if (estado === 'fin') terminar(); }
    const L = debug.libre; // cámara libre (pruebas y modo foto)
    if (L) { camera.position.set(L.x, L.y ?? campo.suelo(L.x, L.z) + L.alt, L.z); camera.rotation.set(L.pitch, L.yaw, 0); camera.updateMatrixWorld(); }
    camPos.copy(camera.position);
    // terreno y cielo
    const cargando = estado === 'cargando';
    const enCurso = !cargando && !L && jugador.enSecuencia(); // aterrizaje o despegue: el detalle, alrededor de la plataforma
    const sitio = (cargando || enCurso) && !L && !jugador.directo ? jugador.sitio : null; // al bajar, lo que rodea a la plataforma se va haciendo por el camino: para abrir basta con lo que se ve desde arriba
    const t1 = now(), resto = (ms) => (enCurso ? ms : cargando ? Math.max(1, 24 - now() + t1) : Math.max(0.4, Math.min(ms, Q.presupuesto - now() + t1))); // el terreno, el mapa y las plantas se reparten un solo presupuesto: si no, coincidían los tres y ese fotograma se notaba
    let pend = terreno.update(camPos, cargando ? 24 : enCurso ? (jugador.prisa ? 16 : Q.presupuesto * 1.1) : Q.presupuesto * (terreno.pendientes > 16 ? 1 : 0.5), cargando && !lento ? null : sitio);
    pend += mapa.update(sitio || camPos, resto(1.5));
    const sombraCueva = cuevas ? cuevas.luzExterior(camPos) : 1;
    const ec = cielo.actualizar(hora, pausado ? 0 : dt, camPos, extraCielo(sombraCueva, sitio)); pend += sombraRel.update(sitio || camPos, cielo.luz, pausado ? 0 : dt, cargando ? resto() : Infinity);
    debug.exposicion = ec.exposicion * (opts.exposicion ?? 1) * (cuevas?.exposicion(camPos, ec) ?? 1);
    renderer.toneMappingExposure = cargando ? debug.exposicion : lerp(renderer.toneMappingExposure, debug.exposicion, damp(2, dt));
    U.uLampPos.value.copy(camPos);
    camera.getWorldDirection(U.uLampDir.value);
    if (liquido) liquido.update(camPos, cielo);
    if (flora) pend += flora.update(camPos, dt, pausado, enCurso ? 5 : resto(2.2), sitio);
    if (cargando && sitio && !pend && (lento = terreno.faltan(sitio) * terreno.coste > 900)) pend = 1;
    if (cargando && pend && o.pintar === false) return; // cargando sin pintar, lo demás solo hace falta una vez, al final
    if (fauna) fauna.update(camPos, pausado ? 0 : dt, jugador, ec);
    if (clima) clima.px = 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(240, composer ? composer.renderTarget1.height : renderer.domElement.height);
    if (clima) clima.update(camPos, pausado ? 0 : dt, ec, sombraCueva);
    if (cuevas) { cuevas.update(camPos, dt); cuevas.px = (composer ? composer.renderTarget1.height : renderer.domElement.height) / (2 * Math.tan(camera.fov * Math.PI / 360)); const nv = estado === 'a-pie' ? cuevas.novedad() : null; if (nv) { hud?.aviso(nv.nombre, 'cueva'); evento('cueva', { nombre: nv.nombre, tema: nv.tema }); tPie = 1e9; }
      if (estado === 'a-pie' && !pausado && tPie < 1e8 && (tPie += dt) > 16) { // al rato de llegar, dónde está la más cercana
        tPie = 1e9; let c = null, d = 520; for (const q of cuevas.lista) { const k = Math.hypot(q.pl.x0 - camPos.x, q.pl.z0 - camPos.z); if (k < d) { d = k; c = q; } }
        if (c) hud?.aviso(`Hay una cueva a ${Math.round(d / 10) * 10} m, al ${['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'][(Math.round(Math.atan2(c.pl.x0 - camPos.x, camPos.z - c.pl.z0) / (Math.PI / 4)) + 8) % 8]}. La brújula la marca.`, 'cueva0');
      } }
    base.update(pausado ? 0 : dt, camPos, ec);
    if (cuevas && cuevas.hondo !== tapado) { // en lo hondo de una cueva no se ve nada de fuera: ni se pinta ni proyecta sombras
      tapado = cuevas.hondo; for (const g of [terreno.grupo, flora?.grupo, hierba?.grupo, fauna?.grupo, clima?.grupo, base.grupo, liquido?.mesh]) if (g) g.visible = !tapado && (g !== hierba?.grupo || hierbaOn); renderer.shadowMap.autoUpdate = !tapado; if (!tapado) renderer.shadowMap.needsUpdate = true;
    }
    if (hud) hud.update(dt, { P, hora, jugador, campo, base, cuevas, fauna, pend, ec, estado, camara: camera });
    if (audio) audio.update(dt, { jugador, ec, camPos, campo, estado, pausado, clima: clima?.estado, fauna });
    if (estado === 'cargando' && pend === 0) {
      estado = jugador.empezar();
      evento('listo', { ms: Math.round(now() - t0) });
      resolverListo({ ms: Math.round(now() - t0), perfil: P });
    }
    if (opts.render !== false && o.pintar !== false) render();
  }

  function render() {
    if (destruido) return;
    if (composer) {
      renderer.getSize(tam);
      if (composer._w !== tam.x || composer._h !== tam.y) { composer.setSize(tam.x, tam.y); composer._w = tam.x; composer._h = tam.y; }
      composer.render();
    } else renderer.render(scene, camera);
  }

  function terminar() {
    if (terminado) return; terminado = true;
    evento('regreso', { planeta: P.nombre });
    if (typeof opts.onReturn === 'function') { try { opts.onReturn({ perfil: P }); } catch (e) { console.error(e); } }
  }

  function dispose() {
    if (destruido) return;
    destruido = true;
    jugador.dispose(); hud?.dispose(); audio?.dispose();
    terreno.dispose(); cielo.dispose(); liquido?.dispose(); flora?.dispose(); hierba?.dispose(); fauna?.dispose(); clima?.dispose(); cuevas?.dispose(); base.dispose();
    matTerreno.dispose(); mapa.dispose(); sombraRel.dispose(); tex.dispose();
    scene.remove(raiz);
    raiz.traverse((o) => { if (o.geometry && !o.geometry.disposed) o.geometry.dispose?.(); });
    composer?.dispose?.(); bloom?.dispose?.(); for (const m of Object.values(matProf)) m.dispose();
    scene.background = guardado.bg; scene.environment = guardado.env; scene.fog = guardado.fog;
    renderer.toneMapping = guardado.tm; renderer.toneMappingExposure = guardado.exp;
    renderer.shadowMap.enabled = guardado.sombras; renderer.shadowMap.type = guardado.sombraTipo; renderer.shadowMap.autoUpdate = guardado.sombraAuto;
    camera.near = guardado.near; camera.far = guardado.far; camera.fov = guardado.fov; camera.rotation.order = guardado.orden;
    camera.position.copy(guardado.pos); camera.rotation.copy(guardado.rot);
    camera.updateProjectionMatrix();
    for (const [o, t, f, c] of listeners) o.removeEventListener(t, f, c);
  }

  /**
   * Empieza a compilar los sombreadores sin esperar: así van saliendo mientras se levanta el terreno. Sin nada, los encarga todos y devuelve sus materiales.
   * Con un número, solo los que quepan para tener esos en marcha, y devuelve qué parte lleva pedida, de 0 a 1: se llama una vez por vuelta de la carga.
   */
  let lanzador = null;
  function adelantar(aLaVez) {
    if (destruido || opts.render === false) return aLaVez ? 1 : new Set();
    try {
      if (!aLaVez || !lanzador) { const suelo = new THREE.Mesh(new THREE.BufferGeometry(), matTerreno); suelo.castShadow = suelo.receiveShadow = true; lanzador = crearLanzador(renderer, scene, camera, composer, matProf, suelo); } // al principio aún no hay ningún trozo de terreno
      const parte = lanzador.encargar(aLaVez); return aLaVez ? parte : lanzador.mats;
    } catch (e) { console.warn('superficies: compilación previa', e); return aLaVez ? 1 : new Set(); }
  }
  /**
   * Pinta un objeto de cada programa en un cuadro de 4×4, de pocos en pocos. La tarjeta no termina de preparar un programa hasta que lo dibuja, así que lo que vive
   * escondido (cuevas, lluvia, rayos, la sombra de un animal) daría un tirón el día que saliera. Las capas esconden el resto sin tocar las luces.
   */
  async function estrenar(alAvanzar) {
    const uno = new Map(), todos = [], id = (m) => renderer.properties.get(m).currentProgram?.id ?? '-';
    scene.traverse((o) => { if (!o.isLight && o.material && o.geometry) { todos.push(o); if (!Array.isArray(o.material)) { const k = id(o.material) + (o.castShadow ? ':' + (o.customDepthMaterial ? id(o.customDepthMaterial) : 's') : ''); if (!uno.has(k)) uno.set(k, o); } } });
    const L = [...uno.values()], vista = new THREE.Vector4(), sombra = renderer.shadowMap.autoUpdate, destino = composer ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: composer.readBuffer.samples }) : null;
    for (let i = 0; i < L.length; i += 3) {
      const toca = new Set(L.slice(i, i + 3)), antes = []; if (destruido) break;
      const pon = (o, k, v) => { if (o[k] !== v) { antes.push([o, k, o[k]]); o[k] = v; } };
      for (const o of todos) if (!toca.has(o)) pon(o.layers, 'mask', 0); else { pon(o, 'frustumCulled', false); if (o.isInstancedMesh && !o.count) pon(o, 'count', 1); if (o.geometry.instanceCount === 0) pon(o.geometry, 'instanceCount', 1); for (let q = o; q; q = q.parent) pon(q, 'visible', true); }
      renderer.shadowMap.autoUpdate = true; renderer.setRenderTarget(destino); if (!destino) { renderer.getViewport(vista); renderer.setViewport(0, 0, 4, 4); }
      try { renderer.render(scene, camera); } finally { renderer.setRenderTarget(null); if (!destino) renderer.setViewport(vista); renderer.shadowMap.autoUpdate = sombra; for (const [o, k, v] of antes.reverse()) o[k] = v; }
      await despejar(renderer, () => !destruido); alAvanzar?.(Math.min(1, (i + 3) / L.length));
    }
    destino?.dispose();
  }
  /** Deja compilados los sombreadores y subidas las texturas antes de enseñar nada: sin tirones al empezar. `alAvanzar(0..1)` */
  async function precalentar(alAvanzar) {
    if (destruido || opts.render === false) return;
    for (let k; !destruido && (k = adelantar(Math.max(3, HILOS() - 1))) < 1;) { alAvanzar?.(k * 0.25); await new Promise((r) => setTimeout(r, 8)); } // los que no dio tiempo a pedir con el terreno
    const mats = adelantar(), vivo = () => !destruido; await esperarProgramas(renderer, mats, vivo, (k) => alAvanzar?.(0.25 + k * 0.25)); if (destruido) return;
    await preguntar(renderer, mats, vivo); if (destruido) return;
    await estrenar((k) => alAvanzar?.(0.5 + 0.35 * k)); if (destruido) return;
    const p0 = camera.position.clone(), r0 = camera.rotation.clone(); let n = 0;
    for (const a of [base.vista, base.vista + 2.1, base.vista + 4.2]) {
      if (destruido) return; const x = Math.sin(a) * 30, z = Math.cos(a) * 30; camera.position.set(x, (P.arq === 'nubes' ? base.yD : campo.altura(x, z)) + 3, z); camera.rotation.set(0, a, 0); camera.updateMatrixWorld(); if (flora) { flora.refrescar(); flora.update(camera.position, 0, true, 0); }
      render(); await despejar(renderer, () => !destruido); alAvanzar?.(0.85 + 0.05 * ++n);
    }
    camera.position.copy(p0); camera.rotation.copy(r0); camera.updateMatrixWorld(); flora?.refrescar();
  }

  Object.assign(debug, { terreno, cielo, campo, U, jugador, flora, hierba, fauna, cuevas, base, liquido, mapa, tex, clima, P, uPerfil });
  const api = {
    ready, update, render, dispose, adelantar, precalentar, perfil: P, campo, get composer() { return composer; }, get bloom() { return bloom; },
    /** Trabajo que falta para tener el paisaje listo (para barras de carga). */
    get pendiente() { return (terreno.pendientes || 0) + (flora?.pendientes || 0) + (mapa.pendientes ? 1 : 0); },
    /** Baja la cantidad de plantas y hierba cuando el equipo no llega (0,4 a 1). */
    densidad(k) { flora?.escala(k); hierbaOn = k > 0.65; if (hierba) hierba.grupo.visible = hierbaOn && !tapado; },
    get estado() { return estado; },
    get hora() { return hora; },
    setHora(h) { hora = ((Number(h) % 24) + 24) % 24; },
    /** Tiempo que hace: uno de `sup.climas` ('calma', 'lluvia', 'tormenta'…) o null para dejarlo a su aire. */
    setClima(t, ya = false) { clima?.fijar(t, ya); }, get climas() { return clima ? clima.tiempos : ['calma']; }, get clima() { return clima ? clima.estado : null; },
    setVelocidadTiempo(k) { multTiempo = clamp(Number(k) || 1, 0, 600); },
    pausar(v = true) { pausado = !!v; jugador.pausar(pausado); hud?.pausa(pausado); },
    get pausado() { return pausado; },
    volver() { jugador.volver(); },
    alturaEn: (x, z) => campo.suelo(x, z),
    teletransportar: (x, z, yaw) => jugador.teletransportar(x, z, yaw),
    get jugador() { return jugador.estadoPublico(); },
    calidad,
    debug,
  };
  return api;
}

/**
 * Todo montado en un lienzo: renderer, bucle, tamaño, carga con progreso y resolución adaptable.
 * opts: las de init() más { onCarga(0..1, texto), contenedor, adaptar = true, cancelado() }. Si `cancelado()` da true durante la carga, lo suelta todo y devuelve null.
 * El lienzo puede estar aún fuera de la página: así se empieza a cargar antes de enseñarlo.
 * Devuelve { renderer, scene, camera, composer, bloom, superficie, rendimientoPropio, start, stop, dispose }.
 */
export async function explorar(canvas, planeta, opts = {}) {
  const calidad = CALIDADES[opts.calidad] ? opts.calidad : (esTactil() ? 'media' : 'alta'); const Q = { ...CALIDADES[calidad], nivelCueva: calidad, ...(opts.ajustes || {}) };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: calidad !== 'baja' && !Q.bloom, powerPreference: 'high-performance' }); const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(opts.fov || 72, 1, 0.1, 1000);
  const caja = opts.contenedor || canvas.parentElement || document.body; let vivo = true, prMax = Math.min(globalThis.devicePixelRatio || 1, Q.pr), pr = prMax, W = 0, H = 0;
  const medir = () => { const w = Math.max(1, canvas.clientWidth || caja.clientWidth || innerWidth), h = Math.max(1, canvas.clientHeight || caja.clientHeight || innerHeight); if (w === W && h === H && renderer.getPixelRatio() === pr) return; W = w; H = h; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); sup?.composer?.setPixelRatio?.(pr); };
  let sup = null, pasos = null, rodando = false; const alCambiar = () => { if (!rodando) medir(); }; medir(); let ro = null; try { ro = new ResizeObserver(alCambiar); ro.observe(caja); } catch { addEventListener('resize', alCambiar); } // rodando, el tamaño lo mira cada fotograma
  const perdido = (e) => { e.preventDefault(); opts.onError?.(new Error('El navegador ha cerrado el contexto 3D')); }; canvas.addEventListener('webglcontextlost', perdido);
  const cerrar = () => { if (!vivo) return; vivo = false; if (!sup) pasos?.return(); renderer.setAnimationLoop(null); ro?.disconnect(); removeEventListener('resize', alCambiar); canvas.removeEventListener('webglcontextlost', perdido); try { sup?.dispose(); } finally { renderer.dispose(); renderer.forceContextLoss(); } };
  const sigue = () => { if (vivo && opts.cancelado?.()) cerrar(); return vivo; }; let lleva = 0; const avisar = (k, texto) => opts.onCarga?.(lleva = Math.max(lleva, k), texto); // la barra nunca va hacia atrás
  try {
    avisar(0.02, 'Leyendo la superficie'); await new Promise((r) => setTimeout(r, 30)); if (!sigue()) return null; const P = crearPerfil(planeta, opts);
    if (P) await calentarHorno(renderer, P, sigue, (k) => avisar(0.02 + 0.06 * k, 'Leyendo la superficie')); if (!sigue()) return null;
    pasos = montar(renderer, scene, camera, planeta, { ...opts, calidad, contenedor: caja, _perfil: P }); let t = now(); const t0 = t;
    while (!sup) { const p = pasos.next(); if (p.done) sup = p.value; else if (now() - t > 14) { avisar(0.45 - 0.37 * Math.exp((t0 - now()) / 600), 'Leyendo la superficie'); await respiro(); if (!sigue()) return null; t = now(); } }
    const aLaVez = Math.max(3, Math.round(HILOS() / 2)); let pedidos = 0; // los sombreadores se compilan mientras sale el terreno, en la mitad de los hilos del procesador
    await respiro(); t = now(); let listo = false, maximo = 1; sup.ready.then(() => { listo = true; });
    while (!listo && sigue()) { if (pedidos < 1) pedidos = sup.adelantar(aLaVez); sup.update(1 / 60, { pintar: false }); if (now() - t > 14) { const p = sup.pendiente; maximo = Math.max(maximo, p); avisar(0.45 + 0.33 * (1 - p / maximo), 'Levantando el terreno'); await respiro(); t = now(); } }
    if (!vivo) return null; await sup.precalentar((k) => { if (sigue()) avisar(0.78 + 0.22 * k, 'Preparando la entrada'); }); if (!sigue()) return null; avisar(1, 'Listo');
  } catch (e) { cerrar(); throw e; }
  // resolución adaptable: baja si no se llega a 50 imágenes por segundo y vuelve a subir con prudencia
  let ant = 0, tanda = [], suma = 0, largos = 0, tCambio = 0, techo = prMax, dens = 1, subidas = 0;
  function adaptar(ms, t) {
    if (opts.adaptar === false || document.hidden) return; if (ms > 250 && ++largos < 3) return; if (ms <= 250) largos = 0; // un parón suelto no cuenta; varios seguidos son un equipo lento
    tanda.push(ms); suma += ms; if (tanda.length < 40 && suma < 1400) return; // la media, sin el quinto más lento: tres tirones en una tanda no dicen que la tarjeta no llegue, y bajar la resolución por ellos daba otro tirón más
    tanda.sort((a, b) => a - b); const k = Math.ceil(tanda.length * 0.8), m = tanda.slice(0, k).reduce((a, b) => a + b, 0) / k, holgada = tanda[Math.floor(tanda.length * 0.94)] < m * 1.5, desde = t - tCambio; tanda = []; suma = 0;
    if (m > 18.4 && desde > 900) { if (pr > prMax * 0.62 + 0.01 && pr > 0.6) { if (desde < 5000 && subidas) techo = pr * 0.93; pr = Math.max(0.6, prMax * 0.6, pr * (m > 60 ? 0.62 : m > 32 ? 0.78 : 0.88)); medir(); tCambio = t; } else if (m > 26 && dens > 0.45) { dens = Math.max(0.4, dens - 0.2); sup.densidad(dens); tCambio = t; } }
    else if (m < 17.6 && holgada && desde > 6000 && pr < techo - 0.02 && subidas < 4) { pr = Math.min(techo, pr * 1.1); subidas++; medir(); tCambio = t; }
  }
  const cuadro = (t) => { if (!vivo) return; const ms = ant ? t - ant : 16; ant = t; if (canvas.clientWidth !== W || canvas.clientHeight !== H) medir(); adaptar(ms, t); sup.update(Math.min(ms / 1000, 0.1)); }; // el tamaño, siempre antes de pintar: cambiarlo borra el lienzo y ese fotograma se vería negro
  return { renderer, scene, camera, superficie: sup, get composer() { return sup.composer; }, get bloom() { return sup.bloom; }, rendimientoPropio: true, get resolucion() { return pr; }, get densidad() { return dens; }, start() { ant = 0; tCambio = now(); rodando = true; renderer.setAnimationLoop(cuadro); }, stop() { rodando = false; renderer.setAnimationLoop(null); }, dispose: cerrar };
}

export default init;
