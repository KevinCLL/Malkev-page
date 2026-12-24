// Cómo de fluida va la nave en este ordenador, con su tarjeta gráfica: lo que no puede medir el CI, que no tiene.
//
//   npm run fluidez                           todas las salas de http://localhost:4480, la de «node probar»
//   npm run fluidez -- biblioteca nave        solo esas
//   npm run fluidez -- --pantalla 2560x1440   en otro tamaño (por defecto, 1920x1080)
//   npm run fluidez -- --web http://…         otra copia de la web
//
// Usa el Chrome o el Edge instalados, sin enseñar ninguna ventana y con un perfil vacío. En cada sala embarca, da una
// vuelta mirando alrededor y apunta los fotogramas por segundo y lo que tarda cada uno en el procesador y en la tarjeta.
// Si la sala es un planeta, baja a él y corre medio minuto: ahí los tirones salen al ir apareciendo el paisaje.
import { parseArgs } from 'node:util';
import { navegador, sitios } from './comun.mjs';

const { values: opciones, positionals: pedidas } = parseArgs({
  allowPositionals: true,
  options: { web: { type: 'string', default: 'http://localhost:4480' }, pantalla: { type: 'string', default: '1920x1080' } },
});
const base = opciones.web;
const [width, height] = opciones.pantalla.split('x').map(Number);
const SEGUNDOS = 5;
const A_PIE = 30;

/** Se mete en la página antes que nada: cronometra cada fotograma en el procesador y, si el navegador deja, en la tarjeta. */
function sondas() {
  const s = (window.__fluidez = { cuadros: new Map(), latidos: [], listo: false });
  addEventListener('malkevnia:modeready', () => { s.listo = true; }); // el universo, un planeta a pie… ya han cargado
  const contextos = [];
  const { getContext } = HTMLCanvasElement.prototype;
  HTMLCanvasElement.prototype.getContext = function (tipo, ...resto) {
    const gl = getContext.call(this, tipo, ...resto);
    if (gl instanceof WebGL2RenderingContext && !contextos.some((c) => c.gl === gl)) {
      contextos.push({ gl, ext: gl.getExtension('EXT_disjoint_timer_query_webgl2'), pendientes: [] });
    }
    return gl;
  };
  const recoger = ({ gl, pendientes }) => {
    while (pendientes.length && gl.getQueryParameter(pendientes[0].q, gl.QUERY_RESULT_AVAILABLE)) {
      const { q, cuadro } = pendientes.shift();
      cuadro.gpu = (cuadro.gpu ?? 0) + gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(q);
    }
  };
  const raf = window.requestAnimationFrame.bind(window);
  const latir = (t) => { s.latidos.push(t); raf(latir); }; // lo que se para la página, pinte algo la nave o no
  raf(latir);
  window.requestAnimationFrame = (cb) => raf((t) => {
    const cuadro = s.cuadros.get(t) ?? { t, cpu: 0, gpu: null };
    s.cuadros.set(t, cuadro);
    const conReloj = contextos.filter((c) => c.ext && !c.gl.isContextLost());
    const consultas = conReloj.map((c) => {
      const q = c.gl.createQuery();
      c.gl.beginQuery(c.ext.TIME_ELAPSED_EXT, q);
      return q;
    });
    const antes = performance.now();
    try {
      cb(t);
    } finally {
      cuadro.cpu += performance.now() - antes;
      conReloj.forEach((c, i) => {
        c.gl.endQuery(c.ext.TIME_ELAPSED_EXT);
        c.pendientes.push({ q: consultas[i], cuadro });
        recoger(c);
      });
    }
  });
}

/** Una vuelta entera en la nave, o quieto en lo demás. Devuelve los fotogramas y el nivel de calidad que ha elegido. */
const mirar = (segundos) => new Promise((bien) => {
  const M = window.Malkevnia;
  const s = window.__fluidez;
  const desde = performance.now();
  let antes = desde;
  const paso = (ahora) => {
    if (M?.player && M.modos?.actual === 'nave') M.player.yaw += ((ahora - antes) / 1000) * ((2 * Math.PI) / segundos);
    antes = ahora;
    if (ahora - desde < segundos * 1000) return requestAnimationFrame(paso);
    const cuadros = [...s.cuadros.values()].filter((c) => c.t >= desde);
    setTimeout(async () => {
      const RP = M && (await import(new URL('modulos/rendimiento/rendimiento.js', document.baseURI).href).catch(() => null));
      const { calls, triangles } = M?.renderer?.info.render ?? {};
      bien({ cuadros, nivel: RP?.ajustes()?.nombre, escala: RP?.escala(), equipo: localStorage.getItem('malkevnia.equipo.v1'), llamadas: calls, triangulos: triangles });
    }, 300);
  };
  requestAnimationFrame(paso);
});

/** En la superficie de un planeta: se salta el aterrizaje, como el visitante con prisa, y echa a correr. */
async function correr(p) {
  await p.keyboard.press('Space');
  await p.waitForFunction(() => window.Malkevnia.superficies.instancia.superficie.debug.jugador.modo === 'a-pie', null, { timeout: 60_000 });
  await p.keyboard.down('ShiftLeft');
  await p.keyboard.down('KeyW');
}

const orden = (lista) => lista.filter((x) => x != null).sort((a, b) => a - b);
const centil = (lista, p) => { const l = orden(lista); return l.length ? l[Math.min(l.length - 1, Math.floor(l.length * p))] : null; };
const ms = (x) => (x == null ? '—' : x.toFixed(1));

const b = await navegador();
const contexto = await b.newContext({ viewport: { width, height }, locale: 'es-ES' });
const prueba = await contexto.newPage();
const tarjeta = await prueba.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2');
  const ext = gl?.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'sin WebGL';
});
await prueba.close();
console.log(`${tarjeta} · ${b.version()} · ${width}×${height}`);
if (!pedidas.length && /SwiftShader|Basic Render|llvmpipe|sin WebGL/i.test(tarjeta)) {
  console.error('Este navegador está pintando sin tarjeta gráfica: la medida no diría nada.');
  await b.close();
  process.exit(1);
}
await contexto.addInitScript(sondas);
const filas = [];
for (const { ruta, src } of await sitios(base, pedidas)) {
  const p = await contexto.newPage();
  const errores = [];
  p.on('pageerror', (e) => errores.push(e.message.slice(0, 120)));
  try {
    const t0 = performance.now();
    await p.goto(base + src, { waitUntil: 'load' });
    let embarque, carga;
    if (src.includes('/nave-unificada/')) {
      await p.getByRole('button', { name: /^EMBARCAR/ }).click({ timeout: 90_000 });
      await p.waitForFunction(() => window.Malkevnia?.modos && document.querySelector('#start')?.hidden, null, { timeout: 90_000 });
      embarque = ((performance.now() - t0) / 1000).toFixed(1);
    }
    const entrada = await p.evaluate(() => performance.now());
    if (src.includes('#modo=')) {
      await p.waitForFunction(() => window.__fluidez.listo, null, { timeout: 90_000 });
      carga = (((await p.evaluate(() => performance.now())) - entrada) / 1000).toFixed(1);
    }
    await p.waitForTimeout(4000);
    const primeros = await p.evaluate((desde) => window.__fluidez.latidos.filter((t) => t >= desde), entrada);
    const aPie = src.includes('#modo=superficie');
    if (aPie) await correr(p);
    const { cuadros, ...resto } = await p.evaluate(mirar, aPie ? A_PIE : SEGUNDOS);
    const huecos = (t) => t.slice(1).map((x, i) => x - t[i]);
    const saltos = huecos(cuadros.map((c) => c.t));
    filas.push({
      ruta,
      fps: Math.round((1000 * saltos.length) / saltos.reduce((s, x) => s + x, 0)),
      'peor ms': Math.round(Math.max(...saltos)),
      'de más de 50 ms': saltos.filter((x) => x > 50).length,
      'CPU ms': `${ms(centil(cuadros.map((c) => c.cpu), 0.5))} / ${ms(centil(cuadros.map((c) => c.cpu), 0.95))}`,
      'GPU ms': `${ms(centil(cuadros.map((c) => c.gpu), 0.5))} / ${ms(centil(cuadros.map((c) => c.gpu), 0.95))}`,
      calidad: resto.nivel && `${resto.nivel} ${Math.round(resto.escala * 100)} %`,
      dibujos: resto.llamadas,
      'embarcar s': embarque,
      'cargar el viaje s': carga,
      'tirón al entrar ms': Math.round(Math.max(...huecos(primeros))),
      errores: errores.join(' · ') || undefined,
    });
    console.log(`${ruta}  ${filas.at(-1).fps} fps`);
    // Lo que apunta la propia nave: cuánto dura cada fase del arranque y de dónde sale cada tirón
    const d = await p.evaluate(() => {
      const { arranque, tirones } = window.Malkevnia?.diagnostico ?? {};
      return arranque || tirones ? JSON.stringify({ arranque, tirones: [...(tirones ?? [])].sort((a, c) => c.ms - a.ms).slice(0, 5) }) : '';
    });
    if (d) console.log(`  ${d}`);
  } catch (e) {
    filas.push({ ruta, errores: e.message.split('\n')[0] });
  }
  await p.close();
}
await b.close();
console.log('\nEn CPU y GPU, lo normal y lo peor (centil 95), en ms. A 60 fps, ninguno de los dos puede pasar de 16,7.\n');
console.table(filas);
