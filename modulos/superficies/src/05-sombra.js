/* ---------------------------------------------------------------------
   Sombra del relieve: hasta qué altura tapa el paisaje la luz en cada
   punto, en un cuadro de unos tres kilómetros. El mapa de sombras de Three
   solo cubre cien metros alrededor de la cámara: sin esto, la sombra de
   una montaña se cortaba en línea recta y por el suelo se veía moverse un
   cuadrado oscuro. Se calcula de una pasada, desde el lado de la luz
   hacia el otro, y se rehace cuando el sol se ha movido un poco.
   --------------------------------------------------------------------- */
function crearSombraRelieve(campo, U, n = 192, paso = 16) {
  let alt = new Float32Array(n * n), A = new Float32Array(n * n), B = new Float32Array(n * n), ci = null, cj = null, k = 1, dur = 1, lleva = 0; const y0 = Math.round(campo.suelo(0, 0)), la = V3(), lb = V3();
  const datos = new Uint16Array(n * n * 2), tex = new THREE.DataTexture(datos, n, n, THREE.RGFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; U.uSombraRel.value = tex; U.uSombraRelQ.value.set(y0, U.uCurv.value);
  function mover(ni, nj) { // conserva las alturas que siguen dentro
    const H = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = i + ni - ci, b = j + nj - cj; H[j * n + i] = ci !== null && a >= 0 && a < n && b >= 0 && b < n ? alt[b * n + a] : campo.altura((ni + i) * paso, (nj + j) * paso); }
    alt = H; ci = ni; cj = nj; U.uSombraRelP.value.set((ci + (n - 1) / 2) * paso, (cj + (n - 1) / 2) * paso, 1 / (n * paso), k);
  }
  function barrer(luz, S) { // cada línea se apoya en la anterior, la que está más cerca de la luz
    const porX = Math.abs(luz.x) >= Math.abs(luz.z), p = porX ? luz.x : luz.z, q = (porX ? luz.z : luz.x) / Math.max(1e-6, Math.abs(p)), sg = p >= 0 ? 1 : -1, baja = paso * Math.hypot(1, q) * luz.y / Math.max(1e-6, Math.hypot(luz.x, luz.z)), salto = Math.floor(q), f = q - salto, di = porX ? 1 : n, dj = porX ? n : 1;
    for (let a = 0; a < n; a++) { const i = sg > 0 ? n - 1 - a : a, u = (i + sg) * di;
      for (let j = 0; j < n; j++) { const o = i * di + j * dj, v = j + salto; if (!a || v < 0 || v > n - 2) { S[o] = -1e4; continue; } const o0 = u + v * dj, o1 = o0 + dj, x = Math.max(alt[o0], S[o0]), y = Math.max(alt[o1], S[o1]); S[o] = x + (y - x) * f - baja; } }
  }
  function subir() { for (let i = 0; i < n * n; i++) { datos[i * 2] = THREE.DataUtils.toHalfFloat(clamp(A[i] - y0, -9000, 9000)); datos[i * 2 + 1] = THREE.DataUtils.toHalfFloat(clamp(B[i] - y0, -9000, 9000)); } tex.needsUpdate = true; }
  /** c: centro del cuadro; luz: dirección hacia el sol o la luna. */
  function update(c, luz, dt) {
    const ni = Math.round(c.x / paso) - n / 2, nj = Math.round(c.z / paso) - n / 2, otro = ci === null || Math.max(Math.abs(ni - ci), Math.abs(nj - cj)) > 9, giro = 1 - luz.dot(lb); lleva += dt;
    if (otro) mover(ni, nj);
    if (ci === null || giro > 6e-4) { lb.copy(la.copy(luz)); barrer(luz, B); A.set(B); k = 1; lleva = 0; subir(); } // más de dos grados de golpe: han cambiado la hora
    else if (k >= 1 && giro > 5e-6) { [A, B] = [B, A]; la.copy(lb); lb.copy(luz); if (otro) barrer(la, A); barrer(luz, B); dur = clamp(lleva, 0.05, 3); lleva = 0; k = 0; subir(); } // un paso más: se funde con el anterior
    else if (otro) { barrer(la, A); barrer(lb, B); subir(); }
    k = Math.min(1, k + dt / dur); U.uSombraRelP.value.w = k;
  }
  return { update, dispose() { tex.dispose(); U.uSombraRel.value = null; } };
}
