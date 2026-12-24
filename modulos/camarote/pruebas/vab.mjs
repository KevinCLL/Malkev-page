// Compara dos copias del camarote: node vab.mjs <raiz> <prefijo> <calidad> <luz> vistas…
import { abrir, S } from './sesion.mjs';
const V = { entrada: [0, 1.65, 3.3, 0, 1.2, -3], litera: [0.4, 1.6, -0.4, 0, 0.9, -3], izquierda: [1.6, 1.6, 1.2, -4.4, 1.2, -1.2], derecha: [-1.6, 1.6, 0.8, 4.4, 1.2, -1.0], puerta: [0, 1.6, -1.6, 0, 1.2, 3.7], armario: [-0.6, 1.6, -0.2, -4.0, 1.0, 3.2], balda: [2.35, 1.6, -1.9, 2.35, 1.4, -3.7], aparador: [2.35, 1.5, -2.5, 2.35, 0.95, -3.7], mesa: [-2.6, 1.55, -2.0, -2.6, 0.85, -3.5], esquina: [3.9, 1.6, 3.2, -1.2, 1.0, -2.6], ojo: [0, 1.4, -2.75, 0, 1.38, -3.7], suelo: [0, 1.65, 1.4, 0, 0, -0.4], gorra: [2.6, 1.6, 1.9, 4.4, 1.5, 3.3], butaca: [0.2, 1.6, 0.4, 3.9, 0.9, -1.4], taza: [-1.9, 1.35, -2.75, -1.95, 0.85, -3.3], flexo: [-3.0, 1.5, -2.6, -3.1, 0.95, -3.4] };
const [,, raiz, pre, cal = 'alta', luz = 'penumbra', ...ns] = process.argv, lista = !ns.length || ns[0] === 'todas' ? Object.keys(V) : ns;
const s = await abrir({ pagina: `completa.html?calidad=${cal}`, raiz: raiz.startsWith('/') ? raiz : S + '/' + raiz, w: 960, h: 540 }); const { p, foto } = s;
console.log(JSON.stringify(await p.evaluate(() => window.info)));
for (const l of luz.split(',')) { await p.evaluate((l) => { C.iluminar(l, true); C._interno.planeta.sig = 1e9; paso(50, 1 / 30, false); }, l); for (const n of lista) { await p.evaluate((v) => { ver(...v, 2); }, V[n]); await foto(`${pre}-${l}-${n}`); } }
await s.cerrar(); console.log('listo', s.errores.length, 'avisos');
