// Qué hace esperar a la tarjeta gráfica durante el arranque: cada pregunta que para la página (con quién la hace), cuándo se
// compila y se estrena cada programa, y cuántas texturas se suben y de qué tamaño. Los ms son del navegador de pruebas, que pinta
// por software: sirven para comparar y para saber el orden, no como tiempos de verdad.
//   node humo/esperas.cjs <url> [--nivel ultra] [--sin-paseo] [--guardar fichero.json]
const { chromium } = require('playwright'); const fs = require('fs');
const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };

function sonda() {
  Error.stackTraceLimit = 60;
  const P = WebGL2RenderingContext.prototype, N = Object.create(null), yo = window.__esperas = { preguntas: [], programas: [], texturas: [], bufers: 0, borrados: 0 };
  const quien = () => { const l = (new Error().stack || '').split('\n').slice(3).filter(s => !/unificada\/listos\.js/.test(s)), corto = s => (s.match(/https?:\/\/[^/]+\/([^\s?)]+)[^:]*:(\d+)/) || []).slice(1); const fin = l.map(s => ({ f: (s.match(/at (?:async )?([\w.$<>]+) \(/) || [])[1] || '·', d: corto(s) })).filter(x => x.d[0]); const p = fin.find(x => !/three@|three\.module|jsm\/|npm\/three|sano\.js|lienzos\.js/.test(x.d[0])) || fin[0]; const t = fin.find(x => /three/.test(x.d[0])); return p ? `${t ? t.f + ' ← ' : ''}${p.f} ${p.d.join(':')}` : '?'; };
  const SINCRONAS = ['getParameter', 'getProgramParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getShaderParameter', 'getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getAttribLocation', 'getUniformBlockIndex', 'getError', 'checkFramebufferStatus', 'readPixels', 'finish', 'getBufferSubData', 'getInternalformatParameter', 'getExtension', 'getSupportedExtensions', 'getShaderPrecisionFormat', 'getFramebufferAttachmentParameter'];
  for (const k of SINCRONAS) { const f = P[k]; if (!f) continue; P[k] = function (...x) { const t = performance.now(), r = f.apply(this, x), ms = performance.now() - t; const c = N[k] ||= { n: 0, ms: 0 }; c.n++; c.ms += ms; if (ms > .4 || k === 'readPixels' || k === 'finish' || k === 'getError') yo.preguntas.push({ k, t, ms, q: quien(), a: k === 'getParameter' || k === 'getProgramParameter' ? x[k === 'getParameter' ? 0 : 1] : undefined }); return r; }; }
  yo.totales = N;
  const fuentes = new WeakMap(), partes = new WeakMap(), fichas = new WeakMap();
  const ss = P.shaderSource; P.shaderSource = function (s, f) { fuentes.set(s, f); return ss.call(this, s, f); };
  const at = P.attachShader; P.attachShader = function (p, s) { const l = partes.get(p) || []; l.push(s); partes.set(p, l); return at.call(this, p, s); };
  const lk = P.linkProgram; P.linkProgram = function (p) { const fs_ = (partes.get(p) || []).map(s => fuentes.get(s) || '').find(f => !/gl_Position/.test(f)) || ''; const f = { t: performance.now(), q: quien(), nombre: (fs_.match(/#define SHADER_NAME (.*)/) || [])[1] || '', tipo: (fs_.match(/#define SHADER_TYPE (.*)/) || [])[1] || '', largo: fs_.length, luces: (fs_.match(/#define NUM_\w+ \d+/g) || []).join(), estreno: null }; fichas.set(p, f); yo.programas.push(f); return lk.call(this, p); };
  const us = P.useProgram; P.useProgram = function (p) { const f = p && fichas.get(p); if (f && f.estreno === null) { f.estreno = performance.now(); f.qe = quien(); } return us.call(this, p); };
  const ids = new WeakMap(); let nId = 0;
  const area = x => { const o = x[x.length - 1]; if (typeof x[5] === 'number' && x.length >= 9) return [x[3], x[4]]; return o && (o.videoWidth || o.naturalWidth || o.width) ? [o.videoWidth || o.naturalWidth || o.width, o.videoHeight || o.naturalHeight || o.height] : [0, 0]; };
  for (const k of ['texImage2D', 'texSubImage2D', 'compressedTexSubImage2D', 'texImage3D', 'texSubImage3D']) { const f = P[k]; if (!f) continue; P[k] = function (...x) { const o = x[x.length - 1], t = performance.now(), r = f.apply(this, x), ms = performance.now() - t; if (o === null || o === undefined) return r; let w = 0, h = 0; if (k === 'texSubImage2D') { if (x.length >= 9) { w = x[4]; h = x[5]; } else { [w, h] = area([o]); w = o.videoWidth || o.naturalWidth || o.width || 0; h = o.videoHeight || o.naturalHeight || o.height || 0; } } else if (k === 'texImage2D') { if (x.length >= 9) { w = x[3]; h = x[4]; } else { w = o.videoWidth || o.naturalWidth || o.width || 0; h = o.videoHeight || o.naturalHeight || o.height || 0; } } const fic = o && typeof o === 'object' && !ArrayBuffer.isView(o) ? (ids.get(o) || (ids.set(o, { id: ++nId, n: 0 }), ids.get(o))) : null; if (fic) fic.n++; yo.texturas.push({ k, t, ms, w, h, q: quien(), c: o?.constructor?.name, id: fic?.id, vez: fic?.n }); return r; }; }
  const gm = P.generateMipmap; P.generateMipmap = function (x) { yo.mips = (yo.mips || 0) + 1; return gm.call(this, x); };
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-angle-features=enableParallelCompileAndLink'] });
  const ctx = await b.newContext({ viewport: { width: +op('ancho', 480), height: +op('alto', 270) }, locale: 'es-ES' }), page = await ctx.newPage(); page.on('pageerror', e => console.log('ERROR', String(e).slice(0, 200)));
  await page.addInitScript(([n, paseo]) => { try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: n, dinamica: false })); } catch {} if (paseo) window.MALKEVNIA_MEDIR = true; }, [op('nivel', 'ultra'), !a.includes('--sin-paseo')]);
  await page.addInitScript(sonda);
  const u = new URL(a.find(x => /^https?:/.test(x))); u.searchParams.set('intro', '0');
  await page.goto(u.href, { waitUntil: 'load', timeout: 120000 }); await page.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 180000 }); await page.evaluate(() => window.Malkevnia.preparada);
  const d = await page.evaluate(async () => ({ ...window.__esperas, fases: window.Malkevnia.diagnostico.arranque, adelanto: window.Malkevnia.adelanto?.res || null, preparada: await window.Malkevnia.preparada, luces: (() => { const n = {}; window.Malkevnia.scene.traverse(o => { if (o.isLight) n[o.type + (o.visible ? '' : ' oculta')] = (n[o.type + (o.visible ? '' : ' oculta')] || 0) + 1; }); return n; })() }));
  await b.close(); if (op('guardar')) fs.writeFileSync(op('guardar'), JSON.stringify(d));
  const s = x => (x / 1000).toFixed(2) + ' s';
  console.log('FASES  ' + d.fases.map(f => `${f.fase.trim()} ${s(f.desde)}${f.ms ? '+' + s(f.ms) : ''}`).join(' · ')); console.log('LUCES ', JSON.stringify(d.luces));
  if (d.adelanto) console.log('ADELANTO', d.adelanto.tandas.map(t => `${t.id} ${t.programas}p ${t.imagenes}i ${t.ms}ms`).join(' · ')); console.log('PREPARADA', JSON.stringify(d.preparada));
  console.log('\nPREGUNTAS (todas)', Object.entries(d.totales).sort((x, y) => y[1].ms - x[1].ms).map(([k, v]) => `${k} ${v.n}× ${v.ms.toFixed(0)} ms`).join(' · '));
  console.log('\nLAS QUE PARAN (más de 20 ms)'); for (const p of d.preguntas.filter(p => p.ms > 20).sort((x, y) => x.t - y.t)) console.log(`  ${s(p.t)}  ${p.ms.toFixed(0).padStart(5)} ms  ${p.k}${p.a ? '(' + p.a + ')' : ''}  ${p.q}`);
  const porQ = new Map(); for (const p of d.programas) { const k = `${p.q}`; const e = porQ.get(k) || { n: 0, desde: p.t, sin: 0 }; e.n++; if (p.estreno === null) e.sin++; porQ.set(k, e); }
  console.log(`\nPROGRAMAS ${d.programas.length}, sin estrenar ${d.programas.filter(p => p.estreno === null).length}`); for (const [k, e] of [...porQ].sort((x, y) => x[1].desde - y[1].desde)) console.log(`  ${s(e.desde)}  ${String(e.n).padStart(3)}  (${e.sin} sin estrenar)  ${k}`);
  const tx = new Map(); let mb = 0; for (const t of d.texturas) { const m = t.w * t.h * 4 / 1e6; mb += m; const k = t.q.replace(/^.* ← /, ''); const e = tx.get(k) || { n: 0, mb: 0, ms: 0, max: 0, t: t.t }; e.n++; e.mb += m; e.ms += t.ms; e.max = Math.max(e.max, t.w * t.h); tx.set(k, e); }
  console.log(`\nTEXTURAS ${d.texturas.length} subidas, ${mb.toFixed(0)} MB, ${d.mips || 0} con mipmaps`); for (const [k, e] of [...tx].sort((x, y) => y[1].mb - x[1].mb).slice(0, 25)) console.log(`  ${e.mb.toFixed(1).padStart(7)} MB  ${String(e.n).padStart(4)}×  ${e.ms.toFixed(0).padStart(5)} ms  mayor ${Math.sqrt(e.max).toFixed(0)}²  desde ${s(e.t)}  ${k}`);
  // las que se suben dos veces, y las que se suben al dibujar y no antes
  const rep = d.texturas.filter(t => t.vez > 1); console.log(`\nSUBIDAS OTRA VEZ ${rep.length}, ${(rep.reduce((n, t) => n + t.w * t.h * 4 / 1e6, 0)).toFixed(0)} MB`);
  const tarde = d.texturas.filter(t => /reflejos|postproceso|pantalla|sombras/.test(t.q) && t.w * t.h > 4096); console.log(`AL DIBUJAR ${tarde.length}`); for (const t of tarde.slice(0, 90)) console.log(`  ${s(t.t)} ${t.w}x${t.h} ${t.c} nº ${t.id} vez ${t.vez}`);
})().catch(e => { console.error(e); process.exit(1); });
