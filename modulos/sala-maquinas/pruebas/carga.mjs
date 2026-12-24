// En qué se va el tiempo de procesador al construir la sala. node pruebas/carga.mjs [carpeta] [calidad] [repeticiones]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { servir } from './servidor.mjs';
const [dir = '.', cal = 'alta', rep = 5] = process.argv.slice(2);
const S = await servir(dir), nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await nav.newContext({ viewport: { width: 320, height: 180 } })).newPage(); page.on('pageerror', e => console.log('EXC', e.stack));
await page.goto(S.url + '/pruebas/sala.html#' + cal); await page.waitForFunction(() => globalThis.demo, null, { timeout: 120000 });
const cdp = await page.context().newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
const R = await page.evaluate(async ({ cal, rep }) => { demo.renderer.setAnimationLoop(null); const { init } = await import('/sala-maquinas.js'), THREE = await import('three'); window.__una = () => { const sc = new THREE.Scene(), t = performance.now(); const s = init(sc, { x0: 1.5, x1: 10.5, z0: 1.5, z1: 22.5 }, { renderer: demo.renderer, camera: demo.camera, calidad: cal, audio: false, ui: false, entorno: demo.scene.environment || undefined }); const d = performance.now() - t; s.dispose(); return d; }; const l = []; for (let i = 0; i < rep; i++) { l.push(+__una().toFixed(0)); await new Promise(r => setTimeout(r, 50)); } return l; }, { cal, rep: +rep });
console.log('init() en frío y repetido, ms:', R.join(' '));
await page.reload(); await page.waitForFunction(() => globalThis.demo, null, { timeout: 120000 });
await cdp.send('Profiler.start'); await page.reload(); await page.waitForFunction(() => globalThis.demo, null, { timeout: 120000 });
const { profile } = await cdp.send('Profiler.stop'); await nav.close(); S.cerrar();
// tiempo propio y total por función (solo lo que cuelga de init de la sala)
const N = new Map(profile.nodes.map(n => [n.id, n])), dt = profile.timeDeltas, propio = new Map(); profile.samples.forEach((id, i) => propio.set(id, (propio.get(id) || 0) + dt[i] / 1000));
for (const n of profile.nodes) for (const c of n.children || []) N.get(c).padre = n;
const f = n => `${n.callFrame.functionName || '(anónima)'} ${n.callFrame.url.split('/').slice(-1)[0]}:${n.callFrame.lineNumber + 1}`;
const raizIni = profile.nodes.filter(n => n.callFrame.functionName === 'init' && /sala-maquinas\.js/.test(n.callFrame.url)); const dentro = new Set(); const baja = n => { dentro.add(n.id); for (const c of n.children || []) baja(N.get(c)); }; raizIni.forEach(baja);
const solo = new Map(), total = new Map(), fich = new Map(); let suma = 0;
for (const id of dentro) { const n = N.get(id), t = propio.get(id) || 0; suma += t; solo.set(f(n), (solo.get(f(n)) || 0) + t); const vistos = new Set(); for (let q = n; q && dentro.has(q.id); q = q.padre) { const k = f(q); if (!vistos.has(k)) { vistos.add(k); total.set(k, (total.get(k) || 0) + t); } } let q = n; while (q && !/sala-maquinas|comun|simul|distrib|luces|reactor|fluidos|paneles|maquinaria|audio|interfaz|pantallas|detalle/.test(q.callFrame.url)) q = q.padre; if (q) { const k = q.callFrame.url.split('/').pop(); fich.set(k, (fich.get(k) || 0) + t); } }
const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${v.toFixed(1).padStart(7)}  ${k}`).join('\n');
console.log('\ninit():', suma.toFixed(0), 'ms\nPOR FICHERO\n' + top(fich, 14) + '\nSOLO ELLA\n' + top(solo, 32) + '\nCON LO QUE LLAMA\n' + top(total, 60));
