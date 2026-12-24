/* ---------------------------------------------------------------------
   Sombra del relieve: hasta qué altura tapa el paisaje la luz en cada
   punto, en un cuadro de unos tres kilómetros. El mapa de sombras de Three
   solo cubre cien metros alrededor de la cámara: sin esto, la sombra de
   una montaña se cortaba en línea recta y por el suelo se veía moverse un
   cuadrado oscuro. Se calcula de una pasada, desde el lado de la luz
   hacia el otro, y se rehace cuando el sol se ha movido un poco.
   --------------------------------------------------------------------- */
function crearSombraRelieve(campo, U, n = 192, paso = 16) {
  // dos estados, uno por canal: el sombreador pasa del uno al otro poco a poco mientras el sol avanza, y el nuevo siempre se calcula en el que no se ve
  let alt = null, ci = 0, cj = 0, v = 0, k = 1, dur = 1, lleva = 0, obra = null; const S = new Float32Array(n * n), luces = [V3(), V3()], y0 = Math.round(campo.suelo(0, 0));
  const datos = new Uint16Array(n * n * 2), tex = new THREE.DataTexture(datos, n, n, THREE.RGFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; U.uSombraRel.value = tex; U.uSombraRelQ.value.set(y0, U.uCurv.value);
  /** Las alturas de otro cuadro, por filas: conserva las que siguen dentro. */
  function alturas(o, limite) { while (o.j < n) { const j = o.j++, b = j + o.cj - cj; for (let i = 0; i < n; i++) { const a = i + o.ci - ci; o.H[j * n + i] = alt && a >= 0 && a < n && b >= 0 && b < n ? alt[b * n + a] : campo.altura((o.ci + i) * paso, (o.cj + j) * paso); } if (now() > limite) break; } return o.j >= n; }
  function poner(o) { alt = o.H; ci = o.ci; cj = o.cj; obra = null; }
  function barrer(luz, canal) { // cada línea se apoya en la anterior, la que está más cerca de la luz
    const porX = Math.abs(luz.x) >= Math.abs(luz.z), p = porX ? luz.x : luz.z, q = (porX ? luz.z : luz.x) / Math.max(1e-6, Math.abs(p)), sg = p >= 0 ? 1 : -1, baja = paso * Math.hypot(1, q) * luz.y / Math.max(1e-6, Math.hypot(luz.x, luz.z)), salto = Math.floor(q), f = q - salto, di = porX ? 1 : n, dj = porX ? n : 1;
    for (let a = 0; a < n; a++) { const i = sg > 0 ? n - 1 - a : a, u = (i + sg) * di;
      for (let j = 0; j < n; j++) { const o = i * di + j * dj, w = j + salto; if (!a || w < 0 || w > n - 2) { S[o] = -1e4; continue; } const o0 = u + w * dj, o1 = o0 + dj, x = Math.max(alt[o0], S[o0]), y = Math.max(alt[o1], S[o1]); S[o] = x + (y - x) * f - baja; } }
    for (let i = 0; i < n * n; i++) datos[i * 2 + canal] = THREE.DataUtils.toHalfFloat(clamp(S[i] - y0, -9000, 9000)); tex.needsUpdate = true; luces[canal].copy(luz);
  }
  /** c: centro del cuadro; luz: dirección hacia el sol o la luna. Con `ms`, el primer cuadro se hace por partes: devuelve 1 mientras no esté. */
  function update(c, luz, dt, ms = Infinity) {
    const ni = Math.round(c.x / paso) - n / 2, nj = Math.round(c.z / paso) - n / 2, lejos = alt ? Math.max(Math.abs(ni - ci), Math.abs(nj - cj)) : 1e9, giro = 1 - luz.dot(luces[v]); lleva += dt;
    if (lejos > n / 4 || giro > 6e-4) { // al llegar a otro sitio, o si han cambiado la hora (más de dos grados de golpe): entero y ya
      if (lejos > 0) { if (obra?.ci !== ni || obra.cj !== nj) obra = { ci: ni, cj: nj, j: 0, H: new Float32Array(n * n) }; if (!alturas(obra, now() + ms)) return 1; poner(obra); } barrer(luz, v); k = 1; lleva = 0;
    } else {
      if (!obra && lejos > 9) obra = { ci: ni, cj: nj, j: 0, H: new Float32Array(n * n) }; const lista = obra && (obra.j >= n || alturas(obra, now() + 0.6)); k = Math.min(1, k + dt / dur);
      if (k >= 1 && lista) { poner(obra); barrer(luces[v], v ^= 1); } // el mismo sol en el cuadro nuevo: no se nota el cambio
      else if (k >= 1 && giro > 5e-6) { barrer(luz, v ^= 1); dur = clamp(lleva, 0.05, 3); lleva = 0; k = 0; } // un paso más
    }
    U.uSombraRelP.value.set((ci + (n - 1) / 2) * paso, (cj + (n - 1) / 2) * paso, 1 / (n * paso), v ? k : 1 - k); return 0;
  }
  return { update, dispose() { tex.dispose(); U.uSombraRel.value = null; } };
}
