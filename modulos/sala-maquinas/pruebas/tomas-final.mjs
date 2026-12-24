// Repaso final de la demo: entrada, consola, válvula agarrada, crítico y parada
export default [
  { n: 'entrada', x: 9.6, z: 12, yaw: Math.PI / 2, pitch: 0.02, s: 5 },
  { n: 'valvula', x: 8.05, z: 9.45, yaw: Math.PI - 0.68, pitch: -0.2, js: "sala.update(1/30, player); for (let i = 0; i < 10; i++) sala.update(1/30, player); sala.interact('v-refrigerante'); return sala.modo;", s: 2 },
  { n: 'fuga', x: 8.6, z: 7.2, yaw: 0.2, pitch: -0.1, js: "sala.cerrarModo(); sala.forzarAveria('fuga', 'junta-3');", s: 6 },
  { n: 'critico', x: 9.4, z: 15, yaw: 2.35, pitch: 0.02, js: "sala.forzarAveria('sobrecalentamiento'); sala.forzarAveria('contencion');", s: 30 },
];
