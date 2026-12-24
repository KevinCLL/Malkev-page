// Coste relativo de cada pieza: tiempo de dibujo con y sin ella (SwiftShader: vale como proporción, no como milisegundos).
// Uso: node pruebas/coste.mjs <calidad> <vista: entrada|cerca|refrigerante> [--w 640 --h 360]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { servir } from './servidor.mjs';
const [cal = 'alta', vista = 'entrada'] = process.argv.slice(2);
const V = { entrada: [9.3, 12, Math.PI / 2, 0], cerca: [7.9, 12.6, Math.PI / 2 - .35, .12], refrigerante: [8.05, 9.45, Math.PI - .68, -.2], popa: [6.5, 21.4, .3, -.02] }[vista];
const S = await servir('.'), nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await nav.newContext({ viewport: { width: 640, height: 360 } })).newPage();
await page.goto(S.url + '/pruebas/sala.html'); await page.waitForFunction(() => globalThis.demo, null, { timeout: 60000 });
const r = await page.evaluate(async ({ cal, V }) => {
  const { sala, renderer, camera, player, scene, composer } = demo; renderer.setAnimationLoop(null); demo.ponerCalidad(cal); demo.renderer.setPixelRatio(1); composer.setPixelRatio(1);
  document.getElementById('portada').hidden = true;
  [player.x, player.z, player.yaw, player.pitch] = V; for (let i = 0; i < 90; i++) sala.update(1 / 30, player);
  camera.position.set(V[0], 1.65, V[1]); camera.rotation.set(V[3], V[2], 0); camera.updateMatrixWorld();
  const gl = renderer.getContext(), px = new Uint8Array(4);
  const med = () => { const l = []; for (let k = 0; k < 5; k++) { const t = performance.now(); renderer.setRenderTarget(composer.readBuffer); renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); l.push(performance.now() - t); } return l.sort((a, b) => a - b)[1]; };
  med(); const raiz = sala.group.children.find(q => q.name === 'sala-maquinas-contenido'), total = med();
  raiz.visible = false; const nave = med(); raiz.visible = true;
  const grupos = {}; for (const h of raiz.children) (grupos[h.name || h.type] ||= []).push(h);
  const out = []; for (const [k, l] of Object.entries(grupos)) { const antes = l.map(h => h.visible); l.forEach(h => { h.visible = false; }); const d = med(); l.forEach((h, i) => { h.visible = antes[i]; }); out.push([k, +(total - d).toFixed(1)]); }
  const react = raiz.children.find(h => h.name === 'reactor'), partes = []; react?.traverse(o => { if ((o.isMesh || o.isPoints) && o.visible) partes.push(o); });
  const pr = partes.map(o => { o.visible = false; const d = med(); o.visible = true; return [o.name || o.material.type + ':' + (o.geometry.index?.count || o.geometry.attributes.position.count), +(total - d).toFixed(1)]; });
  return { total: +total.toFixed(1), nave: +nave.toFixed(1), out: out.sort((a, b) => b[1] - a[1]).slice(0, 14), pr: pr.sort((a, b) => b[1] - a[1]).slice(0, 9) };
}, { cal, V });
console.log(cal, vista, 'total', r.total, 'ms; sin la sala', r.nave, 'ms\n  piezas', r.out.map(x => x.join(' ')).join(' · '), '\n  reactor', r.pr.map(x => x.join(' ')).join(' · '));
await nav.close(); S.cerrar();
