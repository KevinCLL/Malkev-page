// EXPERIMENTO: por qué un clic en el plano de la nave tarda 45 s en Windows sin tarjeta gráfica.
import { chromium } from '@playwright/test';

const [web, angle, ...rutas] = process.argv.slice(2);
const s = (t) => ((performance.now() - t) / 1000).toFixed(2);
for (const extra of ['tal cual', 'sin desenfoque', 'nave a 2 fps', 'tal cual', 'sin desenfoque']) {
  const b = await chromium.launch({ channel: process.platform === 'win32' ? 'chrome' : undefined, args: [`--use-angle=${angle}`, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const ruta of rutas) {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } });
    await p.goto(`${web}/${ruta}`, { waitUntil: 'load' });
    const nave = await (await p.locator('iframe.modulo').elementHandle()).contentFrame();
    let t = performance.now();
    await nave.getByRole('button', { name: /^EMBARCAR/ }).click({ timeout: 170_000 });
    await nave.waitForFunction(() => window.Malkevnia?.modos && document.querySelector('#start')?.hidden, null, { timeout: 170_000 });
    console.log(`\n/${ruta} ${extra}: embarca en ${s(t)} s`);
    await nave.evaluate(() => {
      window.__ev = []; window.__t0 = performance.now(); window.__f = 0; let u = window.__t0;
      const apunta = (x) => window.__ev.push(`${((performance.now() - window.__t0) / 1000).toFixed(1)} ${x}`);
      const f = () => { const a = performance.now(); if (a - u > 700) apunta(`fotograma de ${Math.round(a - u)} ms`); u = a; window.__f++; requestAnimationFrame(f); };
      f();
      for (const q of ['pointermove', 'mousedown', 'mouseup', 'click']) addEventListener(q, (e) => apunta(`${q}, ${Math.round(performance.now() - e.timeStamp)} ms tarde, en ${e.target?.closest?.('[data-room]')?.dataset.room ?? e.target?.tagName}`), true);
      document.addEventListener('pointerlockchange', () => apunta(`ratón ${document.pointerLockElement ? 'capturado' : 'suelto'}`));
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration > 700) apunta(`tarea de ${Math.round(e.duration)} ms`); }).observe({ type: 'longtask' });
    });
    if (extra === 'sin desenfoque') await nave.addStyleTag({ content: '*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}' });
    if (extra === 'nave a 2 fps') await nave.evaluate(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => setTimeout(() => raf(cb), 500); });
    t = performance.now();
    const que = nave.getByRole('dialog').getByRole('button', { name: /^Biblioteca/ });
    await que.waitFor({ timeout: 60_000 }); console.log(`  a la vista en ${s(t)} s`);
    t = performance.now();
    await que.click({ timeout: 170_000, noWaitAfter: false }).catch((e) => console.log('  ', e.message.split('\n')[0]));
    console.log(`  clic: ${s(t)} s`);
    t = performance.now(); await nave.evaluate(() => 1); console.log(`  y preguntarle algo después: ${s(t)} s`);
    console.log('  ', (await nave.evaluate(() => [window.__f + ' fotogramas', ...window.__ev])).join('\n   '));
    await p.close();
  }
  await b.close();
}
