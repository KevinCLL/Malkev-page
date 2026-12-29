// c2-paciencia.js · El robot juega el capítulo 2 entero, plantando y girando las bandejas a mano. node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=paciencia&limpio=1&prueba=1&calidad=medio" "/tmp/c2-%.png" 960 540 pruebas/c2-paciencia.js
// llegada
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H); await R.hasta(() => H.C?.enPaso, 60); const l = []; for (let i = 0; i < 8; i++) { await R.corre(0.5); l.push(H.M.capitan.pos.toArray().map(v => +v.toFixed(3))); } return [R.paso().en, l];
---
// mochila
await R.anda([[-0.9, -0.8]]); await R.usa('mochila', 10); await R.corre(4); return R.paso();
---
// alfombra
await R.anda([[2.5, -1.6], [6.0, -0.4], [6.0, 1.1]]); for (let i = 0; i < 3; i++) { await R.usa('alfombra', 12); await R.corre(4.5); } return R.dicho;
---
// borde
await R.anda([[7.4, -5], [6.9, -10.6], [8.0, -13.6]]); await R.corre(1); return R.paso();
---
// boca
await R.anda([[7.6, -18], [9.4, -24], [11.2, -30], [13.2, -34.6], [14, -41], [13, -46.4], [12.2, -51.5], [12.4, -55.4]]); R.pulsa('KeyF'); await R.corre(1); return R.paso();
---
// grieta
await R.anda([[10.8, -54.2], [6.6, -51.9], [1.6, -50.6], [-2.4, -50.6], [-2.9, -48.4]]); await R.corre(1); return R.paso();
---
// encuentro
await R.anda([[-2.3, -45.2], [-0.4, -41.4], [0.6, -38.6], [-0.6, -37.3], [-3.2, -36.6], [-6.2, -35.4]], { cerca: 0.5 }).catch(e => { if (!H.C.enPaso || H.C.enPaso === 'bajar') throw e; }); await R.corre(5); return [R.paso(), R.dicho.slice(-14)];
---
// abrir
await R.hasta(() => H.M.usables().some(u => u.id === 'abrir'), 60); await R.usa('abrir'); await R.corre(1.2); R.mira(...['x', 'y', 'z'].map(k => H.C.puntos.abierta[k])); await R.corre(0.1); return [R.paso(), R.dicho.slice(-12)];
---
// coger
await R.hasta(() => H.M.usables().some(u => u.id === 'coger'), 60); await R.usa('coger'); await R.corre(1);
const B = window.B = H.C.piezas.bandejas; window.alza = async () => { R.tecla('keyup', 'KeyW'); await R.corre(0.3); R.tecla('keydown', 'KeyW'); await R.hasta(() => !H.M.sitio.S.capitan.sentado, 5); R.tecla('keyup', 'KeyW'); await R.corre(0.6); };
window.pinta = () => B.lista.filter(b => b.puesta).map(b => [b.id, b.da, +b.L.toFixed(1), +b.rayo.fuerza.toFixed(2), b.E.toArray().map(v => +v.toFixed(1))]);
/** Mira al suelo, planta una y la gira hacia `meta`. */
window.planta = async (suelo, meta, seg = 2.2) => { R.mira(...suelo); await R.corre(0.35); if (!B.cand) return ['sin hueco', H.M.capitan.pos.toArray(), pinta()]; await R.usa('plantar', 6); await R.corre(0.8); for (let t = 0; t < seg; t += 1 / 30) { R.mira(...meta); await R.corre(1 / 40); } return pinta(); };
return R.paso();
---
// rellano
await R.anda([[-3.2, -36.6], [-0.6, -37.3], [0.8, -38.6], [-0.4, -41.4], [-2.3, -45.2], [-2.9, -48.4], [-2.4, -50.6], [1.6, -50.6], [6.6, -51.9], [10.8, -54.2], [12.6, -56.2], [14.6, -59.6], [15.4, -63.2], [14.6, -66.7], [11.4, -69.0], [7.4, -70.7], [3.6, -71.6], [2.2, -71.7]], { cerca: 0.6 }); return [R.paso().en, R.dicho.slice(-3)];
---
// primera
const y = H.C.piezas.alto; return await planta([0.1, y(0.1, -72.2), -72.2], [10.82, -7.6, -52.5]);
---
// primera-lejos
await alza(); await R.anda([[2.6, -70.2]]).catch(() => {}); R.mira(0.01, 0.6, -72); await R.corre(0.2); return pinta();
---
// segunda
const b = B.lista.find(x => x.puesta), E = b.E.clone(); await R.anda([[3.6, -71.6], [7.4, -70.7], [11.4, -69.0], [14.6, -66.7], [15.4, -63.2], [14.6, -59.6], [12.9, -55.6], [11.9, -54.4]]); return [E.toArray(), await planta([E.x, E.y, E.z], [-4.2, -11.4, -50.1])];
---
// tercera
await alza(); const b = B.lista.filter(x => x.puesta).pop(), E = b.E.clone(); await R.anda([[10.8, -54.2], [6.6, -51.9], [1.6, -50.7], [-1.4, -50.6]]).catch(() => {}); return [E.toArray(), await planta([E.x, E.y, E.z], [1.5, H.C.piezas.alto(1.5, -37.6) + 0.9, -37.6])];
---
// cuarta
await alza(); const b = B.lista.filter(x => x.puesta).pop(), E = b.E.clone(); await R.anda([[-2.6, -48.4], [-2.2, -45.2], [-0.4, -41.6], [0.3, -40.0]]).catch(() => {}); const c = H.C.piezas.piedra1.centro; return [E.toArray(), await planta([E.x, E.y, E.z], [c.x, c.y, c.z], 3)];
---
// luz
await alza(); R.mira(...H.C.piezas.piedra1.centro.toArray()); await R.corre(0.5); return [pinta(), H.C.piezas.tibia, R.paso(), R.dicho.slice(-9)];
