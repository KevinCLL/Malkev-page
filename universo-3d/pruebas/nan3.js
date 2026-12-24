// in the first bad view of a world, tries to switch terms off one by one: node drive.js nan3.js W H DPR MOB local.html id views
module.exports = async ({ pg, open, log, args }) => {
  const id = args[6], n = +args[7], msaa = +(process.env.MSAA ?? 4);
  await open(); await pg.evaluate(() => window.__u.complete);
  await pg.evaluate((msaa) => { const u = window.__u, r = u.renderer; r.setAnimationLoop(null); u.setPixelRatio(1); const rt = u.composer.renderTarget2; if (rt.samples !== msaa) { rt.samples = msaa; rt.dispose(); }
    const gl = r.getContext(); let buf = null;
    window.__lee = () => { r.setRenderTarget(rt); r.clear(); r.render(u.scene, u.camera); gl.bindFramebuffer(gl.FRAMEBUFFER, r.properties.get(rt).__webglFramebuffer); const w = rt.width, h = rt.height; if (!buf || buf.length !== w * h * 4) buf = new Float32Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, buf); r.state.reset(); r.setRenderTarget(null); let mx = 0, at = 0, bad = 0; for (let i = 0; i < buf.length; i++) { if (i % 4 === 3) continue; const x = buf[i]; if (x !== x || Math.abs(x) > 60000) bad++; if (x > mx) { mx = x; at = i >> 2; } } return { mx, at: [at % w, Math.floor(at / w)], bad, px: Array.from(buf.slice(at * 4, at * 4 + 4)) }; }; }, msaa);
  for (let pass = 0; pass < 6; pass++) {
    await pg.evaluate((id) => window.__u.goToPlanet(id, { instant: true }), id); await pg.evaluate((p) => { for (let k = 0; k < p * 7; k++) window.__u._step(1 / 60); }, pass);
    for (let v = 0; v < n; v++) { const o = await pg.evaluate(([v, n]) => { const u = window.__u, ctl = u._controls; u._step(1 / 60); const tgt = ctl.target, a = v * 2.39996, y = 0.92 * Math.cos(Math.PI * (v + 0.5) / n), rr = Math.sqrt(1 - y * y), d = v % 3 === 0 ? ctl.minDistance * 1.02 : v % 3 === 1 ? (ctl.minDistance + ctl.maxDistance) * 0.35 : ctl.maxDistance * 0.8;
      u.camera.position.set(tgt.x + Math.cos(a) * rr * d, tgt.y + y * d, tgt.z + Math.sin(a) * rr * d); u.camera.lookAt(tgt); ctl.update(0); for (let k = 0; k < 3; k++) u._step(1 / 60); return window.__lee(); }, [v, n]);
      if (o.mx > 90 || o.bad) { log(id, 'pasada', pass, 'vista', v, JSON.stringify(o));
        const q = await pg.evaluate(() => { const u = window.__u, out = [], L = []; u.scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) { let p = o, vis = true; while (p) { if (!p.visible) vis = false; p = p.parent; } if (vis) L.push(o); } }); const b = window.__lee(); let who = null; for (const m of L) { const k = m.layers.mask; m.layers.mask = 0; const r2 = window.__lee(); m.layers.mask = k; if (Math.abs(r2.mx - b.mx) > b.mx * 0.2) { who = m; break; } }
          if (!who) return ['no se repite', b]; const M = who.material, g = who.geometry; out.push([who.name, who.parent?.name, g.type, M.type, M.name, M.uuid.slice(0, 6), g.attributes.position.count, 'rough', M.roughness, 'cc', M.clearcoat, M.clearcoatRoughness, 'bump', M.bumpScale, 'env', M.envMapIntensity, !!M.envMap]); const bb = g.boundingBox || (g.computeBoundingBox(), g.boundingBox); out.push(['caja', bb.min.toArray(), bb.max.toArray()]);
          const t = (name, f, b) => { f(); M.needsUpdate = true; const r2 = window.__lee(); b(); M.needsUpdate = true; out.push([name, +r2.mx.toFixed(2), r2.at, r2.bad]); };
          t('igual', () => {}, () => {}); const s = { cc: M.clearcoat, b: M.bumpScale, bm: M.bumpMap, e: M.envMapIntensity, em: M.emissiveIntensity, rm: M.roughnessMap, side: M.side }; const lights = []; u.scene.traverse((o) => { if (o.isLight) lights.push(o); });
          t('sin barniz', () => (M.clearcoat = 0), () => (M.clearcoat = s.cc)); t('sin relieve', () => (M.bumpMap = null), () => (M.bumpMap = s.bm)); t('sin entorno', () => (M.envMapIntensity = 0), () => (M.envMapIntensity = s.e)); t('sin emisión', () => (M.emissiveIntensity = 0), () => (M.emissiveIntensity = s.em)); t('sin mapa de rugosidad', () => (M.roughnessMap = null), () => (M.roughnessMap = s.rm));
          for (const l of lights) { const i0 = l.intensity; t('sin ' + l.type + ' ' + i0.toFixed(2), () => (l.intensity = 0), () => (l.intensity = i0)); }
          return out; });
        for (const l of q) log('   ', JSON.stringify(l)); return; } } }
  log(id, 'sin píxeles malos');
};
