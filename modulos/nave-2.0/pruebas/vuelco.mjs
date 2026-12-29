// vuelco.mjs · Qué ha crecido entre dos vuelcos de memoria (los de entera.cjs con VUELCO=carpeta).   node --max-old-space-size=8000 vuelco.mjs ANTES.heapsnapshot DESPUES.heapsnapshot
//   Lo suma por clase de cosa y dice, de lo más gordo que solo está en el segundo, quién lo sujeta.
import fs from 'node:fs';
const lee = f => {
  // los números van en un solo trozo enorme: se leen a mano para no pasar por JSON
  const t = fs.readFileSync(f), saca = (k, C) => { const i = t.indexOf(`"${k}":[`) + k.length + 4, o = []; let n = 0, hay = false; for (let j = i; ; j++) { const c = t[j]; if (c >= 48 && c <= 57) { n = n * 10 + c - 48; hay = true; } else { if (hay) o.push(n); n = 0; hay = false; if (c === 93) break; } } return C.from(o); };
  const m = JSON.parse(t.subarray(t.indexOf('"meta":') + 7, t.indexOf('"node_count"')).toString().replace(/,\s*$/, '')), si = t.lastIndexOf('"strings":['), S = JSON.parse(t.subarray(si + 10, t.lastIndexOf(']') + 1).toString()), N = saca('nodes', Float64Array), E = saca('edges', Float64Array);
  return { N, E, S, nf: m.node_fields, ef: m.edge_fields, nt: m.node_types[0], et: m.edge_types[0] };
};
const [A, B] = process.argv.slice(2).map(lee), W = A.nf.length, I = Object.fromEntries(A.nf.map((k, i) => [k, i])), EI = Object.fromEntries(A.ef.map((k, i) => [k, i])), EW = A.ef.length;
const suma = X => { const o = {}; for (let i = 0; i < X.N.length; i += W) { const t = X.nt[X.N[i + I.type]], n = X.S[X.N[i + I.name]], k = t === 'object' || t === 'native' ? t + ' ' + n.slice(0, 50) : t, q = o[k] ||= [0, 0]; q[0]++; q[1] += X.N[i + I.self_size]; } return o; };
const a = suma(A), b = suma(B), d = Object.keys(b).map(k => [k, b[k][0] - (a[k]?.[0] || 0), (b[k][1] - (a[k]?.[1] || 0)) / 1e6]).sort((x, y) => Math.abs(y[2]) - Math.abs(x[2])); console.log('clase · cuántos más · MB más'); for (const x of d.slice(0, 22)) console.log('  ', x[0], x[1], x[2].toFixed(2));
// quién sujeta lo nuevo más gordo
const viejos = new Set(); for (let i = 0; i < A.N.length; i += W) viejos.add(A.N[i + I.id]); const padre = new Int32Array(B.N.length / W).fill(-1), por = new Float64Array(B.N.length / W), cola = [0]; padre[0] = 0; const ini = new Float64Array(B.N.length / W + 1); for (let i = 0; i < B.N.length / W; i++) ini[i + 1] = ini[i] + B.N[i * W + I.edge_count] * EW;
for (let q = 0; q < cola.length; q++) { const u = cola[q]; for (let e = ini[u]; e < ini[u + 1]; e += EW) { if (B.et[B.E[e + EI.type]] === 'weak') continue; const v = B.E[e + EI.to_node] / W; if (padre[v] < 0) { padre[v] = u; por[v] = e; cola.push(v); } } }
const nom = u => `${B.S[B.N[u * W + I.name]].slice(0, 48)}`, paso = u => { const e = por[u], t = B.et[B.E[e + EI.type]], k = B.E[e + EI.name_or_index]; return t === 'element' || t === 'hidden' ? `[${k}]` : '.' + B.S[k]; }, camino = u => { const l = []; for (let x = u; x && padre[x] !== x && l.length < 40; x = padre[x]) l.push(paso(x) + ' ' + nom(x)); return l.join(' ← '); };
const l = []; for (let u = 0; u < B.N.length / W; u++) if (padre[u] >= 0 && !viejos.has(B.N[u * W + I.id])) l.push([B.N[u * W + I.self_size], u]); l.sort((x, y) => y[0] - x[0]); console.log('\nlo nuevo más gordo'); for (const [s, u] of l.slice(0, +process.env.CUANTOS || 25)) console.log(`   ${(s / 1e6).toFixed(2)} MB ${B.nt[B.N[u * W + I.type]]} ${camino(u).slice(0, +process.env.LARGO || 420)}`);
