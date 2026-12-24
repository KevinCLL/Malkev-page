// same instant, two versions: node drive.js cmp1.js W H DPR MOB local.html → shots/cmp-<v>-<id>-<n>.png + difference table
const fs = require('fs'), path = require('path');
module.exports = async ({ cx, log, args }) => {
  const ids = (args[6] || 'thalassa,verdalia,brasa,gelida,opalia,izaro,abismo').split(','), out = {};
  for (const [v, page] of [['antes', 'antes/local.html'], ['ahora', process.env.PAG || 'local.html']]) { if (process.env.SOLO && process.env.SOLO !== v) continue;
    const pg = await cx.newPage(); pg.on('pageerror', (e) => log(v, 'pageerror', e.message)); pg.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) log(v, m.text().slice(0, 600)); });
    await pg.route(/fonts\.g(oogleapis|static)\.com/, (r) => r.abort());
    await pg.addInitScript(() => { let a = 12345; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; window.requestAnimationFrame = () => 0;
      const gc = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return gc.call(this, t, /webgl/.test(t) ? { ...o, preserveDrawingBuffer: true } : o); }; });
    await pg.goto('http://localhost:8765/' + page, { waitUntil: 'load' }); await pg.evaluate(() => window.__u.complete); await pg.evaluate(() => { const u = window.__u; u.renderer.setAnimationLoop(null); document.querySelector('.uv-root').style.visibility = 'hidden'; });
    out[v] = {};
    for (const id of ids) for (const [n, k, az, el] of process.env.MAS ? [[0, 0, 0, 0], [3, 0, 0.3, 0.2], [4, 0.02, 3.0, 0.1], [5, 0.05, 0.4, 1.35], [6, 0.05, 0.4, -1.3], [7, 0.01, 1.5, 0.6], [8, 0.95, 1.2, 0.1]] : [[0, 0, 0, 0], [1, 0.12, 0.9, 0.35], [2, 0.5, 2.6, -0.3]]) {
      const url = await pg.evaluate(async ([id, n, k, az, el]) => { const u = window.__u; if (!n) await u.goToPlanet(id, { instant: true }); const ctl = u._controls, tgt = ctl.target; for (let i = 0; i < 6; i++) u._step(1 / 60);
        if (n) { const d = ctl.minDistance * 1.02 + (ctl.maxDistance - ctl.minDistance) * k, a0 = Math.atan2(u.camera.position.x - tgt.x, u.camera.position.z - tgt.z) + az; u.camera.position.set(tgt.x + Math.sin(a0) * Math.cos(el) * d, tgt.y + Math.sin(el) * d, tgt.z + Math.cos(a0) * Math.cos(el) * d); u.camera.lookAt(tgt); ctl.update(0); for (let i = 0; i < 30; i++) u._step(1 / 60); }
        u._step(1 / 60, true); return document.querySelector('canvas').toDataURL('image/png'); }, [id, n, k, az, el]);
      const f = path.join(__dirname, 'shots', `cmp-${v}-${id}-${n}.png`); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); out[v][id + n] = f; }
    await pg.close(); }
};
