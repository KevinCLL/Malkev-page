// Dónde se va el tiempo de dibujo de un fotograma: vacía la cola de la tarjeta gráfica tras cada pase.
// SALA=pasillo N=3 · SIN=1 lo repite sin la iluminación nueva
module.exports = async ({ page, pasos }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(2);
  for (const con of process.env.SIN ? [true, false, true] : [true]) {
  if (process.env.SIN) { await page.evaluate(c => window.Malkevnia.extensiones.iluminacion.alternar(c), con); await pasos(4); }
  const r = await page.evaluate(async ([sala, N]) => {
    const M = window.Malkevnia, R = M.renderer, gl = R.getContext(), px = new Uint8Array(4), s = M.layout.rooms.find(r => r.id === sala).spawn;
    const fin = () => { const f = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, f); };
    M.teleport(s.x, s.z, s.yaw); M.player.pitch = 0; await window.__pasos(8); fin();
    const filas = [], render = R.render, mo = M.extensiones?.iluminacion?.pipeline?.motor;
    const cron = (nombre, f, este) => function (...a) { fin(); const t = performance.now(); const v = f.apply(este ?? this, a); fin(); filas.push([typeof nombre === 'function' ? nombre(...a) : nombre, performance.now() - t]); return v; };
    R.render = cron((e, c) => { const t = R.getRenderTarget(); return `render ${e === M.scene ? 'nave' : e.type}/${c.type} → ${t ? t.width + '×' + t.height : 'pantalla'}`; }, render, R);
    let antes = null; if (mo) { antes = mo.antesDeRender; const p = mo.luces.actualizar; }
    const subidas = ['texSubImage3D', 'texImage3D', 'texSubImage2D', 'texImage2D'], orig = {}; for (const k of subidas) { orig[k] = gl[k]; gl[k] = function (...a) { fin(); const t = performance.now(); const v = orig[k].apply(gl, a); fin(); filas.push([k + ' ' + a.slice(k.includes('Sub') ? 4 : 3, k.includes('Sub') ? (k.includes('3D') ? 8 : 6) : (k.includes('3D') ? 6 : 5)).map(x => typeof x === 'number' ? x : x?.constructor?.name).join('×'), performance.now() - t]); return v; }; }
    const t0 = performance.now(); for (let i = 0; i < N; i++) await window.__pasos(1); fin(); const total = (performance.now() - t0) / N;
    R.render = render; for (const k of subidas) gl[k] = orig[k];
    const m = new Map(); for (const [k, t] of filas) { const e = m.get(k) || [0, 0]; e[0]++; e[1] += t; m.set(k, e); }
    return { total: Math.round(total), filas: [...m].map(([k, [n, t]]) => [k, +(n / N).toFixed(1), +(t / N).toFixed(1)]).sort((a, b) => b[2] - a[2]).slice(0, 14) };
  }, [process.env.SALA || 'pasillo', +(process.env.N || 3)]);
  console.log(`${process.env.SALA || 'pasillo'}${con ? '' : ' sin iluminación nueva'}: ${r.total} ms por fotograma`); for (const [k, n, t] of r.filas) console.log(`   ${String(t).padStart(8)} ms  ×${n}  ${k}`);
  }
};
