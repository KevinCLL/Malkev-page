// retoma
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H); await R.hasta(() => H.C?.enPaso, 60); await R.corre(1.2); return [H.C.donde, document.querySelector('.hs-lugar').textContent, document.querySelector('.hs-lugar').className, H.M.zona?.id];
---
// sigue
await R.corre(3); return [document.querySelector('.hs-rumbo').textContent];
