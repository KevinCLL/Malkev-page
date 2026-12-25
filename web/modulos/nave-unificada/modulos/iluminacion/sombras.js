//# allFunctionsCalledOnLoad
// sombras.js · sombras suaves con el tamaño real de cada luz.
//
// Un único atlas de profundidad: hasta 4 huecos en perspectiva para las luces de techo más cercanas (mirando
// hacia abajo, 140°) y uno ortográfico para el sol. Los shaders hacen PCSS sobre él (ver glsl.js), así que la
// sombra de una silla nace nítida en la pata y se deshace con la distancia. Las paredes no hace falta pintarlas
// en los huecos de techo: de eso ya se ocupa la visibilidad en planta (plano.js).
import * as THREE from 'three';
import { CAPAS } from './parches.js';

const _v = new THREE.Vector3(), _m = new THREE.Matrix4();
const SEMI = 70 * Math.PI / 180, CERCA = 0.12;

export function crearSombras(renderer, scene, plano, luces, U) {
  let atlas = null, ancho = 0, alto = 0, nHuecos = 0, tamSol = null, activo = false, turno = 0, salaSol = -1, cuadro = 0;
  const huecos = Array.from({ length: 4 }, () => ({ e: null, cam: new THREE.PerspectiveCamera(140, 1, CERCA, 12), pintado: -1, rect: [0, 0, 0] }));
  for (const h of huecos) { h.cam.layers.set(CAPAS.OPACO); h.cam.matrixAutoUpdate = true; }
  const camSol = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100); camSol.layers.set(CAPAS.OPACO);
  const matProf = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  matProf.userData.ilumIgnorar = true;

  function preparar(n, tam, sol) {
    // disposición: huecos en una fila y el sol debajo, a todo lo ancho
    const w = Math.max(tam * Math.max(n, 1), sol ? sol[0] : 0), h = tam * (n ? 1 : 0) + (sol ? sol[1] : 0);
    nHuecos = n; tamSol = sol;
    if (!atlas || w !== ancho || h !== alto) {
      atlas?.dispose(); ancho = w; alto = h;
      atlas = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
      atlas.texture.name = 'ilum.sombras.color';
      atlas.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      atlas.depthTexture.minFilter = atlas.depthTexture.magFilter = THREE.NearestFilter;
      atlas.scissorTest = true;
    }
    huecos.forEach((q, i) => {
      q.rect = [i * tam, 0, tam]; q.pintado = -1;
      if (i >= n) { if (q.e) q.e.hueco = -1; q.e = null; }
      U.uHuecoRect.value[i].set(i * tam / w, 0, tam / w, tam / h);
      U.uHuecoPar.value[i].set(CERCA, 12, Math.tan(SEMI), 1 / tam);
    });
    if (sol) U.uHuecoRect.value[4].set(0, (n ? tam : 0) / h, sol[0] / w, sol[1] / h);
    salaSol = -1;
    U.uSomb.value = atlas.depthTexture; U.uSombPar.value.y = 1 / w; U.uSombPar.value.z = 1 / h;
  }

  const visible = (cam, e) => { _v.copy(e.pos).sub(cam.position); return _v.length(); };

  /** false si no se ha pintado: al cargar, la nave cambia renderer.render por otro que sólo compila. */
  function pintar(cam, x, y, w, h) {
    const f = renderer.info.render.frame; atlas.viewport.set(x, y, w, h); atlas.scissor.set(x, y, w, h);
    renderer.setRenderTarget(atlas); renderer.clear(false, true, false);
    renderer.render(scene, cam); return renderer.info.render.frame !== f;
  }

  /** Reparte los huecos entre las luces de techo más cercanas (con histéresis) y repinta lo que toque. */
  function antesDeRender(camera, { cada = 1, solActivo = false, solDir } = {}) {
    if (!activo) return;
    cuadro++;
    const cp = camera.getWorldPosition(_v).clone();
    const s0 = plano.salaEn(cp.x - plano.origen[0], cp.z - plano.origen[2]);
    // candidatas: las que alumbran la sala de la cámara o están a la vista
    const cand = [];
    for (const e of luces.entradas.values()) {
      if (!e.sombra || !e.activa || e.lum < 0.05) continue;
      const d = e.pos.distanceTo(cp); if (d > 16) continue;
      const misma = e.sala === s0 || (e.llega && e.llega[s0] > .05);
      cand.push([e, d * (misma ? 1 : 2.2) * (e.hueco >= 0 ? .8 : 1)]);
    }
    cand.sort((a, b) => a[1] - b[1]);
    const elegidas = new Set(cand.slice(0, nHuecos).map(c => c[0]));
    for (let i = 0; i < nHuecos; i++) { const q = huecos[i]; if (q.e && !elegidas.has(q.e)) { q.e.hueco = -1; q.e.fSombra = 0; q.e = null; } }
    for (const e of elegidas) {
      if (e.hueco >= 0) continue;
      const i = huecos.findIndex((q, k) => k < nHuecos && !q.e); if (i < 0) break;
      huecos[i].e = e; huecos[i].pintado = -1; e.hueco = i; e.fSombra = 0;
    }
    const rt = renderer.getRenderTarget(), auto = renderer.autoClear, fondo = scene.background, om = scene.overrideMaterial, niebla = scene.fog;
    let toca = null, peor = -1;
    for (let i = 0; i < nHuecos; i++) { const q = huecos[i]; if (!q.e) continue; const edad = q.pintado < 0 ? 1e6 : cuadro - q.pintado; if (edad > peor) { peor = edad; toca = q; } }
    const pintarSol = solActivo && tamSol && s0 && plano.salas[s0]?.sol && (salaSol !== s0 || cuadro % 24 === 0);
    if (pintarSol && salaSol === s0 && peor < 1e6) peor = -1;           // el sol se repinta en vez de una lámpara, no además
    if ((!toca || peor < cada) && !pintarSol) { desvanecer(); return; }
    scene.background = null; scene.overrideMaterial = matProf; scene.fog = null; renderer.autoClear = false;
    try {
      if (toca && peor >= cada) for (let i = 0; i < nHuecos; i++) {
        const q = huecos[i]; if (!q.e || (q !== toca && q.pintado >= 0)) continue;
        q.cam.position.copy(q.e.pos); q.cam.up.set(0, 0, -1); q.cam.lookAt(q.e.pos.x, q.e.pos.y - 1, q.e.pos.z);
        q.cam.far = 12; q.cam.updateProjectionMatrix(); q.cam.updateMatrixWorld();
        if (!pintar(q.cam, q.rect[0], q.rect[1], q.rect[2], q.rect[2])) continue;
        U.uHuecoMat.value[i].multiplyMatrices(q.cam.projectionMatrix, q.cam.matrixWorldInverse);
        q.pintado = cuadro;
      }
      if (pintarSol) {
        const s = plano.salas[s0]; encuadrarSol(s, solDir);
        const hecho = pintar(camSol, 0, nHuecos ? huecos[0].rect[2] : 0, tamSol[0], tamSol[1]);
        U.uHuecoMat.value[4].multiplyMatrices(camSol.projectionMatrix, camSol.matrixWorldInverse);
        U.uHuecoPar.value[4].set(camSol.top - camSol.bottom, camSol.far - camSol.near, camSol.right - camSol.left, 1 / tamSol[0]);
        salaSol = hecho ? s0 : -1;
      }
    } finally {
      scene.background = fondo; scene.overrideMaterial = om; scene.fog = niebla; renderer.autoClear = auto; renderer.setRenderTarget(rt);
    }
    desvanecer();
  }
  function desvanecer() { publicar(); for (const q of huecos) if (q.e && q.pintado >= 0) q.e.fSombra = Math.min(1, q.e.fSombra + 0.08); }

  function publicar() { huecos.forEach((q, i) => U.uHuecoLuz.value.setComponent(i, i < nHuecos && q.e && q.pintado >= 0 ? q.e.i : -1)); }

  function encuadrarSol(s, dir) {
    const o = plano.origen, cx = (s.x0 + s.x1) / 2 + o[0], cz = (s.z0 + s.z1) / 2 + o[2];
    camSol.position.set(cx, o[1] + 1.5, cz).addScaledVector(dir, 40); camSol.up.set(0, 1, 0); camSol.lookAt(cx, o[1] + 1.5, cz); camSol.updateMatrixWorld();
    _m.copy(camSol.matrixWorld).invert();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const x of [s.x0, s.x1]) for (const z of [s.z0, s.z1]) for (const y of [0, plano.H + .5]) { _v.set(x + o[0], y + o[1], z + o[2]).applyMatrix4(_m); x0 = Math.min(x0, _v.x); x1 = Math.max(x1, _v.x); y0 = Math.min(y0, _v.y); y1 = Math.max(y1, _v.y); }
    camSol.left = x0 - .2; camSol.right = x1 + .2; camSol.bottom = y0 - .1; camSol.top = y1 + .1; camSol.near = 1; camSol.far = 80; camSol.updateProjectionMatrix();
  }

  return {
    preparar, antesDeRender, matProf,
    set activo(v) { activo = v; U.uSombPar.value.w = v ? 1 : 0; if (!v) for (const e of luces.entradas.values()) { e.hueco = -1; e.fSombra = 0; } if (!v) for (const q of huecos) q.e = null; },
    get activo() { return activo; }, get solListo() { return activo && salaSol >= 0; }, get salaSol() { return salaSol; },
    /** Obliga a repintar todo (al cambiar el mobiliario). */
    invalidar() { for (const q of huecos) q.pintado = -1; salaSol = -1; },
    get atlas() { return atlas; }, huecos,
    dispose() { atlas?.dispose(); atlas = null; matProf.dispose(); for (const e of luces.entradas.values()) { e.hueco = -1; e.fSombra = 0; } },
  };
}
