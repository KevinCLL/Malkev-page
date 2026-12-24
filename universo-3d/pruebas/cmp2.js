// close-ups that the tour never shows (surface at grazing distance, poles, night side, every moon): node drive.js cmp2.js W H DPR MOB local.html id → shots/lun-<v>-<id>-<n>.png
const fs = require('fs'), path = require('path');
module.exports = async ({ cx, log, args }) => {
  const id = args[6] || 'thalassa';
  for (const [v, page] of [['antes', 'antes/local.html'], ['ahora', process.env.PAG || 'local.html']]) { if (process.env.SOLO && process.env.SOLO !== v) continue;
    const pg = await cx.newPage(); pg.on('pageerror', (e) => log(v, 'pageerror', e.message)); pg.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) log(v, m.text().slice(0, 600)); });
    await pg.route(/fonts\.g(oogleapis|static)\.com/, (r) => r.abort());
    await pg.addInitScript(() => { let a = 12345; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; window.requestAnimationFrame = () => 0;
      const gc = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return gc.call(this, t, /webgl/.test(t) ? { ...o, preserveDrawingBuffer: true } : o); }; });
    await pg.goto('http://localhost:8765/' + page, { waitUntil: 'load' }); await pg.evaluate(() => window.__u.complete);
    const n = await pg.evaluate(async (id) => { const u = window.__u; u.renderer.setAnimationLoop(null); document.querySelector('.uv-root').style.visibility = 'hidden'; await u.goToPlanet(id, { instant: true }); const ctl = u._controls; for (let i = 0; i < 6; i++) u._step(1 / 60); ctl.enabled = false; u.ship.visible = false;
      const V = u.camera.position.constructor, o = u.scene.children.find((c) => c.visible && c.isGroup && c.position.distanceTo(ctl.target) < 1), R = ctl.minDistance / (id === 'abismo' ? 10.5 : 1.6), L = u.sol?.()?.dir || u.sol?.()?.direccion, sun = new V(); u.scene.traverse((l) => { if (l.isDirectionalLight) sun.copy(l.position).sub(l.target.position).normalize(); });
      const side = new V(0, 1, 0).cross(sun).normalize(), up = new V().crossVectors(sun, side), vs = []; const mk = (c, r, a, b, k, w) => { const d = new V().addScaledVector(sun, a).addScaledVector(side, b).addScaledVector(up, k).normalize(); vs.push([c.clone().addScaledVector(d, r), c.clone(), w]); };
      const c = o.position; for (const [a, b, k, d] of [[1, .4, .2, 1.7], [.2, 1, .1, 1.7], [-1, .3, .2, 1.8], [.3, 0, 1, 1.8], [.3, 0, -1, 1.8], [.1, -1, .3, 5]]) mk(c, R * d, a, b, k, 'mundo');
      if (id !== 'abismo') { const g = new V(1, .3, .2).normalize(); const p = c.clone().addScaledVector(sun, R * 1.12).addScaledVector(side, R * 0.5); vs.push([p, c.clone().addScaledVector(sun, R * .8).addScaledVector(side, -R * .6), 'ras']); }
      else vs.length = 0, mk(c, R * 9, .1, 1, .05, 'mundo'), mk(c, R * 14, .3, 1, .5, 'mundo'), mk(c, R * 22, 1, .2, .1, 'mundo'), mk(c, R * 30, .02, 1, .0, 'mundo'), mk(c, R * 12, 1, .0, .02, 'eje');
      o.updateMatrixWorld(true); o.traverse((m) => { if (!m.isMesh || m.isInstancedMesh || !m.geometry.parameters?.widthSegments) return; const r = m.geometry.parameters.radius * m.getWorldScale(new V()).x; if (r < R * .45 && r > .6) { m.userData.lunaR = r; } });
      window.__vs = vs; window.__lun = []; o.traverse((m) => { if (m.userData.lunaR && m.material.side !== 1 && !m.material.transparent) window.__lun.push(m); }); window.__mk = { sun, side, up, V }; return vs.length + window.__lun.length; }, id);
    log(v, id, 'vistas', n);
    for (let k = 0; k < n; k++) { const url = await pg.evaluate((k) => { const u = window.__u; let [p, t] = window.__vs[k] || [];
        if (!p) { const m = window.__lun[k - window.__vs.length], { sun, side, up, V } = window.__mk, r = m.userData.lunaR; const c = m.getWorldPosition(new V()); t = c; p = c.clone().addScaledVector(new V().addScaledVector(sun, .7).addScaledVector(side, .6).addScaledVector(up, .2).normalize(), r * 2.6); }
        u.camera.position.copy(p); u.camera.up.set(0, 1, 0); u.camera.lookAt(t); u.camera.updateMatrixWorld(); u._step(0, true); u._step(0, true); return document.querySelector('canvas').toDataURL('image/png'); }, k);
      fs.writeFileSync(path.join(__dirname, 'shots', `lun-${v}-${id}-${k}.png`), Buffer.from(url.split(',')[1], 'base64')); }
    await pg.close(); }
};
