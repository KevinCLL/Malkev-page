// Cuánto cuesta (ms de CPU) rehacer la luz rebotada con todo montado, y cuánto las fotos de los reflejos.
module.exports = async ({ page, pasos }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(3);
  console.log(JSON.stringify(await page.evaluate(async () => {
    const mo = window.Malkevnia.extensiones.iluminacion.pipeline.motor, r = {}; let t = performance.now(); mo.escanear(); r.escanear = Math.round(performance.now() - t); r.nuevas = mo.estado.nuevos;
    const p = mo.hornear(); let n = 0, peor = 0; t = performance.now(); while (mo.sondas.horneando) { const a = performance.now(); mo.sondas.avanzar(14); peor = Math.max(peor, performance.now() - a); n++; await new Promise(r => setTimeout(r, 0)); }
    r.hornear = Math.round(performance.now() - t); r.trozos = n; r.peorTrozo = Math.round(peor); await p; r.nuevasDespues = mo.estado.nuevos; r.fotos = mo.reflejos.pendientes; return r;
  })));
};
