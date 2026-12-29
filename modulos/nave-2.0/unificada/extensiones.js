// Extensiones que la capa unificada monta encima de la nave (ver CONTRATO.md, sección 2).
// entrada: ruta relativa a esta carpeta (unificada/). Cada una se carga en paralelo, en su try/catch,
// y sale en la pantalla de carga. `activa()` decide si se carga (por ejemplo, tras un interruptor).
// Para añadir un módulo de otro hilo: su carpeta va a modulos/<nombre>/ (construir.py la copia) y su
// entrada queda aquí. construir.py sigue sus import: si falta algún fichero (módulo a medio subir), deja la
// entrada comentada en la build. `requiere` lista lo que se carga con rutas calculadas, que no puede rastrear.
// `espera`: milisegundos antes de darla por perdida (60000 si no se dice nada: en un equipo lento, la primera carga para el hilo más de 15 s).
const extensiones = [
  { id: 'intro', nombre: 'Cinemática de arranque', entrada: '../modulos/intro/montaje.js', requiere: ['../universo-3d/ship.js'] },
  // exploración
  { id: 'civilizaciones', nombre: 'Civilizaciones', entrada: '../modulos/civilizaciones/montaje.js' },
  { id: 'sistemas-estelares', nombre: 'Cartografía estelar', entrada: '../modulos/sistemas-estelares/montaje.js' },
  { id: 'mundos-exoticos', nombre: 'Mundos exóticos', entrada: '../modulos/mundos-exoticos/montaje.js' },
  { id: 'fenomenos', nombre: 'Fenómenos espaciales', entrada: '../modulos/fenomenos/montaje.js', requiere: ['../modulos/fenomenos/tipos/asteroides.js', '../modulos/fenomenos/tipos/cometa.js', '../modulos/fenomenos/tipos/nebulosa.js', '../modulos/fenomenos/tipos/pulsar.js', '../modulos/fenomenos/tipos/erupcion.js', '../modulos/fenomenos/tipos/tormenta.js', '../modulos/fenomenos/tipos/chatarra.js'] },
  { id: 'superficies', nombre: 'Superficies a pie', entrada: '../modulos/superficies/montaje.js' },
  { id: 'paseo-espacial', nombre: 'Paseo espacial', entrada: '../modulos/paseo-espacial/montaje.js' },
  // a bordo
  { id: 'libreria-3d', nombre: 'Biblioteca', entrada: '../modulos/libreria-3d/montaje.js' },
  { id: 'iluminacion', nombre: 'Iluminación', entrada: '../modulos/iluminacion/montaje.js', espera: 40000 },
  { id: 'camarote', nombre: 'Camarote del capitán', entrada: '../modulos/camarote/montaje.js' },
  { id: 'sala-maquinas', nombre: 'Reactor', entrada: '../modulos/sala-maquinas/montaje.js' },
  { id: 'orbitas', nombre: 'Planetario', entrada: '../modulos/orbitas/montaje.js' },
  { id: 'recreativas', nombre: 'Recreativas', entrada: '../modulos/recreativas/montaje.js' },
  { id: 'sala-cine', nombre: 'Butacas del cine', entrada: '../modulos/sala-cine/montaje.js' },
  { id: 'tripulacion', nombre: 'Tripulación', entrada: '../modulos/tripulacion/montaje.js' },
  { id: 'cuerpo-fps', nombre: 'Cuerpo del capitán', entrada: '../modulos/cuerpo-fps/montaje.js' },
  { id: 'logros', nombre: 'Logros', entrada: '../modulos/logros/montaje.js' },
  // la historia: aquí solo su entrada, en la pared del pasillo. Lo demás se baja al ir a ella (modulos/historia/montaje.js)
  { id: 'historia', nombre: 'Registros del pasillo', entrada: '../modulos/historia/montaje.js' },
];
export default extensiones;
