// node dev/negros.mjs [--parte 1/2] [--w 321 --h 201] [--calidad media] [--rompe] · Recorre el atlas entero, tipo a tipo, con el navegador portándose como una tarjeta de verdad
// (tarjeta.js; en Windows no se imita nada: es Direct3D) y mira todos los fotogramas, también los de los viajes: antes del resplandor no puede haber ni un píxel roto (NaN o infinito), y en la imagen final, ningún
// cuadrado negro. Con ancho y alto impares, para que haya un píxel justo en el centro. --rompe pone un píxel roto a propósito, para ver que la prueba lo ve.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url'; import { abrirNavegador, REAL } from './navegador.mjs';
const val = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp' }, [parte, partes] = val('--parte', '1/1').split('/').map(Number), t0 = Date.now();
const srv = http.createServer((q, r) => { const f = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const b = await abrirNavegador(), p = await b.newPage({ viewport: { width: +val('--w', 321), height: +val('--h', 201) } }), errores = new Set();
await p.route(/googleapis|gstatic/, (r) => r.abort()); p.on('pageerror', (e) => errores.add(e.message)); p.on('console', (m) => { const t = m.text(); if (['error', 'warning'].includes(m.type()) && !/ERR_FAILED|GPU stall|software WebGL|KHR_parallel/.test(t) && !(/Program Info Log/.test(t) && !/error/i.test(t))) errores.add(t.slice(0, 400)); }); // los avisos del compilador de Windows («X4000: potentially uninitialized», por un return a mitad de función) no son fallos
await p.addInitScript({ path: path.join(RAIZ, 'dev/tarjeta.js') }); await p.addInitScript((real) => { window.__tarjeta.estricto = !real; }, REAL);
await p.goto(`http://127.0.0.1:${srv.address().port}/dev/galeria-dev.html?calidad=${val('--calidad', 'media')}&paso=0.12#espejo--a1`); await p.waitForFunction(() => window.visor?.renderer, null, { timeout: 60000 });
await p.evaluate(() => {
  const v = window.visor, pp = v.postpro, pinta = pp.render, gl = v.renderer.getContext(), O = (window.__o = { cuadros: 0, rotos: 0, negros: 0, casos: [] }); let hdr = null, sal = null;
  pp.render = (...a) => {
    pinta(...a); const rt = pp.objetivo, W = rt.width, H = rt.height, n = W * H * 4; if (!hdr || hdr.length !== n) hdr = new Uint16Array(n); O.cuadros++;
    v.renderer.readRenderTargetPixels(rt, 0, 0, W, H, hdr); let r = 0; for (let i = 0; i < n; i++) if ((hdr[i] & 0x7c00) === 0x7c00 && i % 4 !== 3) r++;
    v.renderer.setRenderTarget(null); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; if (!sal || sal.length !== w * h * 4) sal = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, sal);
    // un cuadrado negro es un bloque de 8×8 a cero: el cielo nunca lo está del todo
    let q = 0; for (let y = 0; y + 8 <= h; y += 8) for (let x = 0; x + 8 <= w; x += 8) { let cero = true; for (let j = 0; j < 8 && cero; j++) for (let i = 0; i < 8; i++) { const k = ((y + j) * w + x + i) * 4; if (sal[k] + sal[k + 1] + sal[k + 2] > 3) { cero = false; break; } } if (cero) q++; }
    if (r) O.rotos++; if (q > O.tope) O.negros++; if (r || q > (O.tope ?? 0)) O.casos.push(`${v.clave} (${v.fase}): ${r} rotos, ${q} bloques negros`);
  };
});
if (process.argv.includes('--rompe')) await p.evaluate(async () => {
  const T = await import('three'), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(3), 3));
  const m = new T.Points(g, new T.ShaderMaterial({ uniforms: { z: { value: 0 } }, depthTest: false, transparent: true, vertexShader: 'void main(){gl_PointSize=1.0;gl_Position=vec4(0.3,0.3,0.0,1.0);}', fragmentShader: 'uniform float z;void main(){gl_FragColor=vec4(z/z);}' })); m.frustumCulled = false; m.renderOrder = 99; visor.scene.add(m);
});
const T = await p.evaluate(async () => Object.keys((await import('../mundos-exoticos.js')).EXOTIC_TYPES)), mios = T.filter((_, i) => i % partes === parte - 1);
for (const t of mios) { await p.evaluate(async (t) => { const v = window.visor; await v.irA({ tipo: t, seed: 'b' + (t.length % 5) }); const c0 = __o.cuadros; await new Promise((r) => { const f = () => (__o.cuadros > c0 + 6 ? r() : setTimeout(f, 20)); f(); }); if (v.meta.lunas.length) { v.enfocarLuna(0); const c1 = __o.cuadros; await new Promise((r) => { const f = () => (__o.cuadros > c1 + 5 ? r() : setTimeout(f, 20)); f(); }); } }, t); }
const O = await p.evaluate(() => __o); for (const c of new Set(O.casos)) console.log('  ' + c); if (errores.size) console.log('errores:\n  ' + [...errores].join('\n  '));
console.log(`${mios.length} tipos · ${O.cuadros} fotogramas mirados · ${O.casos.length} con algo raro · ${Math.round((Date.now() - t0) / 1000)} s`); await b.close(); srv.close(); process.exit(O.casos.length || errores.size ? 1 : 0);
