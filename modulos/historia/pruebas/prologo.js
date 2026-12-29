// prologo.js · La primera noche, seguida: el cuarto a oscuras, la lámpara, la radio, el primer viaje y la vuelta a bordo. Para verlo en cualquier navegador.
//   node modulos/historia/pruebas/navegadores.mjs "" modulos/historia/pruebas/prologo.js salida "&cuarto=1&calidad=medio"
//   o con foto.cjs, en capitulo.html?limpio=1&prueba=1&cuarto=1&calidad=medio
// oscuras
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H), t0 = performance.now(); while (!(H.donde === 'cuarto' && H.C?.cap?.id === 'cuarto' && H.M.sitio?.ficha.id === 'cuarto')) { if (performance.now() - t0 > 90000) throw new Error('no se abre el cuarto'); await new Promise(r => setTimeout(r, 15)); if (H.M.sitio) await R.corre(1 / 30); } await R.corre(2); return R.paso();
---
// lampara
await R.hasta(() => H.M.usables().some(u => u.id === 'lampara'), 60); await R.usa('lampara'); await R.corre(4); return R.dicho.length;
---
// mesa
await R.hasta(() => H.M.usables().some(u => u.id === 'radio'), 120, 1 / 20); await R.corre(2); return R.dicho.length;
---
// radio
const p = H.M.capitan.pos; if (p.z > 0.9) await R.anda([[0.1, 1.5], [0.62, 1.2]].slice(p.z > 1.7 ? 0 : 1), { cerca: 0.3 }); await R.anda([[0.75, 0.2], [0.35, -0.75]], { cerca: 0.3 }); await R.usa('radio'); await R.corre(1); return R.paso();
---
// pista
R.dicho.length = 0; await R.sintoniza(H.capitulos.find(c => c.id === 'farolillo').dial); await R.hasta(() => H.donde === 'viaje' && H.C?.cosas?.mundo, 150, 1 / 20); await R.corre(1); return R.dicho.length;
---
// vuelo
await R.corre(9); return [R.paso(), H.donde];
---
// bajada
await R.hasta(() => H.donde !== 'viaje' || (H.C?.cosas?.mundo && R.dicho.length >= 3), 60, 1 / 20); await R.corre(4); return H.donde;
---
// llega
// montar un sitio tarda segundos de verdad: se espera con el reloj de la pared, no con el del robot
const t0 = performance.now(); while (!(H.donde === 'sitio' && H.C?.enPaso)) { if (performance.now() - t0 > 120000) throw new Error('no llega'); await new Promise(r => setTimeout(r, 15)); await R.corre(1 / 20, 1 / 20); } await R.corre(2); return R.paso();
---
// vuelta
H.P.termina('farolillo'); H.P.pliegue('farolillo'); H.P.recuerdo('farolillo'); const antes = H.C; H.sal(true); const t0 = performance.now(); while (!(H.C !== antes && H.donde === 'cuarto' && H.C?.cap?.id === 'cuarto' && H.M.sitio?.ficha.id === 'cuarto')) { if (performance.now() - t0 > 90000) throw new Error('no vuelve'); await new Promise(r => setTimeout(r, 15)); await R.corre(1 / 30); } await R.corre(4); return R.paso();
---
// contado
await R.corre(16, 1 / 20); return R.dicho.length;
