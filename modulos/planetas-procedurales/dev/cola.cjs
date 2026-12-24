// Lo que se para la página al pintar un planeta con la tarjeta ocupada, como cuando la nave está cargando.
//
//   node dev/cola.cjs [anterior] [tipo,tipo…]      sin versión anterior (o con «-»), mide solo la de ahora
//
//   RAFAGA=6 CADA=12 LINEAS=30   cada CADA fotogramas llegan RAFAGA sombreadores de otros, con LINEAS líneas cada uno
//
// Aquí se dibuja por software: sirve para ver si la página espera, no para saber cuánto tardará en un equipo con tarjeta.
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const { abrir } = require('./navegador.cjs');
const E = process.env, [otra = '-', tipos = 'rocoso,continental'] = process.argv.slice(2);

async function mide([url, tipo, RAFAGA, CADA, LINEAS]) {
  const T = await import('three'), P = await import(url), R = new T.WebGLRenderer(), gl = R.getContext(), sitio = new T.WebGLRenderTarget(4, 4);
  R.debug.checkShaderErrors = false; R.setSize(64, 64);
  const t0 = performance.now(), ahora = () => Math.round(performance.now() - t0), esperas = [];
  for (const k of ['getBufferSubData', 'getProgramParameter', 'getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getAttribLocation', 'getParameter', 'readPixels', 'checkFramebufferStatus', 'getProgramInfoLog', 'getShaderInfoLog', 'getExtension']) {
    const f = gl[k].bind(gl); gl[k] = (...a) => { const t = performance.now(), r = f(...a), ms = performance.now() - t; if (ms > 4) esperas.push(`${k} ${ms.toFixed(0)} ms a los ${ahora()}`); return r; };
  }
  // Un sombreador distinto cada vez, que se dibuja sin esperar a que esté enlazado: así ocupa el proceso gráfico, no solo la tarjeta
  let n = 0;
  const ajeno = () => {
    let c = ''; const z = (++n * 0.317).toFixed(4); for (let i = 0; i < LINEAS; i++) c += `a=mix(a,fract(sin(a*${(i + 1.37).toFixed(2)}+a.yzx*${z})*43.${i + 100}),.5);if(a.x>${(i / LINEAS).toFixed(4)})a.yz+=vec2(cos(a.x),exp(-a.y));`;
    const p = gl.createProgram();
    for (const [t, texto] of [[gl.VERTEX_SHADER, 'void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, `out vec4 o;void main(){vec3 a=gl_FragCoord.xyx*.01;${c}o=vec4(a,1.);}`]]) { const x = gl.createShader(t); gl.shaderSource(x, '#version 300 es\nprecision highp float;\n' + texto); gl.compileShader(x); gl.attachShader(p, x); }
    gl.linkProgram(p); R.setRenderTarget(sitio); gl.useProgram(p); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); R.resetState(); R.setRenderTarget(null);
  };
  const p = P.generatePlanet('cola-' + tipo, { detail: 'alta', multiple: false, moons: false, tipo }), empieza = ahora(); let k = 0;
  p.preparar(R, { sincrono: false, cara: 256 });
  for (; !p.listo && k < 4000; k++) { if (k % CADA === 0) for (let q = 0; q < RAFAGA; q++) ajeno(); await new Promise(requestAnimationFrame); }
  const tarda = ahora() - empieza; p.dispose(); R.dispose(); R.forceContextLoss();
  return { tarda, k, n, esperas };
}

(async () => {
  const antes = otra === '-' ? null : fs.existsSync(otra) ? fs.readFileSync(otra, 'utf8') : execFileSync('git', ['show', `${otra}:./planetas.js`], { cwd: path.resolve(__dirname, '..'), encoding: 'utf8', maxBuffer: 1e8 });
  for (const tipo of tipos.split(',')) for (const cual of antes ? ['anterior', 'planetas'] : ['planetas']) { // un navegador nuevo cada vez: el trabajo a medias del anterior ensucia la medida
    const n = await abrir('/planetas-procedurales/dev/comparar.html', { args: ['--enable-angle-features=enableParallelCompileAndLink'] });
    await n.page.route('**/*anterior.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: antes }));
    const r = await n.page.evaluate(mide, [`../${cual}.js`, tipo, +(E.RAFAGA || 6), +(E.CADA || 12), +(E.LINEAS || 30)]);
    console.log(`${cual === 'planetas' ? 'ahora' : 'antes'} · ${tipo} · listo en ${(r.tarda / 1000).toFixed(1)} s, con ${r.n} sombreadores de otros por medio · la página espera: ${r.esperas.join(', ') || 'nada'}`);
    const avisos = [...new Set(n.consola)].filter((t) => !/GL Driver|KHR_parallel/.test(t)); if (avisos.length) console.log('CONSOLA', avisos.slice(0, 3).join('\n').slice(0, 1500));
    await n.cerrar();
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
