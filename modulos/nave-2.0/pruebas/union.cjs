// union.cjs · Un robot embarca, entra por el panel, juega el prólogo, sintoniza la primera, sale a medias, vuelve y sigue.
//   node fuente/humo/visita.cjs URL --preset bajo --antes pruebas/antes.js --guion pruebas/union.cjs --out fotos/union
//   PRE=prefijo de las fotos · FOTOS=1 saca todas · DIRECTO=1 se ha abierto con --hash historia · HASTA=cuarto|radio|sitio|vuelta|todo
const fs = require('fs'), path = require('path');
const HIST = ['../../historia/pruebas', '../comun/pruebas'].map(d => path.join(__dirname, d)).find(d => fs.existsSync(d + '/robot.js')), ROBOT = fs.readFileSync(HIST + '/robot.js', 'utf8');
module.exports = async ({ page, foto, pasos, espera, seg, movil }) => {
  const PRE = process.env.PRE || '', HASTA = process.env.HASTA || 'todo', FOTOS = process.env.FOTOS !== '0', fallos = [];
  const di = (...a) => console.log(seg(), ...a), saca = async n => { if (FOTOS) await foto(PRE + n); };
  const bien = (si, que, mas = '') => { console.log(si ? '   ✓' : '   ✗ FALLA', que, mas); if (!si) fallos.push(que); };
  const pide = () => page.evaluate(() => performance.getEntriesByType('resource').map(r => r.name).filter(n => /modulos\/(historia|pecios|ciudades)\//.test(n)).map(n => n.replace(/.*modulos\//, '')));
  const letrero = () => page.evaluate(() => { const p = document.getElementById('prompt'); return p.hidden ? null : p.textContent.trim(); });
  const estado = () => page.evaluate(() => { const M = window.Malkevnia, v = e => { const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.01; }; return { modo: M.modos.actual, x: +M.player.x.toFixed(2), z: +M.player.z.toFixed(2), yaw: +M.player.yaw.toFixed(2), lienzos: document.querySelectorAll('canvas').length, wraps: document.querySelectorAll('.mk-modo').length, cm: document.querySelectorAll('.cm-root').length, cmVisible: [...document.querySelectorAll('.cm-root')].map(v), sonido: document.getElementById('sound')?.textContent, room: window.AudioNave?.getState?.().room, ang: +M.extensiones.historia.panel.angulo.toFixed(3), candado: !!document.pointerLockElement, fundido: document.getElementById('fade') ? getComputedStyle(document.getElementById('fade')).opacity : null, carga: document.querySelectorAll('.mkc').length, hash: location.hash }; });
  /** Avanza hasta que se cumpla `f` en la página. */
  const hasta = async (f, tope = 90, que = String(f)) => { const t = Date.now(); while (!await page.evaluate(f)) { if (Date.now() - t > tope * 1000 * (+process.env.LENTO || 1)) { console.log('   ✗ FALLA: no llega', que, JSON.stringify(await estado())); await foto(PRE + 'atasco'); throw new Error('no llega: ' + que); } await pasos(1); await espera(40); } return (Date.now() - t) / 1000; };
  const tecla = async c => { await page.keyboard.down(c); await espera(60); await page.keyboard.up(c); };
  const robot = async (que, fn, arg) => { const t = Date.now(); const r = await page.evaluate(fn, arg); di(que, ((Date.now() - t) / 1000).toFixed(1) + ' s', r === undefined ? '' : JSON.stringify(r).slice(0, 700)); return r; };
  const ponRobot = () => page.evaluate(async src => { const u = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), m = await import(u); window.H = Malkevnia.modos.instancia.historia; window.R = m.crearRobot(window.H); }, ROBOT);
  const usa = async () => { if (movil) { await page.locator('.cm-root .cm-btn[data-id=act]').first().tap(); } else await tecla('KeyE'); };

  // ——— a bordo, antes de ir ———
  const antes = await estado(); di('a bordo', JSON.stringify(antes));
  let l = await pide(); if (!process.env.DIRECTO) bien(l.length === 1 && /montaje\.js/.test(l[0]), 'hasta ir al panel la nave solo pide montaje.js', JSON.stringify(l.slice(0, 6)));
  const entrar = async (n = 'e1') => {
    const t = Date.now(); let c = 0, negros = 0; for (;;) { const s = await page.evaluate(() => { const c = document.querySelector('.mkc'); return { lista: !!window.Malkevnia.modos.instancia?.historia, abierto: window.__ev.filter(e => e[0] === 'cortina').length, carga: c ? { t: c.textContent.trim().slice(0, 120), v: +getComputedStyle(c).opacity } : null }; }); if (s.carga?.v > 0.9 && !c++) { await saca(n + '-carga'); di('pantalla de carga', s.carga.t); } if (s.lista) break; if (Date.now() - t > 150e3) { await foto(PRE + 'atasco'); throw new Error('no abre: ' + JSON.stringify(await estado())); } await pasos(1); await espera(60); }
    await hasta(() => !!document.querySelector('.mk-modo') && window.Malkevnia.modos.instancia && +getComputedStyle(document.getElementById('fade')).opacity < 0.02, 60, 'se levanta la cortina de la nave'); await espera(1800); await pasos(3);
    di(`dentro en ${((Date.now() - t) / 1000).toFixed(1)} s`, JSON.stringify(await page.evaluate(() => { const H = Malkevnia.modos.instancia.historia, M = H.M; return { donde: H.donde, calidad: M.calidad, tactil: M.tactil, sonido: M.ajustes?.sonido ?? M.sonido?.vivo, pausa: M.enPausa, velo: M.hud.veloE ? getComputedStyle(M.hud.veloE).opacity : null, candado: !!document.pointerLockElement }; })));
    // sin sonido: ¿es de la historia, o es que esta máquina no tiene por dónde sonar?
    if (!await page.evaluate(() => Malkevnia.modos.instancia.historia.M.sonido?.vivo)) di('sonido de la máquina', await page.evaluate(async () => { const c = new AudioContext(); c.resume?.().catch(() => {}); await new Promise(r => setTimeout(r, 2500)); const e = c.state; c.close(); return `uno nuevo, ${e}; el de la nave, ${Malkevnia.audio?.context?.()?.state}`; }));
  };
  if (!process.env.DIRECTO) {
    await page.evaluate(() => { const M = window.Malkevnia; M.teleport(21.6, 11.4, 0.05); M.player.pitch = -0.1; }); await pasos(4); bien(/panel|escucha|historia/i.test(await letrero() || ''), 'sale el letrero del panel', await letrero());
    await usa(); await espera(50);
  }
  await entrar('e1'); await ponRobot(); await saca('1-cuarto-a-oscuras');
  l = await pide(); di('ficheros de la historia pedidos al abrir', l.length);
  const e1 = await estado(); di('estado dentro', JSON.stringify(e1)); bien(e1.modo === 'historia', 'la nave está en el modo historia');
  bien(await page.evaluate(() => getComputedStyle(document.getElementById('prompt')).visibility === 'hidden' || document.getElementById('prompt').hidden || !document.getElementById('prompt').offsetParent), 'los letreros de la nave no se ven dentro');
  if (HASTA === 'cuarto') return fin();

  if (HASTA === 'vueltas') {   // entrar y salir muchas veces: ni pausas de la nave, ni lienzos de más, ni memoria que crezca
    // la memoria, después de recoger: la de la página por dentro, y la de los procesos del navegador si no hay otro abierto (RAM=1; ahí está también lo que guarda la tarjeta)
    const N = +process.env.VUELTAS || 3, mem = [], cdp = process.env.NAVEGADOR ? null : await page.context().newCDPSession(page).catch(() => null);
    const procesos = () => { const l = require('child_process').execSync('ps -eo rss,args', { maxBuffer: 1e8 }).toString().split('\n'), de = t => Math.round(l.filter(x => x.includes('--type=' + t)).reduce((s, x) => s + parseInt(x) / 1024, 0)); return { tarjeta: de('gpu-process'), pagina: de('renderer') }; };
    const pesa = async () => { if (!cdp) return {}; for (let i = 0; i < 2; i++) { await cdp.send('HeapProfiler.collectGarbage'); await espera(150); } return { js: +((await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6).toFixed(1), ...(process.env.RAM && procesos()) }; };
    for (let i = 0; i < N; i++) {
      if (i) { await page.evaluate(() => { const M = window.Malkevnia; M.teleport(21.6, 11.4, 0.05); M.player.pitch = -0.1; }); await pasos(4); await usa(); await espera(50); await entrar('v' + i); await page.evaluate(() => { window.H = Malkevnia.modos.instancia.historia; }); }
      if (i % 2) { await page.evaluate(() => H.sal()); } else { await tecla('Escape'); await espera(250); await pasos(1); if (!await page.evaluate(() => H.M.enPausa)) { await tecla('Escape'); await espera(250); await pasos(1); } const b = page.locator('.mk-modo button', { hasText: 'Salir al pasillo' }).first(); if (movil) await b.tap(); else await b.click(); }
      await hasta(() => window.Malkevnia.modos.actual === 'nave' && !document.querySelector('.mk-modo'), 60, 'de vuelta en la nave'); await espera(900); await pasos(3); const s = await estado(), q = await page.evaluate(async () => { window.H = window.R = null; const i = Malkevnia.renderer.info; return { pausa: !document.getElementById('pause').hidden, geo: i.memory.geometries, tex: i.memory.textures, prog: i.programs.length, nodos: document.querySelectorAll('*').length }; }); Object.assign(q, await pesa()); mem.push(q); di(`vuelta ${i + 1}`, JSON.stringify(q), JSON.stringify([s.lienzos, s.candado, s.room, s.sonido]));
      bien(!q.pausa, 'la nave no sale en pausa'); bien(s.lienzos === antes.lienzos, 'los lienzos, los mismos', s.lienzos);
    }
    // las dos primeras estrenan cosas; de la tercera en adelante no puede crecer nada
    if (N > 4) for (const [k, margen] of Object.entries({ geo: 2, tex: 2, prog: 2, nodos: 60, js: 4, pagina: 60, tarjeta: 60 })) if (mem[2][k] != null) bien(mem.at(-1)[k] - mem[2][k] <= margen, `${k}: no crece`, mem.map(q => q[k]).join(' '));
    return fin();
  }

  // ——— el prólogo ———
  await robot('prólogo', async () => { await R.hasta(() => H.M.usables().some(u => u.id === 'lampara') || (H.C?.cap?.id === 'cuarto' && R.t > 12), 60); await R.usa('lampara', 30); await R.hasta(() => H.P.d.prologo === 1, 20); await R.corre(14); return R.dicho.slice(0, 9); });
  await pasos(2); await saca('2-lampara');
  await robot('acaba de hablar', async () => { await R.hasta(() => H.M.usables().some(u => u.id === 'radio'), 90); await R.corre(1); return [R.dicho.length, R.paso()]; });
  await robot('a la radio', async () => { await R.anda([[0.1, 1.5], [0.62, 1.2], [0.75, 0.2], [0.35, -0.75]], { cerca: 0.25 }); await R.usa('radio'); await R.corre(1.5); return R.paso().donde; });
  await pasos(2); await saca('3-radio'); if (HASTA === 'radio') return fin();
  await robot('sintoniza', async () => { R.dicho.length = 0; const c = H.capitulos.find(c => c.id === 'farolillo'); await R.sintoniza(c.dial); await R.hasta(() => H.donde === 'viaje', 120); return R.dicho; });
  await robot('vuela', async () => { await R.hasta(() => H.C?.cosas?.mundo, 90); await R.corre(5); return R.paso().donde; }); await pasos(2); await saca('4-viaje');
  await robot('llega', async () => { await R.hasta(() => H.donde === 'sitio' && H.C?.enPaso, 200, 1 / 20); await R.corre(3); return R.paso(); }); await pasos(2); await saca('5-sitio');
  if (HASTA === 'sitio') return fin();

  // ——— a medias, fuera: la pausa de la historia, y solo esa ———
  await page.evaluate(() => { document.exitPointerLock?.(); }); await espera(200);
  let p = await page.evaluate(() => H.M.enPausa); if (!p) { await tecla('Escape'); await espera(200); }
  await pasos(2); p = await page.evaluate(() => ({ historia: H.M.enPausa, modo: Malkevnia.modos.actual, nave: ['pause', 'panel', 'start'].filter(i => !document.getElementById(i).hidden) }));
  bien(p.historia && p.modo === 'historia', 'Esc abre la pausa de la historia', JSON.stringify(p)); bien(p.nave.length === 0, 'y solo esa'); await saca('6-pausa');
  const boton = async t => { const b = page.locator('.mk-modo button', { hasText: t }).first(); if (!await b.count()) { const hay = await page.evaluate(() => [...document.querySelectorAll('.mk-modo button')].filter(b => b.offsetParent).map(b => b.textContent.trim())); throw new Error(`no hay botón «${t}»: ${JSON.stringify(hay)}`); } if (movil) await b.tap(); else await b.click(); };
  await boton('Volver a la nave'); await espera(100);
  await robot('vuelve al cuarto', async () => { await R.hasta(() => H.donde === 'cuarto' && H.C?.cap?.id === 'cuarto' && H.M.sitio?.ficha.id === 'cuarto', 90); await R.corre(4); return [R.dicho.slice(-2), H.P.d.actual, H.P.d.prologo]; }); await pasos(2); await saca('7-otra-vez-el-cuarto');
  await tecla('Escape'); await espera(200); await pasos(1); if (!await page.evaluate(() => H.M.enPausa)) { await tecla('Escape'); await espera(200); await pasos(1); }
  await boton('Salir al pasillo'); await hasta(() => window.Malkevnia.modos.actual === 'nave' && !document.querySelector('.mk-modo'), 60, 'de vuelta en la nave'); await espera(900); await pasos(4); await saca('8-fuera');
  const e2 = await estado(); di('fuera', JSON.stringify(e2)); bien(!e2.wraps && (process.env.DIRECTO ? e2.lienzos <= 3 : e2.lienzos === antes.lienzos), 'no queda ningún lienzo de la historia', `${antes.lienzos} → ${e2.lienzos}`); if (!process.env.DIRECTO) bien(e2.cm === antes.cm && JSON.stringify(e2.cmVisible) === JSON.stringify(antes.cmVisible), 'los mandos táctiles de la nave, como estaban', JSON.stringify([antes.cmVisible, e2.cmVisible])); bien(e2.carga === 0, 'no queda ninguna pantalla de carga'); bien(+e2.fundido < 0.02, 'la imagen está aclarada'); bien(Math.abs(e2.ang - 0.3) < 0.02, 'la hoja se queda entornada', e2.ang);
  await page.evaluate(() => { const M = window.Malkevnia; M.teleport(21.6, 11.4, 0.05); M.player.pitch = -0.1; }); await pasos(4); bien(/Seguir con la historia/.test(await letrero() || ''), 'el letrero dice «Seguir con la historia»', await letrero());
  if (HASTA === 'vuelta') return fin();

  // ——— y otra vez dentro, a seguir ———
  await usa(); await espera(50); await entrar('e2'); await ponRobot(); await saca('9-sigue');
  await robot('sigue', async () => { await R.corre(3); await R.usa('hangar').catch(async () => { await R.anda([[0.3, 1.6], [0.2, 2.2]], { cerca: 0.4, tope: 8 }).catch(() => {}); await R.usa('hangar'); }); await R.hasta(() => H.donde === 'sitio' && H.C?.enPaso, 200, 1 / 20); await R.corre(2); return R.paso(); }); await pasos(2); await saca('10-sigue-el-sitio');
  return fin();
  function fin() { console.log(fallos.length ? `FALLOS: ${fallos.join(' · ')}` : 'TODO BIEN'); }
};
