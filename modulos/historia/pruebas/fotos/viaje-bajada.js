// p5
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(window.H); R.calla = true; const t0 = performance.now(); while (!(H.donde === 'viaje' && H.C?.S && H.M.sitio) && performance.now() - t0 < 30000) await new Promise(r => setTimeout(r, 30)); await R.corre(7.6, 1 / 10); R.calla = false; await R.hasta(() => H.C.cosas.mundo.k > 0.6, 60, 1 / 10); return [H.C.cosas.mundo.k, R.t];
---
// p75
await R.hasta(() => H.C.cosas.mundo.k > 0.75, 60, 1 / 10); return [H.C.cosas.mundo.k, R.t];
---
// p9
await R.hasta(() => H.C.cosas.mundo.k > 0.92, 60, 1 / 20); return [H.C.cosas.mundo.k, R.t];
