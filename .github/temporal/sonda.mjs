// Temporal: en qué se va la carga de la nave en otro navegador (webkit, firefox, chromium), orden a orden. Uso: node sonda-nav.mjs <web> <navegador> <visitas> [clave=valor de la dirección…]
import * as pw from '@playwright/test';
const [, , web, cual = 'webkit', visitas = '2', extra = ''] = process.argv, tipo = pw[cual];
const sonda = () => {
  if (window !== top) return;
  const S = (window.__s = { l: [], sum: {}, gaps: [], ctx: [], pasos: [], enlaces: 0, dibujos: 0, texturas: 0, estrenos: 0, cola: { enlaces: 0, dibujos: 0, texturas: 0, estrenos: 0 }, info: null });
  const quien = () => (new Error().stack || '').split('\n').map((l) => /([\w.-]+\.(?:js|html))(?:\?[^:]*)?:(\d+)/.exec(l)).filter((m) => m && !/^(three|sonda)/.test(m[1])).slice(0, 4).map((m) => `${m[1]}:${m[2]}`).join(' < ');
  const P = WebGL2RenderingContext.prototype, cero = () => { const c = { ...S.cola }; for (const k in S.cola) S.cola[k] = 0; return c; };
  const PREGUNTAS = ['getProgramParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getShaderParameter', 'getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getAttribLocation', 'getUniformBlockIndex', 'getError', 'getParameter', 'checkFramebufferStatus', 'clientWaitSync', 'getSyncParameter', 'readPixels', 'finish', 'getBufferSubData', 'getShaderPrecisionFormat', 'getSupportedExtensions', 'getExtension', 'getQueryParameter', 'getTexParameter', 'getInternalformatParameter', 'getContextAttributes', 'isContextLost'];
  const usados = new WeakSet(), vallas = new Map(); let actual = null; S.comp = { si: 0, no: 0, ultimoNo: 0 }; S.vallas = { hechas: 0, llegan: 0, sueltas: 0, esperas: [] };
  for (const k of Object.getOwnPropertyNames(P)) {
    let d; try { d = Object.getOwnPropertyDescriptor(P, k); } catch { continue; } if (typeof d?.value !== 'function' || k === 'constructor') continue; const f = d.value, pregunta = PREGUNTAS.includes(k), dibuja = /^draw/.test(k), sube = /^tex(Sub)?Image|^compressedTex/.test(k);
    P[k] = function (...a) {
      if (k === 'getExtension' && a[0] === 'KHR_parallel_shader_compile') S.paralelo ??= [Math.round(performance.now()), S.enlaces];
      if (k === 'useProgram') actual = a[0]; if (k === 'linkProgram') { S.enlaces++; S.cola.enlaces++; } if (dibuja) { S.dibujos++; S.cola.dibujos++; if (actual && !usados.has(actual)) { usados.add(actual); S.estrenos++; S.cola.estrenos++; } } if (sube) { S.texturas++; S.cola.texturas++; }
      const t = performance.now(), r = f.apply(this, a), ms = performance.now() - t, s = (S.sum[k] ||= { n: 0, ms: 0, peor: 0 }); s.n++; s.ms += ms; if (ms > s.peor) s.peor = ms;
      if (k === 'getProgramParameter' && a[1] === 0x91b1) { if (r) S.comp.si++; else { S.comp.no++; S.comp.ultimoNo = Math.round(t); } }
      if (k === 'fenceSync') { S.vallas.hechas++; vallas.set(r, t); } if (k === 'clientWaitSync' && r !== 0x911b && vallas.has(a[0])) { S.vallas.llegan++; S.vallas.esperas.push(Math.round(t - vallas.get(a[0]))); vallas.delete(a[0]); } if (k === 'deleteSync' && vallas.has(a[0])) { S.vallas.sueltas++; S.vallas.esperas.push(-Math.round(t - vallas.get(a[0]))); vallas.delete(a[0]); }
      if (ms > 80) S.l.push([Math.round(t), Math.round(ms), k + (k === 'getProgramParameter' || k === 'getParameter' ? ` ${(k === 'getParameter' ? a[0] : a[1]).toString(16)}` : ''), quien(), pregunta ? cero() : { ...S.cola }]); else if (pregunta && ms > 2) cero(); return r;
    };
  }
  const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = g.call(this, t, ...a); if (/webgl/.test(t) && c && !this.__v) { this.__v = true; for (const e of ['webglcontextlost', 'webglcontextrestored']) this.addEventListener(e, () => S.ctx.push([Math.round(performance.now()), e, this.id || this.className])); S.info ??= { ext: c.getSupportedExtensions?.() }; } return c; };
  let u = performance.now(); const raf = requestAnimationFrame.bind(window), late = (t) => { const n = performance.now(); if (n - u > 200) S.gaps.push([Math.round(u), Math.round(n - u)]); u = n; raf(late); }; raf(late);
  addEventListener('DOMContentLoaded', () => { for (const id of ['loadStatus', 'go']) { const e = document.getElementById(id); if (e) new MutationObserver(() => { const x = e.textContent.replace(/\s+/g, ' ').trim(); if (x && x !== S.pasos.at(-1)?.[1]) S.pasos.push([Math.round(performance.now()), x]); }).observe(e, { childList: true, characterData: true, subtree: true }); } });
};
const b = await tipo.launch(); console.log(cual, b.version());
for (let v = 1; v <= +visitas; v++) {
  const c = await b.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 }); await c.addInitScript(sonda); await c.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.resolve(); });
  const p = await c.newPage(), err = []; p.on('pageerror', (e) => err.push(e.message.slice(0, 200))); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && err.push(m.text().slice(0, 200)));
  const t0 = Date.now(); await p.goto(`${web}/modulos/nave-unificada/index.html?intro=0${extra ? `&${extra}` : ''}`, { waitUntil: 'commit' });
  try {
    await p.getByRole('button', { name: /EMBARCAR|Preparando/ }).click({ timeout: 120_000 });
    await p.waitForFunction(() => window.Malkevnia?.modos && document.querySelector('#start')?.hidden, null, { timeout: 180_000 }); const abordo = (Date.now() - t0) / 1000; await p.waitForTimeout(6000);
    const x = await p.evaluate(() => { const S = window.__s, M = window.Malkevnia, gl = document.querySelector('canvas')?.getContext('webgl2'), d = gl?.getExtension('WEBGL_debug_renderer_info'); return { ...S, tarjeta: d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '¿?', programas: M.renderer?.info.programs?.length, nivel: M.rendimiento?.ajustes?.()?.nombre ?? M.diagnostico?.nivel, marcas: performance.getEntriesByType('mark').map((m) => [m.name, Math.round(m.startTime)]).slice(0, 80), hitos: M.diagnostico?.arranque ?? null }; });
    console.log(`\n===== visita ${v}: a bordo a los ${abordo.toFixed(1)} s · tarjeta ${x.tarjeta} · nivel ${x.nivel} · programas ${x.programas} (enlazados ${x.enlaces}, estrenados ${x.estrenos}) · dibujos ${x.dibujos} · contexto ${JSON.stringify(x.ctx)} · extensión en paralelo pedida a los ${x.paralelo?.[0]} ms, con ${x.paralelo?.[1]} programas ya enlazados`);
    if (v === 1) console.log('extensiones', x.info?.ext?.join(' '));
    console.log('programas: contesta que sí', x.comp.si, 'y que no', x.comp.no, '(el último no, a los', x.comp.ultimoNo / 1000, 's) · vallas', x.vallas.hechas, 'hechas,', x.vallas.llegan, 'llegan,', x.vallas.sueltas, 'soltadas sin llegar; esperas', x.vallas.esperas.join(' '));
    if (x.hitos) console.log('fases', x.hitos.sort((a, z) => a.desde - z.desde).map((h) => `${(h.desde / 1000).toFixed(1)} ${h.fase} ${h.ms}`).join(' | '));
    console.log('pasos', x.pasos.map(([t, q]) => `${(t / 1000).toFixed(1)} ${q}`).join(' | ').slice(0, 1500));
    console.log('órdenes lentas (cuándo s, ms, orden, quién, lo encargado desde la última pregunta)'); for (const [t, ms, k, q, cola] of x.l.sort((a, z) => z[1] - a[1]).slice(0, 45).sort((a, z) => a[0] - z[0])) console.log(`  ${(t / 1000).toFixed(2).padStart(7)}  ${String(ms).padStart(6)}  ${k.padEnd(28)} ${q.padEnd(80)} ${Object.entries(cola).map(([a, n]) => `${a} ${n}`).join(' ')}`);
    console.log('por orden', Object.entries(x.sum).sort((a, z) => z[1].ms - a[1].ms).slice(0, 14).map(([k, s]) => `${k} ${Math.round(s.ms)} ms en ${s.n} (peor ${Math.round(s.peor)})`).join(' · '));
    console.log('parada', x.gaps.map(([t, ms]) => `${ms} ms a los ${(t / 1000).toFixed(1)}`).join(' · ').slice(0, 1500)); if (x.marcas.length) console.log('marcas', x.marcas.map(([n, t]) => `${n} ${(t / 1000).toFixed(1)}`).join(' · ').slice(0, 1500));
  } catch (e) { console.log(`visita ${v} FALLA`, e.message.split('\n')[0]); console.log(JSON.stringify(await p.evaluate(() => ({ ctx: window.__s.ctx, pasos: window.__s.pasos.slice(-5), l: window.__s.l.slice(-20) })).catch(() => null))); }
  console.log('consola', JSON.stringify([...new Set(err)].slice(0, 12))); await p.screenshot({ path: `sonda-${cual}-${v}.jpg`, type: 'jpeg', quality: 80 }).catch(() => {}); await c.close();
}
await b.close(); process.exit(0);
