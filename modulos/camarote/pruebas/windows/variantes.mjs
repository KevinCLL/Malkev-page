// Variantes del camarote para saber qué parte de él deja quieta la pantalla mientras la nave carga.
//   node variantes.mjs <capa con modulos/camarote> <carpeta de salida>      una capa por variante
import fs from 'node:fs'; import path from 'node:path'; const [,, de, a] = process.argv, R = 'modulos/camarote';
const cambia = (t, pares) => { for (const [x, y] of pares) { if (t.split(x).length !== 2) throw new Error(`no está una sola vez: ${x.slice(0, 80)}`); t = t.replace(x, () => y); } return t; };
const cam = fs.readFileSync(path.join(de, R, 'camarote.js'), 'utf8'), mon = fs.readFileSync(path.join(de, R, 'montaje.js'), 'utf8');
const pon = (n, c, m) => { const d = path.join(a, n, R); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'camarote.js'), c); fs.writeFileSync(path.join(d, 'montaje.js'), m); console.log(n); };
// la letra a mano, traída de la web como antes
const GOOGLE = [
  ['FONT_H = `"${LETRA_H}", "Exo 2", sans-serif`', `FONT_H = 'Caveat, "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive'`],
  ['  if (!document.fonts) return; ponerLetraAMano();\n', `  if (!document.fonts) return;
  if (![...document.fonts].some((f) => /Caveat/.test(f.family))) {
    if (!globalThis.__hoja) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&display=swap'; globalThis.__hoja = new Promise((r) => { l.onload = l.onerror = r; }); document.head.append(l); }
    await Promise.race([globalThis.__hoja, espera(2500)]);
  }
  await Promise.race([Promise.allSettled(['600 40px Caveat', '700 40px Caveat'].map((f) => document.fonts.load(f))), espera(4000)]);\n`],
];
// sus capas de HTML (fichas, avisos, párpados, sueño), sin llegar a la página
const SIN_HTML = [['    this.avisoFuera = aviso; this.pildoraFuera = pildora; this.raiz = raiz;\n', "    this.avisoFuera = aviso; this.pildoraFuera = pildora; this.raiz = raiz; raiz = document.createElement('div');\n"]];
pon('google', cambia(cam, GOOGLE), mon);
pon('letra', cam, mon);
pon('sinhtml', cambia(cam, SIN_HTML), mon);
// ni se monta: solo encarga lo suyo al principio
pon('nada', cam, cambia(mon, [['  const [ordenador] = await Promise.all([', '  return;\n  const [ordenador] = await Promise.all([']]));
