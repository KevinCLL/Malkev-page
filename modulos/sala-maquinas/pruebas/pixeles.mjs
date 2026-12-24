// Busca píxeles rotos (NaN, infinitos, negativos o disparados) en la sala, con sombreadores que fallan como en una tarjeta de verdad.
// Uso: node pruebas/pixeles.mjs <estados separados por comas> [vistas] [ancho] [calidad]     BENEVOLO=1 para usar SwiftShader tal cual
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { servir } from './servidor.mjs';
import fs from 'node:fs';
const estados = (process.argv[2] || 'calma').split(','), N = +(process.argv[3] || 40), W = +(process.argv[4] || 384), CAL = process.argv[5] || 'alta', H = Math.round(W * 9 / 16);
const S = await servir('.'), nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await nav.newContext({ viewport: { width: W, height: H } })).newPage();
const logs = new Set(); page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels|KHR_parallel|GPU stall|GL Driver Message/.test(m.text())) logs.add(m.text().slice(0, 1500)); }); page.on('pageerror', e => logs.add('EXC ' + e.stack));
await page.addInitScript(c => { localStorage.setItem('malkevnia.sala-maquinas.calidad', c); }, CAL);
if (!process.env.BENEVOLO) await page.addInitScript({ content: fs.readFileSync(new URL('./estricto.js', import.meta.url), 'utf8') });
await page.goto(S.url + '/pruebas/sala.html'); await page.waitForFunction(() => globalThis.demo, null, { timeout: 180000 });
await page.evaluate(async ([W, H]) => {
  const THREE = window.T3 = await import('three'), { renderer, scene, camera, sala, player, choca } = demo; renderer.setAnimationLoop(null);
  demo.entrar?.(); renderer.setAnimationLoop(null);
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }), px = new Uint16Array(W * H * 4);
  const med = new Float32Array(65536); for (let i = 0; i < 65536; i++) med[i] = THREE.DataUtils.fromHalfFloat(i);
  camera.clearViewOffset(); camera.aspect = W / H; camera.updateProjectionMatrix();
  const mirar = (n) => { // pinta y cuenta
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); renderer.setRenderTarget(null);
    const r = { nan: 0, inf: 0, neg: 0, alfa: 0, alto: 0, max: 0, min: 0, sitio: null };
    for (let i = 0; i < px.length; i += 4) {
      let mal = null; for (let c = 0; c < 4; c++) { const h = px[i + c], v = med[h]; if ((h & 0x7c00) === 0x7c00) { mal = (h & 0x3ff) ? 'nan' : 'inf'; break; } if (c < 3) { if (v > r.max) { r.max = v; r.sitioMax = [i / 4 % W, i / 4 / W | 0]; } if (v < r.min) r.min = v; if (v < -1e-3) mal = 'neg'; else if (v > n && !mal) mal = 'alto'; } else if ((v < -1e-3 || v > 1.5) && !mal) mal = 'alfa'; }
      if (mal) { r[mal]++; r.sitio ||= [mal, i / 4 % W, i / 4 / W | 0]; }
    }
    return r;
  };
  const camino = o => { const l = []; for (let q = o; q && q !== scene && l.length < 5; q = q.parent) l.push(q.name || q.type); return l.join('<'); };
  // quién pinta los píxeles malos: se apagan todas las mallas y se enciende una cada vez
  const culpables = (tipo, n) => { const L = []; scene.traverseVisible(o => { if (o.isMesh || o.isPoints || o.isLine) L.push(o); }); const antes = L.map(o => o.layers.mask); const res = []; for (const o of L) o.layers.mask = 0;
    const prueba = (ini, fin) => { for (let i = ini; i < fin; i++) L[i].layers.mask = antes[i]; const r = mirar(n); for (let i = ini; i < fin; i++) L[i].layers.mask = 0; if (!r[tipo]) return; if (fin - ini === 1) { res.push([camino(L[ini]) + ' · ' + (L[ini].material.type) + (L[ini].material.userData?.clave ? ' ' + L[ini].material.userData.clave : ''), r[tipo], +r.max.toFixed(1), +r.min.toFixed(3)]); return; } if (res.length > 5) return; const m = (ini + fin) >> 1; prueba(ini, m); prueba(m, fin); };
    prueba(0, L.length); L.forEach((o, i) => { o.layers.mask = antes[i]; }); return res; };
  let sem = 7; const az = () => { sem = (sem * 1103515245 + 12345) & 0x7fffffff; return sem / 0x7fffffff; };
  window.__semilla = s => { sem = s; };
  const R = window.__R = [0, 0, 0, 0];
  window.__vista = v => { if (v) { [player.x, player.z, player.yaw, player.pitch] = v; } else { for (let k = 0; k < 200; k++) { player.x = 1.9 + az() * 8.2; player.z = 1.9 + az() * 20.2; if (!choca(player.x, player.z)) break; } const a = az(); if (a < .45) player.yaw = Math.atan2(player.x - 6, player.z - 12) + (az() - .5) * 1.1; else player.yaw = az() * 6.2832; player.pitch = (az() + az() - 1) * (az() < .3 ? 1.45 : .55); }
    camera.position.set(player.x, 1.65 + (az() - .5) * .07, player.z); camera.rotation.set(player.pitch, player.yaw, 0); camera.updateMatrixWorld(); };
  window.__avanza = (s, dt = 1 / 30) => { for (let k = 0; k < s / dt; k++) sala.update(dt, player); };
  window.__mirar = (n, buscar) => { const r = mirar(n); r.cam = [player.x, player.z, player.yaw, player.pitch].map(v => +v.toFixed(4)); for (const tipo of ['nan', 'inf', 'neg', 'alfa', 'alto']) if (r[tipo] && buscar[tipo]) (r.quien ||= {})[tipo] = culpables(tipo, n); return r; };
  window.__info = () => ({ prog: renderer.info.programs.length, cal: demo.nivel });
}, [W, H]);
const TOPE = 48;
for (const est of estados) {
  const t0 = Date.now(); await page.evaluate(async est => {
    const { sala, player } = demo, e = sala.sim; player.x = 9.3; player.z = 12; player.yaw = Math.PI / 2; __semilla(est.length * 977 + 13);
    __avanza(3); if (est === 'fuga1') sala.forzarAveria('fuga', 'junta-1'); if (est === 'fuga2') sala.forzarAveria('fuga', 'junta-2'); if (est === 'fuga3') sala.forzarAveria('fuga', 'junta-3'); if (est === 'bomba') sala.forzarAveria('sobrecalentamiento'); if (est === 'anillos') sala.forzarAveria('contencion');
    if (est === 'todo') { sala.forzarAveria('fuga', 'junta-1'); sala.forzarAveria('sobrecalentamiento'); sala.forzarAveria('contencion'); }
    const st = e.estado, apaga = () => { for (let k = 0; k < 300 && !st.enParada; k++) { st.temperatura = 1.1; sala.update(1 / 30, player); } };
    if (est === 'critico') { sala.forzarAveria('contencion'); st.temperatura = .93; }
    if (est === 'scram' || est === 'arranque') apaga();
    if (est === 'arranque') { __avanza(5); st.temperatura = .3; st.averias.length = 0; e.accion('arrancar'); }
    if (est === 'alivio') { e.accion('valvula', { id: 'alivio', valor: 1 }); e.accion('valvula', { id: 'reserva', valor: 1 }); }
    if (est === 'guardia') { sala.interact('consola') ; }
    __avanza(est === 'calma' ? 1 : est === 'arranque' ? .5 : 4);
  }, est);
  const acc = { nan: 0, inf: 0, neg: 0, alfa: 0, alto: 0, max: 0 }, quien = new Map(); let vistos = {}; let i = 0;
  for (; i < N; i++) {
    const r = await page.evaluate(([i, TOPE, b, est]) => { const { sala, player } = demo; __vista(); if (est === 'critico') sala.state.temperatura = .88 + .06 * Math.random(); __avanza(est === 'calma' ? .5 : est === 'arranque' ? .3 : est === 'scram' && i < 12 ? .3 : .7); if (est === 'anillos' && i % 6 === 5) sala.sim.accion('fijarAnillo'); if (i % 9 === 8) sala.sim.estado; return __mirar(TOPE, b); }, [i, TOPE, Object.fromEntries(['nan', 'inf', 'neg', 'alfa', 'alto'].map(k => [k, (vistos[k] || 0) < 4])), est]);
    for (const k of ['nan', 'inf', 'neg', 'alfa', 'alto']) acc[k] += r[k]; acc.max = Math.max(acc.max, r.max);
    if (r.quien) for (const [k, l] of Object.entries(r.quien)) { vistos[k] = (vistos[k] || 0) + 1; for (const [q, n, mx, mn] of l) { const c = k + ' | ' + q, a = quien.get(c) || { veces: 0, px: 0, max: 0, min: 0, cam: r.cam }; a.veces++; a.px += n; a.max = Math.max(a.max, mx); a.min = Math.min(a.min, mn); quien.set(c, a); } }
  }
  const nivel = await page.evaluate(() => ({ nivel: demo.sala.state.nivel, dens: +demo.sala.state.densidad.toFixed(2), ref: +(demo.sala.state.refrigerante ?? -1).toFixed?.(2), scram: +demo.sala.state.scram.toFixed(2), ...__info() }));
  console.log(`== ${est}: ${i} vistas en ${((Date.now() - t0) / 1000).toFixed(0)} s`, JSON.stringify(acc), JSON.stringify(nivel));
  for (const [k, a] of quien) console.log('   ', k, JSON.stringify(a));
}
console.log(logs.size ? [...logs].slice(0, 8).join('\n') : '(sin errores)'); await nav.close(); S.cerrar();
