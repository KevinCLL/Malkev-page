// ¿Sale igual la nave con los materiales en el programa común (iluminacion/comun.js) que con cada uno a su manera? Se mira en el mismo fotograma, con el
// reloj parado: dos fotos juntos (lo que cambie entre ellas es ruido), una separados y otra juntos de vuelta. Se compara lo que lee el resplandor (HDR,
// en alto y ultra) y lo que sale en pantalla.
//
//   node pruebas/luz-iguales.mjs <carpeta de la nave[+encima…]> --three <carpeta> [--nivel ultra] [--salas puente,cine] [--giros 0,90,180,270] [--vistas 1]
//                                [--ancho 640 --alto 360] [--fotos <carpeta>]  (guarda las vistas que cambien)
import fs from 'node:fs';
import { abrir, servir } from './navegador.mjs';
const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; }, nivel = op('nivel', 'ultra'), W = +op('ancho', 640), H = +op('alto', 360), FOTOS = op('fotos', '');
const t0 = Date.now(), seg = () => ((Date.now() - t0) / 1000).toFixed(0).padStart(4) + ' s'; if (FOTOS) fs.mkdirSync(FOTOS, { recursive: true });
const S = await servir(a[0].split('+'), { three: op('three', '') }), nav = await abrir(), page = await (await nav.newContext({ viewport: { width: W, height: H }, locale: 'es-ES' })).newPage(), avisos = new Map();
page.on('pageerror', e => avisos.set('excepción ' + e.message, 1)); page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|Automatic fallback|GL Driver|KHR_parallel|404/.test(m.text())) avisos.set(m.text().slice(0, 600), 1); });
await page.addInitScript(nivel => {
  window.MALKEVNIA_DEPURAR = true; Element.prototype.requestPointerLock = async () => {};      // sin ventana, Chromium inventa miles de movimientos de ratón por segundo si lo consigue
 
  try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: nivel, dinamica: false })); } catch { /* sin almacén */ }
  const real = performance.now.bind(performance), dreal = Date.now.bind(Date), azar = Math.random; let quieto = null, s = 1; window.__quieto = v => { quieto = v ? [real(), dreal()] : null; };
  performance.now = () => (quieto ? quieto[0] : real()); Date.now = () => (quieto ? quieto[1] : dreal()); Math.random = () => (quieto ? (s = (s * 16807) % 2147483647) / 2147483647 : azar());
  const cola = new Map(), nativo = window.requestAnimationFrame.bind(window), cancela = window.cancelAnimationFrame.bind(window); let id = 0, libre = true;
  window.requestAnimationFrame = f => { if (libre) return nativo(f); cola.set(++id, f); return -id; }; window.cancelAnimationFrame = i => { if (i < 0) cola.delete(-i); else cancela(i); };
  window.__a_mano = () => { libre = false; }; window.__pasos = async (n, alFinal) => { let r; for (let k = 0; k < n; k++) { s = 1; const l = [...cola.values()]; cola.clear(); for (const f of l) f(performance.now()); if (k === n - 1) r = alFinal?.(); await new Promise(q => setTimeout(q, 0)); } return r; };
}, nivel);
await page.goto(`${S.url}/index.html?intro=0`, { waitUntil: 'commit' });
await page.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 200000 }); await page.evaluate(() => window.Malkevnia.preparada); await page.evaluate(() => window.__a_mano()); await page.waitForTimeout(200);
await page.evaluate(() => document.querySelector('#go').click()); await page.evaluate(() => window.__pasos(4));
console.log(seg(), 'a bordo,', nivel, '·', await page.evaluate(() => window.Malkevnia.renderer.info.programs.length), 'programas');
await page.evaluate(() => {
  const M = window.Malkevnia, r = M.renderer, T = M.THREE, p = M.extensiones.iluminacion.pipeline, med = new Float32Array(65536); for (let i = 0; i < 65536; i++) med[i] = T.DataUtils.fromHalfFloat(i);
  const pinta = r.render, hdr = { ultimo: null }; r.render = function (s, c) { pinta.call(this, s, c); const rt = r.getRenderTarget(); if (rt?.texture?.name === 'ilum.hdr' && s === M.scene) { const px = new Uint16Array(rt.width * rt.height * 4); r.readRenderTargetPixels(rt, 0, 0, rt.width, rt.height, px); hdr.ultimo = { px, W: rt.width, H: rt.height }; } };
  const G = r.getContext(), F = {}, retener = () => { for (const q of r.info.programs) if (!q.__mio) { q.__mio = 1; q.usedTimes++; } };      // que no se tiren al soltar el último material: se vuelven a usar

  const foto = n => { G.bindFramebuffer(G.READ_FRAMEBUFFER, null); const W = G.drawingBufferWidth, H = G.drawingBufferHeight, px = new Uint8Array(W * H * 4); G.readPixels(0, 0, W, H, G.RGBA, G.UNSIGNED_BYTE, px); r.resetState(); F[n] = { px, W, H, hdr: hdr.ultimo }; };
  const dif = (x, y) => {
    const A = F[x], B = F[y], o = { max: 0, n0: 0, n2: 0, n8: 0 }; for (let i = 0; i < A.px.length; i += 4) { const d = Math.max(Math.abs(A.px[i] - B.px[i]), Math.abs(A.px[i + 1] - B.px[i + 1]), Math.abs(A.px[i + 2] - B.px[i + 2])); if (d) o.n0++; if (d > 2) o.n2++; if (d > 8) o.n8++; if (d > o.max) o.max = d; }
    if (A.hdr && B.hdr) { let m = 0, k = 0, h1 = 0, h5 = 0; for (let i = 0; i < A.hdr.px.length; i += 4) { let e = 0; for (let c = 0; c < 3; c++) { const u = med[A.hdr.px[i + c]], v = med[B.hdr.px[i + c]]; if (u !== v) { const q = Math.abs(u - v) / (Math.max(u, v) + .02); if (!(q <= e)) e = q; } } if (e > .01) h1++; if (e > .05) h5++; if (e > m) { m = e; k = i / 4; } } o.hdr = { max: +m.toFixed(4), n1: h1, n5: h5, en: [k % A.hdr.W, A.hdr.H - 1 - Math.floor(k / A.hdr.W)] }; }
    return o;
  };
  const png = n => { const { px, W, H } = F[n], c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; g.putImageData(im, 0, 0); return c.toDataURL('image/png').slice(22); };
  window.__iguala = async ([x, z, yaw, pitch]) => {
    window.__quieto(false); M.teleport(x, z, yaw); M.player.pitch = pitch; await window.__pasos(5); for (let k = 0; k < 60 && p.motor.reflejos.pendientes; k++) await window.__pasos(1);      // fotos de reflejo a medio hacer: cambiarían de una foto a otra
    window.__quieto(true); await window.__pasos(9); await window.__pasos(1, () => foto('a1')); await window.__pasos(1, () => foto('a2'));
    retener(); const n = p.motor.juntar(false); await window.__pasos(2, () => foto('b')); retener(); p.motor.juntar(true); await window.__pasos(2, () => foto('a3'));
    return { n, control: dif('a1', 'a2'), vuelta: dif('a2', 'a3'), cambio: dif('a3', 'b') };
  };
  window.__png = png;
});
const salas = op('salas', ''), giros = op('giros', '0,90,180,270').split(',').map(Number), V = +op('vistas', 1);
const L = await page.evaluate(() => window.Malkevnia.layout.rooms.map(r => ({ id: r.id, x: r.spawn.x, z: r.spawn.z, yaw: r.spawn.yaw, c: [r.x + r.width / 2, r.z + r.depth / 2] })));
let malas = 0; const tot = { n0: 0, n2: 0, n8: 0, max: 0, hdr: 0 };
for (const s of L) {
  if (salas && !salas.split(',').includes(s.id)) continue;
  const pts = [[s.x, s.z]]; for (let v = 1; v < V; v++) pts.push([s.x + (s.c[0] - s.x) * v / V, s.z + (s.c[1] - s.z) * v / V]);
  for (const [i, [x, z]] of pts.entries()) for (const g of giros) {
    const q = await page.evaluate(v => window.__iguala(v), [x, z, s.yaw + g * Math.PI / 180, [0, -.35, .3, -.1][(i + g / 90) & 3]]), c = q.cambio, r = q.control, mal = c.n8 > r.n8 + q.vuelta.n8 + 3 || c.max > 24 && c.max > r.max + 8;
    if (mal) malas++; tot.n0 += c.n0; tot.n2 += c.n2; tot.n8 += c.n8; tot.max = Math.max(tot.max, c.max); tot.hdr = Math.max(tot.hdr, c.hdr?.max || 0);
    const pon = o => `máx ${String(o.max).padStart(3)} · ≠ ${String(o.n0).padStart(6)} · >2 ${String(o.n2).padStart(5)} · >8 ${String(o.n8).padStart(4)}` + (o.hdr ? ` · HDR máx ${(o.hdr.max * 100).toFixed(1)} % >1 % ${o.hdr.n1} >5 % ${o.hdr.n5} (${o.hdr.en})` : '');
    console.log(`${seg()} ${s.id.padEnd(12)}${i} ${String(g).padStart(3)}°  ${q.n} mat. ${mal ? 'DISTINTA' : 'igual   '} | ${pon(c)} || ruido: máx ${r.max} >2 ${r.n2}, vuelta: máx ${q.vuelta.max} >2 ${q.vuelta.n2}`);
    if (FOTOS && (mal || a.includes('--todas'))) for (const n of ['a3', 'b']) fs.writeFileSync(`${FOTOS}/${nivel}-${s.id}-${i}-${g}-${n === 'b' ? 'separados' : 'juntos'}.png`, Buffer.from(await page.evaluate(n => window.__png(n), n), 'base64'));
  }
}
console.log(seg(), nivel, malas ? malas + ' VISTAS DISTINTAS' : 'todas iguales', JSON.stringify(tot)); for (const t of avisos.keys()) console.log('AVISO', t);
await nav.close(); S.cerrar();
