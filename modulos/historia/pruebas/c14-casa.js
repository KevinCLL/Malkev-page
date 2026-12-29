// c14-casa.js · (Destripa el final.) El robot juega el último capítulo entero. node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=casa&limpio=1&prueba=1&calidad=medio&partida=…" "/tmp/c14-%.png" 960 540 pruebas/c14-casa.js
// llegada
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H, { elige: () => +(new URLSearchParams(location.search).get('dice') || 0) }), Q = new URLSearchParams(location.search); window.P = () => H.M.sitio.piezas; window.F = () => H.C.f;
const { puntoCamino } = await import('/modulos/historia/sitios/casa/medidas.js'); window.bueno = Array.from({ length: 24 }, (_, i) => { const p = puntoCamino(0.02 + i / 24.5); return [p.x, p.z]; });
/** Con &retoma=1 en la dirección, sale y vuelve a entrar al empezar cada paso, como quien lo deja para otro día. */
window.otra = async () => { if (!/[?&]retoma/.test(location.search)) return; const a = H.C; await R.corre(0.3); H.capitulo('casa', { viaje: false }); await R.hasta(() => H.C && H.C !== a && (H.C.enPaso || H.P.fin('casa')), 60); await R.corre(1.5); console.log('RETOMA', JSON.stringify(R.paso())); };
await R.hasta(() => H.C?.enPaso, 60); await R.corre(3); return R.paso();
---
// cruce
R.mira(-0.2, -2.6, 38.9); await R.usa('cometa'); await R.corre(9); return R.paso();
---
// camino
await R.anda(bueno.slice(0, 9), { corre: Q.has('corre') }); return R.paso();
---
// margaritas
await R.anda(bueno.slice(9, 14), { corre: Q.has('corre') }); return R.paso();
---
// casa
await R.anda(bueno.slice(14, 21), { corre: Q.has('corre') }); R.mira(0, 4, 0); await R.corre(0.5); return R.paso();
---
// banco
await R.anda([[-3.6, 2.6]]); await R.usa('banco'); await R.corre(6); return R.paso();
---
// puerta
await R.anda([[-1.2, 3.4], [0.4, 2.6]]); await R.corre(0.5); await otra(); await R.usa('nota'); await R.corre(1); return R.paso();
---
// empuja
await R.usa('puerta'); await R.corre(4); return R.paso();
---
// dentro
await R.anda([[0.9, 0.4], [0.8, -2.2]]); await R.corre(1.5); R.mira(3, 0.6, -5); await R.corre(1); return R.paso();
---
// zapatilla
await R.hasta(() => F().gato && H.C.gato.modo === 'tumbado' || R.t > 400, 40).catch(e => console.log(e.message)); R.mira(2.46, 0.2, -0.98); await R.corre(1); return [R.paso(), H.C.gato.modo, H.C.gato.raiz.position];
---
// tibias
await R.anda([[1.4, -2.8]]); await otra(); await R.usa('zapatillas'); await R.corre(4); R.mira(2.6, 0.2, -1.1); await R.corre(0.3); return R.paso();
