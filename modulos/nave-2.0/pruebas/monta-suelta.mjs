// monta-suelta.mjs · Una nave 2.0 de prueba sin tener todas las piezas: la 1.9.9 ya construida, con la capa nueva y la historia encima. No es la que se publica: esa la hace construir.py.
//   node monta-suelta.mjs NAVE_1.9.9 CAPA(modulos/nave-2.0) HISTORIA(modulos/historia) MIOS(modulos/historia de esta rama) DESTINO [modulos/pecios modulos/ciudades]
//   Con esas dos carpetas detrás (y la luz de las ciudades dentro, que no está en git) se puede jugar entera.
import fs from 'node:fs'; import path from 'node:path';
const [nave, capa, historia, mios, dest, ...lugares] = process.argv.slice(2).map(x => path.resolve(x)), copia = (a, b) => fs.cpSync(a, b, { recursive: true }), H = path.join(dest, 'modulos/historia');
fs.rmSync(dest, { recursive: true, force: true }); copia(nave, dest); copia(path.join(capa, 'unificada'), path.join(dest, 'unificada'));
for (const d of ['motor', 'historia', 'personajes', 'capitulos', 'sitios', 'luz']) if (fs.existsSync(path.join(historia, d))) copia(path.join(historia, d), path.join(H, d));
for (const f of ['montaje.js', 'abordo.js', 'cuaderno.js']) fs.copyFileSync(path.join(mios, f), path.join(H, f));
// de los lugares, solo lo que se juega: ni sus herramientas ni sus pruebas
for (const l of lugares) fs.cpSync(l, path.join(dest, 'modulos', path.basename(l)), { recursive: true, filter: f => !/^(dev|pruebas|fotos|capitulos|horno)$|\.md$|^\.git/.test(path.basename(f)) });
// lo que se va trayendo al pararse delante del panel: lo que importan, sin más, el cuarto y quien lo abre
const alado = [], cola = ['abordo.js', 'historia/cuarto.js', 'sitios/cuarto.js']; while (cola.length) { const r = cola.shift(), f = path.join(H, r); if (alado.includes(r) || !fs.existsSync(f)) continue; alado.push(r); if (!r.endsWith('.js')) continue;
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/^\s*(?:import|export)\b[^'"\n]*?from\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]/gm)) { const x = path.posix.join(path.posix.dirname(r), m[1] || m[2]); if (!x.startsWith('..')) cola.push(x); } }
const m = path.join(H, 'montaje.js'), t = fs.readFileSync(m, 'utf8'); if (!t.includes('[/* construir.py */]')) throw new Error('montaje.js: no encuentro la lista ALADO'); fs.writeFileSync(m, t.replace('[/* construir.py */]', JSON.stringify(alado.map(r => './' + r))));
// y lo que construir.py le cambia a three en la 2.0
{ const f = path.join(dest, 'three/build/three.module.js'), t = fs.readFileSync(f, 'utf8'), a = 'if ( renderTarget.depthBuffer ) mask |= _gl.DEPTH_BUFFER_BIT;', b = 'if ( renderTarget.depthBuffer && ( renderTarget.depthTexture || window.__junta ) ) mask |= _gl.DEPTH_BUFFER_BIT;'; if (t.split(a).length !== 2 && !t.includes(b)) throw new Error('three: no encuentro dónde se junta la profundidad'); fs.writeFileSync(f, t.replace(a, b)); }
const i = path.join(dest, 'index.html'), h = fs.readFileSync(i, 'utf8'), con = h.replace(/(<ul id="mk-carga-lista"[^>]*>.*?)(<\/ul>)/s, '$1<li data-id="historia">Registros del pasillo</li>$2'), k = con.lastIndexOf('<link rel="modulepreload"'), fin = con.indexOf('\n', k) + 1;
if (con === h || k < 0) throw new Error('index.html: no encuentro la lista de sistemas o las precargas'); fs.writeFileSync(i, con.slice(0, fin) + '<link rel="modulepreload" href="modulos/historia/montaje.js" fetchpriority="low">\n' + con.slice(fin));
console.log(`nave de prueba en ${dest}: ${alado.length} ficheros por adelantado`);
