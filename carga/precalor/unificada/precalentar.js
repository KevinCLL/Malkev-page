// precalentar.js · Los sombreadores de la nave se mandan a compilar nada más abrirse la página, antes de que llegue Three.
//
// La primera visita espera sobre todo a que la tarjeta gráfica prepare unos 190 sombreadores, y la nave no puede pedirlos hasta que ha
// montado sus salas. Aquí, en otro hilo y con un lienzo propio, se piden los mismos textos que pedirá ella: el navegador guarda lo que
// compila para toda la página, así que cuando la nave llegue los encontrará hechos.
//
// Va de unos pocos en unos pocos: dos peticiones iguales a la vez se compilan dos veces. En cuanto la nave empieza a pedir los suyos
// («nave»), este hilo salta a los últimos de la lista, los que ella tardará más en necesitar, y va hacia atrás.
//
// La lista (horno/sombreadores-<nivel>.json) la saca construir.py de la nave ya construida. Si un texto no coincide, no pasa nada: se
// ha compilado uno de más.
let parar = false, alReves = false, corte = 0, gl = null;
const cuenta = { pedidos: 0, hechos: 0, delante: 0, detras: 0, ms: 0, primero: 0 };
onmessage = async (e) => {
  if (e.data === 'nave') { alReves = true; cuenta.delante = cuenta.hechos; postMessage({ ...cuenta }); return; }
  if (e.data === 'fin') { parar = true; postMessage({ ...cuenta, fin: true }); try { gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* da igual */ } close(); return; }
  const t0 = performance.now();
  try {
    const r = await fetch(new URL(`./horno/sombreadores-${e.data.nivel}.json`, import.meta.url)); if (!r.ok) return close();
    const { ext, atributos, lineas, p } = await r.json(), l = lineas.split('\n');
    const poner = (q) => { const o = []; for (let i = 0; i < q.length; i += 2) for (let k = 0; k < q[i + 1]; k++) o.push(l[q[i] + k]); return o.join('\n'); };
    gl = new OffscreenCanvas(4, 4).getContext('webgl2', atributos); if (!gl) return close();
    for (const x of ext) gl.getExtension(x);
    const K = gl.getExtension('KHR_parallel_shader_compile'); if (!K) return close();      // sin ella, preguntar pararía la tarjeta
    const cupo = Math.max(8, Math.min(24, (navigator.hardwareConcurrency || 4) * 2)), vuelo = [];
    const corteNave = p.findIndex((x) => x[3] > 1); let a = 0, b = p.length; cuenta.total = p.length;
    const uno = (tipo, texto) => { const s = gl.createShader(tipo); gl.shaderSource(s, texto); gl.compileShader(s); return s; };
    const pedir = () => {
      while (!parar && vuelo.length < cupo && a < b) {
        if (alReves && a < corteNave) a = corteNave; if (a >= b) break;
        const [vs, fs, fijos] = alReves ? p[--b] : p[a++], q = gl.createProgram(), v = uno(gl.VERTEX_SHADER, poner(vs)), f = uno(gl.FRAGMENT_SHADER, poner(fs));
        gl.attachShader(q, v); gl.attachShader(q, f); for (const [i, n] of fijos) gl.bindAttribLocation(q, i, n);
        gl.linkProgram(q); gl.deleteShader(v); gl.deleteShader(f); vuelo.push(q); cuenta.pedidos++;
      }
      gl.flush();
    };
    const mirar = () => {
      if (parar) return;
      for (let i = vuelo.length - 1; i >= 0; i--) if (gl.getProgramParameter(vuelo[i], K.COMPLETION_STATUS_KHR)) {
        gl.getProgramParameter(vuelo[i], gl.LINK_STATUS); gl.deleteProgram(vuelo[i]);            // al preguntar por el resultado es cuando el navegador lo guarda
        vuelo.splice(i, 1); cuenta.hechos++; cuenta.primero ||= Math.round(performance.now() - t0);
      }
      pedir(); cuenta.ms = Math.round(performance.now() - t0);
      if (vuelo.length || a < b) setTimeout(mirar, 5); else { postMessage({ ...cuenta, acabado: true }); }
    };
    pedir(); mirar();
  } catch (x) { postMessage({ error: String(x) }); close(); }
};
