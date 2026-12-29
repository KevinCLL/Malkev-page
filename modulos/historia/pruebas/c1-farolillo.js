// c1-farolillo.js · El robot juega el capítulo 1 entero. node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=farolillo&limpio=1&prueba=1&calidad=medio" "/tmp/c1-%.png" 960 540 pruebas/c1-farolillo.js
// llegada
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H); await R.hasta(() => H.C?.enPaso, 30); await R.corre(2); return R.paso();
---
// puerta
const { puntoSendero } = await import('/modulos/historia/sitios/telmo.js'); const l = []; for (let i = 0; i <= 40; i++) { const p = puntoSendero(i / 40); l.push([p.x, p.z]); } R.pulsa('KeyF'); await R.anda(l); await R.usa('puerta'); await R.corre(1); await R.usa('gatera', 30); await R.corre(6);
---
// torre
await R.anda([[0, 1.2]]); await R.corre(3); await R.usa('medio'); await R.corre(3); return R.paso();
---
// bajo
await R.usa('bajo', 40); await R.corre(5); return R.paso();
---
// alto
const F = H.M.sitio.piezas.faro, l = []; for (let i = 0; i < 46; i += 1) { const p = F.peldano(i); l.push([p.x, p.z]); } await R.anda(l, { cerca: 0.35 }); await R.usa('alto', 30); await R.corre(5); await R.usa('alto', 30); await R.corre(4); return R.paso();
---
// arriba
const F = H.M.sitio.piezas.faro, l = []; for (let i = 45; i < 72; i += 1) { const p = F.peldano(i); l.push([p.x, p.z]); } for (const [a, r] of [[F.fin + 0.4, 1.0], [F.sale - 0.2, 1.3], [F.sale, 1.9], [F.sale, 2.35]]) { const p = F.en(a, r, 0); l.push([p.x, p.z]); } await R.anda(l, { cerca: 0.3 }); await R.hasta(() => H.C.enPaso === 'luz', 60); return [R.paso(), R.dicho];
---
// campanas
{ const F = H.M.sitio.piezas.faro, p = F.en(F.sale - 0.35, 1.45, 0), q = F.en(F.sale, 1.9, 0); await R.anda([[q.x, q.z], [p.x, p.z]], { cerca: 0.25 }); } await R.usa('campana0'); await R.corre(0.6); await R.usa('campana1'); await R.corre(0.6); await R.usa('campana2'); await R.corre(2); R.mira(0, 15.4, 0); return R.paso();
---
// luz
await R.corre(4.5); return R.paso();
---
// contestan
await R.hasta(() => H.C.enPaso === 'escalera', 60); return R.paso();
---
// baja
const F = H.M.sitio.piezas.faro, s = H.C.sonda.raiz.position; { const p = F.en(F.sale, 1.9, 0); await R.anda([[p.x, p.z]]); } await R.corre(8); R.mira(s.x, s.y + 0.4, s.z); return [R.paso(), R.dicho.slice(-14)];
---
// escalones
await R.corre(30); const s = H.C.sonda.raiz.position; return [R.paso(), s.toArray()];
---
// abajo
{ const F = H.M.sitio.piezas.faro, l = []; for (const [a, r] of [[F.sale, 1.9], [F.sale - 0.3, 1.3], [F.fin + 0.4, 1.0]]) { const p = F.en(a, r, 0); l.push([p.x, p.z]); } for (let i = 71; i >= 0; i--) { const p = F.peldano(i); l.push([p.x, p.z]); } { const p = F.en(F.ang[0] - 0.34, 1.35, 0); l.push([p.x, p.z]); } await R.anda(l, { cerca: 0.3 }); } await R.hasta(() => H.M.usables().some(u => u.id === 'tapa'), 40); await R.usa('tapa'); await R.corre(1.2); return R.paso();
---
// papel
R.calla = true; await R.corre(2);
---
// bombilla
R.calla = false; await R.hasta(() => H.M.hud.rumboE.textContent.includes('bombilla'), 60); { const p = H.M.sitio.piezas.faro.en(0.1, 1.2, 0); await R.anda([[p.x, p.z]]).catch(() => {}); } await R.usa('recuerdo-farolillo', 20); await R.corre(1);
---
// fin
R.pulsa('KeyE'); await R.hasta(() => H.P.fin('farolillo'), 60); await R.corre(2); return [R.paso(), R.dicho.slice(-16)];
