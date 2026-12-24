// Comprobaciones de la capa unificada que no se ven en una captura: pausa, Esc, luces, sueño, rendimiento
// compartido con los modos y, con --movil, los dos botones táctiles. Imprime «ok» o «FALLO» por línea.
module.exports = async ({ page, foto, pasos, espera, movil }) => {
  let mal = 0;
  const di = (bien, que, extra = '') => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', que, extra); };
  const ev = f => page.evaluate(f);
  const M = 'window.Malkevnia';
  await pasos(3);

  // pausa desde código y vuelta
  await ev(() => window.Malkevnia.pausa.abrir()); await espera(260);
  di(await ev(() => !document.getElementById('pause').hidden && window.Malkevnia.modal), 'pausa.abrir() enseña el menú y M.modal es true');
  await foto(movil ? 'pausa-movil' : 'pausa');
  await ev(() => document.getElementById('resume').click()); await espera(700); await pasos(2);
  di(await ev(() => document.getElementById('pause').hidden && !window.Malkevnia.modal), 'Seguir cierra la pausa', JSON.stringify(await ev(() => ({ modal: window.Malkevnia.modal, captura: !!document.pointerLockElement }))));
  // tras reanudar, la nave vuelve a responder a las teclas
  const anda = async () => {
    const a = await ev(() => { const p = window.Malkevnia.player; return [p.x ?? p.pos?.x, p.z ?? p.pos?.z]; });
    await page.keyboard.down('KeyW'); for (let i = 0; i < 8; i++) { await pasos(1); await espera(40); } await page.keyboard.up('KeyW');
    const b = await ev(() => { const p = window.Malkevnia.player; return [p.x ?? p.pos?.x, p.z ?? p.pos?.z]; });
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  };
  if (!movil) { const d = await anda(); di(d > .05, 'al reanudar se puede andar', d.toFixed(2) + ' m'); }

  if (!movil) {
    // Esc sin puntero capturado abre la pausa; con un panel abierto, solo cierra el panel
    await ev(() => document.exitPointerLock?.()); await espera(300);
    if (await ev(() => !document.getElementById('pause').hidden)) { await ev(() => document.getElementById('resume').click()); await espera(600); await ev(() => document.exitPointerLock?.()); await espera(300); }
    console.log('     captura del puntero:', await ev(() => !!document.pointerLockElement), 'pausa visible:', await ev(() => !document.getElementById('pause').hidden));
    if (await ev(() => document.getElementById('pause').hidden)) {
      await espera(700); await page.keyboard.press('Escape'); await espera(200);
      di(await ev(() => !document.getElementById('pause').hidden), 'Esc sin puntero capturado abre la pausa');
    }
    await ev(() => { document.getElementById('resume').click(); }); await espera(600); await ev(() => document.exitPointerLock?.()); await espera(500);
    await ev(() => { if (!document.getElementById('pause').hidden) document.getElementById('resume').click(); }); await espera(300);
    await ev(() => window.Malkevnia.showPanel('Prueba', 'Panel de prueba', 'Texto')); await espera(500);
    await page.keyboard.press('Escape'); await espera(200);
    di(await ev(() => document.getElementById('panel').hidden && document.getElementById('pause').hidden), 'Esc con un panel abierto solo cierra el panel', JSON.stringify(await ev(() => ({ panel: document.getElementById('panel').hidden, pausa: document.getElementById('pause').hidden }))));
    await ev(() => { document.exitPointerLock?.(); }); await espera(300);
    await ev(() => { if (!document.getElementById('pause').hidden) document.getElementById('resume').click(); }); await espera(300);
  } else {
    // botones táctiles
    await page.tap('#mk-barra [data-k="menu"]'); await espera(300);
    di(await ev(() => !document.getElementById('pause').hidden), 'el botón de ajustes abre la pausa');
    await page.tap('#resume'); await espera(500); await pasos(2);
    di(await ev(() => document.getElementById('pause').hidden), 'Seguir la cierra en el móvil');
    await page.tap('#mk-barra [data-k="plano"]'); await espera(500); await pasos(3); await espera(300);
    di(await ev(() => !!window.Malkevnia.modal), 'el botón del plano lo abre a pantalla completa');
    await foto('plano-movil');
    const boton = await page.$('.mk-salas button[data-sala="biblioteca"]');
    di(!!boton && await boton.isVisible(), 'debajo del plano hay una lista de salas');
    if (boton) { await boton.scrollIntoViewIfNeeded(); await boton.tap(); for (let i = 0; i < 30 && await ev(() => window.Malkevnia.player && document.getElementById('roomName').textContent !== 'Biblioteca'); i++) { await pasos(2); await espera(120); } }
    di(await ev(() => document.getElementById('roomName').textContent) === 'Biblioteca', 'tocar «Biblioteca» lleva a la biblioteca', await ev(() => document.getElementById('roomName').textContent));
    await espera(1200); await pasos(3); await foto('biblioteca-movil');
    if (!await ev(() => window.Malkevnia.modules?.mapa?.isExpanded?.() ?? window.__mapa.isExpanded())) { await page.tap('#mk-barra [data-k="plano"]'); await espera(400); await pasos(2); }
    const cerrado = await ev(() => { const n = window.Malkevnia; const b = [...document.querySelectorAll('.mn-overlay button')].find(b => b.offsetParent && /cerrar|volver|✕|×/i.test(b.textContent + (b.getAttribute('aria-label') || ''))); b?.click(); return b ? (b.getAttribute('aria-label') || b.textContent) : null; });
    await espera(400); await pasos(2);
    di(await ev(() => !window.Malkevnia.modal), 'y se cierra con su botón', cerrado);
  }

  // luces compartidas: dos peticiones a la vez y vuelta exacta al punto de partida
  const l = await ev(() => {
    const M = window.Malkevnia, ent = M.luces.filter(e => e.sala === 'camarote' && e.tipo === 'techo');
    const foto = () => ent.map(e => +(e.luz?.intensity ?? 0).toFixed(5)), a = foto();
    const r1 = M.atenuar('camarote', .35), b = foto(), r2 = M.atenuar('camarote', .5), c = foto(); r1(); const d = foto(); r1(); r2(); const e = foto();
    return { n: ent.length, a, b, c, d, e, f: ent.map(x => x.factor) };
  });
  const cerca = (x, y) => x.every((v, i) => Math.abs(v - y[i]) < 1e-3);
  di(l.n > 0 && cerca(l.b, l.a.map(v => v * .35)) && cerca(l.c, l.a.map(v => v * .175)) && cerca(l.d, l.a.map(v => v * .5)) && cerca(l.e, l.a), 'M.atenuar acumula y restaura', JSON.stringify(l));

  // sueño: no rompe nada y se deshace
  di(await ev(async () => { const M = window.Malkevnia; try { M.bus.emit('sleep', { phase: 'start', dream: null }); M.bus.emit('sleep', { phase: 'dream', dream: 'x' }); M.bus.emit('sleep', { phase: 'wake', dream: null }); return true; } catch (e) { return String(e); } }) === true, 'evento sleep');

  // un modo con renderer y composer propios se queda con el gestor de rendimiento y lo devuelve al salir
  const r = await ev(async () => {
    const M = window.Malkevnia, RP = await import(new URL('modulos/rendimiento/rendimiento.js', document.baseURI).href), T = M.THREE;
    const { EffectComposer } = await import('three/addons/postprocessing/EffectComposer.js'); const { RenderPass } = await import('three/addons/postprocessing/RenderPass.js');
    const estado = () => { const a = RP.ajustes(); return { preset: a?.preset ?? a?.nombre ?? null, prNave: +M.renderer.getPixelRatio().toFixed(2) }; };
    const antes = estado(); let dentro = null, salir = null, rend = null;
    const fin = M.modos.entrar('prueba', { crear({ canvas, salir: s }) { salir = s; rend = new T.WebGLRenderer({ canvas }); rend.setSize(innerWidth, innerHeight, false); const scene = new T.Scene(), camera = new T.PerspectiveCamera(); const composer = new EffectComposer(rend); composer.addPass(new RenderPass(scene, camera)); return { renderer: rend, scene, camera, composer, dispose() { composer.dispose(); rend.dispose(); rend.forceContextLoss(); } }; } });
    for (let i = 0; i < 60 && !M.modos.instancia; i++) { await window.__pasos(1); await new Promise(r => setTimeout(r, 60)); }
    await new Promise(r => setTimeout(r, 700));
    dentro = { ...estado(), prModo: +rend.getPixelRatio().toFixed(2), modo: M.modos.actual };
    salir(); for (let i = 0; i < 60 && M.modos.actual !== 'nave'; i++) { await window.__pasos(1); await new Promise(r => setTimeout(r, 60)); }
    await fin; return { antes, dentro, despues: estado(), modo: M.modos.actual, sombras: M.renderer.shadowMap.enabled, wrap: !!document.querySelector('.mk-modo') };
  });
  di(r.modo === 'nave' && !r.wrap && r.antes.prNave === r.despues.prNave, 'modo con composer propio: entra, usa el gestor y vuelve', JSON.stringify(r));
  await pasos(3); await foto(movil ? 'final-movil' : 'final');
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};
