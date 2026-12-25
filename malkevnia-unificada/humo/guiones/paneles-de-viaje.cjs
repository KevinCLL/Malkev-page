// Abre un viaje y fotografía sus paneles uno a uno, para comparar letras, botones y sitios con los del resto de la nave. Avisa si algo tapa «Volver a la nave».
//   MODO=atlas|orbitas|sistema|universo|vuelo   SUF=<coletilla de las fotos>
// [nombre, qué se pulsa, si se pone encima de todo a propósito]
const PANELES = {
  atlas: [['ficha', '.mx-pestanas button:nth-child(1)'], ['mandos', '.mx-pestanas button:nth-child(2)'], ['catalogo', '.mx-cat-abrir', true]],
  orbitas: [['eclipses', 'Eclipses'], ['capas', 'Capas'], ['ficha', '.mkor .ls li:nth-child(3)>button']],
  sistema: [['destinos', '[data-act="destinos"]', true], ['capas', '[data-act="capas"]'], ['ficha', '.mkv-carto .sys li:nth-child(3) button']],
  universo: [['ficha', '[data-k="more"]']],
  vuelo: [],
};
module.exports = async ({ page, foto, pasos, espera, movil }) => {
  const modo = process.env.MODO || 'atlas', suf = process.env.SUF || (movil ? 'movil' : ''), ev = (f, a) => page.evaluate(f, a);
  let mal = 0; const di = (bien, que, extra = '') => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', que, extra); };
  await ev(m => { if (m === 'universo') window.Malkevnia.openUniverse(); else window.Malkevnia.bus.emit('destino', { modo: m }); }, modo);
  for (let i = 0; i < 300 && !(await ev(m => window.Malkevnia.modos.actual === m && (m === 'universo' ? getComputedStyle(document.getElementById('fade')).opacity < .5 : !!window.Malkevnia.modos.instancia), modo)); i++) { await pasos(1); await espera(120); }
  await ev(() => { document.getElementById('fade').style.opacity = 0; });
  for (let k = 0; k < 14; k++) { await pasos(1); await espera(80); }
  for (let i = 0; i < 200 && await ev(() => { const l = document.querySelector('.mkv-carto .loading'); return l && +getComputedStyle(l).opacity > .05; }); i++) { await pasos(1); await espera(100); }   // la cartografía trae su propia cortina, hasta que tiene el cielo entero
  await espera(900); await ev(() => document.querySelectorAll('.lg-aviso').forEach(a => a.remove()));
  /** Qué hay encima de «Volver», y qué botones a la vista se pisan entre sí. */
  const repaso = () => ev(() => {
    const seVe = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility === 'visible' && +s.opacity > .1 && !e.closest('[inert],[hidden]'); };
    const v = [...document.querySelectorAll('.mx-volver, .mk-volver, #uniWrap [data-k="exit"]')].find(seVe) || [...document.querySelectorAll('.mk-modo button, #uniWrap button')].filter(seVe).find(b => /volver a la nave/i.test(b.innerText + (b.getAttribute('aria-label') || ''))); let tapa = null;
    if (v) { const r = v.getBoundingClientRect(); for (const [fx, fy] of [[.1, .5], [.5, .5], [.9, .5], [.5, .15], [.5, .85]]) { const e = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy); if (e && !v.contains(e) && e !== v) tapa ||= e.className || e.tagName; } }
    const b = [...document.querySelectorAll('.mk-modo button, .mk-modo input, #uniWrap button')].filter(seVe).map(e => [e, e.getBoundingClientRect()]), pisan = [];
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { const [e, r] = b[i], [f, s] = b[j]; if (e.contains(f) || f.contains(e)) continue; const x = Math.min(r.right, s.right) - Math.max(r.left, s.left), y = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top); if (x > 3 && y > 3 && document.elementFromPoint(Math.max(r.left, s.left) + x / 2, Math.max(r.top, s.top) + y / 2)) pisan.push(`${(e.innerText || e.className).trim().slice(0, 22)} / ${(f.innerText || f.className).trim().slice(0, 22)}`); }
    const fuera = b.filter(([, r]) => r.left < -1 || r.right > innerWidth + 1).map(([e]) => (e.innerText || e.className).slice(0, 24));
    return { volver: v ? v.innerText.trim() : null, tapa, pisan: pisan.slice(0, 6), fuera: fuera.slice(0, 6) };
  });
  const mira = async (n, encima) => { const r = await repaso(); di((encima || (r.volver && !r.tapa)) && !r.fuera.length, `${modo} · ${n}`, JSON.stringify(r)); await foto(`${modo}-${suf}-${n}`); };
  await mira('abierto');
  for (const [n, s, encima] of PANELES[modo] || []) {
    const hay = await ev(s => { const b = /^[.#[]/.test(s) ? document.querySelector(s) : [...document.querySelectorAll('.mk-modo button')].find(b => b.textContent.trim() === s); if (!b || !b.getClientRects().length) return false; b.click(); return true; }, s);
    if (!hay) { console.log(`     ${n}: no tiene botón a este tamaño`); continue; }
    for (let k = 0; k < 5; k++) { await pasos(1); await espera(90); } await espera(400); await mira(n, encima);
    await page.keyboard.press('Escape'); await espera(200); await pasos(1);
    if (await ev(() => window.Malkevnia.modos.actual === 'nave')) { console.log('     Esc ha salido del viaje'); break; }
  }
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};
