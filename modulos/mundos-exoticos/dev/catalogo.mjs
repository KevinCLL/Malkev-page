// node dev/catalogo.mjs > TIPOS.md : catálogo de tipos generado desde el código
import { EXOTIC_TYPES, FAMILIAS, planetSpec, REGISTRO_EXOTICOS } from '../mundos-exoticos.js';
const tipos = Object.values(EXOTIC_TYPES);
const suma = tipos.reduce((s, t) => s + t.peso, 0);
let out = `# Catálogo de mundos exóticos\n\nGenerado por \`build.py\` desde el código (${tipos.length} tipos). El peso es la probabilidad relativa dentro de este módulo; entre paréntesis, el peso reescalado de \`REGISTRO_EXOTICOS\` (suma 54).\n`;
for (const [f, nombre] of Object.entries(FAMILIAS)) {
  const lista = tipos.filter(t => t.familia === f);
  if (!lista.length) continue;
  out += `\n## ${nombre}\n\n| Tipo | id | Zonas | Peso | Variantes (muestra) | Descripción |\n|---|---|---|---|---|---|\n`;
  for (const t of lista) {
    const vars = new Set();
    for (let i = 0; i < 60 && vars.size < 6; i++) { const v = planetSpec('cat' + i, { tipo: t.id }).meta.extras?.Variante; if (v) vars.add(v); }
    out += `| ${t.nombre} | \`${t.id}\` | ${t.zonas.join(', ')} | ${t.peso} (${REGISTRO_EXOTICOS.tipos[t.id].peso}) | ${[...vars].join(', ')} | ${t.descripcionCorta || ''} |\n`;
  }
}
process.stdout.write(out);
