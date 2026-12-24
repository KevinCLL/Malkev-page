// Se ejecuta ANTES que el script de la nave (construir.py lo inserta tras el importmap).
// Prepara lo que la nave lee al arrancar: datos reales, la capa unificada como extra,
// el registro de audio compartido y el destino de un enlace profundo.
import { instalarRegistro } from './audio.js';
import { leerDestino } from './enlaces.js';
import * as FILMOTECA from '../datos/filmoteca.js';

instalarRegistro();

const films = FILMOTECA.CINE || FILMOTECA.FILMOTECA || null;
window.MALKEVNIA_DATA = Object.assign({}, window.MALKEVNIA_DATA, films ? { films } : {});
window.MALKEVNIA_EXTRA = [...(window.MALKEVNIA_EXTRA || []), './unificada/capa.js'];
window.MALKEVNIA_DESTINO = leerDestino();
