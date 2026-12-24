// La calidad automática dentro de la nave: en qué nivel empieza, qué se mide, qué queda apuntado y cómo se cambia a mano sin dejar la
// pantalla en negro.   node humo/visita.cjs URL --preset auto --gpu "Intel UHD Graphics" --guion humo/guiones/calidad.cjs
module.exports = async ({ page, pasos, foto, seg, espera }) => {
  const estado = () => page.evaluate(async () => { const RP = await import(new URL('modulos/rendimiento/rendimiento.js', document.baseURI).href), M = window.Malkevnia, i = RP.detect(M.renderer); return JSON.stringify({ gpu: i.gpu, motivo: i.motivo, recomendado: i.recomendado, nivel: RP.ajustes().nombre, escala: RP.escala(), sombras: RP.ajustes().sombras, programas: M.renderer.info.programs.length, apuntado: localStorage.getItem('malkevnia.equipo.v2') }); });
  console.log(seg(), 'medidas', await page.evaluate(async () => JSON.stringify((await window.Malkevnia.preparada)?.medidas)));
  console.log(seg(), await estado()); await foto('c-antes');
  if (process.env.SOLO) return;
  for (const n of (process.env.A || 'bajo').split(',')) {
    await page.evaluate(async n => { const RP = await import(new URL('modulos/rendimiento/rendimiento.js', document.baseURI).href); window.__ev.length = 0; RP.applyPreset(null, null, n); }, n);
    for (let i = 0; i < 6; i++) { await espera(400); await pasos(1); if (!i) await foto('c-cambiando-' + n); }
    await page.waitForFunction(() => !/Ajustando/.test(document.body.innerText), null, { timeout: 120000, polling: 500 }).catch(() => console.log('sigue «Ajustando»'));
    await pasos(4); await foto('c-' + n); console.log(seg(), n, await estado(), 'avisos:', await page.evaluate(() => [...document.querySelectorAll('#mk-toasts *')].map(e => e.textContent).filter(Boolean).slice(0, 4).join(' | ')));
  }
};
