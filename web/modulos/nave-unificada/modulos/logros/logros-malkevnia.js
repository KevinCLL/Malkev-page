//# allFunctionsCalledOnLoad
/*
  logros-malkevnia.js · El contenido: logros, misiones, rangos, pinturas del casco y temas del HUD de La Malkevnia.

  contenido({ modulos, salas, planetas }) → definición lista para createLogros() o define().
  Va por paquetes: lo que depende de un módulo (tripulación, recreativas, fenómenos…) solo entra si ese módulo
  está montado, así que nunca hay un logro imposible. Sin `modulos` se incluye todo (es lo que usa la demo).

  Voz: /mnt/project-files/lore/08-estilo.md. Un logro es un nombre, qué hay que hacer y la frase que salta; una
  misión es un título en infinitivo, dónde y cuánto dura, los pasos y un cierre.
*/
import { mezclar } from './pintura.js';

/* ── lugares ── */
export const SALAS = ['puente', 'bitacora', 'juegos', 'recreativa', 'proyeccion', 'biblioteca', 'ordenador', 'maquinas', 'camarote', 'esclusa', 'pasillo'];
/** Los siete mundos con museo y, al lado, la parada de la ruta del universo que les toca (a veces es otro cuerpo del mismo
 *  sistema: Verdalia es luna de Verdanza). `tono` es el color del orbe en el diario. */
export const MUNDOS = [
  { id: 'thalassa', nombre: 'Thalassa', universo: 'thalassa', tono: 205 },
  { id: 'verdanza', nombre: 'Verdanza', universo: 'verdalia', parada: 'Verdalia', tono: 158, tonoParada: 312 },
  { id: 'carmesi', nombre: 'Carmesí', universo: 'brasa', parada: 'Brasa Menor', tono: 334, anillos: true, tonoParada: 14 },
  { id: 'gelida', nombre: 'Gélida', universo: 'gelida', tono: 195 },
  { id: 'nix-aurea', nombre: 'Nix Áurea', universo: 'opalia', parada: 'Opalia', tono: 37, anillos: true, tonoParada: 279 },
  { id: 'izaro', nombre: 'Izaro', universo: 'izaro', tono: 255, anillos: true },
  { id: 'lumen', nombre: 'Lumen', universo: 'abismo', parada: 'El Abismo', tono: 280, tonoParada: 265 },
];
/** Órdenes que salen en la ayuda de MALK-OS, y las que no. */
export const ORDENES = ['ayuda', 'salas', 'ir', 'donde', 'buscar', 'juegos', 'sugerir', 'bitacora', 'leer', 'abrir', 'estado', 'rumbo', 'fecha', 'tripulacion', 'tirar', 'tema', 'historial', 'limpiar', 'reiniciar', 'eco', 'acerca'];
export const HUEVOS = ['hola', 'sudo', 'xyzzy', '42', 'salir', 'rm', 'cafe', 'gato', 'ping', 'musica', 'abre', 'autodestruccion', 'matrix', 'te quiero', 'dormir'];
const FENOMENOS = ['asteroides', 'cometa', 'nebulosa', 'pulsar', 'erupcion', 'tormenta', 'chatarra'];
const HOJA = 'La Hoja Conocida', PLIEGUES = 'Los Pliegues';
const A_PIE = (d) => d.seed != null;   // la lanzadera y el vuelo libre no traen semilla; el módulo de superficies, siempre
const SEMILLAS = ['scan', 'planet', 'land', 'exotico', 'sistema'];   // todo lo que llega con semilla y se apunta en el diario
const NUMEROS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince'];
const letra = (n) => NUMEROS[n] || String(n);
const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* ── temas del HUD ── */
const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
/** Todas las variables de color de la hoja unificada a partir de seis colores, para que un tema no deje nada a medias. */
export const temaHud = ({ acento, brillo, texto, tenue, casco, vacio }) => ({
  '--void': vacio, '--hull': casco, '--panel': rgba(casco, .72), '--panel-denso': rgba(casco, .92),
  '--line': rgba(acento, .3), '--line-suave': rgba(acento, .17), '--text': texto, '--muted': tenue,
  '--accent': acento, '--accent-suave': rgba(acento, .14), '--accent-claro': mezclar(acento, '#ffffff', .3), '--glow': brillo,
  '--sombra': `0 18px 50px rgba(4,2,12,.55),0 0 36px ${rgba(acento, .12)}`,
});

const CATEGORIAS = [
  { id: 'a-bordo', nombre: 'A bordo', color: '#7fd6ff' },
  { id: 'bitacora', nombre: 'Bitácora', color: '#ffc27a' },
  { id: 'travesia', nombre: 'Travesía', color: '#b59bff' },
  { id: 'guardia', nombre: 'Guardia', color: '#6affc8' },
  { id: 'aficiones', nombre: 'Aficiones', color: '#ff9bd2' },
  { id: 'secretos', nombre: 'Secretos', color: '#dfe6ff' },
];

const RANGOS = [
  { min: 0, nombre: 'Capitán en prácticas' }, { min: 60, nombre: 'Capitán de guardia' }, { min: 160, nombre: 'Capitán de cabotaje' },
  { min: 320, nombre: 'Capitán de altura' }, { min: 500, nombre: 'Capitán de gran altura' }, { min: 720, nombre: 'Capitán de los Pliegues' }, { min: 1000, nombre: 'Capitán de honor' },
];

const CASCOS = [
  { id: 'casco:perla', nombre: 'Perla de fábrica', descripcion: 'El blanco roto con el que se botó la nave. No hace falta cambiarlo.', porDefecto: true,
    paleta: { casco: '#e9e6ef', placas: '#2e2c38', franja: '#7a4fd0', motor: '#9a6bff', cristal: '#7fd6ff' } },
  { id: 'casco:bigotes', nombre: 'Bigotes', descripcion: 'Crema, lavanda y una nariz rosa en la proa. Sputnik posó para el encargo.',
    paleta: { casco: '#f4f0ea', placas: '#6f5fd8', franja: '#ff9fcf', motor: '#ff9fcf', cristal: '#6affc8', rotulo: '#4a3a86', motivo: 'bigotes' } },
  { id: 'casco:astrolabio', nombre: 'Astrolabio', descripcion: 'Azul de medianoche, un astrolabio de latón y dos constelaciones a mano alzada.',
    paleta: { casco: '#1f2a4d', placas: '#131a33', franja: '#e3b65a', motor: '#ffd98a', cristal: '#8fd0ff', motivo: 'astrolabio' } },
  { id: 'casco:nebulosa', nombre: 'Nebulosa', descripcion: 'Un banco de gas rosa y violeta, con 130 estrellas por costado.',
    paleta: { casco: '#4a2c86', placas: '#1d1038', franja: '#ff8fd8', motor: '#ff9bf0', cristal: '#9fe8ff', motivo: 'nebulosa', acentos: ['#7a5cff'] } },
  { id: 'casco:eclipse', nombre: 'Eclipse', descripcion: 'Casi negro. De lejos solo se ve la corona.',
    paleta: { casco: '#17141f', placas: '#0a0910', franja: '#ffb36b', motor: '#ff8a4a', cristal: '#ffd9a0', motivo: 'eclipse' } },
  { id: 'casco:aurora', nombre: 'Aurora', descripcion: 'Cintas de luz verde y malva sobre blanco de hielo, como el cielo de Gélida.',
    paleta: { casco: '#dff3f0', placas: '#234a52', franja: '#3fd9a4', motor: '#7fffe0', cristal: '#b39bff', motivo: 'aurora', acentos: ['#9b7dff'] } },
  { id: 'casco:neon', nombre: 'Moqueta de salón', descripcion: 'El estampado de la moqueta de un recreativo de 1983, a tamaño nave.',
    paleta: { casco: '#2b1650', placas: '#150a2a', franja: '#ff6ad5', motor: '#7fd6ff', cristal: '#ff6ad5', motivo: 'moqueta', acentos: ['#ffd84a', '#6affc8'] } },
  { id: 'casco:faro', nombre: 'Obra farera', descripcion: 'Siete costillas, tres anillos y una luz encendida. Los Fareros no firmaban.',
    paleta: { casco: '#efe9f5', placas: '#3d3358', franja: '#40ffd0', motor: '#b59bff', cristal: '#fff1c8', rotulo: '#3d3358', motivo: 'faro' } },
  { id: 'casco:cobre', nombre: 'Cobre de máquinas', descripcion: 'Chapa remachada, con los colores del recalentado hacia las toberas.',
    paleta: { casco: '#b8734a', placas: '#3a2a26', franja: '#ffd6a0', motor: '#ff9a5a', cristal: '#ffe2bd', rotulo: '#1f0e07', motivo: 'cobre' } },
  { id: 'casco:leyenda', nombre: 'Honor de la casa', descripcion: 'Oro viejo, dos rosas de los vientos y la ruta dibujada en el costado.',
    paleta: { casco: '#e7c873', placas: '#3a2466', franja: '#b59bff', motor: '#d9b6ff', cristal: '#fff2c8', rotulo: '#3a2466', motivo: 'honor' } },
].map((u) => ({ tipo: 'casco', ...u }));

const HUDS = [
  { id: 'hud:purpura', nombre: 'Púrpura de serie', descripcion: 'El de siempre. Las pantallas vienen así de fábrica.', porDefecto: true, terminal: 'purpura', css: null },
  { id: 'hud:aurora', nombre: 'Aurora', descripcion: 'Verde y malva sobre un fondo casi negro.', terminal: 'purpura',
    css: temaHud({ acento: '#7ff0c4', brillo: '#c9a7ff', texto: '#e6fff6', tenue: '#93c7b5', casco: '#0d1f22', vacio: '#040b0c' }) },
  { id: 'hud:fosforo', nombre: 'Fósforo verde', descripcion: 'Verde sobre negro. MALK-OS dice que así pensaba mejor.', terminal: 'verde',
    css: temaHud({ acento: '#7dff9b', brillo: '#d4ff7a', texto: '#dcffe4', tenue: '#86c99a', casco: '#0a1b10', vacio: '#030a05' }) },
  { id: 'hud:ambar', nombre: 'Ámbar', descripcion: 'Luz cálida de lectura, sin prisa por apagarla.', terminal: 'ambar',
    css: temaHud({ acento: '#ffb65c', brillo: '#ffe08a', texto: '#fff1dc', tenue: '#d0ac80', casco: '#21150a', vacio: '#0c0703' }) },
  { id: 'hud:cian', nombre: 'Cian de navegación', descripcion: 'Azul de instrumentos: nada que distraiga del rumbo.', terminal: 'cian',
    css: temaHud({ acento: '#6fd3ff', brillo: '#b8f3ff', texto: '#e3f6ff', tenue: '#8fb9cf', casco: '#0a1a28', vacio: '#03090f' }) },
  { id: 'hud:neon', nombre: 'Luces de salón', descripcion: 'Rosa y cian, como el salón recreativo con las seis máquinas encendidas.', terminal: 'purpura',
    css: temaHud({ acento: '#ff7bd5', brillo: '#7ff5ff', texto: '#ffe9fb', tenue: '#cf9fd0', casco: '#240d35', vacio: '#0a0312' }) },
  { id: 'hud:ronroneo', nombre: 'Ronroneo', descripcion: 'Crema, lavanda y rosa. A juego con un polizón que no consta.', terminal: 'ambar',
    css: temaHud({ acento: '#c9b6ff', brillo: '#ffb3d3', texto: '#fff3f0', tenue: '#c3b0cc', casco: '#231a35', vacio: '#0d0914' }) },
].map((u) => ({ tipo: 'hud', ...u }));

/**
 * @param {object} op { modulos: ids montados (Set, lista o null = todos), salas: ids, planetas: lista de M.planetas }
 */
export function contenido({ modulos = null, salas = SALAS, planetas = null } = {}) {
  const hay = modulos ? new Set(modulos) : null;
  const con = (id) => !hay || hay.has(id);
  const mundos = planetas?.length ? planetas.map((p) => ({ ...MUNDOS.find((m) => m.id === p.id), ...p })) : MUNDOS;
  const museos = mundos.filter((m) => !planetas || m.museo).map((m) => m.id), ruta = mundos.map((m) => m.universo).filter(Boolean);
  const nS = salas.length, nM = museos.length;

  const logros = [];
  const L = (categoria, puntos, id, icono, nombre, descripcion, frase, regla, extra = {}) => logros.push({ id, categoria, puntos, icono, nombre, descripcion, frase, ...regla, ...extra });
  const paquete = (id, f) => { if (con(id)) f(); };

  /* A bordo */
  L('a-bordo', 5, 'toma-de-guardia', 'nave', 'Toma de guardia', 'Embarca en La Malkevnia.', 'La guardia es tuya. Solo hay una norma: no correr por el pasillo.', { evento: 'start' });
  L('a-bordo', 25, 'cubierta-completa', 'puerta', 'Cubierta completa', `Pisa los ${letra(nS)} compartimentos de la nave.`, `${mayus(letra(nS))} de ${letra(nS)}. Ya puedes dar indicaciones sin señalar.`, { evento: 'room', conjunto: '@salas' }, { recompensa: 'hud:aurora' });
  L('a-bordo', 5, 'siete-coma-tres', 'reactor', 'Siete coma tres', 'Entra en la sala de máquinas.', 'Cada 7,3 segundos la luz baja un pelo. No lo toques. Tuerca tampoco.', { evento: 'room', donde: { id: 'maquinas' } });
  L('a-bordo', 5, 'trampa-con-permiso', 'plano', 'Trampa con permiso', 'Salta a otro compartimento desde el plano de la nave.', 'Has llegado sin andar. Sputnik aprueba el método.', { evento: 'teleport', donde: { via: ['mapa', 'ordenador'] } });
  L('a-bordo', 15, 'sin-prisa', 'reloj', 'Sin prisa', 'Pasa treinta minutos a bordo.', 'Treinta minutos y ningún sitio al que llegar. Era esto.', { evento: 'tiempo', contar: 'suma', campo: 'segundos', objetivo: 1800, formato: 'tiempo' });
  L('a-bordo', 15, 'cara-conocida', 'calendario', 'Cara conocida', 'Vuelve a bordo tres días distintos.', 'Tres guardias. La cafetera ya te reconoce.', { evento: 'sesion', contar: 'distintos', clave: 'dia', objetivo: 3 });
  paquete('tripulacion', () => {
    L('a-bordo', 20, 'equipo-de-a-bordo', 'gente', 'Equipo de a bordo', 'Saluda a Pulcro, Tuerca, Vega y Ada.', 'El panel sigue poniendo «Tripulación: 1». Los demás son equipo.', { evento: 'crew', conjunto: ['pulcro', 'tuerca', 'vega', 'ada'] });
    L('a-bordo', 30, 'polizon', 'gato', 'Polizón detectado', 'Encuentra a Sputnik antes que los sensores.', 'Los sensores siguen marcando cero. Tú y yo sabemos que hay uno.', { evento: 'cat' }, { recompensa: 'casco:bigotes' });
    L('a-bordo', 10, 'alquiler-del-sillon', 'corazon', 'El alquiler del sillón', 'Acaricia a Sputnik.', '«Esto cuenta como alquiler del sillón. Sigue.»', { evento: 'cat', donde: { accion: 'acariciar' } });
  });
  paquete('camarote', () => {
    L('a-bordo', 10, 'cabezada', 'luna', 'Cabezada reglamentaria', 'Duerme en el camarote y despierta.', 'MALK-OS ha hecho tu guardia. No ha pasado nada, que es lo suyo.', { evento: 'sleep', donde: { phase: 'wake' } });
    L('a-bordo', 35, 'seis-suenos', 'chispa', 'Seis sueños distintos', 'Sueña los seis sueños del camarote.', 'Seis sueños. En el de la mesa de rol, el dado sigue sin caer.', { evento: 'sleep', donde: { phase: 'dream' }, contar: 'distintos', clave: 'dream', objetivo: 6 });
  });

  /* Bitácora */
  L('bitacora', 5, 'mal-pie', 'libro', 'Con buen pie', 'Lee una anotación de la bitácora.', 'Una leída. Quedan noventa y nueve, y ninguna caduca.', { evento: 'post' });
  L('bitacora', 15, 'buena-lectura', 'pluma', 'Buena lectura', 'Lee cinco anotaciones distintas.', 'Cinco. Ada ha apuntado cuáles, por si quieres seguir.', { evento: 'post', contar: 'distintos', objetivo: 5 });
  L('bitacora', 40, 'a-pasar-a-limpio', 'libro', 'A pasar a limpio', 'Lee 25 anotaciones distintas.', 'Veinticinco. Ada va por 2011 y agradece la compañía.', { evento: 'post', contar: 'distintos', objetivo: 25 }, { recompensa: 'hud:ambar' });
  L('bitacora', 10, 'desde-el-principio', 'calendario', 'Desde el principio', 'Lee una anotación de 2010.', 'Ada pide disculpas por adelantado: ella está en 2011.', { evento: 'post', donde: { year: 2010 } });
  L('bitacora', 25, 'cinco-anos', 'reloj', 'Cinco años en una tarde', 'Lee anotaciones de cinco años distintos.', 'Cinco años de viaje. Sin motores de salto.', { evento: 'post', contar: 'distintos', clave: 'year', objetivo: 5 });

  /* Travesía */
  L('travesia', 5, 'primer-rumbo', 'brujula', 'Rumbo puesto', 'Sal al universo desde la mesa holográfica del puente.', 'La mesa ya tiene rumbo. Lo difícil era elegir.', { evento: ['mode', 'course', 'planet'], donde: (d, c) => c.evento !== 'mode' || d.mode === 'universo' });
  L('travesia', 10, 'de-pliegue-en-pliegue', 'salto', 'De pliegue en pliegue', 'Salta de un mundo a otro.', 'Saltar es doblar el mapa. Lo difícil es volver a plegarlo.', { evento: 'jump' });
  L('travesia', 30, 'recalibrando', 'chispa', 'Recalibrando', 'Da veinte saltos.', 'Veinte saltos y el panel sigue diciendo «recalibrando».', { evento: 'jump', objetivo: 20 }, { recompensa: 'hud:cian' });
  L('travesia', 35, 'hoja-conocida', 'planeta', 'La Hoja Conocida', `Pasa por los ${letra(ruta.length)} mundos de la ruta.`, 'Todos en su sitio. El Atlas no ha tenido que corregir nada.', { evento: 'planet', conjunto: '@ruta' }, { recompensa: 'casco:nebulosa' });
  L('travesia', 20, 'nada-escapa', 'agujero', 'Nada escapa', 'Asómate al agujero negro del final de la ruta.', 'Aquí vive la pila de pendientes. Nada escapa de ella.', { evento: 'planet', donde: { id: 'abismo' } }, { recompensa: 'casco:eclipse' });
  L('travesia', 10, 'buen-traqueteo', 'aterrizaje', 'Con buen traqueteo', 'Baja a un mundo en la lanzadera.', 'Si traquetea, es buena señal. Ha traqueteado.', { evento: 'land' });
  L('travesia', 50, 'arena-de-siete-mundos', 'bandera', `Arena de ${letra(nM)} mundos`, `Aterriza en los ${letra(nM)} mundos con museo.`, `${mayus(letra(nM))} mundos, a 14 gramos de arena por viaje: ${14 * nM}. Los ha pesado Pulcro.`, { evento: 'land', conjunto: '@museos', clave: (d) => d.canon ?? d.id }, { recompensa: 'casco:astrolabio' });
  L('travesia', 25, 'guia-de-museo', 'museo', 'Guía de museo', 'Encuentra doce hitos distintos en la superficie de los mundos.', 'Doce hitos. Ya puedes hacer de guía.', { evento: 'landmark', contar: 'distintos', clave: (d) => `${d.planet}/${d.id}`, objetivo: 12 });
  L('travesia', 10, 'mundo-sin-hoja', 'radar', 'Mundo sin hoja', 'Escanea el planeta que se ve por la proa.', 'Ese mundo no sale en el Atlas. Estará en un doblez.', { evento: 'scan' });
  L('travesia', 30, 'diez-semillas', 'semilla', 'Diez dobleces', 'Guarda diez semillas distintas en el diario.', 'Diez semillas. Con cada una, el mismo mundo vuelve a salir igual.', { evento: SEMILLAS, contar: 'distintos', clave: 'seed', objetivo: 10 }, { recompensa: 'casco:faro' });
  L('travesia', 10, 'control-manual', 'mando', 'Control manual', 'Toma los mandos desde el sillón del puente.', 'MALK-OS suelta los mandos y se queda mirando el paisaje.', { evento: 'mode', donde: { mode: 'vuelo' } });
  paquete('sistemas-estelares', () => L('travesia', 20, 'a-lapiz', 'estrella', 'A lápiz', 'Visita tres sistemas estelares desde la consola de cartografía.', 'Tres estrellas más en el Atlas. A lápiz, por si acaso.', { evento: 'sistema', contar: 'distintos', clave: 'seed', objetivo: 3 }));
  paquete('orbitas', () => {
    L('travesia', 10, 'cuerda-para-rato', 'orbita', 'Cuerda para rato', 'Abre el planetario del puente.', 'Todo gira solo. Nadie le ha dado cuerda.', { evento: 'mode', donde: { mode: 'orbitas' } });
    L('travesia', 20, 'el-camino-largo', 'brujula', 'El camino largo', 'Viaja a otro cuerpo desde el planetario.', 'En órbita, la línea recta es el camino más caro.', { evento: 'orbita' });
    L('travesia', 20, 'sombra-puntual', 'eclipse', 'Sombra puntual', 'Sigue un eclipse en el planetario.', 'Ha empezado a su hora y no ha esperado a nadie.', { evento: 'eclipse' });
  });
  paquete('mundos-exoticos', () => L('travesia', 25, 'x-en-el-margen', 'ojo', 'Una equis en el margen', 'Visita cinco mundos distintos en el atlas de lo imposible.', 'Cinco rarezas. El margen del Atlas empieza a quedarse corto.', { evento: ['exotico', 'scan'], donde: (d, c) => c.evento === 'exotico' || d.exotico === true, contar: 'distintos', clave: (d) => d.seed ?? d.name, objetivo: 5 }));
  paquete('superficies', () => {
    L('travesia', 15, 'huellas-propias', 'aterrizaje', 'Huellas propias', 'Baja a pie a la superficie de un mundo.', 'Pulcro ya tiene el aspirador preparado para tu vuelta.', { evento: 'land', donde: A_PIE });
    L('travesia', 25, 'cinco-horizontes', 'luna', 'Cinco horizontes', 'Pasea por cinco mundos distintos.', 'Cinco horizontes. Vistos de cerca, ninguno es recto.', { evento: 'land', donde: A_PIE, contar: 'distintos', clave: (d) => d.canon ?? d.id ?? d.seed, objetivo: 5 });
  });
  paquete('fenomenos', () => {
    L('travesia', 10, 'solo-ventanilla', 'cometa', 'Solo ventanilla', 'Coincide con un cometa en pleno vuelo.', 'Parece que corre, pero lleva siglos llegando.', { evento: 'phenomenon', donde: { type: 'cometa' } });
    L('travesia', 20, 'no-has-sido-tu', 'rayo', 'No has sido tú', 'Atraviesa una tormenta iónica hasta salir de ella.', 'La consola ha chisporroteado. No has sido tú.', { evento: 'phenomenon', donde: { type: 'tormenta', phase: ['exit', 'end'] } });
    L('travesia', 40, 'parte-del-tiempo', 'radar', 'El parte del tiempo', 'Encuéntrate con los siete fenómenos del espacio.', 'Los siete. El Paraguas pide que le pases el parte.', { evento: 'phenomenon', conjunto: FENOMENOS, clave: 'type' });
  });

  /* Guardia */
  L('guardia', 5, 'primera-orden', 'consola', 'Primera orden', 'Escribe una orden en el ordenador de a bordo.', 'MALK-OS contesta en una línea. Dos, si está hablador.', { evento: 'command' });
  L('guardia', 25, 'manual-leido', 'consola', 'Manual leído', 'Prueba doce órdenes de las que salen en la ayuda.', `Doce. El manual trae ${ORDENES.length}, pero nadie llega al final.`, { evento: 'command', contar: 'distintos', clave: 'name', objetivo: 12, donde: { name: ORDENES } }, { recompensa: 'hud:fosforo' });
  paquete('paseo-espacial', () => {
    L('guardia', 15, 'noventa-metros', 'cohete', 'Noventa metros de cable', 'Sal a pasear por el casco desde la esclusa.', 'Noventa metros de cable y ninguna prisa por recogerlos.', { evento: 'mode', donde: { mode: 'paseo' } });
    L('guardia', 30, 'chapa-y-pintura', 'llave', 'Chapa y pintura', 'Termina todas las reparaciones del casco en un mismo paseo.', 'El casco ha quedado como nuevo. Como nuevo de hace años.', { evento: 'regreso', donde: (d) => d.total > 0 && d.completadas >= d.total });
  });
  paquete('sala-maquinas', () => {
    L('guardia', 15, 'de-nada', 'llave', 'De nada', 'Repara a mano una avería del reactor.', 'Tuerca ha dicho «hmpf». Traducido: bien hecho.', { evento: 'reactor', donde: { evento: 'reparada', motivo: 'jugador' } });
    L('guardia', 25, 'tres-averias', 'tuerca', 'Mano para las tres', 'Repara las tres clases de avería: calor, fuga y contención.', 'Las tres. Tuerca te deja mirar su caja de herramientas. Mirar.', { evento: 'reactor', donde: { evento: 'reparada', motivo: 'jugador' }, conjunto: ['sobrecalentamiento', 'fuga', 'contencion'], clave: 'tipo' });
    L('guardia', 35, 'guardia-impecable', 'reactor', 'Guardia impecable', 'Termina un turno del reactor con el 85 % del tiempo estable.', 'Tres minutos sin regulador y el café sin derramar.', { evento: 'reactor', donde: { evento: 'turno', fase: 'fin', 'resultado.razon': 'fin', 'resultado.estable': { min: .85 } } }, { recompensa: 'casco:cobre' });
  });
  L('guardia', 60, 'nada-pendiente', 'insignia', 'Nada pendiente', 'Completa todas las misiones.', 'No queda nada en la lista. Ahora, sin lista.', { requiere: '@misiones' }, { recompensa: 'casco:leyenda' });

  /* Aficiones */
  L('aficiones', 20, 'cabia', 'caja', 'Cabía', 'Saca diez juegos distintos de la Kallax.', 'Diez fuera. Al volver a guardarlos, cabía uno más.', { evento: 'item', donde: { kind: 'juego' }, contar: 'distintos', objetivo: 10 });
  L('aficiones', 15, 'cinco-lomos', 'libro', 'Cinco lomos', 'Coge cinco libros o mangas de la biblioteca.', 'Cinco menos en la pila. La pila no lo ha notado.', { evento: 'item', donde: { kind: ['libro', 'manga'] }, contar: 'distintos', objetivo: 5 });
  L('aficiones', 10, 'ultima-fila', 'pelicula', 'La última fila', 'Pon una película en la sala de proyección.', 'Luces fuera. En la última fila siempre queda sitio.', { evento: 'screening' });
  paquete('recreativas', () => {
    L('aficiones', 5, 'unica-ficha', 'mando', 'La única ficha', 'Juega una partida en la sala recreativa.', 'La ficha va atada con un hilo. Por eso nunca se acaba.', { evento: 'arcade' });
    L('aficiones', 20, 'seis-de-la-casa', 'mando', 'Las seis de la casa', 'Juega a las seis máquinas del salón.', 'Izaro tiene anillos y Opalia cinturón. Los títulos van cambiados adrede.', { evento: 'arcade', contar: 'distintos', clave: 'game', objetivo: 6 });
    L('aficiones', 15, 'tres-letras', 'pluma', 'Tres letras', 'Entra en la tabla de puntuaciones de una máquina.', 'Tres letras para siempre. O hasta la próxima partida.', { evento: 'marca', donde: { puesto: { min: 0, max: 4 } } });
    L('aficiones', 30, 'bien-por-las-dos', 'trofeo', 'Bien por las dos cosas', 'Bate la mejor marca de una máquina.', 'Récord. Y la máquina, entera. Bien por las dos cosas.', { evento: 'arcade', donde: { record: true } }, { recompensa: 'hud:neon' });
    L('aficiones', 15, 'pulso-de-pinza', 'gato', 'Pulso de pinza', 'Saca un peluche de la máquina de la pinza.', 'Se queda a vivir en el sofá.', { evento: 'premio' });
    L('aficiones', 35, 'sofa-completo', 'corazon', 'Sofá completo', 'Reúne los siete peluches.', 'Siete pulpos, 56 brazos y ninguno friega. Pulcro lo ha contado.', { evento: 'premio', contar: 'maximo', campo: 'total', objetivo: 7 });
  });

  /* Secretos: hasta que caen solo se ve la pista */
  const S = (puntos, id, icono, nombre, descripcion, pista, frase, regla) => L('secretos', puntos, id, icono, nombre, descripcion, frase, regla, { oculto: true, pista });
  S(30, 'consejo-de-la-flota', 'gente', 'Incidente comunicado', 'Descubre cinco órdenes que no salen en la ayuda.', 'La ayuda de MALK-OS no lo cuenta todo.', 'El Consejo de la Flota ha sido informado. No se ha reunido nunca.', { evento: 'command', contar: 'distintos', clave: 'name', objetivo: 5, donde: { name: HUEVOS } });
  S(10, 'nada-ocurre', 'chispa', 'Nada ocurre', 'Prueba la palabra mágica en el ordenador.', 'Cinco letras de otra aventura, sin una sola vocal.', 'Nada ocurre. Eso también es un resultado.', { evento: 'command', donde: { name: 'xyzzy' } });
  S(15, 'la-cancion', 'estrella', 'La canción de las estrellas', 'Lee el capítulo 29 de Proyecto Arca.', 'Vega y Ada tienen el mismo capítulo favorito de Proyecto Arca.', 'Vega y Ada ya tienen con quién comentarlo.', { evento: 'post', donde: { id: 'proyecto-arca-29-la-cancion-de-las-estrellas' } });
  S(10, 'las-tantas', 'luna', 'Las tantas', 'Sigue a bordo entre las dos y las cinco de la madrugada.', 'En la Tierra hay horas que casi nadie ve.', 'En la Tierra son las tantas. A bordo siempre es ahora.', { evento: ['start', 'room', 'tiempo'], donde: { $hora: { min: 2, max: 4 } } });
  paquete('sala-maquinas', () => S(15, 'apagar-y-encender', 'reactor', 'Apagar y volver a encender', 'Lleva el reactor a parada de emergencia y vuelve a arrancarlo.', 'En máquinas hay una palanca que Tuerca no quiere que toques.', 'Apagar y volver a encender. Con las naves también funciona.', { evento: 'reactor', donde: { evento: 'reactivado' } }));

  /* Misiones */
  const paso = (id, texto, regla, pista) => ({ id, texto, ...(pista ? { pista } : {}), ...regla });
  const misiones = [
    { id: 'tomar-la-guardia', nombre: 'Tomar la guardia', icono: 'insignia', color: '#7fd6ff', puntos: 20, lugar: 'Puente, plano y bitácora', duracion: '5 minutos',
      descripcion: 'Lo justo para que la nave se haga a ti.', cierre: 'El panel sigue diciendo «Tripulación: 1». Por ahora, esa persona eres tú.',
      pasos: [
        paso('embarcar', 'Embarca en La Malkevnia', { evento: 'start', discreto: true }),
        paso('puente', 'Entra en el puente de mando', { evento: 'room', donde: { id: 'puente' } }, 'Está en la proa, al final del pasillo.'),
        paso('plano', 'Salta a otro compartimento desde el plano', { evento: 'teleport', donde: { via: ['mapa', 'ordenador'] } }, 'Abre el plano de la nave y elige una sala.'),
        paso('leer', 'Lee una anotación de la bitácora', { evento: 'post' }, 'Los holopaneles están en la sala de la bitácora.'),
      ] },
    con('tripulacion') && { id: 'buscar-al-polizon', nombre: 'Buscar al polizón', icono: 'gato', color: '#ff9fcf', puntos: 30, lugar: 'Toda la nave', duracion: '10 minutos', recompensa: 'hud:ronroneo',
      descripcion: 'Los sensores marcan cero polizones. En el sillón hay pelo color crema.', cierre: 'MALK-OS insiste: polizones, 0. Sputnik también insiste.',
      pasos: [
        paso('preguntar', 'Pregunta por el gato a MALK-OS', { evento: 'command', donde: { name: 'gato' } }, 'Escribe «gato» en el ordenador de a bordo.'),
        paso('maquinas', 'Mira en la sala de máquinas, que es donde hace calor', { evento: 'room', donde: { id: 'maquinas' } }),
        paso('encontrar', 'Encuentra a Sputnik', { evento: 'cat' }, 'Corre, y no le verás el pelo. Anda, y a lo mejor.'),
      ] },
    { id: 'levantar-la-carta', nombre: 'Levantar la carta', icono: 'brujula', color: '#b59bff', puntos: 40, lugar: 'Puente y lanzadera', duracion: '30 minutos', recompensa: 'casco:aurora',
      descripcion: 'Al Atlas le quedan huecos. Rellena unos cuantos.', cierre: 'La hoja ya no tiene tanto blanco.',
      pasos: [
        paso('rumbo', 'Sal al universo desde la mesa holográfica', { evento: ['mode', 'planet'], donde: (d, c) => c.evento === 'planet' || d.mode === 'universo' }),
        paso('escanear', 'Escanea el planeta de proa', { evento: 'scan' }, 'La consola de escaneo está en el puente, junto al ventanal.'),
        paso('aterrizar', 'Aterriza en tres mundos distintos', { evento: 'land', contar: 'distintos', clave: (d) => d.canon ?? d.id ?? d.seed, objetivo: 3 }, 'La consola de la lanzadera está en el puente, a babor. En vuelo libre también se aterriza.'),
        paso('semillas', 'Guarda cinco semillas distintas en el diario', { evento: SEMILLAS, contar: 'distintos', clave: 'seed', objetivo: 5 }, 'Cada escaneo de proa trae un mundo nuevo, con su semilla.'),
      ] },
    con('recreativas') && { id: 'cerrar-el-salon', nombre: 'Cerrar el salón', icono: 'mando', color: '#ff7bd5', puntos: 35, lugar: 'Sala recreativa', duracion: '15 minutos', recompensa: 'casco:neon',
      descripcion: 'Seis máquinas encendidas y nadie que eche la persiana.', cierre: 'Las máquinas se quedan encendidas. Alguien tiene que hacer compañía.',
      pasos: [
        paso('entrar', 'Entra en la sala recreativa', { evento: 'room', donde: { id: 'recreativa' } }),
        paso('tres', 'Juega a tres máquinas distintas', { evento: 'arcade', contar: 'distintos', clave: 'game', objetivo: 3 }),
        paso('record', 'Bate la mejor marca de una de ellas', { evento: 'arcade', donde: { record: true } }, 'La marca que hay que batir sale en la pantalla de cada máquina.'),
      ] },
    { id: 'tarde-en-casa', nombre: 'Pasar la tarde en casa', icono: 'pelicula', color: '#ff9bd2', puntos: 30, lugar: 'Salas de juegos, biblioteca y proyección', duracion: '20 minutos',
      descripcion: 'Un juego, un libro y una película. En ese orden o en otro.', cierre: 'La manta sigue caliente. Alguien la estaba usando.',
      pasos: [
        paso('juego', 'Saca un juego de la Kallax', { evento: 'item', donde: { kind: 'juego' } }),
        paso('libro', 'Coge un libro o un manga de la biblioteca', { evento: 'item', donde: { kind: ['libro', 'manga'] } }),
        paso('cine', 'Pon una película en la sala de proyección', { evento: 'screening' }, 'Elige una de la estantería y siéntate.'),
        paso('museo', 'Consulta un hito en un museo de superficie', { evento: 'landmark' }, 'Hay un museo en cada mundo al que baja la lanzadera.'),
      ] },
    { id: 'archivo-al-dia', nombre: 'Poner el archivo al día', icono: 'pluma', color: '#ffc27a', puntos: 30, lugar: 'Sala de la bitácora', duracion: '30 minutos',
      descripcion: 'Ada está pasando a limpio el blog entero. Lee con ella un rato.', cierre: 'Ada ha puesto una marca en el margen. Significa que sí.',
      pasos: [
        paso('cinco', 'Lee cinco anotaciones distintas', { evento: 'post', contar: 'distintos', objetivo: 5 }),
        paso('anos', 'Que sean de tres años distintos', { evento: 'post', contar: 'distintos', clave: 'year', objetivo: 3 }, 'Los holopaneles van por fecha: pasa de página para cambiar de año.'),
        paso('antigua', 'Y al menos una, de antes de 2014', { evento: 'post', donde: { year: { max: 2013 } } }),
      ] },
    (con('paseo-espacial') || con('sala-maquinas')) && { id: 'salir-a-arreglar', nombre: con('paseo-espacial') ? 'Salir a arreglar' : 'Entrar en máquinas', icono: 'tuerca', color: '#6affc8', puntos: 40, duracion: '15 minutos',
      lugar: [con('paseo-espacial') && 'Esclusa', con('sala-maquinas') && 'sala de máquinas'].filter(Boolean).join(' y ').replace(/^./, (c) => c.toUpperCase()),
      descripcion: 'La lista de Tuerca tiene más líneas que el manual.', cierre: 'Tuerca ha tachado cuatro líneas de su lista. Ha añadido cinco.',
      pasos: [
        con('paseo-espacial') && paso('esclusa', 'Entra en la esclusa', { evento: 'room', donde: { id: 'esclusa' } }),
        con('paseo-espacial') && paso('fuera', 'Engancha el cable y sal al casco', { evento: 'mode', donde: { mode: 'paseo' } }, 'Primero, el cable.'),
        con('paseo-espacial') && paso('casco', 'Repara algo en el casco', { evento: 'tarea', donde: { id: { no: 'esclusa' } } }, 'El visor señala lo que hay roto. Acércate y mantén pulsado el botón de usar.'),
        !con('paseo-espacial') && paso('maquinas', 'Entra en la sala de máquinas', { evento: 'room', donde: { id: 'maquinas' } }),
        con('sala-maquinas') && paso('averia', 'Repara a mano una avería del reactor', { evento: 'reactor', donde: { evento: 'reparada', motivo: 'jugador' } }, 'Si no hay ninguna, empieza un turno de guardia y espera.'),
        con('sala-maquinas') && paso('turno', 'Termina un turno de guardia', { evento: 'reactor', donde: { evento: 'turno', fase: 'fin', 'resultado.razon': 'fin' } }, 'Son tres minutos sin regulador automático.'),
      ].filter(Boolean) },
  ].filter(Boolean);

  // solo entran las recompensas que se pueden conseguir con lo que hay montado
  const dadas = new Set([...logros, ...misiones].flatMap((d) => [].concat(d.recompensa ?? [])));
  const desbloqueables = [...CASCOS, ...HUDS].filter((u) => u.porDefecto || dadas.has(u.id));

  // los rangos están pensados para la nave completa (unos 1250 destellos); con menos módulos bajan en proporción
  const total = [...logros.filter((d) => !d.bonus), ...misiones].reduce((a, d) => a + d.puntos, 0), k = Math.min(1, total / 1250);
  const rangos = RANGOS.map((r) => ({ ...r, min: Math.round((r.min * k) / 10) * 10 }));

  const info = {};
  for (const k of ['id', 'universo', 'vuelo']) for (const m of mundos) if (m[k]) info[m[k]] ??= k === 'universo' && m.parada ? { nombre: m.parada, tono: m.tonoParada ?? m.tono ?? null, anillos: false } : { nombre: m.nombre, tono: m.tono ?? null, anillos: !!m.anillos };

  return {
    logros, misiones, desbloqueables, categorias: CATEGORIAS, rangos, planetas: info,
    catalogos: { salas, museos, ruta },
    sistemas: { malkevnia: HOJA, aficiones: HOJA, 'vuelo-libre': HOJA, universo: HOJA, procedural: PLIEGUES, pliegues: PLIEGUES, proa: PLIEGUES, 'a pie': PLIEGUES, sistema: PLIEGUES, atlas: 'El margen del Atlas' },
    tipos: { rocoso: 'Rocoso', desertico: 'Desértico', oceanico: 'Oceánico', archipielago: 'Archipiélago', vergel: 'Vergel', tundra: 'Tundra', pantanoso: 'Pantanoso', volcanico: 'Volcánico', helado: 'Helado',
      gaseoso: 'Gigante gaseoso', jupiter_caliente: 'Júpiter caliente', gigante_helado: 'Gigante helado', mini_neptuno: 'Minineptuno', museo: 'Mundo con museo' },
  };
}

export default contenido;
