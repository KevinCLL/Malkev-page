// Dentro de la nave, los avisos que salen al aterrizar (los de la nave, los del planeta y los logros): cuáles coinciden y si se pisan entre ellos o con la interfaz.
// Guion de humo/visita.cjs, de la nave:  SEG=32 node visita.cjs <url de la nave> --ancho 1280 --alto 720 --preset bajo --guion <este fichero>
// Con JUEGO=1 SEG=75 MUNDO=vergel--rocio sigue jugando: escanea, acelera el tiempo, llueve, entra en una cueva y despega.
// En un móvil: TAM=390x844 y --movil. No pinta la escena, para que los fotogramas vayan a su ritmo de verdad; con PINTA=1 sí.
module.exports = async ({ page, foto, pasos, espera }) => {
  if (process.env.TAM) { const [width, height] = process.env.TAM.split('x').map(Number); await page.setViewportSize({ width, height }); await espera(400); await pasos(2); }
  await page.evaluate((q) => { window.__abre = window.Malkevnia.superficies.bajar(q); }, process.env.MUNDO || 'helado--ventisquero');
  const est = () => page.evaluate(() => window.Malkevnia.superficies.instancia?.superficie.estado); for (let i = 0; i < 400; i++) { await espera(60); await pasos(1); const e = await est(); if (e && e !== 'cargando') break; }
  if (!process.env.PINTA) await page.evaluate(() => { for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[f] = () => {}; });
  const t0 = Date.now(); let antes = '', n = 0, malos = 0; const lim = (+process.env.SEG || 45) * 1000;
  // cada paso, a los segundos de haber pisado el suelo
  const haz = async (que, f, ...x) => { console.log(((Date.now() - t0) / 1000).toFixed(1), 's ·', que, await page.evaluate(f, x)); }, tecla = (code) => page.keyboard.press(code);
  const guion = process.env.JUEGO ? [
    [9, () => haz('ante una planta', () => { const s = window.Malkevnia.superficies.instancia.superficie, F = s.debug.flora, J = s.debug.jugador; for (const c of [F.CAPAS.g, F.CAPAS.m]) for (const q of c.casillas.values()) for (const it of q.it) if (!/cantos|roca/i.test(it.e.palabra) && Math.abs(it.p[0]) + Math.abs(it.p[2]) < 260) { const x = it.p[0], z = it.p[2], k = it.p[3], r = 3 + it.e.talla * k * 0.8; J.teletransportar(x, z + r, 0); J.st.pitch = Math.atan2(it.p[1] + it.e.talla * k * 0.5 - s.jugador.y - 1.65, r); return it.e.palabra; } return 'ninguna'; })],
    [10, () => tecla('KeyE')], [13, () => tecla('KeyT')], [14, () => tecla('KeyT')], [15, () => haz('cambia el tiempo', () => { const s = window.Malkevnia.superficies.instancia.superficie, c = s.climas.find((q) => q !== 'calma'); s.setClima(c); return c; })],
    [18, () => haz('boca de una cueva', () => { const s = window.Malkevnia.superficies.instancia.superficie, c = s.debug.cuevas?.lista?.[0]; if (!c) return 'no hay'; const p = c.pl, t = p.tramos[0]; s.debug.jugador.teletransportar(p.x0 - p.dx * 4, p.z0 - p.dz * 4, Math.atan2(-p.dx, -p.dz)); return 'sí'; })],
    [19, () => page.keyboard.down('KeyW')], [23, () => page.keyboard.up('KeyW')], [23.5, () => haz('andando hacia dentro', () => { const j = window.Malkevnia.superficies.instancia.superficie; return JSON.stringify({ x: +j.jugador.x.toFixed(1), y: +j.jugador.y.toFixed(1), z: +j.jugador.z.toFixed(1), region: j.debug.cuevas?.hondo }); })],
    [26, () => haz('junto a la nave', (x) => { window.Malkevnia.superficies.instancia.superficie.debug.jugador.teletransportar(...x); return x.join(); }, ...casa)], [27.5, () => haz('otra vez el tiempo', () => { window.Malkevnia.superficies.instancia.superficie.setClima('calma'); return ''; })], [28, () => tecla('KeyE')],
  ] : []; let tPie = 0, casa = [];
  while (Date.now() - t0 < lim) {
    if (!tPie && (await est()) === 'a-pie') { tPie = Date.now(); casa = await page.evaluate(() => { const q = window.Malkevnia.superficies.instancia.superficie.jugador; return [q.x, q.z, q.yaw]; }); } while (tPie && guion.length && Date.now() - tPie > guion[0][0] * 1000) await guion.shift()[1](); if (tPie && (await page.evaluate(() => window.Malkevnia.modos.actual)) === 'nave') { console.log('de vuelta'); break; }
    await pasos(1); const r = await page.evaluate(() => {
      const ve = (e) => e.getClientRects().length && e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && +getComputedStyle(e).opacity > 0.3; const L = [];
      const pon = (sel, n) => { for (const e of document.querySelectorAll(sel)) if (ve(e)) { const b = e.getBoundingClientRect(); L.push([n + ':' + e.textContent.trim().replace(/\d+/g, '#').slice(0, 34), Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]); } };
      if (!document.querySelector('.sp-hud')?.classList.contains('sp-encine')) { pon('.sp-avisos > div', 'mío'); pon('.sp-prompt.sp-on', 'indicación'); pon('.sp-ficha.sp-on', 'ficha'); pon('.sp-raton.sp-on', 'ratón'); pon('.sp-ayu.sp-on', 'ayuda'); pon('.sp-cab', 'tarjeta'); pon('.sp-bru', 'brújula'); }
      else pon('.sp-cine > div', 'cine'); pon('#mk-toasts .mk-toast', 'nave'); pon('.lg-avisos > *', 'logro'); pon('.mk-salir', 'volver'); pon('.cm-root:not(.cm-off) .cm-btn', 'botón');
      const mal = []; for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) { const a = L[i], b = L[k], w = Math.min(a[3], b[3]) - Math.max(a[1], b[1]), h = Math.min(a[4], b[4]) - Math.max(a[2], b[2]); if (w > 2 && h > 2) mal.push(`${a[0]} ✕ ${b[0]} (${w}×${h})`); } return { mal, hay: L.filter((x) => /^(mío|nave|logro|ficha|indicación|cine)/.test(x[0])).map((x) => x[0]) }; });
    const s = r.mal.join(' ; '), e = await est(), k = e + s + r.hay.join(); if (k !== antes) { antes = k; const t = ((Date.now() - t0) / 1000).toFixed(1); console.log(t, 's', e, s ? 'SE PISAN ' + s : 'nada se pisa', r.hay.length ? '· hay ' + r.hay.join(' | ') : ''); if (s) { malos++; if (n < 12) await foto('avisos-' + (n++)); } }
  }
  console.log(malos ? `${malos} veces se pisa algo` : 'todo bien: nada se pisa');
};
