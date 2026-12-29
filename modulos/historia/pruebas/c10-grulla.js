// c10-grulla.js · El robot juega el capítulo 10 entero. node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=grulla&limpio=1&prueba=1&calidad=medio" "/tmp/c10-%.png" 960 540 pruebas/c10-grulla.js
//   en la dirección: &corre=1 (siempre corriendo) &pose=0|1|2 (qué se le contesta a Grulla) &valle=1 (dobla la meseta hacia abajo) &izquierda=1 (da la vuelta por el otro lado)
// llegada
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'), Q = window.Q = new URLSearchParams(location.search), R = window.R = crearRobot(H, { elige: (o, t) => /pongo/.test(t) ? +(Q.get('pose') || 0) : +(Q.get('pose') || 0) % o.length }); for (const t = Date.now(); !H.C?.enPaso && Date.now() - t < 60000;) { await R.corre(1 / 30); await new Promise(r => setTimeout(r, 6)); } window.J = H.C.piezas.juego;
window.f = (i, x, s) => { const p = J.punto(i, x, s, J.cara * 0.03); return [p.x, p.z]; }; window.va = (l, o = {}) => R.anda(l, { corre: Q.has('corre'), cerca: Q.has('corre') ? 0.9 : 0.5, ...o }); window.mira = (i, x, s, y = 0) => { const p = J.punto(i, x, s, y); R.mira(p.x, p.y, p.z); };
window.tira = async (id, tecla = 'KeyS') => { await R.usa('tira-' + id); await R.corre(0.3); R.tecla('keydown', tecla); for (let i = 0; i < 40 && J.agarre && !(tecla === 'KeyS' ? J.tiras[id].k > 0.985 : J.tiras[id].k < 0.015); i++) await R.corre(0.25); R.tecla('keyup', tecla); if (J.agarre) { R.pulsa('KeyE'); await R.corre(0.3); if (J.agarre) await R.usa('tira-' + id); } await R.corre(0.6); };
window.esta = () => ({ paso: H.C.enPaso, rumbo: R.paso().rumbo, t: +R.t.toFixed(0), aqui: J.aqui && [J.aqui.i, +J.aqui.x.toFixed(1), +J.aqui.s.toFixed(1)], cara: J.cara, k: Object.values(J.tiras).map(t => +t.k.toFixed(2)) }); await R.corre(3); return esta();
---
// barranco
await va([f(0, -5, 13), f(0, 0.8, 23.4)]); await tira('barranco'); return esta();
---
// bosque
await R.corre(1); await va([f(0, 2.4, 27), f(3, 3, 54), f(3, 3, 58), f(3, -3, 64)]); await va([f(3, -5.6, 64.6)], { corre: false }); return esta();
---
// ladera
await tira('ladera'); await va([f(3, -3, 69), f(5, -2, 84), f(5, 5.4, 89.6)]); return esta();
---
// loma
await va([f(5, 5.6, 87.4)], { corre: false }); await tira('loma', Q.has('valle') ? 'KeyW' : 'KeyS'); return esta();
---
// canto
{ const l0 = Q.has('izquierda') ? -1 : 1, P = J.pasos[l0 < 0 ? 'loma-izquierda' : 'loma'], [x, s] = P.en(), i = 6, l = []; for (let k = 1; k <= 6; k++) l.push(f(i, 8 * l0 + (x - 1.2 * l0 - 8 * l0) * k / 6, 104 + (s - 104) * k / 6)); await va([f(5, 6 * l0, 96.5), f(i, 8 * l0, 104.4), ...l]); await R.usa('paso-' + P.id, 30); await R.corre(5); } return esta();
---
// mapa
{ const l0 = Q.has('izquierda') ? -1 : 1; await va([f(7, 42 * l0, 112), f(8, 20 * l0, 121), f(8, 12 * l0, 127.6)]); { const o = J.rumbo(8, 0, 1); H.M.capitan.yaw = Math.atan2(-o.x, -o.z); } R.tecla('keydown', 'KeyW'); await R.corre(1.6); R.tecla('keyup', 'KeyW'); await R.hasta(() => J.aqui?.i === 10 && !J.desliza, 40); } return esta();
---
// arriba
{ const [x, s] = J.pasos.pico.en(); await va([f(10, x - 0.5, s - 1.2)], { corre: false }); } await R.usa('paso-pico'); await R.hasta(() => J.cara > 0 && !J.ocupado, 12); await R.corre(1.5); return esta();
---
// grulla
await va([f(10, 2.6, 252.4)], { corre: false }); await R.hasta(() => R.paso().rumbo?.startsWith('Asómate'), 60); await va([f(10, 3, 249.1)], { corre: false, cerca: 0.3 }); mira(5, 0, 90); await R.corre(0.1); mira(5, 0, 90); await R.hasta(() => R.paso().rumbo?.startsWith('Coge'), 60); mira(5, 0, 90); await R.corre(0.05); return esta();
---
// lapiz
await R.usa('lapiz'); await R.hasta(() => R.paso().rumbo?.startsWith('Asómate y'), 40); await R.corre(4); mira(8, 0, 117); await R.corre(0.1); mira(8, 0, 117); await R.usa('dibujar'); await R.corre(1); return esta();
---
// trece
await R.hasta(() => H.C.enPaso === 'esquina', 90); mira(5, 0, 80); await R.corre(0.05); return esta();
---
// esquina
await R.hasta(() => R.paso().rumbo?.startsWith('Tira de'), 60); await va([f(10, 1.2, 256.4)], { corre: false }); await R.usa('esquina'); await R.corre(9); return esta();
---
// cerrada
await R.hasta(() => J.cerrada, 30); await R.corre(1.4); return esta();
---
// tapa
{ const p = H.C.sonda.raiz.position; await va([[p.x - 1.5, p.z - 1.6]], { corre: false }); } await R.usa('tapa', 40); await R.hasta(() => R.paso().rumbo?.startsWith('Coge la'), 90); await R.corre(0.2); return esta();
---
// recuerdo
await R.usa('recuerdo-grulla'); await R.corre(1); R.pulsa('KeyE'); await R.hasta(() => R.paso().rumbo?.startsWith('Vuelve'), 60); await R.corre(1); return [esta(), H.C.partida.d.pliegues, H.C.partida.d.recuerdos, R.dicho];
