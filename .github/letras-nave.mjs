// Monta letras/ para la nave: las mismas caras que pide hoy a Google (familias, gruesos y cursivas), con los ficheros de Fontsource.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const [, , paquetes, nave] = process.argv, D = `${nave}/letras`; rmSync(D, { recursive: true, force: true }); mkdirSync(D);
const F = [
  ['Orbitron', '@fontsource-variable/orbitron', 'orbitron', '-wght', ['normal'], { normal: [500, 700] }],
  ['Exo 2', '@fontsource-variable/exo-2', 'exo-2', '-wght', ['normal', 'italic'], { normal: [300, 400, 600], italic: [300, 400] }],
  ['JetBrains Mono', '@fontsource-variable/jetbrains-mono', 'jetbrains-mono', '-wght', ['normal'], { normal: [400, 500, 600] }],
  ['VT323', '@fontsource/vt323', 'vt323', '-400', ['normal'], { normal: [400] }],
];
let css = `/* Las letras de la casa, servidas con la nave. Son de Fontsource (licencia OFL 1.1, en las LICENCIA-*.txt), con las caras que daba Google. */\n`;
for (const [familia, paq, nombre, sufijo, estilos, pesos] of F) {
  cpSync(`${paquetes}/node_modules/${paq}/LICENSE`, `${D}/LICENCIA-${nombre}.txt`);
  for (const estilo of estilos) {
    const hoja = readFileSync(`${paquetes}/node_modules/${paq}/${estilo === 'italic' ? 'wght-italic' : 'index'}.css`, 'utf8');
    for (const sub of ['latin-ext', 'latin']) {
      const f = `${nombre}-${sub}${sufijo}-${estilo}.woff2`, regla = hoja.split('@font-face').find((r) => r.includes(`/${f}`)); if (!regla) continue;
      cpSync(`${paquetes}/node_modules/${paq}/files/${f}`, `${D}/${f}`);
      const rango = regla.match(/unicode-range:\s*([^;]+);/)?.[1];
      for (const p of pesos[estilo]) css += `@font-face{font-family:"${familia}";font-style:${estilo};font-weight:${p};font-display:swap;src:url(${f}) format("woff2")${rango ? `;unicode-range:${rango}` : ''}}\n`;
    }
  }
}
writeFileSync(`${D}/letras.css`, css);
const i = `${nave}/index.html`, h = readFileSync(i, 'utf8'), viejo = /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com" crossorigin>\r?\n<link rel="stylesheet" crossorigin href="https:\/\/fonts\.googleapis\.com[^>]*>\r?\n/;
if (!viejo.test(h)) throw new Error('no encuentro el enlace a Google');
// Lo que va detrás de la # es para los módulos: miran si ya hay una hoja con sus letras antes de pedírselas a Google
const antes = ['orbitron-latin-wght-normal', 'exo-2-latin-wght-normal', 'jetbrains-mono-latin-wght-normal'].map((f) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="letras/${f}.woff2">\n`).join('');
writeFileSync(i, h.replace(viejo, `${antes}<link rel="stylesheet" data-mx-fuentes href="letras/letras.css#family=Orbitron&Exo+2&VT323">\n`));
