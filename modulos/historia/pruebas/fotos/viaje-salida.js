// oscuro
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(window.H); R.calla = true; const t0 = performance.now(); while (!(H.donde === 'viaje' && H.C?.S && H.M.sitio) && performance.now() - t0 < 30000) await new Promise(r => setTimeout(r, 30)); await R.corre(0.4); return [H.donde, H.M.capitan.pos.toArray(), H.M.camara.position.toArray(), performance.now() - t0];
---
// encendida
await R.corre(3.5); return R.paso();
---
// puertas
await R.corre(1.6); return R.t;
---
// sale
await R.corre(2.4); return R.t;
---
// vuelo
await R.corre(3); return R.paso();
---
// lado
H.M.capitan.yaw = -0.95; H.M.capitan.pitch = -0.12; await R.corre(0.4); return R.t;
---
// abajo
H.M.capitan.yaw = 0; H.M.capitan.pitch = -0.6; await R.corre(0.4); return R.t;
