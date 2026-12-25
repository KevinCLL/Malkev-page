// Los sombreadores de la nave, pedidos desde el primer segundo.
//
// En la primera visita a Windows lo que más tarda es compilarlos. Cada módulo pide los suyos cuando se monta, y los últimos llegan con la página
// ya a los siete segundos. Aquí vienen escritos (horno/gemelos.json, que hace humo/gemelos.cjs con la nave construida) y se piden en cuanto
// existe el lienzo de la nave, mientras la página monta las salas.
//
// Cuando Three pide uno que ya está en marcha se le da ese, su gemelo: el texto tiene que ser el mismo letra por letra. Si no está en la lista, o
// la lista se ha quedado vieja, se compila como siempre. Así nunca sale otra imagen: lo peor que puede pasar es que se tarde lo de antes.
//
// No se piden todos de golpe. Chrome los compila en unos cuantos hilos, por orden de llegada, y en esa misma cola van los sombreadores con los
// que él pinta la página: con ciento y pico delante, la imagen se quedaba parada de 6 a 11 s en una máquina de cuatro núcleos. Se manda lo justo
// para que no haya un hilo libre, y se sabe cuándo hay sitio con un testigo: un sombreador diminuto, en un lienzo aparte, detrás de cada
// tanda. Cuando el testigo está hecho, todo lo que iba delante ha empezado ya. A los de la nave no se les pregunta nada, porque Chrome no guarda
// en el disco los que vigila (listos.js).
//
// Mientras se carga no se borra ningún programa, ni de la nave ni del testigo: en Linux y en Android hay que acabar de compilarlo antes de borrarlo, y
// todo lo demás, también la imagen, espera a que le llegue el turno. Se apuntan y se borran a bordo.
//
// Three se guarda su programa antes de saber qué texto lleva, y no se le puede cambiar por otro. Por eso las funciones de este lienzo que reciben un
// programa miran primero si tiene gemelo y, si lo tiene, usan ese. Los demás lienzos no se tocan.
import { turno } from './ritmo.js';
import { NIVELES, recordado } from './calidad.js';

const GEMELO = Symbol('gemelo'), PARALELO = 'KHR_parallel_shader_compile', LISTO = 0x91B1;
const orden = new URLSearchParams(location.search), mando = orden.get('gemelos');
const RAPIDO = 40, LENTO = 150;   // ms que tarda la cola en llegar a un testigo: por debajo se manda más, y por encima, menos
const RECIBEN = ['getProgramInfoLog', 'getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getAttribLocation', 'getUniformBlockIndex', 'uniformBlockBinding', 'getUniformIndices', 'getActiveUniforms', 'getActiveUniformBlockParameter', 'getActiveUniformBlockName', 'getFragDataLocation', 'getTransformFeedbackVarying', 'getUniform', 'validateProgram', 'getAttachedShaders'];
// las del navegador, antes de que listos.js las cambie: al testigo sí hay que vigilarlo
const N = globalThis.WebGL2RenderingContext?.prototype, DE_CHROME = N && { getExtension: N.getExtension, getProgramParameter: N.getProgramParameter, linkProgram: N.linkProgram, shaderSource: N.shaderSource };

/** El nivel con el que va a empezar la nave (lo mismo que miran index.html y arranque.js). */
async function nivelDe(gl) {
  const RP = await import('../modulos/rendimiento/rendimiento.js'), { preset } = RP.preferencias(); if (NIVELES.includes(preset)) return preset;
  const info = RP.detect({ getContext: () => gl }); return recordado(info.gpu)?.nivel || info.recomendado;
}

/** Se llama antes de que nadie cree su lienzo (previo.js). */
export function ponerGemelos() {
  const L = globalThis.HTMLCanvasElement?.prototype, P = globalThis.WebGL2RenderingContext?.prototype;
  if (!P?.linkProgram || mando === '0' || !navigator.userAgentData) return;   // solo en los navegadores hechos con Chromium, que es donde está comprobado
  const lista = mando === 'apuntar' ? null : fetch(new URL('./horno/gemelos.json', import.meta.url)).then(r => (r.ok ? r.json() : null)).catch(() => null), pedir = L.getContext;
  L.getContext = function (tipo, ...a) { const gl = pedir.call(this, tipo, ...a); if (gl && tipo === 'webgl2' && this.id === 'c' && !globalThis.MALKEVNIA_GEMELOS) adoptar(gl, P, lista); return gl; };
}

/** Un lienzo aparte que dice cuándo ha llegado la cola del compilador hasta donde está él. */
function crearTestigo(firma = 0) {
  const gl = document.createElement('canvas').getContext('webgl2', { alpha: false, depth: false, stencil: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl || !DE_CHROME.getExtension.call(gl, PARALELO)) return null;
  const { VERTEX_SHADER, FRAGMENT_SHADER } = gl; let n = 0;
  return {
    /** Pone uno al final de la cola. El texto de cada uno es distinto; si no, Chrome contestaría con el anterior sin ponerlo a la cola. */
    poner() {
      const q = gl.createProgram(), c = `${firma + ++n / 512}`;
      for (const [clase, texto] of [[VERTEX_SHADER, `#version 300 es\nvoid main() { gl_Position = vec4(${c}, 0., 0., 1.); }`], [FRAGMENT_SHADER, `#version 300 es\nprecision mediump float; out vec4 o; void main() { o = vec4(${c}); }`]]) { const s = gl.createShader(clase); DE_CHROME.shaderSource.call(gl, s, texto); gl.compileShader(s); gl.attachShader(q, s); gl.deleteShader(s); }
      DE_CHROME.linkProgram.call(gl, q); gl.flush(); return q;
    },
    hecho: q => gl.isContextLost() || !!DE_CHROME.getProgramParameter.call(gl, q, LISTO),
    cerrar: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}

function adoptar(gl, P, lista) {
  // lo que la nave pregunta a la tarjeta nada más nacer, antes de que haya cola: con ella, la página esperaba hasta un segundo a la respuesta
  if (gl.getExtension('EXT_texture_filter_anisotropic')) gl.getParameter(0x84FF);
  const cuenta = globalThis.MALKEVNIA_GEMELOS = { nivel: '', lista: 0, pedidos: 0, dados: 0, sueltos: 0, adelantados: 0, borrados: 0, testigos: 0, ms: 0, desde: 0, hasta: 0, cola: 0, tarda: 0, traza: [], apuntados: lista ? null : [] };
  const hojas = new WeakMap(), piezas = new WeakMap(), mesa = new Map(), tirar = []; let cola = [], abierta = true;   // el texto de cada mitad; las mitades de cada programa; los gemelos que esperan a su dueño, por su texto; y los que aún no se han pedido
  const seLlama = (v, f, fijos) => `${v}\0${f}\0${fijos.join()}`;

  function encargar(g) {
    if (g.q || gl.isContextLost()) return g.q;
    const q = g.q = P.createProgram.call(gl), t = performance.now();
    for (const [clase, texto] of [[gl.VERTEX_SHADER, g.v], [gl.FRAGMENT_SHADER, g.f]]) { const s = P.createShader.call(gl, clase); P.shaderSource.call(gl, s, texto); P.compileShader.call(gl, s); P.attachShader.call(gl, q, s); P.deleteShader.call(gl, s); }
    for (const [i, n] of g.fijos) P.bindAttribLocation.call(gl, q, i, n);
    P.linkProgram.call(gl, q); g.v = g.f = null; cuenta.pedidos++; cuenta.ms += performance.now() - t; cuenta.hasta = Math.round(performance.now()); return q;
  }
  /** El programa de verdad que hay detrás del de Three. Si el suyo aún espera turno, pasa delante: quien lo pide lo necesita ya. */
  const cual = p => { const g = p?.[GEMELO]; if (!g) return p; if (!g.q) { cuenta.adelantados++; encargar(g); } return g.q || p; };

  // de cada mitad se guarda el texto, y no se manda nada hasta saber si el programa tiene gemelo
  const mitad = s => hojas.get(s), hacer = s => { const h = mitad(s); if (h && !h.hecha) { h.hecha = true; P.shaderSource.call(gl, s, h.texto); if (h.compilada) P.compileShader.call(gl, s); } };
  gl.createShader = clase => { const s = P.createShader.call(gl, clase); if (s) hojas.set(s, { clase, texto: '', compilada: false, hecha: false }); return s; };
  gl.shaderSource = (s, texto) => { const h = mitad(s); if (!h || h.hecha) return P.shaderSource.call(gl, s, texto); h.texto = String(texto); };
  gl.compileShader = s => { const h = mitad(s); if (!h || h.hecha) return P.compileShader.call(gl, s); h.compilada = true; };
  for (const k of ['getShaderParameter', 'getShaderInfoLog', 'getShaderSource']) gl[k] = (s, ...a) => { hacer(s); return P[k].call(gl, s, ...a); };
  gl.attachShader = (p, s) => { if (!p || p[GEMELO] || !mitad(s)) return P.attachShader.call(gl, cual(p), s); let x = piezas.get(p); if (!x) piezas.set(p, x = { s: [], fijos: [] }); x.s.push(s); };
  gl.bindAttribLocation = (p, i, n) => { const x = piezas.get(p); if (x) x.fijos.push([i, n]); else P.bindAttribLocation.call(gl, cual(p), i, n); };
  gl.linkProgram = p => {
    const x = piezas.get(p); if (!x) return P.linkProgram.call(gl, cual(p)); piezas.delete(p);
    const v = mitad(x.s.find(s => mitad(s).clase === gl.VERTEX_SHADER))?.texto, f = mitad(x.s.find(s => mitad(s).clase === gl.FRAGMENT_SHADER))?.texto, k = seLlama(v, f, x.fijos), g = mesa.get(k);
    if (g) { mesa.delete(k); p[GEMELO] = g; cuenta.dados++; if (!g.q) { const i = cola.indexOf(g); if (i > 0) cola.unshift(...cola.splice(i, 1)); } return; }   // si aún no se ha pedido, pasa delante: alguien lo espera
    cuenta.apuntados?.push([v, f, x.fijos]); if (abierta && cuenta.lista) cuenta.sueltos++;
    for (const s of x.s) { hacer(s); P.attachShader.call(gl, p, s); } for (const [i, n] of x.fijos) P.bindAttribLocation.call(gl, p, i, n); P.linkProgram.call(gl, p);
  };
  gl.useProgram = p => P.useProgram.call(gl, p && cual(p));
  const borrar = p => (abierta ? tirar.push(p) : P.deleteProgram.call(gl, p));
  gl.deleteProgram = p => { const g = p?.[GEMELO]; if (!g) return void (p && borrar(p)); if (g.q) borrar(g.q); else cola = cola.filter(x => x !== g); P.deleteProgram.call(gl, p); };
  gl.getProgramParameter = (p, que) => (que === LISTO && p?.[GEMELO] && !p[GEMELO].q && !gl.isContextLost() ? false : P.getProgramParameter.call(gl, cual(p), que));
  for (const k of RECIBEN) if (P[k]) gl[k] = (p, ...a) => P[k].call(gl, cual(p), ...a);

  /** Al embarcar ya no se pide nada por adelantado. Los que nadie ha reclamado se quedan hechos, por si se necesitan a bordo. */
  function acabar() {
    if (!abierta) return; abierta = false; const sinDueño = new Map([...mesa].map(([k, g]) => [g, k]));
    for (const g of cola) if (sinDueño.has(g)) mesa.delete(sinDueño.get(g)); else encargar(g);
    cola = []; cuenta.sobran = mesa.size; cuenta.borrados = tirar.length; setTimeout(() => { for (const p of tirar.splice(0)) P.deleteProgram.call(gl, p); }, 3000);
  }
  addEventListener('malkevnia:start', acabar, { once: true }); gl.canvas.addEventListener('webglcontextlost', () => { acabar(); mesa.clear(); tirar.length = 0; });

  async function pedirlos() {
    const [d, nivel] = await Promise.all([lista, nivelDe(gl)]), suyos = d?.niveles[nivel]; cuenta.nivel = nivel; if (!suyos || !abierta || !gl.getSupportedExtensions()?.includes(PARALELO)) return;
    const l = d.lineas.split('\n'), poner = r => { const o = []; for (let i = 0; i < r.length; i += 2) for (let k = 0; k < r[i + 1]; k++) o.push(l[r[i] + k]); return o.join('\n'); };
    cuenta.lista = suyos.length; cuenta.desde = Math.round(performance.now());
    for (let i = 0; i < suyos.length && abierta;) {
      const fin = performance.now() + 6;
      do { const [v, f, fijos] = d.p[suyos[i++]], g = { v: poner(v), f: poner(f), fijos, q: null }, k = seLlama(g.v, g.f, fijos); if (!mesa.has(k)) { mesa.set(k, g); cola.push(g); } } while (i < suyos.length && performance.now() < fin);
      await turno();
    }
    // Los hilos con los que compila Chrome son uno menos que los del procesador. Se llenan, y detrás van unos pocos más, para que no falte trabajo
    // mientras la página está ocupada en otra cosa. Cuántos más lo dice el testigo: si vuelve enseguida (Chrome los tenía guardados, o compila
    // deprisa), el doble; si tarda, la mitad, que es lo que esperaría la imagen si Chrome necesitase uno suyo.
    const hilos = Math.max(1, (navigator.hardwareConcurrency || 4) - 1), fijo = +orden.get('margen') || 0, testigo = mando === 'todos' ? null : crearTestigo(d.firma), puestos = [];
    let margen = fijo || Math.max(4, Math.min(14, hilos)), mandados = 0, empezados = 0, mirado = 0, cambio = 0, t = 0;
    while (cola.length && abierta) {
      const a = performance.now();
      while (puestos.length && (testigo.hecho(puestos[0].q) || a - puestos[0].t > 8000)) {
        // ha tardado, como poco, hasta la última vez que se miró: lo demás puede ser la página, que estaba en otra cosa
        const x = puestos.shift(), tarda = Math.max(0, mirado - x.t); empezados = x.n; cuenta.tarda = Math.max(cuenta.tarda, Math.round(tarda));
        if (!fijo && x.t >= cambio && (tarda < RAPIDO || tarda > LENTO)) { margen = tarda < RAPIDO ? Math.min(margen * 2, 48) : Math.max(3, margen >> 1); cambio = a; }
      }
      mirado = a;
      const caben = testigo ? (empezados ? 0 : hilos) + margen : Infinity, tanda = Math.max(1, Math.round(margen / 3));
      for (let n = 0; cola.length && mandados - empezados < caben && performance.now() - a < 8;) {
        encargar(cola.shift()); mandados++;
        if (testigo && (++n % tanda === 0 || !cola.length || mandados - empezados >= caben)) { gl.flush(); puestos.push({ q: testigo.poner(), n: mandados, t: performance.now() }); cuenta.testigos++; }
      }
      gl.flush(); cuenta.cola = Math.max(cuenta.cola, mandados - empezados); if (cuenta.traza.at(-1)?.[3] !== margen) cuenta.traza.push([Math.round(a), mandados, empezados, margen]); await (testigo ? new Promise(r => setTimeout(r, 6)) : turno()); t++;
    }
    cuenta.vueltas = t; if (testigo) { if (abierta) await new Promise(r => addEventListener('malkevnia:start', r, { once: true })); setTimeout(testigo.cerrar, 3000); }   // ya a bordo, y cuando nadie mira (despedida.js)
  }
  pedirlos().catch(e => console.warn('gemelos', e));
}
