// Entrar en un viaje sin esperar de brazos cruzados.
//
// Al pedir un viaje la nave se oscurece y, ya en negro, se prepara el viaje. Eran 0,6 s mirando cómo se apagaba la imagen antes de
// empezar a trabajar, en cada viaje. El fundido lo mueve la tarjeta gráfica ella sola, así que en cuanto la imagen ha empezado a
// irse ya se puede preparar el viaje debajo, aunque la página se pare: nadie ve parada una imagen que se está apagando. El viaje
// se queda transparente hasta que está todo negro, y entonces se destapa.
//
//   const luz = await oscurecer();   // la nave ya se está apagando: se puede empezar a trabajar
//   …crear el viaje, con su caja en opacity 0…
//   await luz.negro;                 // ya no se ve nada
//
// Los tres viajes de la nave (universo, vuelo y museos) lo usan desde sus propios ficheros, por MALKEVNIA_FUNDIDO.
import { ensayarPaneles } from './paneles.js';

const OSCURECE = 350, ASOMA = 110;   // ms: lo que dura el fundido a negro (estilo.css) y lo que se le deja antes de ponerse a trabajar
const espera = ms => new Promise(r => setTimeout(r, ms)), YA = { negro: Promise.resolve() };

export async function oscurecer() {
  const f = document.getElementById('fade'); if (!f) return YA;
  f.style.opacity = 1;
  if (getComputedStyle(f).opacity === '1') return YA;            // ya estaba en negro (de un viaje a otro), o sin animaciones
  const negro = espera(OSCURECE); await espera(ASOMA);
  return { negro };
}
/** A negro del todo, para salir de un viaje. */
export const aNegro = async () => { yendose(); return (await oscurecer()).negro; };

let yendose = () => {};
/**
 * Abre la cortina sobre un viaje recién llegado, con sus paneles ya ensayados (paneles.js). Si mientras tanto el capitán se va, acaba en el acto y la
 * abre la vuelta: el ensayo de un viaje que ya no está en la página espera hasta su tope, y mientras no se podía bajar a otro museo.
 */
export async function abrirSobre(caja, viaje) {
  const f = document.getElementById('fade'), seVa = new Promise(r => { yendose = () => r(true); });
  if (await Promise.race([seVa, ensayarPaneles(caja, viaje).catch(e => console.warn('paneles', e))]) === true) return;
  if (f) f.style.opacity = 0;
  dispatchEvent(new Event('malkevnia:cortina'));   // si se veía la pantalla de carga, se va ahora (modulos/intro/montaje.js, en PARCHES)
}

export function ponerFundido() { window.MALKEVNIA_FUNDIDO = { oscurecer, aNegro, abrirSobre }; }

/**
 * Lo que solo se descarga al pedir un viaje se trae a bordo en ratos libres, de uno en uno y sin prisa. No se ejecuta nada: queda leído y
 * preparado, y la primera vez que se abre un viaje no hay que esperarlo.
 */
const VIAJES = [
  'modulos/vuelo-libre/vuelo-libre.js', 'modulos/planetas-hobby/planetas-hobby.js',
  'universo-3d/ship.js', ...['thalassa', 'brasa', 'verdalia', 'gelida', 'abismo', 'opalia', 'izaro'].map(p => `universo-3d/planets/${p}.js`),
  'modulos/mundos-exoticos/visor.js', 'modulos/mundos-exoticos/postpro.js', 'modulos/mundos-exoticos/escaparate.js',
];
export async function adelantarViajes() {
  const libre = () => new Promise(r => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 4000 }) : setTimeout(r, 400)));
  if (navigator.connection?.saveData) return;
  await espera(5000);
  for (const v of VIAJES) {
    await libre();
    const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = new URL(v, document.baseURI).href; l.fetchPriority = 'low';
    await new Promise(r => { l.onload = l.onerror = r; document.head.appendChild(l); });
  }
}
