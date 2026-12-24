// ¿En qué se van los triángulos? Reparte cada malla en piezas conexas y las cuenta por tamaño (radio en metros).
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { servir } from './servidor.mjs';
const S = await servir('.'), nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await nav.newContext({ viewport: { width: 480, height: 270 } })).newPage();
await page.goto(S.url + '/pruebas/sala.html'); await page.waitForFunction(() => globalThis.demo, null, { timeout: 60000 });
const r = await page.evaluate(() => {
  const raiz = demo.sala.group.children.find(q => q.name === 'sala-maquinas-contenido'), cortes = [.006, .012, .02, .035, .06, .12, .25, .5, 99], out = [], tot = cortes.map(() => 0); demo.renderer.setAnimationLoop(null);
  const nombre = o => { const l = []; for (let q = o; q && q !== raiz; q = q.parent) if (q.name) l.unshift(q.name); return l.join('/') || o.type; };
  const t0 = performance.now(); let sinIndice = 0;
  raiz.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh) return; const g = o.geometry, ix = g.index?.array, p = g.attributes.position; if (!ix) { sinIndice += p.count / 3; return; } if (ix.length < 900) return;
    const n = p.count, pa = new Int32Array(n).map((_, i) => i), raizDe = i => { while (pa[i] !== i) { pa[i] = pa[pa[i]]; i = pa[i]; } return i; };
    for (let i = 0; i < ix.length; i += 3) { const a = raizDe(ix[i]), b = raizDe(ix[i + 1]), c = raizDe(ix[i + 2]), m = Math.min(a, b, c); pa[a] = pa[b] = pa[c] = m; }
    const caja = new Map(); for (let i = 0; i < n; i++) { const r = raizDe(i); let c = caja.get(r); if (!c) caja.set(r, c = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9, 0]); const x = p.getX(i), y = p.getY(i), z = p.getZ(i); c[0] = Math.min(c[0], x); c[1] = Math.min(c[1], y); c[2] = Math.min(c[2], z); c[3] = Math.max(c[3], x); c[4] = Math.max(c[4], y); c[5] = Math.max(c[5], z); }
    for (let i = 0; i < ix.length; i += 3) caja.get(raizDe(ix[i]))[6]++;
    const h = cortes.map(() => 0); for (const c of caja.values()) { const r = Math.hypot(c[3] - c[0], c[4] - c[1], c[5] - c[2]) / 2, k = cortes.findIndex(q => r <= q); h[k] += c[6]; tot[k] += c[6]; }
    out.push([nombre(o) + ':' + (o.material.type || '').replace('Material', ''), ix.length / 3, caja.size, h]);
  });
  return { ms: performance.now() - t0, cortes, tot, sinIndice, out: out.sort((a, b) => b[1] - a[1]) };
});
console.log('ms', r.ms.toFixed(0), 'sin índice', r.sinIndice, '\nradio ≤', r.cortes.join(' | '), '\ntotal   ', r.tot.join(' | '));
for (const o of r.out.slice(0, 44)) console.log(o[0].padEnd(60).slice(0, 60), String(o[1]).padStart(7), 'piezas', String(o[2]).padStart(4), o[3].join(' '));
await nav.close(); S.cerrar();
