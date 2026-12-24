// El ojo de buey, asomado y con planeta.   node t-ojo.mjs [prefijo] [raiz]
import { abrir, S } from './sesion.mjs'; const [,, pre = 'g', raiz = S + '/camarote'] = process.argv;
const s = await abrir({ raiz, pagina: 'completa.html?calidad=alta', w: 960, h: 540 }); const { p, foto } = s; const ev = (f, ...a) => p.evaluate(f, ...a);
await ev(() => { C.interact('ojo'); paso(70, 1 / 30, false); paso(2); }); await foto(pre + '0-asomado');
await ev(() => { const P = C._interno.planeta; P.sig = 0; paso(3, 1 / 30, false); for (let i = 0; i < 8; i++) { if (P.cfg?.[2]) break; P.t = P.dur; paso(1, 1 / 30, false); P.sig = 0; paso(2, 1 / 30, false); } P.t = P.dur * 0.5; paso(3, 1 / 30); }); await foto(pre + '1-planeta');
await ev(() => { const P = C._interno.planeta; P.t = P.dur * 0.36; paso(20, 1 / 30); }); await foto(pre + '2-planeta');
await ev(() => { C.interact(); paso(60, 1 / 30, false); ver(0.4, 1.6, -0.6, 0, 1.0, -3, 2); }); await foto(pre + '3-lejos');
console.log(s.errores); await s.cerrar();
