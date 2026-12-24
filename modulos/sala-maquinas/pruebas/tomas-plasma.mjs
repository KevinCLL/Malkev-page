const PI = Math.PI;
export default [
  { n: 'p-calma', x: 8.2, z: 12.4, yaw: PI / 2 - 0.17, pitch: -0.03, ms: 1500 },
  { n: 'p-inestable', js: "sala.forzarAveria('contencion'); for (let i = 0; i < 26 * 30; i++) sala.update(1/30, player); return [e.contencion, e.temperatura, e.nivel]", ms: 1500 },
  { n: 'p-critico', js: "sala.forzarAveria('sobrecalentamiento'); sala.interact('v-inyector', { valor: 1 }); sala.interact('v-refrigerante', { valor: 0.2 }); let n = 0; while (e.temperatura < 0.9 && n++ < 1800) sala.update(1/30, player); return [e.contencion, e.temperatura, e.nivel]", ms: 1200 },
  { n: 'p-valvula', x: 8.0, z: 9.55, yaw: PI - 0.68, pitch: -0.5, js: "return sala.interact('v-refrigerante')", s: 1.2, ms: 1200 },
  { n: 'p-calibrar', x: 8.2, z: 14.75, yaw: 0.68, pitch: 0, js: "sala.cerrarModo(); return sala.interact('contencion')", s: 1.2, ms: 1500 },
  { n: 'p-inyector', x: 3.9, z: 14.7, yaw: -0.68, pitch: 0, js: "sala.cerrarModo(); return sala.interact('v-inyector')", s: 1.2, ms: 1500 },
];
