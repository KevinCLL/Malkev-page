// La manta de cerca, desde donde se queda el capitán.   node t-tela2.mjs <prefijo> [raiz] [calidad]
import { abrir, S } from './sesion.mjs';
const [,, pre = 'q', raiz = S + '/camarote', c = 'alta'] = process.argv;
const s = await abrir({ raiz, pagina: `completa.html?calidad=${c}`, w: 1100, h: 620 }); const { p, foto } = s;
await p.evaluate('ver(0.3,1.62,-0.95,0.45,0.5,-2.9)'); await p.evaluate('paso(2,1/60,true)'); await foto(`${pre}-tela-cerca`);
await p.evaluate('ver(1.0,1.25,-1.35,0.3,0.55,-2.9)'); await p.evaluate('paso(2,1/60,true)'); await foto(`${pre}-tela-lado`); console.log(s.errores); await s.cerrar();
