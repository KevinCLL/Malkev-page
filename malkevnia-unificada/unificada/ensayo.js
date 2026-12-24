// Ensayo: un viaje con escena propia se dibuja una vez entero detrás del fundido, y lo que se enseña ya no estrena nada.
//
// Un dibujante recién creado compila sus sombreadores en el primer fotograma, con la página parada, y vuelve a pararse cada vez que la
// cámara descubre una pieza nueva: al bajar a un museo eran 0,7 s justo cuando se abría el fundido. Aquí se piden todos a la vez, se espera
// a la tarjeta sin parar la página y se dibuja un fotograma con todas las piezas, también las que quedan a la espalda.
//
// Vale para lo que devuelva { renderer, scene (o superficie.scene), update(dt), pausar?, reanudar? }, donde update pinta un fotograma.

const espera = ms => new Promise(r => setTimeout(r, ms));

/** Cuando la tarjeta gráfica ha acabado lo que tenía pedido. */
const acabe = (gl, tope = 4000) => new Promise(ok => {
  const s = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return ok(); gl.flush(); const t = performance.now();
  const mira = () => { if (gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() - t < tope) return void setTimeout(mira, 4); gl.deleteSync(s); ok(); };
  setTimeout(mira, 0);
});

export async function ensayar(viaje, { tope = 9000 } = {}) {
  const { renderer } = viaje || {}, escena = viaje?.scene || viaje?.superficie?.scene;
  if (!renderer?.compile || !escena?.traverse || typeof viaje.update !== 'function') return false;
  const gl = renderer.getContext(), dibujar = renderer.render; viaje.pausar?.();
  try {
    // un fotograma fantasma: pasa por todos los pases y, donde se iba a dibujar, solo se pide el sombreador que haría falta
    let vacia = null;
    renderer.render = (s, c) => renderer.compile(s, c, s.isScene ? null : (vacia ||= new escena.constructor()));
    try { viaje.update(0); } finally { renderer.render = dibujar; }
    gl.flush();
    for (const t = performance.now(); performance.now() - t < tope;) {
      const l = renderer.info.programs || []; let i = l.length - 1; while (i >= 0 && (!l[i].isReady || l[i].isReady())) i--;
      if (i < 0) break; await espera(8);
    }
    const lejos = []; escena.traverse(o => { if (o.frustumCulled) { lejos.push(o); o.frustumCulled = false; } });
    try { viaje.update(0); } finally { for (const o of lejos) o.frustumCulled = true; }
    await acabe(gl); viaje.update(0); await acabe(gl);
    return true;
  } catch (e) { console.warn('ensayo', e); return false; } finally { viaje.reanudar?.(); }
}
