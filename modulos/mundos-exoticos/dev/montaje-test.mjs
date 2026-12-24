// node dev/montaje-test.mjs [--raiz carpeta] [--foto f.png] · Abre y cierra el atlas como lo hace la nave (dev/nave-simulada.js) y comprueba que no deja nada colgando.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), { chromium } = require('playwright'), val = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const AQUI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), RAIZ = path.resolve(val('--raiz') || AQUI), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(/^\/(lib|dev)\//.test(u) ? AQUI : RAIZ, u); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let mal = 0;
const abrirPagina = async (q = '') => {
  const p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.errores = []; await p.route(/googleapis|gstatic/, (r) => r.abort());
  p.on('pageerror', (e) => p.errores.push(e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ERR_FAILED|GPU stall|software WebGL/.test(m.text())) p.errores.push(m.text().slice(0, 300)); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/dev/montaje-test.html${q}`); await p.waitForFunction('window.listo', null, { timeout: 60000 });
  await p.evaluate(() => { window.cortina = []; const f = document.getElementById('fade'); if (f) new MutationObserver(() => window.cortina.push(+f.style.opacity)).observe(f, { attributes: true, attributeFilter: ['style'] }); }); return p;
};
const estado = (p) => p.evaluate(() => ({ abierto: M.exoticos?.abierto, modo: M.modos?.actual, visores: document.querySelectorAll('.mx-visor').length, cajas: document.querySelectorAll('.mk-modo').length, fase: M.exoticos?.visor?.fase, tipo: M.exoticos?.visor?.meta?.tipo, clave: M.exoticos?.visor?.clave, log: M.log.map((x) => x.join(' ')) }));
const espera = (p, js) => p.waitForFunction(js, null, { timeout: 60000 }), comprueba = (q, ok, x) => { if (!ok) mal++; console.log(`${ok ? '✓' : '✗'} ${q}${ok ? '' : ' → ' + JSON.stringify(x)}`); };
const cerrado = (e) => !e.abierto && !e.visores && !e.cajas && (!e.modo || e.modo === 'nave');

{ // 1 · abrir, ver llegar el primer mundo, viajar con otra orden y volver
  const p = await abrirPagina(); await p.evaluate(() => { M.cero(); window.vuelta = M.exoticos.abrir().then(() => { window.volvio = true; }); });
  await espera(p, () => M.log.some((x) => x[1] === 'modeready:atlas')); await p.evaluate(() => { window.abre = []; const f = document.getElementById('fade'), mira = () => { window.abre.push(+getComputedStyle(f).opacity); if (window.abre.at(-1) > 0) requestAnimationFrame(mira); }; mira(); }); let e = await estado(p); comprueba('se abre con el primer mundo puesto y aún sin llegar', e.abierto && e.modo === 'atlas' && e.visores === 1 && !!e.tipo && e.fase === 'saltar', e);
  let c = await p.evaluate(() => ({ cortina: window.cortina, ensayo: document.querySelectorAll('.mx-ensayo, .mx-visor > .mx-marca').length, aviso: document.querySelector('.mx-aviso').hidden, antes: M.log.filter((x) => /fundido:0/.test(x[1])).length })); const tapada = c.cortina.slice(0, c.cortina.length - (c.cortina.at(-1) === 0 ? 1 : 0));
  comprueba('ensaya los paneles con la cortina echada, y al abrirse no queda nada del ensayo', tapada.includes(0.996) && Math.min(...tapada) >= 0.996 && !c.ensayo && c.aviso, c);
  await espera(p, () => window.abre.at(-1) === 0); const abre = await p.evaluate(() => window.abre); comprueba('la cortina se abre poco a poco', abre.some((x) => x > 0.03 && x < 0.97), abre);
  await espera(p, () => M.exoticos.visor.fase === 'llegar'); await espera(p, () => M.exoticos.visor.fase === 'quieto'); if (val('--foto')) await p.screenshot({ path: val('--foto') });
  const lienzo = await p.evaluate(() => { const c = M.exoticos.visor.renderer.domElement, d = M.exoticos.visor.camera.position.length(); return { w: c.clientWidth, h: c.clientHeight, d }; }); comprueba('ocupa toda la pantalla y la cámara está a su distancia', lienzo.w === 320 && lienzo.h === 180 && lienzo.d > 1.5, lienzo); console.log('   ' + (await estado(p)).log.join(' · '));
  await p.evaluate(() => dispatchEvent(new CustomEvent('malkevnia:command', { detail: { name: 'atlas', args: ['k3x9q2', 'coralino'] } }))); await espera(p, () => M.exoticos.visor.meta?.tipo === 'coralino' && M.exoticos.visor.fase === 'quieto'); e = await estado(p); comprueba('una orden viaja a otro mundo sin abrir otro visor', e.visores === 1 && e.clave === 'coralino--k3x9q2', e);
  await p.keyboard.press('Escape'); await espera(p, () => window.volvio); e = await estado(p); comprueba('Esc vuelve a la nave y no queda nada', cerrado(e), e);
  await p.evaluate(() => { M.cero(); window.volvio = false; M.exoticos.abrir({ clave: 'geoda--d4' }).then(() => { window.volvio = true; }); }); await espera(p, () => M.exoticos.visor?.fase === 'quieto'); e = await estado(p); comprueba('se puede volver a abrir, y en un mundo concreto', e.clave === 'geoda--d4' && e.visores === 1, e);
  await p.evaluate(() => M.exoticos.cerrar()); await espera(p, () => window.volvio); e = await estado(p); comprueba('cerrar() también vuelve', cerrado(e), e); await p.evaluate(() => ext.dispose()); comprueba('al desmontar se va M.exoticos', await p.evaluate(() => !M.exoticos)); comprueba('sin errores', !p.errores.length, p.errores); await p.close();
}
{ // 2 · arrepentirse mientras carga
  const p = await abrirPagina('?calidad=media'); await p.evaluate(() => { M.cero(); M.exoticos.abrir({ clave: 'geoda--d4' }).then(() => { window.volvio = true; }); M.exoticos.abrir({ clave: 'vivo--a1' }); }); await espera(p, () => !!document.querySelector('.mk-modo .mx-visor')); await p.keyboard.press('Escape');
  await espera(p, () => window.volvio); await p.waitForTimeout(1500); const e = await estado(p); comprueba('Esc con la cortina puesta: vuelve y no anuncia el modo', cerrado(e) && !e.log.some((x) => /modeready/.test(x)), e); comprueba('y la cortina se abre del todo', await p.evaluate(() => document.getElementById('fade').style.opacity === '0')); comprueba('sin errores', !p.errores.length, p.errores); await p.close();
}
{ // 3 · la nave no deja entrar, o no tiene modos
  const p = await abrirPagina(); await p.evaluate(async () => { M.modos.actual = 'cine'; await M.exoticos.abrir(); M.modos.actual = 'nave'; }); await p.waitForTimeout(800); const e = await estado(p); comprueba('con otro modo abierto no se queda nada a medias', cerrado(e), e); await p.close();
  const s = await abrirPagina('?modos=0'); await s.evaluate(() => { M.exoticos.abrir({ tipo: 'espejo', semilla: 'b2' }).then(() => { window.volvio = true; }); }); await espera(s, () => M.exoticos.visor?.fase === 'quieto'); let f = await estado(s); comprueba('sin M.modos se abre en su propia capa', f.clave === 'espejo--b2' && f.visores === 1, f);
  await s.keyboard.press('Escape'); await espera(s, () => window.volvio); f = await estado(s); comprueba('y se cierra', cerrado(f) && f.log.some((x) => /resume/.test(x)), f); comprueba('sin errores', !s.errores.length, s.errores); await s.close();
}
await b.close(); srv.close(); console.log(mal ? `${mal} fallos` : 'todo bien'); process.exit(mal ? 1 : 0);
