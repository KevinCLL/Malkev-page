// c5-polilla.js · El robot juega el capítulo 5 entero. node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=polilla&limpio=1&prueba=1&calidad=medio&partida=nueva" "/tmp/c5-%.png" 960 540 pruebas/c5-polilla.js
// llegada
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H); const { puntoSendero } = await import('/modulos/historia/sitios/lumen.js'); R.camino = []; for (let i = 0; i <= 40; i++) { const p = puntoSendero(i / 40); R.camino.push([p.x, p.z]); }
R.giro = async (a, b, r = 2.45) => { const F = H.M.sitio.piezas.faro, n = Math.max(1, Math.ceil(Math.abs(b - a) / 0.22)), l = []; for (let i = 0; i <= n; i++) { const p = F.en(a + (b - a) * i / n, r, 0); l.push([p.x, p.z]); } await R.anda(l, { cerca: 0.22 }); };
R.donde = () => { const p = H.M.capitan.pos; return Math.atan2(p.x, p.z); }; R.junto = async a => { const d = Math.atan2(Math.sin(a - R.donde()), Math.cos(a - R.donde())); let o = R.donde(), h = o + d; const S = H.M.sitio.piezas.faro.sale; void S; await R.giro(o, h); };
/** Con &retoma=1 en la dirección, sale y vuelve a entrar al empezar cada paso, como quien lo deja para otro día. */
window.otra = async paso => { if (!/[?&]retoma/.test(location.search)) return; const a = H.C; await R.corre(0.3); H.capitulo('polilla', { viaje: false }); await R.hasta(() => H.C && H.C !== a && (H.C.enPaso || H.P.fin('polilla')), 60); await R.corre(1.5); const p = R.paso(), s = H.C.sonda, g = H.C.gato, Z = H.M.sitio.piezas; console.log('RETOMA', JSON.stringify({ paso: p.paso, rumbo: p.rumbo, en: p.en, persianas: Z.persianas.map(q => q.k), farol: Z.farol.luz, luces: [Z.luces.tope, Z.luces.salen], vuelo: [H.C.cosas.vuelo.modo, +H.C.cosas.vuelo.llega.toFixed(1)], sonda: s.raiz.position.toArray().map(v => +v.toFixed(1)), gato: g.modo + ' ' + g.raiz.position.toArray().map(v => +v.toFixed(1)), usables: p.usables.filter(u => u.d < 4).map(u => u.id) })); if ((p.paso || null) !== paso) throw new Error(`debía retomar en ${paso} y va por ${p.paso}`); };
await R.hasta(() => H.C?.enPaso, 30); await R.corre(3); return R.paso();
---
// sendero
await R.anda(R.camino.slice(0, 14)); await R.corre(6); return R.paso();
---
// medio
await R.anda(R.camino.slice(14, 26)); R.mira(0, 14, 0); await R.corre(0.4); return R.paso();
---
// puerta
await R.anda(R.camino.slice(26)); await R.anda([[0, 1.3]]); await R.corre(2); await otra('subida'); return [R.paso(), R.dicho];
---
// escalera
const F = H.M.sitio.piezas.faro, l = []; for (const [a, r] of [[F.ang[0] - 0.34, 1.35]]) { const p = F.en(a, r, 0); l.push([p.x, p.z]); } for (let i = 0; i < 40; i++) { const p = F.peldano(i); l.push([p.x, p.z]); } await R.anda(l, { cerca: 0.35 }); const v = H.M.usables().filter(u => /dedo/.test(u.id)); return [R.paso(), v];
---
// arriba
const F = H.M.sitio.piezas.faro, l = []; for (let i = 40; i < 72; i++) { const p = F.peldano(i); l.push([p.x, p.z]); } for (const [a, r] of [[F.fin + 0.4, 1.0], [F.sale - 0.2, 1.3]]) { const p = F.en(a, r, 0); l.push([p.x, p.z]); } await R.anda(l, { cerca: 0.3 }); await R.hasta(() => H.C.enPaso === 'llamar', 30); await R.corre(1); await otra('llamar'); return [R.paso(), R.dicho.slice(-8)];
---
// sala
const F = H.M.sitio.piezas.faro; { const p = F.en(F.sale + 0.35, 1.45, 0); await R.anda([[p.x, p.z]], { cerca: 0.3 }); } await R.usa('pano', 15); await R.corre(2.5); await R.usa('apagar', 15); await R.corre(4); return [R.paso(), R.dicho.slice(-6)];
---
// llamar
const F = H.M.sitio.piezas.faro; { const l = []; for (const [a, r] of [[F.sale, 1.5], [F.sale, 1.95], [F.sale, 2.4]]) { const p = F.en(a, r, 0); l.push([p.x, p.z]); } await R.anda(l, { cerca: 0.2 }); } await R.usa('llamar', 20); await R.hasta(() => H.C.enPaso === 'persianas', 40); await otra('persianas'); return [R.paso(), R.dicho.slice(-6)];
---
// cinta
const P = H.M.sitio.piezas; await R.giro(P.faro.sale, P.centro(4)); await R.usa('cinta4', 20); await R.corre(0.45); if (/retoma/.test(location.search)) { await R.corre(1); await otra('persianas'); } return R.paso();
---
// persianas
const P = H.M.sitio.piezas; for (const i of [3, 2, 1, 0]) { await R.junto(P.centro(i)); await R.usa('cinta' + i, 20); await R.corre(1); } await R.hasta(() => H.C.enPaso === 'linterna', 40); await otra('linterna'); await R.junto(P.centro(2)); await R.corre(1); { const p = P.centro(2); R.mira(Math.sin(p) * 60, 10, Math.cos(p) * 60); } await R.corre(2.5); return [R.paso(), R.dicho.slice(-12)];
---
// linterna
R.pulsa('KeyF'); const v = H.C.cosas.vuelo; await R.hasta(() => v.modo === 'linterna' && v.llega > 0.4, 40); { const p = H.C.sonda.raiz.position; R.mira(p.x, p.y + 0.3, p.z); } await R.corre(0.1); return [R.paso(), v.modo, v.llega];
---
// farol
await R.usa('farol', 40); await R.corre(2); R.pulsa('KeyF'); await R.hasta(() => H.C.enPaso === 'mecha', 60); await otra('mecha'); await R.corre(1); { const p = H.M.sitio.piezas.farol.foco; R.mira(p.x, p.y + 0.2, p.z); } await R.corre(0.1); return [R.paso(), R.dicho.slice(-7)];
---
// mecha
const f = H.M.sitio.piezas.farol; let a = 0; for (let k = 0; k < 9 && f.luz > 0.101; k++) { await R.hasta(() => H.M.usables().some(u => u.id === 'mecha'), 20); const u = H.M.usables().find(u => u.id === 'mecha'); R.mira(u.x, u.y, u.z); await R.corre(0.1); R.tecla('keydown', 'KeyE'); for (let t = 0; t < (k === 0 ? 2.2 : 1.1); t += 1 / 30) { R.mira(u.x, u.y, u.z); await R.corre(0.03); } a = H.C.cosas.vuelo.agit; R.tecla('keyup', 'KeyE'); await R.corre(3); } return [R.paso(), f.luz, a, R.dicho.slice(-8)];
---
// apagar
await R.usa('mecha', 30); await R.hasta(() => H.C.enPaso === 'cien', 30); await otra('cien'); await R.corre(4); return [R.paso(), R.dicho.slice(-4)];
---
// saliendo
await R.corre(6); return H.M.sitio.piezas.luces.salen;
---
// cien
await R.corre(8); return R.dicho.slice(-3);
---
// tapa
await R.hasta(() => H.C.enPaso === 'tapa', 60); await otra('tapa'); const p = H.C.sonda.raiz.position; R.mira(p.x, p.y + 0.4, p.z); await R.corre(1.2); return [R.paso(), R.dicho.slice(-8)];
---
// charla
R.elige = () => 2; await R.usa('polilla', 30); await R.hasta(() => H.M.usables().some(u => u.id === 'tapa'), 60); const p = H.C.sonda.raiz.position; R.mira(p.x, p.y + 0.4, p.z); await R.corre(0.5); return [R.paso(), R.dicho.slice(-10)];
---
// pliegue
await R.usa('tapa', 20); R.calla = true; await R.corre(3.5); R.calla = false; return R.paso();
---
// subir
await R.hasta(() => H.C.enPaso === 'subir', 60); await otra('subir'); for (const i of [0, 1, 3, 4]) { await R.junto(H.M.sitio.piezas.centro(i)); await R.usa('cinta' + i, 20); await R.corre(1); if (i === 1) { await R.corre(1); await otra('subir'); } } await R.corre(2); return [R.paso(), R.dicho.slice(-10)];
---
// quinta
await R.hasta(() => H.C.enPaso === 'ojo', 60); await otra('ojo'); const P = H.M.sitio.piezas; await R.junto(P.centro(2) + 0.1); const p = H.C.sonda.raiz.position; R.mira(p.x, p.y + 0.4, p.z); await R.corre(0.5); return [R.paso(), R.dicho.slice(-6)];
---
// ojo
await R.hasta(() => H.M.usables().some(u => /recuerdo/.test(u.id)), 40); await R.corre(2); const u = H.M.usables().find(u => /recuerdo/.test(u.id)); R.mira(u.x, u.y, u.z); await R.corre(0.2); return [R.paso(), u];
---
// fin
await R.usa('recuerdo-polilla', 20); await R.corre(1); R.pulsa('KeyE'); await R.hasta(() => H.P.fin('polilla'), 60); await otra(null); await R.corre(3); return [R.paso(), R.dicho.slice(-8)];
---
// pano
const P = H.M.sitio.piezas, F = P.faro; await R.junto(F.sale); { const l = []; for (const [a, r] of [[F.sale, 2.35], [F.sale, 1.9], [F.sale + 0.3, 1.45]]) { const p = F.en(a, r, 0); l.push([p.x, p.z]); } await R.anda(l, { cerca: 0.2 }); } await R.usa('dejar', 20); await R.corre(3); return [R.paso(), R.dicho.slice(-3)];
