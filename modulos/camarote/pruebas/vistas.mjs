// node vistas.mjs <prefijo> <w> <h> <calidad> nombre… | todas
import { abrir } from './sesion.mjs';
const V = {
  gorra2: [-2.05, 1.66, 2.35, -2.16, 1.62, 3.7], balda2: [2.3, 1.5, -2.95, 2.3, 1.42, -3.7], balda3: [2.85, 1.45, -3.05, 2.85, 1.36, -3.7], catalejo: [2.6, 1.62, 1.9, 3.64, 1.2, 2.8], maqueta: [2.9, 1.2, -2.9, 2.95, 0.9, -3.6], cama2: [-0.1, 1.5, -1.5, -0.4, 0.7, -3.2], abismo: [3.3, 1.7, -0.75, 4.5, 1.6, -0.75], flexo: [-3.0, 1.5, -2.6, -3.1, 0.95, -3.4],
  entrada: [0, 1.65, 3.3, 0, 1.2, -3], litera: [0.4, 1.6, -0.4, 0, 0.9, -3], izquierda: [1.6, 1.6, 1.2, -4.4, 1.2, -1.2], derecha: [-1.6, 1.6, 0.8, 4.4, 1.2, -1.0],
  puerta: [0, 1.6, -1.6, 0, 1.2, 3.7], armario: [-0.6, 1.6, -0.2, -4.0, 1.0, 3.2], butaca: [0.2, 1.6, 0.4, 3.9, 0.9, -1.4], balda: [2.35, 1.6, -1.9, 2.35, 1.4, -3.7],
  aparador: [2.35, 1.5, -2.5, 2.35, 0.95, -3.7], gorra: [2.6, 1.6, 1.9, 4.4, 1.5, 3.3], mesa: [-2.6, 1.55, -2.0, -2.6, 0.85, -3.5], esquina: [3.9, 1.6, 3.2, -1.2, 1.0, -2.6],
  ojo: [0, 1.4, -2.75, 0, 1.38, -3.7], ojo2: [0.5, 1.5, -1.6, -0.1, 1.4, -3.7], tumbado: [-0.7, 0.8, -2.85, 0.3, 1.5, -3.6], cortina: [0.2, 1.5, -1.2, 1.2, 1.4, -2.4], techo: [0, 1.6, 2.4, 0.3, 2.9, -1.4], suelo: [0, 1.65, 1.4, 0, 0, -0.4], cojines: [0.1, 1.35, -1.9, -0.7, 0.72, -3.2], gelida: [2.2, 1.6, 1.4, 3.1, 1.7, 3.7], ruta: [2.2, 1.65, -1.1, 4.4, 1.75, -1.15],
};
const [,, pre, w = '960', h = '540', cal = 'media', ...ns] = process.argv, lista = ns[0] === 'todas' ? Object.keys(V) : ns;
const s = await abrir({ pagina: `completa.html?calidad=${cal}`, w: +w, h: +h }); const { p, foto } = s;
console.log(JSON.stringify(await p.evaluate(() => window.info)));
await p.evaluate(() => paso(50, 1 / 30, false));
for (const n of lista) { await p.evaluate((v) => { ver(...v, 2); }, V[n]); await foto(pre + '-' + n); }
await s.cerrar(); console.log('listo');
