// node hechos.mjs [semillas…]: lo que hay de verdad en cada destino, para contrastar los textos
const { systemSpec } = await import('./modulos/sistemas-estelares/generador.js'); const { DESTINOS } = await import('./modulos/sistemas-estelares/destinos.js');
const l = process.argv.length > 2 ? process.argv.slice(2).map((semilla) => ({ semilla })) : DESTINOS;
for (const d of l) { const s = systemSpec(d.semilla);
  console.log(`\n■ ${d.semilla} · ${d.titulo ?? ''} — ${d.texto ?? ''} ${d.llegada ? JSON.stringify(d.llegada) : ''}`);
  console.log(`  ${s.nombre} | ${s.arquitectura} | ${s.estrellas.map((e) => `${e.id} ${e.clase} "${e.nombre}"${e.flags.nebulosa ? ' neb:' + e.flags.nebulosa : ''}${e.flags.discoAcrecion ? ' disco' : ''}`).join(' + ')} | ${s.entorno.tipo} | ${s.planetas.length} planetas, ${s.totalLunas} lunas | civ ${s.civilizacion.nivelMax} ${s.civilizacion.planetaPrincipal ?? ''} | cinturones ${s.cinturones.map((c) => c.tipo).join(',')} | anomalías ${s.anomalias.map((a) => a.nombre + (a.planeta ? `(${a.planeta})` : '')).join(', ')} | rarezas ${s.rarezas}`);
  console.log('  ' + s.planetas.map((p) => `${p.id} ${p.nombre}: ${p.meta.descripcionTipo ?? p.tipoNombre} r${p.radio}${p.anillos ? ' anillos' : ''} L${p.lunas}${p.civilizacion ? ' civ' + p.civilizacion.nivel : ''}${p.multiple ? ' [' + p.multiple.modo + ' ' + p.multiple.miembros.map((m) => m.tipo) + ']' : ''}`).join('; '));
}
