
/* ---------------------------------------------------------------------
   Jugador: aterrizaje y despegue en la Libélula, y paseo en primera
   persona con la gravedad del planeta (andar, correr, saltar, propulsor
   dorsal, nadar, linterna y escáner). Mismas teclas que la nave.
   --------------------------------------------------------------------- */
function crearJugador({ P, U, campo, camera, renderer, cuevas, flora, base, fauna, hud, audio, opts, Q, evento }) {
  const el = renderer.domElement; const G = clamp(P.gravedad * 9.81, 0.9, 22), OJO = 1.65, RAD = 0.36, ALTO = 1.8;
  const ESC = P.estilo === 'pixel' ? 1.15 : 0.62, LIM = P.estilo ? Math.max(ESC, 0.78) : 0.78;
  const V_ANDAR = 3.9, V_CORRER = 8.2, V_NADAR = 2.6, V_SALTO = 3.5 + 1.1 * Math.min(1.6, Math.sqrt(G / 9.81));
  const liq = campo.liquido, agua = !!liq && (liq.tipo === 'agua' || liq.tipo === 'exotico'), lava = !!liq && liq.tipo === 'lava', helado = !!liq && liq.tipo === 'hielo';
  const pos = V3(base.puerta.x, base.yD, base.puerta.z), vel = V3(); // pos: los pies
  const st = { yaw: base.vista, pitch: -0.03, enSuelo: true, nadando: false, combustible: 1, propulsor: 0, linterna: null, ojo: pos.y, paso: 0, bob: 0, aire: 0, golpe: 0, corriendo: false, rapidez: 0, giro: 0, seguro: pos.clone(), rescates: 0, dentro: false, material: 'suelo' };
  let modo = 'cargando', t = 0, saltar = false, pausado = false, vivo = true, embarcar = false; const T = {}; // modo: fase de la secuencia
  const tecla = new Set(); const tactil = { x: 0, y: 0, salto: false, correr: false }; const cols = [], luz = []; const _a = V3(), _b = V3(), _c = V3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
  const descubiertos = new Map(); const memoria = 'malkevnia:superficies:' + P.seed; let totalEsp = 0;
  try { for (const n of JSON.parse(localStorage.getItem(memoria) || '[]')) descubiertos.set(n, { nombre: n, guardado: true }); } catch { /* sin almacenamiento */ }
  { const n = new Set(); for (const e of flora?.especies || []) if (e.palabra !== 'cantos') n.add(e.nombre); for (const e of fauna?.especies || []) n.add(e.nombre); totalEsp = n.size; }
  const terrenal = () => modo === 'a-pie';

  /* --- suelo y obstáculos --- */
  const sueloNat = (x, z) => { const h = campo.suelo(x, z); return helado ? Math.max(h, 0) : h; };
  function sueloEn(x, z, pie) { // lo más alto donde se puede apoyar el pie
    let h = P.arq === 'nubes' ? -1e4 : sueloNat(x, z); const d = base.suelo(x, z); st.material = d > h ? 'metal' : 'suelo'; if (d > h) h = d;
    if (cuevas?.suelo) { const c = cuevas.suelo(x, z, pie); if (c != null) { h = c; st.material = 'roca'; } }
    for (const c of cols) {
      const top = alturaCol(c, x, z); if (top > h && top <= pie + ESC && (c.t !== 'domo' || c._p < 1.35 || top - h < ESC)) { h = top; st.material = c.e?.mat === 'cristal' ? 'cristal' : c.e?.mat === 'planta' || !c.e?.mat ? 'blando' : 'roca'; }
    }
    return h;
  }
  function alturaCol(c, x, z) { // altura de la parte de arriba de un obstáculo en (x, z); −∞ si no está debajo
    if (c.t === 'silueta') return -Infinity; const dx = x - c.x, dz = z - c.z;
    if (c.t === 'caja') { const lx = dx * c.cg - dz * c.sg, lz = dx * c.sg + dz * c.cg; return Math.abs(lx) <= c.hx + 0.1 && Math.abs(lz) <= c.hz + 0.1 ? c.y + c.h : -Infinity; }
    const d = Math.hypot(dx, dz); if (d > c.r + (c.t === 'domo' ? 0 : 0.12)) return -Infinity;
    if (c.t === 'domo') { const k = d / c.r, s = Math.sqrt(Math.max(0, 1 - k * k)); c._p = c.h / c.r * k / Math.max(s, 0.05); return c.y + c.h * s; }
    return c.y + c.h;
  }
  function empujar(p) { // saca el cuerpo de los obstáculos que no se pueden pisar
    let toca = false;
    for (const c of cols) {
      if (c.t === 'silueta') { // la cámara, fuera de abetos, sombreros de seta y rocas que se abren por arriba; si se cae dentro desde arriba, sale poco a poco
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || 1e-3; if (d > c.S.r * c.s + 0.25) continue;
        const r = c.S.radio(dx * c.cg - dz * c.sg, (p.y + OJO - c.y) / c.sy, dx * c.sg + dz * c.cg) * c.s, hondo = r + 0.25 - d; if (r < 0.05 || hondo <= 0) continue;
        const m = hondo < 0.6 ? hondo : Math.max(0, Math.hypot(pos.x - c.x, pos.z - c.z) - d) + 0.045; p.x += dx / d * m; p.z += dz / d * m; toca = true; continue;
      }
      const arriba = c.y + (c.alto || c.h); if (c.t === 'disco' || arriba <= p.y + ESC && c.t !== 'domo' || c.y >= p.y + ALTO) continue;
      const dx = p.x - c.x, dz = p.z - c.z;
      if (c.t === 'caja') {
        let lx = dx * c.cg - dz * c.sg, lz = dx * c.sg + dz * c.cg; const px = c.hx + RAD - Math.abs(lx), pz = c.hz + RAD - Math.abs(lz); if (px <= 0 || pz <= 0) continue;
        if (px < pz) lx += Math.sign(lx || 1) * px; else lz += Math.sign(lz || 1) * pz; p.x = c.x + lx * c.cg + lz * c.sg; p.z = c.z - lx * c.sg + lz * c.cg; toca = true; continue;
      }
      let r = c.r; if (c.t === 'domo') { const k = (p.y + ESC * 0.8 - c.y) / c.h; if (k >= 1) continue; r = c.r * Math.sqrt(1 - Math.max(0, k) ** 2) - RAD * 0.5; const d0 = Math.hypot(dx, dz); alturaCol(c, p.x, p.z); if (d0 < c.r && c._p < 1.35 && c.y + c.h * Math.sqrt(Math.max(0, 1 - (d0 / c.r) ** 2)) <= p.y + ESC) continue; }
      const d = Math.hypot(dx, dz) || 1e-3, m = r + RAD; if (d < m) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; toca = true; }
    }
    return toca;
  }
  let relojCol = 0; const refCol = V3(1e9, 0, 0);
  function buscarObstaculos() { if (Math.hypot(pos.x - refCol.x, pos.z - refCol.z) < 1.2 && relojCol-- > 0) return; relojCol = 20; refCol.copy(pos); if (flora) flora.colisiones(pos.x, pos.z, 4, cols); else cols.length = 0; if (Math.hypot(pos.x, pos.z) < base.R + 6) cols.push(...base.colisionadores); if (cuevas?.colisiones) cuevas.colisiones(pos.x, pos.z, 4, cols); }

  /* --- un paso de física --- */
  function paso(dt) {
    const sy = Math.sin(st.yaw), cy = Math.cos(st.yaw);
    let ade = (tecla.has('KeyW') || tecla.has('ArrowUp') ? 1 : 0) - (tecla.has('KeyS') || tecla.has('ArrowDown') ? 1 : 0) + tactil.y, lad = (tecla.has('KeyD') || tecla.has('ArrowRight') ? 1 : 0) - (tecla.has('KeyA') || tecla.has('ArrowLeft') ? 1 : 0) + tactil.x;
    const l = Math.hypot(ade, lad); if (l > 1) { ade /= l; lad /= l; }
    const prof = agua ? -pos.y : -1; const vadeo = agua && st.enSuelo ? smooth(0.1, 1.1, prof) : 0;
    st.corriendo = (tecla.has('ShiftLeft') || tecla.has('ShiftRight') || tactil.correr || Math.hypot(tactil.x, tactil.y) > 0.97) && l > 0.1;
    const vmax = st.nadando ? V_NADAR * (st.corriendo ? 1.5 : 1) : (st.corriendo ? V_CORRER : V_ANDAR) * (1 - vadeo * 0.5);
    let tx = (-sy * ade + cy * lad) * vmax, tz = (-cy * ade - sy * lad) * vmax;
    // cuestas: subir cuesta más, y en lo muy empinado se resbala
    if (st.enSuelo && !P.estilo && st.material === 'suelo' && P.arq !== 'nubes') {
      const e = 0.7, gx = (sueloNat(pos.x + e, pos.z) - sueloNat(pos.x - e, pos.z)) / (2 * e), gz = (sueloNat(pos.x, pos.z + e) - sueloNat(pos.x, pos.z - e)) / (2 * e), pe = Math.hypot(gx, gz); const sube = (tx * gx + tz * gz) / (Math.hypot(tx, tz) || 1);
      if (sube > 0) { const k = 1 - 0.5 * smooth(0.25, 1.0, sube); tx *= k; tz *= k; }
      if (pe > 1.05 && sube > 0) { const q = (tx * gx + tz * gz) / (pe * pe) * smooth(1.05, 1.5, pe); tx -= gx * q; tz -= gz * q; }
      if (pe > 1.35) { const s = Math.min(6, (pe - 1.35) * 9); tx -= gx / pe * s; tz -= gz / pe * s; }
    }
    const agarre = st.nadando ? 2.6 : st.enSuelo ? (helado && pos.y < 0.05 ? 2.2 : 11) : (st.propulsor > 0 ? 3.2 : 1.7); const k = damp(agarre, dt); vel.x = lerp(vel.x, tx, k); vel.z = lerp(vel.z, tz, k);
    // salto y propulsor
    const quiere = tecla.has('Space') || tactil.salto;
    if (saltar && (st.enSuelo || st.aire < 0.12) && !st.nadando) { vel.y = V_SALTO; st.enSuelo = false; st.aire = 0.2; audio?.salto?.(); }
    else if (saltar && st.nadando) { vel.y = 3.2; }
    saltar = false; let empuje = 0;
    if (quiere && !st.enSuelo && st.aire > 0.26 && st.combustible > 0) { empuje = 1; const vs = vel.y; vel.y += (G + 8.5) * dt * smooth(7.5, 4.5, vs); st.combustible = Math.max(0, st.combustible - dt / 3.4); if (st.nadando) st.nadando = false; }
    st.propulsor = lerp(st.propulsor, empuje, damp(empuje ? 14 : 7, dt)); if (st.propulsor < 0.01) st.propulsor = 0;
    if (st.enSuelo || st.nadando) st.combustible = Math.min(1, st.combustible + dt / 2.2); else if (cuevas?.enSima?.(pos)) st.combustible = Math.max(st.combustible, 0.4);
    // horizontal
    const vx = vel.x * dt, vz = vel.z * dt; const libre = (x, z) => { if (!st.enSuelo) return sueloEn(x, z, pos.y) <= pos.y + ESC; const m = Math.hypot(vel.x, vel.z) || 1, ax = x + vel.x / m * 0.55, az = z + vel.z / m * 0.55; const h = sueloEn(ax, az, pos.y), h0 = sueloEn(x, z, pos.y), g = cuevas?.dentro ? 0.45 : 0; return h - pos.y <= LIM + g && h0 - pos.y <= ESC + g; }; // en una cueva las paredes las pone el campo de distancias
    _a.set(pos.x + vx, pos.y, pos.z + vz);
    if (!libre(_a.x, _a.z)) { if (libre(pos.x + vx, pos.z)) { _a.set(pos.x + vx, pos.y, pos.z); vel.z *= 0.2; } else if (libre(pos.x, pos.z + vz)) { _a.set(pos.x, pos.y, pos.z + vz); vel.x *= 0.2; } else { _a.copy(pos); vel.x *= 0.1; vel.z *= 0.1; } }
    empujar(_a); if (cuevas?.empujar) cuevas.empujar(_a, RAD, ALTO);
    if (lava && P.arq !== 'nubes') { const h = sueloEn(_a.x, _a.z, pos.y); if (h < 0.25 && st.enSuelo) { hud?.aviso('El traje no aguanta la lava', 'lava'); _a.copy(pos); vel.x *= -0.4; vel.z *= -0.4; } }
    pos.x = _a.x; pos.z = _a.z;
    // vertical
    const h = sueloEn(pos.x, pos.z, pos.y);
    if (st.enSuelo && !empuje) { if (pos.y - h > 0.55 + Math.hypot(vel.x, vel.z) * dt * 1.6) { st.enSuelo = false; st.aire = 0; vel.y = 0; } else { pos.y = h; vel.y = 0; } }
    if (!st.enSuelo && !st.nadando) {
      st.aire += dt; vel.y -= G * dt; vel.y = Math.max(vel.y, -55); pos.y += vel.y * dt;
      if (vel.y > 0) for (const c of cols) if (c.t === 'disco' && Math.hypot(pos.x - c.x, pos.z - c.z) < c.r * 0.9 && pos.y + ALTO > c.y && pos.y < c.y) { pos.y = c.y - ALTO; vel.y = 0; }
      if (cuevas?.techo) { const te = cuevas.techo(pos.x, pos.z, pos.y); if (te != null && pos.y + ALTO + 0.1 > te) { pos.y = te - ALTO - 0.1; vel.y = Math.min(vel.y, 0); } }
      if (pos.y <= h) { const im = -vel.y; pos.y = h; vel.y = 0; st.enSuelo = true; st.aire = 0; st.golpe = Math.max(st.golpe, smooth(2.5, 16, im)); audio?.caida?.(smooth(2, 16, im), st.material); }
    }
    // agua: a partir de 1,25 m de fondo se nada
    if (agua) {
      if (!st.nadando && pos.y < -1.25 && h < -1.3) { st.nadando = true; st.enSuelo = false; if (vel.y < -4) audio?.chapuzon?.(); vel.y *= 0.3; hud?.aviso(liq.tipo === 'exotico' ? 'El traje flota en este líquido' : 'Al agua: el traje flota', 'nado'); }
      if (st.nadando) { const obj = -1.32 + Math.sin(U.uT.value * 1.7) * 0.05; vel.y += ((obj - pos.y) * 16 - vel.y * 5) * dt; pos.y += vel.y * dt; if (h > -1.22) { st.nadando = false; if (pos.y <= h + 0.15) { st.enSuelo = true; pos.y = h; } } }
    }
    if (lava && pos.y < 0.6 && h < 0.3) { vel.y = 7 + G * 0.45; const dx = st.seguro.x - pos.x, dz = st.seguro.z - pos.z, d = Math.hypot(dx, dz) || 1; vel.x = dx / d * 8; vel.z = dz / d * 8; st.enSuelo = false; st.aire = 0; hud?.aviso('Protección térmica: propulsores de emergencia', 'lava2'); hud?.golpe?.(); if (++st.rescates > 5) rescatar('El traje te ha devuelto a suelo firme'); }
    if (P.arq === 'nubes' && pos.y < base.yD - 75) rescatar('El arnés te ha devuelto a la plataforma', true);
    if (st.enSuelo && h > (liq ? 0.4 : -1e9)) { st.seguro.copy(pos); if (!lava || h > 1) st.rescates = 0; }
    st.rapidez = Math.hypot(vel.x, vel.z);
    if (st.enSuelo && st.rapidez > 0.4) { const antes = st.paso; st.paso += st.rapidez * dt / (st.corriendo ? 2.25 : 1.55); if (Math.floor(antes) !== Math.floor(st.paso)) audio?.pisada?.(st.material, vadeo > 0.05 ? 1 : 0, st.corriendo ? 1 : 0.6); }
    if (st.nadando && st.rapidez > 0.6) { const antes = st.paso; st.paso += dt * 0.8; if (Math.floor(antes) !== Math.floor(st.paso)) audio?.pisada?.('agua', 1, 0.8); }
  }
  function rescatar(txt, plataforma) { hud?.fundido?.(); if (plataforma) pos.set(base.puerta.x * 1.5, base.yD, base.puerta.z * 1.5); else pos.copy(st.seguro); vel.set(0, 0, 0); st.enSuelo = true; st.rescates = 0; st.ojo = pos.y; hud?.aviso(txt, 'rescate'); }

  /* --- mirar, usar y escanear --- */
  const mira = { obj: null, t: 0, dist: 0 }; let escaneo = null;
  function objetivo() {
    camera.getWorldDirection(_b); const o = camera.position; const c = []; const f = flora?.mirar(o, _b, 30); if (f) c.push({ clave: f.e.nombre, nombre: f.e.nombre, latin: f.e.latin, clase: f.e.clase, hito: !!f.e.hito, x: f.x, y: f.y, z: f.z, alto: f.alto, dist: f.dist, tipo: 'flora' });
    const a = fauna?.mirar?.(o, _b, 90); if (a) c.push({ clave: a.e.nombre, nombre: a.e.nombre, latin: a.e.latin, clase: a.e.clase, x: a.x, y: a.y, z: a.z, alto: a.alto, dist: a.dist, tipo: 'fauna', nota: a.nota, ref: a });
    const v = cuevas?.mirar?.(o, _b, 40); if (v) c.push({ ...v, tipo: 'cueva' }); c.sort((p, q) => p.dist * (p.tipo === 'fauna' ? 0.4 : 1) - q.dist * (q.tipo === 'fauna' ? 0.4 : 1)); return c[0] || null;
  }
  const juntoPuerta = () => Math.hypot(pos.x - base.puerta.x, pos.z - base.puerta.z) < 1.9 && Math.abs(pos.y - base.yD) < 1.5;
  function usar() {
    if (!terrenal() || pausado) return; if (juntoPuerta()) return subir();
    const o = mira.obj || objetivo(); if (!o) { hud?.aviso('Nada que escanear: apunta a una planta, una roca o un animal', 'escaner'); audio?.pitido?.('nada'); return; }
    escaneo = { o, t: 0 }; audio?.pitido?.('escaneo');
  }
  function terminarEscaneo(o) {
    const nuevo = !descubiertos.has(o.clave); descubiertos.set(o.clave, o); if (nuevo) { try { localStorage.setItem(memoria, JSON.stringify([...descubiertos.keys()].slice(0, 200))); } catch { /* nada */ } evento('descubrimiento', { planeta: P.nombre, seed: P.seed, nombre: o.nombre, clase: o.clase, hito: !!o.hito, total: totalEsp, van: descubiertos.size }); }
    audio?.pitido?.(nuevo ? 'nuevo' : 'ok'); hud?.ficha(o, nuevo, descubiertos.size, Math.max(totalEsp, descubiertos.size));
  }

  /* --- entrada: teclado, ratón y táctil --- */
  let bloqueado = false, arrastre = null, sinCandado = false; const oir = []; const on = (o, ev, fn, op) => { o.addEventListener(ev, fn, op); oir.push([o, ev, fn, op]); };
  const girar = (dx, dy, k) => { st.yaw -= dx * k; st.pitch = clamp(st.pitch - dy * k, -1.45, 1.45); };
  function pedirRaton() { if (sinCandado || document.pointerLockElement === el || opts.controles?.isTouchDevice?.()) return; try { const p = el.requestPointerLock?.(); p?.catch?.(() => { sinCandado = true; hud?.ayudaArrastre?.(); }); } catch { sinCandado = true; hud?.ayudaArrastre?.(); } }
  on(document, 'pointerlockchange', () => { bloqueado = document.pointerLockElement === el; if (!bloqueado) tecla.clear(); hud?.raton?.(bloqueado || sinCandado); });
  on(document, 'pointerlockerror', () => { sinCandado = true; hud?.ayudaArrastre?.(); });
  on(el, 'pointerdown', (e) => { if (!vivo || pausado || e.pointerType === 'touch' && opts.controles) return; if (!terrenal() && modo !== 'desembarco') { T.saltar = true; return; } if (bloqueado) { if (e.button === 0) usar(); return; } arrastre = { x: e.clientX, y: e.clientY, d: 0 }; if (e.pointerType !== 'touch') pedirRaton(); });
  on(window, 'pointermove', (e) => { if (!vivo || pausado) return; if (bloqueado) { if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) girar(e.movementX, e.movementY, 0.0022 * (opts.sensibilidad || 1)); } else if (arrastre) { const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y; arrastre.x = e.clientX; arrastre.y = e.clientY; arrastre.d += Math.abs(dx) + Math.abs(dy); girar(dx, dy, 0.004 * (opts.sensibilidad || 1)); } });
  on(window, 'pointerup', () => { arrastre = null; }); on(window, 'blur', () => { tecla.clear(); arrastre = null; });
  const PROPIAS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyE', 'KeyF', 'KeyL', 'KeyT', 'KeyH']);
  on(window, 'keydown', (e) => {
    if (!vivo || pausado || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) return; if (PROPIAS.has(e.code)) e.preventDefault(); if (e.repeat) return; tecla.add(e.code);
    if (!terrenal() && modo !== 'desembarco') { if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') T.saltar = true; return; }
    if (e.code === 'Space') saltar = true; else if (e.code === 'KeyE') usar(); else if (e.code === 'KeyF') linterna(); else if (e.code === 'KeyL') volver(); else if (e.code === 'KeyT') { T.rapido = !T.rapido; opts._tiempo?.(T.rapido ? 60 : 1); hud?.aviso(T.rapido ? 'Tiempo acelerado: un día en segundos (T para volver)' : 'Tiempo normal', 'tiempo'); } else if (e.code === 'KeyH') hud?.ayuda?.();
  });
  on(window, 'keyup', (e) => tecla.delete(e.code));
  function linterna() { st.linterna = !(st.linterna ?? U.uNight.value > 0.55); audio?.pitido?.('clic'); }
  let mandos = null;
  if (opts.controles?.init && (opts.controles.isTouchDevice?.() || opts.tactil)) {
    mandos = opts.controles.init(el, { zIndex: opts.zTactil ?? 32, ui: opts.tactil ? true : 'auto', onMove: (x, y) => { tactil.x = x; tactil.y = y; }, onLook: (dy, dp) => { st.yaw += dy; st.pitch = clamp(st.pitch + dp, -1.45, 1.45); }, onTap: () => { if (!terrenal() && modo !== 'desembarco') T.saltar = true; else usar(); }, buttons: [
      { id: 'saltar', label: 'Saltar', ariaLabel: 'Saltar; mantener para el propulsor', onPress() { if (!terrenal()) { T.saltar = true; return; } saltar = true; tactil.salto = true; }, onRelease() { tactil.salto = false; } },
      { id: 'usar', label: 'Usar', ariaLabel: 'Usar o escanear', onPress() { usar(); } }, { id: 'luz', label: 'Luz', ariaLabel: 'Linterna', onPress() { linterna(); } }] });
    [...document.querySelectorAll('.cm-root')].pop()?.style.setProperty('z-index', opts.zTactil ?? 32);   // en la propia caja: la nave tiene una regla (html .cm-root) que los deja debajo del planeta
  }

  /* --- secuencias --- */
  const DE = V3(), PA = V3(), CAM0 = V3(), MIR = V3(); const lado = hash2(P.radioKm | 0, 7, 3) > 0.5 ? 1 : -1; const yB = base.yD + base.EJE;
  const adelante = V3(-Math.sin(base.rumbo), 0, -Math.cos(base.rumbo)), derecha = V3(-adelante.z, 0, adelante.x);
  const visAd = V3(-Math.sin(base.vista), 0, -Math.cos(base.vista));
  function mirarA(obj, k = 1) { _a.copy(obj).sub(camera.position); const yaw = Math.atan2(-_a.x, -_a.z), pi = Math.atan2(_a.y, Math.hypot(_a.x, _a.z)); if (k >= 1) camera.rotation.set(pi, yaw, 0); else { let d = yaw - camera.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); camera.rotation.set(lerp(camera.rotation.x, pi, k), camera.rotation.y + d * k, 0); } }
  const alt = (x, z, m) => Math.max(P.arq === 'nubes' ? -40 : campo.altura(x, z), liq ? 0 : -1e9) + m;
  function curvaEntrada(k, out) { // la nave llega en curva por detrás de la plataforma y se queda encima
    PA.copy(adelante).multiplyScalar(-900).addScaledVector(derecha, lado * 330); PA.y = yB + 330; DE.copy(adelante).multiplyScalar(-300).addScaledVector(derecha, lado * 40); DE.y = yB + 105; _c.copy(adelante).multiplyScalar(-60); _c.y = yB + 27; _b.set(0, yB + 19, 0); return bezier(PA, DE, _c, _b, k, out);
  }
  const p0 = V3(), p1 = V3();
  function poseEntrada(k) { curvaEntrada(k, p0); curvaEntrada(Math.min(1, k + 0.012), p1); if (k > 0.985) p1.copy(p0).add(adelante); const n = base.nave; n.position.copy(p0); _a.copy(p1).sub(p0).normalize(); const yaw = Math.atan2(-_a.x, -_a.z); let d = yaw - base.rumbo; d = Math.atan2(Math.sin(d), Math.cos(d)); const f = smooth(0.72, 1, k); n.rotation.set(lerp(Math.asin(clamp(_a.y, -1, 1)) * 0.8, 0.06, f), base.rumbo + d * (1 - f), d * 0.35 * (1 - f) + Math.sin(k * 9) * 0.04 * (1 - f), 'YXZ'); return n; }
  const TRAS = V3();
  function camEntrada(k, dt, ini) { // detrás y a un lado, a tres cuerpos de distancia; se suaviza el giro, no el avance
    const n = poseEntrada(k); _c.set(lado * lerp(3.6, 8.5, k), lerp(2.4, 4.2, k), lerp(13.5, 11.5, k)); _c.applyEuler(_e.set(0, n.rotation.y, 0)); if (ini) TRAS.copy(_c); else TRAS.lerp(_c, damp(3.2, dt)); camera.position.copy(n.position).add(TRAS); camera.position.y = Math.max(camera.position.y, alt(camera.position.x, camera.position.z, 3)); MIR.copy(n.position).addScaledVector(adelante, 7 * k); MIR.y -= 0.4 + 2.6 * k; mirarA(MIR);
  }
  const PUESTO = V3(); { let mejor = -1e9; for (let i = 0; i < 24; i++) { const a = base.rumbo + i / 24 * TAU, x = Math.cos(a) * 9.6, z = Math.sin(a) * 9.6; const n = -Math.abs(Math.cos(a) * adelante.x + Math.sin(a) * adelante.z) * 3 - (Math.cos(a) * visAd.x + Math.sin(a) * visAd.z) * 1.5; if (n > mejor) { mejor = n; PUESTO.set(x, base.yD + 1.25, z); } } }
  const OJO0 = V3(base.puerta.x, 0, base.puerta.z), CAB = V3(1.0, 0.1, -1.5).applyAxisAngle(V3(0, 1, 0), base.rumbo).add(V3(0, yB, 0)); // junto a la cabina: por ahí se sale y se entra
  const salta = () => T.saltar && (!opts._lista || opts._lista()); // el suelo de la llegada se hace durante la bajada: quien la salta espera a que esté
  function reglas(dt) {
    t += dt; const n = base.nave, e = base.est;
    if (modo === 'entrada') {
      const D = 6.4, k = clamp(t / D, 0, 1), kk = 1 - Math.pow(1 - k, 1.7); e.posada = false; e.tren = 0; e.rampa = 0; e.cola = 1; e.vel = lerp(0.55, 0.12, kk); e.alas = smooth(0.42, 0.98, k); camEntrada(kk, dt, t === dt); const calor = clamp(P.densAtmo, 0, 1) * smooth(0.02, 0.12, k) * (1 - smooth(0.32, 0.52, k)); hud?.cine({ texto: calor > 0.25 ? 'Entrada atmosférica' : `Piloto automático · aproximación a ${P.nombre}`, sub: calor > 0.25 ? `Casco a ${fmtNum(900 + 1400 * calor)} °C` : `Altitud ${fmtNum(Math.max(0, n.position.y - base.yD - base.EJE))} m`, calor });
      const sac = calor * 0.35 + 0.02; camera.position.x += (Math.random() - 0.5) * sac; camera.position.y += (Math.random() - 0.5) * sac; audio?.motor?.(0.5 + calor * 0.5); if (k >= 1 || salta()) return fase(salta() ? 'a-tierra' : 'descenso');
    } else if (modo === 'descenso') {
      const D = 4.4, k = clamp(t / D, 0, 1), kk = easeOut(k); e.posada = false; e.tren = smooth(0.12, 0.5, k); e.alas = 1; e.rampa = 0; e.cola = 1 - 0.55 * smooth(0.7, 1, k); e.vel = lerp(0.34, 0.04, k); n.position.set(0, yB + 19 * (1 - kk), 0); n.rotation.set(0.06 * (1 - k), base.rumbo + 0.5 * lado * (1 - ease(k)), Math.sin(t * 1.7) * 0.035 * (1 - k), 'YXZ'); if (k > 0.36 && !T.polvo) { T.polvo = true; base.levantarPolvo(); }
      camera.position.copy(PUESTO); camera.position.y += Math.sin(t * 0.7) * 0.03; MIR.copy(n.position); MIR.y -= 0.35; mirarA(MIR); hud?.cine({ texto: 'La Libélula saca las patas', sub: `Altitud ${fmtNum(19 * (1 - kk), 1)} m · ${P.nombre}` }); audio?.motor?.(0.75 * (1 - k * 0.6)); if (k >= 1 || salta()) return fase(salta() ? 'a-tierra' : 'desembarco');
    } else if (modo === 'desembarco') {
      const D = 2.8, k = clamp(t / D, 0, 1), kk = ease(k); e.rampa = smooth(0, 0.2, k); pos.set(OJO0.x, base.yD, OJO0.z); st.ojo = pos.y; _a.set(pos.x, pos.y + OJO, pos.z); camera.position.copy(CAB).lerp(_a, kk); camera.position.y += Math.sin(kk * Math.PI) * 0.22; camera.rotation.set(st.pitch, st.yaw, 0); hud?.cine({ texto: P.nombre, sub: P.tipoNombre, grande: true }); if (k >= 1 || (T.saltar && t > 0.3)) return fase('a-tierra');
    } else if (modo === 'embarque') { // por la escalerilla, hasta la cabina
      const D = 1.5, k = clamp(t / D, 0, 1), kk = ease(k); _a.set(pos.x, st.ojo + OJO, pos.z); camera.position.copy(_a).lerp(CAB, kk); camera.position.y += Math.sin(kk * Math.PI) * 0.22; camera.rotation.set(st.pitch, st.yaw, 0); hud?.cine({ texto: 'Subiendo a bordo', sub: P.nombre }); if (k >= 1 || T.saltar) return fase('despegue');
    } else if (modo === 'despegue') {
      // arranca al segundo intento: la cola se enciende, se apaga, y a la segunda sube
      const E = 1.9, A = 2.3, B = 4.0, v = t - E; e.posada = t < 0.15; e.rampa = Math.max(0, 1 - t * 3); e.cola = t < 0.75 ? smooth(0.1, 0.6, t) * 0.62 * (1 - smooth(0.62, 0.75, t)) : smooth(0.95, 1.8, t); e.alas = 1; e.tren = 1; if (!T.polvo2 && v > 0) { T.polvo2 = true; base.levantarPolvo(); }
      if (v < 0) { const r = e.cola * 0.012; n.position.set(0, yB + Math.sin(t * 41) * r, 0); n.rotation.set(0, base.rumbo, Math.sin(t * 37) * r * 0.5, 'YXZ'); e.vel = e.cola * 0.25; }
      else if (v < A) { const k = v / A; n.position.set(0, yB + k * k * 24, 0); n.rotation.set(0.03 * k, base.rumbo, Math.sin(t * 2.3) * 0.03, 'YXZ'); e.vel = 0.25 + k * 0.35; e.tren = 1 - smooth(0.45, 1, k); }
      else { const k = Math.min(1, (v - A) / B), q = k * k; n.position.set(0, yB + 24 + 60 * k + 520 * q, 0).addScaledVector(adelante, 30 * k + 780 * q); n.rotation.set(0.03 + 0.62 * smooth(0, 0.45, k), base.rumbo, Math.sin(t * 2.3) * 0.03 * (1 - k), 'YXZ'); e.vel = 0.6 + 0.4 * k; e.tren = 0; e.alas = 1 - smooth(0.12, 0.5, k); }
      if (t < 0.02 + dt) camera.position.copy(PUESTO); MIR.copy(n.position); MIR.y -= 0.3; mirarA(MIR, t < 0.05 ? 1 : damp(7, dt)); if (v > 0) camera.position.y += Math.random() * 0.012 * smooth(2.5, 0.5, v); hud?.cine(v < -0.95 ? { texto: 'Primer intento', sub: 'La Libélula siempre arranca al segundo' } : v < 0 ? { texto: 'Segundo intento', sub: P.nombre } : { texto: `Despegando de ${P.nombre}`, sub: `Altitud ${fmtNum(Math.max(0, n.position.y - yB))} m` }); audio?.motor?.(v < 0 ? e.cola * 0.6 : Math.min(1, 0.6 + v * 0.2) * (1 - smooth(4.6, 6.2, v))); if (v > A + B - 0.9 && !T.negro) { T.negro = true; hud?.negro?.(true); }
      if (v > A + B || T.saltar && t > 0.4) return fase('fin');
    }
    return null;
  }
  function fase(m) {
    t = 0; T.saltar = false; if (m === 'a-tierra') { base.posada(); pos.set(OJO0.x, base.yD, OJO0.z); vel.set(0, 0, 0); st.ojo = pos.y; st.enSuelo = true; st.golpe = 0; m = 'a-pie'; audio?.motor?.(0); hud?.cine(null); hud?.bienvenida?.(); evento('aterrizado', { planeta: P.nombre, seed: P.seed, tipo: P.tipoNombre }); }
    if (m === 'desembarco') { base.posada(); st.yaw = base.vista; st.pitch = -0.08; audio?.motor?.(0); } if (m === 'embarque') { T.polvo2 = false; audio?.pitido?.('ok'); if (document.pointerLockElement === el) document.exitPointerLock?.(); }
    if (m === 'despegue') { base.posada(); hud?.fundido?.(); } modo = m; return m;
  }
  function subir() { if (terrenal()) embarcar = true; }
  function volver() { if (!terrenal()) { T.saltar = true; return; } if (Math.hypot(pos.x, pos.z) < base.R + 8) embarcar = true; else hud?.aviso(`La Libélula te espera a ${fmtNum(Math.hypot(pos.x, pos.z))} m. Sigue el haz de luz`, 'lejos'); }

  /* --- cámara --- */
  let tMira = 0;
  function camaraPie(dt) {
    const dy = pos.y - st.ojo; st.ojo = st.enSuelo ? lerp(st.ojo, pos.y, damp(Math.abs(dy) > 0.9 ? 9 : 16, dt)) : pos.y; st.bob = lerp(st.bob, st.enSuelo ? clamp(st.rapidez / V_CORRER, 0, 1) : 0, damp(8, dt)); st.golpe = Math.max(0, st.golpe - dt * 2.6);
    const f = st.paso * Math.PI, y = st.ojo + OJO + Math.abs(Math.sin(f)) * 0.055 * st.bob - 0.03 * st.bob - Math.sin(st.golpe * Math.PI) * 0.28 * st.golpe; const lx = Math.sin(f) * 0.03 * st.bob; const lat = vel.x * Math.cos(st.yaw) - vel.z * Math.sin(st.yaw); st.giro = lerp(st.giro, clamp(-lat * 0.0022, -0.02, 0.02), damp(6, dt));
    camera.position.set(pos.x + Math.cos(st.yaw) * lx, y, pos.z - Math.sin(st.yaw) * lx); camera.rotation.set(st.pitch, st.yaw, st.giro + (st.propulsor > 0.2 ? (Math.random() - 0.5) * 0.002 : 0)); const fov = (opts.fov || 72) + (st.corriendo && st.rapidez > 5 ? 5 : 0) + st.propulsor * 3; if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = lerp(camera.fov, fov, damp(6, dt)); camera.updateProjectionMatrix(); }
  }
  function luces() {
    const cam = camera.position; luz.length = 0; if (flora) flora.luces(cam, 6, luz); base.luces(cam, luz); fauna?.luces?.(cam, luz); cuevas?.luces?.(cam, luz); if (st.propulsor > 0.05 && terrenal()) luz.push({ f: 1.2, x: pos.x, y: pos.y + 0.3, z: pos.z, r: 7, k: 1.6 * st.propulsor, c: T.cProp || (T.cProp = new THREE.Color(0.6, 0.55, 1)) });
    luz.sort((a, b) => b.f - a.f); const n = Math.min(MAX_PUNTOS, luz.length); U.uPtN.value = n; const noche = cuevas ? Math.max(U.uNight.value, 1 - cuevas.luzExterior(cam)) : U.uNight.value; for (let i = 0; i < n; i++) { const l = luz[i]; U.uPtPos.value[i].set(l.x, l.y, l.z, l.r); U.uPtCol.value[i].copy(l.c).multiplyScalar(l.k * (0.10 + 1.5 * noche) * smooth(0, 0.12, l.f)); }
    const auto = noche > 0.62; const enc = terrenal() || modo === 'desembarco' ? (st.linterna ?? auto) : false; U.uLampOn.value = lerp(U.uLampOn.value, enc ? 1 : 0, 0.12);
  }

  camEntrada(0, 0, true);
  const directo = opts.llegada === 'directa';
  return {
    st, pos, descubiertos,
    get modo() { return modo; }, get embarcado() { return !terrenal(); }, get mira() { return mira.obj; }, get escaneo() { return escaneo; }, get cercaNave() { return terrenal() && juntoPuerta(); }, get totalEspecies() { return Math.max(totalEsp, descubiertos.size); },
    /** Dónde interesa tener el detalle cargado (la plataforma, durante las secuencias). */
    sitio: V3(0, base.yD + 3, 0), directo, get prisa() { return T.saltar && !salta(); },
    enSecuencia: () => !terrenal() && modo !== 'desembarco',
    empezar() { if (directo) { fase('a-tierra'); return 'a-pie'; } if (hud) hud.cine({ texto: `Piloto automático · aproximación a ${P.nombre}`, sub: '' }); return fase('entrada'); },
    update(dt, estado) {
      if (estado === 'cargando') { if (directo) { camera.position.set(pos.x, pos.y + OJO, pos.z); camera.rotation.set(st.pitch, st.yaw, 0); } else camEntrada(0, 0, true); camera.updateMatrixWorld(); return null; }
      if (estado === 'fin') return { estado }; let nuevo = null;
      if (terrenal()) {
        if (embarcar) { embarcar = false; nuevo = fase('embarque'); }
        else {
          if (dt > 0) { buscarObstaculos(); const n = Math.max(1, Math.ceil(dt / 0.0168)); for (let i = 0; i < n; i++) paso(dt / n); }
          camaraPie(dt || 0.0001); U.uPie.value.set(pos.x, pos.y, pos.z); tMira -= dt; if (tMira <= 0) { tMira = 0.14; mira.obj = objetivo(); }
          if (escaneo) { escaneo.t += dt; if (escaneo.t > 0.55) { const o = escaneo.o; escaneo = null; terminarEscaneo(o); } }
        }
      } else { nuevo = reglas(dt); if (modo === 'desembarco') { camera.rotation.set(st.pitch, st.yaw, 0); } }
      luces(); camera.updateMatrixWorld(); return { estado: nuevo || modo };
    },
    get cols() { return cols; }, usar, subir, volver, linterna, pausar(v) { pausado = v; tecla.clear(); mandos?.setEnabled?.(!v); if (v && document.pointerLockElement === el) document.exitPointerLock?.(); },
    teletransportar(x, z, yaw) { pos.set(x, 0, z); refCol.x = 1e9; buscarObstaculos(); pos.y = sueloEn(x, z, 1e4); if (agua && pos.y < -1.3) pos.y = -1.3; vel.set(0, 0, 0); st.ojo = pos.y; st.enSuelo = true; if (yaw != null) st.yaw = yaw; if (modo !== 'a-pie') { base.posada(); hud?.cine(null); modo = 'a-pie'; } camaraPie(0.0001); return modo; },
    estadoPublico() { return { x: pos.x, y: pos.y, z: pos.z, yaw: st.yaw, pitch: st.pitch, enSuelo: st.enSuelo, nadando: st.nadando, combustible: st.combustible, linterna: U.uLampOn.value > 0.5, velocidad: st.rapidez, distanciaNave: Math.hypot(pos.x, pos.z), descubiertos: descubiertos.size, modo }; },
    pulsar(c, v = true) { if (v) { tecla.add(c); if (c === 'Space') saltar = true; } else tecla.delete(c); },
    dispose() { vivo = false; if (document.pointerLockElement === el) document.exitPointerLock?.(); for (const [o, ev, fn, op] of oir) o.removeEventListener(ev, fn, op); mandos?.dispose?.(); },
  };
}
