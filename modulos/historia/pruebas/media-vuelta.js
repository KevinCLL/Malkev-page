// arranca
// Guion para foto.cjs: en tres momentos del viaje se abre la pausa y se da media vuelta; hay que acabar en el cuarto, y que el viaje se pueda volver a hacer entero.
//   node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?limpio=1&prueba=1&calidad=medio&partida=…&cap=farolillo&viaje=1" /tmp/mv-%.png 960 540 pruebas/media-vuelta.js
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(H, { elige: () => 0 });
window.vuela = () => R.hasta(() => H.donde === 'viaje' && H.C && H.M.sitio?.ficha.id === 'viaje', 60);
window.vuelve = async s => { await R.corre(s); if (H.donde !== 'viaje') return `FALLO a los ${s} s ya no hay viaje`; H.M.pausa(); await R.corre(0.1); const v = [...H.M.hud.abiertos].at(-1)?.v, t = v?.textContent || '', b = [...(v?.querySelectorAll('button') || [])].find(x => /media vuelta/i.test(x.textContent)); if (!b) return 'FALLO no hay botón: ' + t.slice(0, 200); const C = H.C; b.click(); await R.hasta(() => H.donde === 'cuarto' && H.C && H.C !== C && H.M.sitio?.ficha.id === 'cuarto', 40); await R.corre(3); return [/La Libélula · [^S]*?(?=Mandos|Con los)/.exec(t)?.[0].slice(0, 80), H.donde, H.M.sitio?.ficha.id, 'pausa ' + H.M.enPausa, 'atado ' + H.M.atado, 'campo ' + Math.round(H.M.camara.fov), R.dicho.slice(-2)]; };
await vuela(); await R.corre(1); return R.dicho;
---
// hangar
return await vuelve(2);
---
// otravez
H.capitulo('farolillo'); await vuela(); await R.corre(1); return H.M.sitio.ficha.id;
---
// espacio
return await vuelve(13);
---
// yotra
H.capitulo('farolillo'); await vuela(); await R.corre(1); return H.M.sitio.ficha.id;
---
// bajada
return await vuelve(21);
---
// entero
H.capitulo('farolillo'); await vuela(); await R.hasta(() => H.donde === 'sitio' && H.C?.enPaso, 80); await R.corre(2); return [H.donde, H.M.sitio.ficha.id, H.C.enPaso, R.paso().rumbo, 'atado ' + H.M.atado];
