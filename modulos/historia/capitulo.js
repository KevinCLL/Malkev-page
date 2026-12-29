// capitulo.js · Para jugar un capítulo mientras se hace, sin pasar por el cuarto de escucha.
//   capitulo.html?cap=farolillo      otros: &viaje=1 (con la Libélula) &limpio=1 (desde el principio) &hechos=sendero,puerta (retoma tras esos pasos) &prueba=1 (sin bucle: para los robots) &calidad=…  &cuarto=1 (abre el cuarto)
import { crearHistoria } from './historia/historia.js';
const q = new URLSearchParams(location.search), AC = window.AudioContext || window.webkitAudioContext, prueba = q.has('prueba'), cap = q.get('cap');
const H = window.H = crearHistoria({ lienzo: document.getElementById('c'), contenedor: document.getElementById('caja'), calidad: q.get('calidad') || 'alto', prueba, audio: { crear: () => new AC() }, clave: 'banco.historia', salir: () => H.M.hud.aviso('Aquí se saldría de la historia.') });
if (q.has('limpio')) H.P.borra(); if (q.has('partida')) H.P.pon(q.get('partida')); if (cap && q.has('hechos')) { H.P.cap(cap).hechos = Object.fromEntries(q.get('hechos').split(',').filter(Boolean).map(k => [k, 1])); H.P.cap(cap).fin = false; }
H.M.on('sitio', d => console.info('[sitio]', JSON.stringify(d))); if (!prueba) H.start();
window.abre = H.abre({ cap: q.has('cuarto') ? null : cap, viaje: q.has('viaje') }).catch(e => { window.fallo = String(e?.stack || e); console.error('[banco]', window.fallo); }); window.listo = true;
