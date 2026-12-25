// Apagar y encender la luz de la nave y cambiar de nivel a bordo: cada material tiene que recuperar lo que le puso su dueño, y la imagen, volver a ser la misma.
//   node pruebas/luz-cambios.mjs <carpeta de la nave[+encima…]> --three <carpeta> [--nivel alto] [--salas puente,juegos] [--salida huella.json]
// Tras cada cambio se compara, en el mismo fotograma, la imagen con el programa común y con cada material por su cuenta; y con la luz apagada, lo que
// tiene puesto cada material (mapas, color por vértice, caras planas). Contra otra versión de la iluminación: --salida huella.json en una y --compara huella.json en la otra.
import fs from 'node:fs';
import { abrir, servir } from './navegador.mjs';
const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; }, nivel = op('nivel', 'alto');
const S = await servir(a[0].split('+'), { three: op('three', '') }), nav = await abrir(), page = await (await nav.newContext({ viewport: { width: 480, height: 270 }, locale: 'es-ES' })).newPage(), avisos = new Map();
page.on('pageerror', e => avisos.set('excepción ' + e.message + (e.stack || '').split('\n')[1], 1)); page.on('console', m => { if (m.text().startsWith('PASO ')) return console.log(m.text().slice(5)); if (['error', 'warning'].includes(m.type()) && !/GPU stall|Automatic fallback|GL Driver|KHR_parallel|404/.test(m.text())) avisos.set(m.text().slice(0, 600), 1); });
await page.addInitScript(nivel => {
  window.MALKEVNIA_DEPURAR = true; Element.prototype.requestPointerLock = async () => {};      // sin ventana, Chromium inventa miles de movimientos de ratón por segundo si lo consigue
  try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: nivel, dinamica: false })); } catch { /* sin almacén */ }
  const real = performance.now.bind(performance), dreal = Date.now.bind(Date), azar = Math.random; let quieto = null, s = 1; window.__quieto = v => { quieto = v ? [real(), dreal()] : null; };
  performance.now = () => (quieto ? quieto[0] : real()); Date.now = () => (quieto ? quieto[1] : dreal()); Math.random = () => (quieto ? (s = (s * 16807) % 2147483647) / 2147483647 : azar());
  const cola = new Map(), nativo = window.requestAnimationFrame.bind(window), cancela = window.cancelAnimationFrame.bind(window); let id = 0, libre = true;
  window.requestAnimationFrame = f => { if (libre) return nativo(f); cola.set(++id, f); return -id; }; window.cancelAnimationFrame = i => { if (i < 0) cola.delete(-i); else cancela(i); };
  window.__a_mano = v => { libre = !v; if (libre) { const l = [...cola.values()]; cola.clear(); l.forEach(f => nativo(f)); } }; window.__pasos = async (n, alFinal) => { let r; for (let k = 0; k < n; k++) { s = 1; const l = [...cola.values()]; cola.clear(); for (const f of l) f(performance.now()); if (k === n - 1) r = alFinal?.(); await new Promise(q => setTimeout(q, 4)); } return r; };
}, nivel);
await page.goto(`${S.url}/index.html?intro=0`, { waitUntil: 'commit' });
await page.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 200000 }); await page.evaluate(() => window.Malkevnia.preparada); await page.evaluate(() => window.__a_mano(true)); await page.waitForTimeout(200);
await page.evaluate(() => document.querySelector('#go').click()); await page.evaluate(() => window.__pasos(4));
const r = await page.evaluate(async salas => {
  const M = window.Malkevnia, r = M.renderer, il = M.extensiones.iluminacion, G = r.getContext(), sal = { huellas: [] }, di = t => console.log('PASO ' + t);
  const foto = () => { G.bindFramebuffer(G.READ_FRAMEBUFFER, null); const W = G.drawingBufferWidth, H = G.drawingBufferHeight, px = new Uint8Array(W * H * 4); G.readPixels(0, 0, W, H, G.RGBA, G.UNSIGNED_BYTE, px); r.resetState(); return px; };
  const dif = (A, B) => { let m = 0, n2 = 0, n0 = 0; for (let i = 0; i < A.length; i++) { const d = Math.abs(A[i] - B[i]); if (d) n0++; if (d > 2) n2++; if (d > m) m = d; } return `máx ${m} · ≠ ${n0} · >2 ${n2}`; };
  const mats = () => { const L = new Map(); M.scene.traverse(o => { for (const m of [].concat(o.material || [])) if (m && !L.has(m)) L.set(m, o); }); return L; };
  const nombre = o => { const l = []; for (let q = o; q && q !== M.scene; q = q.parent) l.unshift(q.name || q.type); return l.join('/'); };
  const huella = () => [...mats()].map(([m, o]) => [nombre(o), m.type, m.map ? (m.map.image?.width || 0) + 'x' + (m.map.image?.height || 0) : 0, m.emissiveMap ? (m.emissiveMap.image?.width || 0) + 'x' + (m.emissiveMap.image?.height || 0) : 0, m.vertexColors, m.flatShading ?? null, m.transparent, m.side, Object.hasOwn(m, 'clone')].join(' '));
  const media = A => { let s = 0; for (let i = 0; i < A.length; i += 4) s += A[i] + A[i + 1] + A[i + 2]; return (s / A.length * 4 / 3).toFixed(1); };
  const blancos = () => [...mats().keys()].filter(m => m.map?.name === 'ilum:blanco' || m.emissiveMap?.name === 'ilum:blanco').length;
  const luces = () => { let n = 0; M.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m?.isMeshStandardMaterial && m.vertexColors && !o.geometry.attributes.color && !o.instanceColor) n++; }); return n; };
  // la exposición y el color de la sala llegan con una transición de unos segundos: se dejan pasar antes de parar el reloj
  const mira = async () => { window.__quieto(false); for (let k = 0, t = performance.now(); k < 6 || performance.now() - t < 3500; k++) { await window.__pasos(1); await new Promise(q => setTimeout(q, 20)); } const R = il.pipeline?.motor.reflejos; for (let k = 0; k < 60 && R?.pendientes; k++) await window.__pasos(1); window.__quieto(true); await window.__pasos(9); };
  const retener = () => { for (const q of r.info.programs) if (!q.__mio) { q.__mio = 1; q.usedTimes++; } };      // que no se tiren al soltar el último material: se vuelven a usar
  // la imagen de ahora con los materiales en el programa común y con cada uno por su cuenta, en el mismo fotograma
  const ambas = async cuando => {
    await mira(); const a1 = await window.__pasos(1, foto), a2 = await window.__pasos(1, foto), mo = il.pipeline?.motor; if (!mo?.juntar) return di(`${cuando}: sin programa común que comparar · con blanco ${blancos()}`);
    const antes = blancos(); retener(); const n = mo.juntar(false), solos = blancos(), b = await window.__pasos(2, foto); retener(); mo.juntar(true); const a3 = await window.__pasos(2, foto);
    di(`${cuando}: ${n} mat., brillo ${media(a3)}, juntos o separados ${dif(a3, b)} (ruido ${dif(a1, a2)}; vuelta ${dif(a2, a3)}) · con blanco ${antes} → ${solos} → ${blancos()} · nivel ${il.pipeline.nivel} · ${r.info.programs.length} programas`);
  };
  const apaga = async si => { window.__quieto(false); window.__a_mano(false); await il.alternar(!si); window.__a_mano(true); };
  const niv = M.calidad();
  for (const id of salas) {
    const s = M.layout.rooms.find(q => q.id === id).spawn; M.teleport(s.x, s.z, s.yaw); await ambas(`${id}, recién llegado`);
    for (const cuando of ['tras apagar y encender', 'tras cambiar de nivel']) {
      if (cuando !== 'tras apagar y encender') for (const n of ['bajo', 'medio', 'ultra', niv]) { window.__quieto(false); il.setNivel(n); await ambas(`${id}, ${n}${n === niv ? ' de vuelta' : ''}`); }
      await apaga(true); await window.__pasos(3); sal.huellas.push(huella()); di(`${id}, luz apagada ${cuando}: con blanco ${blancos()}, ${luces()} piden un color que no hay`);
      await apaga(false); await ambas(`${id}, luz encendida ${cuando}`);
    }
  }
  return sal;
}, op('salas', 'puente,juegos').split(','));
const cuenta = L => { const c = new Map(); for (const x of L) c.set(x, (c.get(x) || 0) + 1); return c; };
const compara = (X, Y, que) => { const A = cuenta(X), B = cuenta(Y); let n = 0; for (const k of new Set([...A.keys(), ...B.keys()])) if ((A.get(k) || 0) !== (B.get(k) || 0)) { n++; if (n < 30) console.log('HUELLA', A.get(k) || 0, B.get(k) || 0, k); } console.log(`${que}: ${n ? n + ' materiales distintos' : `iguales (${X.length} materiales)`}`); };
r.huellas.slice(1).forEach((h, i) => compara(h, r.huellas[0], `luz apagada la vez ${i + 2} contra la primera`));
if (op('salida', '')) fs.writeFileSync(op('salida'), JSON.stringify(r.huellas[0], null, 1));
if (op('compara', '')) compara(r.huellas[0], JSON.parse(fs.readFileSync(op('compara'))), 'materiales con la luz apagada, contra la otra versión');
for (const t of avisos.keys()) console.log('AVISO', t);
await nav.close(); S.cerrar();
