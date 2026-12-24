const PI = Math.PI;
// yaw 0 mira a −Z; PI/2 mira a −X
export default [
  { n: 'entrada', x: 9.6, z: 12, yaw: PI / 2, pitch: -0.02 },
  { n: 'consola', x: 3.45, z: 12, yaw: PI / 2, pitch: -0.12 },
  { n: 'consola-lado', x: 4.0, z: 15.2, yaw: PI / 2 - 0.75, pitch: -0.1 },
  { n: 'refrigerante', x: 8.05, z: 9.45, yaw: PI - 0.68, pitch: -0.2 },
  { n: 'inyector', x: 4.0, z: 14.55, yaw: -0.68, pitch: -0.2 },
  { n: 'contencion', x: 8.15, z: 14.65, yaw: 0.68, pitch: -0.12 },
  { n: 'babor', x: 8.6, z: 9.2, yaw: 0.45, pitch: -0.06 },
  { n: 'bomba', x: 4.4, z: 7.3, yaw: 1.1, pitch: -0.3 },
  { n: 'estribor', x: 8.2, z: 15.4, yaw: PI - 0.55, pitch: -0.04 },
  { n: 'popa-babor', x: 5.5, z: 2.6, yaw: PI + 0.35, pitch: -0.02 },
  { n: 'popa-estribor', x: 6.5, z: 21.4, yaw: 0.3, pitch: -0.02 },
  { n: 'pozo', x: 6.0, z: 14.4, yaw: 0, pitch: -0.55 },
];
