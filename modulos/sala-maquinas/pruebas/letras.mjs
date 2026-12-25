// Qué signos pinta la nave que no están en sus letras: el navegador se los pide al sistema, y en Windows la página se para hasta que contesta
// (hasta 2,5 s la primera vez, en una máquina cargada). Apunta todo lo que pasa por los lienzos de la página y por el HTML, y luego le pregunta a
// Chrome con qué letra dibuja cada signo.
//
//   node pruebas/letras.mjs <carpeta de la nave> [--encima <carpeta>] [--nivel bajo] [--de sala-maquinas] [--url 'index.html?intro=0'] [--hasta lista]
//
// Lo que se pinta en otro hilo no sale: ahí no para la página. Al final dice quién usa document.fonts.check, que también le pregunta al sistema: primero
// mira si él tiene una letra que se llame igual (hasta 2,6 s parada en Windows).
import http from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { join, normalize, extname } from 'node:path';
import { abrir } from './navegador.mjs';

const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const carpetas = [...a.flatMap((x, i) => (x === '--encima' ? [a[i + 1]] : [])).reverse(), a[0]], de = op('de', ''), hasta = op('hasta', 'lista');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const S = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  for (const d of carpetas) { const f = join(d, normalize(p).replace(/^(\.\.[/\\])+/, '')); if (statSync(f, { throwIfNoEntry: false })?.isFile()) { r.writeHead(200, { 'content-type': TIPOS[extname(f).toLowerCase()] || 'application/octet-stream' }); return r.end(readFileSync(f)); } }
  r.writeHead(404); r.end();
});
await new Promise(ok => S.listen(0, '127.0.0.1', ok));

const nav = await abrir(), page = await (await nav.newContext({ viewport: { width: 480, height: 270 }, locale: 'es-ES' })).newPage(); page.on('pageerror', e => console.log('ERROR', e.message.slice(0, 200)));
await page.addInitScript(nivel => {
  try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: nivel, dinamica: false })); } catch { /* sin almacén */ }
  const G = WebGL2RenderingContext.prototype, { scissor, enable, disable } = G; G.disable = function (q) { if (q !== 0x0c11) disable.call(this, q); }; G.scissor = () => {};      // sin dibujar nada: aquí solo importan los textos
  const pedir = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (...x) { const c = pedir.apply(this, x); if (c instanceof WebGL2RenderingContext) { enable.call(c, 0x0c11); scissor.call(c, 0, 0, 1, 1); } return c; };
  const Q = window.__checks = new Map(), LP = document.fonts.constructor.prototype, { check } = LP; LP.check = function (...x) { const l = new Error().stack.split('\n').slice(2).map(y => y.match(/https?:\/\/[^/]+\/([^?)]+?)(?:\?[^:)]*)?:(\d+):\d+/)).find(y => y), k = l ? `${l[1]}:${l[2]}` : '(página)'; Q.set(k, (Q.get(k) || 0) + 1); return check.apply(this, x); };
  const V = window.__letras = new Map(), ascii = /^[\x20-\x7e]$/;
  const quien = () => { const l = new Error().stack.split('\n').slice(3).map(x => x.match(/https?:\/\/[^/]+\/([^?)]+?)(?:\?[^:)]*)?:(\d+):\d+/)).filter(x => x && !/lienzos\.js|previo\.js/.test(x[1])); return l.length ? `${l[0][1]}:${l[0][2]}` : ''; };
  const apunta = (letra, texto, donde) => { if (texto.trim() && !V.has(letra)) V.set(letra, { letra, s: 'A', texto: texto.slice(0, 60), donde: donde || quien() }); for (const s of texto) { if (/\s/.test(s) || ascii.test(s)) continue; const k = letra + '\u0000' + s; if (!V.has(k)) V.set(k, { letra, s, texto: texto.slice(0, 60), donde: donde || quien() }); } };
  for (const C of [CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D]) for (const k of ['fillText', 'strokeText', 'measureText']) { const f = C?.prototype[k]; if (f) C.prototype[k] = function (t, ...x) { apunta(this.font.replace(/^.*?\d[\d.]*px(?:\/\S+)?\s+/, ''), String(t)); return f.call(this, t, ...x); }; }
  // el HTML: lo que se añade o cambia, aunque dure un instante
  const nodo = n => { if (n.nodeType === 3) { const p = n.parentElement; if (p && !/^(STYLE|SCRIPT|TITLE)$/.test(p.tagName)) apunta(p.isConnected ? getComputedStyle(p).fontFamily : 'HTML', n.data, 'HTML ' + (p.className || p.id || p.tagName).toString().slice(0, 40)); } else for (const h of n.childNodes || []) nodo(h); };
  new MutationObserver(l => { for (const m of l) { if (m.type === 'characterData') nodo(m.target); else for (const n of m.addedNodes) nodo(n); } }).observe(document, { subtree: true, childList: true, characterData: true });
}, op('nivel', 'bajo'));
await page.goto(`http://127.0.0.1:${S.address().port}/${op('url', 'index.html?intro=0')}`, { waitUntil: 'commit' });
await page.waitForFunction(h => window.Malkevnia?.diagnostico?.arranque?.some(f => f.fase.trim() === h) || window.demo, hasta, { timeout: 400000, polling: 200 }); await page.waitForTimeout(1500);
const checks = (await page.evaluate(() => [...window.__checks])).filter(([k]) => !de || k.includes(de)), l = (await page.evaluate(() => [...window.__letras.values()])).filter(x => !de || x.donde.includes(de) || x.donde.startsWith('HTML'));

const cdp = await page.context().newCDPSession(page); await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
// cada pareja de letra y signo, en una página limpia con las mismas letras; lo del HTML que duró un instante se prueba con las tres de la nave
const NAVE = ['Orbitron, "Exo 2"', '"Exo 2"', '"JetBrains Mono"'], pares = l.flatMap(x => (x.letra === 'HTML' ? NAVE : [x.letra]).map(letra => ({ ...x, letra })));
await page.evaluate(async pares => {
  const c = document.createElement('div'); c.id = 'mk-prueba'; c.style.cssText = 'position:fixed;left:0;top:0;opacity:.01;pointer-events:none'; document.body.append(c);
  for (const p of pares) { const n = document.createElement('span'); n.style.fontFamily = p.letra; n.textContent = p.s; c.append(n); }
  await Promise.all([...new Set(pares.map(p => p.letra))].map(f => document.fonts.load('16px ' + f, pares.filter(p => p.letra === f).map(p => p.s).join('')).catch(() => {}))); await document.fonts.ready; void c.offsetHeight;
}, pares);
const { root } = await cdp.send('DOM.getDocument', { depth: 0 }), { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '#mk-prueba > span' }), fuera = new Map();
for (let i = 0; i < pares.length; i++) { const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId: nodeIds[i] }); if (fonts.length && fonts.every(f => f.isCustomFont)) continue; const p = pares[i], k = p.s; if (!fuera.has(k)) fuera.set(k, []); fuera.get(k).push({ ...p, usa: fonts.map(f => f.familyName).join('+') || 'ninguna' }); }
await nav.close(); S.close();
// una familia que no es de la nave también se le pide al sistema, aunque el signo sea corriente
const suyas = (fuera.get('A') || []).filter(x => x.donde !== 'HTML'); fuera.delete('A');
console.log(`${new Set(l.map(x => x.s)).size - 1} signos distintos fuera de lo corriente · ${fuera.size} no están en las letras de la nave`);
for (const [s, v] of [...fuera].sort((x, y) => x[0].codePointAt(0) - y[0].codePointAt(0))) { const d = [...new Set(v.map(x => x.donde))]; console.log(`${s}  U+${s.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}  ${d.slice(0, 5).join(' · ')}${d.length > 5 ? ` y ${d.length - 5} sitios más` : ''}  «${v[0].texto}»`); }
console.log(`\nFamilias del sistema: ${suyas.length}`);
for (const x of suyas) console.log(`${x.letra}  ${x.donde}  «${x.texto}»`);
console.log(`\ndocument.fonts.check: ${checks.reduce((s, [, n]) => s + n, 0)} veces`);
for (const [k, n] of checks) console.log(`${String(n).padStart(4)}  ${k}`);
