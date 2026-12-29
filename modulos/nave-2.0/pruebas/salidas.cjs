// salidas.cjs · En cada capítulo: desde donde se llega, andar derecho hacia lo que lleva de vuelta y usarlo. Dice en cuáles no sale el letrero por ese lado.
//   CAPS=marea,vigia   solo esos     MAPA=1   además, desde dónde sale el letrero, visto desde arriba y a medio metro por signo: S sale, · no, E donde se llega, s o # si al ponerlo ahí choca y se corre
const fs = require('fs'), path = require('path'), HIST = ['../../historia/pruebas', '../comun/pruebas'].map(d => path.join(__dirname, d)).find(d => fs.existsSync(d + '/robot.js')), ROBOT = fs.readFileSync(HIST + '/robot.js', 'utf8');
module.exports = async ({ page, foto, pasos, espera, seg }) => {
  const hasta = async (f, tope, que) => { const t = Date.now(); while (!await page.evaluate(f)) { if (Date.now() - t > tope * 1000) { await foto('atasco'); throw new Error('no llega: ' + que); } await pasos(1); await espera(40); } }; let mal = 0;
  await page.evaluate(() => { const M = Malkevnia; M.teleport(21.6, 11.4, 0.05); M.player.pitch = -0.1; }); await pasos(4); await page.keyboard.down('KeyE'); await espera(60); await page.keyboard.up('KeyE');
  await hasta(() => !!Malkevnia.modos.instancia?.historia, 150, 'se abre'); await hasta(() => !!document.querySelector('.mk-modo') && +getComputedStyle(document.getElementById('fade')).opacity < 0.02, 60, 'se aclara'); await espera(1800); await pasos(3);
  await page.evaluate(async src => { window.H = Malkevnia.modos.instancia.historia; window.R = (await import(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })))).crearRobot(window.H); }, ROBOT);
  for (const id of process.env.CAPS ? process.env.CAPS.split(',') : await page.evaluate(() => H.capitulos.filter(c => c.listo).map(c => c.id))) {
    const r = await page.evaluate(async id => {
      const D = ms => new Promise(r => setTimeout(r, ms)); H.capitulo(id, { viaje: false }); await D(50); try { await R.hasta(() => H.donde === 'sitio' && H.C && H.cap?.id === id && H.M.sitio && H.M.usables().length, 160); await R.corre(6); } catch (e) { return ['no se abre', e.message.slice(0, 200)]; }
      const M = H.M, u = M.usables().find(u => u.id === 'salida'), p0 = M.capitan.pos.toArray().map(v => +v.toFixed(1)); if (!u) return ['sin salida a la vista', p0, M.usables().map(u => u.id).slice(0, 8)]; let para = null; try { await R.anda([[u.x, u.z]], { cerca: 1.1, tope: 14 }); } catch (e) { para = e.message.slice(0, 60); }
      const p1 = M.capitan.pos.toArray().map(v => +v.toFixed(1)); try { const t = await R.usa('salida', 3); await R.corre(0.5); return ['bien', t, p0, p1]; } catch { const v = M.usables().find(u => u.id === 'salida'); return ['NO SALE', u.texto, `llega a ${p0}, la salida está en ${[u.x, u.y, u.z].map(x => x.toFixed(1))} y se queda en ${p1}`, `a ${v?.d}`, para]; }
    }, id); if (r[0] !== 'bien') mal++;
    if (process.env.MAPA) { const m = await page.evaluate(async id => {
      const D = ms => new Promise(r => setTimeout(r, ms)); H.capitulo(id, { viaje: false }); await D(50); await R.hasta(() => H.donde === 'sitio' && H.C && H.cap?.id === id && H.M.sitio && H.M.usables().length, 160); await R.corre(2); const M = H.M, u = M.usables().find(u => u.id === 'salida'), p0 = M.capitan.pos.clone(), l = []; if (!u) return ['sin salida'];
      for (let z = u.z - 5; z <= u.z + 5.01; z += 0.5) { let f = ''; for (let x = u.x - 5; x <= u.x + 5.01; x += 0.5) { M.capitan.coloca(x, Math.max(p0.y, u.y - 1) + 0.4, z, 0, 0); await R.corre(0.7); const p = M.capitan.pos, corrido = Math.hypot(p.x - x, p.z - z) > 0.3; const v = M.usables().filter(u => u.id === 'salida'); let si = false; for (const s of v) { R.mira(s.x, s.y, s.z); await R.corre(0.07); if (M.mirando?.id === 'salida') { si = true; break; } } f += Math.hypot(x - p0.x, z - p0.z) < 0.36 ? 'E' : si ? (corrido ? 's' : 'S') : corrido ? '#' : p.y < p0.y - 3 ? ' ' : '·'; } l.push(f); } return l;
    }, id); console.log(m.join('\n')); } console.log(seg(), id, JSON.stringify(r)); if (r[0] !== 'bien') { await pasos(2); await foto(id); }
  }
  console.log(mal ? `${mal} POR MIRAR` : 'TODO BIEN');
};
