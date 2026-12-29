// c3-marea.js · El robot juega el capítulo 3 entero. node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=marea&limpio=1&prueba=1&calidad=medio" "/tmp/c3-%.png" 960 540 pruebas/c3-marea.js
// llegada
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H); window.P = () => H.M.sitio.piezas; window.Q = () => H.M.sitio.puntos; window.T = () => H.C.cosas.cupulas;
/** Coge el cabo de una cúpula y se aleja de ella hasta que las dos notas son la misma. */
window.afina = async id => { const E = P().cabos[id], q = T()[id], V3 = E.nudo.constructor, g = () => new V3(4.55, 0.25, 1.05).applyQuaternion(E.grupo.quaternion).add(E.grupo.position); await R.usa('cabo-' + id); await R.corre(0.2); for (let i = 0; i < 40 && q.fase === 'mano'; i++) { const a = g(), p = H.M.capitan.pos, l = Math.hypot(q.noray.x - a.x, q.noray.z - a.z), d = [(q.noray.x - a.x) / l, (q.noray.z - a.z) / l]; R.mira(a.x, 1.2, a.z); await R.corre(0.15); if (Math.abs(q.x) < 0.38) { await R.corre(0.5); continue; } await R.anda([[p.x - d[0] * q.x, p.z - d[1] * q.x]], { cerca: 0.16 }); } return [q.fase, q.x]; };
window.torno = async id => { for (let i = 0; i < 3; i++) { await R.usa('coro-torno-' + id); await R.corre(3.8); } return P().cabos[id].k; };
/** Con &retoma=1 en la dirección, sale y vuelve a entrar al empezar cada paso, como quien lo deja para otro día. */
window.otra = async paso => { if (!/[?&]retoma/.test(location.search)) return; const a = H.C; await R.corre(0.3); H.capitulo('marea', { viaje: false }); for (const t = Date.now(); Date.now() - t < 90000 && !(H.C && H.C !== a && (H.C.enPaso || H.P.fin('marea') && !H.M.hud.rumboE.hidden));) { await new Promise(r => setTimeout(r, 15)); if (H.M.sitio) await R.corre(1 / 30); } await R.corre(1.5); const p = R.paso(), s = H.C.sonda.raiz.position, g = H.C.gato; console.log('RETOMA', JSON.stringify({ paso: p.paso, rumbo: p.rumbo, en: p.en, sonda: s.toArray().map(v => +v.toFixed(1)), gato: [g.modo, ...g.raiz.position.toArray().map(v => +v.toFixed(1))], cupulas: Object.values(T()).map(q => q.fase), concha: P().silencio.grupo.position.toArray().map(v => +v.toFixed(1)), usables: p.usables.filter(u => u.d < 4).map(u => u.id) })); if ((p.paso || null) !== paso) throw new Error(`debía retomar en ${paso} y va por ${p.paso}`); };
for (const t = Date.now(); !(H.C?.enPaso || H.C && H.P.fin('marea') && !H.M.hud.rumboE.hidden) && Date.now() - t < 120000;) { await new Promise(r => setTimeout(r, 15)); if (H.M.sitio) await R.corre(1 / 30); } await R.corre(2); return R.paso();
---
// pasarela
await R.anda([[0, -6]]); return [R.paso(), R.dicho];
---
// plaza
await R.anda([[0, -17.5]]); await R.corre(3); return [R.paso().rumbo, R.dicho];
---
// saludo
await R.corre(10); await otra('encuentro'); return [R.paso(), R.dicho.slice(-6)];
---
// puerta
await R.anda([[6.6, -21.5], [7.6, -28], [5.6, -36], [0, -41.5], [0, -47]]); await R.corre(1); return [R.paso().rumbo, R.dicho.slice(-6)];
---
// sala
await R.anda([[0, -51.4]]); await R.corre(5); { const s = H.C.sonda.raiz.position; R.mira(s.x, s.y + 0.6, s.z); } await R.corre(0.2); return [R.paso().rumbo, H.C.sonda.raiz.position.toArray(), R.dicho.slice(-6)];
---
// hola
await R.anda([[1.5, -54.4]], { cerca: 0.5 }); { const s = H.C.sonda.raiz.position; R.mira(s.x, s.y + 0.6, s.z); } await R.corre(4); return [R.paso().rumbo, H.C.sonda.raiz.position.toArray(), R.dicho.slice(-8)];
---
// partitura
await R.hasta(() => /partitura/.test(R.paso().rumbo || ''), 40); await R.anda([[2.9, -54]], { cerca: 0.5 }); await R.usa('coro-partitura'); await R.hasta(() => /bola rosa/.test(R.paso().rumbo || ''), 40); { const b = P().bola.punto(0.516); R.mira(b.x, b.y, b.z); } await R.corre(0.7); return [R.paso().rumbo, R.dicho.slice(-9)];
---
// tornos
await R.hasta(() => H.C.enPaso === 'cupulas', 60); await otra('cupulas'); await R.corre(1); return [R.paso(), R.dicho.slice(-9)];
---
// este
if (H.M.capitan.pos.z < -45) await R.anda([[0, -51], [0, -47], [0, -41.5]]); await R.anda([[7, -34.5], [10.9, -31.6]], { cerca: 0.3 }); const k = await torno('este'); await R.corre(1); return [k, R.paso().rumbo, R.dicho.slice(-5)];
---
// afinando
await R.anda([[11.6, -28]]); await R.usa('cabo-este'); await R.corre(1.6); { const g = P().cabos.este.grupo.position; R.mira(g.x, 1.4, g.z); } await R.corre(0.3); return [R.paso().rumbo, T().este.x, R.dicho.slice(-3)];
---
// junta
await R.usa('soltar'); await R.corre(1); const r = await afina('este'); await R.corre(3); return [r, R.paso().rumbo, R.dicho.slice(-4)];
---
// toca
await R.hasta(() => T().este.fase === 'puesta', 20); await R.corre(1); return [R.paso().rumbo, R.dicho.slice(-4)];
---
// oeste
await R.anda([[7, -34.5], [0, -37], [-7.4, -33], [-10.9, -26.4]], { cerca: 0.3 }); await torno('oeste'); await R.anda([[-11.4, -28.4]]); const r = await afina('oeste'); await R.hasta(() => T().oeste.fase === 'puesta', 20); await R.corre(1); return [r, R.paso().rumbo, R.dicho.slice(-6)];
---
// terraza
await R.anda([[-7, -34.5], [0, -41.5], [0, -51], [11.7, -61], [11.7, -71], [0, -80.6], [0, -86.5], [1.8, -89.8]]); await torno('norte'); await R.corre(1); return [R.paso().rumbo, R.dicho.slice(-6)];
---
// sola
await R.anda([[0.6, -92.2]]); await R.usa('cabo-norte'); await R.corre(2); await R.anda([[0, -89.4]], { cerca: 0.3 }); { const g = P().cabos.norte.grupo.position; R.mira(g.x, 1.4, g.z); } await R.corre(4); return [R.paso().rumbo, T().norte.x, R.dicho.slice(-4)];
---
// suelta
await R.usa('soltar'); await R.corre(5); return [T().norte.fase, R.paso().rumbo, R.dicho.slice(-3)];
---
// tres
await R.hasta(() => H.C.enPaso === 'ensayo', 40); await otra('ensayo'); await R.corre(1); return [R.paso(), R.dicho.slice(-3)];
---
// ensayo
if (H.M.capitan.pos.z < -80) await R.anda([[0, -86.5], [0, -80.6], [6.9, -75.2]]); else await R.anda([[0, -51], [6, -55]]); await R.corre(3); { const c = P().cantores[0].en; R.mira(c.x, 1.6, c.z); } await R.corre(1.4); return [R.paso().rumbo, H.C.gato.modo, R.dicho.slice(-3)];
---
// falta
await R.hasta(() => H.C.enPaso === 'callada', 90); await otra('callada'); await R.corre(1); return [R.paso(), H.C.gato.modo, H.C.gato.raiz.position.toArray(), R.dicho.slice(-9)];
---
// conchas
if (H.M.capitan.pos.z < -60) await R.anda([[11.7, -71], [11.7, -61]]); if (H.M.capitan.pos.z < -48) await R.anda([[2, -54], [0, -52], [0, -46]]); if (H.M.capitan.pos.z < -42) await R.anda([[0, -41.5]]); await R.anda([[-6.5, -34], [-8.4, -24], [-10.4, -20]]); const c = { x: -19.1, z: -12.5 }, a = Math.atan2(-20 - c.z, -10.4 - c.x); await R.anda([[c.x + Math.cos(a) * 5.2, c.z + Math.sin(a) * 5.2]], { cerca: 0.4 }); await R.corre(1.5); return [R.paso(), R.dicho.slice(-5)];
---
// cortina
await R.anda([[-19.1, -8.6], [-23.2, -8.6], [-25.4, -7.4]], { cerca: 0.4 }); await R.corre(1); { const g = H.C.gato.raiz.position; R.mira(g.x, g.y + 0.1, g.z); } await R.corre(1); return [R.paso(), R.dicho.slice(-4)];
---
// cesta
await R.anda([[-26.4, -6.2]], { cerca: 0.35 }); { const g = H.C.gato.raiz.position; R.mira(g.x, g.y + 0.1, g.z); } R.calla = true; await R.corre(3.4); return [R.paso().rumbo, R.dicho.slice(-3)];
---
// balda
R.calla = false; await R.hasta(() => /balda/.test(R.paso().rumbo || ''), 30); await R.corre(1); { const g = P().silencio.grupo.position; R.mira(g.x, g.y, g.z); } await R.corre(0.3); return [R.paso(), H.C.gato.modo, R.dicho.slice(-3)];
---
// llevarlo
await R.anda([[-28.8, -6.6]], { cerca: 0.4 }).catch(() => 0); await R.usa('coro-silencio-2'); await R.hasta(() => /Llévate/.test(R.paso().rumbo || ''), 30); await R.corre(1); await R.usa('llevar-silencio'); await R.hasta(() => H.C.enPaso === 'llevar', 20); await otra('llevar'); await R.corre(1.5); return [R.paso(), R.dicho.slice(-4)];
---
// enlamano
await R.anda([[-26.4, -7.2], [-24.6, -8.4]], { cerca: 0.4 }); await R.corre(1); return [R.paso(), R.dicho.slice(-3)];
---
// noche
await R.anda([[-23, -8.8], [-19.1, -8.6], [-14.4, -16.4], [-10.4, -20], [-8.4, -24]], { cerca: 0.4 }); await R.corre(4); R.mira(0, 6, -66); await R.corre(1); return [R.paso().rumbo, R.dicho.slice(-3)];
---
// oscuras
await R.anda([[-6.5, -34], [0, -41.5], [0, -51]]); R.mira(-2, 0.4, -66); await R.corre(3); return [R.paso().rumbo, R.dicho.slice(-3)];
---
// pretil
await R.anda([[6, -55.6], [11.6, -64.4], [11.6, -66]], { cerca: 0.35 }); await R.usa('dejar-silencio'); await R.corre(1.6); return [R.paso(), R.dicho.slice(-3)];
---
// grada
await R.hasta(() => H.C.enPaso === 'escuchar', 20); await otra('escuchar'); await R.corre(4); await R.usa('coro-grada-0'); await R.corre(4); return [R.paso(), H.C.gato.modo, R.dicho.slice(-5)];
---
// compas3
await R.corre(20); return [R.paso().rumbo, H.C.gato.modo];
---
// compas6
await R.corre(22); return R.paso().rumbo;
---
// compas9
await R.corre(20.5); return R.paso().rumbo;
---
// silencio
await R.hasta(() => H.M.sitio.piezas.silencio.grupo.brillo > 1.24, 60); { const s = H.C.sonda.raiz.position; return [R.paso().rumbo, s.toArray(), H.M.sonido.master?.gain.value]; }
---
// palabra
await R.hasta(() => R.dicho.some(d => /Precioso/.test(d)), 40).catch(e => e); await R.corre(0.4); return R.dicho.slice(-2);
---
// aplauso
await R.corre(3); return R.dicho.slice(-2);
---
// tercera
await R.hasta(() => H.C.enPaso === 'tapa', 90); await otra('tapa'); await R.corre(1); return [R.paso(), R.dicho.slice(-12)];
---
// subida
if (H.M.capitan.sentado) { R.tecla('keydown', 'KeyW'); await R.corre(0.3); R.tecla('keyup', 'KeyW'); await R.corre(0.6); } await R.anda([[11.35, -66]], { cerca: 0.35 }); await R.hasta(() => /tapa/.test(R.paso().rumbo || ''), 40); { const s = H.C.sonda.raiz.position; R.mira(s.x, s.y + 0.4, s.z); } await R.corre(0.5); return [R.paso(), H.C.sonda.raiz.position.toArray(), R.dicho.slice(-3)];
---
// papel
R.calla = true; await R.usa('tapa'); await R.corre(2.6); return R.paso();
---
// caracola
R.calla = false; await R.hasta(() => H.C.enPaso === 'caracola', 40); await otra('caracola'); await R.hasta(() => /caracola/.test(R.paso().rumbo || ''), 30); { const s = H.C.cosas.recuerdo.grupo.position; R.mira(s.x, s.y, s.z); } await R.corre(0.5); return [R.paso(), R.dicho.slice(-5)];
---
// final
await R.usa('recuerdo-marea'); await R.corre(1); R.pulsa('KeyE'); await R.hasta(() => H.P.fin('marea'), 40); await otra(null); await R.corre(5); return [R.paso(), R.dicho.slice(-4)];
---
// vuelta
if (H.M.capitan.pos.z < -50) { if (H.M.capitan.pos.x > 5) await R.anda([[11.6, -61], [6, -55.6]]); await R.anda([[0, -51], [0, -41.5], [6, -35], [7.6, -28], [6.6, -21.5], [0, -14], [0, 1]]); } await R.corre(9); return [R.paso(), R.dicho.slice(-4)];
