// La nave no dibuja mientras el sueño tapa la pantalla (capa.js): ¿vuelve a dibujar salga como salga el capitán del sueño?   node n10-cortes.mjs [raiz]
import { abrirNave, S } from './nave.mjs'; const [,, raiz = S + '/n19'] = process.argv; let mal = 0;
for (const corte of ['hasta el final', 'Esc', 'ir a otra sala', 'desmontar', 'toque']) {
  const N = await abrirNave({ raiz, pagina: 'index.html?intro=0', solo: ['camarote'], preset: 'bajo', w: 320, h: 180 }), { ev, pasos, p, ir } = N;
  for (let i = 0; i < 900 && !(await ev(() => window.Malkevnia.diagnostico?.arranque?.some((a) => a.fase === 'lista'))); i++) { await pasos(1); await p.waitForTimeout(50); } await N.embarcar(); await ir(48, 4.9, 0, -0.42, 3);
  const cuadros = async (n) => { const a = await ev(() => window.Malkevnia.renderer.info.render.frame); await pasos(n); return (await ev(() => window.Malkevnia.renderer.info.render.frame)) - a; }, hasta = async (f, n = 1500) => { for (let i = 0; i < n; i += 15) { if (await ev(f)) return i; await pasos(15, false); } return -1; };
  const antes = await cuadros(6); await ev(() => window.Malkevnia.extensiones.camarote.dormir('estrellas')); await hasta(() => window.__ev.some((e) => e[0] === 'sleep' && e[1].phase === 'dream')); await pasos(70, false); const durante = await cuadros(6);
  if (corte === 'Esc') await p.keyboard.press('Escape'); if (corte === 'toque') await p.mouse.click(160, 90); if (corte === 'ir a otra sala') { await ev(() => (window.Malkevnia.irASala || window.Malkevnia.goRoom)('biblioteca')); await p.waitForTimeout(900); } if (corte === 'desmontar') await ev(() => window.Malkevnia.extensiones.camarote.dispose());
  const n = await hasta(() => window.__ev.some((e) => e[0] === 'sleep' && e[1].phase === 'wake')); await pasos(3); const despues = await cuadros(6), bien = antes > 0 && durante === 0 && despues > 0; if (!bien) mal++;
  console.log(corte.padEnd(16), 'dibujos por 6 pasos: antes', antes, '· soñando', durante, '· después', despues, '· despierta a los', n, bien ? 'BIEN' : 'MAL'); await N.b.close(); N.srv.close();
}
console.log(mal ? 'MAL: ' + mal : 'BIEN');
