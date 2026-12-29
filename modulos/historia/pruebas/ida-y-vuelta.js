// ida-y-vuelta.js · De la radio al sitio y de vuelta a bordo, para cualquier capítulo: se sintoniza, se oye la pista, se viaja, y al volver se cuenta. Lo de en medio lo juega el robot de cada uno.
//   node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?limpio=1&prueba=1&calidad=medio&cuarto=1&quien=polilla&partida=…" "/tmp/iv-%.png" 960 540 pruebas/ida-y-vuelta.js
//   partida: {"v":1,"empezada":true,"prologo":1,"caps":{"farolillo":{"fin":true,"vuelta":1}}}
// radio
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H), quien = window.quien = new URLSearchParams(location.search).get('quien'), cap = H.capitulos.find(c => c.id === quien); window.cap = cap; await R.hasta(() => H.donde === 'cuarto' && H.C?.cap?.id === 'cuarto' && H.M.usables().some(u => u.id === 'radio'), 60, 1 / 20); await R.corre(6, 1 / 20); await R.anda([[0.1, 1.5], [0.62, 1.2], [0.75, 0.2], [0.35, -0.75]], { cerca: 0.25 }); await R.usa('radio'); await R.corre(1); R.dicho.length = 0; await R.sintoniza(cap.dial); return R.paso();
---
// pista
await R.hasta(() => H.donde === 'viaje' && H.C?.cosas?.mundo, 120, 1 / 20); return R.dicho;
---
// vuelo
R.dicho.length = 0; const t = R.t; await R.corre(9); return [R.paso(), H.donde];
---
// bajada
await R.hasta(() => H.donde !== 'viaje' || (H.C?.cosas?.mundo && R.t > 0 && H.M.camara.position.length() > 0 && R.dicho.length >= 3), 60, 1 / 20); await R.corre(4); return [R.dicho, H.donde];
---
// llega
// montar un sitio tarda segundos de verdad: se espera con el reloj de la pared, no con el del robot
const t = R.t, t0 = performance.now(); while (!(H.donde === 'sitio' && H.C?.enPaso)) { if (performance.now() - t0 > 60000) throw new Error('no llega'); await new Promise(r => setTimeout(r, 15)); await R.corre(1 / 20, 1 / 20); } await R.corre(2); return [R.paso(), R.t - t];
---
// vuelta
H.P.termina(quien); H.P.pliegue(quien); H.P.recuerdo(quien); R.dicho.length = 0; H.sal(true); await R.hasta(() => H.donde === 'cuarto' && H.C?.cap?.id === 'cuarto' && H.M.sitio?.ficha.id === 'cuarto', 60); await R.corre(4); return R.paso();
---
// cuenta
await R.corre(16, 1 / 20); return R.dicho;
