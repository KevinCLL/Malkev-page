// Qué se prepara a mitad del juego: programas que se dibujan por primera vez, texturas y búferes que se suben y fotogramas en los que
// la sala gasta mucho procesador. Todo eso, en una tarjeta de verdad, son tirones.
// Uso: node pruebas/estrenos.mjs [calidad] [carpeta] [parte: 1 paseo y averías · 2 calibración, crítico, guardia, parada y sonido]
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { servir } from './servidor.mjs';
const [CAL = 'alta', DIR = '.', PARTE = ''] = process.argv.slice(2);
const S = await servir(DIR), nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await nav.newContext({ viewport: { width: 256, height: 144 } })).newPage(); page.on('pageerror', e => console.log(e.stack)); page.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 500)));
await page.addInitScript(() => {
  const G = WebGL2RenderingContext.prototype, o = {}, vistos = new WeakSet(); let actual = null; const C = window.__gl = { nuevos: [], tex: 0, buf: 0, mip: 0, det: [] };
  for (const k of ['useProgram', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements', 'bufferData', 'bufferSubData', 'texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'generateMipmap', 'linkProgram']) o[k] = G[k];
  G.useProgram = function (p) { actual = p; return o.useProgram.call(this, p); };
  G.linkProgram = function (p) { C.nuevos.push('compila'); return o.linkProgram.call(this, p); };
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) G[k] = function (...a) { if (actual && !vistos.has(actual)) { vistos.add(actual); C.nuevos.push(actual); } return o[k].apply(this, a); };
  const peso = a => { for (const x of a) { if (x && typeof x === 'object') { if (x.byteLength) return x.byteLength; if (x.width) return x.width * x.height * 4; } } return 0; };
  for (const k of ['bufferData', 'bufferSubData']) G[k] = function (...a) { const b = peso(a) || (typeof a[1] === 'number' ? a[1] : 0); C.buf += b; if (b > 65536) C.det.push(k + ' ' + (b >> 10) + ' KB'); return o[k].apply(this, a); };
  for (const k of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D']) G[k] = function (...a) { const b = peso(a); C.tex += b; if (b > 65536) { const c = a.find(x => x && x.width && x.getContext); C.det.push(k + ' ' + (b >> 10) + ' KB' + (c ? ' lienzo ' + c.width + '×' + c.height : '')); } return o[k].apply(this, a); };
});
await page.goto(S.url + '/pruebas/sala.html#' + CAL); await page.waitForFunction(() => globalThis.demo, null, { timeout: 120000 });
await page.evaluate(() => {
  const { sala, renderer, composer, player, camera } = demo; renderer.setAnimationLoop(null); demo.entrar(); renderer.setAnimationLoop(null); const C = __gl;
  const nombre = p => { const l = new Set(); sala.group.traverse(o => { for (const m of [].concat(o.material || [])) if (renderer.properties.get(m).currentProgram?.program === p) { const c = []; for (let q = o; q && q !== sala.group && c.length < 3; q = q.parent) if (q.name) c.push(q.name); l.add((c.join('<') || 'suelto') + ':' + m.type.replace('Material', '')); } }); return [...l].slice(0, 2).join('|') || 'fuera de la sala'; };
  window.__cuadros = async (que, n, antes) => {
    const out = []; let sumaU = 0; const L = [];
    for (let k = 0; k < n; k++) {
      C.nuevos.length = 0; C.tex = C.buf = 0; C.det.length = 0; let t = performance.now(); if (k === 0 && antes) antes(); const ta = performance.now() - t; t = performance.now(); sala.update(1 / 60, player); const u = performance.now() - t;
      camera.position.set(player.x, 1.65, player.z); camera.rotation.set(player.pitch, player.yaw, 0); camera.updateMatrixWorld(); t = performance.now(); composer.render(); const r = performance.now() - t; L.push(u); sumaU += u;
      const nv = C.nuevos.map(p => (typeof p === 'string' ? p : nombre(p)));
      if (nv.length || C.tex > 65536 || C.buf > 65536 || u > 6 || ta > 6) out.push(`    f${k} ${ta > 1 ? `acción ${ta.toFixed(1)} ms · ` : ''}sala ${u.toFixed(1)} ms · dibujo ${r.toFixed(0)} ms${nv.length ? ' · ESTRENA ' + nv.join(', ') : ''}${C.det.length ? ' · ' + C.det.slice(0, 6).join(', ') : ''}`);
      if (k % 4 === 3) await new Promise(r => setTimeout(r, 0));
    }
    L.sort((a, b) => a - b); return `${que}: sala mediana ${L[n >> 1].toFixed(2)} ms, máx ${L[n - 1].toFixed(1)}\n` + out.slice(0, 14).join('\n');
  };
});
const G = (que, n, js) => page.evaluate(([q, n, js]) => __cuadros(q, n, js ? (0, eval)(`(()=>{const{sala,player}=demo,e=sala.state,A=(k,d)=>sala.sim.accion(k,d),mira=(x,z,yaw,p=0)=>{player.x=x;player.z=z;player.yaw=yaw;player.pitch=p};${js}})`) : null), [que, n, js]).then(t => console.log(t));
if (PARTE !== '2') {
await G('entrar', 40, 'mira(9.3,12,Math.PI/2)'); await G('media vuelta', 10, 'mira(6.5,21.4,.3)'); await G('babor', 10, 'mira(8.6,9.2,.45,-.06)'); await G('estribor', 10, 'mira(8.6,15,Math.PI-.4,-.05)'); await G('proa', 10, 'mira(6,3.2,Math.PI)');
const ids = await page.evaluate(() => demo.sala.controles().map(c => c.id + ':' + c.tipo));
for (const id of ids.filter(i => /valvula/.test(i.split(':')[1])).slice(0, 2)) { await G('coger ' + id, 20, `const c=sala.controles().find(c=>c.id==='${id.split(':')[0]}');mira(c.x+1.2,c.z,Math.PI/2);sala.interact('${id.split(':')[0]}')`); await G('girar', 20, `sala.interact('${id.split(':')[0]}',{delta:.3})`); await G('soltar', 10, 'sala.cerrarModo()'); }
for (const j of ['junta-1', 'junta-2', 'junta-3']) { await G('fuga ' + j, 30, `mira(8.6,${j === 'junta-2' ? 15 : 9.2},${j === 'junta-2' ? 'Math.PI-.4' : '.45'});sala.forzarAveria('fuga','${j}')`); await G('sellarla', 20, `for(let i=0;i<4;i++)sala.interact(sala.controles().find(c=>c.tipo==='fuga'&&c.activo)?.id)`); }
await G('bomba atascada', 30, `sala.forzarAveria('sobrecalentamiento')`); await G('palanca', 20, `for(let i=0;i<3;i++)sala.interact(sala.controles().find(c=>c.tipo==='bomba').id)`);
}
if (PARTE !== '1') {
await G('ponerse delante', 20, 'mira(9.3,12,Math.PI/2)');
await G('anillos sueltos', 30, `sala.forzarAveria('contencion')`); await G('calibrar', 30, `sala.interact(sala.controles().find(c=>c.tipo==='calibracion').id)`); await G('fijar', 30, `for(let i=0;i<3;i++){const k=e.anillos.findIndex(a=>a.desalineacion>0);if(k>=0){e.anillos[k].fase=0;A('fijarAnillo')}}`); await G('cerrar calibración', 10, 'sala.cerrarModo()');
await G('alivio', 30, `A('valvula',{id:'alivio',valor:1})`); await G('crítico', 40, `sala.forzarAveria('contencion');e.temperatura=.93`);
await G('empezar guardia', 40, `sala.cerrarModo();e.averias.slice().forEach(a=>{});e.temperatura=.5;sala.interact('consola');sala.interact(sala.controles().find(c=>c.tipo==='consola').id)`);
await G('parada', 60, `e.temperatura=1.2;for(let i=0;i<240;i++){e.temperatura=1.2;sala.sim.paso(1/60,{presente:true})}`);
await G('arranque', 60, `sala.cerrarModo();for(let i=0;i<600;i++)sala.sim.paso(1/60,{presente:true});e.temperatura=.3;A('arrancar')`);
await G('sonido', 80, 'sala.activarSonido()'); await G('avería con sonido', 30, `sala.forzarAveria('fuga','junta-1')`);
}
await nav.close(); S.cerrar();
