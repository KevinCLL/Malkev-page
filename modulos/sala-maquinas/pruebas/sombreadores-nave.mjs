// Los sombreadores que la nave entera pide al cargar, uno por fichero, y de quién es cada programa, para medirlos con el compilador de Direct3D
// (guiones de superficies/pruebas/direct3d).
//
//   node pruebas/sombreadores-nave.mjs <salida> <carpeta de la nave[+encima…]> [--nivel ultra] [--three <carpeta>]
//   D3D=<carpeta de montar.sh> node medir.mjs <salida>; después: node pruebas/sombreadores-nave.mjs <salida> --cuenta <carpeta de montar.sh>/det.json
//
// La cuenta dice lo que cuesta cada programa y cada módulo. Un programa de varios se reparte a partes iguales; los que no cuelgan de ninguna pieza son
// de los pases de dibujo.
import fs from 'node:fs';
const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; }, OUT = a[0];
if (op('cuenta', '')) {
  const det = JSON.parse(fs.readFileSync(op('cuenta', ''))), L = JSON.parse(fs.readFileSync(OUT + '/lista.json')), por = new Map(); let sin = 0;
  const ms = h => { if (det[h] === undefined) { sin++; return 0; } return det[h].ms; };
  const vistos = new Set(), filas = L.map(q => { const c = (vistos.has(q.hf) ? 0 : ms(q.hf)) + (vistos.has(q.hv) ? 0 : ms(q.hv)); vistos.add(q.hf); vistos.add(q.hv); return { ...q, ms: c }; });
  for (const q of filas) { const m = [...new Set(q.q.map(x => x.split(' ')[0]))]; for (const x of m.length ? m : ['(pases)']) { const s = por.get(x) || [0, 0]; s[0] += q.ms / (m.length || 1); s[1] += 1 / (m.length || 1); por.set(x, s); } }
  console.log(`${L.length} programas, ${filas.reduce((x, q) => x + q.ms, 0)} ms; ${sin} sombreadores sin medir\n\nPOR DUEÑO\n` + [...por].sort((x, y) => y[1][0] - x[1][0]).map(([k, v]) => `${v[0].toFixed(0).padStart(7)} ms ${v[1].toFixed(1).padStart(6)} programas  ${k}`).join('\n'));
  const de = op('de', ''); console.log('\nLOS MÁS CAROS'); for (const q of filas.filter(q => !de || q.q.some(x => x.startsWith(de))).sort((x, y) => y.ms - x.ms).slice(0, +op('cuantos', 45))) console.log(`${String(q.ms).padStart(6)} ms  a los ${(q.t / 1000).toFixed(1)} s  ${q.hf}/${q.hv}  ${String(det[q.hf]?.ins ?? '?').padStart(5)} instr  ${q.n || ''}  ${q.q.slice(0, 3).join(' | ')}`);
  process.exit();
}
const { abrir, servir } = await import('./navegador.mjs');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const S = await servir(a[1].split('+'), { three: op('three', '') }), nav = await abrir(), page = await (await nav.newContext({ viewport: { width: 640, height: 360 }, locale: 'es-ES' })).newPage(); page.on('pageerror', e => console.log(e.message.slice(0, 200)));
await page.addInitScript(({ nivel }) => {
  try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: nivel, dinamica: false })); } catch { /* sin almacén */ }
  const G = WebGL2RenderingContext.prototype, src = new WeakMap(), sh = new WeakMap(), P = window.__P = [], { shaderSource, attachShader, linkProgram, getParameter } = G;
  G.getParameter = function (q) { const v = getParameter.call(this, q); return q === 0x9246 && v ? 'ANGLE (Tarjeta de pruebas Direct3D11 vs_5_0 ps_5_0, D3D11)' : v; };
  G.shaderSource = function (s, t) { src.set(s, t); return shaderSource.call(this, s, t); };
  G.attachShader = function (p, s) { const l = sh.get(p) || []; l.push(s); sh.set(p, l); return attachShader.call(this, p, s); };
  G.linkProgram = function (p) { const l = (sh.get(p) || []).map(s => src.get(s) || ''), f = l.find(x => /gl_FragColor|pc_fragColor|out\s+(highp|mediump|lowp)?\s*vec4/.test(x) && !/gl_Position\s*=/.test(x)) || l[1] || ''; P.push({ p, v: l.find(x => x !== f) || '', f, t: performance.now() }); return linkProgram.call(this, p); };
}, { nivel: op('nivel', 'ultra') });
await page.goto(`${S.url}/index.html?intro=0`, { waitUntil: 'commit' });
await page.waitForFunction(() => window.Malkevnia?.diagnostico?.arranque?.some(f => f.fase.trim() === 'sombreadores'), null, { timeout: 400000, polling: 200 });
const L = await page.evaluate(() => {
  const huella = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }, M = window.Malkevnia, r = M.renderer, quien = new Map(), nombre = new Map();
  M.scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const w of [m, ...[o.customDepthMaterial].filter(Boolean)]) { const ps = r.properties.get(w).programs; if (!ps) continue; for (const q of ps.values()) { const c = []; for (let k = o; k && k !== M.scene; k = k.parent) if (k.name) c.unshift(k.name); const l = quien.get(q.program) || new Map(), s = (c.slice(0, 3).join('/') || '(sin nombre)') + ' ' + (w.name || w.type); l.set(s, (l.get(s) || 0) + 1); quien.set(q.program, l); nombre.set(q.program, q.name); } } });
  return window.__P.map(q => ({ v: q.v, f: q.f, t: q.t, hv: huella(q.v), hf: huella(q.f), n: nombre.get(q.p) || /#define SHADER_NAME (.*)/.exec(q.f)?.[1] || '', q: [...(quien.get(q.p) || [])].sort((x, y) => y[1] - x[1]).map(x => x[0]) }));
});
for (const q of L) { if (q.v) fs.writeFileSync(`${OUT}/${q.hv}.vert`, q.v); if (q.f) fs.writeFileSync(`${OUT}/${q.hf}.frag`, q.f); }
fs.writeFileSync(`${OUT}/lista.json`, JSON.stringify(L.map(({ v, f, ...q }) => q), null, 1)); console.log('programas:', L.length); await nav.close(); S.cerrar();
