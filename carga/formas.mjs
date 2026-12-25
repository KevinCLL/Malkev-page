// ¿Sale la caja redonda de unificada/formas.js idéntica a la de three, y las copias, iguales? Bit a bit, con las de la nave y al azar.
//   node carga/formas.mjs <formas.js> <carpeta de three> [lista.json de formas de la nave] [al azar]
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const [, yo, formas, three, lista, azar = '20000', modo] = process.argv, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'formas-')), deThree = pathToFileURL(path.resolve(three, 'build/three.module.js')).href;
const copia = (nombre, f) => { const x = path.join(tmp, nombre); fs.writeFileSync(x, fs.readFileSync(f, 'utf8').replace(/from 'three'/g, `from '${deThree}'`)); return pathToFileURL(x).href; };
const T = await import(deThree), R = (await import(copia('redonda.mjs', path.resolve(three, 'examples/jsm/geometries/RoundedBoxGeometry.js')))).RoundedBoxGeometry, deAntes = T.BufferGeometry.prototype.clone;
const L = lista && lista !== '-' ? JSON.parse(fs.readFileSync(lista, 'utf8')) : [], args = a => a.map(v => Array.isArray(v) ? v.map(([x, y]) => new T.Vector2(x, y)) : v === null ? undefined : v);
if (modo === 'antes' || modo === 'ahora') { // solo cronómetro
  const N = modo === 'ahora' ? (await import(copia('formas.mjs', formas))).RoundedBoxGeometry : R; let r = 0, c = 0;
  for (const [k, a] of L) { const v = args(a), t0 = performance.now(), g = k === 'RoundedBoxGeometry' ? new N(...v) : new T[k](...v), t1 = performance.now(); g.clone(); c += performance.now() - t1; if (k === 'RoundedBoxGeometry') r += t1 - t0; }
  console.log(JSON.stringify([r, c])); process.exit(0);
}
const N = (await import(copia('formas.mjs', formas))).RoundedBoxGeometry, deAhora = T.BufferGeometry.prototype.clone, bits = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
function igual(a, b, ruta = '') {
  const mal = [], di = (q, x, y) => mal.push(`${ruta}${q}: ${x} ≠ ${y}`), J = JSON.stringify;
  for (const k of ['type', 'name', 'morphTargetsRelative']) if (a[k] !== b[k]) di(k, a[k], b[k]);
  for (const k of ['parameters', 'groups', 'drawRange', 'boundingBox', 'boundingSphere', 'userData']) if (J(a[k]) !== J(b[k])) di(k, J(a[k])?.slice(0, 200), J(b[k])?.slice(0, 200));
  if (Object.keys(a.attributes).join() !== Object.keys(b.attributes).join()) di('atributos', Object.keys(a.attributes), Object.keys(b.attributes));
  for (const [k, x, y] of [['index', a.index, b.index], ...Object.keys(a.attributes).map(k => [k, a.attributes[k], b.attributes[k]])]) {
    if (!x !== !y) { di(k, !!x, !!y); continue; } if (!x) continue;
    if (x.array.constructor !== y.array.constructor || x.itemSize !== y.itemSize || x.normalized !== y.normalized || x.count !== y.count || x.usage !== y.usage || x.gpuType !== y.gpuType) { di(k, `${x.array.constructor.name} ${x.itemSize} ${x.count}`, `${y.array.constructor.name} ${y.itemSize} ${y.count}`); continue; }
    if (!bits(x.array).equals(bits(y.array))) { const i = x.array.findIndex((v, i) => !Object.is(v, y.array[i])); di(k, `[${i}] ${x.array[i]}`, y.array[i]); }
  }
  return mal;
}
let n = 0, malas = 0; const visto = new Set();
function prueba(k, a) {
  n++; const v = args(a), redonda = k === 'RoundedBoxGeometry', A = redonda ? new R(...v) : new T[k](...v), B = redonda ? new N(...v) : A, mal = redonda ? igual(A, B) : [];
  if (redonda && !(B instanceof T.BoxGeometry && B.constructor.name === k)) mal.push('clase');
  if (n % 3 === 0) { A.computeBoundingBox(); B.computeBoundingBox(); } if (n % 5 === 0) { A.computeBoundingSphere(); B.computeBoundingSphere(); } A.name = B.name = n % 7 ? '' : 'pieza'; if (n % 4 === 0) { A.setDrawRange(0, 6); B.setDrawRange(0, 6); }
  const ca = deAntes.call(A), cb = deAhora.call(B); mal.push(...igual(ca, cb, 'copia · ')); if (cb.constructor !== B.constructor || cb.uuid === B.uuid || cb.id === B.id) mal.push('la copia no es otra');
  if (mal.length) { malas++; if (!visto.has(k)) { visto.add(k); console.log('✗', k, JSON.stringify(a).slice(0, 160), '\n   ', mal.slice(0, 4).join('\n    ')); } }
}
for (const [k, a] of L) prueba(k, a);
if (L.length) console.log(`las ${n} formas de la nave: ${malas} distintas`); let total = malas; n = 0; malas = 0; visto.clear();
const r = Math.random, e = (a, b) => a + Math.floor(r() * (b - a + 1)), d = (a, b) => a + r() * (b - a), raro = (v, ...o) => r() < .06 ? o[e(0, o.length - 1)] : v, TAU = Math.PI * 2;
const alAzar = {
  RoundedBoxGeometry: () => [d(.01, 4), d(.01, 4), d(.01, 4), raro(e(1, 5), 0, 1.5), raro(d(.0001, .3), 0, 9)].slice(0, raro(5, 0, 3, 4)),
  BoxGeometry: () => [d(.001, 9), d(.001, 9), d(.001, 9), e(1, 4), e(1, 4), e(1, 4)], PlaneGeometry: () => [d(.1, 9), d(.1, 9), e(1, 9), e(1, 9)], CircleGeometry: () => [d(.1, 3), e(3, 50)], RingGeometry: () => [d(.1, 1), d(1, 3), e(3, 40), e(1, 3)],
  SphereGeometry: () => [d(.1, 9), e(3, 30), e(2, 20)], CylinderGeometry: () => [d(0, 3), d(0, 3), d(.1, 5), e(3, 40), e(1, 4), r() < .5], ConeGeometry: () => [d(.1, 3), d(.1, 5), e(3, 40)], CapsuleGeometry: () => [d(.1, 1), d(.1, 2), e(2, 6), e(4, 20)],
  TorusGeometry: () => [d(.1, 5), d(.01, 1), e(3, 20), e(3, 60)], TorusKnotGeometry: () => [d(.1, 2), d(.01, .4), e(20, 60), e(3, 9)], LatheGeometry: () => [Array.from({ length: e(2, 12) }, (_, i) => [d(0, 2), i * .1]), e(3, 40)],
  IcosahedronGeometry: () => [d(.1, 4), e(0, 5)], OctahedronGeometry: () => [d(.1, 4), e(0, 5)], TetrahedronGeometry: () => [d(.1, 4), e(0, 3)], DodecahedronGeometry: () => [d(.1, 4), e(0, 3)],
}, K = Object.keys(alAzar);
for (let i = 0; i < +azar; i++) { const k = i % 2 ? 'RoundedBoxGeometry' : K[(i >> 1) % K.length]; prueba(k, alAzar[k]()); }
console.log(`${n} al azar: ${malas} distintas`); total += malas;
// las que se montan con una figura, y las que no están en la lista: clase propia, instancias, una geometría suelta
const figura = new T.Shape([new T.Vector2(0, 0), new T.Vector2(1, 0), new T.Vector2(.5, 1)]), otras = [new T.ExtrudeGeometry(figura, { depth: .2, bevelSize: .02 }), new T.ShapeGeometry(figura), new T.BoxGeometry(1, 2, 3).toNonIndexed(), new T.InstancedBufferGeometry().copy(new T.BoxGeometry()), new T.EdgesGeometry(new T.BoxGeometry()), new T.TubeGeometry(new T.LineCurve3(new T.Vector3(), new T.Vector3(0, 1, 0)), 4, .1)];
otras[3].instanceCount = 7; otras[2].morphAttributes.position = [otras[2].attributes.position.clone()];
for (const g of otras) { const a = deAntes.call(g), b = deAhora.call(g), mal = igual(a, b, g.type + ' · '); if (a.constructor !== b.constructor || a.instanceCount !== b.instanceCount || a.isInstancedBufferGeometry !== b.isInstancedBufferGeometry || a.morphAttributes.position?.length !== b.morphAttributes.position?.length) mal.push('no es lo mismo'); if (mal.length) { total++; console.log('✗', mal.join('\n   ')); } }
if (L.length) { const m = { antes: [], ahora: [] }; for (let v = 0; v < 5; v++) for (const k in m) m[k].push(JSON.parse(spawnSync(process.execPath, [yo, formas, three, lista, azar, k], { encoding: 'utf8' }).stdout)); const med = l => [...l].sort((a, b) => a - b)[l.length >> 1].toFixed(1); for (const [i, q] of ['cajas redondas', 'copiar una vez cada forma'].entries()) console.log(`  ${q}: ${med(m.antes.map(x => x[i]))} → ${med(m.ahora.map(x => x[i]))} ms`); }
fs.rmSync(tmp, { recursive: true, force: true }); console.log(total ? `${total} fallos` : 'todo igual'); process.exit(total ? 1 : 0);
