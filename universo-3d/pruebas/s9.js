// adaptive controller against simulated GPUs
module.exports = async ({ pg, open, log }) => {
  await open(); await pg.evaluate(() => window.__u.complete);
  const r = await pg.evaluate(() => { const u = window.__u; u.renderer.setAnimationLoop(null); const out = {}, real = performance.now.bind(performance); let now = real(); performance.now = () => now;
    const run = (name, cost, secs) => { u.setPixelRatio(); const s0 = u._state().adaptive; const hist = []; let changes = 0, last = 0, bad = 0, t = 0; now += 200000;
      while (t < secs) { const { lv, lad } = u._state().adaptive, [p, m] = lad[lv]; const dt = cost(p, m, t); t += dt; now += dt * 1000; u._adapt(dt); const l2 = u._state().adaptive.lv; if (l2 !== last) { changes++; hist.push(t.toFixed(1) + 's:' + l2); last = l2; } if (dt > 1 / 40) bad += dt; }
      const { lv, lad } = u._state().adaptive; out[name] = { nivel: lv, de: lad.length - 1, pr: +lad[lv][0].toFixed(2), msaa: lad[lv][1], cambios: changes, segLentos: Math.round(bad), hist: hist.slice(0, 14).join(' ') }; };
    const vs = (g, hz = 60) => Math.ceil(g * hz - 1e-6) / hz, px = (p, m) => p * p * (m ? 1.35 : 1);
    run('potente 5 ms', (p, m) => vs(0.005 * px(p, m)), 120);
    run('justa 15 ms', (p, m) => vs(0.015 * px(p, m)), 120);
    run('media 30 ms', (p, m) => vs(0.030 * px(p, m)), 120);
    run('floja 80 ms', (p, m) => vs(0.080 * px(p, m)), 120);
    run('limite 30 Hz', () => 1 / 30, 300);
    run('144 Hz 10 ms', (p, m) => vs(0.010 * px(p, m), 144), 120);
    run('cambia: lento 20 s y luego rapido', (p, m, t) => vs((t < 20 ? 0.04 : 0.006) * px(p, m)), 200);
    performance.now = real; return out; });
  for (const k in r) log(k.padEnd(36), JSON.stringify(r[k]));
};
