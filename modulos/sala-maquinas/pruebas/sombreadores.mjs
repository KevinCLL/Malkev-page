// Saca los sombreadores de la sala, uno por fichero, para medirlos con el compilador de Direct3D (guiones de superficies/pruebas/direct3d).
// Uso: node pruebas/sombreadores.mjs <salida> [calidad]; después: D3D=<carpeta de montar.sh> node medir.mjs <salida>
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { servir } from './servidor.mjs';
import fs from 'node:fs';
const [OUT, CAL = 'alta'] = process.argv.slice(2); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const S = await servir('.'), nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await nav.newContext({ viewport: { width: 320, height: 180 } })).newPage(); page.on('pageerror', e => console.log(e.stack));
await page.addInitScript(() => {
  const G = WebGL2RenderingContext.prototype, src = new WeakMap(), sh = new WeakMap(), P = []; window.__P = P;
  const { shaderSource, attachShader, linkProgram } = G;
  G.shaderSource = function (s, t) { src.set(s, t); return shaderSource.call(this, s, t); };
  G.attachShader = function (p, s) { const l = sh.get(p) || []; l.push(s); sh.set(p, l); return attachShader.call(this, p, s); };
  G.linkProgram = function (p) { const [v, f] = sh.get(p).map(s => src.get(s)); P.push({ p, v, f }); return linkProgram.call(this, p); };
});
await page.goto(S.url + '/pruebas/sala.html#' + CAL); await page.waitForFunction(() => globalThis.demo, null, { timeout: 120000 });
const L = await page.evaluate(() => {
  const huella = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const quien = new Map(), r = demo.renderer; demo.sala.group.traverse(o => { for (const m of [].concat(o.material || [])) { const p = r.properties.get(m).currentProgram?.program; if (!p) continue; const c = []; for (let q = o; q && q !== demo.sala.group && c.length < 4; q = q.parent) if (q.name) c.push(q.name); const l = quien.get(p) || new Set(); l.add((c.join('<') || 'suelto') + ':' + m.type.replace('Material', '')); quien.set(p, l); } });
  return __P.map(q => ({ v: q.v, f: q.f, hv: huella(q.v), hf: huella(q.f), q: [...(quien.get(q.p) || [])].slice(0, 4), u: [...new Set([...q.f.matchAll(/uniform\s+(?:\w+\s+)?\w+\s+(smq\w+)/g)].map(m => m[1]))].slice(0, 6) }));
});
const lista = []; for (const q of L) { if (!q.q.length) continue; fs.writeFileSync(`${OUT}/${q.hv}.vert`, q.v); fs.writeFileSync(`${OUT}/${q.hf}.frag`, q.f); lista.push({ hv: q.hv, hf: q.hf, q: q.q, u: q.u }); }
fs.writeFileSync(`${OUT}/lista.json`, JSON.stringify(lista, null, 1)); console.log('programas de la sala:', lista.length); await nav.close(); S.cerrar();
