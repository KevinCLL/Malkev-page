// node dev/saltos.mjs [--raiz carpeta] [--w 240 --h 136] [--calidad alta] [--via nave] [--pausa ms] [--ms carpeta/ms_mx.json] [--pasos "abrir; sig; otra; civ 4; lunas 5; campo; luna 0; ir geoda--d4; atras"]
// Dice qué puede parar la imagen del atlas al abrirlo y al pasar de un mundo a otro. En cada paso apunta:
//   · los programas que se dibujan por primera vez en un fotograma que se ve (la tarjeta termina de prepararlos ahí y se nota);
//   · los que se usan sin esperar a que estén compilados (la página se queda esperando al compilador);
//   · lo que se sube a la tarjeta en un solo fotograma (geometría y texturas);
//   · los ratos en que JavaScript no suelta la página (con --perfil [ms], qué función se los lleva).
// --pausa es lo que se mira cada mundo antes del paso siguiente: mientras, el visor va preparando el que vendría al repetir el último (reservar, en visor.js).
// Con --via nave se abre por montaje.js, con los fundidos de la nave (dev/nave-simulada.js); sin ello, creando el visor a pelo.
// Aquí no hay tarjeta gráfica ni Direct3D, así que se imita lo que tardaría Windows en compilar: con --ms usa los milisegundos de verdad que midió
// dev/direct3d/medir_todo.mjs, y al que no esté en la lista le pone uno por cada 40 letras. Los ms que salen son los de este ordenador: valen para comparar.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), { chromium } = require('playwright'), A = {}; { const a = process.argv.slice(2); for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const k = a[i].slice(2); A[k] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true; } }
const AQUI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), RAIZ = path.resolve(A.raiz || AQUI), W = +(A.w || 240), H = +(A.h || 136), MS = A.ms && fs.existsSync(A.ms) ? JSON.parse(fs.readFileSync(A.ms)) : {};
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), base = /^\/(lib|dev)\//.test(u) ? AQUI : RAIZ, f = path.join(base, u); if (!f.startsWith(base) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'text/plain', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: W, height: H } });
await p.route(/googleapis|gstatic/, (r) => r.abort());
const avisos = new Set(); p.on('pageerror', (e) => avisos.add('pageerror ' + e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|software WebGL|ERR_FAILED/.test(m.text())) avisos.add(m.text().slice(0, 400)); });
await p.addInitScript((MS) => {
  const S = (window.__s = { ev: [], paso: '', cuadro: 0, enCuadro: false, subido: 0, mio: 0 }), G = WebGL2RenderingContext.prototype, INFO = new WeakMap(), ahora = () => performance.now();
  const huella = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const SRC = new WeakMap(), SH = new WeakMap(); let actual = null, vp = [0, 0, 0, 0];
  const envolver = (n, f) => { const o = G[n]; if (o) G[n] = function (...a) { return f.call(this, o, a); }; };
  const apunta = (tipo, d) => S.ev.push({ paso: S.paso, t: Math.round(ahora() - S.t0), cuadro: S.enCuadro ? S.cuadro : 0, tipo, ...d });
  const coste = (s) => { const h = huella(s.replace(/\s+/g, '')), m = MS[h]; return m ? m[0] : s.length / 40; };
  const esperar = (P, por) => { const q = INFO.get(P); if (!q || q.listo) return; q.listo = true; const f = q.fin - ahora(); if (f > 1) { const t = ahora(); while (ahora() < q.fin); apunta('espera', { ms: Math.round(ahora() - t), por, pr: q.n }); } }; // la página se queda parada hasta que termina el compilador
  envolver('shaderSource', function (o, a) { SRC.set(a[0], a[1]); return o.apply(this, a); });
  envolver('attachShader', function (o, a) { SH.set(a[0], [...(SH.get(a[0]) || []), a[1]]); return o.apply(this, a); });
  let n = 0; S.programas = [];
  envolver('linkProgram', function (o, a) { const f = (SH.get(a[0]) || []).map((s) => SRC.get(s) || ''), q = { n: n++, fin: 0, listo: false, dibujado: false, ms: Math.round(Math.max(...f.map(coste))), fs: f.find((s) => /gl_FragColor|pc_fragColor/.test(s)) || '' }; q.fin = ahora() + q.ms; INFO.set(a[0], q); S.programas.push(q); q.gl = new WeakRef(a[0]); apunta('compila', { pr: q.n, ms: q.ms }); return o.apply(this, a); });
  envolver('getExtension', function (o, a) { return a[0] === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: 0x91B1 } : o.apply(this, a); }); // el dibujante por programa no la trae
  envolver('getProgramParameter', function (o, a) { if (a[1] === 0x91B1) { const q = INFO.get(a[0]); if (!q || q.listo) return true; if (ahora() < q.fin) return false; q.listo = true; return true; } esperar(a[0], 'getProgramParameter'); return o.apply(this, a); });
  for (const k of ['getProgramInfoLog', 'getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getAttribLocation']) envolver(k, function (o, a) { esperar(a[0], k); return o.apply(this, a); });
  envolver('useProgram', function (o, a) { actual = a[0]; if (a[0]) esperar(a[0], 'useProgram'); return o.apply(this, a); });
  envolver('viewport', function (o, a) { vp = a; return o.apply(this, a); });
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) envolver(k, function (o, a) { const q = actual && INFO.get(actual); if (q && !q.dibujado) { q.dibujado = true; apunta('estreno', { pr: q.n, visto: vp[2] * vp[3] > 64, area: vp[2] + '×' + vp[3], ms: q.ms }); } return o.apply(this, a); });
  const peso = (x) => (x?.byteLength ?? 0); envolver('bufferData', function (o, a) { S.subido += peso(a[1]); return o.apply(this, a); }); for (const k of ['texImage2D', 'texSubImage2D']) envolver(k, function (o, a) { S.subido += peso(a[8]); return o.apply(this, a); });
  for (const k of ['readPixels', 'finish']) envolver(k, function (o, a) { apunta(k, {}); return o.apply(this, a); });
  const raf = window.requestAnimationFrame.bind(window); let ult = 0; window.requestAnimationFrame = (f) => raf((t) => { if (t !== ult) { ult = t; S.cuadro++; } S.enCuadro = true; const s0 = S.subido, a = ahora(); try { f(t); } finally { S.enCuadro = false; const d = ahora() - a; if (S.subido - s0 > 200000) apunta('sube', { kb: Math.round((S.subido - s0) / 1024) }); if (d > 30) apunta('js', { ms: Math.round(d), en: 'fotograma' }); } });
  S.t0 = ahora(); try { new PerformanceObserver((l) => { for (const e of l.getEntries()) S.ev.push({ paso: S.paso, t: Math.round(e.startTime - S.t0), tipo: 'largo', ms: Math.round(e.duration) }); }).observe({ entryTypes: ['longtask'] }); } catch { /* sin medida */ }
}, MS);
await p.goto(`http://127.0.0.1:${srv.address().port}/dev/saltos.html?calidad=${A.calidad || 'alta'}&modo=${A.modo || 'nave'}&via=${A.via || ''}`); await p.waitForFunction(() => window.listo, null, { timeout: 60000 });
const cdp = A.perfil ? await p.context().newCDPSession(p) : null; if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); }
const PASOS = { abrir: 'abrir(v||undefined)', sig: 'visor.siguiente(1)', ant: 'visor.siguiente(-1)', otra: 'visor.otra(1)', atras: 'visor.atras()', civ: 'visor.civilizacion(+v)', lunas: 'visor.lunas(+v)', campo: 'visor.campoGravitatorio(true)', luna: 'visor.enfocarLuna(+v)', ir: '(([t,s])=>visor.irA({tipo:t,seed:s||"a1"}))(v.split("--"))' };
const lista = (x) => { const c = new Map(); for (const e of x) c.set(e, (c.get(e) || 0) + 1); return [...c].map(([k, n]) => (n > 1 ? `${k} ×${n}` : k)).join(', '); };
// los ratos seguidos en que JavaScript no soltó la página, y qué función se los llevó
const parones = (P) => {
  const N = new Map(P.nodes.map((n) => [n.id, n])), padre = new Map(); for (const n of P.nodes) for (const h of n.children || []) padre.set(h, n.id);
  const nom = (n) => { const f = n.callFrame; return `${f.functionName || '(sin nombre)'}${f.url ? ` ${f.url.split('/').pop()}:${f.lineNumber + 1}` : ''}`; }, ocio = (n) => /^\((idle|program|root)\)/.test(nom(n)); let t = P.startTime, R = [], act = null;
  P.samples.forEach((id, i) => { const dt = P.timeDeltas[i]; t += dt; const n = N.get(id); if (ocio(n)) { act = null; return; } if (!act) R.push((act = { t: (t - P.startTime) / 1000, ms: 0, f: new Map(), g: new Map() })); act.ms += dt / 1000; act.f.set(nom(n), (act.f.get(nom(n)) || 0) + dt / 1000); const vistos = new Set(); for (let q = id; q != null; q = padre.get(q)) { const k = nom(N.get(q)); if (vistos.has(k) || ocio(N.get(q))) continue; vistos.add(k); act.g.set(k, (act.g.get(k) || 0) + dt / 1000); } });
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(' · ');
  return R.filter((x) => x.ms > +(A.perfil === true ? 25 : A.perfil)).map((x) => `   ⏱ ${x.ms.toFixed(0)} ms a los ${x.t.toFixed(0)}\n        dentro de: ${top(x.g, 9)}\n        en: ${top(x.f, 6)}`).join('\n');
};
for (const paso of String(A.pasos || 'abrir; sig; otra; civ 4; campo; luna 0; sig').split(';').map((s) => s.trim()).filter(Boolean)) {
  const [o, v = ''] = paso.split(/\s+/); if (!PASOS[o]) { console.log('paso desconocido:', o); continue; }
  if (cdp) await cdp.send('Profiler.start');
  const r = await p.evaluate(async ([paso, js, v, pausa]) => {
    const S = window.__s; S.paso = paso; S.ev.length = 0; S.t0 = performance.now(); const c0 = S.cuadro, n0 = S.programas.length; const F = [], ojo = setInterval(() => { const f = window.visor?.fase; if (f && F.at(-1)?.[1] !== f) F.push([Math.round(performance.now() - S.t0), f]); }, 4); await new Function('v', 'visor', 'return ' + js)(v, window.visor); const listo = performance.now() - S.t0;
    const T = performance.now(); while (performance.now() - T < 20000 && window.visor.fase !== 'quieto') await new Promise((r) => setTimeout(r, 30)); const quieto = performance.now() - S.t0; await new Promise((r) => setTimeout(r, pausa)); clearInterval(ojo);
    // nombre de cada programa: el de la malla que lo usa
    const nom = new Map(), R = window.visor.renderer, ponN = (m, k) => { for (const q of R.properties.get(m).programs?.values() || []) if (!nom.has(q.program)) nom.set(q.program, k); };
    window.visor.mundo?.group.traverse((q) => { for (const m of [].concat(q.material || [])) ponN(m, (q.name || q.parent?.name || q.type).replace(/^luna:.*/, 'luna').replace(/^mundo:.*/, 'mundo')); }); window.visor.scene.traverse((q) => { if (q.material) ponN(q.material, 'escena:' + (q.name || q.type)); });
    const de = (q) => nom.get(q.gl.deref()) || (/tBrillo/.test(q.fs) ? 'pp:final' : /uCodo/.test(q.fs) ? 'pp:bajar' : /uPeso/.test(q.fs) ? 'pp:subir' : /uEje/.test(q.fs) ? 'cielo-horno' : /envMap/.test(q.fs) ? 'fondo' : /gl_PointCoord-0\.5/.test(q.fs) ? 'puntos' : '?' + q.n);
    return { tipo: window.visor.meta?.tipo, clave: window.visor.clave, listo, quieto, cuadros: S.cuadro - c0, ev: S.ev.map((e) => (e.pr == null ? e : { ...e, de: de(S.programas[e.pr]) })), nuevos: S.programas.length - n0, fases: F };
  }, [paso, PASOS[o], v, +(A.pausa || 900)]);
  const perfil = cdp ? parones((await cdp.send('Profiler.stop')).profile) : '';
  const E = r.ev, de = (t) => E.filter((e) => e.tipo === t), vistos = de('estreno').filter((e) => e.visto && e.de !== 'cielo-horno'), espera = de('espera'), js = de('largo').filter((e) => e.ms > 100);
  console.log(`\n■ ${paso} → ${r.clave} · listo a los ${(r.listo / 1000).toFixed(2)} s, quieto a los ${(r.quieto / 1000).toFixed(2)} s · ${r.nuevos} programas nuevos, el que más ${Math.max(0, ...de('compila').map((e) => e.ms))} ms`);
  { const C = de('compila'), D = de('estreno'), entre = (L) => (L.length ? `${Math.min(...L.map((e) => e.t))}–${Math.max(...L.map((e) => e.t))}` : 'nada'); console.log(`   · cuándo: ${r.fases.map(([t, f]) => `${f} ${t}`).join(', ')}; se mandan compilar ${entre(C)}${C.length ? `, están todos a los ${Math.max(...C.map((e) => e.t + e.ms))}` : ''}; se estrenan ${entre(D)}`); }
  const porCuadro = new Map(); for (const e of vistos) { const k = e.cuadro || 'fuera'; porCuadro.set(k, [...(porCuadro.get(k) || []), e]); }
  for (const [k, L] of porCuadro) console.log(`   ${k === 'fuera' ? '·' : '✗'} se estrenan ${k === 'fuera' ? 'fuera de un fotograma' : 'a la vista'}: ${L.length} programas a los ${L[0].t} ms (${lista(L.map((e) => e.de))})`);
  const aparte = de('estreno').filter((e) => !e.visto || e.de === 'cielo-horno'); if (aparte.length) console.log(`   ✓ estrenados aparte, en 4×4: ${aparte.length} (${lista(aparte.map((e) => e.de))})`);
  for (const e of espera) console.log(`   ✗ la página espera al compilador ${e.ms} ms, a los ${e.t} (${e.de}, ${e.por})`);
  const tr = js.filter((e) => !espera.some((q) => q.t >= e.t - 5 && q.t <= e.t + e.ms + 5)); if (tr.length) console.log(`   · JavaScript sin soltar la página: ${tr.map((e) => `${e.ms} ms a los ${e.t}`).join(', ')}`);
  const s = de('sube'); if (s.length) console.log(`   · subido en un fotograma: ${s.map((e) => `${e.kb} KB a los ${e.t}`).join(', ')}`); for (const k of ['readPixels', 'finish']) if (de(k).length) console.log(`   ✗ ${k} ×${de(k).length}`);
  if (perfil) console.log(perfil);
}
if (avisos.size) { console.log('\navisos:'); for (const a of avisos) console.log('  ' + a); } await b.close(); srv.close();
