// c14-casa.js · (Destripa el final.) El robot juega el último capítulo entero. node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=casa&limpio=1&prueba=1&calidad=medio&partida=…" "/tmp/c14-%.png" 960 540 pruebas/c14-casa.js
// llegada
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H, { elige: () => +(new URLSearchParams(location.search).get('dice') || 0) }); window.Q = new URLSearchParams(location.search); window.P = () => H.M.sitio.piezas; /** El rodeo a la mesa, si se está al fondo. */ window.vuelta = () => H.M.capitan.pos.z < -7 ? [[0, -8.1], [-2, -7.4], [-1.7, -4.2]] : []; window.F = () => H.C.f;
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
await R.anda([[-1.2, 3.4], [-0.1, 1.2]]); await R.corre(0.5); await otra(); await R.anda([[-0.1, 0.9]]); await R.usa('nota'); await R.corre(1); return R.paso();
---
// empuja
await R.anda([[0.4, 0.8]]); await R.usa('puerta'); await R.corre(4); return R.paso();
---
// dentro
await R.anda([[0.9, 0.2], [0.8, -2.2]]); await R.corre(1.5); R.mira(3, 0.6, -5); await R.corre(1); return R.paso();
---
// zapatilla
await R.hasta(() => F().gato && Math.abs(H.C.gato.raiz.position.x - 2.46) < 0.02, 40).catch(e => console.log(e.message.slice(0, 300))); await R.corre(2); await R.anda([[1.5, -2.6]]); R.mira(2.46, 0.2, -0.98); await R.corre(1); return [R.paso(), H.C.gato.modo, H.C.gato.raiz.position];
---
// tibias
await otra(); await R.anda([[1.5, -2.7], [2.4, -2.5]]); await R.usa('zapatillas'); await R.corre(4); R.mira(2.6, 0.2, -1.1); await R.corre(0.3); return R.paso();
---
// tetera
await R.anda([[0, -2.9], [-1.6, -4.2], [-3.1, -4.2]]); await R.usa('paciencia'); await R.corre(6); return R.paso();
---
// barreno
await R.anda([[-2.4, -4.5]]); await R.usa('marea'); await R.corre(6); return R.paso();
---
// horno
await R.usa('nana'); await R.corre(9); return R.paso();
---
// ventana
await R.usa('lirio'); await R.corre(6); return R.paso();
---
// lampara
await R.anda([[-2.2, -7.4], [0, -8.1], [2.2, -8.1]]); await R.usa('polilla'); await R.corre(6); return R.paso();
---
// libro
await R.anda([[4.75, -8.1]]); R.mira(4.75, 1.02, -9); await R.corre(1.2); return R.paso();
---
// pagina
await R.usa('hoja-atras'); await R.corre(2.2); await R.usa('hoja-atras'); await R.corre(0.45); R.mira(4.75, 1.02, -9); return [R.paso(), P().atlas.estado];
---
// pasillo
await R.corre(2); await R.anda([[7, -8.4], [8.45, -9.1], [8.45, -12.2]]); await R.corre(5); R.mira(8.45, 1.6, -16); await R.corre(0.4); return R.paso();
---
// dibujos
await R.anda([[8.3, -14.2], [4.4, -14.2]]); await R.corre(6); return R.paso();
---
// alacena
await R.anda([[8.3, -14.2], [8.45, -12], [8.45, -9.1], [9.6, -7.4]]); await R.usa('linterna'); await R.corre(6); return R.paso();
---
// silla
await R.anda([[9.3, -5.4]]); await R.usa('silla'); await R.corre(5); return R.paso();
---
// altillo
await R.anda([[9.4, -4.6], [8.8, -3.6], [7.2, -3.42], [5.6, -3.42], [4.5, -2.6], [4.5, -1.9]]); await R.usa('escalera'); R.tecla('keydown', 'KeyW'); await R.corre(0.3); H.M.capitan.pitch = 0.4; await R.hasta(() => H.M.capitan.modo === 'andar', 20); R.tecla('keyup', 'KeyW'); await R.corre(1); R.mira(0, 1, -7); await R.corre(0.5); return R.paso();
---
// arcon
await R.anda([[6.9, -1.9]]); await R.usa('duermevela'); await R.corre(7); return R.paso();
---
// baja
await R.anda([[6.5, -1.4]]); await R.usa('Bajar por la escala'); H.M.capitan.pitch = -1; R.tecla('keydown', 'KeyW'); await R.hasta(() => { H.M.capitan.pitch = -1; return H.M.capitan.modo === 'andar'; }, 20); R.tecla('keyup', 'KeyW'); await R.corre(1); return R.paso();
---
// farol
await R.anda([[3, -2.7], [0.9, -2.4], [0.9, 0.4], [1.4, 3.2], [9, 3.6], [15.2, 3.4]]); await R.usa('farolillo'); await R.corre(6); console.log('vistas', H.C.estado.vistas?.length, JSON.stringify(H.C.estado.vistas)); return R.paso();
---
// hueco
await R.anda([[9, 3.6], [1.4, 3.2], [0.9, 0.4], [0.9, -2.6], [-1.7, -4.2], [-2, -7.4], [0, -8.1], [4.75, -8.1]]); for (let i = 0; i < 8 && !P().atlas.ultima; i++) { await R.usa('hoja-alante'); await R.corre(1.9); } R.mira(4.98, 1.02, -8.9); await R.corre(0.5); return [R.paso(), P().atlas.estado];
---
// posa1
if (H.M.capitan.pos.z > -7) await R.anda([[0.9, -2.6], [-1.7, -4.2], [-2, -7.4], [0, -8.1], [4.75, -8.1]]); await R.usa('dejar-hoja'); await R.corre(1.4); return R.paso();
---
// posa2
await R.corre(3.2); return H.C.enPaso;
---
// posa3
await R.corre(1.6); return H.C.enPaso;
---
// posa4
await R.corre(2.2); return H.C.enPaso;
---
// posa5
R.calla = true; await R.corre(2.6); return H.C.enPaso;
---
// pie
await R.hasta(() => H.M.hud.abiertos.size, 20); await R.corre(0.4); return R.paso();
---
// cuerda
R.calla = false; await R.hasta(() => H.C.enPaso === 'campana', 20); await otra(); await R.anda([[2.9, -8.1]]); await R.corre(0.5); R.mira(2.72, 1.3, -9.22); await R.corre(0.3); return R.paso();
---
// tira1
await R.usa('cuerda'); await R.corre(0.4); R.mira(2.72, 3.2, -9.3); await R.corre(0.1); return R.paso();
---
// tira3
await R.corre(1.2); await R.usa('cuerda'); await R.corre(1.6); await R.usa('cuerda'); await R.corre(1.4); return R.paso();
---
// silencio
await R.usa('cuerda'); await R.corre(4); R.mira(-0.9, 4.9, -9.9); await R.corre(1); return R.paso();
---
// titulo
await R.hasta(() => H.C.estado.titulo, 40); await R.corre(1.5); return [R.paso(), H.M.subtitulo, R.dicho.slice(-6)];
---
// sal
await R.hasta(() => H.C.enPaso === 'contestan', 20); await otra(); await R.anda([...vuelta(), ...(H.M.capitan.pos.z < -0.5 ? [[0.8, -2.4], [0.9, 0.2]] : []), [0.8, 2.6]]); R.mira(0, 12, 60); await R.corre(1); return R.paso();
---
// luces1
await R.corre(6); R.mira(4, 14, 60); await R.corre(0.3); return [R.paso(), R.dicho.slice(-4)];
---
// luces2
await R.corre(16); R.mira(-4, 16, 60); await R.corre(0.3); return R.paso();
---
// luces3
await R.corre(16); R.mira(0, 10, 40); await R.corre(0.3); return R.paso();
---
// corro
await R.hasta(() => H.C.enPaso === 'llegan', 90); await otra(); R.mira(0, 1.2, 8); await R.corre(0.3); return [R.paso(), R.dicho.slice(-14)];
---
// nace
await R.corre(1.6); R.mira(0.1, 1, 5); await R.corre(0.2); return R.paso();
---
// entran1
await R.anda([[2.6, 2.6]]); await R.corre(4); R.mira(0.5, 0.8, 2.5); await R.corre(0.2); return [R.paso(), [...H.C.cosas.reparto ? [] : []]];
---
// entran2
await R.corre(8); R.mira(0.2, 0.8, 1); await R.corre(0.2); return R.paso();
---
// entran3
await R.corre(12); R.mira(-0.5, 0.9, 5); await R.corre(0.2); return R.paso();
---
// farolillo
await R.hasta(() => H.C.cosas.farolillo.visible, 90); await R.corre(1.4); const f = H.C.cosas.farolillo.raiz.position; R.mira(f.x, 0.6, f.z); await R.corre(0.1); return [R.paso(), R.dicho.slice(-8)];
---
// todas
await R.hasta(() => H.C.enPaso === 'cancion', 120); console.log(R.dicho.slice(-16).join('\n')); await otra(); await R.anda([[0.9, 0.3], [0.8, -2.4]]); R.mira(3.6, 0.9, -5.6); await R.corre(0.4); return R.paso();
---
// cancion
await R.corre(9); R.mira(4.2, 0.9, -4.6); await R.corre(1); return R.paso();
---
// horno-abre
await R.hasta(() => H.C.enPaso === 'bizcocho', 60); await otra(); await R.anda([[-1.6, -4.2], [-2.3, -5.0]]); await R.usa('horno'); await R.corre(1.4); R.mira(-3.6, 0.9, -5.85); await R.corre(0.2); return R.paso();
---
// lleva
await R.usa('sacar'); await R.corre(1.6); await R.anda([[-1.6, -4.2], [0.2, -2.9]]); R.mira(3.4, 0.9, -5.6); await R.corre(0.4); return R.paso();
---
// mesa
await R.anda([[2.4, -3.2]]); await R.usa('mesa'); await R.corre(1.8); R.mira(3.7, 0.9, -5.6); await R.corre(0.1); return R.paso();
---
// tetera2
await R.hasta(() => H.C.enPaso === 'te', 30); await otra(); await R.anda([[0, -2.9], [-1.6, -4.2], [-3.1, -4.2]]); await R.hasta(() => H.M.usables().some(u => u.id === 'tetera'), 20); await R.usa('tetera'); await R.corre(1.2); return R.paso();
---
// ronda
await R.anda([[-1.6, -4.2], [0.4, -2.8]]); R.mira(3.4, 1.2, -5.6); await R.corre(3); return R.paso();
---
// siete
await R.hasta(() => H.C.enPaso === 'tarde', 90); await otra(); await R.anda([[4.2, -3.1], [5.6, -3.42], [7.2, -3.42], [8.8, -3.6], [9.3, -4.6]]); await R.corre(0.2); await R.usa('silla'); await R.corre(1.5); return R.paso();
---
// trozos
await R.corre(7); return R.paso();
---
// quince
await R.corre(5); R.mira(2.4, 0.5, -1); await R.corre(0.4); return R.paso();
---
// sol1
await R.hasta(() => P().hora.k < 0.75, 60); R.mira(1.5, 1.6, -6.4); await R.corre(0.2); return [R.paso(), P().hora.k];
---
// sol2
await R.hasta(() => P().hora.k < 0.3, 60); R.mira(1.5, 1.6, -6.4); await R.corre(0.2); return [R.paso(), P().hora.k];
---
// sol3
await R.hasta(() => H.C.enPaso === 'sobremesa', 60); await otra(); R.mira(2, 1.1, -5.8); await R.corre(4); return [R.paso(), P().hora.k];
---
// sobremesa
await R.hasta(() => H.C.enPaso === 'titulo', 200); console.log(R.dicho.slice(-34).join('\n')); await otra(); return R.paso();
---
// levanta
R.tecla('keydown', 'KeyS'); await R.corre(0.6); R.tecla('keyup', 'KeyS'); await R.corre(1); await R.anda([[9.4, -4.4]]); R.mira(3, 1, -5.8); await R.corre(1); return R.paso();
---
// habla
await R.anda([[8.8, -3.6], [7.2, -3.42], [6.3, -3.42]]); await R.usa('habla-cometa'); await R.corre(2); return [R.paso(), R.dicho.slice(-3)];
---
// portada
await R.anda([[7.2, -3.42], [8.8, -3.6], [9.4, -5.6], [8.8, -8.2], [4.75, -8.1]]); await R.hasta(() => H.M.usables().some(u => u.id === 'titulo'), 60); R.calla = true; await R.usa('titulo'); await R.hasta(() => H.M.hud.abiertos.size, 40); await new Promise(r => setTimeout(r, 300)); const i = document.querySelector('.hs-escribe input'); i.value = Q.get('titulo') || 'Atlas de las cosas encendidas'; i.dispatchEvent(new Event('input', { bubbles: true })); return R.paso();
---
// escrito
if (Q.has('dejado')) document.querySelector('.hs-escribe .otro').click(); else document.querySelector('.hs-escribe').requestSubmit(); R.calla = false; await R.corre(1.2); R.mira(4.9, 1.02, -8.95); await R.corre(0.2); return [R.paso(), P().atlas.estado, H.P.d.titulo];
---
// acabado
await R.hasta(() => H.P.d.final, 40); await R.corre(4); console.log(R.dicho.slice(-8).join('\n')); return [R.paso(), H.P.fin('casa'), H.P.d.final];
---
// tres
await R.anda([...vuelta(), [0.8, -2.5]]); R.mira(3.2, 0.2, -1.2); await R.corre(1); return R.paso();
---
// nota2
await R.anda([[0.9, 0.9], [-0.1, 1.4]]); R.calla = true; await R.usa('nota'); await R.hasta(() => H.M.hud.abiertos.size, 10); await new Promise(r => setTimeout(r, 200)); return R.paso();
---
// camino2
R.calla = false; await R.corre(2); await R.anda([[-1, 4.5], ...bueno.slice(14, 21).reverse()]); const g = H.C.gato.raiz.position; R.mira(0, 3, 0); await R.corre(0.4); return [R.paso(), P().hora.k, [g.x, g.y, g.z].map(v => +v.toFixed(1))];
---
// atras
await R.anda(bueno.slice(4, 14).reverse()); await R.hasta(() => H.M.hud.rumboE.textContent.includes('atrás'), 20).catch(e => console.log(e.message.slice(0, 200))); R.mira(0, 5, 0); await R.corre(5); return [R.paso(), P().hora.k];
---
// atras2
await R.corre(12); R.mira(0, 14, 0); await R.corre(0.3); return R.paso();
---
// libelula
await R.corre(14); await R.anda(bueno.slice(0, 4).reverse()); await R.anda([[-2.4, 41.6]]); R.mira(-5.15, -3, 43.5); await R.corre(1); console.log(R.dicho.join('\n')); return [R.paso(), R.t];
