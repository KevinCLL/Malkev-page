// Qué código hay detrás de cada tarea larga de la carga. Lo usa medir.mjs con `--perfil 100` (los milisegundos a partir de los que interesa).
//
// Chrome dice cuándo ha estado la página ocupada más de 50 ms seguidos, pero no con qué. Aquí se junta con un perfil del procesador. Sus
// relojes no son el mismo: se casan con una marca de 6 ms que la página hace nada más abrirse.
const marcar = () => { function marca__() { const t = performance.now(); while (performance.now() - t < 6); return t; } window.__marca = marca__(); };

/** Empieza a grabar; hay que llamarla antes de abrir la página. Devuelve la función que para y trae lo grabado. */
export async function grabar(p) {
  await p.addInitScript(marcar);
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 400 }); await cdp.send('Profiler.start');
  return async () => { const { profile } = await cdp.send('Profiler.stop'), marca = await p.evaluate(() => window.__marca); await cdp.detach(); return { profile, marca }; };
}

const donde = (u) => {
  const m = u.match(/\/(?:modulos\/([^/]+)|(unificada|universo-3d))\/(.+)$/);
  if (m) return `${m[1] || m[2]}/${m[3].split('?')[0]}`;
  return /three@|\/terceros\//.test(u) ? 'three' : u.split('/').pop().split('?')[0] || '-';
};

/** Una tarea por párrafo: cuánto dura, cuándo empieza y en qué se va, de la llamada de fuera a las de dentro. */
export function explicar({ profile, marca }, tareas, { minimo = 100, hasta = Infinity } = {}) {
  const nodos = new Map(profile.nodes.map((n) => [n.id, n])), padre = new Map(), nombres = new Map(), sale = [];
  for (const n of profile.nodes) {
    for (const h of n.children || []) padre.set(h, n.id);
    const f = n.callFrame, u = donde(f.url);
    if (f.functionName !== '(root)' && !/sonda/.test(f.url)) nombres.set(n.id, f.functionName.startsWith('(') ? f.functionName : `${f.functionName || 'λ'} ${u}${u === 'three' || u === '-' ? '' : `:${f.lineNumber + 1}`}`);
  }
  let t = 0; const cuando = profile.timeDeltas.map((d) => (t += d / 1000));
  const esMarca = (s) => { for (let q = s; q; q = padre.get(q)) if (nodos.get(q).callFrame.functionName === 'marca__') return true; return false; };
  const desfase = marca - cuando[profile.samples.findIndex(esMarca)];
  if (!Number.isFinite(desfase)) return ['(sin la marca no se sabe a qué tarea va cada muestra)'];
  const pila = (s) => { const l = []; for (let q = s; q; q = padre.get(q)) if (nombres.has(q)) l.push(nombres.get(q)); return l.reverse(); };
  const mayor = (h) => [...h.h].sort((x, y) => y[1].ms - x[1].ms);
  for (const [a, d] of tareas) {
    if (d < minimo || a >= hasta) continue;
    const arbol = { ms: 0, h: new Map() };
    profile.samples.forEach((s, i) => {
      const q = cuando[i] + desfase; if (q < a || q > a + d) return;
      const ms = (profile.timeDeltas[i + 1] || 0) / 1000; let n = arbol; n.ms += ms;
      for (const k of pila(s)) { let h = n.h.get(k); if (!h) n.h.set(k, (h = { ms: 0, h: new Map() })); h.ms += ms; n = h; }
    });
    sale.push(`${Math.round(d)} ms a los ${(a / 1000).toFixed(2)}`);
    const ver = (n, sangria, hondo) => {
      for (const [k, h] of mayor(n)) {
        if (h.ms < Math.max(12, d * 0.08)) continue;
        // una llamada que solo hace otra se cuenta en la misma línea
        let q = h; const tramo = [k];
        for (let [e] = mayor(q); e && e[1].ms > q.ms * 0.85; [e] = mayor(q)) { if (!/^λ|three$/.test(e[0])) tramo.push(e[0]); q = e[1]; }
        sale.push(`${sangria}${Math.round(h.ms)} ${tramo.length > 4 ? [tramo[0], '…', ...tramo.slice(-2)].join(' › ') : tramo.join(' › ')}`);
        if (hondo < 3) ver(q, sangria + '   ', hondo + 1);
      }
    };
    ver(arbol, '   ', 0);
  }
  return sale;
}

/**
 * En qué se le va el tiempo a la página, tramo a tramo: cuánto está parada esperando, cuánto trabaja y para qué módulo. Lo que hace three o el
 * navegador se le apunta al módulo que lo pide. `tramos` es [[nombre, desde, hasta], …] en ms desde que se abre la página.
 */
export function repartir({ profile, marca }, tramos, { minimo = 15 } = {}) {
  const nodos = new Map(profile.nodes.map((n) => [n.id, n])), padre = new Map(); for (const n of profile.nodes) for (const h of n.children || []) padre.set(h, n.id);
  let t = 0; const cuando = profile.timeDeltas.map((d) => (t += d / 1000)), esMarca = (s) => { for (let q = s; q; q = padre.get(q)) if (nodos.get(q).callFrame.functionName === 'marca__') return true; return false; };
  const desfase = marca - cuando[profile.samples.findIndex(esMarca)]; if (!Number.isFinite(desfase)) return [];
  const duenos = new Map(), hojas = new Map();
  const dueno = (s) => {
    if (duenos.has(s)) return duenos.get(s); let d = null, dentro = '';
    for (let q = s; q && !d; q = padre.get(q)) { const f = nodos.get(q).callFrame, u = donde(f.url); if (/^\((idle|garbage collector|program|root)\)$/.test(f.functionName)) { if (q === s || f.functionName !== '(root)') d = f.functionName; } else if (/sonda/.test(f.url)) continue; else if (u === 'three') dentro ||= f.functionName; else if (f.url && u !== '-') { d = u.split('/').slice(0, u.startsWith('unificada') || u.startsWith('iluminacion') ? 2 : 1).join('/'); hojas.set(s, `${f.functionName || 'λ'}:${f.lineNumber + 1}${dentro ? ' › three ' + dentro : ''}`); } }
    duenos.set(s, d ||= '(navegador)'); return d;
  };
  return tramos.map(([nombre, a, b]) => {
    const suma = new Map(), fino = new Map();
    profile.samples.forEach((s, i) => { const q = cuando[i] + desfase; if (q < a || q >= b) return; const ms = (profile.timeDeltas[i + 1] || 0) / 1000, d = dueno(s); suma.set(d, (suma.get(d) || 0) + ms); const k = `${d} ${hojas.get(s) || ''}`; if (hojas.has(s)) fino.set(k, (fino.get(k) || 0) + ms); });
    const l = [...suma].sort((x, y) => y[1] - x[1]).filter(([, ms]) => ms >= minimo), f = [...fino].sort((x, y) => y[1] - x[1]).slice(0, 14).filter(([, ms]) => ms >= minimo);
    return `${nombre} (de ${(a / 1000).toFixed(2)} a ${(b / 1000).toFixed(2)}, ${Math.round(b - a)} ms): ${l.map(([k, ms]) => `${k} ${Math.round(ms)}`).join(' · ')}\n         las que más  ${f.map(([k, ms]) => `${k} ${Math.round(ms)}`).join(' · ')}`;
  });
}
