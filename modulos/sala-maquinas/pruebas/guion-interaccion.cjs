// Teclado y ratón dentro de la nave: válvula, volver a coger el ratón, pausa, calibración, Esc, parada y eventos.
module.exports = async ({ page, foto, pasos, espera, seg }) => {
  const PI = Math.PI, mal = [];
  const cierto = (n, v, d = '') => { console.log(seg(), v ? 'bien ' : 'MAL  ', n, d); if (!v) mal.push(n); };
  const J = f => page.evaluate(f);
  const est = () => J(() => { const M = window.Malkevnia, r = M.reactor; return { modo: r.modo, modal: M.modal, bloqueo: !!document.pointerLockElement, pausa: !document.getElementById('pause')?.hidden, x: +M.player.x.toFixed(3), z: +M.player.z.toFixed(3), v: +r.state.valvulas.refrigerante.toFixed(3), t: r.state.t }; });
  const ir = async (x, z, yaw, pitch = 0, n = 5) => { await page.evaluate(([x, z, yaw, pitch]) => { const M = window.Malkevnia; M.teleport(x, z, yaw); M.player.pitch = pitch; }, [x, z, yaw, pitch]); await pasos(n); };
  const prompt = () => J(() => { const p = document.getElementById('prompt'); return p && !p.hidden ? p.textContent.trim() : '—'; });
  // 1. válvula
  await ir(8.05, 9.45, PI - 0.68, -0.2); let e0 = await est();
  cierto('ratón capturado al embarcar', e0.bloqueo, JSON.stringify(e0)); cierto('aviso de la válvula', /refrigerante/i.test(await prompt()), await prompt());
  await page.keyboard.press('e'); await pasos(6); let e = await est();
  cierto('E abre la válvula sin soltar el ratón', e.modo === 'valvula' && e.modal && e.bloqueo, JSON.stringify(e));
  cierto('el aviso de la nave se esconde', (await prompt()) === '—', await prompt());
  await espera(300); await page.keyboard.down('d'); await pasos(14); await page.keyboard.up('d'); let e1 = await est();
  cierto('D la abre', e1.v > e0.v + .01, `${e0.v} → ${e1.v}`); cierto('el capitán no se mueve', e1.x === e0.x && e1.z === e0.z);
  await page.mouse.move(640, 360); await page.mouse.wheel(0, 300); await pasos(3); let e2 = await est(); cierto('la rueda la cierra', e2.v < e1.v, `${e1.v} → ${e2.v}`);
  await page.keyboard.press('e'); await pasos(4); e = await est(); cierto('E la suelta y sigue el ratón', !e.modo && !e.modal && e.bloqueo, JSON.stringify(e));
  await page.keyboard.down('w'); await pasos(8); await page.keyboard.up('w'); let e3 = await est(); cierto('vuelve a caminar', e3.x !== e0.x || e3.z !== e0.z);
  // 2. Esc dentro de la válvula: Chrome solo avisa con pointerlockchange
  await ir(8.05, 9.45, PI - 0.68, -0.2); await espera(300); await page.keyboard.press('e'); await pasos(6); cierto('válvula otra vez', (await est()).modo === 'valvula');
  await J(() => document.exitPointerLock()); await espera(150); await pasos(4); e = await est(); cierto('perder el ratón suelta la válvula', !e.modo, JSON.stringify(e));
  await espera(1500); await pasos(4); console.log('   después:', JSON.stringify(await est()));
  // 3. pausa: la simulación se congela
  await J(() => document.exitPointerLock()); await espera(300); await pasos(3); e = await est(); console.log('   sin ratón:', JSON.stringify(e));
  if (!e.pausa) { await J(() => window.Malkevnia.pausa?.abrir?.()); await espera(200); await pasos(2); }
  const p0 = await est(); await pasos(8); const p1 = await est(); cierto('en pausa no avanza', p0.pausa && p1.t === p0.t, `${p0.pausa} ${p0.t} → ${p1.t}`);
  await J(() => { const b = [...document.querySelectorAll('#pause button')].find(b => /continuar|seguir|volver/i.test(b.textContent)); b?.click(); }); await espera(400); await pasos(6); const p2 = await est(); cierto('al seguir avanza', p2.t > p1.t, `${p1.t} → ${p2.t} pausa ${p2.pausa}`);
  // 4. calibración
  await J(() => window.Malkevnia.reactor.forzarAveria('contencion')); await pasos(12);
  await ir(8.15, 14.65, 0.68, -0.12); cierto('aviso de contención', /anillo|contenci|calibr/i.test(await prompt()), await prompt());
  await page.keyboard.press('e'); await pasos(4); cierto('abre la calibración', (await est()).modo === 'calibracion'); await espera(400);
  // fija los tres anillos con E, mirando la fase como lo haría un jugador
  await J(async () => { const r = window.Malkevnia.reactor, V = r.sim.VENTANA_ANILLO; for (let k = 0; k < 900; k++) { const i = r.state.anillos.findIndex(a => a.desalineacion > 0); if (i < 0) break; const f = r.state.anillos[i].fase, d = Math.abs(Math.atan2(Math.sin(f), Math.cos(f))); if (d < V * .3) { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true, cancelable: true })); } r.update(1 / 60, window.Malkevnia.player); } });
  e = await J(() => window.Malkevnia.reactor.state.anillos.map(a => a.desalineacion)); cierto('los tres anillos fijados', e.every(v => v === 0), JSON.stringify(e));
  await espera(1100); await pasos(3); cierto('la calibración se cierra sola', !(await est()).modo);
  // 5. parada de emergencia y eventos
  await J(() => { const r = window.Malkevnia.reactor; r.sim.accion?.('scram'); for (let i = 0; i < 60; i++) r.update(1 / 30, window.Malkevnia.player); }); await pasos(3);
  console.log('   en parada:', await J(() => window.Malkevnia.reactor.state.enParada + ' nivel ' + window.Malkevnia.reactor.state.nivel));
  console.log('eventos reactor:', JSON.stringify(await J(() => window.__ev.filter(e => e[0] === 'reactor').map(e => JSON.parse(e[1]).evento)))); console.log('use:', JSON.stringify(await J(() => window.__ev.filter(e => e[0] === 'use'))));
  // 6. atenuar respeta el multiplicador
  await J(() => { window.__r = window.Malkevnia.atenuar('maquinas', .3, { tipo: 'nucleo' }); }); await pasos(3); const l1 = await J(() => window.Malkevnia.reactor.luz.intensity); await J(() => window.__r?.()); await pasos(3); const l2 = await J(() => window.Malkevnia.reactor.luz.intensity); cierto('M.atenuar baja el núcleo', l1 < l2 * .5, `${l1.toFixed(2)} / ${l2.toFixed(2)}`);
  console.log(mal.length ? 'FALLOS: ' + mal.join(' · ') : 'TODO BIEN');
};
