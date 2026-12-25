// ¿Montan lo mismo dos copias del módulo? node iguales.mjs <A> <B> 100: los destinos y cien semillas más. Compara los datos de cada una y, pieza a pieza, sitios, geometrías, copias y variables de sombreador.
// A y B son carpetas de modulos/, o carpetas `modulos` enteras, para comparar también los planetas y los mundos exóticos que lleva cada una. EXO=1: con los mundos exóticos registrados, como en la nave (con carpetas enteras, siempre).
import { registerHooks } from 'node:module'; import { pathToFileURL } from 'node:url'; import path from 'node:path'; import fs from 'node:fs';
const T3 = pathToFileURL(path.resolve('node_modules/three/build/three.module.js')).href; registerHooks({ resolve: (s, c, n) => (s === 'three' ? { url: T3, shortCircuit: true } : n(s, c)) });
const [a, b, n = 100] = process.argv.slice(2), trae = (...f) => import(pathToFileURL(path.resolve(...f)).href), entera = (m) => fs.existsSync(path.join(m, 'sistemas-estelares')), cual = (m) => entera(m) ? path.join(m, 'sistemas-estelares') : path.join('modulos', m);
const A = await trae(cual(a), 'sistemas-estelares.js'), B = await trae(cual(b), 'sistemas-estelares.js');
for (const m of new Set([a, b].map((m) => entera(m) ? m : 'modulos'))) if (process.env.EXO || m !== 'modulos') (await trae(m, 'planetas-procedurales/planetas.js')).registerPlanetTypes((await trae(m, 'mundos-exoticos/mundos-exoticos.js')).REGISTRO_EXOTICOS);
const THREE = await import('three'); const { DESTINOS } = await trae(cual(a), 'destinos.js');
const semillas = [...DESTINOS.map((d) => d.semilla), 'kintar', 'siyaurges', ...Array.from({ length: +n }, (_, i) => 'igual-' + i)];
let malDatos = 0, malPiezas = 0, piezas = 0, vert = 0, dmax = 0, dn = 0, casos = 0; const pocos = [];
const ficha = (g) => { const l = []; g.traverse((o) => { o.updateMatrix(); l.push(o); }); return l; };
const unif = (u) => JSON.stringify(Object.entries(u || {}).map(([k, v]) => { v = v?.value; return [k, v == null || typeof v === 'number' || typeof v === 'boolean' ? v : v.isTexture ? 'textura' : Array.isArray(v) ? v.map((x) => x?.isTexture ? 'textura ' + [...(x.image?.data || [])].reduce((h, q) => (h * 31 + q * 1000) % 1e9, 7) : x?.toArray?.() ?? x) : v.toArray?.() ?? String(v)]; }));
for (const s of semillas) {
  const ea = A.generateSystem(s), eb = B.generateSystem(s); if (JSON.stringify(ea) !== JSON.stringify(eb)) { malDatos++; continue; }
  const o = (spec) => ({ detail: 'media', planetDetail: process.env.PLANETAS || 'baja', timeScale: 2, viewportHeight: 1440, cielo: { value: null } });
  const azar = Math.random; let q = 1; const semilla = () => { q = 1; Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647; };
  semilla(); const x = A.buildSystem(ea, o()), fx = A.createBackdrop(ea, { stars: 7000 }); semilla(); const y = B.buildSystem(eb, o()), fy = B.createBackdrop(eb, { stars: 7000 }); Math.random = azar; casos++;
  const cam = new THREE.PerspectiveCamera(50, 1.7, 0.1, 1e5); cam.position.set(3, 40, 90); cam.updateMatrixWorld(); for (let k = 0; k < 3; k++) { x.update(1 / 60, cam); y.update(1 / 60, cam); }
  for (const [g, h] of [[x.group, y.group], [fx.group, fy.group]]) {
    const l = ficha(g), m = ficha(h); if (l.length !== m.length) { malPiezas++; pocos.push(`${s}: ${l.length} piezas y ${m.length}`); continue; }
    l.forEach((p, i) => { const r = m[i]; piezas++; const mal = (q) => { malPiezas++; if (pocos.length < 12) pocos.push(`${s} ${p.type} ${p.name || p.parent?.name}: ${q}`); };
      if (p.type !== r.type || p.name !== r.name || p.visible !== r.visible || p.renderOrder !== r.renderOrder) return mal('tipo, nombre, orden o visible');
      const hill = p.geometry?.type === 'SphereGeometry' && r.geometry?.type === 'SphereGeometry' && p.geometry.parameters.radius !== r.geometry.parameters.radius ? p.geometry.parameters.radius / r.geometry.parameters.radius : 1;
      for (let k = 0; k < 16; k++) { const e = r.matrix.elements[k] / (k < 12 && k % 4 < 3 ? hill : 1); if (Math.abs(p.matrix.elements[k] - e) > 1e-6 * Math.max(1, Math.abs(e))) return mal(`sitio (${k}: ${p.matrix.elements[k]} y ${e})`); }
      if (p.geometry) { const G = p.geometry.attributes, H = r.geometry.attributes; if (Object.keys(G).join() !== Object.keys(H).join()) return mal('atributos'); if ((p.geometry.index?.count ?? 0) !== (r.geometry.index?.count ?? 0)) return mal('índice');
        for (const k in G) { const u = G[k].array, v = H[k].array; if (u.length !== v.length) return mal(`${k}: ${u.length} y ${v.length}`); vert += u.length; const f = k === 'position' ? hill : 1; for (let j = 0; j < u.length; j++) { const d = Math.abs(u[j] - v[j] * f); if (k === 'normal') { if (d > dn) dn = d; if (d > 0.01) return mal(`normal ${d}`); } else { if (d > dmax) dmax = d; if (d > 2e-6 * Math.max(1, Math.abs(u[j]))) return mal(`${k}[${j}] ${u[j]} y ${v[j] * f}`); } } }
        const I = p.geometry.index?.array, J = r.geometry.index?.array; if (I) for (let j = 0; j < I.length; j++) if (I[j] !== J[j]) return mal('índice distinto'); }
      const mp = [p.material].flat()[0], mr = [r.material].flat()[0]; if (mp && (mp.type !== mr.type || mp.fragmentShader?.replace(/\s+/g, ' ') !== mr.fragmentShader?.replace(/\s+/g, ' ') || mp.vertexShader !== mr.vertexShader || unif(mp.uniforms) !== unif(mr.uniforms) || String(mp.color?.getHex()) !== String(mr.color?.getHex()) || mp.opacity !== mr.opacity)) { const U = JSON.parse(unif(mp.uniforms)), V = JSON.parse(unif(mr.uniforms)); return mal('material: ' + (U.filter((w, z) => JSON.stringify(w) !== JSON.stringify(V[z])).map((w) => w[0]).join(' ') || 'otra cosa')); }
      if (p.isInstancedMesh) { if (p.count !== r.count) return mal('cuántas'); const u = p.instanceMatrix.array, v = r.instanceMatrix.array; for (let j = 0; j < u.length; j++) if (Math.abs(u[j] - v[j]) > 1e-5 * Math.max(1, Math.abs(u[j]))) return mal('copias'); }
    });
  }
  if (JSON.stringify(x.bodies.map((q) => [q.id, q.nombre, q.radio, q.position.toArray()])) !== JSON.stringify(y.bodies.map((q) => [q.id, q.nombre, q.radio, q.position.toArray()]))) { malPiezas++; pocos.push(s + ': cuerpos'); }
  x.dispose(); y.dispose(); fx.dispose(); fy.dispose();
}
console.log(`${semillas.length} semillas: ${malDatos} con datos distintos · ${casos} montadas, ${piezas} piezas, ${(vert / 1e6).toFixed(1)} M de números: ${malPiezas} distintas · mayor diferencia ${dmax.toExponential(1)}, en normales ${dn.toExponential(1)}`); for (const p of pocos) console.log('  ', p);
