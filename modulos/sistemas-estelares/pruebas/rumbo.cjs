// node rumbo.cjs [carpeta del módulo]: cambiar de idea a medio viaje. El sistema nuevo se monta por partes con el anterior a la vista, así que se puede pedir otro antes de que esté,
// caer por un agujero y cambiar de rumbo, cerrar a medias o pedir uno que no se deja montar. Mira a cuál se llega, que la imagen vuelva, que los mandos respondan y que no quede nada sin soltar.
const { chromium } = require('playwright');
(async () => {
  const mod = process.argv[2] || 'sistemas-estelares', browser = await chromium.launch(require('./navegador.cjs')), page = await browser.newPage({ viewport: { width: 260, height: 170 } }), logs = [];
  page.on('pageerror', (e) => logs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|404/.test(m.text())) logs.push(m.text().slice(0, 200)); });
  // la semilla «rota» falla a medio montar, con estrellas y planetas ya hechos
  await page.route(/\/cielo\.js/, async (r) => { const q = await r.fetch(); r.fulfill({ response: q, body: (await q.text()).replace(/(export function\* pasosDelFondo\([^\n]*\n)/, "$1  if (specOrOpts.seed === 'rota') { yield; throw new Error('a propósito'); }\n") }); });
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?nave=1&mod=${mod}&c=media#itaca`); await page.waitForFunction(() => window.listo && visor.sistema && !visor.root.classList.contains('saltando'), null, { timeout: 90000 });
  const r = await page.evaluate(async () => {
    const pausa = (ms) => new Promise((q) => setTimeout(q, ms)), sal = [], v = visor, campo = v.root.querySelector('.seed input'), ir = v.root.querySelector('[data-act="go"]');
    const pide = (s) => { campo.value = s; ir.click(); }, quieto = async () => { const t = performance.now(); await pausa(60); while (v.root.classList.contains('saltando') || v.root.classList.contains('velando')) { if (performance.now() - t > 40000) return false; await pausa(20); } await pausa(120); return true; };
    // con la rueda, la cámara tiene que alejarse de lo que mira
    const responde = async () => { const b = v.sistema.getBody(v.sistema.portada().id), lejos = () => v.camera.position.distanceTo(b.position), d = lejos(); for (let k = 0; k < 3; k++) { v.renderer.domElement.dispatchEvent(new WheelEvent('wheel', { deltaY: 240, bubbles: true, cancelable: true })); await pausa(120); } await pausa(500); return lejos() > d * 1.02; };
    const estado = async () => ({ donde: v.sistema.spec.seed, mandos: await responde(), velo: +getComputedStyle(v.root.querySelector('.velo')).opacity, clases: v.root.className.replace(/[^ ]*visor[^ ]*/, '').trim(), aviso: v.root.querySelector('.toast.on')?.textContent || '' });
    const caso = async (nombre, f, ...a) => { const bien = await f(...a); sal.push({ nombre, bien, ...await estado() }); };
    await caso('pedir otro antes de que esté: ambar y enseguida eclipse', async () => { pide('ambar'); await pausa(25); pide('eclipse'); return quieto(); });
    await caso('pedir dos veces el mismo', async () => { pide('sueno'); await pausa(15); pide('sueno'); return quieto(); });
    await caso('uno que no se deja montar', async () => { pide('rota'); return quieto(); });
    v.cargar('itaca'); await quieto();
    await caso('caer por el agujero y cambiar de rumbo', async () => { v.cruzar(); await pausa(700); pide('winter'); return quieto(); });
    v.cargar('itaca'); await quieto();
    await caso('caer y salir por el otro lado', async () => { v.cruzar(); for (let k = 0; k < 600 && v.sistema.spec.seed === 'itaca'; k++) await pausa(50); return quieto(); });
    await caso('cargar() en mitad de un viaje', async () => { pide('ambar'); await pausa(12); v.cargar('brujula'); return quieto(); });
    await caso('llegar antes de que esté montado del todo', async () => { pide('winter'); await pausa(12); v.cargar('winter'); return quieto(); });
    pide('margarita'); await pausa(12); v.dispose(); await pausa(400); sal.push({ nombre: 'cerrar a medio montar', bien: !v.root.isConnected });
    return sal;
  });
  for (const x of r) console.log(x.bien ? 'bien' : 'MAL ', x.nombre, '·', Object.entries(x).filter(([k]) => !['nombre', 'bien'].includes(k)).map(([k, q]) => `${k}: ${q}`).join(' · '));
  console.log('errores', JSON.stringify(logs)); await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });
