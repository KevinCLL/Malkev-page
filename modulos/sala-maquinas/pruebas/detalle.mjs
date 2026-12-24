import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { servir } from './servidor.mjs';
const S = await servir('.'), nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await nav.newContext({ viewport: { width: 480, height: 270 } })).newPage(); page.on('pageerror', e => console.log(e.stack)); page.on('console', m => { if (m.type() === 'error') console.log(m.text()); });
await page.goto(S.url + '/pruebas/sala.html'); await page.waitForFunction(() => globalThis.demo, null, { timeout: 60000 });
console.log(JSON.stringify(await page.evaluate(async () => {
  const { reducir } = await import('/detalle.js'); demo.renderer.setAnimationLoop(null);
  const raiz = demo.sala.group.children.find(q => q.name === 'sala-maquinas-contenido'), geos = new Set(); let v0 = 0, v1 = 0; const suma = [0, 0, 0, 0]; const l = [];
  raiz.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.geometry.index && o.geometry.index.count >= 1500 && o.material.isMeshStandardMaterial && !o.material.transparent) l.push(o); });
  const t0 = performance.now(); for (const o of l) { if (!geos.has(o.geometry)) { v0 += o.geometry.attributes.position.count; reducir(o.geometry); v1 += o.geometry.attributes.position.count; geos.add(o.geometry); } const t = o.geometry.userData.tramos; for (let k = 0; k < 4; k++) { const e = [...t].reverse().find(q => q.celda <= [0, .009, .02, .045][k]); suma[k] += e.cuantos / 3; } }
  return { ms: performance.now() - t0, mallas: l.length, geos: geos.size, v0, v1, triPorNivel: suma.map(Math.round) };
})));
await nav.close(); S.cerrar();
