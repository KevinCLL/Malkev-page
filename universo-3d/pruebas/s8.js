// software-render timings (relative only): each world at arrival and the tunnel, with and without MSAA
module.exports = async ({ pg, steps, st, open, log }) => {
  await open(); await pg.evaluate(() => window.__u.complete);
  const r = await pg.evaluate(async () => { const u = window.__u; u.renderer.setAnimationLoop(null); const gl = u.renderer.getContext(), px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px), out = {};
    const time = (n) => { sync(); const t = performance.now(); for (let i = 0; i < n; i++) { u._step(1 / 60, true); sync(); } return Math.round((performance.now() - t) / n); };
    const c = u.renderContext().composer, set = (s) => { c.renderTarget2.samples = s; c.renderTarget2.dispose(); };
    for (const id of ['thalassa', 'verdalia', 'brasa', 'gelida', 'opalia', 'izaro', 'abismo']) { await u.goToPlanet(id, { instant: true }); for (let i = 0; i < 5; i++) u._step(1 / 30); set(4); time(2); const a = time(5); set(0); time(2); const b = time(5); u.renderContext().bloom.enabled = false; const d = time(4); u.renderContext().bloom.enabled = true; out[id] = `msaa ${a} · sin msaa ${b} · sin bloom ${d} · dibujos ${u.renderer.info.render.calls}`; }
    await u.goToPlanet('izaro'); for (let i = 0; i < 60 * 5; i++) u._step(1 / 60); set(4); time(2); const a = time(5); set(0); time(2); out.tunel = `msaa ${a} · sin msaa ${time(5)}`; set(4); return out; });
  for (const k in r) log(k.padEnd(9), r[k]);
};
