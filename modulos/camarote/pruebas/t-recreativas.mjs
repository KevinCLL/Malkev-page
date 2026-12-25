// Las recreativas dentro de la nave: sus juegos no se empiezan a crear hasta que la nave está lista, sentarse antes funciona y quitarlas antes no deja nada colgado.
//   NAVE=<nave> node t-recreativas.mjs [normal,sentarse,quitar]      foto: s-<caso>.png
import { abrirNave, S } from './nave.mjs';
const casos = (process.argv[2] || 'normal,sentarse,quitar').split(','), marca = process.argv[3] || 'n'; let mal = 0; const di = (ok, t) => { console.log(ok ? '  bien ·' : '  MAL ·', t); if (!ok) mal++; };
for (const caso of casos) {
  console.log('==', caso);
  // se apunta cuándo se crea cada juego: el primer lienzo que pide cada uno al crearse no dice nada, así que se mira `preparada` de cada máquina en cada aviso de la nave
  const N = await abrirNave({ raiz: process.env.NAVE, pagina: 'index.html?intro=0', preset: 'bajo', w: 960, h: 540, solo: ['recreativas'],
    extra: () => addEventListener('malkevnia:loaded', () => { const M = window.Malkevnia, s = M.extensiones.recreativas?.sala; window.__R = { alCargar: s?.maquinas.map((m) => m.juego.preparada) };
      queueMicrotask(() => { window.__R.hayPromesa = !!M.preparada; M.preparada?.then(() => { window.__R.alEstar = s.maquinas.map((m) => m.juego.preparada); window.__R.t = performance.now(); }); s.preparada.then(() => { window.__R.alAcabar = s.maquinas.map((m) => m.juego.preparada); window.__R.t2 = performance.now(); }); }); }) });
  const { ev, pasos, foto } = N, cuenta = (l) => (l ? l.filter(Boolean).length : '—');
  if (caso === 'sentarse') { await ev(() => { window.Malkevnia.extensiones.recreativas.jugar('pulsar'); }); await pasos(3, false); console.log('  sentado:', JSON.stringify(await ev(() => { const s = window.Malkevnia.extensiones.recreativas.sala, m = s.maquinas.find((x) => x.id === 'pulsar'); return { creado: m.juego.preparada, estado: m.juego.state, otras: s.maquinas.filter((x) => x !== m && x.juego.preparada).length }; }))); }
  if (caso === 'quitar') { const r = await ev(async () => { const s = window.Malkevnia.extensiones.recreativas.sala; const espera = Promise.race([s.preparada.then(() => 'cumplida'), new Promise((r) => setTimeout(r, 3000, 'colgada'))]); window.Malkevnia.extensiones.recreativas.dispose(); return { espera: await espera, creados: s.maquinas.filter((m) => m.juego.preparada).length }; }); di(r.espera === 'cumplida' && r.creados === 0, JSON.stringify(r)); await pasos(20, false); await N.p.waitForTimeout(3000); di(!(await ev(() => window.Malkevnia.extensiones.recreativas.sala?.maquinas?.some((m) => m.juego.preparada))), 'después no crea ninguno'); di(![...N.avisos.keys()].some((t) => /excepción|error/.test(t)), 'sin errores'); await N.fin(); continue; }
  for (let i = 0; i < 600 && !(await ev(() => window.__R?.t2)); i++) { await pasos(1, false); await N.p.waitForTimeout(60); }
  const R = await ev(() => window.__R); console.log(`  creados al cargar ${cuenta(R.alCargar)} · al estar lista ${cuenta(R.alEstar)} · al acabar ${cuenta(R.alAcabar)} · ${((R.t2 - R.t) / 1000).toFixed(1)} s después`);
  if (caso === 'normal') di(cuenta(R.alCargar) === 0 && cuenta(R.alEstar) === 0 && cuenta(R.alAcabar) === 6, 'ninguno antes de tiempo y los seis al acabar');
  if (caso === 'sentarse') { di(cuenta(R.alAcabar) === 6, 'las otras cinco también'); await pasos(40, false); await foto(`s-${marca}-sentarse`); console.log('  estado', await ev(() => window.Malkevnia.extensiones.recreativas.sala.maquinas.find((x) => x.id === 'pulsar').juego.state)); await ev(() => window.Malkevnia.extensiones.recreativas.salir()); await pasos(40, false); }
  else { await N.embarcar(); const r = await ev(() => { const M = window.Malkevnia, r = M.rooms.recreativa; return { x: (r.x0 + r.x1) / 2, z: r.z1 - 1.2 }; }); await N.ir(r.x, r.z, 0, -0.05, 6); await pasos(20, false); await pasos(1); await foto(`s-${marca}-normal`); }
  di(![...N.avisos.keys()].some((t) => /excepción|^error|averiado/.test(t)), 'sin errores'); await N.fin();
}
console.log(mal ? `MAL: ${mal}` : 'BIEN'); process.exitCode = mal ? 1 : 0;
