// La misma vista con y sin niveles de detalle: triángulos y píxeles que cambian. node pruebas/compara.mjs [alta] [w h]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { servir } from './servidor.mjs';
const [cal = 'alta', w = 1600, h = 900, solo = ''] = process.argv.slice(2);
const V = { entrada: [9.3, 12, Math.PI / 2, 0], refrigerante: [8.05, 9.45, Math.PI - .68, -.2], babor: [8.6, 9.2, .45, -.06], popa: [6.5, 21.4, .3, -.02], estribor: [8.6, 15, Math.PI - .4, -.05] };
const S = await servir('.'), nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await nav.newContext({ viewport: { width: +w, height: +h } })).newPage(); page.on('pageerror', e => console.log(e.stack));
await page.goto(S.url + '/pruebas/sala.html#' + cal); await page.waitForFunction(() => globalThis.demo, null, { timeout: 60000 });
await page.evaluate(cal => { demo.renderer.setAnimationLoop(null); demo.ponerCalidad(cal); demo.renderer.setPixelRatio(1); demo.composer.setPixelRatio(1); document.getElementById('portada').hidden = true; for (let i = 0; i < 90; i++) demo.sala.update(1 / 30, demo.player); }, cal);
for (const [n, v] of Object.entries(V).filter(e => !solo || solo.split(',').includes(e[0]))) {
  const r = await page.evaluate(async v => {
    const { sala, renderer, camera, player, composer } = demo, gl = renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = [new Uint8Array(W * H * 4), new Uint8Array(W * H * 4)], tri = [];
    [player.x, player.z, player.yaw, player.pitch] = v; for (let i = 0; i < 12; i++) sala.update(1 / 30, player);
    camera.position.set(v[0], 1.65, v[1]); camera.rotation.set(v[3], v[2], 0); camera.updateMatrixWorld();
    for (const [k, on] of [[0, false], [1, true]]) { sala.detalle.activo = on; renderer.info.autoReset = false; renderer.info.reset(); composer.render(); tri[k] = renderer.info.render.triangles; gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px[k]); renderer.info.autoReset = true; }
    let n = 0, mucho = 0, max = 0; const c = document.createElement('canvas'); c.width = W; c.height = H * 3; const g = c.getContext('2d'), im = g.createImageData(W, H), i0 = g.createImageData(W, H), di = g.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = ((H - 1 - y) * W + x) * 4, b = (y * W + x) * 4; let d = 0; for (let q = 0; q < 3; q++) { const e = Math.abs(px[0][a + q] - px[1][a + q]); d = Math.max(d, e); im.data[b + q] = px[1][a + q]; i0.data[b + q] = px[0][a + q]; di.data[b + q] = Math.min(255, e * 3); } im.data[b + 3] = i0.data[b + 3] = di.data[b + 3] = 255; if (d > 12) n++; if (d > 48) mucho++; if (d > max) max = d; }
    g.putImageData(im, 0, 0); g.putImageData(i0, 0, H); g.putImageData(di, 0, H * 2);
    return { tri, n: +(100 * n / W / H).toFixed(2), mucho: +(100 * mucho / W / H).toFixed(2), max, png: c.toDataURL('image/png') };
  }, v);
  (await import('node:fs')).writeFileSync(`pruebas/capturas/lod-${cal}-${n}.png`, Buffer.from(r.png.split(',')[1], 'base64'));
  console.log(cal, n, 'triángulos', r.tri.join(' → '), '· píxeles que cambian', r.n + ' %', '· mucho', r.mucho + ' %', 'máx', r.max);
}
await nav.close(); S.cerrar();
