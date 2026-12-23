// Prueba de humo rápida de la build unificada (la QA completa está en qa/).
const { chromium, devices } = require('playwright');
const url = process.argv[2] || 'http://localhost:8810/index.html';
const out = process.argv[3] || '/home/user/Malkev-page/malkevnia-unificada/humo';
const RAPIDO = process.argv.includes('--rapido');
const foto = async (page, nombre) => { try { await page.screenshot({ path: out + '/' + nombre, timeout: RAPIDO ? 45000 : 120000 }); } catch (e) { console.log('captura omitida', nombre, e.message.split('\n')[0]); } };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 960, height: 600 } });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) logs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', e => logs.push('pageerror: ' + e.message));
  page.on('requestfailed', r => logs.push('reqfail: ' + r.url() + ' ' + r.failure()?.errorText));
  page.on('response', r => { if (r.status() >= 400) logs.push('http ' + r.status() + ' ' + r.url()); });
  await page.addInitScript(() => {
    try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: true })); } catch {}
    window.__ev = [];
    for (const n of ['ready', 'start', 'room', 'modules', 'loaded', 'mode', 'modeready', 'quality', 'audio', 'planet', 'jump', 'use', 'pause', 'teleport', 'scan', 'land', 'landmark'])
      addEventListener('malkevnia:' + n, e => window.__ev.push([n, (() => { try { return JSON.stringify(e.detail && typeof e.detail === 'object' && !e.detail.scene ? (n === 'modeready' ? { mode: e.detail.mode, id: e.detail.id } : e.detail) : null); } catch { return 'no-json'; } })()]));
    let n3 = 0; const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, ...a) { if (/webgl/.test(t)) window.__gl = (window.__gl || 0) + 1; return orig.call(this, t, ...a); };
  });
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__ev.some(e => e[0] === 'loaded'), null, { timeout: 180000 }).catch(() => logs.push('SIN loaded en 180 s'));
  const t1 = Date.now();
  console.log('LOGS hasta la carga:\n' + [...new Set(logs)].slice(0, 40).join('\n'));
  await foto(page, '0-inicio.png');
  const info = await page.evaluate(() => ({ unificada: window.Malkevnia?.unificada, failed: window.Malkevnia?.failed, status: document.getElementById('loadStatus')?.textContent, lista: [...document.querySelectorAll('#mk-carga-lista li')].map(l => l.className + ':' + l.textContent), gl: window.__gl, ev: window.__ev.map(e => e[0]).join(','), films: (window.MALKEVNIA_DATA?.films || []).length, go: document.getElementById('go')?.textContent }));
  console.log('carga', ((t1 - t0) / 1000).toFixed(1) + ' s', JSON.stringify(info, null, 1));
  await page.click('#go').catch(e => logs.push('go: ' + e.message));
  await page.waitForTimeout(2500);
  console.log('tras embarcar', JSON.stringify(await page.evaluate(() => ({ ev: window.__ev.map(e => e[0]).join(','), sala: document.getElementById('roomName')?.textContent, sonido: document.getElementById('sound')?.textContent, modal: window.Malkevnia.modal }))));
  if (!RAPIDO) await foto(page, '1-puente.png');
  const salas = await page.evaluate(() => window.Malkevnia.layout?.rooms?.map(r => [r.id, r.spawn]) || []);
  const salasVistas = [];
  for (const [id, sp] of salas) {
    if (!sp) continue;
    await page.evaluate(([x, z, y]) => window.Malkevnia.teleport(x, z, y), [sp.x, sp.z, sp.yaw]);
    await page.waitForTimeout(RAPIDO ? 400 : 1400);
    salasVistas.push(await page.evaluate(() => document.getElementById('roomName')?.textContent));
    if (!RAPIDO) await page.screenshot({ path: `${out}/sala-${id}.png`, timeout: 120000 });
  }
  console.log('salas', salasVistas.join(' · '));
  // universo
  await page.evaluate(() => window.Malkevnia.openUniverse('izaro'));
  await page.waitForFunction(() => window.__ev.some(e => e[0] === 'planet'), null, { timeout: 30000 }).catch(() => logs.push('SIN planet en 30 s'));
  await page.waitForTimeout(1500);
  await foto(page, '2-universo.png');
  const uni = await page.evaluate(() => ({ btn: document.querySelector('.mk-descender')?.textContent, hidden: document.querySelector('.mk-descender')?.hidden, ev: window.__ev.filter(e => ['planet', 'jump', 'mode'].includes(e[0])).map(e => e.join(' ')) }));
  console.log('universo', JSON.stringify(uni));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(2500);
  const fin = await page.evaluate(() => ({ uniWrap: !!document.getElementById('uniWrap'), gl: window.__gl, ev: window.__ev.slice(-6).map(e => e.join(' ')) }));
  console.log('vuelta', JSON.stringify(fin));
  // descenso a un museo desde el universo («Descender a …») y vuelta
  await page.evaluate(() => window.Malkevnia.openUniverse('verdalia'));
  await page.waitForFunction(() => { const b = document.querySelector('.mk-descender'); return b && !b.hidden; }, null, { timeout: 40000 }).catch(() => logs.push('SIN botón Descender en 40 s'));
  await page.evaluate(() => document.querySelector('.mk-descender')?.click());
  await page.waitForFunction(() => window.__ev.some(e => e[0] === 'land'), null, { timeout: 40000 }).catch(() => logs.push('SIN land tras Descender'));
  await page.waitForTimeout(1500);
  await foto(page, '4-museo.png');
  console.log('museo', JSON.stringify(await page.evaluate(() => ({ modo: window.Malkevnia.modos.actual, id: window.Malkevnia.modos.id, instancia: !!window.Malkevnia.modos.instancia, ev: window.__ev.filter(e => ['mode', 'modeready', 'land'].includes(e[0])).slice(-4).map(e => e.join(' ')) }))));
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.Malkevnia.modos.actual === 'nave', null, { timeout: 20000 }).catch(() => logs.push('SIN vuelta del museo'));
  await page.waitForTimeout(800);
  // modo a pantalla completa genérico (M.modos.entrar), como lo usarán paseo, superficies…
  await page.evaluate(() => { window.__fin = window.Malkevnia.modos.entrar('prueba', { ambiente: 'paseo', crear: ({ canvas, THREE }) => {
    const r = new THREE.WebGLRenderer({ canvas }); const sc = new THREE.Scene(); sc.background = new THREE.Color(0x221144); const c = new THREE.PerspectiveCamera();
    r.setAnimationLoop(() => r.render(sc, c));
    return { scene: sc, camera: c, renderer: r, stop: () => r.setAnimationLoop(null), dispose: () => { r.dispose(); r.forceContextLoss(); } };
  } }).then(() => 'vuelto'); });
  await page.waitForFunction(() => window.__ev.some(e => e[0] === 'modeready' && e[1]?.includes('prueba')), null, { timeout: 20000 }).catch(() => logs.push('SIN modeready de prueba'));
  const dentro = await page.evaluate(() => ({ modo: window.Malkevnia.modos.actual, modal: window.Malkevnia.modal, capa: !!document.querySelector('.mk-modo canvas'), salir: !!document.querySelector('.mk-salir') }));
  await page.keyboard.press('Escape');
  const fuera = await page.evaluate(async () => ({ fin: await Promise.race([window.__fin, new Promise(r => setTimeout(() => r('sin vuelta'), 8000))]), modo: window.Malkevnia.modos.actual, capa: !!document.querySelector('.mk-modo'), modal: window.Malkevnia.modal }));
  console.log('modos.entrar', JSON.stringify({ dentro, fuera }));
  await foto(page, '3-vuelta.png');
  console.log('LOGS (' + logs.length + '):\n' + [...new Set(logs)].slice(0, 60).join('\n'));
  await browser.close();
})();
