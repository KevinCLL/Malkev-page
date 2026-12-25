// ¿Pintan lo mismo dos versiones de la nave que no se pueden alternar en marcha? Se abre una detrás de otra, se para el reloj a la misma hora con el mismo
// azar y se comparan las fotos. La primera se abre dos veces: lo que cambie entre sus dos fotos es ruido (grano, polvo, hologramas, la tripulación).
// El grano cambia casi todos los píxeles, así que lo que manda es la diferencia en cuadros de 8×8, y solo si el ruido no la tiene en el mismo sitio.
//   node pruebas/dos-naves.mjs <nave[+encima…]> <nave[+encima…]> --three <carpeta> [--nivel alto] [--salas biblioteca] [--giros 0,90,180,270]
//        [--vistas x:z:rumbo:cabeceo,…]   sitios concretos, en grados, además de los de las salas (`--salas ninguna` para solo esos)
//        [--fotos <carpeta>]              antes, ahora, la segunda de antes, y las dos diferencias aumentadas veinte veces
import fs from 'node:fs';
import { abrir, servir } from './navegador.mjs';
const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; }, nivel = op('nivel', 'alto'), salas = op('salas', 'biblioteca').split(','), giros = op('giros', '0,90,180,270').split(',').map(Number), FOTOS = op('fotos', ''), W = +op('ancho', 640), H = +op('alto', 360);
const vistas = [...salas.filter(s => s !== 'ninguna').flatMap(id => giros.map(giro => ({ n: id + '-' + giro, id, giro }))), ...op('vistas', '').split(',').filter(Boolean).map((v, i) => { const [x, z, r = 0, c = 0] = v.split(':').map(Number); return { n: 'vista-' + (i + 1), x, z, r, c }; })];
async function fotos(nave) {
  const S = await servir(nave.split('+'), { three: op('three', '') }), nav = await abrir(), page = await (await nav.newContext({ viewport: { width: W, height: H }, locale: 'es-ES' })).newPage(), F = {}; page.on('pageerror', e => console.log('ERROR', e.message));
  await page.addInitScript(nivel => {
    window.MALKEVNIA_DEPURAR = true; Element.prototype.requestPointerLock = async () => {};      // sin ventana, Chromium inventa miles de movimientos de ratón por segundo si lo consigue
  try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: nivel, dinamica: false })); } catch { /* sin almacén */ }
    const real = performance.now.bind(performance), dreal = Date.now.bind(Date), azar = Math.random; let quieto = null, s = 1; window.__quieto = v => { quieto = v; };
    performance.now = () => quieto ?? real(); Date.now = () => (quieto ? 1.8e12 + quieto : dreal()); Math.random = () => (quieto ? (s = (s * 16807) % 2147483647) / 2147483647 : azar());
    const cola = new Map(), nativo = window.requestAnimationFrame.bind(window), cancela = window.cancelAnimationFrame.bind(window); let id = 0, libre = true;
    window.requestAnimationFrame = f => { if (libre) return nativo(f); cola.set(++id, f); return -id; }; window.cancelAnimationFrame = i => { if (i < 0) cola.delete(-i); else cancela(i); };
    window.__a_mano = () => { libre = false; }; window.__pasos = async (n, fin) => { let r; for (let k = 0; k < n; k++) { s = 1; const l = [...cola.values()]; cola.clear(); for (const f of l) f(performance.now()); if (k === n - 1) r = fin?.(); await new Promise(q => setTimeout(q, 4)); } return r; };
  }, nivel);
  await page.goto(`${S.url}/index.html?intro=0`, { waitUntil: 'commit' }); await page.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 300000 }); await page.evaluate(() => window.Malkevnia.preparada); await page.evaluate(() => window.__a_mano()); await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('#go').click()); await page.evaluate(() => window.__pasos(4));
  for (const v of vistas) F[v.n] = await page.evaluate(async v => {
    const M = window.Malkevnia, R = M.renderer, G = R.getContext(), p = M.extensiones.iluminacion.pipeline; window.__quieto(null);
    if (v.id) { const s = M.layout.rooms.find(r => r.id === v.id).spawn; M.teleport(s.x, s.z, s.yaw + v.giro * Math.PI / 180); M.player.pitch = 0; } else { M.teleport(v.x, v.z, v.r * Math.PI / 180); M.player.pitch = v.c * Math.PI / 180; }
    for (let k = 0, t = performance.now(); k < 6 || performance.now() - t < 3500; k++) { await window.__pasos(1); await new Promise(q => setTimeout(q, 20)); } for (let k = 0; k < 60 && p.motor.reflejos.pendientes; k++) await window.__pasos(1);
    window.__quieto(3.6e6); await window.__pasos(12);
    return window.__pasos(1, () => { G.bindFramebuffer(G.READ_FRAMEBUFFER, null); const W = G.drawingBufferWidth, H = G.drawingBufferHeight, px = new Uint8Array(W * H * 4); G.readPixels(0, 0, W, H, G.RGBA, G.UNSIGNED_BYTE, px); R.resetState(); const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; g.putImageData(im, 0, 0); let b = ''; const u = im.data; for (let i = 0; i < u.length; i += 32768) b += String.fromCharCode(...u.subarray(i, i + 32768)); return { W, H, px: btoa(b), png: c.toDataURL('image/png').slice(22) }; });
  }, v);
  await nav.close(); S.cerrar(); return F;
}
const una = await fotos(a[0]), otra = await fotos(a[0]), dos = await fotos(a[1]), K = 8;
/** Diferencia media de cada cuadro de 8×8, con signo, y las cuentas píxel a píxel. */
function resta(x, y) {
  const A = Buffer.from(x.px, 'base64'), B = Buffer.from(y.px, 'base64'), w = Math.floor(x.W / K), h = Math.floor(x.H / K), c = new Float32Array(w * h); let m = 0, n8 = 0, s = 0;
  for (let j = 0; j < x.H; j++) for (let i = 0; i < x.W; i++) {
    const k = (j * x.W + i) * 4, r = B[k] - A[k], g = B[k + 1] - A[k + 1], b = B[k + 2] - A[k + 2], d = Math.max(Math.abs(r), Math.abs(g), Math.abs(b)); s += d; if (d > 8) n8++; if (d > m) m = d;
    const q = Math.floor(j / K) * w + Math.floor(i / K); if (i < w * K && j < h * K) c[q] += (r + g + b) / (3 * K * K);
  }
  return { c, w, h, texto: `media ${(s / (x.W * x.H)).toFixed(2)} · máx ${m} · >8 ${(n8 / (x.W * x.H) * 100).toFixed(1)} %` };
}
const cuadros = q => { let m = 0, n = 0; for (const v of q.c) { const d = Math.abs(v); if (d > m) m = d; if (d > 1) n++; } return `peor cuadro ${m.toFixed(1)} · con más de 1: ${(n / q.c.length * 100).toFixed(1)} %`; };
for (const { n: k } of vistas) {
  const v = resta(una[k], dos[k]), r = resta(una[k], otra[k]); let propias = 0, peor = 0, donde = '';           // cuadros que cambian más de 1,5 y en el ruido no (ni él ni sus vecinos)
  for (let j = 0; j < v.h; j++) for (let i = 0; i < v.w; i++) { const d = Math.abs(v.c[j * v.w + i]); if (d < 1.5) continue; let ru = 0; for (let y = Math.max(0, j - 2); y <= Math.min(v.h - 1, j + 2); y++) for (let x = Math.max(0, i - 2); x <= Math.min(v.w - 1, i + 2); x++) ru = Math.max(ru, Math.abs(r.c[y * v.w + x])); if (ru < 1) { propias++; if (d > peor) { peor = d; donde = `en ${i * K},${j * K}`; } } }
  console.log(`${nivel} ${k.padEnd(16)} cambio: ${cuadros(v)} (${v.texto})   || ruido: ${cuadros(r)} (${r.texto})   || solo del cambio: ${propias} cuadros${propias ? `, el peor ${peor.toFixed(1)} ${donde}` : ''}`);
  if (FOTOS) { fs.mkdirSync(FOTOS, { recursive: true }); for (const [n, f] of [['antes', una], ['ahora', dos], ['antes-otra', otra]]) fs.writeFileSync(`${FOTOS}/${nivel}-${k}-${n}.png`, Buffer.from(f[k].png, 'base64'));
    fs.writeFileSync(`${FOTOS}/${nivel}-${k}-cuadros.json`, JSON.stringify({ w: v.w, h: v.h, cambio: [...v.c].map(x => +x.toFixed(2)), ruido: [...r.c].map(x => +x.toFixed(2)) })); }
}
console.log('fin');
