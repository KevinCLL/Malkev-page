// La nave unificada con todas las extensiones: el camarote con su cuerpo, su gato y su siesta.  node n3.mjs <preset> <prefijo> [movil]
import { abrirNave, S } from './nave.mjs';
const [,, preset = 'medio', pre = 'n3', movil = ''] = process.argv;
const N = await abrirNave({ raiz: S + '/unif2', preset, movil: !!movil, w: 800, h: 450 }); const { ev, pasos, foto, ir, p } = N;
await N.embarcar();
const est = () => ev(() => { const M = window.Malkevnia, C = M.extensiones.camarote?.camarote, pr = document.getElementById('prompt'); return JSON.stringify({ modo: C?.modo, montado: C?.montado, x: +M.player.x.toFixed(2), z: +M.player.z.toFixed(2), ojo: M.player.eye, aviso: pr.hidden ? null : pr.textContent, sala: M.lastRoom?.id, cuerpo: M.cuerpo?.grupo?.visible ?? M.cuerpo?.visible ?? null }); });
const hasta = async (f, n = 600) => { for (let i = 0; i < n; i += 12) { if (await ev(f)) return i; await pasos(12, false); } return -1; };
await ir(48, 8.2, 0, -0.12, 3);
console.log(N.seg(), 'montado', await hasta(() => !!window.Malkevnia.extensiones.camarote?.camarote?.montado && !!window.Malkevnia.scene.getObjectByName('camarote:raiz')?.parent), await est()); await pasos(6); await foto(pre + '-entrada');
await ir(48.3, 4.9, 0.05, -0.5, 6); console.log(await est()); await foto(pre + '-litera');
console.log('gato', await ev(() => { const M = window.Malkevnia, o = []; M.scene.traverse((n) => { if (/sputnik|gato/i.test(n.name || '')) { const v = new M.THREE.Vector3(); n.getWorldPosition(v); if (o.length < 6) o.push([n.name, +v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]); } }); return JSON.stringify(o); }));
await ev(() => window.Malkevnia.extensiones.camarote.dormir('estrellas')); console.log('sueño', await hasta(() => window.__ev.some((e) => e[0] === 'sleep' && e[1].phase === 'dream')), await est()); await foto(pre + '-sueno');
await ev(() => window.Malkevnia.extensiones.camarote.camarote.despertar()); console.log('tumbado', await hasta(() => window.Malkevnia.extensiones.camarote.camarote.modo === 'tumbado'), await est()); await foto(pre + '-tumbado');
await ev(() => window.Malkevnia.extensiones.camarote.camarote.levantarse()); console.log('libre', await hasta(() => window.Malkevnia.extensiones.camarote.camarote.modo === 'libre'), await est()); await pasos(3); await foto(pre + '-pie');
await N.fin();
