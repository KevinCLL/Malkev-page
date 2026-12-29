// cuarto-brujula.js · (Destripa el final.) Poner la brújula en la hoja ya doblada. Con: node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?limpio=1&prueba=1&calidad=medio&cuarto=1&partida=$(node pruebas/partida13.mjs '{"casa":1}')" "/tmp/x-%.png" 960 540 pruebas/cuarto-brujula.js
// entra
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H); await R.hasta(() => H.donde === 'cuarto' && H.C?.cap?.id === 'cuarto' && H.M.sitio?.ficha.id === 'cuarto', 60); await R.hasta(() => H.M.hud.rumboE.textContent.includes('Errante'), 60); return [R.paso().rumbo, R.dicho];
---
// estante
await R.anda([[-0.75, 1.35], [-1.25, 0.6]], { cerca: 0.25 }); { const h = H.M.sitio.piezas.estante.hueco('errante'); R.mira(h.x, h.y, h.z); H.M.sitio.S.campo(40, 0); } await R.corre(0.5); return R.paso();
---
// coge
H.M.sitio.S.campo(null, 0); await R.usa('brujula', 20); await R.corre(0.6); return R.paso().rumbo;
---
// mesa
await R.anda([[-0.75, 1.35], [0, 1.45]], { cerca: 0.25 }); R.dicho.length = 0; await R.usa('dejar-brujula', 20); await R.corre(2.6); return R.dicho;
---
// gira
await R.hasta(() => H.M.hud.rumboE.textContent.includes('Date'), 40); await R.corre(2.4); R.mira(0.05, 0.9, 0.5); await R.corre(0.2); return [R.dicho, H.C.gato.modo, H.C.gato.raiz.position.toArray()];
---
// espaldas
{ const M = H.M; M.capitan.yaw = Math.PI; M.capitan.pitch = 0; } R.dicho.length = 0; await R.corre(3); return [R.dicho, H.C.cosas.ultima.brujula.aguja.quieta];
---
// parada
{ const a = H.C.cosas.ultima.brujula.aguja; window.q0 = [a.a, a.v]; } await R.hasta(() => H.P.d.actual === 'casa', 40); return [R.dicho, window.q0];
---
// despide
R.elige = () => 1; await R.hasta(() => H.M.hud.rumboE.textContent.includes('huele'), 40); return [R.dicho, H.P.cap('cuarto').estado];
---
// vista
{ const M = H.M; M.capitan.coloca(-0.35, 0, 1.45, 0, 0); R.mira(0, 0.86, 0.6); H.M.sitio.S.campo(40, 0); } await R.corre(0.2); return R.paso().usables.map(u => u.id);
