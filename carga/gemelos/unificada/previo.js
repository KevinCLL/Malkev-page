// Se ejecuta ANTES que el script de la nave (construir.py lo inserta tras el importmap).
// Prepara lo que la nave lee al arrancar: datos reales, la capa unificada como extra,
// el registro de audio compartido, el destino de un enlace profundo, el telón y el botón EMBARCAR.
import { Clock, WebGLRenderer } from 'three';
import { ponerSiesta } from './siesta.js';
import { ponerRed } from './sano.js';
import { sinParpadeo, cuadro } from './lienzos.js';
import { preguntarSinEsperar } from './listos.js';
import { recordarTarjeta } from './tarjeta.js';
import { ponerGemelos } from './gemelos.js';
import { ponerFundido, adelantarViajes } from './fundido.js';
import { instalarRegistro } from './audio.js';
import { leerDestino } from './enlaces.js';
import { echarTelon, vigilarEmbarque } from './arranque.js';
import { hito, ponerCronometro } from './diagnostico.js';
import { crearHorno } from './horno.js';
import { pedirLetras } from './letras.js';
import * as FILMOTECA from '../datos/filmoteca.js';

ponerSiesta();                 // lo primero: por aquí pasa cada fotograma que se pide
ponerRed();                    // antes de que nadie compile un sombreador
sinParpadeo();                 // y antes de que nadie cree su lienzo ni pida fotogramas
preguntarSinEsperar();         // ni pregunte si ya está compilado o qué tarjeta hay
recordarTarjeta();
ponerGemelos();                // cuando ya está todo lo demás: pide sus sombreadores por el mismo camino que Three
ponerFundido();
ponerCronometro();
window.MALKEVNIA_LETRAS = pedirLetras();
// El reloj de Three da la hora en que le toca a cada módulo, y esa baila varios milisegundos según lo ocupado que esté el
// procesador: con 60 fotogramas por segundo clavados, el paso medía 12, 21, 15 ms… y al andar se notaba como un temblor. La hora
// del fotograma es la misma para todos y va al ritmo de la pantalla.
Clock.prototype.getDelta = function () {
  if (this.autoStart && !this.running) { this.start(); return 0; }
  if (!this.running) return 0;
  const n = cuadro(), d = Math.max(0, n - this.oldTime) / 1000;
  this.oldTime = n; this.elapsedTime += d; return d;
};
// Preguntar a la tarjeta por los errores de cada sombreador la hace esperar cuatro veces por programa, con la página parada. Three lo
// hace en cada dibujante nuevo, y casi todos los viajes traen el suyo: solo se pregunta en las pruebas (?depurar=1).
const depurar = !!window.MALKEVNIA_DEPURAR || /[?&]depurar=1/.test(location.search);
Object.defineProperty(WebGLRenderer.prototype, 'debug', { configurable: true, get() { return this.mkDebug; }, set(v) { if (v) v.checkShaderErrors = depurar; this.mkDebug = v; } });
instalarRegistro();
// El primer AudioContext espera a que Chrome tenga en marcha su proceso de sonido: en la primera visita, con la tarjeta compilando, de 0,4 a 1 s con la
// página parada. Preguntar qué altavoces hay lo arranca por detrás. No pide permiso a nadie, y la respuesta no se usa.
navigator.mediaDevices?.enumerateDevices?.().catch(() => {});
window.MALKEVNIA_HORNO = crearHorno();

const films = FILMOTECA.CINE || FILMOTECA.FILMOTECA || null;
window.MALKEVNIA_DATA = Object.assign({}, window.MALKEVNIA_DATA, films ? { films } : {});
window.MALKEVNIA_EXTRA = [...(window.MALKEVNIA_EXTRA || []), './unificada/capa.js'];
window.MALKEVNIA_DESTINO = leerDestino();
// la nave avisa justo antes de su primer fotograma
hito('capa pedida');
addEventListener('malkevnia:start', () => { hito('a bordo'); adelantarViajes(); }, { once: true });
addEventListener('malkevnia:ready', e => { hito('nave creada'); try { echarTelon(e.detail); } catch (x) { console.warn('telón', x); } }, { once: true });
vigilarEmbarque(document.getElementById('go'));
// la cinemática se engancha a EMBARCAR y se prepara a la vez que la nave (modulos/intro, sin Three.js hasta que toca)
window.MALKEVNIA_APERTURA = import('../modulos/intro/apertura.js').catch(() => null);
