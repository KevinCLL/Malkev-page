// scans the linear HDR image of every world (and the tunnel) for NaN, infinities, negatives and runaway values, and says which mesh they come from
// node drive.js nan1.js W H DPR MOB local.html [ids] [views]
module.exports = async ({ pg, open, log, args }) => {
  const ids = (args[6] || 'thalassa,verdalia,brasa,gelida,opalia,izaro,abismo').split(','), views = +(args[7] || 10), msaa = +(process.env.MSAA ?? 4);
  await open(); await pg.evaluate(() => window.__u.complete);
  await pg.evaluate((msaa) => { const u = window.__u, r = u.renderer; r.setAnimationLoop(null); u.setPixelRatio(1); const c = u.composer, rt = c.renderTarget2; if (rt.samples !== msaa) { rt.samples = msaa; rt.dispose(); }
    const gl = r.getContext(); let buf = null;
    window.__lee = () => { r.setRenderTarget(rt); r.clear(); r.render(u.scene, u.camera); const fb = r.properties.get(rt).__webglFramebuffer; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); const w = rt.width, h = rt.height; if (!buf || buf.length !== w * h * 4) buf = new Float32Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, buf); r.state.reset(); r.setRenderTarget(null);
      const o = { nan: 0, inf: 0, neg: 0, min: 0, max: 0, big: 0, at: null, atMax: null, w, h }; for (let i = 0; i < buf.length; i++) { if (i % 4 === 3) continue; const v = buf[i]; if (v !== v) { o.nan++; o.at ||= [(i >> 2) % w, Math.floor((i >> 2) / w)]; } else if (v === Infinity || v === -Infinity || v > 65000) { o.inf++; o.at ||= [(i >> 2) % w, Math.floor((i >> 2) / w)]; } else { if (v < -1e-3) { o.neg++; if (v < o.min) o.min = v; } if (v > o.max) { o.max = v; o.atMax = [(i >> 2) % w, Math.floor((i >> 2) / w)]; } if (v > 200) o.big++; } } return o; };
    window.__quien = (test) => { const L = []; u.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible) L.push(o); }); const res = []; for (const m of L) { let p = m, vis = true; while (p) { if (!p.visible) vis = false; p = p.parent; } if (!vis) continue; const mask = m.layers.mask; m.layers.mask = 0; const r2 = window.__lee(); m.layers.mask = mask; res.push([m.name || m.parent?.name || m.type, m.geometry?.type, r2.nan + r2.inf, +r2.max.toFixed(1), +r2.min.toFixed(3)]); } return res; };
  }, msaa);
  for (const id of ids) {
    const t0 = Date.now(); const sum = { nan: 0, inf: 0, neg: 0, min: 0, max: 0, big: 0 }, malos = [];
    if (id === 'tunel') { await pg.evaluate(() => { const u = window.__u; u._state(); return u.goToPlanet('verdalia'); }); }
    else await pg.evaluate((id) => window.__u.goToPlanet(id, { instant: true }), id);
    for (let v = 0; v < views; v++) {
      const o = await pg.evaluate(([id, v, n]) => { const u = window.__u, s = u._state(); if (id === 'tunel') { for (let k = 0; k < 24; k++) u._step(1 / 30); } else {
          // orbit positions spread over the sphere, near and far
          const c = u.scene.getObjectByName(id) || null, t = window.__t ||= new (u.camera.position.constructor)(); u._step(1 / 60); const ctl = u._controls; const tgt = ctl.target, a = v * 2.39996, y = 0.92 * Math.cos(Math.PI * (v + 0.5) / n), rr = Math.sqrt(1 - y * y), d = v % 3 === 0 ? ctl.minDistance * 1.02 : v % 3 === 1 ? (ctl.minDistance + ctl.maxDistance) * 0.35 : ctl.maxDistance * 0.8;
          u.camera.position.set(tgt.x + Math.cos(a) * rr * d, tgt.y + y * d, tgt.z + Math.sin(a) * rr * d); u.camera.lookAt(tgt); ctl.update(0); for (let k = 0; k < 3; k++) u._step(1 / 60); }
        const o = window.__lee(); o.p = u.camera.position.toArray().map((x) => +x.toFixed(2)); return o; }, [id, v, views]);
      sum.nan += o.nan; sum.inf += o.inf; sum.neg += o.neg; sum.big += o.big; sum.min = Math.min(sum.min, o.min); if (o.max > sum.max) { sum.max = o.max; sum.v = v; }
      if (o.nan + o.inf > 0 || o.min < -0.05 || o.max > 90) { malos.push([v, o]); if (malos.length <= 3) { const q = await pg.evaluate(() => [window.__lee(), window.__quien()]); log(id, 'vista', v, JSON.stringify(q[0]), JSON.stringify(o.p)); for (const l of q[1]) if ((q[0].nan + q[0].inf) && l[2] < q[0].nan + q[0].inf || q[0].max > 90 && l[3] < q[0].max * 0.7 || q[0].min < -0.05 && l[4] > q[0].min * 0.5) log('     sin', JSON.stringify(l)); } }
    }
    log(id.padEnd(9), JSON.stringify(sum), `${((Date.now() - t0) / 1000).toFixed(1)} s`);
    if (malos.length) log('   vistas malas:', malos.length, malos.map((m) => m[0] + ':' + m[1].max.toFixed(0)).join(' '));
  }
};
