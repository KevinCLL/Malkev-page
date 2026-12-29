// cuarto-dobla.js · (Destripa el final.) Doblar la hoja, con las trece encontradas. Con: node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?limpio=1&prueba=1&calidad=medio&cuarto=1&partida=$(node pruebas/partida13.mjs '{}')" "/tmp/x-%.png" 960 540 pruebas/cuarto-dobla.js
// entra
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H); await R.hasta(() => H.donde === 'cuarto' && H.C?.cap?.id === 'cuarto' && H.M.sitio?.ficha.id === 'cuarto', 60); await R.hasta(() => H.M.usables().some(u => u.id === 'vuelta') || H.M.hud.rumboE.textContent.includes('Dale'), 60); await R.corre(1); return [R.paso(), R.dicho];
---
// mesa
await R.anda([[0.05, 1.4]], { cerca: 0.2 }).catch(e => 0); R.dicho.length = 0; await R.usa('vuelta', 20); await R.corre(0.9); return R.paso();
---
// girando
await R.corre(0.5);
---
// blanco
await R.corre(1.2); return R.dicho;
---
// d1
await R.hasta(() => H.C.cosas.ultima.casita.k > 0.2, 30);
---
// d2
await R.hasta(() => H.C.cosas.ultima.casita.k > 0.4, 30);
---
// d3
await R.hasta(() => H.C.cosas.ultima.casita.k > 0.62, 30);
---
// d4
await R.hasta(() => H.C.cosas.ultima.casita.k > 0.8, 30);
---
// luz
await R.hasta(() => H.P.cap('cuarto').estado.casa === 1, 30); await R.corre(1); return R.dicho;
---
// cerca
{ const M = H.M; R.mira(0, 0.85, 0.45); } await R.corre(0.1);
---
// lado
{ const M = H.M; M.capitan.coloca(-0.75, 0, 1.2, 0, 0); R.mira(0, 0.85, 0.45); H.M.sitio.S.campo(30, 0); } await R.corre(0.1);
---
// frente
{ const M = H.M; M.capitan.coloca(0.0, 0, 1.25, 0, 0); R.mira(0, 0.84, 0.45); H.M.sitio.S.campo(26, 0); } await R.corre(0.1);
