import { abrir } from './sesion.mjs';
const quieto = process.argv[2] === 'quieto';
const s = await abrir({ pagina: 'completa.html?calidad=media', quieto }); const { p, foto } = s; const ev = (f) => p.evaluate(f), av = (seg, dib = false) => ev(`paso(${Math.round(seg * 30)}, 1/30, ${dib})`), dor = (ms) => new Promise((r) => setTimeout(r, ms));
const tec = (code, key = code) => ev(`C.tecla({code:${JSON.stringify(code)},key:${JSON.stringify(key)},preventDefault(){}})`), fin = async (n) => { await av(0.05, true); await dor(450); await foto(n); };
const aviso = () => ev('document.querySelector(".cmr-aviso").textContent');
if (quieto) {
  await ev('player.x=0.2;player.z=-0.6;paso(1);C.interact("cama")'); let n = 0; while (await ev('C.modo') === 'durmiendo' && n++ < 40) { await av(1); if (n === 6) { await dor(200); await foto('b9-quieto-sueno'); } } console.log('quieto: sueño entero', n, 's', await ev('[C.modo, JSON.stringify(eventos)]')); await av(0.2, true); await dor(200); await foto('b9-quieto'); await tec('KeyE', 'e'); await av(2); console.log(await ev('[C.modo, player.seated, player.x, player.z, player.yaw]'), 'errores', s.errores); await s.cerrar(); process.exit(0);
}
// taza
await ev('player.x=-1.4;player.z=-1.9;player.yaw=0;player.pitch=-0.35;paso(2)'); await ev('C.interact("taza")'); await av(1.15); await fin('b1-sorbo'); await av(1.6); console.log('sorbo', await aviso(), await ev('C._interno.taza.nivel')); for (let i = 0; i < 3; i++) { await ev('C.interact("taza")'); await av(2.6); } console.log('tras 4', await aviso(), await ev('C._interno.taza.nivel')); await ev('C.interact("taza")'); await av(1); await fin('b2-vertido'); await av(3); console.log('nivel', await ev('C._interno.taza.nivel'));
// dado
await ev('C.interact("dado")'); await av(0.4); await fin('b3-dado'); await av(1.4); console.log('dado', await aviso(), await ev('C._interno.dado.valor'));
// interruptor
for (let i = 0; i < 3; i++) { await ev('C.interact("interruptor")'); await av(1.5); await ev('ver(1.8,1.65,2.9,-1,1.1,-2.5)'); await av(0.05, true); await foto('b4-luz' + i); console.log('luz', await ev('C.luz'), await aviso()); }
// butaca y ojo de buey
await ev('player.eye=undefined;player.x=2.6;player.z=1.6;player.yaw=-1;player.pitch=0;paso(1);C.interact("butaca")'); await av(1.6); await fin('b5-butaca'); await ev('player.yaw+=1.2;player.pitch=-0.4;paso(2)'); await fin('b6-butaca-mira'); await tec('KeyE', 'e'); await av(1.1); console.log('butaca', await ev('[C.modo, player.x, player.z, player.yaw, player.eye]'));
await ev('player.x=0;player.z=0;player.yaw=0;paso(1);C.interact("ojo")'); await av(5.5); await fin('b7-ojo'); await av(12); await fin('b8-planeta'); await tec('KeyE', 'e'); await av(1.6); console.log('ojo', await ev('[C.modo, player.x, player.z]'));
for (const id of ['manta', 'hervidor', 'flexo', 'monstera', 'potus', 'gorra', 'maqueta', 'amatista', 'baul', 'armario', 'libro', 'puerta']) { const r = await ev(`C.interact("${id}")`); await av(0.4); console.log(id, r, await aviso()); }
// saltar el sueño con un clic y con E; teletransporte a medias
await ev('eventos.length=0;player.x=0.2;player.z=-0.6;paso(1);C.interact("cama")'); let n = 0; while (!(await ev('eventos.some(e=>e[1]?.phase==="dream")')) && n++ < 60) await av(0.5); await av(1); await p.mouse.click(300, 300); await av(4.2); console.log('salto con clic', n, await ev('[C.modo, JSON.stringify(eventos)]')); await tec('KeyE', 'e'); await av(3);
await ev('eventos.length=0;C.interact("cama")'); await av(4); await ev('player.x=-20;player.z=30'); await av(0.1); console.log('teletransporte a medias', await ev('[C.modo, player.seated, player.x, player.z, player.eye, JSON.stringify(eventos), document.querySelector(".cmr-parpados").className]'));
console.log('errores', s.errores); await s.cerrar();
