//# allFunctionsCalledOnLoad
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
import * as THREE from 'three';
import { crearPostproceso, GRADACIONES, PERFILES_SALA, NEUTRO, resolverGradacion, rectaDeColor } from './postproceso.js';
import { crearMotor, crearPlano, planoGenerico } from './motor.js';
import { materiales, RECETAS } from './materiales.js';
import { crearAire, holograma, polvo, volumetricos } from './volumetricos.js';
import { NIVELES, RASGOS, nivel, nombreNivel, rasgos } from './niveles.js';
import { U, CAPAS, parchear, quitarParche, tieneParche, asegurarPosMundo, cadaMaterial, esPBR } from './parches.js';

export const VERSION = '2.7.0';

const motores = new Map();          // escena → pipeline
let ultima = null;
// suelta la página un instante; con setTimeout encadenado se esperan 4 ms cada vez
const respiro = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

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
 *   horno     luz rebotada y fotos ya hechas (exportarHorno), o una promesa; si no son de este plano, se calculan
 *   variables ids de las salas cuya foto hay que repetir en cada visita, porque lo que se ve desde ellas cambia
 *   autoHorno false: no se rehace el rebote solo cuando llegan muebles nuevos
 *   aPartes   true: calcula qué alumbra cada lámpara (unos 2 ms por lámpara) soltando la página entre unas y otras; hay que esperar a `listo`
 * @returns pipeline { frame, update, render, setNivel, set, setSala, setGradacion, setPerfil, setVista, registrar,
 *                     motor, hornear, listo, nivel, rasgos, perfiles, perfilActual, dispose }
 */
export function setupPipeline(renderer, scene, camera, tier = 'alto', opts = {}) {
  let motor = null, dt = 1 / 60, ras = {};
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
    setNivel(n, r) { ras = r; materiales.setNivel(n); motor.setNivel(n, r); },
    actualizar(t, d) { dt = d; materiales.actualizar(t); },
    antesDeRender(_r, _s, cam, _p, modo) {
      const q = p.perfilActual;
      if (Math.abs(motor.intensidadGI - q.gi) > 0.001) motor.intensidadGI = q.gi;
      motor.antesDeRender(cam, dt, modo);
      motor.U.uPantPar.value.w = Math.min(1, q.ao.intensidad);
      if (!modo.hdr) rectaDeColor(ras.gradacion === false ? NEUTRO : q.grad, motor.U.uTonoGana.value, motor.U.uTonoSube.value);
    },
    dispose() { motor.dispose(); },
  });
  p.setAire(crearAire(renderer, motor));
  p.motor = motor;
  /** Vuelve a calcular el rebote y las fotos de reflejo (tras mover muebles). Devuelve una promesa. */
  p.hornear = o => motor.hornear(o);
  /** Pone al día materiales y luces cuando la escena ha cambiado (se ha montado un módulo). Sin nada nuevo no cuesta ni un milisegundo. */
  p.revisar = () => motor.escanear();
  /**
   * Materiales de los pases, que no cuelgan de ninguna pieza de la escena: [{ material, tipo }].
   * tipo: 'imagen' se pinta en un búfer · 'pantalla' en el lienzo · 'mallas' sustituye al de las piezas (sueltas, con instancias, con
   * instancias de colores o con esqueleto).
   */
  p.internos = () => [...motor.internos(), ...p.propios()];
  let taller = null;
  /** Pide los programas de los pases sin pintar nada: sin esto cada uno se compila en su primer uso, con la página parada. */
  p.pedirInternos = () => {
    if (!taller) {
      taller = { geo: new THREE.PlaneGeometry(), cam: new THREE.PerspectiveCamera(), rt: new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }) };
      taller.hueso = new THREE.SkinnedMesh(taller.geo.clone()); const n = taller.geo.attributes.position.count;
      taller.hueso.geometry.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4), 4)); taller.hueso.geometry.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    }
    const { geo, cam, hueso } = taller, rt = renderer.getRenderTarget();
    try {
      // Los pases de profundidad ven las luces que se quedan en Three (luces.js), y el número de luces cuenta para elegir el programa.
      const fijas = []; scene.traverse(o => { if (o.isLight && o.layers.isEnabled(CAPAS.OPACO)) fijas.push(o); });
      for (const donde of ['imagen', 'mallas', 'pantalla']) {
        const s = new THREE.Scene(); if (donde === 'mallas') for (const l of fijas) s.add(l.clone(false));
        for (const { material: m, tipo } of p.internos()) {
          if (tipo !== donde) continue;
          s.add(new THREE.Mesh(geo, m));
          if (tipo !== 'mallas') continue;
          const varias = new THREE.InstancedMesh(geo, m, 1), deColores = new THREE.InstancedMesh(geo, m, 1); deColores.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
          hueso.material = m; s.add(varias, deColores, hueso);
        }
        if (s.children.length) { renderer.setRenderTarget(donde === 'pantalla' ? null : taller.rt); renderer.compile(s, cam); }
      }
    } finally { renderer.setRenderTarget(rt); }
  };
  /** Compila en segundo plano los shaders del nivel actual, para que el primer frame no dé un tirón. */
  p.preparar = async () => {
    // una sola variante de cada material: HDR lineal en alto y ultra (también fotos y espejo), la de pantalla en bajo y medio
    const rt = renderer.getRenderTarget();
    p.pedirInternos();
    renderer.setRenderTarget(p.rasgos.hdr ? p.objetivoHDR() : null);
    try { renderer.compile(scene, camera); } finally { renderer.setRenderTarget(rt); }
    // (compileAsync de Three avisa por consola si falta la extensión y falla si entretanto se libera un material)
    if (!renderer.extensions.has('KHR_parallel_shader_compile')) return;
    // Se pregunta del último al primero: Chrome sólo lleva la cuenta de los 128 últimos programas, y por uno más viejo se queda
    // parado hasta que la tarjeta vacía toda la cola. Si el último está, los demás ya no hacen esperar.
    const listos = () => { const l = renderer.info.programs; for (let i = l.length - 1; i >= 0; i--) if (!l[i].isReady()) return false; return true; };
    await new Promise(r => { const mirar = () => (listos() ? r() : setTimeout(mirar, 12)); mirar(); });
  };
  /**
   * Calcula la luz rebotada y las fotos de los reflejos con la escena tal como está y las devuelve para guardarlas (guardado.js):
   * con `opts.horno` se ponen en su sitio en unos milisegundos. Hay que llamarlo con el nivel en alto o ultra.
   */
  p.exportarHorno = async () => {
    motor.escanear(); await motor.hornear({ forzar: true, inmediato: true });
    while (motor.fotografiar(6)) await new Promise(r => setTimeout(r));
    return { ...motor.sondas.exportar(), fotos: await motor.reflejos.exportar() };
  };
  const cerrar = p.dispose;
  p.dispose = () => { cerrar(); if (taller) { taller.geo.dispose(); taller.hueso.geometry.dispose(); taller.rt.dispose(); taller = null; } if (motores.get(scene) === p) motores.delete(scene); if (ultima === p) ultima = null; };
  motores.set(scene, p); ultima = p;
  const { luces } = motor, hornear = () => { motor.hornear({ inmediato: opts.hornear === true }); };
  scene.updateMatrixWorld(); motor.escanear(); luces.actualizar({ maxVis: opts.aPartes ? 0 : 99 });
  p.listo = opts.aPartes ? (async () => { while (luces.pendientes()) { await respiro(); luces.actualizar({ maxVis: 3 }); } hornear(); })() : Promise.resolve(hornear());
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
