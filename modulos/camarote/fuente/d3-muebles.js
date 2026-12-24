
/* ------------------------------------------------------------------------------------------------
   La sala: revestimiento, alcoba con la litera, escritorio, aparador con la balda, butaca, armario…
   Todo lo que no se mueve va al taller. Las cotas salen de la planta, así que se adapta a otros tamaños.
   ------------------------------------------------------------------------------------------------ */
const NOGAL = 0xffffff, NOGAL_OSC = 0x9a8a86, NOGAL_CLARO = 0xffe6cf, LATON = 0xd9a866, ACERO = 0x8f86ad, GRAFITO = 0x2a2438, CIRUELA = 0x80587f, OCRE = 0xc98a3c, VIOLETA_PARED = 0x77589a;

// generador: cede el paso entre mueble y mueble
function* construirSala({ T, M, R, W, D, H, calidad, medio }) {
  const xL = -W / 2, xR = W / 2, zB = -D / 2, zF = D / 2, yT = H - 0.034, A = 1.36, zA = zB + 1.62, zP = zB + 0.26;
  const col = [], P = {};                        // colisiones y puntos de interés
  const colisiona = (x0, z0, x1, z1) => col.push([x0, z0, x1, z1]);
  const amplia = W >= 8 && D >= 6.6;
  T.limites = { x0: xL + 0.02, x1: xR - 0.02, y0: 0, y1: yT, z0: zB + 0.02, z1: zF - 0.02 };

  /* ---- revestimiento ---- */
  const LV = [1.056, 1.09, 1.15, 1.25, 1.4], techoV = [yT - 0.06, yT - 0.16, yT - 0.32, yT - 0.55];
  // muro a lo largo de un eje: `u` es el eje horizontal (0 = x, 2 = z), `f` la cota fija y `s` hacia dónde mira
  const muro = (u, f, s, a, b, { alto = yT, desde = 0, led = true } = {}) => {
    const U = rango(a, b, calidad === 'baja' ? 0.24 : 0.15), o = u === 0 ? 2 : 0, cj = (h0, h1, grueso, mat, op) => { const X = [0, 0], F = s > 0 ? [f - 0.02, f - 0.02 + grueso] : [f + 0.02 - grueso, f + 0.02]; X[0] = a; X[1] = b; return u === 0 ? T.caja(mat, X, [h0, h1], F, { ocl: false, ...op }) : T.caja(mat, F, [h0, h1], X, { ocl: false, ...op }); };
    if (desde <= 0) {
      cj(0, 0.09, 0.045, M.madera, { color: NOGAL_OSC, r: 0.006, paso: 0.5 });
      T.pon(M.liston, geoRejilla(U, rango(0.09, 1.02, 0.16), f + s * 0.012, u, 1, s), {}, { uv: (x, y) => [x / 0.4, y] });
      cj(1.02, 1.05, 0.062, M.madera, { r: 0.008, paso: 0.4 });
      if (led) { const e = s > 0 ? [f, f + 0.014] : [f - 0.014, f]; u === 0 ? T.caja(M.neonTiras, [a + 0.02, b - 0.02], [1.05, 1.074], e, { ocl: false, r: 0, paso: 9 }) : T.caja(M.neonTiras, e, [1.05, 1.074], [a + 0.02, b - 0.02], { ocl: false, r: 0, paso: 9 }); const q = f + s * 0.05; T.tira(G_TIRAS, u === 0 ? [a, 1.07, q] : [q, 1.07, a], u === 0 ? [b, 1.07, q] : [q, 1.07, b], 0.085, { alcance: 1.5 }); }
    }
    T.pon(M.pared, geoRejilla(U, rango(Math.max(desde, 1.05), alto, calidad === 'baja' ? 0.2 : 0.13, [...LV, ...techoV]), f, u, 1, s, { esc: 1.7 }), {}, { color: VIOLETA_PARED });
  };
  muro(0, zB + 0.02, 1, xL, -A); muro(0, zB + 0.02, 1, A, xR);
  muro(2, xL + 0.02, 1, zB, zF); muro(2, xR - 0.02, -1, zB, zF);
  const hueco = Math.min(1.56, W / 2 - 1);
  muro(0, zF - 0.02, -1, xL, -hueco); muro(0, zF - 0.02, -1, hueco, xR);
  for (const s of [-1, 1]) T.caja(M.madera, s < 0 ? [-hueco - 0.05, -hueco] : [hueco, hueco + 0.05], [0, yT], [zF - 0.075, zF], { color: NOGAL_OSC, ocl: false, paso: 0.3 });
  for (const [x, z] of [[xL, zB], [xR, zB], [xL, zF], [xR, zF]]) T.caja(M.madera, [x < 0 ? x : x - 0.06, x < 0 ? x + 0.06 : x], [0, yT], [z < 0 ? z : z - 0.06, z < 0 ? z + 0.06 : z], { color: NOGAL_OSC, ocl: false, paso: 0.3 });
  yield;
  // tarima y techo
  T.pon(M.suelo, geoRejilla(rango(xL, xR, 0.15, [-A - 0.05, A + 0.05]), rango(zB, zF, 0.15, [zA + 0.03, zA + 0.08]), 0.012, 0, 2, 1), {}, { uv: (x, z) => [z / 2.1, x / 2.1] });
  const cornisa = 0.46, yC = 2.62;
  { const g = geoRejilla(rango(xL, xR, 0.28, [xL + cornisa, xL + cornisa + 0.1, xL + cornisa + 0.24, xR - cornisa, xR - cornisa - 0.1, xR - cornisa - 0.24, xL + cornisa - 0.12, xR - cornisa + 0.12]), rango(zB, zF, 0.28), yT, 0, 2, -1, { esc: 1.7 }); g.userData.techo = 0.3; T.pon(M.pared, g, {}, { color: 0x7a68ad }); }
  // cornisa lateral con la tira escondida encima: ilumina el techo, no los ojos
  for (const s of [-1, 1]) {
    const e = s < 0 ? xL : xR, i = e - s * cornisa, X = s < 0 ? [e, i] : [i, e];
    T.caja(M.madera, X, [yC, yC + 0.07], [zB, zF], { color: NOGAL_OSC, paso: 0.3, r: 0.01 });
    T.caja(M.neonTiras, s < 0 ? [i - 0.05, i - 0.035] : [i + 0.035, i + 0.05], [yC + 0.07, yC + 0.094], [zB + 0.1, zF - 0.1], { ocl: false, r: 0, paso: 9 });
    T.tira(G_TIRAS, [i - s * -0.06, yC + 0.11, zB + 0.1], [i - s * -0.06, yC + 0.11, zF - 0.1], 0.5, { alcance: 2.9 });
  }
  yield;
  // dos vigas que prolongan la alcoba hasta la puerta
  for (const s of [-1, 1]) T.caja(M.madera, s < 0 ? [-A, -A + 0.13] : [A - 0.13, A], [yT - 0.17, yT], [zB + 1.2, zF], { color: NOGAL_OSC, paso: 0.3, r: 0.012 });

  yield;
  /* ---- alcoba ---- */
  const ojo = { x: 0, y: 1.37, z: zB + 0.05, r: 0.56 };
  {
    const y0 = 0.3, y1 = 2.16, x0 = -1.22, x1 = 1.22;
    const g = geoParam(72, 9, (u, v) => {
      const a = u * TAU, c = Math.cos(a), s = Math.sin(a), t = Math.min(Math.abs(c) > 1e-6 ? ((c > 0 ? x1 : x0) - ojo.x) / c : 1e9, Math.abs(s) > 1e-6 ? ((s > 0 ? y1 : y0) - ojo.y) / s : 1e9), k = Math.pow(v, 1.35), r = lerp(ojo.r, t, k);
      return [ojo.x + c * r, ojo.y + s * r, zP];
    }, { invertir: true });
    const p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { uv.setXY(i, p.getX(i) / 0.62, p.getY(i) / 0.31); n.setXYZ(i, 0, 0, 1); }
    T.pon(M.capitone, g, {}, { color: 0x6a4d9e });
    // aro, tubo hasta el cristal y tornillos
    T.pon(M.metal, geoTorno([[0.715, -0.005], [0.705, 0.03], [0.67, 0.05], [0.6, 0.044], [0.568, 0.02], [0.558, -0.004]], 72), { x: ojo.x, y: ojo.y, z: zP, rx: Math.PI / 2 }, { color: 0x8f84b0 });
    T.pon(M.mate, geoTorno([[0.558, -0.004], [0.556, -0.03], [0.556, -0.1], [0.556, -0.16], [0.556, -0.215]], 72), { x: ojo.x, y: ojo.y, z: zP, rx: Math.PI / 2 }, { color: 0x3a3056 });
    T.pon(M.metal, new THREE.TorusGeometry(0.578, 0.011, 10, 80), { x: ojo.x, y: ojo.y, z: zP + 0.036 }, { color: LATON });
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU; T.pon(M.metal, new THREE.CylinderGeometry(0.0125, 0.0145, 0.014, 6), { x: ojo.x + Math.cos(a) * 0.65, y: ojo.y + Math.sin(a) * 0.65, z: zP + 0.053, rx: Math.PI / 2, orden: 'XYZ' }, { color: LATON }); }
    T.disco(G_OJO, [ojo.x, ojo.y, zP + 0.02], [0, 0, 1], 0.5, 1.15, { alcance: 5 });
  }
  yield;
  for (const s of [-1, 1]) {
    T.caja(M.madera, s < 0 ? [-1.29, -1.22] : [1.22, 1.29], [0, 2.3], [zB, zA - 0.1], { paso: 0.16, veta: 1 });
    T.caja(M.madera, s < 0 ? [-A, -1.2] : [1.2, A], [0, 2.34], [zA - 0.12, zA], { paso: 0.16, veta: 1, r: 0.012 });
    // cantoneras curvas del arco
    const sh = new THREE.Shape(), q = 0.24; sh.moveTo(0, 0); sh.lineTo(q, 0); sh.absarc(q, -q, q, Math.PI / 2, Math.PI, false); sh.lineTo(0, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false, curveSegments: 14 });
    if (s > 0) { g.scale(-1, 1, 1); const ix = g.attributes.position; const a = ix.array, nn = g.attributes.normal.array, uu = g.attributes.uv.array; for (let i = 0; i < ix.count; i += 3) { for (let k = 0; k < 3; k++) { let t = a[(i + 1) * 3 + k]; a[(i + 1) * 3 + k] = a[(i + 2) * 3 + k]; a[(i + 2) * 3 + k] = t; t = nn[(i + 1) * 3 + k]; nn[(i + 1) * 3 + k] = nn[(i + 2) * 3 + k]; nn[(i + 2) * 3 + k] = t; } for (let k = 0; k < 2; k++) { const t = uu[(i + 1) * 2 + k]; uu[(i + 1) * 2 + k] = uu[(i + 2) * 2 + k]; uu[(i + 2) * 2 + k] = t; } } g.computeVertexNormals(); }
    T.pon(M.madera, g, { x: s * 1.2, y: 2.161, z: zA - 0.11 });
  }
  yield;
  T.pon(M.capitone, geoRejilla(rango(zP, zA - 0.12, 0.12), rango(0.34, 1.12, 0.12), -1.212, 2, 1, 1, {}), {}, { color: 0x6a4d9e, uv: (z, y) => [z / 0.62, y / 0.31] });
  T.caja(M.madera, [-1.222, -1.2], [1.12, 1.15], [zP, zA - 0.12], { ocl: false, color: NOGAL_CLARO });
  T.caja(M.madera, [-1.29, 1.29], [2.16, 2.24], [zB, zA - 0.1], { paso: 0.16 });
  T.caja(M.madera, [-A, 1.36], [2.16, 2.34], [zA - 0.12, zA], { paso: 0.18, r: 0.012 });
  T.caja(M.madera, [-A, A], [2.24, 2.34], [zB, zA - 0.12], { paso: 0.3, color: NOGAL_OSC });
  // altillo con dos puertas
  T.caja(M.madera, [-A, A], [2.34, yT], [zB, zB + 1.18], { paso: 0.24, color: NOGAL_OSC });
  for (const s of [-1, 1]) { T.caja(M.madera, s < 0 ? [-A + 0.03, -0.006] : [0.006, A - 0.03], [2.365, yT - 0.03], [zB + 1.18, zB + 1.198], { paso: 0.2, r: 0.005, veta: 0 }); T.caja(M.metal, s < 0 ? [-0.2, -0.05] : [0.05, 0.2], [2.41, 2.42], [zB + 1.2, zB + 1.222], { color: LATON, ocl: false, r: 0.004, paso: 1 }); }
  yield;
  // tiras: bajo el dosel y bajo la cama
  T.caja(M.neonTiras, [-0.96, 0.96], [2.145, 2.16], [zA - 0.16, zA - 0.125], { ocl: false, r: 0, paso: 9 });
  T.tira(G_TIRAS, [-1.15, 2.13, zA - 0.17], [1.15, 2.13, zA - 0.17], 0.34, { alcance: 2.2, n: [0, -0.8, -0.6] });
  T.caja(M.neonTiras, [-1.18, 1.18], [0.076, 0.086], [zA - 0.105, zA - 0.095], { ocl: false, r: 0, paso: 9 });
  T.tira(G_TIRAS, [-1.16, 0.07, zA - 0.06], [1.16, 0.07, zA - 0.06], 0.3, { alcance: 1.5, n: [0, -0.55, 0.83] });
  // somier con cajones, larguero y repisa del cabecero
  T.caja(M.mate, [-1.2, 1.2], [0, 0.09], [zP, zA - 0.11], { color: 0x15101f, paso: 0.4 });
  T.caja(M.madera, [-1.22, 1.22], [0.09, 0.34], [zP, zA - 0.012], { color: NOGAL_OSC, paso: 0.2 });
  for (let i = 0; i < 3; i++) { const x = -1.21 + i * 0.8075; T.caja(M.madera, [x + 0.006, x + 0.8], [0.104, 0.328], [zA - 0.012, zA + 0.008], { paso: 0.13, r: 0.005, ocl: false, veta: 0 }); T.caja(M.metal, [x + 0.3, x + 0.505], [0.27, 0.281], [zA + 0.008, zA + 0.03], { color: LATON, r: 0.004, ocl: false, paso: 1 }); }
  T.caja(M.madera, [-1.22, 1.22], [0.34, 0.39], [zA - 0.05, zA - 0.002], { paso: 0.2, r: 0.01 });
  T.caja(M.madera, [-1.22, -0.975], [0.34, 0.68], [zP, zA - 0.05], { paso: 0.12, r: 0.008 });
  const cama = { x0: -0.965, x1: 1.17, z0: zP + 0.02, z1: zA - 0.052, y1: 0.565 };
  T.pon(M.sabana, geoCaja(cama.x1 - cama.x0, 0.225, cama.z1 - cama.z0, { r: 0.05, seg: 3, paso: 0.09, esc: 0.5 }), { x: (cama.x0 + cama.x1) / 2, y: 0.4525, z: (cama.z0 + cama.z1) / 2 }, { color: 0xe6dcf4 });
  T.ocluye((cama.x0 + cama.x1) / 2, 0.44, (cama.z0 + cama.z1) / 2, 1.06, 0.115, (cama.z1 - cama.z0) / 2 - 0.02);
  yield;
  // almohadas: superelipsoides con el hueco de la cabeza
  const almohada = (cx, cy, cz, rx, ry, rz, hueco2, mat, color, t = {}) => {
    const g = geoParam(36, 22, (u, v) => {
      const th = u * TAU, ph = (v - 0.5) * Math.PI, pw = (q, e) => Math.sign(q) * Math.pow(Math.abs(q), e), cp = pw(Math.cos(ph), 0.42), sp = pw(Math.sin(ph), 0.85);
      let x = pw(Math.cos(th), 0.5) * cp, z = pw(Math.sin(th), 0.5) * cp, y = sp;
      const borde = 1 - Math.pow(Math.max(Math.abs(x), Math.abs(z)), 3) * 0.55; y *= borde;
      const arruga = Math.sin(x * 9 + z * 4) * 0.02 + Math.sin(z * 13 - x * 5) * 0.015;
      if (y > 0) y -= hueco2 * Math.exp(-(x * x) / 0.25 - (z * z) / 0.2);
      return [x * rx, y * ry + arruga * ry * 1.6, z * rz];
    }, { uv: (u, v) => [u * 4, v * 3], invertir: true });
    T.pon(mat, g, { x: cx, y: cy, z: cz, ...t }, { color });
    if (!hueco2) for (const s of [-1, 1]) { const b = new THREE.SphereGeometry(0.0125, 14, 8); b.scale(1, 0.5, 1); b.translate(0, s * ry * 0.985, 0); T.pon(M.tejido, b, { x: cx, y: cy, z: cz, ...t }, { color: new THREE.Color(color).multiplyScalar(0.62) }); }
  };
  const almo = { cx: -0.73, cy: 0.635, cz: zB + 0.92, rx: 0.215, ry: 0.085, rz: 0.36 };
  almohada(almo.cx, almo.cy, almo.cz, almo.rx, almo.ry, almo.rz, 0.45, M.sabana, 0xf1eafa, { rz: 0.1, ry: 0.04 });
  almohada(-0.72, 0.745, zP + 0.16, 0.2, 0.075, 0.2, 0, M.tejido, OCRE, { rx: 1.2, ry: 0.35, rz: 0.1 });
  almohada(0.74, 0.755, zP + 0.15, 0.18, 0.07, 0.18, 0, M.tejido, 0x3f8f8b, { rx: 1.22, ry: -0.3, rz: -0.12 });
  T.ocluye(-0.73, 0.63, zB + 0.92, 0.17, 0.05, 0.3);
  yield;
  // cortinas recogidas a los lados
  for (const s of [-1, 1]) {
    const g = geoParam(56, 16, (u, v) => {
      const y = lerp(0.6, 2.13, v), nudo = Math.exp(-Math.pow((y - 1.18) / 0.3, 2)), ancho = lerp(0.24, 0.1, nudo) * (y > 1.18 ? 1 : 0.92), x = s * (1.198 - ancho * u), on = Math.sin(u * TAU * 6 + s) * lerp(0.032, 0.014, nudo);
      return [x, y, zA - 0.215 + on + Math.sin(u * TAU * 2.5) * 0.012];
    }, { uv: (u, v) => [u * 6, v * 10], invertir: s > 0 });
    T.pon(M.tejido, g, {}, { color: CIRUELA });
    T.pon(M.metal, new THREE.TorusGeometry(0.055, 0.007, 8, 26), { x: s * 1.148, y: 1.18, z: zA - 0.215, rx: Math.PI / 2, s: [1, 0.72, 1] }, { color: LATON });
      }
  T.pon(M.metal, geoTubo([[-1.2, 2.13, zA - 0.215], [0, 2.13, zA - 0.215], [1.2, 2.13, zA - 0.215]], 0.008, { seg: 6, lados: 8 }), {}, { color: LATON });
  yield;
  // aplique de lectura
  P.aplique = [-1.1, 1.36, zB + 0.62];
  T.pon(M.metal, new THREE.CylinderGeometry(0.045, 0.05, 0.02, 24), { x: -1.205, y: 1.42, z: zB + 0.62, rz: Math.PI / 2, orden: 'XYZ' }, { color: LATON });
  T.pon(M.metal, geoTubo([[-1.2, 1.42, zB + 0.62], [-1.13, 1.46, zB + 0.62], [-1.1, 1.43, zB + 0.62]], 0.007), {}, { color: LATON });
  T.pon(M.metal, geoTorno([[0.075, -0.05], [0.062, 0.0], [0.03, 0.035], [0.001, 0.042]], 26), { x: -1.1, y: 1.4, z: zB + 0.62 }, { color: LATON });
  T.pon(M.neonCalida, new THREE.SphereGeometry(0.034, 16, 10), { x: -1.1, y: 1.372, z: zB + 0.62 }, { color: new THREE.Color(2.6, 1.75, 0.95) });
  T.punto(G_CALIDA, [-1.08, 1.33, zB + 0.62], 0.8, { alcance: 4.2, r: 0.04, n: [0.35, -1, 0.1], cono: [0.3, -0.45] });
  // sobre la repisa: libro de cabecera y gafas
  T.en({ x: -1.1, y: 0.68, z: zB + 0.62, ry: 0.22 }, () => { T.caja(M.mate, [-0.07, 0.07], [0.003, 0.021], [-0.1, 0.1], { color: 0xe9dcc4, r: 0.002, paso: 1, ocl: false }); T.caja(M.mate, [-0.075, 0.075], [0, 0.003], [-0.104, 0.104], { color: 0x7a2f45, r: 0.001, paso: 1, ocl: false }); T.caja(M.mate, [-0.075, 0.075], [0.021, 0.025], [-0.104, 0.104], { color: 0x7a2f45, r: 0.001, paso: 1, ocl: false }); T.caja(M.mate, [0.02, 0.028], [0.01, 0.012], [0.09, 0.15], { color: 0xf0c04a, r: 0, paso: 1, ocl: false }); });
  for (const s of [-1, 1]) T.pon(M.metal, new THREE.TorusGeometry(0.021, 0.0022, 6, 22), { x: -1.1, y: 0.7085, z: zB + 0.62 + s * 0.028, rx: Math.PI / 2 }, { color: LATON });
  // guirnalda de bombillas en el frente del dosel
  { const n = 27, tramos = 3, pts = []; for (let i = 0; i <= n; i++) { const u = i / n, k = (u * tramos) % 1, c = 0.13 * (1 - Math.pow(2 * k - 1, 2)); pts.push([lerp(-1.3, 1.3, u), 2.315 - c, zA + 0.016]); }
    T.pon(M.mate, geoTubo(pts, 0.0022, { seg: 90, lados: 4 }), {}, { color: 0x1a1426 });
    pts.forEach(([x, y, z], i) => { T.pon(M.neonCalida, new THREE.SphereGeometry(0.0125, 8, 6), { x, y: y - 0.016, z }, { color: new THREE.Color(2.2, 1.4, 0.7).multiplyScalar(0.8 + 0.4 * ((i * 0.618) % 1)) }); });
    T.tira(G_CALIDA, [-1.28, 2.23, zA + 0.05], [1.28, 2.23, zA + 0.05], 0.17, { alcance: 3.6 }); }
  colisiona(-A, zB, A, zA + 0.03);

  yield;
  /* ---- escritorio ---- */
  const dAncho = Math.min(1.9, W / 2 - A - 0.32), dx1 = -A - 0.2, dx0 = dx1 - dAncho, xm = dx0 + (dAncho - 0.42) / 2 + 0.02, yM = 0.77;
  T.caja(M.madera, [dx0, dx1], [0.735, yM], [zB + 0.025, zB + 0.73], { paso: 0.09, r: 0.01, color: NOGAL_CLARO });
  T.caja(M.madera, [dx0 + 0.03, dx0 + 0.07], [0, 0.735], [zB + 0.05, zB + 0.68], { color: NOGAL_OSC, veta: 1 });
  T.caja(M.madera, [dx1 - 0.44, dx1 - 0.03], [0.05, 0.735], [zB + 0.05, zB + 0.66], { color: NOGAL_OSC });
  for (let i = 0; i < 3; i++) { const y = 0.07 + i * 0.222; T.caja(M.madera, [dx1 - 0.434, dx1 - 0.036], [y, y + 0.214], [zB + 0.66, zB + 0.678], { ocl: false, paso: 0.12, r: 0.005, veta: 0 }); T.caja(M.metal, [dx1 - 0.3, dx1 - 0.17], [y + 0.155, y + 0.165], [zB + 0.678, zB + 0.7], { ocl: false, color: LATON, r: 0.004, paso: 1 }); }
  T.caja(M.madera, [dx0 + 0.07, dx1 - 0.44], [0.4, 0.735], [zB + 0.045, zB + 0.065], { color: NOGAL_OSC });
  colisiona(dx0, zB, dx1, zB + 0.72);
  // monitor de tubo: cuerpo, marco y pie. La pantalla viva la pone el módulo
  const pant = { x: xm, y: 1.12, z: zB + 0.432, w: 0.62, h: 0.3875 };
  T.caja(M.satin, [xm - 0.375, xm + 0.375], [0.86, 1.375], [zB + 0.2, zB + 0.41], { r: 0.035, seg: 4, color: 0x3a3352, paso: 0.2 });
  T.pon(M.satin, geoCaja(0.56, 0.4, 0.13, { r: 0.05, seg: 3 }), { x: xm, y: 1.12, z: zB + 0.15 }, { color: 0x2e2843 });
  T.caja(M.satin, [xm - 0.36, xm + 0.36], [pant.y + 0.2, pant.y + 0.24], [zB + 0.405, zB + 0.445], { r: 0.012, seg: 2, color: 0x4a4268, ocl: false }); T.caja(M.satin, [xm - 0.36, xm + 0.36], [pant.y - 0.25, pant.y - 0.2], [zB + 0.405, zB + 0.445], { r: 0.012, seg: 2, color: 0x4a4268, ocl: false });
  for (const s of [-1, 1]) T.caja(M.satin, s < 0 ? [xm - 0.36, xm - 0.314] : [xm + 0.314, xm + 0.36], [pant.y - 0.22, pant.y + 0.22], [zB + 0.405, zB + 0.445], { r: 0.012, seg: 2, color: 0x4a4268, ocl: false });
  T.pon(M.neonFijo, new THREE.SphereGeometry(0.005, 8, 6), { x: xm + 0.3, y: pant.y - 0.225, z: zB + 0.446 }, { color: new THREE.Color(0.5, 2.0, 1.1) });
  for (let i = 0; i < 2; i++) T.pon(M.satin, new THREE.CylinderGeometry(0.0095, 0.011, 0.012, 16), { x: xm + 0.22 + i * 0.035, y: pant.y - 0.225, z: zB + 0.448, rx: Math.PI / 2, orden: 'XYZ' }, { color: 0x1d182b });
  T.caja(M.satin, [xm - 0.13, xm + 0.13], [yM, yM + 0.022], [zB + 0.2, zB + 0.42], { r: 0.01, seg: 2, color: 0x2e2843 }); T.caja(M.satin, [xm - 0.06, xm + 0.06], [yM + 0.02, 0.88], [zB + 0.24, zB + 0.34], { color: 0x2e2843 });
  T.tira(G_TIRAS, [xm - 0.28, 1.1, zB + 0.5], [xm + 0.28, 1.1, zB + 0.5], 0.045, { alcance: 1.6 });
  yield;
  // teclado
  T.en({ x: xm, y: yM, z: zB + 0.585, rx: 0.05 }, () => {
    T.caja(M.satin, [-0.215, 0.215], [0, 0.017], [-0.07, 0.07], { r: 0.007, seg: 2, color: 0x2b2540, paso: 0.4 });
    for (let f = 0; f < 5; f++) { const n = f === 4 ? 7 : 13, w = f === 4 ? [0.03, 0.03, 0.03, 0.19, 0.03, 0.03, 0.03] : null; let x = -0.205; for (let i = 0; i < n; i++) { const kw = w ? w[i] : 0.0285; T.pon(M.satin, geoCaja(kw - 0.003, 0.009, 0.021, { r: 0.002, paso: 1 }), { x: x + kw / 2, y: 0.021, z: -0.052 + f * 0.0255 }, { color: (f === 0 && i === 0) ? 0xc96a8a : (i === 12 || f === 4 && i !== 3) ? 0x5d5288 : 0xa79dcf }); x += kw + (w ? 0.0035 : 0.0031); } }
  });
  // flexo articulado
  P.flexo = [dx0 + 0.27, 1.27, zB + 0.46];
  {
    const b = [dx0 + 0.15, yM, zB + 0.16], c = [dx0 + 0.09, 1.13, zB + 0.17], t = [dx0 + 0.23, 1.33, zB + 0.42];
    T.pon(M.metal, geoTorno([[0.001, 0.028], [0.03, 0.027], [0.078, 0.016], [0.082, 0.006], [0.08, 0]].reverse(), 30), { x: b[0], y: b[1], z: b[2] }, { color: LATON });
    for (const [p, q] of [[b, c], [c, t]]) for (const o of [-0.011, 0.011]) T.pon(M.metal, geoTubo([[p[0], p[1] + 0.02, p[2] + o], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 0.01, (p[2] + q[2]) / 2 + o], [q[0], q[1], q[2] + o]], 0.0048, { seg: 5, lados: 6 }), {}, { color: LATON });
    T.pon(M.metal, new THREE.CylinderGeometry(0.014, 0.014, 0.04, 14), { x: c[0], y: c[1], z: c[2], rx: Math.PI / 2 }, { color: ACERO });
    T.pon(M.satin, geoTorno([[0.09, -0.075], [0.066, -0.01], [0.034, 0.04], [0.02, 0.05], [0.001, 0.052]], 30), { x: t[0] + 0.03, y: t[1] - 0.02, z: t[2] + 0.03, rz: 0.2, rx: 0.12 }, { color: 0x8a3f63 });
    T.pon(M.neonFlexo, new THREE.SphereGeometry(0.03, 14, 10), { x: t[0] + 0.038, y: t[1] - 0.06, z: t[2] + 0.034 }, { color: new THREE.Color(3.2, 2.5, 1.7) });
    T.punto(G_FLEXO, [t[0] + 0.045, t[1] - 0.08, t[2] + 0.04], 0.34, { r: 0.03, n: [0.3, -1, 0.14], cono: [0.5, -0.55], alcance: 3.4, muestras: 4 });
    T.punto(G_FLEXO, [t[0] + 0.045, t[1] - 0.08, t[2] + 0.04], 0.3, { r: 0.03, n: [0.3, -1, 0.14], cono: [0.72, 0.3], alcance: 2.6 });
    T.mancha(b[0], yM + 0.001, b[2], 0.13, 0.13, 0.55);
  }
  yield;
  // cuaderno, boli y bandeja del dado
  T.en({ x: dx0 + 0.36, y: yM, z: zB + 0.56, ry: 0.24 }, () => { T.caja(M.mate, [-0.075, 0.075], [0, 0.012], [-0.105, 0.105], { r: 0.003, color: 0x2f2a55, paso: 1 }); T.caja(M.mate, [-0.071, 0.071], [0.012, 0.0145], [-0.1, 0.1], { r: 0.001, color: 0xefe7d6, paso: 1, ocl: false }); T.pon(M.metal, new THREE.CylinderGeometry(0.0038, 0.0038, 0.135, 10), { x: 0.02, y: 0.019, z: 0, rx: Math.PI / 2, rz: 0.5, orden: 'YXZ' }, { color: LATON }); });
  P.dado = [dx1 - 0.23, yM + 0.006, zB + 0.27];
  T.pon(M.tejido, geoTorno([[0.001, 0.005], [0.1, 0.005], [0.108, 0.008], [0.118, 0.03], [0.124, 0.03], [0.122, 0.004], [0.12, 0]].reverse(), 6), { x: P.dado[0], y: yM, z: P.dado[2], ry: 0.3 }, { color: 0x5a2b3a });
  P.taza = [dx1 - 0.36, yM, zB + 0.55];
  T.pon(M.mate, new THREE.CylinderGeometry(0.052, 0.052, 0.004, 28), { x: P.taza[0], y: yM + 0.002, z: P.taza[2] }, { color: 0x8c6a4a });
  // silla giratoria
  const silla = { x: xm + 0.03, z: zB + 1.12 };
  T.en({ x: silla.x, z: silla.z, ry: 0.32 }, () => {
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; T.pon(M.metal, geoCaja(0.27, 0.022, 0.034, { r: 0.008, paso: 1 }), { x: Math.cos(a) * 0.14, y: 0.075, z: -Math.sin(a) * 0.14, ry: a }, { color: 0x5b5380 }); T.pon(M.mate, new THREE.SphereGeometry(0.03, 12, 8), { x: Math.cos(a) * 0.27, y: 0.03, z: -Math.sin(a) * 0.27 }, { color: 0x17121f }); }
    T.pon(M.metal, new THREE.CylinderGeometry(0.022, 0.028, 0.34, 14), { y: 0.26 }, { color: ACERO });
    T.pon(M.tejido, geoCaja(0.48, 0.085, 0.46, { r: 0.04, seg: 3, paso: 0.12, esc: 0.12 }), { y: 0.475 }, { color: CIRUELA }); T.ocluye(0, 0.47, 0, 0.22, 0.035, 0.21);
    T.pon(M.tejido, geoCaja(0.44, 0.46, 0.075, { r: 0.036, seg: 3, paso: 0.12, esc: 0.12 }), { y: 0.83, z: 0.235, rx: 0.13 }, { color: CIRUELA }); T.ocluye(0, 0.83, 0.235, 0.2, 0.21, 0.03);
    T.pon(M.metal, geoTubo([[0, 0.43, 0.1], [0, 0.45, 0.27], [0, 0.75, 0.285]], 0.013, { seg: 10 }), {}, { color: ACERO });
  });
  yield;
  colisiona(silla.x - 0.24, silla.z - 0.24, silla.x + 0.24, silla.z + 0.27);
  // corcho con marco
  const corcho = { x: xm, y: 1.79, z: zB + 0.03, w: Math.min(1.3, dAncho - 0.3), h: 0.62 };
  T.pon(M.corcho, geoRejilla(rango(corcho.x - corcho.w / 2, corcho.x + corcho.w / 2, 0.13), rango(corcho.y - corcho.h / 2, corcho.y + corcho.h / 2, 0.12), corcho.z + 0.012, 0, 1, 1, {}), {}, { uv: (x, y) => [(x - corcho.x) / 1.32 + 0.5, (y - corcho.y) / 0.66 + 0.5] });
  const marco = (cx, cy, z, w, h, g = 0.028, prof = 0.03, mat = M.madera, color = NOGAL_CLARO) => { T.caja(mat, [cx - w / 2 - g, cx + w / 2 + g], [cy + h / 2, cy + h / 2 + g], [z, z + prof], { color, ocl: false, r: 0.005, paso: 0.3 }); T.caja(mat, [cx - w / 2 - g, cx + w / 2 + g], [cy - h / 2 - g, cy - h / 2], [z, z + prof], { color, ocl: false, r: 0.005, paso: 0.3 }); for (const s of [-1, 1]) T.caja(mat, s < 0 ? [cx - w / 2 - g, cx - w / 2] : [cx + w / 2, cx + w / 2 + g], [cy - h / 2, cy + h / 2], [z, z + prof], { color, ocl: false, r: 0.005, paso: 0.3, veta: 1 }); };
  marco(corcho.x, corcho.y, corcho.z - 0.01, corcho.w, corcho.h, 0.024);

  yield;
  /* ---- segundo ojo de buey, pequeño, sobre la planta ---- */
  const ojo2 = calidad === 'baja' || !amplia ? null : { x: xL + 0.52, y: 1.98, z: zB + 0.034, r: 0.24 };
  if (ojo2) {
    T.pon(M.metal, geoTorno([[0.325, -0.01], [0.32, 0.04], [0.298, 0.062], [0.262, 0.058], [0.244, 0.035], [0.24, 0.006]], 48), { x: ojo2.x, y: ojo2.y, z: zB + 0.022, rx: Math.PI / 2 }, { color: 0xa79bc6 });
    T.pon(M.metal, new THREE.TorusGeometry(0.25, 0.006, 8, 50), { x: ojo2.x, y: ojo2.y, z: zB + 0.076 }, { color: LATON });
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; T.pon(M.metal, new THREE.CylinderGeometry(0.0075, 0.009, 0.01, 6), { x: ojo2.x + Math.cos(a) * 0.285, y: ojo2.y + Math.sin(a) * 0.285, z: zB + 0.084, rx: Math.PI / 2, orden: 'XYZ' }, { color: LATON }); }
    T.disco(G_OJO, [ojo2.x, ojo2.y, zB + 0.09], [0, 0, 1], 0.2, 0.3, { alcance: 2.6, muestras: 4 });
  }

  yield;
  /* ---- aparador, balda y tesoros ---- */
  const aAncho = Math.min(1.75, W / 2 - A - 0.36), ax0 = A + 0.2, ax1 = ax0 + aAncho, yA = 0.745;
  for (const x of [ax0 + 0.06, ax1 - 0.06]) for (const z of [zB + 0.09, zB + 0.42]) T.pon(M.metal, new THREE.CylinderGeometry(0.013, 0.009, 0.11, 10), { x, y: 0.055, z }, { color: LATON });
  T.caja(M.madera, [ax0, ax1], [0.11, 0.72], [zB + 0.03, zB + 0.46], { color: NOGAL_OSC, paso: 0.16 });
  T.caja(M.madera, [ax0 - 0.015, ax1 + 0.015], [0.72, yA], [zB + 0.025, zB + 0.485], { paso: 0.1, r: 0.008, color: NOGAL_CLARO });
  for (let i = 0; i < 3; i++) { const w = aAncho / 3, x = ax0 + i * w; T.caja(M.madera, [x + 0.005, x + w - 0.005], [0.118, 0.712], [zB + 0.46, zB + 0.478], { ocl: false, paso: 0.14, r: 0.005, veta: 1 }); T.pon(M.metal, new THREE.SphereGeometry(0.011, 12, 8), { x: x + (i === 2 ? 0.06 : w - 0.06), y: 0.45, z: zB + 0.488 }, { color: LATON }); }
  colisiona(ax0, zB, ax1, zB + 0.48);
  const b1 = 1.24, b2 = 1.63, bz = [zB + 0.025, zB + 0.295];
  for (const [y, c] of [[b1, NOGAL_CLARO], [b2, NOGAL_CLARO]]) T.caja(M.madera, [ax0, ax1], [y - 0.026, y], bz, { paso: 0.12, color: c, r: 0.005 });
  for (const x of [ax0, ax1 - 0.024]) T.caja(M.madera, [x, x + 0.024], [b1, b2 - 0.026], bz, { paso: 0.12, color: NOGAL_CLARO, veta: 1 });
  T.pon(M.pared, geoRejilla(rango(ax0, ax1, 0.11), rango(b1, b2 - 0.026, 0.09), zB + 0.029, 0, 1, 1, { esc: 1.7 }), {}, { color: 0x3a2a5e });
  T.caja(M.madera, [ax0, ax1], [b2 - 0.052, b2 - 0.004], [zB + 0.295, zB + 0.307], { paso: 0.12, color: NOGAL_CLARO, r: 0.003, ocl: false });
  T.caja(M.neonCalida, [ax0 + 0.05, ax1 - 0.05], [b2 - 0.04, b2 - 0.026], [zB + 0.274, zB + 0.292], { ocl: false, r: 0, paso: 9, color: new THREE.Color(1.7, 1.15, 0.66) });
  T.tira(G_CALIDA, [ax0 + 0.05, b2 - 0.05, zB + 0.284], [ax1 - 0.05, b2 - 0.05, zB + 0.284], 0.21, { alcance: 1.7, n: [0, -0.88, -0.47] });
  T.caja(M.neonCalida, [ax0 + 0.05, ax1 - 0.05], [b1 - 0.04, b1 - 0.026], [zB + 0.25, zB + 0.274], { ocl: false, r: 0, paso: 9, color: new THREE.Color(1.5, 1.0, 0.56) });
  T.caja(M.madera, [ax0, ax1], [b1 - 0.052, b1 - 0.004], [zB + 0.295, zB + 0.307], { paso: 0.12, color: NOGAL_CLARO, r: 0.003, ocl: false });
  T.tira(G_CALIDA, [ax0 + 0.05, b1 - 0.05, zB + 0.25], [ax1 - 0.05, b1 - 0.05, zB + 0.25], 0.17, { alcance: 1.7, n: [0, -0.92, -0.3] });
  yield;
  // hervidor esmaltado y bote de café
  {
    const x = ax0 + 0.26, z = zB + 0.25;
    T.pon(M.satin, geoTorno([[0.001, 0], [0.085, 0], [0.098, 0.012], [0.102, 0.05], [0.09, 0.115], [0.062, 0.155], [0.045, 0.165], [0.043, 0.172], [0.001, 0.176]], 36), { x, y: yA, z }, { color: 0x7fb7ad });
    T.pon(M.metal, new THREE.SphereGeometry(0.011, 12, 8), { x, y: yA + 0.186, z }, { color: LATON });
    T.pon(M.satin, geoTubo([[x + 0.085, yA + 0.05, z], [x + 0.13, yA + 0.075, z], [x + 0.145, yA + 0.12, z], [x + 0.17, yA + 0.14, z]], 0.011, { seg: 14 }), {}, { color: 0x7fb7ad });
    T.pon(M.madera, geoTubo([[x - 0.078, yA + 0.13, z], [x - 0.06, yA + 0.215, z], [x, yA + 0.25, z], [x + 0.06, yA + 0.215, z], [x + 0.078, yA + 0.13, z]], 0.0085, { seg: 22 }), {}, { color: NOGAL_CLARO });
    T.mancha(x, yA + 0.001, z, 0.15, 0.15, 0.6); T.ocluye(x, yA + 0.08, z, 0.07, 0.07, 0.07);
    P.hervidor = [x + 0.17, yA + 0.14, z];
    T.pon(M.satin, geoTorno([[0.001, 0], [0.042, 0], [0.045, 0.006], [0.045, 0.1], [0.04, 0.106], [0.001, 0.106]], 28), { x: x + 0.27, y: yA, z: z + 0.02 }, { color: 0x9a5b77 });
    T.pon(M.madera, new THREE.CylinderGeometry(0.041, 0.041, 0.016, 28), { x: x + 0.27, y: yA + 0.113, z: z + 0.02 }, { color: NOGAL_CLARO }); T.mancha(x + 0.27, yA + 0.001, z + 0.02, 0.075, 0.075, 0.6);
  }
  // geoda de amatista: racimo de cristales
  {
    const x = ax0 + aAncho * 0.52, z = zB + 0.23, Q = rng(5);
    T.pon(M.mate, new THREE.DodecahedronGeometry(0.06, 0), { x, y: yA + 0.018, z, s: [1.35, 0.42, 1] }, { color: 0x4b4458 });
    for (let i = 0; i < 15; i++) { const a = Q() * TAU, r = Math.sqrt(Q()) * 0.05, h = lerp(0.115, 0.04, r / 0.05) * (0.75 + Q() * 0.5), g = new THREE.ConeGeometry(0.0085 + Q() * 0.006, h, 6).toNonIndexed(); g.computeVertexNormals(); T.pon(M.satin, g, { x: x + Math.cos(a) * r * 1.25, y: yA + 0.03 + h * 0.42, z: z + Math.sin(a) * r, rx: Math.sin(a) * r * 9, rz: -Math.cos(a) * r * 9 }, { color: i % 3 ? 0xa56bff : 0xd7b0ff }); }
    T.mancha(x, yA + 0.001, z, 0.12, 0.1, 0.55);
  }
  yield;
  // maqueta de La Malkevnia sobre su peana
  P.maqueta = [ax1 - 0.36, yA + 0.17, zB + 0.25];
  T.en({ x: P.maqueta[0], y: yA, z: P.maqueta[2], ry: 0.35 }, () => {
    T.pon(M.madera, new THREE.CylinderGeometry(0.075, 0.085, 0.02, 32), { y: 0.01 }, { color: NOGAL_OSC }); T.pon(M.metal, new THREE.CylinderGeometry(0.003, 0.003, 0.13, 8), { y: 0.085 }, { color: LATON });
    T.en({ y: 0.17, rz: 0.08 }, () => {
      const casco = geoTorno([[0.001, -0.17], [0.012, -0.165], [0.026, -0.14], [0.033, -0.08], [0.036, 0], [0.034, 0.06], [0.024, 0.115], [0.011, 0.15], [0.001, 0.16]], 24); T.pon(M.satin, casco, { rz: -Math.PI / 2, s: [0.72, 1, 1.35] }, { color: 0x8d83ab });
      T.pon(M.satin, geoCaja(0.15, 0.012, 0.17, { r: 0.005, paso: 1 }), { x: -0.05, y: -0.004 }, { color: 0x6b5aa5 }); T.pon(M.satin, geoCaja(0.07, 0.03, 0.045, { r: 0.012, seg: 2, paso: 1 }), { x: 0.035, y: 0.026 }, { color: 0x4a3f78 });
      for (const s of [-1, 1]) { T.pon(M.satin, geoTorno([[0.001, -0.075], [0.011, -0.07], [0.016, -0.03], [0.0155, 0.05], [0.012, 0.07], [0.001, 0.07]], 18), { x: -0.08, y: -0.004, z: s * 0.09, rz: -Math.PI / 2 }, { color: 0x74699a }); T.pon(M.neonFijo, new THREE.CylinderGeometry(0.0095, 0.0095, 0.003, 16), { x: -0.157, y: -0.004, z: s * 0.09, rz: Math.PI / 2, orden: 'XYZ' }, { color: new THREE.Color(0.8, 0.45, 2.2) }); }
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) T.pon(M.neonFijo, new THREE.SphereGeometry(0.0019, 6, 4), { x: -0.06 + i * 0.022, y: 0.004, z: s * 0.0475 }, { color: new THREE.Color(1.9, 1.5, 1.0) });
    });
    T.mancha(0, 0.001, 0, 0.13, 0.13, 0.6);
  });
  yield;

  // Opalia en miniatura (la superficie gira sola), una foto enmarcada, el cubilete y sus dados
  P.opalia = [ax0 + aAncho * 0.385, b1 + 0.142, zB + 0.158];
  if (aAncho > 1.5) {
    const [x, y, z] = P.opalia, eje = 0.38;
    T.pon(M.madera, geoTorno([[0.001, 0], [0.052, 0], [0.054, 0.006], [0.05, 0.016], [0.03, 0.02], [0.001, 0.021]], 32), { x, y: b1, z }, { color: NOGAL_OSC });
    T.pon(M.metal, geoTubo([[x, b1 + 0.02, z], [x + 0.004, b1 + 0.045, z], [x + 0.026, y - 0.062, z]], 0.0028, { seg: 8, lados: 6 }), {}, { color: LATON });
    T.pon(M.opalia, new THREE.SphereGeometry(0.066, 40, 26), { x, y, z, rz: eje }, { color: 0xffffff });
    for (const s of [1, -1]) T.pon(M.satin, geoParam(56, 3, (u, v) => { const r = lerp(0.086, 0.118, v); return [Math.cos(u * TAU) * r, s * 0.0008, Math.sin(u * TAU) * r]; }, { invertir: s < 0 }), { x, y, z, rz: eje }, { color: 0xc9a8cf });
    T.pon(M.satin, new THREE.TorusGeometry(0.103, 0.0022, 6, 60), { x, y, z, rz: eje, rx: Math.PI / 2, orden: 'ZYX' }, { color: 0x6d5488 });
    T.ocluye(x, y, z, 0.045, 0.045, 0.045); T.mancha(x, b1 + 0.0008, z, 0.075, 0.075, 0.6);
    P.foto = { x: ax0 + aAncho * 0.725, y: b1 + 0.088, z: zB + 0.13, w: 0.17, h: 0.128, rx: -0.16, ry: -0.2 };
    T.en({ x: P.foto.x, y: P.foto.y, z: P.foto.z, rx: P.foto.rx, ry: P.foto.ry }, () => {
      const { w, h } = P.foto, g = 0.013; for (const [X, Y] of [[[-w / 2 - g, w / 2 + g], [h / 2, h / 2 + g]], [[-w / 2 - g, w / 2 + g], [-h / 2 - g, -h / 2]], [[-w / 2 - g, -w / 2], [-h / 2, h / 2]], [[w / 2, w / 2 + g], [-h / 2, h / 2]]]) T.caja(M.metal, X, Y, [-0.006, 0.01], { color: LATON, r: 0.003, paso: 1, ocl: false });
      T.caja(M.mate, [-w / 2 - 0.004, w / 2 + 0.004], [-h / 2 - 0.004, h / 2 + 0.004], [-0.009, -0.001], { color: 0x241a33, r: 0.001, paso: 1 }); T.caja(M.mate, [-0.02, 0.02], [-h / 2 - 0.01, h * 0.2], [-0.05, -0.046], { color: 0x241a33, r: 0.001, paso: 1, ocl: false });
    });
    T.mancha(P.foto.x, b1 + 0.0008, P.foto.z, 0.13, 0.05, 0.5);
    const cx = ax0 + aAncho * 0.875, cz = zB + 0.15;
    T.pon(M.tejido, geoTorno([[0.001, 0.006], [0.031, 0.006], [0.036, 0.085], [0.04, 0.089], [0.0425, 0.086], [0.037, 0.0], [0.001, 0]].reverse(), 28), { x: cx, y: b1, z: cz }, { color: 0x7a3f33 });
    for (const y of [0.012, 0.076]) T.pon(M.metal, new THREE.TorusGeometry(0.0385 + y * 0.045, 0.0014, 6, 34), { x: cx, y: b1 + y, z: cz, rx: Math.PI / 2 }, { color: LATON });
    T.ocluye(cx, b1 + 0.045, cz, 0.026, 0.042, 0.026); T.mancha(cx, b1 + 0.0008, cz, 0.066, 0.066, 0.6);
    const pieza = (g, X, Y, Z, col, t = {}) => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); T.pon(M.satin, g, { x: X, y: b1 + Y, z: Z, ...t }, { color: col }); T.mancha(X, b1 + 0.0009, Z, 0.02, 0.02, 0.5); };
    pieza(new THREE.OctahedronGeometry(0.0145), cx - 0.068, 0.0086, cz + 0.055, 0xe0a24a, { rx: 0.955, ry: 0.5 }); pieza(new THREE.DodecahedronGeometry(0.0125), cx - 0.035, 0.0099, cz + 0.082, 0x49b59f, { rx: 0.55, ry: 0.9 }); pieza(new THREE.BoxGeometry(0.0165, 0.0165, 0.0165), cx + 0.012, 0.0083, cz + 0.088, 0xd05c86, { ry: 0.6 }); pieza(new THREE.TetrahedronGeometry(0.0135), cx + 0.052, 0.0046, cz + 0.066, 0x8d6be0, { rx: -0.615, rz: 0.785, orden: 'XZY' });
  }
  yield;
  {
    const x = ax0 + aAncho * 0.6, y = 2.17, z = zB + 0.055, r = 0.165, q = 0.128, dx = 0.078, xi = (r * r - q * q + dx * dx) / (2 * dx), yi = Math.sqrt(r * r - xi * xi), a = Math.atan2(yi, xi), b = Math.atan2(yi, xi - dx), pts = [], tilt = -0.42;
    for (let i = 0; i <= 40; i++) { const t = lerp(a, TAU - a, i / 40); pts.push([Math.cos(t) * r, Math.sin(t) * r]); } for (let i = 1; i < 30; i++) { const t = lerp(TAU - b, b, i / 30); pts.push([dx + Math.cos(t) * q, Math.sin(t) * q]); }
    const P3 = pts.map(([u, v]) => [x + u * Math.cos(tilt) - v * Math.sin(tilt), y + u * Math.sin(tilt) + v * Math.cos(tilt), z]);
    T.pon(M.neonFijo, geoTubo([...P3, P3[0]], 0.0068, { seg: 150, lados: 8 }), {}, { color: new THREE.Color(1.55, 1.05, 2.3) });
    for (const k of [4, 20, 36]) T.pon(M.metal, new THREE.CylinderGeometry(0.006, 0.006, 0.04, 8), { x: P3[k][0], y: P3[k][1], z: zB + 0.036, rx: Math.PI / 2, orden: 'XYZ' }, { color: ACERO });
    T.punto(G_OJO, [x - 0.07, y, z + 0.03], 0.085, { r: 0.13, alcance: 2.4, muestras: 7 }); P.luna = [x, y, z];
  }

  yield;
  /* ---- plantas ---- */
  const hojaG = (l, a, caida, seg = 7) => { const g = new THREE.PlaneGeometry(a, l, 4, seg); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) / l + 0.5, x = p.getX(i); p.setXYZ(i, x, (v) * l * (1 - caida * v * 0.25), -caida * l * v * v * 0.55 - Math.abs(x) * 0.28 + Math.sin(v * 9 + x * 20) * 0.004); } g.computeVertexNormals(); return g; };
  const vaiven = (g, f, base = 0) => { const p = g.attributes.position, a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { a[i * 2] = base(i, p); a[i * 2 + 1] = f; } g.setAttribute('aVaiven', new THREE.BufferAttribute(a, 2)); return g; };
  if (W >= 7) {
    const mx = xL + 0.5, mz = zB + 0.52, Q = rng(29); P.monstera = [mx, 0.9, mz];
    T.pon(M.satin, geoTorno([[0.001, 0.012], [0.14, 0.012], [0.15, 0.02], [0.205, 0.3], [0.212, 0.335], [0.206, 0.352], [0.192, 0.35], [0.186, 0.31], [0.001, 0.305]], 40), { x: mx, z: mz }, { color: 0x6a4d86 });
    T.pon(M.mate, new THREE.CylinderGeometry(0.187, 0.187, 0.01, 28), { x: mx, y: 0.318, z: mz }, { color: 0x1d130e });
    T.pon(M.metal, new THREE.TorusGeometry(0.182, 0.005, 6, 40), { x: mx, y: 0.14, z: mz, rx: Math.PI / 2 }, { color: LATON });
    T.ocluye(mx, 0.17, mz, 0.15, 0.17, 0.15); T.mancha(mx, 0.0135, mz, 0.34, 0.34, 0.7);
    const n = medio ? 9 : 13;
    for (let i = 0; i < n; i++) {
      let a = i * 2.399 + 0.5; const alto = 0.55 + (i / n) * 0.62 + Q() * 0.12, al = 0.2 + Q() * 0.2; let tx = Math.cos(a) * al, tz = Math.sin(a) * al; tx = Math.max(tx, -0.24); tz = Math.max(tz, -0.26);
      const p0 = [mx + Math.cos(a) * 0.03, 0.31, mz + Math.sin(a) * 0.03], p2 = [mx + tx, 0.31 + alto * 0.8, mz + tz], p1 = [lerp(p0[0], p2[0], 0.25), lerp(p0[1], p2[1], 0.6), lerp(p0[2], p2[2], 0.25)];
      const tallo = geoTubo([p0, p1, p2], 0.0065, { seg: 9, lados: 5 }); T.pon(M.tallos, vaiven(tallo, i, (k, p) => Math.pow(clamp((p.getY(k) - 0.31) / 1.1), 1.6) * 0.022), {}, { color: 0x4f7f43 });
      a = Math.atan2(tz + 0.05, tx + 0.03); const L = 0.27 + Q() * 0.13, h = hojaG(L, L * 0.92, 0.9), w0 = Math.pow(clamp((p2[1] - 0.31) / 1.1), 1.6) * 0.022;
      const g = vaiven(h, i, (k, p) => w0 + Math.max(0, p.getY(k)) * 0.035);
      T.pon(M.hojas, g, { x: p2[0], y: p2[1], z: p2[2], ry: Math.PI / 2 - a, rx: 0.95 + Q() * 0.35, orden: 'YXZ' }, { color: [0xffffff, 0xe6ffe0, 0xd2efc8][i % 3] });
    }
    colisiona(xL, zB, xL + 0.76, zB + 0.8);
  }
  yield;
  // potus en la balda de arriba, con ramas que caen por el costado
  {
    const px = ax1 - 0.17, py = b2, pz = zB + 0.16, Q = rng(61); P.potus = [px, py + 0.1, pz];
    T.pon(M.satin, geoTorno([[0.001, 0], [0.058, 0], [0.064, 0.008], [0.082, 0.115], [0.079, 0.122], [0.072, 0.118], [0.001, 0.105]], 30), { x: px, y: py, z: pz }, { color: 0xe6dcc8 }); T.mancha(px, py + 0.001, pz, 0.12, 0.11, 0.6); T.ocluye(px, py + 0.05, pz, 0.055, 0.05, 0.055);
    const ramas = [[[0.05, 0.13, 0.02], [0.17, 0.12, 0.06], [0.215, -0.1, 0.07], [0.2, -0.42, 0.05], [0.225, -0.72, 0.06]], [[0.02, 0.13, 0.06], [0.05, 0.13, 0.17], [0.06, -0.08, 0.2], [0.03, -0.3, 0.19]], [[-0.04, 0.14, 0.05], [-0.13, 0.16, 0.12], [-0.17, 0.0, 0.185], [-0.15, -0.16, 0.18]], [[0.0, 0.14, 0.0], [0.03, 0.24, 0.03], [0.09, 0.27, 0.07]], [[-0.02, 0.14, 0.0], [-0.07, 0.22, 0.02], [-0.13, 0.23, 0.05]]];
    ramas.forEach((r, k) => {
      const pts = r.map(([x, y, z]) => [px + x, py + y, pz + z]), c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
      const peso = (y) => clamp((py + 0.14 - y) / 0.8) * 0.03 + 0.002;
      T.pon(M.tallos, vaiven(geoTubo(pts, 0.0026, { seg: 26, lados: 4 }), k * 2.1, (i, p) => peso(p.getY(i))), {}, { color: 0x6f9a52 });
      const n = Math.round(c.getLength() / 0.055); for (let i = 1; i <= n; i++) { const p = c.getPoint(i / n), t = c.getTangent(i / n), L = 0.05 + Q() * 0.03, g = hojaG(L, L * 0.86, 0.6, 3), w = peso(p.y); vaiven(g, k * 2.1 + i * 0.12, (j, q) => w + Math.max(0, q.getY(j)) * 0.05); T.pon(M.potus, g, { x: p.x, y: p.y, z: p.z + 0.004, ry: (i % 2 ? 1 : -1) * (0.6 + Q() * 0.6) + (k === 0 ? 0.5 : 0), rx: 1.9 + Q() * 0.7 - t.y * 0.2, rz: (Q() - 0.5) * 0.8 }, { color: [0xffffff, 0xf0ffd8, 0xd8f0c8][i % 3] }); }
    });
  }

  yield;
  /* ---- butaca de lectura con lámpara de pie ---- */
  if (amplia) {
    const bx = xR - 0.98, bzz = zB + 2.28, giro = -1.95; P.butaca = [bx, 0.6, bzz]; P.butacaGiro = giro;
    T.en({ x: bx, z: bzz, ry: giro }, () => {
      const t = (w, h, d, x, y, z, rx = 0, c = 0xb4764a, r = 0.055) => { T.pon(M.tejido, geoCaja(w, h, d, { r, seg: 3, paso: 0.11, esc: 0.12 }), { x, y, z, rx }, { color: c }); T.ocluye(x, y, z, w / 2 - 0.03, h / 2 - 0.02, d / 2 - 0.03); };
      t(0.62, 0.2, 0.66, 0, 0.23, 0, 0, 0x9a6440, 0.04); t(0.54, 0.15, 0.58, 0, 0.385, 0.05, -0.03);
      t(0.6, 0.62, 0.17, 0, 0.66, -0.29, -0.2); t(0.13, 0.36, 0.68, -0.355, 0.36, 0.02, 0, 0xa86d44, 0.05); t(0.13, 0.36, 0.68, 0.355, 0.36, 0.02, 0, 0xa86d44, 0.05);
      for (const x of [-0.3, 0.3]) for (const z of [-0.28, 0.3]) T.pon(M.madera, new THREE.CylinderGeometry(0.02, 0.013, 0.14, 12), { x, y: 0.07, z }, { color: NOGAL_OSC });
      T.mancha(0, 0.0135, 0, 0.62, 0.6, 0.75);
    });
    almohada(bx + 0.1, 0.62, bzz - 0.0, 0.19, 0.07, 0.19, 0, M.tejido, 0x3f8f8b, { ry: giro, rx: 1.15, orden: 'YXZ' });
    colisiona(bx - 0.44, bzz - 0.44, bx + 0.44, bzz + 0.44);
    const lx = xR - 0.34, lz = zB + 1.42; P.pie = [lx, 1.42, lz];
    T.pon(M.metal, geoTorno([[0.14, 0], [0.142, 0.008], [0.12, 0.02], [0.02, 0.03], [0.011, 0.05], [0.0105, 1.36], [0.001, 1.365]], 30), { x: lx, y: 0.012, z: lz }, { color: LATON });
    T.pon(M.neonCalida, geoTorno([[0.19, 1.3], [0.188, 1.31], [0.135, 1.58], [0.133, 1.58]], 36), { x: lx, z: lz }, { color: new THREE.Color(0.95, 0.62, 0.34) });
    T.pon(M.neonCalida, new THREE.CircleGeometry(0.133, 30), { x: lx, y: 1.578, z: lz, rx: -Math.PI / 2 }, { color: new THREE.Color(1.8, 1.25, 0.7) }); T.pon(M.neonCalida, new THREE.CircleGeometry(0.187, 30), { x: lx, y: 1.302, z: lz, rx: Math.PI / 2 }, { color: new THREE.Color(1.5, 1.0, 0.56) });
    T.punto(G_CALIDA, [lx, 1.27, lz], 1.7, { r: 0.13, alcance: 6.4, muestras: 7 }); T.punto(G_CALIDA, [lx, 1.62, lz], 0.8, { r: 0.08, alcance: 3.4, n: [0, 1, 0], cono: [0.5, -0.2] });
    colisiona(lx - 0.13, lz - 0.13, lx + 0.13, lz + 0.13);
    yield;
    // mesita con libro y vela eléctrica
    const tx = xR - 0.42, tz = zB + 3.18;
    T.pon(M.madera, geoTorno([[0.001, 0.47], [0.2, 0.47], [0.212, 0.478], [0.212, 0.49], [0.204, 0.496], [0.001, 0.496]], 36), { x: tx, z: tz }, { color: NOGAL_CLARO }); T.pon(M.metal, geoTorno([[0.12, 0], [0.122, 0.006], [0.02, 0.018], [0.011, 0.03], [0.011, 0.47]], 24), { x: tx, y: 0.012, z: tz }, { color: LATON }); T.ocluye(tx, 0.483, tz, 0.17, 0.012, 0.17);
    T.en({ x: tx - 0.03, y: 0.496, z: tz + 0.04, ry: 0.7 }, () => { T.caja(M.mate, [-0.07, 0.07], [0, 0.02], [-0.1, 0.1], { color: 0x2f5d6b, r: 0.003, paso: 1, ocl: false }); T.caja(M.mate, [-0.062, 0.066], [0.02, 0.038], [-0.092, 0.095], { color: 0x8a6a2f, r: 0.003, paso: 1, ocl: false }); });
    T.pon(M.satin, geoTorno([[0.001, 0], [0.025, 0], [0.028, 0.05], [0.026, 0.052], [0.001, 0.045]], 20), { x: tx + 0.08, y: 0.496, z: tz - 0.09 }, { color: 0xe9e0f4 }); T.pon(M.neonCalida, new THREE.SphereGeometry(0.009, 10, 8), { x: tx + 0.08, y: 0.556, z: tz - 0.09, s: [1, 1.8, 1] }, { color: new THREE.Color(3, 1.7, 0.6) });
    T.punto(G_CALIDA, [tx + 0.08, 0.59, tz - 0.09], 0.05, { alcance: 1.1, muestras: 1 });
    colisiona(tx - 0.2, tz - 0.2, tx + 0.2, tz + 0.2);
  }

  yield;
  /* ---- armario empotrado, baúl, percha ---- */
  if (amplia) {
    const z0 = zF - 3.35, z1 = zF - 0.62, xi = xL + 0.58;
    T.caja(M.madera, [xL, xi - 0.02], [0, 2.62], [z0, z1], { paso: 0.24, color: NOGAL_OSC, veta: 1 });
    const n = 3, w = (z1 - z0) / n; for (let i = 0; i < n; i++) {
      const a = z0 + i * w + 0.008, b = z0 + (i + 1) * w - 0.008; T.caja(M.madera, [xi - 0.02, xi], [0.08, 2.58], [a, b], { paso: 0.18, veta: 1, r: 0.006, ocl: false });
      T.pon(M.liston, geoRejilla(rango(a + 0.09, b - 0.09, 0.16), rango(0.2, 2.46, 0.2), xi + 0.002, 2, 1, 1), {}, { uv: (z, y) => [z / 0.4, y] });
      T.caja(M.metal, [xi, xi + 0.022], [1.08, 1.32], i === 1 ? [a + 0.03, a + 0.042] : [b - 0.042, b - 0.03], { color: LATON, r: 0.005, paso: 1, ocl: false });
    }
    T.caja(M.neonTiras, [xi - 0.03, xi - 0.022], [0.066, 0.074], [z0 + 0.03, z1 - 0.03], { ocl: false, r: 0, paso: 9 }); T.tira(G_TIRAS, [xi + 0.01, 0.06, z0 + 0.05], [xi + 0.01, 0.06, z1 - 0.05], 0.1, { alcance: 0.9, n: [0.85, -0.5, 0] });
    colisiona(xL, z0, xi + 0.02, z1);
    yield;
    // baúl de viaje con cantoneras y pegatinas
    const bx1 = xR - 0.05, bx0 = bx1 - 0.52, c0 = zB + 4.42, c1 = c0 + 1.02;
    T.caja(M.satin, [bx0, bx1], [0.03, 0.4], [c0, c1], { color: 0x6b4330, r: 0.02, seg: 2, paso: 0.16 }); T.caja(M.satin, [bx0 - 0.004, bx1], [0.405, 0.5], [c0 - 0.004, c1 + 0.004], { color: 0x764b36, r: 0.028, seg: 3, paso: 0.16 });
    for (const z of [c0 + 0.2, c1 - 0.2]) { T.caja(M.metal, [bx0 - 0.012, bx0 + 0.006], [0.03, 0.5], [z - 0.022, z + 0.022], { color: LATON, r: 0.003, ocl: false, paso: 1 }); T.caja(M.metal, [bx0 - 0.026, bx0 - 0.01], [0.37, 0.44], [z - 0.03, z + 0.03], { color: LATON, r: 0.005, ocl: false, paso: 1 }); }
    for (const z of [c0, c1]) for (const y of [0.05, 0.48]) T.pon(M.metal, geoCaja(0.05, 0.05, 0.05, { r: 0.012, seg: 2, paso: 1 }), { x: bx0 + 0.016, y, z: z + (z === c0 ? 0.016 : -0.016) }, { color: LATON });
    colisiona(bx0 - 0.02, c0, bx1, c1); P.baul = { x: (bx0 + bx1) / 2, y: 0.5, z: (c0 + c1) / 2, x0: bx0 };
    // luz de armario: baña las puertas de arriba abajo
    T.caja(M.metal, [xi, xi + 0.1], [2.586, 2.602], [z0 + 0.08, z1 - 0.08], { color: LATON, r: 0.004, ocl: false, paso: 0.4 }); T.caja(M.neonCalida, [xi + 0.078, xi + 0.092], [2.578, 2.587], [z0 + 0.12, z1 - 0.12], { ocl: false, r: 0, paso: 9, color: new THREE.Color(1.5, 1.02, 0.6) });
    T.tira(G_CALIDA, [xi + 0.12, 2.56, z0 + 0.12], [xi + 0.12, 2.56, z1 - 0.12], 0.24, { alcance: 3.2, n: [-0.3, -0.95, 0] });
    yield;
    // percha con repisa: la gorra de plato arriba y la bufanda en un gancho
    const px = -hueco - 0.6; T.caja(M.madera, [px - 0.27, px + 0.27], [1.6, 1.69], [zF - 0.045, zF - 0.02], { r: 0.01, ocl: false, color: NOGAL_CLARO }); T.caja(M.madera, [px - 0.27, px + 0.27], [1.735, 1.755], [zF - 0.27, zF - 0.02], { r: 0.006, color: NOGAL_CLARO, paso: 0.12 });
    for (const s of [-0.2, 0.2]) T.caja(M.madera, [px + s - 0.01, px + s + 0.01], [1.66, 1.736], [zF - 0.2, zF - 0.02], { r: 0.004, ocl: false, color: NOGAL_OSC, paso: 0.2 });
    for (const s of [-0.12, 0.12]) { T.pon(M.metal, geoTubo([[px + s, 1.645, zF - 0.045], [px + s, 1.62, zF - 0.1], [px + s, 1.655, zF - 0.118]], 0.0075, { seg: 10 }), {}, { color: LATON }); T.pon(M.metal, new THREE.SphereGeometry(0.012, 10, 8), { x: px + s, y: 1.66, z: zF - 0.119 }, { color: LATON }); }
    T.en({ x: px + 0.02, y: 1.756, z: zF - 0.145, ry: Math.PI - 0.32 }, () => {
      T.pon(M.satin, new THREE.CylinderGeometry(0.1, 0.099, 0.036, 40, 1, true), { y: 0.018 }, { color: 0x1c1638 });
      T.pon(M.tejido, geoTorno([[0.099, 0.034], [0.106, 0.05], [0.137, 0.082], [0.1395, 0.091], [0.128, 0.101], [0.08, 0.107], [0.001, 0.109]], 40), { rx: -0.09 }, { color: 0xd9cfe9 });
      T.pon(M.metal, new THREE.TorusGeometry(0.139, 0.0024, 6, 48), { y: 0.0895, z: -0.008, rx: Math.PI / 2 - 0.09 }, { color: LATON }); for (const y of [0.034, 0.029]) T.pon(M.metal, new THREE.TorusGeometry(0.1008, 0.0022, 6, 44), { y, rx: Math.PI / 2 }, { color: LATON });
      for (const s of [1, -1]) T.pon(M.satin, geoParam(24, 6, (u, v) => { const a = lerp(-1.02, 1.02, u), r = 0.0985 + v * 0.056 * Math.cos(a * 1.3); return [Math.sin(a) * r, 0.012 - v * 0.024 - (s < 0 ? 0.0022 : 0), Math.cos(a) * r]; }, { invertir: s < 0 }), {}, { color: 0x120d24 });
      T.pon(M.metal, new THREE.OctahedronGeometry(0.0165, 0), { y: 0.066, z: 0.128, s: [1, 1.25, 0.42] }, { color: 0xffc873 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) T.pon(M.metal, new THREE.SphereGeometry(0.005 - i * 0.0008, 8, 6), { x: s * (0.018 + i * 0.0105), y: 0.063 + i * 0.0035, z: 0.1265 - i * 0.0035, s: [1.7, 0.8, 0.6] }, { color: LATON });
      T.ocluye(0, 0.055, 0, 0.07, 0.045, 0.07);
    }); T.mancha(px + 0.02, 1.7565, zF - 0.145, 0.15, 0.13, 0.6);
    // bufanda: dos cabos de punto colgados del gancho
    for (const [k, largo, dz, dxb] of [[0, 0.62, 0.028, 0.02], [1, 0.47, 0.008, -0.035]]) T.pon(M.manta, geoParam(16, 26, (u, v) => { const a = lerp(0.028, 0.076, smooth(v * 2.6)), on = Math.sin(u * Math.PI * 5 + k) * lerp(0.011, 0.006, v); return [px - 0.12 + dxb * smooth(v * 2) + (u - 0.5) * 2 * a, 1.672 - v * largo - 0.012 * Math.pow(Math.abs(u - 0.5) * 2, 2) * (1 - v), zF - 0.108 + dz * -1 * smooth(v * 3 + 0.2) + on + 0.05 * smooth(v * 1.2)]; }, { uv: (u, v) => [u * 0.36, v * largo / 0.46], invertir: true }), {}, { color: k ? 0xd9a7a0 : 0xffc9b4 });
    yield;
    // telescopio de latón apuntando al ojo de buey
    if (W >= 8.6) {
      const tx = xR - 0.86, tz = zF - 0.92, ry = Math.atan2(-tx, zB - tz), yA2 = 1.18; P.catalejo = [tx, 1.36, tz];
      T.en({ x: tx, z: tz, ry }, () => {
        for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.52, pie = [Math.cos(a) * 0.36, 0.02, Math.sin(a) * 0.36], arr = [Math.cos(a) * 0.045, yA2, Math.sin(a) * 0.045], med = arr.map((v, j) => lerp(v, pie[j], 0.52)); T.pon(M.madera, geoTubo([arr, med], 0.0155, { seg: 3, lados: 8 }), {}, { color: NOGAL_CLARO }); T.pon(M.madera, geoTubo([med, pie], 0.0115, { seg: 3, lados: 8 }), {}, { color: NOGAL_CLARO }); T.pon(M.metal, new THREE.SphereGeometry(0.019, 12, 8), { x: med[0], y: med[1], z: med[2] }, { color: LATON }); T.pon(M.metal, new THREE.SphereGeometry(0.0155, 10, 8), { x: pie[0], y: 0.026, z: pie[2] }, { color: LATON }); T.pon(M.metal, geoTubo([med, [0, med[1] - 0.02, 0]], 0.0035, { seg: 2, lados: 5 }), {}, { color: LATON }); T.mancha(pie[0], 0.0135, pie[2], 0.05, 0.05, 0.6); }
        T.pon(M.metal, geoTorno([[0.001, -0.02], [0.05, -0.02], [0.056, 0], [0.05, 0.02], [0.024, 0.03], [0.02, 0.1], [0.001, 0.104]], 26), { y: yA2 }, { color: LATON }); for (const s of [-1, 1]) T.caja(M.metal, [s * 0.056 - 0.006, s * 0.056 + 0.006], [yA2 + 0.07, yA2 + 0.2], [-0.02, 0.02], { color: LATON, r: 0.004, ocl: false, paso: 1 }); T.caja(M.metal, [-0.06, 0.06], [yA2 + 0.066, yA2 + 0.08], [-0.02, 0.02], { color: LATON, r: 0.004, ocl: false, paso: 1 });
        T.en({ y: yA2 + 0.185, rx: 0.055 }, () => {
          const g = (perfil, mat, col) => T.pon(mat, geoTorno(perfil, 30), { rx: Math.PI / 2 }, { color: col });
          g([[0.046, -0.3], [0.046, -0.1], [0.046, 0.1], [0.046, 0.3]], M.satin, 0x4a2d5e); g([[0.0475, 0.3], [0.05, 0.302], [0.057, 0.33], [0.058, 0.47], [0.055, 0.474], [0.052, 0.47], [0.05, 0.35], [0.001, 0.35]], M.metal, LATON); for (const z of [-0.3, 0, 0.28]) g([[0.0462, z - 0.014], [0.0495, z - 0.012], [0.0495, z + 0.012], [0.0462, z + 0.014]], M.metal, LATON);
          g([[0.001, -0.47], [0.02, -0.47], [0.023, -0.464], [0.023, -0.43], [0.018, -0.425], [0.018, -0.34], [0.03, -0.335], [0.0465, -0.312]], M.metal, LATON); T.pon(M.metal, new THREE.CylinderGeometry(0.011, 0.011, 0.075, 14), { y: -0.03, z: -0.375, rz: Math.PI / 2, orden: 'XYZ' }, { color: ACERO }); T.pon(M.metal, new THREE.CylinderGeometry(0.0085, 0.0085, 0.2, 12), { y: 0.066, z: -0.16, rx: Math.PI / 2 }, { color: LATON }); for (const z of [-0.22, -0.1]) T.pon(M.metal, new THREE.CylinderGeometry(0.003, 0.003, 0.03, 8), { y: 0.052, z }, { color: LATON });
          T.ocluye(0, 0, 0.04, 0.035, 0.035, 0.38);
        });
      });
      colisiona(tx - 0.26, tz - 0.26, tx + 0.26, tz + 0.26);
    }
    P.gorra = [px + 0.02, 1.81, zF - 0.16]; P.bufanda = [px - 0.12, 1.36, zF - 0.1];
  }
  yield;
  // apliques de pared a los lados de la puerta: bañan la pared hacia arriba y hacia abajo
  P.paredes = [];
  for (const s of [-1, 1]) {
    const x = s * (hueco + 0.2), y = 2.14, z = zF - 0.1;
    T.caja(M.metal, [x - 0.018, x + 0.018], [y - 0.05, y + 0.05], [zF - 0.055, zF - 0.02], { color: LATON, r: 0.006, seg: 2, ocl: false, paso: 1 });
    T.pon(M.metal, geoTorno([[0.047, -0.11], [0.05, -0.108], [0.05, 0.108], [0.047, 0.11], [0.044, 0.108], [0.044, -0.108], [0.047, -0.11]], 28), { x, y, z }, { color: LATON });
    for (const k of [-1, 1]) T.pon(M.neonCalida, new THREE.CircleGeometry(0.044, 22), { x, y: y + k * 0.095, z, rx: k > 0 ? -Math.PI / 2 : Math.PI / 2 }, { color: new THREE.Color(2.2, 1.5, 0.85) });
    T.punto(G_CALIDA, [x, y + 0.14, z - 0.03], 0.42, { r: 0.05, n: [0, 1, -0.1], cono: [0.85, -0.35], alcance: 3 }); T.punto(G_CALIDA, [x, y - 0.14, z - 0.03], 1.25, { r: 0.05, n: [0, -1, -0.2], cono: [0.85, -0.45], alcance: 5.6 });
    P.paredes.push([x, y, z]);
  }
  // interruptor junto a la puerta
  P.interruptor = [hueco + 0.26, 1.22, zF - 0.03];
  T.caja(M.satin, [P.interruptor[0] - 0.045, P.interruptor[0] + 0.045], [1.16, 1.28], [zF - 0.034, zF - 0.02], { r: 0.008, seg: 2, color: 0x2e2843, ocl: false });
  T.pon(M.neonTiras, new THREE.CylinderGeometry(0.008, 0.008, 0.004, 16), { x: P.interruptor[0], y: 1.25, z: zF - 0.036, rx: Math.PI / 2, orden: 'XYZ' });
  T.caja(M.satin, [P.interruptor[0] - 0.022, P.interruptor[0] + 0.022], [1.175, 1.235], [zF - 0.041, zF - 0.032], { r: 0.004, color: 0x6f659a, ocl: false });

  yield;
  /* ---- alfombra y zapatillas ---- */
  const alf = { x: 0, z: zA + 1.28, r: 1.22 };
  T.pon(M.alfombra, geoParam(56, 10, (u, v) => [alf.x + Math.cos(u * TAU) * v * alf.r, 0.026, alf.z + Math.sin(u * TAU) * v * alf.r], { uv: (u, v) => [0.5 + Math.cos(u * TAU) * v * 0.5, 0.5 + Math.sin(u * TAU) * v * 0.5] }));
  T.pon(M.mate, new THREE.CylinderGeometry(alf.r, alf.r + 0.006, 0.014, 56, 1, true), { x: alf.x, y: 0.019, z: alf.z }, { color: 0x2a1d48 });
  T.mancha(alf.x, 0.0128, alf.z, alf.r * 1.12, alf.r * 1.12, 0.5);
  for (const s of [-1, 1]) T.en({ x: -0.62 + s * 0.075, y: 0.026, z: zA + 0.3, ry: s * -0.09 + (s > 0 ? 0.16 : 0) }, () => {
    T.pon(M.mate, geoCaja(0.09, 0.016, 0.25, { r: 0.0075, seg: 2, paso: 0.05 }), { y: 0.008 }, { color: 0x3a2c57 });
    T.pon(M.tejido, geoParam(18, 9, (u, v) => { const a = u * Math.PI, w = 0.047 * (1 - 0.18 * v * v), h = 0.058 * Math.sqrt(1 - Math.pow(v * 0.94, 3)); return [Math.cos(a) * w, 0.013 + Math.sin(a) * h, -0.012 + v * 0.132]; }, { uv: (u, v) => [u * 1.4, v * 1.2], invertir: true }), {}, { color: 0x8660c4 });
    T.mancha(0, 0.001, 0, 0.09, 0.17, 0.6);
  });

  yield;
  /* ---- cuadros: marco, paspartú y aplique ---- */
  const cuadros = [];
  const cuadro = (id, titulo, sub, texto, pared, u, y, w, h) => {
    const yaw = { z: 0, izq: Math.PI / 2, der: -Math.PI / 2, puerta: Math.PI }[pared], base = { z: [u, zB + 0.02], izq: [xL + 0.02, u], der: [xR - 0.02, u], puerta: [u, zF - 0.02] }[pared];
    T.en({ x: base[0], y, z: base[1], ry: yaw }, () => {
      marco(0, 0, 0, w, h, 0.034, 0.036, M.madera, id === 'gelida' ? NOGAL_OSC : NOGAL_CLARO);
      T.pon(M.metal, geoTubo([[0, h / 2 + 0.05, 0.0], [0, h / 2 + 0.12, 0.05], [0, h / 2 + 0.115, 0.13]], 0.005, { seg: 10, lados: 6 }), {}, { color: LATON });
      T.pon(M.metal, new THREE.CylinderGeometry(0.0125, 0.0125, Math.min(0.42, w * 0.4), 14), { y: h / 2 + 0.115, z: 0.135, rz: Math.PI / 2, orden: 'XYZ' }, { color: LATON });
      T.caja(M.neonCalida, [-Math.min(0.2, w * 0.19), Math.min(0.2, w * 0.19)], [h / 2 + 0.1, h / 2 + 0.104], [0.13, 0.14], { ocl: false, r: 0, paso: 9, color: new THREE.Color(1.9, 1.35, 0.8) });
      T.tira(G_CALIDA, [-Math.min(0.2, w * 0.19), h / 2 + 0.09, 0.15], [Math.min(0.2, w * 0.19), h / 2 + 0.1, 0.17], 0.36, { alcance: 2.8, n: [0, -0.92, -0.4] });
    });
    const m = T.base.clone().multiply(matriz({ x: base[0], y, z: base[1], ry: yaw }));
    cuadros.push({ id, titulo, sub, texto, w, h, m, centro: new THREE.Vector3(0, 0, 0.03).applyMatrix4(m), normal: new THREE.Vector3(0, 0, 1).transformDirection(m) });
  };
  cuadro('thalassa', 'Atardecer en Thalassa', 'Óleo digital · primera vuelta', 'El planeta océano visto desde la cubierta. El gigante de anillos no está allí: el pintor lo echaba de menos. Es lo último que se ve antes de cerrar los ojos.', 'izq', zB + 2.42, 1.74, 1.62, 1.01);
  yield;
  if (D >= 6) cuadro('ruta', 'Carta de navegación', 'La Hoja Conocida', 'Los siete destinos de la mesa del puente, de Thalassa a El Abismo. El rumbo se traza allí; esta copia es la de dormir tranquilo.', 'der', zB + 2.62, 1.76, 1.5, 1.0);
  if (amplia) cuadro('plano', 'Plano de la nave', 'Cubierta principal', 'Todas las salas en una hoja. La que está en rosa es esta.', 'der', zB + 4.95, 1.72, 1.5, 0.78);
  yield;
  if (W >= 8) { cuadro('gelida', 'Auroras de Gélida', 'Fotografía de la sonda Errante', 'Ciento ochenta y ocho grados bajo cero y ni una nube. La sonda solo tuvo que esperar a que el cielo se encendiera.', 'puerta', 3.12, 1.7, 1.26, 0.86); }
  if (W >= 8) cuadro('izaro', 'Mapa de Izaro', 'Proyecto Arca', 'El primer mapa del mundo de Proyecto Arca, todavía con las esquinas dobladas.', 'puerta', -hueco - 1.42, 1.66, 0.82, 0.66);

  // lo que brilla en los reflejos, de más a menos visto: [extremo a, extremo b, radio, grupo de luz (4 = panel del techo), color]
  const NEON = [2.46, 1.13, 7], refleja = [
    ...[-1, 1].map((s) => { const x = s * (W / 2 - cornisa + 0.043); return [[x, yC + 0.1, zB + 0.1], [x, yC + 0.1, zF - 0.1], 0.05, G_TIRAS, NEON]; }),
    [[-0.75, H - 0.035, 0], [0.75, H - 0.035, 0], 0.42, 4, [2.6, 2.15, 3]], [[ojo.x, ojo.y, zP], [ojo.x, ojo.y, zP], ojo.r, G_OJO, [0.26, 0.32, 1.1]],
    [[-0.96, 2.152, zA - 0.14], [0.96, 2.152, zA - 0.14], 0.02, G_TIRAS, NEON], [[-1.3, 2.24, zA + 0.016], [1.3, 2.24, zA + 0.016], 0.018, G_CALIDA, [3.2, 1.8, 0.8]],
    ...[-1, 1].map((s) => [[s * (W / 2 - 0.027), 1.062, zB + 0.05], [s * (W / 2 - 0.027), 1.062, zF - 0.05], 0.012, G_TIRAS, NEON]),
    [[-1.18, 0.081, zA - 0.1], [1.18, 0.081, zA - 0.1], 0.012, G_TIRAS, NEON], [[ax0 + 0.05, b2 - 0.05, zB + 0.284], [ax1 - 0.05, b2 - 0.05, zB + 0.284], 0.012, G_CALIDA, [3.4, 2, 0.9]],
  ];
  return { refleja, xL, xR, zB, zF, yT, A, zA, zP, ojo, ojo2, cama, almo, P, col, pant, corcho, silla, cuadros, xm, yM, yA, b1, b2, ax0, ax1, aAncho, dx0, dx1, alf, hueco, amplia, yC };
}
