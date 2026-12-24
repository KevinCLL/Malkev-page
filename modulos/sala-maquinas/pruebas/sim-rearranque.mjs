// Toda parada tiene salida: con cualquier combinación de averías y válvulas, el jugador puede volver a arrancar desde la sala.
import { crearSimulacion } from '../simulacion.js';
let peor = 0, mal = 0;
for (let caso = 0; caso < 8; caso++) for (const turno of [false, true]) {
  const sim = crearSimulacion({ semilla: 7 + caso, averias: 'manual' }), e = sim.estado, msj = []; sim.on('mensaje', m => msj.push(m.texto));
  const paso = (s, f) => { for (let i = 0; i < s * 30; i++) { sim.paso(1 / 30, { presente: true }); if (f?.()) return i / 30; } return s; };
  paso(5); if (turno) sim.accion('turno', 'iniciar'); else sim.accion('regulador', false);
  if (caso & 1) sim.forzarAveria('contencion'); if (caso & 2) sim.forzarAveria('fuga', 'junta-2'); if (caso & 4) sim.forzarAveria('sobrecalentamiento');
  sim.accion('valvula', { id: 'refrigerante', valor: 0, directo: true }); sim.accion('valvula', { id: 'inyector', valor: 1, directo: true });
  const tScram = paso(400, () => e.enParada); if (!e.enParada) { console.log('caso', caso, turno, 'no llegó a parar'); mal++; continue; }
  // el jugador hace lo que dice cada aviso
  let t = 0, hecho = new Set(); const avisos = [];
  while (e.enParada && t < 300) {
    const r = e.arranque > 0 ? null : sim.accion('arrancar'); if (r && !r.ok) { if (!hecho.has(r.motivo)) { hecho.add(r.motivo); avisos.push(`${t.toFixed(0)}s ${r.motivo}`); }
      if (/bomba|sobrecal/i.test(r.motivo)) sim.accion('rearmarBomba'); if (/fuga/i.test(r.motivo)) sim.accion('sellar', { lugar: e.averias.find(a => a.tipo === 'fuga')?.lugar }); if (/válvula de refrigerante/i.test(r.motivo)) sim.accion('valvula', { id: 'refrigerante', valor: 1, directo: true }); if (/reserva/i.test(r.motivo)) sim.accion('valvula', { id: 'reserva', valor: 1, directo: true }); }
    paso(1); t++;
  }
  peor = Math.max(peor, t); if (e.enParada) mal++;
  console.log(e.enParada ? 'MAL ' : 'bien', 'caso', caso, turno ? 'turno' : 'libre', `para a los ${tScram.toFixed(0)} s, arranca en ${t} s`, avisos.join(' · '));
}
console.log(mal ? `FALLOS ${mal}` : `todas arrancan; la más lenta en ${peor} s`);
