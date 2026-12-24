// Censo de la sala: triángulos, mallas y memoria por pieza en cada calidad, y qué queda en la GPU tras dispose().
// Uso: node pruebas/censo.mjs [alta,media,baja]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { servir } from './servidor.mjs';
const cals = (process.argv[2] || 'alta,media,baja').split(',');
const S = await servir('.'), nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await nav.newContext({ viewport: { width: 480, height: 270 } })).newPage();
const logs = []; page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels|KHR_parallel|GPU stall/.test(m.text())) logs.push(m.text()); }); page.on('pageerror', e => logs.push('EXC ' + e.stack));
await page.goto(S.url + '/pruebas/sala.html'); await page.waitForFunction(() => globalThis.demo, null, { timeout: 60000 });
for (const c of cals) {
  const r = await page.evaluate(async c => {
    const THREE = await import('three'), { init } = await import('/sala-maquinas.js');
    const { renderer, camera, player } = demo; renderer.setAnimationLoop(null); demo.sala.group.visible = false;
    const esc = new THREE.Scene(); esc.background = new THREE.Color(0x05030c); esc.add(new THREE.HemisphereLight(0x9d8cff, 0x120c22, .55));
    const mem0 = { ...renderer.info.memory, prog: renderer.info.programs.length }, t0 = performance.now();
    const sala = init(esc, { x0: 1.5, x1: 10.5, z0: 1.5, z1: 22.5 }, { renderer, camera, calidad: c, audio: false, ui: false }), ms = performance.now() - t0;
    for (let i = 0; i < 40; i++) sala.update(1 / 30, player);
    const tri = o => { const g = o.geometry; if (!g) return 0; const n = g.index ? g.index.count : g.attributes.position?.count || 0; const inst = o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? (Number.isFinite(g.instanceCount) ? g.instanceCount : 1) : 1; return o.isMesh ? n / 3 * inst : 0; };
    const raiz = sala.group.children.find(q => q.name === 'sala-maquinas-contenido'), porPieza = {}; let mallas = 0, bytes = 0; const geos = new Set();
    raiz.traverse(o => { if (o.isMesh || o.isPoints) mallas++; if (o.geometry && !geos.has(o.geometry)) { geos.add(o.geometry); for (const a of Object.values(o.geometry.attributes)) bytes += a.array?.byteLength || 0; bytes += o.geometry.index?.array.byteLength || 0; } });
    for (const h of raiz.children) { let t = 0, m = 0; h.traverse(o => { t += tri(o); if (o.isMesh || o.isPoints) m++; }); const k = h.name || h.type; (porPieza[k] ||= [0, 0]); porPieza[k][0] += Math.round(t); porPieza[k][1] += m; }
    camera.position.set(9.3, 1.65, 12); camera.rotation.set(0, Math.PI / 2, 0); camera.updateMatrixWorld(); renderer.setRenderTarget(null);
    renderer.info.autoReset = false; renderer.info.reset(); renderer.render(esc, camera); const dib = { llamadas: renderer.info.render.calls, tri: renderer.info.render.triangles };
    const mem1 = { ...renderer.info.memory, prog: renderer.info.programs.length };
    let nan = 0; raiz.traverse(o => { const p = o.geometry?.attributes?.position; if (p && p.array) for (let i = 0; i < p.array.length; i += 7) if (!Number.isFinite(p.array[i])) { nan++; break; } });
    sala.dispose(); renderer.render(esc, camera); const mem2 = { ...renderer.info.memory, prog: renderer.info.programs.length }, hijos = esc.children.length;
    return { c, ms: Math.round(ms), mallas, MB: +(bytes / 1e6).toFixed(1), dib, nan, mem0, mem1, mem2, hijos, porPieza: Object.fromEntries(Object.entries(porPieza).sort((a, b) => b[1][0] - a[1][0])) };
  }, c);
  const total = Object.values(r.porPieza).reduce((a, b) => a + b[0], 0);
  console.log(`\n== ${r.c}: ${r.ms} ms, ${r.mallas} mallas, ${total} triángulos, ${r.MB} MB de geometría, NaN ${r.nan}, dibujado ${JSON.stringify(r.dib)}`);
  console.log('   memoria antes', JSON.stringify(r.mem0), 'con', JSON.stringify(r.mem1), 'tras dispose', JSON.stringify(r.mem2), 'hijos en la escena', r.hijos);
  console.log('  ', Object.entries(r.porPieza).slice(0, 22).map(([k, v]) => `${k} ${v[0]}/${v[1]}`).join(' · '));
}
console.log(logs.length ? logs.join('\n') : '(sin errores)'); await nav.close(); S.cerrar();
