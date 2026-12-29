// cuarto-otra-vez.js · (Destripa el final.) Lo que se puede hacer después, y volver a ir. Con: node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?limpio=1&prueba=1&calidad=medio&cuarto=1&partida=$(node pruebas/partida13.mjs '{"casa":2}')" "/tmp/x-%.png" 960 540 pruebas/cuarto-otra-vez.js
// entra
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H, { elige: () => 0 }); const listo = () => H.C?.cap?.id === 'cuarto' && H.M.sitio?.ficha.id === 'cuarto' && !!H.C.cosas?.ultima; await R.hasta(listo, 60); await R.hasta(() => H.P.cap('cuarto').estado.contado, 120); await R.corre(3.4); await new Promise(r => setTimeout(r, 1200)); return R.paso().rumbo;
---
// luego
await R.corre(4); await new Promise(r => setTimeout(r, 300)); return R.paso().usables.map(u => u.id);
---
// vamos
await R.anda([[0, 1.4]], { cerca: 0.25 }).catch(e => 0); await R.usa('casita', 20); await R.hasta(() => H.donde !== 'cuarto', 30); return [H.donde, H.P.d.actual];
