// recuerdos-en-la-mano.js · (Destripa.) Los trece recuerdos, uno a uno en la mano, como los ve quien los coge del estante. Con: node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?limpio=1&prueba=1&calidad=alto&cuarto=1&partida=$(node pruebas/partida13.mjs '{}')" "/tmp/r-%.png" 1600 900 pruebas/recuerdos-en-la-mano.js
// entra
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H); await R.hasta(() => H.donde === 'cuarto' && H.C?.cap?.id === 'cuarto' && H.M.sitio?.ficha.id === 'cuarto', 60); await R.corre(4); window.toma = async (id, gx = 0.25, gy = 0.55) => { const M = H.M, o = H.C.cosas.recuerdos[id]; M.capitan.coloca(-0.7, 0, 0.1, Math.PI / 2, 0); await R.corre(0.1); M.coger(o); await R.corre(0.5); M.gira?.(gx, gy); await R.corre(0.3); return [o.titulo, o.enMano]; }; window.deja = async () => { H.M.sueltaMano?.(); H.M.hud; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true })); await R.corre(0.1); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', key: 'e', bubbles: true })); await R.corre(1); return H.M.enMano === null; }; return Object.keys(H.C.cosas.recuerdos);
---
// farolillo
return await toma('farolillo');
---
// (farolillo)
return await deja();
---
// paciencia
return await toma('paciencia');
---
// (paciencia)
return await deja();
---
// marea
return await toma('marea');
---
// (marea)
return await deja();
---
// cometa
return await toma('cometa');
---
// (cometa)
return await deja();
---
// polilla
return await toma('polilla');
---
// (polilla)
return await deja();
---
// lirio
return await toma('lirio');
---
// (lirio)
return await deja();
---
// errante
return await toma('errante');
---
// (errante)
return await deja();
---
// duermevela
return await toma('duermevela');
---
// (duermevela)
return await deja();
---
// nana
return await toma('nana');
---
// (nana)
return await deja();
---
// grulla
return await toma('grulla');
---
// (grulla)
return await deja();
---
// linterna
return await toma('linterna');
---
// (linterna)
return await deja();
---
// vigia
return await toma('vigia');
---
// (vigia)
return await deja();
---
// sextante
return await toma('sextante');
---
// (sextante)
return await deja();
