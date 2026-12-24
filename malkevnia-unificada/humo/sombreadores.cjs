// Guarda los sombreadores que la nave compila para embarcar (y en la primera mirada a cada sala), para medirlos después con el
// compilador de Windows:   node humo/sombreadores.cjs <url> <carpeta> [--nivel ultra]
//                          D3D=<compilador> node /mnt/project-files/modulos/superficies/pruebas/direct3d/medir.mjs <carpeta>
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
(async () => {
  const [u0, dir] = a, nivel = op('nivel', 'ultra'); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 320, height: 180 }, locale: 'es-ES' }), page = await ctx.newPage();
  await page.addInitScript(n => {
    localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: n, dinamica: false })); window.MALKEVNIA_MEDIR = true;
    const G = WebGL2RenderingContext.prototype, src = new WeakMap(), sh = new WeakMap(), lz = new WeakMap(), o = {}; for (const k of ['shaderSource', 'attachShader', 'linkProgram']) o[k] = G[k]; window.__prog = [];
    const huella = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
    G.shaderSource = function (s, t) { src.set(s, t); return o.shaderSource.call(this, s, t); }; G.attachShader = function (p, s) { const l = sh.get(p) || []; l.push(s); sh.set(p, l); return o.attachShader.call(this, p, s); };
    G.linkProgram = function (p) { const [v, f] = sh.get(p).map(s => src.get(s)); if (!lz.has(this)) lz.set(this, ++window.__nl || (window.__nl = 1)); window.__prog.push({ v, f, hv: huella(v), hf: huella(f), t: Math.round(performance.now()), lienzo: lz.get(this), quien: new Error().stack.split('\n').slice(2).map(x => /([\w-]+\/[\w-]+\.js|index\.html)[^:]*:(\d+)/.exec(x)).filter(x => x && !/three/.test(x[0])).slice(0, 2).map(x => x[1] + ':' + x[2]).join(' < ') }); return o.linkProgram.call(this, p); };
  }, nivel);
  const u = new URL(u0); u.searchParams.set('intro', '0'); await page.goto(u.href, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 240000 }); await page.evaluate(() => window.Malkevnia.preparada);
  const l = await page.evaluate(() => window.__prog); await b.close();
  const vistos = new Map(); for (const q of l) { fs.writeFileSync(path.join(dir, q.hf + '.frag'), q.f); fs.writeFileSync(path.join(dir, q.hv + '.vert'), q.v); const k = q.hv + q.hf; if (!vistos.has(k)) vistos.set(k, { ...q, n: 0 }); vistos.get(k).n++; }
  fs.writeFileSync(path.join(dir, 'lista.json'), JSON.stringify([...vistos.values()].map(({ v, f, ...r }) => ({ ...r, nombre: (/#define SHADER_NAME (\S+)/.exec(f) || [])[1] || (/#define SHADER_TYPE (\S+)/.exec(f) || [])[1] || '', letras: f.length })), null, 1));
  console.log(nivel, 'programas', l.length, 'distintos', vistos.size);
})().catch(e => { console.error(e); process.exit(1); });
