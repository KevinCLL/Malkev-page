import { abrir } from './sesion.mjs';
const s = await abrir({ pagina: 'completa.html?calidad=media&nave=1' }); const { p, foto } = s; const ev = (f) => p.evaluate(f), av = (seg, dib = false) => ev(`paso(${Math.round(seg * 30)}, 1/30, ${dib})`), dor = (ms) => new Promise((r) => setTimeout(r, ms));
const tec = (code, key = code) => ev(`C.tecla({code:${JSON.stringify(code)},key:${JSON.stringify(key)},preventDefault(){}})`);
const fin = async (n) => { await av(0.05, true); await dor(500); await foto(n); };
// terminal
await ev('player.x=-1.2;player.z=-1.2;player.yaw=0.2;player.pitch=-0.1;player.eye=undefined;paso(2)');
console.log('terminal', await ev('C.interact("terminal")'), await ev('C.modo')); await av(1.3); await av(0.05, true);
for (const c of 'ayuda') await tec('Key' + c.toUpperCase(), c); await tec('Enter', 'Enter'); await av(0.3); await fin('a1-terminal');
for (const c of 'luz lectura') await tec('x', c); await tec('Enter', 'Enter'); await av(0.6); console.log('luz', await ev('C.luz')); await fin('a2-terminal-luz');
await tec('Escape', 'Escape'); await av(1.2); console.log('salida terminal', await ev('[C.modo, player.seated, player.x, player.z, player.eye, JSON.stringify(eventos)]'));
// comando dormir desde la terminal
await ev('eventos.length=0;C.interact("terminal")'); await av(1.2); for (const c of 'dormir') await tec('x', c); await tec('Enter', 'Enter'); await dor(1100); await av(1.2); console.log('dormir por terminal', await ev('[C.modo, JSON.stringify(eventos)]')); await ev('C.liberar()'); console.log('liberar', await ev('[C.modo, player.seated, player.eye, JSON.stringify(eventos.slice(-2))]')); await ev('C.iluminar("penumbra")');
// favorito
await ev('player.x=2.2;player.z=-1.6;player.yaw=0;player.pitch=0;player.eye=undefined;paso(3)'); const ids = await ev('C.objetivos.filter(q=>q.id.startsWith("fav:")).map(q=>q.id+"|"+q.etiqueta)'); console.log(ids);
await ev(`C.interact(${JSON.stringify(ids[0].split('|')[0])})`); await av(1.6); await fin('a3-favorito'); console.log(await ev('[C.modo, document.querySelector(".cmr-ficha").innerText]')); await tec('ArrowRight'); await tec('ArrowRight'); await tec('ArrowRight'); await tec('ArrowUp'); await av(0.6); await fin('a4-girado');
await tec('KeyE', 'e'); await av(1.6); console.log('soltado', await ev('[C.modo, player.seated, !!C._interno.mano, JSON.stringify(eventos.slice(-3))]'));
const lib = ids.find((i) => /fav:(?!.*(wind|crypt))/i.test(i) && /tomo/.test(i)) || ids[4]; await ev(`C.interact(${JSON.stringify(lib.split('|')[0])})`); await av(1.6); await fin('a5-tomo'); await ev('document.querySelectorAll(".cmr-btns button")[1]?.click()'); await av(2); console.log('ir a sala', await ev('[C.modo, JSON.stringify(eventos.slice(-3))]'));
// cuadros y corcho
for (const c of ['thalassa', 'ruta', 'plano', 'gelida', 'izaro']) { await ev('player.x=0.5;player.z=1;player.eye=undefined;paso(1)'); await ev(`C.interact("cuadro:${c}")`); await av(1.2); await fin('a6-' + c); await tec('KeyE', 'e'); await av(1); }
await ev('C.interact("corcho")'); await av(1.2); await fin('a7-corcho'); await tec('Escape', 'Escape'); await av(1); console.log('fin', await ev('[C.modo, player.seated, player.x, player.z]'));
console.log('errores', s.errores); await s.cerrar();
