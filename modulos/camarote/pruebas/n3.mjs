// La nave unificada con todas las extensiones.  node n3.mjs <preset> <prefijo> <pc|movil> <vistas|siesta>
import { abrirNave, S } from './nave.mjs';
const [,, preset = 'medio', pre = 'n3', donde = 'pc', parte = 'vistas'] = process.argv, movil = donde === 'movil';
const N = await abrirNave({ raiz: process.env.NAVE || S + '/n18', preset, movil, pagina: 'index.html?intro=0', w: +(process.argv[6] || 800), h: Math.round(+(process.argv[6] || 800) * 9 / 16) }); const { ev, pasos, foto, ir } = N;
for (let i = 0; i < 900 && !(await ev(() => window.Malkevnia.diagnostico?.arranque?.some((a) => a.fase === 'lista'))); i++) { await pasos(1); await N.p.waitForTimeout(100); }   // desde la 1.7 la nave prepara las salas antes de dejar embarcar
console.log(N.seg(), 'lista'); await N.embarcar();
const est = () => ev(() => { const M = window.Malkevnia, C = M.extensiones.camarote?.camarote, pr = document.getElementById('prompt'); return JSON.stringify({ modo: C?.modo, montado: C?.montado, x: +M.player.x.toFixed(2), z: +M.player.z.toFixed(2), ojo: M.player.eye, aviso: pr.hidden ? null : pr.textContent, sala: M.lastRoom?.id }); });
const hasta = async (f, n = 900) => { for (let i = 0; i < n; i += 12) { if (await ev(f)) return i; await pasos(12, false); } return -1; };
await ir(48, 8.2, 0, -0.12, 2);
console.log(N.seg(), 'montado', await hasta(() => !!window.Malkevnia.extensiones.camarote?.camarote?.montado && !!window.Malkevnia.scene.getObjectByName('camarote:raiz')?.parent), await est());
if (parte === 'vistas') {
  await pasos(20, false); await pasos(3); await foto(pre + '-entrada');
  for (const [n, v] of Object.entries({ litera: [48.3, 4.9, 0.05, -0.42], escritorio: [46.2, 4.3, 0.42, -0.2], puerta: [48.2, 3.7, Math.PI + 0.15, -0.05], balda: [50.3, 3.5, -0.05, -0.12] })) { await ir(...v, 1); await pasos(6, false); await pasos(2); await foto(pre + '-' + n); }
  console.log(N.seg(), await est());
} else {
  await ir(48.3, 4.9, 0.05, -0.42, 2);
  await ev(() => window.Malkevnia.extensiones.camarote.dormir('estrellas')); console.log(N.seg(), 'sueño', await hasta(() => window.__ev.some((e) => e[0] === 'sleep' && e[1].phase === 'dream')), await est()); await pasos(150, false); await pasos(1); await foto(pre + '-sueno');
  await ev(() => window.Malkevnia.extensiones.camarote.camarote.despertar()); console.log(N.seg(), 'tumbado', await hasta(() => window.Malkevnia.extensiones.camarote.camarote.modo === 'tumbado'), await est()); await pasos(2); await foto(pre + '-tumbado');
  await ev(() => window.Malkevnia.extensiones.camarote.camarote.levantarse()); console.log(N.seg(), 'libre', await hasta(() => window.Malkevnia.extensiones.camarote.camarote.modo === 'libre'), await est()); await pasos(3); await foto(pre + '-pie');
}
await N.fin();
