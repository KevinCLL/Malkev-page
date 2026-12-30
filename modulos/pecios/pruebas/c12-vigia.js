// c12-vigia.js · El robot juega el capítulo 12 entero. node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=vigia&limpio=1&prueba=1&calidad=medio" "/tmp/c12-%.png" 960 540 pruebas/c12-vigia.js
// llegada
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H, { elige: o => Math.min(window.cual || 0, o.length - 1) }); window.P = () => H.M.sitio.piezas; window.cat = () => P().catalejo; window.va = (...l) => R.anda(l, { cerca: 0.2 }); { const p = R.paso; window.yo = () => { const q = p(); return [q.paso, q.rumbo, q.en.join(' '), q.zona, q.habla].join(' | '); }; }
/** Con &retoma=1 en la dirección, sale y vuelve a entrar al empezar cada paso, como quien lo deja para otro día. */
window.otra = async paso => { if (!/[?&]retoma/.test(location.search)) return; const a = H.C; await R.corre(0.3); H.capitulo('vigia', { viaje: false }); await R.hasta(() => H.C && H.C !== a && (H.C.enPaso || H.P.fin('vigia')), 60); await R.corre(1.5); const p = R.paso(), c = H.C, s = c.sonda.raiz; console.log('RETOMA', JSON.stringify({ paso: p.paso, rumbo: p.rumbo, en: p.en, invento: P().invento.fase, luz: !!P().encendida, sabana: !!P().sabana.vista, sonda: s.position.toArray().map(v => +v.toFixed(2)), ry: +s.rotation.y.toFixed(2), gato: c.gato.modo, linterna: c.cosas.linterna.visible, foco: P().foco.activo, medias: P().manos.lista.map(m => `${m.id}:${m.hecha ? 'hecha' : ''}${m.puesta ? ' puesta' : ''}`).join() })); if ((p.paso || null) !== paso) throw new Error(`debía retomar en ${paso} y va por ${p.paso}`); };
/** Mueve los dos oculares hasta que casan: el izquierdo con las teclas, el derecho con el ratón. */
window.enfoca = async () => { const T = { x: ['KeyA', 'KeyD'], y: ['KeyS', 'KeyW'] }, abajo = {}; const pon = (c, si) => { if (!!abajo[c] !== si) { abajo[c] = si; R.tecla(si ? 'keydown' : 'keyup', c); } }; for (let i = 0; i < 900 && !cat().enfocado; i++) { const [a, b] = cat().ojo; for (const e of ['x', 'y']) { const v = Math.abs(a[e]) < 0.0025 ? 0 : -Math.sign(a[e]); pon(T[e][0], v < 0); pon(T[e][1], v > 0); } H.M.manda.dx += -b.x / 0.15 * 0.12; H.M.manda.dy += b.y / 0.15 * 0.12; await R.corre(1 / 30); } for (const c in abajo) pon(c, false); return cat().enfocado; };
/** Lleva la vista del catalejo a un sitio del cielo. */
window.apunta = async (a, b, n = 45) => { for (let i = 0; i < n; i++) { const [y, p] = cat().hacia; H.M.manda.dx += (y + Math.atan(a)) / 0.42 * 0.25; H.M.manda.dy += (p - Math.atan(b)) / 0.42 * 0.25; await R.corre(1 / 30); } };
await R.hasta(() => H.C?.enPaso, 60); await R.corre(3); return yo();
---
// puerta
await va([0.4, 3.2], [0, 1.4]); R.mira(0, 1.4, 0); await R.corre(1); return yo();
---
// abre
await R.usa('puerta'); await R.corre(2.4); await R.usa('puerta'); await R.corre(1.6); R.mira(0, 1.5, -3); await R.corre(0.5); return yo();
---
// entrada
await va([0, -0.9], [0, -2.4]); await otra('quien'); await R.corre(2.5); return yo();
---
// taller
await va([-0.2, -4.4], [-0.9, -6.6]); await R.corre(1); R.mira(-1.2, 1.5, -11); await R.corre(1.5); return yo();
---
// obra
await va([-1.2, -7.9], [-1.2, -9.4], [-0.8, -11]); R.mira(-1, 1.3, -15.4); await R.corre(1.5); return [yo(), R.dicho];
---
// sombra
await va([-0.75, -12.4]); R.mira(-1.2, 1.35, -15.4); await R.corre(2.2); return [yo(), R.dicho.slice(-6)];
---
// charla
await R.hasta(() => R.dicho.some(d => d.includes('No me giro')), 60); await R.corre(0.4); return R.dicho.slice(-16);
---
// invento
await R.hasta(() => H.C.enPaso === 'invento', 60); await R.corre(2.5); await otra('invento'); return [yo(), R.dicho.slice(-12)];
---
// empuja
await va([-0.8, -11], [-1.2, -9.4], [-1.2, -7.9], [-0.2, -4.4], [0, -2.6], [-0.5, -0.9]); await R.usa('empujar'); await R.corre(3); R.mira(-1.5, 1.2, -2); await R.corre(4.5); return [yo(), R.dicho.slice(-8)];
---
// ficha
await va([0, -2.6], [0.1, -3.9], [1.6, -4.16], [3.4, -4.16], [4.3, -3.75], [4.95, -3.75]); await R.usa('coger-ficha'); await R.corre(1.5); return [yo(), R.dicho.slice(-3)];
---
// hueco
await va([4.3, -3.75], [3.4, -4.1], [1.4, -4.16], [-1.6, -4.4]); { const h = P().invento.donde.hueco; R.mira(h.x, h.y, h.z); } await R.usa('poner-ficha'); await R.corre(12); return [yo(), R.dicho.slice(-6)];
---
// via
await va([1.2, -4.6], [1.2, -8.0], [2.16, -8.0], [2.16, -4.9], [2.16, -4.2], [3.4, -4.2], [4.1, -4.4]); await R.usa('coger-via'); await R.corre(1.4); return [yo(), R.dicho.slice(-4)];
---
// ponvia
await va([3.4, -4.2], [2.16, -4.2], [2.16, -8.0], [1.5, -7.2], [1.5, -5.4]); { const h = P().invento.donde.via; R.mira(h.x, h.y - 0.3, h.z); } await R.usa('poner-via'); await R.corre(14); return [yo(), R.dicho.slice(-5)];
---
// canica
await va([0.35, -7.4]); await R.usa('coger-canica'); await R.corre(1.4); await va([-1.2, -8.0], [-1.2, -9.3], [-2.0, -9.6]); { const h = P().invento.donde.canica; R.mira(h.x, h.y - 0.25, h.z); } await R.usa('poner-canica'); await R.corre(4); return [yo(), R.dicho.slice(-5)];
---
// embudo
await va([-0.7, -11], [-0.7, -12.6]); { const q = P().invento.donde.embudo || { x: -2.72, y: 1.06, z: -13.35 }; R.mira(q.x, q.y, q.z); } await R.corre(5); return [yo(), P().invento.fase];
---
// cae
R.mira(-0.5, 1.6, -16); await R.hasta(() => P().sabana.suelo || P().sabana.vista, 40); await R.corre(1.4); return [yo(), R.dicho.slice(-6)];
---
// cerca
await R.hasta(() => H.C.enPaso === 'relevo', 40); await otra('relevo'); await R.corre(4); await va([-1.6, -13.2], [-1.55, -14.7]); { const s = H.C.sonda.raiz.position; R.mira(s.x, 0.8, s.z); } await R.corre(1.2); return [yo(), R.dicho.slice(-5)];
---
// tapa
await R.hasta(() => H.M.usables().some(u => u.id === 'tapa'), 60); await R.corre(0.6); return [yo(), R.dicho.slice(-12)];
---
// pliegue
await R.usa('tapa'); await R.corre(1.1); R.calla = true; await R.corre(2.2); return yo();
---
// orden
R.calla = false; await R.hasta(() => R.dicho.some(d => d.includes('Guardia entregada')), 60); await R.corre(2.2); return R.dicho.slice(-12);
---
// gira
await R.hasta(() => R.dicho.some(d => d === 'Ah.' || / Ah\.$/.test(d)), 30); await R.corre(2.4); return R.dicho.slice(-3);
---
// habitacion
await R.hasta(() => H.C.enPaso === 'oculares', 40); await R.corre(1); return [yo(), R.dicho.slice(-7)];
---
// oculares
await otra('oculares'); await va([-1.5, -13.1], [0.3, -13.1], [0.62, -15.4]); await R.usa('catalejo'); await R.corre(1.5); return [yo(), cat().mirando, cat().ojo];
---
// enfocado
{ const e = await enfoca(); await R.corre(3.5); return [e, R.paso().rumbo, R.dicho.slice(-3)]; }
---
// centro
await R.hasta(() => H.C.enPaso === 'guardia', 30); await otra('guardia'); if (!cat().mirando) await R.usa('catalejo'); await R.hasta(() => R.dicho.some(d => d.includes('Se empieza por las doce')), 40); await R.corre(1); return [R.paso().rumbo, R.dicho.slice(-4)];
---
// doce
await apunta(...cat().donde('luz')); await R.hasta(() => R.dicho.some(d => d.includes('Por eso se empieza ahí')), 30); await R.corre(0.5); return R.dicho.slice(-5);
---
// una
await apunta(...cat().donde('paraguas')); await R.corre(1.2); return [cat().id, R.paso().rumbo, R.dicho.slice(-5)];
---
// tres
await R.hasta(() => /tres/.test(R.paso().rumbo || ''), 30); await apunta(...cat().donde('calcetin')); await R.corre(1.4); return [cat().id, R.dicho.slice(-7)];
---
// diez
await R.hasta(() => /diez/.test(R.paso().rumbo || ''), 30); await apunta(...cat().donde('tostada')); await R.corre(1.4); return [cat().id, R.dicho.slice(-7)];
---
// acabar
await R.hasta(() => H.C.enPaso === 'acabar', 60); await otra('acabar'); await R.corre(5); return [yo(), R.dicho.slice(-9)];
---
// gato
R.mira(0.62, 1.5, -16.3); await R.corre(1.5); return [H.C.gato.modo, H.C.gato.raiz.position.toArray().map(v => +v.toFixed(2)), R.dicho.slice(-3)];
---
// barco
await va([0.5, -14.4], [0.3, -13.1], [-0.7, -12.4], [-0.8, -11], [-1.2, -9.4], [-1.2, -7.9], [-1.6, -6.03]); for (let i = 0; i < 3; i++) { await R.usa('barco'); await R.corre(1.8); } return [yo(), P().manos.lista.map(m => [m.id, m.hecha, m.puesta])];
---
// lleva
await R.usa('llevar-barco'); await R.corre(0.8); return [yo(), P().manos.lleva];
---
// estante
await va([-1.2, -7.9], [-1.2, -9.4], [-0.8, -11], [-0.7, -12.6], [0.8, -13.6], [1.2, -14.2]); await R.usa('estante'); await R.corre(2.4); return [yo(), P().manos.lista.map(m => m.puesta).join(), R.dicho.slice(-3)];
---
// acabado
await R.hasta(() => R.dicho.some(d => d.includes('He andado nueve pasos')), 40); await R.corre(0.5); return [yo(), H.C.sonda.raiz.position.toArray().map(v => +v.toFixed(2)), R.dicho.slice(-4)];
---
// algo
await R.hasta(() => H.C.enPaso === 'novedad', 60); await otra('novedad'); await R.hasta(() => /doce/.test(R.paso().rumbo || ''), 40); return [yo(), R.dicho.slice(-14)];
---
// luz
await va([0.62, -15.35]); await R.usa('catalejo'); await R.corre(0.6); await apunta(...cat().donde('luz')); await R.corre(1); return [cat().mirando, R.dicho.slice(-3)];
---
// viene
await R.hasta(() => R.dicho.some(d => d.includes('Quite el ojo')), 40); await R.corre(0.3); return R.dicho.slice(-6);
---
// vuela
await R.hasta(() => H.C.cosas.linterna.visible, 20); await R.corre(2.1); return [H.C.cosas.linterna.raiz.position.toArray().map(v => +v.toFixed(2)), yo()];
---
// guau
await R.hasta(() => R.dicho.some(d => d.includes('¡Guau!')), 30); await R.corre(0.4); return [R.paso().en, R.dicho.slice(-3)];
---
// foco
await R.hasta(() => P().foco.activo, 30); R.mira(-0.6, 0.6, -13.5); await R.corre(1.6); return [P().foco.toca?.d, H.C.gato.modo, H.C.gato.raiz.position.toArray().map(v => +v.toFixed(2)), R.dicho.slice(-4)];
---
// novedad
await R.hasta(() => R.dicho.some(d => / Novedad\.$/.test(d) || d === 'Novedad.'), 60); await R.corre(0.4); return R.dicho.slice(-8);
---
// verdad
await R.hasta(() => H.C.enPaso === 'parte', 40); await R.corre(1); return R.dicho.slice(-6);
---
// marcha
await otra('parte'); await R.hasta(() => R.dicho.some(d => d.includes('Aún hay cosas cerradas')), 60); await R.corre(1.6); return [H.C.cosas.linterna.raiz.position.toArray().map(v => +v.toFixed(2)), R.dicho.slice(-7)];
---
// cuaderno
await R.hasta(() => /cuaderno/.test(R.paso().rumbo || ''), 60); await va([0.6, -14.2], [1.05, -13.0]); { const g = H.C.cosas.recuerdo.grupo.position; R.mira(g.x, g.y, g.z); } await R.corre(0.8); return [yo(), R.dicho.slice(-4)];
---
// coge
await R.usa('Coger el cuaderno'); await R.corre(1.6); return yo();
---
// llevar
await R.usa('Llevártelo').catch(() => R.pulsa('KeyE')); await R.corre(1.5); return [yo(), R.dicho.slice(-3)];
---
// tostadora
await R.hasta(() => R.dicho.some(d => d.includes('Olemos a quemado')), 60); await R.corre(0.5); return R.dicho.slice(-5);
---
// puesto
await R.hasta(() => /Lib/.test(R.paso().rumbo || ''), 90); await R.corre(1); { const s = H.C.sonda.raiz.position; R.mira(s.x, 0.8, s.z); await R.corre(0.5); } return [yo(), H.P.fin('vigia'), R.dicho.slice(-16)];
---
// otrodia
{ const a = H.C; H.capitulo('vigia', { viaje: false }); await R.hasta(() => H.C && H.C !== a, 60); await R.corre(6); } await R.hasta(() => !H.C.enPaso, 20); await R.corre(1); return [yo(), P().manos.lista.map(m => m.puesta).join(), H.C.sonda.raiz.position.toArray().map(v => +v.toFixed(2))];
---
// novedades
{ const s = H.C.sonda.raiz.position; H.M.capitan.coloca(-0.8, 0, -14.6, 0, 0); await R.corre(0.4); R.mira(s.x, 0.8, s.z); await R.usa('Pedir novedades'); await R.corre(2); } return [yo(), R.dicho.slice(-2)];
