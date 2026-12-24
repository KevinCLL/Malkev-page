// Experimento: cuánto tarda Direct3D en compilar el horno de texturas de Superficies, tal cual y con los arreglos posibles.
import { readFileSync } from 'node:fs';
import { navegador } from './comun.mjs';
const js = readFileSync(new URL('../../web/modulos/nave-unificada/modulos/superficies/superficies.js', import.meta.url), 'utf8');
const saca = (n) => { const i = js.indexOf(`const ${n} = `); const a = js.indexOf('`', i) + 1; return js.slice(a, js.indexOf('`', a)); };
const TILE = saca('GLSL_TILE'), MAT = TILE + saca('MATERIAL_FRAG'), RUIDO = TILE + saca('RUIDO_FRAG'), NEB = saca('NEBULOSA_FRAG');
const conModo = (f, n) => f.replace('uniform int uModo;', `const int uModo=${n};`);
// alt() una sola vez: la altura y el tono a una textura; la normal saldría de otra pasada
const unaVez = (f) => f.slice(0, f.indexOf('void main(){')) + 'void main(){ vec2 c=alt(vUv); gl_FragColor=vec4(c,0.0,1.0); }';
const casos = [['suelos 1.6 (todos en uno, x5)', MAT], ['ruido', RUIDO], ['nebulosa', NEB], ['todos en uno, x1', unaVez(MAT)]];
for (let n = 0; n < 14; n++) casos.push([`suelo ${n}, x5`, conModo(MAT, n)], [`suelo ${n}, x1`, unaVez(conModo(MAT, n))]);
const b = await navegador(process.argv[2]);
const p = await b.newPage(); p.on('console', (m) => console.log('consola', m.text()));
console.log(await p.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); window.gl = gl; gl.canvas.addEventListener('webglcontextlost', (ev) => console.log('perdido', ev.statusMessage)); const e = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(e.UNMASKED_RENDERER_WEBGL); }));
for (const [n, f] of casos) {
  const r = await p.evaluate((frag) => {
    const { gl } = window; const pre = '#version 300 es\n#define varying in\nprecision highp float;\nprecision highp int;\nout highp vec4 pc_fragColor;\n#define gl_FragColor pc_fragColor\n';
    const vs = gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(vs, '#version 300 es\nin vec3 position;in vec2 uv;out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}'); gl.compileShader(vs);
    const fs = gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(fs, pre + frag); gl.compileShader(fs);
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); const t = performance.now(); gl.linkProgram(pr); const ok = gl.getProgramParameter(pr, gl.LINK_STATUS);
    return [(performance.now() - t) / 1000, ok, gl.getShaderInfoLog(fs), gl.getProgramInfoLog(pr)];
  }, f);
  console.log(`${r[0].toFixed(2).padStart(7)} s  ${n}${r[1] ? '' : `  NO ENLAZA ${r[2]} ${r[3]}`}`);
}
await b.close();
