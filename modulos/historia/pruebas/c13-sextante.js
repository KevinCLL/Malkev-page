// c13-sextante.js · El robot juega el capítulo 13 entero. node pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=sextante&limpio=1&prueba=1&calidad=medio" "/tmp/c13-%.png" 960 540 pruebas/c13-sextante.js
//   en la dirección: &corre=1 (siempre corriendo) &dice=0|1|2 (qué se contesta siempre) &voto=0|1 (antes o después) &vuelta=1 (primero Haya, luego Enebro; los visores, del último al primero)
// llegada
const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'), Q = window.Q = new URLSearchParams(location.search), R = window.R = crearRobot(H, { elige: o => +(Q.get('dice') || 0) % o.length }); for (const t = Date.now(); !H.C?.enPaso && Date.now() - t < 90000;) { await R.corre(1 / 30); await new Promise(r => setTimeout(r, 6)); }
window.corre = Q.has('corre'); window.va = async (l, o = {}) => { for (let i = 0, n = 0; i < l.length;) try { await R.anda([l[i]], { corre, cerca: (o.corre ?? corre) ? 0.8 : 0.5, tope: 60, ...o }); i++; } catch (e) { if (++n > 4) throw e; const c = n % 2 ? 'KeyD' : 'KeyA'; R.tecla('keydown', c); await R.corre(0.5 + 0.2 * n); R.tecla('keyup', c); } }; /* los brotes que aprenden a andar se cruzan: se les rodea */ window.dicho = t => () => R.dicho.some(l => l.includes(': ' + t)); window.rumbo = t => () => R.paso().rumbo?.startsWith(t); window.esta = () => ({ paso: H.C.enPaso, rumbo: R.paso().rumbo, t: +R.t.toFixed(0), en: H.M.capitan.pos.toArray().map(v => +v.toFixed(1)), zona: H.M.zona?.id }); window.mira = p => R.mira(p.x, p.y, p.z);
window.apunta = async (v, yaw, alza) => { const w = a => Math.atan2(Math.sin(a), Math.cos(a)); for (let n = 0; n < 1500 && H.C.piezas.visores.usa === v && v.libre && !v.cerrando; n++) { const m = H.M.manda, ex = w(yaw - v.yaw), ey = alza - v.pitch, t = x => Math.max(-0.02, Math.min(0.02, x / 0.3)); if (m) { m.dx -= t(ex); m.dy -= t(ey); } await R.corre(1 / 30); } }; await R.corre(3.5); return esta();
---
// calle
await va([[0, 5], [1.56, 2.2], [1.56, -2.2], [0, -6], [0.6, -20]]); return esta();
---
// mitad
await va([[0, -31], [0, -45]]); return esta();
---
// sala
await va([[-7, -57.6], [-12.5, -58], [-16.5, -58], [-18, -58]]); await R.corre(1.5); mira(H.C.sonda.cara); await R.corre(0.03); return esta();
---
// silla
await R.hasta(rumbo('Siéntate'), 60); await va([[-19.6, -59.6], [-20.4, -61.2], [-21.55, -61], [-21.55, -59.4], [-21.55, -58.7]], { corre: false }); await R.usa('corona-silla', 30); await R.corre(2.5); mira(H.C.sonda.cara); await R.corre(0.03); return esta();
---
// mesa
await R.hasta(dicho('Se puede medir'), 90); return esta();
---
// levanta
await R.hasta(() => H.C.enPaso !== 'mesa', 90); R.tecla('keydown', 'KeyS'); await R.corre(0.3); R.tecla('keyup', 'KeyS'); await R.corre(1); return esta();
---
// salta
await R.corre(3); mira(H.C.sonda.cara); await R.corre(0.03); return esta();
---
// partes
window.enebro = async () => { await va([[-12.4, -58], [-7.6, -60.5], [-7.0, -75.6]]); await R.hasta(rumbo('Aparta'), 60); }; window.haya = async () => { await va([[7, -36], [12.5, -34], [15.6, -34], [19.6, -32.6], [21.6, -29.2], [25.6, -29.4], [27.6, -31.8]]); await R.hasta(rumbo('Recoge'), 60); };
if (H.M.capitan.pos.y > 1) await va([[-21.55, -59.4], [-21.55, -61.4], [-19.8, -61.6], [-18.6, -59.4]], { corre: false, cerca: 0.3 }); await va([[-16.5, -58]]); if (Q.has('vuelta')) { await va([[-12.4, -58], [-6.4, -56]]); await haya(); } else await enebro(); return esta();
---
// montones
window.montones = async () => { for (const i of Q.has('vuelta') ? [2, 0, 1] : [0, 1, 2]) { const p = H.C.cosas.montones[i].en; await va([[p.x + 1.0, p.z + 0.5]], { corre: false }); await R.usa('monton-' + i, 30); await R.corre(1.3); mira({ x: p.x, y: 0.05, z: p.z }); await R.corre(0.03); if (i === (Q.has('vuelta') ? 2 : 0)) break; } }; window.montones2 = async () => { for (const i of Q.has('vuelta') ? [0, 1] : [1, 2]) { const p = H.C.cosas.montones[i].en; await va([[p.x + 1.0, p.z + 0.5]], { corre: false }); await R.usa('monton-' + i, 30); await R.corre(1.3); } await R.hasta(() => dicho('Eso es todo')() || H.C.partida.hecho('sextante', 'despues'), 60); mira(H.C.piezas.vecinos.enebro.cara); await R.corre(0.3); };
window.hojas = async n => { const c = H.C.cosas, T = [['hoja-sombrero', [27.6, -34.9]], ['hoja-barco', [27.4, -34.4]], ['hoja-cama', [27.4, -30.6]]]; for (const i of n) { const [id, q] = T[i]; await va([q], { corre: false }); await R.usa(id, 40); await R.corre(1.1); } }; if (Q.has('vuelta')) await hojas([2]); else await montones(); return esta();
---
// tresmontones
if (Q.has('vuelta')) { await hojas([1, 0]); await R.hasta(() => H.C.partida.hecho('sextante', 'antes'), 60); } else { await montones2(); await R.hasta(() => H.C.partida.hecho('sextante', 'despues'), 60); } return [esta(), R.dicho.slice(-8)];
---
// vivero
if (Q.has('vuelta')) { await va([[25.6, -29.4], [21.6, -29.2], [19.6, -32.6], [15.6, -34], [12.5, -34], [7, -36]]); await enebro(); } else { await va([[-6.8, -72], [-6, -60], [0, -46]]); await haya(); } mira((Q.has('vuelta') ? H.C.piezas.vecinos.enebro : H.C.piezas.vivero.haya).cara); await R.corre(0.03); return esta();
---
// usos
if (Q.has('vuelta')) await montones(); else await hojas([0, 1]); return esta();
---
// cama
if (!Q.has('vuelta')) { await va([[27.4, -30.6]], { corre: false }); mira(H.C.gato.raiz.position); await R.corre(0.03); } return [esta(), H.C.gato.modo];
---
// hoja
if (Q.has('vuelta')) await montones2(); else await hojas([2]); await R.hasta(() => H.C.cosas[Q.has('vuelta') ? 'verde' : 'rosa'].visible, 60); await R.corre(1.6); mira(H.C.cosas[Q.has('vuelta') ? 'verde' : 'rosa'].en); await R.corre(0.03); return esta();
---
// asamblea
await R.hasta(() => H.C.enPaso === 'votar', 60); if (!Q.has('vuelta')) await va([[25.6, -29.4], [21.6, -29.2], [19.6, -32.6], [15.6, -34], [12.5, -34], [7, -36]]); await va([[0, -84], [0, -100], [0, -106.5], [0, -112], [0, -119]]); await R.hasta(rumbo('Suelta'), 60); mira(H.C.sonda.cara); await R.corre(0.03); return esta();
---
// votando
{ const i = +(Q.get('voto') || 0); await va([[i ? 2.8 : -2.8, -128.9]], { corre: false }); await R.usa('corona-voto-' + i, 40); await R.corre(4); R.mira(0, 7, -138); await R.corre(0.03); } return [esta(), H.C.piezas.asamblea.votos];
---
// empate
await R.hasta(dicho('Empate.'), 90); await va([[0, -124.5]], { corre: false }); R.mira(0, 5.4, -139); await R.corre(0.4); return [esta(), H.C.piezas.asamblea.votos];
---
// acta
await R.hasta(dicho('Me sale en blanco'), 60); mira(H.C.sonda.cara); await R.corre(0.03); return esta();
---
// lluvia
await R.hasta(dicho('Se vota. ¿Se decide'), 90); await R.corre(4.2); R.mira(0, 4.6, -139); await R.corre(0.03); return esta();
---
// unanimidad
await R.hasta(dicho('Hay hojas'), 60); R.mira(0, 2.2, -139); await R.corre(0.03); return [esta(), H.C.piezas.asamblea.votos];
---
// pausa
await R.hasta(() => H.C.enPaso === 'paseo', 60); await R.corre(4); R.mira(0, 3, -139); await R.corre(0.03); return [esta(), H.C.piezas.enPausa];
---
// paseo
await R.hasta(rumbo('Acompaña'), 60); await R.corre(2); for (let n = 0; n < 60 && H.C.sonda.raiz.position.z < -108; n++) { const p = H.C.sonda.raiz.position; if (Math.hypot(p.x - H.M.capitan.pos.x, p.z - H.M.capitan.pos.z) > 3.4) await va([[p.x, p.z]], { corre: false, cerca: 2.6 }); else await R.corre(0.5); } mira(H.C.sonda.cara); await R.corre(0.03); return esta();
---
// calleoscura
for (let n = 0; n < 200 && H.C.sonda.raiz.position.z < -90; n++) { const p = H.C.sonda.raiz.position; if (Math.hypot(p.x - H.M.capitan.pos.x, p.z - H.M.capitan.pos.z) > 3.4) await va([[p.x, p.z]], { corre: false, cerca: 2.6 }); else await R.corre(0.5); } mira(H.C.sonda.cara); await R.corre(0.03); return esta();
---
// mirador
for (let n = 0; n < 400 && H.C.enPaso === 'paseo'; n++) { const p = H.C.sonda.raiz.position; if (Math.hypot(p.x - H.M.capitan.pos.x, p.z - H.M.capitan.pos.z) > 3.4) await va([[p.x, p.z]], { corre: false, cerca: 2.6 }); else await R.corre(0.5); } await R.hasta(rumbo('Mide'), 60); mira(H.C.sonda.cara); await R.corre(0.03); return [esta(), R.dicho.filter(t => /Han sido/.test(t))];
---
// visor
window.L = H.C.cosas.luces; window.PIE = { verdanza: [29.3, -84.0], anillo: [27.3, -78.4], luna: [30.0, -81.4] }; window.mide = async (l, foto) => { const v = l.v; await va([[27.2, -82.6], PIE[l.visor]].slice(l.visor === 'verdanza' ? 0 : 1), { corre: false, cerca: 0.35 }); await R.usa('corona-visor-' + l.visor, 30); await R.corre(1.4); if (foto) return; await apunta(v, l.yaw, l.alza); await R.hasta(() => H.C.partida.hecho('sextante', l.id), 30); await R.corre(3); }; window.orden = Q.has('vuelta') ? [2, 1, 0] : [0, 1, 2]; await mide(L[orden[0]], true); return esta();
---
// centrada
{ const l = L[orden[0]]; await apunta(l.v, l.yaw, l.alza); await R.corre(0.4); } return esta();
---
// una
{ const l = L[orden[0]]; await R.hasta(() => H.C.partida.hecho('sextante', l.id), 30); await R.corre(2.5); } R.mira(27.45, 0, -81.05); await R.corre(0.03); return esta();
---
// segundo
{ const l = L[orden[1]]; await mide(l, true); await apunta(l.v, l.yaw, l.alza); await R.corre(0.4); } return esta();
---
// dos
{ const l = L[orden[1]]; await R.hasta(() => H.C.partida.hecho('sextante', l.id), 30); await R.corre(2.5); } R.mira(27.45, 0, -81.05); await R.corre(0.03); return esta();
---
// tercero
{ const l = L[orden[2]]; await mide(l, true); await apunta(l.v, l.yaw, l.alza); await R.corre(0.4); } return esta();
---
// tres
{ const l = L[orden[2]]; await R.hasta(() => H.C.partida.hecho('sextante', l.id), 30); await R.corre(2); } await va([[25.0, -80.2]], { corre: false }); R.mira(27.45, 0.3, -81.05); await R.corre(0.03); return esta();
---
// taburete
await R.hasta(rumbo('Busca un asiento'), 60); await va([[24.3, -79.2]], { corre: false }); await R.usa('taburete', 30); await R.corre(1.2); return esta();
---
// lleva
await va([[25.6, -80.4], [26.9, -80.3]], { corre: false }); await R.corre(0.2); return esta();
---
// sentada
await R.usa('pon-taburete', 30); await R.hasta(rumbo('Mira lo que'), 60); await va([[26.5, -80.9]], { corre: false }); R.mira(28.0, 0.5, -81.4); await R.corre(0.03); return esta();
---
// hueco
await R.usa('leer-hueco', 30); await R.corre(1); R.mira(27.45, 0, -81.05); await R.corre(0.03); return esta();
---
// equis
await R.hasta(rumbo('Marca la equis'), 90); await R.usa('equis', 30); await R.corre(1.8); R.mira(27.45, 0, -81.05); await R.corre(0.03); return esta();
---
// ventana
await R.hasta(rumbo('Mira por el visor'), 60); await va([[27.2, -82.8], [29.3, -84.0]], { corre: false, cerca: 0.35 }); mira(H.C.sonda.cara); await R.corre(0.03); return esta();
---
// fuera
await R.usa('corona-visor-verdanza', 30); await R.corre(1.4); { const v = H.C.piezas.visores.verdanza; const { VENTANA } = await import('/modulos/ciudades/corona/plano.js'), n = Math.hypot(...VENTANA); await apunta(v, Math.atan2(-VENTANA[0], -VENTANA[2]), Math.asin(VENTANA[1] / n)); } await R.corre(2.4); return esta();
---
// borra
await R.hasta(rumbo('Abre la tapa'), 120).catch(async e => { const p = H.C.sonda.raiz.position; if (H.C.enPaso !== 'tapa') throw e; await va([[p.x - 1.5, p.z + 1.3]], { corre: false }); await R.hasta(rumbo('Abre la tapa'), 60); }); R.mira(27.45, 0, -81.05); await R.corre(0.03); return esta();
---
// tapa
await R.usa('tapa', 40); await R.corre(1.2); return esta();
---
// recuerdo
await R.hasta(rumbo('Coge la'), 120); R.mira(27.45, 0.05, -81.05); await R.corre(0.03); return [esta(), H.C.piezas.enPausa];
---
// final
await va([[27.0, -82.6]], { corre: false }); await R.usa('recuerdo-sextante', 30); await R.corre(1); R.pulsa('KeyE'); await R.hasta(rumbo('Vuelve'), 90); await R.corre(2); mira(H.C.sonda.cara); await R.corre(0.03); return [esta(), H.C.partida.d.pliegues, H.C.partida.d.recuerdos, R.dicho];
