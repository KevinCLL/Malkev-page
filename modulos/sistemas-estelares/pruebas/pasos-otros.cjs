// node pasos-otros.cjs <carpeta modulos>: lo que hay que tocar en planetas.js y en mundos-exoticos.js para que sus mundos se monten por pasos (pasosDe), mientras no lo lleven. No hace nada si ya lo llevan
const fs = require('fs'), path = require('path'), M = process.argv[2];
const editar = (f, pares) => { const p = path.join(M, f); let s = fs.readFileSync(p, 'utf8'); if (/^    pasosDe: |^export function\* pasosDe/m.test(s)) return console.log(`${f}: ya lo lleva`); for (const [a, b] of pares) { if (s.split(a).length !== 2) throw new Error(`${f}: no encuentro «${a.slice(0, 80)}»`); s = s.replace(a, () => b); } fs.writeFileSync(p, s); console.log(`${f}: por pasos`); };
editar('planetas-procedurales/planetas.js', [
  [`export function generatePlanet(seedIn, opts = {}) {
  const seed = normalizeSeed(seedIn);
  const tipo = resolveTipo(seed, opts);
  if (OWNER[tipo]) return envuelveExterno(OWNER[tipo].generatePlanet(seed, { ...opts, tipo }));
  return monta(planetSpec(seed, { ...opts, tipo }), opts);
}
`, `export function generatePlanet(seedIn, opts = {}) { const pasos = pasosDe(seedIn, opts); let r; do r = pasos.next(); while (!r.done); return r.value; }

/** Lo mismo, cuerpo a cuerpo: un generador que suelta la mano entre uno y otro, para montar un planeta con algo a la vista sin parar la imagen. Al acabar devuelve lo que generatePlanet(). */
export function* pasosDe(seedIn, opts = {}) {
  const seed = normalizeSeed(seedIn), tipo = resolveTipo(seed, opts), otro = OWNER[tipo];
  if (otro) return envuelveExterno(otro.pasosDe ? yield* otro.pasosDe(seed, { ...opts, tipo }) : otro.generatePlanet(seed, { ...opts, tipo }));
  return yield* monta(planetSpec(seed, { ...opts, tipo }), opts);
}
`],
  ['function monta(spec, opts) {\n  const { meta, visual } = spec;\n', 'function* monta(spec, opts) {\n  const { meta, visual } = spec; yield;\n'],
  ['    for (const c of mult.companeros) {\n      const sitio', '    for (const c of mult.companeros) {\n      yield;\n      const sitio'],
  ['        const h = envuelveExterno(generatePlanet(c.seed, {', '        const h = envuelveExterno(yield* pasosDe(c.seed, {'],
  ['    for (const m of visual.moons) {\n      const pivote', '    for (const m of visual.moons) {\n      yield;\n      const pivote'],
]);
const G = "    generatePlanet: (seed, opts = {}) => generatePlanet(seed, { ...opts, detail: opts.detail === 'alta' ? 'alta' : 'baja' }),\n";
editar('mundos-exoticos/mundos-exoticos.js', [[G, G + "    pasosDe: (seed, opts = {}) => montar(seed, { ...opts, detail: opts.detail === 'alta' ? 'alta' : 'baja' }),\n"]]);
