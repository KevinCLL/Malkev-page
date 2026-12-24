// Qué nivel de calidad le toca a cada equipo y cómo se recuerda.
//
// Medir antes de embarcar engaña: una tarjeta que va sobrada baja sola de velocidad y tarda lo mismo haciendo menos trabajo. Una
// RTX 3090 salía con 19 ms por fotograma, bajaba de «ultra» a «medio» y no volvía. Por eso:
//   1. si se reconoce el modelo de la tarjeta, se empieza en el nivel que le toca y no se mide nada;
//   2. si el navegador lo oculta o no se conoce, se mide una sola vez, con la tarjeta caliente, y se recuerda;
//   3. a bordo solo se mueve la resolución. Lo que cuenta para el nivel son los fotogramas de verdad, y el cambio se hace al
//      empezar la visita SIGUIENTE: en marcha hay que recompilar la nave entera. La excepción es que vaya tan lenta que no se
//      pueda jugar;
//   4. se guarda por tarjeta y por tamaño de pantalla. Un nivel que no aguantó se vuelve a probar a los quince días.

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

/** Lo que se sabe de este equipo con esta pantalla: { nivel, escala, medido, vetos }, o null. */
export const recordado = gpu => { const o = leer(), r = o[cual(o, gpu)]; return r && NIVELES.includes(r.nivel) ? r : null; };
export function anotar(gpu, cambios) {
  const o = leer(), k = cual(o, gpu) || `${gpu} @${pantalla().toFixed(2)}`; o[k] = { ...o[k], ...cambios, t: Date.now() };
  const ks = Object.keys(o).sort((a, b) => (o[b].t || 0) - (o[a].t || 0)); for (const x of ks.slice(8)) delete o[x];
  try { localStorage.setItem(CLAVE, JSON.stringify(o)); } catch { /* sin almacenamiento */ }
}

/** El visitante no ha elegido nivel a mano ni ha fijado la resolución. */
export const enAuto = RP => { const p = RP?.preferencias?.() || {}; return (!p.preset || p.preset === 'auto') && p.dinamica !== false; };
/** De qué tarjeta no se sabe nada, y por tanto hay que medirla. */
export const desconocida = info => /oculta|no reconocida/i.test(info?.motivo || '');
export const techo = info => (info?.software ? 'bajo' : desconocida(info) ? (info.movil ? 'medio' : 'alto') : info?.recomendado || 'medio');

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
