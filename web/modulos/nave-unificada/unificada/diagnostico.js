//# allFunctionsCalledOnLoad
// Lo que cuesta de verdad en cada equipo: cuánto dura cada fase del arranque, qué pasó en cada tirón de la visita y qué fotogramas
// llegan tarde. Se lee en window.Malkevnia.diagnostico (lo vuelca `npm run fluidez`, de la carpeta pruebas/ de la web):
//   .arranque   [{ fase, desde, ms }]  en ms desde que se pidió la página
//   .tirones    [{ t, ms, sala, modo, programas, texturas, geometrias, luz, reflejos, quien: [{ f, donde, ms, maqueta }] }]
//               cada fotograma de más de 100 ms, con lo que se compiló o se subió en él y las funciones que más tardaron
//   .saltos     [{ t, ms, sala, modo, cpu, espera, dibujar, trabajos: [[quien, ms]], resolucion, puerta, programas, texturas, geometrias, luz, reflejos, quien }]
//               cada fotograma de menos de 100 ms que llegó tarde (más de vez y media lo que dura uno). `cpu` es lo que tardó la página en
//               prepararlo: si es poco, quien llegó tarde fue la tarjeta gráfica. `espera`, lo que estuvo ocupada antes de empezar
//   .salas      { sala: { cuadros, saltos, tarjeta, tirones, peor } }  los totales de cada sala o viaje
//   .periodo    lo que dura un fotograma en esta pantalla, en ms
//   .resumen()  lo mismo en texto
// Cuesta un mensaje y unas restas por fotograma.
const LARGO = 100, TARDE = 1.5, TOPE = 80, TOPE_SALTOS = 240;
const arranque = [], abiertas = new Map();

/** Marca el principio y el final de una fase del arranque. */
export const empieza = fase => { abiertas.set(fase, performance.now()); };
export const acaba = fase => { const d = abiertas.get(fase); if (d === undefined) return; abiertas.delete(fase); arranque.push({ fase, desde: Math.round(d), ms: Math.round(performance.now() - d) }); };
export const hito = fase => { arranque.push({ fase, desde: Math.round(performance.now()), ms: 0 }); };

/* ---------- quién trabaja en cada fotograma ---------- */
// La nave llama a estas dos (parches de construir.py en index.html): una al apuntarse una pieza y otra cada vez que la ejecuta.
const firmas = new WeakMap(); let trabajos = [];
export const apuntar = (quien, ms) => { if (ms > .4) trabajos.push([quien, ms]); };
const firmar = f => { if (typeof f === 'function' && !firmas.has(f)) firmas.set(f, new Error().stack || ''); };
export function ponerCronometro() { globalThis.MALKEVNIA_FIRMA = firmar; globalThis.MALKEVNIA_CRONO = apuntar; }
/** Cronometra un método de un objeto; sale en los saltos con ese nombre. */
export function cronometrar(o, metodo, nombre) {
  const f = o?.[metodo]; if (typeof f !== 'function') return;
  try { o[metodo] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { apuntar(nombre, performance.now() - t); } }; } catch { /* no se deja */ }
}
const nombreDe = q => {
  if (typeof q !== 'function') return String(q);
  const l = (firmas.get(q) || '').split('\n').map(x => /([\w-]+\/[\w-]+\.js)(?:\?[^:]*)?:(\d+)/.exec(x)).filter(x => x && !/unificada\/diagnostico|three/.test(x[1]));
  return l.length ? `${l[0][1]}:${l[0][2]}` : (q.name || String(q).replace(/\s+/g, ' ').slice(0, 60));
};

export function crearDiagnostico({ M, sala = () => null, modo = () => 'nave' }) {
  const tirones = [], largos = [], saltos = [], salas = {}, info = M.renderer.info;
  const luz = () => { const m = M.extensiones?.iluminacion?.pipeline?.motor; return { luz: !!m?.sondas?.horneando, reflejos: m?.reflejos?.pendientes || 0 }; };
  const foto = () => ({ p: info.programs?.length || 0, t: info.memory.textures, g: info.memory.geometries, r: M.renderer.domElement.width, d: !!M.visibilidad?.moviendo });
  let antes = 0, previa = foto(), saltar = true, periodo = 1000 / 60, ritmo = [], este = null, oyente = null;
  document.addEventListener('visibilitychange', () => { saltar = true; });

  // el navegador (Chrome y Edge) dice qué función retuvo cada fotograma de más de 50 ms
  try {
    new PerformanceObserver(l => {
      for (const e of l.getEntries()) {
        const quien = [...e.scripts].sort((a, b) => b.duration - a.duration).slice(0, 4).map(s => ({ f: s.sourceFunctionName || s.invoker || s.invokerType, donde: (s.sourceURL || '').split('/').slice(-2).join('/').split('?')[0] + (s.sourceCharPosition > 0 ? ':' + s.sourceCharPosition : ''), ms: Math.round(s.duration), maqueta: Math.round(s.forcedStyleAndLayoutDuration || 0) }));
        const x = { t: Math.round(e.startTime), ms: Math.round(e.duration), quien }, toca = q => q.t < x.t + x.ms + 40 && x.t < q.t + q.ms + 40, d = tirones.find(toca) || saltos.findLast?.(toca);
        if (d) d.quien = quien; else { largos.push(x); if (largos.length > TOPE) largos.shift(); }
      }
    }).observe({ type: 'long-animation-frame', buffered: true });
  } catch { /* otro navegador: quedan las horas y lo que se compiló */ }

  // el mensaje llega cuando la página ha terminado el fotograma entero: lo de todos los módulos y la maquetación
  const canal = new MessageChannel(); canal.port1.onmessage = () => cerrar();
  const cerrar = () => { if (!este || este.fin) return; este.fin = performance.now(); este.trabajos = trabajos; trabajos = []; };

  const paso = ahora => {
    requestAnimationFrame(paso); cerrar();
    const inicio = performance.now(), dt = ahora - antes, hoy = foto(), era = este, x = previa;
    antes = ahora; previa = hoy; trabajos = []; este = { inicio, espera: Math.max(0, inicio - ahora), fin: 0, trabajos: [] }; canal.port2.postMessage(0);
    if (saltar || document.hidden) { saltar = false; return; }
    if (dt > 2 && dt < 60) { ritmo.push(dt); if (ritmo.length >= 90) { const o = ritmo.sort((a, b) => a - b); periodo = o[Math.floor(o.length * .4)]; ritmo = []; } }
    const m = modo(), donde = m === 'nave' ? sala() || 'pasillo' : m, s = (salas[donde] ||= { cuadros: 0, saltos: 0, tarjeta: 0, tirones: 0, peor: 0 });
    s.cuadros++; if (dt > s.peor) s.peor = Math.round(dt);
    if (era) oyente?.({ dt, cpu: (era.fin || inicio) - era.inicio + este.espera });
    const largo = dt > LARGO; if (!largo && (dt < Math.max(periodo * TARDE, periodo + 5) || !era)) return;
    const t = Math.round(ahora - dt), i = dt < 45 ? -1 : largos.findIndex(q => q.t < ahora + 40 && t < q.t + q.ms + 40);
    const quien = i < 0 ? [] : largos.splice(i, 1)[0].quien, algo = { t, ms: Math.round(dt), sala: sala(), modo: m, programas: hoy.p - x.p, texturas: hoy.t - x.t, geometrias: hoy.g - x.g, ...luz(), quien };
    if (largo) { s.tirones++; tirones.push(algo); if (tirones.length > TOPE) tirones.shift(); return; }
    const cpu = (era.fin || inicio) - era.inicio, r = v => Math.round(v * 10) / 10;
    s.saltos++; if (cpu + este.espera < periodo * .8) s.tarjeta++;
    const por = new Map(); for (const [q, v] of era.trabajos) por.set(q, (por.get(q) || 0) + v);
    saltos.push({ ...algo, cpu: r(cpu), espera: r(este.espera), dibujar: r(por.get('dibujar') || 0), trabajos: [...por].filter(q => q[0] !== 'dibujar').sort((a, b) => b[1] - a[1]).slice(0, 4).map(([q, v]) => [nombreDe(q), r(v)]), resolucion: hoy.r !== x.r ? `${x.r} → ${hoy.r}` : null, puerta: hoy.d || x.d });
    if (saltos.length > TOPE_SALTOS) saltos.shift();
  };
  requestAnimationFrame(paso);

  const hecho = x => `${x.programas > 0 ? ` · ${x.programas} sombreadores` : ''}${x.texturas > 0 ? ` · ${x.texturas} texturas` : ''}${x.geometrias > 0 ? ` · ${x.geometrias} geometrías` : ''}${x.luz ? ' · rehaciendo la luz' : ''}${x.reflejos ? ` · ${x.reflejos} fotos por hacer` : ''}${(x.quien || []).map(w => ` · ${w.f} (${w.donde}) ${w.ms} ms`).join('')}`;
  const sitio = x => (x.modo === 'nave' ? x.sala : x.modo), hora = x => `${(x.t / 1000).toFixed(1)} s`;
  return {
    arranque, tirones, saltos, salas, get periodo() { return Math.round(periodo * 100) / 100; },
    /** `f({ dt, cpu })` en cada fotograma, con lo que duró y lo que tardó la página en prepararlo, en ms. */
    oir(f) { oyente = f; },
    /** Empieza la cuenta de cero (al entrar en una sala, por ejemplo); el arranque se queda. */
    borrar() { tirones.length = saltos.length = 0; for (const k in salas) delete salas[k]; },
    resumen() {
      const f = arranque.slice().sort((a, b) => a.desde - b.desde).map(a => `${(a.desde / 1000).toFixed(1)} s  ${a.fase}${a.ms ? ` · ${a.ms} ms` : ''}`);
      const q = tirones.map(x => `${hora(x)}  ${x.ms} ms en ${sitio(x)}${hecho(x)}`);
      const c = Object.entries(salas).map(([k, v]) => `${k}: ${v.cuadros} fotogramas, ${v.saltos} tarde (${v.tarjeta} por la tarjeta), ${v.tirones} tirones, el peor de ${v.peor} ms`);
      const z = saltos.slice(-60).map(x => `${hora(x)}  ${x.ms} ms en ${sitio(x)} · página ${x.cpu} ms (dibujar ${x.dibujar})${x.espera > 2 ? ` · ocupada ${x.espera} ms antes` : ''}${x.resolucion ? ` · resolución ${x.resolucion}` : ''}${x.puerta ? ' · puerta' : ''}${x.trabajos.map(w => ` · ${w[0]} ${w[1]} ms`).join('')}${hecho(x)}`);
      return ['ARRANQUE', ...f, 'TIRONES', ...(q.length ? q : ['ninguno']), `SALTOS (un fotograma dura ${periodo.toFixed(1)} ms)`, ...c, ...z].join('\n');
    },
  };
}
