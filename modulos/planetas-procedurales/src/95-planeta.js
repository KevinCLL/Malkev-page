/* ================================================================== */
/*  Planeta completo                                                    */
/* ================================================================== */

/** Superficie de revolución sobre un eje curvo: `pts` = [{ p, r }] con el centro y el radio de cada anillo. */
function tubo(pts, lados = 40) {
  const n = pts.length, pos = new Float32Array(n * (lados + 1) * 3), au = new Float32Array(n * (lados + 1) * 2), idx = new (n * (lados + 1) > 65535 ? Uint32Array : Uint16Array)((n - 1) * lados * 6);
  const T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), ref = new THREE.Vector3(0.13, 1, 0.07).normalize();
  for (let i = 0, a = 0, b = 0, q = 0; i < n; i++) {
    const { p, r } = pts[i];
    T.copy(pts[Math.min(n - 1, i + 1)].p).sub(pts[Math.max(0, i - 1)].p).normalize();
    A.crossVectors(T, Math.abs(T.dot(ref)) > 0.95 ? B.set(1, 0, 0) : ref).normalize(); B.crossVectors(T, A);
    for (let j = 0; j <= lados; j++) {
      const g = (j / lados) * Math.PI * 2, c = Math.cos(g) * r, s = Math.sin(g) * r, k = i * (lados + 1) + j;
      pos[a++] = p.x + A.x * c + B.x * s; pos[a++] = p.y + A.y * c + B.y * s; pos[a++] = p.z + A.z * c + B.z * s;
      au[b++] = i / (n - 1); au[b++] = g;
      if (i < n - 1 && j < lados) { idx[q++] = k; idx[q++] = k + 1; idx[q++] = k + lados + 1; idx[q++] = k + 1; idx[q++] = k + lados + 2; idx[q++] = k + lados + 1; }
    }
  }
  // Lo mismo que computeVertexNormals, diez veces más rápido
  const nor = new Float32Array(pos.length);
  for (let q = 0; q < idx.length; q += 3) {
    const a = idx[q] * 3, b = idx[q + 1] * 3, c = idx[q + 2] * 3;
    const cx = pos[c] - pos[b], cy = pos[c + 1] - pos[b + 1], cz = pos[c + 2] - pos[b + 2], ax = pos[a] - pos[b], ay = pos[a + 1] - pos[b + 1], az = pos[a + 2] - pos[b + 2];
    const x = cy * az - cz * ay, y = cz * ax - cx * az, z = cx * ay - cy * ax;
    nor[a] += x; nor[a + 1] += y; nor[a + 2] += z; nor[b] += x; nor[b + 1] += y; nor[b + 2] += z; nor[c] += x; nor[c + 1] += y; nor[c + 2] += z;
  }
  for (let k = 0; k < nor.length; k += 3) { const e = 1 / (Math.sqrt(nor[k] * nor[k] + nor[k + 1] * nor[k + 1] + nor[k + 2] * nor[k + 2]) || 1); nor[k] *= e; nor[k + 1] *= e; nor[k + 2] *= e; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aU', new THREE.BufferAttribute(au, 2)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  // la costura comparte normal
  const N = g.attributes.normal;
  for (let i = 0; i < n; i++) {
    const a = i * (lados + 1), b = a + lados;
    T.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
    N.setXYZ(a, T.x, T.y, T.z); N.setXYZ(b, T.x, T.y, T.z);
  }
  return g;
}

function envuelveExterno(h) {
  if (!h.lightColor) h.lightColor = new THREE.Color(1, 1, 1);
  if (!h.setLightColor) h.setLightColor = (c) => h.lightColor.set(c);
  return h;
}

/**
 * Genera un planeta completo a partir de una semilla.
 * opts: { radius=1, detail='alta'|'media'|'baja', lightDirection, lightColor, moons=true, resolucion,
 *         tipo, variante, zona, temperatura, radioKm, lunas, acopladoMarea, contexto, civilizacion, multiple, anomalias=true,
 *         alcance=4.4 (en radios: hasta dónde pueden llegar lunas y compañeros) }
 */
export function generatePlanet(seedIn, opts = {}) { const pasos = pasosDe(seedIn, opts); let r; do r = pasos.next(); while (!r.done); return r.value; }

/**
 * Lo mismo, cuerpo a cuerpo: un generador que suelta la mano entre uno y otro, para montar un planeta con algo a la vista sin parar la imagen.
 * Al acabar devuelve lo mismo que generatePlanet(). Si se deja a medias no hay nada que liberar: todavía no ha tocado la tarjeta gráfica.
 */
export function* pasosDe(seedIn, opts = {}) {
  const seed = normalizeSeed(seedIn), tipo = resolveTipo(seed, opts), otro = OWNER[tipo];
  if (otro) return envuelveExterno(otro.pasosDe ? yield* otro.pasosDe(seed, { ...opts, tipo }) : otro.generatePlanet(seed, { ...opts, tipo }));
  return yield* monta(planetSpec(seed, { ...opts, tipo }), opts);
}

const EJE_X = new THREE.Vector3(1, 0, 0);

function* monta(spec, opts) {
  const { meta, visual } = spec; yield;
  const q = { ...(CALIDAD[opts.detail] || CALIDAD.alta) };
  if (Number.isFinite(opts.resolucion)) q.tope = Math.max(64, Math.min(2048, 2 ** Math.round(Math.log2(opts.resolucion))));
  const radius = opts.radius ?? 1;
  const luz = (opts.lightDirection ? opts.lightDirection.clone() : new THREE.Vector3(1, 0.3, 0.3)).normalize();
  const color = new THREE.Color(opts.lightColor ?? 0xffffff);
  const com = {
    uLightDir: U(luz), uLightColor: U(color), uTime: U(makeRng(meta.seed, 'reloj')() * 200),
    uOcc: U(Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0))), uOccN: U(0),
  };
  const sueltos = [];
  const guarda = (o) => { sueltos.push(o); return o; };

  const group = new THREE.Group();
  group.name = `planeta:${meta.seed}`;
  group.scale.setScalar(radius);
  group.userData.meta = meta;

  const mult = visual.multiple || null;
  const marcoPar = new THREE.Group(), pivoteInt = new THREE.Group(), pivoteExt = new THREE.Group();
  marcoPar.name = 'sistema-multiple';
  if (mult) {
    group.add(marcoPar);
    marcoPar.add(pivoteInt, pivoteExt);
    marcoPar.rotation.z = mult.inclinacion;
    pivoteExt.rotation.z = mult.inclinacionExterna - mult.inclinacion;
  }

  const primario = new Cuerpo(visual, com, q, { nombre: 'superficie', semilla: meta.seed });
  (mult ? pivoteInt : group).add(primario.frame);
  const tapan = [{ obj: primario.frame, r: 1 }];
  const cuerpos = [primario];

  // Compañeros (planetas dobles, triples, en contacto)
  const companeros = [];
  if (mult) {
    for (const c of mult.companeros) {
      yield;
      const sitio = new THREE.Group();
      sitio.name = 'companero';
      sitio.position.set(Math.cos(c.angulo) * c.distancia, 0, -Math.sin(c.angulo) * c.distancia);
      sitio.scale.setScalar(c.escala);
      (c.orbita === 'externa' ? pivoteExt : pivoteInt).add(sitio);
      if (c.registrado || !c.visual) {
        const h = envuelveExterno(yield* pasosDe(c.seed, { ...c.opts, detail: opts.detail, moons: false, multiple: false, anomalias: false }));
        sitio.add(h.group);
        companeros.push({ sitio, ext: h, meta: h.meta ?? c.meta, mesh: h.mesh, c });
      } else {
        const b = new Cuerpo(c.visual, com, q, { nombre: `companero:${c.meta?.nombre ?? c.seed}`, semilla: c.seed });
        sitio.add(b.frame);
        cuerpos.push(b);
        companeros.push({ sitio, cuerpo: b, meta: c.meta, mesh: b.mesh, c });
      }
      tapan.push({ obj: sitio, r: 1 });
    }
    const c0 = mult.companeros[0];
    const tonoAire = (v) => (v ? C3(v.atmoStrength > 0.1 ? mezcla(v.atmoColor, v.colorMedio, 0.4) : v.colorMedio) : C3(0xb8b0d8));
    // Cinturón de nubes compartido donde se tocan: envuelve las dos esferas con un cuello suave
    if (mult.modo === 'contacto') {
      yield;
      const d = c0.distancia, r2 = c0.escala, r1 = 1.016, s1 = r2 * 1.016, x0 = (d * d + 1 - r2 * r2) / (2 * d), k = 0.30 * r2, an = 0.40 * r2;
      const junta = (x, y) => { const a = Math.hypot(x, y) - r1, b = Math.hypot(x - d, y) - s1, h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
      const pts = [];
      for (let i = 0; i <= 44; i++) {
        const x = x0 + (i / 22 - 1) * an; let lo = 0, hi = 1.6;
        for (let t = 0; t < 26; t++) { const m = (lo + hi) / 2; if (junta(x, m) < 0) lo = m; else hi = m; }
        pts.push({ p: new THREE.Vector3(x, 0, 0), r: Math.max(0.01, hi) });
      }
      const g = new THREE.Mesh(guarda(tubo(pts, 96)), guarda(new THREE.ShaderMaterial({
        vertexShader: GAS_VERT, fragmentShader: CUELLO_FRAG, ...PREMUL,
        uniforms: { uColA: U(tonoAire(visual).lerp(C3(0xffffff), 0.45)), uColB: U(tonoAire(c0.visual).lerp(C3(0xffffff), 0.45)), uLightDir: com.uLightDir, uLightColor: com.uLightColor, uTime: com.uTime, uExpo: U(1.15) },
      })));
      g.name = 'niebla-compartida'; g.renderOrder = 2;
      pivoteInt.add(g);
    }
    // Puente de materia: el compañero cede gas al primario
    if (mult.puente && mult.modo !== 'contacto') {
      yield;
      const c = mult.companeros[mult.puente.donante], e = c.escala;
      const dx = Math.cos(c.angulo), dz = -Math.sin(c.angulo), phi = 0.62;
      const A = new THREE.Vector3(dx * (c.distancia - e * 0.97), 0, dz * (c.distancia - e * 0.97));
      const B = new THREE.Vector3(dx * Math.cos(phi) - dz * Math.sin(phi), 0, dz * Math.cos(phi) + dx * Math.sin(phi)).multiplyScalar(1.0);
      const M = new THREE.Vector3(dx * c.distancia * 0.46 - dz * c.distancia * 0.13, 0, dz * c.distancia * 0.46 + dx * c.distancia * 0.13);
      const col = C3(mult.puente.color), claro = col.clone().lerp(C3(0xffffff), 0.25);
      [[1, 0.085, 1.5], [0.55, 0.13, 1.3], [0.24, 0.19, 1.2]].forEach(([f, int, du], capa) => {
        const pts = [];
        for (let i = 0; i <= 60; i++) {
          const t = i / 60, u = 1 - t, p = new THREE.Vector3().addScaledVector(A, u * u).addScaledVector(M, 2 * u * t).addScaledVector(B, t * t);
          pts.push({ p, r: f * (0.34 * e * Math.exp(-t * 7) + 0.055 + 0.045 * u) });
        }
        const m = guarda(new THREE.ShaderMaterial({
          vertexShader: GAS_VERT, fragmentShader: CORRIENTE_FRAG, side: THREE.DoubleSide, ...SUMA,
          uniforms: { uColA: U(col), uColB: U(claro), uLightColor: com.uLightColor, uTime: com.uTime, uFlu: U(new THREE.Vector4(int, 0.55, 0.9, du)), uPer: U(new THREE.Vector4(0, 0.12, 0.35, 0.97)), uSuelo: U(0) },
        }));
        const o = new THREE.Mesh(guarda(tubo(pts, 28)), m); o.name = 'puente-de-materia'; o.renderOrder = 6 + capa; o.frustumCulled = false;
        pivoteInt.add(o);
      });
      const gp = guarda(new THREE.BufferGeometry()); gp.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.clone().multiplyScalar(1.015).toArray()), 3));
      const mp = guarda(new THREE.ShaderMaterial({ vertexShader: DESTELLO_VERT, fragmentShader: DESTELLO_FRAG, ...SUMA, uniforms: { uPx: U(500), uTam: U(0.42), uColor: U(claro), uTime: com.uTime } }));
      const hs = new THREE.Points(gp, mp); hs.name = 'puente-de-materia'; hs.renderOrder = 6; hs.frustumCulled = false; puntosPx(hs, mp);
      pivoteInt.add(hs);
    }
  }

  // Lunas
  const lunas = [];
  if (opts.moons !== false) {
    for (const m of visual.moons) {
      yield;
      const pivote = new THREE.Group(), orbita = new THREE.Group();
      pivote.rotation.z = m.inclinacion + visual.tilt * (visual.tumbado ? 1 : 0.5);
      orbita.rotation.y = m.fase;
      pivote.add(orbita);
      const b = new Cuerpo(m.visual, com, q, { nombre: `luna:${m.nombre}`, semilla: m.seed, radio: m.radio, luna: true });
      b.frame.position.x = m.distancia;
      orbita.add(b.frame);
      group.add(pivote);
      cuerpos.push(b);
      lunas.push({ orbita, cuerpo: b, vel: (Math.PI * 2) / m.periodo, r: m.radio });
    }
    [...lunas].sort((a, b) => b.r - a.r).forEach((m) => tapan.push({ obj: m.cuerpo.frame, r: m.r }));
  }
  const occ = tapan.slice(0, 6);
  com.uOccN.value = occ.length;

  // Cola de evaporación: apunta siempre lejos de la estrella
  let cola = null;
  if (visual.cola) {
    yield;
    cola = new THREE.Group(); cola.name = 'cola'; group.add(cola);
    const L = visual.cola.longitud, col = C3(visual.cola.color), fin = col.clone().multiply(col).multiplyScalar(0.8);
    [[1.05, 0.46, 0.060, 1.6], [0.80, 0.30, 0.055, 1.4], [0.46, 0.20, 0.050, 1.3]].forEach(([r0, abre, int, du], capa) => {
      const pts = [];
      for (let i = 0; i <= 80; i++) {
        const t = i / 80, x = -0.9 * r0 + t * t * (L + 0.9 * r0);
        pts.push({ p: new THREE.Vector3(x, 0, 0), r: x < 0 ? Math.sqrt(Math.max(1e-4, r0 * r0 - x * x)) : r0 * (1 + abre * (x / L) ** 1.2) });
      }
      const m = guarda(new THREE.ShaderMaterial({
        vertexShader: GAS_VERT, fragmentShader: CORRIENTE_FRAG, side: THREE.DoubleSide, ...SUMA,
        uniforms: { uColA: U(col), uColB: U(fin), uLightColor: com.uLightColor, uTime: com.uTime, uFlu: U(new THREE.Vector4(int, 0.22, 0.85, du)), uPer: U(new THREE.Vector4(0.12, 0.42, 3.6, 0.72)), uSuelo: U(1) },
      }));
      const o = new THREE.Mesh(guarda(tubo(pts, 48)), m); o.name = 'cola'; o.renderOrder = 6 + capa; o.frustumCulled = false;
      cola.add(o);
    });
  }

  let sol = null;
  const tC = new THREE.Vector3(), tS = new THREE.Vector3(), tQ = new THREE.Quaternion(), tV = new THREE.Vector3(), tW = new THREE.Vector3();
  const acoplado = meta.acopladoMarea && !mult;

  function update(dt = 1 / 60) {
    com.uTime.value += dt;
    if (mult) {
      pivoteInt.rotation.y += ((Math.PI * 2) / mult.periodoInterno) * dt;
      pivoteExt.rotation.y += ((Math.PI * 2) / mult.periodoExterno) * dt;
    }
    for (const m of lunas) m.orbita.rotation.y += m.vel * dt;
    if (sol) luz.copy(sol).sub(group.getWorldPosition(tC)).normalize();
    if (acoplado) {
      // Siempre la misma cara hacia la estrella (+X del planeta)
      primario.frame.getWorldQuaternion(tQ).invert();
      tV.copy(luz).applyQuaternion(tQ);
      primario.mesh.rotation.y = Math.atan2(-tV.z, tV.x);
    }
    for (const b of cuerpos) b.update(dt);
    for (const c of companeros) if (c.ext) { c.ext.setLightDirection(luz); c.ext.setLightColor(color); c.ext.update(dt); }
    occ.forEach((o, i) => { o.obj.getWorldPosition(tV); com.uOcc.value[i].set(tV.x, tV.y, tV.z, o.r * o.obj.getWorldScale(tS).x); });
    // Cada mundo ilumina un poco la noche de su compañero
    if (mult) {
      primario.frame.getWorldPosition(tC);
      companeros.forEach((c, i) => {
        c.sitio.getWorldPosition(tV); tW.copy(tV).sub(tC);
        const brillo = (dir, r2, d) => Math.min(0.10, 0.45 * (r2 / d) ** 2) * (0.5 + 0.5 * dir.dot(luz));
        const d = tW.length() / Math.max(1e-6, group.getWorldScale(tS).x); tW.normalize();
        if (i === 0) { primario.uCompa.value.set(tW.x, tW.y, tW.z, brillo(tW.clone().negate(), c.c.escala, d)); primario.uCompaCol.value.set(c.c.visual?.colorMedio ?? 0xffffff).lerp(color, 0.4); }
        if (c.cuerpo) { tW.negate(); c.cuerpo.uCompa.value.set(tW.x, tW.y, tW.z, brillo(tW.clone().negate(), 1, d)); c.cuerpo.uCompaCol.value.set(visual.colorMedio).lerp(color, 0.4); }
      });
    }
    if (cola) cola.quaternion.setFromUnitVectors(EJE_X, tV.copy(luz).negate().applyQuaternion(group.getWorldQuaternion(tQ).invert()).normalize());
  }
  update(0);

  /** Hornea los mapas. Con sincrono:false devuelve una promesa que se cumple cuando ya hay algo nítido que enseñar. */
  function preparar(renderer, o = {}) {
    const cara = o.cara ?? Math.min(q.tope, 512);
    const todo = cuerpos.map((b, i) => b.preparar(renderer, { sincrono: o.sincrono !== false, cara: i === 0 ? cara : Math.min(cara, 256) }));
    for (const c of companeros) if (c.ext?.preparar) todo.push(c.ext.preparar(renderer, o));
    return Promise.all(todo);
  }

  /**
   * Copia a la CPU el mapa de alturas (para poner cosas sobre el terreno). Devuelve { altura(dir), tierra(dir), nivelMar } o null si aún no está.
   * `dir` es una dirección en el espacio local de planet.mesh.
   */
  function leerAlturas(renderer) {
    const d = primario.mapas.actual;
    if (!d?.relieve) return null;
    const S = d.relieve.width, gl = renderer.getContext(), H = hornoDe(renderer), buf = new Float32Array(S * S * 4), caras = [];
    if (!H.flotante) return null;
    H.aparte(() => { for (let f = 0; f < 6; f++) { renderer.setRenderTarget(d.relieve, f); gl.readPixels(0, 0, S, S, gl.RGBA, gl.FLOAT, buf); const a = new Float32Array(S * S); for (let i = 0; i < S * S; i++) a[i] = buf[i * 4 + 3]; caras.push(a); } });
    const nivelMar = primario.mapas.niv?.w ?? -9;
    const altura = (n) => {
      const x = n.x, y = n.y, z = n.z, ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
      let f, sc, tc, m;
      if (ax >= ay && ax >= az) { m = ax; f = x > 0 ? 0 : 1; sc = x > 0 ? -z : z; tc = -y; } else if (ay >= az) { m = ay; f = y > 0 ? 2 : 3; sc = x; tc = y > 0 ? z : -z; } else { m = az; f = z > 0 ? 4 : 5; sc = z > 0 ? x : -x; tc = -y; }
      const i = Math.min(S - 1, Math.floor((sc / m * 0.5 + 0.5) * S)), j = Math.min(S - 1, Math.floor((tc / m * 0.5 + 0.5) * S));
      return caras[f][j * S + i];
    };
    return { altura, tierra: (n) => altura(n) > nivelMar, nivelMar, resolucion: S };
  }

  /** Esfera (en coordenadas de la escena) que abarca el planeta y sus compañeros: para encuadrar la cámara o no chocar. */
  function encuadre(o = { centro: new THREE.Vector3(), radio: 1 }) {
    group.updateWorldMatrix(true, true);
    const esc = group.getWorldScale(tS).x;
    primario.frame.getWorldPosition(o.centro); o.radio = esc;
    for (const c of companeros) {
      c.sitio.getWorldPosition(tV); const r = c.c.escala * esc, d = tV.distanceTo(o.centro);
      if (d + r <= o.radio) continue;
      if (d + o.radio <= r) { o.centro.copy(tV); o.radio = r; continue; }
      const R = (d + r + o.radio) / 2; o.centro.lerp(tV, (R - o.radio) / d); o.radio = R;
    }
    return o;
  }

  function dispose() {
    group.removeFromParent();
    for (const c of companeros) c.ext?.dispose?.();
    const H = primario.mapas.horno;
    for (const b of cuerpos) b.dispose();
    for (const d of sueltos) if (H && d.isMaterial) H.jubila(d); else d.dispose();
    sueltos.length = 0;
  }

  return {
    group, mesh: primario.mesh, meta, visual, uniforms: primario.mat.uniforms,
    companions: companeros.map((c) => ({ meta: c.meta, mesh: c.mesh, group: c.sitio })),
    moons: lunas.map((m, i) => ({ meta: meta.lunas[i], mesh: m.cuerpo.mesh, group: m.cuerpo.frame, radio: m.r })),
    get listo() { return cuerpos.every((b) => b.mapas.actual); },
    update, preparar, leerAlturas, encuadre,
    setLightDirection: (d) => { luz.copy(d).normalize(); }, setSunPosition: (p) => { sol = p ? p.clone() : null; }, setLightColor: (c) => { color.set(c); },
    lightDirection: luz, lightColor: color, dispose,
  };
}
