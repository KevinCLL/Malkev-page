// Qué nivel de calidad le toca a cada equipo y cómo se recuerda.
//
// Medir antes de embarcar engaña: una tarjeta que va sobrada baja sola de velocidad y tarda lo mismo haciendo menos trabajo. Una
// de gama alta salía con 19 ms por fotograma, bajaba de «ultra» a «medio» y no volvía. Por eso:
//   1. si se reconoce el modelo de la tarjeta, se empieza en el nivel que le toca y no se mide nada;
//   2. si el navegador lo oculta o no se conoce, se mide una sola vez, con la tarjeta caliente, y se recuerda;
//   3. a bordo solo se mueve la resolución, y muy pocas veces (`timon`). Lo que cuenta para el nivel son los fotogramas de verdad,
//      y el cambio se hace al empezar la visita SIGUIENTE: en marcha hay que recompilar la nave entera. La excepción es que vaya
//      tan lenta que no se pueda jugar;
//   4. se guarda por tarjeta y por tamaño de pantalla. Un nivel que no aguantó se vuelve a probar a los quince días.

import { ligera } from './memoria.js';

export const NIVELES = ['bajo', 'medio', 'alto', 'ultra'];
const CLAVE = 'malkevnia.equipo.v2', VETO = 15 * 864e5;

/** Píxeles de la ventana, en potencias de dos. */
export const pantalla = () => Math.log2(Math.max(1e5, innerWidth * innerHeight * (devicePixelRatio || 1) ** 2) / 1e6);
const leer = () => { try { const o = JSON.parse(localStorage.getItem(CLAVE)); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
// «tarjeta @tamaño». Vale la apuntada que más se le parezca: 1920×1080 y 3440×1440 llevan cuentas aparte, pero estirar la ventana o
// ponerla a pantalla completa no abre otra
function cual(o, gpu) {
  const yo = pantalla(); let k = null, d = .5;
  for (const x of Object.keys(o)) { const c = x.lastIndexOf(' @'), e = Math.abs(+x.slice(c + 2) - yo); if (x.slice(0, c) === gpu && e < d) { d = e; k = x; } }
  return k;
}

/** Lo que se sabe de este equipo con esta pantalla: { nivel, escala, tope, medido, vetos }, o null. Si la visita va ligera (memoria.js), que va en «bajo» y no sube. */
export const recordado = gpu => { if (ligera()) return { nivel: 'bajo', escala: 1, medido: true, vetos: { medio: Date.now() } }; const o = leer(), r = o[cual(o, gpu)]; return r && NIVELES.includes(r.nivel) ? r : null; };
export function anotar(gpu, cambios) {
  if (ligera()) return; const o = leer(), k = cual(o, gpu) || `${gpu} @${pantalla().toFixed(2)}`; o[k] = { ...o[k], ...cambios, t: Date.now() };
  const ks = Object.keys(o).sort((a, b) => (o[b].t || 0) - (o[a].t || 0)); for (const x of ks.slice(8)) delete o[x];
  try { localStorage.setItem(CLAVE, JSON.stringify(o)); } catch { /* sin almacenamiento */ }
}

/** La resolución que no cupo la última vez; a los quince días se olvida. */
export const topeDe = r => (r?.tope > 0 && Date.now() - (r.topeT || 0) < VETO ? r.tope : 1);

/** El visitante no ha elegido nivel a mano ni ha fijado la resolución. En una visita ligera, lo que eligiera otro día no vale: con eso se cortó. */
export const enAuto = RP => { if (ligera()) return true; const p = RP?.preferencias?.() || {}; return (!p.preset || p.preset === 'auto') && p.dinamica !== false; };
/** De qué tarjeta no se sabe nada, y por tanto hay que medirla. */
export const desconocida = info => /oculta|no reconocida/i.test(info?.motivo || '');
export const techo = info => (info?.software ? 'bajo' : desconocida(info) ? (info.movil ? 'medio' : 'alto') : info?.recomendado || 'medio');

/** Con qué resolución se empieza cuando no se sabe nada: los millones de píxeles que mueve holgada cada clase de tarjeta en su nivel. */
const HOLGADA = { ultra: 3e6, alto: 2.6e6, medio: 2.3e6, bajo: 1.4e6 };
export function escalaInicial(info, ajustes) {
  const px = innerWidth * innerHeight * Math.min(devicePixelRatio || 1, ajustes?.pixelRatioMax || 1) ** 2, m = HOLGADA[ajustes?.nombre];
  return !m || desconocida(info) ? 1 : Math.round(100 * Math.min(1, Math.max(ajustes.escalaMin || .5, Math.sqrt(m / px)))) / 100;
}

/**
 * La resolución durante la visita. El afinador de rendimiento.js la sube a tientas cada pocos segundos hasta que no cabe y la vuelve a
 * bajar, y cada vuelta son dos parones y un cambio de nitidez. Este baja en cuanto la tarjeta (y no el procesador) empieza a llegar
 * tarde, y para volver a subir espera un minuto entero sin un solo fotograma tarde y a que el visitante esté quieto. Lo que no cupo
 * se recuerda (`tope`).
 */
export function timon({ escala, minima = .5, tope = 1, poner, alCambiar = () => {} }) {
  const N = 120; let n = 0, tarde = 0, suma = 0, descanso = 0, sinTardar = 0, tras = Infinity, desde = 1;
  const mover = v => { escala = Math.round(100 * Math.min(1, Math.max(minima, v))) / 100; n = tarde = suma = 0; descanso = 700; sinTardar = 0; poner(escala); alCambiar({ escala, tope }); };
  return {
    get escala() { return escala; }, get tope() { return tope; },
    /** `dt`: lo que ha durado; `cpu`: lo que tardó la página; `meta`: lo que debería durar; `quieto`: ms que lleva el visitante sin moverse ni mirar. */
    fotograma({ dt, cpu = 0, meta = 1000 / 60, quieto = 0 }) {
      if (!(dt > 0) || dt > 250) return;
      if (descanso > 0) { descanso -= dt; return; }
      tras += dt; n++; suma += dt; const t = dt > meta * 1.45 && cpu < meta * .8;
      if (t) tarde++;
      if (n < N && tarde < 8) return;
      const media = suma / n, parte = tarde / n, justa = parte > .045 || (media > meta * 1.1 && cpu < meta * .8); sinTardar = tarde ? 0 : sinTardar + suma; n = tarde = suma = 0;
      if (justa) {
        if (escala <= minima + .005) return;
        // lo que se acababa de subir no cabía: se vuelve a donde estaba y no se prueba más
        if (tras < 20000) { tope = desde; tras = Infinity; return mover(desde); }
        // con la pantalla marcando el paso, pasarse un poco ya cuesta un fotograma entero: si tardan pocos, basta con bajar un poco
        mover(escala * (parte < .35 ? .94 : Math.min(.92, Math.max(.8, .96 * Math.sqrt(meta / media)))));
      } else if (sinTardar > 60000 && quieto > 500 && escala < Math.min(1, tope) - .02) { desde = escala; mover(Math.min(tope, escala + .05)); tras = 0; }
    },
    /** Tras una pausa, un viaje o un menú: lo contado hasta ahora no vale. */
    descansar(ms = 700) { descanso = Math.max(descanso, ms); n = tarde = suma = 0; },
  };
}

/**
 * Mira los fotogramas de la visita y decide el nivel de la próxima. `afinador` es el de rendimiento.js; `cambiarYa(nivel)` se
 * llama solo si a la resolución mínima no se llega ni a 26 fotogramas por segundo.
 */
export function vigilar({ RP, info, afinador, aBordo = () => true, cambiarYa = null }) {
  const gpu = info?.gpu; if (!gpu || !RP) return { parar() {} };
  let justa = 0, imposible = 0, buena = 0, seg = 0, hecho = false;
  const reloj = setInterval(() => {
    const a = afinador(), aj = RP.ajustes?.(); if (!a || !aj || a.pausado || document.hidden || !aBordo() || !enAuto(RP) || !(a.fps > 0)) return;
    if (++seg < 5) return;                                        // recién embarcado no dice nada
    const i = NIVELES.indexOf(aj.nombre), esc = RP.escala(), alMinimo = esc <= aj.escalaMin + .01, meta = a.objetivoEfectivo;
    justa = alMinimo && a.fps < meta * .82 ? justa + 1 : Math.max(0, justa - .5);
    imposible = alMinimo && a.fps < 26 ? imposible + 1 : Math.max(0, imposible - 1);
    if (esc >= .97 && a.fps >= meta * .95) buena++;
    if (seg % 10 === 0 && !hecho) anotar(gpu, { nivel: recordado(gpu)?.nivel || aj.nombre, escala: esc });
    if (hecho || i < 0) return;
    const sabido = recordado(gpu), vetos = sabido?.vetos || {};
    if (justa >= 15 && i > 0) {
      hecho = true; anotar(gpu, { nivel: NIVELES[i - 1], escala: 1, vetos: { ...vetos, [aj.nombre]: Date.now() } });
      if (imposible >= 10) cambiarYa?.(NIVELES[i - 1]);
    } else if (buena >= 40 && i < NIVELES.indexOf(techo(info)) && !(Date.now() - (vetos[NIVELES[i + 1]] || 0) < VETO)) {
      hecho = true; anotar(gpu, { nivel: NIVELES[i + 1], escala: .85 });      // cabe el siguiente: se probará en la próxima visita
    }
  }, 1000);
  return { parar() { clearInterval(reloj); } };
}
