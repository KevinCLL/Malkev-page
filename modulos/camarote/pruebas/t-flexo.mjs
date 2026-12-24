import { abrir } from './sesion.mjs';
const s = await abrir({ pagina: 'completa.html?calidad=media', w: 960, h: 540 }); const { p, foto } = s; const ev = (f, ...a) => p.evaluate(f, ...a);
console.log(await ev(() => C.interact('terminal'))); await ev(() => paso(80, 1 / 30)); await foto('f0-terminal');
await ev(() => C.interact()); await ev(() => paso(60, 1 / 30));
console.log(await ev(() => ver(-2.7, 1.62, -1.6, -2.7, 1.0, -3.4, 4))); await foto('f1-escritorio');
console.log(await ev(() => ver(-3.0, 1.5, -2.5, -3.1, 0.9, -3.4, 4))); await foto('f2-cerca');
console.log(await ev(() => ver(-0.4, 1.62, -0.6, -2.9, 1.1, -3.6, 4))); await foto('f3-lado');
console.log(s.errores); await s.cerrar();
