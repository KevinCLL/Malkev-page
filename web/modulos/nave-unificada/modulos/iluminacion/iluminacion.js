// iluminacion.js · iluminación y materiales de nueva generación para La Malkevnia.
//
// Punto de entrada del módulo. Reúne el motor de luz (rebote en tiempo real con sondas, sombras suaves,
// reflejos y oclusión), la biblioteca de materiales, el aire y los hologramas y el postproceso (HDR, ACES,
// resplandor y gradación por sala), con cuatro niveles que el modo rendimiento cambia en caliente.
//
//   import * as ILUM from './modulos/iluminacion/iluminacion.js';
//   const pipeline = ILUM.setupPipeline(renderer, scene, camera, 'alto');
//   const casco = ILUM.materials.cascoMetal();
//   await ILUM.probes.bake(scene);                 // vuelve a calcular el rebote si cambian los muebles
//   en el bucle:  pipeline.frame(dt);              // o pipeline.update(dt) + pipeline.render()
//   al salir:     pipeline.dispose();              // deja la escena como estaba
//
// Funciona en cualquier escena de Three.js r160; si se le da el plano de la nave (ver nave.js) la luz respeta
// además muros, puertas y ventanas. La API completa está en README.md.
import { crearPostproceso, GRADACIONES, PERFILES_SALA, NEUTRO, resolverGradacion } from './postproceso.js';
import { crearMotor, crearPlano, planoGenerico } from './motor.js';
import { materiales, RECETAS } from './materiales.js';
import { crearAire, holograma, polvo, volumetricos } from './volumetricos.js';
import { NIVELES, RASGOS, nivel, nombreNivel, rasgos } from './niveles.js';
import { U, CAPAS, parchear, quitarParche, tieneParche, asegurarPosMundo, cadaMaterial, esPBR } from './parches.js';

export const VERSION = '2.0.0';

const motores = new Map();          // escena → pipeline
let ultima = null;

/**
 * Monta el pipeline sobre un renderer, una escena y una cámara que ya existen. No crea renderer ni bucle.
 * @param {THREE.WebGLRenderer} renderer
 * @param {THREE.Scene} scene
 * @param {THREE.Camera} camera
 * @param {'bajo'|'medio'|'alto'|'ultra'|'baja'|'media'|'alta'|number|object} [tier='alto'] nivel o ajustes del modo rendimiento
 * @param {object} [opts]
 *   sala, perfiles, gradacion, destino      ver postproceso.js
 *   plano, luces, puertas, estructura,
 *   claraboya, sol, espejo, sinRebote       ver motor.js (en la nave los rellena nave.js)
 *   hornear   true: calcula el rebote ya mismo, bloqueando; false: a trocitos en los siguientes frames (por defecto)
 * @returns pipeline { frame, update, render, setNivel, set, setSala, setGradacion, setPerfil, setVista, registrar,
 *                     motor, hornear, nivel, rasgos, perfiles, perfilActual, dispose }
 */
export function setupPipeline(renderer, scene, camera, tier = 'alto', opts = {}) {
  let motor = null, dt = 1 / 60;
  const vistas = v => {
    if (!motor) return null;
    if (v === 'ao') return motor.pantalla.ao && { tex: motor.pantalla.ao, modo: 1 };
    if (v === 'profundidad') return motor.pantalla.ao && { tex: motor.pantalla.ao, modo: 3 };
    if (v === 'suelo') return motor.reflejos.plano && { tex: motor.reflejos.plano.texture, modo: 2 };
    if (v === 'fotos') return motor.reflejos.atlas && { tex: motor.reflejos.atlas.texture, modo: 2 };
    return null;
  };
  const p = crearPostproceso(renderer, scene, camera, tier, { ...opts, vistas });
  materiales.setNivel(p.nivel);
  motor = crearMotor(renderer, scene, camera, opts);
  p.registrar({
    setNivel(n, r) { motor.setNivel(n, r); materiales.setNivel(n); },
    actualizar(t, d) { dt = d; materiales.actualizar(t); },
    antesDeRender(_r, _s, cam, _p, modo) {
      const q = p.perfilActual;
      if (Math.abs(motor.intensidadGI - q.gi) > 0.001) motor.intensidadGI = q.gi;
      motor.antesDeRender(cam, dt, modo);
      motor.U.uPantPar.value.w = Math.min(1, q.ao.intensidad);
    },
    dispose() { motor.dispose(); },
  });
  p.setAire(crearAire(renderer, motor));
  p.motor = motor;
  /** Vuelve a calcular el rebote y las fotos de reflejo (tras mover muebles). Devuelve una promesa. */
  p.hornear = o => motor.hornear(o);
  /** Compila en segundo plano los shaders del nivel actual, para que el primer frame no dé un tirón. */
  p.preparar = async () => {
    if (!renderer.compileAsync) return;
    const rt = renderer.getRenderTarget(), exp = renderer.toneMapping;
    const con = async destino => { renderer.setRenderTarget(destino); const pr = renderer.compileAsync(scene, camera); renderer.setRenderTarget(rt); await pr; };
    try {
      if (!p.rasgos.hdr) await con(null);                                         // directo a pantalla, con el ACES de Three
      if (p.rasgos.hdr || p.rasgos.sondasReflejo) await con(p.objetivoHDR());     // HDR, fotos de reflejo y espejo: lineal
    } finally { renderer.toneMapping = exp; }
  };
  const cerrar = p.dispose;
  p.dispose = () => { cerrar(); if (motores.get(scene) === p) motores.delete(scene); if (ultima === p) ultima = null; };
  motores.set(scene, p); ultima = p;
  scene.updateMatrixWorld(); motor.escanear(); motor.luces.actualizar({ maxVis: 99 });
  motor.hornear({ inmediato: opts.hornear === true });
  return p;
}
export { setupPipeline as crearPipeline };

/** Sondas de luz. probes.bake(scene) recalcula el rebote de una escena que ya tiene pipeline. */
export const probes = {
  bake(scene, o = {}) {
    const p = motores.get(scene) || ultima;
    if (!p) return Promise.reject(new Error('[iluminación] llama antes a setupPipeline(renderer, scene, camera)'));
    p.motor.escanear(); return p.hornear(o);
  },
  /** Fuerza del rebote (1 = física). */
  intensidad(scene, v) { const p = motores.get(scene) || ultima; if (p) { for (const k in p.perfiles) p.perfiles[k].gi = v; p.setSala(p.sala); } },
};
export { probes as sondas };

/** Pipeline montado en una escena, si lo hay. */
export const pipelineDe = scene => motores.get(scene) || null;
export const update = dt => ultima?.update(dt);
export const dispose = () => { for (const p of [...motores.values()]) p.dispose(); };

/**
 * Conecta el pipeline al modo rendimiento (modulos/rendimiento): el nivel sigue al preset y las casillas de
 * sombras y postproceso de su panel mandan sobre él. Devuelve la función que lo desconecta.
 */
export function conectarRendimiento(pipeline, R, { al = null } = {}) {
  if (!R?.onChange) return () => {};
  const aplicar = a => {
    if (!a) return;
    const n = nivel(a.nombre ?? a), base = RASGOS[n], suyo = R.preferencias?.().overrides || {};
    // las sombras de Three van apagadas en la nave por decisión de la nave: sólo cuenta lo que marque el visitante
    pipeline.set({
      hdr: a.postproceso === false && base.hdr ? false : a.postproceso === true && !base.hdr ? true : null,
      bloom: a.postproceso === true && !base.hdr ? true : null,
      msaa: a.antialias === false ? 0 : null,
      sombras: suyo.sombras === false && base.sombras ? false : null,
    }, n);
    al?.(n, a);
  };
  aplicar(R.ajustes?.());
  return R.onChange(ev => { if (ev.tipo === 'preset') aplicar(ev.ajustes); }) || (() => {});
}

/** Lo mismo con la calidad de la capa unificada (M.calidad() y el evento malkevnia:quality), si no hay modo rendimiento. */
export function conectarCalidad(pipeline, M, { al = null } = {}) {
  const aplicar = c => { if (c) { pipeline.setNivel(c); al?.(pipeline.nivel, c); } };
  try { aplicar(M?.calidad?.()); } catch { /* sin capa unificada */ }
  const fn = e => aplicar(e.detail?.preset ?? e.detail?.calidad);
  addEventListener('malkevnia:quality', fn);
  return () => removeEventListener('malkevnia:quality', fn);
}

export { materiales, materiales as materials, RECETAS };
export { volumetricos, volumetricos as volumetrics, holograma, polvo, crearAire };
export { crearMotor, crearPlano, planoGenerico, crearPostproceso };
export { GRADACIONES, PERFILES_SALA, NEUTRO, resolverGradacion };
export { NIVELES, RASGOS, nivel, nombreNivel, rasgos };
export { U, CAPAS, parchear, quitarParche, tieneParche, asegurarPosMundo, cadaMaterial, esPBR };
