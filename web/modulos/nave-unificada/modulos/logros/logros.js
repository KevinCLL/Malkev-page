/*
  logros.js · Logros y misiones de exploración de La Malkevnia · v1.1.0

  Módulo ES sin dependencias externas (ni Three.js): solo pintura.js, que dibuja los cascos. La parte de datos funciona también en Node.
  - Motor: logros, misiones por pasos, catálogos, recompensas, puntos y rangos.
  - Diario de navegación: cada planeta visitado, con fechas, semilla y la nota del capitán.
  - Hangar: pinturas del casco y temas del HUD que se desbloquean con logros y misiones.
  - Interfaz: avisos holográficos, tablero holográfico, rastreador de misión y panel para textura 3D.
  - Persistencia en localStorage (con respaldo en memoria), exportar/importar JSON y sincronía entre pestañas.
  - Escucha los eventos `malkevnia:<nombre>` de window (CONTRATO.md de la nave unificada, sección 4)
    y emite `achievement`, `mission` y `equip`.

  API: createLogros(opciones) → { define, track, onUnlock, onProgress, onMission, onEquip, onChange,
        board, tracker, panel, toast, save, load, exportJSON, importJSON, reset, … }  (ver README.md)
*/

import { svgNave } from './pintura.js';

export const VERSION = '1.1.0';
export const PREFIJO = 'malkevnia:';

/** Eventos del contrato que se escuchan en window por defecto. Los propios (achievement, mission, equip) solo se emiten. */
export const EVENTOS_ESCUCHADOS = ['start', 'room', 'mode', 'pause', 'use', 'teleport', 'command', 'course', 'post', 'item',
  'screening', 'scan', 'land', 'landmark', 'museum', 'planet', 'jump', 'phenomenon', 'arcade', 'cat', 'crew', 'sleep', 'reactor', 'audio'];
/** Eventos que genera el propio motor (no viajan por window): sesion {dia}, tiempo {segundos}, achievement {id}, mission {id}.
 *  No están en el contrato y los pone el montaje: `sistema` y `exotico` { seed, name, type } (cartografía estelar y atlas
 *  de mundos), `tarea` { id, name } y `regreso` { completadas, total, tiempo } (paseo espacial). */
export const EVENTOS_INTERNOS = ['sesion', 'tiempo', 'achievement', 'mission'];

const MAXK = 400, MAXIDS = 600, MAXDIARIO = 400, MAXHIST = 24;
// campo que identifica cada evento en las estadísticas (los demás usan id, seed, game o name)
const CLAVE_EV = { mode: 'mode', phenomenon: 'type', sleep: 'dream', reactor: 'evento', arcade: 'game', command: 'name', use: 'label', landmark: (d) => `${d.planet ?? ''}/${d.id ?? ''}` };
const idEvento = (n, d) => { const k = CLAVE_EV[n]; return k ? (typeof k === 'function' ? k(d) : d[k]) : d.id ?? d.seed ?? d.game ?? d.name; };
const DURACION = { logro: 5200, mision: 6200, paso: 4600, diario: 4200, varios: 6000 };   // mínimos, en ms
const duracionAviso = (a) => a.ms || Math.max(DURACION[a.tipo] || 3200, Math.min(12000, 3200 + Math.max(0, [a.titulo, a.texto, a.extra].join(' ').length - 48) * (1000 / 15)));
const PESTANAS = ['misiones', 'logros', 'diario', 'hangar', 'registro'];
// tono del orbe del diario según el tipo de planeta (subcadenas, en orden)
const TONO_TIPO = [['agujero', 270], ['abismo', 270], ['jupiter', 22], ['neptuno', 225], ['helad', 195], ['hielo', 190], ['ice', 190], ['tundra', 200],
  ['archipiel', 188], ['ocean', 205], ['vergel', 128], ['bosque', 128], ['forest', 128], ['pantan', 96], ['volcan', 14], ['lava', 14],
  ['desert', 34], ['gas', 285], ['roc', 258], ['rock', 258], ['cristal', 300]];

/** Iconos de trazo (rejilla 24 × 24). Valen para SVG y para Path2D en canvas. */
export const ICONOS = {
  nave: 'M2.5 12c3-4 10-5.5 15.5-2.8L21.5 12 18 14.8C12.5 17.5 5.5 16 2.5 12z M13.5 9.6c1.8-.1 3.2.6 4 1.9 M7 9.2 5.5 6 M7 14.8 5.5 18',
  puerta: 'M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21 M3.5 21h17 M14.5 12.5h.01',
  plano: 'M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z M9 4v13.5 M15 6.5V20',
  consola: 'M3 5h18v13H3z M7 10l3 2.5L7 15 M12.5 15H17 M9 21h6',
  libro: 'M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z M5 19.5A1.5 1.5 0 0 0 6.5 21H19 M9 7h6',
  pluma: 'M20 4c-7 .5-12 5.5-13.5 12.5L5 20l3.5-1.5C15.5 17 19.5 12 20 4z M8.5 15.5 13 11 M6.5 20 4 21.5',
  planeta: 'M17 12a5 5 0 1 1-10 0a5 5 0 0 1 10 0z M3.2 15.6c.9 1.6 6.3.6 11-1.8s8-5.4 7.1-7',
  aterrizaje: 'M12 3v9 M8.5 8.5 12 12l3.5-3.5 M4 16.5h16 M7 20h10',
  salto: 'M3 7h9 M2 12h13 M3 17h9 M15.5 7.5 20 12l-4.5 4.5',
  semilla: 'M12 21c-5-2.5-7.5-7.5-6-14 6.5.5 9.5 6 6 14z M12 21v-9 M12 21c2-4 5-6 8-6.5-.5 3.5-3.5 6-8 6.5z',
  agujero: 'M14 12a2 2 0 1 1-4 0a2 2 0 0 1 4 0z M12 4.5c4.5 0 7.5 3.5 7 7.5 M19.5 12c0 4.5-3.5 7.5-7.5 7 M12 19.5c-4.5 0-7.5-3.5-7-7.5 M4.5 12c0-4.5 3.5-7.5 7.5-7',
  gato: 'M5 20V9.5L7.5 4l3.5 4h2l3.5-4L19 9.5V20z M9.5 13h.01 M14.5 13h.01 M10.5 16.2 12 17.2l1.5-1 M2.5 14.5 6 15 M2.5 17.5 6 16.8 M21.5 14.5 18 15 M21.5 17.5 18 16.8',
  corazon: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z',
  mando: 'M7 8h10a4 4 0 0 1 4 4v2.5a2.5 2.5 0 0 1-4.6 1.4L15 14H9l-1.4 1.9A2.5 2.5 0 0 1 3 14.5V12a4 4 0 0 1 4-4z M7.5 10.5v3 M6 12h3 M15.5 11h.01 M17.5 13h.01',
  trofeo: 'M8 4h8v4.5a4 4 0 0 1-8 0z M8 5.5H5.5A2.5 2.5 0 0 0 8 9.5 M16 5.5h2.5A2.5 2.5 0 0 1 16 9.5 M12 12.5V16 M9 20h6 M10 16h4v4h-4z',
  estrella: 'M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z',
  reloj: 'M21 12a9 9 0 1 1-18 0a9 9 0 0 1 18 0z M12 7v5l3.2 2',
  luna: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  orbita: 'M14.2 12a2.2 2.2 0 1 1-4.4 0a2.2 2.2 0 0 1 4.4 0z M15.76 19.06A8 8 0 1 1 19.06 15.76 M19.5 17.7a1.8 1.8 0 1 1-3.6 0a1.8 1.8 0 0 1 3.6 0z',
  eclipse: 'M17 12a5 5 0 1 1-10 0a5 5 0 0 1 10 0z M10.4 7.3a5.6 5.6 0 0 1 0 9.4 M12 2.6v1.9 M12 19.5v1.9 M2.6 12h1.9 M19.5 12h1.9 M5.4 5.4l1.3 1.3 M17.3 17.3l1.3 1.3 M18.6 5.4l-1.3 1.3 M6.7 17.3l-1.3 1.3',
  caja: 'M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z M3.5 7.5 12 12l8.5-4.5 M12 12v9',
  pelicula: 'M4 4.5h16v15H4z M8 4.5v15 M16 4.5v15 M4 8.5h4 M4 15.5h4 M16 8.5h4 M16 15.5h4',
  radar: 'M20 12a8 8 0 1 1-8-8 M16 12a4 4 0 1 1-4-4 M12 12l6.2-6.2 M12 12h.01',
  brujula: 'M21 12a9 9 0 1 1-18 0a9 9 0 0 1 18 0z M15.5 8.5l-2 5-5 2 2-5z',
  insignia: 'M12 2.5l7 3.5v5.5c0 4.5-3 7.8-7 10-4-2.2-7-5.5-7-10V6z M9 12l2 2 4-4',
  llave: 'M11 12a4 4 0 1 1-8 0a4 4 0 0 1 8 0z M11 12h10 M18 12v3 M15 12v2',
  ojo: 'M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z M14.5 12a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0z',
  chispa: 'M12 3v4 M12 17v4 M3 12h4 M17 12h4 M6.3 6.3l2.5 2.5 M15.2 15.2l2.5 2.5 M6.3 17.7l2.5-2.5 M15.2 8.8l2.5-2.5',
  museo: 'M3 9 12 4l9 5 M5 9.5V18 M9.7 9.5V18 M14.3 9.5V18 M19 9.5V18 M3 20.5h18',
  bandera: 'M5 21V3.5 M5 4h12l-2.5 4L17 12H5',
  gente: 'M12 7.5a3 3 0 1 1-6 0a3 3 0 0 1 6 0z M3 20a6 6 0 0 1 12 0 M15.5 4.8a3 3 0 0 1 0 5.4 M17.5 14.6A6 6 0 0 1 21 20',
  cohete: 'M12 2.5c3 2 4.8 5.6 4.8 9.6L15 16H9l-1.8-3.9c0-4 1.8-7.6 4.8-9.6z M12 9.5h.01 M9 16l-2.8 2.6v-4.2 M15 16l2.8 2.6v-4.2 M10.5 19 12 21.5l1.5-2.5',
  reactor: 'M12 3v3 M12 18v3 M4.2 7.5l2.6 1.5 M17.2 15l2.6 1.5 M4.2 16.5l2.6-1.5 M17.2 9l2.6-1.5 M15.5 12a3.5 3.5 0 1 1-7 0a3.5 3.5 0 0 1 7 0z',
  calendario: 'M4 6h16v14H4z M4 10h16 M8 3.5v4 M16 3.5v4 M8 14h.01 M12 14h.01 M16 14h.01',
  paleta: 'M12 3a9 9 0 0 0 0 18c1.3 0 2-.8 2-1.8 0-1.4-1.2-1.7-1.2-3 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.4 17 3 12 3z M7.5 11.5h.01 M10 7.5h.01 M14.5 7.5h.01',
  hud: 'M4 7V4h3 M17 4h3v3 M20 17v3h-3 M7 20H4v-3 M8 12h8 M12 8v8',
  rayo: 'M13.5 2.5 5 13.5h6l-1.5 8 9-11.5h-6z',
  cometa: 'M21 3 11 13 M15.5 3 9.5 9 M21 8.5l-6 6 M10.2 18.8a3.4 3.4 0 1 1-4.8-4.8a3.4 3.4 0 0 1 4.8 4.8z',
  tuerca: 'M12 2.8 20 7.4v9.2L12 21.2 4 16.6V7.4z M15 12a3 3 0 1 1-6 0a3 3 0 0 1 6 0z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
};

/* ───────────────────────────── utilidades ───────────────────────────── */
const esObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, d = 0) => (v !== null && v !== '' && v !== undefined && Number.isFinite(+v) ? +v : d);
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const obtener = (o, ruta) => String(ruta).split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hoyISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const seguro = (f, ...a) => { try { return f(...a); } catch (e) { console.warn('[logros]', e); return undefined; } };
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const fmt = (s, v) => (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (v[k] ?? m)) : String(s));
const svg = (n, cls = 'lg-svg') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${ICONOS[n] || ICONOS.estrella}"/></svg>`;
const hexA = (c, a) => {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(c || '').trim());
  if (!m) return c;
  let h = m[1]; if (h.length === 3) h = [...h].map((x) => x + x).join('');
  return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
};
let instancias = 0;

/** Cadenas de la interfaz (se pueden cambiar con opciones.textos o con opciones.t para i18n). */
export const TEXTOS = {
  'aviso.logro': 'Logro conseguido', 'aviso.mision': 'Misión completada', 'aviso.paso': 'Misión · {mision}',
  'aviso.siguiente': 'Ahora: {paso}', 'aviso.diario': 'Diario de navegación', 'aviso.diario.titulo': '{nombre}, anotado en el diario',
  'aviso.varios': 'Logros conseguidos', 'aviso.cerrar': 'Cerrar aviso',
  'aviso.recompensa.casco': 'Pintura nueva en el hangar: {lista}', 'aviso.recompensa.hud': 'Tema nuevo para el HUD: {lista}',
  'tablero.eyebrow': 'Tablero de a bordo · La Malkevnia', 'tablero.titulo': 'Logros y misiones', 'tablero.cerrar': 'Cerrar el tablero',
  'tablero.pie': 'para cerrar', 'tablero.abrir': 'Abrir el tablero de logros', 'tablero.guardado': 'Se guarda solo en este navegador',
  'hud.muestra.sitio': 'Cubierta 1 · Proa', 'hud.muestra.sala': 'Puente de mando', 'hud.muestra.tecla': 'E · Usar',
  'tab.misiones': 'Misiones', 'tab.logros': 'Logros', 'tab.diario': 'Diario', 'tab.hangar': 'Hangar', 'tab.registro': 'Registro',
  'rango': 'Rango', 'rango.siguiente': 'Faltan {n} ✦ para «{rango}»', 'rango.max': 'No hay rango más alto. El café lo pone la casa.',
  'puntos': '✦ {n} destellos', 'resumen': '{a} de {b} logros', 'resumen.misiones': '{a} de {b} misiones',
  'cat.todas': 'Todos', 'cat.pendientes': 'Solo pendientes', 'cat.nada': 'Aquí ya no queda nada pendiente.',
  'logro.oculto': 'Señal sin descifrar', 'logro.conseguido': 'Conseguido el {fecha}', 'logro.extra': 'Extra', 'logro.cerca': 'Casi los tienes',
  'mision.encurso': 'En curso', 'mision.completada': 'Completada', 'mision.nueva': 'Sin empezar', 'mision.fijar': 'Seguir esta misión',
  'mision.fijada': 'En seguimiento', 'mision.todas': 'Misiones completadas. Ahora, sin prisa y sin lista.', 'mision.vacio': 'No hay misiones a bordo.',
  'mision.pasos': '{a} de {b} pasos', 'mision.hecho': 'Hecho:',
  'rastreo.eyebrow': 'Misión en curso', 'rastreo.libre': 'Rumbo libre',
  'diario.vacio': 'Aún no hay ningún mundo anotado. Traza rumbo en la mesa holográfica del puente, escanea el planeta de proa o baja en la lanzadera.',
  'diario.nada': 'Nada por aquí todavía.', 'diario.primera': 'Primera vez', 'diario.ultima': 'Última vez',
  'diario.actividad': 'Qué has hecho', 'diario.semilla': 'Semilla', 'diario.copiar': 'Copiar', 'diario.copiado': 'Copiada',
  'diario.nota': 'Nota del capitán', 'diario.nota.ph': 'Escribe algo sobre este sitio…', 'diario.rumbo': 'Poner rumbo',
  'diario.todos': 'Todos', 'diario.nombre': 'Con nombre propio', 'diario.procedurales': 'Por semilla', 'diario.sistemas': 'Estrellas',
  'diario.procedural': 'Mundo sin nombre', 'diario.ruta': 'Tu ruta, por orden de llegada', 'diario.cuaderno': 'Cuaderno de bitácora', 'diario.fe': 'FE {fe}',
  'a.orbita': 'En órbita', 'a.aterrizaje': 'Aterrizaje', 'a.escaneo': 'Escaneo', 'a.museo': 'Museo', 'a.hito': 'Hito', 'a.sistema': 'Sistema visitado', 'a.atlas': 'Visto en el atlas',
  // plurales: «.1» para uno y «.n» para el resto (los calcula Tn)
  'n.mundos.1': '1 mundo', 'n.mundos.n': '{n} mundos', 'n.estrellas.1': '1 sistema estelar', 'n.estrellas.n': '{n} sistemas estelares',
  'n.orbitas.1': '1 vez en órbita', 'n.orbitas.n': '{n} veces en órbita', 'n.visitas.1': '1 visita', 'n.visitas.n': '{n} visitas',
  'n.aterrizajes.1': '1 aterrizaje', 'n.aterrizajes.n': '{n} aterrizajes', 'n.escaneos.1': '1 escaneo', 'n.escaneos.n': '{n} escaneos',
  'n.museos.1': '1 visita al museo', 'n.museos.n': '{n} visitas al museo', 'n.hitos.1': '1 hito', 'n.hitos.n': '{n} hitos',
  'n.semillas.1': '1 semilla guardada', 'n.semillas.n': '{n} semillas guardadas', 'n.nuevos.1': '1 logro nuevo', 'n.nuevos.n': '{n} logros nuevos',
  'hangar.casco': 'Pintura del casco', 'hangar.hud': 'Tema del HUD', 'hangar.equipar.casco': 'Pintar así la nave', 'hangar.equipar.hud': 'Usar este tema', 'hangar.equipado': 'En uso',
  'hangar.bloqueado': 'Se consigue con «{logro}»', 'hangar.bloqueado.secreto': 'Se consigue con un logro secreto', 'hangar.nuevo': 'Nuevo',
  'hangar.ayuda': 'Lo que elijas se guarda con tu progreso: la pintura se ve en la maqueta del puente y en vuelo; el tema, en todas las pantallas.',
  'registro.titulo': 'Copia de seguridad', 'registro.ayuda': 'Tu progreso se guarda solo en este navegador. Copia el texto para tener una copia de seguridad o para seguir en otro dispositivo.',
  'registro.exportar': 'Copiar el progreso', 'registro.descargar': 'Descargar .json', 'registro.importar': 'Importar', 'registro.archivo': 'Abrir un archivo',
  'registro.pegar': 'Pega aquí un progreso copiado', 'registro.ok': 'Progreso importado: {n}.', 'registro.error': 'Ese texto no es un progreso de La Malkevnia.',
  'registro.vacio': 'Pega primero el progreso o abre su archivo.',
  'registro.borrar': 'Borrar el progreso', 'registro.borrar2': '¿Borrarlo todo? Confirmar', 'registro.borrado': 'Progreso borrado. La nave vuelve a estar por estrenar.',
  'registro.copiado': 'Progreso copiado.', 'registro.nocopia': 'No se ha podido copiar. El texto está seleccionado: cópialo a mano.',
  'registro.stats': 'Registro de a bordo',
  'stat.tiempo': 'Tiempo a bordo', 'stat.dias': 'Días a bordo', 'stat.salas': 'Compartimentos', 'stat.entradas': 'Anotaciones leídas',
  'stat.ordenes': 'Órdenes a MALK-OS', 'stat.planetas': 'Mundos en el diario', 'stat.aterrizajes': 'Aterrizajes', 'stat.saltos': 'Saltos',
  'stat.objetos': 'Cosas cogidas', 'stat.partidas': 'Partidas jugadas', 'stat.record': 'Mejor puntuación', 'stat.desde': 'A bordo desde',
  'panel.eyebrow': 'Vitrina de logros · La Malkevnia', 'panel.ultimos': 'Últimos logros', 'panel.vacio': 'La vitrina está vacía. A bordo eso dura poco.',
  'panel.mision': 'Misión en curso',
};

/* ───────────────────────────── estilos ───────────────────────────── */
// Mismos tokens y mismas piezas que la hoja unificada de la nave (titulares Orbitron 700, antetítulos mono .22em,
// botones en cápsula, tarjetas de 14 px). Todo sale de las variables CSS del HUD: un tema nuevo tiñe también esto.
const CSS = `
.lg-avisos,.lg-tablero,.lg-rastreo,.lg-pausa{--lg-accent:var(--accent,#b59bff);--lg-glow:var(--glow,#7fd6ff);--lg-text:var(--text,#e9e2ff);--lg-muted:var(--muted,#a99cd6);--lg-line:var(--line,rgba(170,140,255,.28));--lg-panel:var(--panel-denso,rgba(18,12,36,.9));--lg-void:var(--void,#07050f);--lg-hull:var(--hull,#151026);--lg-suave:var(--accent-suave,rgba(181,155,255,.14));--lg-claro:var(--accent-claro,#c7b4ff);--lg-display:var(--f-display,"Orbitron","Exo 2",system-ui,sans-serif);--lg-body:var(--f-body,"Exo 2",system-ui,sans-serif);--lg-mono:var(--f-mono,"JetBrains Mono",ui-monospace,monospace);--lg-toque:34px}
@media (pointer:coarse){.lg-avisos,.lg-tablero,.lg-rastreo,.lg-pausa{--lg-toque:44px}}
.lg-svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;flex:none}
.lg-sr{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.lg-eb{font:600 10px/1.4 var(--lg-mono);letter-spacing:.2em;text-transform:uppercase;color:var(--lg-muted)}
.lg-kbd{align-self:start;font:600 11px/1 var(--lg-mono);color:var(--lg-text);border:1px solid var(--lg-line);border-bottom-width:2px;border-radius:6px;padding:4px 7px;background:rgba(255,255,255,.04)}
.lg-ico{--c:var(--lg-c,var(--lg-accent));width:44px;height:44px;border-radius:12px;display:grid;place-items:center;flex:none;color:var(--c);background:radial-gradient(circle at 50% 30%,rgba(255,255,255,.10),rgba(255,255,255,.02) 70%);border:1px solid var(--lg-line);box-shadow:inset 0 0 14px rgba(0,0,0,.35)}
@supports (color:color-mix(in srgb,red 50%,blue)){.lg-ico{background:radial-gradient(circle at 50% 30%,color-mix(in srgb,var(--c) 30%,transparent),transparent 72%),rgba(255,255,255,.02);border-color:color-mix(in srgb,var(--c) 45%,transparent)}}

.lg-avisos{position:fixed;z-index:70;top:calc(14px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);display:grid;gap:10px;width:min(410px,calc(100vw - 32px));pointer-events:none}
.lg-aviso{--c:var(--lg-c,var(--lg-accent));pointer-events:auto;position:relative;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px 10px 14px 12px;border-radius:14px;background:var(--lg-hull);border:1px solid var(--lg-line);box-shadow:0 12px 32px rgba(0,0,0,.45);color:var(--lg-text);font:400 13px/1.42 var(--lg-body);overflow:hidden;cursor:pointer;animation:lg-entra .55s cubic-bezier(.2,.8,.2,1) both}
@supports (color:color-mix(in srgb,red 50%,blue)){.lg-aviso{background:linear-gradient(180deg,color-mix(in srgb,var(--lg-hull) 86%,var(--c)),color-mix(in srgb,var(--lg-hull) 70%,var(--lg-void)));border-color:color-mix(in srgb,var(--c) 42%,transparent);box-shadow:0 12px 32px rgba(0,0,0,.45),0 0 26px color-mix(in srgb,var(--c) 22%,transparent)}}
.lg-aviso::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 0,rgba(255,255,255,.10) 48%,transparent 52%);transform:translateY(-100%);animation:lg-barrido 1.4s .15s ease-out both;pointer-events:none}
.lg-aviso .lg-eb{color:var(--c)}
.lg-aviso b{display:block;font:700 15px/1.25 var(--lg-display);letter-spacing:.03em;margin:3px 0 2px;text-wrap:balance}
.lg-aviso p{margin:0;color:var(--lg-text);opacity:.86}
.lg-aviso .lg-aviso-extra{color:var(--lg-glow);opacity:1;margin-top:5px;font-size:12px}
.lg-aviso .lg-x{align-self:start;border:0;background:transparent;color:var(--lg-muted);font:400 18px/1 var(--lg-body);width:30px;height:30px;border-radius:8px;cursor:pointer}
.lg-aviso .lg-x:hover,.lg-aviso .lg-x:focus-visible{color:var(--lg-text);background:rgba(255,255,255,.06);outline:none}
.lg-aviso .lg-t{position:absolute;left:0;right:0;bottom:0;height:2px;background:var(--c);opacity:.8;transform-origin:left;animation:lg-tiempo var(--lg-ms,6000ms) linear forwards}
.lg-aviso:hover .lg-t,.lg-aviso:focus-within .lg-t{animation-play-state:paused}
.lg-aviso.is-sale{animation:lg-sale .32s ease-in forwards}
@keyframes lg-entra{from{opacity:0;transform:translateY(-14px) scale(.98)}to{opacity:1;transform:none}}
@keyframes lg-sale{to{opacity:0;transform:translateY(-8px) scale(.98)}}
@keyframes lg-barrido{to{transform:translateY(100%)}}
@keyframes lg-tiempo{from{transform:scaleX(1)}to{transform:scaleX(0)}}

.lg-rastreo{display:grid;gap:3px;text-align:left;min-width:0;max-width:min(320px,calc(100vw - 32px));padding:10px 14px;border-radius:10px;background:var(--lg-panel);border:1px solid var(--lg-line);color:var(--lg-text);font:400 13px/1.35 var(--lg-body);cursor:pointer}
.lg-rastreo:hover{border-color:var(--lg-accent)}
.lg-rastreo b{font:700 14px/1.25 var(--lg-display);letter-spacing:.03em;text-wrap:balance}
.lg-rastreo .lg-paso{display:flex;gap:6px;align-items:flex-start;color:var(--lg-muted)}
.lg-rastreo .lg-paso .lg-svg{width:15px;height:15px;color:var(--lg-glow);margin-top:1px}
.lg-rastreo .lg-pips{display:flex;gap:4px;margin-top:3px}
.lg-rastreo .lg-pips i{width:16px;height:3px;border-radius:2px;background:rgba(255,255,255,.14)}
.lg-rastreo .lg-pips i.is-ok{background:var(--lg-glow);box-shadow:0 0 6px var(--lg-glow)}
.lg-rastreo.is-compacto{display:flex;align-items:center;gap:8px;min-height:30px;padding:6px 12px;border-radius:999px;font:600 12px/1.2 var(--lg-mono);letter-spacing:.04em;white-space:nowrap;max-width:min(320px,calc(100vw - 32px))}
.lg-rastreo.is-compacto .lg-svg{width:16px;height:16px;color:var(--lg-glow)}
.lg-rastreo.is-compacto span{overflow:hidden;text-overflow:ellipsis}
.lg-rastreo{position:relative}
.lg-rastreo::after{content:'';position:absolute;inset:-1px;border-radius:inherit;box-shadow:0 0 0 3px var(--lg-glow),0 0 24px var(--lg-glow);opacity:0;pointer-events:none}
.lg-rastreo.is-flash::after{animation:lg-flash 1.2s ease-out}
@media (pointer:coarse){.lg-rastreo.is-compacto{min-height:36px}}
@keyframes lg-flash{30%{opacity:1}}

.lg-tablero{position:fixed;inset:0;z-index:50;display:grid;place-items:center;padding:calc(16px + env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) calc(16px + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px));color:var(--lg-text);font:400 14px/1.5 var(--lg-body);text-align:left;cursor:default}
.lg-tablero[hidden]{display:none!important}
.lg-tablero *{box-sizing:border-box}
.lg-tablero .lg-fondo{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 105%,var(--lg-suave),transparent 60%),rgba(5,3,12,.7)}
.lg-holo{position:relative;width:min(1040px,100%);height:min(860px,100%);display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;border-radius:16px;overflow:hidden;background:var(--lg-hull);border:1px solid var(--lg-line);box-shadow:0 0 60px rgba(127,214,255,.09),0 40px 90px rgba(0,0,0,.6);outline:none}
@supports (color:color-mix(in srgb,red 50%,blue)){.lg-holo{background:linear-gradient(180deg,color-mix(in srgb,var(--lg-hull) 84%,var(--lg-accent)),var(--lg-hull) 34%,color-mix(in srgb,var(--lg-hull) 45%,var(--lg-void)));box-shadow:0 0 60px color-mix(in srgb,var(--lg-glow) 12%,transparent),0 40px 90px rgba(0,0,0,.6)}}
/* el holograma: líneas de barrido, una luz que sigue al puntero y cuatro escuadras de guía */
.lg-holo .lg-scan{position:absolute;inset:0;pointer-events:none;z-index:3;background:radial-gradient(420px circle at var(--mx,50%) var(--my,0%),rgba(255,255,255,.05),transparent 70%),repeating-linear-gradient(180deg,rgba(255,255,255,.018) 0 1px,transparent 1px 3px)}
.lg-holo::before{content:"";position:absolute;inset:0;pointer-events:none;z-index:3;background:linear-gradient(180deg,transparent,rgba(127,214,255,.10) 49%,transparent 51%);transform:translateY(-100%)}
.lg-holo::after{content:"";position:absolute;inset:8px;pointer-events:none;z-index:3;opacity:.55;--g:linear-gradient(var(--lg-glow),var(--lg-glow));background:var(--g) 0 0/20px 1px,var(--g) 0 0/1px 20px,var(--g) 100% 0/20px 1px,var(--g) 100% 0/1px 20px,var(--g) 0 100%/20px 1px,var(--g) 0 100%/1px 20px,var(--g) 100% 100%/20px 1px,var(--g) 100% 100%/1px 20px;background-repeat:no-repeat}
.lg-tablero.is-entra .lg-holo{animation:lg-enciende .6s cubic-bezier(.2,.8,.2,1) both}
.lg-tablero.is-entra .lg-holo::before{animation:lg-barrido 1.1s .1s ease-out both}
.lg-tablero.is-entra .lg-fondo{animation:lg-fade .3s ease-out both}
.lg-tablero.is-sale .lg-holo{animation:lg-apaga .22s ease-in both}
.lg-tablero.is-sale .lg-fondo{animation:lg-fade .22s ease-in reverse both}
@keyframes lg-enciende{0%{opacity:0;transform:translateY(18px) scale(.97)}35%{opacity:.75}45%{opacity:.5}60%{opacity:1}100%{opacity:1;transform:none}}
@keyframes lg-apaga{to{opacity:0;transform:translateY(10px) scale(.98)}}
@keyframes lg-fade{from{opacity:0}to{opacity:1}}
.lg-proy{position:absolute;left:50%;bottom:calc(-30px + env(safe-area-inset-bottom,0px));width:min(760px,90vw);height:90px;transform:translateX(-50%);background:radial-gradient(ellipse at 50% 70%,rgba(127,214,255,.28),rgba(181,155,255,.10) 40%,transparent 70%);pointer-events:none}

.lg-cab{position:relative;z-index:2;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:18px;align-items:center;padding:22px 22px 16px 24px}
.lg-cab h2{margin:2px 0 8px;font:700 clamp(18px,2.6vw,25px)/1.15 var(--lg-display);letter-spacing:.04em;text-wrap:balance;color:var(--lg-text)}
.lg-anillo{position:relative;width:84px;height:84px;display:grid;place-items:center}
.lg-anillo svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg);overflow:visible}
.lg-anillo circle{fill:none;stroke-width:6}
.lg-anillo .lg-a-f{stroke:rgba(255,255,255,.09)}
.lg-anillo .lg-a-v{stroke-linecap:round;transition:stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1);filter:drop-shadow(0 0 4px var(--lg-glow))}
.lg-anillo b{font:700 17px/1 var(--lg-display);font-variant-numeric:tabular-nums}
.lg-meta{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;color:var(--lg-muted);font:500 12px/1.4 var(--lg-mono);font-variant-numeric:tabular-nums}
.lg-chip{display:inline-flex;align-items:center;gap:6px;padding:3px 10px 3px 7px;border-radius:999px;border:1px solid var(--lg-accent);color:var(--lg-text);font:600 12px/1.4 var(--lg-body);background:var(--lg-suave)}
.lg-chip .lg-svg{width:15px;height:15px;color:var(--lg-glow)}
.lg-chip.is-mini{padding:1px 8px;font-size:11px}
.lg-sig{height:4px;border-radius:3px;background:rgba(255,255,255,.08);margin-top:10px;max-width:380px;overflow:hidden}
.lg-sig i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,var(--lg-accent),var(--lg-glow))}
.lg-sig-t{margin-top:5px;color:var(--lg-muted);font:400 12px/1.4 var(--lg-body)}
.lg-tablero .lg-x{border:1px solid var(--lg-line);background:transparent;color:var(--lg-text);width:40px;height:40px;border-radius:12px;font:400 22px/1 var(--lg-body);cursor:pointer;align-self:start;padding:0}
.lg-tablero .lg-x:hover{border-color:var(--lg-accent);color:var(--lg-glow);background:var(--lg-suave)}
@media (pointer:coarse){.lg-tablero .lg-x{width:44px;height:44px}}

.lg-tabs{position:relative;z-index:2;display:flex;gap:6px;padding:0 20px 12px;overflow-x:auto;scrollbar-width:none;border-bottom:1px solid var(--lg-line)}
.lg-tabs::-webkit-scrollbar{display:none}
.lg-tabs button{position:relative;flex:none;min-height:var(--lg-toque);border:1px solid transparent;background:transparent;color:var(--lg-muted);padding:7px 14px;border-radius:999px;font:600 12px/1.2 var(--lg-mono);letter-spacing:.06em;cursor:pointer}
.lg-tabs button:hover{color:var(--lg-text);background:var(--lg-suave)}
.lg-tabs button[aria-selected="true"]{color:var(--lg-text);border-color:var(--lg-accent);background:var(--lg-suave)}
.lg-tabs .lg-dot{position:absolute;top:4px;right:6px;width:7px;height:7px;border-radius:50%;background:var(--lg-glow);box-shadow:0 0 8px var(--lg-glow)}
.lg-tablero :is(button,summary,textarea,input,a,.lg-file):focus-visible,.lg-tablero .lg-file:focus-within,.lg-rastreo:focus-visible,.lg-pausa button:focus-visible{outline:2px solid var(--lg-glow);outline-offset:2px}

.lg-cuerpo{position:relative;z-index:2;overflow:auto;padding:18px 24px 26px;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--lg-line) transparent}
.lg-cuerpo:focus-visible{outline:none}
.lg-pie{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:9px 24px 11px;border-top:1px solid var(--lg-line);color:var(--lg-muted);font:500 11px/1.3 var(--lg-mono);letter-spacing:.04em}
.lg-pie .lg-kbd{padding:2px 6px;margin-right:2px}
.lg-filtros{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:16px}
.lg-chip-f{--c:var(--lg-c,var(--lg-accent));display:inline-flex;gap:7px;align-items:center;min-height:var(--lg-toque);padding:5px 13px;border-radius:999px;border:1px solid var(--lg-line);background:transparent;color:var(--lg-muted);font:600 12px/1.2 var(--lg-body);cursor:pointer}
.lg-chip-f i{width:7px;height:7px;border-radius:50%;background:var(--c)}
.lg-chip-f span{font:500 11px/1 var(--lg-mono);font-variant-numeric:tabular-nums}
.lg-chip-f:hover{color:var(--lg-text);border-color:var(--c)}
.lg-chip-f.is-on{color:var(--lg-text);border-color:var(--c);background:var(--lg-suave)}

.lg-grupo{--c:var(--lg-c,var(--lg-accent));display:flex;align-items:center;gap:10px;margin:24px 0 10px;font:700 14px/1.3 var(--lg-display);letter-spacing:.04em;color:var(--lg-text)}
.lg-grupo:first-of-type{margin-top:4px}
.lg-grupo::before{content:"";width:9px;height:9px;border-radius:50%;background:var(--c);box-shadow:0 0 10px var(--c)}
.lg-grupo::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--lg-line),transparent)}
.lg-grupo span{font:500 12px/1 var(--lg-mono);letter-spacing:0;color:var(--lg-muted);font-variant-numeric:tabular-nums}
.lg-rejilla{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px}
.lg-logro{--c:var(--lg-c,var(--lg-accent));position:relative;display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:start;padding:13px 14px;border-radius:14px;border:1px solid var(--line-suave,rgba(170,140,255,.16));background:rgba(255,255,255,.02)}
.lg-logro h3{margin:0;font:600 15px/1.25 var(--lg-body);color:var(--lg-text);text-wrap:balance}
.lg-logro p{margin:3px 0 0;color:var(--lg-muted);font-size:13px;line-height:1.45}
.lg-logro .lg-frase{color:var(--lg-text);opacity:.88}
.lg-logro:not(.is-ok) .lg-ico{color:var(--lg-muted);filter:saturate(.35);opacity:.8}
.lg-logro.is-ok{border-color:var(--lg-line);background:rgba(255,255,255,.045)}
@supports (color:color-mix(in srgb,red 50%,blue)){.lg-logro.is-ok{border-color:color-mix(in srgb,var(--c) 40%,transparent);background:linear-gradient(160deg,color-mix(in srgb,var(--c) 13%,transparent),rgba(255,255,255,.015))}}
.lg-logro.is-oculto h3{font-family:var(--lg-mono);font-weight:500;color:var(--lg-muted)}
.lg-logro.is-oculto p{font-style:italic}
.is-foco{animation:lg-foco 1.8s ease-out}
@keyframes lg-foco{0%,40%{box-shadow:0 0 0 2px var(--lg-glow),0 0 30px rgba(127,214,255,.35)}100%{box-shadow:none}}
.lg-pie-l{display:flex;align-items:center;gap:10px;margin-top:9px;color:var(--lg-muted);font:500 11px/1.3 var(--lg-mono);font-variant-numeric:tabular-nums}
.lg-pie-l .lg-pts{margin-left:auto;color:var(--lg-text);opacity:.85;white-space:nowrap}
.lg-barra{flex:1;height:4px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden;min-width:40px}
.lg-barra i{display:block;height:100%;border-radius:inherit;background:var(--c,var(--lg-accent))}
.lg-premio{display:inline-flex;align-items:center;gap:5px;margin:8px 6px 0 0;padding:3px 10px 3px 7px;border-radius:999px;border:1px dashed var(--lg-line);color:var(--lg-text);font:500 12px/1.3 var(--lg-body)}
.lg-premio .lg-svg{width:14px;height:14px;color:var(--lg-glow)}

.lg-lista{display:grid;gap:12px}
.lg-mision{--c:var(--lg-c,var(--lg-accent));padding:16px 16px 14px;border-radius:14px;border:1px solid var(--lg-line);background:rgba(255,255,255,.025)}
.lg-mision.is-completada{border-color:var(--line-suave,rgba(170,140,255,.16));background:transparent}
.lg-mision.is-fijada{border-color:var(--lg-accent);background:var(--lg-suave)}
.lg-mision header{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:start}
.lg-mision h3{margin:3px 0 2px;font:700 16px/1.25 var(--lg-display);letter-spacing:.03em;text-wrap:balance;color:var(--lg-text)}
.lg-mision header p{margin:0;color:var(--lg-muted)}
.lg-mision .lg-sitio{color:var(--lg-muted);font:500 12px/1.4 var(--lg-mono);margin-top:3px}
.lg-mision .lg-cierre{margin:12px 0 0 56px;color:var(--lg-text);opacity:.88}
.lg-pasos{list-style:none;margin:12px 0 0;padding:0 0 0 56px;display:grid;gap:7px}
.lg-pasos li{display:grid;grid-template-columns:18px minmax(0,1fr);gap:9px;align-items:start;color:var(--lg-muted)}
.lg-pasos li .lg-marca{width:16px;height:16px;margin-top:2px;border-radius:50%;border:1.5px solid rgba(255,255,255,.28);display:grid;place-items:center}
.lg-pasos li.is-ok{color:var(--lg-text)}
.lg-pasos li.is-ok .lg-marca{border-color:var(--lg-glow);background:var(--lg-glow);color:var(--lg-void)}
.lg-pasos li.is-ok .lg-marca .lg-svg{width:11px;height:11px;stroke-width:3}
.lg-pasos li.is-cur{color:var(--lg-text)}
.lg-pasos li.is-cur .lg-marca{border-color:var(--lg-accent);box-shadow:0 0 0 3px var(--lg-suave)}
.lg-pasos em{font-style:normal;font:500 11px/1 var(--lg-mono);color:var(--lg-glow);margin-left:6px;font-variant-numeric:tabular-nums}
.lg-pasos small{display:block;color:var(--lg-muted);font-size:12.5px;margin-top:2px}
.lg-mision footer{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center;margin:6px 0 0 56px;color:var(--lg-muted);font:500 12px/1.3 var(--lg-mono)}
.lg-mision footer .lg-pts{margin-top:8px;color:var(--lg-text);opacity:.85}

.lg-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:36px;padding:9px 16px;border-radius:999px;border:1px solid var(--lg-line);background:transparent;color:var(--lg-text);font:700 11px/1.2 var(--lg-display);letter-spacing:.08em;cursor:pointer;text-align:center}
@media (pointer:coarse){.lg-btn{min-height:44px}}
.lg-btn .lg-svg{width:16px;height:16px}
.lg-btn:hover{border-color:var(--lg-accent);color:var(--lg-glow);background:var(--lg-suave)}
.lg-btn.is-on{border-color:var(--lg-accent);background:var(--lg-suave);color:var(--lg-text)}
.lg-btn.is-main{background:var(--lg-accent);border-color:var(--lg-accent);color:var(--lg-void)}
.lg-btn.is-main:hover{background:var(--lg-claro);border-color:var(--lg-claro)}
.lg-btn-peligro{border-color:rgba(255,120,150,.4);color:#ffb3c4}
.lg-btn-peligro:hover{border-color:#ff8fa8;color:#ffd0db;background:rgba(255,120,150,.1)}
.lg-mini{border:1px solid var(--lg-line);background:transparent;color:var(--lg-muted);border-radius:999px;padding:3px 9px;font:500 11px/1.3 var(--lg-mono);cursor:pointer}
.lg-mini:hover{color:var(--lg-text);border-color:var(--lg-accent)}
@media (pointer:coarse){.lg-mini{min-height:36px;padding:3px 14px}}

.lg-resumen{margin:0 0 12px;color:var(--lg-muted);font-size:13px}
.lg-resumen b{color:var(--lg-text);font-weight:600}
.lg-ruta{list-style:none;display:flex;margin:0 -24px 16px;padding:8px 24px 12px;overflow-x:auto;scrollbar-width:thin;scrollbar-color:var(--lg-line) transparent}
.lg-ruta li{position:relative;flex:none;width:92px}
.lg-ruta li:not(:last-child)::after{content:"";position:absolute;left:calc(50% + 20px);right:calc(-50% + 20px);top:24px;border-top:1px dashed var(--lg-accent);opacity:.55}
.lg-ruta button{width:100%;display:grid;justify-items:center;gap:3px;padding:4px 2px 6px;border:0;border-radius:12px;background:transparent;color:var(--lg-text);cursor:pointer;font:600 12px/1.25 var(--lg-body)}
.lg-ruta button:hover{background:var(--lg-suave)}
.lg-ruta .lg-orbe{width:28px;height:28px;margin:6px 0 4px}
.lg-ruta b{font-weight:600;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lg-ruta small{font:500 10px/1.2 var(--lg-mono);color:var(--lg-muted)}
.lg-entrada{--c:var(--lg-c,var(--lg-accent));display:grid;grid-template-columns:auto minmax(0,1fr);gap:16px;padding:16px;border-radius:14px;border:1px solid var(--line-suave,rgba(170,140,255,.16));background:rgba(255,255,255,.025)}
.lg-orbe{--h:270;position:relative;display:block;width:54px;height:54px;border-radius:50%;margin-top:2px;background:radial-gradient(circle at 34% 30%,hsl(var(--h) 85% 82%),hsl(var(--h) 60% 48%) 42%,hsl(var(--h) 70% 14%) 78%);box-shadow:0 0 22px hsla(var(--h),80%,60%,.32),inset -6px -8px 14px rgba(0,0,0,.45)}
.lg-orbe.is-anillo::after{content:"";position:absolute;left:-18%;right:-18%;top:50%;height:22%;margin-top:-11%;border-radius:50%;border:2px solid hsla(var(--h),70%,80%,.55);transform:rotate(-16deg)}
.lg-orbe.is-estrella{background:radial-gradient(circle,#fff 0 18%,hsl(var(--h) 100% 78%) 34%,hsla(var(--h),95%,58%,.55) 58%,transparent 72%);box-shadow:0 0 26px hsla(var(--h),95%,65%,.45)}
.lg-entrada header{display:flex;flex-wrap:wrap;gap:2px 12px;align-items:baseline}
.lg-entrada h3{margin:0;font:700 16px/1.25 var(--lg-display);letter-spacing:.03em;color:var(--lg-text)}
.lg-entrada .lg-sub{color:var(--lg-muted);font:500 12px/1.4 var(--lg-mono)}
.lg-datos{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px 16px;margin:10px 0 0}
.lg-datos div{min-width:0}
.lg-datos dt,.lg-stats dt{font:600 10px/1.3 var(--lg-mono);letter-spacing:.14em;text-transform:uppercase;color:var(--lg-muted)}
.lg-datos dd{margin:3px 0 0;font:400 13px/1.45 var(--lg-body);overflow-wrap:anywhere}
.lg-datos dd small{margin-left:5px;color:var(--lg-muted);font:500 11px/1.3 var(--lg-mono);white-space:nowrap}
.lg-datos code{font:500 12px/1.4 var(--lg-mono);color:var(--lg-glow);overflow-wrap:anywhere}
.lg-nota{display:grid;gap:5px;margin-top:12px}
.lg-nota span{font:600 10px/1.3 var(--lg-mono);letter-spacing:.14em;text-transform:uppercase;color:var(--lg-muted)}
.lg-tablero textarea{width:100%;resize:vertical;min-height:42px;padding:9px 11px;border-radius:10px;border:1px solid var(--lg-line);background:rgba(5,3,12,.5);color:var(--lg-text);font:400 13px/1.45 var(--lg-body)}
.lg-tablero textarea::placeholder{color:var(--lg-muted);opacity:.85}
@media (pointer:coarse){.lg-tablero textarea{font-size:16px}}
.lg-io textarea{font-family:var(--lg-mono);font-size:12px;min-height:104px;margin-top:10px}
.lg-tablero textarea:focus{border-color:var(--lg-accent)}
.lg-acciones{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;align-items:center}
.lg-historial summary{cursor:pointer;color:var(--lg-muted);font:500 12px/1.4 var(--lg-mono);width:fit-content;border-radius:6px;padding:4px 2px}
.lg-historial summary:hover{color:var(--lg-text)}
.lg-historial{margin-top:10px}
.lg-historial ol{list-style:none;margin:6px 0 0;padding:0 0 0 12px;border-left:1px solid var(--lg-line);display:grid;gap:4px;font-size:13px}
.lg-historial time{font:500 11px/1.4 var(--lg-mono);color:var(--lg-muted);margin-right:8px}
.lg-vacio{display:grid;justify-items:center;gap:10px;text-align:center;padding:36px 12px;color:var(--lg-muted);max-width:52ch;margin:0 auto}
.lg-vacio .lg-svg{width:40px;height:40px;color:var(--lg-accent);opacity:.8}
.lg-vacio p{margin:0}

.lg-seccion{margin:0 0 22px}
.lg-seccion>h3,.lg-io h3{margin:0 0 10px;font:700 14px/1.3 var(--lg-display);letter-spacing:.04em;color:var(--lg-text)}
.lg-io>p{margin:0;color:var(--lg-muted);font-size:13px;max-width:64ch}
.lg-pieza{position:relative;display:grid;grid-template-rows:auto 1fr;border-radius:14px;overflow:hidden;border:1px solid var(--line-suave,rgba(170,140,255,.16));background:rgba(255,255,255,.025)}
.lg-pieza.is-eq{border-color:var(--lg-accent);box-shadow:0 0 0 1px var(--lg-accent)}
.lg-pieza.is-lock .lg-prev>*{filter:grayscale(.72) brightness(.62)}
.lg-pieza-t{display:grid;gap:5px;align-content:start;padding:12px 14px 14px}
.lg-pieza-t h3{margin:0;display:flex;gap:8px;align-items:center;flex-wrap:wrap;font:600 15px/1.25 var(--lg-body);color:var(--lg-text)}
.lg-pieza-t p{margin:0;color:var(--lg-muted);font-size:13px}
.lg-pieza-t .lg-btn{justify-self:start;margin-top:6px}
.lg-pieza .lg-lock{display:flex;gap:6px;align-items:center;color:var(--lg-text);opacity:.85;margin-top:5px}
.lg-pieza .lg-lock .lg-svg{width:15px;height:15px;color:var(--lg-glow)}
.lg-prev{height:132px;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse at 50% 125%,var(--lg-suave),transparent 62%),radial-gradient(1px 1px at 18% 26%,#fff,transparent),radial-gradient(1px 1px at 72% 18%,#cfe,transparent),radial-gradient(1px 1px at 86% 62%,#fff,transparent),radial-gradient(1px 1px at 34% 78%,#edf,transparent),radial-gradient(1px 1px at 54% 34%,#fff,transparent),linear-gradient(180deg,#0d0820,#05030c);border-bottom:1px solid rgba(255,255,255,.06)}
.lg-prev svg.lg-nave{width:min(316px,96%);height:auto}
.lg-minihud{width:min(224px,88%);padding:10px 12px;border-radius:10px;background:var(--p);border:1px solid var(--l);color:var(--tx);box-shadow:0 0 18px var(--g2,transparent)}
.lg-minihud span{display:block;font:600 8px/1.3 var(--lg-mono);letter-spacing:.2em;color:var(--mu);text-transform:uppercase}
.lg-minihud b{display:block;font:700 12px/1.3 var(--lg-display);letter-spacing:.04em;margin:3px 0 7px}
.lg-minihud i{display:block;height:3px;border-radius:2px;background:linear-gradient(90deg,var(--a),var(--g))}
.lg-minihud em{display:inline-block;margin-top:7px;padding:2px 8px;border-radius:999px;border:1px solid var(--a);font:600 9px/1.3 var(--lg-mono);color:var(--g);font-style:normal}

.lg-stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:0 0 22px}
.lg-stats div{padding:11px 13px;border-radius:12px;border:1px solid var(--line-suave,rgba(170,140,255,.16));background:rgba(255,255,255,.025);min-width:0}
.lg-stats dt{letter-spacing:.08em}
.lg-stats dd{margin:5px 0 0;font:700 17px/1.2 var(--lg-display);letter-spacing:.02em;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;color:var(--lg-text)}
.lg-io{padding:16px;border-radius:14px;border:1px solid var(--lg-line);background:rgba(255,255,255,.02);margin-bottom:14px}
.lg-msg{color:var(--lg-glow);font-size:13px}
.lg-msg.is-error{color:#ffb3c4}
.lg-file{position:relative;overflow:hidden}
.lg-file input{position:absolute;inset:0;opacity:0;cursor:pointer;font-size:0}
.lg-pausa{display:grid;gap:10px;justify-items:start;color:var(--lg-text);font:400 13px/1.45 var(--lg-body)}
.lg-pausa p{margin:0;color:var(--lg-muted)}
.lg-pausa b{color:var(--lg-text);font-weight:600}
.lg-pausa .lg-sig{width:100%;margin-top:0}

@media (max-width:640px){
  .lg-avisos{top:calc(70px + env(safe-area-inset-top,0px))}
  .lg-tablero{padding:0}
  .lg-holo{width:100%;height:100%;border-radius:0;border:0}
  .lg-cab{gap:12px;padding:calc(14px + env(safe-area-inset-top,0px)) max(14px,env(safe-area-inset-right,0px)) 12px max(14px,env(safe-area-inset-left,0px))}
  .lg-cab .lg-eb{display:none}
  .lg-anillo{width:62px;height:62px}.lg-anillo b{font-size:13px}
  .lg-tabs{gap:2px;padding:0 max(10px,env(safe-area-inset-right,0px)) 8px max(10px,env(safe-area-inset-left,0px))}
  .lg-tabs button{padding:7px 11px;letter-spacing:.02em}
  .lg-cuerpo{padding:14px max(14px,env(safe-area-inset-right,0px)) calc(24px + env(safe-area-inset-bottom,0px)) max(14px,env(safe-area-inset-left,0px))}
  .lg-ruta{margin-inline:-14px;padding-inline:14px}
  .lg-filtros{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-inline:-14px;padding:2px 14px}
  .lg-filtros::-webkit-scrollbar{display:none}
  .lg-chip-f{flex:none}
  .lg-holo::after{display:none}
  .lg-pasos,.lg-mision footer,.lg-mision .lg-cierre{padding-left:0;margin-left:0}
  .lg-mision header{grid-template-columns:auto minmax(0,1fr)}
  .lg-mision header .lg-btn,.lg-mision header .lg-fecha{grid-column:1 / -1;justify-self:start}
  .lg-rejilla{grid-template-columns:minmax(0,1fr)}
  .lg-proy,.lg-pie{display:none}
  .lg-entrada{gap:12px;padding:14px}
  .lg-entrada>.lg-orbe{width:40px;height:40px}
  .lg-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-height:480px){.lg-cab{padding-top:calc(10px + env(safe-area-inset-top,0px));padding-bottom:8px}.lg-cab .lg-eb,.lg-sig,.lg-sig-t,.lg-pie{display:none}.lg-anillo{width:46px;height:46px}.lg-anillo b{font-size:11px}.lg-cab h2{margin:0 0 4px;font-size:16px}.lg-avisos{top:calc(8px + env(safe-area-inset-top,0px))}}
.lg-calma,.lg-calma::after,.lg-calma .lg-holo,.lg-calma .lg-holo::before,.lg-calma .lg-fondo,.lg-calma .is-foco{animation:none!important}
.lg-aviso.lg-calma .lg-t{display:none}
@media (prefers-reduced-motion:reduce){
  .lg-aviso,.lg-aviso::after,.lg-tablero .lg-holo,.lg-tablero .lg-holo::before,.lg-tablero .lg-fondo,.lg-rastreo.is-flash::after,.is-foco{animation:none!important}
  .lg-aviso .lg-t{display:none}
  .lg-anillo .lg-a-v{transition:none}
}
`;
function inyectarCSS(doc) {
  if (!doc || doc.getElementById('lg-estilos')) return;
  const s = doc.createElement('style'); s.id = 'lg-estilos'; s.textContent = CSS; (doc.head || doc.documentElement).appendChild(s);
}

/* ───────────────────────────── motor ───────────────────────────── */
/**
 * Crea un sistema de logros.
 * @param {object} opciones ver README.md («Opciones»)
 */
export function createLogros(opciones = {}) {
  const o = Object.assign({ storageKey: 'malkevnia.logros.v1', escuchar: true, avisos: true, sonido: true, reloj: true, emitir: true,
    dedupeMs: 900, lang: 'es', aplicarHud: false, descarga: true }, opciones);
  const win = typeof window !== 'undefined' ? window : null;
  const doc = typeof document !== 'undefined' ? document : null;
  const now = typeof o.ahora === 'function' ? o.ahora : () => Date.now();
  const perf = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const uid = 'lg' + (++instancias);

  const defs = { logros: new Map(), misiones: new Map(), desbloqueables: new Map(), categorias: new Map(), rangos: [] };
  const catalogos = new Map();
  const planetasInfo = {};
  let conds = [], indice = new Map(), porId = new Map();
  const oy = { unlock: new Set(), progress: new Set(), mission: new Set(), equip: new Set(), change: new Set(), event: new Set() };
  const suscribir = (set, f) => { if (typeof f !== 'function') return () => {}; set.add(f); return () => set.delete(f); };
  let lote = null;            // avisos acumulados durante una reevaluación
  let tableroActivo = null;   // el último tablero montado (lo abren los avisos)
  let pausado = false, mudoBus = false, destruido = false;

  /* ── textos ── */
  const tx = (v) => (v == null ? '' : typeof v === 'function' ? tx(v()) : esObj(v) ? String(v[o.lang] ?? v.es ?? Object.values(v)[0] ?? '') : String(v));
  const T = (k, vars) => {
    const def = (o.textos && o.textos[k]) ?? TEXTOS[k] ?? k;
    let r = null; if (typeof o.t === 'function') r = seguro(o.t, 'logros.' + k, def, vars);
    return fmt(r ?? def, vars);
  };
  const Tn = (k, n) => T(`n.${k}.${n === 1 ? '1' : 'n'}`, { n: entero(n) });
  const txd = (d, campo, clave = d?.id) => {
    const base = tx(d?.[campo]);
    if (typeof o.t !== 'function' || !base) return base;
    return fmt(seguro(o.t, `logros.${clave}.${campo}`, base) ?? base);
  };
  const fecha = (t) => { try { return new Date(t).toLocaleString(o.lang === 'es' ? 'es-ES' : o.lang, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch { return new Date(t).toISOString().slice(0, 16).replace('T', ' '); } };
  const fechaCorta = (t) => { try { return new Date(t).toLocaleDateString(o.lang === 'es' ? 'es-ES' : o.lang, { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return new Date(t).toISOString().slice(0, 10); } };
  const fechaMini = (t) => { try { return new Date(t).toLocaleDateString(o.lang === 'es' ? 'es-ES' : o.lang, { day: 'numeric', month: 'short' }); } catch { return new Date(t).toISOString().slice(5, 10); } };
  // fecha estelar de a bordo: AAAA.DDD en UTC (la misma cuenta que MALK-OS)
  const estelar = (t) => { const d = new Date(t), a = d.getUTCFullYear(); return `${a}.${String(Math.floor((Date.UTC(a, d.getUTCMonth(), d.getUTCDate()) - Date.UTC(a, 0, 1)) / 864e5) + 1).padStart(3, '0')}`; };
  const entero = (n) => { try { return Math.round(n).toLocaleString(o.lang === 'es' ? 'es-ES' : o.lang); } catch { return String(Math.round(n)); } };
  const duracion = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} h ${m} min` : m ? `${m} min` : `${s} s`; };

  /* ── estado ── */
  const nuevoEstado = () => ({ v: 1, creado: now(), ultima: now(), segundos: 0, dias: [], c: {}, u: {}, m: {}, ev: {}, diario: [], hangar: { vistos: [] }, pin: null });
  let st = nuevoEstado();
  const almacen = o.storage === null ? null : o.storage || (() => { try { return win?.localStorage ?? null; } catch { return null; } })();
  const leer = () => { try { const s = almacen?.getItem(o.storageKey); return s ? JSON.parse(s) : null; } catch { return null; } };
  const escribir = () => { try { almacen?.setItem(o.storageKey, JSON.stringify(st)); return true; } catch { return false; } };

  const sanearEntrada = (e) => ({
    k: String(e.k), clase: e.clase === 'sistema' ? 'sistema' : '', id: e.id != null && e.id !== '' ? String(e.id) : null,
    nombre: String(e.nombre ?? e.id ?? e.k).slice(0, 80), tipo: e.tipo ? String(e.tipo).slice(0, 60) : '',
    sistema: e.sistema ? String(e.sistema).slice(0, 40) : '', semilla: e.semilla != null && e.semilla !== '' ? String(e.semilla).slice(0, 60) : null,
    designacion: e.designacion ? String(e.designacion).slice(0, 40) : '', anillos: !!e.anillos,
    primera: num(e.primera, now()), ultima: num(e.ultima, now()),
    visitas: num(e.visitas), aterrizajes: num(e.aterrizajes), escaneos: num(e.escaneos), museos: num(e.museos),
    rumbo: e.rumbo != null && e.rumbo !== '' ? String(e.rumbo).slice(0, 60) : null, ...(Number.isFinite(e.tono) ? { tono: e.tono } : {}),
    hitos: Array.isArray(e.hitos) ? e.hitos.map(String).slice(0, 40) : [],
    historial: Array.isArray(e.historial) ? e.historial.filter((h) => esObj(h) && Number.isFinite(+h.t)).slice(-MAXHIST).map((h) => ({ t: +h.t, a: String(h.a || 'orbita') })) : [],
    nota: typeof e.nota === 'string' ? e.nota.slice(0, 600) : '',
  });
  function sanear(x) {
    const b = nuevoEstado();
    if (!esObj(x)) return b;
    b.creado = num(x.creado, b.creado); b.ultima = num(x.ultima, b.ultima); b.segundos = Math.max(0, num(x.segundos));
    b.dias = Array.isArray(x.dias) ? [...new Set(x.dias.filter((d) => typeof d === 'string'))].slice(-400) : [];
    for (const k of ['u', 'm']) if (esObj(x[k])) for (const [id, t] of Object.entries(x[k])) if (Number.isFinite(+t) && +t > 0) b[k][id] = +t;
    if (esObj(x.c)) for (const [id, c] of Object.entries(x.c)) if (esObj(c)) {
      const n = { p: Math.max(0, num(c.p)) };
      if (Array.isArray(c.k)) n.k = [...new Set(c.k.map(String))].slice(0, MAXK);
      if (Number.isFinite(+c.d) && +c.d > 0) n.d = +c.d;
      b.c[id] = n;
    }
    if (esObj(x.ev)) for (const [n, e] of Object.entries(x.ev)) if (esObj(e)) {
      const ids = {}; if (esObj(e.ids)) for (const [k, v] of Object.entries(e.ids).slice(0, MAXIDS)) ids[k] = Math.max(1, num(v, 1));
      b.ev[n] = { n: Math.max(0, num(e.n)), ids }; if (Number.isFinite(+e.max)) b.ev[n].max = +e.max;
    }
    if (Array.isArray(x.diario)) b.diario = x.diario.filter((e) => esObj(e) && e.k).slice(0, MAXDIARIO).map(sanearEntrada);
    if (esObj(x.hangar)) {
      for (const [k, v] of Object.entries(x.hangar)) if (k !== 'vistos' && typeof v === 'string') b.hangar[k] = v;
      if (Array.isArray(x.hangar.vistos)) b.hangar.vistos = x.hangar.vistos.map(String).slice(0, 200);
    }
    if (typeof x.pin === 'string') b.pin = x.pin;
    return b;
  }

  /* ── catálogos y condiciones ── */
  function catalogo(ref, excluir) {
    let lista = [];
    if (Array.isArray(ref)) lista = ref.map(String);
    else if (typeof ref === 'string') {
      const n = ref.replace(/^@/, '');
      if (n === 'logros') lista = [...defs.logros.values()].filter((d) => !d.bonus).map((d) => d.id);
      else if (n === 'misiones') lista = [...defs.misiones.keys()];
      else if (n.startsWith('categoria:')) { const c = n.slice(10); lista = [...defs.logros.values()].filter((d) => d.categoria === c && !d.bonus).map((d) => d.id); }
      else lista = catalogos.get(n) || [];
    }
    return excluir ? lista.filter((x) => x !== excluir) : lista;
  }
  function cumple(v, r) {
    if (typeof r === 'function') return !!r(v);
    if (r instanceof RegExp) return r.test(String(v ?? ''));
    if (Array.isArray(r)) return r.some((x) => cumple(v, x));
    if (esObj(r)) {
      if ('existe' in r && (v != null && v !== '') !== !!r.existe) return false;
      if ('min' in r && !(num(v, NaN) >= r.min)) return false;
      if ('max' in r && !(num(v, NaN) <= r.max)) return false;
      if ('no' in r && cumple(v, r.no)) return false;
      if ('en' in r && !cumple(v, r.en)) return false;
      return true;
    }
    if (typeof r === 'string' && r.startsWith('@')) { const set = catalogo(r).map(norm); return set.includes(norm(v)); }
    if (typeof r === 'string' || typeof v === 'string') return norm(v) === norm(r);
    return v === r;
  }
  function compilarDonde(d) {
    if (!d) return null;
    if (typeof d === 'function') return d;
    const reglas = Object.entries(d).map(([k, r]) => {
      const leerV = k === '$hora' ? (p, c) => c.fecha.getHours() : k === '$dia' ? (p, c) => c.fecha.getDay() : (p) => obtener(p, k);
      return (p, c) => cumple(leerV(p, c), r);
    });
    return (p, c) => reglas.every((f) => f(p, c));
  }
  const nombreEvento = (n) => { const s = String(n ?? '').trim(); const sin = s.startsWith(PREFIJO) ? s.slice(PREFIJO.length) : s; return (o.alias && o.alias[sin]) || sin; };
  function cond(d, base) {
    const eventos = [].concat(d.evento ?? d.eventos ?? []).map(nombreEvento).filter(Boolean);
    const conjunto = d.conjunto ?? null;
    const modo = d.contar || (conjunto || d.clave ? 'distintos' : 'veces');
    const k = d.clave || 'id';
    const clave = typeof k === 'function' ? k : (p) => obtener(p, k);
    return { ...base, eventos, donde: compilarDonde(d.donde), modo, clave, campo: d.campo || 'score', conjunto, requiere: d.requiere ?? null, orden: !!base.mision?.orden };
  }
  const idPaso = (m, p, i) => `${m.id}/${p.id ?? i}`;
  function compilar() {
    conds = [];
    for (const d of defs.logros.values()) conds.push(cond(d, { tipo: 'logro', id: d.id, def: d }));
    for (const m of defs.misiones.values()) (m.pasos || []).forEach((p, i) => conds.push(cond(p, { tipo: 'paso', id: idPaso(m, p, i), def: p, mision: m, i })));
    indice = new Map(); porId = new Map();
    for (const c of conds) { porId.set(c.id, c); for (const e of c.eventos) { if (!indice.has(e)) indice.set(e, []); indice.get(e).push(c); } }
    for (const c of conds) if (!st.c[c.id]) sembrar(c);
  }
  // Retroactivo: un logro nuevo con una condición simple arranca con lo que ya dicen las estadísticas.
  function sembrar(c) {
    if (c.tipo !== 'logro' || c.requiere || !c.eventos.length || c.donde) return;
    const ev = (e) => st.ev[e] || { n: 0, ids: {} };
    if (c.modo === 'veces') { const n = c.eventos.reduce((a, e) => a + ev(e).n, 0); if (n) st.c[c.id] = { p: n }; }
    else if (c.modo === 'distintos' && (!c.def.clave || c.def.clave === 'id')) {
      const k = [...new Set(c.eventos.flatMap((e) => Object.keys(ev(e).ids)))].slice(0, MAXK); if (k.length) st.c[c.id] = { p: k.length, k };
    } else if (c.modo === 'maximo' && c.campo === 'score') { const m = Math.max(0, ...c.eventos.map((e) => ev(e).max || 0)); if (m) st.c[c.id] = { p: m }; }
  }
  const objetivo = (c) => {
    if (c.requiere) return catalogo(c.requiere, c.id).length;
    if (c.conjunto) return catalogo(c.conjunto).length;
    return Math.max(1, num(c.def.objetivo, 1));
  };
  function progreso(c) {
    if (!c) return 0;
    if (c.requiere) return catalogo(c.requiere, c.id).filter((id) => st.u[id] || st.m[id]).length;
    const s = st.c[c.id]; if (!s) return 0;
    if (c.modo === 'distintos') {
      const k = s.k || [];
      if (c.conjunto) { const set = new Set(catalogo(c.conjunto).map(norm)); return new Set(k.map(norm).filter((x) => set.has(x))).size; }
      return k.length;
    }
    return s.p || 0;
  }
  const hecho = (c) => (c.tipo === 'logro' ? !!st.u[c.id] : !!st.c[c.id]?.d);
  const completo = (c) => { const ob = objetivo(c); return ob > 0 && progreso(c) >= ob; };
  const pasosDe = (m) => (m.pasos || []).map((p, i) => ({ p, i, c: porId.get(idPaso(m, p, i)) })).filter((x) => x.c);
  const pasosPrevios = (c) => pasosDe(c.mision).filter((x) => x.i < c.i).every((x) => hecho(x.c));
  function sumar(c, d) {
    const s = st.c[c.id] || (st.c[c.id] = { p: 0 });
    if (c.modo === 'distintos') {
      let k = seguro(c.clave, d); if (k == null || k === '') return false;
      k = String(k); const arr = s.k || (s.k = []);
      if (arr.includes(k)) return false;
      if (arr.length >= MAXK) return false;
      arr.push(k); s.p = arr.length; return true;
    }
    if (c.modo === 'suma') { const v = num(obtener(d, c.campo), NaN); if (!(v > 0)) return false; s.p = (s.p || 0) + v; return true; }
    if (c.modo === 'maximo') { const v = num(obtener(d, c.campo), NaN); if (!(v > (s.p || 0))) return false; s.p = v; return true; }
    s.p = (s.p || 0) + 1; return true;
  }

  /* ── estadísticas y diario ── */
  function registrar(n, d) {
    const e = st.ev[n] || (st.ev[n] = { n: 0, ids: {} });
    e.n++;
    const id = idEvento(n, d);
    if (id != null && id !== '' && typeof id !== 'object') { const k = String(id).slice(0, 80); if (k in e.ids) e.ids[k]++; else if (Object.keys(e.ids).length < MAXIDS) e.ids[k] = 1; }
    const sc = num(d.score, NaN); if (Number.isFinite(sc)) e.max = Math.max(e.max || 0, sc);
  }
  const ACCION = { planet: 'orbita', land: 'aterrizaje', scan: 'escaneo', museum: 'museo', landmark: 'hito', sistema: 'sistema', exotico: 'atlas' };
  function anotarDiario(n, d) {
    const a = ACCION[n]; if (!a) return null;
    const pid = n === 'landmark' ? d.planet : d.id;
    const seed = d.seed ?? d.semilla;
    const k = pid != null && pid !== '' ? String(pid) : seed != null && seed !== '' ? (n === 'sistema' ? 'sistema:' : 'semilla:') + seed : null;
    if (!k) return null;
    const t = now();
    // landmark y museum traen el nombre del hito o del museo, no el del planeta
    const propio = n !== 'landmark' && n !== 'museum';
    const nom = propio ? d.name ?? d.nombre : null, tip = propio ? d.type ?? d.tipo : null;
    const inf = { ...(planetasInfo[k] || {}) };
    const extra = typeof o.infoPlaneta === 'function' ? seguro(o.infoPlaneta, k, n, d) : null;
    if (esObj(extra)) for (const [c, v] of Object.entries(extra)) if (v != null && v !== '') inf[c] = v;
    let e = st.diario.find((x) => x.k === k), nueva = false;
    if (!e) {
      const procedural = pid == null || pid === '';
      e = sanearEntrada({ k, id: pid ?? null, clase: n === 'sistema' ? 'sistema' : '', tono: d.tono ?? inf.tono ?? null, nombre: nom ?? inf.nombre ?? (procedural ? `${T('diario.procedural')} ${seed}` : k),
        tipo: tip ?? inf.tipo ?? '', sistema: d.system ?? d.sistema ?? inf.sistema ?? (procedural && n !== 'sistema' ? 'procedural' : ''),
        semilla: seed ?? inf.semilla ?? null, designacion: d.designation ?? d.designacion ?? '', anillos: d.rings ?? inf.anillos ?? false,
        rumbo: d.rumbo ?? inf.rumbo ?? null, primera: t, ultima: t });
      st.diario.unshift(e); nueva = true;
      if (st.diario.length > MAXDIARIO) st.diario.sort((x, y) => y.ultima - x.ultima).length = MAXDIARIO;
    } else {
      if (!e.tipo && tip) e.tipo = String(tip).slice(0, 60);
      if (e.semilla == null && seed != null && seed !== '') e.semilla = String(seed);
      if (nom && (e.nombre === e.k || e.nombre === e.id)) e.nombre = String(nom).slice(0, 80);
      if (!e.designacion && (d.designation || d.designacion)) e.designacion = String(d.designation || d.designacion).slice(0, 40);
      if (d.rumbo != null && d.rumbo !== '') e.rumbo = String(d.rumbo).slice(0, 60);
    }
    const ult = e.historial[e.historial.length - 1];
    if (!(ult && ult.a === a && t - ult.t < 45000)) {
      if (a === 'orbita' || a === 'sistema' || a === 'atlas') e.visitas++; else if (a === 'aterrizaje') e.aterrizajes++; else if (a === 'escaneo') e.escaneos++; else if (a === 'museo') e.museos++;
      e.historial.push({ t, a }); if (e.historial.length > MAXHIST) e.historial.splice(0, e.historial.length - MAXHIST);
    }
    if (a === 'hito' && d.id != null) { const h = String(d.name ?? d.id).slice(0, 60); if (!e.hitos.includes(h) && e.hitos.length < 40) e.hitos.push(h); }
    e.ultima = t;
    return nueva ? e : null;
  }

  /* ── eventos ── */
  const recientes = new Map();
  let profundidad = 0;
  function track(nombre, detalle) {
    if (destruido) return [];
    const n = nombreEvento(nombre); if (!n) return [];
    let d = esObj(detalle) ? { ...detalle } : detalle == null ? {} : { valor: detalle };
    if (o.transformar) {
      const f = typeof o.transformar === 'function' ? (x) => o.transformar(n, x) : o.transformar[n];
      if (f) { const r = seguro(f, d); if (r === false) return []; if (esObj(r)) d = r; }
    }
    if (n === 'pause') pausado = !!d.paused;
    if (n === 'audio') mudoBus = !!d.muted;
    if (n !== 'tiempo' && o.dedupeMs > 0) {
      const k = [n, idEvento(n, d), d.id, d.name, d.accion ?? d.action, d.phase ?? d.fase, d.evento].map((x) => (x == null || typeof x === 'object' ? '' : String(x))).join('|');
      const t = perf();
      if (t - (recientes.get(k) ?? -1e12) < o.dedupeMs) return [];
      recientes.set(k, t); if (recientes.size > 300) recientes.clear();
    }
    if (profundidad > 6) return [];
    profundidad++;
    const cambios = [];
    try {
      registrar(n, d);
      const nueva = anotarDiario(n, d);
      if (nueva) { cambios.push({ tipo: 'diario', entrada: nueva }); anunciar({ tipo: 'diario', entrada: nueva }); }
      // ctx.veces(evento, id): cuántas veces ha llegado ese evento con ese id (contando el actual)
      const ctx = { fecha: new Date(now()), evento: n, api, veces: (e, id) => st.ev[nombreEvento(e)]?.ids?.[String(id)] || 0 };
      for (const c of [...(indice.get(n) || []), ...(indice.get('*') || [])]) {
        if (hecho(c)) continue;
        if (c.orden && !pasosPrevios(c)) continue;
        if (c.donde) { let ok = false; try { ok = !!c.donde(d, ctx); } catch { ok = false; } if (!ok) continue; }
        if (!sumar(c, d)) continue;
        if (completo(c)) completar(c, cambios);
        else for (const f of oy.progress) seguro(f, { id: c.id, tipo: c.tipo, progreso: progreso(c), objetivo: objetivo(c) });
      }
      st.ultima = now();
    } finally { profundidad--; }
    for (const f of oy.event) seguro(f, n, d);
    if (cambios.length) guardarYa(); else guardarLuego();
    if (n !== 'tiempo' || cambios.length) cambio();   // el reloj no repinta la interfaz cada 15 s
    return cambios;
  }

  function completar(c, cambios = []) {
    const t = now();
    if (c.tipo === 'logro') {
      if (st.u[c.id]) return;
      st.u[c.id] = t;
      const it = infoLogro(c.def);
      cambios.push({ tipo: 'logro', item: it });
      anunciar({ tipo: 'logro', item: it });
      for (const f of oy.unlock) seguro(f, it);
      emitir('achievement', { id: it.id, name: it.nombre, reward: it.recompensas.map((r) => r.id) });
      track('achievement', { id: c.id, categoria: c.def.categoria });
      revisarMetas(cambios);
      return;
    }
    const s = st.c[c.id] || (st.c[c.id] = { p: objetivo(c) });
    if (s.d) return;
    s.d = t;
    const m = c.mision;
    const terminada = pasosDe(m).every((x) => hecho(x.c));
    const im = infoMision(m), ip = { id: c.def.id ?? c.i, texto: txd(c.def, 'texto', idPaso(m, c.def, c.i)) };
    emitir('mission', { id: m.id, step: ip.id, done: terminada });
    if (terminada && !st.m[m.id]) {
      st.m[m.id] = t; im.fecha = t;
      cambios.push({ tipo: 'mision', item: im });
      anunciar({ tipo: 'mision', item: im });
      for (const f of oy.mission) seguro(f, { ...im, paso: ip, completada: true });
      if (st.pin === m.id) st.pin = null;
      track('mission', { id: m.id });
      revisarMetas(cambios);
    } else {
      const sig = pasosDe(m).find((x) => !hecho(x.c));
      cambios.push({ tipo: 'paso', item: im, paso: ip });
      if (!c.def.discreto) anunciar({ tipo: 'paso', item: im, paso: ip, siguiente: sig ? txd(sig.p, 'texto', idPaso(m, sig.p, sig.i)) : '' });
      for (const f of oy.mission) seguro(f, { ...im, paso: ip, completada: false });
    }
  }
  function revisarMetas(cambios) {
    for (const c of conds) if (c.requiere && !hecho(c) && completo(c)) completar(c, cambios);
  }
  // avisos acumulados: con dos logros o más sale un único aviso agrupado
  function vaciarLote(l, agrupar = true) {
    if (!l.length) return;
    const ls = l.filter((a) => a.tipo === 'logro');
    if (!agrupar || ls.length < 2) { l.forEach(mostrar); return; }
    mostrar({ tipo: 'varios', items: ls, resto: l.length - ls.length });
  }
  function agrupando(fn, agrupar = true) {
    if (lote) { fn(); return; }
    lote = [];
    try { fn(); } finally { const l = lote; lote = null; vaciarLote(l, agrupar); }
  }
  function reevaluar({ agrupar = true } = {}) {
    agrupando(() => {
      for (let v = 0; v < 5; v++) {
        let alguno = false;
        for (const c of conds) { if (hecho(c) || (c.orden && !pasosPrevios(c)) || !completo(c)) continue; completar(c, []); alguno = true; }
        if (!alguno) break;
      }
    }, agrupar);
  }

  /* ── información para la interfaz ── */
  const colorCat = (id) => defs.categorias.get(id)?.color || null;
  const tipoNombre = (t) => (t ? tx(defs.tipos?.[norm(t)] ?? defs.tipos?.[t]) || String(t) : '');
  function recompensasDe(d) {
    return [].concat(d?.recompensa ?? d?.recompensas ?? []).map((r) => (esObj(r) ? r.id : String(r))).map((id) => defs.desbloqueables.get(id)).filter(Boolean);
  }
  const infoDesbloqueable = (u) => u && ({ id: u.id, tipo: u.tipo, nombre: txd(u, 'nombre'), descripcion: txd(u, 'descripcion'), paleta: u.paleta || null, css: u.css || null, terminal: u.terminal || null });
  const infoLogro = (d) => ({ tipo: 'logro', id: d.id, nombre: txd(d, 'nombre'), descripcion: txd(d, 'descripcion'), frase: txd(d, 'frase'), pista: txd(d, 'pista'), icono: d.icono || 'estrella', bonus: !!d.bonus,
    categoria: d.categoria || null, color: colorCat(d.categoria), puntos: num(d.puntos, 10), oculto: !!d.oculto, fecha: st.u[d.id] || null,
    recompensas: recompensasDe(d).map(infoDesbloqueable) });
  const infoMision = (m) => ({ tipo: 'mision', id: m.id, nombre: txd(m, 'nombre'), descripcion: txd(m, 'descripcion'), lugar: txd(m, 'lugar'), duracion: txd(m, 'duracion'), cierre: txd(m, 'cierre'), icono: m.icono || 'brujula',
    color: m.color || null, puntos: num(m.puntos, 0), fecha: st.m[m.id] || null, recompensas: recompensasDe(m).map(infoDesbloqueable) });
  function fuentes(id) {
    const r = [];
    for (const d of defs.logros.values()) if (recompensasDe(d).some((u) => u.id === id)) r.push({ tipo: 'logro', id: d.id, def: d });
    for (const m of defs.misiones.values()) if (recompensasDe(m).some((u) => u.id === id)) r.push({ tipo: 'mision', id: m.id, def: m });
    return r;
  }
  function desbloqueado(id) {
    const u = defs.desbloqueables.get(id); if (!u) return false;
    if (u.porDefecto) return true;
    return fuentes(id).some((f) => (f.tipo === 'logro' ? st.u[f.id] : st.m[f.id]));
  }
  function equipado(slot) {
    const id = st.hangar[slot];
    if (id && defs.desbloqueables.get(id)?.tipo === slot && desbloqueado(id)) return defs.desbloqueables.get(id);
    return [...defs.desbloqueables.values()].find((u) => u.tipo === slot && u.porDefecto) || null;
  }
  function resumen() {
    const todos = [...defs.logros.values()], ls = todos.filter((d) => !d.bonus), ms = [...defs.misiones.values()];
    const okL = ls.filter((d) => st.u[d.id]), okM = ms.filter((m) => st.m[m.id]);
    const puntos = todos.reduce((a, d) => a + (st.u[d.id] ? num(d.puntos, 10) : 0), 0) + okM.reduce((a, m) => a + num(m.puntos, 0), 0);
    const total = ls.reduce((a, d) => a + num(d.puntos, 10), 0) + ms.reduce((a, m) => a + num(m.puntos, 0), 0);
    const rangos = (defs.rangos.length ? defs.rangos : [{ min: 0, nombre: 'Tripulante' }]).slice().sort((a, b) => a.min - b.min);
    let i = 0; for (let k = 0; k < rangos.length; k++) if (puntos >= rangos[k].min) i = k;
    const rango = rangos[i], sig = rangos[i + 1] || null;
    return { logros: okL.length, totalLogros: ls.length, misiones: okM.length, totalMisiones: ms.length, puntos, totalPuntos: total,
      porcentaje: ls.length ? okL.length / ls.length : 0, rango: { ...rango, nombre: tx(rango.nombre) }, siguiente: sig ? { ...sig, nombre: tx(sig.nombre) } : null,
      progresoRango: sig ? (puntos - rango.min) / Math.max(1, sig.min - rango.min) : 1 };
  }
  function misionActual() {
    const ms = [...defs.misiones.values()].filter((m) => !st.m[m.id]);
    if (st.pin) { const p = ms.find((m) => m.id === st.pin); if (p) return p; }
    return ms.find((m) => pasosDe(m).some((x) => hecho(x.c))) || ms[0] || null;
  }
  function stats() {
    const ev = (n) => st.ev[n] || { n: 0, ids: {} };
    const salas = catalogo('@salas'); const vis = new Set(Object.keys(ev('room').ids).map(norm));
    return { segundos: st.segundos, dias: st.dias.length, desde: st.creado, salas: salas.filter((s) => vis.has(norm(s))).length, totalSalas: salas.length,
      entradas: Object.keys(ev('post').ids).length, ordenes: ev('command').n, planetas: st.diario.filter((e) => e.clase !== 'sistema').length, aterrizajes: ev('land').n, saltos: ev('jump').n,
      objetos: Object.keys(ev('item').ids).length, partidas: ev('arcade').n, record: ev('arcade').max || 0, semillas: st.diario.filter((e) => e.semilla != null).length,
      sistemas: st.diario.filter((e) => e.clase === 'sistema').length, mundos: st.diario.filter((e) => e.clase !== 'sistema').length };
  }

  /* ── avisos y sonido ── */
  const sinMovimiento = () => !!win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !!(typeof o.calma === 'function' && seguro(o.calma));
  let avisos = null, retenidos = false; const mudos = new Set();
  const sonar = crearSonido();
  function anunciar(a) { if (lote) { lote.push(a); return; } mostrar(a); }
  function mostrar(a) {
    // opciones.avisos.diario: false (sin aviso) o fn(entrada, texto) para mandarlo a otro sitio (p. ej. M.hud.toast)
    if (a.tipo === 'diario' && typeof o.avisos?.diario === 'function') { seguro(o.avisos.diario, { ...a.entrada }, T('aviso.diario.titulo', { nombre: a.entrada.nombre })); return; }
    if (a.tipo !== 'diario' || o.avisos?.diario !== false) { if (retenidos) mudos.add(a.tipo); else sonar(a.tipo); }
    if (!avisos) return;
    const v = vistaAviso(a); if (v) avisos.mostrar(v);
  }
  // hold(true): los avisos (y su sonido) esperan; hold(false): salen todos, con un solo toque de sonido
  function retener(v) {
    retenidos = !!v;
    if (!retenidos && mudos.size) { sonar(['mision', 'logro', 'varios', 'paso'].find((t) => mudos.has(t)) || [...mudos][0]); mudos.clear(); }
    avisos?.retener(retenidos);
  }
  function vistaAviso(a) {
    const rec = (lista) => ['casco', 'hud'].map((tipo) => { const l = (lista || []).filter((u) => u.tipo === tipo); return l.length ? T('aviso.recompensa.' + tipo, { lista: l.map((u) => u.nombre).join(', ') }) : ''; }).filter(Boolean).join('. ');
    if (a.tipo === 'logro') { const it = a.item; return { tipo: 'logro', icono: it.icono, color: it.color, eyebrow: T('aviso.logro'), titulo: it.nombre, texto: it.frase || it.descripcion, extra: rec(it.recompensas), abrir: () => tableroActivo?.ask('logros', it.id) }; }
    if (a.tipo === 'mision') { const it = a.item; return { tipo: 'mision', icono: it.icono, color: it.color, eyebrow: T('aviso.mision'), titulo: it.nombre, texto: it.cierre || it.descripcion, extra: rec(it.recompensas), abrir: () => tableroActivo?.ask('misiones', it.id) }; }
    if (a.tipo === 'paso') return { tipo: 'paso', icono: 'check', color: a.item.color, eyebrow: T('aviso.paso', { mision: a.item.nombre }), titulo: a.paso.texto, texto: a.siguiente ? T('aviso.siguiente', { paso: a.siguiente }) : '', abrir: () => tableroActivo?.ask('misiones', a.item.id) };
    if (a.tipo === 'diario') {
      if (o.avisos?.diario === false) return null;
      const e = a.entrada; const det = [tipoNombre(e.tipo), e.semilla != null ? `${T('diario.semilla').toLowerCase()} ${e.semilla}` : ''].filter(Boolean).join(' · ');
      return { tipo: 'diario', icono: e.clase === 'sistema' ? 'estrella' : e.semilla != null && !e.id ? 'semilla' : 'planeta', color: `hsl(${tono(e)} 80% 72%)`, eyebrow: T('aviso.diario'), titulo: T('aviso.diario.titulo', { nombre: e.nombre }), texto: det, abrir: () => tableroActivo?.ask('diario', e.k) };
    }
    if (a.tipo === 'varios' && a.items) { const n = a.items.length; if (!n) return null; return { tipo: 'varios', icono: 'trofeo', eyebrow: T('aviso.varios'), titulo: Tn('nuevos', n), texto: a.items.slice(0, 4).map((x) => x.item.nombre).join(' · ') + (n > 4 ? '…' : ''), abrir: () => tableroActivo?.ask('logros') }; }
    if (a.titulo) return { tipo: a.tipo || 'info', icono: a.icono || 'chispa', color: a.color, eyebrow: a.eyebrow || '', titulo: a.titulo, texto: a.texto || '', extra: a.extra || '', ms: a.ms, abrir: a.abrir };
    return null;
  }
  function crearAvisos(op = {}) {
    if (!doc) return null;
    inyectarCSS(doc);
    const cont = doc.createElement('div'); cont.className = 'lg-avisos';
    const vivo = doc.createElement('div'); vivo.className = 'lg-sr'; vivo.setAttribute('role', 'status'); vivo.setAttribute('aria-live', 'polite');
    const padre = op.contenedor || doc.body;
    if (!padre) return null;
    padre.append(cont, vivo);
    const cola = []; let visibles = 0, retenido = false; const max = op.max || 2;
    function bombear() {
      if (retenido) return;
      if (cola.length > 5) { const sobra = cola.splice(3); cola.push({ tipo: 'info', icono: 'trofeo', eyebrow: T('aviso.varios'), titulo: `+${sobra.length}`, texto: sobra.map((s) => s.titulo).slice(0, 4).join(' · '), abrir: () => tableroActivo?.ask() }); }
      while (visibles < max && cola.length) crear(cola.shift());
    }
    function crear(a) {
      const el = doc.createElement('div');
      el.className = `lg-aviso is-${a.tipo}${sinMovimiento() ? ' lg-calma' : ''}`; el.setAttribute('role', 'group');
      if (a.color) el.style.setProperty('--lg-c', a.color);
      const ms = duracionAviso(a), atajo = !!doc.pointerLockElement && tableroActivo?.tecla;   // sin puntero, la × no sirve: se enseña la tecla
      el.style.setProperty('--lg-ms', ms + 'ms');
      el.innerHTML = `<div class="lg-ico">${svg(a.icono)}</div><div class="lg-aviso-t"><div class="lg-eb">${esc(a.eyebrow)}</div><b>${esc(a.titulo)}</b>${a.texto ? `<p>${esc(a.texto)}</p>` : ''}${a.extra ? `<p class="lg-aviso-extra">${esc(a.extra)}</p>` : ''}</div>${atajo ? `<kbd class="lg-kbd">${esc(atajo)}</kbd>` : `<button type="button" class="lg-x" aria-label="${esc(T('aviso.cerrar'))}">×</button>`}<i class="lg-t" aria-hidden="true"></i>`;
      el.querySelector('.lg-t').addEventListener('animationend', () => cerrar(el));
      el.querySelector('.lg-x')?.addEventListener('click', (ev) => { ev.stopPropagation(); cerrar(el); });
      el.addEventListener('click', () => { if (a.abrir) seguro(a.abrir); cerrar(el); });
      cont.appendChild(el); visibles++;
      vivo.textContent = [a.eyebrow, a.titulo, a.texto].filter(Boolean).join('. ');
      // sin animaciones (reduced motion), el temporizador lo lleva JS
      if (sinMovimiento()) setTimeout(() => cerrar(el), ms);
    }
    function cerrar(el) { if (el.dataset.out) return; el.dataset.out = '1'; el.classList.add('is-sale'); setTimeout(() => { el.remove(); visibles--; bombear(); }, 330); }
    return { el: cont, mostrar(a) { cola.push(a); bombear(); }, retener(v) { retenido = !!v; bombear(); }, dispose() { cont.remove(); vivo.remove(); } };
  }
  function crearSonido() {
    let ctx = null, salida = null, fallo = false;
    const NOTAS = { logro: [[784, 0], [1175, 0.09], [1568, 0.19]], mision: [[523.3, 0], [659.3, 0.1], [784, 0.2], [1046.5, 0.32]], paso: [[880, 0], [1318.5, 0.11]],
      diario: [[392, 0], [587.3, 0.13]], varios: [[659.3, 0], [987.8, 0.1], [1318.5, 0.2]], info: [[740, 0]] };
    const activo = () => {
      if (!o.sonido || mudoBus) return false;
      if (typeof o.sonido === 'function') return !!seguro(o.sonido);
      if (esObj(o.sonido) && typeof o.sonido.activo === 'function') return !!seguro(o.sonido.activo);
      return true;
    };
    const contexto = () => {
      if (ctx || fallo || !win) return ctx;
      try {
        const A = o.audio;
        ctx = A?.context?.() || null;
        if (ctx) salida = A.bus?.('efectos') || ctx.destination;
        else { const AC = win.AudioContext || win.webkitAudioContext; if (!AC) { fallo = true; return null; } ctx = new AC(); salida = ctx.destination; }
      } catch { fallo = true; ctx = null; }
      return ctx;
    };
    let ultimo = -1e9;
    return function sonar(tipo) {
      if (!activo()) return;
      if (perf() - ultimo < 260) return;   // varios avisos seguidos: una sola campanita
      ultimo = perf();
      const c = contexto(); if (!c) return;
      if (c.state === 'suspended') { try { c.resume?.(); } catch { /* sin gesto aún */ } return; }
      if (c.state !== 'running') return;
      try {
        const vol = esObj(o.sonido) && Number.isFinite(o.sonido.volumen) ? o.sonido.volumen : 0.05;
        const t0 = c.currentTime + 0.02, bus = c.createGain(); bus.gain.value = vol; bus.connect(salida || c.destination);
        for (const [f, dt] of NOTAS[tipo] || NOTAS.info) {
          const t = t0 + dt, g = c.createGain();
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0006, t + 1.5);
          const a = c.createOscillator(); a.type = 'sine'; a.frequency.value = f;
          const b = c.createOscillator(); b.type = 'triangle'; b.frequency.value = f * 2.005; const gb = c.createGain(); gb.gain.value = 0.12;
          a.connect(g); b.connect(gb); gb.connect(g); g.connect(bus);
          a.start(t); b.start(t); a.stop(t + 1.6); b.stop(t + 1.6);
        }
        setTimeout(() => { try { bus.disconnect(); } catch { /* ya desconectado */ } }, 2600);
      } catch { /* audio no disponible */ }
    };
  }

  /* ── tablero holográfico ── */
  const tono = (e) => {
    if (Number.isFinite(e.tono)) return e.tono;
    const inf = planetasInfo[e.k]; if (inf?.tono != null && Number.isFinite(+inf.tono)) return +inf.tono;
    const t = norm(`${e.tipo} ${e.k}`); for (const [k, h] of TONO_TIPO) if (t.includes(k)) return h;
    return hash(e.semilla ?? e.k) % 360;
  };
  function htmlMiniHud(u) {
    const v = u.css || {};
    const g = v['--glow'] || '#7fd6ff', a = v['--accent'] || '#b59bff';
    return `<div class="lg-minihud" style="--p:${esc(v['--panel-denso'] || 'rgba(18,12,36,.9)')};--l:${esc(v['--line'] || 'rgba(170,140,255,.28)')};--tx:${esc(v['--text'] || '#e9e2ff')};--mu:${esc(v['--muted'] || '#a99cd6')};--a:${esc(a)};--g:${esc(g)};--g2:${esc(hexA(a, 0.22))}"><span>${esc(T('hud.muestra.sitio'))}</span><b>${esc(T('hud.muestra.sala'))}</b><i></i><em>${esc(T('hud.muestra.tecla'))}</em></div>`;
  }
  function crearTablero(contenedor, op = {}) {
    if (!doc) return null;
    inyectarCSS(doc);
    const tecla = op.tecla === undefined ? 'KeyL' : op.tecla, letra = tecla ? String(tecla).replace(/^Key/, '') : '';
    const raiz = doc.createElement('div');
    raiz.className = 'lg-tablero'; raiz.hidden = true;
    raiz.setAttribute('role', 'dialog'); raiz.setAttribute('aria-modal', 'true'); raiz.setAttribute('aria-labelledby', uid + '-t');
    raiz.innerHTML = `<div class="lg-fondo" data-cerrar=""></div><div class="lg-holo" tabindex="-1"><div class="lg-scan" aria-hidden="true"></div><header class="lg-cab"></header><nav class="lg-tabs" role="tablist"></nav><div class="lg-cuerpo" role="tabpanel" tabindex="0"></div><footer class="lg-pie"></footer></div><div class="lg-proy" aria-hidden="true"></div>`;
    (contenedor || doc.body).appendChild(raiz);
    const holo = raiz.querySelector('.lg-holo'), cab = raiz.querySelector('.lg-cab'), tabs = raiz.querySelector('.lg-tabs'), cuerpo = raiz.querySelector('.lg-cuerpo'), piePag = raiz.querySelector('.lg-pie');
    let tab = PESTANAS.includes(op.pestana) ? op.pestana : 'misiones', abierto = false, foco = null, filtroCat = 'todas', soloPendientes = false, filtroDiario = 'todos', borrarHasta = 0, notaT = null, notaPend = null, rutaX = null;
    const cuadernos = new Set();   // entradas del diario con el cuaderno desplegado

    const nuevosHangar = () => [...defs.desbloqueables.values()].some((u) => !u.porDefecto && desbloqueado(u.id) && !st.hangar.vistos.includes(u.id));
    function marcarVistos() {
      const n = [...defs.desbloqueables.values()].filter((u) => !u.porDefecto && desbloqueado(u.id) && !st.hangar.vistos.includes(u.id)).map((u) => u.id);
      if (n.length) { st.hangar.vistos.push(...n); guardarLuego(); }
    }
    function htmlCabecera() {
      const r = resumen(); const C = 2 * Math.PI * 36;
      return `<div class="lg-anillo" aria-hidden="true"><svg viewBox="0 0 84 84"><defs><linearGradient id="${uid}-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--lg-accent)"/><stop offset="1" style="stop-color:var(--lg-glow)"/></linearGradient></defs><circle class="lg-a-f" cx="42" cy="42" r="36"/>${r.porcentaje > 0 ? `<circle class="lg-a-v" cx="42" cy="42" r="36" stroke="url(#${uid}-g)" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - r.porcentaje)).toFixed(1)}"/>` : ''}</svg><b>${Math.round(r.porcentaje * 100)} %</b></div>
<div><div class="lg-eb">${esc(T('tablero.eyebrow'))}</div><h2 id="${uid}-t">${esc(T('tablero.titulo'))}</h2><div class="lg-meta"><span class="lg-chip">${svg('insignia')}<span class="lg-sr">${esc(T('rango'))}: </span>${esc(r.rango.nombre)}</span><span>${esc(T('puntos', { n: entero(r.puntos) }))}</span><span>${esc(T('resumen', { a: r.logros, b: r.totalLogros }))}</span><span>${esc(T('resumen.misiones', { a: r.misiones, b: r.totalMisiones }))}</span></div>
<div class="lg-sig" aria-hidden="true"><i style="width:${Math.round(Math.min(1, r.progresoRango) * 100)}%"></i></div><div class="lg-sig-t">${esc(r.siguiente ? T('rango.siguiente', { n: entero(r.siguiente.min - r.puntos), rango: r.siguiente.nombre }) : T('rango.max'))}</div></div>
<button type="button" class="lg-x" data-cerrar="" aria-label="${esc(T('tablero.cerrar'))}">×</button>`;
    }
    function pintarTabs() {
      tabs.setAttribute('aria-label', T('tablero.titulo'));
      tabs.innerHTML = PESTANAS.map((p) => `<button type="button" role="tab" id="${uid}-tab-${p}" aria-selected="${p === tab}" aria-controls="${uid}-panel" tabindex="${p === tab ? 0 : -1}" data-tab="${p}">${esc(T('tab.' + p))}${p === 'hangar' && nuevosHangar() ? `<span class="lg-dot"></span><span class="lg-sr"> (${esc(T('hangar.nuevo'))})</span>` : ''}</button>`).join('');
      cuerpo.id = uid + '-panel'; cuerpo.setAttribute('aria-labelledby', `${uid}-tab-${tab}`);
      piePag.innerHTML = `<span>${letra ? `<kbd class="lg-kbd">${esc(letra)}</kbd> ` : ''}<kbd class="lg-kbd">Esc</kbd> ${esc(T('tablero.pie'))}</span><span>${esc(T('tablero.guardado'))}</span>`;
    }
    const vacio = (icono, texto) => `<div class="lg-vacio">${svg(icono)}<p>${esc(texto)}</p></div>`;
    const formatoProgreso = (d, pr, ob) => (d.formato === 'tiempo' ? `${Math.floor(pr / 60)} / ${Math.floor(ob / 60)} min` : `${entero(pr)} / ${entero(ob)}`);
    const premios = (lista) => lista.map((u) => `<span class="lg-premio">${svg(u.tipo === 'casco' ? 'nave' : 'hud')}${esc(txd(u, 'nombre'))}</span>`).join('');

    function htmlLogro(d) {
      const c = porId.get(d.id), ok = !!st.u[d.id], oculto = !!d.oculto && !ok;
      const color = colorCat(d.categoria) || 'var(--lg-accent)';
      const ob = c ? objetivo(c) : 1, pr = Math.min(progreso(c), ob);
      const pie = ok ? `<span>${esc(T('logro.conseguido', { fecha: fechaCorta(st.u[d.id]) }))}</span>`
        : ob > 1 && !oculto ? `<span class="lg-barra" role="progressbar" aria-label="${esc(txd(d, 'nombre'))}" aria-valuemin="0" aria-valuemax="${ob}" aria-valuenow="${Math.round(pr)}"><i style="width:${((pr / ob) * 100).toFixed(1)}%"></i></span><span>${esc(formatoProgreso(d, pr, ob))}</span>` : '';
      const rs = recompensasDe(d), frase = ok && d.frase ? `<p class="lg-frase">${esc(txd(d, 'frase'))}</p>` : '';
      return `<article class="lg-logro${ok ? ' is-ok' : ''}${oculto ? ' is-oculto' : ''}" id="${esc(uid + '-' + d.id)}" style="--lg-c:${esc(color)}"><div class="lg-ico">${svg(oculto ? 'ojo' : d.icono)}</div><div><h3>${esc(oculto ? T('logro.oculto') : txd(d, 'nombre'))}</h3><p>${esc(oculto ? txd(d, 'pista') || '…' : txd(d, 'descripcion'))}</p>${frase}${rs.length && !oculto ? premios(rs) : ''}<div class="lg-pie-l">${pie}<span class="lg-pts">${d.bonus ? `${esc(T('logro.extra'))} · ` : ''}✦ ${num(d.puntos, 10)}</span></div></div></article>`;
    }
    function htmlMision(m, actual) {
      const pasos = pasosDe(m), hechos = pasos.filter((x) => hecho(x.c)).length, ok = !!st.m[m.id];
      const estado = ok ? 'completada' : hechos ? 'encurso' : 'nueva';
      const sig = pasos.find((x) => !hecho(x.c)), fijada = !ok && actual?.id === m.id;
      const li = pasos.map((x) => {
        const h = hecho(x.c), cur = !ok && x === sig, ob = objetivo(x.c), pr = Math.min(progreso(x.c), ob);
        return `<li class="${h ? 'is-ok' : cur ? 'is-cur' : ''}"><span class="lg-marca" aria-hidden="true">${h ? svg('check') : ''}</span><span>${h ? `<span class="lg-sr">${esc(T('mision.hecho'))} </span>` : ''}${esc(txd(x.p, 'texto', idPaso(m, x.p, x.i)))}${ob > 1 && !h ? `<em>${entero(pr)}/${entero(ob)}</em>` : ''}${cur && x.p.pista ? `<small>${esc(txd(x.p, 'pista', idPaso(m, x.p, x.i)))}</small>` : ''}</span></li>`;
      }).join('');
      const rs = recompensasDe(m), sitio = [txd(m, 'lugar'), txd(m, 'duracion')].filter(Boolean).join(' · ');
      const lado = ok ? `<span class="lg-eb lg-fecha">${esc(fechaCorta(st.m[m.id]))}</span>` : `<button type="button" class="lg-btn${fijada ? ' is-on' : ''}" data-pin="${esc(m.id)}" aria-pressed="${fijada}">${esc(fijada ? T('mision.fijada') : T('mision.fijar'))}</button>`;
      return `<article class="lg-mision is-${estado}${fijada ? ' is-fijada' : ''}" id="${esc(uid + '-' + m.id)}" style="--lg-c:${esc(m.color || 'var(--lg-accent)')}"><header><div class="lg-ico">${svg(m.icono || 'brujula')}</div><div><div class="lg-eb">${esc(T('mision.' + estado))} · ${esc(T('mision.pasos', { a: hechos, b: pasos.length }))}</div><h3>${esc(txd(m, 'nombre'))}</h3><p>${esc(txd(m, 'descripcion'))}</p>${sitio ? `<div class="lg-sitio">${esc(sitio)}</div>` : ''}</div>${lado}</header><ol class="lg-pasos">${li}</ol>${ok && m.cierre ? `<p class="lg-cierre">${esc(txd(m, 'cierre'))}</p>` : ''}${rs.length || m.puntos ? `<footer>${premios(rs)}${m.puntos ? `<span class="lg-pts">✦ ${num(m.puntos)}</span>` : ''}</footer>` : ''}</article>`;
    }
    const cuenta = (n, k) => (n ? Tn(k, n) : '');
    const actividad = (e) => [cuenta(e.visitas, e.clase === 'sistema' ? 'visitas' : 'orbitas'), cuenta(e.aterrizajes, 'aterrizajes'), cuenta(e.escaneos, 'escaneos'), cuenta(e.museos, 'museos'), cuenta(e.hitos.length, 'hitos')].filter(Boolean).join(' · ') || '—';
    const conFE = (t) => `${esc(fecha(t))} <small>${esc(T('diario.fe', { fe: estelar(t) }))}</small>`;
    const orbe = (e) => { const h = tono(e); return `<span class="lg-orbe${e.clase === 'sistema' ? ' is-estrella' : e.anillos ? ' is-anillo' : ''}" style="--h:${Math.round(h)}" aria-hidden="true"></span>`; };
    const puedeRumbo = (e) => !!(op.rumbo?.ir && (typeof op.rumbo.puede !== 'function' || seguro(op.rumbo.puede, e)));
    const idEntrada = (k) => `${uid}-d-${hash(k).toString(36)}`;
    function htmlEntrada(e) {
      const sis = e.clase === 'sistema' ? '' : tx(defs.sistemas?.[e.sistema] || e.sistema);
      const sub = [tipoNombre(e.tipo), sis, e.designacion].filter(Boolean).join(' · '), idn = idEntrada(e.k) + '-n', ab = cuadernos.has(e.k);
      const hist = e.historial.length > 1 ? `<details class="lg-historial" data-cuaderno="${esc(e.k)}"${ab ? ' open' : ''}><summary>${esc(T('diario.cuaderno'))}</summary><ol>${[...e.historial].reverse().map((h) => `<li><time datetime="${new Date(h.t).toISOString()}">${esc(fecha(h.t))}</time>${esc(T('a.' + h.a))}</li>`).join('')}</ol></details>` : '';
      return `<article class="lg-entrada" id="${idEntrada(e.k)}" style="--lg-c:hsl(${Math.round(tono(e))} 80% 72%)">${orbe(e)}<div style="min-width:0"><header><h3>${esc(e.nombre)}</h3>${sub ? `<span class="lg-sub">${esc(sub)}</span>` : ''}</header>
<dl class="lg-datos"><div><dt>${esc(T('diario.primera'))}</dt><dd>${conFE(e.primera)}</dd></div>${e.ultima - e.primera > 6e4 ? `<div><dt>${esc(T('diario.ultima'))}</dt><dd>${conFE(e.ultima)}</dd></div>` : ''}<div><dt>${esc(T('diario.actividad'))}</dt><dd>${esc(actividad(e))}</dd></div>${e.semilla != null ? `<div><dt>${esc(T('diario.semilla'))}</dt><dd><code>${esc(e.semilla)}</code> <button type="button" class="lg-mini" data-copiar="${esc(e.semilla)}">${esc(T('diario.copiar'))}</button></dd></div>` : ''}</dl>
${e.hitos.length ? `<p class="lg-resumen" style="margin:10px 0 0">${esc(e.hitos.join(' · '))}</p>` : ''}<label class="lg-nota" for="${idn}"><span>${esc(T('diario.nota'))}</span><textarea id="${idn}" rows="${e.nota.length > 90 ? 3 : 1}" maxlength="600" data-nota="${esc(e.k)}" placeholder="${esc(T('diario.nota.ph'))}">${esc(e.nota)}</textarea></label>${hist}${puedeRumbo(e) ? `<div class="lg-acciones"><button type="button" class="lg-btn" data-rumbo="${esc(e.k)}">${svg('brujula')}${esc(T('diario.rumbo'))}</button></div>` : ''}</div></article>`;
    }
    function htmlRuta() {
      const l = [...st.diario].reverse().sort((a, b) => a.primera - b.primera).slice(-40); if (l.length < 2) return '';
      return `<h3 class="lg-eb">${esc(T('diario.ruta'))}</h3><ol class="lg-ruta" tabindex="-1">${l.map((e) => `<li><button type="button" data-ir="${esc(e.k)}">${orbe(e)}<b>${esc(e.nombre)}</b><small>${esc(fechaMini(e.primera))}</small></button></li>`).join('')}</ol>`;
    }
    function htmlPieza(u) {
      const ok = desbloqueado(u.id), eq = equipado(u.tipo)?.id === u.id, nuevo = ok && !u.porDefecto && !st.hangar.vistos.includes(u.id);
      const f = fuentes(u.id)[0];
      const bloqueo = !f ? '' : f.def.oculto && !st.u[f.id] ? T('hangar.bloqueado.secreto') : T('hangar.bloqueado', { logro: txd(f.def, 'nombre') });
      const prev = u.tipo === 'casco' ? svgNave(u.paleta, `${uid}-n${hash(u.id).toString(36)}`) : htmlMiniHud(u);
      return `<article class="lg-pieza${eq ? ' is-eq' : ''}${ok ? '' : ' is-lock'}"><div class="lg-prev">${prev}</div><div class="lg-pieza-t"><h3>${esc(txd(u, 'nombre'))}${nuevo ? `<span class="lg-chip is-mini">${esc(T('hangar.nuevo'))}</span>` : ''}</h3><p>${esc(txd(u, 'descripcion'))}</p>${ok ? `<button type="button" class="lg-btn${eq ? ' is-on' : ''}" data-equipar="${esc(u.id)}" aria-pressed="${eq}">${esc(eq ? T('hangar.equipado') : T('hangar.equipar.' + u.tipo))}</button>` : `<p class="lg-lock">${svg('llave')}${esc(bloqueo)}</p>`}</div></article>`;
    }
    const VISTAS = {
      misiones() {
        const ms = [...defs.misiones.values()]; if (!ms.length) return vacio('brujula', T('mision.vacio'));
        const act = misionActual(), pend = ms.filter((m) => !st.m[m.id] && m !== act);
        const orden = [...(act ? [act] : []), ...pend, ...ms.filter((m) => st.m[m.id]).sort((a, b) => st.m[b.id] - st.m[a.id])];
        return `${act ? '' : vacio('insignia', T('mision.todas'))}<div class="lg-lista">${orden.map((m) => htmlMision(m, act)).join('')}</div>`;
      },
      logros() {
        const todos = [...defs.logros.values()], cats = [...defs.categorias.values()];
        const hechos = (l) => l.filter((d) => st.u[d.id] && !d.bonus).length, total = (l) => l.filter((d) => !d.bonus).length;
        const chip = (id, nombre, color, lista) => `<button type="button" class="lg-chip-f${filtroCat === id ? ' is-on' : ''}" data-cat="${esc(id)}" aria-pressed="${filtroCat === id}" style="--lg-c:${esc(color)}"><i></i>${esc(nombre)}<span>${hechos(lista)}/${total(lista)}</span></button>`;
        const chips = [chip('todas', T('cat.todas'), 'var(--lg-accent)', todos), ...cats.map((c) => chip(c.id, txd(c, 'nombre'), c.color || 'var(--lg-accent)', todos.filter((d) => d.categoria === c.id))),
          `<button type="button" class="lg-chip-f${soloPendientes ? ' is-on' : ''}" data-pendientes="" aria-pressed="${soloPendientes}">${esc(T('cat.pendientes'))}</button>`].join('');
        const ver = (l) => l.filter((d) => !soloPendientes || !st.u[d.id]);
        const rejilla = (l) => `<div class="lg-rejilla">${l.map(htmlLogro).join('')}</div>`;
        let html = `<div class="lg-filtros" role="group" aria-label="${esc(T('tab.logros'))}">${chips}</div>`;
        if (filtroCat === 'todas') {
          // lo que está a punto de caer, primero (si no se ha pedido otra cosa)
          const cerca = todos.filter((d) => !st.u[d.id] && !d.oculto && !d.bonus).map((d) => { const c = porId.get(d.id), ob = objetivo(c); return { d, f: ob > 1 ? progreso(c) / ob : 0 }; }).filter((x) => x.f >= .4 && x.f < 1).sort((a, b) => b.f - a.f).slice(0, 3).map((x) => x.d);
          const vistos = new Set(cerca.map((d) => d.id)), grupo = (nombre, color, l, n = '') => (l.length ? `<h3 class="lg-grupo" style="--lg-c:${esc(color)}">${esc(nombre)}${n ? `<span>${n}</span>` : ''}</h3>${rejilla(l)}` : '');
          html += grupo(T('logro.cerca'), 'var(--lg-glow)', cerca);
          for (const c of cats) { const l = todos.filter((d) => d.categoria === c.id); html += grupo(txd(c, 'nombre'), c.color || 'var(--lg-accent)', ver(l).filter((d) => !vistos.has(d.id)), `${hechos(l)}/${total(l)}`); }
          const sueltos = ver(todos.filter((d) => !defs.categorias.has(d.categoria) && !vistos.has(d.id))); if (sueltos.length) html += rejilla(sueltos);
          if (soloPendientes && todos.every((d) => st.u[d.id])) html += vacio('trofeo', T('cat.nada'));
        } else { const l = ver(todos.filter((d) => d.categoria === filtroCat)); html += l.length ? rejilla(l) : vacio('trofeo', T('cat.nada')); }
        return html;
      },
      diario() {
        if (!st.diario.length) return vacio('planeta', T('diario.vacio'));
        const s = stats(), GR = { nombre: (e) => e.clase !== 'sistema' && !!e.id, procedurales: (e) => e.clase !== 'sistema' && !e.id, sistemas: (e) => e.clase === 'sistema' };
        const hay = Object.keys(GR).filter((k) => st.diario.some(GR[k])); if (filtroDiario !== 'todos' && !hay.includes(filtroDiario)) filtroDiario = 'todos';
        const f = (id) => `<button type="button" class="lg-chip-f${filtroDiario === id ? ' is-on' : ''}" data-filtro="${id}" aria-pressed="${filtroDiario === id}">${esc(T('diario.' + id))}<span>${id === 'todos' ? st.diario.length : st.diario.filter(GR[id]).length}</span></button>`;
        const lista = [...st.diario].sort((a, b) => b.ultima - a.ultima).filter((e) => filtroDiario === 'todos' || GR[filtroDiario](e));
        const res = [cuenta(s.mundos, 'mundos'), cuenta(s.sistemas, 'estrellas'), cuenta(st.diario.reduce((a, e) => a + e.aterrizajes, 0), 'aterrizajes'), cuenta(s.semillas, 'semillas')].filter(Boolean).join(' · ');
        return `<p class="lg-resumen">${esc(res)}</p>${htmlRuta()}${hay.length > 1 ? `<div class="lg-filtros" role="group" aria-label="${esc(T('tab.diario'))}">${['todos', ...hay].map(f).join('')}</div>` : ''}<div class="lg-lista">${lista.map(htmlEntrada).join('') || vacio('planeta', T('diario.nada'))}</div>`;
      },
      hangar() {
        const sec = (tipo) => { const l = [...defs.desbloqueables.values()].filter((u) => u.tipo === tipo); return l.length ? `<section class="lg-seccion"><h3>${esc(T('hangar.' + tipo))}</h3><div class="lg-rejilla">${l.map(htmlPieza).join('')}</div></section>` : ''; };
        return `<p class="lg-resumen">${esc(T('hangar.ayuda'))}</p>${sec('casco')}${sec('hud')}`;
      },
      registro() {
        const s = stats();
        const filas = [[T('stat.tiempo'), duracion(s.segundos)], [T('stat.dias'), entero(s.dias)], [T('stat.desde'), fechaCorta(s.desde)], s.totalSalas ? [T('stat.salas'), `${s.salas} / ${s.totalSalas}`] : null,
          [T('stat.entradas'), entero(s.entradas)], [T('stat.ordenes'), entero(s.ordenes)], [T('stat.planetas'), entero(s.mundos)], [T('stat.aterrizajes'), entero(s.aterrizajes)], [T('stat.saltos'), entero(s.saltos)],
          [T('stat.objetos'), entero(s.objetos)], [T('stat.partidas'), entero(s.partidas)], [T('stat.record'), entero(s.record)]].filter(Boolean);
        return `<section class="lg-seccion" style="margin:0"><h3>${esc(T('registro.stats'))}</h3></section><dl class="lg-stats">${filas.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
<section class="lg-io"><h3>${esc(T('registro.titulo'))}</h3><p>${esc(T('registro.ayuda'))}</p><div class="lg-acciones"><button type="button" class="lg-btn" data-accion="copiar">${esc(T('registro.exportar'))}</button>${o.descarga !== false ? `<button type="button" class="lg-btn" data-accion="descargar">${esc(T('registro.descargar'))}</button>` : ''}<label class="lg-btn lg-file">${esc(T('registro.archivo'))}<input type="file" id="${uid}-file" accept="application/json,.json,text/plain"></label></div>
<textarea id="${uid}-io" rows="4" spellcheck="false" aria-label="${esc(T('registro.pegar'))}" placeholder="${esc(T('registro.pegar'))}"></textarea><div class="lg-acciones"><button type="button" class="lg-btn" data-accion="importar">${esc(T('registro.importar'))}</button><span class="lg-msg" id="${uid}-msg" role="status"></span></div></section>
<div class="lg-acciones"><button type="button" class="lg-btn lg-btn-peligro" data-accion="borrar">${esc(T('registro.borrar'))}</button></div>`;
      },
    };
    const escSel = (v) => (win.CSS?.escape ? CSS.escape(v) : String(v).replace(/["\\]/g, '\\$&'));
    function claveFoco() {
      const a = doc.activeElement; if (!a || a === holo || !holo.contains(a)) return null;
      if (a.id) return '#' + escSel(a.id);
      const ds = Object.entries(a.dataset || {}); if (!ds.length) return null;
      return ds.map(([k, v]) => `[data-${k}="${escSel(v)}"]`).join('');
    }
    function pintar() {
      const sel = claveFoco(), y = cuerpo.scrollTop, ruta0 = cuerpo.querySelector('.lg-ruta');
      if (ruta0) rutaX = ruta0.scrollLeft;
      // lo que se haya pegado para importar no se pierde al repintar
      const io = doc.getElementById(uid + '-io')?.value, msg = doc.getElementById(uid + '-msg');
      const msgT = msg?.textContent, msgE = msg?.classList.contains('is-error');
      cab.innerHTML = htmlCabecera(); pintarTabs();
      cuerpo.innerHTML = VISTAS[tab]();
      cuerpo.scrollTop = y;
      const ruta = cuerpo.querySelector('.lg-ruta'); if (ruta) ruta.scrollLeft = rutaX ?? ruta.scrollWidth;
      if (io) { const el = doc.getElementById(uid + '-io'); if (el) el.value = io; }
      if (msgT) mensaje(msgT, msgE);
      if (sel) { const el = holo.querySelector(sel); if (el) el.focus({ preventScroll: true }); else holo.focus({ preventScroll: true }); }
    }
    function guardarNota() { if (!notaPend) return; clearTimeout(notaT); nota(notaPend.dataset.nota, notaPend.value); notaPend = null; }
    function irA(p, conFoco = true) {
      if (!PESTANAS.includes(p)) return;
      guardarNota();
      if (tab === 'hangar' && p !== 'hangar') marcarVistos();
      if (p !== tab) rutaX = null;
      tab = p; cuerpo.scrollTop = 0; pintar();
      const b = tabs.querySelector(`[data-tab="${p}"]`);
      if (conFoco) b?.focus({ preventScroll: true });
      if (b && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = b.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2;
    }
    function resaltar(el) {
      if (!el) return;
      el.scrollIntoView({ block: 'center', behavior: sinMovimiento() ? 'auto' : 'smooth' });
      el.classList.remove('is-foco'); void el.offsetWidth; el.classList.add('is-foco');
    }
    function abrir(p, id) {
      if (p && PESTANAS.includes(p)) { if (tab === 'hangar' && p !== 'hangar') marcarVistos(); if (p !== tab) { cuerpo.scrollTop = 0; rutaX = null; } tab = p; }
      if (id != null) { filtroCat = 'todas'; soloPendientes = false; filtroDiario = 'todos'; }
      if (!abierto) {
        abierto = true; pulsado = false; foco = doc.activeElement; raiz.hidden = false;
        raiz.classList.toggle('lg-calma', sinMovimiento());
        raiz.classList.remove('is-sale'); void raiz.offsetWidth; raiz.classList.add('is-entra');
        win.addEventListener('keydown', alTeclado, true);
        if (op.onToggle) seguro(op.onToggle, true);
      }
      pintar();
      holo.focus({ preventScroll: true });
      if (id != null) setTimeout(() => { if (abierto) resaltar(doc.getElementById(tab === 'diario' ? idEntrada(id) : uid + '-' + id)); }, 40);
      return true;
    }
    function cerrar() {
      if (!abierto) return;
      abierto = false; guardarNota(); if (tab === 'hangar') marcarVistos();
      win.removeEventListener('keydown', alTeclado, true);
      raiz.classList.remove('is-entra'); raiz.classList.add('is-sale');
      setTimeout(() => { if (!abierto) { raiz.hidden = true; raiz.classList.remove('is-sale'); cuerpo.replaceChildren(); } }, 230);
      if (foco && typeof foco.focus === 'function' && doc.contains(foco)) foco.focus({ preventScroll: true });
      foco = null;
      if (op.onToggle) seguro(op.onToggle, false);
    }
    const mensaje = (t, error = false) => { const el = doc.getElementById(uid + '-msg'); if (el) { el.textContent = t; el.classList.toggle('is-error', error); } };
    async function copiar(texto, boton, ok, area) {
      try { await navigator.clipboard.writeText(texto); if (boton && ok) { const o0 = boton.textContent; boton.textContent = ok; setTimeout(() => { boton.textContent = o0; }, 1400); } return true; }
      catch {
        // sin permiso de portapapeles (marcos aislados): copia por selección, y si tampoco, queda seleccionado
        const x = area || doc.createElement('textarea'); if (!area) { x.value = texto; x.style.cssText = 'position:fixed;opacity:0'; holo.appendChild(x); }
        x.focus(); x.select(); const hecho2 = !!seguro(() => doc.execCommand('copy'));
        if (!area) { x.remove(); boton?.focus?.({ preventScroll: true }); }
        if (hecho2 && boton && ok) { const o0 = boton.textContent; boton.textContent = ok; setTimeout(() => { boton.textContent = o0; }, 1400); }
        return hecho2;
      }
    }
    function importar(texto) { try { const r = importJSON(texto); mensaje(T('registro.ok', { n: Tn('nuevos', r.nuevos) })); } catch (e) { mensaje(e.message || T('registro.error'), true); } }
    function accion(a, b) {
      const area = doc.getElementById(uid + '-io');
      if (a === 'copiar') { const j = exportJSON(2); if (area) area.value = j; copiar(j, null, null, area).then((ok) => mensaje(ok ? T('registro.copiado') : T('registro.nocopia'), !ok)); }
      else if (a === 'descargar') {
        try { const url = URL.createObjectURL(new Blob([exportJSON(2)], { type: 'application/json' })); const l = doc.createElement('a'); l.href = url; l.download = `malkevnia-logros-${hoyISO()}.json`; doc.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); } catch { /* sin descargas */ }
      } else if (a === 'importar') { const v = area?.value.trim(); if (!v) { mensaje(T('registro.vacio'), true); return; } importar(v); }
      else if (a === 'borrar') {
        if (perf() < borrarHasta) { borrarHasta = 0; reset(); pintar(); mensaje(T('registro.borrado')); return; }
        borrarHasta = perf() + 5000; b.textContent = T('registro.borrar2');
        setTimeout(() => { if (b.isConnected && perf() >= borrarHasta) b.textContent = T('registro.borrar'); }, 5100);
      }
    }
    // Un toque que abre el tablero no debe pulsar lo que aparezca bajo el dedo: solo valen los clics que empiezan aquí (o el teclado).
    let pulsado = false;
    raiz.addEventListener('pointerdown', () => { pulsado = true; }, true);
    raiz.addEventListener('click', (ev) => {
      const vale = pulsado || ev.detail === 0; pulsado = false; if (!vale) return;
      const b = ev.target.closest('[data-tab],[data-pin],[data-equipar],[data-copiar],[data-rumbo],[data-accion],[data-cat],[data-pendientes],[data-filtro],[data-ir],[data-cerrar]');
      if (!b || !raiz.contains(b)) return;
      const d = b.dataset;
      if ('cerrar' in d) return cerrar();
      if (d.tab) return irA(d.tab);
      if (d.cat) { filtroCat = d.cat; return pintar(); }
      if ('pendientes' in d) { soloPendientes = !soloPendientes; return pintar(); }
      if (d.filtro) { filtroDiario = d.filtro; return pintar(); }
      if (d.ir) { if (filtroDiario !== 'todos') { filtroDiario = 'todos'; pintar(); } return resaltar(doc.getElementById(idEntrada(d.ir))); }
      if (d.pin) return pin(d.pin);
      if (d.equipar) return equip(d.equipar);
      if (d.copiar) return copiar(d.copiar, b, T('diario.copiado'));
      // primero se cierra el tablero (devuelve los controles) y luego se viaja
      if (d.rumbo) { const e = st.diario.find((x) => x.k === d.rumbo); if (e && op.rumbo?.ir) { if (op.rumbo.cerrar !== false) cerrar(); seguro(op.rumbo.ir, { ...e }); } return; }
      if (d.accion) return accion(d.accion, b);
    });
    cuerpo.addEventListener('toggle', (ev) => { const k = ev.target?.dataset?.cuaderno; if (k == null) return; if (ev.target.open) cuadernos.add(k); else cuadernos.delete(k); }, true);
    raiz.addEventListener('input', (ev) => {
      const t = ev.target; if (!t.dataset?.nota) return;
      notaPend = t; clearTimeout(notaT); notaT = setTimeout(guardarNota, 350);
    });
    raiz.addEventListener('change', (ev) => {
      const t = ev.target;
      if (t.dataset?.nota) { notaPend = t; guardarNota(); }
      if (t.type === 'file' && t.files?.[0]) {
        const fr = new FileReader();
        fr.onload = () => { const texto = String(fr.result || ''), area = doc.getElementById(uid + '-io'); if (area) area.value = texto; importar(texto); };
        fr.readAsText(t.files[0]); t.value = '';
      }
    });
    // Con el tablero abierto las teclas son suyas aunque el foco se haya perdido. Devuelve true si se queda con la tecla.
    function alTeclado(ev) {
      if (!abierto) return false;
      const t = ev.target, dentro = !!t && holo.contains(t), escribiendo = dentro && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
      const mia = () => { ev.preventDefault(); ev.stopImmediatePropagation(); return true; };
      if (ev.key === 'Escape') { mia(); cerrar(); return true; }
      if (!escribiendo && tecla && ev.code === tecla && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { mia(); if (!ev.repeat) cerrar(); return true; }
      if (dentro && t.getAttribute('role') === 'tab' && ['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(ev.key)) {
        const i = PESTANAS.indexOf(tab), n = PESTANAS.length, j = ev.key === 'Home' ? 0 : ev.key === 'End' ? n - 1 : (i + (ev.key === 'ArrowRight' ? 1 : -1) + n) % n;
        mia(); irA(PESTANAS[j]); return true;
      }
      if (ev.key === 'Tab') {
        const f = [...holo.querySelectorAll('button,summary,a[href],input,textarea,select,[tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.tabIndex >= 0 && x.offsetParent !== null);
        if (f.length) { const a = doc.activeElement, pri = f[0], ult = f[f.length - 1]; if (!holo.contains(a) || a === holo ? true : ev.shiftKey ? a === pri : a === ult) { mia(); (ev.shiftKey ? ult : pri).focus(); return true; } }
      }
      if (!dentro && [' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp'].includes(ev.key)) { mia(); cuerpo.focus({ preventScroll: true }); cuerpo.scrollBy({ top: { ' ': .8, PageDown: .8, PageUp: -.8, ArrowDown: .12, ArrowUp: -.12 }[ev.key] * cuerpo.clientHeight }); return true; }
      ev.stopPropagation();   // las demás teclas no llegan a la nave
      return true;
    }
    // la luz del holograma sigue al puntero (solo ratón)
    let rafT = 0, px = 0, py = 0;
    if (win.matchMedia?.('(hover: hover) and (pointer: fine)').matches && op.luz !== false) raiz.addEventListener('pointermove', (ev) => {
      px = ev.clientX; py = ev.clientY; if (rafT) return;
      rafT = requestAnimationFrame(() => { rafT = 0; const r = holo.getBoundingClientRect(); holo.style.setProperty('--mx', Math.round(px - r.left) + 'px'); holo.style.setProperty('--my', Math.round(py - r.top) + 'px'); });
    });
    const offCambio = onChange(() => {
      if (!abierto) return;
      const a = doc.activeElement;
      if (a && cuerpo.contains(a) && /^(TEXTAREA|INPUT)$/.test(a.tagName)) { cab.innerHTML = htmlCabecera(); return; }
      pintar();
    });
    const t = { el: raiz, tecla: letra, open: abrir, close: cerrar, toggle: (p, id) => (abierto ? cerrar() : abrir(p, id)), get isOpen() { return abierto; }, get tab() { return tab; }, refresh: () => abierto && pintar(), onKey: alTeclado,
      // lo que abren los avisos: solo si la escena lo permite (opciones.puede)
      ask: (p, id) => (abierto || typeof op.puede !== 'function' || seguro(op.puede) ? abrir(p, id) : false),
      dispose() { offCambio(); cerrar(); raiz.remove(); if (tableroActivo === t) tableroActivo = null; } };
    tableroActivo = t;
    return t;
  }

  /* ── rastreador de misión (HUD) ── */
  function crearRastreador(contenedor, op = {}) {
    if (!doc) return null;
    inyectarCSS(doc);
    const el = doc.createElement('button'); el.type = 'button';
    el.className = 'lg-rastreo' + (op.compacto ? ' is-compacto' : '');
    el.addEventListener('click', () => (op.onClick ? seguro(op.onClick) : tableroActivo?.open('misiones', misionActual()?.id)));
    el.addEventListener('mousedown', (e) => e.preventDefault());   // el foco se queda donde estaba: en la nave, un botón enfocado se pulsaría con el espacio
    if (contenedor) contenedor.appendChild(el);
    function pintar() {
      const m = misionActual(), r = resumen();
      if (op.compacto) {
        const pasos = m ? pasosDe(m) : []; const h = pasos.filter((x) => hecho(x.c)).length;
        el.innerHTML = `${svg('trofeo')}<span>${r.logros}/${r.totalLogros}</span>${m ? `<span aria-hidden="true">·</span><span>${esc(txd(m, 'nombre'))} ${h}/${pasos.length}</span>` : ''}${op.tecla ? `<kbd class="lg-kbd" aria-hidden="true">${esc(op.tecla)}</kbd>` : ''}`;
        el.setAttribute('aria-label', `${T('tablero.abrir')}. ${T('resumen', { a: r.logros, b: r.totalLogros })}${m ? `. ${T('rastreo.eyebrow')}: ${txd(m, 'nombre')}` : ''}`);
        return;
      }
      if (!m) { el.innerHTML = `<span class="lg-eb">${esc(T('rastreo.libre'))}</span><b>${esc(T('mision.todas'))}</b>`; el.setAttribute('aria-label', T('mision.todas')); return; }
      const pasos = pasosDe(m); const h = pasos.filter((x) => hecho(x.c)).length; const sig = pasos.find((x) => !hecho(x.c));
      const ob = sig ? objetivo(sig.c) : 0, pr = sig ? Math.min(progreso(sig.c), ob) : 0;
      el.innerHTML = `<span class="lg-eb">${esc(T('rastreo.eyebrow'))} · ${h}/${pasos.length}</span><b>${esc(txd(m, 'nombre'))}</b>${sig ? `<span class="lg-paso">${svg('brujula')}<span>${esc(txd(sig.p, 'texto', idPaso(m, sig.p, sig.i)))}${ob > 1 ? ` (${pr}/${ob})` : ''}</span></span>` : ''}<span class="lg-pips" aria-hidden="true">${pasos.map((x) => `<i class="${hecho(x.c) ? 'is-ok' : ''}"></i>`).join('')}</span>`;
      el.setAttribute('aria-label', `${T('rastreo.eyebrow')}: ${txd(m, 'nombre')}. ${sig ? txd(sig.p, 'texto', idPaso(m, sig.p, sig.i)) : ''}`);
    }
    const off1 = onChange(pintar);
    const off2 = onMission(() => { el.classList.remove('is-flash'); void el.offsetWidth; el.classList.add('is-flash'); });
    pintar();
    return { el, refresh: pintar, dispose() { off1(); off2(); el.remove(); } };
  }

  /* ── panel para textura 3D (vitrina holográfica) ── */
  function crearPanel(op = {}) {
    if (!doc) return null;
    const W = op.width || 1024, H = op.height || 640;
    const cv = op.canvas || doc.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    const lineas = (texto, max) => { const out = []; let l = ''; for (const w of String(texto).split(/\s+/)) { const p = l ? l + ' ' + w : w; if (g.measureText(p).width > max && l) { out.push(l); l = w; } else l = p; } if (l) out.push(l); return out; };
    const icono = (n, x, y, s, color) => { if (typeof Path2D === 'undefined') return; g.save(); g.translate(x, y); g.scale(s / 24, s / 24); g.strokeStyle = color; g.lineWidth = 1.7; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(new Path2D(ICONOS[n] || ICONOS.estrella)); g.restore(); };
    function pintar() {
      if (!g) return;
      const css = equipado('hud')?.css || {};
      const A = css['--accent'] || '#b59bff', GL = css['--glow'] || '#7fd6ff', TX = css['--text'] || '#e9e2ff', MU = css['--muted'] || '#a99cd6';
      const r = resumen(); const k = H / 640;
      const disp = '"Orbitron","Exo 2",system-ui,sans-serif', body = '"Exo 2",system-ui,sans-serif', mono = '"JetBrains Mono",ui-monospace,monospace';
      g.save(); g.clearRect(0, 0, W, H);
      const fondo = g.createLinearGradient(0, 0, 0, H); fondo.addColorStop(0, '#160c2e'); fondo.addColorStop(1, '#07040f'); g.fillStyle = fondo; g.fillRect(0, 0, W, H);
      const halo = g.createRadialGradient(W * 0.22, H * 0.55, 10, W * 0.22, H * 0.55, H * 0.75); halo.addColorStop(0, hexA(A, 0.25)); halo.addColorStop(1, hexA(A, 0)); g.fillStyle = halo; g.fillRect(0, 0, W, H);
      g.strokeStyle = hexA(GL, 0.07); g.lineWidth = 1;
      for (let x = 0; x <= W; x += 32 * k) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = 0; y <= H; y += 32 * k) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      g.strokeStyle = hexA(A, 0.6); g.lineWidth = 3 * k; rr(12 * k, 12 * k, W - 24 * k, H - 24 * k, 26 * k); g.stroke();
      g.textBaseline = 'alphabetic';
      g.fillStyle = MU; g.font = `600 ${15 * k}px ${mono}`; g.fillText(T('panel.eyebrow').toUpperCase(), 48 * k, 62 * k);
      g.fillStyle = TX; g.font = `700 ${38 * k}px ${disp}`; g.fillText(T('tablero.titulo'), 48 * k, 108 * k);
      // anillo de progreso
      const cx = 205 * k, cy = 330 * k, R = 112 * k;
      g.lineWidth = 15 * k; g.strokeStyle = hexA(TX, 0.1); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
      const gr = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R); gr.addColorStop(0, A); gr.addColorStop(1, GL);
      g.strokeStyle = gr; g.lineCap = 'round'; g.shadowColor = GL; g.shadowBlur = 16 * k;
      g.beginPath(); g.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.004, r.porcentaje)); g.stroke(); g.shadowBlur = 0;
      g.textAlign = 'center'; g.fillStyle = TX; g.font = `700 ${50 * k}px ${disp}`; g.fillText(`${Math.round(r.porcentaje * 100)}%`, cx, cy + 10 * k);
      g.fillStyle = MU; g.font = `500 ${17 * k}px ${mono}`; g.fillText(T('resumen', { a: r.logros, b: r.totalLogros }), cx, cy + 44 * k);
      g.fillStyle = GL; g.font = `600 ${25 * k}px ${body}`; g.fillText(r.rango.nombre, cx, cy + R + 54 * k);
      g.fillStyle = MU; g.font = `500 ${16 * k}px ${mono}`; g.fillText(T('puntos', { n: entero(r.puntos) }), cx, cy + R + 82 * k);
      g.textAlign = 'left';
      // últimos logros
      const x0 = 420 * k, ancho = W - x0 - 48 * k; let y = 158 * k;
      g.fillStyle = MU; g.font = `600 ${14 * k}px ${mono}`; g.fillText(T('panel.ultimos').toUpperCase(), x0, y); y += 18 * k;
      const ult = Object.entries(st.u).sort((a, b) => b[1] - a[1]).map(([id]) => defs.logros.get(id)).filter(Boolean).slice(0, 3);
      if (!ult.length) { g.fillStyle = TX; g.font = `400 ${21 * k}px ${body}`; lineas(T('panel.vacio'), ancho).forEach((l, i) => g.fillText(l, x0, y + 34 * k + i * 28 * k)); }
      for (const d of ult) {
        const col = colorCat(d.categoria) || A, h = 84 * k;
        g.fillStyle = hexA(col, 0.1); g.strokeStyle = hexA(col, 0.45); g.lineWidth = 1.5 * k; rr(x0, y, ancho, h, 14 * k); g.fill(); g.stroke();
        icono(d.icono, x0 + 18 * k, y + 20 * k, 44 * k, col);
        g.fillStyle = TX; g.font = `600 ${22 * k}px ${body}`; g.fillText(lineas(txd(d, 'nombre'), ancho - 100 * k)[0] || '', x0 + 80 * k, y + 36 * k);
        g.fillStyle = MU; g.font = `500 ${14 * k}px ${mono}`; g.fillText(fechaCorta(st.u[d.id]), x0 + 80 * k, y + 62 * k);
        y += h + 12 * k;
      }
      // misión en curso
      const m = misionActual(); const by = H - 150 * k;
      g.fillStyle = hexA(A, 0.12); g.strokeStyle = hexA(A, 0.5); g.lineWidth = 1.5 * k; rr(x0, by, ancho, 104 * k, 14 * k); g.fill(); g.stroke();
      g.fillStyle = MU; g.font = `600 ${13 * k}px ${mono}`; g.fillText(T('panel.mision').toUpperCase(), x0 + 18 * k, by + 28 * k);
      if (m) {
        const pasos = pasosDe(m); const sig = pasos.find((x) => !hecho(x.c));
        g.fillStyle = TX; g.font = `700 ${21 * k}px ${disp}`; g.fillText(lineas(txd(m, 'nombre'), ancho - 36 * k)[0] || '', x0 + 18 * k, by + 58 * k);
        g.fillStyle = GL; g.font = `400 ${17 * k}px ${body}`; g.fillText(lineas(sig ? txd(sig.p, 'texto', idPaso(m, sig.p, sig.i)) : '', ancho - 140 * k)[0] || '', x0 + 18 * k, by + 86 * k);
        pasos.forEach((x, i) => { g.fillStyle = hecho(x.c) ? GL : hexA(TX, 0.18); rr(x0 + ancho - 18 * k - (pasos.length - i) * 24 * k, by + 20 * k, 18 * k, 5 * k, 2 * k); g.fill(); });
      } else { g.fillStyle = TX; g.font = `400 ${18 * k}px ${body}`; g.fillText(lineas(T('mision.todas'), ancho - 36 * k)[0] || '', x0 + 18 * k, by + 62 * k); }
      g.fillStyle = 'rgba(255,255,255,.035)'; for (let yy = 0; yy < H; yy += 4) g.fillRect(0, yy, W, 1);
      g.restore();
      if (op.onRender) seguro(op.onRender, cv);
    }
    let pend = null; const programar = () => { if (pend) return; pend = setTimeout(() => { pend = null; pintar(); }, 120); };
    const off = onChange(programar);
    pintar(); doc.fonts?.ready?.then(() => pintar()).catch(() => {});
    return { canvas: cv, render: pintar, dispose() { off(); clearTimeout(pend); } };
  }

  /* ── hangar ── */
  let clavesHud = [];
  function aplicarHud() {
    if (!o.aplicarHud || !doc) return;
    const el = o.aplicarHud === true ? doc.documentElement : o.aplicarHud;
    const css = equipado('hud')?.css || {};
    for (const k of clavesHud) if (!(k in css)) el.style.removeProperty(k);
    for (const [k, v] of Object.entries(css)) el.style.setProperty(k, v);
    clavesHud = Object.keys(css);
  }
  function equip(id) {
    const u = defs.desbloqueables.get(id);
    if (!u || !desbloqueado(id)) return false;
    st.hangar[u.tipo] = id;
    if (u.tipo === 'hud') aplicarHud();
    const info = infoDesbloqueable(u);
    emitir('equip', { slot: u.tipo, id, palette: u.paleta || u.css || null });
    for (const f of oy.equip) seguro(f, { slot: u.tipo, id, item: info });
    guardarYa(); cambio();
    return true;
  }

  /* ── persistencia ── */
  let tGuardar = null;
  function guardarLuego() { if (tGuardar || !almacen) return; tGuardar = setTimeout(() => { tGuardar = null; escribir(); }, 500); }
  function guardarYa() { if (tGuardar) { clearTimeout(tGuardar); tGuardar = null; } return escribir(); }
  function cargar() {
    const x = leer();
    st = x ? sanear(x) : nuevoEstado();
    for (const c of conds) if (!st.c[c.id]) sembrar(c);
    aplicarHud(); reevaluar(); cambio();
    return api;
  }
  function exportJSON(espacios = 0) {
    return JSON.stringify({ formato: 'malkevnia-logros', version: 1, app: VERSION, exportado: new Date(now()).toISOString(), estado: st }, null, espacios);
  }
  function fusionar(a, b) {
    const r = sanear(JSON.parse(JSON.stringify(a)));
    r.creado = Math.min(a.creado, b.creado); r.ultima = Math.max(a.ultima, b.ultima); r.segundos = Math.max(a.segundos, b.segundos);
    r.dias = [...new Set([...a.dias, ...b.dias])].sort().slice(-400);
    for (const k of ['u', 'm']) for (const [id, t] of Object.entries(b[k])) r[k][id] = Math.min(r[k][id] ?? t, t);
    for (const [id, c] of Object.entries(b.c)) {
      const x = r.c[id]; if (!x) { r.c[id] = { ...c, ...(c.k ? { k: [...c.k] } : {}) }; continue; }
      if (c.k || x.k) { x.k = [...new Set([...(x.k || []), ...(c.k || [])])].slice(0, MAXK); x.p = x.k.length; } else x.p = Math.max(x.p || 0, c.p || 0);
      if (c.d) x.d = Math.min(x.d || c.d, c.d);
    }
    for (const [n, e] of Object.entries(b.ev)) {
      const x = r.ev[n]; if (!x) { r.ev[n] = { n: e.n, ids: { ...e.ids }, ...(e.max != null ? { max: e.max } : {}) }; continue; }
      x.n = Math.max(x.n, e.n);
      for (const [k, v] of Object.entries(e.ids)) { if (k in x.ids) x.ids[k] = Math.max(x.ids[k], v); else if (Object.keys(x.ids).length < MAXIDS) x.ids[k] = v; }
      if (e.max != null) x.max = Math.max(x.max || 0, e.max);
    }
    const porK = new Map(r.diario.map((e) => [e.k, e]));
    for (const e of b.diario) {
      const x = porK.get(e.k); if (!x) { const n = sanearEntrada(e); r.diario.push(n); porK.set(e.k, n); continue; }
      x.primera = Math.min(x.primera, e.primera); x.ultima = Math.max(x.ultima, e.ultima);
      for (const f of ['visitas', 'aterrizajes', 'escaneos', 'museos']) x[f] = Math.max(x[f], e[f]);
      x.hitos = [...new Set([...x.hitos, ...e.hitos])].slice(0, 40);
      const hs = new Map([...x.historial, ...e.historial].map((h) => [h.t + h.a, h])); x.historial = [...hs.values()].sort((p, q) => p.t - q.t).slice(-MAXHIST);
      if (!x.nota && e.nota) x.nota = e.nota; if (x.semilla == null && e.semilla != null) x.semilla = e.semilla; if (!x.rumbo && e.rumbo) x.rumbo = e.rumbo;
    }
    r.diario.sort((p, q) => q.ultima - p.ultima); if (r.diario.length > MAXDIARIO) r.diario.length = MAXDIARIO;
    r.hangar.vistos = [...new Set([...r.hangar.vistos, ...b.hangar.vistos])].slice(0, 200);
    if (!r.pin && b.pin) r.pin = b.pin;
    return r;
  }
  function importJSON(entrada, { modo = 'fusionar' } = {}) {
    let x = entrada;
    if (typeof x === 'string') { try { x = JSON.parse(x); } catch { throw new Error(T('registro.error')); } }
    const crudo = esObj(x) && x.formato === 'malkevnia-logros' ? x.estado : esObj(x) && (x.u || x.c || x.diario) ? x : null;
    if (!esObj(crudo)) throw new Error(T('registro.error'));
    const otro = sanear(crudo);
    const antes = new Set(Object.keys(st.u));
    st = modo === 'reemplazar' ? otro : fusionar(st, otro);
    for (const c of conds) if (!st.c[c.id]) sembrar(c);
    reevaluar();
    aplicarHud(); guardarYa(); cambio();
    return { nuevos: Object.keys(st.u).filter((id) => !antes.has(id) && defs.logros.has(id)).length, logros: Object.keys(st.u).length, diario: st.diario.length };
  }
  function reset() {
    st = nuevoEstado(); st.dias = [hoyISO(new Date(now()))];
    for (const c of conds) if (!st.c[c.id]) sembrar(c);
    aplicarHud(); guardarYa(); cambio();
    for (const slot of ['casco', 'hud']) { const u = equipado(slot); if (u) emitir('equip', { slot, id: u.id, palette: u.paleta || u.css || null }); }
  }

  /* ── bus, reloj y ciclo de vida ── */
  function emitir(n, detail) {
    if (!o.emitir) return;
    try { if (o.bus?.emit) o.bus.emit(n, detail); else if (win?.dispatchEvent && typeof CustomEvent !== 'undefined') win.dispatchEvent(new CustomEvent(PREFIJO + n, { detail })); } catch { /* sin bus */ }
  }
  let pendienteCambio = false;
  function cambio() {
    if (pendienteCambio) return; pendienteCambio = true;
    Promise.resolve().then(() => { pendienteCambio = false; for (const f of oy.change) seguro(f, api); });
  }
  const onChange = (f) => suscribir(oy.change, f);
  const onMission = (f) => suscribir(oy.mission, f);
  function catalog(nombre, ids) {
    if (ids === undefined) return catalogo('@' + nombre);
    catalogos.set(nombre, [...ids].map(String)); reevaluar(); cambio(); return api;
  }
  function define(x) {
    if (!x) return api;
    const ponerLogro = (d) => { if (d?.id) defs.logros.set(String(d.id), d); };
    if (Array.isArray(x)) x.forEach(ponerLogro);
    else if (x.logros || x.misiones || x.desbloqueables || x.categorias || x.catalogos || x.planetas || x.rangos || x.sistemas || x.tipos) {
      if (x.tipos) defs.tipos = { ...(defs.tipos || {}), ...x.tipos };
      for (const c of x.categorias || []) defs.categorias.set(c.id, c);
      (x.logros || []).forEach(ponerLogro);
      for (const m of x.misiones || []) if (m?.id) defs.misiones.set(String(m.id), m);
      for (const u of x.desbloqueables || []) if (u?.id) defs.desbloqueables.set(String(u.id), u);
      for (const [k, v] of Object.entries(x.catalogos || {})) catalogos.set(k, [...v].map(String));
      if (x.planetas) Object.assign(planetasInfo, x.planetas);
      if (Array.isArray(x.rangos)) defs.rangos = x.rangos.slice();
      if (x.sistemas) defs.sistemas = { ...(defs.sistemas || {}), ...x.sistemas };
    } else if (Array.isArray(x.pasos)) defs.misiones.set(String(x.id), x);
    else ponerLogro(x);
    compilar();
    if (iniciado) { reevaluar(); cambio(); }
    return api;
  }
  function pin(id) { if (id && !defs.misiones.has(id)) return false; st.pin = id || null; guardarLuego(); cambio(); return true; }
  function nota(k, texto) { const e = st.diario.find((x) => x.k === k); if (!e) return false; e.nota = String(texto ?? '').slice(0, 600); guardarLuego(); return true; }

  let reloj = null, ultTic = perf();
  const alVisibilidad = () => { ultTic = perf(); if (doc?.visibilityState === 'hidden') guardarYa(); };
  const alSalir = () => guardarYa();
  const alStorage = (e) => {
    if (e.key !== o.storageKey || e.newValue == null) return;
    try { st = sanear(JSON.parse(e.newValue)); for (const c of conds) if (!st.c[c.id]) sembrar(c); aplicarHud(); cambio(); } catch { /* valor ajeno */ }
  };
  const quitar = [];

  /* ── API ── */
  const api = {
    version: VERSION, text: T,
    define, track, catalog, pin, unlock(id) {   // un logro, un paso («mision/paso») o una misión entera
      const cs = (defs.misiones.has(id) ? pasosDe(defs.misiones.get(id)).map((x) => x.c) : [porId.get(id)]).filter((c) => c && !hecho(c));
      if (!cs.length) return false;
      agrupando(() => cs.forEach((c) => completar(c, [])), cs.length > 1); guardarYa(); cambio(); return true;
    },
    onUnlock: (f) => suscribir(oy.unlock, f), onProgress: (f) => suscribir(oy.progress, f), onMission, onEquip: (f) => suscribir(oy.equip, f), onChange,
    onEvent: (f) => suscribir(oy.event, f),
    board: crearTablero, tracker: crearRastreador, panel: crearPanel,
    hold: retener,
    toast(a) { const v = vistaAviso(esObj(a) ? a : { titulo: String(a) }); if (v && avisos) { sonar(v.tipo); avisos.mostrar(v); } },
    save: guardarYa, load: cargar, exportJSON, importJSON, reset,
    get(id) {
      if (defs.logros.has(id)) { const d = defs.logros.get(id), c = porId.get(id); return { ...infoLogro(d), progreso: progreso(c), objetivo: objetivo(c), hecho: !!st.u[id] }; }
      if (defs.misiones.has(id)) { const m = defs.misiones.get(id); return { ...infoMision(m), hecho: !!st.m[id], pasos: pasosDe(m).map((x) => ({ id: x.p.id ?? x.i, texto: txd(x.p, 'texto', idPaso(m, x.p, x.i)), progreso: progreso(x.c), objetivo: objetivo(x.c), hecho: hecho(x.c) })) }; }
      if (defs.desbloqueables.has(id)) return { ...infoDesbloqueable(defs.desbloqueables.get(id)), desbloqueado: desbloqueado(id) };
      return null;
    },
    list(filtro = {}) { return [...defs.logros.values()].filter((d) => !filtro.categoria || d.categoria === filtro.categoria).map((d) => api.get(d.id)).filter((x) => filtro.hecho === undefined || x.hecho === filtro.hecho); },
    missions() { return [...defs.misiones.keys()].map((id) => api.get(id)); },
    currentMission() { const m = misionActual(); return m ? api.get(m.id) : null; },
    summary: resumen, stats,
    diario: { list: () => [...st.diario].sort((a, b) => b.ultima - a.ultima).map((e) => ({ ...e, hitos: [...e.hitos], historial: [...e.historial] })), get: (k) => { const e = st.diario.find((x) => x.k === k); return e ? { ...e } : null; }, note: nota,
      remove(k) { const i = st.diario.findIndex((x) => x.k === k); if (i < 0) return false; st.diario.splice(i, 1); guardarLuego(); cambio(); return true; } },
    hangar: { list: (tipo) => [...defs.desbloqueables.values()].filter((u) => !tipo || u.tipo === tipo).map((u) => ({ ...infoDesbloqueable(u), desbloqueado: desbloqueado(u.id), equipado: equipado(u.tipo)?.id === u.id })),
      isUnlocked: desbloqueado, equip, equipped: (slot) => infoDesbloqueable(equipado(slot)) },
    setLang(l) { o.lang = l || 'es'; cambio(); },
    get state() { return JSON.parse(JSON.stringify(st)); },
    dispose() {
      if (destruido) return; destruido = true;
      guardarYa(); if (reloj) clearInterval(reloj); quitar.forEach((f) => seguro(f));
      tableroActivo?.dispose?.(); avisos?.dispose();
      for (const s of Object.values(oy)) s.clear();
    },
  };

  /* ── arranque ── */
  let iniciado = false;
  define(o);           // acepta { logros, misiones, desbloqueables, categorias, catalogos, planetas, rangos, sistemas } en las opciones
  const guardado = leer();
  if (guardado) st = sanear(guardado);
  for (const c of conds) if (!st.c[c.id]) sembrar(c);
  iniciado = true;
  if (o.avisos && doc) {
    const arrancarAvisos = () => { if (!avisos && !destruido) { avisos = crearAvisos(esObj(o.avisos) ? o.avisos : {}); if (retenidos) avisos?.retener(true); } };
    if (doc.body) arrancarAvisos(); else doc.addEventListener('DOMContentLoaded', arrancarAvisos, { once: true });
  }
  aplicarHud();
  if (o.escuchar && win) {
    const destino = o.escuchar === true ? win : o.escuchar;
    for (const n of o.eventos || EVENTOS_ESCUCHADOS) {
      const h = (e) => track(n, e.detail);
      destino.addEventListener(PREFIJO + n, h); quitar.push(() => destino.removeEventListener(PREFIJO + n, h));
    }
  }
  // eventosExtra: { 'recreativas:premio': 'premio' } → eventos de window que no siguen el prefijo del contrato
  if (win) for (const [evento, n] of Object.entries(o.eventosExtra || {})) {
    const h = (e) => track(n, e.detail);
    win.addEventListener(evento, h); quitar.push(() => win.removeEventListener(evento, h));
  }
  if (win) {
    win.addEventListener('pagehide', alSalir); quitar.push(() => win.removeEventListener('pagehide', alSalir));
    if (almacen && almacen === seguro(() => win.localStorage)) {
      // Oír lo que cambie en otra pestaña abre también el almacén de la sesión, y la página espera parada a que el navegador conteste. Con la
      // tarjeta gráfica compilando sombreadores son hasta 4 s en Windows: `oirAlmacen` lo deja para cuando llegue ese evento.
      const oir = () => win.addEventListener('storage', alStorage), cuando = o.oirAlmacen && PREFIJO + o.oirAlmacen;
      if (cuando) win.addEventListener(cuando, oir, { once: true }); else oir();
      quitar.push(() => { if (cuando) win.removeEventListener(cuando, oir); win.removeEventListener('storage', alStorage); });
    }
  }
  if (doc) { doc.addEventListener('visibilitychange', alVisibilidad); quitar.push(() => doc.removeEventListener('visibilitychange', alVisibilidad)); }
  if (o.reloj && typeof setInterval !== 'undefined') {
    const paso = Math.max(1000, num(o.reloj === true ? 15000 : o.reloj, 15000));
    reloj = setInterval(() => {
      const t = perf(); const dt = Math.min(paso / 1000 * 2, (t - ultTic) / 1000); ultTic = t;
      if (pausado || doc?.visibilityState === 'hidden' || !(dt > 0)) return;
      st.segundos += dt; track('tiempo', { segundos: dt });
    }, paso);
    if (typeof reloj === 'object' && reloj?.unref) reloj.unref();
  }
  const dia = hoyISO(new Date(now()));
  if (!st.dias.includes(dia)) st.dias.push(dia);
  reevaluar();
  track('sesion', { id: dia, dia });
  return api;
}

export default createLogros;
