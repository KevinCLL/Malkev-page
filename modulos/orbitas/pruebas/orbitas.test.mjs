// Pruebas del simulador completo. Ejecutar: node pruebas/orbitas.test.mjs (tarda unos segundos)
import assert from 'node:assert/strict';
import { createSystem, crearMapa, norm, sub, diasDesdeFecha, fechaDesdeDias } from '../orbitas.js';
import { systemSpec, keplerPosition } from '../../sistemas-estelares/generador.js';

let n = 0; const caso = (nombre, fn) => { const t = performance.now(); fn(); n++; console.log(`  ✓ ${nombre} (${(performance.now() - t).toFixed(0)} ms)`); };
const SEMILLAS = ['malkevnia', 'orion', '6', '9', '12'], nuevo = (s, t0 = 9800) => createSystem(systemSpec(s), { t0, escalaTiempo: 1 });
const dist = (a, b) => norm(sub(a, b));

caso('las fechas van y vuelven', () => { const d = new Date('2026-12-24T07:00:00Z'); assert.ok(Math.abs(+fechaDesdeDias(diasDesdeFecha(d)) - +d) < 2); });

caso('las órbitas coinciden con las del generador y el baricentro no se mueve', () => {
  for (const s of SEMILLAS) {
    const spec = systemSpec(s), sim = createSystem(spec, { t0: 0, perturbaciones: false, relatividad: false, lunas: false, troyanos: false });
    for (const p of spec.planetas) {
      if (!p.orbita || !sim.cuerpo(p.id) || !sim.cuerpo(sim.cuerpo(p.id).padre)) continue;
      const st = sim.stateAt(0).r, c = sim.cuerpo(p.id), q = sim.cuerpo(c.padre), r = [0, 1, 2].map((k) => st[3 * c.indice + k] - st[3 * q.indice + k]);
      const o = keplerPosition({ ...p.orbita, aEscena: p.orbita.aUA, eEscena: p.orbita.e, periodoVisualDias: p.orbita.periodoDias }, 0, {}), g = [o.x, o.y, o.z], cos = (r[0] * g[0] + r[1] * g[1] + r[2] * g[2]) / (norm(r) * norm(g));
      if (!q.virtual) assert.ok(cos > 1 - 1e-9, `${s} ${p.id}: ${cos}`);
    }
    const m = [0, 0, 0]; let M = 0; for (const c of sim.cuerpos) { if (c.virtual) continue; const v = sim.vel(c.id); M += c.masa; for (let k = 0; k < 3; k++) m[k] += c.masa * v[k]; }
    assert.ok(norm(m) / M < 1e-12, `${s}: el sistema deriva a ${norm(m) / M} UA/día`);
  }
});

caso('el tiempo es reversible: 40 años adelante y vuelta, mismo sitio', () => {
  const sim = nuevo('malkevnia'), a = Float64Array.from(sim.stateAt(sim.t).r), t = sim.t;
  sim.setTime(t + 14600); sim.setTime(t); sim.cuerpos.forEach((c) => { for (let k = 0; k < 3; k++) assert.ok(Math.abs(sim.pos(c.id)[k] - a[3 * c.indice + k]) < 1e-9); });
});

caso('n-cuerpos: 60 días sin perder lunas que no estuvieran avisadas', () => {
  const sim = nuevo('malkevnia'), malas = new Set(Object.entries(sim.estabilidad().cuerpos).filter(([, e]) => e.estado === 'inestable').map(([id]) => id)), t0 = sim.t;
  sim.setModo('n-cuerpos'); sim.setEscalaTiempo(10); let guard = 0; while (sim.t < t0 + 60 && guard++ < 4000) sim.step(0.05);
  assert.ok(sim.t >= t0 + 60, 'no ha llegado');
  for (const c of sim.cuerpos) if (c.tipo === 'luna' && !malas.has(c.id)) { const p = sim.cuerpo(c.padre); assert.ok(!c.destruido && dist(sim.pos(c.id), sim.pos(p.id)) < p.hill, `${c.nombre} se ha perdido`); }
  sim.setModo('kepler');
});

caso('los viajes llegan: directo y económico, a planetas y lunas', () => {
  for (const s of ['malkevnia', '12']) for (const modo of ['directo', 'balistico']) {
    const ref = nuevo(s), destinos = ref.cuerpos.filter((c) => (c.tipo === 'planeta' || c.tipo === 'luna') && c.masa > 0 && c.id !== ref.nave.dominante).filter((_, i) => i % 7 === 1).slice(0, 3);
    for (const d of destinos) {
      const sim = nuevo(s), p = sim.planificar(d.id, { modo }); if (p.error) { assert.match(p.error, /estrellas compañeras/); continue; }
      assert.ok(sim.ejecutar(p)); sim.setTime(p.llegada + 0.01); const h = dist(sim.nave.r, sim.pos(d.id)) - d.radio;
      assert.equal(sim.nave.estadoViaje, 'aparcada'); assert.ok(h > 0 && h < Math.max(d.soi, 5 * d.radio), `${s} ${modo} ${d.nombre}: a ${h} UA`);
    }
  }
});

caso('el mapa: acercarse a un planeta es acercarse en la pantalla', () => {
  for (const s of ['malkevnia', 'orion']) {
    const sim = nuevo(s), m = crearMapa(sim), ps = sim.cuerpos.filter((c) => c.tipo === 'planeta' && c.masa > 0); let malos = 0, total = 0;
    for (const b of ps) for (const a of ps) {
      if (a === b) continue; total++; const A = sim.pos(a.id), B = sim.pos(b.id), u = sub(B, A), L = norm(u), pb = m.posicion(b.id).slice(); let min = Infinity, atras = 0;
      for (let k = 0; k <= 200; k++) { const e = 3 * b.soi * Math.pow((1.05 * b.radio) / (3 * b.soi), k / 200), d = dist(m.punto(B.map((x, i) => x - (u[i] / L) * e)), pb); atras = Math.max(atras, d - min); min = Math.min(min, d); }
      if (atras > 0.3) malos++;
    }
    assert.ok(malos / total < 0.12, `${s}: ${malos} de ${total}`);
  }
});

caso('los eclipses anunciados ocurren', () => {
  const sim = nuevo('malkevnia'), ev = sim.proximosEclipses({ max: 6, porPareja: 1 }); assert.ok(ev.length > 2);
  for (const e of ev) { assert.ok(e.inicio < e.maximo && e.maximo < e.fin); if (e.tipo === 'solar' && e.lugar) assert.ok(sim.eclipseDesdeLugar(e, e.lugar.lat, e.lugar.lon, e.maximo).fraccion > 0.8 * e.fraccionMax); }
});

console.log(`${n} pruebas correctas`);
