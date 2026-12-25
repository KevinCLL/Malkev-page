// Estreno: cada pieza se dibuja una vez antes de embarcar, para que ninguna puerta dé un tirón al abrirse.
//
// La primera vez que se dibuja una pieza hay que mandar su geometría a la tarjeta, atarla a su sombreador y, si es el primero, estrenarlo.
// Antes se hacía visitando a escondidas las trece salas con la imagen entera, y cada foto de reflejo pintaba además un fotograma completo
// que nadie veía: 3,6 s en una tarjeta de gama alta. Ahora hay tres trabajos sueltos:
//
//   geometrias()  manda la geometría de todas las piezas sin dibujar nada ni preguntar nada: se hace mientras se compilan los sombreadores;
//   piezas()      dibuja cada pieza una vez en un papel de 64×36, a tandas cortas, con su material y con los de los pases de profundidad;
//   fotos()       deja la luz rebotada en su sitio y hace las fotos de los reflejos que no vengan hechas, sin pintar la nave alrededor.
//
// Todo pasa dentro de una misma tarea y se deja como estaba: ni los módulos ni la nave se enteran.

const CAPA = 30, SOLA = 1 << CAPA;       // capa de Three que no usa nadie más
const CHROME = /Chrom(e|ium)\//.test(globalThis.navigator?.userAgent || '');
const ahora = () => performance.now();
const dibujable = o => (o.isMesh || o.isPoints || o.isLine || o.isSprite) && !!o.material;

export function crearEstreno(M, { respiro, acabe, jugando = () => false, comunes = () => [], conHDR = () => false }) {
  const { THREE: T, renderer, scene, camera } = M;
  const luz = () => M.extensiones?.iluminacion?.pipeline || null;
  const enviadas = new WeakSet(); let hechas = new WeakMap();        // lo que ya está en la tarjeta · pieza → material con el que se estrenó

  /** Las piezas de la nave, también las que un módulo tiene escondidas hasta que alguien se acerca (la sala de máquinas son 25 MB). */
  function reunir() {
    const l = [], grupos = [], luces = [];
    const mira = o => {
      if (o.isLight && o.layers.test(camera.layers)) luces.push(o);
      if (!o.visible) {
        let n = 0, alumbra = false; o.traverse(q => { if (q.isLight) alumbra = true; else if (dibujable(q)) n++; });
        if (n < 10 || alumbra) return;           // con luces dentro no: cambiaría su número y se recompilaría la nave
        grupos.push(o);
      }
      if (dibujable(o) && o.layers.mask) l.push(o);
      for (const h of o.children) mira(h);
    };
    mira(scene); return { l, grupos, luces };
  }

  /** Dibuja (o solo manda) un lote de piezas, y nada más, con la cámara aparte. */
  function tanda(lote, { grupos, luces }, cam, hacer) {
    const antes = lote.map(o => [o.layers.mask, o.frustumCulled, o.isInstancedMesh ? o.count : -1]), lm = luces.map(q => q.layers.mask);
    for (const q of luces) q.layers.enable(CAPA); for (const g of grupos) g.visible = true;
    for (const o of lote) { o.layers.enable(CAPA); o.frustumCulled = false; if (o.isInstancedMesh && o.count === 0) o.count = 1; }
    try { hacer(cam, antes); } catch (e) { console.warn('estreno', e); } finally {
      // lo que un módulo haya cambiado al dibujar (piezas que se esconden solas tras estrenarse) se respeta
      lote.forEach((o, i) => { o.layers.mask = o.layers.mask === (antes[i][0] | SOLA) ? antes[i][0] : o.layers.mask & ~SOLA; o.frustumCulled = antes[i][1]; if (antes[i][2] === 0) o.count = 0; });
      for (const g of grupos) g.visible = false; luces.forEach((q, i) => { q.layers.mask = lm[i]; });
    }
  }

  /** Reparte el trabajo en tandas que caben en un turno. `hacer(cam, antes, lote)` se llama con cada una. */
  async function porTandas(l, todo, { ms = 12, primera = 40, alAvanzar = () => {}, cada = 4 }, hacer) {
    const cam = camera.clone(false), sm = renderer.shadowMap.autoUpdate, au = scene.matrixWorldAutoUpdate; cam.layers.mask = SOLA;
    let n = primera, k = 0;
    for (let i = 0; i < l.length && !jugando();) {
      const lote = l.slice(i, i + n), t = ahora(), destino = renderer.getRenderTarget(), auto = renderer.autoClear; i += lote.length;
      renderer.shadowMap.autoUpdate = false; scene.matrixWorldAutoUpdate = false;
      try { tanda(lote, todo, cam, (c, antes) => hacer(c, antes, lote)); } finally { renderer.setRenderTarget(destino); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sm; scene.matrixWorldAutoUpdate = au; }
      n = Math.max(12, Math.min(800, Math.round(n * Math.min(2, Math.max(.3, ms / Math.max(1, ahora() - t))))));
      alAvanzar(i / l.length); if (CHROME) { await (++k % cada ? respiro() : acabe()); continue; }
      // Safari prepara cada sombreador al dibujar con él por primera vez, y lo primero que se le pregunte después los espera a todos: tandas que quepan en medio segundo
      const t2 = ahora(); ++k; await acabe(); const g = ahora() - t2; if (g > 500) n = Math.max(6, Math.round(lote.length * 500 / g));
    }
    return k;
  }
  /** Con las puertas cerradas, media nave está apagada: se enciende entera mientras dure el trabajo. */
  const encendida = fn => async op => { M.visibilidad?.pausar?.(); try { scene.updateMatrixWorld(); return await fn(op || {}); } finally { M.visibilidad?.reanudar?.(); } };

  /** La geometría de todo. Three la manda antes de mirar si el material se ve, así que con los materiales apagados no se dibuja nada. */
  const geometrias = encendida(async op => {
    const todo = reunir(), l = todo.l.filter(o => !enviadas.has(o)), papel = new T.WebGLRenderTarget(4, 4, { depthBuffer: false });
    try {
      await porTandas(l, todo, { primera: 120, cada: 6, ...op }, (cam, antes, lote) => {
        const ms = new Set(); for (const o of lote) for (const m of [].concat(o.material)) if (m?.visible) ms.add(m);
        const fondo = scene.background; scene.background = null; for (const m of ms) m.visible = false;
        try { renderer.setRenderTarget(papel); renderer.render(scene, cam); } finally { for (const m of ms) m.visible = true; scene.background = fondo; }
        for (const o of lote) enviadas.add(o);
      });
    } finally { papel.dispose(); }
    return l.length;
  });

  /** Cada pieza, una vez, con el mismo tipo de destino que la imagen de verdad. */
  const piezas = encendida(async op => {
    const papel = conHDR() ? new T.WebGLRenderTarget(64, 36, { type: T.HalfFloatType, samples: luz()?.objetivoHDR?.().samples || 0 }) : null, hondo = new T.WebGLRenderTarget(64, 36);
    const todo = reunir(), l = todo.l.filter(o => hechas.get(o) !== o.material), otros = comunes().filter(c => c.material), zona = new T.Vector4(), caja = new T.Vector4();
    try {
      const k = await porTandas(l, todo, { primera: 24, ...op }, (cam, antes, lote) => {
        if (papel) { renderer.setRenderTarget(papel); renderer.render(scene, cam); }
        else {                                     // sin HDR la nave sale directa a la pantalla, que sigue detrás del telón
          renderer.setRenderTarget(null); renderer.getViewport(zona); renderer.getScissor(caja); const corta = renderer.getScissorTest();
          renderer.setViewport(0, 0, 64, 36); renderer.setScissor(0, 0, 64, 36); renderer.setScissorTest(true);
          try { renderer.render(scene, cam); } finally { renderer.setViewport(zona); renderer.setScissor(caja); renderer.setScissorTest(corta); }
        }
        const { background, fog, overrideMaterial } = scene;
        for (const { material, capas } of otros) {  // sombras y oclusión: el mismo dibujo con otro sombreador
          for (const q of todo.luces) q.layers.mask & capas ? q.layers.enable(CAPA) : q.layers.disable(CAPA);      // con las lámparas que vería ese pase: Three hace otro sombreador según cuántas haya
          lote.forEach((o, i) => { if (!(antes[i][0] & capas)) o.layers.disable(CAPA); });
          scene.background = null; scene.fog = null; scene.overrideMaterial = material; renderer.setRenderTarget(hondo);
          try { renderer.render(scene, cam); } finally { Object.assign(scene, { background, fog, overrideMaterial }); }
          for (const o of lote) o.layers.enable(CAPA);
        }
        for (const o of lote) hechas.set(o, o.material);
      });
      return { piezas: l.length, tandas: k };
    } finally { papel?.dispose(); hondo.dispose(); }
  });

  /** Los rebotes de la luz que falten, en toda la nave, y las fotos de los reflejos que no vengan hechas, de una en una y solo ellas. */
  async function fotos({ alAvanzar = () => {} } = {}) {
    const mo = luz()?.motor; if (!mo?.fotografiar || !mo.reflejos?.activo || !mo.sondas?.listo) return 0;
    mo.luces?.actualizar?.({ maxVis: 99 });
    const au = scene.matrixWorldAutoUpdate; let n = 0, faltan = 1, total = 0;
    while (!jugando() && faltan && n < 90) {
      const antes = mo.reflejos.pendientes; scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false;
      try { faltan = mo.fotografiar(6); } finally { scene.matrixWorldAutoUpdate = au; }
      if (antes || faltan) n++; total ||= n + faltan;
      alAvanzar(total ? n / total : 1); await (n % 3 ? respiro() : acabe());
    }
    return n;
  }

  return { geometrias, piezas, fotos, olvidar() { hechas = new WeakMap(); } };
}
