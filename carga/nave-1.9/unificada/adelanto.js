// La tarjeta gráfica trabaja mientras se montan los módulos, y nadie la espera por el camino.
//
// La nave usa unos 190 sombreadores. Se pedían todos juntos cuando ya estaba montada, y quien estrenaba uno antes de tiempo (o solo
// preguntaba si estaba) paraba la página hasta que la tarjeta acababa la cola entera: en un Windows, 9 de los 17 segundos que se
// tardaba en embarcar la primera vez. El navegador prepara los sombreadores en otro proceso, así que esa espera sobra si se pide todo
// pronto y no se pregunta nada hasta el final:
//
//   1. en cuanto llega un módulo se piden los sombreadores de sus piezas y se mandan sus imágenes, sin esperar respuesta;
//   2. los de los pases internos (sombras, oclusión, reflejos, aire, resplandor…) no cuelgan de ninguna pieza: se piden con un «cuadro
//      fantasma», un fotograma normal en el que dibujar se ha cambiado por compilar;
//   3. los reflejos que algunos módulos preparan al montarse (PMREM) necesitan estrenar sombreadores: se les da ya su imagen, vacía, y
//      se pinta cuando la cola se ha vaciado. Con el telón echado nadie lo ve.
//
// Se empieza cuando la iluminación está puesta: es la que viste los materiales, y sus programas no dependen de cuántas lámparas haya.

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
  const pedidos = [new WeakMap(), new WeakMap()], subidas = new WeakMap(), vistos = new WeakSet(), res = { tandas: [], fantasmas: 0, reflejos: 0 };
  const luz = () => M.extensiones?.iluminacion?.pipeline || null, cuantos = () => renderer.info.programs?.length || 0;
  const guardados = [], hechos = new Set(), comunes = []; let acabado = false, empezado = false, pmrem = null;

  /** Pide los programas de lo que cuelgue de `raiz` para el destino que haya puesto. Lo ya pedido se salta. */
  function pedir(raiz, cam) {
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
    if (nuevas.length) renderer.compile({ traverse: fn => { for (const [o, m, v, f] of nuevas) { try { fn(o); } catch (e) { console.warn('adelanto', m.name || m.type, e); } v.set(f, m.version); } }, traverseVisible() {} }, cam, raiz.isScene ? raiz : vacia);
  }

  /** Hace lo que sea, pero donde se iba a dibujar solo se piden los sombreadores que se usarían. Con `guardar`, se quedan aunque su material se tire. */
  function fantasma(hacer, guardar = false) {
    const dibujar = renderer.render; res.fantasmas++;
    renderer.render = (s, c) => { const l = new Set(guardar ? renderer.info.programs : []); pedir(s, c); if (guardar) for (const p of renderer.info.programs) if (!l.has(p)) { p.usedTimes++; guardados.push(p); } };
    try { hacer(); } catch (e) { console.warn('cuadro fantasma', e); } finally { renderer.render = dibujar; }
  }

  /** Manda las imágenes que aún no están en la tarjeta (o que han cambiado). */
  function subir(todas) {
    let n = 0;
    const mete = t => {
      if (!t?.isTexture || t.isRenderTargetTexture || t.isVideoTexture || t.version === 0 || subidas.get(t) === t.version) return;
      const i = t.image; if (!i || i.complete === false || (Array.isArray(i) && !i.every(x => x && x.complete !== false)) || !((i.width ?? i.videoWidth ?? 1) > 0)) return;
      subidas.set(t, t.version); try { renderer.initTexture(t); n++; } catch { /* rara: ya la subirá Three */ }
    };
    const deUniformes = u => { for (const k in u) { const v = u[k]?.value; if (Array.isArray(v)) v.forEach(mete); else mete(v); } };
    scene.traverse(o => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m || (!todas && vistos.has(m))) continue; vistos.add(m);
        for (const k in m) mete(m[k]); deUniformes(m.uniforms || renderer.properties.get(m).uniforms);      // las de los parches solo salen en estos últimos
      }
    });
    return n;
  }

  /** Los que usa la iluminación por su cuenta (el rebote de la luz, el filtro de los reflejos): van en un papel que tapa todo el destino. */
  function internos(motor) {
    const l = [...(motor?.sondas?.internos || []), ...(motor?.reflejos?.internos || [])]; if (!l.length) return;
    const papel = new T.PlaneGeometry(2, 2), destino = renderer.getRenderTarget(), bufer = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType });
    try { renderer.setRenderTarget(bufer); for (const m of l) pedir(new T.Mesh(papel, m), camera); } finally { renderer.setRenderTarget(destino); bufer.dispose(); papel.dispose(); }
  }
  /** La nebulosa del cielo se calcula una vez, con un sombreador que se tira al acabar: se pide ya, se guarda y se calcula cuando esté. */
  function cielos() { scene.traverse(o => { const h = o.userData.hornear; if (typeof h === 'function' && !hechos.has(o)) { hechos.add(o); fantasma(() => h(renderer), true); } }); }

  return {
    res, subidas,
    /** Los materiales con los que se pinta la nave entera en los pases de profundidad, y las capas que mira cada uno. */
    comunes,
    /** Tras montar un módulo. Hasta que la iluminación está puesta no se pide nada: vestiría los materiales después y habría que repetirlos. */
    alMontar(id, ultimo = false) {
      const il = luz(); if (acabado || !il) return; const t = ahora(), antes = cuantos(), destino = renderer.getRenderTarget();
      try {
        M.extensiones.iluminacion.revisar?.();
        renderer.setRenderTarget(il.rasgos.hdr ? il.objetivoHDR() : null); pedir(scene, camera); renderer.setRenderTarget(destino);
        if (!empezado || ultimo) { fantasma(pintar); il.motor?.sombras?.invalidar?.(); }           // las sombras creen que ya están pintadas
        if (!empezado) internos(il.motor);
        cielos();
        if (aplazados.length && !pmrem) {
          pmrem = new T.PMREMGenerator(renderer);
          fantasma(() => pintarReflejo(pmrem, { ...aplazados[0], destino: new T.WebGLRenderTarget(4, 4) }), true);
        }
        empezado = true;
        const imagenes = subir(ultimo); renderer.getContext().flush();
        res.tandas.push({ id, programas: cuantos() - antes, imagenes, ms: Math.round(ahora() - t) });
      } catch (e) { console.warn('adelanto', id, e); } finally { renderer.setRenderTarget(destino); }
    },
    /** Lo que falte y los reflejos aplazados. `listos` y `acabe` esperan a la tarjeta sin parar la página. */
    async terminar({ listos, acabe }) {
      this.alMontar('final', true); acabado = true; aplazando = null;
      await listos(); await acabe();
      res.reflejos = aplazados.length;
      if (aplazados.length) { pmrem ||= new T.PMREMGenerator(renderer); for (const r of aplazados.splice(0)) { pintarReflejo(pmrem, r); await acabe(); } }
      pmrem?.dispose(); pmrem = null;
      for (const o of hechos) { try { o.userData.hornear(renderer, true); } catch (e) { console.warn('cielo', e); } } await acabe();
    },
  };
}
