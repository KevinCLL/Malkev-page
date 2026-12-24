// Consola del ordenador: la E que sienta no se escribe, las órdenes llegan y Esc levanta sin abrir la pausa.
module.exports = async ({ page, foto, pasos, espera }) => {
  let mal = 0; const di = (bien, que, extra = '') => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', que, extra); };
  const ev = (f, a) => page.evaluate(f, a);
  await ev(() => window.Malkevnia.irASala('ordenador')); await espera(700); await pasos(4);
  await ev(() => { const M = window.Malkevnia, r = M.rooms.ordenador; M.teleport(r.cx, r.cz + 1.4, 0); }); await pasos(3); await foto('ordenador');
  console.log('     delante:', await ev(() => document.getElementById('prompt')?.textContent));
  await page.keyboard.press('KeyE'); await espera(200); await pasos(3);
  const a = await ev(() => ({ foco: document.activeElement?.id, texto: document.getElementById('termIn').value, modal: window.Malkevnia.modal }));
  di(a.foco === 'termIn' && a.texto === '' && a.modal, 'E sienta a la consola sin escribir la «e»', JSON.stringify(a));
  await ev(() => { window.__ordenes = []; window.Malkevnia.bus.on('command', d => window.__ordenes.push(d?.name)); });
  await page.keyboard.type('ayuda'); await page.keyboard.press('Enter'); await espera(200); await pasos(8); await foto('ordenador-ayuda');
  di((await ev(() => window.__ordenes))[0] === 'ayuda', 'la orden llega limpia', JSON.stringify(await ev(() => window.__ordenes)));
  await page.keyboard.press('Escape'); await espera(500); await pasos(2);
  const b = await ev(() => ({ foco: document.activeElement?.id, pausa: !document.getElementById('pause').hidden, modal: window.Malkevnia.modal }));
  di(b.foco !== 'termIn' && !b.pausa, 'Esc levanta de la consola y no abre la pausa', JSON.stringify(b));
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};
