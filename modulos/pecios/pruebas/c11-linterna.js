// c11-linterna.js · El robot juega el capítulo 11 entero. node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=linterna&limpio=1&prueba=1&calidad=medio" "/tmp/c11-%.png" 960 540 pruebas/c11-linterna.js
// llegada
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H, { elige: o => Math.min(window.cual || 0, o.length - 1) }); window.P = () => H.M.sitio.piezas; window.cap = () => H.M.capitan;
{ const p = R.paso; window.yo = () => { const q = p(); return [H.C.donde, q.paso, q.rumbo, q.en.join(' '), q.zona, q.habla].join(' | '); }; }
/** Un punto de El Rodeo: grados de vuelta, radio y altura. */
window.K = (g, r, y) => { const f = g * Math.PI / 180; return [-r * Math.sin(f), y, -6.31 + r * Math.cos(f)]; };
/** Vuela por esos puntos [x, y, z] (y: la de los pies), mirando hacia donde va, con la W. */
window.vuela = async (l, { cerca = 0.35, tope = 40 } = {}) => { const c = cap(); let w = false; const W = si => { if (si !== w) { w = si; R.tecla(si ? 'keydown' : 'keyup', 'KeyW'); } }; try { for (const [i, [x, y, z]] of l.entries()) { const t0 = R.t; for (;;) { const p = c.pos, v = c.vel, X = x - p.x, Y = y - p.y, Z = z - p.z, d = Math.hypot(X, Y, Z); if (d < cerca && (i < l.length - 1 || v.length() < 0.5)) break; if (R.t - t0 > tope) throw new Error(`no llego a ${[x, y, z].map(q => q.toFixed(2))}: ${JSON.stringify(R.paso())}`); const k = 0.9, a = [X - v.x * k, Y - v.y * k, Z - v.z * k], q = Math.hypot(...a); if (q > 0.12) { const [g, h] = H.M.rumbo(...a); c.yaw = g; c.pitch = h; W(true); } else W(false); await R.corre(1 / 30); } } } finally { W(false); } await R.corre(0.6); };
/** Sigue la conversación hasta que alguien diga eso, y ahí se para, para la foto. El trozo siguiente la suelta. `arma(re)` lo deja preparado antes de hacer otra cosa. */
window.arma = re => { const h = H.M.hud, f = h.alEmpezar, o = { ya: false }; h.alEmpezar = x => { f(x); if (!o.ya && re.test(x.texto)) { o.ya = R.calla = true; h.alEmpezar = f; } }; return o; };
window.frase = async (re, tope = 60) => { const o = arma(re); R.calla = false; await R.hasta(() => o.ya, tope); await R.corre(0.9); };
window.va = (...l) => R.anda(l, { cerca: 0.25 }); window.vaK = (...l) => R.anda(l.map(([g, r]) => { const [x, , z] = K(g, r, 0); return [x, z]; }), { cerca: 0.3 });
/** Cruza una puerta del agujero: se acerca por dentro, la abre, anda por el pasillo y sale por la otra. */
window.cruza = async (id, ...antes) => { const V = (z) => { const e = P().puertas[id].W.elements; return [e[12] + e[8] * z, e[14] + e[10] * z]; }; if (antes.length) await va(...antes); await va(V(1.4)); await R.usa('puerta-' + id); await R.corre(0.8); const s0 = P().sala, t0 = R.t; const [a, b] = V(0.3), [x, z] = V(-1.2); await va([a, b]); R.mira(x, 1.6, z); R.tecla('keydown', 'KeyW'); await R.hasta(() => P().sala !== s0, 12); await R.hasta(() => !P().cruces.dentro, 12); await R.corre(0.35); R.tecla('keyup', 'KeyW'); await R.corre(0.4); return `${s0}→${P().sala} ${(R.t - t0).toFixed(1)} s`; };
/** Con &retoma=1 en la dirección, sale y vuelve a entrar al empezar cada paso, como quien lo deja para otro día. */
window.otra = async paso => { if (!/[?&]retoma/.test(location.search)) return; const a = H.C; await R.corre(0.3); H.capitulo('linterna', { viaje: false }); await R.hasta(() => H.C && H.C !== a && (H.C.enPaso || H.P.fin('linterna') || H.M.hud.rumboE.lastChild.textContent), 60); await R.corre(1.5); const p = R.paso(), c = H.C, s = c.sonda?.raiz; console.log('RETOMA', JSON.stringify({ donde: c.donde, paso: p.paso, rumbo: p.rumbo, en: p.en, luces: P().bombillas ? H.M.sitio.S?.estado?.luces : undefined, encendida: P().encendida, sonda: s && [...s.position.toArray().map(v => +v.toFixed(2)), +s.rotation.y.toFixed(2), c.sonda.visible], gato: [c.gato.modo, c.gato.visible], usables: p.usables.filter(u => u.d < 3).map(u => u.id) })); if ((p.paso || null) !== paso) throw new Error(`debía retomar en ${paso} y va por ${p.paso}`); };
await R.hasta(() => H.C?.enPaso, 60); await R.corre(3); return yo();
---
// paquete
R.calla = false; R.mira(1.72, 0.95, 9.75); await R.corre(1); await R.usa('paquete'); await R.corre(1.2); return yo();
---
// lleva
R.calla = false; R.pulsa('KeyE'); await R.corre(1.4); await otra('puerta'); return yo();
---
// puerta
R.calla = false; await vuela([[1.2, -0.1, 6], [0.2, -0.2, 2.0]]); await R.usa('puerta'); await R.corre(1.6); await R.usa('puerta'); await R.corre(1.6); await R.usa('puerta'); await R.corre(2.4); return yo();
---
// recibidor
R.calla = false; await vuela([[0, 0, 0.4], [0, 0.1, -1.5]]); await otra('vuelta'); await R.corre(3); R.mira(...K(20, 4.4, 1.5)); await R.corre(3); return [yo(), R.dicho];
---
// cable
R.calla = false; await vuela([K(14, 4.6, 0.1)]); await R.usa('cable'); await R.corre(1); await vuela([K(33, 4.2, 0.1)]); R.mira(...K(48, 4.3, 1.8)); await R.corre(2); return yo();
---
// tramo1
R.calla = false; await R.usa('gancho-1'); await R.corre(1.2); await otra('vuelta'); if (!P().carrete.lleva) { await R.usa('cable'); await R.corre(0.5); } await vuela([K(42, 4.25, 0.2), K(55, 4.3, 0.5), K(75, 3.6, 0.5)]); R.mira(...K(110, 4.4, 1.8)); await R.corre(1.5); return yo();
---
// tramo2
R.calla = false; await vuela([K(95, 3.4, 0.4), K(112, 3.9, 0.4)]); await R.usa('gancho-2'); await R.corre(1.5); await vuela([K(122, 4.25, 0.5), K(140, 3.6, 0.8), K(150, 3.9, 0.8)]); R.mira(...K(178, 4.3, 2)); await R.corre(1.5); return yo();
---
// tramo3
R.calla = false; await vuela([K(160, 4.1, 0.8), K(178, 4.2, 0.8)]); await R.usa('gancho-3'); await R.corre(1.5); await vuela([K(186, 4.25, 0.9), K(205, 3.9, 1.1), K(216, 3.8, 1.1)]); await R.corre(2); return yo();
---
// cajon
R.calla = false; await R.usa('cajon-2'); await R.corre(3.5); return [yo(), R.dicho.slice(-8)];
---
// tramo4
R.calla = false; await otra('vuelta'); if (!P().carrete.lleva) { await vuela([K(205, 3.9, 1.1), K(188, 4.1, 0.9)]); await R.usa('cable'); await R.corre(0.5); await vuela([K(205, 3.9, 1.1)]); } await vuela([K(225, 3.8, 1.1), K(243, 4.2, 1.1)]); await R.usa('gancho-4'); await R.corre(1.5); await vuela([K(252, 4.25, 1.3), K(266, 4.0, 1.5), K(285, 3.6, 1.4)]); R.mira(...K(300, 5.6, 2.2)); await R.corre(4); return yo();
---
// enchufa
R.calla = false; await vuela([K(312, 3.5, 1.4), K(322, 3.3, 1.4)]); await R.usa('enchufe'); await R.corre(1.2); R.mira(...K(300, 4.6, 1.8)); await R.corre(2.6); return [yo(), H.C.gato.modo, H.C.gato.pos.toArray().map(v => +v.toFixed(2))];
---
// encendida
R.calla = false; await R.corre(6); await otra('escotilla'); return [yo(), R.dicho.slice(-6)];
---
// escotilla
R.calla = false; await vaK([318, 4.2], [326, 5.0]); await R.usa('valvula'); await R.corre(2.4); R.mira(...K(316, 9, 2.4)); await R.corre(1); return yo();
---
// aviso
R.calla = false; await R.hasta(() => !H.C.enPaso, 60); await R.corre(1); return [yo(), R.dicho.slice(-9)];
---
// salta
R.calla = false; await R.corre(1.6); return yo();
---
// boca
R.calla = false; await vaK([316, 5.4], [316, 7.4], [316, 8.6]); R.mira(...K(316, 12.4, 2.4)); await R.corre(1); return yo();
---
// cruza
R.calla = false; { const c = H.C; await R.usa('boca'); await R.corre(0.4); } return yo();
---
// dentro
R.calla = false; await R.hasta(() => H.C.donde === 'gusano' && H.C.enPaso, 90); await R.corre(4); return [yo(), R.dicho.slice(-3)];
---
// carrete
R.calla = false; await otra('carrete'); await R.usa('carrete'); await R.corre(2); R.mira(0.95, 0.3, -5.7); await R.corre(1); return yo();
---
// armario
R.calla = false; await otra('armario'); const r = await cruza('rellano:0'); await va([26, -2.2]); R.mira(26.5, 1.4, -6.5); await R.corre(1.5); return [r, yo(), R.dicho.slice(-3)];
---
// armario-luz
R.calla = false; await va([26, -2.6]); await R.usa('gancho-armario'); await R.corre(5); return [yo(), R.dicho.slice(-3)];
---
// hotel
R.calla = false; await otra('hotel'); const r = await cruza('armario:1', [26, -4.5]); await R.corre(1.5); return [r, yo()];
---
// hotel-luz
R.calla = false; await va([52, -4.4]); await R.usa('gancho-hotel'); await R.corre(6); return [yo(), R.dicho.slice(-4)];
---
// carton
R.calla = false; await otra('carton'); const r = await cruza('hotel:1', [52, -6.6]); await R.corre(1.5); return [r, yo()];
---
// carton-luz
R.calla = false; await va([80, -1.6], [80, -2.6], [80, -3.3], [80, -3.8]); await R.usa('gancho-carton'); await R.corre(6); return [yo(), R.dicho.slice(-4)];
---
// fichero
R.calla = false; await otra('fichero'); const r = await cruza('carton:1', [81.6, -3.3], [82.2, -4.4]); await R.corre(1.5); return [r, yo()];
---
// fichero-luz
R.calla = false; { const z = () => P().escalera.z; await va([107.7, Math.min(-1.2, z())], [107.68, z()]); await R.usa('escalera'); R.mira(106.4, 3.6, z()); R.tecla('keydown', 'KeyW'); await R.corre(3.4); R.tecla('keyup', 'KeyW'); await R.corre(0.8); await va([106.25, -4.85]); await R.usa('gancho-fichero'); await R.corre(6); } return [yo(), R.dicho.slice(-4)];
---
// baja
R.calla = false; { const z = P().escalera.z; await va([106.4, z]); await R.usa('escalera'); R.mira(106.4, 3.6, z); R.tecla('keydown', 'KeyS'); await R.corre(3.4); R.tecla('keyup', 'KeyS'); await R.corre(0.5); if (cap().pos.y > 1) { await va([107.6, z]); await R.corre(1.2); } } await otra('nevera'); return yo();
---
// nevera
R.calla = false; const r = await cruza('fichero:1', [108, -3.2]); await R.corre(1.5); return [r, yo(), R.dicho.slice(-3)];
---
// nevera-luz
R.calla = false; await va([133.1, -4.35]); await R.usa('gancho-nevera'); await R.corre(6); return [yo(), R.dicho.slice(-4)];
---
// caja
R.calla = false; await otra('quien'); arma(/Un momento/); const r = await cruza('nevera:1', [134.4, -4.0]); R.mira(200, 0.6, -4.8); await R.corre(1); return [r, yo()];
---
// un-momento
R.mira(199.9, 0.6, -4.9); await R.corre(1.6); return yo();
---
// alguien
await frase(/Guau/); await R.corre(0.7); return yo();
---
// apaga
await frase(/casco/); await frase(/última/); await R.corre(0.2); return yo();
---
// ves
await frase(/otra parte/); await R.corre(1); return yo();
---
// cuelga
R.calla = false; await R.hasta(() => H.C.enPaso === 'bombilla', 30); await otra('bombilla'); await R.corre(1); await va([201, -3.6]); await R.usa('gancho-caja'); await R.corre(0.9); R.mira(200, 0.5, -5); return yo();
---
// alfombra
await frase(/alfombra/); await R.corre(0.4); return yo();
---
// detras
await frase(/por detrás/); R.mira(200, 0.5, -6.5); await R.corre(0.4); return yo();
---
// paquete-suyo
R.calla = false; await R.hasta(() => H.C.enPaso === 'pilas', 40); await otra('pilas'); await frase(/Tornillos/); R.calla = false; await R.hasta(() => R.paso().usables.some(u => u.id === 'abrir'), 30); await va([200.1, -2.9]).catch(e => console.log(e.message.slice(0, 200))); R.mira(200.27, 0.1, -3.73); await R.corre(0.5); return yo();
---
// abierto
R.calla = false; await R.usa('abrir'); await R.corre(1.4); return yo();
---
// espalda
R.calla = false; await R.hasta(() => R.paso().usables.some(u => u.id === 'vieja'), 60); R.mira(199.85, 0.4, -4.1); await R.corre(0.5); return [yo(), R.dicho.slice(-9)];
---
// saca1
R.calla = false; await R.usa('vieja'); await R.corre(0.55); return yo();
---
// saca3
R.calla = false; await R.corre(1.5); await R.usa('vieja'); await R.corre(2.4); await R.usa('vieja'); await R.corre(1.6); R.mira(199.85, 0.4, -4.1); await R.corre(0.2); return yo();
---
// puertecita
R.calla = false; await R.hasta(() => H.C.enPaso === 'dentro', 60); await otra('dentro'); await R.corre(0.6); R.mira(199.85, 0.45, -4.1); await R.corre(0.4); return [yo(), R.dicho.slice(-8)];
---
// papel
R.calla = false; await R.usa('tapa'); R.calla = true; await R.corre(3.4); return yo();
---
// hueco-suyo
R.calla = false; await R.hasta(() => R.paso().usables.some(u => u.id === 'guardar'), 60); R.mira(199.85, 0.45, -4.1); await R.corre(0.4); return [yo(), R.dicho.slice(-7)];
---
// guarda
R.calla = false; await R.usa('guardar'); await R.corre(0.7); return yo();
---
// clic
R.calla = false; await R.hasta(() => H.C.enPaso === 'nuevas', 60); await otra('nuevas'); await R.corre(0.5); return [yo(), R.dicho.slice(-9)];
---
// nueva1
R.calla = false; await R.usa('nueva'); await R.corre(1.5); return yo();
---
// nueva3
R.calla = false; await R.usa('nueva'); await R.corre(2); await R.usa('nueva'); await R.corre(1.7); return yo();
---
// puertas
R.calla = false; await R.corre(2.2); return yo();
---
// abrirla
R.calla = false; await R.hasta(() => H.C.enPaso === 'caja', 60); await otra('caja'); await R.hasta(() => R.paso().usables.some(u => u.id === 'solapa'), 60); await va([200.15, -4.6]).catch(e => console.log(e.message.slice(0, 200))); R.mira(200, 0.45, -5.7); await R.corre(0.5); return [yo(), R.dicho.slice(-9)];
---
// solapa
R.calla = false; await R.usa('solapa'); await R.corre(2.2); return yo();
---
// ocupado
await frase(/Ocupado/); await R.corre(0.5); return [yo(), R.dicho.slice(-7)];
---
// todavia
await frase(/Todavía/); await R.corre(0.3); return yo();
---
// toma
R.calla = false; await R.hasta(() => H.C.enPaso === 'adios', 60); await otra('adios'); await R.hasta(() => R.paso().usables.some(u => u.id === 'recuerdo-linterna'), 60); await va([199.3, -3.3]).catch(e => console.log(e.message.slice(0, 200))); R.mira(198.65, 0.2, -4.59); await R.corre(0.6); return [yo(), R.dicho.slice(-5)];
---
// recuerdo
R.calla = false; await R.usa('recuerdo-linterna'); await R.corre(1.3); return yo();
---
// fondo
R.calla = false; R.pulsa('KeyE'); await frase(/Por ahí ya/); await R.corre(0.4); return [yo(), R.dicho.slice(-9)];
---
// entra
await frase(/Entro un momento/); await R.corre(2.4); return yo();
---
// no-apagueis
R.calla = false; await R.hasta(() => !H.C.enPaso, 60); await R.corre(4); return [yo(), R.dicho.slice(-9)];
---
// vuelve
R.calla = false; const r = await cruza('caja:1', [196.6, -3.4]); await R.corre(1); R.mira(0, 1.4, 0.2); await R.corre(1); return [r, yo()];
---
// rodeo
R.calla = false; await va([0, -1.6]); await R.usa('salida'); await R.hasta(() => H.C.donde === 'rodeo' && H.C.enPaso, 90); await R.corre(2); return yo();
---
// tarde
R.calla = false; await R.hasta(() => H.C.enPaso === 'hueco', 90); await otra('hueco'); return [yo(), R.dicho.slice(-13)];
---
// hueco
R.calla = false; await vaK([316, 6.6], [316, 5.0], [300, 4.0], [285, 3.7], [266, 4.0], [252, 4.25], [238, 4.0], [222, 3.7]); if (!P().cajon.abierto) { await R.usa('cajon-2'); await R.corre(1.4); } R.mira(...P().cajon.hueco.toArray()); await R.corre(0.4); return yo();
---
// cuarta
R.calla = false; await R.usa('hueco'); await R.corre(1); return yo();
---
// quinto-pino
R.calla = false; await R.hasta(() => H.P.fin('linterna'), 90); await R.corre(1); return [yo(), R.dicho.slice(-13)];
