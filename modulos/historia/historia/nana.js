// nana.js · La canción. Cada compás del reactor (7,3 s) empieza con tres notas de 0,9 s y un silencio para dejar contestar, y en ese silencio contestan las sondas: tres notas o cuatro cada una, siempre sobre la, do y mi.
// Se reparten en cuatro compases por el orden en que salieron. Con pocas voces parece un adorno; con las trece es una nana.
//   const n = crearNana(S, { en, voces: ids, fuerza })      n.voces(ids) · n.fuerza(v, seg) · n.solo(id, k) · n.late: 0..1, el pulso de la llamada · n.para()
import { SALIDA } from './partida.js';

export const COMPAS = 7.3, PULSO = COMPAS / 8, LLAMADA = [1318.5, 1046.5, 880];
const LA = 440, DO = 523.25, MI = 659.25;
/** notas: [pulso (3 a 8), hz, segundos, fuerza]. El silencio de la llamada es de cinco pulsos. */
export const MOTIVOS = {
  lirio: { forma: 'sine', ataque: 0.5, notas: [[3.2, LA, 3.2], [4.4, DO, 2.8], [5.6, MI, 2.8, 0.8]] },
  paciencia: { forma: 'triangle', ataque: 0.012, notas: [[3.5, LA, 0.5], [5, LA, 0.5], [6.5, LA, 0.5]], fin: [[3.5, LA, 0.5], [5, LA, 0.5], [6.5, DO, 1.4]] },
  farolillo: { forma: 'sine', ataque: 0.01, notas: [[3.5, MI * 2, 1.1, 0.6], [4, DO * 2, 1.1, 0.6], [4.5, MI * 2, 2, 0.7]] },
  vigia: { forma: 'square', ataque: 0.03, fuerza: 0.3, notas: [[3.6, DO / 2, 0.36], [4.1, LA / 2, 0.36], [6.1, DO / 2, 0.36], [6.6, LA / 2, 0.36]] },
  marea: { forma: 'sine', ataque: 1.1, fuerza: 2, notas: [[3.1, LA / 4, 4.4], [3.1, LA / 2, 4.2, 0.35]] },
  cometa: { forma: 'triangle', ataque: 0.02, fuerza: 0.7, notas: [[3.3, MI * 2, 1.7, 0.6], [4.1, DO * 2, 1.7, 0.7], [5.1, LA * 2, 1.9, 0.8], [6.4, MI, 2.4]] },
  grulla: { forma: 'sine', ataque: 0.62, corta: true, notas: [[3.1, LA * 2, 0.8, 0.8], [4.2, DO * 2, 0.8, 0.8], [5.3, LA * 2, 0.8, 0.8]] },
  errante: { forma: 'triangle', ataque: 0.02, fuerza: 0.8, notas: [[3.3, DO, 0.9], [4.15, LA, 0.9], [5.45, MI / 2, 1.2], [6.1, DO * 2, 1.4, 0.6]] },
  duermevela: { forma: 'sine', ataque: 0.35, fuerza: 1.2, notas: [[3.6, MI / 2, 2], [5, DO / 2, 2.2], [6.6, LA / 2, 3]] },
  linterna: { forma: 'triangle', ataque: 0.01, notas: [[3.4, MI, 0.7], [4.15, MI, 0.6, 0.45], [4.9, MI, 0.5, 0.2], [6.2, DO, 1.2, 0.7]] },
  nana: { forma: 'sine', ataque: 0.16, fuerza: 1.3, vibra: 0.007, notas: [[3.2, LA, 1.1], [4, DO, 1.1], [4.8, MI, 1.3], [5.8, DO, 1.1], [6.7, LA, 2]] },
  polilla: { forma: 'sine', ataque: 0.008, fuerza: 0.7, notas: [[3.5, MI * 2, 0.3, 0.7], [3.85, MI * 2, 0.3, 0.7], [4.2, MI * 2, 0.3, 0.7], [6.3, DO * 2, 1.4, 0.7]] },
  sextante: { forma: 'triangle', ataque: 0.01, fuerza: 0.8, notas: [[4, LA, 0.8], [5, DO, 0.8], [6, MI, 0.8], [7, LA * 2, 2, 0.7]] },
};
/** En cuál de los cuatro compases contesta cada una. */
const TURNO = Object.fromEntries(SALIDA.map((id, i) => [id, Math.min(3, Math.floor(i / 3))]));

export function crearNana(S, { en = null, voces = [], fuerza = 1, llamada = 0.5, acabadas = () => true } = {}) {
  let p = 0, k = 0, meta = fuerza, vel = 2, solo = null, kSolo = 0, viva = true, lista = [...voces];
  const nota = (m, [, hz, seg, f = 1], v, retraso) => S.sonido.tono({ hz, dura: m.corta ? seg : seg + 0.5, forma: m.forma, fuerza: 0.052 * (m.fuerza || 1) * f * v, ataque: m.ataque, eco: 1.3, en, alcance: 13, retraso, vibra: m.vibra || 0 });
  const N = {
    get late() { const q = p % 8; return q < 3 ? Math.exp(-(q % 1) * 1.5) : Math.max(0, Math.exp(-(q - 2) * 1.5) - 0.02); }, get pulso() { return p % 8; }, get compas() { return Math.floor(p / 8) % 4; },
    voces(l) { lista = [...l]; }, fuerza(v, seg = 2) { meta = v; vel = seg; }, solo(id, v = 1) { solo = id; kSolo = v; }, desde(q) { p = q; }, llamada: (v) => { llamada = v; }, para() { viva = false; },
  };
  S.cada(dt => {
    if (!viva) return; k += (meta - k) * (1 - Math.exp(-dt * 3 / vel)); const a = p, b = p += dt / PULSO, toca = (pulso, f) => { for (let c = Math.floor(a / 8); c <= Math.floor(b / 8); c++) { const q = c * 8 + pulso; if (q >= a && q < b) f((q - a) * PULSO, c % 4); } };
    if (llamada * k > 0.01) LLAMADA.forEach((hz, i) => toca(i, r => S.sonido.campana({ hz, dura: 2.1, fuerza: 0.034 * llamada * k, en, retraso: r, alcance: 13 })));
    const suena = (id, v, siempre) => { const m = MOTIVOS[id]; for (const n of (m.fin && acabadas(id) ? m.fin : m.notas)) toca(n[0], (r, c) => { if (siempre || c === TURNO[id]) nota(m, n, v, r); }); };
    if (k > 0.02) for (const id of lista) if (id !== solo || kSolo < 0.2) suena(id, k, false); if (solo && kSolo > 0.06) suena(solo, kSolo * 1.25, true);
  });
  return N;
}
