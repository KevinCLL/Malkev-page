// sonidos.js · Sin aire no suena nada, salvo lo que se toca: el hielo bajo las botas, los granos de un chorro contra la visera y las cuchillas, que cantan si se las roza.
const azar = (a, b) => a + Math.random() * (b - a);
export function crearSonidos(S, { andares: A, geiseres, vistas }) {
  const so = S.sonido, dentro = so.fondo({ tipo: 'lluvia', fuerza: 0 }), hondo = so.fondo({ tipo: 'maquina', fuerza: 0 }); let carga = 0, sopla = 0, grano = 0, lleno = false;
  A.alSaltar = ({ motivo, v }) => {
    if (motivo === 'salto') { const k = Math.min(1, v / 3.3); so.golpe({ tipo: 'tela', fuerza: 0.35 + 0.5 * k }); so.tono({ hz: 52, a: 104 + 40 * k, dura: 0.26, fuerza: 0.07 + 0.09 * k, eco: 0.3 }); } else if (motivo === 'chorro') { so.tono({ hz: 38, a: 74, dura: 1.4, fuerza: 0.16, ataque: 0.25, eco: 0.4 }); so.ruido({ hz: 500, a: 2400, q: 0.6, dura: 1.6, fuerza: 0.12, ataque: 0.2, eco: 0.3 }); }
    S.emitir('salto', { motivo, v });
  };
  A.alCaer = d => { const f = Math.min(1, 0.3 + d.fuerza * 0.3); so.tono({ hz: 76, a: 34, dura: 0.34, fuerza: 0.16 * f, eco: 0.3 }); so.ruido({ hz: 380, q: 0.8, dura: 0.3, fuerza: 0.09 * f, eco: 0.2 }); so.ruido({ hz: 3400, a: 1200, q: 1.2, dura: 0.7, fuerza: 0.022 * f, retraso: 0.08, eco: 0.2 }); S.emitir('caida', { segundos: d.segundos, metros: d.metros, motivo: d.motivo }); };
  A.alRozar = (q, f) => { const hz = 3000 / (0.7 + q.H * 0.36); so.golpe({ tipo: 'vidrio', tono: 1.5 - q.H * 0.12, fuerza: Math.min(1, 0.4 + f * 0.4) }); so.campana({ hz, dura: 3.2, fuerza: 0.03 + 0.03 * Math.min(1, f), eco: 1.5 }); so.campana({ hz: hz * 1.498, dura: 2.2, fuerza: 0.014, retraso: 0.05, eco: 1.5 }); S.emitir('cuchilla', { alto: q.H }); };
  return { paso(dt) {
    const d = geiseres.dentro; dentro.fuerza(d * 0.55, 0.35); hondo.fuerza(d * 0.3, 0.6); if ((grano -= dt * (1 + d * 16)) < 0 && d > 0.05) { grano = azar(0.3, 1.6); so.ruido({ hz: azar(2600, 7200), q: 6, dura: 0.025, fuerza: 0.05 * d, eco: 0.1 }); }
    if (A.carga > 0.02) { if ((carga -= dt) <= 0) { carga = 0.2; so.tono({ hz: 96 + 150 * A.carga, a: 104 + 160 * A.carga, dura: 0.24, fuerza: 0.022, ataque: 0.05, eco: 0.2 }); } if (A.carga >= 1 && !lleno) { lleno = true; so.tono({ hz: 1760, dura: 0.05, fuerza: 0.018, eco: 0.2 }); } } else { carga = 0; lleno = false; }
    if (A.sopla) { A.sopla = 0; if ((sopla -= dt) <= 0) { sopla = 0.17; so.ruido({ hz: 2300 * azar(0.9, 1.1), q: 0.8, dura: 0.26, fuerza: 0.065, ataque: 0.04, eco: 0.2 }); } }
    const v = vistas.actual; if (v?.id === 'charca' && !v.hecha && Math.random() < dt * 9) so.ruido({ hz: azar(1800, 6400), q: 9, dura: azar(0.02, 0.06), fuerza: azar(0.015, 0.05), eco: 0.5 });
  } };
}
