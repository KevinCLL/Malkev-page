// every WebGL program of the universe, dumped to a folder for the Direct3D compiler, and a simulation of the loading with those compile times.
// node drive.js d3d1.js W H DPR MOB embed.html <folder>
const fs = require('fs'), path = require('path');
module.exports = async ({ pg, open, log, args }) => {
  const dir = path.resolve(args[6] || '../d3d/uni'); fs.mkdirSync(dir, { recursive: true });
  const T = process.env.D3D + '/ms.json', tabla = fs.existsSync(T) ? fs.readFileSync(T, 'utf8') : '{}';
  await pg.addInitScript(`window.__ms=${tabla};window.__parar=${process.env.PARAR ? 'true' : 'false'};`);
  await pg.addInitScript({ path: path.join(__dirname, '../d3dt/fisgon.js') });
  await open(); await pg.waitForTimeout(300);
  const r = await pg.evaluate(async () => {
    const t0 = performance.now(), out = { hitos: [] }; let ult = t0; const paros = []; const lat = setInterval(() => { const t = performance.now(), p = t - ult - 20; if (p > 60) paros.push([Math.round(ult - t0), Math.round(p)]); ult = t; }, 20);
    window.__fase = 'abrir'; await window.__open(); out.hitos.push(['ready', Math.round(performance.now() - t0)]); window.__fase = 'carga';
    await window.__u.complete; out.hitos.push(['complete', Math.round(performance.now() - t0)]); clearInterval(lat); window.__fase = 'vuelo'; out.paros = paros; return out; });
  log(JSON.stringify(r.hitos), 'paros de la página [cuando, ms]:', JSON.stringify(r.paros));
  // a whole trip without drawing much: which programs are first used after loading?
  await pg.evaluate(() => { const u = window.__u; u.renderer.setAnimationLoop(null); });
  for (let i = 0; i < 2; i++) { await pg.evaluate(async (i) => { const u = window.__u; await u.goToPlanet(i); for (let k = 0; k < 14 * 20; k++) u._step(1 / 20, k % 24 === 0); u._step(1 / 60, true); }, i); }
  const L = await pg.evaluate(() => window.__prog.map((q) => ({ ...q }))), par = await pg.evaluate(() => window.__paron);
  const vis = new Set(); let n = 0; for (const [i, q] of L.entries()) { const nom = (/#define SHADER_NAME (\S+)/.exec(q.f) || [])[1] || (/#define SHADER_TYPE (\S+)/.exec(q.f) || [])[1] || ''; const nuevo = !vis.has(q.hv + q.hf); vis.add(q.hv + q.hf); fs.writeFileSync(`${dir}/${q.hf}.frag`, q.f); fs.writeFileSync(`${dir}/${q.hv}.vert`, q.v); n += q.ms;
    log(String(i).padStart(3), (q.fase + ' → ' + (q.usoFase || 'nunca')).padEnd(20), 't', String(Math.round(q.t)).padStart(6), 'fxc', String(Math.round(q.ms)).padStart(6), 'parón', String(Math.round(q.espera || 0)).padStart(6), nuevo ? '' : 'REPETIDO', nom, q.hf, q.f.length); }
  log('programas', L.length, 'distintos', vis.size, 'suma fxc', Math.round(n), 'parones', JSON.stringify(par.slice(0, 30)));
};
