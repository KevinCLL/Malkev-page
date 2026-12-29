// cuarto-vuelta.js · (Destripa el final.) La vuelta a bordo después del final. Con: node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?limpio=1&prueba=1&calidad=medio&cuarto=1&partida=$(node pruebas/partida13.mjs '{"casa":2}')" "/tmp/x-%.png" 960 540 pruebas/cuarto-vuelta.js
// entra
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H, { elige: () => window.dice || 0 }); const listo = () => H.C?.cap?.id === 'cuarto' && H.M.sitio?.ficha.id === 'cuarto' && !!H.C.cosas?.ultima; if (!location.search.includes('solo')) { await R.hasta(listo, 60); const antes = H.C; H.cuarto({ de: 'casa' }); await R.hasta(() => listo() && H.C !== antes, 60); } else await R.hasta(listo, 60); await R.corre(1.6); const U = H.C.cosas.ultima; return [R.paso(), U.casita.visible, U.tarjeta.visible, R.dicho];
---
// vuela
await R.hasta(() => H.C.cosas.ultima.casita.visible, 20); await R.corre(1.0); return R.dicho;
---
// posa
await R.hasta(() => H.C.cosas.ultima.tarjeta.visible, 20); await R.corre(1.0); return R.dicho;
---
// pregunta
await R.hasta(() => R.dicho.some(x => /Estaban/.test(x)), 30); return R.dicho;
---
// hablan
await R.hasta(() => R.dicho.some(x => /tibias/.test(x)), 60); return R.dicho;
---
// titulo
await R.hasta(() => R.dicho.some(x => /Mil ciclos/.test(x)), 60); return R.dicho;
---
// silla
await R.hasta(() => R.dicho.some(x => /una silla/.test(x)), 60); return R.dicho;
---
// fin
await R.hasta(() => H.P.cap('cuarto').estado.contado, 40); await R.corre(3.4); await new Promise(r => setTimeout(r, 1500)); return [H.P.cap('cuarto').estado, R.paso().rumbo];
---
// mesa
await R.corre(3); { const M = H.M; M.capitan.coloca(-0.1, 0, 1.4, 0, 0); R.mira(-0.05, 0.86, 0.5); H.M.sitio.S.campo(38, 0); } await new Promise(r => setTimeout(r, 9000)); await R.corre(0.3); return R.paso();
---
// carta
{ const M = H.M, p = H.M.sitio.puntos.carta; M.capitan.coloca(0, 0, 0.2, 0, 0); R.mira(p.x, p.y, p.z); H.M.sitio.S.campo(45, 0); } await R.corre(0.4); return R.paso();
---
// mirar
H.M.sitio.S.campo(null, 0); await R.anda([[0, 1.4]], { cerca: 0.25 }).catch(e => 0); R.dicho.length = 0; R.calla = true; await R.usa('casita', 20); await R.corre(0.8); await new Promise(r => setTimeout(r, 500)); return R.paso();
---
// vamos
H.M.hud.cierraPanel(); await R.corre(0.6); await new Promise(r => setTimeout(r, 300)); return H.M.hud.habla?.texto;
---
// hoyno
R.calla = false; window.dice = 1; await R.corre(1.5); return R.dicho;
---
// campana
R.dicho.length = 0; await R.usa('campana', 20).catch(async e => { const p = H.M.sitio.piezas.campana.punto; await R.anda([[p.x * 0.5, 0.2]], { cerca: 0.4 }).catch(e => 0); return R.usa('campana', 20); }); await R.corre(5); return R.dicho;
---
// contestan
await R.corre(16); return R.dicho;
