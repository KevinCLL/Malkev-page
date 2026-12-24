// Comprueba la sala dentro de la nave unificada (copia local): montaje, aspecto, coste, E, modos, pausa y otros modos.
module.exports = async ({ page, foto, pasos, espera, info, seg }) => {
  const estado = () => page.evaluate(() => { const M = window.Malkevnia, r = M.reactor; return r && { version: r.VERSION, visible: r.group.children.map(c => c.name + ':' + c.visible), modo: r.modo, apuntado: r.apuntado, nivel: r.state.nivel, presente: r.getState().presente, luz: r.luz && [+(r.luz.intensity).toFixed(2), r.luz.layers.mask], puntos: M.puntos, luces: (M.luces || []).filter(l => l.sala === 'maquinas').map(l => l.tipo + ':' + l.luz.type + ':' + l.luz.intensity.toFixed(1) + ':' + (l.luz === r.luz)) }; });
  const ir = async (x, z, yaw, pitch = 0, n = 6) => { await page.evaluate(([x, z, yaw, pitch]) => { const M = window.Malkevnia; M.teleport(x, z, yaw); M.player.pitch = pitch; }, [x, z, yaw, pitch]); await pasos(n); await espera(120); };
  const prompt = () => page.evaluate(() => { const p = document.getElementById('prompt'); return p && !p.hidden ? p.textContent.trim() : '—'; });
  const PI = Math.PI;
  await ir(9.3, 12, PI / 2); console.log(seg(), 'estado', JSON.stringify(await estado()));
  console.log('coste entrada', JSON.stringify(await info())); await foto('nave-entrada');
  await ir(8.05, 9.45, PI - 0.68, -0.2); console.log('refrigerante:', await prompt(), JSON.stringify(await info())); await foto('nave-refrigerante');
  await page.keyboard.press('e'); await pasos(12); console.log('tras E:', JSON.stringify(await page.evaluate(() => ({ modo: window.Malkevnia.reactor.modo, modal: window.Malkevnia.modal, bloqueo: !!document.pointerLockElement })))); await foto('nave-valvula');
  await page.keyboard.down('d'); await pasos(30); await page.keyboard.up('d'); console.log('girada:', await page.evaluate(() => window.Malkevnia.reactor.state.valvulas.refrigerante.toFixed(2)));
  const antes = await page.evaluate(() => [window.Malkevnia.player.x, window.Malkevnia.player.z]);
  await page.keyboard.press('e'); await pasos(6); console.log('soltada:', JSON.stringify(await page.evaluate(() => ({ modo: window.Malkevnia.reactor.modo, modal: window.Malkevnia.modal }))), 'movido:', JSON.stringify([antes, await page.evaluate(() => [window.Malkevnia.player.x, window.Malkevnia.player.z])]));
  await ir(3.45, 12, PI / 2, -0.12); console.log('consola:', await prompt(), JSON.stringify(await info())); await foto('nave-consola');
  await ir(8.6, 9.2, 0.45, -0.06); await foto('nave-babor'); console.log('coste babor', JSON.stringify(await info()));
  await ir(6.5, 21.4, 0.3, -0.02); await foto('nave-popa'); console.log('coste popa', JSON.stringify(await info()));
  // desde el pasillo: por la puerta y lejos
  await ir(14, 12, PI / 2); await foto('nave-pasillo'); console.log('coste pasillo', JSON.stringify(await info()), JSON.stringify((await estado()).visible));
  await ir(48, 12, -PI / 2); console.log('coste puente', JSON.stringify(await info()), JSON.stringify((await estado()).visible));
  // pausa y otros modos
  await ir(9.3, 12, PI / 2);
  const t0 = await page.evaluate(() => { window.dispatchEvent(new CustomEvent('malkevnia:pause', { detail: { paused: true } })); return window.Malkevnia.reactor.state.t; }); await pasos(10);
  console.log('en pausa avanza:', await page.evaluate(t => window.Malkevnia.reactor.state.t - t, t0)); await page.evaluate(() => window.dispatchEvent(new CustomEvent('malkevnia:pause', { detail: { paused: false } })));
  await page.evaluate(() => window.Malkevnia.reactor.forzarAveria('contencion')); await pasos(20);
  await ir(8.15, 14.65, 0.68, -0.12); console.log('contención:', await prompt()); await page.keyboard.press('e'); await pasos(10); await foto('nave-calibrar'); console.log('modo', await page.evaluate(() => window.Malkevnia.reactor.modo));
  await page.keyboard.press('Escape'); await pasos(6); console.log('tras Esc:', JSON.stringify(await page.evaluate(() => ({ modo: window.Malkevnia.reactor.modo, modal: window.Malkevnia.modal, pausa: document.querySelector('.mk-pausa,#pausa')?.hidden }))));
  console.log('eventos reactor:', JSON.stringify(await page.evaluate(() => window.__ev.filter(e => e[0] === 'reactor').slice(-8))));
};
