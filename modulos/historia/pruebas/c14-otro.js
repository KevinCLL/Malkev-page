// c14-otro.js · (Destripa el final.) Volver otro día al último sitio, con todo ya hecho: la partida lleva `final` y el capítulo acabado. node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=casa&limpio=1&prueba=1&calidad=medio&partida=…" "/tmp/c14-%.png" 960 540 pruebas/c14-otro.js
// llegada
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H, { elige: () => +(new URLSearchParams(location.search).get('dice') || 0) }); window.Q = new URLSearchParams(location.search); window.P = () => H.M.sitio.piezas; /** El rodeo a la mesa, si se está al fondo. */ window.vuelta = () => H.M.capitan.pos.z < -7 ? [[0, -8.1], [-2, -7.4], [-1.7, -4.2]] : []; window.F = () => H.C.f;
const { puntoCamino } = await import('/modulos/historia/sitios/casa/medidas.js'); window.bueno = Array.from({ length: 24 }, (_, i) => { const p = puntoCamino(0.02 + i / 24.5); return [p.x, p.z]; });
/** Con &retoma=1 en la dirección, sale y vuelve a entrar al empezar cada paso, como quien lo deja para otro día. */
window.otra = async () => { if (!/[?&]retoma/.test(location.search)) return; const a = H.C; await R.corre(0.3); H.capitulo('casa', { viaje: false }); await R.hasta(() => H.C && H.C !== a && (H.C.enPaso || H.P.fin('casa')), 60); await R.corre(1.5); console.log('RETOMA', JSON.stringify(R.paso())); };
await R.hasta(() => H.C && H.M.sitio?.piezas?.atlas, 60); await R.corre(4); return R.paso();
---
// camino
await R.anda(bueno.slice(0, 21), { corre: true }); R.mira(0, 4, 0); await R.corre(0.5); return R.paso();
---
// nota
await R.anda([[0.7, 2], [0.1, 0.9]]); R.calla = true; await R.usa('nota'); await R.hasta(() => H.M.hud.abiertos.size, 10); await new Promise(r => setTimeout(r, 200)); return R.paso();
---
// dentro
R.calla = false; await R.corre(1); await R.anda([[0.9, 0.6], [0.7, -2.4]]).catch(async () => { await R.usa('puerta').catch(() => {}); await R.corre(3); await R.anda([[0.7, -2.4]]); }); R.mira(3.4, 0.5, -1); await R.corre(4); return R.paso();
---
// cuerda
await R.anda([[-1.7, -4.2], [-2, -7.4], [0, -8.1], [2.8, -8]]); for (let i = 0; i < 3; i++) { await R.usa('cuerda'); await R.corre(1.3); } R.mira(1.4, 2, -5); await R.corre(2); return R.paso();
---
// vienen
await R.corre(9); await R.anda([[0, -8.1], [-2, -7.4], [-1.7, -4.2], [0.6, -2.6]]); R.mira(0.4, 2.5, 6); await R.corre(6); return [R.paso(), R.dicho.slice(-5)];
---
// sentadas
await R.hasta(() => P().hora && H.C.f.libre, 160); await R.anda([[2, -2.6]]); R.mira(4, 0.9, -5.6); await R.corre(0.6); return [R.paso(), R.dicho.slice(-6)];
---
// silla
await R.anda([[7.2, -3.42], [8.8, -3.6], [9.4, -4.6]]); await R.usa('silla'); await R.corre(6); R.mira(2, 1.1, -5.8); await R.corre(0.2); return [R.paso(), P().hora.k];
---
// tarde
await R.hasta(() => P().hora.k < 0.02, 60); await R.corre(8); R.mira(2, 1.1, -5.8); await R.corre(0.2); return [R.paso(), P().hora.k];
---
// titulo
R.tecla('keydown', 'KeyS'); await R.corre(0.6); R.tecla('keyup', 'KeyS'); await R.corre(1); await R.anda([[9.4, -5.6], [8.8, -8.2], [4.75, -8.1]]); while (!P().atlas.primera) { await R.usa('hoja-atras'); await R.corre(1.2); } R.mira(4.9, 1.02, -8.95); await R.corre(0.4); return [R.paso(), P().atlas.estado, H.M.usables().map(u => u.id).slice(0, 9)];
---
// cambia
R.calla = true; await R.usa('retitulo'); await R.hasta(() => H.M.hud.abiertos.size, 20); await new Promise(r => setTimeout(r, 200)); const i = document.querySelector('.hs-escribe input'), antes = i.value; i.value = 'Las que volvieron'; i.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('.hs-escribe').requestSubmit(); R.calla = false; await R.corre(3); R.mira(4.9, 1.02, -8.95); await R.corre(0.2); return [antes, H.P.d.titulo, P().atlas.estado];
---
// fuera
await R.anda([...vuelta(), [0.8, -2.5], [0.4, 1.2], ...bueno.slice(4, 21).reverse()], { corre: true }); await R.corre(3); R.mira(0, 6, 0); await R.corre(4); return [R.paso(), P().hora.k];
---
// vuelve
await R.corre(14); R.mira(0, 10, 0); await R.corre(0.2); return [R.paso(), P().hora.k, H.P.d.titulo, R.dicho.slice(-3)];
