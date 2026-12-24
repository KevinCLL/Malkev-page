// Preparación de la nave mientras se lee la pantalla de inicio: compila los shaders de todas las salas y sube sus
// texturas a la tarjeta gráfica. Sin esto, la primera vez que se entra en cada sala (o que se abre una puerta) la
// imagen da un tirón, porque Three lo hace todo en el fotograma en que la pieza aparece.
//
// Nunca bloquea: EMBARCAR funciona en cualquier momento y, si el visitante sale antes, lo que quede se reparte en
// trocitos de pocos milisegundos por fotograma.

const PRESUPUESTO = { inicio: 14, jugando: 3 };   // ms por turno: con la pantalla de inicio delante y ya a bordo

const texturasDe = escena => {
  const l = new Set();
  const mete = t => { if (t?.isTexture && !t.isRenderTargetTexture && !t.isVideoTexture) l.add(t); };
  escena.traverse(o => {
    for (const m of [].concat(o.material || [])) {
      for (const k in m) mete(m[k]);
      if (m.uniforms) for (const u of Object.values(m.uniforms)) { if (Array.isArray(u?.value)) u.value.forEach(mete); else mete(u?.value); }
    }
  });
  return [...l];
};
const lista = t => { const i = t.image; if (!i || t.version === 0) return false; if (i.complete === false) return false; return Array.isArray(i) ? i.every(x => x && x.complete !== false) : (i.width ?? i.videoWidth ?? 1) > 0; };

export async function preparar({ M, RP, jugando = () => false, alAvanzar = () => {} }) {
  const { renderer, scene, camera } = M;
  const t0 = performance.now(), res = { programas: 0, texturas: 0, ms: 0 };
  const respiro = () => new Promise(r => setTimeout(r, jugando() ? 60 : 0));

  // 1. shaders. El programa depende de a dónde se pinte: con postproceso, a un búfer lineal; sin él, a la pantalla
  const conPost = () => !!M.composer && RP?.ajustes?.()?.postproceso !== false;
  // Para elegir la variante basta un búfer de 4 × 4 del mismo tipo: pedir el del postproceso reservaría su memoria
  const bufer = new M.THREE.WebGLRenderTarget(4, 4, { type: M.THREE.HalfFloatType });
  const compilar = async (post, limite = 12000) => {
    const destino = renderer.getRenderTarget(); let espera;
    // sin KHR_parallel_shader_compile (Firefox) no hay forma de preguntar si ya está: se compila y se deja un margen
    const paralelo = renderer.compileAsync && renderer.extensions?.has?.('KHR_parallel_shader_compile');
    try { renderer.setRenderTarget(post ? bufer : null); espera = paralelo ? renderer.compileAsync(scene, camera) : (renderer.compile(scene, camera), new Promise(r => setTimeout(r, 900))); }
    catch (e) { console.warn('preparar: shaders', e); } finally { renderer.setRenderTarget(destino); }
    if (limite) await Promise.race([Promise.resolve(espera).catch(() => {}), new Promise(r => setTimeout(r, limite))]);
  };
  const antes = renderer.info.programs?.length || 0;
  await compilar(conPost());
  alAvanzar(.6);

  // 2. texturas: primero se decodifican fuera del hilo principal y luego se suben, unas pocas por turno
  const todas = texturasDe(scene).filter(lista);
  await Promise.race([Promise.allSettled(todas.map(t => (t.image instanceof HTMLImageElement && t.image.decode ? t.image.decode() : null))), new Promise(r => setTimeout(r, 6000))]);
  let i = 0;
  while (i < todas.length) {
    const t1 = performance.now(), tope = jugando() ? PRESUPUESTO.jugando : PRESUPUESTO.inicio;
    do { try { renderer.initTexture(todas[i]); res.texturas++; } catch { /* textura rara: ya la subirá Three */ } i++; } while (i < todas.length && performance.now() - t1 < tope);
    alAvanzar(.6 + .4 * i / todas.length);
    await respiro();
  }
  res.lista = Math.round(performance.now() - t0);
  alAvanzar(1);

  // 3. la otra variante de los shaders: si la calidad automática enciende o apaga el postproceso a media visita, el
  //    cambio no recompila nada. Solo con la pantalla de inicio delante, que es cuando sobra tiempo.
  if (M.composer && !jugando()) { const p = conPost(); await compilar(!p); await compilar(p, 0); }
  bufer.dispose();
  res.programas = (renderer.info.programs?.length || 0) - antes;
  res.ms = Math.round(performance.now() - t0);
  return res;
}
