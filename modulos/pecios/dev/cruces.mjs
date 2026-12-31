#!/usr/bin/env node
// cruces.mjs · Dos piezas puestas casi en el mismo sitio que se cruzan: a ratos asoma una y a ratos la otra, y queda una raya, un borde a dientes o un canto a mordiscos. Sin abrir el navegador.
// Uso, desde modulos/pecios: node dev/cruces.mjs rodeo.js ../historia/sitios/lumen.js …     [HUECO=0.006] lo más separadas que pueden ir, en metros   [PASO=0.06] un punto cada tantos metros   [MIN=3] cuántas veces tiene que asomar cada una   [TOPE=25] parejas por sitio
// [SIN='casco|marco'] líneas que no interesan   [GUION=/tmp/%.js] escribe los pasos para fotografiar cada pareja de cerca con pruebas/foto.cjs de modulos/historia, uno por pareja y en el mismo orden
// Reparte puntos por todas las piezas, mira desde un poco más afuera qué hay primero y qué justo detrás, y se queda con las parejas en las que unas veces gana una y otras la otra, si desde ahí hay aire por delante.
// Avisos falsos que se miran y se dejan: dos fondos del mismo color detrás de un forro, nieve sobre un camino, un listón que apoya en su pared. Muchos puntos no quiere decir que se note: hay que ver la foto.
import { existsSync, writeFileSync } from 'node:fs'; import { basename } from 'node:path'; import { pathToFileURL } from 'node:url';
const DE = [process.env.TALLER, '/tmp/taller', '/mnt/project-files'].find(c => c && existsSync(c + '/modulos/historia/pruebas/reves/taller.mjs')); process.env.TALLER = '/tmp/taller-cruces';
const { construye, THREE } = await import(pathToFileURL(DE + '/modulos/historia/pruebas/reves/taller.mjs').href), { Bvh } = await import(pathToFileURL(DE + '/modulos/historia/motor/bvh.js').href);
const E = process.env, PASO = +E.PASO || .06, HUECO = +E.HUECO || .006, MIN = +E.MIN || 3, TOPE = +E.TOPE || 25, SIN = E.SIN ? new RegExp(E.SIN) : null, V = THREE.Vector3, r3 = c => +c.toFixed(3);
const linea = p => p.de.map(x => x.replace(/^(historia|pecios|ciudades)\//, '')).filter(x => !/^obra\.js|cruces\.mjs/.test(x)).slice(0, 2).join(' < '), color = p => String(p.mt?.color?.getHexString?.() || p.mt?.color || p.mt?.base || p.mt?.tipo || '').replace(/\s+/g, ' ').slice(0, 24);
for (const f of process.argv.slice(2)) {
  const t0 = Date.now(), { piezas } = await construye(f), tri = [], de = [], v = new V(), A = new V(), B = new V(), C = new V(), n = new V(), m = new V(), R = new Map(); let puntos = 0, sem = 1; const az = () => (sem = sem * 16807 % 2147483647) / 2147483647;
  piezas.forEach((p, k) => { const P = p.geo?.attributes?.position; if (!P || p.doble || p.mt?.invisible) return; const I = p.geo.index?.array, N = I ? I.length : P.count; for (let j = 0; j < N; j++) { v.fromBufferAttribute(P, I ? I[j] : j).applyMatrix4(p.M); tri.push(v.x, v.y, v.z); if (j % 3 === 0) de.push(k); } });
  const T = new Float32Array(tri), b = new Bvh(T), normal = (i, s) => { const q = i * 9; A.fromArray(T, q); B.fromArray(T, q + 3).sub(A); C.fromArray(T, q + 6).sub(A); s.crossVectors(B, C); const l = s.length(); s.divideScalar(l || 1); return l / 2; };
  // ¿hay aire por delante? De diez miradas hacia fuera, cuatro tienen que llegar a 45 cm
  const alAire = (x, y, z) => { let libres = 0; for (let h = 0; h < 10; h++) { let a, c, d, l; do { a = az() * 2 - 1; c = az() * 2 - 1; d = az() * 2 - 1; l = Math.hypot(a, c, d); } while (l > 1 || l < .1); a = a / l + n.x * 1.05; c = c / l + n.y * 1.05; d = d / l + n.z * 1.05; l = Math.hypot(a, c, d); if (b.rayo(x + n.x * .02, y + n.y * .02, z + n.z * .02, a / l, c / l, d / l, .45) < 0) libres++; } return libres > 3; };
  for (let i = 0; i < de.length; i++) {
    const area = normal(i, n), q = i * 9; if (area < 1e-5) continue; let cuantos = area / PASO ** 2; cuantos = Math.min(4000, Math.floor(cuantos) + (az() < cuantos % 1 ? 1 : 0));
    for (let k = 0; k < cuantos; k++) {
      let u = az(), w = az(); if (u + w > 1) { u = 1 - u; w = 1 - w; } puntos++; const o = [0, 1, 2].map(e => T[q + e] + (T[q + 3 + e] - T[q + e]) * u + (T[q + 6 + e] - T[q + e]) * w + n.getComponent(e) * HUECO * 1.5);
      const t1 = b.rayo(...o, -n.x, -n.y, -n.z, HUECO * 3); if (t1 < 0) continue; const i1 = b.i, x = o[0] - n.x * t1, y = o[1] - n.y * t1, z = o[2] - n.z * t1, t2 = b.rayo(x - n.x * 2e-5, y - n.y * 2e-5, z - n.z * 2e-5, -n.x, -n.y, -n.z, HUECO); if (t2 < 0) continue;
      const i2 = b.i, a1 = de[i1], a2 = de[i2]; if (a1 === a2) continue; normal(i1, m); if (m.dot(n) < .85) continue; normal(i2, m); if (m.dot(n) < .85 || !alAire(x, y, z)) continue;
      const g = a1 < a2 ? 0 : 1, [p, s] = g ? [a2, a1] : [a1, a2], c = p + ',' + s; let r = R.get(c); if (!r) R.set(c, r = { p: piezas[p], s: piezas[s], n: [0, 0], en: null, hondo: 0 }); r.n[g]++; r.hondo = Math.max(r.hondo, t2); r.en ||= [x, y, z, n.x, n.y, n.z].map(r3);
    }
  }
  const L = [...R.values()].filter(r => Math.min(...r.n) >= MIN && !(SIN && SIN.test(linea(r.p) + ' ' + linea(r.s)))).sort((a, c) => Math.min(...c.n) - Math.min(...a.n)), sale = L.slice(0, TOPE), id = basename(f, '.js');
  console.log(`${id}: ${piezas.length} piezas, ${puntos} puntos, ${R.size} parejas pegadas, ${L.length} se cruzan · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  sale.forEach((r, k) => console.log(`${String(k + 1).padStart(3, '0')} ${r.n.join('/')} puntos, hasta ${(r.hondo * 1e3).toFixed(1)} mm · ${r.p.id || '-'} · en ${r.en.slice(0, 3).join(' ')} mirando a ${r.en.slice(3).join(' ')} · ${linea(r.p)} ${color(r.p)} ✕ ${linea(r.s)} ${color(r.s)}`));
  if (E.GUION) {
    const pasos = sale.map((r, k) => { const [x, y, z, a, c, d] = r.en, l = 1.2, e = [x + a * l, y + c * l, z + d * l], q = [-a, -c, -d]; return `---\n// ${String(k + 1).padStart(3, '0')}\nreturn await mira([${e.map(r3)}], [${q}]);\n`; });
    writeFileSync(E.GUION.replace('%', id), `// prep\nconst m = window.motor || sitio.motor; m.capitan.calma = true; (m.hud.raiz || document.querySelector('.hud'))?.style.setProperty('visibility', 'hidden');\nwindow.mira = async (e, d) => { const w = Math.atan2(-d[0], -d[2]), p = Math.atan2(d[1], Math.hypot(d[0], d[2])); for (const n of [30, 2]) { sitio.poner(e[0], e[1] - 1.65, e[2], w, p); m.capitan.pitch = p; for (let k = 0; k < n; k++) m.avanzar(1 / 60, false); } sitio.pintar(); return sitio.estado().zona; };\nreturn 1;\n` + pasos.join(''));
  }
}
process.exit(0);
