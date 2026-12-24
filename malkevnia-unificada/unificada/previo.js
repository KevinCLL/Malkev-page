// Se ejecuta ANTES que el script de la nave (construir.py lo inserta tras el importmap).
// Prepara lo que la nave lee al arrancar: datos reales, la capa unificada como extra,
// el registro de audio compartido, el destino de un enlace profundo, el telón y el botón EMBARCAR.
import { instalarRegistro } from './audio.js';
import { leerDestino } from './enlaces.js';
import { echarTelon, vigilarEmbarque } from './arranque.js';
import { hito } from './diagnostico.js';
import { crearHorno } from './horno.js';
import * as FILMOTECA from '../datos/filmoteca.js';

instalarRegistro();
window.MALKEVNIA_HORNO = crearHorno();

const films = FILMOTECA.CINE || FILMOTECA.FILMOTECA || null;
window.MALKEVNIA_DATA = Object.assign({}, window.MALKEVNIA_DATA, films ? { films } : {});
window.MALKEVNIA_EXTRA = [...(window.MALKEVNIA_EXTRA || []), './unificada/capa.js'];
window.MALKEVNIA_DESTINO = leerDestino();
// la nave avisa justo antes de su primer fotograma
hito('capa pedida');
addEventListener('malkevnia:start', () => hito('a bordo'), { once: true });
addEventListener('malkevnia:ready', e => { hito('nave creada'); try { echarTelon(e.detail); } catch (x) { console.warn('telón', x); } }, { once: true });
vigilarEmbarque(document.getElementById('go'));
// la cinemática se engancha a EMBARCAR y se prepara a la vez que la nave (modulos/intro, sin Three.js hasta que toca)
window.MALKEVNIA_APERTURA = import('../modulos/intro/apertura.js').catch(() => null);
