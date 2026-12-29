// indice.js · Los trece capítulos, en orden de guion. Aquí solo va lo que la radio necesita antes de abrir ninguno; lo demás se carga al sintonizarlo.
//   dial: dónde cae su señal, de 0 a 1 · texto: lo que se oye (o una función que lo da) · modo: cómo se deja encontrar (historia/sintonia.js) · listo: ya se puede jugar
/** Las mediciones que lleva Paciencia de su piedra 1: una cada hora en punto, sin fallar ninguna. */
export const medicion = (t = Date.now()) => (324132 + Math.floor((t - Date.UTC(2026, 11, 24, 12)) / 36e5)).toLocaleString('de-DE');
export const CAPITULOS = [
  { id: 'farolillo', listo: true, n: 1, titulo: 'La luz de la escalera', texto: 'Ya enciendo yo hasta que vuelvan.', dial: 0.42, carga: () => import('./01-farolillo.js') },
  { id: 'paciencia', listo: true, n: 2, titulo: 'Piedra 1', texto: () => `Piedra 1, medición ${medicion()}: igual.`, dial: 0.14, carga: () => import('./02-paciencia.js') },
  { id: 'marea', listo: true, n: 3, titulo: 'La segunda parte', texto: 'No puedo hablar. Vamos por la segunda parte.', dial: 0.63, modo: 'callada', carga: () => import('./03-marea.js') },
  { id: 'cometa', listo: true, n: 4, titulo: 'Despacio', texto: 'Por fin voy despacio. Qué bien se ve.', dial: 0.28, modo: 'deriva', carga: () => import('./04-cometa.js') },
  { id: 'polilla', listo: true, n: 5, titulo: 'Luz. Luz. Luz.', texto: 'Luz. Luz. Luz.', dial: 0.9, modo: 'repite', carga: () => import('./05-polilla.js') },
  { id: 'lirio', listo: true, n: 6, titulo: 'Cómo era la luz', texto: 'Aquí la luz es buena. Me quedo.', dial: 0.05, modo: 'cerrada', carga: () => import('./06-lirio.js') },
  { id: 'errante', listo: true, n: 7, titulo: '¿Esto ya lo había visto?', texto: '¿Esto ya lo había visto? Da igual. Precioso.', dial: 0.5, modo: 'garabato', carga: () => import('./07-errante.js') },
  { id: 'duermevela', listo: true, n: 8, titulo: 'Cinco minutos más', texto: 'Cinco minutos más.', dial: 0.71, modo: 'dormida', carga: () => import('./08-duermevela.js') },
  { id: 'nana', listo: true, n: 9, titulo: 'Cada cuarenta y un segundos', texto: 'Mmm, mmm, mmm… (se repite)', dial: 0.35, modo: 'entera', carga: () => import('./09-nana.js') },
  { id: 'grulla', listo: true, n: 10, titulo: 'La otra cara', texto: 'Por este lado también hay dibujo.', dial: 0.21, modo: 'reves', carga: () => import('./10-grulla.js') },
  { id: 'linterna', listo: true, n: 11, titulo: 'Entro un momento', texto: 'Entro un momento. No apaguéis.', dial: 0.79, modo: 'lejos', carga: () => import('./11-linterna.js') },
  { id: 'vigia', listo: true, n: 12, titulo: 'Novedad', texto: 'Sin novedad. Sigo mirando.', dial: 0.56, modo: 'parte', carga: () => import('./12-vigia.js') },
  { id: 'sextante', listo: true, n: 13, titulo: 'Todo cuadra, menos lo bonito', texto: 'Revisado. Todo cuadra, menos lo bonito.', dial: 0.97, modo: 'corrige', carga: () => import('./13-sextante.js') },
];
export const textoDe = c => typeof c.texto === 'function' ? c.texto() : c.texto;
/** El que no sale en la radio: se abre cuando ya no queda ninguno. */
export const CASA = { id: 'casa', n: 14, titulo: '¡A merendar!', carga: () => import('./14-casa.js') };
export const de = id => id === CASA.id ? CASA : CAPITULOS.find(c => c.id === id);
