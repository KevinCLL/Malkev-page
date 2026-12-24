// Un solo píxel negativo basta para que el resplandor de la nave (iluminacion/postproceso.js) pinte un cuadrado enorme.
// Coge sus sombreadores tal cual, les da una imagen lisa con un píxel malo y mide la mancha; luego repite con el arreglo de una línea.
// Uso: node pruebas/resplandor.mjs <postproceso.js> <carpeta de salida>
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { servir } from './servidor.mjs';
const [F, OUT] = process.argv.slice(2), src = readFileSync(F, 'utf8'); mkdirSync(OUT, { recursive: true });
const trozo = n => new RegExp('const ' + n + ' = /\\* glsl \\*/`([\\s\\S]*?)`;').exec(src)[1];
const BAJA = trozo('FRAG_BAJA'), SUBE = trozo('FRAG_SUBE'), linea = 'vec3 s( vec2 o ) { return texture2D( tFuente, vUv + o * uTexel ).rgb; }';
if (!BAJA.includes(linea)) throw new Error('FRAG_BAJA ha cambiado');
const SANA = BAJA.replace(linea, 'vec3 s( vec2 o ) { vec3 c = texture2D( tFuente, vUv + o * uTexel ).rgb; return uPrimero > 0.5 ? clamp( c, vec3( 0.0 ), vec3( 60.0 ) ) : c; }');
const S = await servir('.'), nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await nav.newContext()).newPage(); page.on('pageerror', e => console.log(e.stack));
await page.goto(S.url + '/pruebas/sala.html#nada').catch(() => {});
const r = await page.evaluate(async ({ BAJA, SUBE, SANA }) => {
  const T = await import('three'), W = 960, H = 540, R = new T.WebGLRenderer({ preserveDrawingBuffer: true }); R.setSize(W, H, false);
  const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0., 1. ); }', cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), esc = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(2, 2)); q.frustumCulled = false; esc.add(q);
  const o = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }, pinta = (m, d) => { q.material = m; R.setRenderTarget(d); R.render(esc, cam); };
  const caso = (frag, malo) => {
    const d = new Float32Array(W * H * 4); for (let k = 0; k < W * H; k++) { d[k * 4] = .10; d[k * 4 + 1] = .05; d[k * 4 + 2] = .2; d[k * 4 + 3] = 1; }
    if (malo) { const k = (Math.floor(H / 2) * W + Math.floor(W / 2)) * 4; d[k] = malo[0]; d[k + 1] = malo[1]; d[k + 2] = malo[2]; }
    const tex = new T.DataTexture(d, W, H, T.RGBAFormat, T.FloatType); tex.minFilter = tex.magFilter = T.NearestFilter; tex.needsUpdate = true;
    const copia = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }', uniforms: { t: { value: tex } }, depthTest: false, depthWrite: false, toneMapped: false });
    const src0 = new T.WebGLRenderTarget(W, H, o); pinta(copia, src0);
    const umb = .8, rod = umb * .6, baja = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: { tFuente: { value: null }, uTexel: { value: new T.Vector2() }, uPrimero: { value: 0 }, uUmbral: { value: new T.Vector4(umb, umb - rod, 2 * rod, .25 / rod) } }, depthTest: false, depthWrite: false });
    const sube = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: SUBE, uniforms: { tFuente: { value: null }, uTexel: { value: new T.Vector2() }, uPeso: { value: .85 } }, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation, transparent: true, depthTest: false, depthWrite: false });
    const mips = []; let mw = W, mh = H, s = src0; for (let i = 0; i < 6; i++) { mw = Math.ceil(mw / 2); mh = Math.ceil(mh / 2); const m = new T.WebGLRenderTarget(mw, mh, o); baja.uniforms.tFuente.value = s.texture; baja.uniforms.uTexel.value.set(1 / s.width, 1 / s.height); baja.uniforms.uPrimero.value = i ? 0 : 1; pinta(baja, m); mips.push(m); s = m; }
    R.autoClear = false; for (let i = 5; i > 0; i--) { sube.uniforms.tFuente.value = mips[i].texture; sube.uniforms.uTexel.value.set(1 / mips[i].width, 1 / mips[i].height); pinta(sube, mips[i - 1]); } R.autoClear = true;
    const fin = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: `uniform sampler2D a, b; varying vec2 vUv; void main(){ vec3 c = texture2D(a, vUv).rgb + texture2D(b, vUv).rgb * ${(.62 / 6).toFixed(5)}; gl_FragColor = vec4(c, 1.); }`, uniforms: { a: { value: src0.texture }, b: { value: mips[0].texture } }, depthTest: false, depthWrite: false });
    const out = new T.WebGLRenderTarget(W, H, o); pinta(fin, out); const h = new Uint16Array(W * H * 4); R.readRenderTargetPixels(out, 0, 0, W, H, h);
    let negro = 0, blanco = 0, x0 = W, x1 = 0, y0 = H, y1 = 0; for (let k = 0; k < W * H; k++) { const a = [0, 1, 2].map(c => T.DataUtils.fromHalfFloat(h[k * 4 + c])), l = Math.max(...a), ne = !(l > .02), bl = l > 1.5; if (ne) negro++; if (bl) blanco++; if (ne || bl) { const x = k % W, y = (k / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    const ver = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ vec3 c = max(texture2D(t, vUv).rgb, 0.); c = c / (1. + c); gl_FragColor = vec4(pow(c, vec3(.4545)), 1.); }', uniforms: { t: { value: out.texture } }, toneMapped: false }); pinta(ver, null);
    return { negro, blanco, caja: negro + blanco ? [x1 - x0 + 1, y1 - y0 + 1] : [0, 0], url: R.domElement.toDataURL() };
  };
  const malos = { ninguno: null, 'enorme 30000': [30000, 30000, 30000] }, res = {};
  for (const v of [-2, -8, -14, -16, -17, -18, -20, -25, -32, -40, -64]) for (const [n, c] of [['gris', [1, 1, 1]], ['violeta', [.6, .15, 1]], ['cian', [.2, 1, .9]], ['cálido', [1, .6, .1]]]) malos[n + ' ' + v] = c.map(x => x * v);
  for (const [n, m] of Object.entries(malos)) res[n] = [caso(BAJA, m), caso(SANA, m)]; return res;
}, { BAJA, SUBE, SANA });
for (const [n, [a, b]] of Object.entries(r)) { if (a.negro + a.blanco < 5 && b.negro + b.blanco < 5) continue; console.log(`${n.padEnd(22)} ahora: ${a.negro} px negros, ${a.blanco} quemados, mancha ${a.caja.join('×')}   con el arreglo: ${b.negro} negros, ${b.blanco} quemados, ${b.caja.join('×')}`); writeFileSync(`${OUT}/${n.replace(/[^a-z0-9]+/gi, '_')}.png`, Buffer.from(a.url.split(',')[1], 'base64')); }
await nav.close(); S.cerrar();
