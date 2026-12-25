// El perfil del procesador (V8), resumido: qué módulo y qué función se llevaron el tiempo entre dos momentos de la página.
// `(program)` es el navegador por dentro, casi siempre esperando a la tarjeta gráfica; `(idle)`, sin hacer nada.

const fichero = (u) => (u || '').split('?')[0].replace(/^https?:\/\/[^/]+\//, '').replace(/^modulos\/nave-unificada\//, '').replace(/^npm\/three@[^/]+\/(build|examples\/jsm)\//, 'three/');
const modulo = (f) => f.match(/^modulos\/([^/]+)\//)?.[1] ?? f.match(/^(unificada|universo-3d|three)\//)?.[1] ?? (f ? 'nave' : '');
const VIGILA = /^unificada\/(listos|sano|lienzos)\.js$/; // la nave envuelve ahí algunas funciones de WebGL: interesa quién las llamó
const sumarEn = (m = new Map(), k, v) => m.set(k, (m.get(k) ?? 0) + v);
const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => [k, Math.round(v)]);
const indices = new WeakMap(); // de cada perfil, sus nodos y quién llama a cada uno
export { fichero };

/** `desde` y `hasta`, en milisegundos desde que empezó el perfil. `n`, cuántas funciones. */
export function resumir(p, desde = 0, hasta = Infinity, n = 14) {
  if (!indices.has(p)) indices.set(p, { nodos: new Map(p.nodes.map((x) => [x.id, x])), padre: new Map(p.nodes.flatMap((x) => (x.children ?? []).map((h) => [h, x.id]))) });
  const { nodos, padre } = indices.get(p), propio = new Map(); let t = p.startTime;
  p.samples.forEach((id, i) => { t += p.timeDeltas[i]; const ms = (p.timeDeltas[i + 1] ?? 0) / 1000, x = (t - p.startTime) / 1000; if (x >= desde && x < hasta) propio.set(id, (propio.get(id) ?? 0) + ms); });
  const mods = new Map(), funs = new Map(), quien = new Map(); let total = 0, parado = 0;
  for (const [id, ms] of propio) {
    const c = nodos.get(id).callFrame, f = fichero(c.url); total += ms;
    if (c.functionName === '(idle)') { parado += ms; continue; }
    // el módulo que lo pidió: el primero, desde aquí hacia arriba, que no sea three ni el navegador
    let m = '', q = id, dueño = null; while (q) { const x = nodos.get(q).callFrame, de = fichero(x.url), y = modulo(de); if (y && y !== 'three' && !VIGILA.test(de)) { m = y; dueño = x; break; } q = padre.get(q); }
    sumarEn(mods, m || (/^\(/.test(c.functionName) ? c.functionName : f ? modulo(f) : '(navegador)'), ms);
    const nombre = `${c.functionName || '(anónima)'}${f ? ` ${f}:${c.lineNumber + 1}` : ''}`; sumarEn(funs, nombre, ms);
    if (dueño && dueño !== c) quien.set(nombre, sumarEn(quien.get(nombre), `${dueño.functionName || '(anónima)'} ${fichero(dueño.url)}:${dueño.lineNumber + 1}`, ms));
  }
  return { total: Math.round(total), ocupado: Math.round(total - parado), modulos: top(mods, 16), funciones: top(funs, n).map(([k, v]) => [k, v, quien.has(k) ? top(quien.get(k), 2).map(([a, b]) => `${a} ${b}`).join(' | ') : '']) };
}

/** Un parón y qué hacía la página mientras tanto. «Libre» es que no hacía nada: esperaba a la tarjeta o al navegador. */
export const describir = (ms, donde, { ocupado, modulos = [], funciones = [] } = {}) => [
  `  ${String(ms).padStart(5)} ms  ${donde} · ${ocupado < ms * 0.4 ? `libre (${ocupado} ms ocupada)` : modulos.filter(([, v]) => v >= 5).map(([k, v]) => `${k} ${v}`).join(', ')}`,
  ...funciones.filter(([, v]) => v >= Math.max(5, ms * 0.08)).map(([k, v, q]) => `           ${String(v).padStart(5)}  ${k}${q ? `   ← ${q}` : ''}`),
].join('\n');

/** Una función con nombre propio que da vueltas unos milisegundos: donde sale en el perfil, es la hora de la página que devuelve. */
export const marcar = (p) => p.evaluate(() => { const marcaDelPerfil = () => { const t = performance.now(); while (performance.now() - t < 15); return t; }; return marcaDelPerfil(); });
/** Cuándo se hizo la marca, en milisegundos del reloj del perfil. */
export function horaDeLaMarca(profile) {
  const ids = new Set(profile.nodes.filter((n) => n.callFrame.functionName === 'marcaDelPerfil').map((n) => n.id)); let t = profile.startTime;
  for (let i = 0; i < profile.samples.length; i++) { t += profile.timeDeltas[i]; if (ids.has(profile.samples[i])) return t / 1000; }
  return null;
}

/** Graba el perfil de la página. `parar()` devuelve cómo preguntarle por un tramo, con las horas de la página (`performance.now()`). */
export async function grabador(p, cada = 1000) {
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: cada });
  let marca = 0, activo = false, distancia = null; // los dos relojes van a la par: con encontrar una marca vale para los demás tramos
  return {
    async empezar() { await cdp.send('Profiler.start'); activo = true; marca = await marcar(p); },
    async parar() {
      if (!activo) return null; activo = false;
      const { profile } = await cdp.send('Profiler.stop'), hora = horaDeLaMarca(profile);
      if (hora !== null) distancia = hora - marca;
      if (distancia === null) return null;
      const cero = distancia - profile.startTime / 1000;
      return { perfil: profile, entre: (a, b, n) => resumir(profile, a + cero, b + cero, n) };
    },
  };
}
