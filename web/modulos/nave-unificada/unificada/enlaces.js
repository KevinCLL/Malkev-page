//# allFunctionsCalledOnLoad
// Enlaces profundos y puente con la web (iframe de malkevnia.com/nave).
//   #sala=<id>                      arranca en esa sala (pasillo, maquinas, recreativa, proyeccion, bitacora, camarote, juegos, biblioteca, ordenador, esclusa, puente)
//   #modo=universo[&planeta=<id>]   abre el viaje por el universo (id del universo o canónico)
//   #modo=vuelo                     toma los mandos (vuelo libre)
//   #museo=<id>                     baja al museo de un planeta (verdanza, carmesi, thalassa, gelida, izaro, nix-aurea, lumen)
//   #plano                          abre el plano de la nave
//   #modo=sistema[&semilla=<texto>] cartografía estelar (la abre su extensión); igual para los demás modos de EXTRA
// También vale como ?sala=… en la query, y en forma corta: #puente, #universo-izaro, #museo-verdanza, #sistema-<semilla>, #plano.
// Dentro de la web (iframe del mismo origen) la nave avisa al padre con
// postMessage { fuente: 'malkevnia', evento, detalle } y acepta { fuente: 'malkevnia-web', orden: 'sala', id }.
// Con la nave ya cargada, la web la mueve con Malkevnia.ir(enlace) (ir.js) y la duerme con Malkevnia.dormir(si) (siesta.js).

const SALAS = ['pasillo', 'maquinas', 'recreativa', 'proyeccion', 'bitacora', 'camarote', 'juegos', 'biblioteca', 'ordenador', 'esclusa', 'puente'];
const ALIAS = { cine: 'proyeccion', kallax: 'juegos', libreria: 'biblioteca', libros: 'biblioteca', blog: 'bitacora', 'sala-de-juegos': 'juegos', 'sala-recreativa': 'recreativa', 'sala-de-proyeccion': 'proyeccion', 'sala-de-maquinas': 'maquinas', motor: 'maquinas', consola: 'ordenador', terminal: 'ordenador', capitan: 'camarote', 'camarote-del-capitan': 'camarote', airlock: 'esclusa', compuerta: 'esclusa' };
const NOMBRES = { pasillo: 'Pasillo central', maquinas: 'Sala de máquinas', recreativa: 'Sala recreativa', proyeccion: 'Sala de proyección', bitacora: 'Bitácora', juegos: 'Sala de juegos', biblioteca: 'Biblioteca', ordenador: 'Ordenador de a bordo', camarote: 'Camarote del capitán', esclusa: 'Esclusa', puente: 'Puente de mando' };

// Modos que abren las extensiones: la capa solo pone el rótulo y emite `destino` { modo, id } al embarcar.
const EXTRA = { sistema: 'Cartografía estelar', atlas: 'Atlas de mundos exóticos', paseo: 'Paseo espacial', superficie: 'Superficies a pie', orbitas: 'Planetario', recreativas: 'Recreativas' };

// Forma corta, sin «=» (la única que deja pasar el visor de Artifacts): #puente, #biblioteca, #universo,
// #universo-izaro, #vuelo, #museo-verdanza, #plano.
function corto(hash) {
  let crudo = hash.replace(/^#/, '').trim();
  if (!crudo || /[=&?/]/.test(crudo)) return null;
  try { crudo = decodeURIComponent(crudo); } catch { /* un % suelto */ }
  const n = crudo.toLowerCase();
  if (n === 'plano') return 'plano';
  if (n === 'universo' || n === 'vuelo') return 'modo=' + n;
  if (n.startsWith('universo-')) return 'modo=universo&planeta=' + n.slice(9);
  if (n.startsWith('museo-')) return 'museo=' + n.slice(6);
  const m = /^([a-z]+)(?:-(.+))?$/.exec(n);
  if (m && EXTRA[m[1]]) return 'modo=' + m[1] + (m[2] ? '&id=' + encodeURIComponent(crudo.slice(m[1].length + 1)) : '');   // la semilla distingue mayúsculas
  return 'sala=' + n;
}

export function leerDestino(loc = location) {
  const p = new URLSearchParams(loc.search);
  const h = new URLSearchParams(corto(loc.hash) ?? loc.hash.replace(/^#/, '').replace(/^\?/, ''));
  const get = k => h.get(k) ?? p.get(k);
  let sala = get('sala'); if (sala) sala = ALIAS[sala] || sala;
  const d = {
    sala: SALAS.includes(sala) ? sala : null,
    modo: ['universo', 'vuelo', ...Object.keys(EXTRA)].includes(get('modo')) ? get('modo') : null,
    id: get('id') ?? get('semilla'),
    planeta: get('planeta'),
    museo: get('museo'),
    plano: h.has('plano') || p.has('plano'),
  };
  d.vacio = !d.sala && !d.modo && !d.museo && !d.plano;
  return d;
}

/** Texto de la pantalla de inicio cuando se llega con destino. */
export function rotuloDestino(d, planetas) {
  if (d.sala) return NOMBRES[d.sala];
  if (d.museo) { const p = planetas?.porId?.(d.museo); return p ? `Museo de ${p.nombre} · ${p.hobby}` : 'Un museo de superficie'; }
  if (d.modo === 'universo') return 'Viaje por el universo';
  if (d.modo === 'vuelo') return 'Vuelo libre';
  if (EXTRA[d.modo]) return EXTRA[d.modo];
  if (d.plano) return 'Plano de la nave';
  return null;
}

/** Enlace que abre un modo de la nave base (los de modos.entrar traen el suyo: #<modo>-<id>). */
export function enlaceDe(modo, id) {
  if (modo === 'universo') return '#modo=universo' + (id ? '&planeta=' + encodeURIComponent(id) : '');
  if (modo === 'superficie') return id ? '#museo=' + encodeURIComponent(id) : null;
  return '#modo=' + modo;
}

export function mismoOrigenPadre() {
  try { return window.parent !== window && window.parent.location.origin === location.origin; } catch { return false; }
}

export function crearPuente(bus, { irASala }) {
  if (!mismoOrigenPadre()) return { activo: false };
  const enviar = (evento, detalle) => { try { window.parent.postMessage({ fuente: 'malkevnia', evento, detalle }, location.origin); } catch { /* nada */ } };
  for (const ev of ['room', 'mode', 'loaded', 'start', 'achievement']) bus.on(ev, d => {
    if (ev === 'room') enviar(ev, { id: d?.id, nombre: NOMBRES[d?.id] || d?.id });
    else enviar(ev, d && typeof d === 'object' ? JSON.parse(JSON.stringify(d, (k, v) => (v && typeof v === 'object' && (v.isObject3D || v instanceof Node)) ? undefined : v)) : d);
  });
  addEventListener('message', e => {
    if (e.origin !== location.origin || e.data?.fuente !== 'malkevnia-web') return;
    if (e.data.orden === 'sala') { const id = ALIAS[e.data.id] || e.data.id; if (SALAS.includes(id)) irASala(id); }
  });
  return { activo: true, enviar };
}
