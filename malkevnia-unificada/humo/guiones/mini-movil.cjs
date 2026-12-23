// ¿Se ve el plano en móvil? Caja, estilo y contenido de #mini.
module.exports = async ({ page, foto, pasos, espera }) => {
  await pasos(4); await espera(500); await pasos(4);
  console.log(await page.evaluate(() => { const m = document.getElementById('mini'); const c = getComputedStyle(m); const f = e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(','); };
    return JSON.stringify({ html: m.outerHTML.slice(0, 600), display: c.display, vis: c.visibility, op: c.opacity, caja: f(m), hijos: [...m.querySelectorAll('*')].slice(0, 12).map(e => [e.tagName, e.className?.baseVal ?? e.className, f(e), getComputedStyle(e).display]) }, null, 1); }));
  await foto('movil-puente');
};
