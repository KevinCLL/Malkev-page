// Los datos de todos los mundos, sin dibujar nada: ni números que no lo son, ni una lista donde en los demás va un número.
// node pruebas/datos.mjs [semillas por tipo = 12]     (DEPS y el servidor de pruebas, como las demás; mira la demo empaquetada y el superficies.js de esta carpeta)
// Un planeta que trae un dato con otra forma no da error: deja un NaN en un sombreador, y según la tarjeta sale un cielo raro o un cuadro negro.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), { chromium } = require('playwright'), DEPS = process.env.DEPS, PUERTO = process.env.PUERTO || 8790, aqui = path.dirname(fileURLToPath(import.meta.url)), porTipo = +process.argv[2] || 12;
const browser = await chromium.launch(), p = await browser.newPage();
await p.route(/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\//, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(DEPS + r.request().url().split('three@0.160.0/')[1]) }));
await p.route('**/demo/superficies/superficies.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(aqui, '../superficies.js')) }));
await p.goto(`http://localhost:${PUERTO}/test/foto.html?seed=rocio&tipo=vergel`); await p.waitForTimeout(400);
const r = await p.evaluate(async (porTipo) => {
  const sup = await import('/demo/superficies/superficies.js'), pla = await import('/demo/planetas-procedurales/planetas.js'), exo = await import('/demo/mundos-exoticos/mundos-exoticos.js'), formas = {}, mal = {}; let n = 0;
  const clase = (v) => (v == null ? 'nada' : Array.isArray(v) || ArrayBuffer.isView(v) ? 'lista' : v.isColor ? 'color' : typeof v), anota = (donde, clave, id) => ((donde[clave] ||= new Set()).add(id));
  const mira = (v, ruta, id, h) => { const c = clase(v); anota(formas[ruta] ||= {}, c, id); if (c === 'number' && !Number.isFinite(v)) anota(mal, ruta + ' no es un número', id); if (c === 'color' && ![v.r, v.g, v.b].every(Number.isFinite)) anota(mal, ruta + ' no es un color', id); if (h > 6) return; if (c === 'lista') for (const x of v) mira(x, ruta + '[]', id, h + 1); else if (c === 'object') for (const k of Object.keys(v)) mira(v[k], ruta + '.' + k, id, h + 1); };
  for (const [g, tipos] of [[pla, pla.PLANET_TYPES], [exo, exo.EXOTIC_TYPES]]) for (const t of Object.keys(tipos)) for (let i = 0; i < porTipo; i++) { const id = `${t}--datos-${i}`; try { const P = sup.perfilSuperficie(g.planetSpec('datos-' + i, { tipo: t })); if (P) { n++; mira(P, 'perfil', id, 0); } else anota(mal, 'sin superficie', id); } catch (e) { anota(mal, e.message, id); } }
  for (const [ruta, f] of Object.entries(formas)) { const c = Object.keys(f).filter((k) => k !== 'nada'); if (c.length > 1 && ruta !== 'perfil.plataforma') { const raro = c.sort((a, b) => f[a].size - f[b].size)[0]; for (const id of f[raro]) anota(mal, `${ruta} es ${raro} y en los demás ${c.at(-1)}`, id); } } // plataforma: false o su nombre
  return { n, mal: Object.entries(mal).map(([q, ids]) => `${q}: ${[...ids].slice(0, 4).join(', ')}${ids.size > 4 ? ` y ${ids.size - 4} más` : ''}`) };
}, porTipo);
console.log(`${r.n} mundos mirados`); for (const m of r.mal) console.log('  MAL', m); console.log(r.mal.length ? `${r.mal.length} cosas mal` : 'todo bien'); await browser.close(); process.exit(r.mal.length ? 1 : 0);
