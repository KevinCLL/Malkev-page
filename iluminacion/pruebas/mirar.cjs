// Lo mismo en Windows y en Linux: recorre las salas a un nivel, saca una foto de cada vista, mira qué hay en las imágenes internas de la iluminación y apunta los avisos del navegador.
//   node mirar.cjs nave <nivel> <salida> <carpeta de la nave construida>     con el módulo de ../modulo en su sitio
//   node mirar.cjs demo <nivel> <salida> <carpeta con la demo>               el Laboratorio de luz, con ../modulo
// Necesita three@0.160.0 y playwright en node_modules (variable MODULOS si están en otra parte). ANGLE=d3d11-warp en una máquina sin tarjeta.
const path = require('path'), fs = require('fs'), http = require('http'); const NM = process.env.MODULOS || path.join(process.cwd(), 'node_modules');
const { chromium } = require(process.env.PLAYWRIGHT || path.join(NM, 'playwright'));
const [que = 'nave', nivel = 'ultra', salida = 'salida', raiz = '.'] = process.argv.slice(2), MOD = path.join(__dirname, '..', 'modulo'), W = +(process.env.W || 480), H = +(process.env.H || 270), WIN = process.platform === 'win32';
const VISTAS = [[57, 12, 1.2], [63, 6, -2.2], [14, 12, -1.57], [38, 12, 1.57], [8.5, 16.5, .55], [19.5, 8, .5], [29.5, 8, .4], [40.5, 8, .5], [19.5, 16, 2.6], [23.5, 16, -2.4], [34, 16, -2.4], [51.5, 8.2, .6], [51, 16, 2.6]];
const TIPO = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', svg: 'image/svg+xml' };
const da = (r, f) => { if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TIPO[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r); };
const t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(1).padStart(6) + ' s';
(async () => {
  fs.mkdirSync(salida, { recursive: true });
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (u.startsWith('/tres/')) return da(r, path.join(NM, 'three', u.slice(6))); const m = /\/(?:modulos\/iluminacion|modulo)\/([\w-]+\.js)$/.exec(u); if (m && fs.existsSync(path.join(MOD, m[1]))) return da(r, path.join(MOD, m[1])); da(r, path.join(raiz, u === '/' ? 'index.html' : u)); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const BASE = `http://127.0.0.1:${srv.address().port}`;
  const b = await chromium.launch(WIN ? { channel: 'chrome', args: ['--ignore-gpu-blocklist', `--use-angle=${process.env.ANGLE || 'd3d11'}`] } : { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: 'es-ES' });
  await ctx.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', async r => { const f = path.join(NM, 'three', new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')); return r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' } }); });
  await ctx.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
  const page = await ctx.newPage(), avisos = new Map(); const apunta = t => { const k = t.replace(/0x[0-9A-Fa-f]+/g, '·').slice(0, 400); avisos.set(k, (avisos.get(k) || 0) + 1); };
  page.on('pageerror', e => apunta('[excepción] ' + (e.stack || e.message))); page.on('console', m => { const t = m.text(); if (['error', 'warning'].includes(m.type()) && !/ERR_FAILED|404|GPU stall|Automatic fallback|GL_CLOSE_PATH|KHR_parallel|AudioContext/.test(t)) apunta(`[${m.type()}] ${t}`); });
  await page.addInitScript(p => { try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: p, dinamica: false })); } catch { /* */ } }, nivel); await page.addInitScript({ path: path.join(__dirname, 'reloj.js') });
  const estado = fs.readFileSync(path.join(__dirname, 'estado.js'), 'utf8'), res = { que, nivel, plataforma: process.platform, vistas: {} };
  const foto = async n => { const f = path.join(salida, `${que}-${nivel}-${n}.png`); await page.screenshot({ path: f, timeout: 120000 }); };
  if (que === 'nave') {
    await page.goto(BASE + '/index.html?intro=0', { waitUntil: 'load', timeout: 120000 });
    for (let i = 0; i < 1500; i++) { if (await page.evaluate(() => Promise.race([window.Malkevnia?.preparada ? window.Malkevnia.preparada.then(() => true) : new Promise(r => setTimeout(() => r(false), 100)), new Promise(r => setTimeout(() => r(false), 100))]))) break; await page.evaluate(() => window.__paso()); await page.waitForTimeout(100); }
    res.preparada = await page.evaluate(() => window.Malkevnia.preparada); console.log(T(), 'preparada', JSON.stringify(res.preparada));
    await page.evaluate(() => { const f = document.getElementById('fade'); if (f) f.style.transition = 'none'; document.getElementById('c').style.transition = 'none'; });
    await page.evaluate(async () => { document.getElementById('go').click(); for (let i = 0; i < 3; i++) await window.__paso(); window.__virtual(true); document.querySelectorAll('#hud,#ui,.hud').forEach(e => { e.style.visibility = 'hidden'; }); });
    res.tarjeta = await page.evaluate(() => { const g = window.Malkevnia.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; }); console.log(T(), res.tarjeta);
    for (const [i, [x, z, y]] of VISTAS.entries()) {
      const r = await page.evaluate(`(async()=>{const M=window.Malkevnia,p=M.extensiones.iluminacion.pipeline,THREE=M.THREE,renderer=M.renderer,paso=window.__paso;M.teleport(${x},${z},${y});M.player.pitch=-.05;const ms=[];for(let k=0;k<${i ? 8 : 12};k++)ms.push(await paso(90));${estado}
        const s=p.motor.plano.salas[p.motor.plano.salaEn(${x},${z})];return {sala:s?.id||s?.nombre||'?',ms:+(ms.slice(-4).reduce((a,b)=>a+b)/4).toFixed(1),sal,guardada:p.motor.estado.guardada,pend:p.motor.reflejos.pendientes,vuelta:M.renderer.info.render.calls};})()`);
      const n = String(i + 1).padStart(2, '0') + '-' + r.sala; res.vistas[n] = r; await foto(n); console.log(T(), n, r.ms + ' ms', Object.entries(r.sal).map(([k, v]) => `${k} ${v.media.slice(0, 3).join('/')} máx ${v.max} ceros ${v.ceros}${v.rotos ? ' ROTOS ' + v.rotos : ''}`).join(' · '));
    }
    // materiales de a bordo a los que no ha llegado la luz
    res.sinLuz = await page.evaluate(`(async()=>{const M=window.Malkevnia,p=M.extensiones.iluminacion.pipeline;${fs.readFileSync(path.join(__dirname, 'sinluz.js'), 'utf8')}})()`); console.log(T(), 'sin luz:', JSON.stringify(res.sinLuz));
    // lo que cuesta un rebote entero al lado de un fotograma
    res.coste = await page.evaluate(async () => { const M = window.Malkevnia, p = M.extensiones.iluminacion.pipeline, m = p.motor, real = window.__real; window.__alDia(); const una = (f, n) => { const t = real(); for (let i = 0; i < n; i++) f(); window.__alDia(); return +((real() - t) / n).toFixed(2); }; const s = m.plano.salaEn(M.player.x ?? 51, M.player.z ?? 16); const g = []; for (let i = 0; i < 6; i++) g.push(await window.__paso(50)); return { todaLaNave: una(() => m.sondas.pasar(.5, null), 10), unaSala: una(() => m.sondas.pasar(.5, [s]), 10), fotograma: +(g.reduce((a, b) => a + b) / 6).toFixed(1) }; }).catch(e => String(e.message).slice(0, 300));
    console.log(T(), 'coste (ms)', JSON.stringify(res.coste));
  } else {
    await page.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded', timeout: 120000 });
    for (let i = 0; i < 1500; i++) { if (await page.evaluate(() => !!(window.__demo || document.querySelector('#carga.mal')))) break; await page.evaluate(() => window.__paso()); await page.waitForTimeout(100); }
    console.log(T(), await page.evaluate(() => document.getElementById('paso')?.textContent)); const N = ['bajo', 'medio', 'alto', 'ultra'].indexOf(nivel);
    await page.evaluate(async n => { await window.__demo.ponerNivel(n); for (let i = 0; i < 4; i++) await window.__paso(); window.__virtual(true); }, N);
    for (const v of ['sala', 'holograma', 'ventanal', 'metales', 'cristales', 'suelo', 'puerta']) {
      const r = await page.evaluate(`(async()=>{const d=window.__demo,p=d.p,THREE=await import('three'),renderer=d.renderer,paso=window.__paso;d.irA('${v}',true);const ms=[];for(let k=0;k<12;k++)ms.push(await paso(120));${estado} return {ms:+(ms.slice(-4).reduce((a,b)=>a+b)/4).toFixed(1),sal};})()`);
      res.vistas[v] = r; await foto(v); console.log(T(), v, r.ms + ' ms', Object.entries(r.sal).map(([k, q]) => `${k} ${q.media.slice(0, 3).join('/')} máx ${q.max} ceros ${q.ceros}${q.rotos ? ' ROTOS ' + q.rotos : ''}`).join(' · '));
    }
  }
  res.avisos = [...avisos]; console.log(T(), 'avisos:', avisos.size || 'ninguno'); for (const [t, n] of avisos) console.log(`    ×${n} ${t}`);
  fs.writeFileSync(path.join(salida, `${que}-${nivel}.json`), JSON.stringify(res, null, 1)); await b.close(); srv.close(); process.exit(0);
})().catch(e => { console.error('FALLO', e); process.exit(1); });
