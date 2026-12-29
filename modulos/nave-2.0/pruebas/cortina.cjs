// cortina.cjs · Graba lo que se ve al entrar y al salir de la historia, a la velocidad de verdad, para buscar destellos y negros de más.
//   node pruebas/cortina.cjs URL CARPETA [nivel] [ancho] [alto]      luego: python3 pruebas/cortina.py CARPETA
const { chromium } = require('playwright'), fs = require('fs'), [url, dir, nivel = 'bajo', ancho = 640, alto = 360] = process.argv.slice(2);
(async () => {
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }), ctx = await b.newContext({ viewport: { width: +ancho, height: +alto }, locale: 'es-ES' }), p = await ctx.newPage(), c = await ctx.newCDPSession(p);
  p.on('pageerror', e => console.log('ERROR', e.message)); p.on('console', m => { if (['warning', 'error'].includes(m.type()) && !/GPU stall|KHR_parallel/.test(m.text())) console.log(m.type(), m.text().slice(0, 200)); });
  await p.addInitScript(n => { try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: n, dinamica: false })); localStorage.setItem('malkevnia.historia.v1', JSON.stringify({ v: 1, empezada: true, prologo: 2, caps: {}, pliegues: [], recuerdos: [], cuarto: {}, vistos: {}, actual: null, titulo: null, final: false, t: 1 })); } catch {} }, nivel);
  await p.goto(url + '?intro=0', { waitUntil: 'load' }); await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 240000 }); await p.evaluate(() => window.Malkevnia.preparada); await p.click('#go'); await p.waitForTimeout(3500);
  await p.evaluate(() => { const M = window.Malkevnia; M.teleport(21.6, 11.4, 0.05); M.player.pitch = -0.1; }); await p.waitForTimeout(1500);
  let n = 0, lista = [], t0 = 0; c.on('Page.screencastFrame', f => { const t = f.metadata.timestamp; if (!t0) t0 = t; const nom = `${String(n++).padStart(4, '0')}.jpg`; fs.writeFileSync(`${dir}/${nom}`, Buffer.from(f.data, 'base64')); lista.push([nom, +(t - t0).toFixed(3)]); c.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  const marcas = []; const marca = q => marcas.push([q, +((Date.now() / 1000) - t0).toFixed(3)]);
  await c.send('Page.startScreencast', { format: 'jpeg', quality: 60, everyNthFrame: 1 }); await p.waitForTimeout(600); marca('E');
  for (let i = 0; i < 2; i++) {
    await p.keyboard.down('KeyE'); await p.waitForTimeout(60); await p.keyboard.up('KeyE'); await p.waitForFunction(() => !!window.Malkevnia.modos.instancia?.historia, null, { timeout: 120000 }); marca('lista'); await p.waitForTimeout(5000); marca('sale'); await p.evaluate(() => Malkevnia.modos.instancia.historia.sal()); await p.waitForFunction(() => Malkevnia.modos.actual === 'nave' && !document.querySelector('.mk-modo'), null, { timeout: 60000 }); marca('fuera'); await p.waitForTimeout(3500);
    if (!i) { await p.evaluate(() => { const M = window.Malkevnia; M.teleport(21.6, 11.4, 0.05); M.player.pitch = -0.1; }); await p.waitForTimeout(700); marca('E'); }
  }
  await c.send('Page.stopScreencast'); fs.writeFileSync(`${dir}/lista.json`, JSON.stringify({ lista, marcas })); console.log(n, 'fotogramas', JSON.stringify(marcas)); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
