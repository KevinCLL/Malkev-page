// node dev/huella.mjs [--contra carpeta] [tipos|todos] [semillas] [niveles] : una huella de cada mundo (geometría, matrices, texturas, uniforms y ficha), sin navegador.
// Con --contra compara con otra copia del módulo y dice en qué mundos cambia algo. Con --pasos mira además cuánto dura el rato más largo sin respirar (generatePlanetPorPasos).
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os'; import { pathToFileURL, fileURLToPath } from 'node:url';
const AQUI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), a = process.argv.slice(2), saca = (k, v) => { const i = a.indexOf(k); if (i < 0) return null; const r = a.splice(i, v ? 2 : 1); return v ? r[1] : true; };
const contra = saca('--contra', 1), pasos = saca('--pasos'), [tipos = 'todos', semillas = 'a1,b2,c3,d4,e5,f6', niveles = 'alta,media,baja'] = a;
const traer = (dir) => import(pathToFileURL(path.join(dir, 'mundos-exoticos.js')).href);
const H = () => { let h = 2166136261; const n = (x) => { h ^= x; h = Math.imul(h, 16777619); }; return { bytes(b) { const u = new Uint8Array(b.buffer, b.byteOffset, b.byteLength); for (let i = 0; i < u.length; i++) n(u[i]); n(u.length); }, txt(s) { for (let i = 0; i < s.length; i++) n(s.charCodeAt(i)); }, fin: () => (h >>> 0).toString(36) }; };
const plano = (v, d = 0) => (v == null || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean' ? String(v) : ArrayBuffer.isView(v) ? Array.from(v).join() : v.isTexture ? `tex${v.image?.width}x${v.image?.height}` : v.toArray ? v.toArray().join() : Array.isArray(v) ? '[' + v.map((x) => plano(x, d + 1)).join() + ']' : d > 3 ? '…' : '{' + Object.keys(v).sort().map((k) => k + ':' + plano(v[k], d + 1)).join() + '}');
export function huella(m) {
  const R = {}, pon = (k, f) => { const h = H(); f(h); R[k] = h.fin(); }; m.update?.(1.7); m.group.updateMatrixWorld(true); let n = 0;
  pon('ficha', (h) => h.txt(plano(m.meta)));
  m.group.traverse((o) => { const k = `${o.name || o.type}#${n++}`; pon(k, (h) => { h.txt(o.matrixWorld.elements.map((x) => x.toFixed(6)).join()); if (o.instanceMatrix) h.bytes(o.instanceMatrix.array); if (o.geometry) { for (const q of Object.keys(o.geometry.attributes).sort()) { h.txt(q); h.bytes((o.geometry.attributes[q].array || o.geometry.attributes[q].data.array)); } if (o.geometry.index) h.bytes(o.geometry.index.array); }
    for (const mat of [].concat(o.material || [])) for (const [q, u] of Object.entries(mat.uniforms || {}).sort((x, y) => (x[0] < y[0] ? -1 : 1))) { h.txt(q + plano(u.value)); if (u.value?.isTexture && u.value.image?.data) h.bytes(u.value.image.data); } }); });
  return R;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const A = await traer(AQUI), B = contra ? await traer(path.resolve(contra)) : null, T = tipos === 'todos' ? Object.keys(A.EXOTIC_TYPES) : tipos.split(','); let mal = 0, n = 0; const L = [];
  for (const t of T) for (const s of semillas.split(',')) for (const d of niveles.split(',')) {
    const o = { tipo: t, detail: d }, a = A.generatePlanet(s, o); n++;
    if (B) { const x = huella(a), y = huella(B.generatePlanet(s, o)), dif = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => x[k] !== y[k]); if (dif.length) { mal++; console.log(`✗ ${t} ${s} ${d}: ${dif.slice(0, 6).join(', ')}`); } }
    if (pasos && d === 'alta') { let peor = 0, antes = '', donde = '', tot = 0, p, t0 = performance.now(); const g = A.pasosDe(s, o); do { p = g.next(); const x = performance.now(), ms = x - t0; tot += ms; if (ms > peor) { peor = ms; donde = `${antes || 'principio'} → ${p.done ? 'fin' : p.value || '·'}`; } antes = p.done ? '' : p.value || '·'; t0 = performance.now(); } while (!p.done); L.push([peor, `${peor.toFixed(1).padStart(6)} ms seguidos de ${tot.toFixed(0).padStart(4)} · ${t} ${s} · ${donde}`]); }
  }
  if (B) console.log(`${n} mundos comparados, ${mal} distintos`); for (const [, x] of L.sort((a, b) => b[0] - a[0]).slice(0, 26)) console.log(x);
}
