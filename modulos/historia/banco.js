// banco.js · Para entrar en un sitio y andar por él mientras se hace, sin capítulo ni nave.
//   banco.html?sitio=../ciudades/coro.js     otros: &prueba=1 (deja window.sitio y no arranca el bucle) &calidad=bajo|medio|alto|ultra &sinluz=1 (no usa el fichero del horno) &luz=otro.luz.json
import { crearMotor } from './motor/motor.js';
const q = new URLSearchParams(location.search), url = new URL(q.get('sitio') || './motor/prueba-sitio.js', location.href).href, prueba = q.has('prueba'), clave = 'banco:' + url;
const AC = window.AudioContext || window.webkitAudioContext, motor = crearMotor({ lienzo: document.getElementById('c'), contenedor: document.getElementById('caja'), calidad: q.get('calidad') || 'alto', prueba, audio: { crear: () => new AC() }, salir: () => motor.aviso('Aquí se acabaría la visita.') });
window.motor = motor; motor.on('sitio', d => console.info('[sitio]', JSON.stringify(d)));
try {
  const modulo = await import(url); let luz = null; if (!q.has('sinluz')) try { const r = await fetch(q.has('luz') ? new URL(q.get('luz'), location.href).href : url.replace(/\.js$/, '.luz.json')); if (r.ok) luz = await r.json(); } catch { /* sin fichero de luz */ }
  const c = motor.hud.cortina(modulo.ficha.nombre), estado = q.has('limpio') ? {} : JSON.parse(localStorage.getItem(clave) || '{}');
  if (!prueba) motor.start(); await motor.ir({ modulo, luz, estado, guardar: () => { try { localStorage.setItem(clave, JSON.stringify(estado)); } catch { /* sin sitio */ } }, progreso: (k, t) => c.pon(k, t), mostrar: !prueba }); if (prueba) { motor.velo(0, 0); c.quita(); } else { await c.quita(); motor.hud.lugar(modulo.ficha.nombre); motor.hud.pistas([[['W', 'A', 'S', 'D'], 'andar'], ['E', 'usar'], ['F', 'linterna'], ['Esc', 'pausa']]); } window.listo = true; console.info('[banco] listo', JSON.stringify(motor.medidas()));
} catch (e) { console.error('[banco]', e?.stack || e); window.fallo = String(e?.stack || e); }
