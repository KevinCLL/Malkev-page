// EXPERIMENTO: qué parte del horno de relieve de los planetas se le atraganta a Direct3D.
// Coge las fuentes de verdad de la página (con un navegador que las compila al momento) y las compila de varias maneras.
import { navegador, sitios } from './comun.mjs';

const [web, angle, ...rutas] = process.argv.slice(2);
const vistas = new Map();
{
  const b = await navegador('swiftshader');
  for (const { ruta, src } of await sitios(web, rutas)) {
    const p = await b.newPage({ viewport: { width: 640, height: 360 } });
    await p.addInitScript(() => {
      window.__fuentes = [];
      const { linkProgram, getAttachedShaders, getShaderSource } = WebGL2RenderingContext.prototype;
      WebGL2RenderingContext.prototype.linkProgram = function (pr) {
        window.__fuentes.push(getAttachedShaders.call(this, pr).map((x) => getShaderSource.call(this, x)));
        return linkProgram.call(this, pr);
      };
    });
    await p.goto(web + src, { waitUntil: 'load' });
    await p.waitForTimeout(12_000);
    for (const f of await p.evaluate(() => window.__fuentes)) {
      if (/SHADER_NAME horno:/.test(f[1]) && !vistas.has(f[1])) vistas.set(f[1], { ruta, v: f[0], f: f[1] });
    }
    await p.close();
  }
  await b.close();
}
const CERO = 'uniform int uCeroD3D;\n';
const conCero = (f) => f.replace(/precision highp int;/, `$&\n${CERO}`);
const suelta = (t) => t.replace(/for\s*\(\s*int\s+(\w+)\s*=\s*([^;,]+);/g, 'for(int $1=($2)+uCeroD3D;');
const enMain = (f, cambia) => { const i = f.lastIndexOf('void main'); return f.slice(0, i) + cambia(f.slice(i)); };
const todos = (f) => { const i = f.lastIndexOf('linearToOutputTexel'); return conCero(f.slice(0, i) + suelta(f.slice(i))); };
const unaVez = (f) => enMain(f, () => 'void main(){ vec3 n=normalize(dirCubo(uCara,vUv)); gl_FragColor=vec4(n,altura(n)); }');
// tres ruidos por vector: con un bucle, el ruido entra una vez y no tres
const SN3 = /vec3 sn3\(vec3 p\)\{return[^\n]*\n/;
const unSn3 = (f) => f.replace(SN3, 'vec3 sn3(vec3 p){vec3 r=vec3(0.0);for(int i=uCeroD3D;i<3;i++){float v=sn(i==0?p:i==1?p.yzx+vec3(31.4,17.2,8.3):p.zxy+vec3(-11.8,42.7,23.1));if(i==0)r.x=v;else if(i==1)r.y=v;else r.z=v;}return r;}\n');
// el gas: una sola llamada a pinta(), con una o cuatro muestras
const unPinta = (f) => enMain(f, () => `void main(){
  vec4 s=vec4(0.0);int N=uTam>300.0?1:4;
  for(int k=uCeroD3D;k<N;k++){vec2 o=N==1?vec2(0.0):k==0?vec2(-0.25,-0.75):k==1?vec2(0.75,-0.25):k==2?vec2(0.25,0.75):vec2(-0.75,0.25);s+=pinta(normalize(dirCubo(uCara,vUv+o/uTam)));}
  s/=float(N);gl_FragColor=vec4(sqrt(s.rgb),s.a);
}`);
const variantes = {
  'todo suelto': (f) => `${todos(f)}\n// ${Math.random()}`,
  'y un solo sn3': (f) => (SN3.test(f) ? unSn3(todos(f)) : null),
  'y una altura': (f, q) => (q === 'horno:relieve' ? unSn3(todos(unaVez(f))) : null),
  'y un pinta': (f, q) => (q === 'horno:gas' ? unSn3(todos(unPinta(f))) : null),
};

const b = await navegador(angle);
const p = await b.newPage();
console.log(await p.evaluate(() => { const gl = (window.gl = document.createElement('canvas').getContext('webgl2')); return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); }));
for (const { ruta, v, f } of vistas.values()) {
  const que = f.match(/SHADER_NAME (\S+)/)[1];
  const piezas = [...f.matchAll(/#define (I_\w+)/g)].map((m) => m[1].slice(2)).join(' ');
  const fila = [];
  for (const [n, cambia] of Object.entries(variantes)) {
    const cambiada = cambia(f, que);
    if (!cambiada) continue;
    const r = await p.evaluate(([vs, fs]) => {
      const { gl } = window;
      const pr = gl.createProgram();
      const log = [];
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(pr, x); log.push(gl.getShaderInfoLog(x)); }
      const t = performance.now();
      gl.linkProgram(pr);
      const ok = gl.getProgramParameter(pr, gl.LINK_STATUS);
      return [(performance.now() - t) / 1000, ok, log.join(' ') + gl.getProgramInfoLog(pr)];
    }, [v, cambiada]);
    fila.push(`${n} ${r[1] ? r[0].toFixed(2) : `NO ENLAZA ${r[2].slice(0, 200)}`}`);
  }
  console.log(`${que} ${ruta} [${piezas}]\n    ${fila.join(' · ')}`);
}
await b.close();
