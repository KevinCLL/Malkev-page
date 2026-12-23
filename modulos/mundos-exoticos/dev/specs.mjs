// node dev/specs.mjs [n] [tipo] : genera n specs sin GPU y comprueba contrato/determinismo
import { planetSpec, EXOTIC_TYPES, pickExoticType } from '../mundos-exoticos.js';
const n = +(process.argv[2] || 300), soloTipo = process.argv[3];
const cuenta = {}, largos = [], fallos = [];
const t0 = performance.now();
for (let i = 0; i < n; i++) {
  const seed = 's' + i.toString(36);
  const opts = soloTipo ? { tipo: soloTipo } : {};
  const a = planetSpec(seed, opts), b = planetSpec(seed, opts);
  if (JSON.stringify(a) !== JSON.stringify(b)) fallos.push(`${seed}: no determinista`);
  const m = a.meta;
  cuenta[m.tipo] = (cuenta[m.tipo] || 0) + 1;
  if (m.nombre.length > 18) largos.push(m.nombre);
  const S = m.superficie;
  if (!S) fallos.push(`${m.tipo}: sin meta.superficie`);
  else {
    for (const k of ['suelo', 'paleta', 'rugosidad', 'relieve', 'biomas', 'cielo', 'niebla', 'luzAmbiente']) if (S[k] === undefined) fallos.push(`${m.tipo}: superficie.${k} falta`);
  }
  if (!m.extras || !m.extras.Variante) fallos.push(`${m.tipo}: sin extras.Variante`);
  try { JSON.stringify(a.visual); } catch { fallos.push(`${m.tipo}: visual no serializable`); }
}
const ms = (performance.now() - t0) / (2 * n);
console.log(`specs: ${n} · ${ms.toFixed(3)} ms/spec`);
console.log('reparto:', Object.entries(cuenta).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(', '));
console.log('ejemplos de nombres:', Array.from({ length: 16 }, (_, i) => planetSpec('n' + i).meta.nombre).join(' · '));
if (largos.length) console.log('nombres largos:', largos.slice(0, 10).join(' · '));
const uniq = [...new Set(fallos.map(f => f.replace(/^s\w+: /, '')))];
console.log(uniq.length ? 'AVISOS:\n  ' + uniq.slice(0, 60).join('\n  ') : 'sin avisos');
