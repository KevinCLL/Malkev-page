// EXPERIMENTO: por qué un clic en el plano de la nave tarda 45 s en Windows sin tarjeta gráfica.
import { navegador } from './comun.mjs';

const [web, angle, ...rutas] = process.argv.slice(2);
const b = await navegador(angle);
const s = (t) => ((performance.now() - t) / 1000).toFixed(2);
for (const ruta of rutas) {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  await p.goto(`${web}/${ruta}`, { waitUntil: 'load' });
  const nave = await (await p.locator('iframe.modulo').elementHandle()).contentFrame();
  let t = performance.now();
  await nave.getByRole('button', { name: /^EMBARCAR/ }).click({ timeout: 170_000 });
  await nave.waitForFunction(() => window.Malkevnia?.modos && document.querySelector('#start')?.hidden, null, { timeout: 170_000 });
  console.log(`\n/${ruta}: embarca en ${s(t)} s`);
  await nave.evaluate(() => {
    window.__ev = []; window.__f = 0; window.__gap = 0;
    let u = performance.now();
    const f = () => { const a = performance.now(); window.__gap = Math.max(window.__gap, a - u); u = a; window.__f++; requestAnimationFrame(f); };
    f();
    for (const q of ['pointermove', 'mousedown', 'mouseup', 'click']) addEventListener(q, (e) => window.__ev.push(`${q} ${Math.round(performance.now() - e.timeStamp)} ms tarde`), true);
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__ev.push(`tarea larga ${Math.round(e.duration)} ms`); }).observe({ type: 'longtask' });
  });
  const caja = await nave.locator('[role=dialog] [data-room=biblioteca]').boundingBox({ timeout: 2000 }).catch(() => null);
  const x = caja ? caja.x + caja.width / 2 : 480, y = caja ? caja.y + caja.height / 2 : 300;
  const cuenta = async (n, fn) => {
    await nave.evaluate(() => { window.__ev.length = 0; window.__f = 0; window.__gap = 0; });
    t = performance.now(); await fn(); const tardo = s(t);
    const r = await nave.evaluate(() => [window.__f, Math.round(window.__gap), window.__ev.slice(0, 8).join(', ')]);
    console.log(`  ${n.padEnd(22)} ${tardo.padStart(6)} s · ${r[0]} fotogramas, el peor ${r[1]} ms · ${r[2]}`);
  };
  await cuenta('nada, 3 s', () => p.waitForTimeout(3000));
  for (let i = 0; i < 3; i++) await cuenta(`mover ${i}`, () => p.mouse.move(x + i, y));
  await cuenta('bajar', () => p.mouse.down());
  await cuenta('soltar', () => p.mouse.up());
  await cuenta('nada, 3 s', () => p.waitForTimeout(3000));
  await cuenta('mover después', () => p.mouse.move(x + 40, y + 20));
  console.log('  cursor:', await nave.evaluate(() => [document.pointerLockElement?.tagName, getComputedStyle(document.body).cursor, window.Malkevnia?.sala?.id ?? ''].join(' ')));
  await p.close();
}
await b.close();
