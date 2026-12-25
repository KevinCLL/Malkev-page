// ¿Le pide alguna letra al sistema? En Windows, con la tarjeta compilando sombreadores, la página se para hasta que contesta.
//   node t-letras.mjs [raiz] [calidad] [--uso]      --uso: además duerme, usa la terminal y coge cosas (lo de después de cargar)
// Apunta cada texto que pasa por los lienzos de la página y por el HTML, y luego le pregunta a Chrome con qué letra dibuja cada signo.
// Está hecho a partir de modulos/sala-maquinas/pruebas/letras.mjs (hilo de la sala de máquinas).
import { abrir, S } from './sesion.mjs'; const a = process.argv.slice(2).filter((x) => !x.startsWith('--')), uso = process.argv.includes('--uso'), [raiz = S + '/camarote', cal = 'alta'] = a;
export const espia = () => {
  const V = window.__letras = new Map(), ascii = /^[\x20-\x7e]$/; window.__consultas = [];
  const pila = () => new Error().stack.split('\n').slice(3).map((x) => x.match(/https?:\/\/[^/]+\/(?:.*\/)?([^/?)]+?)(?:\?[^:)]*)?:(\d+):\d+/)).filter(Boolean).map((x) => `${x[1]}:${x[2]}`).slice(0, 7).join(' ← ');
  const apunta = (letra, texto, donde) => { if (texto.trim() && !V.has(letra)) V.set(letra, { letra, s: 'A', texto: texto.slice(0, 60), donde: donde || pila() }); for (const s of texto) { if (/\s/.test(s) || ascii.test(s)) continue; const k = letra + '\u0000' + s; if (!V.has(k)) V.set(k, { letra, s, texto: texto.slice(0, 60), donde: donde || pila() }); } };
  for (const C of [CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D]) for (const k of ['fillText', 'strokeText', 'measureText']) { const f = C?.prototype[k]; if (f) C.prototype[k] = function (t, ...x) { apunta(this.font.replace(/^.*?\d[\d.]*px(?:\/\S+)?\s+/, ''), String(t)); return f.call(this, t, ...x); }; }
  const c = FontFaceSet.prototype.check; FontFaceSet.prototype.check = function (...x) { window.__consultas.push(`${x[0]}  ${pila()}`); return c.apply(this, x); };
  const nodo = (n) => { if (n.nodeType === 3) { const p = n.parentElement; if (p && !/^(STYLE|SCRIPT|TITLE)$/.test(p.tagName)) apunta(p.isConnected ? getComputedStyle(p).fontFamily : 'HTML', n.data, 'HTML ' + (p.className || p.id || p.tagName).toString().slice(0, 40)); } else for (const h of n.childNodes || []) nodo(h); };
  new MutationObserver((l) => { for (const m of l) { if (m.type === 'characterData') nodo(m.target); else for (const n of m.addedNodes) nodo(n); } }).observe(document, { subtree: true, childList: true, characterData: true });
};
export async function deQuien(p, filtro = () => true) {
  const l = (await p.evaluate(() => [...window.__letras.values()])).filter(filtro), consultas = await p.evaluate(() => window.__consultas), NAVE = ['Orbitron, "Exo 2"', '"Exo 2"', '"JetBrains Mono"', '"Caveat del camarote"'];
  const cdp = await p.context().newCDPSession(p); await cdp.send('DOM.enable'); await cdp.send('CSS.enable'); const pares = l.flatMap((x) => (x.letra === 'HTML' ? NAVE : [x.letra]).map((letra) => ({ ...x, letra })));
  await p.evaluate(async (pares) => {
    document.getElementById('mk-prueba')?.remove(); const c = document.createElement('div'); c.id = 'mk-prueba'; c.style.cssText = 'position:fixed;left:0;top:0;opacity:.01;pointer-events:none'; document.body.append(c);
    for (const q of pares) { const n = document.createElement('span'); n.style.fontFamily = q.letra; n.textContent = q.s; c.append(n); }
    await Promise.all([...new Set(pares.map((q) => q.letra))].map((f) => document.fonts.load('16px ' + f, pares.filter((q) => q.letra === f).map((q) => q.s).join('')).catch(() => {}))); await document.fonts.ready; void c.offsetHeight;
  }, pares);
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 }), { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '#mk-prueba > span' }), fuera = [];
  for (let i = 0; i < pares.length; i++) { const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId: nodeIds[i] }); if (!(fonts.length && fonts.every((f) => f.isCustomFont))) fuera.push({ ...pares[i], usa: fonts.map((f) => f.familyName).join('+') || 'ninguna' }); }
  return { textos: l.length, fuera, consultas };
}
export const cuenta = ({ textos, fuera, consultas }) => { console.log(`${textos} parejas de letra y signo · del sistema: ${fuera.length} · preguntas con document.fonts.check: ${consultas.length}`); for (const x of fuera) console.log(`  ${x.s === 'A' ? 'familia ' + x.letra : `${x.s} U+${x.s.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`}  (${x.usa})  «${x.texto}»  ${x.donde}`); for (const c of consultas) console.log('  check', c); };
if (process.argv[1].endsWith('t-letras.mjs')) {
  const s = await abrir({ raiz, pagina: 'completa.html?calidad=' + cal, w: 480, h: 270, antes: espia }); console.log('— al cargar'); const r = await deQuien(s.p); cuenta(r);
  if (uso) {
    await s.p.evaluate(() => { window.__letras.clear(); window.__consultas.length = 0; });
    await s.p.evaluate(async () => { const e = (ms) => new Promise((r) => setTimeout(r, ms)); C.dormir('thalassa'); for (let i = 0; i < 500; i++) paso(1, 1 / 20, false); await e(50); C.despertar(); for (let i = 0; i < 300; i++) paso(1, 1 / 20, false); C.levantarse(); for (let i = 0; i < 200; i++) paso(1, 1 / 20, false); });
    for (const id of await s.p.evaluate(() => C.objetivos.map((q) => q.id))) await s.p.evaluate(async (id) => { const q = C.objetivos.find((x) => x.id === id), c = q.caja, m = [(c[0] + c[1]) / 2, (c[2] + c[3]) / 2, (c[4] + c[5]) / 2]; ver(m[0] * 0.6, 1.65, m[2] * 0.5 + 0.2, ...m, 1); C.interact(); for (let i = 0; i < 60; i++) paso(1, 1 / 20, false); C.tecla({ code: 'KeyE', key: 'e', preventDefault() {} }); for (let i = 0; i < 20; i++) paso(1, 1 / 20, false); C.tecla({ code: 'Escape', key: 'Escape', preventDefault() {} }); for (let i = 0; i < 60; i++) paso(1, 1 / 20, false); }, id).catch((e) => console.log(id, e.message.slice(0, 160)));
    console.log('— al usarlo'); cuenta(await deQuien(s.p));
  }
  console.log('errores', s.errores.length, s.errores.slice(0, 4).join(' | ')); await s.cerrar(); process.exit(r.fuera.filter((x) => /camarote\.js|HTML cmr/.test(x.donde) && !/ordenador-abordo/.test(x.donde.split(' ← ')[0])).length + r.consultas.length ? 1 : 0);
}
