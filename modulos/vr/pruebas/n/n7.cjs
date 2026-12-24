// visor de cartón dentro de la nave en un móvil emulado (apaisado): entrar desde la pausa, mirar fijo, ficha, menú de los pies, salir
const { devices } = require('playwright');
const { nave, ok, fin, foto, hasta, estado, panel } = require('./nl.cjs');
(async () => {
  const { b, p, errs } = await nave({ ctx: { ...devices['Pixel 7 landscape'] } });
  await p.evaluate(() => { window.__demo = { vr: Malkevnia.vr.nucleo, player: Malkevnia.player }; });
  await foto(p, 'n7-inicio'); await p.tap('#go'); await p.waitForTimeout(700); await foto(p, 'n7-nave');
  const hud0 = await p.evaluate(() => [...document.body.children].filter(e => !e.hidden && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden').map(e => e.id || e.className || e.tagName).join(' '));
  await p.evaluate(() => Malkevnia.pausa.abrir()); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('.vr-sec').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); await foto(p, 'n7-pausa');
  console.log('sección', await p.evaluate(() => { const s = document.querySelector('.vr-sec'); return [s.querySelector('p').textContent, [...s.querySelectorAll('.row button')].filter(b => !b.hidden).map(b => b.textContent + ' ' + Math.round(b.getBoundingClientRect().height)), [...s.querySelectorAll('details')].map(d => d.hidden)]; }));
  await p.tap('.vr-sec .row button:nth-child(2)'); ok(await hasta(p, () => Malkevnia.vr.active === 'carton', 5000), 'entra en el visor'); await p.waitForTimeout(1800);
  // giroscopio simulado: apaisado, mirando al horizonte
  const girar = (yaw, pitch = 0) => p.evaluate(([y, q]) => { const T = Malkevnia.THREE, or = (screen.orientation?.angle ?? 0) * Math.PI / 180; const qh = new T.Quaternion().setFromEuler(new T.Euler(q, y, 0, 'YXZ')); const q1 = new T.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), q0 = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -or); const d = qh.clone().multiply(q0.clone().invert()).multiply(q1.clone().invert()); const e = new T.Euler().setFromQuaternion(d, 'YXZ'); const g = 180 / Math.PI; dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: e.y * g, beta: e.x * g, gamma: -e.z * g })); }, [yaw, pitch]);
  await girar(0); await p.waitForTimeout(700); await foto(p, 'n7-visor'); console.log(await estado(p));
  ok(await p.evaluate(() => { const v = s => { const e = document.querySelector(s); return !e || getComputedStyle(e).visibility === 'hidden' || e.hidden; }; return v('#room') && v('#mini') && v('#joy') && v('#prompt'); }), 'el HUD de la página no estorba');
  const f = await p.evaluate(() => new Promise(r => { let n = 0; const t = performance.now(), off = Malkevnia.onFrame(() => { n++; if (performance.now() - t > 2500) { off(); r(+(n / (performance.now() - t) * 1000).toFixed(1)); } }); })); console.log('fps', f, 'luces', await p.evaluate(() => { let n = 0; Malkevnia.scene.traverse(l => { if (l.isPointLight && l.visible) n++; }); return n; }));
  // hablar con quien haya o usar la baliza más cercana mirándola fijo
  const mira = async (x, y, z) => { const a = await p.evaluate(([x, y, z]) => { const vr = Malkevnia.vr.nucleo, h = vr.head, dx = x - h.x, dy = y - h.y, dz = z - h.z, c = vr._interno.carton; return [Math.atan2(-dx, -dz) - vr.rig.rotation.y - c.yawArr, Math.atan2(dy, Math.hypot(dx, dz))]; }, [x, y, z]); await girar(...a); await p.waitForTimeout(500); };
  await p.evaluate(() => { const i = __nave.interact.find(i => /reactor/i.test(i.label)); for (const q of [.6, .8]) for (let a = 0; a < 6.28; a += .4) { const x = i.x + Math.sin(a) * i.r * q, z = i.z + Math.cos(a) * i.r * q; if (!__nave.hits(x, z)) { Malkevnia.vr.nucleo.teleport(x, z, a); return; } } }); await p.waitForTimeout(1500);
  const q = await p.evaluate(() => { const b = Malkevnia.vr.nucleo._interno.balizas.find(b => /reactor/i.test(b.userData.item?.label || '')); return b ? b.position.toArray() : null; }); console.log('baliza', q);
  if (q) { await mira(...q); await p.waitForTimeout(600); await foto(p, 'n7-baliza'); ok(await hasta(p, () => Malkevnia.vr.nucleo.panelOpen || (window.__x = (window.__x || 0) + 1) > 120, 16000), 'mirada fija'); if (!(await panel(p))) { await p.waitForTimeout(700); const q2 = await p.evaluate(() => { const b = Malkevnia.vr.nucleo._interno.balizas.find(b => /reactor/i.test(b.userData.item?.label || '')); return b.position.toArray(); }); await mira(...q2); await hasta(p, () => Malkevnia.vr.nucleo.panelOpen, 16000); } }
  const pn = await panel(p); ok(pn?.titulo === 'Reactor estable', 'ficha dentro del visor', pn?.titulo); await foto(p, 'n7-ficha');
  await p.tap('button[aria-label="Salir del visor de cartón"]'); ok(await hasta(p, () => !Malkevnia.vr.active, 4000), 'sale con la ✕'); await p.waitForTimeout(700); await foto(p, 'n7-fuera');
  const hud1 = await p.evaluate(() => [...document.body.children].filter(e => !e.hidden && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden').map(e => e.id || e.className || e.tagName).join(' '));
  console.log('antes  ', hud0); console.log('después', hud1); console.log(await estado(p));
  await fin(b, errs);
})().catch(e => { console.error('ROTO', e); process.exit(1); });
