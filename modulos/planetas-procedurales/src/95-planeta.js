/* ================================================================== */
/*  Planeta completo                                                    */
/* ================================================================== */

function envuelveExterno(h) {
  if (!h.lightColor) h.lightColor = new THREE.Color(1, 1, 1);
  if (!h.setLightColor) h.setLightColor = (c) => h.lightColor.set(c);
  return h;
}

/**
 * Genera un planeta completo a partir de una semilla.
 * opts: { radius=1, detail='alta'|'media'|'baja', lightDirection, lightColor, moons=true, resolucion,
 *         tipo, variante, zona, temperatura, radioKm, lunas, acopladoMarea, contexto, civilizacion, multiple, anomalias=true }
 */
export function generatePlanet(seedIn, opts = {}) {
  const seed = normalizeSeed(seedIn);
  const tipo = resolveTipo(seed, opts);
  if (OWNER[tipo]) return envuelveExterno(OWNER[tipo].generatePlanet(seed, { ...opts, tipo }));
  return monta(planetSpec(seed, { ...opts, tipo }), opts);
}

function monta(spec, opts) {
  const { meta, visual } = spec;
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
      const sitio = new THREE.Group();
      sitio.name = 'companero';
      sitio.position.set(Math.cos(c.angulo) * c.distancia, 0, -Math.sin(c.angulo) * c.distancia);
      sitio.scale.setScalar(c.escala);
      (c.orbita === 'externa' ? pivoteExt : pivoteInt).add(sitio);
      if (c.registrado || !c.visual) {
        const h = envuelveExterno(generatePlanet(c.seed, { ...c.opts, detail: opts.detail, moons: false, multiple: false, anomalias: false }));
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
    // Cinturón de niebla donde se tocan
    if (mult.modo === 'contacto') {
      const d = c0.distancia, s = c0.escala, x0 = (d * d + 1 - s * s) / (2 * d), rc = Math.sqrt(Math.max(0.01, 1 - x0 * x0));
      const col1 = C3(visual.atmoStrength > 0.1 ? visual.atmoColor : visual.colorMedio), col2 = C3(c0.visual ? (c0.visual.atmoStrength > 0.1 ? c0.visual.atmoColor : c0.visual.colorMedio) : visual.atmoColor);
      const g = new THREE.Mesh(guarda(new THREE.TorusGeometry(rc * 1.0, 0.10 + 0.09 * s, 24, 128)), guarda(new THREE.ShaderMaterial({
        vertexShader: NIEBLA_VERT, fragmentShader: NIEBLA_FRAG, ...SUMA,
        uniforms: { uColor: U(col1.lerp(col2, 0.5)), uLightDir: com.uLightDir, uLightColor: com.uLightColor, uTime: com.uTime },
      })));
      g.name = 'niebla-compartida'; g.rotation.y = Math.PI / 2; g.position.x = x0; g.renderOrder = 5;
      pivoteInt.add(g);
    }
    // Puente de materia del compañero al primario
    if (mult.puente) {
      const c = mult.companeros[mult.puente.donante], N = Math.round(1500 * q.parti), prng = makeRng(meta.seed, 'puente');
      const geo = guarda(new THREE.BufferGeometry()), aP = new Float32Array(N * 4);
      for (let i = 0; i < N; i++) aP.set([prng(), mult.puente.velocidad * (0.7 + 0.6 * prng()), prng(), 0.035 + 0.11 * prng() ** 2], i * 4);
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      geo.setAttribute('aP', new THREE.BufferAttribute(aP, 4));
      const dx = Math.cos(c.angulo), dz = -Math.sin(c.angulo), phi = 0.5;
      const A = new THREE.Vector3(dx * (c.distancia - c.escala * 0.98), 0, dz * (c.distancia - c.escala * 0.98));
      const B = new THREE.Vector3(dx * Math.cos(phi) - dz * Math.sin(phi), 0, dz * Math.cos(phi) + dx * Math.sin(phi)).multiplyScalar(1.01);
      const M = new THREE.Vector3(dx * c.distancia * 0.5 - dz * c.distancia * 0.16, 0, dz * c.distancia * 0.5 + dx * c.distancia * 0.16);
      const mat = guarda(new THREE.ShaderMaterial({
        vertexShader: CHORRO_VERT, fragmentShader: CHORRO_FRAG, ...SUMA,
        uniforms: { uTime: com.uTime, uPx: U(500), uA: U(A), uB: U(B), uC: U(M), uLightDir: com.uLightDir, uLightColor: com.uLightColor, uColA: U(C3(mult.puente.color)), uColB: U(C3(mult.puente.color).lerp(C3(0xffffff), 0.45)) },
      }));
      const p = new THREE.Points(geo, mat);
      p.name = 'puente-de-materia'; p.renderOrder = 6; puntosPx(p, mat);
      pivoteInt.add(p);
    }
  }

  // Lunas
  const lunas = [];
  if (opts.moons !== false) {
    for (const m of visual.moons) {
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
    const N = Math.round(visual.cola.cantidad * (0.35 + 0.65 * q.parti)), geo = guarda(new THREE.BufferGeometry()), aP = new Float32Array(N * 4), aDir = new Float32Array(N * 3), t = makeRng(meta.seed, 'cola');
    for (let i = 0; i < N; i++) { aP.set([t(), t.range(0.03, 0.08), t(), t()], i * 4); aDir.set(randomDir(t), i * 3); }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute('aP', new THREE.BufferAttribute(aP, 4));
    geo.setAttribute('aDir', new THREE.BufferAttribute(aDir, 3));
    const mat = guarda(new THREE.ShaderMaterial({
      vertexShader: COLA_VERT, fragmentShader: COLA_FRAG, ...SUMA,
      uniforms: { uTime: com.uTime, uPx: U(500), uAway: U(new THREE.Vector3(-1, 0, 0)), uLen: U(visual.cola.longitud), uColor: U(C3(visual.cola.color)), uLightColor: com.uLightColor },
    }));
    cola = new THREE.Points(geo, mat);
    cola.name = 'cola'; cola.renderOrder = 6; puntosPx(cola, mat);
    group.add(cola);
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
    if (cola) cola.material.uniforms.uAway.value.copy(luz).negate().applyQuaternion(group.getWorldQuaternion(tQ).invert()).normalize();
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

  function dispose() {
    group.removeFromParent();
    for (const c of companeros) c.ext?.dispose?.();
    for (const b of cuerpos) b.dispose();
    for (const d of sueltos) d.dispose();
    sueltos.length = 0;
  }

  return {
    group, mesh: primario.mesh, meta, visual, uniforms: primario.mat.uniforms,
    companions: companeros.map((c) => ({ meta: c.meta, mesh: c.mesh, group: c.sitio })),
    get listo() { return cuerpos.every((b) => b.mapas.actual); },
    update, preparar, leerAlturas,
    setLightDirection: (d) => { luz.copy(d).normalize(); }, setSunPosition: (p) => { sol = p ? p.clone() : null; }, setLightColor: (c) => { color.set(c); },
    lightDirection: luz, lightColor: color, dispose,
  };
}
