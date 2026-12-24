// Extensiones que la capa unificada monta encima de la nave (ver CONTRATO.md, sección 2).
// entrada: ruta relativa a esta carpeta (unificada/). Cada una se carga en paralelo, en su try/catch,
// y sale en la pantalla de carga. `activa()` decide si se carga (por ejemplo, tras un interruptor).
// Para añadir un módulo de otro hilo: su carpeta va a modulos/<nombre>/ (construir.py la copia) y su
// entrada queda aquí. construir.py sigue sus import: si falta algún fichero (módulo a medio subir), deja la
// entrada comentada en la build. `requiere` lista lo que se carga con rutas calculadas, que no puede rastrear.
const extensiones = [
  // exploración
  { id: 'civilizaciones', nombre: 'Civilizaciones', entrada: '../modulos/civilizaciones/montaje.js' },
  { id: 'sistemas-estelares', nombre: 'Cartografía estelar', entrada: '../modulos/sistemas-estelares/montaje.js' },
  // (omitida en esta build, falta algún fichero) { id: 'mundos-exoticos', nombre: 'Mundos exóticos', entrada: '../modulos/mundos-exoticos/montaje.js' },
  // (omitida en esta build, falta algún fichero) { id: 'fenomenos', nombre: 'Fenómenos espaciales', entrada: '../modulos/fenomenos/montaje.js', requiere: ['../modulos/fenomenos/tipos/asteroides.js', '../modulos/fenomenos/tipos/cometa.js', '../modulos/fenomenos/tipos/nebulosa.js', '../modulos/fenomenos/tipos/pulsar.js', '../modulos/fenomenos/tipos/erupcion.js', '../modulos/fenomenos/tipos/tormenta.js', '../modulos/fenomenos/tipos/chatarra.js'] },
  // (omitida en esta build, falta algún fichero) { id: 'superficies', nombre: 'Superficies a pie', entrada: '../modulos/superficies/montaje.js' },
  // (omitida en esta build, falta algún fichero) { id: 'paseo-espacial', nombre: 'Paseo espacial', entrada: '../modulos/paseo-espacial/montaje.js' },
  // a bordo
  { id: 'libreria-3d', nombre: 'Biblioteca', entrada: '../modulos/libreria-3d/montaje.js' },
  // (omitida en esta build, falta algún fichero) { id: 'iluminacion', nombre: 'Iluminación', entrada: '../modulos/iluminacion/montaje.js' },
  // (omitida en esta build, falta algún fichero) { id: 'camarote', nombre: 'Camarote del capitán', entrada: '../modulos/camarote/montaje.js' },
  // (omitida en esta build, falta algún fichero) { id: 'sala-maquinas', nombre: 'Reactor', entrada: '../modulos/sala-maquinas/montaje.js' },
  // (omitida en esta build, falta algún fichero) { id: 'orbitas', nombre: 'Planetario', entrada: '../modulos/orbitas/montaje.js' },
  // (omitida en esta build, falta algún fichero) { id: 'recreativas', nombre: 'Recreativas', entrada: '../modulos/recreativas/montaje.js' },
  { id: 'tripulacion', nombre: 'Tripulación', entrada: '../modulos/tripulacion/montaje.js' },
  // (omitida en esta build, falta algún fichero) { id: 'cuerpo-fps', nombre: 'Cuerpo del capitán', entrada: '../modulos/cuerpo-fps/montaje.js' },
  // (omitida en esta build, falta algún fichero) { id: 'logros', nombre: 'Logros', entrada: '../modulos/logros/montaje.js' },
  // (omitida en esta build, falta algún fichero) { id: 'vr', nombre: 'Realidad virtual', entrada: '../modulos/vr/montaje.js' },
];
export default extensiones;
