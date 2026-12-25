// Sala por sala, usa todo lo que se puede usar, hace una foto de lo que se abre y lo cierra con Esc. Sirve para repasar que los paneles se
// parecen entre sí y que todos se cierran. Los viajes y la litera se los salta (los repasan modos.cjs y camarote.cjs); con VIAJES=1, no.   SALAS=juegos,cine… elige.
//   node humo/visita.cjs <url> --preset medio --ancho 1720 --alto 720 --guion humo/guiones/usarlo-todo.cjs --out humo/visita-todo
module.exports = async ({ page, foto, pasos, espera }) => {
  let mal = 0; const di = (bien, que, extra = '') => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', que, extra); };
  const ev = (f, a) => page.evaluate(f, a), VIAJE = /universo|vuelo|atlas|cartograf|planetario|paseo|compuerta|lanzadera|a pie|rumbo|exterior|salir|^dormir/i;
  // solo se dibuja para la foto: entre medias la nave se mueve sin pintarse, y esto va diez veces más deprisa
  const pintar = si => ev(si => { const r = window.Malkevnia.renderer; r.__pinta ||= r.render; r.render = si ? r.__pinta : (s, c) => { s.updateMatrixWorld(); if (!c.parent) c.updateMatrixWorld(); }; }, si);
  await ev(() => window.Malkevnia.preparada); await pasos(3); await pintar(false);
  // qué hay a la vista por encima de la nave: los paneles que se abren, no el HUD
  const abierto = () => ev(() => { const M = window.Malkevnia; return { modal: !!M.modal, modo: M.modos.actual, usando: M.player?.sentado || M.player?.usando || null, pausa: !document.getElementById('pause').hidden, panel: !document.getElementById('panel').hidden, cama: M.extensiones?.camarote?.camarote?.ocupado || undefined }; });
  const salas = process.env.SALAS ? process.env.SALAS.split(',') : await ev(() => window.Malkevnia.layout.rooms.map(r => r.id));
  for (const s of salas) {
    const ir = () => ev(s => { const M = window.Malkevnia, p = M.layout.rooms.find(r => r.id === s).spawn; M.teleport(p.x, p.z, p.yaw); }, s);
    await ir(); await pasos(6);
    const cosas = await ev(s => { const r = window.Malkevnia.rooms[s]; return window.__nave.interact.map((i, n) => ({ n, x: i.x, z: i.z, que: String(typeof i.label === 'function' ? i.label() : i.label) })).filter(i => i.x >= r.x0 && i.x <= r.x1 && i.z >= r.z0 && i.z <= r.z1)
      .concat(s === 'camarote' ? window.Malkevnia.extensiones.camarote.camarote.objetivos.map(o => ({ id: o.id, que: String(o.etiqueta) })) : []); }, s);   // el camarote sabe él solo qué hay bajo la mira
    console.log(`     ${s}: ${cosas.map(c => c.que).join(' · ')}`);
    for (const c of cosas) {
      if (VIAJE.test(c.que) && !process.env.VIAJES) continue;
      const nombre = `${s}-${(c.id ? c.id + ' ' : '') + c.que}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 46);
      const error = await ev(({ n, id }) => { try { if (id) { window.Malkevnia.extensiones.camarote.camarote.interact(id); return null; } const i = window.__nave.interact[n]; window.Malkevnia.teleport(i.x, i.z, window.Malkevnia.player.yaw); i.run(); return null; } catch (e) { return String(e.stack || e).slice(0, 200); } }, c);
      for (let k = 0; k < (c.id ? 22 : 10); k++) { await pasos(2); await espera(90); }
      const a = await abierto(); await pintar(true); await pasos(2); await foto(nombre); await pintar(false);
      for (let k = 0; k < 6; k++) { const e = await abierto(); if (!e.modal && !e.pausa && !e.panel && !e.cama && e.modo === 'nave') break; if (e.pausa) await ev(() => document.getElementById('resume').click()); else await page.keyboard.press('Escape'); for (let j = 0; j < (e.cama ? 24 : 6); j++) { await pasos(1); await espera(90); } }
      const d = await abierto(); di(!error && !d.modal && !d.panel && !d.cama && d.modo === 'nave', `${s} · ${c.que}`, JSON.stringify({ a, d, ...(error && { error }) }));
      await ir(); await pasos(3);
    }
  }
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};
