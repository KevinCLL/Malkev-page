// the loader, step by step, as the ship opens it: when the first image, the first jump and the seven worlds are there, what is linked and drawn for the first time, and when.
// node drive.js s14.js W H DPR MOB embed.html [planet] [cores] [ms per program: pretends that programs compile in other threads, as on a real card]
module.exports = async ({ pg, shot, steps, st, open, log, args }) => {
  const planet = args[6] && args[6] !== '-' ? args[6] : null, cores = +(args[7] || 4), fake = +(args[8] || 0);
  await pg.addInitScript(([cores, fake]) => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => cores });
    const P = WebGL2RenderingContext.prototype, L = window.__gl = { links: [], uses: new Map(), stops: [] }, now = () => performance.now();
    const link = P.linkProgram, use = P.useProgram; P.linkProgram = function (p) { L.links.push(now()); return link.call(this, p); };
    P.useProgram = function (p) { if (p && !L.uses.has(p)) L.uses.set(p, now()); return use.call(this, p); };
    if (fake) { const born = new Map(), ge = P.getExtension, gp = P.getProgramParameter, lk = P.linkProgram; let free = 0;
      P.getExtension = function (n) { return n === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: 0x91B1 } : ge.call(this, n); };
      P.linkProgram = function (p) { const n = Math.max(1, cores - 1); free = Math.max(free, now()) + fake / n; born.set(p, Math.max(now() + fake, free)); return lk.call(this, p); };
      P.getProgramParameter = function (p, k) { return k === 0x91B1 ? now() >= (born.get(p) || 0) : gp.call(this, p, k); }; }
    let last = now(); const tick = () => { const t = now(); if (t - last > 60) L.stops.push([last, t - last]); last = t; setTimeout(tick, 4); }; tick();
  }, [cores, fake]);
  await open();
  const r = await pg.evaluate(async (planet) => {
    const t0 = performance.now(), at = () => Math.round(performance.now() - t0), out = { hitos: [], mundos: [] }; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const p = window.__open(planet); while (!window.__u) await wait(2); const u = window.__u; out.hitos.push(['construido', at()]);
    await u.ready; out.hitos.push(['ready', at(), u._state().done.join(' ')]); await p;
    u.on('jump', (e) => out.hitos.push(['salto a ' + e.to, at()])); u.on('planet', (e) => out.hitos.push(['llega a ' + e.id, at()]));
    let done = [], ended = false; u.complete.then(() => { ended = true; out.hitos.push(['los siete', at()]); });
    const limit = performance.now() + 90000; while (!ended && performance.now() < limit) { const s = u._state(); for (const id of s.done) if (!done.includes(id)) { done.push(id); out.mundos.push([id, at(), s.travel ? 'EN VUELO' : 'en reposo']); } if (s.waiting != null && !out.espera) out.espera = [at(), document.querySelector('[data-k=warpTo]').textContent, document.querySelector('[data-k=warpS]').textContent]; await wait(20); }
    const L = window.__gl; out.enlaces = L.links.map((t) => Math.round(t - t0)); out.usos = [...L.uses.values()].map((t) => Math.round(t - t0)); out.paradas = L.stops.map(([a, d]) => [Math.round(a - t0), Math.round(d)]).filter((x) => x[0] > -50); out.programas = u.renderer.info.programs.length; return out; }, planet);
  log('hitos      ', r.hitos.map((x) => x.join(' ')).join(' · ')); log('mundos     ', r.mundos.map((x) => x.join(' ')).join(' · ')); if (r.espera) log('espera     ', r.espera.join(' · '));
  const group = (list) => { const g = []; for (const t of list) { const l = g.at(-1); if (l && t - l[1] < 120) { l[1] = t; l[2]++; } else g.push([t, t, 1]); } return g.map(([a, b, n]) => `${a}-${b} ×${n}`).join(' · '); };
  log('enlaza     ', group(r.enlaces)); log('primer uso ', group(r.usos)); log('paradas    ', r.paradas.map((x) => x.join(' +')).join(' · ')); log('programas  ', r.programas);
  // the whole tour must not need a single new program
  const n = await pg.evaluate(async () => { const u = window.__u, L = window.__gl; u.renderer.setAnimationLoop(null); const a = [L.links.length, L.uses.size], late = []; for (let i = 0; i < 7; i++) { const b = L.links.length, c = L.uses.size; await u.goToPlanet(i, { instant: true }); for (let k = 0; k < 4; k++) u._step(1 / 30, true); await u.goToPlanet((i + 1) % 7); for (let k = 0; k < 40; k++) u._step(0.25, k % 6 === 0); if (L.links.length !== b || L.uses.size !== c) late.push(`tramo ${i}: +${L.links.length - b} enlaces, +${L.uses.size - c} usos`); } return { a, late }; });
  log('en ruta    ', n.late.length ? 'FALLO: ' + n.late.join(' · ') : 'ningún programa nuevo', n.a.join('/'));
};
