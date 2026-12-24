/*
  demo.js · Simulador de la demo de logros (solo lo usa index.html).

  Cada botón manda por window el mismo evento `malkevnia:<nombre>` que mandaría la nave, con el mismo detalle. Los cuatro
  que en la nave deduce montaje.js (sistema, exotico, tarea y regreso) y los del reloj van directos a logros.track().
*/
import { createLogros, ICONOS } from './logros.js';
import { contenido, MUNDOS, ORDENES, HUEVOS } from './logros-malkevnia.js';
import { svgNave } from './pintura.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icono = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONOS[n] || ICONOS.estrella}"/></svg>`;
const calma = matchMedia('(prefers-reduced-motion: reduce)');
const CLAVE = 'malkevnia.logros.demo.v1';

/* ───────────── lo que puede pasar a bordo ───────────── */
const SALAS = { puente: 'Puente de mando', bitacora: 'Bitácora', juegos: 'Sala de juegos', recreativa: 'Sala recreativa', proyeccion: 'Sala de proyección', biblioteca: 'Biblioteca', ordenador: 'Ordenador de a bordo', maquinas: 'Sala de máquinas', camarote: 'Camarote', esclusa: 'Esclusa', pasillo: 'Pasillo' };
const POSTS = [['donde-lo-habiamos-dejado', 2010, 'Empecemos con mal pie...'], ['carta-a-monesvol', 2011, 'Carta a Monesvol'], ['nyanentrada', 2012, 'Nyanentrada'], ['creando-un-juego-de-rol-i', 2013, 'Creando un juego de rol: Las bases (I)'],
  ['nostalgia', 2015, 'El trascender del momento'], ['proyecto-arca-01-el-despertar', 2016, 'Proyecto Arca · I. El Despertar'], ['soy-una-pestana-en-tu-monitor', 2011, 'Soy una pestaña en tu monitor'], ['zombinoia', 2012, 'Zombinoia'], ['siete-suenos-i', 2013, 'Siete sueños I'],
  ['manual-de-instrucciones', 2015, 'Manual de instrucciones'], ['proyecto-arca-02-la-academia', 2016, 'Proyecto Arca · II. La Academia'], ['proyecto-arca-13-tu-no-eres-solo-tu', 2017, 'Proyecto Arca · XIII. Tú no eres solo tú'], ['proyecto-arca-29-la-cancion-de-las-estrellas', 2018, 'Proyecto Arca · XXIX. La canción de las estrellas'],
  ['bienvenida', 2026, 'Bienvenidos a Malkevnia'], ['el-poder-de-las-palabras', 2011, 'El poder de las palabras'], ['alta-fidelidad-high-fidelity', 2012, 'Alta fidelidad (High Fidelity)'], ['siete-suenos-ii', 2013, 'Siete sueños II'], ['proyecto-arca-03-lo-que-somos', 2016, 'Proyecto Arca · III. Lo que somos'],
  ['proyecto-arca-17-el-mundo-perfecto', 2017, 'Proyecto Arca · XVII. El mundo perfecto'], ['proyecto-arca-36-el-reflejo', 2018, 'Proyecto Arca · XXXVI. El reflejo'], ['superpoderes-subestimados', 2011, 'Superpoderes subestimados'], ['castaway-on-the-moon', 2013, 'Castaway on The Moon'], ['el-momento-perfecto', 2013, 'El momento perfecto'],
  ['proyecto-arca-trasfondo', 2026, 'Proyecto Arca — El mundo de Izaro'], ['proyecto-arca', 2026, 'Proyecto Arca — la novela']];
const HITOS = [['verdanza', 'kallax', 'La Gran Kallax'], ['carmesi', 'cartucho', 'El cartucho monolito'], ['thalassa', 'claqueta', 'La claqueta'], ['gelida', 'torre', 'La torre de tomos'], ['izaro', 'd20', 'El d20 del destino'], ['nix-aurea', 'vinilo', 'El vinilo gigante'], ['lumen', 'faro', 'El faro de la bitácora'],
  ['verdanza', 'meeples', 'El corro de meeples'], ['carmesi', 'portal', 'Portal de warp'], ['thalassa', 'butacas', 'Patio de butacas'], ['gelida', 'atril', 'El atril de cristal'], ['izaro', 'academia', 'Las ruinas de la Academia']];
const PROA = [['MKV-7731', 'Tarsis-7', 'jupiter_caliente'], ['MKV-2048', 'Ombra', 'oceanico'], ['MKV-0913', 'Vela Menor', 'desertico'], ['MKV-5160', 'Caledra', 'tundra'], ['MKV-8842', 'Nuvia', 'gaseoso'], ['MKV-3307', 'Orsa', 'volcanico'], ['MKV-6019', 'Lirio', 'vergel'], ['MKV-1412', 'Dhelos', 'helado'], ['MKV-9075', 'Pálida', 'rocoso'], ['MKV-4456', 'Senda', 'archipielago']];
const SISTEMAS = [['orivel', 'Orivel', 'Enana naranja de clase K'], ['tresluces', 'Tresluces', 'Sistema triple'], ['vigia-9', 'Vigía 9', 'Púlsar'], ['cuna', 'Cuna', 'Disco protoplanetario'], ['ultima', 'Última', 'Enana blanca']];
const ATLAS = [['coralino--a1', 'Salina Rosa', 'Mundo coralino'], ['cristal--c4', 'Aristas', 'Geoda gigante'], ['hongos--b2', 'Sombrerera', 'Bosque de sombreros'], ['espejo--e7', 'Azogue', 'Espejo negro'], ['toro--t3', 'Rosquilla', 'Planeta con agujero']];
const PIE = [['MKV-6019', 'Lirio', 'vergel'], ['MKV-1412', 'Dhelos', 'helado'], ['MKV-0913', 'Vela Menor', 'desertico'], ['MKV-9075', 'Pálida', 'rocoso'], ['MKV-4456', 'Senda', 'archipielago']];
const FENOMENOS = { cometa: 'Cometa', tormenta: 'Tormenta iónica', asteroides: 'Asteroides', nebulosa: 'Nebulosa', pulsar: 'Púlsar', erupcion: 'Erupción solar', chatarra: 'Chatarra espacial' };
const EQUIPO = { pulcro: 'Pulcro', tuerca: 'Tuerca', vega: 'Vega', ada: 'Ada' };
const SUENOS = { thalassa: 'El mar de Thalassa', dados: 'La mesa de rol', cryptid: 'El mapa de hexágonos', babel: 'La biblioteca infinita', abismo: 'El Abismo', estrellas: 'Las estrellas' };
const MAQUINAS = { kallax: 'Orden en la Kallax', pulsar: 'Púlsar', carrera: 'Anillo de Opalia', atraque: 'Maniobra de Atraque', flipper: 'Horizonte de Sucesos', cinturon: 'Cinturón de Izaro' };
const JUEGOS = ['Azul', 'Onitama', 'Tak', 'YINSH', 'Quoridor', 'Spirit Island', 'Twilight Struggle', 'War Chest', 'Squadro', 'Virus!'];
const LIBROS = [['Going Postal', 'libro'], ['Monster', 'manga'], ['La biblioteca de Babel', 'libro'], ['20th Century Boys', 'manga'], ['Night Watch', 'libro'], ['Ciudad Permutación', 'libro']];
const PELIS = ['Primer', 'Blade Runner', 'La llegada', 'Interstellar'];
const PELUCHES = ['rosa', 'cian', 'violeta', 'verde', 'ámbar', 'azul', 'crema'];
const slug = (s) => s.normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase();

/** Las acciones del simulador sobre una función emitir(nombre, detalle). Cada una recorre su lista y vuelve a empezar. */
function crearSimulador(emitir, { rapido = false } = {}) {
  const pares = (o) => Object.entries(o), luego = (f, ms) => (rapido ? f() : setTimeout(f, ms));
  let sala = null, mundo = null, dia = 0;
  const A = (id, texto, lista, sig, run) => ({ id, texto, lista, n: lista.length, i: 0, get sig() { return sig(lista[this.i % this.n], this.i); }, run() { const x = lista[this.i % this.n], i = this.i++; run(x, i); } });
  const entrar = (id) => { const prev = sala; sala = id; emitir('room', { id, prev }); };
  const orden = (n) => emitir('command', { name: n, args: [] });
  const grupos = [
    { id: 'cubierta', nombre: 'Por la nave', icono: 'puerta', acciones: [
      A('sala', 'Cambiar de sala', ['biblioteca', 'maquinas', 'bitacora', 'juegos', 'recreativa', 'proyeccion', 'ordenador', 'camarote', 'esclusa', 'pasillo', 'puente'], (x) => SALAS[x], entrar),
      A('plano', 'Saltar desde el plano', ['camarote', 'juegos', 'puente'], (x) => SALAS[x], (x) => { emitir('teleport', { id: x, via: 'mapa' }); luego(() => entrar(x), 260); }),
      A('tiempo', 'Pasar diez minutos', [1, 2, 3], (x, i) => `Llevas ${i * 10} min`, () => emitir('tiempo', { segundos: 600 })),
      A('dia', 'Volver otro día', [1, 2, 3], (x, i) => `Guardia n.º ${i + 2}`, () => { const d = new Date(Date.now() + ++dia * 864e5); emitir('sesion', { dia: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }); }),
    ] },
    { id: 'bitacora', nombre: 'Bitácora y ordenador', icono: 'libro', acciones: [
      A('leer', 'Leer una anotación', POSTS, (x) => `${x[1]} · ${x[2]}`, ([id, year, title], i) => emitir('post', { id, n: i + 1, year, title, first: i === 0 })),
      A('orden', 'Escribir una orden', ORDENES, (x) => `«${x}»`, orden),
      A('huevo', 'Probar otra palabra', ['gato', ...HUEVOS.filter((x) => x !== 'gato')], (x) => `«${x}»`, orden),
    ] },
    { id: 'travesia', nombre: 'Travesía', icono: 'planeta', acciones: [
      A('mundo', 'Saltar a un mundo', MUNDOS, (x) => x.parada || x.nombre, (x) => { if (!mundo) emitir('mode', { mode: 'universo', id: x.universo, prev: 'nave' }); else emitir('jump', { from: mundo, to: x.universo }); mundo = x.universo; luego(() => emitir('planet', { id: x.universo, name: x.parada || x.nombre, type: { thalassa: 'oceanico', verdanza: 'vergel', carmesi: 'volcanico', gelida: 'helado', 'nix-aurea': 'Cristalino', izaro: 'archipielago', lumen: 'Agujero negro' }[x.id], system: 'malkevnia' }), 320); }),
      A('bajar', 'Bajar en la lanzadera', [...MUNDOS.slice(1), MUNDOS[0]], (x) => x.nombre, (x) => emitir('land', { id: x.id, name: x.nombre, type: 'museo', system: 'aficiones' })),
      A('hito', 'Consultar un hito', HITOS, (x) => x[2], ([planet, id, name]) => emitir('landmark', { planet, id, name })),
      A('escanear', 'Escanear la proa', PROA, (x) => `Semilla ${x[0]}`, ([seed, name, type]) => emitir('scan', { seed, name, type })),
      A('sistema', 'Visitar un sistema', SISTEMAS, (x) => x[1], ([seed, name, type]) => emitir('sistema', { seed, name, type })),
      A('planetario', 'Usar el planetario', [['mode', 'Echar un vistazo'], ['orbita', 'Viajar a Nasridrim'], ['eclipse', 'Seguir un eclipse']], (x) => x[1], ([n]) => emitir(n, n === 'mode' ? { mode: 'orbitas', prev: 'nave' } : { id: 'A-g', name: 'Nasridrim' })),
      A('atlas', 'Abrir el atlas', ATLAS, (x) => x[2], ([seed, name, type]) => emitir('exotico', { seed, name, type, system: 'atlas' })),
      A('pie', 'Bajar a pie', PIE, (x) => x[1], ([seed, name, type]) => emitir('land', { seed, name, type, system: 'a pie' })),
      A('vuelo', 'Tomar los mandos', [1], () => 'Vuelo libre', () => emitir('mode', { mode: 'vuelo', prev: 'nave' })),
      A('fenomeno', 'Cruzar un fenómeno', pares(FENOMENOS), (x) => x[1], ([type, name]) => { emitir('phenomenon', { type, name, phase: 'enter', intensity: .7 }); luego(() => emitir('phenomenon', { type, name, phase: 'exit' }), 420); }),
    ] },
    { id: 'equipo', nombre: 'Equipo y camarote', icono: 'gato', acciones: [
      A('gato', 'Buscar a Sputnik', [['maquinas', 'encontrar'], ['biblioteca', 'acariciar']], (x) => (x[1] === 'acariciar' ? 'Se deja acariciar' : 'Hay pelo en máquinas'), ([room, accion]) => emitir('cat', { room, accion })),
      A('equipo', 'Saludar al equipo', pares(EQUIPO), (x) => x[1], ([id, name]) => emitir('crew', { id, name })),
      A('dormir', 'Echar una cabezada', pares(SUENOS), (x) => x[1], ([dream]) => { emitir('sleep', { phase: 'start' }); luego(() => emitir('sleep', { phase: 'dream', dream }), 260); luego(() => emitir('sleep', { phase: 'wake', dream }), 700); }),
    ] },
    { id: 'maquinas', nombre: 'Máquinas y casco', icono: 'tuerca', acciones: [
      A('averia', 'Reparar una avería', [['sobrecalentamiento', 'Sobrecalentamiento'], ['fuga', 'Fuga de refrigerante'], ['contencion', 'Contención inestable']], (x) => x[1], ([tipo], i) => emitir('reactor', { evento: 'reparada', tipo, segundos: 14 + i * 3, motivo: 'jugador' })),
      A('turno', 'Terminar un turno', [.71, .92], (x) => `${Math.round(x * 100)} % estable`, (estable) => emitir('reactor', { evento: 'turno', fase: 'fin', resultado: { puntos: Math.round(estable * 1400), estable, razon: 'fin', record: estable > .85 } })),
      A('casco', 'Salir a reparar', ['salir', 'antena', 'placa', 'faro', 'volver'], (x) => ({ salir: 'Enganchar el cable', antena: 'La antena', placa: 'Una placa suelta', faro: 'El faro de popa', volver: 'Volver a la esclusa' }[x]),
        (x) => (x === 'salir' ? emitir('mode', { mode: 'paseo', prev: 'nave' }) : x === 'volver' ? emitir('regreso', { completadas: 3, total: 3, tiempo: 412 }) : emitir('tarea', { id: x, name: x }))),
      A('scram', 'Apagar y encender', [1], () => 'Parada de emergencia', () => { emitir('reactor', { evento: 'scram', motivo: 'jugador' }); luego(() => emitir('reactor', { evento: 'reactivado' }), 500); }),
    ] },
    { id: 'aficiones', nombre: 'Aficiones', icono: 'mando', acciones: [
      A('juego', 'Sacar un juego', JUEGOS, (x) => x, (title) => emitir('item', { kind: 'juego', id: slug(title), title })),
      A('libro', 'Coger un libro', LIBROS, (x) => x[0], ([title, kind]) => emitir('item', { kind, id: slug(title), title })),
      A('cine', 'Poner una película', PELIS, (x) => x, (title) => emitir('screening', { id: slug(title), title })),
      A('maquina', 'Jugar en el salón', pares(MAQUINAS), (x) => x[1], ([game, name], i) => emitir('arcade', { game, name, score: 3200 + ((i * 1733) % 9000), record: false })),
      A('record', 'Batir un récord', pares(MAQUINAS).reverse(), (x) => x[1], ([game, name], i) => { emitir('arcade', { game, name, score: 48200 + i * 910, record: true }); emitir('recreativas:record', { id: game, nombre: name, puntos: 48200 + i * 910, puesto: 0 }); }),
      A('peluche', 'Sacar un peluche', PELUCHES, (x, i) => `Pulpo ${x} · ${(i % 7) + 1} de 7`, (color, i) => emitir('recreativas:premio', { color, total: Math.min(7, i + 1) })),
    ] },
  ];
  const por = Object.fromEntries(grupos.flatMap((g) => g.acciones.map((a) => [a.id, a])));
  return { grupos, por, entrar };
}

/* ───────────── la demo ───────────── */
const almacen = (() => { try { const k = '__lg'; localStorage.setItem(k, k); localStorage.removeItem(k); return localStorage; } catch { return null; } })();
let conSonido = (() => { try { return almacen?.getItem(CLAVE + '.sonido') !== 'no'; } catch { return true; } })();
const angosta = () => matchMedia('(max-width: 899px)').matches;
const logros = createLogros({
  ...contenido(), storageKey: CLAVE, storage: almacen, dedupeMs: 0, aplicarHud: true, descarga: false, sonido: () => conSonido, calma: () => calma.matches,
  eventosExtra: { 'recreativas:premio': 'premio', 'recreativas:record': 'marca' }, avisos: { max: angosta() ? 1 : 2 },
});
const tablero = logros.board(document.body, { tecla: 'KeyL' });
logros.tracker($('rastreo'), { onClick: () => tablero.open('misiones', logros.currentMission()?.id) });

// los del contrato van por window, como en la nave; el resto, directo al motor
const DIRECTOS = new Set(['tiempo', 'sesion', 'sistema', 'exotico', 'tarea', 'regreso', 'orbita', 'eclipse']);
function emitir(n, d) {
  apuntar(n, d);
  if (DIRECTOS.has(n)) logros.track(n, d);
  else dispatchEvent(new CustomEvent(n.includes(':') ? n : 'malkevnia:' + n, { detail: d }));
}

/* registro de eventos */
const lineas = [];
function apuntar(n, d, clase = '') { lineas.push({ n, d, clase }); if (lineas.length > 40) lineas.shift(); pintarRegistro(); }
let pendiente = 0;
function pintarRegistro() {
  cancelAnimationFrame(pendiente);
  pendiente = requestAnimationFrame(() => {
    const el = $('registro'); if (!el) return;
    el.innerHTML = lineas.slice(-7).map(({ n, d, clase }) => (clase ? `<li class="${clase}">${icono(clase === 'mision' ? 'insignia' : 'trofeo')}<span>${esc(n)}</span></li>`
      : `<li><b>${esc(n)}</b> <span>${esc(Object.entries(d || {}).filter(([, v]) => v != null && v !== false && typeof v !== 'object').map(([k, v]) => `${k}: ${typeof v === 'number' ? Math.round(v * 100) / 100 : v}`).join(', '))}</span></li>`)).join('');
  });
}
logros.onUnlock((l) => apuntar(`Logro: ${l.nombre}`, null, 'logro'));
logros.onMission((m) => { if (m.completada) apuntar(`Misión completada: ${m.nombre}`, null, 'mision'); });

/* consola */
let sim = crearSimulador(emitir);
function pintarConsola() {
  $('grupos').innerHTML = sim.grupos.map((g) => `<section aria-labelledby="g-${g.id}"><h3 id="g-${g.id}">${icono(g.icono)}${esc(g.nombre)}</h3><div class="acciones">${g.acciones.map((a) => `<button type="button" class="accion" id="a-${a.id}" data-a="${a.id}"><b>${esc(a.texto)}</b><span></span></button>`).join('')}</div></section>`).join('');
  sim.grupos.forEach((g) => g.acciones.forEach(refrescarAccion));
}
function refrescarAccion(a) { const b = $('a-' + a.id); if (b) b.lastElementChild.textContent = a.sig; }
function hacer(id) { const a = sim.por[id]; if (!a) return; a.run(); refrescarAccion(a); const b = $('a-' + id); if (b) { b.classList.remove('va'); void b.offsetWidth; b.classList.add('va'); } }
$('grupos').addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) hacer(b.dataset.a); });

/* rango y desbloqueables */
const ficha = $('ficha');
function pintarFicha() {
  const s = logros.summary();
  ficha.querySelector('.rango').textContent = s.rango.nombre;
  ficha.querySelector('.cuenta').textContent = `${s.logros} de ${s.totalLogros} logros · ${s.misiones} de ${s.totalMisiones} misiones`;
  ficha.querySelector('.destellos').textContent = s.siguiente ? `${s.puntos} ✦ · faltan ${s.siguiente.min - s.puntos} para «${s.siguiente.nombre}»` : `${s.puntos} ✦ · no hay rango más alto`;
  ficha.querySelector('.barra i').style.transform = `scaleX(${s.siguiente ? Math.max(.02, s.progresoRango) : 1})`;
  pintarMuestras();
}
let firmaMuestras = '';
function pintarMuestras() {
  const cs = logros.hangar.list('casco'), hs = logros.hangar.list('hud'), f = [...cs, ...hs].map((u) => u.id + +u.desbloqueado + +u.equipado).join(); if (f === firmaMuestras) return; firmaMuestras = f;
  const foco = document.activeElement?.dataset?.u;
  const boton = (u, dentro) => `<button type="button" data-u="${u.id}" class="muestra${u.equipado ? ' puesta' : ''}${u.desbloqueado ? '' : ' cerrada'}" aria-pressed="${u.equipado}" aria-label="${esc(u.nombre)}${u.desbloqueado ? '' : ', sin conseguir'}" title="${esc(u.nombre)}">${dentro}</button>`;
  $('cascos').innerHTML = cs.map((u, i) => boton(u, svgNave(u.paleta, 'm' + i))).join('');
  $('temas').innerHTML = hs.map((u) => boton(u, `<i style="--a:${u.css?.['--accent'] || '#b59bff'};--b:${u.css?.['--glow'] || '#7fd6ff'};--c:${u.css?.['--hull'] || '#151026'}"></i>`)).join('');
  if (foco) document.querySelector(`[data-u="${foco}"]`)?.focus({ preventScroll: true });
}
$('muestras').addEventListener('click', (e) => { const id = e.target.closest('[data-u]')?.dataset.u; if (id && !logros.hangar.equip(id)) tablero.open('hangar', id); });
logros.onChange(pintarFicha);
logros.onEquip(({ slot }) => { if (slot === 'hud') escena?.tema(); else if (!escena) pintarPlanB(); });

/* piloto automático: una travesía de dos minutos que va enseñando de todo y estrena lo que consigue */
const RUTA = ['plano', 'leer', 'gato', 'mundo', 'equipo', 'mundo', 'bajar', 'escanear', 'gato', 'orden', 'mundo', 'hito', 'maquina', 'record', 'sala', 'sala', 'leer', 'leer', 'mundo', 'fenomeno', 'averia', 'bajar', 'mundo', 'casco', 'casco', 'casco', 'casco', 'casco', 'huevo', 'mundo', 'juego', 'libro', 'cine', 'mundo', 'turno', 'turno', 'dormir', 'bajar', 'escanear', 'sistema', 'planetario', 'planetario', 'planetario', 'atlas', 'pie', 'peluche', 'leer', 'leer', 'maquina', 'maquina', 'sala', 'sala', 'sala', 'sala', 'sala', 'sala', 'sala', 'sala', 'bajar', 'bajar', 'bajar', 'bajar', 'huevo', 'averia', 'averia', 'fenomeno', 'scram', 'vuelo'];
const piloto = { on: false, i: 0, reloj: 0 };
function moverPiloto() {
  clearTimeout(piloto.reloj); if (!piloto.on) return;
  if (tablero.isOpen || document.hidden) { piloto.reloj = setTimeout(moverPiloto, 700); return; }   // si abres el tablero, espera
  if (piloto.i >= RUTA.length) { ponerPiloto(false); piloto.i = 0; return; }
  hacer(RUTA[piloto.i++]); $('avance').style.transform = `scaleX(${piloto.i / RUTA.length})`;
  piloto.reloj = setTimeout(moverPiloto, 1900);
}
function ponerPiloto(on) {
  piloto.on = on; clearTimeout(piloto.reloj);
  $('piloto').setAttribute('aria-pressed', String(on)); $('piloto').firstElementChild.textContent = on ? 'Soltar el piloto' : piloto.i ? 'Seguir la travesía' : 'Poner el piloto';
  document.documentElement.classList.toggle('en-piloto', on);
  if (on) moverPiloto(); else ver('nave');
}
let tEstreno = 0;
const estrenar = (rs) => { const u = rs?.find((x) => logros.hangar.isUnlocked(x.id)); if (!piloto.on || !u) return; clearTimeout(tEstreno); tEstreno = setTimeout(() => { if (piloto.on) { ver('nave'); logros.hangar.equip(u.id); } }, 1200); };
let nLogro = 0;
logros.onUnlock((l) => { estrenar(l.recompensas); if (piloto.on && !l.recompensas?.length && ++nLogro % 4 === 0) { ver('vitrina'); setTimeout(() => piloto.on && ver('nave'), 5200); } });
logros.onMission((m) => { if (m.completada) estrenar(m.recompensas); });
$('piloto').addEventListener('click', () => ponerPiloto(!piloto.on));

/* completarlo todo: se juega entera en un motor aparte, repartida en varios meses, y se importa */
$('todo').addEventListener('click', () => {
  ponerPiloto(false);
  let reloj = Date.now() - 96 * 864e5;
  const otro = createLogros({ ...contenido(), storage: null, escuchar: false, emitir: false, avisos: false, sonido: false, reloj: false, dedupeMs: 0, ahora: () => reloj });
  const s = crearSimulador((n, d) => { reloj += 37e4 + (reloj % 97) * 1e4; otro.track({ 'recreativas:premio': 'premio', 'recreativas:record': 'marca' }[n] || n, d); }, { rapido: true });
  otro.track('start', {}); s.entrar('puente');
  const todas = s.grupos.flatMap((g) => g.acciones);
  for (let v = 0; v < 26; v++) for (const a of todas) if (v < a.n || (a.id === 'mundo' && v < 21)) { a.run(); reloj += 21e5; }
  { const d = new Date(reloj); d.setHours(3, 12, 0, 0); reloj = d.getTime(); otro.track('room', { id: 'puente', prev: 'pasillo' }); }   // las tantas
  otro.diario.note('thalassa', 'Aquí el mar suena a siesta. Volver con más tiempo.');
  const antes = logros.summary().logros; logros.importJSON(otro.exportJSON()); otro.dispose();
  const r = logros.summary(), n = r.logros - antes; logros.hangar.equip('casco:leyenda');
  if (n) logros.toast({ tipo: 'varios', icono: 'trofeo', eyebrow: 'Partida completada', titulo: `${r.logros} logros y ${r.misiones} misiones`, texto: 'Todas las pinturas y los temas están en el hangar. Ahora, sin lista.', abrir: () => tablero.open('hangar') });
  ver('nave');
});

/* empezar de cero, en dos toques */
let tBorrar = 0;
$('cero').addEventListener('click', (e) => {
  const b = e.currentTarget; clearTimeout(tBorrar);
  if (b.dataset.seguro !== '1') { b.dataset.seguro = '1'; b.textContent = 'Borrarlo todo'; tBorrar = setTimeout(() => { delete b.dataset.seguro; b.textContent = 'Empezar de cero'; }, 4000); return; }
  delete b.dataset.seguro; b.textContent = 'Empezar de cero'; ponerPiloto(false); piloto.i = 0; $('avance').style.transform = 'scaleX(0)'; $('piloto').firstElementChild.textContent = 'Poner el piloto';
  logros.reset(); lineas.length = 0; sim = crearSimulador(emitir); pintarConsola(); embarcar();
});

/* mandos */
function ver(p) { if (!escena) return; const q = escena.ver(p); const b = $('vista'); b.setAttribute('aria-pressed', String(q === 'vitrina')); b.textContent = q === 'vitrina' ? 'Ver la nave' : 'Ver la vitrina'; document.documentElement.classList.toggle('en-vitrina', q === 'vitrina'); }
$('abrir').addEventListener('click', () => tablero.open('misiones'));
addEventListener('keydown', (e) => { if (e.code === 'KeyL' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !tablero.isOpen) tablero.open(); });   // cerrar con L ya lo hace el tablero
$('hangar').addEventListener('click', () => tablero.open('hangar'));
$('diario').addEventListener('click', () => tablero.open('diario'));
$('vista').addEventListener('click', () => ver(escena?.pose === 'vitrina' ? 'nave' : 'vitrina'));
const pintarSonido = () => { $('sonido').textContent = `Sonido: ${conSonido ? 'sí' : 'no'}`; $('sonido').setAttribute('aria-pressed', String(conSonido)); };
$('sonido').addEventListener('click', () => { conSonido = !conSonido; try { almacen?.setItem(CLAVE + '.sonido', conSonido ? 'si' : 'no'); } catch { /* sin almacenamiento */ } pintarSonido(); });

function embarcar() { emitir('start', {}); setTimeout(() => sim.entrar('puente'), 1500); }

/* sin WebGL: la nave en alzado, con la misma pintura */
function pintarPlanB() { const d = $('plan-b'); d.hidden = false; d.innerHTML = svgNave(logros.hangar.equipped('casco')?.paleta, 'pb'); }

pintarConsola(); pintarFicha(); pintarSonido(); pintarRegistro();
if (!logros.stats().segundos && !logros.summary().puntos) embarcar();

let escena = null;
try {
  const { crearEscena } = await import('./demo-escena.js');
  escena = await crearEscena($('escena'), logros, { margen: () => (angosta() ? 0 : $('consola').offsetWidth), calma: calma.matches, lento: () => tablero.isOpen });
  calma.addEventListener?.('change', () => escena.calma(calma.matches));
  document.documentElement.classList.add('con-escena');
} catch (e) { console.warn('demo: sin escena 3D', e); $('escena').hidden = true; $('vista').hidden = true; pintarPlanB(); }
window.demoLogros = { logros, tablero, hacer, get escena() { return escena; }, piloto: ponerPiloto };
document.documentElement.dataset.listo = '1';
