// Lo que hacía el proceso de la tarjeta gráfica de Chrome entre dos momentos de la página, sacado de una traza suya (`startTracing`).

/** Deja en la traza una marca con la hora de la página, para casar los dos relojes. */
export const marcarTraza = (p) => p.evaluate(() => { performance.mark('reloj-de-la-traza'); return performance.getEntriesByName('reloj-de-la-traza').at(-1).startTime; });

/** Los sucesos del proceso de la tarjeta, por hilos y con los relojes de la página. `marca` es lo que devolvió `marcarTraza`. */
export function leer(traza, marca) {
  const { traceEvents: todos } = JSON.parse(traza), T = todos.filter((e) => e.name === 'reloj-de-la-traza').at(-1);
  if (!T) throw new Error('la traza no trae la marca del reloj');
  const hora = (ts) => ts / 1000 - T.ts / 1000 + marca, meta = (que) => todos.filter((e) => e.ph === 'M' && e.name === que), pid = new Set(meta('process_name').filter((e) => /gpu/i.test(e.args.name)).map((e) => e.pid));
  const hilo = new Map(meta('thread_name').map((e) => [`${e.pid}:${e.tid}`, e.args.name])), pilas = new Map(), sucesos = [];
  for (const e of todos.filter((x) => pid.has(x.pid) && x.ts).sort((x, y) => x.ts - y.ts)) {
    const k = `${e.pid}:${e.tid}`, q = pilas.get(k) ?? pilas.set(k, []).get(k), uno = (i, d) => sucesos.push({ hilo: hilo.get(k) ?? k, nombre: i.name, a: hora(i.ts), b: hora(i.ts + d), args: i.args });
    if (e.ph === 'X') uno(e, e.dur ?? 0); else if (e.ph === 'B') q.push(e); else if (e.ph === 'E' && q.length) { const i = q.pop(); uno({ ...i, args: { ...i.args, ...e.args } }, e.ts - i.ts); }
  }
  return sucesos.sort((x, y) => x.a - y.a || y.b - x.b);
}

/** Lo que se lleva cada suceso entre dos momentos, sin contar lo que lleva dentro. */
export function reparto(sucesos, a, b, n = 6) {
  const por = new Map(), abiertos = new Map();
  for (const s of sucesos) {
    if (s.b <= a || s.a >= b) continue;
    const ms = Math.min(s.b, b) - Math.max(s.a, a), pila = abiertos.get(s.hilo) ?? abiertos.set(s.hilo, []).get(s.hilo), k = `${s.nombre} · ${s.hilo}`;
    while (pila.length && pila.at(-1).b < s.b) pila.pop();
    if (pila.length) por.get(pila.at(-1).k).ms -= ms;
    const g = por.get(k) ?? por.set(k, { n: 0, ms: 0 }).get(k); g.n++; g.ms += ms; pila.push({ b: s.b, k });
  }
  return [...por].map(([k, g]) => ({ que: k, ...g, ms: Math.round(g.ms) })).filter((x) => x.ms >= Math.max(4, (b - a) * 0.05)).sort((x, y) => y.ms - x.ms).slice(0, n);
}
