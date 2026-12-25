// Los parones «libres»: la página no hace nada y aun así no llegan fotogramas. Casi siempre es Chrome: la primera vez que pinta un panel
// (un cristal, una esquina redonda, un aviso que se funde) compila un programa suyo y, mientras tanto, no enseña nada. Los guarda en el perfil,
// así que solo se notan en la primera visita. Entra en cada viaje con el perfil vacío, graba lo que hace el proceso de la tarjeta gráfica y
// dice, de cada parón, qué estaba compilando y qué acababa de aparecer en pantalla.
//
//   npm run paneles                               embarcar y los ocho viajes, uno a uno: medio minuto cada uno
//   npm run paneles -- paseo atlas --mira 12      solo esos, mirando doce segundos después de abrirse la cortina
//   npm run paneles -- universo --fenomenos asteroides,erupcion      y además provoca esos fenómenos, uno cada ocho segundos
//   npm run paneles -- embarcar --calma 3         con la nave ya lista y tres segundos después; sin --calma, pulsa en cuanto se puede
//   npm run paneles -- --web http://…  --salida carpeta  --sin-ventana  --pantalla 3440x1440  --calidad ultra  --segunda  --detalle
//
// --segunda repite cada viaje con el mismo perfil: lo que siga saliendo ya no es esto. --detalle dice, de cada programa compilado a la vista,
// qué dibujaba Chrome y qué acababa de aparecer: así se busca en un ordenador sin tarjeta, donde duran 3 ms y no paran nada. En Linux hace
// falta una ventana (xvfb-run): sin ella Chrome no pinta los paneles con la tarjeta.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { borrarPerfil, embarcar, navegadorConPerfil, pedirViaje, sinCandado } from './comun.mjs';

const { values: op, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    web: { type: 'string', default: 'http://localhost:4480' }, salida: { type: 'string', default: 'paneles' }, mira: { type: 'string', default: '8' }, 'sin-ventana': { type: 'boolean' }, pantalla: { type: 'string', default: '1920x1080' },
    calidad: { type: 'string' }, angle: { type: 'string' }, segunda: { type: 'boolean' }, fenomenos: { type: 'string', default: '' }, detalle: { type: 'boolean' }, calma: { type: 'string' },
  },
});
const TODOS = ['embarcar', 'superficie', 'universo', 'vuelo', 'sistema', 'orbitas', 'atlas', 'paseo', 'museo'], viajes = positionals.length ? positionals : TODOS;
const [width, height] = op.pantalla.split('x').map(Number), salida = resolve(op.salida), PARON = 50, fenomenos = op.fenomenos.split(',').filter(Boolean), CADA = 8;
mkdirSync(salida, { recursive: true });

/** Apunta cada fotograma, cada tarea larga de la página y cada cosa que aparece o empieza a moverse. */
const apuntador = () => {
  const P = (window.__paneles = { cuadros: [], largas: [], aparece: [] }), nombre = (e) => (e.id ? `#${e.id}` : e.classList?.length ? `.${[...e.classList].slice(0, 2).join('.')}` : e.localName);
  const apunta = (e, por) => { if (e.nodeType === 1 && !/^(script|style|link|head|canvas)$/.test(e.localName)) P.aparece.push([performance.now(), nombre(e), por]); };
  (function cuadro() { P.cuadros.push(performance.now()); requestAnimationFrame(cuadro); })();
  new PerformanceObserver((l) => { for (const e of l.getEntries()) P.largas.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
  addEventListener('transitionrun', (e) => apunta(e.target, e.propertyName), true);
  addEventListener('animationstart', (e) => apunta(e.target, 'animación'), true);
  addEventListener('DOMContentLoaded', () => new MutationObserver((l) => {
    for (const m of l) if (m.type === 'childList') for (const n of m.addedNodes) apunta(n, 'nuevo'); else apunta(m.target, m.attributeName);
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'class'] }));
};
/** Espera a que el viaje esté y a que se quite lo que lo tapa: la cortina de la nave o su propia pantalla de carga. */
const abierto = async (desde) => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms)), visto = (e) => e && e.offsetWidth && +getComputedStyle(e).opacity > 0.9;
  const tapa = () => +document.getElementById('fade')?.style.opacity > 0.9 || [...document.querySelectorAll('.mkc:not(.mkc-dentro):not(.mkc-fuera)')].some(visto);
  for (const fin = performance.now() + 60_000; !(window.__listo >= desde) && performance.now() < fin;) await espera(4);
  const listo = window.__listo; for (const fin = performance.now() + 30_000; tapa() && performance.now() < fin;) await espera(2);
  return { listo, abre: performance.now() };
};

/* ---------- la traza ---------- */
const CATEGORIAS = ['gpu', 'viz', 'skia.gpu', 'gpu.angle', 'disabled-by-default-skia.shaders', 'blink.user_timing', ...(op.detalle ? ['disabled-by-default-skia.gpu'] : [])];
/** Un programa de Chrome. Según el ordenador pinta con un motor o con otro (Ganesh o Graphite), y cada uno lo llama a su manera. */
const PROGRAMA = /^(shader_compile|createGraphicsPipeline)$/;
/** De los nombres que Skia pone a sus variables se saca para qué es un programa: «blur», «innerRect», «radii»… */
const pistas = (fuente) => [...new Set([...(fuente || '').matchAll(/\b_?u([a-z][A-Za-z]*)_S\d+/g)].map((m) => m[1]))].filter((x) => !/^(sampler|localMatrix|matrix)$/i.test(x)).slice(0, 6);
/** Los sucesos del proceso de la tarjeta, por hilos y con los relojes de la página. */
function leer(traza, marca) {
  const { traceEvents: todos } = JSON.parse(traza), T = todos.filter((e) => e.name === 'paneles-reloj').at(-1);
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
function reparto(sucesos, a, b) {
  const por = new Map(), abiertos = new Map();
  for (const s of sucesos) {
    if (s.b <= a || s.a >= b) continue;
    const ms = Math.min(s.b, b) - Math.max(s.a, a), pila = abiertos.get(s.hilo) ?? abiertos.set(s.hilo, []).get(s.hilo), k = `${s.nombre} · ${s.hilo}`;
    while (pila.length && pila.at(-1).b < s.b) pila.pop();
    if (pila.length) por.get(pila.at(-1).k).ms -= ms;
    const g = por.get(k) ?? por.set(k, { n: 0, ms: 0 }).get(k); g.n++; g.ms += ms; pila.push({ b: s.b, k });
  }
  return [...por].map(([k, g]) => ({ que: k, ...g, ms: Math.round(g.ms) })).filter((x) => x.ms >= Math.max(4, (b - a) * 0.05)).sort((x, y) => y.ms - x.ms).slice(0, 6);
}

/** Qué dibujaba Chrome al compilar un programa: el panel, al pintarlo por dentro, o la pantalla, al juntarlos todos. */
function dibujaba(sucesos, programa) {
  const encima = sucesos.filter((x) => x.hilo === programa.hilo && x.a <= programa.a && x.b >= programa.b && x !== programa), que = encima.findLast((x) => /Op$/.test(x.nombre))?.nombre ?? '';
  return `${encima.some((x) => /RasterWorker|DoEndRaster/.test(x.nombre)) ? 'pintando un panel por dentro' : 'juntando los paneles en la pantalla'}${que && `, ${que}`}`;
}

/* ---------- cada viaje ---------- */
const s = (ms) => (ms / 1000).toFixed(2), filas = [];
async function visitar(viaje, perfil, visita) {
  const contexto = await navegadorConPerfil(perfil, op.angle, { ventana: !op['sin-ventana'], pantalla: { width, height } }), b = contexto.browser();
  try {
    await contexto.addInitScript(sinCandado); await contexto.addInitScript(apuntador);
    await contexto.addInitScript(() => addEventListener('malkevnia:modeready', () => { window.__listo = performance.now(); }));
    if (op.calidad) await contexto.addInitScript((preset) => localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset })), op.calidad);
    const p = contexto.pages()[0] ?? (await contexto.newPage()); p.on('pageerror', (e) => console.log(`   error de la página: ${e.message.slice(0, 200)}`));
    await p.goto(`${op.web}/modulos/nave-unificada/index.html?intro=0`, { waitUntil: 'load' });
    if (viaje === 'embarcar') await p.waitForFunction(() => { const x = document.getElementById('go'); return x && !x.disabled && x.offsetWidth; }, null, { timeout: 180_000 });
    if (viaje === 'embarcar' && op.calma) { await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 180_000 }); await p.evaluate(() => window.Malkevnia.preparada.then(() => {})); await p.waitForTimeout(Number(op.calma) * 1000); }
    if (viaje !== 'embarcar') { await embarcar(p); await p.waitForTimeout(8000); } // a bordo y con sus propios avisos ya vistos
    await b.startTracing(p, { categories: CATEGORIAS });
    const marca = await p.evaluate(() => { performance.mark('paneles-reloj'); return performance.getEntriesByName('paneles-reloj').at(-1).startTime; });
    let desde, listo, abre;
    if (viaje === 'embarcar') { desde = marca; await embarcar(p); listo = abre = await p.evaluate(() => performance.now()); } else { desde = await pedirViaje(p, viaje); ({ listo, abre } = await p.evaluate(abierto, desde)); }
    await p.waitForTimeout(Number(op.mira) * 1000);
    if (viaje !== 'embarcar') for (const tipo of fenomenos) { await p.evaluate((x) => { window.Malkevnia.fenomenos?.spawn(x, {}); }, tipo); await p.waitForTimeout(CADA * 1000); }
    const traza = (await b.stopTracing()).toString(), d = await p.evaluate(() => window.__paneles), hasta = await p.evaluate(() => performance.now());
    await p.screenshot({ path: join(salida, `${viaje}-${visita}.jpg`), type: 'jpeg', quality: 60 });
    const sucesos = leer(traza, marca), programas = sucesos.filter((x) => PROGRAMA.test(x.nombre) && x.a > desde), vista = programas.filter((x) => x.a > abre), ms = (l) => Math.round(l.reduce((n, x) => n + x.b - x.a, 0));
    // en un ordenador sin tarjeta un fotograma normal ya pasa de 100 ms: solo cuenta lo que se sale de lo suyo
    const pasos = d.cuadros.slice(1).map((t, i) => [d.cuadros[i], t]).filter(([a]) => a > abre - PARON && a < hasta), normal = pasos.map(([a, z]) => z - a).sort((q, r) => q - r)[pasos.length >> 1] ?? 0;
    const parones = pasos.filter(([a, z]) => z - a > Math.max(PARON, normal * 2.5));
    console.log(`\n■ ${viaje}, ${visita}.ª visita · listo a los ${s(listo - desde)} s y a la vista a los ${s(abre - desde)} · programas de Chrome: ${programas.length - vista.length} antes (${ms(programas) - ms(vista)} ms) y ${vista.length} a la vista (${ms(vista)} ms) · un fotograma cada ${Math.round(normal)} ms`);
    const aparece = (a, z) => [...new Set(d.aparece.filter(([t]) => t > a && t < z).map(([, n, por]) => `${n} (${por})`))];
    if (op.detalle) for (const x of vista) console.log(`   ${String(Math.round(x.b - x.a)).padStart(5)} ms a los ${s(x.a - abre)} s · ${dibujaba(sucesos, x)} · ${aparece(x.a - 260, x.a + 10).slice(0, 6).join(', ')}`);
    for (const [a, z] of parones) {
      const ocupada = Math.round(d.largas.reduce((n, [t, dur]) => n + Math.max(0, Math.min(t + dur, z) - Math.max(t, a)), 0)), suyos = programas.filter((x) => x.b > a && x.a < z), primero = suyos[0]?.a ?? a;
      const quien = aparece(primero - 200, z), hlsl = sucesos.filter((x) => x.nombre === 'D3DCompile' && x.b > a && x.a < z);
      console.log(`   ${String(Math.round(z - a)).padStart(5)} ms a los ${s(a - abre)} s · la página, ${ocupada > 0 ? `${ocupada} ms ocupada` : 'libre'} · ${suyos.length} programas de Chrome (${ms(suyos)} ms)`);
      for (const r of reparto(sucesos, a, z)) console.log(`            ${String(r.ms).padStart(5)}  ${r.que}${r.n > 1 ? ` ×${r.n}` : ''}`);
      const pista = [...new Set([...suyos, ...hlsl].flatMap((x) => pistas(JSON.stringify(x.args ?? ''))))]; if (pista.length) console.log(`            para: ${pista.join(', ')}`);
      if (quien.length) console.log(`            aparece: ${quien.slice(0, 10).join(', ')}${quien.length > 10 ? ` y ${quien.length - 10} más` : ''}`);
    }
    filas.push({ viaje, visita, 'listo s': s(listo - desde), 'a la vista s': s(abre - desde), 'programas antes': programas.length - vista.length, 'a la vista': vista.length, 'sus ms': ms(vista), parones: parones.length, 'suman ms': Math.round(parones.reduce((n, [a, z]) => n + z - a, 0)), 'el peor ms': Math.round(Math.max(0, ...parones.map(([a, z]) => z - a))) });
    writeFileSync(join(salida, `${viaje}-${visita}.json`), JSON.stringify({ desde, listo, abre, parones, aparece: d.aparece.filter(([t]) => t > desde), largas: d.largas, programas }));
  } finally {
    await contexto.close();
  }
}
for (const viaje of viajes) {
  const perfil = mkdtempSync(join(tmpdir(), 'paneles-'));
  try {
    for (let visita = 1; visita <= (op.segunda ? 2 : 1); visita++) await visitar(viaje, perfil, visita);
  } catch (e) {
    console.log(`\n■ ${viaje}: FALLO ${e.message.split('\n')[0].slice(0, 200)}`);
  }
  borrarPerfil(perfil);
}
console.log('');
console.table(filas);
process.exit(0);
