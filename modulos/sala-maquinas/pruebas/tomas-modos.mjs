const PI = Math.PI;
export default [
  { n: 'valvula', x: 8.0, z: 9.55, yaw: PI - 0.68, pitch: -0.5, js: "return sala.interact('v-refrigerante')", s: 1.2, ms: 1200 },
  { n: 'valvula-2', js: "sala.interact('v-refrigerante', { valor: 0.93 }); return sala.modo", s: 0.3, ms: 700 },
  { n: 'fuga', x: 4.6, z: 9.3, yaw: 0.72, pitch: -0.05, js: "sala.cerrarModo(); sala.sim.accion('regulador', true); return !!sala.forzarAveria('fuga', 'junta-1')", s: 9, ms: 1500 },
  { n: 'fuga-2', x: 8.0, z: 8.6, yaw: 0.25 - PI / 2 + 0.6, pitch: 0.05, js: "sala.interact('fuga-1'); for (let i = 0; i < 4; i++) sala.interact('fuga-1'); return !!sala.forzarAveria('fuga', 'junta-2')", s: 8, ms: 1500 },
  { n: 'fuga-3', x: 4.0, z: 4.9, yaw: 0.3, pitch: -0.35, js: "for (let i = 0; i < 4; i++) sala.interact('fuga-2'); return !!sala.forzarAveria('fuga', 'junta-3')", s: 8, ms: 1500 },
  { n: 'calibrar', x: 8.2, z: 14.75, yaw: 0.68, pitch: 0, js: "for (let i = 0; i < 4; i++) sala.interact('fuga-3'); sala.forzarAveria('contencion'); for (let i = 0; i < 300; i++) sala.update(1/30, player); return sala.interact('contencion')", s: 1.2, ms: 1500 },
  { n: 'critico', x: 9.3, z: 12, yaw: PI / 2, pitch: 0, js: "sala.cerrarModo(); e.averias.length && 0; sala.forzarAveria('sobrecalentamiento'); sala.interact('v-inyector', { valor: 1 }); sala.interact('v-refrigerante', { valor: 0.2 }); let n = 0; while (e.temperatura < 0.9 && n++ < 1800) sala.update(1/30, player); return [e.temperatura, e.nivel, e.contencion]", s: 0, ms: 1500 },
  { n: 'critico-cerca', x: 8.4, z: 12.6, yaw: PI / 2 - 0.2, pitch: 0.02, ms: 900 },
  { n: 'scram', x: 9.0, z: 13.2, yaw: PI / 2 - 0.3, pitch: 0, js: "let n = 0; while (!e.enParada && n++ < 1800) sala.update(1/30, player); for (let i = 0; i < 150; i++) sala.update(1/30, player); return [e.temperatura, e.nivel, n]", ms: 1500 },
  { n: 'consola-parada', x: 3.6, z: 12, yaw: PI / 2, pitch: -0.05, ms: 1500 },
];
