// Una capa con la nave sin depender de otras webs: Three (`three`) o las letras (`letras`) salen de su propia carpeta. Es para medir si eso adelanta o retrasa
// la carga, y en qué visita.
//
//   node carga/en-casa.mjs <nave> three  <carpeta de three@0.160.0> <salida>
//   node carga/en-casa.mjs <nave> letras <carpeta con node_modules/@fontsource…> <salida>
//
// Las letras se montan como en .github/letras-nave.mjs de claude/ci-tests-oiy0tm (e381e58).
import fs from 'node:fs';
import path from 'node:path';

const [, , nave, que, de, salida] = process.argv, CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/';
fs.rmSync(salida, { recursive: true, force: true }); fs.mkdirSync(salida, { recursive: true });
let html = fs.readFileSync(path.join(nave, 'index.html'), 'utf8');
if (que === 'three') {
  const pedidas = new Set(['build/three.module.js']), mirar = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) mirar(f); else if (/\.(js|html)$/.test(e.name)) for (const [, p] of fs.readFileSync(f, 'utf8').matchAll(/three\/addons\/([\w/.-]+\.js)/g)) seguir(`examples/jsm/${p}`); } };
  const seguir = (p) => { if (pedidas.has(p) || !fs.existsSync(path.join(de, p))) return; pedidas.add(p); for (const [, r] of fs.readFileSync(path.join(de, p), 'utf8').matchAll(/from '(\.[^']+)'/g)) seguir(path.posix.join(path.posix.dirname(p), r)); };
  mirar(nave);
  for (const p of pedidas) { const d = path.join(salida, 'three', p); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(path.join(de, p), d); }
  html = html.replaceAll(CDN, './three/'); console.log(`${salida}: ${pedidas.size} ficheros de three`);
} else {
  const D = path.join(salida, 'letras'); fs.mkdirSync(D);
  const F = [['Orbitron', '@fontsource-variable/orbitron', 'orbitron', '-wght', ['normal'], { normal: [500, 700] }], ['Exo 2', '@fontsource-variable/exo-2', 'exo-2', '-wght', ['normal', 'italic'], { normal: [300, 400, 600], italic: [300, 400] }],
    ['JetBrains Mono', '@fontsource-variable/jetbrains-mono', 'jetbrains-mono', '-wght', ['normal'], { normal: [400, 500, 600] }], ['VT323', '@fontsource/vt323', 'vt323', '-400', ['normal'], { normal: [400] }]];
  let css = '', n = 0;
  for (const [familia, paq, nombre, sufijo, estilos, pesos] of F) for (const estilo of estilos) {
    const hoja = fs.readFileSync(`${de}/node_modules/${paq}/${estilo === 'italic' ? 'wght-italic' : 'index'}.css`, 'utf8');
    for (const sub of ['latin-ext', 'latin']) {
      const f = `${nombre}-${sub}${sufijo}-${estilo}.woff2`, regla = hoja.split('@font-face').find((r) => r.includes(`/${f}`)); if (!regla) continue;
      fs.copyFileSync(`${de}/node_modules/${paq}/files/${f}`, path.join(D, f)); n++; const rango = regla.match(/unicode-range:\s*([^;]+);/)?.[1];
      for (const p of pesos[estilo]) css += `@font-face{font-family:"${familia}";font-style:${estilo};font-weight:${p};font-display:swap;src:url(${f}) format("woff2")${rango ? `;unicode-range:${rango}` : ''}}\n`;
    }
  }
  fs.writeFileSync(path.join(D, 'letras.css'), css);
  const viejo = /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com" crossorigin>\r?\n<link rel="stylesheet" crossorigin href="https:\/\/fonts\.googleapis\.com[^"]*">\r?\n/; if (!viejo.test(html)) throw new Error('no encuentro el enlace a Google');
  const antes = ['orbitron-latin-wght-normal', 'exo-2-latin-wght-normal', 'jetbrains-mono-latin-wght-normal'].map((f) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="letras/${f}.woff2">\n`).join('');
  html = html.replace(viejo, `${antes}<link rel="stylesheet" data-mx-fuentes href="letras/letras.css#family=Orbitron&Exo+2&VT323">\n`); console.log(`${salida}: ${n} ficheros de letras`);
}
fs.writeFileSync(path.join(salida, 'index.html'), html);
