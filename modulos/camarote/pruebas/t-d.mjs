import { abrir } from './sesion.mjs';
const s = await abrir({ pagina: 'completa.html?calidad=baja&nave=1' }); const { p, foto } = s; const ev = (f) => p.evaluate(f), av = (seg, dib = false) => ev(`paso(${Math.round(seg * 30)}, 1/30, ${dib})`), dor = (ms) => new Promise((r) => setTimeout(r, ms));
await ev('addEventListener("keydown",e=>{ if (C.ocupado && C.tecla(e)) e.stopImmediatePropagation(); },true); player.x=-1.2;player.z=-1.2;paso(2); C.interact("terminal")'); await av(1.3);
const orden = async (t) => { await p.keyboard.type(t); await p.keyboard.press('Enter'); await av(1.2); };
await orden('ayuda'); await av(0.05, true); await foto('a1-terminal'); await orden('luz lectura'); console.log('luz', await ev('C.luz')); await orden('cafe'); console.log('café', await ev('C._interno.taza.nivel')); await av(0.05, true); await foto('a2-terminal-luz');
await orden('sala puente'); await av(1.5); console.log('sala', await ev('[C.modo, JSON.stringify(eventos.slice(-4))]'));
await ev('eventos.length=0;C.interact("terminal")'); await av(1.2); await orden('dormir'); await dor(1000); await av(1.4); console.log('dormir', await ev('[C.modo, JSON.stringify(eventos)]'));
console.log('errores', s.errores); await s.cerrar();
