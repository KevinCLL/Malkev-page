// pagina.js · Las tres ciudades en su propia página, para pasear por ellas sin jugar la historia: la portada con sus tres puertas, la carga y los saltos de un sitio a otro.
//   ?prueba=1 deja el tiempo parado para los robots (window.demo) · ?calidad=bajo|medio|alto|ultra
import { CIUDADES, ORDEN, sitio, foto } from './ciudades.js';
import { FORMAS } from './puertas.js';
import { acompasar } from '../../historia/motor/compas.js';

const $ = id => document.getElementById(id), E = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }, dormir = ms => new Promise(r => setTimeout(r, ms)), q = new URLSearchParams(location.search), prueba = q.has('prueba'), AJ = 'malkevnia.ciudades.ajustes', NIV = ['bajo', 'medio', 'alto', 'ultra'], NOMBRE = { bajo: 'Baja', medio: 'Media', alto: 'Alta', ultra: 'Máxima' };
{ const c = acompasar(window.requestAnimationFrame.bind(window), window.cancelAnimationFrame.bind(window)); window.requestAnimationFrame = c.pedir; window.cancelAnimationFrame = c.cancelar; }   // en una pantalla de 240 Hz o más, unos 120 fotogramas por segundo y siempre al mismo paso
const portada = $('portada'), caja = $('caja'), paso = $('paso'), tactil = matchMedia('(pointer:coarse)').matches, calma = matchMedia('(prefers-reduced-motion: reduce)').matches, puertas = {};
let ajustes = (() => { try { return JSON.parse(localStorage.getItem(AJ)) || {}; } catch { return {}; } })(); const guarda = o => { ajustes = { ...ajustes, ...o }; try { localStorage.setItem(AJ, JSON.stringify(ajustes)); } catch { /* vale para esta visita */ } };

/** Qué calidad le va a este aparato, por el nombre de su tarjeta (lo mismo que en modulos/historia/pagina.js). El motor baja luego la resolución si aun así no llega. */
function mide() {
  const c = document.createElement('canvas'), g = c.getContext('webgl2'); if (!g) return null; const d = g.getExtension('WEBGL_debug_renderer_info'), t = String((d && g.getParameter(d.UNMASKED_RENDERER_WEBGL)) || g.getParameter(g.RENDERER) || ''); g.getExtension('WEBGL_lose_context')?.loseContext();
  if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(t)) return 'bajo'; if (tactil) return /apple gpu|adreno \(tm\) (7[3-9]|8)|mali-g7[1-9]|immortalis|xclipse/i.test(t) ? 'medio' : 'bajo'; if (/rtx|radeon rx [6-9]\d{3}|arc.{0,6}[ab]\d{3}|apple m\d/i.test(t)) return 'ultra'; if (/gtx|radeon (rx|pro)|quadro|apple/i.test(t)) return 'alto'; if (/intel|uhd|iris|vega|radeon.{0,8}graphics|mali|adreno/i.test(t)) return 'medio'; return 'alto';
}
const propia = mide(), calidad = () => NIV.includes(q.get('calidad')) ? q.get('calidad') : NIV.includes(ajustes.calidad) ? ajustes.calidad : propia || 'alto';

// ——— la portada ———
$('mandos').innerHTML = (tactil ? [['Izquierda', 'andar'], ['Derecha', 'mirar'], ['Usar', 'lo que tengas delante']] : [['W A S D', 'andar'], ['Ratón', 'mirar'], ['E', 'usar'], ['M', 'ir a otra parte'], ['Esc', 'pausa']]).map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join('');
for (const c of ORDEN) {
  const d = CIUDADES[c], s = E('section', `puerta ${d.forma}`, `<div class="vano"><img class="on" src="${foto(c, d.portada)}" alt="${d.alt}" draggable="false"><img alt="" draggable="false"></div><svg class="marco" aria-hidden="true"><path/></svg><h2 id="n-${c}">${d.nombre}<span>${d.mundo}</span></h2><p>${d.texto}</p><button class="pri" type="button">Entrar</button><ul class="sitios" aria-label="Ir directo a un sitio">${d.sitios.slice(1).map(([k, n]) => `<li><button type="button" data-k="${k}">${n}</button></li>`).join('')}</ul>`);
  s.style.setProperty('--c', d.color); if (d.alto) s.style.setProperty('--py', d.alto); s.setAttribute('aria-labelledby', `n-${c}`); $('puertas').append(s); const [vano, marco] = s.children, [una, otra] = vano.children, p = puertas[c] = { s, vano, imgs: [una, otra], k: d.portada, turno: 0, pri: s.querySelector('.pri') }; p.pri.setAttribute('aria-label', `Entrar en ${d.nombre}`);
  // el hueco de cada puerta tiene la forma de su ciudad, y se rehace con su tamaño para que no se deforme
  const ajusta = () => { const w = vano.clientWidth, h = vano.clientHeight; if (!w || !h) return; const f = FORMAS[d.forma](w, h); vano.style.clipPath = `path("${f}")`; marco.firstChild.setAttribute('d', f); vano.style.setProperty('--t', `${Math.round(h - s.querySelector('h2').offsetTop)}px`); }; new ResizeObserver(ajusta).observe(s); ajusta(); document.fonts?.ready.then(ajusta);
  // al señalar un sitio, la puerta lo enseña
  const enseña = (k) => { if (p.k === k) return; p.k = k; const yo = ++p.turno, im = p.imgs[1], pon = () => { if (yo !== p.turno) return; p.imgs.reverse(); p.imgs[0].classList.add('on'); p.imgs[1].classList.remove('on'); }; im.src = foto(c, k); (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(pon); };
  let vuelve = 0; const deja = () => { clearTimeout(vuelve); vuelve = setTimeout(() => enseña(d.portada), 260); }, mira = e => { const b = e.target.closest?.('button'); if (!b) return; clearTimeout(vuelve); enseña(b.dataset.k || 'entrada'); trozo(foto(c, b.dataset.k || 'entrada', apaisada() ? 'b' : 'a')); };
  let tarda = 0; if (!tactil) { s.addEventListener('pointerover', mira); s.addEventListener('pointerout', e => { if (e.target.closest?.('button')) deja(); }); s.addEventListener('pointerenter', () => { tarda = setTimeout(() => prepara(c), 220); }); s.addEventListener('pointerleave', () => { clearTimeout(tarda); s.style.removeProperty('--mx'); s.style.removeProperty('--my'); }); if (!calma) s.addEventListener('pointermove', e => { const r = s.getBoundingClientRect(); s.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3)); s.style.setProperty('--my', ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3)); }); }
  s.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) { mira(e); prepara(c); } }); s.addEventListener('focusout', deja); s.addEventListener('touchstart', e => { if (e.target.closest('button')) prepara(c); }, { passive: true });
  s.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) entra(c, b.dataset.k ? sitio(c, b.dataset.k) : b === p.pri && abierta === c ? null : sitio(c, 'entrada')); });
}
const apaisada = () => innerWidth > innerHeight * 0.95, vistas = new Set(), trozo = u => { if (!vistas.has(u)) { vistas.add(u); new Image().src = u; } };
function pinta() { for (const c of ORDEN) puertas[c].pri.textContent = abierta === c ? 'Seguir paseando' : 'Entrar'; }

// ——— el motor y las ciudades, que se van trayendo en cuanto se ve por dónde se va a entrar ———
let motorP = null, M = null, audio = null, sello = 0, abierta = null, dentro = false, turno = 0, gato = null, ultimo = null, pideCambio = false, contado = false, callado = 0; const listas = new Map();
const trae = () => motorP ||= Promise.all([import('../../historia/motor/motor.js'), import('../../historia/personajes/gato.js'), import('../../historia/motor/telar.js')]).then(([a, b, t]) => ({ crearMotor: a.crearMotor, NIVELES: a.NIVELES, ponerGato: b.ponerGato, adelantaTelar: t.adelantaTelar })).catch(e => { motorP = null; throw e; });
function prepara(c) {
  if (!propia || abierta === c) return null; let p = listas.get(c); if (p) return p; const d = CIUDADES[c]; window.adelantaCiudad?.(c);
  p = Promise.all([d.carga(), fetch(d.luz).then(r => r.ok ? r.json() : null).catch(() => null)]).then(([mod, luz]) => ({ mod, luz })); listas.set(c, p); p.catch(() => listas.delete(c));
  trae().then(() => p).then(({ mod }) => mod.adelanta?.({ calidad: calidad() })).catch(() => {}); return p;
}
function crea({ crearMotor }) {
  M?.dispose(); M = null; abierta = null; caja.innerHTML = '<canvas tabindex="0" aria-label="La ciudad, en 3D"></canvas>'; const l = caja.firstChild, AC = window.AudioContext || window.webkitAudioContext, mio = ++sello;
  const m = M = window.motor = crearMotor({ lienzo: l, contenedor: caja, calidad: calidad(), prueba, audio: { crear: () => audio ||= new AC({ latencyHint: 'playback' }) }, salir: sale, alCambiarAjuste: guarda, alPausar: si => { if (!si && pideCambio) setTimeout(rehace); } });
  m.ponAjustes(ajustes); m.textoSalir = () => 'Elegir otra ciudad'; m.alAbandonar = sale; Object.defineProperty(m, 'botonesPausa', { get: () => libre() ? [['Ir a otra parte', () => trasCandado(otros)]] : [] });
  m.ajustes = [['Calidad', () => NOMBRE[calidad()], () => { guarda({ calidad: NIV[(NIV.indexOf(calidad()) + 1) % 4] }); pideCambio = calidad() !== m.calidad; }]];
  m.on('zona', z => { if (Date.now() < callado) { callado = 0; return; } if (dentro && z.nueva && z.nombre) m.hud.lugar(z.nombre, '', 2000); }); m.on('lento', () => { if (!ajustes.avisado && calidad() !== 'bajo') { guarda({ avisado: true }); m.hud.aviso('Si va a tirones, en la pausa puedes bajar la calidad.'); } });
  // el móvil quita el 3D cuando le parece: lo de antes se tira entero y al volver a entrar se monta otro
  l.addEventListener('webglcontextlost', e => { e.preventDefault(); if (mio !== sello) return; const estaba = dentro || !paso.hidden; M = null; abierta = null; sale(); try { m.dispose(); } catch { /* ya no hay nada que soltar */ } pinta(); if (estaba) window.avisaPortada('La tarjeta gráfica se ha reiniciado. Vuelve a entrar cuando quieras.'); });
}
/** Con otra calidad hay que montar la ciudad de nuevo: se vuelve al mismo sitio, mirando a lo mismo. */
function rehace() { if (!dentro || !pideCambio) return; const p = M.capitan.pos, c = abierta; dentro = false; entra(c, { ...ultimo, nombre: '', pose: { x: p.x, y: p.y, z: p.z, yaw: M.capitan.yaw, pitch: M.capitan.pitch } }); }

// ——— entrar, moverse y salir ———
/** El sitio con Sputnik dentro. Lo que se mueve no cambia los vértices, así que la luz guardada sigue casando. */
const conGato = (mod, ponerGato) => ({ ficha: mod.ficha, async construir(S) { const r = await mod.construir(S) || {}; gato = ponerGato(S, { en: { x: 0, y: -40, z: 0 }, sigue: false }); return r; } });
/** El suelo que hay en ese punto, visto desde arriba. */
const suelo = (x, z) => { const r = M.sitio.choques.rayo(x + 0.003, 40, z + 0.002, 0, -1, 0, 80); return r && r.d >= 0 ? 40 - r.d : 0; };
/** Pone al capitán en un sitio y al gato medio paso por detrás de él, si ahí hay suelo. */
function pone({ pose: o }) {
  callado = Date.now() + 2500; // el nombre del sitio al que se llega ya lo dice quien salta: que no lo tape el de la zona
  const cap = M.capitan, y = o.y ?? suelo(o.x, o.z); if (cap.sentado) cap.levanta(); cap.coloca(o.x, y, o.z, o.yaw, o.pitch); cap.enSuelo = true; if (!gato) return;
  const g = { x: o.x + Math.sin(o.yaw + 0.5) * 0.9, y, z: o.z + Math.cos(o.yaw + 0.5) * 0.9 }, s = M.sitio.S.sueloEn(g.x, y + 0.6, g.z, 1.6); if (s?.d !== undefined) g.y = y + 0.6 - s.d; else Object.assign(g, { x: o.x, z: o.z }); gato.en(g).sigue(true);
}
/** La foto del sitio crece desde su puerta hasta llenar la pantalla, y espera ahí a que la ciudad esté. */
function cortina(c, s) {
  const [f, r, m] = paso.children, d = CIUDADES[c], de = dentro ? null : puertas[c].vano.getBoundingClientRect(), k = s.clave || 'entrada'; paso.style.setProperty('--c', d.color); f.style.backgroundImage = `url("${foto(c, k, apaisada() ? 'b' : 'a')}")`;
  r.children[0].textContent = s.nombre || d.nombre; r.children[1].textContent = s.nombre ? `${d.nombre} · ${d.mundo}` : d.mundo; m.children[0].style.setProperty('--k', 0); m.children[1].textContent = ''; paso.classList.remove('fuera'); paso.hidden = false; portada.inert = true;
  if (de && !calma && !prueba) paso.animate([{ clipPath: `inset(${Math.max(0, de.top)}px ${Math.max(0, innerWidth - de.right)}px ${Math.max(0, innerHeight - de.bottom)}px ${Math.max(0, de.left)}px round 90px 90px 0 0)`, opacity: 0 }, { opacity: 1, offset: 0.3 }, { clipPath: 'inset(0px 0px 0px 0px round 0px 0px 0 0)', opacity: 1 }], { duration: 640, easing: 'cubic-bezier(.35,0,.1,1)' });
  return { pon(v, t) { m.children[0].style.setProperty('--k', v); if (t) m.children[1].textContent = t; }, async quita() { paso.classList.add('fuera'); await dormir(1050); if (paso.classList.contains('fuera')) paso.hidden = true; } };
}
/** Espera a que la ciudad se haya pintado de verdad: en un equipo lento, la primera imagen tarda, y la foto y el nombre del sitio se irían antes de que hubiera algo detrás. */
const pintados = (n = 2) => prueba ? null : new Promise(ok => { const f = () => { if (n-- > 0) requestAnimationFrame(f); else ok(); }; f(); });
/** `s` sin poner: seguir donde se estaba. */
async function entra(c, s) {
  if (!propia) return; const yo = ++turno, d = CIUDADES[c], sigue = !s, T = sigue ? null : cortina(c, s); window.avisaPortada('');
  try {
    const partes = await trae(); if (yo !== turno) return; if (!M || pideCambio) { pideCambio = false; crea(partes); } const m = M; m.sonido.despierta(); caja.classList.add('on'); if (!tactil && !prueba) m.pideRaton();
    if (sigue || (abierta === c && m.sitio)) { if (!sigue) pone(s); if (!prueba) m.start(); await dormir(prueba ? 0 : 120); }
    else {
      abierta = null; pinta(); const { mod, luz } = await (prepara(c) || listas.get(c)); if (yo !== turno) return; if (!prueba) m.start(); gato = null;
      const r = await m.ir({ modulo: conGato(mod, partes.ponerGato), luz, estado: {}, entrada: { ...s.pose, y: s.pose.y ?? 0 }, mostrar: false, progreso: (k, t) => { if (yo === turno) T.pon(k, t); } }); if (!r) return; listas.delete(c); if (yo !== turno) { m.stop(); return; }
      abierta = c; m.subtitulo = d.mundo; d.alLlegar?.(r); pone(s); await dormir(prueba ? 0 : 260); if (yo !== turno) return;
    }
    await pintados(); if (yo !== turno) return;
    dentro = true; m.velo(0, 0); if (!sigue) ultimo = s; portada.classList.add('fuera'); setTimeout(() => { if (dentro) portada.hidden = true; }, 500); caja.firstChild.focus({ preventScroll: true }); T?.quita(); m.hud.lugar(s?.nombre || d.nombre, s?.nombre ? `${d.nombre} · ${d.mundo}` : d.mundo, 3800);
    if (!contado) { contado = true; m.hud.pistas(tactil ? [['Izquierda', 'andar'], ['Derecha', 'mirar'], ['Pausa', 'ir a otra parte']] : [[['W', 'A', 'S', 'D'], 'andar'], ['E', 'usar'], ['M', 'ir a otra parte'], ['Esc', 'pausa']]); }
  } catch (e) { if (yo !== turno) return; console.error('[ciudades]', e?.stack || e); sale(); window.avisaPortada(M ? 'No se ha podido abrir. Prueba otra vez.' : 'No se ha podido encender el 3D. Mira que el navegador tenga activada la aceleración por hardware.'); }
}
/** Un salto dentro de la misma ciudad. */
async function ve(s) { const m = M, yo = turno; await m.velo(1, 0.35); if (yo !== turno || m !== M) return; pone(s); ultimo = s; await dormir(prueba ? 0 : 180); await pintados(); if (yo !== turno || m !== M) return; m.velo(0, 0.7); m.hud.lugar(s.nombre, '', 3000); }
function sale() {
  turno++; const c = abierta; dentro = false; M?.stop(); audio?.suspend?.().catch(() => {}); if (document.pointerLockElement) document.exitPointerLock(); paso.classList.add('fuera'); setTimeout(() => { if (paso.classList.contains('fuera')) paso.hidden = true; }, 950);
  portada.hidden = false; portada.inert = false; void portada.offsetWidth; portada.classList.remove('fuera'); setTimeout(() => { if (!dentro && paso.hidden) caja.classList.remove('on'); }, 1000); pinta(); if (c) puertas[c].pri.focus({ preventScroll: true });
}
paso.querySelector('button').addEventListener('click', sale);

// ——— ir a otra parte de la misma ciudad ———
/** Sentado se puede; con algo en la mano, por un visor o en mitad de una conversación, no. */
const libre = () => !!M && dentro && !!abierta && !M.manda && !M.desvia && !M.hud.fichaE && !M.hud.conversando;
/** Al cerrar la pausa el motor vuelve a pedir el ratón, y se lo dan un instante después: el panel espera a eso, que si no se queda abierto y sin cursor. */
const trasCandado = fn => { if (tactil) return fn(); let ya = false; const va = () => { if (ya) return; ya = true; document.removeEventListener('pointerlockchange', luego); fn(); }, luego = () => setTimeout(va, 0); document.addEventListener('pointerlockchange', luego); setTimeout(va, 350); };
function otros() {
  if (!libre() || M.hud.abiertos.size) return; const c = abierta, d = CIUDADES[c], p = E('div', 'otros', `<h2>Ir a otra parte</h2><ul>${d.sitios.map(([k, n]) => `<li><button type="button" data-k="${k}"><img src="${foto(c, k, 'c')}" width="400" height="225" alt=""><span>${n}</span></button></li>`).join('')}</ul>`), vigila = () => { if (document.pointerLockElement) setTimeout(() => M?.hud.alPanel?.(true), 0); };
  document.addEventListener('pointerlockchange', vigila); const a = M.hud._abre(p, () => document.removeEventListener('pointerlockchange', vigila)); p.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; a.cerrar(); ve(sitio(c, b.dataset.k)); }); p.querySelector('button').focus({ preventScroll: true });
}
addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && dentro && !M.enPausa) { if (M.hud.abiertos.size) { if (document.querySelector('.otros')) M.hud.cierraPanel(); } else otros(); } });

window.portadaLista = true; if (!propia) { for (const b of document.querySelectorAll('.puerta button')) b.disabled = true; window.avisaPortada('Este navegador no da permiso para dibujar en 3D. Prueba con otro, o activa la aceleración por hardware en sus ajustes.'); }
// el motor y los grabados de los materiales, adelantados mientras se mira la portada
else if (!prueba) (window.requestIdleCallback || setTimeout)(() => trae().then(({ adelantaTelar, NIVELES }) => adelantaTelar(NIVELES[calidad()].detalle)).catch(() => {}));
if (prueba) window.demo = { entra: (c, k) => entra(c, k ? sitio(c, k) : null), ve: k => ve(sitio(abierta, k)), sale, otros, libre, get M() { return M; }, get abierta() { return abierta; }, get dentro() { return dentro; }, get gato() { return gato; } };
