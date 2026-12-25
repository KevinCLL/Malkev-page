// La pantalla de la terminal dentro de la nave, con la luz de verdad: node t-cristal.mjs <nave> <calidad> <prefijo>
import { abrirNave } from './nave.mjs';
const [,, raiz, preset = 'alto', pre = 'cr'] = process.argv;
const N = await abrirNave({ raiz, pagina: 'index.html?intro=0', solo: ['iluminacion', 'camarote'], preset, w: 1280, h: 720 }), { ev, pasos, foto, ir, p } = N;
for (let i = 0; i < 900 && !(await ev(() => window.Malkevnia.diagnostico?.arranque?.some((a) => a.fase === 'lista'))); i++) { await pasos(1); await p.waitForTimeout(100); }   // la nave prepara las salas antes de dejar embarcar
console.log(N.seg(), 'lista'); await N.embarcar(); await ir(46.6, 4.0, 0.35, -0.1, 3);
await ev(() => { const c = document.querySelector('#hud, .hud'); if (c) c.style.visibility = 'hidden'; });
await pasos(4); await foto(pre + '-lejos');
await ev(() => window.Malkevnia.extensiones.camarote.camarote.interact('terminal')); await pasos(140, false); await p.waitForTimeout(300); await pasos(4); await foto(pre + '-terminal');
await p.keyboard.type('ayuda'); await p.keyboard.press('Enter'); await pasos(120, false); await p.waitForTimeout(300); await pasos(3); await foto(pre + '-ayuda');
console.log('avisos', JSON.stringify([...N.avisos])); await N.b.close(); N.srv.close();
