// Funcional dentro de la nave unificada: dormir con E, terminal, plano a medias, pausa
import { abrirNave, S } from './nave.mjs';
const N = await abrirNave({ raiz: process.env.NAVE || S + '/n18', pagina: 'index.html?intro=0', solo: ['camarote'], preset: 'bajo', w: 640, h: 360 }); const { ev, pasos, foto, ir, p } = N;
for (let i = 0; i < 900 && !(await N.ev(() => window.Malkevnia.diagnostico?.arranque?.some((a) => a.fase === 'lista'))); i++) { await N.pasos(1); await N.p.waitForTimeout(100); } await N.embarcar();
const est = () => ev(() => { const M = window.Malkevnia, C = M.extensiones.camarote.camarote; return JSON.stringify({ modo: C.modo, sent: M.player.seated, x: +M.player.x.toFixed(2), z: +M.player.z.toFixed(2), ojo: M.player.eye, aviso: document.getElementById('prompt').hidden ? null : document.getElementById('prompt').textContent, sala: M.lastRoom?.id, pausa: !document.getElementById('pause').hidden, hud: document.getElementById('room').style.visibility, luz: +M.luces.find(l => l.sala === 'camarote').luz.intensity.toFixed(2) }); });
const hasta = async (f, n = 900) => { for (let i = 0; i < n; i += 15) { if (await ev(f)) return i; await pasos(15); } return -1; };
// ¿está montado ya? (la carga no espera más de 12 s)
console.log('montado', await hasta(() => window.Malkevnia.extensiones.camarote.camarote.montado && window.Malkevnia.scene.getObjectByName('camarote:raiz')?.parent ? true : false), await est());
await ir(48, 4.9, 0, -0.42, 3); console.log('ante la cama', await est());
await p.keyboard.press('KeyE'); await pasos(2); console.log('E', await est(), JSON.stringify(await ev(() => window.__ev.slice(-3))));
await ev(() => { window.__t0 = performance.now(); });
console.log('sueño a los', await hasta(() => window.__ev.some(e => e[0] === 'sleep' && e[1].phase === 'dream')), 'fotogramas', await est()); await foto('n2-sueno');
await p.keyboard.press('Escape'); await pasos(2); console.log('despierta a los', await hasta(() => window.Malkevnia.extensiones.camarote.camarote.modo === 'tumbado'), await est()); await foto('n2-tumbado');
await p.keyboard.press('KeyE'); console.log('de pie a los', await hasta(() => window.Malkevnia.extensiones.camarote.camarote.modo === 'libre'), await est()); await pasos(2); await foto('n2-pie'); console.log(await ev(() => [document.getElementById('mk-pildoras').textContent, document.getElementById('mk-toasts').textContent]));
// terminal con teclado de verdad y orden de ir a una sala
await ir(46.6, 4.0, 0.35, -0.1, 3); console.log('escritorio', await est()); await ev(() => window.Malkevnia.extensiones.camarote.camarote.interact('terminal')); await pasos(45); console.log('terminal', await est()); await p.keyboard.type('ir puente'); await p.keyboard.press('Enter'); await pasos(90); await p.waitForTimeout(900); await pasos(5); console.log('tras «ir puente»', await est(), JSON.stringify(await ev(() => window.__ev.slice(-4))));
// el plano se lleva al capitán mientras está sentado
await ir(48, 5, 0, 0, 3); await ev(() => window.Malkevnia.extensiones.camarote.camarote.interact('butaca')); await pasos(50); console.log('butaca', await est()); await ev(() => window.Malkevnia.goRoom ? window.Malkevnia.goRoom('biblioteca') : window.Malkevnia.irASala('biblioteca')); await p.waitForTimeout(900); await pasos(5); console.log('plano a medias', await est());
console.log(JSON.stringify(await ev(() => window.__ev.map(e => e[0] + (e[1]?.phase ? ':' + e[1].phase : '')).join(','))));
// desmontar
await ev(() => window.Malkevnia.extensiones.camarote.dispose()); await pasos(3); console.log('desmontado', await ev(() => JSON.stringify({ luz: window.Malkevnia.luces.find(l => l.sala === 'camarote').luz.intensity, dom: document.querySelectorAll('[class^=cmr-]').length, raiz: !!window.Malkevnia.scene.getObjectByName('camarote') })));
await N.fin();
