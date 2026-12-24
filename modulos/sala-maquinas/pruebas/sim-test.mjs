import { crearSimulacion } from '../simulacion.js';
const fmt = s => `T=${s.temperatura.toFixed(2)} P=${s.presion.toFixed(2)} L=${s.refrigerante.toFixed(2)} R=${s.reserva.toFixed(2)} c=${s.contencion.toFixed(2)} d=${s.densidad.toFixed(2)} pot=${s.potencia.toFixed(2)} dem=${s.demanda.toFixed(2)} inj=${s.valvulas.inyector.toFixed(2)} ref=${s.valvulas.refrigerante.toFixed(2)} ali=${s.valvulas.alivio.toFixed(2)} res=${s.valvulas.reserva.toFixed(2)} S=${s.estabilidad.toFixed(2)} ${s.nivel}`;
function correr(nombre, seg, { presente = true, antes, cada, averias = 'nunca', semilla = 3 } = {}) {
  const sim = crearSimulacion({ semilla, averias });
  const log = [];
  sim.on('mensaje', m => log.push(`  [${sim.estado.t.toFixed(1)}s] ${m.tipo}: ${m.texto}`));
  antes?.(sim);
  console.log(`\n=== ${nombre}`);
  for (let i = 0; i <= seg * 30; i++) {
    sim.paso(1 / 30, { presente });
    if (cada) cada(sim, sim.estado.t);
    if (i % (30 * 10) === 0) console.log(`${sim.estado.t.toFixed(0).padStart(4)}s ${fmt(sim.estado)}`);
  }
  console.log(log.join('\n'));
  return sim;
}
correr('Nominal con regulador, 120 s', 120);
correr('Turno: bomba atascada sin hacer nada', 60, { antes: s => { s.accion('turno', 'iniciar'); s.forzarAveria('sobrecalentamiento'); } });
correr('Turno: bomba atascada, el jugador baja inyector y abre refrigerante a los 6 s, rearma a los 20 s', 60, {
  antes: s => { s.accion('turno', 'iniciar'); s.forzarAveria('sobrecalentamiento'); },
  cada: (s, t) => { if (Math.abs(t - 6) < 0.02) { s.accion('valvula', { id: 'inyector', valor: 0.3 }); s.accion('valvula', { id: 'refrigerante', valor: 1 }); }
    if (Math.abs(t - 20) < 0.02 || Math.abs(t - 21) < 0.02 || Math.abs(t - 22) < 0.02) s.accion('rearmarBomba'); if (Math.abs(t - 30) < 0.02) { s.accion('valvula', { id: 'inyector', valor: 0.55 }); s.accion('valvula', { id: 'refrigerante', valor: 0.5 }); } } });
correr('Turno: fuga sin hacer nada', 90, { antes: s => { s.accion('turno', 'iniciar'); s.forzarAveria('fuga', 'junta-2'); } });
correr('Turno: fuga sellada a los 12 s y relleno con reserva', 60, { antes: s => { s.accion('turno', 'iniciar'); s.forzarAveria('fuga', 'junta-2'); },
  cada: (s, t) => { for (const k of [12, 12.5, 13, 13.5]) if (Math.abs(t - k) < 0.02) s.accion('sellar'); if (Math.abs(t - 15) < 0.02) s.accion('valvula', { id: 'reserva', valor: 1 }); if (Math.abs(t - 30) < 0.02) s.accion('valvula', { id: 'reserva', valor: 0 }); } });
correr('Turno: contención sin hacer nada', 90, { antes: s => { s.accion('turno', 'iniciar'); s.forzarAveria('contencion'); } });
correr('Fuera de turno: contención sin hacer nada (regulador)', 90, { antes: s => { s.forzarAveria('contencion'); } });
correr('Fuera de turno: bomba atascada (regulador)', 90, { antes: s => { s.forzarAveria('sobrecalentamiento'); } });
correr('Fuera de turno: fuga (regulador)', 90, { antes: s => { s.forzarAveria('fuga'); } });
correr('Ausente: avería y drones', 40, { presente: false, antes: s => { s.forzarAveria('fuga'); } });
