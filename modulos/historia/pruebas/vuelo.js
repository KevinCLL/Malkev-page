// asiento
// Guion para foto.cjs: el viaje, foto a foto, mirando también el tablero, los lados y atrás (la cabina se ve en los trece viajes).
//   node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?limpio=1&prueba=1&calidad=alto&partida=nueva&cap=farolillo&viaje=1" "/tmp/v-%.png" 1120 630 pruebas/vuelo.js
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H, { elige: () => 0 });
await R.hasta(() => H.donde === 'viaje' && H.C && H.M.sitio?.ficha.id === 'viaje', 60); await R.corre(1.2); return H.M.medidas();
---
// cabina
await R.corre(3.6); return R.dicho;
---
// tablero
R.mira(-0.1, 0.72, -0.7); await R.corre(0.1); window.sitio.pintar(); return H.M.medidas();
---
// lado
R.mira(1.4, 0.9, -1.2); await R.corre(0.1);
---
// atras
R.mira(-1.6, 1.5, 0.9); await R.corre(0.1);
---
// puertas
R.mira(0, 1.05, -8); await R.corre(1.1); return R.dicho;
---
// abren
await R.corre(0.9);
---
// sale
await R.corre(1.3);
---
// fuera
await R.corre(1.2);
---
// espacio
await R.corre(6); return R.dicho;
---
// abajo
R.mira(-0.2, 0.5, -1.2); await R.corre(0.1);
---
// llega
R.mira(0, 1.1, -8); await R.corre(6); return R.dicho;
---
// baja
await R.hasta(() => !H.C || H.donde !== 'viaje' || H.M.sacude > 0.0005, 40); await R.corre(0.4); return [R.dicho, H.donde];
