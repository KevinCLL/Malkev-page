// c7-errante.js · El robot juega el capítulo 7 entero. node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=errante&limpio=1&prueba=1&calidad=medio" "/tmp/c7-%.png" 960 540 pruebas/c7-errante.js
//   en la dirección: &corre=1 (siempre corriendo) &dice=0|1|2 (qué se contesta siempre: también cambia lo que sale del cuento) &rumbo=recto|vuelve (en vez de seguir las rodadas, siempre recto o ir y volver) &sienta=0 (sin sentarse a esperar)
// llegada
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'), Q = window.Q = new URLSearchParams(location.search), R = window.R = crearRobot(H, { elige: o => +(Q.get('dice') || 0) % o.length }); for (const t = Date.now(); !H.C?.enPaso && Date.now() - t < 90000;) { await R.corre(1 / 30); await new Promise(r => setTimeout(r, 6)); }
window.corre = Q.has('corre'); window.va = (l, o = {}) => R.anda(l, { corre, cerca: (o.corre ?? corre) ? 0.9 : 0.6, tope: 90, ...o }); window.dicho = t => () => R.dicho.some(l => l.includes(': ' + t)); window.rumbo = t => () => R.paso().rumbo?.startsWith(t); window.esta = () => ({ paso: H.C.enPaso, rumbo: R.paso().rumbo, t: +R.t.toFixed(0), en: H.M.capitan.pos.toArray().map(v => +v.toFixed(1)) });
window.mirar = p => { const q = p.raiz?.position || p.punto || p; R.mira(q.x, q.y + (p.raiz ? 0.6 : 0), q.z); }; window.pinta = async n => { for (let i = 0; i < n; i++) H.M.avanzar(1 / 60); }; window.uno = (x, c) => x - 288 * Math.round((x - c) / 288);
// anda por una lista de puntos aunque el mundo dé la vuelta: cada uno se busca en su copia más cercana
window.ruta = async (l, { cerca = 1.1, corre: co = corre, hasta = null, tope = 260 } = {}) => { const cap = H.M.capitan, t0 = R.t; let mejor = 1e9, tm = R.t, i = 0; const son = on => { R.tecla(on ? 'keydown' : 'keyup', 'KeyW'); if (co) R.tecla(on ? 'keydown' : 'keyup', 'ShiftLeft'); }; son(true); try { while (i < l.length && !hasta?.()) { const p = cap.pos, x = uno(l[i][0], p.x), z = uno(l[i][1], p.z), d = Math.hypot(x - p.x, z - p.z); if (d < cerca) { i++; mejor = 1e9; tm = R.t; continue; } if (d < mejor - 0.05) { mejor = d; tm = R.t; } if (R.t - tm > 4 || R.t - t0 > tope) throw new Error('atascado en ' + JSON.stringify([i, l[i], p.toArray().map(v => +v.toFixed(2)), d.toFixed(2)])); cap.yaw = Math.atan2(p.x - x, p.z - z); cap.pitch = 0; await R.corre(0.1); } } finally { son(false); } return +(R.t - t0).toFixed(0); }; window.cada = (l, n) => l.filter((_, i) => i % n === n - 1 || i === l.length - 1); await R.corre(3.5); return esta();
---
// corro
await va([[0.8, 16], [0.4, 5.6]]); await R.hasta(dicho('Aquí se saluda'), 40); mirar(H.C.piezas.gente.haceMucho.punto); await R.corre(0.5); return esta();
---
// hoguera
await R.hasta(rumbo('Enciende'), 90); await va([[0.5, 2.3]], { corre: false, cerca: 0.3 }); await R.usa('hoguera', 30); await R.corre(5); R.mira(0, 1.2, -4); await R.corre(0.1); return esta();
---
// noche
await R.hasta(rumbo('Siéntate'), 60); if (Math.hypot(H.M.capitan.pos.x, H.M.capitan.pos.z) > 4) await va([[0.6, 3.7]], { corre: false, cerca: 0.4 }); await R.usa('caravana-cojin-0', 30); await R.corre(1.5); return [esta(), H.M.capitan.sentado];
---
// cuento
await R.hasta(dicho('Resulta que dentro'), 60); R.mira(1.27, 1.6, -7.2); await R.corre(0.8); return esta();
---
// segunda
await R.hasta(() => H.C.estado.cuento !== undefined, 60); await R.corre(1.9); return [esta(), H.C.estado.cuento];
---
// rumbos
await R.hasta(dicho('Muy bonito'), 60); await R.corre(0.4); R.mira(0, 1, -1); await R.corre(1.2); return esta();
---
// levanta
await R.hasta(rumbo('Sigue las rodadas'), 60); R.tecla('keydown', 'KeyS'); await R.corre(0.3); R.tecla('keyup', 'KeyS'); await R.corre(1); await va([[2.6, 4.4], [4.4, 5.6]], { corre: false }); R.mira(9, 0, 2.6); await R.corre(1); return [esta(), H.C.gato.modo];
---
// garabato
window.rumbos = { recto: [[9.5, 2.2], [15.5, 5.6], [25, 9.5], [45, 45], [90, 90], [140, 140], [190, 190], [240, 240], [262, 262], [276, 283]], vuelve: [[9.5, 2.2], [15.5, 5.6], [25, 9.5], [38, 11.5], [52, 17.5], [70, 21.5], [96, 24], [70, 21.5], [52, 17.5], [38, 11.5], [25, 9.5], [15.5, 5.6], [9.5, 2.2], [5, 4]] }[Q.get('rumbo')]; window.casa = () => Math.hypot(H.M.capitan.pos.x, H.M.capitan.pos.z); if (rumbos) { await ruta(rumbos.slice(0, 5)); return [esta(), R.dicho.slice(-3)]; }
await ruta(cada(H.C.cosas.camino.sale, 7), { hasta: () => H.M.capitan.pos.x > 69 }); await R.hasta(dicho('Estaba mal'), 60); R.mira(113, 2, 26); await R.corre(0.4); return esta();
---
// lejos
if (rumbos) { await ruta(rumbos.slice(5), { hasta: () => H.C.enPaso !== 'huellas' || R.dicho.some(l => /Todo el rato|Habéis (vuelto|salido)/.test(l)) }); return [esta(), R.dicho.slice(-4)]; }
{ const c = H.C.cosas.camino; await ruta([[80, 12], [96, 10], [113, 26], [120, 48], [128, 78], [140, 72]]); } return [esta(), R.dicho.slice(-3)];
---
// vuelta
if (!rumbos) await ruta(cada(H.C.cosas.camino.vuelve, 10).slice(5), { hasta: () => R.dicho.some(l => /Todo el rato|Habéis (vuelto|salido)/.test(l)) }); await R.hasta(rumbo('Acércate'), 60); await ruta(Q.get('rumbo') === 'recto' ? [[-10.5, -12.5], [-6.4, -7.6], [-5, 1.6]] : [[-11.5, 3.4], [-6, 2.6], [-5, 1.6]]); await R.hasta(dicho('De noche, quien busca'), 60); mirar(H.C.piezas.gente.haceMucho.punto); await R.corre(0.4); return [esta(), R.dicho.slice(-8), H.C.piezas.faroles.ultimo.pos.x, H.C.piezas.faroles.ultimo.pos.z];
---
// colorin
await R.hasta(rumbo('Habla con Colorín'), 60); { const p = H.M.capitan.pos, a = Math.atan2(p.x, -p.z) * 180 / Math.PI, r = Math.hypot(p.x, p.z), l = [], pt = (az, r) => [Math.sin(az * Math.PI / 180) * r, -Math.cos(az * Math.PI / 180) * r]; window.pt = pt; await ruta(Q.get('rumbo') === 'recto' ? [[-9.8, -9.8], [-6, -9], [1, -10.5], [4.6, -13.5], [6.8, -18.2]] : p.x > 0 ? [[5.6, 1], [5.4, -4.4], [4.6, -13.5], [6.8, -18.2]] : [[-6, -3.4], [1.4, -10.6], [4.6, -13.5], [6.8, -18.2]]); } await R.hasta(dicho('Has salido a buscarla'), 60); mirar(H.C.piezas.gente.colorin.punto); await R.corre(0.4); return esta();
---
// farol
await R.hasta(rumbo('Coge el farol'), 60); await R.usa('farol', 30); await R.corre(1.2); mirar(H.C.piezas.faroles.ultimo.punto || H.C.piezas.faroles.ultimo.figura.punto); await R.corre(0.4); return [esta(), H.M.capitan.andar];
---
// fila
window.sigue = async (f, tope = 260) => { const t0 = R.t, F = H.C.piezas.faroles; R.tecla('keydown', 'KeyW'); try { while (!f()) { const p = H.M.capitan.pos, u = F.ultimo.pos, d = Math.hypot(u.x - p.x, u.z - p.z); H.M.capitan.yaw = Math.atan2(-(u.x - p.x), -(u.z - p.z)); H.M.capitan.pitch = 0; if (d < 3.4) R.tecla('keyup', 'KeyW'); else R.tecla('keydown', 'KeyW'); await R.corre(0.1); if (R.t - t0 > tope) throw new Error('no acaba: ' + JSON.stringify([esta(), F.cabeza, d, R.dicho.slice(-3)])); } } finally { R.tecla('keyup', 'KeyW'); } }; await sigue(dicho('Dice el primero')); mirar(H.C.piezas.faroles.ultimo.figura.punto); await R.corre(0.03); return esta();
---
// recado
await sigue(dicho('El último eres')); mirar(H.C.piezas.faroles.ultimo.figura.punto); await R.corre(0.03); return [esta(), R.dicho.slice(-6)];
---
// llano
await sigue(dicho('Aquí.')); await R.corre(2.4); return [esta(), H.C.piezas.faroles.map(f => [+f.pos.x.toFixed(0), +f.pos.z.toFixed(0)])];
---
// sale
await R.hasta(() => { const c = H.C.cosas.W; return [c.ballena, c.naranjo, c.desayuno].some(w => w.fase !== 'no'); }, 60); await R.corre(5); return esta();
---
// salido
await R.hasta(dicho('No consta'), 90); { const c = H.C.cosas.W[['ballena', 'naranjo', 'desayuno'][H.C.estado.cuento]].centro(); R.mira(c.x, c.y, c.z); } await R.corre(0.5); return [esta(), H.C.estado.puesto];
---
// clava
await R.hasta(rumbo('Clava'), 90); H.M.capitan.pitch = -0.45; await R.corre(0.2); await R.usa('clavar', 30); await R.corre(1); return [esta(), H.C.estado.farol, H.M.capitan.andar];
---
// quieto
await R.hasta(rumbo('No busques'), 30); if (Q.get('sienta') !== '0') { const s = H.C.cosas.W[['ballena', 'naranjo', 'desayuno'][H.C.estado.cuento]].sitio(), p = H.M.capitan.pos, m = s.suelta; await va([[m.x, m.z]], { cerca: 1 }); await va([[s.en.x, s.en.z]], { cerca: 1.4 }).catch(() => {}); await R.usa('errante-sitio', 30); } await R.corre(4); return [esta(), H.M.capitan.sentado];
---
// llega
await R.hasta(() => H.C.enPaso === 'encuentro' && H.C.sonda.visible, 90); await R.corre(6); mirar(H.C.sonda); await R.corre(0.1); return [esta(), H.C.cosas.marcha.x, H.C.cosas.marcha.z];
---
// hola
await R.hasta(dicho('¿Esto ya lo había'), 90); mirar(H.C.sonda); await R.corre(0.5); return [esta(), +H.C.cosas.marcha.lejos(H.M.capitan.pos).toFixed(2)];
---
// nolose
await R.hasta(dicho('No lo sé, Ada'), 90); mirar(H.C.sonda); await R.corre(0.4); return esta();
---
// brujula
if (H.M.capitan.sentado) { await R.hasta(() => H.C.enPaso === 'brujula', 60); } await R.hasta(() => rumbo('No la mires')() || rumbo('Ve con')(), 90); if (H.M.capitan.sentado) { R.tecla('keydown', 'KeyW'); await R.corre(0.4); R.tecla('keyup', 'KeyW'); await R.corre(1); } for (let i = 0; i < 60 && !rumbo('No la mires')(); i++) { const m = H.C.cosas.marcha, p = H.M.capitan.pos, d = m.lejos(p); if (d > 4) await va([[p.x + (m.x - p.x) * (1 - 3 / d), p.z + (m.z - p.z) * (1 - 3 / d)]], { cerca: 1 }).catch(() => {}); else await R.corre(0.5); } mirar(H.C.sonda); await R.corre(3); mirar(H.C.sonda); await R.corre(0.1); return [esta(), +H.C.cosas.marcha.lejos(H.M.capitan.pos).toFixed(2)];
---
// nomires
for (let i = 0; i < 9 && !dicho('Cuando la miras')(); i++) { const m = H.C.cosas.marcha, p = H.M.capitan.pos; H.M.capitan.yaw = Math.atan2(m.x - p.x, m.z - p.z); await R.corre(2.4); mirar(H.C.sonda); await R.corre(1.6); if (m.lejos(p) > 9) await va([[p.x + (m.x - p.x) * 0.6, p.z + (m.z - p.z) * 0.6]], { cerca: 1 }); mirar(H.C.sonda); await R.corre(0.1); } return [esta(), R.dicho.slice(-5), +H.C.cosas.marcha.lejos(H.M.capitan.pos).toFixed(2)];
---
// surcos
{ const m = H.C.cosas.marcha, p = H.M.capitan.pos; await pinta(6); R.mira((m.x + p.x) / 2, (H.C.sonda.raiz.position.y + p.y) / 2 - 0.2, (m.z + p.z) / 2); await R.corre(0.03); } return esta();
---
// tapa
window.junto = async d => { for (let i = 0; i < 30; i++) { const m = H.C.cosas.marcha, p = H.M.capitan.pos, e = m.lejos(p); if (e < d) return; await va([[p.x + (m.x - p.x) * (1 - (d - 0.4) / e), p.z + (m.z - p.z) * (1 - (d - 0.4) / e)]], { cerca: 0.5, corre: false }).catch(() => {}); await R.corre(0.2); } }; for (let i = 0; i < 200 && !rumbo('Abre la tapa')(); i++) { if (H.C.enPaso !== 'tapa' || H.M.enCharla) await R.corre(0.3); else { await junto(2.5); await R.corre(0.3); } } await junto(2.0); await R.usa('tapa', 30); await R.corre(1.1); return esta();
---
// recuerdo
for (let i = 0; i < 200 && !rumbo('Coge')(); i++) await R.corre(0.3); { const g = H.C.cosas.recuerdo.grupo.position; R.mira(g.x, g.y, g.z); } await R.corre(0.7); return [esta(), H.C.cosas.recuerdo.grupo.position.toArray().map(v => +v.toFixed(2))];
---
// coge
await R.usa(H.C.cosas.recuerdo.id, 30); await R.corre(1); return [esta(), H.M.usables().slice(0, 4).map(u => u.texto)];
---
// llevar
await R.usa('Llevártela', 20).catch(() => R.tecla('keydown', 'KeyE')); R.tecla('keyup', 'KeyE'); await R.hasta(rumbo('Vuelve al campamento'), 90); return [esta(), H.C.partida.hecho('errante', 'recuerdo')];
---
// volver
window.acasa = async (r, tope = 160) => { const t0 = R.t; R.tecla('keydown', 'KeyW'); if (corre) R.tecla('keydown', 'ShiftLeft'); try { while (Math.hypot(H.M.capitan.pos.x, H.M.capitan.pos.z) > r) { const p = H.M.capitan.pos; H.M.capitan.yaw = Math.atan2(p.x, p.z); H.M.capitan.pitch = 0; await R.corre(0.1); if (R.t - t0 > tope) throw new Error('no llega a casa ' + JSON.stringify(esta())); } } finally { R.tecla('keyup', 'KeyW'); R.tecla('keyup', 'ShiftLeft'); } }; await acasa(80); mirar(H.C.sonda); await R.corre(0.03); return [esta(), +H.C.cosas.marcha.lejos(H.M.capitan.pos).toFixed(2)];
---
// atajo
await acasa(26.5); await R.hasta(dicho('Un atajo'), 60); return [esta(), R.dicho.slice(-3), +H.C.cosas.marcha.lejos(H.M.capitan.pos).toFixed(2)];
---
// despedida
await R.hasta(() => H.C.enPaso === 'despedida', 60); { const p = H.M.capitan.pos, E = [[25, 9.5], [15.5, 5.6], [9.5, 2.2], [5, 2.6]], O = [[-20.6, 3.4], [-11.5, 3.4], [-5, 1.6]], N = [[6.4, -18], [4.6, -13.5], [1, -9.6], [-0.4, -5.4]], S = [[1, 27], [0.8, 16], [0.4, 5.6]], l = Math.abs(p.x) > Math.abs(p.z) * 0.8 ? (p.x > 0 ? E : O) : p.z > 0 ? S : N; await ruta(l, { corre: false }); } await R.hasta(dicho('Ha venido'), 60); await R.corre(1.5); mirar(H.C.sonda); await R.corre(0.4); return [esta(), +H.C.cosas.marcha.lejos({ x: 0, z: 0 }).toFixed(2)];
---
// fin
await R.hasta(() => H.C.partida.fin('errante'), 120); mirar(H.C.sonda); await R.corre(0.4); return [esta(), R.dicho.slice(-9), H.C.piezas.gente.haceMucho.callado, H.M.capitan.andar];
---
// charla
await R.corre(4); await R.usa('Hablar con', 40); await R.corre(2); return [esta(), R.dicho.slice(-3), R.dicho.length];
