// Sonido de la sala en marcha: mezcla real en el oído del jugador (pico y nivel) en cada situación, y que calla cuando debe.
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { servir } from './servidor.mjs';
const S = await servir('.'), nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await nav.newContext({ viewport: { width: 320, height: 180 } })).newPage(); const logs = []; page.on('pageerror', e => logs.push(e.stack)); page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels|KHR_parallel|GPU stall/.test(m.text())) logs.push(m.text()); });
await page.goto(S.url + '/pruebas/sala.html'); await page.waitForFunction(() => globalThis.demo, null, { timeout: 60000 });
const r = await page.evaluate(async () => {
  const THREE = await import('three'), { init } = await import('/sala-maquinas.js'); demo.renderer.setAnimationLoop(null); demo.sala.group.visible = false;
  const ac = new AudioContext(), bus = ac.createGain(), an = ac.createAnalyser(); an.fftSize = 32768; bus.connect(an); an.connect(ac.destination); await ac.resume();
  let encendido = false; const player = { x: 7.8, z: 12, yaw: Math.PI / 2, pitch: 0 }, out = [], b = new Float32Array(32768);
  const sala = init(new THREE.Scene(), { x0: 1.5, x1: 10.5, z0: 1.5, z1: 22.5 }, { renderer: demo.renderer, camera: demo.camera, calidad: 'baja', ui: false, averias: 'manual', audio: { context: () => (encendido ? ac : null), bus: () => bus } });
  const e = sala.state, espera = ms => new Promise(r => setTimeout(r, ms));
  let vivo = true; (async () => { let t = performance.now(); while (vivo) { await espera(16); const n = performance.now(); try { sala.update(Math.min(.1, (n - t) / 1000), player); } catch (err) { out.push('EXC ' + err.stack); vivo = false; } t = n; } })();
  const medir = async (n, ms = 1500) => { await espera(ms); let pico = 0, sq = 0; an.getFloatTimeDomainData(b); for (const v of b) { pico = Math.max(pico, Math.abs(v)); sq += v * v; } out.push(`${n.padEnd(34)} pico ${pico.toFixed(3)}  nivel ${(20 * Math.log10(Math.sqrt(sq / b.length) + 1e-9)).toFixed(1)} dB  ${e.nivel} T ${e.temperatura.toFixed(2)}`); return pico; };
  await medir('sin sonido activado', 800); encendido = true; await medir('en calma', 3500);
  player.x = 2.8; player.z = 20; await medir('lejos del núcleo'); player.x = 7.8; player.z = 12;
  sala.forzarAveria('fuga', 'junta-1'); const j = sala.controles().find(c => c.id.includes('junta') || c.tipo === 'fuga'); if (j) { player.x = j.x + .8; player.z = j.z; } await medir('junto a una fuga', 2500);
  sala.interact(j?.id); await medir('sellando');
  player.x = 7.8; player.z = 12; sala.forzarAveria('contencion'); await medir('contención suelta', 2500);
  sala.forzarAveria('sobrecalentamiento'); sala.sim.accion('regulador', false); sala.sim.accion('valvula', { id: 'refrigerante', valor: 0, directo: true }); sala.sim.accion('valvula', { id: 'inyector', valor: 1, directo: true });
  for (let i = 0; i < 40 && e.nivel !== 'critico'; i++) await espera(250); await medir('estado crítico con alarma', 2000);
  for (let i = 0; i < 160 && !e.enParada; i++) await espera(250); await medir('parada de emergencia', 700); await medir('ya parado', 4000);
  sala.pausar(true); sala.suspenderSonido(true); await medir('en pausa', 900); sala.suspenderSonido(false); sala.pausar(false); await medir('al seguir', 900);
  sala.silenciar(true); await medir('silenciado', 900); sala.silenciar(false);
  // rearranque dentro de la sala, reparando lo pendiente con los controles
  const pasos = []; const t0 = performance.now(); sala.sim.accion('valvula', { id: 'refrigerante', valor: 1, directo: true }); sala.sim.accion('valvula', { id: 'inyector', valor: .5, directo: true });
  for (let i = 0; i < 1200 && e.enParada; i++) { for (const c of sala.controles()) if (c.activo && ['bomba', 'fuga'].includes(c.tipo) && e.averias.length) sala.interact(c.id); for (const a of e.averias) if (a.tipo === 'contencion' && i % 40 === 0 && !pasos.includes('anillos')) pasos.push('anillos'); if (i % 20 === 0) { const rr = sala.interact('consola'); if (rr?.motivo && !pasos.includes(rr.motivo)) pasos.push(rr.motivo); } for (let k = 0; k < 3; k++) sala.update(.1, player); await espera(4); }
  out.push(`rearranque: ${e.enParada ? 'NO' : 'sí'} · avisos: ${pasos.join(' | ')} · averías ${JSON.stringify(e.averias.map(a => a.tipo))}`); await medir('reactor en marcha otra vez', 4000);
  vivo = false; await espera(60); sala.dispose(); await medir('tras dispose', 700); return { out, estado: ac.state };
});
console.log(r.out.join('\n'), '\ncontexto', r.estado, '\n' + (logs.length ? logs.join('\n') : '(sin errores)')); await nav.close(); S.cerrar();
