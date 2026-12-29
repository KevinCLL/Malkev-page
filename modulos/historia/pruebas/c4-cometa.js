// c4-cometa.js · El robot juega el capítulo 4 entero, saltando y montándose en los géiseres. node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=cometa&limpio=1&prueba=1&calidad=medio" "/tmp/c4-%.png" 960 540 pruebas/c4-cometa.js
// llegada
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H); for (const t = Date.now(); !H.C?.enPaso && Date.now() - t < 90000;) { await R.corre(1 / 30); await new Promise(r => setTimeout(r, 6)); }
const C = window.C = H.C, M = window.M = H.M, Z = window.Z = C.piezas, A = window.A = Z.andares, W = window.W = Z.vistas, c = window.c = M.capitan, X = window.X = C.cosas, V = window.V = (x, y, z) => new C.THREE.Vector3(x, y, z), libre = () => c.enSuelo && !M.enCharla && !M.hud.conversando;
window.dist = p => p.distanceTo(c.pos); window.dice = t => R.dicho.some(d => d.includes(t)); window.gr = () => +(Z.giro.fase * 180 / Math.PI).toFixed(1);
window.como = () => ({ paso: C.enPaso, rumbo: M.hud.rumboE.hidden ? null : M.hud.rumboE.lastChild.textContent, h: gr(), t: Math.round(R.t), pos: c.pos.toArray().map(v => +v.toFixed(1)), vuelo: A.vuelo, suelo: c.enSuelo, azul: +dist(X.azul.percha.position).toFixed(1), gato: +dist(X.cg.percha.position).toFixed(2), vista: W.actual?.id });
/** Mira a un punto. */
window.encara = (p, alza = 0) => { const a = p.clone().sub(M.camara.position), [y, q] = M.rumbo(a.x, a.y, a.z); c.yaw = y; c.pitch = q + alza; }; const plano = p => { const a = p.clone().sub(c.pos); a.addScaledVector(A.up, -a.dot(A.up)); c.yaw = M.rumbo(a.x, a.y, a.z)[0]; c.pitch = 0.05; };
window.sol = (k = 1) => { const L = Z.cielo.malla.material.uniforms.uSolDir.value; return c.pos.clone().addScaledVector(L, 200 * k); };
/** Carga un salto hasta que el aro cae lo más cerca posible de `p`, y espera a caer. */
window.salto = async (p, tope = 90) => { await R.hasta(libre, 60); plano(p); R.tecla('keydown', 'Space'); let mejor = 1e9; for (let t = 0; t < 2.6; t += 1 / 30) { plano(p); await R.corre(1 / 30); if (A.hayAro > 0.2 || A.carga > 0.1) { const d = A.aro.distanceTo(p); if (d > mejor + 0.6 && A.carga > 0.1) break; mejor = Math.min(mejor, d); if (d < 0.7) break; } } R.tecla('keyup', 'Space'); await R.corre(0.2); if (tope) { const t0 = R.t; let w = false; const pulsa = si => { if (si !== w) { w = si; R.tecla(si ? 'keydown' : 'keyup', 'KeyW'); } }; while (!c.enSuelo && A.vuelo !== 'chorro') { if (A.pared) plano(p); pulsa(A.pared || A.vuelo === 'trepa'); await R.corre(1 / 30); if (R.t - t0 > tope) { pulsa(false); throw new Error('no cae: ' + JSON.stringify(como())); } } pulsa(false); } };
/** Llega saltando y andando a menos de `r` metros. */
window.ve = async (p, r = 1.2, tope = 12) => { for (let i = 0; i < tope && dist(p) > r; i++) { if (dist(p) > 7) await salto(p); else { await R.hasta(libre, 60); R.tecla('keydown', 'KeyW'); const t0 = R.t; while (dist(p) > r * 0.8 && R.t - t0 < 9) { plano(p); await R.corre(1 / 30); } R.tecla('keyup', 'KeyW'); await R.corre(0.8); } } if (dist(p) > r) throw new Error(`no llega: faltan ${dist(p).toFixed(1)} m · ${JSON.stringify(R.paso())}`); };
/** Se mete en un géiser, andando o de un salto, y deja que lo lleve. */
window.monta = async (id, tope = 120) => { const g = Z.geiseres.de(id), t0 = R.t; let ya = false; C.evento('caida', d => d.motivo === 'chorro').then(() => { ya = true; }); while (A.vuelo !== 'chorro' && !ya) { if (R.t - t0 > tope) throw new Error(`no entra en ${id}: a ${dist(g.base).toFixed(1)} m · ${JSON.stringify(R.paso())}`); if (!libre()) { await R.corre(0.1); continue; } if (dist(g.base) > 14) { await salto(g.base); continue; } plano(g.base); R.tecla('keydown', 'KeyW'); await R.corre(1 / 30); } R.tecla('keyup', 'KeyW'); await R.corre(1); }; window.cae = () => R.hasta(() => c.enSuelo, 150);
/** Se pone en un corro y mira hacia donde señala. */
window.corro = async (id, alza = 0.1) => { const v = W.de(id); await ve(v.en); encara(v.en.clone().addScaledVector(v.up, 1.65).addScaledVector(v.dir, 14), alza); };
window.usa = async (id, tope = 60) => { await R.hasta(() => M.usables().some(u => u.id === id), tope); const u = M.usables().find(u => u.id === id), p = V(u.x, u.y, u.z); if (u.d > 1.8) await ve(p.clone().addScaledVector(A.up, -A.altura(p)), 1.4); for (const t0 = R.t; R.t - t0 < 20;) { c.vel.multiplyScalar(0.5); const q = M.usables().find(u => u.id === id); if (q) encara(p.set(q.x, q.y, q.z)); await R.corre(1 / 30); if (M.mirando?.id !== id) continue; const m = M.mirando; R.tecla('keydown', 'KeyE'); for (let t = 0; t < (m.mantener || 0) + 0.15; t += 1 / 30) { encara(p); await R.corre(1 / 30); } R.tecla('keyup', 'KeyE'); await R.corre(0.1); return; } throw new Error(`no puede usar «${id}»: ${JSON.stringify(R.paso())}`); };
await R.corre(2); return como();
---
// atar
await R.corre(9); await usa('atar'); await R.corre(6); encara(X.azul.percha.position); await R.corre(0.1); return [como(), R.dicho];
---
// salto
await R.hasta(() => dice('setenta y seis'), 30); await salto(W.de('halo').en, 0); await R.corre(12); encara(X.azul.percha.position); await R.corre(0.1); return [como(), R.dicho.slice(-3)];
---
// halo
await cae(); await R.corre(4); await corro('halo'); await R.corre(2); encara(sol()); await R.hasta(() => W.de('halo').hecha, 60); await R.corre(4); encara(sol()); await R.corre(0.1); return [como(), R.dicho.slice(-9)];
---
// pozos
await R.hasta(() => C.enPaso === 'charca', 60); await R.corre(9); encara(Z.geiseres.lista.filter(g => /^campo[1235]/.test(g.id)).sort((a, b) => dist(a.base) - dist(b.base))[0].base, 0.25); await R.corre(0.1); return [como(), R.dicho.slice(-5)];
---
// charca
await monta(Z.geiseres.lista.filter(g => /^campo[1235]/.test(g.id)).sort((a, b) => dist(a.base) - dist(b.base))[0].id); await cae(); await R.corre(2); await corro('charca', -0.5); await R.hasta(() => W.de('charca').hecha, 60); await R.corre(4); return [como(), R.dicho.slice(-8)];
---
// cresta
await R.hasta(() => C.enPaso === 'cresta', 60); await R.corre(8); await monta('cuello'); await cae(); await R.corre(2); await corro('cresta', 0.12); await R.hasta(() => W.pase > 0.42, 90); return [como(), R.dicho.slice(-11)];
---
// cima
await R.hasta(() => C.enPaso === 'punta', 90); await R.corre(14); encara(Z.geiseres.de('cima').base, 0.15); await R.corre(0.1); return [como(), dist(Z.geiseres.de('cima').base), R.dicho.slice(-6)];
---
// noche
await monta('cima'); await R.corre(14); encara(X.azul.percha.position); await R.corre(0.1); return como();
---
// persigue
await cae(); await R.corre(1); for (let i = 0; i < 2 && !W.actual; i++) { await ve(X.azul.percha.position.clone(), 11, 4).catch(() => {}); await R.corre(1); } encara(X.azul.percha.position); await R.corre(0.1); return [como(), R.dicho.slice(-7)];
---
// punta
await corro('cola', 0.1); await R.hasta(() => W.de('cola').hecha, 90); encara(sol(-1)); await R.corre(0.5); return [como(), R.dicho.slice(-5)];
---
// azul
await R.hasta(() => dice('¿Con cuál te quedas?'), 60); encara(X.azul.percha.position); await R.corre(0.1); return [como(), R.dicho.slice(-7)];
---
// cuerda
await usa('atar2'); await R.corre(3); encara(X.azul.percha.position); await R.corre(0.1); return [como(), R.dicho.slice(-12)];
---
// amanece
await R.hasta(() => C.enPaso === 'remolque', 120); await R.corre(11); encara(X.azul.percha.position); await R.corre(0.1); return [como(), R.dicho.slice(-9)];
---
// sombras
await monta('proa'); await R.hasta(() => dice('Tres sombras') || c.enSuelo, 90); await R.corre(5); encara(c.pos.clone().addScaledVector(A.up, 1).add(sol(-1).sub(c.pos).multiplyScalar(0.05))); await R.corre(0.1); return [como(), R.dicho.slice(-4)];
---
// orilla
await cae(); await R.corre(3); encara(Z.geiseres.de('orilla').base, 0.4); await R.corre(0.1); return [como(), dist(Z.geiseres.de('orilla').base), R.dicho.slice(-3)];
---
// juntos
await monta('orilla'); await R.corre(15); encara(X.azul.percha.position.clone().lerp(X.cg.percha.position, 0.5)); await R.corre(0.1); return [como(), R.dicho.slice(-4)];
---
// clavar
await cae(); await usa('clavar', 90); await R.corre(4); encara(X.azul.percha.position.clone().lerp(X.clavado.raiz.position, 0.4)); await R.corre(0.1); return [como(), R.dicho.slice(-8)];
---
// alba
await corro('alba'); await R.corre(9); encara(sol()); await R.corre(0.1); return como();
---
// corros
await R.corre(12); encara(X.azul.percha.position); await R.corre(0.1); return como();
---
// papel
await usa('tapa', 90); R.calla = true; await R.corre(2); R.calla = false; return [como(), M.hud.abiertos.size, R.dicho.slice(-6)];
---
// esquirla
await R.hasta(() => X.recuerdo.grupo.visible, 60); encara(X.recuerdo.grupo.position); await R.corre(1.5); return [como(), R.dicho.slice(-6)];
---
// despedida
await usa('recuerdo-cometa'); await R.corre(1); R.pulsa('KeyE'); await R.hasta(() => dice('No hace falta que corras'), 60); await R.corre(9); encara(Z.geiseres.de('regreso').base, 0.2); await R.corre(0.1); return [como(), R.dicho.slice(-4)];
---
// regreso
await monta('regreso'); await R.corre(20); encara(V(-5, 1.5, 1)); await R.corre(0.1); return como();
---
// fin
await cae(); await R.corre(6); encara(V(-5, 1.5, 1)); await R.corre(0.1); return [como(), dist(V(0, 0, 0)), M.usables().map(u => u.texto), R.dicho.slice(-2)];
