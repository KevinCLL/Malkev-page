import { crearSimulacion } from '../simulacion.js';
const s = crearSimulacion({ semilla: 5, averias: 'nunca' });
s.on('mensaje', m => console.log(s.estado.t.toFixed(1), m.tipo, m.texto));
s.accion('turno', 'iniciar'); for (let i = 0; i < 30 * 5; i++) s.paso(1/30, { presente: true });
for (let i = 0; i < 30 * 50; i++) s.paso(1/30, { presente: false });
console.log(s.estado.modo, s.estado.turno);
s.accion('valvula', { id: 'refrigerante', valor: 0.1, directo: true }); for (let i = 0; i < 30 * 10; i++) s.paso(1/30, { presente: false }); console.log(s.estado.modo, s.estado.nivel);
