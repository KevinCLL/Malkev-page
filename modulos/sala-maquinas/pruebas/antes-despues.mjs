// Las mismas vistas en dos versiones del módulo, con el mismo azar: saca las parejas y cuánto cambia cada una.
// Uso: node pruebas/antes-despues.mjs <carpeta-antes> <carpeta-después> <salida> [calidad] [ancho] [alto]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { servir } from './servidor.mjs';
import fs from 'node:fs';
const [A, B, OUT, CAL = 'alta', W = 960, H = 540] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const V = { entrada: [9.3, 12, Math.PI / 2, 0], refrigerante: [8.05, 9.45, Math.PI - .68, -.2], babor: [8.6, 9.2, .45, -.06], popa: [6.5, 21.4, .3, -.02], estribor: [8.6, 15, Math.PI - .4, -.05], pozo: [7.7, 11, 1.0, -.75], anillos: [8.1, 13.4, 1.05, .05], consola: [9.2, 14.6, -1.2, -.35], toberas: [6, 19.4, Math.PI, -.05], bomba: [3.4, 5.2, .6, -.15] };
const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function abrir(dir) {
  const S = await servir(dir), page = await (await nav.newContext({ viewport: { width: +W, height: +H } })).newPage(); page.on('pageerror', e => console.log(dir, e.stack)); page.on('console', m => m.type() === 'error' && console.log(dir, m.text().slice(0, 600)));
  await page.addInitScript(() => { let s = 12345; Math.random = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; window.__sem = v => { s = v; }; });
  await page.goto(S.url + '/pruebas/sala.html#' + CAL); await page.waitForFunction(() => globalThis.demo, null, { timeout: 120000 });
  await page.evaluate(cal => { demo.renderer.setAnimationLoop(null); demo.ponerCalidad(cal); demo.renderer.setPixelRatio(1); demo.composer.setPixelRatio(1); document.getElementById('portada').hidden = true; __sem(99); demo.sala.state.t = 0; }, CAL);
  return { page, S };
}
const pa = await abrir(A), pb = await abrir(B);
const foto = ({ page }, v, pre) => page.evaluate(({ v, pre }) => { const { sala, renderer, camera, player, composer } = demo; __sem(7); if (pre) (0, eval)(pre); [player.x, player.z, player.yaw, player.pitch] = v; for (let k = 0; k < 15; k++) sala.update(1 / 30, player); camera.position.set(player.x, 1.65, player.z); camera.rotation.set(player.pitch, player.yaw, 0); camera.updateMatrixWorld(); composer.render(); return renderer.domElement.toDataURL('image/png').split(',')[1]; }, { v, pre });
const estados = [['calma', ''], ['averias', "demo.sala.forzarAveria('fuga','junta-1');demo.sala.forzarAveria('contencion');demo.sala.sim.accion('valvula',{id:'alivio',valor:1});for(let k=0;k<90;k++)demo.sala.update(1/30,demo.player)"]];
for (const [est, pre] of estados) { let primera = true; for (const [n, v] of Object.entries(V)) { const [a, b] = await Promise.all([foto(pa, v, primera ? pre : ''), foto(pb, v, primera ? pre : '')]); primera = false; fs.writeFileSync(`${OUT}/${est}-${n}-a.png`, Buffer.from(a, 'base64')); fs.writeFileSync(`${OUT}/${est}-${n}-b.png`, Buffer.from(b, 'base64')); } }
await nav.close(); pa.S.cerrar(); pb.S.cerrar(); process.exit(0);
