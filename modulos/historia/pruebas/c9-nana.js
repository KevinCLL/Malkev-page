// c9-nana.js · El robot juega el capítulo 9 entero. node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=nana&limpio=1&prueba=1&calidad=medio" "/tmp/c9-%.png" 960 540 pruebas/c9-nana.js
// llegada
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H); window.P = () => H.M.sitio.piezas;
/** Vuela por esos puntos [x, y, z] (y: la de los pies), mirando hacia donde va, con la W. */
window.vuela = async (l, { cerca = 0.3, tope = 40 } = {}) => { const c = H.M.capitan; let w = false; const W = si => { if (si !== w) { w = si; R.tecla(si ? 'keydown' : 'keyup', 'KeyW'); } }; try { for (const [i, [x, y, z]] of l.entries()) { const t0 = R.t; for (;;) { const p = c.pos, v = c.vel, X = x - p.x, Y = y - p.y, Z = z - p.z, d = Math.hypot(X, Y, Z); if (d < cerca && (i < l.length - 1 || v.length() < 0.5)) break; if (R.t - t0 > tope) throw new Error(`no llego a ${[x, y, z]}: ${JSON.stringify(R.paso())}`); const k = 0.9, a = [X - v.x * k, Y - v.y * k, Z - v.z * k], q = Math.hypot(...a); if (q > 0.12) { const [g, h] = H.M.rumbo(...a); c.yaw = g; c.pitch = h; W(true); } else W(false); await R.corre(1 / 30); } } } finally { W(false); } await R.corre(0.6); };
/** Con &retoma=1 en la dirección, sale y vuelve a entrar al empezar cada paso, como quien lo deja para otro día. */
window.otra = async paso => { if (!/[?&]retoma/.test(location.search)) return; const a = H.C; await R.corre(0.3); H.capitulo('nana', { viaje: false }); await R.hasta(() => H.C && H.C !== a && (H.C.enPaso || H.P.fin('nana')), 60); await R.corre(1.5); const p = R.paso(), s = P().sillon; console.log('RETOMA', JSON.stringify({ paso: p.paso, rumbo: p.rumbo, en: p.en, carga: s.carga, tope: s.tope, radio: P().radio.punto, nube: P().movil.figuras[4].visible, gato: H.C.gato.modo, usables: p.usables.filter(u => u.d < 4).map(u => u.id) })); if ((p.paso || null) !== paso) throw new Error(`debía retomar en ${paso} y va por ${p.paso}`); };
await R.hasta(() => H.C?.enPaso, 60); await R.corre(3); return R.paso();
---
// porche
await vuela([[2.2, 0.4, 7.5], [0.4, 0.3, 2.2]]); R.mira(0, 1.4, 0); await R.corre(4); return R.paso();
---
// manivela
for (let i = 0; i < 3; i++) { await R.usa('manivela'); await R.corre(1.2); } await R.corre(2); R.mira(0, 1.3, -4); await R.corre(1); return [R.paso(), P().puerta.k];
---
// recibidor
await vuela([[0, 0.15, -1.4]]); await R.corre(2); return R.paso();
---
// cocina
await vuela([[0, 0.15, -3.6]]); await R.corre(1); return R.paso();
---
// cuna
await vuela([[0.6, 0.15, -4.5], [2.6, 0.12, -4.5]]); { const s = H.C.sonda.raiz.position; R.mira(s.x, s.y + 0.3, s.z); await R.corre(0.4); } return [R.paso(), H.C.sonda.raiz.position.toArray()];
---
// nana
await vuela([[3.35, 0.1, -4.5]]); { const s = H.C.sonda.raiz.position; R.mira(s.x, s.y + 0.3, s.z); await R.corre(1.2); } return [R.paso(), R.dicho];
---
// habla
await R.hasta(() => R.dicho.some(d => d.includes('Soy Nana')), 40); await R.corre(1); return R.paso().paso;
---
// calla
await R.hasta(() => H.C.enPaso === 'corriente', 90); await R.corre(2); return R.dicho.slice(-14);
---
// camino
await otra('corriente'); await vuela([[2.6, 0.15, -4.5], [0.4, 0.15, -4.9], [0.1, 0.12, -6.6]]); { const s = P().sillon.objeto.position; R.mira(s.x, s.y + 1, s.z); await R.corre(0.4); } return R.paso();
---
// mece
for (let i = 0; i < 3; i++) { await vuela([[0.1, 0.12, -6.7]]); await R.usa('mecer'); await R.corre(1.5); } await R.corre(1); return [P().sillon.carga, R.paso().paso, R.dicho.slice(-6)];
---
// noche
await R.hasta(() => H.C.enPaso === 'cuarteto', 30); await R.corre(4); R.mira(-0.9, 1.4, -4.4); await R.corre(1); return [R.paso().paso, H.C.gato.modo, H.C.gato.raiz.position.toArray().map(v => +v.toFixed(2)), R.dicho.slice(-7)];
---
// radio
await otra('cuarteto'); await vuela([[0.4, 0.15, -4.9], [2.6, 0.12, -4.5], [3.5, 0.0, -4.0]]); { const r = P().radio.en; R.mira(r.x, r.y, r.z); await R.corre(1.5); } return [R.paso().usables.slice(0, 6), P().radio.punto];
---
// banda
for (let i = 0; i < 8 && !P().radio.punto.startsWith('3.'); i++) { await R.usa('dial-banda'); await R.corre(1.6); } return [P().radio.punto, R.dicho.slice(-4)];
---
// afina
for (let i = 0; i < 12 && P().radio.punto !== '3.3'; i++) { await R.usa('dial-fino'); await R.corre(1.4); } await R.corre(5); return [P().radio.punto, R.paso().rumbo, R.dicho.slice(-12)];
---
// litera
await vuela([[2.6, 0.12, -4.5], [0, 0.15, -4.5], [-2.6, 0.12, -4.5], [-3.7, 0.2, -4.5]]); { const n = H.C.cosas.nube.grupo.position; R.mira(n.x, n.y, n.z); await R.corre(0.6); } return R.paso();
---
// nube
await R.usa('nube'); await R.corre(1.6);
---
// llevar
await R.usa('Llevártela').catch(() => R.pulsa('KeyE')); await R.corre(1.5); return [R.paso(), R.dicho.slice(-3)];
---
// colgar
await vuela([[-2.6, 0.12, -4.5], [0, 0.15, -4.5], [2.6, 0.12, -4.5], [3.75, 0.1, -4.5]]); await R.usa('colgar'); await R.corre(1); return R.paso();
---
// escucha
await R.hasta(() => H.C.enPaso === 'orden', 30); await otra('orden'); await R.corre(6); R.mira(4.5, 1.2, -4.6); await R.corre(2); return [R.paso(), R.dicho.slice(-5)];
---
// toca
window.en = { la: 'voz-radio', do: 'figura-nube', mi: 'voz-luna' }; await vuela([[3.95, 0.05, -4.4]]); await R.usa(en.do); await R.corre(0.8); await R.usa(en.la); await R.corre(0.8); await R.usa(en.mi); await R.corre(2); await R.usa(en.la); await R.corre(0.8); await R.usa(en.la); await R.corre(1); return [R.paso().usables.slice(0, 5), R.dicho.slice(-5)];
---
// cancion
for (const q of ['la', 'do', 'mi', 'do', 'la']) { await R.usa(en[q]); await R.corre(0.9); } await R.corre(3); return [R.paso().paso, R.dicho.slice(-3)];
---
// final
await R.hasta(() => H.C.enPaso === 'cancion', 60); await R.corre(1); return R.dicho.slice(-9);
---
// sillon
await otra('cancion'); await vuela([[2.6, 0.12, -4.5], [0.4, 0.15, -4.9], [0.1, 0.12, -6.7]]); await R.usa('sillon'); await R.hasta(() => H.M.usables().some(u => u.id === 'tararear'), 20); await R.corre(4); return [R.paso().usables[0], H.M.capitan.modo, H.C.cosas.parpados.k];
---
// quince
window.lp = []; await R.corre(12); return H.C.cosas.parpados.k;
---
// tararea
R.tecla('keydown', 'KeyE'); await R.corre(5.6); return [H.M.mirando?.id, H.C.cosas.parpados.k];
---
// pesa
R.tecla('keyup', 'KeyE'); await R.corre(6.4); return H.C.cosas.parpados.k;
---
// levanta
R.tecla('keydown', 'KeyE'); await R.corre(4.6); R.tecla('keyup', 'KeyE'); return H.C.cosas.parpados.k;
---
// ultima
await R.hasta(() => R.dicho.some(d => d.includes('Y la última')), 40); await R.corre(0.6); return H.C.cosas.parpados.k;
---
// dormido
await R.corre(5);
---
// luz
await R.corre(8);
---
// abre
await R.hasta(() => H.C.enPaso === 'manana', 40); await R.corre(0.5); return [R.paso(), P().sillon.carga, H.C.gato.modo];
---
// regazo
R.mira(0, 0.3, -8.75); await R.corre(0.6);
---
// arriba
await otra('manana'); if (H.M.capitan.sentado) { R.tecla('keydown', 'KeyW'); await R.corre(0.4); R.tecla('keyup', 'KeyW'); } await R.corre(2.5); return [R.paso(), H.M.capitan.modo, H.C.gato.modo, H.C.gato.raiz.position.toArray().map(v => +v.toFixed(2))];
---
// cocinaclara
await R.anda([[-0.9, -7.2], [0, -5.8]]); R.mira(0, 1.2, -2.4); await R.corre(1.5); return [R.paso().paso, R.dicho.slice(-5)];
---
// buenos
await R.anda([[1.6, -4.5], [3.4, -4.5]]); { const s = H.C.sonda.raiz.position; R.mira(s.x, s.y + 0.3, s.z); } await R.corre(1); return R.dicho.slice(-9);
---
// papel
await R.usa('papel', 40); await R.corre(3); return R.dicho.slice(-9);
---
// cajita
await R.hasta(() => H.C.enPaso === 'cajita', 40); await otra('cajita'); await R.hasta(() => R.dicho.some(d => d.includes('en pequeño')), 30); await R.anda([[3.95, -4.35]]); { const s = H.C.cosas.recuerdo.grupo.position; R.mira(s.x, s.y, s.z); await R.corre(0.5); } return [R.paso(), R.dicho.slice(-6)];
---
// coge
await R.usa('recuerdo-nana', 20); await R.corre(1);
---
// caja
R.pulsa('KeyE'); await R.hasta(() => H.P.fin('nana'), 90).catch(e => R.dicho.push(String(e).slice(0, 300))); await R.corre(2); return [R.paso(), R.dicho.slice(-18)];
---
// visita
const a = H.C; H.capitulo('nana', { viaje: false }); await R.hasta(() => H.C && H.C !== a && H.donde === 'sitio' && H.C.sonda && !H.C.enPaso, 60); await R.corre(4); H.M.capitan.coloca(3.6, 0, -4.7, -1.5, -0.5); await R.corre(1); await R.usa('nana', 20); await R.corre(1); await R.usa('nana', 20); await R.corre(1); return [R.paso(), R.dicho.slice(-4), H.C.estado.charlas];
---
// fuera
await R.anda([[2.6, -4.5], [0.4, -4], [0, -1.5]], { tope: 40 }); await R.anda([[0, 0.4]]); await R.corre(2); return R.paso();
