// cuarto-recuerdos.js · (Destripa el final.) Los trece recuerdos en su estante. Con: node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?limpio=1&prueba=1&calidad=medio&cuarto=1&partida=$(node pruebas/partida13.mjs '{}')" "/tmp/x-%.png" 960 540 pruebas/cuarto-recuerdos.js
// entra
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H); await R.hasta(() => H.donde === 'cuarto' && H.C?.cap?.id === 'cuarto' && H.M.sitio?.ficha.id === 'cuarto', 60); await R.corre(4); const b = H.C.cosas.recuerdos.errante; return [b.grupo.visible, b.grupo.position.toArray(), b.grupo.scale.toArray(), Object.entries(H.C.cosas.recuerdos).map(([k, r]) => [k, r.grupo.visible, +r.grupo.position.y.toFixed(2), +r.grupo.position.z.toFixed(2)].join(' '))];
---
// e1
{ const M = H.M; M.capitan.coloca(-1.05, 0, -0.1, Math.PI / 2, 0); H.M.sitio.S.campo(70, 0); R.mira(-2, 1.3, -0.1); } await R.corre(0.1);
---
// e2
{ const h = H.M.sitio.piezas.estante.hueco('errante'); const M = H.M; M.capitan.coloca(-1.2, 0, h.z, Math.PI / 2, 0); R.mira(h.x, h.y + 0.03, h.z); H.M.sitio.S.campo(24, 0); } await R.corre(0.1);
---
// e3
{ const h = H.M.sitio.piezas.estante.hueco('polilla'); const M = H.M; M.capitan.coloca(-1.2, 0, h.z, Math.PI / 2, 0); R.mira(h.x, h.y + 0.05, h.z); H.M.sitio.S.campo(24, 0); } await R.corre(0.1);
---
// e4
{ const h = H.M.sitio.piezas.estante.hueco('cometa'); const M = H.M; M.capitan.coloca(-1.2, 0, h.z, Math.PI / 2, 0); R.mira(h.x, h.y + 0.05, h.z); H.M.sitio.S.campo(24, 0); } await R.corre(0.1);
---
// e5
{ const h = H.M.sitio.piezas.estante.hueco('linterna'); const M = H.M; M.capitan.coloca(-1.2, 0, h.z, Math.PI / 2, 0); R.mira(h.x, h.y + 0.05, h.z); H.M.sitio.S.campo(24, 0); } await R.corre(0.1);
---
// e6
{ const h = H.M.sitio.piezas.estante.hueco('sextante'); const M = H.M; M.capitan.coloca(-1.2, 0, h.z, Math.PI / 2, 0); R.mira(h.x, h.y + 0.05, h.z); H.M.sitio.S.campo(24, 0); } await R.corre(0.1);
