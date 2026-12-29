// pronto
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(window.H); R.calla = true; const t0 = performance.now(); while (!(H.donde === 'viaje' && H.C?.S && H.M.sitio) && performance.now() - t0 < 30000) await new Promise(r => setTimeout(r, 30)); await R.corre(6, 1 / 12); H.M.hud.callar(); await R.corre(0.1); return [H.C.cosas.mundo.k, R.t];
---
// medio
R.calla = false; await R.hasta(() => H.C.cosas.mundo.k > 0.45, 60, 1 / 12); return [H.C.cosas.mundo.k, R.t];
---
// lleno
await R.hasta(() => H.C.cosas.mundo.k > 0.7, 60, 1 / 12); return [H.C.cosas.mundo.k, R.t];
---
// baja
await R.hasta(() => H.C.cosas.mundo.k > 0.86, 60, 1 / 20); return [H.C.cosas.mundo.k, R.t];
---
// velo
await R.hasta(() => H.C.cosas.mundo.k > 0.965, 60, 1 / 20); return [H.C.cosas.mundo.k, R.t];
