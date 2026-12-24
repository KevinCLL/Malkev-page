// Compara versiones de la sala construidas en frío: un navegador nuevo cada vez y alternadas, para que ninguna salga favorecida.
// Uso: node pruebas/frio.mjs <carpeta>[:partes] [<carpeta>[:partes] …] [--veces 6] [--calidad alta]
// Con «:partes» usa initPorPartes, como la nave; sin él, init(). Da el tiempo de página, el que pasa hasta estar construida y hasta sala.lista.
import { abrir } from './navegador.mjs';
import { servir } from './servidor.mjs';
const arg = process.argv.slice(2), op = (n, d) => { const i = arg.indexOf('--' + n); return i < 0 ? d : arg.splice(i, 2)[1]; }, veces = +op('veces', 6), cal = op('calidad', 'alta');
const PAGINA = '<!DOCTYPE html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><canvas id="c"></canvas>';
async function una(ruta) {
  const [dir, modo] = ruta.split(':'), S = await servir(dir), nav = await abrir(), page = await (await nav.newContext({ viewport: { width: 320, height: 180 } })).newPage();
  page.on('pageerror', e => console.log('EXC', e.stack)); await page.route('**/vacia.html', r => r.fulfill({ contentType: 'text/html', body: PAGINA })); await page.goto(S.url + '/vacia.html');
  const r = await page.evaluate(async ({ cal, modo }) => {
    const THREE = await import('three'), renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c') }), camera = new THREE.PerspectiveCamera(60, 16 / 9, .1, 100), M = await import('/sala-maquinas.js');
    // el entorno (PMREM) lo pone la nave: aquí se calienta antes, para que no cuente
    { const p = new THREE.PMREMGenerator(renderer); p.fromScene(new THREE.Scene()); p.dispose(); }
    const largas = []; new PerformanceObserver(l => { for (const x of l.getEntries()) largas.push(x.duration); }).observe({ type: 'longtask' }); await new Promise(r => setTimeout(r, 300));
    const P = Object.getPrototypeOf(Object.getPrototypeOf((function* () {})())), antes = P.next; let hondo = 0, pag = 0, max = 0; P.next = function (...a) { if (hondo) return antes.apply(this, a); hondo++; const t = performance.now(); try { return antes.apply(this, a); } finally { hondo--; const d = performance.now() - t; pag += d; max = Math.max(max, d); } };
    const g = new THREE.Group(), t0 = performance.now(), sitio = { x0: 1.5, z0: 1.5, x1: 10.5, z1: 22.5, cx: 6, cz: 12, y: 0 }, o = { parent: g, renderer, camera, calidad: () => cal };
    const sala = modo ? await M.initPorPartes(null, sitio, o) : M.init(null, sitio, o); const t1 = performance.now(); P.next = antes; await sala.lista; const t2 = performance.now(); await new Promise(r => setTimeout(r, 120));
    return { pagina: modo ? pag : t1 - t0, hecha: t1 - t0, lista: t2 - t0, paso: modo ? max : t1 - t0, larga: Math.max(0, ...largas) };
  }, { cal, modo });
  await nav.close(); S.cerrar(); return r;
}
const R = arg.map(() => []); for (let v = 0; v < veces; v++) for (let i = 0; i < arg.length; i++) { const k = v % 2 ? arg.length - 1 - i : i; R[k].push(await una(arg[k])); }
const med = l => { l = [...l].sort((a, b) => a - b); return l[l.length >> 1]; };
console.log('mediana y mínimo, en ms'.padEnd(44), ['pagina', 'hecha', 'lista', 'paso', 'larga'].map(k => k.padStart(13)).join(''));
arg.forEach((a, i) => console.log(a.split('/').slice(-1)[0].padEnd(44), ['pagina', 'hecha', 'lista', 'paso', 'larga'].map(k => (med(R[i].map(r => r[k])).toFixed(0) + ' / ' + Math.min(...R[i].map(r => r[k])).toFixed(0)).padStart(13)).join('')));
