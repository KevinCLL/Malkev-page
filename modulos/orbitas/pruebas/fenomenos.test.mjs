// Pruebas de fenomenos.js contra valores conocidos. Ejecutar: node pruebas/fenomenos.test.mjs
import assert from 'node:assert/strict';
import * as F from '../fenomenos.js';

const AU = 149597870.7, G = F.G_UA, MT = 3.0034896149157645e-6, ML = MT * 0.0123000371;
let n = 0;
const caso = (nombre, fn) => { const t = performance.now(); fn(); n++; console.log(`  ✓ ${nombre} (${(performance.now() - t).toFixed(1)} ms)`); };
const cerca = (x, y, rel, msg) => assert.ok(Math.abs(x - y) <= rel * Math.abs(y), `${msg ?? ''}: ${x} frente a ${y}`);

/* ---------------- Discos ---------------- */
// Área común de dos círculos (fórmula exacta), dividida por el área del primero
const lente = (r, R, d) => {
  if (d >= r + R) return 0; if (d <= Math.abs(R - r)) return Math.min(1, (R * R) / (r * r));
  const a = r * r * Math.acos((d * d + r * r - R * R) / (2 * d * r)) + R * R * Math.acos((d * d + R * R - r * r) / (2 * d * R));
  return (a - 0.5 * Math.sqrt((-d + r + R) * (d + r - R) * (d - r + R) * (d + r + R))) / (Math.PI * r * r);
};
caso('fraccionOcultada sin oscurecimiento = área exacta de los círculos', () => {
  let peor = 0;
  for (const [rs, ro] of [[1, 1], [1, 0.3], [1, 0.05], [0.4, 1], [1, 1.02], [1, 0.98]])
    for (let d = 0; d < 2.4; d += 0.0131) peor = Math.max(peor, Math.abs(F.fraccionOcultada(rs, ro, d, 0) - lente(rs, ro, d)));
  assert.ok(peor < 2e-5, `error máximo ${peor}`);
});
caso('fraccionOcultada con oscurecimiento = integración numérica fina', () => {
  const bruta = (rs, ro, d, u) => { // malla polar de 1500 × 1500
    let F0 = 0, F1 = 0; const N = 1500;
    for (let i = 0; i < N; i++) {
      const s = (i + 0.5) / N, I = (1 - u + u * Math.sqrt(1 - s * s)) * s;
      const x = (s * s * rs * rs + d * d - ro * ro) / (2 * s * rs * d);
      const an = d === 0 ? (s * rs < ro ? Math.PI : 0) : x >= 1 ? 0 : x <= -1 ? Math.PI : Math.acos(x);
      F0 += I * Math.PI; F1 += I * an;
    }
    return F1 / F0;
  };
  let peor = 0;
  for (const [ro, u] of [[0.1, 0.6], [0.5, 0.6], [1, 0.6], [1.3, 0.8], [0.93, 0.3]])
    for (let d = 0.01; d < 2.2; d += 0.07) peor = Math.max(peor, Math.abs(F.fraccionOcultada(1, ro, d, u) - bruta(1, ro, d, u)));
  assert.ok(peor < 2e-4, `error máximo ${peor}`);
});
caso('casos límite: total, sin contacto, centro oscurecido y sin NaN', () => {
  assert.equal(F.fraccionOcultada(1, 1.5, 0.3), 1);
  assert.equal(F.fraccionOcultada(1, 0.2, 1.3), 0);
  assert.equal(F.fraccionOcultada(0, 1, 0), 0);
  assert.ok(F.fraccionOcultada(1, 0.1, 0, 0.6) > F.fraccionOcultada(1, 0.1, 0, 0)); // por el centro tapa más luz
  assert.ok(F.fraccionOcultada(1, 0.1, 0.95, 0.6) < F.fraccionOcultada(1, 0.1, 0.95, 0)); // por el limbo, menos
  for (let i = 0; i < 20000; i++) { const x = F.fraccionOcultada(Math.random(), Math.random() * 2, Math.random() * 3, Math.random()); assert.ok(x >= 0 && x <= 1); }
});
caso('claseEclipse', () => {
  assert.equal(F.claseEclipse(1, 1.2, 0.1), 'total'); assert.equal(F.claseEclipse(1, 0.9, 0.05), 'anular');
  assert.equal(F.claseEclipse(1, 1, 1), 'parcial'); assert.equal(F.claseEclipse(1, 1, 2.1), 'ninguno');
});

/* ---------------- Sombras ---------------- */
caso('umbra de la Tierra ≈ 1,38 millones de km y de la Luna ≈ 374.000 km', () => {
  const S = [0, 0, 0], Rs = 695700 / AU;
  cerca(F.conoSombra(S, Rs, [1, 0, 0], 6371 / AU).longitudUmbra * AU, 1.383e6, 0.01, 'Tierra');
  cerca(F.conoSombra(S, Rs, [1, 0, 0], 1737.4 / AU).longitudUmbra * AU, 3.745e5, 0.01, 'Luna');
  assert.equal(F.regionSombra([1 + 5e5 / AU, 0, 0], S, Rs, [1, 0, 0], 6371 / AU).region, 'umbra');
  assert.equal(F.regionSombra([1 + 2e6 / AU, 0, 0], S, Rs, [1, 0, 0], 6371 / AU).region, 'antumbra');
  assert.equal(F.regionSombra([1 + 5e5 / AU, 7500 / AU, 0], S, Rs, [1, 0, 0], 6371 / AU).region, 'penumbra');
  assert.equal(F.regionSombra([1 - 5e5 / AU, 0, 0], S, Rs, [1, 0, 0], 6371 / AU).region, 'luz');
});

/* ---------------- Lagrange ---------------- */
caso('L1 y L2 reales: Tierra–Luna y Sol–Tierra', () => {
  const a = 384400, [l1, l2] = F.lagrangeColineales(ML / (MT + ML)), mu = ML / (MT + ML);
  cerca((l1 + mu) * a, 326380, 0.005, 'L1 Tierra–Luna'); cerca((l2 + mu) * a, 448900, 0.005, 'L2 Tierra–Luna');
  const m2 = MT / (1 + MT), [s1] = F.lagrangeColineales(m2);
  cerca((1 - m2 - s1) * AU, 1.4915e6, 0.005, 'L1 Sol–Tierra');
});
caso('L1..L3 son raíces en todo el rango de masas', () => {
  for (const mu of [1e-12, 1e-8, 1e-5, 1e-3, 0.05, 0.3, 0.5]) for (const x of F.lagrangeColineales(mu)) {
    const a = x + mu, b = x - 1 + mu, t = [x, ((1 - mu) * a) / Math.abs(a) ** 3, (mu * b) / Math.abs(b) ** 3];
    assert.ok(Math.abs(t[0] - t[1] - t[2]) < 1e-6 * (Math.abs(t[1]) + Math.abs(t[2])), `mu=${mu}`);
  }
});
// Kepler plano para comprobar la dinámica: estado de la pareja en t
const pareja = (m1, m2, a, e, t) => {
  const M = m1 + m2, w = Math.sqrt((G * M) / a ** 3); let E = w * t;
  for (let k = 0; k < 50; k++) E -= (E - e * Math.sin(E) - w * t) / (1 - e * Math.cos(E));
  const q = Math.sqrt(1 - e * e), r = 1 - e * Math.cos(E);
  const x = [a * (Math.cos(E) - e), 0, a * q * Math.sin(E)], v = [(-a * w * Math.sin(E)) / r, 0, (a * w * q * Math.cos(E)) / r];
  return { r1: x.map((c) => (-m2 / M) * c), v1: v.map((c) => (-m2 / M) * c), r2: x.map((c) => (m1 / M) * c), v2: v.map((c) => (m1 / M) * c) };
};
caso('puntosLagrange: equiláteros, L4 por delante y velocidad = derivada de la posición (e = 0,3)', () => {
  const [m1, m2, a, e] = [1, 0.02, 1.3, 0.3], h = 1e-3, t = 47;
  const en = (tt) => { const s = pareja(m1, m2, a, e, tt); return { s, L: F.puntosLagrange(m1, s.r1, s.v1, m2, s.r2, s.v2) }; };
  const { s, L } = en(t), A = en(t - h).L, B = en(t + h).L;
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), D = dist(s.r1, s.r2);
  for (const k of ['L4', 'L5']) { cerca(dist(L[k].r, s.r1), D, 1e-12, k); cerca(dist(L[k].r, s.r2), D, 1e-12, k); }
  for (const k of ['L1', 'L2', 'L3', 'L4', 'L5']) for (let c = 0; c < 3; c++)
    assert.ok(Math.abs((B[k].r[c] - A[k].r[c]) / (2 * h) - L[k].v[c]) < 1e-8, `velocidad de ${k}`);
  const sentido = L.L4.r.reduce((x, c, i) => x + (c - s.r2[i]) * (s.v2[i] - s.v1[i]), 0);
  assert.ok(sentido > 0, 'L4 debe ir por delante de m2');
});
caso('una partícula soltada en L4 se queda en L4 (100 vueltas)', () => {
  const m1 = 1, m2 = 1e-3, a = 1, P = (2 * Math.PI) / Math.sqrt((G * (m1 + m2)) / a ** 3);
  const s = pareja(m1, m2, a, 0, 0), L = F.puntosLagrange(m1, s.r1, s.v1, m2, s.r2, s.v2).L4;
  const y = [...L.r, ...L.v], dt = P / 400;
  const f = (t, q) => { const o = pareja(m1, m2, a, 0, t), ac = [0, 0, 0]; for (const [m, p] of [[m1, o.r1], [m2, o.r2]]) { const d = [0, 1, 2].map((k) => p[k] - q[k]), r3 = Math.hypot(...d) ** 3; for (let k = 0; k < 3; k++) ac[k] += (G * m * d[k]) / r3; } return [q[3], q[4], q[5], ...ac]; };
  let t = 0; const mas = (q, k, c) => q.map((x, i) => x + c * k[i]);
  for (let i = 0; i < 40000; i++) { const k1 = f(t, y), k2 = f(t + dt / 2, mas(y, k1, dt / 2)), k3 = f(t + dt / 2, mas(y, k2, dt / 2)), k4 = f(t + dt, mas(y, k3, dt)); for (let j = 0; j < 6; j++) y[j] += (dt / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]); t += dt; }
  const o = pareja(m1, m2, a, 0, t), Lf = F.puntosLagrange(m1, o.r1, o.v1, m2, o.r2, o.v2).L4.r;
  assert.ok(Math.hypot(y[0] - Lf[0], y[2] - Lf[2]) < 0.02, `se fue ${Math.hypot(y[0] - Lf[0], y[2] - Lf[2])} UA`);
});

/* ---------------- Mareas ---------------- */
caso('mareas: la Luna levanta 0,36 m en la Tierra; Ío se calienta ~10¹⁴ W; la Luna acabó acoplada', () => {
  const t = F.mareas({ mPerturbador: ML, mCuerpo: MT, radioKm: 6371, distanciaUA: 384400 / AU, periodoOrbitalDias: 27.32, periodoRotacionDias: 0.9973, k2: 0.3, Q: 12 });
  cerca(t.alturaAbultamientoM, 0.36, 0.03, 'abultamiento'); cerca(t.periodoMareaHoras, 12.42, 0.005, 'periodo de la marea');
  assert.ok(t.calentamientoW > 1e12 && t.calentamientoW < 1e13, `Tierra ${t.calentamientoW}`); // real: ~3,7·10¹² W
  const io = F.mareas({ mPerturbador: 9.547919e-4, mCuerpo: 8.9319e22 / 1.98847e30, radioKm: 1821.6, distanciaUA: 421800 / AU, e: 0.0041, periodoOrbitalDias: 1.769, periodoRotacionDias: 1.769, k2: 0.015, Q: 1 });
  assert.ok(io.calentamientoW > 5e13 && io.calentamientoW < 2e14, `Ío ${io.calentamientoW}`);
  assert.equal(io.periodoMareaHoras, null);
  assert.ok(F.mareas({ mPerturbador: MT, mCuerpo: ML, radioKm: 1737, distanciaUA: 384400 / AU, periodoOrbitalDias: 27.32, k2: 0.024, Q: 38 }).acopladoProbable);
});

/* ---------------- Búsqueda de eclipses ---------------- */
// Estrella en el origen, planeta en órbita circular y luna circular con inclinación i
const sistema = ({ Pp = 365.25, Pm = 27.3217, am = 384400 / AU, i = 0, fase = 1 }) => (id, t, out) => {
  const w = (2 * Math.PI * t) / Pp;
  out[0] = id === 'S' ? 0 : Math.cos(w); out[1] = 0; out[2] = id === 'S' ? 0 : Math.sin(w);
  if (id === 'M') { const m = (2 * Math.PI * t) / Pm + fase; out[0] += am * Math.cos(m); out[1] += am * Math.sin(m) * Math.sin(i); out[2] += am * Math.sin(m) * Math.cos(i); }
  return out;
};
const Rs = 695700 / AU, Rt = 6371 / AU, Rl = 1737.4 / AU;
const cand = (Pp, Pm, extra) => { const periodo = 1 / (1 / Pm - 1 / Pp); return [
  { tipo: 'lunar', estrella: 'S', Rs, ocultador: 'T', Ro: Rt, receptor: 'M', Rr: Rl, periodo, ...extra },
  { tipo: 'solar', estrella: 'S', Rs, ocultador: 'M', Ro: Rl, receptor: 'T', Rr: Rt, periodo, ...extra }]; };
caso('eclipses coplanarios separados justo por el periodo sinódico', () => {
  const Pp = 365.25, Pm = 27.3217, sin = 1 / (1 / Pm - 1 / Pp);
  for (const extra of [{}, { periodo: 0, paso: 0.25 }]) {
    const e = F.buscarEclipses({ posicion: sistema({ Pp, Pm }), candidatos: cand(Pp, Pm, extra), desde: 0, hasta: 365, maxEventos: 60 });
    const L = e.filter((x) => x.tipo === 'lunar'), S = e.filter((x) => x.tipo === 'solar');
    assert.ok(L.length >= 12 && S.length >= 12, `${L.length} lunares y ${S.length} solares`);
    for (const g of [L, S]) for (let k = 1; k < g.length; k++) assert.ok(Math.abs(g[k].maximo - g[k - 1].maximo - sin) < 2 / 1440, `intervalo ${g[k].maximo - g[k - 1].maximo} frente a ${sin}`);
    assert.equal(L[3].clase, 'total');
    const horas = (L[3].fin - L[3].inicio) * 24; assert.ok(horas > 4.5 && horas < 6.2, `duración lunar ${horas} h`);
    const hs = (S[3].fin - S[3].inicio) * 24; assert.ok(hs > 4.5 && hs < 6.5, `duración solar ${hs} h`);
  }
});
caso('con la luna inclinada 5,1° hay pocos eclipses al año; con 30° casi ninguno', () => {
  const Pp = 365.25, Pm = 27.3217;
  const e = F.buscarEclipses({ posicion: sistema({ Pp, Pm, i: 0.0898 }), candidatos: cand(Pp, Pm), desde: 0, hasta: 365, maxEventos: 60 });
  assert.ok(e.length >= 2 && e.length <= 8, `${e.length} eclipses`);
  for (const x of e) assert.ok(x.inicio < x.maximo && x.maximo < x.fin && x.fraccionMax > 0);
  const f = F.buscarEclipses({ posicion: sistema({ Pp, Pm, i: 0.52 }), candidatos: cand(Pp, Pm), desde: 0, hasta: 365, maxEventos: 60 });
  assert.ok(f.length <= e.length && f.length <= 3, `${f.length} eclipses con 30°`);
});
caso('un eclipse en marcha al empezar la búsqueda también sale', () => {
  const Pp = 365.25, Pm = 27.3217, pos = sistema({ Pp, Pm });
  const e = F.buscarEclipses({ posicion: pos, candidatos: cand(Pp, Pm), desde: 0, hasta: 60 }).find((x) => x.tipo === 'lunar');
  const f = F.buscarEclipses({ posicion: pos, candidatos: cand(Pp, Pm), desde: e.maximo + 0.03, hasta: e.maximo + 5 }).find((x) => x.tipo === 'lunar');
  assert.ok(f && Math.abs(f.inicio - e.inicio) < 1e-3);
});
caso('rendimiento: 40 candidatos en 2 años en menos de 150 ms', () => {
  const cs = []; for (let k = 0; k < 20; k++) cs.push(...cand(365.25, 27.3217));
  const t = performance.now(); F.buscarEclipses({ posicion: sistema({ i: 0.0898 }), candidatos: cs, desde: 0, hasta: 730, maxEventos: 1000 });
  const ms = performance.now() - t; assert.ok(ms < 150, `${ms} ms`);
});
console.log(`fenomenos.js: ${n} pruebas superadas`);
