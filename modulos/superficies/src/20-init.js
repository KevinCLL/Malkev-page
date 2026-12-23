
/* ---------------------------------------------------------------------
   init(): monta la superficie en la escena del anfitrión.
   --------------------------------------------------------------------- */
const CALIDADES = {
  alta:  { res: 32, minSize: 16, niveles: 9, vista: 7000, maxNodos: 1100, presupuesto: 6, sombras: 2048, sombraExt: 70, bloom: true, pr: 1.6, estrellas: 5200, flora: 1, hierba: 1, fauna: 1, particulas: 1, radioFlora: 520, radioHierba: 70 },
  media: { res: 24, minSize: 24, niveles: 8, vista: 5000, maxNodos: 700, presupuesto: 4, sombras: 1024, sombraExt: 50, bloom: true, pr: 1.25, estrellas: 3200, flora: 0.7, hierba: 0.55, fauna: 0.75, particulas: 0.6, radioFlora: 380, radioHierba: 48 },
  baja:  { res: 16, minSize: 32, niveles: 7, vista: 3500, maxNodos: 450, presupuesto: 3, sombras: 0, sombraExt: 40, bloom: false, pr: 1, estrellas: 1800, flora: 0.45, hierba: 0, fauna: 0.5, particulas: 0.3, radioFlora: 260, radioHierba: 0 },
};
const esTactil = () => typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches));

/** Perfil del planeta sin montar nada (para fichas, listados o comprobar si se puede aterrizar). */
export function perfilSuperficie(planeta, opts = {}) { return crearPerfil(planeta, opts); }

export function init(renderer, scene, camera, planeta, opts = {}) {
  if (!renderer || !scene || !camera) throw new Error('superficies.init(renderer, scene, camera, planeta, opciones)');
  const calidad = CALIDADES[opts.calidad] ? opts.calidad : (esTactil() ? 'media' : 'alta');
  const Q = { ...CALIDADES[calidad] };
  const P = crearPerfil(planeta, opts);
  if (!P) throw new Error('Este destino no tiene superficie en la que aterrizar.');
  const U = crearUniformsComunes();
  const Rvis = clamp(P.radioKm * 1000 / 6, 120e3, 1.2e6);
  U.uCurv.value = 1 / (2 * Rvis);
  U.uViewDist.value = Q.vista;
  const t0 = now();
  const campo = crearCampo(P);
  const raiz = new THREE.Group(); raiz.name = 'superficies';
  scene.add(raiz);

  // estado del anfitrión que se restaura en dispose()
  const guardado = {
    bg: scene.background, env: scene.environment, fog: scene.fog, tm: renderer.toneMapping, exp: renderer.toneMappingExposure,
    sombras: renderer.shadowMap.enabled, sombraTipo: renderer.shadowMap.type, near: camera.near, far: camera.far, fov: camera.fov, orden: camera.rotation.order,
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
  const uPerfil = {
    uSea: { value: campo.liquido ? 0 : -1e5 }, uLiqTipo: { value: campo.liquido ? ({ agua: 1, lava: 2, hielo: 3, exotico: 4 })[campo.liquido.tipo] || 1 : 0 },
    uC0: { value: pal.tierra[0].clone() }, uC1: { value: pal.tierra[1].clone() }, uC2: { value: pal.tierra[2].clone() }, uC3: { value: pal.tierra[3].clone() },
    uRoca: { value: roca }, uArena: { value: arena }, uNieve: { value: pal.hielo.clone() }, uMar0: { value: pal.mar[0].clone() }, uMar1: { value: pal.mar[1].clone() },
    uEmis: { value: emis }, uEmisK: { value: P.arq === 'volcan' ? 1.6 : 1 }, uBiolum: { value: P.biolum },
    uHMin: { value: campo.hMin }, uHMax: { value: campo.hMax }, uSnow: { value: campo.nieve }, uArq: { value: campo.arqId }, uRug: { value: P.rug },
    uVeg: { value: P.flora.densidad }, uCapA: { value: capA }, uCapB: { value: capB }, uNumCap: { value: 0 },
  };
  const matTerreno = crearMaterialTerreno(U, P, campo, uPerfil);

  /* --- piezas --- */
  const cuevas = crearCuevas(P, U, campo, Q, uPerfil);
  const terreno = crearTerreno(campo, matTerreno, { res: Q.res, minSize: Q.minSize, niveles: Q.niveles, vista: Q.vista, maxNodos: Q.maxNodos, presupuesto: Q.presupuesto });
  raiz.add(terreno.grupo);
  if (cuevas) raiz.add(cuevas.grupo);
  const cielo = crearCielo(P, U, { radio: camera.far * 0.9, estrellas: Q.estrellas, sombras: Q.sombras, sombraExt: Q.sombraExt, px: renderer.getPixelRatio() > 1.2 ? 2.0 : 1.6 });
  raiz.add(cielo.grupo);
  const liquido = crearLiquido(P, U, campo, { radio: Q.vista * 1.15 });
  if (liquido) raiz.add(liquido.mesh);
  const flora = crearFlora(P, U, campo, Q, cuevas);
  if (flora) raiz.add(flora.grupo);
  const fauna = crearFauna(P, U, campo, Q);
  if (fauna) raiz.add(fauna.grupo);
  const clima = crearParticulas(P, U, campo, Q);
  if (clima) raiz.add(clima.grupo);
  const base = crearBase(P, U, campo, opts);
  raiz.add(base.grupo);

  const listeners = [];
  const hud = opts.hud === false ? null : crearHUD(renderer.domElement, P, opts);
  const audio = opts.sonido === false ? null : crearAudio(P, opts);
  const jugador = crearJugador({ P, U, campo, camera, renderer, cuevas, flora, base, fauna, hud, audio, opts, Q });

  /* --- render --- */
  let composer = null, bloom = null;
  const tam = new THREE.Vector2();
  function montarComposer() {
    if (composer || opts.render === false || !Q.bloom) return;
    renderer.getSize(tam);
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(tam.clone(), 0.55, 0.55, 0.86);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }
  montarComposer();

  /* --- tiempo --- */
  let hora = Number.isFinite(opts.hora) ? opts.hora : 16.6;
  const escalaTiempo = opts.escalaTiempo ?? (24 / Math.max(P.duracionDia, 0.5)) * (24 / 1500); // un día del planeta ≈ 25 min reales (escalado por su duración)
  let multTiempo = 1;
  let tiempo = 0;
  let pausado = false, destruido = false;
  let estado = 'cargando';
  const evento = (tipo, detalle = {}) => { try { opts.onEvento?.(tipo, detalle); } catch (e) { console.warn(e); } };

  let resolverListo;
  const ready = new Promise((r) => { resolverListo = r; });
  const camPos = V3();

  function update(dtIn) {
    if (destruido) return;
    const dt = Math.min(Math.max(dtIn || 0, 0), 0.1);
    if (!pausado) {
      tiempo += dt;
      U.uT.value = tiempo;
      if (!P.acopladoMarea || P.esLuna) hora = (hora + dt * escalaTiempo * multTiempo / 3600 * 24 * (P.acopladoMarea ? 0.15 : 1)) % 24;
    }
    // jugador y cámara (o secuencia de aterrizaje)
    const j = jugador.update(pausado ? 0 : dt, estado);
    if (j && j.estado && j.estado !== estado) { estado = j.estado; evento('estado', { estado }); if (estado === 'fin') terminar(); }
    camPos.copy(camera.position);
    // terreno y cielo
    const pend = terreno.update(camPos, estado === 'cargando' ? 40 : Q.presupuesto);
    const sombraCueva = cuevas ? cuevas.luzExterior(camPos) : 1;
    const ec = cielo.actualizar(hora, pausado ? 0 : dt, camPos, { sombraCueva, onRayo: (k) => audio?.trueno(k) });
    renderer.toneMappingExposure = lerp(renderer.toneMappingExposure, ec.exposicion * (opts.exposicion ?? 1) * (cuevas?.exposicion(camPos) ?? 1), damp(2, dt));
    U.uLampPos.value.copy(camPos);
    camera.getWorldDirection(U.uLampDir.value);
    if (liquido) liquido.update(camPos, ec.dia, cielo.hemi.color);
    if (flora) flora.update(camPos, dt, pausado);
    if (fauna) fauna.update(camPos, pausado ? 0 : dt, jugador, ec);
    if (clima) clima.update(camPos, pausado ? 0 : dt, ec);
    if (cuevas) cuevas.update(camPos, dt);
    base.update(pausado ? 0 : dt, camPos, ec);
    if (hud) hud.update(dt, { P, hora, jugador, campo, base, cuevas, fauna, pend, ec, estado });
    if (audio) audio.update(dt, { jugador, ec, camPos, campo, estado, pausado });
    if (estado === 'cargando' && pend === 0) {
      estado = jugador.empezar();
      evento('listo', { ms: Math.round(now() - t0) });
      resolverListo({ ms: Math.round(now() - t0), perfil: P });
    }
    if (opts.render !== false) render();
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
    evento('regreso', { planeta: P.nombre });
    if (typeof opts.onReturn === 'function') { try { opts.onReturn({ perfil: P }); } catch (e) { console.error(e); } }
  }

  function dispose() {
    if (destruido) return;
    destruido = true;
    jugador.dispose(); hud?.dispose(); audio?.dispose();
    terreno.dispose(); cielo.dispose(); liquido?.dispose(); flora?.dispose(); fauna?.dispose(); clima?.dispose(); cuevas?.dispose(); base.dispose();
    matTerreno.dispose();
    scene.remove(raiz);
    raiz.traverse((o) => { if (o.geometry && !o.geometry.disposed) o.geometry.dispose?.(); });
    composer?.dispose?.(); bloom?.dispose?.();
    scene.background = guardado.bg; scene.environment = guardado.env; scene.fog = guardado.fog;
    renderer.toneMapping = guardado.tm; renderer.toneMappingExposure = guardado.exp;
    renderer.shadowMap.enabled = guardado.sombras; renderer.shadowMap.type = guardado.sombraTipo;
    camera.near = guardado.near; camera.far = guardado.far; camera.fov = guardado.fov; camera.rotation.order = guardado.orden;
    camera.position.copy(guardado.pos); camera.rotation.copy(guardado.rot);
    camera.updateProjectionMatrix();
    for (const [o, t, f, c] of listeners) o.removeEventListener(t, f, c);
  }

  const api = {
    ready, update, render, dispose, perfil: P, campo,
    get estado() { return estado; },
    get hora() { return hora; },
    setHora(h) { hora = ((Number(h) % 24) + 24) % 24; },
    setVelocidadTiempo(k) { multTiempo = clamp(Number(k) || 1, 0, 600); },
    pausar(v = true) { pausado = !!v; jugador.pausar(pausado); hud?.pausa(pausado); },
    get pausado() { return pausado; },
    volver() { jugador.volver(); },
    alturaEn: (x, z) => campo.suelo(x, z),
    teletransportar: (x, z, yaw) => jugador.teletransportar(x, z, yaw),
    get jugador() { return jugador.estadoPublico(); },
    bloom: { strength: 0.55, radius: 0.55, threshold: 0.86 },
    calidad,
    debug: { terreno, cielo, campo, U, jugador, flora, fauna, cuevas, base, P },
  };
  return api;
}

export default init;
