// Materiales del Coro: espuma cocida, algas trenzadas, nácar, coral y lo que trae la marea.
import { colorEspuma } from '../comun/espuma.js';
/** Un color que cambia entre varios: `degrada('#a', '#b', …)(k)` con k de 0 a 1. */
export const degrada = (...cs) => { const C = cs.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))), n = C.length - 1, T = []; for (let i = 0; i <= 32; i++) { const t = i / 32 * n, j = Math.min(n - 1, Math.floor(t)), f = t - j; T.push('#' + C[j].map((v, e) => Math.round(v + (C[j + 1][e] - v) * f).toString(16).padStart(2, '0')).join('')); } return (k) => T[Math.max(0, Math.min(32, Math.round(k * 32)))]; };
/** Colores de una pompa de vidrio vista por fuera: clara en el centro y tostada en el borde. `v` trae centro, normal y radio. */
export const tonoVidrio = (v, tonos = ['#fff3dc', '#ffdca6', '#f4ab66', '#9c5630']) => { const g = degrada(...tonos); return (x, y, z) => { const X = x - v.p.x, Y = y - v.p.y, Z = z - v.p.z, a = X * v.n.x + Y * v.n.y + Z * v.n.z; return g(Math.sqrt(Math.max(0, X * X + Y * Y + Z * Z - a * a)) / v.r * 0.96 + 0.16 * Math.max(0, -Y / v.r)); }; };
/** Y por dentro: el cielo de la hora lila a través de una pompa esmerilada, cálido junto al mar y morado arriba. */
const CIELO = degrada('#ffcfa2', '#f9b9a6', '#d3a3d8', '#a18be2', '#7a6fd0'); export const tonoCielo = (x, y, z) => CIELO(Math.atan2(y - 1.5, Math.hypot(x, z) + 0.2) / 1.2 + 0.05);
export const M = {
  espuma: { tipo: 'espuma', color: colorEspuma(), rugosidad: 0.78, translucido: 0.32 }, espumaDentro: { tipo: 'espuma', color: colorEspuma('#e6e6ee', { tinte: '#c3a9e2', verdin: 0 }), rugosidad: 0.82, translucido: 0.35 }, espumaSuelo: { tipo: 'espuma', color: '#cfd8e2', rugosidad: 0.85 }, espumaMar: { tipo: 'espuma', color: '#9fb4c8', rugosidad: 0.78, translucido: 0.32 },
  estera: { tipo: 'tela', color: '#857a58', rugosidad: 0.95 }, estera2: { tipo: 'tela', color: '#6c558f', rugosidad: 0.95 }, estera3: { tipo: 'tela', color: '#5f7553', rugosidad: 0.95 }, cojin: { tipo: 'tela', color: '#8f5fb0', rugosidad: 0.9 }, cojin2: { tipo: 'tela', color: '#d98a6a', rugosidad: 0.9 },
  cabo: { tipo: 'tela', color: '#686b4c', rugosidad: 0.9 }, caboClaro: { tipo: 'tela', color: '#948a68', rugosidad: 0.9 }, alga: { tipo: 'planta', color: '#4f6b3c', rugosidad: 0.6, translucido: 0.5 }, algaRoja: { tipo: 'planta', color: '#8c3f5e', rugosidad: 0.55, translucido: 0.55 },
  nacar: { tipo: 'liso', color: '#eadfee', rugosidad: 0.2, metal: 0.12 }, coral: { tipo: 'piedra', color: '#dd7f86', rugosidad: 0.75 }, coralClaro: { tipo: 'piedra', color: '#f0c3b4', rugosidad: 0.8 }, deriva: { tipo: 'madera', color: '#8b7464', rugosidad: 0.85 }, piedra: { tipo: 'piedra', color: '#8f8aa3', rugosidad: 0.9 }, chapa: { tipo: 'chapa', color: '#a9adc2', rugosidad: 0.35, metal: 0.85 },
  vidrioTibio: { tipo: 'vidrio', color: '#ffc98c', rugosidad: 0.12, brillo: 0.85 }, vidrioDentro: { tipo: 'vidrio', color: '#ffffff', rugosidad: 0.25, brillo: 0.62 }, vidrioFuera: { tipo: 'vidrio', color: '#ffffff', rugosidad: 0.1, brillo: 0.95 },
  lampara: { tipo: 'liso', color: '#ffd499', brillo: 2.7, rugosidad: 0.5 }, lamparaTenue: { tipo: 'liso', color: '#ffcf92', brillo: 1.2, rugosidad: 0.5 },
};
/** Los tonos de la espuma por dentro: la pared, tres clases de pompa y una de cada nueve en nácar. */
const dentro = (pared, a, b, c, nacar) => ({ pared: { ...M.espumaDentro, color: pared }, pompas: [...[a, b, c].map((color) => ({ ...M.espumaDentro, color, rugosidad: 0.62 })), { tipo: 'liso', color: nacar, rugosidad: 0.24, metal: 0.25 }] });
export const TONOS = {
  sala: dentro('#b6adc6', '#c4bcd2', '#b3a6c8', '#c9bcc6', '#d8cbe6'), conchas: dentro('#9f8fa8', '#b7a3b4', '#a392b6', '#bba79f', '#dcc3cf'), silencios: dentro('#4b3f74', '#594b86', '#4a4080', '#63508a', '#7d6cb0'),
  taller: dentro('#94888a', '#a99b98', '#978a94', '#b09c8c', '#c8b6b0'), mirador: dentro('#9a96ae', '#ada8bf', '#9da0ba', '#b5a9b8', '#cbc3e0'), despensa: dentro('#66788f', '#768a9f', '#64798f', '#8089a0', '#a0b4c8'), suelta: dentro('#a99fb8', '#bcb0c6', '#a9a2c4', '#c2b2b4', '#d9cde4'),
  guarderia: dentro('#c79a8c', '#d8a794', '#c98fa0', '#dcb988', '#f0cfc6'), huerto: dentro('#8fa394', '#9db39f', '#87a39c', '#b0b48e', '#c6dccb'), vigia: dentro('#4a5488', '#58639a', '#454f8c', '#6a6aa0', '#8f9cd0'),
};
