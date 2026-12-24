// Lo que cuesta de verdad en cada equipo: cuánto dura cada fase del arranque y qué pasó en cada tirón de la visita.
// Se lee en window.Malkevnia.diagnostico (lo vuelca `npm run fluidez`, de la carpeta pruebas/ de la web):
//   .arranque   [{ fase, desde, ms }]  en ms desde que se pidió la página
//   .tirones    [{ t, ms, sala, modo, programas, texturas, geometrias, luz, reflejos, quien: [{ f, donde, ms, maqueta }] }]
//               cada fotograma de más de 100 ms, con lo que se compiló o se subió en él y las funciones que más tardaron
//   .resumen()  lo mismo en texto
// Mientras no hay tirones no hace nada más que restar dos horas por fotograma.
const LARGO = 100, TOPE = 80;
const arranque = [], abiertas = new Map();

/** Marca el principio y el final de una fase del arranque. */
export const empieza = fase => { abiertas.set(fase, performance.now()); };
export const acaba = fase => { const d = abiertas.get(fase); if (d === undefined) return; abiertas.delete(fase); arranque.push({ fase, desde: Math.round(d), ms: Math.round(performance.now() - d) }); };
export const hito = fase => { arranque.push({ fase, desde: Math.round(performance.now()), ms: 0 }); };

export function crearDiagnostico({ M, sala = () => null, modo = () => 'nave' }) {
  const tirones = [], largos = [], info = M.renderer.info;
  const luz = () => { const m = M.extensiones?.iluminacion?.pipeline?.motor; return { luz: !!m?.sondas?.horneando, reflejos: m?.reflejos?.pendientes || 0 }; };
  const foto = () => ({ p: info.programs?.length || 0, t: info.memory.textures, g: info.memory.geometries });
  let antes = 0, previa = foto(), saltar = true;
  document.addEventListener('visibilitychange', () => { saltar = true; });

  // el navegador (Chrome y Edge) dice qué función retuvo cada fotograma largo
  try {
    new PerformanceObserver(l => {
      for (const e of l.getEntries()) {
        if (e.duration < LARGO) continue;
        const quien = [...e.scripts].sort((a, b) => b.duration - a.duration).slice(0, 4).map(s => ({ f: s.sourceFunctionName || s.invoker || s.invokerType, donde: (s.sourceURL || '').split('/').slice(-2).join('/').split('?')[0] + (s.sourceCharPosition > 0 ? ':' + s.sourceCharPosition : ''), ms: Math.round(s.duration), maqueta: Math.round(s.forcedStyleAndLayoutDuration || 0) }));
        const x = { t: Math.round(e.startTime), ms: Math.round(e.duration), quien }, d = tirones.find(q => q.t < x.t + x.ms + 40 && x.t < q.t + q.ms + 40);
        if (d) d.quien = quien; else { largos.push(x); if (largos.length > TOPE) largos.shift(); }
      }
    }).observe({ type: 'long-animation-frame', buffered: true });
  } catch { /* otro navegador: quedan las horas y lo que se compiló */ }

  const paso = ahora => {
    requestAnimationFrame(paso);
    const dt = ahora - antes, hoy = foto(); antes = ahora;
    if (saltar || document.hidden) { saltar = false; previa = hoy; return; }
    if (dt > LARGO) {
      const t = Math.round(ahora - dt), i = largos.findIndex(q => q.t < ahora + 40 && t < q.t + q.ms + 40);
      tirones.push({ t, ms: Math.round(dt), sala: sala(), modo: modo(), programas: hoy.p - previa.p, texturas: hoy.t - previa.t, geometrias: hoy.g - previa.g, ...luz(), quien: i < 0 ? [] : largos.splice(i, 1)[0].quien });
      if (tirones.length > TOPE) tirones.shift();
    }
    previa = hoy;
  };
  requestAnimationFrame(paso);

  return {
    arranque, tirones,
    resumen() {
      const f = arranque.slice().sort((a, b) => a.desde - b.desde).map(a => `${(a.desde / 1000).toFixed(1)} s  ${a.fase}${a.ms ? ` · ${a.ms} ms` : ''}`);
      const q = tirones.map(x => `${(x.t / 1000).toFixed(1)} s  ${x.ms} ms en ${x.modo === 'nave' ? x.sala : x.modo}${x.programas > 0 ? ` · ${x.programas} sombreadores` : ''}${x.texturas > 0 ? ` · ${x.texturas} texturas` : ''}${x.geometrias > 0 ? ` · ${x.geometrias} geometrías` : ''}${x.luz ? ' · rehaciendo la luz' : ''}${x.reflejos ? ` · ${x.reflejos} fotos por hacer` : ''}${x.quien.map(w => ` · ${w.f} (${w.donde}) ${w.ms} ms`).join('')}`);
      return ['ARRANQUE', ...f, 'TIRONES', ...(q.length ? q : ['ninguno'])].join('\n');
    },
  };
}
