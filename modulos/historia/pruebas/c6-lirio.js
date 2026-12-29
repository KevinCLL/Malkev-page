// c6-lirio.js · El robot juega el capítulo 6 entero. node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=lirio&limpio=1&prueba=1&calidad=medio" "/tmp/c6-%.png" 960 540 pruebas/c6-lirio.js
// llegada
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H); window.P = () => H.M.sitio.piezas; window.Z = () => P().haces;
/** Coge una lente, mira a `c` hasta que se encaja y la suelta. */
window.lleva = async (id, c, que) => { await R.usa('lente-' + id); for (let t = 0; t < 1.6; t += 1 / 30) { R.mira(c.x, c.y, c.z); await R.corre(1 / 30); } const l = Z().lentes[id], r = `${id} ${l.fin} ${l.fija}`; R.pulsa('KeyE'); await R.corre(0.4); if (que && !que(l)) throw new Error('no llega: ' + r + ' ' + JSON.stringify(R.paso())); return r; };
/** Con &retoma=1 en la dirección, sale y vuelve a entrar al empezar cada paso, como quien lo deja para otro día. */
window.otra = async paso => { if (!/[?&]retoma/.test(location.search)) return; const a = H.C; await R.corre(0.3); H.capitulo('lirio', { viaje: false }); for (let i = 0; i < 1600 && !(H.C && H.C !== a && (H.C.enPaso || H.P.fin('lirio') && !H.M.hud.rumboE.hidden)); i++) { await new Promise(r => setTimeout(r, 20)); if (H.M.sitio) await R.corre(1 / 30); } await R.corre(1.5); const p = R.paso(), s = H.C.sonda, g = H.C.gato; console.log('RETOMA', JSON.stringify({ paso: p.paso, rumbo: p.rumbo, en: p.en, ids: Z().ids, petalos: +s.petalos.toFixed(2), sonda: s.raiz.position.toArray().map(v => +v.toFixed(1)), gato: g.modo + ' ' + g.raiz.position.toArray().map(v => +v.toFixed(1)), usables: p.usables.filter(u => u.d < 4).map(u => u.id) })); if ((p.paso || null) !== paso) throw new Error(`debía retomar en ${paso} y va por ${p.paso}`); };
for (const t = Date.now(); !H.C?.enPaso && Date.now() - t < 120000;) { await new Promise(r => setTimeout(r, 15)); if (H.M.sitio) await R.corre(1 / 30); } await R.corre(4); return R.paso();
---
// grieta
R.pulsa('KeyF'); await R.anda([[0.2, 8], [0, 1]]); return R.paso();
---
// galeria
await R.anda([[0, -9], [0, -25]]); await R.corre(1); return R.paso();
---
// sala
await R.anda([[0, -38], [0.6, -41.5]]); await R.corre(1); await otra('mostrador'); return R.paso();
---
// gato
await R.anda([[2.6, -45.6], [4.6, -50]]); { const g = H.C.gato.raiz.position; R.mira(g.x, g.y, g.z); await R.corre(1); return [g.toArray(), H.C.gato.modo, R.paso()]; }
---
// mostrador
await R.anda([[4.6, -56.4], [6.3, -58.6], [6.8, -59.0]]); await R.usa('libro-ada', 30); await R.corre(0.6);
---
// libro
await R.corre(1); return R.paso();
---
// recibo
await R.hasta(() => H.C.enPaso === 'colores', 60); await R.corre(1); return [R.paso(), R.dicho];
---
// violeta
await otra('colores'); if (R.paso().en[2] < -55) await R.anda([[4.6, -56.4]]); await R.anda([ [3.6, -46.6], [3.9, -45.2]]); await R.usa('hoja-verso'); await R.corre(1.2); await R.anda([[0, -44.6], [-7.6, -40.4]]); const r = await lleva('violeta', Z().atril, l => l.ya); await R.corre(1); return [r, R.paso()];
---
// turquesa
await R.anda([[0, -44.6], [7.4, -41]]); const r = await lleva('turquesa', Z().atril, l => l.ya); await R.corre(1); return [r, R.paso(), Z().ids];
---
// verde
const { SUBIDA } = await import('/modulos/historia/sitios/gelida/glaciar.js'); await R.anda([[0, -44.6], [-7, -42.6], ...SUBIDA.map(p => [p[0], p[2]]), [-15, -48.8]]); const r = await lleva('verde', Z().placas.find(p => p.id === 'blanca').c, l => l.ya); await R.corre(1); return [r, R.paso(), Z().ids];
---
// arriba
R.mira(-2, 3, -52); await R.corre(1.5);
---
// rosa
const { SUBIDA } = await import('/modulos/historia/sitios/gelida/glaciar.js'); await R.anda([...SUBIDA.map(p => [p[0], p[2]]).reverse(), [-7, -42.6], [-3.4, -46.6], [-5.6, -50]]); for (let i = 0; i < 3; i++) { await R.usa('libro-grande'); await R.corre(1.2); } await R.anda([[-5.4, -53.2], [-7.2, -57.4], [-7.4, -59.8]]); const r = await lleva('rosa', Z().libro.c, l => l.ya); await R.corre(1.2); return [r, R.paso(), Z().ids];
---
// azul
await R.anda([[-7.2, -57.4], [-5.4, -53.2], [-3.4, -46.6], [0, -44.6], [-7.6, -40.4]]); const r = [await lleva('violeta', Z().ojo, l => l.ojo)]; await R.anda([[0, -44.6], [7.4, -41]]); r.push(await lleva('turquesa', Z().ojo, l => l.ojo)); await R.corre(2); return [r, P().puerta.abierta, R.paso()];
---
// ambar
await R.anda([[4.6, -47.6], [9.4, -50], [13.2, -50], [15.4, -51.2], [17.3, -50.7]]); const r = await lleva('ambar', Z().atril, l => l.ya); await R.anda([[15.4, -51.2], [13.2, -50], [9.4, -50], [4.6, -47.6], [7.4, -41]]); return [r, await lleva('turquesa', Z().atril, l => l.ya), Z().ids];
---
// cinco
await R.anda([[0, -44.6], [-7.6, -40.4]]); const r = await lleva('violeta', Z().atril, l => l.ya); await R.corre(1.6); return [r, Z().ids, R.paso()];
---
// prestamo
await R.hasta(() => !H.M.enCharla, 60); return [R.paso(), R.dicho.slice(-24)];
---
// sillon
await otra('colores'); await R.anda([[0, -44.6], [4.6, -48], [5.9, -52.4]]); { const g = H.C.gato.raiz.position; R.mira(g.x, g.y + 0.1, g.z); } await R.corre(0.5); return R.paso();
---
// levanta
R.elige = () => 1; await R.usa('bajo-gato', 30); await R.corre(3); return [R.paso(), H.C.gato.raiz.position.toArray()];
---
// enmano
await R.anda([[6.7, -53.3]]); await R.usa('libro-sputnik', 30); await R.corre(1);
---
// ranura
R.pulsa('KeyE'); await R.corre(1); await R.anda([[4.6, -54.6], [4.6, -56.4], [6.3, -58.6], [7.1, -58.7]]); await R.usa('ranura', 30); await R.corre(0.9);
---
// baja
await R.hasta(() => H.P.hecho('lirio', 'prestamo'), 60); await R.corre(2); return [R.paso(), R.dicho.slice(-14)];
---
// brasa
await otra('blanco'); await R.anda([R.paso().en[2] < -55 ? [4.6, -57] : [3.0, -46.6], [0.4, -60.5], [0, -65], [1.6, -68.6]]); await R.usa('lente-brasa'); await R.corre(0.5);
---
// seis
for (let t = 0; t < 1.6; t += 1 / 30) { const c = Z().atril; R.mira(c.x, c.y, c.z); await R.corre(1 / 30); } const l = Z().lentes.brasa, r = `${l.fin} ${l.fija}`; R.pulsa('KeyE'); await R.corre(0.3); return [r, Z().ids, P().blanco.k, R.paso()];

---
// blanco
await R.hasta(() => P().blanco.hecho, 20); await R.corre(1.6); R.mira(H.M.sitio.puntos.punta.x, H.M.sitio.puntos.punta.y, H.M.sitio.puntos.punta.z); await R.corre(0.5); return R.paso();
---
// petalos
await R.hasta(() => H.C.enPaso === 'encuentro', 60); await otra('encuentro'); if (/retoma/.test(location.search)) await R.anda([[0, -65.4], [0.4, -67.5]]); await R.corre(2.2); return [R.paso(), H.C.sonda.petalos];
---
// abierta
await R.corre(2.4); return H.C.sonda.petalos;
---
// vuela1
await R.corre(3.0); { const s = H.C.sonda.raiz.position; R.mira(s.x, s.y + 0.5, s.z); await R.corre(1 / 30); return [s.toArray(), H.C.sonda.petalos]; }
---
// vuela2
await R.corre(2.4); { const s = H.C.sonda.raiz.position; R.mira(s.x, s.y + 0.5, s.z); await R.corre(1 / 30); return [s.toArray(), H.C.sonda.petalos]; }
---
// vuela3
await R.corre(1.6); { const s = H.C.sonda.raiz.position; R.mira(s.x, s.y + 0.5, s.z); await R.corre(1 / 30); return [s.toArray(), H.C.sonda.petalos]; }
---
// llega
R.calla = true; await R.corre(4); { const s = H.C.sonda.raiz.position; R.mira(s.x, s.y + 0.5, s.z); await R.corre(0.4); return [s.toArray(), H.C.sonda.petalos, R.paso()]; }
---
// habla
R.calla = false; { const s = H.C.sonda.raiz.position; await R.anda([[s.x + 0.6, s.z - 1.9]], { cerca: 0.5 }).catch(e => R.dicho.push('!! ' + e.message)); } await R.hasta(() => (H.M.hud.rumboE.textContent || '').includes('Ponte al lado'), 90); return [R.paso(), R.dicho.slice(-9)];
---
// juntos
{ const s = H.C.sonda.raiz.position; await R.anda([[s.x + 1.2, s.z + 0.1]], { cerca: 0.3 }).catch(e => R.dicho.push('!! ' + e.message)); R.mira(0.6, 3.2, -57); await R.corre(0.4); }
---
// ficha
R.calla = true; for (let t = 0; t < 60 && !H.M.hud.abiertos.size; t += 0.1) { const h = H.M.hud.habla; if (h && (h.espera || h.opciones)) { if (!h.fin) H.M.hud._acaba(); if (h.opciones) H.M.hud.elige(0); else H.M.hud.sigue(); } await R.corre(0.1); } await R.corre(0.5); return R.paso();
---
// tapa
R.calla = false; await R.hasta(() => H.C.enPaso === 'tapa', 60); await otra('tapa'); await R.hasta(() => H.M.usables().some(u => u.id === 'tapa'), 90); await R.corre(1); await R.usa('tapa'); await R.corre(1.1); return R.paso();
---
// papel
R.calla = true; await R.corre(2);
---
// cae
R.calla = false; R.pulsa('KeyF'); await R.hasta(() => H.C.enPaso === 'petalo', 90); await otra('petalo'); await R.hasta(() => H.C.cosas.recuerdo.grupo.visible, 20); await R.corre(2.6); { const g = H.C.cosas.recuerdo.grupo.position; R.mira(g.x, g.y, g.z); await R.corre(1 / 30); return g.toArray(); }
---
// petalo
await R.hasta(() => (H.M.hud.rumboE.textContent || '').includes('pétalo'), 90); await R.corre(1); { const g = H.C.cosas.recuerdo.grupo.position; R.mira(g.x, g.y, g.z); await R.corre(0.6); return [g.toArray(), R.paso(), R.dicho.slice(-10)]; }
---
// mano
{ const g = H.C.cosas.recuerdo.grupo.position, s = H.C.sonda.raiz.position; await R.anda([[g.x + (g.x - s.x) * 0.9, g.z + (g.z - s.z) * 0.9]], { cerca: 0.5, tope: 8 }).catch(() => {}); } await R.usa('recuerdo-lirio', 20); await R.corre(1);
---
// fin
R.pulsa('KeyE'); await R.hasta(() => H.P.fin('lirio'), 90); await R.corre(2); return [R.paso(), R.dicho.slice(-12)];
---
// visita
await otra(null); await R.corre(1); if (/retoma/.test(location.search)) { const s = H.C.sonda.raiz.position; await R.anda([[0, -40], [2.8, -46.4], [2.6, -53], [0, -58], [0, -65], [s.x + 0.9, s.z + 1.2]], { cerca: 0.5 }); for (let i = 0; i < 3; i++) { await R.usa('lirio', 20); await R.corre(1); } } return R.dicho.slice(-5);
---
// todo
return R.dicho;
