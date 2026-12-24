import { abrir } from './sesion.mjs';
const que = process.argv[2];
const cfg = { baja: { pagina: 'completa.html?calidad=baja' }, chica: { pagina: 'completa.html?calidad=media&w=6&d=4.5' }, movil: { pagina: 'completa.html?calidad=media&nave=1', w: 390, h: 844, tactil: true, escala: 1 } }[que];
const s = await abrir(cfg); const { p, foto } = s; const ev = (f) => p.evaluate(f), av = (seg, dib = false) => ev(`paso(${Math.round(seg * 30)}, 1/30, ${dib})`), dor = (ms) => new Promise((r) => setTimeout(r, ms)), fin = async (n) => { await av(0.05, true); await dor(450); await foto(n); };
console.log(que, await ev('JSON.stringify(info)'));
if (que === 'baja') { await ev('ver(1.5,1.65,2.6,-0.5,1.1,-2.5)'); await foto('c1-baja'); await ev('C.setCalidad("alta")'); await av(0.2); await fin('c2-baja-a-alta'); await ev('C.setCalidad("media");C.setCalidad("baja")'); await av(0.2, true); }
if (que === 'chica') { await ev('ver(1.2,1.65,1.6,-0.5,1.0,-2)'); await foto('c3-chica'); await ev('ver(-1.2,1.65,-0.6,1.2,1.0,2)'); await foto('c4-chica2'); console.log(await ev('C.objetivos.map(q=>q.id).join(" ")')); }
if (que === 'movil') {
  await ev('ver(0.4,1.65,2.2,-0.3,1.0,-2.6)'); await foto('c5-movil'); await ev('C.interact(C.objetivos.find(q=>q.id.startsWith("fav:")).id)'); await av(1.7); await fin('c6-movil-ficha'); await ev('document.querySelector(".cmr-btns button").click()'); await av(1.6);
  await ev('player.x=-1.2;player.z=-1;player.eye=undefined;paso(1);C.interact("terminal")'); await av(1.4); await fin('c7-movil-terminal'); await ev('[...document.querySelectorAll(".cmr-pista button")].at(-1).click()'); await av(1.4); console.log(await ev('C.modo'));
  await ev('C.interact("corcho")'); await av(1.4); await fin('c8-movil-corcho'); await ev('document.querySelector(".cmr-btns button").click()'); await av(1.4); await ev('C.interact("ojo")'); await av(1.6); await fin('c9-movil-ojo'); await ev('document.querySelector(".cmr-pista button").click()'); await av(1.6); console.log(await ev('C.modo')); }
// dispose: que no quede nada
const antes = await ev('({n: scene.children.length, dom: document.querySelectorAll("[class^=cmr-]").length, est: document.head.querySelectorAll("style").length, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures})');
await ev('C.dispose();renderer.render(scene,cam)'); console.log('dispose', JSON.stringify(antes), await ev('JSON.stringify({n: scene.children.length, dom: document.querySelectorAll("[class^=cmr-]").length, est: document.head.querySelectorAll("style").length, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures, seated: player.seated})'));
console.log('errores', s.errores); await s.cerrar();
