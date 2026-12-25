// Temporal: ¿contesta el motor de Safari en Linux cuando un programa o la cola de la tarjeta han acabado?
import * as pw from '@playwright/test';
for (const headless of [true, false]) {
  const b = await pw.webkit.launch({ headless }), p = await b.newPage(); await p.goto('about:blank');
  console.log(headless ? 'sin ventana' : 'con ventana', JSON.stringify(await p.evaluate(async () => {
    const lienzo = document.body.appendChild(document.createElement('canvas')), gl = lienzo.getContext('webgl2'), k = gl.getExtension('KHR_parallel_shader_compile'), espera = (ms) => new Promise((r) => setTimeout(r, ms)), res = { k: !!k };
    const programa = (n) => { const pr = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec4 a; void main(){ gl_Position=a; }'], [gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float; out vec4 c; void main(){ float x=0.; for(int i=0;i<${n};i++) x+=sin(float(i)*gl_FragCoord.x); c=vec4(x); }`]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(pr, sh); } gl.linkProgram(pr); return pr; };
    const hasta = async (f, tope = 4000) => { const t = performance.now(); let n = 0; while (performance.now() - t < tope) { n++; const v = f(); if (v) return { ms: Math.round(performance.now() - t), n, v }; await espera(5); } return { nunca: true, n }; };
    const l = [1, 2, 3, 4].map((x) => programa(x * 10)); res.programa = await hasta(() => gl.getProgramParameter(l[3], 0x91b1)); res.primero = await hasta(() => gl.getProgramParameter(l[0], 0x91b1), 500);
    res.enlazado = gl.getProgramParameter(l[3], gl.LINK_STATUS); res.tras = gl.getProgramParameter(l[3], 0x91b1);
    const valla = () => { const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return s; };
    const s1 = valla(); res.valla = await hasta(() => { const e = gl.clientWaitSync(s1, 0, 0); return e !== gl.TIMEOUT_EXPIRED && e.toString(16); });
    const s2 = valla(); res.vallaConAviso = await hasta(() => { const e = gl.clientWaitSync(s2, gl.SYNC_FLUSH_COMMANDS_BIT, 0); return e !== gl.TIMEOUT_EXPIRED && e.toString(16); });
    const s3 = valla(); res.vallaEstado = await hasta(() => gl.getSyncParameter(s3, gl.SYNC_STATUS) === gl.SIGNALED);
    return res;
  }).catch((e) => e.message)));
  await b.close();
}
