// node dev/specs.mjs [n] [tipo|tipo,tipo…] : genera n specs sin GPU y comprueba contrato, textos, determinismo y coste.
// Con tipo carga solo esos archivos (un tipo ajeno a medio escribir no estorba).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const n = +(process.argv[2] || 300), solo = (process.argv[3] || '').split(',').filter(Boolean);
let nucleo = path.join(ROOT, 'mundos-exoticos.js'), tmp = null;
if (solo.length) {
  tmp = fs.mkdtempSync(path.join(ROOT, 'dev', '.tmp-'));
  fs.mkdirSync(path.join(tmp, 'tipos'));
  fs.copyFileSync(nucleo, path.join(tmp, 'nucleo.mjs'));
  let src = fs.readFileSync(path.join(tmp, 'nucleo.mjs'), 'utf8').replace("'./tipos/index.js'", "'./tipos/index.mjs'");
  fs.writeFileSync(path.join(tmp, 'nucleo.mjs'), src);
  for (const t of solo) fs.copyFileSync(path.join(ROOT, 'tipos', t + '.js'), path.join(tmp, 'tipos', t + '.mjs'));
  fs.writeFileSync(path.join(tmp, 'tipos', 'index.mjs'), solo.map((t, i) => `import t${i} from './${t}.mjs';`).join('\n') + `\nexport const TIPOS = [${solo.map((_, i) => 't' + i).join(', ')}];\n`);
  nucleo = path.join(tmp, 'nucleo.mjs');
}
const fallos = new Set(), avisos = new Set();
try {
  const { planetSpec, EXOTIC_TYPES } = await import(pathToFileURL(nucleo));
  const cuenta = {}, largos = [], variantes = {}, dist = {};
  const t0 = performance.now();
  for (let i = 0; i < n; i++) {
    const seed = 's' + i.toString(36);
    const opts = solo.length ? { tipo: solo[i % solo.length] } : {};
    const a = planetSpec(seed, opts), b = planetSpec(seed, opts), m = a.meta, T = m.tipo;
    if (JSON.stringify(a) !== JSON.stringify(b)) fallos.add(`${T}: no determinista`);
    cuenta[T] = (cuenta[T] || 0) + 1;
    if (m.nombre.length > 24) largos.push(m.nombre);
    const S = m.superficie;
    for (const k of ['suelo', 'paleta', 'rugosidad', 'relieve', 'biomas', 'cielo', 'niebla', 'luzAmbiente']) if (S?.[k] === undefined) fallos.add(`${T}: superficie.${k} falta`);
    const V = m.extras?.Variante;
    if (!V) fallos.add(`${T}: sin extras.Variante`);
    ((variantes[T] ??= {})[V] = (variantes[T][V] || 0) + 1);
    const nex = Object.keys(m.extras || {}).length;
    if (nex < 3) avisos.add(`${T}: solo ${nex - 1} extras además de Variante`);
    for (const [k, v] of Object.entries(m)) if (typeof v === 'number' && !Number.isFinite(v)) fallos.add(`${T}: meta.${k} no es finito`);
    if (/undefined|NaN|\[object|\{\w+\}/.test(m.lore + JSON.stringify(m.extras) + m.atmosfera)) fallos.add(`${T}: texto con hueco sin rellenar → ${(m.lore + JSON.stringify(m.extras)).match(/.{0,30}(undefined|NaN|\[object|\{\w+\}).{0,20}/)?.[0]}`);
    (dist[T] ??= new Set()).add(m.lore.slice(0, 400));
  }
  const ms = (performance.now() - t0) / (2 * n);
  // Con opciones: cada tipo a todas las temperaturas que le puede pedir un sistema estelar, con lunas, marea y civilización impuestas
  const TEMP = [-260, -190, -120, -70, -40, -26, -15, 0, 12, 25, 38, 46, 60, 95, 160, 320, 650, 1400, 3000], porTipo = Math.max(6, Math.ceil(n / 8));
  let conOpciones = 0;
  for (const tipo of Object.keys(EXOTIC_TYPES)) for (let i = 0; i < porTipo; i++) for (const [j, temperatura] of TEMP.entries()) {
    const k = i * TEMP.length + j, opts = { tipo, temperatura, ...(k % 3 === 0 && { lunas: k % 13 }), ...(k % 4 === 1 && { acopladoMarea: k % 8 === 1 }), ...(k % 5 === 2 && { civilizacion: k % 2 ? k % 6 : { nivel: k % 6 } }) };
    const pista = `${tipo} con ${JSON.stringify({ ...opts, tipo: undefined })}`; let a;
    try { a = planetSpec('t' + i.toString(36), opts); } catch (e) { fallos.add(`${tipo} a ${temperatura} °C (semilla t${i.toString(36)}): ${e.message}`); continue; }
    conOpciones++;
    const m = a.meta;
    if (JSON.stringify(a) !== JSON.stringify(planetSpec('t' + i.toString(36), opts))) fallos.add(`${pista}: no determinista`);
    if (m.temperatura !== temperatura) fallos.add(`${pista}: sale con ${m.temperatura} °C`);
    if (opts.lunas != null && m.lunas.length !== opts.lunas) fallos.add(`${pista}: sale con ${m.lunas.length} lunas`);
    for (const [q, v] of Object.entries(m)) if (typeof v === 'number' && !Number.isFinite(v)) fallos.add(`${pista}: meta.${q} no es finito`);
    if (/undefined|NaN|\[object|\{\w+\}/.test(m.lore + JSON.stringify(m.extras) + m.atmosfera)) fallos.add(`${pista}: texto con hueco sin rellenar`);
    const roto = JSON.stringify(a.visual, (q, v) => typeof v === 'number' && !Number.isFinite(v) ? '¡roto!' : v)?.includes('¡roto!'); if (roto) fallos.add(`${pista}: visual con un número roto`);
  }
  if (ms > 1.5) avisos.add(`spec() lento: ${ms.toFixed(2)} ms`);
  // Textos: se mira directamente lo que devuelve cada tipo
  const lista = (await import(pathToFileURL(solo.length ? path.join(tmp, 'tipos/index.mjs') : path.join(ROOT, 'tipos/index.js')))).TIPOS;
  for (const T of lista) {
    let x = 12345; const r = () => ((x = (x * 16807) % 2147483647) / 2147483647);
    const rng = () => r();
    Object.assign(rng, { range: (a, b) => a + (b - a) * r(), int: (a, b) => Math.floor(a + (b - a + 1) * r()), pick: a => a[Math.floor(r() * a.length)], chance: p => r() < p, sign: () => (r() < 0.5 ? -1 : 1),
      weighted: e => { const t = e.reduce((s, y) => s + y[1], 0); let z = r() * t; for (const [v, w] of e) if ((z -= w) <= 0) return v; return e[e.length - 1][0]; },
      dir: () => { const u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u); return [s * Math.cos(a), u, s * Math.sin(a)]; } });
    const base = { seed: 'x', nombre: 'Prueba', tipo: T.id, makeWord: () => 'Prueba', col: () => 0x808080, hsl: () => 0x808080, temperatura: null };
    for (let i = 0; i < 40; i++) {
      const m = T.spec(rng, base).meta || {};
      for (const [k, min] of [['descripcion', 6], ['lugares', 5], ['leyendas', 4], ['civFrases', 4]]) if ((m[k]?.length || 0) < min) avisos.add(`${T.id}: ${k} tiene ${m[k]?.length || 0} (mínimo ${min})`);
      const S = m.superficie || {};
      for (const k of ['rocas', 'particulas', 'clima', 'sonido', 'flora', 'fauna']) if (!Array.isArray(S[k])) avisos.add(`${T.id}: superficie.${k} falta`);
      if (typeof S.vida !== 'number') avisos.add(`${T.id}: superficie.vida falta`);
    }
    if ((T.epitetos?.length || 0) < 6) avisos.add(`${T.id}: epitetos tiene ${T.epitetos?.length || 0} (mínimo 6)`);
    if (!T.descripcionCorta || /provisional/i.test(T.descripcionCorta)) avisos.add(`${T.id}: descripcionCorta falta o es provisional`);
    const nv = Object.keys(variantes[T.id] || {}).length;
    if (cuenta[T.id] > 30 && nv < 2) avisos.add(`${T.id}: solo ${nv} variante(s)`);
  }
  console.log(`specs: ${n} · ${ms.toFixed(3)} ms/spec · ${conOpciones} más con temperatura, lunas, marea y civilización impuestas`);
  if (!solo.length) console.log('reparto:', Object.entries(cuenta).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(', '));
  for (const t of solo) console.log(`variantes de ${t}:`, Object.entries(variantes[t] || {}).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(' · '));
  console.log('ejemplos de nombres:', Array.from({ length: 12 }, (_, i) => planetSpec('n' + i, solo.length ? { tipo: solo[0] } : {}).meta.nombre).join(' · '));
  if (largos.length) console.log('nombres largos:', [...new Set(largos)].slice(0, 8).join(' · '));
} finally { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(fallos.size ? 'FALLOS:\n  ' + [...fallos].slice(0, 60).join('\n  ') : 'sin fallos');
if (avisos.size) console.log('AVISOS:\n  ' + [...avisos].slice(0, 80).join('\n  '));
process.exit(fallos.size ? 1 : 0);
