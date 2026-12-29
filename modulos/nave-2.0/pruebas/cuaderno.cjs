// El diario, la misión y los logros de la historia, con partidas puestas a mano. Para humo/visita.cjs:  --guion pruebas/cuaderno.cjs
//   PASOS=0,1,2,7,13,medias,fin   qué partidas se prueban, por orden (medias: con la última empezada; fin: todo acabado)    TABLERO=0  sin abrir el tablero    PUENTE=0  sin ir al puente
module.exports = async ({ page, foto, pasos, espera, info }) => {
  const ORDEN = ['farolillo', 'paciencia', 'marea', 'cometa', 'polilla', 'lirio', 'errante', 'duermevela', 'nana', 'grulla', 'linterna', 'vigia', 'sextante']; let mal = 0;
  const di = (ok, t) => { if (!ok) mal++; console.log(ok ? '✓' : '✗', t); }, PRE = process.env.PRE || '';
  const ver = (x, z, y, p = 0) => page.evaluate(([x, z, y, p]) => { const M = window.Malkevnia; M.teleport(x, z, y); M.player.pitch = p; }, [x, z, y, p]);
  const anda = async ms => { const t = Date.now(); while (Date.now() - t < ms) { await pasos(1); await espera(30); } };
  const estado = () => page.evaluate(() => { const L = window.Malkevnia.logros, s = L.state; return { hist: L.list({ categoria: 'secretos' }).filter(l => /panel|trece|estante|punto-mas/.test(l.id)).map(l => l.id + (l.hecho ? '✓' : '')), mision: L.get('las-trece') && { hecho: L.get('las-trece').hecho, pasos: L.get('las-trece').pasos.map(p => `${p.id} ${p.progreso}/${p.objetivo}`) }, pin: s.pin, actual: L.currentMission()?.id, diario: s.diario.filter(e => /^historia:/.test(e.k)).map(e => `${e.nombre} · ${e.nota.length}`), total: L.summary().totalLogros, hechos: L.summary().logros }; });
  const pon = async (n, o = {}, mas = {}) => { await page.evaluate(p => { localStorage.setItem('malkevnia.historia.v1', JSON.stringify(p)); dispatchEvent(new StorageEvent('storage', { key: 'malkevnia.historia.v1' })); }, { v: 1, empezada: true, prologo: 2, caps: { ...Object.fromEntries(ORDEN.slice(0, n).map(id => [id, { fin: true, vuelta: 1, hechos: {} }])), ...mas }, pliegues: [], recuerdos: ORDEN.slice(0, n), cuarto: {}, vistos: {}, actual: null, titulo: null, final: false, t: Date.now(), ...o }); };
  const avisos = () => page.evaluate(() => [...document.querySelectorAll('.lg-aviso, .lg-toast, #toast, .toast')].filter(e => e.offsetParent && e.textContent.trim()).map(e => e.textContent.trim().replace(/\s+/g, ' ').slice(0, 120)));
  await ver(21.75, 12.6, 0.9); await pasos(6); const antes = await estado(); di(!antes.hist.length && !antes.mision && !antes.diario.length, 'antes de entrar no hay nada: ' + JSON.stringify(antes));
  for (const p of (process.env.PASOS || '0,1,7,13,medias,fin').split(',')) {
    if (p === '0') await pon(0, { prologo: 1 }); else if (p === 'fin') await pon(13, { final: true }, { casa: { fin: true, vuelta: 1 } }); else if (p === 'medias') await pon(13, { actual: 'casa' }, { casa: { fin: false, hechos: { llegada: 1 } } }); else await pon(+p);
    await anda(1500); await foto(`${PRE}aviso-${p}`); console.log('   avisos', JSON.stringify(await avisos())); await anda(4500); await foto(`${PRE}aviso-${p}b`); console.log('   avisos', JSON.stringify(await avisos()));
    const e = await estado(); console.log('   ', p, JSON.stringify(e)); const n = p === 'fin' || p === 'medias' ? 13 : +p, lineas = n + (p === 'fin');
    di(e.diario.length === lineas, `diario: ${e.diario.length} de ${lineas}`); di(e.diario.some(x => /merendar!/.test(x)) === (p === 'fin'), 'la última, solo si se ha estado'); di(e.hist.filter(x => x.endsWith('✓')).length === 1 + (n > 0) + (n > 6) + (p === 'fin'), 'logros: ' + e.hist.join(' ')); di(e.total === antes.total, `el total de logros no cambia: ${e.total}`);
    di(e.mision?.hecho === (n === 13), 'misión: ' + JSON.stringify(e.mision)); if (n < 13) di(e.pin === 'las-trece', 'misión fijada: ' + e.pin); const u = await page.evaluate(() => JSON.parse(localStorage.getItem('malkevnia.historia.panel'))); di((u.diario || []).length === lineas, 'apuntados: ' + JSON.stringify(u));
    // repetir la misma partida no repite nada
    const a = JSON.stringify(await estado()); await page.evaluate(() => dispatchEvent(new StorageEvent('storage', { key: 'malkevnia.historia.v1' }))); await anda(600); di(JSON.stringify(await estado()) === a, 'repetido, igual');
    if (process.env.TABLERO !== '0' && (p === '1' || p === 'fin' || p === '0')) { for (const t of ['misiones', 'logros', 'diario']) { await page.evaluate(t => { const x = window.Malkevnia.extensiones.logros; x.abrir(t, t === 'misiones' ? 'las-trece' : undefined); }, t); await anda(900); await foto(`${PRE}tablero-${p}-${t}`); if (t === 'logros') { await page.evaluate(() => [...document.querySelectorAll('.lg-tablero button')].find(e => /^Secretos/.test(e.textContent.trim()))?.click()); await anda(400); await foto(`${PRE}tablero-${p}-secretos`); } await page.evaluate(() => window.Malkevnia.extensiones.logros.tablero.close?.()); await anda(500); } }
  }
  if (process.env.PUENTE !== '0') {
    await ver(56.4, 14.6, 0.35, -0.12); await anda(1200); await foto(PRE + 'mesa'); await ver(57.4, 13.6, 0, -0.05); await anda(700); await foto(PRE + 'mesa-cerca'); await anda(2600); await foto(PRE + 'mesa-cerca-2'); await ver(55.9, 19.8, Math.PI / 2, 0.02); await anda(1400); await foto(PRE + 'vitrina');
    di(await page.evaluate(() => !!window.Malkevnia.scene.getObjectByName('un punto más')), 'hay un punto más');
  }
  console.log(mal ? 'FALLOS ' + mal : 'TODO BIEN');
};
