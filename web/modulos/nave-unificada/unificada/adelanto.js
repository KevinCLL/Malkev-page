//# allFunctionsCalledOnLoad
// La tarjeta gráfica trabaja mientras se montan los módulos, y nadie la espera por el camino.
//
// La nave usa unos 175 sombreadores. Se pedían todos juntos cuando ya estaba montada, y quien estrenaba uno antes de tiempo (o solo
// preguntaba si estaba) paraba la página hasta que la tarjeta acababa la cola entera: en un Windows, 9 de los 17 segundos que se
// tardaba en embarcar la primera vez. El navegador prepara los sombreadores en otro proceso, así que esa espera sobra si se pide todo
// pronto y no se pregunta nada hasta el final:
//
//   1. en cuanto llega un módulo se piden los sombreadores de sus piezas, sin esperar respuesta. Sus imágenes van al final (arranque.js);
//   2. los de los pases internos (sombras, oclusión, reflejos, aire, resplandor…) no cuelgan de ninguna pieza: los enseña la iluminación
//      (`pedirInternos`), y lo que quede sale con un «cuadro fantasma», un fotograma normal en el que dibujar se ha cambiado por compilar;
//   3. los reflejos que algunos módulos preparan al montarse (PMREM) necesitan estrenar sombreadores: se les da ya su imagen, vacía, y
//      se pinta cuando la cola se ha vaciado. Con el telón echado nadie lo ve.
//
// Pedir también cuesta (Three escribe cada sombreador: uno o dos milisegundos), así que se hace en tandas cortas (ritmo.js).
//
// Se empieza cuando la iluminación está puesta: es la que viste los materiales, y sus programas no dependen de cuántas lámparas haya.

import { porTandas } from './ritmo.js';

const ahora = () => performance.now();

/* ---------- reflejos aplazados ---------- */
const aplazados = []; let aplazando = null;

/** Mientras dure el arranque, `fromScene` devuelve su imagen en el acto y la pinta después. Solo la de la nave: los viajes llevan otro renderer. */
export function aplazarReflejos(T, renderer) {
  const P = T.PMREMGenerator.prototype; aplazando = renderer;
  if (P.mkDirecto) return;
  P.mkDirecto = P.fromScene;
  P.fromScene = function (escena, sigma = 0, cerca = .1, lejos = 100) {
    if (aplazando !== this._renderer) return this.mkDirecto(escena, sigma, cerca, lejos);
    this._setSize(256); const destino = this._allocateTargets(); destino.depthBuffer = true;
    aplazados.push({ escena, sigma, cerca, lejos, destino });
    return destino;
  };
}
/** Lo mismo que habría hecho Three al pedirlos, pero en la imagen que ya está repartida entre los materiales. */
function pintarReflejo(g, { escena, sigma, cerca, lejos, destino }) {
  const suyo = g._allocateTargets;
  g._allocateTargets = function () { suyo.call(this).dispose(); return destino; };
  try { g.mkDirecto(escena, sigma, cerca, lejos); } catch (e) { console.warn('reflejos aplazados', e); } finally { g._allocateTargets = suyo; }
  escena.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) m.dispose(); });   // su dueño ya los había soltado
}

/* ---------- adelanto ---------- */
// lo que, además del material, decide qué programa usa una pieza (WebGLPrograms.getParameters de Three)
const firma = o => {
  const g = o.geometry, a = g?.attributes || {}, f = g?.morphAttributes || {};
  return (o.isInstancedMesh ? 1 : 0) | (o.instanceColor ? 2 : 0) | (o.isSkinnedMesh ? 4 : 0) | (o.isPoints ? 8 : 0) | (o.receiveShadow ? 16 : 0) | (a.tangent ? 32 : 0) | (a.color ? (a.color.itemSize === 4 ? 128 : 64) : 0)
    | (a.uv ? 256 : 0) | (a.uv1 ? 512 : 0) | (a.uv2 ? 1024 : 0) | (a.uv3 ? 2048 : 0) | (f.position ? 4096 : 0) | (f.normal ? 8192 : 0) | (f.color ? 16384 : 0) | (o.isBatchedMesh ? 32768 : 0);
};

export function crearAdelanto(M, { pintar }) {
  const { THREE: T, renderer, scene, camera } = M, vacia = new T.Scene();
  const pedidos = [new WeakMap(), new WeakMap()], res = { tandas: [], fantasmas: 0, reflejos: 0 };
  const luz = () => M.extensiones?.iluminacion?.pipeline || null, cuantos = () => renderer.info.programs?.length || 0;
  const retenidos = new Set(), hechos = new Set(), comunes = []; let acabado = false, empezado = false, pmrem = null;

  /** Con qué pintar cada cosa que cuelgue de `raiz` y aún no se haya pedido para el destino que haya puesto. Queda apuntado como pedido. */
  function buscar(raiz, cam) {
    const visto = pedidos[renderer.getRenderTarget() === null ? 0 : 1], nuevas = [], comun = raiz.overrideMaterial || null;
    if (comun && !comunes.some(c => c.material === comun)) comunes.push({ material: comun, capas: cam.layers.mask });
    const mirar = o => {
      if (!o.material || (comun && !o.layers.test(cam.layers))) return; const f = firma(o) | (raiz.fog ? 65536 : 0);
      for (const m of comun ? [comun] : Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m) continue; let v = visto.get(m); if (!v) visto.set(m, v = new Map());
        if (v.get(f) === m.version) continue;
        v.set(f, m.version); nuevas.push([m === o.material ? o : Object.create(o, { material: { value: m } }), m, v, f]);
      }
    };
    if (raiz.isScene) raiz.traverse(mirar); else raiz.traverseVisible(mirar);
    return nuevas;
  }
  const colgando = (o, raiz) => { for (let q = o; q; q = q.parent) if (q === raiz) return true; return false; };
  /** Pide los programas de esa lista, de uno en uno, hasta que se acabe o den las `fin`. Lo que se haya quitado de la escena entre tanda y tanda ya no hace falta. */
  function encargar(nuevas, raiz, cam, fin = Infinity) {
    const traverse = fn => {
      do {
        const [o, m, v, f] = nuevas.shift(); if (raiz.isScene && !colgando(o, raiz)) { v.delete(f); continue; }
        try { fn(o); } catch (e) { console.warn('adelanto', m.name || m.type, e); } v.set(f, m.version);
      } while (nuevas.length && ahora() < fin);
    };
    if (nuevas.length) renderer.compile({ traverse, traverseVisible() {} }, cam, raiz.isScene ? raiz : vacia);
  }
  const pedir = (raiz, cam) => encargar(buscar(raiz, cam), raiz, cam);
  const hacia = (destino, fn) => { const era = renderer.getRenderTarget(); renderer.setRenderTarget(destino); try { return fn(); } finally { renderer.setRenderTarget(era); } };

  /**
   * Hace lo que sea, pero donde se iba a dibujar solo se piden los sombreadores que se usarían. Con `guardar`, sus materiales no se tiran hasta
   * que acaba el arranque: al soltar el último de un tipo, Three olvida su sombreador y la próxima vez compila otro igual.
   */
  function fantasma(hacer, guardar = false) {
    const dibujar = renderer.render; res.fantasmas++;
    const retener = o => { for (const m of [].concat(o.material || [])) if (!retenidos.has(m)) { retenidos.add(m); m.dispose = () => {}; } };
    renderer.render = (s, c) => { pedir(s, c); if (guardar) s.traverse(retener); };
    try { hacer(); } catch (e) { console.warn('cuadro fantasma', e); } finally { renderer.render = dibujar; }
  }

  /** La nebulosa del cielo se calcula una vez, con un sombreador que se tira al acabar: se pide ya, se guarda y se calcula cuando esté. */
  function cielos() { scene.traverse(o => { const h = o.userData.hornear; if (typeof h === 'function' && !hechos.has(o)) { hechos.add(o); fantasma(() => h(renderer), true); } }); }

  // Una lámpara que la iluminación aún no ha hecho suya cuenta para Three, y lo que se pida con ella delante sale para otro número de
  // luces: no lo usará nadie. Entre tanda y tanda hay otros módulos montándose, así que se mira cada vez si ha llegado alguna.
  let sueltas = 0;
  const contarSueltas = () => { let n = 0; scene.traverseVisible(o => { if (o.isLight && !o.isAmbientLight && !o.isHemisphereLight && !o.isLightProbe && o.layers.test(camera.layers)) n++; }); return n; };
  const revisar = () => { M.extensiones.iluminacion.revisar?.(); sueltas = contarSueltas(); };
  const recoger = () => { if (contarSueltas() !== sueltas) revisar(); };

  /** Lo que toca pedir tras montar un módulo, por partes. */
  function* tanda(id, ultimo) {
    const il = luz(); if (acabado || !il) return; const t = ahora(), antes = cuantos();
    revisar();
    const destino = il.rasgos.hdr ? il.objetivoHDR() : null, nuevas = hacia(destino, () => buscar(scene, camera));
    while (nuevas.length) { recoger(); hacia(destino, () => encargar(nuevas, scene, camera, ahora() + 8)); yield; }
    if (!empezado) { recoger(); il.pedirInternos?.(); yield; }
    if (!empezado || ultimo) { recoger(); hacia(renderer.getRenderTarget(), () => fantasma(pintar)); yield; }
    recoger(); cielos();
    if (aplazados.length && !pmrem) {
      pmrem = new T.PMREMGenerator(renderer);
      hacia(renderer.getRenderTarget(), () => fantasma(() => pintarReflejo(pmrem, { ...aplazados[0], destino: new T.WebGLRenderTarget(4, 4) }), true));
    }
    empezado = true;
    renderer.getContext().flush();
    res.tandas.push({ id, programas: cuantos() - antes, ms: Math.round(ahora() - t) });
  }
  let cola = Promise.resolve();

  return {
    res,
    /** Los materiales con los que se pinta la nave entera en los pases de profundidad, y las capas que mira cada uno. */
    comunes,
    /** Tras montar un módulo. Hasta que la iluminación está puesta no se pide nada: vestiría los materiales después y habría que repetirlos. */
    alMontar(id, ultimo = false) { return cola = cola.then(() => porTandas(tanda(id, ultimo))).catch(e => console.warn('adelanto', id, e)); },
    /** Lo que falte y los reflejos aplazados. `listos` y `acabe` esperan a la tarjeta sin parar la página. */
    async terminar({ listos, acabe }) {
      await this.alMontar('final', true); acabado = true; aplazando = null;
      await listos(); await acabe();
      res.reflejos = aplazados.length;
      if (aplazados.length) { pmrem ||= new T.PMREMGenerator(renderer); for (const r of aplazados.splice(0)) { pintarReflejo(pmrem, r); await acabe(); } }
      pmrem?.dispose(); pmrem = null;
      for (const o of hechos) { try { o.userData.hornear(renderer, true); } catch (e) { console.warn('cielo', e); } } await acabe();
      for (const m of retenidos) { delete m.dispose; m.dispose(); } retenidos.clear();
    },
  };
}
