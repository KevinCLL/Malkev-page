// entrar desde la pantalla de inicio y desde la pausa con un casco «detectado»; salir quitándoselo
const { nave, ok, fin, foto, hasta } = require('./nl.cjs');
(async () => {
  const { b, p, errs } = await nave({ casco: true, ancho: 900, alto: 560 });
  const est = () => p.evaluate(() => ({ vr: Malkevnia.vr.active, modo: Malkevnia.modo?.mode, start: document.getElementById('start').hidden, pausa: document.getElementById('pause').hidden, clase: document.documentElement.className, lock: Object.prototype.hasOwnProperty.call(Malkevnia.renderer.domElement, 'requestPointerLock') }));
  ok(await p.isVisible('#vrGo'), 'botón ENTRAR EN VR en la pantalla de inicio'); await foto(p, 'n1-inicio');
  await p.click('#vrGo');
  ok(await hasta(p, () => Malkevnia.vr.active === 'xr', 15000), 'entra desde el inicio');
  await p.waitForTimeout(1500); let e = await est();
  ok(e.start && e.modo === 'xr' && /vr-casco/.test(e.clase), 'pantalla de inicio fuera y modo xr', e);
  await p.evaluate(() => { window.__ev = []; for (const n of ['vr', 'mode', 'pause']) addEventListener('malkevnia:' + n, x => __ev.push([n, x.detail])); return __dev.activeSession.end(); });
  ok(await hasta(p, () => !Malkevnia.vr.active, 5000), 'sale al terminar la sesión');
  ok(await hasta(p, () => !document.getElementById('pause').hidden, 3000), 'se abre la pausa al quitarse el casco');
  await p.waitForTimeout(500); e = await est(); ok(e.modo === 'nave' && !/vr-/.test(e.clase) && !e.lock, 'todo restaurado', e);
  console.log('eventos', JSON.stringify(await p.evaluate(() => __ev)));
  await p.evaluate(() => document.querySelector('.vr-sec').scrollIntoView({ block: 'center' })); await p.waitForTimeout(400); await foto(p, 'n1-pausa');
  console.log('sección:', await p.evaluate(() => { const s = document.querySelector('.vr-sec'); return { texto: s.querySelector('p').textContent, botones: [...s.querySelectorAll('.row button')].filter(b => !b.hidden).map(b => b.textContent), det: [...s.querySelectorAll('details')].map(d => [d.hidden, d.querySelector('summary').textContent]) }; }));
  await p.evaluate(() => { document.querySelector('.vr-sec details').open = true; }); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('.vr-sec details').scrollIntoView({ block: 'center' })); await foto(p, 'n1-ajustes');
  await p.evaluate(() => { document.querySelector('.vr-sec [data-k="giro"][data-v="45"]').click(); });
  ok(await p.evaluate(() => Malkevnia.vr.nucleo.settings.giro === '45' && document.querySelector('.vr-sec [data-k="giro"][data-v="45"]').getAttribute('aria-pressed') === 'true'), 'los ajustes de la pausa llegan al módulo');
  await p.evaluate(() => document.querySelector('.vr-sec .row button').click());
  ok(await hasta(p, () => Malkevnia.vr.active === 'xr' && document.getElementById('pause').hidden, 15000), 'entra desde la pausa');
  await p.waitForTimeout(1200); e = await est(); ok(e.modo === 'xr' && e.pausa, 'pausa cerrada', e);
  await p.evaluate(() => Malkevnia.vr.salir()); ok(await hasta(p, () => !Malkevnia.vr.active, 5000), 'M.vr.salir()');
  await p.waitForTimeout(800); await p.evaluate(() => document.getElementById('resume').click()); await p.waitForTimeout(700);
  ok(await p.evaluate(() => { const a = Malkevnia.player.x; return document.getElementById('pause').hidden && !Malkevnia.modal; }), 'se puede seguir jugando en la pantalla'); await foto(p, 'n1-fuera');
  await fin(b, errs);
})().catch(e => { console.error('ROTO', e); process.exit(1); });
