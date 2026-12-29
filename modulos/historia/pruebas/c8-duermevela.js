// c8-duermevela.js · El robot juega el capítulo 8 entero. node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=duermevela&limpio=1&prueba=1&calidad=medio" "/tmp/c8-%.png" 960 540 pruebas/c8-duermevela.js
// llegada
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H); window.P = () => H.M.sitio.piezas; window.Q = () => H.M.sitio.puntos;
/** Va ante la ficha n, le da tiempo a leerla y la marca tantas veces. */
window.ficha = async (n, veces, ...antes) => { const F = P().fichas[n], en = [F.en.x - F.hacia[0] * 0.75, F.en.z - F.hacia[1] * 0.75]; await R.anda([...antes, en], { cerca: 0.3 }); R.mira(F.en.x, F.en.y, F.en.z); await R.corre(1); for (let i = 0; i < veces; i++) { await R.usa('ficha-' + F.id); await R.corre(0.6); } R.mira(F.en.x, F.en.y, F.en.z); await R.corre(0.4); };
/** Sube por la escalera del sueño, del peldaño a al b, a pie. */
window.sube = async (a, b, corre = false) => { const s = P().sueno, l = []; for (let i = a; i < b; i++) { const p = s.peldano(i); l.push([p.x, p.z]); } await R.anda(l, { cerca: 0.32, corre }); };
/** Despierto, la puerta roja solo se cruza de espaldas: si se la mira, se va. */
window.deEspaldas = async () => { const p = Q().puerta, k = [0.92, -0.39]; await R.anda([[p.x - k[0], p.z - k[1]]], { cerca: 0.3 }); H.M.capitan.yaw = Math.atan2(k[0], k[1]); H.M.capitan.pitch = 0; await R.corre(2.6); R.tecla('keydown', 'KeyS'); try { await R.hasta(() => P().sueno.dentro, 8); await R.corre(0.5); } finally { R.tecla('keyup', 'KeyS'); } };
/** Con &retoma=1 en la dirección, sale y vuelve a entrar al empezar cada paso, como quien lo deja para otro día. */
window.otra = async paso => { if (!/[?&]retoma/.test(location.search)) return; const a = H.C; await R.corre(0.3); H.capitulo('duermevela', { viaje: false }); for (let i = 0; i < 1600 && !(H.C && H.C !== a && (H.C.enPaso || H.P.fin('duermevela') && !H.M.hud.rumboE.hidden)); i++) { await new Promise(r => setTimeout(r, 20)); if (H.M.sitio) await R.corre(1 / 30); } await R.corre(1.5); const p = R.paso(), s = H.C.sonda, g = H.C.gato, xyz = o => o.raiz.position.toArray().map(v => +v.toFixed(1)); console.log('RETOMA', JSON.stringify({ paso: p.paso, rumbo: p.rumbo, en: p.en, sonda: [xyz(s), +s.antifaz.toFixed(2), +s.tumba.toFixed(2)], gato: g.modo + ' ' + xyz(g), brillo: P().brillo.k, dosel: P().dosel.k, usables: p.usables.filter(u => u.d < 4).map(u => u.id) })); if ((p.paso || null) !== paso) throw new Error(`debía retomar en ${paso} y va por ${p.paso}`); };
for (const t = Date.now(); !H.C?.enPaso && Date.now() - t < 120000;) { await new Promise(r => setTimeout(r, 15)); if (H.M.sitio) await R.corre(1 / 30); } await R.corre(4); return R.paso();
---
// aviso
R.calla = true; await R.anda([[0.62, 5.4]], { cerca: 0.3 }); await R.usa('aviso', 20); await R.corre(1); return R.paso();
---
// farola
R.calla = false; await R.corre(1); await otra('repaso'); await ficha(1, 1); return [R.paso(), R.dicho];
---
// paraguas
await R.corre(6); await ficha(2, 1, [2.4, -9.2]); return [R.paso().rumbo, R.dicho.slice(-7)];
---
// puerta
await otra('repaso'); await ficha(3, 2, [0.4, -17.8]); return [R.paso().rumbo, R.dicho.slice(-7)];
---
// vaso
await ficha(4, 3, [3.2, -27.4]); await R.anda([[-2.5, -30.7]], { cerca: 0.3 }); await R.usa('vaso'); await R.corre(1); return [R.paso().rumbo, R.dicho.slice(-7)];
---
// escalera
await ficha(5, 2, [-6, -28.4]); return [R.paso().rumbo, R.dicho.slice(-7)];
---
// telefono
await ficha(6, 1, [-8.6, -33.4], [4, -36.2]); await R.corre(2); return [R.paso().rumbo, R.dicho.slice(-7)];
---
// cama
await ficha(7, 1, [8.2, -42.4]); await R.corre(3); return [R.paso().rumbo, R.dicho.slice(-7), P().fichas.map(f => f.marca)];
---
// rastro
await R.anda([[1.4, -44.6], [0.2, -48.4], [-4.4, -54.9], [-7.6, -56.6], [-11, -55.9]]); { const g = Q().sonda; R.mira(g.x, g.y + 0.4, g.z); } await R.corre(1); return [R.paso().rumbo, R.dicho.slice(-6)];
---
// dormida
await R.anda([[-13.4, -54.2], [-15.6, -55.3]], { cerca: 0.35 }); R.calla = true; await R.usa('despertar'); await R.corre(1.2); return [R.paso().rumbo, R.dicho.slice(-3)];
---
// tumbarse
R.calla = false; await R.hasta(() => H.C.enPaso === 'sueno', 60); await otra('sueno'); await R.anda([...(R.paso().en[0] < -5 ? [[-13.4, -54.2], [-11, -55.9], [-4.4, -54.9], [0.2, -48.4]] : []), [1.7, -45.6]], { cerca: 0.35 }); await R.usa('cama'); await R.corre(1.2); return [R.paso(), R.dicho.slice(-7)];
---
// dentro
await R.hasta(() => P().sueno.dentro, 30); await R.corre(5); return [R.paso().rumbo, R.dicho.slice(-3), H.C.gato.modo];
---
// pie
R.tecla('keydown', 'KeyW'); await R.corre(0.5); R.tecla('keyup', 'KeyW'); await R.corre(1); { const p = P().sueno.pie, d = P().sueno.peldano(0), l = Math.hypot(d.x - p.x, d.z - p.z); await R.anda([[1.4, -44.2], [-7, -38], [p.x - (d.x - p.x) / l, p.z - (d.z - p.z) / l], [p.x, p.z]], { corre: true }); const q = P().sueno.peldano(8); R.mira(q.x, q.y, q.z); await R.corre(0.4); } return [R.paso(), R.dicho.slice(-5)];
---
// medio
await sube(0, Math.floor(P().sueno.n * 0.6)); return [R.dicho.slice(-2), H.C.gato.raiz.position.toArray()];
---
// cima
await sube(Math.floor(P().sueno.n * 0.6), P().sueno.n); { const c = P().sueno.arriba(0, 0, 0.35), g = Q().vasoAlto; await R.anda([[c.x, c.z]], { cerca: 0.25 }).catch(e => { if (!H.M.enCharla && !R.paso().rumbo) throw e; }); R.mira(g.x, g.y, g.z); } await R.hasta(() => H.M.usables().some(u => u.id === 'tinta'), 60); await R.corre(0.5); return [R.paso(), R.dicho.slice(-8)];
---
// pata
await R.usa('tinta'); await R.corre(1); return P().sueno.tinta.t;
---
// cae
await R.corre(2.6); return [P().sueno.tinta.t, R.dicho.slice(-2)];
---
// negro
{ const g = H.C.sonda.raiz.position; R.mira(g.x, g.y + 0.5, g.z); } await R.hasta(() => P().sueno.tinta.t > 13.5, 30); return R.dicho.slice(-3);
---
// despierta
await R.hasta(() => H.C.enPaso === 'encuentro', 60); await R.corre(1); { const g = H.C.gato.raiz.position; R.mira(g.x, g.y + 0.2, g.z); } await R.corre(6); return [R.paso(), R.dicho.slice(-8), H.C.gato.modo];
---
// luz
await otra('encuentro'); R.tecla('keydown', 'KeyW'); await R.corre(0.5); R.tecla('keyup', 'KeyW'); await R.anda([[1.2, -47.9]]); { const g = Q().sonda; R.mira(g.x, g.y + 1.4, g.z); } await R.corre(1); return [R.paso().rumbo, R.dicho.slice(-4)];
---
// encuentro
await R.anda([[-4.4, -54.9], [-7.6, -56.6], [-11, -55.9], [-13.4, -54.2]]); R.calla = true; await R.anda([[-15.6, -55.4]], { cerca: 0.35 }).catch(e => { if (!H.M.enCharla) throw e; }); { const g = Q().sonda; R.mira(g.x, g.y + 0.45, g.z); } await R.corre(3.4); return [R.dicho.slice(-2), H.C.gato.modo];
---
// hoja
R.calla = false; await R.hasta(() => H.M.usables().some(u => u.id === 'hoja'), 60); R.calla = true; await R.usa('hoja'); await R.corre(1); return R.dicho.slice(-9);
---
// cielo
R.calla = false; await R.hasta(() => H.C.enPaso === 'dosel', 60); await otra('dosel'); await R.hasta(() => P().dosel.k > 0 && !H.M.enCharla, 60); { const d = P().dosel.dir; H.M.capitan.yaw = Math.atan2(-d.x, -d.z); H.M.capitan.pitch = Math.asin(d.y); } await R.corre(3); if (innerWidth > innerHeight) H.M.capitan.yaw -= 0.55; else H.M.capitan.pitch -= 0.40; await R.corre(2.2); return [R.paso().rumbo, R.dicho.slice(-14), P().dosel.ve, P().dosel.visto];
---
// tapa
await R.hasta(() => H.C.enPaso === 'tapa', 60); await otra('tapa'); await R.hasta(() => H.M.usables().some(u => u.id === 'tapa'), 60); { const g = Q().sonda; R.mira(g.x, g.y + 0.35, g.z); } await R.corre(0.4); return [R.paso().rumbo, R.dicho.slice(-9)];
---
// pliegue
R.calla = true; await R.usa('tapa'); await R.corre(3.2); return R.paso().rumbo;
---
// antifaz
R.calla = false; await R.hasta(() => H.C.enPaso === 'antifaz', 60); await otra('antifaz'); await R.hasta(() => H.M.usables().some(u => u.id === 'recuerdo-duermevela'), 60); { const p = H.C.cosas.mascara.position, c = H.M.capitan.pos, d = Math.hypot(p.x - c.x, p.z - c.z); await R.anda([[c.x + (p.x - c.x) * (1 - 1.2 / d), c.z + (p.z - c.z) * (1 - 1.2 / d)]], { cerca: 0.2 }); R.mira(p.x, p.y, p.z); } await R.corre(0.5); return [R.paso(), R.dicho.slice(-9)];
---
// mano
await R.usa('recuerdo-duermevela'); await R.corre(1);
---
// duerme
R.pulsa('KeyE'); await R.corre(1); { const g = Q().sonda; R.mira(g.x + 0.3, g.y + 0.35, g.z - 0.3); } await R.hasta(() => H.P.fin('duermevela'), 90); await R.corre(1); return [R.paso(), R.dicho.slice(-7)];
---
// sinGato
await otra(null); await R.anda([...(R.paso().en[0] < -8 ? [[-13.4, -54.2], [-11, -55.9], [-4.4, -54.9]] : []), [0.2, -48.4]]); await R.corre(6); return [R.paso().rumbo, R.dicho.slice(-3), H.C.gato.modo, H.C.gato.raiz.position.toArray().map(v => +v.toFixed(1))];
---
// otraVez
await R.anda([[-1, -34], [4.5, -26]], { corre: true }); await deEspaldas(); await R.corre(1.2); return [P().sueno.dentro, R.paso().rumbo, R.dicho.slice(-3)];
---
// arriba2
{ const p = P().sueno.pie, d = P().sueno.peldano(0), l = Math.hypot(d.x - p.x, d.z - p.z); await R.anda([[7.4, -28.2], [-4, -33.6], [-10, -38], [p.x - (d.x - p.x) / l, p.z - (d.z - p.z) / l], [p.x, p.z]], { corre: true }); } await sube(0, P().sueno.n, true); { const c = P().sueno.arriba(0, 0, 0.35); await R.anda([[c.x, c.z]], { cerca: 0.25 }).catch(e => { if (!H.M.enCharla && !R.paso().rumbo) throw e; }); const g = H.C.sonda.raiz.position; R.mira(g.x, g.y + 0.5, g.z); } await R.corre(3); return [R.paso().rumbo, R.dicho.slice(-6)];
---
// tinta2
await R.usa('tinta'); await R.corre(16); return [P().sueno.tinta.t, R.dicho.slice(-4)];
---
// cama2
await R.hasta(() => !P().sueno.dentro && !P().sueno.tinta.activa && !P().sueno.ocupado, 60); await R.corre(3); return [R.paso().rumbo, R.dicho.slice(-3), H.C.gato.modo, P().brillo.k];
---
// habla
R.tecla('keydown', 'KeyW'); await R.corre(0.5); R.tecla('keyup', 'KeyW'); await R.corre(1); await R.anda([[0.2, -48.4], [-4.4, -54.9], [-7.6, -56.6], [-11, -55.9], [-13.4, -54.2], [-15.4, -55.3]], { cerca: 0.4, corre: true }); R.calla = true; for (let i = 0; i < 5; i++) { R.calla = false; await R.corre(0.3); await R.usa('duermevela'); R.calla = i === 4; await R.corre(1.2); } return R.dicho.slice(-5);
---
// telefono2
R.calla = false; await R.corre(0.5); await R.anda([[-13.4, -54.2], [-11, -55.9], [-4.4, -54.9], [0.2, -48.4], [2, -38], [4.5, -26]], { corre: true }); await deEspaldas(); { const g = Q().telefono; await R.anda([[11.5, -30], [g.x - 0.9, g.z + 0.6]], { cerca: 0.35, corre: true }); } for (const n of [0, 1, 2]) { R.elige = () => n; await R.usa('telefono'); await R.corre(9); } R.elige = () => 0; return R.dicho.slice(-13);
---
// casa
{ const p = Q().puerta, n = [0.92, -0.39]; await R.anda([[11.5, -30], [p.x + n[0] * 1.6, p.z + n[1] * 1.6], [p.x - n[0] * 1.4, p.z - n[1] * 1.4]], { cerca: 0.3 }); } await R.corre(1); await R.anda([[2, -14], [0, 0]], { corre: true }); await R.corre(1); { const g = H.C.gato.raiz.position; R.mira(g.x, g.y + 0.2, g.z); } await R.corre(1); return [P().sueno.dentro, R.paso(), R.dicho.slice(-3), H.C.gato.modo, H.C.gato.raiz.position.toArray().map(v => +v.toFixed(1))];
