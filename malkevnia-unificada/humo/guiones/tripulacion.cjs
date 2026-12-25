// Tripulación: dónde está cada personaje, qué cuesta y qué dice al hablarle.
module.exports = async ({ page, foto, pasos, espera, info, seg }) => {
  await pasos(6); await espera(300); await pasos(6);
  const estado = await page.evaluate(() => { const t = window.Malkevnia.tripulacion; return t ? JSON.stringify(t.estado()) : 'SIN tripulación'; });
  console.log(seg(), 'estado', estado.slice(0, 1800));
  const lista = await page.evaluate(() => (window.Malkevnia.tripulacion?.personajes || []).map(p => { const r = p.root || p.modelo?.root; return { id: p.id || p.tipo, x: p.x ?? r?.position?.x, z: p.z ?? r?.position?.z, sala: p.sala }; }));
  console.log(seg(), 'personajes', JSON.stringify(lista));
  // las dos camas de Sputnik están en salas que su módulo esconde mientras el capitán está lejos, como al cargar: tiene que encontrarlas igual
  const camas = await page.evaluate(() => { const c = window.Malkevnia.extensiones?.tripulacion?.crew; return c ? Object.fromEntries(c.puntos.filter(p => p.y > 0).map(p => [p.id, p.soporte])) : {}; });
  for (const id of ['cama-reactor', 'litera']) console.log(seg(), camas[id] ? 'ok' : 'FALLO', 'Sputnik puede dormir en', id);
  for (const p of lista.slice(0, 5)) {
    if (!Number.isFinite(p.x)) continue;
    // a 2,2 m, mirando hacia el personaje, desde el centro de su sala
    await page.evaluate(({ x, z }) => { const M = window.Malkevnia; const r = Object.values(M.rooms).find(r => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) || M.rooms.pasillo; let dx = r.cx - x, dz = r.cz - z; const d = Math.hypot(dx, dz) || 1; dx = d < .3 ? 0 : dx / d; dz = d < .3 ? 1 : dz / d; const px = x + dx * 2.2, pz = z + dz * 2.2; M.teleport(px, pz, Math.atan2(px - x, pz - z)); M.player.pitch = -.12; }, p);
    await pasos(6); await espera(100); await pasos(2);
    const i = await info();
    console.log(seg(), p.id, JSON.stringify(i), await page.evaluate(() => document.getElementById('prompt')?.hidden === false ? document.getElementById('prompt').textContent.trim() : '—'));
    await foto('crew-' + p.id);
  }
};
