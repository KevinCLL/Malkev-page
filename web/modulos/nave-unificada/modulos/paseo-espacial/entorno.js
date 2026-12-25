// Paseo espacial · entorno: cielo, planeta de fondo, sol, destello, reflejos (IBL) y postproceso.
// Dos escenas: la de fondo (cielo de universo-3d + planeta, en su propia escala y con su propia cámara,
// que solo copia la orientación) y la escena del paseo (casco, traje, efectos). Se pintan una sobre otra.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { crearCielo } from './cielo.js';
import { crearPlaneta } from './planeta.js';
import { DEL_PROCESADOR, compilarSinParar, crearRitmo, deUnaVez, marca, pedir } from './ritmo.js';
import { Revelado, haloRedondo, sinResolver } from './revelado.js';
import { estrenar, preguntar } from './estreno.js';

// Hacia el sol: proa, por encima y a estribor (ilumina el lomo y el flanco de la esclusa; el planeta queda en cuarto).
export const SUN_DIR = new THREE.Vector3(0.62, 0.55, 0.56).normalize();

/** Pinta el fondo y después la escena del paseo encima (limpiando solo la profundidad). */
class DosEscenasPass extends Pass {
  constructor(env) { super(); this.env = env; this.needsSwap = false; }
  render(renderer, writeBuffer, readBuffer) {
    const ac = renderer.autoClear; renderer.autoClear = false;
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    this.env.pintar(renderer);
    renderer.autoClear = ac;
  }
}

function lienzo(n, dibujar) {
  const c = document.createElement('canvas'); c.width = c.height = n; dibujar(c.getContext('2d', DEL_PROCESADOR), n);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/**
 * createEnvironment(renderer, scene, camera, opts) → env
 * opts: { calidad, planeta ('thalassa'|… ids de universo-3d | null), universoUrl, hull (para la sombra y la adaptación del ojo), sunDir, resolucion: { cielo, planeta }, adaptar (false: resolución fija),
 *         luces: { SpotLight: 2, … } (las que tendrá la escena entera, para ir pidiendo programas antes de que lleguen), alCompilar() (aviso: programas listos; faltan los ensayos) }
 * env: { ready (Promise), casco(hull), *adelanta(objeto), compilar() (Promise), turno() (Promise), avance, ritmo, bgScene, bgCamera, sun, sunDir, planetInfo, update(dt, t), render(), dispose() }
 */
export const createEnvironment = (...cosas) => deUnaVez(prepararEntorno(...cosas));
/** Lo mismo, por partes: para montarlo sin parar la página. */
export function* prepararEntorno(renderer, scene, camera, opts = {}) {
  const calidad = opts.calidad || 'alta';
  const sunDir = (opts.sunDir || SUN_DIR).clone().normalize();
  // Thalassa se pinta con planeta.js (pensado para verse desde la órbita). Otro id carga ese mundo de universo-3d; null, sin planeta.
  const planetaId = opts.planeta === undefined ? 'thalassa' : opts.planeta;

  // ---------- escena de fondo (cielo + planeta), con su propia cámara
  const bgScene = new THREE.Scene();   // planeta. Thalassa y el cielo no usan luces de three: solo las lleva un mundo de universo-3d
  const skyScene = new THREE.Scene();  // cielo: se pinta antes que el planeta (sus estrellas no usan profundidad)
  const bgCamera = new THREE.PerspectiveCamera(camera.fov, camera.aspect, 0.5, 6000);
  const starColor = new THREE.Color(1, 0.965, 0.915);
  const alfa = calidad === 'baja' ? 1 : 0;   // con postproceso el cielo se marca con alfa 0: el suavizado de bordes no lo toca (ver revelado.js)
  const sky = crearCielo(renderer, skyScene, { calidad, sunDir, sol: starColor, lado: opts.resolucion?.cielo, alfa });
  yield;
  // el planeta, abajo (hacia el vientre de la nave) y un poco a estribor: al abrirse la compuerta se ve el horizonte
  const planetDir = new THREE.Vector3(0.02, -0.955, 0.30).normalize();
  let planet = planetaId === 'thalassa' ? crearPlaneta(renderer, bgScene, { calidad, sunDir, sol: starColor, dir: planetDir, lado: opts.resolucion?.planeta }) : null, planetInfo = planet?.info || null;

  yield;
  // ---------- luces de la escena del paseo
  const sun = new THREE.DirectionalLight(starColor, 3.1);
  sun.castShadow = calidad !== 'baja';
  const sm = calidad === 'alta' ? 4096 : 2048;
  sun.shadow.mapSize.set(sm, sm);
  sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0x4a4468, 0x7fa0cc, 0.16); // apoyo leve: el brillo azul del planeta desde abajo ya llega por los reflejos
  scene.add(hemi);

  // ajusta la caja de sombra al casco visto desde el sol
  function ajustarSombra() {
    const b = opts.hull?.bounds ? opts.hull.bounds.clone() : new THREE.Box3(new THREE.Vector3(-15, -5, -3), new THREE.Vector3(76, 9, 27));
    b.expandByScalar(4);
    const c = b.getCenter(new THREE.Vector3());
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(sunDir, 160);
    sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
    const view = new THREE.Matrix4().lookAt(sun.position, c, Math.abs(sunDir.y) > 0.98 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0));
    const inv = new THREE.Matrix4().makeBasis(...[0, 1, 2].map(i => new THREE.Vector3().setFromMatrixColumn(view, i))).invert();
    const p = new THREE.Vector3(); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      p.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(sun.position).applyMatrix4(inv);
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
    const sc = sun.shadow.camera; sc.left = x0; sc.right = x1; sc.bottom = y0; sc.top = y1; sc.near = 1; sc.far = 340; sc.updateProjectionMatrix();
  }
  ajustarSombra();

  // ---------- destello del sol: capa en pantalla con fantasmas lila; se oculta si el casco tapa el sol (sdf)
  let flare = null;
  if (calidad !== 'baja') {
    const disco = lienzo(256, (g, n) => { const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); r.addColorStop(0, 'rgba(255,250,240,1)'); r.addColorStop(0.1, 'rgba(255,236,214,.8)'); r.addColorStop(0.32, 'rgba(200,170,255,.18)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n); });
    const rayos = lienzo(256, (g, n) => { g.translate(n / 2, n / 2); for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 6 * (i ? 1 : 0.5)); const r = g.createLinearGradient(-n / 2, 0, n / 2, 0); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(0.5, 'rgba(255,245,235,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(-n / 2, -1.2, n, 2.4); } });
    const anillo = lienzo(256, (g, n) => { const r = g.createRadialGradient(n / 2, n / 2, n * 0.3, n / 2, n / 2, n / 2); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(0.75, 'rgba(170,140,255,.30)'); r.addColorStop(0.86, 'rgba(120,220,255,.22)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n); });
    const hexa = lienzo(128, (g, n) => { g.translate(n / 2, n / 2); g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * n * 0.42, Math.sin(a) * n * 0.42); } g.closePath(); const r = g.createRadialGradient(0, 0, 0, 0, 0, n * 0.45); r.addColorStop(0, 'rgba(190,160,255,.4)'); r.addColorStop(1, 'rgba(140,110,240,.1)'); g.fillStyle = r; g.fill(); });
    const fScene = new THREE.Scene(), fCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geo = new THREE.PlaneGeometry(1, 1);
    // [textura, tamaño en px (a 1080 de alto), posición en la línea sol→centro (0 sol, 1 reflejo), color (HDR), intensidad]
    const defs = [[disco, 520, 0, 0xfff4e6, 1.25], [rayos, 760, 0, 0xfff0e0, 0.9], [anillo, 300, 0, 0xd8c8ff, 0.55],
      [hexa, 70, 0.42, 0xb89cf0, 0.5], [hexa, 110, 0.6, 0x7fe3ff, 0.35], [hexa, 46, 0.74, 0xff9ad5, 0.4], [hexa, 170, 0.9, 0xb89cf0, 0.28], [anillo, 240, 1.12, 0x9a7cff, 0.3]];
    const els = defs.map(([map, px, k, col, I]) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, color: new THREE.Color(col).multiplyScalar(I), transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }));
      m.userData = { px, k, I, base: m.material.color.clone() }; m.frustumCulled = false; fScene.add(m); return m;
    });
    const ndc = new THREE.Vector3(), probe = new THREE.Vector3();
    let vis = 0;
    flare = {
      fScene, fCam,
      update(dt, cam, camPos) {
        ndc.copy(camPos).addScaledVector(sunDir, 1000).project(cam);
        const delante = ndc.z < 1 && Math.abs(ndc.x) < 1.6 && Math.abs(ndc.y) < 1.6;
        let tapado = !delante;
        if (!tapado && opts.hull?.sdf) { // trazado de esferas hacia el sol contra el casco
          probe.copy(camPos); let recorrido = 0;
          for (let i = 0; i < 72 && recorrido < 220; i++) { const d = opts.hull.sdf(probe); if (d < 0.04) { tapado = true; break; } const paso = Math.max(d, 0.06); probe.addScaledVector(sunDir, paso); recorrido += paso; }
        }
        vis += ((tapado ? 0 : 1) - vis) * Math.min(1, dt * 9);
        const h = renderer.domElement.height || 1080, w = renderer.domElement.width || 1920, esc = h / 1080;
        const borde = 1 - Math.min(1, Math.max(0, (Math.hypot(ndc.x, ndc.y) - 0.9) / 0.7));
        for (const m of els) {
          const { px, k, base } = m.userData;
          m.position.set(ndc.x * (1 - 2 * k), ndc.y * (1 - 2 * k), 0);
          const s = px * esc * 2; m.scale.set(s / w, s / h, 1);
          m.material.color.copy(base).multiplyScalar(vis * borde);
          m.visible = vis > 0.01;
        }
      },
      dispose() { geo.dispose(); els.forEach(m => m.material.dispose()); [disco, rayos, anillo, hexa].forEach(t => t.dispose()); },
    };
  }

  yield;
  // ---------- reflejos: PMREM del fondo (cielo + planeta), se rehace cuando carga el cielo bueno
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem._setSize(256); let envRT = pmrem._allocateTargets(); scene.environment = envRT.texture;   // todavía vacío: así los programas se piden ya con reflejos
  const mFondo = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false });   // como el que usa three al hacer el mapa; mientras este viva no lo compila otra vez
  function rehacerReflejos() {
    const old = envRT, luz = sky.luz;
    sky.object.position.set(0, 0, 0); sky.setLuz(1); sky.sol.visible = false;   // el brillo del sol ya lo da la luz direccional
    bgScene.add(sky.object);   // cielo y planeta juntos solo para el mapa de reflejos
    envRT = pmrem.fromScene(bgScene, 0.035, 0.5, 5000);
    skyScene.add(sky.object); sky.sol.visible = true; sky.setLuz(luz);
    scene.environment = envRT.texture;
    old?.dispose();
  }

  yield;
  // ---------- postproceso
  let composer = null, bloom = null, revelado = null;
  const size = renderer.getSize(new THREE.Vector2());
  if (calidad !== 'baja') {
    const rt = new THREE.WebGLRenderTarget(size.x * renderer.getPixelRatio(), size.y * renderer.getPixelRatio(), { type: THREE.HalfFloatType, samples: calidad === 'alta' ? 4 : 2 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new DosEscenasPass(api()));
    bloom = haloRedondo(new UnrealBloomPass(new THREE.Vector2(size.x, size.y), calidad === 'alta' ? 0.62 : 0.5, 0.55, 0.86));
    revelado = new Revelado(bloom);
    composer.addPass(bloom); composer.addPass(revelado); composer.setPixelRatio(1);   // el tamaño se da ya en píxeles
  }

  yield;
  // ---------- espera a que estén horneados el cielo y el planeta (o carga otro mundo de universo-3d)
  const mini = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: composer ? composer.renderTarget1.samples : 0 }), sitio = composer ? composer.readBuffer : null;   // `sitio` es donde se pinta la escena
  let vivo = true;
  const ready = (async () => {
    if (planetaId && !planet) {
      try {
        const base = opts.universoUrl ? new URL(opts.universoUrl, location.href) : new URL('../../universo-3d/universo.js', import.meta.url);
        const pm = await import(new URL('planets/' + planetaId + '.js', base).href), otro = (pm.default || pm.create)(THREE, { sunDir: sunDir.clone(), renderer });
        otro.object.position.copy(planetDir).multiplyScalar(otro.radius / Math.sin(THREE.MathUtils.degToRad(42))); planetInfo = otro.info || null;
        if (planetInfo?.estrella?.color != null) sun.color.setHex(planetInfo.estrella.color);
        const luz = new THREE.DirectionalLight(0xffffff, 3); luz.position.copy(sunDir).multiplyScalar(100); bgScene.add(luz, new THREE.AmbientLight(0x6a5aa0, 0.06));
        await compilarSinParar(renderer, [[otro.object, bgCamera, , bgScene]], { rt: sitio, vivo: () => vivo });
        if (vivo) { planet = otro; bgScene.add(otro.object); }
      } catch (e) { console.warn('[paseo] no se pudo cargar el planeta ' + planetaId + '; uso Thalassa', e); planet = crearPlaneta(renderer, bgScene, { calidad, sunDir, sol: starColor, dir: planetDir, lado: opts.resolucion?.planeta }); planetInfo = planet.info; }
    }
    await Promise.all([sky.listo, planet?.listo]);
    await compilado; if (vivo) { sky.enciende(); rehacerReflejos(); }
    return true;
  })();

  // ---------- preparación: todo se compila a la vez, sin parar la página, y se dibuja una vez a oscuras antes del primer fotograma
  let avisar, pedido = null; const compilado = new Promise(r => { avisar = r; });
  const turno = () => sky.horno.turno(true), seguir = () => vivo;
  async function preparar() {
    // lo que three usa por dentro no cuelga de ninguna escena: el generador de reflejos, el mapa de sombras y los pases de la imagen
    const g = new THREE.PlaneGeometry(), con = (...ms) => { const e = new THREE.Scene(); for (const m of ms) e.add(new THREE.Mesh(g, m)); return e; };
    const mSombra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.BackSide }), reflejos = con(pmrem._blurMaterial, mFondo), [enDestino, enLienzo] = revelado ? revelado.escenas() : [];
    const fondo = d => [[skyScene, bgCamera, d], [bgScene, bgCamera, d]];
    await compilarSinParar(renderer, [[scene, camera], ...(sun.castShadow ? [[con(mSombra), camera, mini, scene]] : []), ...fondo(mini), [reflejos, bgCamera, mini],
      ...(composer ? [[enDestino, bgCamera, mini], [enLienzo, bgCamera, null], [flare.fScene, flare.fCam, mini]] : fondo(null))], { rt: sitio, vivo: seguir }); marca('compilado');
    await preguntar(renderer, seguir); marca('preguntado'); opts.alCompilar?.();
    await sky.horno.listo(); marca('ruido'); if (!vivo) return;   // la luna y el planeta leen el ruido, y los programas que hornean se estrenan también ahora
    const estrena = async L => { for (const [escena, camara, destino] of L) { await estrenar(renderer, escena, camara, { destino, turno, tapado: true, vivo: seguir, sombra: escena === scene && sun.castShadow ? sun : null }); if (!vivo) return; } };
    await sky.horno.primero(async () => {   // el cielo y el planeta se siguen horneando después
      await estrena([...fondo(mini), [reflejos, bgCamera, mini]]); if (!vivo) return;
      rehacerReflejos(); await turno(); marca('cielo estrenado'); if (!vivo) return;
      await estrena([[scene, camera, composer ? mini : null], ...(composer ? [[flare.fScene, flare.fCam, mini], [enDestino, bgCamera, mini], [enLienzo, bgCamera, null]] : fondo(null))]);
    }); marca('estrenado');
    mSombra.dispose(); g.dispose();
  }
  /** Con la escena ya montada: prepara todos los programas sin parar la página. Hasta que se resuelve no conviene pintar. */
  const compilar = () => pedido ||= sky.horno.deprisa(preparar()).catch(e => { console.warn('[paseo] preparar', e); opts.alCompilar?.(); }).then(avisar);
  /** Las luces que aún no han llegado a la escena; su número entra en la clave de cada programa. */
  function faltan() {
    const hay = {}; scene.traverseVisible(o => { if (o.isLight) hay[o.type] = (hay[o.type] || 0) + 1; });
    return Object.entries(opts.luces || {}).flatMap(([tipo, n]) => Array.from({ length: Math.max(0, n - (hay[tipo] || 0)) }, () => new THREE[tipo]()));
  }
  const horneando = () => (planet && planet.avance !== undefined ? Math.min(sky.avance, planet.avance) : sky.avance) < 1;
  const ritmo = crearRitmo(calidad, { ocupado: horneando, fijo: opts.adaptar === false });
  sun.shadow.autoUpdate = false; let cuadro = 0, esc = 1, prBase = renderer.getPixelRatio(), prPuesto = prBase;

  // ---------- adaptación del ojo: con el planeta de día, el sol o el casco iluminado delante, el fondo se apaga; hacia la oscuridad, se abre
  const ojo = { luz: 0.6, k: 0.6, i: 0, m: new Float32Array(9) }, rd = new THREE.Vector3(), rp = new THREE.Vector3(), rn = new THREE.Vector3();
  let visor = 0;
  function mirarLuz(dt, dentro, oscuro) {
    for (let v = 0; v < 2; v++) {   // dos rayos por fotograma, nueve en total
      const i = ojo.i = (ojo.i + 1) % 9, a = i * Math.PI / 4, t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (i ? 0.62 : 0);
      rd.set(Math.cos(a) * t * Math.min(camera.aspect, 1.6), Math.sin(a) * t, -1).normalize().applyQuaternion(q);
      let L = Math.max(planet?.luzHacia?.(rd) || 0, rd.dot(sunDir) > 0.975 ? 1.5 : 0);
      if (opts.hull?.sdf) { rp.copy(camPos); let rec = 0; for (let k = 0; k < 40 && rec < 90; k++) { const d = opts.hull.sdf(rp); if (d < 0.05) { opts.hull.normal(rp, rn); L = 0.06 + Math.max(0, rn.dot(sunDir)) * 1.05; break; } const paso = Math.max(d, 0.08); rp.addScaledVector(rd, paso); rec += paso; } }
      ojo.m[i] = L;
    }
    let s = ojo.m[0] * 1.6; for (let i = 1; i < 9; i++) s += ojo.m[i]; s /= 9.6; if (dentro) s = 0.5;
    ojo.luz = s; const x = Math.min(1, s / 0.5), meta = 1.45 - 1.08 * x * (2 - x);
    ojo.k += (meta - ojo.k) * (1 - Math.exp(-dt / (meta < ojo.k ? 0.45 : 1.7)));
    sky.setLuz(ojo.k);
    visor += ((oscuro || 0) - visor) * (1 - Math.exp(-dt / ((oscuro || 0) > visor ? 0.05 : 0.5)));
    renderer.toneMappingExposure = exposicion * (1 - 0.45 * visor) * (1 + 0.10 * Math.max(0, Math.min(1, (ojo.k - 0.6) / 0.7)));
  }
  const exposicion = renderer.toneMappingExposure;

  const q = new THREE.Quaternion(), camPos = new THREE.Vector3();
  const escenas = () => { renderer.render(skyScene, bgCamera); renderer.render(bgScene, bgCamera); renderer.clearDepth(); renderer.render(scene, camera); };
  function pintar(r) {
    r.setClearColor(0x000000, alfa); r.clear(true, true, true);
    if (flare) { sinResolver(r, escenas); r.render(flare.fScene, flare.fCam); } else escenas();
  }
  function api() { return { pintar }; }
  const ctxPlaneta = { camera: bgCamera, sunDir, renderer, scene: bgScene };
  let t = 0;
  return {
    ready, compilar, turno, ritmo, bgScene, skyScene, bgCamera, sun, hemi, sunDir, composer, bloom,
    get planetInfo() { return planetInfo; },
    /** El casco, si no estaba hecho al crear el entorno: para la sombra, el destello y la adaptación del ojo. */
    casco(hull) { opts.hull = hull; ajustarSombra(); },
    /** Pide por partes los programas de algo recién puesto en la escena: se van preparando mientras se monta lo demás. */
    adelanta: objeto => pedir(renderer, [[objeto, camera, sitio, scene, faltan()]]),
    /** Cuánto falta de hornear (0–1), para una barra de carga. */
    get avance() { return planet && planet.avance !== undefined ? sky.avance * 0.35 + planet.avance * 0.65 : sky.avance; },
    /** extra.dentro: la cámara está en la esclusa (el ojo se adapta a las luces de la sala). extra.visor (0–1): el visor se oscurece con el arco de soldar. */
    update(dt, tt, extra = {}) {
      t = tt ?? (t + dt);
      camera.updateMatrixWorld();
      camera.getWorldQuaternion(q); camera.getWorldPosition(camPos);
      bgCamera.quaternion.copy(q); bgCamera.position.set(0, 0, 0);
      if (bgCamera.fov !== camera.fov || bgCamera.aspect !== camera.aspect) { bgCamera.fov = camera.fov; bgCamera.aspect = camera.aspect; bgCamera.updateProjectionMatrix(); }
      bgCamera.updateMatrixWorld();
      mirarLuz(dt, !!extra.dentro, extra.visor);
      sky.update(t, bgCamera, composer ? esc : 1);
      planet?.update?.(dt, t, ctxPlaneta);
      flare?.update(dt, camera, camPos);
    },
    render() {
      ritmo.fotograma();
      if (!pedido) { pedido = Promise.resolve(); rehacerReflejos(); avisar(); }   // quien pinta sin llamar a compilar() no espera a nadie
      sun.shadow.needsUpdate = (cuadro++ & 1) === 0;           // el sol no se mueve: la sombra se rehace un fotograma sí y otro no
      const s = renderer.getSize(size);
      if (composer) {   // la imagen se calcula más pequeña y el último paso la lleva al lienzo
        const w = renderer.domElement.width, h = renderer.domElement.height; esc = ritmo.escala(w * h);
        if (composer._w !== w || composer._h !== h || composer._e !== esc) {
          for (const r of [composer.renderTarget1, composer.renderTarget2]) if (r.samples !== ritmo.muestras && opts.adaptar !== false) { r.samples = ritmo.muestras; r.dispose(); }
          composer.setSize(Math.max(2, Math.round(w * esc)), Math.max(2, Math.round(h * esc))); revelado.escala = esc; composer._w = w; composer._h = h; composer._e = esc;
        }
      } else {          // sin postproceso se encoge el propio lienzo
        const pr = renderer.getPixelRatio(); if (pr !== prPuesto) prBase = pr;   // lo cambió el anfitrión (otro tamaño de ventana)
        const q = Math.round(prBase * ritmo.escala(s.x * s.y * prBase * prBase) * 100) / 100; if (Math.abs(q - pr) > 0.005) renderer.setPixelRatio(q); prPuesto = renderer.getPixelRatio();
      }
      if (composer) composer.render();
      else { const ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(null); pintar(renderer); renderer.autoClear = ac; }
    },
    setBloom(on) { if (bloom) bloom.enabled = on; },
    dispose() {
      vivo = false; avisar(); renderer.toneMappingExposure = exposicion;
      if (!composer && renderer.getPixelRatio() === prPuesto && prPuesto !== prBase) renderer.setPixelRatio(prBase);
      scene.remove(sun, sun.target, hemi); sun.dispose?.();
      flare?.dispose();
      sky?.dispose?.();
      if (planet) { bgScene.remove(planet.object); planet.dispose?.(); planet.object.traverse?.(o => { o.geometry?.dispose?.(); }); }
      if (scene.environment === envRT?.texture) scene.environment = null;
      envRT?.dispose(); pmrem.dispose(); mFondo.dispose(); mini.dispose();
      if (composer) { composer.renderTarget1.dispose(); composer.renderTarget2.dispose(); bloom?.dispose?.(); composer.passes.forEach(p => p.dispose?.()); }
    },
  };
}
