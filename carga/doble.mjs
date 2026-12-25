// ¿Pinta el hilo de la grabadora (unificada/grabadora.js) lo mismo que la página? A cada lienzo que se apunta se le pone un gemelo que se pinta como
// siempre, y al acabar la carga se comparan los dos punto por punto. Dice también cuántos se tuvieron que hacer en la página, y por qué.
//
//   node carga/doble.mjs --nave <carpeta> [--encima carga/grab] [--hilos 3] [--angle d3d11-warp] [--salida carpeta]
//
// De los que más cambian guarda una foto ampliada de los tres trozos con más diferencia: como siempre, en el hilo y la resta (por ocho).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { servir } from './servidor.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const { values: op } = parseArgs({ options: { nave: { type: 'string' }, encima: { type: 'string', default: '' }, hilos: { type: 'string', default: '' }, angle: { type: 'string' }, puerto: { type: 'string', default: '4700' }, salida: { type: 'string', default: 'medidas-carga' } } });
const windows = process.platform === 'win32', salida = path.resolve(op.salida); fs.mkdirSync(salida, { recursive: true }); await servir(op.nave, +op.puerto, { encima: op.encima.split('+').filter(Boolean) });
const args = ['--ignore-gpu-blocklist', ...(op.angle ? [`--use-angle=${op.angle}`] : windows ? ['--use-angle=d3d11'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-angle-features=enableParallelCompileAndLink'])];
let b; for (const channel of windows ? ['chrome', 'msedge', undefined] : [undefined]) try { b = await chromium.launch({ args, channel }); break; } catch (e) { if (!channel) throw e; }
const p = await b.newPage({ viewport: { width: 640, height: 360 } }); console.log('navegador', b.version());
p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => { if (/grabadora/.test(m.text())) console.log('·', m.text()); });

await p.addInitScript(() => {
  window.__mudo = true; localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'ultra', dinamica: false })); Error.stackTraceLimit = 14;
  const PC = CanvasRenderingContext2D.prototype, PL = HTMLCanvasElement.prototype, NAT = window.__nativo = {}; for (const k of Object.getOwnPropertyNames(PC)) if (k !== 'constructor' && k !== 'canvas') NAT[k] = Object.getOwnPropertyDescriptor(PC, k);
  const PEDIR = PL.getContext, gemelos = window.__gemelos = new Map(), de = new WeakMap(), pinturas = new WeakMap(); let G = null;
  const quien = () => new Error().stack.split('\n').slice(3).map((x) => x.match(/\/([^/?)]+\.(?:js|html))[^:]*:(\d+)/)).filter(Boolean).map((m) => m[1] + ':' + m[2]).filter((x) => !/^(lienzos|grabadora)/.test(x)).slice(0, 3).join(' < ');
  const trad = (x) => (x instanceof HTMLCanvasElement ? de.get(x)?.t || x : x && typeof x === 'object' && pinturas.has(x) ? pinturas.get(x) : x);
  // quien pide un contexto recibe uno que hace cada cosa dos veces: en el gemelo, como siempre, y en el que se apunta
  function doblar(g, c) {
    const t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const r = PEDIR.call(t, '2d', { willReadFrequently: true }), f = { c, t, r, g, q: quien(), letras: new Set() }; gemelos.set(c, f); de.set(c, f);
    return f.d = new Proxy(g, {
      get(o, k) {
        const v = o[k]; if (typeof v !== 'function' || k === 'constructor' || Object.prototype.hasOwnProperty.call(o, k) || !NAT[k]) return v;
        return (...a) => {
          let x, y, e1, e2; const z = a.map(trad); if (/Text$/.test(k) && k !== 'measureText') f.letras.add(o.font);
          try { y = NAT[k].value.apply(r, z); } catch (e) { e2 = e; } try { x = v.apply(o, a); } catch (e) { e1 = e; }
          if (!!e1 !== !!e2) (window.__raros ||= []).push([k, String(e1), String(e2), f.q]); if (e1) throw e1;
          if (x && typeof x === 'object' && /^create(Linear|Radial|Conic|Pattern)/.test(k)) { pinturas.set(x, y); if (x.addColorStop) { const s = x.addColorStop; Object.defineProperty(x, 'addColorStop', { configurable: true, value(...q) { y.addColorStop(...q); return s.apply(x, q); } }); } }
          if (k === 'measureText' && Math.abs(x.width - y.width) > 1e-6) (window.__medidas ||= []).push([o.font, a[0], x.width, y.width, f.q]); return x;
        };
      },
      set(o, k, v) { if (NAT[k]) NAT[k].set.call(r, trad(v)); o[k] = v; return true; },
    });
  }
  Object.defineProperty(window, 'MALKEVNIA_GRABADORA', { configurable: true, get: () => G, set(v) {
    G = v; if (!v) return; const { contexto, medido } = v;
    v.contexto = (c, o) => { const x = contexto(c, o); return x ? de.get(c)?.d || doblar(x, c) : null; };
    v.medido = (c) => { medido(c); const f = de.get(c); if (f) { f.t.width = c.width; f.t.height = c.height; } };
  } });
});
await p.addInitScript({ path: path.join(import.meta.dirname, 'sonda.js') });
await p.goto(`http://localhost:${op.puerto}/index.html?intro=0&grabadora=1${op.hilos ? `&pintores=${op.hilos}` : ''}`); await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 240_000 });
const r = await p.evaluate(async () => {
  await window.Malkevnia.preparada; const G = window.MALKEVNIA_GRABADORA; if (!G) return null; await Promise.race([G.acabar(), new Promise((r) => setTimeout(r, 30_000))]);
  const PEDIR = Object.getPrototypeOf(document.createElement('canvas')).getContext, l = []; let px = 0, iguales = 0;
  for (const f of window.__gemelos.values()) {
    const _ = G.lienzo(f.c), w = f.c.width, h = f.c.height; px += w * h; if (!w || !h) { iguales++; continue; } let A, hecho = _.real ? 'página' : _.foto ? 'hilo' : 'nada'; const B = f.r.getImageData(0, 0, w, h).data;
    if (_.real) A = _.real.getImageData(0, 0, w, h).data;
    else if (_.foto) { const { d, vuelta } = _.foto; if (_.foto.w !== w || _.foto.h !== h) { l.push({ q: f.q, w, h, hecho: `tamaño ${_.foto.w}x${_.foto.h}` }); continue; } A = d; if (vuelta) { A = new Uint8Array(d.length); const s = w * 4; for (let y = 0; y < h; y++) A.set(d.subarray((h - 1 - y) * s, (h - y) * s), y * s); } }
    else { if (B.some((v) => v)) l.push({ q: f.q, w, h, hecho }); else iguales++; continue; }
    // cuánto se nota cada punto distinto: con el alfa puesto, que es como se ve
    let n = 0, max = 0, visto = 0; const cel = new Map(), T = 90;
    for (let i = 0; i < B.length; i += 4) {
      const a = B[i + 3], a2 = A[i + 3]; if (!a && !a2) continue; const d = Math.max(Math.abs(a - a2), Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); if (!d) continue; n++; if (d > max) max = d;
      const s = Math.max(Math.abs(a - a2), ...[0, 1, 2].map((j) => Math.abs(A[i + j] * a2 - B[i + j] * a) / 255)); if (s > visto) visto = s; if (s > 4) { const x = (i / 4) % w, y = Math.floor(i / 4 / w), k = Math.floor(x / T) + ',' + Math.floor(y / T); cel.set(k, (cel.get(k) || 0) + s); }
    }
    if (!n) { iguales++; continue; } let foto = null;
    if (visto > 8) {
      const mejores = [...cel].sort((a, b) => b[1] - a[1]).slice(0, 3), c = document.createElement('canvas'); c.width = T * 12 + 20; c.height = (T * 4 + 10) * mejores.length; const g = PEDIR.call(c, '2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#400'; g.fillRect(0, 0, c.width, c.height);
      mejores.forEach(([k], j) => { const [cx, cy] = k.split(',').map(Number); [B, A, null].forEach((X, m) => {
        const id = new ImageData(T, T); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const sx = cx * T + x, sy = cy * T + y; if (sx >= w || sy >= h) continue; const s = (sy * w + sx) * 4, o = (y * T + x) * 4; for (let q = 0; q < 4; q++) id.data[o + q] = X ? X[s + q] : q === 3 ? 255 : Math.min(255, 8 * Math.abs(A[s + q] - B[s + q])); }
        const t = document.createElement('canvas'); t.width = t.height = T; PEDIR.call(t, '2d').putImageData(id, 0, 0); g.drawImage(t, m * (T * 4 + 10), j * (T * 4 + 10), T * 4, T * 4);
      }); }); foto = c.toDataURL();
    }
    l.push({ q: f.q, w, h, hecho, n, max, visto: +visto.toFixed(1), foto, letras: [...f.letras].slice(0, 4) });
  }
  return { l, px: px / 1e6, iguales, total: window.__gemelos.size, cuenta: G.cuenta, raros: window.__raros?.slice(0, 20) || [], medidas: [window.__medidas?.length || 0, window.__medidas?.slice(0, 8)], pendientes: G.pendientes, nucleos: navigator.hardwareConcurrency };
});
if (!r) { console.log('la grabadora no se ha abierto'); process.exit(1); }
console.log(`${r.total} lienzos, ${r.px.toFixed(1)} millones de puntos · idénticos ${r.iguales} · distintos ${r.l.length} · sin llegar ${r.pendientes} · núcleos ${r.nucleos}`); console.log('cuenta', JSON.stringify(r.cuenta));
let k = 0; for (const x of r.l.sort((a, c) => (c.visto ?? 999) - (a.visto ?? 999))) {
  console.log(`  ${x.w}x${x.h} (${x.hecho}) · ${x.n ?? '?'} puntos distintos, el que más ${x.visto ?? '?'} de 255 a la vista (${x.max ?? '?'} sin contar el alfa) · ${x.q} · ${(x.letras || []).join(' | ')}`);
  if (x.foto && k < 12) fs.writeFileSync(path.join(salida, `doble-${String(++k).padStart(2, '0')}-${x.w}x${x.h}.png`), Buffer.from(x.foto.split(',')[1], 'base64'));
}
console.log('errores en uno y no en el otro', JSON.stringify(r.raros)); console.log('textos que miden distinto', JSON.stringify(r.medidas)); await b.close(); process.exit(0);
