// oido.js · Lo que se oye en la hoja: el viento de cada cara, las pisadas, el papel que cruje cuando se dobla, el golpe de llegar al tope, la resbalada y la vuelta.
import { NP } from './hoja.js';

const azar = (a, b) => a + Math.random() * (b - a), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), MI = 1318.5, DO = 1046.5, LA = 880;
/** Cuántos metros de papel mueve cada pliegue: lo que pesa al oído. */
const BRAZO = [11, 11, 11, 10, 10, 9, 9, 9, 60, 60];

export function crearOido({ S, J, hoja }) {
  const so = S.sonido, O = {}, noche = so.fondo({ tipo: 'viento', fuerza: 0.2 }), cristal = so.fondo({ tipo: 'hielo', fuerza: 0.16 }), dia = so.fondo({ tipo: 'viento', fuerza: 0 }), ant = Float32Array.from(hoja.ang); let mueve = 0, tR = 0, tC = 0, tS = 0, panel = -1; void NP;
  const nota = (l, retraso = 0.2, cada = 0.27, fuerza = 0.05) => l.forEach((hz, i) => so.campana({ hz, dura: 3.4, fuerza, retraso: retraso + i * cada, eco: 1.6 }));
  O.cara = (c, seg = 1.6) => { noche.fuerza(c > 0 ? 0.2 : 0, seg); cristal.fuerza(c > 0 ? 0.16 : 0, seg); dia.fuerza(c > 0 ? 0 : 0.26, seg); };
  const toque = (f = 1) => { so.tono({ hz: 64, a: 41, dura: 0.9, ataque: 0.008, fuerza: 0.30 * f }); so.ruido({ hz: 210, q: 0.5, tipo: 'lowpass', dura: 0.42, fuerza: 0.26 * f }); so.golpe({ tipo: 'tela', hz: 0.45, fuerza: 1.3 * f }); so.ruido({ hz: 2600, a: 900, q: 0.8, dura: 0.12, fuerza: 0.05 * f }); };
  J.suenaVuelta = seg => { so.ruido({ hz: 150, a: 820, q: 0.55, dura: seg * 0.62 + 0.5, ataque: seg * 0.34 + 0.3, fuerza: 0.22 }); so.ruido({ hz: 900, a: 190, q: 0.55, dura: seg * 0.6, ataque: 0.35, fuerza: 0.18, retraso: seg * 0.5 }); so.tono({ hz: 55, a: 82.4, dura: seg + 0.9, ataque: seg * 0.5, fuerza: 0.13 }); nota(J.cara > 0 ? [LA, DO, MI] : [MI, DO, LA], seg * 0.62, 0.34, 0.045); };
  J.oyen.push((q, d) => {
    if (q === 'tope') { toque(d.id === 'loma' && d.k === 0.5 ? 0.5 : 1); if (d.id !== 'loma' || d.k !== 0.5) nota(d.id === 'barranco' ? [MI, DO, LA] : d.id === 'ladera' ? [DO, MI] : d.k > 0.5 ? [LA, DO, MI] : [MI, DO, LA]); }
    else if (q === 'cara') O.cara(d.cara); else if (q === 'cerrada' || q === 'abierta') { toque(1.25); nota(q === 'cerrada' ? [MI, DO, LA, DO] : [LA, DO, MI], 0.35, 0.4, 0.055); } else if (q === 'para') so.golpe({ tipo: 'tela', hz: 0.8, fuerza: 1 }); else if (q === 'resbala') { so.ruido({ hz: 500, a: 1200, q: 0.7, dura: 0.5, ataque: 0.12, fuerza: 0.1 }); panel = -1; }
  });
  // una hoja tensa suena un poco a tambor, y cruje. El gato, solo las uñas
  S.alPisar(({ quien, en, pie, fuerza: f = 0.6 }) => {
    if (quien === 'gato') { so.ruido({ hz: azar(3600, 5200), q: 2.2, dura: 0.03, fuerza: 0.03, en, alcance: 12, eco: 0.4 }); return; }
    so.tono({ hz: pie > 0 ? 98 : 88, a: 54, dura: 0.16, ataque: 0.006, fuerza: 0.075 * f, eco: 0.5 }); so.ruido({ hz: azar(2300, 3500), a: 1300, q: 0.8, dura: 0.08, ataque: 0.008, fuerza: 0.07 * f, eco: 0.6 });
  });
  O.paso = dt => {
    let v = 0; for (let i = 0; i < ant.length; i++) { v += Math.abs(hoja.ang[i] - ant[i]) * BRAZO[i]; ant[i] = hoja.ang[i]; } v = lim(v / Math.max(dt, 1e-3) / 9, 0, 1.4); mueve += (v - mueve) * (1 - Math.exp(-dt * (v > mueve ? 14 : 5)));
    if (mueve > 0.02) {   // un papel de cien metros suena a vela: retumba por debajo y cruje por arriba
      if ((tR -= dt) < 0) { tR = 0.2; so.ruido({ hz: 95 + 130 * mueve, q: 0.5, tipo: 'lowpass', dura: 0.62, ataque: 0.2, fuerza: 0.24 * Math.min(1, mueve), eco: 0.7 }); so.ruido({ hz: 480 + 420 * mueve, q: 0.6, dura: 0.5, ataque: 0.2, fuerza: 0.055 * Math.min(1, mueve), eco: 0.7 }); }
      if ((tC -= dt * (0.4 + mueve)) < 0) { tC = azar(0.02, 0.16); so.ruido({ hz: azar(1300, 5200), q: azar(0.8, 3.5), dura: azar(0.012, 0.05), ataque: 0.002, fuerza: azar(0.02, 0.075) * Math.min(1, 0.4 + mueve), eco: 0.8 }); }
    }
    const D = J.desliza; if (D && D.v > 0.8) { if ((tS -= dt) < 0) { tS = 0.13; const k = lim(D.v / 26); so.ruido({ hz: 420 + 1500 * k, q: 0.6, dura: 0.34, ataque: 0.12, fuerza: 0.03 + 0.12 * k, eco: 0.3 }); } if (D.i !== panel) { if (panel >= 0) so.golpe({ tipo: 'tela', hz: 0.6, fuerza: 1.1 }); panel = D.i; } }
  };
  return O;
}
