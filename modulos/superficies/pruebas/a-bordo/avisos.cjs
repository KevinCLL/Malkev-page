// Dentro de la nave, los avisos que salen al aterrizar (los de la nave, los del planeta y los logros): cuáles coinciden y si se pisan entre ellos o con la interfaz.
// Guion de humo/visita.cjs, de la nave:  SEG=32 node visita.cjs <url de la nave> --ancho 1280 --alto 720 --preset bajo --guion <este fichero>
// En un móvil: TAM=390x844 y --movil. No pinta la escena, para que los fotogramas vayan a su ritmo de verdad; con PINTA=1 sí.
module.exports = async ({ page, foto, pasos, espera }) => {
  if (process.env.TAM) { const [width, height] = process.env.TAM.split('x').map(Number); await page.setViewportSize({ width, height }); await espera(400); await pasos(2); }
  await page.evaluate((q) => { window.__abre = window.Malkevnia.superficies.bajar(q); }, process.env.MUNDO || 'helado--ventisquero');
  const est = () => page.evaluate(() => window.Malkevnia.superficies.instancia?.superficie.estado); for (let i = 0; i < 400; i++) { await espera(60); await pasos(1); const e = await est(); if (e && e !== 'cargando') break; }
  if (!process.env.PINTA) await page.evaluate(() => { for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[f] = () => {}; });
  const t0 = Date.now(); let antes = '', n = 0, malos = 0; const lim = (+process.env.SEG || 45) * 1000;
  while (Date.now() - t0 < lim) {
    await pasos(1); const r = await page.evaluate(() => {
      const ve = (e) => e.getClientRects().length && e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && +getComputedStyle(e).opacity > 0.3; const L = [];
      const pon = (sel, n) => { for (const e of document.querySelectorAll(sel)) if (ve(e)) { const b = e.getBoundingClientRect(); L.push([n + ':' + e.textContent.trim().slice(0, 34), Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]); } };
      if (!document.querySelector('.sp-hud')?.classList.contains('sp-encine')) { pon('.sp-avisos > div', 'mío'); pon('.sp-prompt.sp-on', 'indicación'); pon('.sp-ficha.sp-on', 'ficha'); pon('.sp-raton.sp-on', 'ratón'); pon('.sp-ayu.sp-on', 'ayuda'); pon('.sp-cab', 'tarjeta'); pon('.sp-bru', 'brújula'); }
      else pon('.sp-cine > div', 'cine'); pon('#mk-toasts .mk-toast', 'nave'); pon('.lg-avisos > *', 'logro'); pon('.mk-salir', 'volver'); pon('.cm-root:not(.cm-off) .cm-btn', 'botón');
      const mal = []; for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) { const a = L[i], b = L[k], w = Math.min(a[3], b[3]) - Math.max(a[1], b[1]), h = Math.min(a[4], b[4]) - Math.max(a[2], b[2]); if (w > 2 && h > 2) mal.push(`${a[0]} ✕ ${b[0]} (${w}×${h})`); } return { mal, hay: L.filter((x) => /^(mío|nave|logro)/.test(x[0])).map((x) => x[0]) }; });
    const s = r.mal.join(' ; '), e = await est(), k = e + s + r.hay.join(); if (k !== antes) { antes = k; const t = ((Date.now() - t0) / 1000).toFixed(1); console.log(t, 's', e, s ? 'SE PISAN ' + s : 'nada se pisa', r.hay.length ? '· hay ' + r.hay.join(' | ') : ''); if (s) { malos++; if (n < 6) await foto('avisos-' + (n++)); } }
  }
  console.log(malos ? `${malos} veces se pisa algo` : 'todo bien: nada se pisa');
};
