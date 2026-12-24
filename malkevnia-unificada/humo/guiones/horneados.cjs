// ¿Cuántas veces se rehace la luz rebotada y las fotos de los reflejos durante un paseo? Adelanta el reloj 45 ms por
// fotograma y va cambiando de sala. MIN=2 minutos de nave  CADA=8 segundos en cada sala
module.exports = async ({ page, pasos, seg }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(2);
  await page.evaluate(() => { const o = performance.now.bind(performance); let mas = 0; performance.now = () => o() + mas; window.__salta = ms => { mas += ms; }; });
  const total = +(process.env.MIN || 2) * 60, cada = +(process.env.CADA || 8), G = 45;
  const r = await page.evaluate(async ([total, cada, G]) => {
    const M = window.Malkevnia, mo = M.extensiones?.iluminacion?.pipeline?.motor, R = M.renderer, salas = M.layout.rooms, ev = [], t0 = performance.now();
    if (!mo) return ['sin iluminación'];
    let h = mo.sondas.horneando, f = mo.reflejos.pendientes, prog = R.info.programs.length, k = -1, malla = 0; const s = () => ((performance.now() - t0) / 1000).toFixed(1).padStart(6) + ' s';
    const nuevas = () => { let n = 0; M.scene.traverse(o => { if (o.isMesh) n++; }); return n; }; malla = nuevas();
    let fotos = 0, dibujos = 0, cuadros = 0, conFotos = 0;
    while ((performance.now() - t0) / 1000 < total) {
      const i = Math.floor((performance.now() - t0) / 1000 / cada); if (i !== k) { k = i; const q = salas[i % salas.length]; M.teleport(q.spawn.x, q.spawn.z, q.spawn.yaw); const n = nuevas(); ev.push(`${s()} ${q.id} · mallas ${n}${n !== malla ? ` (${n - malla > 0 ? '+' : ''}${n - malla})` : ''} · nuevas para la luz ${mo.estado.nuevos}`); malla = n; }
      window.__salta(G); await window.__pasos(1); cuadros++;
      if (mo.sondas.horneando !== h) { h = mo.sondas.horneando; ev.push(`${s()}    rebote ${h ? 'EMPIEZA' : 'acaba'} (nuevas ${mo.estado.nuevos})`); }
      const p = mo.reflejos.pendientes; if (p) conFotos++; if ((p > 0) !== (f > 0)) ev.push(`${s()}    fotos ${p ? 'EMPIEZAN: ' + p : 'acaban'}`); f = p;
      const n = R.info.programs.length; if (n > prog) ev.push(`${s()}    +${n - prog} programas: ${R.info.programs.slice(prog).map(x => x.name).join(', ')}`); prog = n;
    }
    ev.push(`cuadros ${cuadros}, con fotos pendientes ${conFotos}`); return ev;
  }, [total, cada, G]);
  console.log(r.join('\n'));
};
