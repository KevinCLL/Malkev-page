// En qué se van los milisegundos de un momento concreto de la sala: perfil de la página durante una acción y los fotogramas que siguen.
// Uso: node pruebas/perfil.mjs "<acción en JS; tiene sala, player, e>" [fotogramas] ["<preparación>"] [calidad]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { servir } from './servidor.mjs';
const [JS = '', N = 1, PRE = '', CAL = 'alta'] = process.argv.slice(2);
const S = await servir('.'), nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await nav.newContext({ viewport: { width: 640, height: 360 } })).newPage(); page.on('pageerror', e => console.log(e.stack));
await page.goto(S.url + '/pruebas/sala.html#' + CAL); await page.waitForFunction(() => globalThis.demo, null, { timeout: 120000 });
const cdp = await page.context().newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
const correr = (js, n) => page.evaluate(async ([js, n]) => { const { sala, player, renderer } = demo, e = sala.state; renderer.setAnimationLoop(null); const f = (0, eval)(`(sala,player,e)=>{${js}}`), L = []; let t = performance.now(); f(sala, player, e); L.push(performance.now() - t); for (let i = 0; i < n; i++) { t = performance.now(); sala.update(1 / 60, player); L.push(performance.now() - t); await new Promise(r => setTimeout(r, 5)); } return L.map(x => +x.toFixed(1)); }, [js, n]);
await page.evaluate(() => { demo.entrar(); demo.renderer.setAnimationLoop(null); }); if (PRE) console.log('preparación', (await correr(PRE.split('@@')[0], +(PRE.split('@@')[1] || 30))).slice(0, 4));
await cdp.send('Profiler.start'); console.log('acción y fotogramas (ms):', (await correr(JS, +N)).join(' ')); const { profile } = await cdp.send('Profiler.stop');
const nodo = new Map(profile.nodes.map(n => [n.id, n])), padre = new Map(); for (const n of profile.nodes) for (const h of n.children || []) padre.set(h, n.id);
const propio = new Map(), total = new Map(), dt = profile.timeDeltas; profile.samples.forEach((id, i) => { const us = dt[i] || 0, k = x => { const c = nodo.get(x).callFrame; return `${c.functionName || '(anónima)'} ${c.url.split('/').pop()}:${c.lineNumber + 1}`; }; propio.set(k(id), (propio.get(k(id)) || 0) + us); const vistos = new Set(); for (let x = id; x; x = padre.get(x)) { const q = k(x); if (!vistos.has(q)) { vistos.add(q); total.set(q, (total.get(q) || 0) + us); } } });
const tabla = (m, n) => [...m].filter(([k]) => !/^\((root|program|idle)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `  ${(v / 1000).toFixed(1).padStart(7)} ms  ${k}`).join('\n');
console.log('propio\n' + tabla(propio, 14)); console.log('total\n' + tabla(total, 26)); await nav.close(); S.cerrar();
