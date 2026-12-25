/* ------------------------------------------------------------------------------------------------
   init(escena, sitio, opciones) → camarote
   ------------------------------------------------------------------------------------------------ */
const COLOR_LUZ = [[0.70, 0.40, 1.0], [1.0, 0.69, 0.4], [1.0, 0.82, 0.6], [0.55, 0.62, 1.0]];
// Tres ambientes de luz. `techo` es el factor de la luz de techo de la sala (la pone la nave).
export const LUCES = [
  { id: 'penumbra', nombre: 'Penumbra', niveles: [1.45, 2.45, 1.3, 1.9], techo: 0.12 },
  { id: 'lectura', nombre: 'Luz de lectura', niveles: [0.9, 3.9, 1.6, 1.7], techo: 0.75 },
  { id: 'estrellas', nombre: 'Solo las estrellas', niveles: [0.16, 0.05, 0, 2.6], techo: 0 },
];
const PLANETAS = [[[0.35, 0.62, 1.0], 0.2, 0], [[1.0, 0.55, 0.34], 0.13, 0], [[0.78, 0.56, 1.0], 0.26, 1], [[0.62, 0.9, 1.0], 0.16, 0], [[1.0, 0.78, 0.46], 0.22, 1], [[0.5, 0.95, 0.68], 0.12, 0]];

function normalizarSitio(s, o) {
  if (s && s.x0 !== undefined && s.x1 !== undefined) return { x: (s.x0 + s.x1) / 2, y: s.y ?? 0, z: (s.z0 + s.z1) / 2, W: s.x1 - s.x0, D: s.z1 - s.z0, H: s.height ?? 3, ry: s.rotationY ?? 0 };
  const p = s?.origin || s?.position || s || {};
  return { x: p.x ?? 0, y: p.y ?? 0, z: p.z ?? 0, W: s?.width ?? 9, D: s?.depth ?? 7.5, H: s?.height ?? 3, ry: s?.rotationY ?? 0 };
}

export function init(escena, sitio = {}, opciones = {}) {
  const o = {
    calidad: 'alta', shell: true, camera: null, renderer: null, layout: null, ordenador: null, audio: null, raiz: document.body,
    ojos: 1.65, radio: 12, alcance: 2.5, tactil: matchMedia?.('(pointer: coarse)').matches ?? false, quieto: matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    fuentes: true, sincrono: false, semilla: 7,
    suspender: null, reanudar: null, alTecho: null, irASala: null, aviso: null, pildora: null, emitir: null, progreso: null, sentado: null, ...opciones,
  };
  const s = normalizarSitio(sitio, o), W = Math.max(5.4, s.W), D = Math.max(4.4, s.D), H = s.H;
  const grupo = new THREE.Group(); grupo.name = 'camarote'; grupo.position.set(s.x, s.y, s.z); grupo.rotation.y = s.ry; grupo.visible = false; grupo.userData.sala = 'camarote'; escena.add(grupo); grupo.updateMatrixWorld(true);
  const aMundo = grupo.matrixWorld.clone(), aLocal = aMundo.clone().invert(), giroQ = new THREE.Quaternion().setFromAxisAngle(UP, s.ry);
  const oyentes = new Map(), emitir = (ev, d) => { oyentes.get(ev)?.forEach((f) => { try { f(d); } catch (e) { console.error(e); } }); try { o.emitir?.(ev, d); } catch (e) { console.error(e); } };
  const ui = new Interfaz({ raiz: o.raiz, aviso: o.aviso, pildora: o.pildora });
  const U = crearUniformes(), objetivos = [], tirar = [];
  let mat, M, T, S, papel, atlasFav, favs = [], manta, ojos = [], taza, dado, vapor, polvo, pantalla, term = null, texTerm = null, mano = null, mallas = [], geoFav = null, posFav = null;
  let vivo = true, montado = false, t = 0, jugador = null, modo = 'libre', guion = null, saltar = false, actual = null, sonidos = null, ambiente = 0, amortigua = 1, amortiguaObj = 1, flexoOn = true, techoUlt = -1, calidad = o.calidad, cerca = false, tapado = false, ultimoSueno = null, descansos = 0;
  const nivel = [0, 0, 0, 0], colores = COLOR_LUZ.map((c) => new THREE.Vector3(...c)), planeta = { t: -9, dur: 0, sig: 5, cfg: null, vis: 0, col: new THREE.Vector3() }, aire = { v: 1 }, opalia = { v: 0.012 }, reflejo = { value: 1 };
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), m1 = new THREE.Matrix4();
  const colliders = [];

  /* ================================================================ montaje (por tandas) */
  function* montar() {
    mat = crearMateriales(U, { calidad }); M = mat.M; yield 0.12;
    const R = rng(o.semilla), esc = calidad === 'baja' ? 0.5 : 1; T = new Taller(R);
    papel = new Atlas(2048, 2176, esc); atlasFav = new Atlas(4096, 1288, calidad === 'alta' ? 0.625 : 0.4); atlasFav.t = mat.T(atlasFav.c, { aniso: 8 }); papel.t = mat.T(papel.c, { aniso: 8 }); yield;
    mat.std('papel', { map: papel.t, roughness: 0.82 }); mat.std('ceramica', { map: papel.t, roughness: 0.3 }, { brillos: true, refl: 0.5 }); mat.std('favoritos', { map: atlasFav.t, roughness: 0.55 }, { brillos: true, refl: 0.12 }); mat.std('enMano', { map: atlasFav.t, roughness: 0.52 }, { brillos: true, refl: 0.15 }); mat.std('cafe', { roughness: 0.07 }, { brillos: true, refl: 1.1 });
    S = yield* construirSala({ T, M, R, W, D, H, calidad, medio: calidad !== 'alta' }); yield 0.2;
    S.refleja.forEach(([a, b, r], i) => { v1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); U.uRefA.value[i].set(...a, r); U.uRefB.value[i].set(v1.x, v1.y, v1.z, v1.lengthSq()); });
    if (o.shell) construirConcha({ T, M, S });
    colocarPapeles({ T, M, S, atlas: papel, layout: o.layout, concha: o.shell }); yield;
    // favoritos en la balda: van fundidos en una malla y se «sacan» al cogerlos
    const col = colocarFavoritos(S); let vert = 0;
    for (const f of col.lista) {
      const w = esTomo(f.it) ? 256 : 512, r = atlasFav.pon(w, 640, (c) => { const g = c.getContext('2d'); g.drawImage(lienzoFavorito(f.it, f.n, c.width / w), 0, 0, c.width, c.height); }), geo = geoFavorito(f.it, f.f), R4 = atlasFav.uv(r);
      f.ini = vert; for (const g of geo) { T.pon(M.favoritos, g, f.m, { uv: (u, v) => [lerp(R4[0], R4[2], u), lerp(R4[1], R4[3], v)] }); vert += g.attributes.position.count; } f.fin = vert;
      const c = v1.setFromMatrixPosition(f.m); T.ocluye(c.x, c.y, c.z, f.f.w / 2, f.f.h / 2 - 0.004, f.f.d / 2); favs.push(f);
    }
    { const y = S.b1, z = S.zB + 0.17, xi = S.ax0 + 0.024 + 0.05, xd = col.finLibros + 0.006, xb = col.finBlu + 0.03; for (const [x, k] of [[xi, 1], [xd, -1], [xb, -1]]) { T.caja(M.metal, k > 0 ? [x - 0.003, x] : [x, x + 0.003], [y, y + 0.14], [z - 0.055, z + 0.055], { color: LATON, r: 0.001, paso: 1, ocl: false }); T.pon(M.metal, new THREE.TorusGeometry(0.036, 0.0045, 8, 26, Math.PI), { x: x - k * 0.002, y: y + 0.002, z, ry: Math.PI / 2 }, { color: LATON }); } }
    T.mancha(S.ax0 + 0.21, S.b2 + 0.0008, S.zB + 0.155, 0.2, 0.17, 0.6);
    // taza, dado
    const etq = papel.pon(480, 128, pintarEtiquetaTaza), dd = crearD20(0.024, papel); yield 0.24;
    // luz de techo de la sala: muestras del panel para la sombra
    T.techo = { M: [], ocl: T.ocl }; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) T.techo.M.push([i * 0.4, H - 0.1, j * 0.4]);
    T.preparar(); yield 0.36;
    const geos = [], lotes = [...T.lotes]; let tot = 0, hecho = 0; for (const [, p] of lotes) for (const q of p) tot += q.geo.attributes.position.count;
    for (const [m, piezas] of lotes) {
      const g = yield* T.unirPorPartes(piezas), n = g.attributes.position.count; if (!m.isMeshBasicMaterial) { const h = T.hornear(g); let i = 0; while (!h.next().done) yield 0.36 + 0.5 * (hecho + Math.min(n, ++i * 500)) / tot; geos.push(g); } hecho += n;
      const malla = new THREE.Mesh(g, m); malla.name = m.name; malla.matrixAutoUpdate = false; malla.onBeforeRender = alPintar; grupo.add(malla); mallas.push(malla); if (m === M.favoritos) { geoFav = g; posFav = g.attributes.position.array.slice(); }
      yield 0.36 + 0.5 * hecho / tot;
    }
    // el rebote tarda, y en calidad baja no se calcula al cargar. Al guardar la luz para la nave sí (humo/hornear.cjs): leerla cuesta lo mismo con él que sin él
    if (calidad !== 'baja' || globalThis.MALKEVNIA_HORNO_NOTA) { const r = T.rebote(geos); while (!r.next().done) yield 0.88; }
    // sombras de contacto
    { const c = lienzo(64, 64); pintarSombra(c); const m = new THREE.MeshBasicMaterial({ map: mat.T(c), transparent: true, depthWrite: false, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.name = 'camarote:sombras'; M.sombras = m; const malla = new THREE.Mesh(geoSombras(T.sombras), m); malla.renderOrder = 1; malla.matrixAutoUpdate = false; grupo.add(malla); }
    yield 0.9;
    /* ---- manta: se pone como quedó al dejarla caer; si la sala no mide lo de siempre, se deja caer ahora ---- */
    { const c = S.cama, frente = S.zA + 0.034, nx = calidad === 'baja' ? 24 : 34, nz = calidad === 'baja' ? 24 : 36;
      manta = new Manta({ nx, nz, x0: -0.3, x1: 1.185, z0: S.zP + 0.03, z1: S.zA + 0.36, y: c.y1 + 0.06, iter: calidad === 'alta' ? 7 : 5, colchon: { x0: c.x0, x1: c.x1 + 0.03, z0: c.z0 - 0.1, z1: frente, y1: c.y1 }, almohada: S.almo, paredZ: S.zP, paredX: c.x0, paredX1: 1.212, holgura: 1.07, material: M.manta, R }); yield;
      const uv = manta.geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.485 / 0.46, uv.getY(i) * 1.75 / 0.46);
      vestir(manta.geo); manta.mesh.onBeforeRender = alPintar; manta.mesh.name = 'camarote:manta';
      if (!manta.posar(POSO[`${W}x${D}x${H}:${nx}x${nz}`])) { for (let i = 0; i < 150; i++) { manta.paso(1 / 60); if (i % 6 === 5) yield 0.9 + 0.05 * i / 150; } manta.pinta(); } manta.fijarReposo(); yield;
      const h = T.hornear(manta.geo, { sesgo: 0.02 }); while (!h.next().done) yield 0.955; geos.push(manta.geo); grupo.add(manta.mesh); }
    /* ---- ojos de buey ---- */
    const N = v1.set(0, 0, 1).applyQuaternion(giroQ).clone(), D1 = new THREE.Vector3(1, 0, 0).applyQuaternion(giroQ), flujo = D1.clone().negate();
    const ojo = (q, capas, vel) => {
      const m = new THREE.ShaderMaterial({ vertexShader: OJO_VERT, fragmentShader: OJO_FRAG, defines: calidad === 'baja' ? { CAPAS: 2 } : { CAPAS: capas, NEBULOSA: 1 }, uniforms: { uCero: { value: 0 }, uTime: { value: 0 }, uRadius: { value: q.r }, uBright: { value: 1.25 }, uSpeed: { value: vel }, uCenter: { value: new THREE.Vector3(q.x, q.y, q.z).applyMatrix4(aMundo) }, uRight: { value: D1.clone() }, uUp: { value: UP.clone() }, uNormal: { value: N.clone() }, uFlow: { value: flujo }, uTint: { value: new THREE.Vector3(0.5, 0.36, 0.9) }, uPlanetDir: { value: N.clone().negate() }, uPlanetCol: { value: new THREE.Vector3(1, 1, 1) }, uSun: { value: N.clone() }, uPlanetR: { value: 0.2 }, uPlanetVis: { value: 0 }, uRing: { value: 0 } } });
      m.name = 'camarote:ojo'; const malla = new THREE.Mesh(new THREE.CircleGeometry(q.r, 64), m); malla.position.set(q.x, q.y, q.z); malla.name = 'camarote:ojo-de-buey'; grupo.add(malla); ojos.push(m); return m;
    };
    ojo(S.ojo, 4, 0.9); if (S.ojo2) { if (ojos.length) ojo(S.ojo2, 3, 0.9); } yield;
    /* ---- pantalla de la terminal ---- */
    { const p = S.pant, g = geoParam(16, 10, (u, v) => { const x = u * 2 - 1, y = v * 2 - 1; return [x * p.w / 2, y * p.h / 2, 0.012 * (1 - x * x) * (1 - y * y)]; }), reposo = lienzo(512, 320);
      const pintaReposo = () => { const c = reposo.getContext('2d'); c.fillStyle = '#0a0614'; c.fillRect(0, 0, 512, 320); c.fillStyle = '#d2c0ff'; c.font = `700 30px ${FONT_D}`; c.textAlign = 'center'; c.fillText('LA MALKEVNIA', 256, 140); c.fillStyle = '#ff9be6'; c.font = `500 17px ${FONT_M}`; c.fillText('camarote · todo en calma', 256, 180); };
      pintaReposo(); tirar.push(pintaReposo); texTerm = mat.T(reposo, { aniso: 4 });
      const m = new THREE.MeshBasicMaterial({ map: texTerm, toneMapped: false }); m.color.setScalar(0.92); m.name = 'camarote:pantalla'; M.pantalla = m;
      m.onBeforeCompile = (sh) => { sh.uniforms.uReflejo = reflejo; sh.fragmentShader = 'uniform float uReflejo;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 q = vMapUv * 2.0 - 1.0; diffuseColor.rgb *= 1.0 - 0.42 * pow(max(abs(q.x), abs(q.y)), 6.0); diffuseColor.rgb += vec3(0.034, 0.026, 0.066) * uReflejo * (1.0 - smoothstep(0.0, 0.55, abs(q.x * 0.55 + q.y - 0.62))); }'); };
      pantalla = new THREE.Mesh(g, m); pantalla.position.set(p.x, p.y, p.z - 0.012); pantalla.name = 'camarote:pantalla'; grupo.add(pantalla); }
    yield 0.965;
    /* ---- taza, vapor, dado, polvo ---- */
    { const [u0, v0, u1, v1u] = papel.uv(etq), liso = [lerp(u0, u1, 0.47), lerp(v0, v1u, 0.6)], ext = geoParam(40, 5, (u, v) => { const a = -u * TAU, r = lerp(0.0385, 0.0415, smooth(v * 3)); return [Math.cos(a) * r, 0.006 + v * 0.088, Math.sin(a) * r]; }, { uv: (u, v) => [lerp(u0, u1, u), lerp(v0, v1u, v)] });
      const uvLiso = (g) => { const q = g.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, ...liso); return g; }, asa = new THREE.TorusGeometry(0.026, 0.0052, 9, 22, Math.PI * 1.06); asa.scale(0.92, 1.12, 1); asa.rotateZ(-Math.PI * 0.53); asa.translate(0.039, 0.05, 0);
      const cuerpo = T.unir([ext, uvLiso(geoTorno([[0.001, 0.0], [0.034, 0.0], [0.0385, 0.006]], 40)), uvLiso(geoTorno([[0.0415, 0.094], [0.0408, 0.0965], [0.039, 0.0965], [0.0382, 0.094], [0.0365, 0.02], [0.03, 0.008], [0.001, 0.007]], 40)), uvLiso(asa)].map((geo) => ({ geo, col: [1, 1, 1] })));
      const [px, py, pz] = S.P.taza; cuerpo.rotateY(-0.5); const enSala = cuerpo.clone().translate(px, py + 0.004, pz); agotar(T.hornear(enSala)); for (const k of ['aLuz', 'aSomb']) cuerpo.setAttribute(k, enSala.attributes[k]); geos.push(enSala);
      globalThis.MALKEVNIA_HORNO?.guardar?.('camarote', geos);
      const g = new THREE.Group(); g.position.set(px, py + 0.004, pz); const malla = new THREE.Mesh(cuerpo, M.ceramica); malla.onBeforeRender = alPintar; g.add(malla);
      const cafeG = vestir(new THREE.CircleGeometry(0.0378, 30).rotateX(-Math.PI / 2), [0.35, 0.6, 0.25, 0.2], [0.8, 0.5], 0x2a130a), cafe = new THREE.Mesh(cafeG, M.cafe); cafe.onBeforeRender = alPintar; g.add(cafe); grupo.add(g);
      vapor = crearVapor(0.085, 0.2, 0.34); vapor.position.y = 0.09; g.add(vapor); const vapor2 = crearVapor(0.09, 0.2, 0.0); vapor2.position.set(...S.P.hervidor); vapor2.position.x += 0.01; grupo.add(vapor2);
      taza = { g, malla, cafe, nivel: 0.9, calor: 1, base: g.position.clone(), vapor, vapor2, hervor: 0 }; }
    yield;
    { const g = vestir(dd.geo, [0.4, 0.4, 0.6, 0.2], [0.9, 0.5]), malla = new THREE.Mesh(g, M.ceramica); malla.onBeforeRender = alPintar; const y = S.P.dado[1] + 0.0191 + 0.001; malla.position.set(S.P.dado[0], y, S.P.dado[2]); malla.quaternion.copy(dd.giro(20)).premultiply(q1.setFromAxisAngle(UP, 0.7)); grupo.add(malla); dado = { malla, giro: dd.giro, y, t: -1, valor: 20 }; bañarDado(); }
    if (calidad !== 'baja') { polvo = crearPolvo(calidad === 'alta' ? 150 : 70, [S.xL + 0.3, S.xR - 0.3, 0.2, 2.6, S.zB + 0.4, S.zF - 0.3], new THREE.Vector3(0, 1.3, S.zB + 0.9)); grupo.add(polvo); }
    if (o.shell) {      // panel de techo propio, con la misma rejilla que los de la nave
      const c = lienzo(256, 128), g = c.getContext('2d'); g.fillStyle = '#0c0818'; g.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 8; i++) { const x = (i % 4) * 64 + 5, y = (i >> 2) * 64 + 5, d = g.createRadialGradient(x + 27, y + 27, 6, x + 27, y + 27, 44); d.addColorStop(0, '#ffffff'); d.addColorStop(1, '#a99bd0'); g.fillStyle = d; g.fillRect(x, y, 54, 54); }
      M.panel = new THREE.MeshBasicMaterial({ map: textura(c), color: 0xcbb2ff, toneMapped: false }); const p = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.05).rotateX(Math.PI / 2), M.panel); p.position.y = H - 0.035; grupo.add(p);
      M.panelMarco = new THREE.MeshBasicMaterial({ color: 0x120c22 }); const marco = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.03, 1.15), M.panelMarco); marco.position.y = H - 0.017; grupo.add(marco);
    }
    for (const [x0, z0, x1, z1] of S.col) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { v1.set(x, 0, z).applyMatrix4(aMundo); a = Math.min(a, v1.x); b = Math.min(b, v1.z); c = Math.max(c, v1.x); d = Math.max(d, v1.z); } colliders.push([a, b, c, d]); }
    U.uSalaC.value.set(0, H / 2, 0); U.uSalaH.value.set(W / 2 + 0.1, H / 2 + 0.2, D / 2 + 0.02);
    definirObjetivos(); iluminar(0, true); grupo.traverse((n) => { n.userData.sala = 'camarote'; }); T = Object.assign(T, { lotes: null });
    montado = true; yield 1;
  }

  /* ================================================================ luz */
  let camUlt = null, cuadroUlt = -1;
  // Uniformes que dependen de la cámara: se calculan una vez por cámara y fotograma (vale para WebXR y espejos)
  function alPintar(renderer, _e, camara) {
    const f = renderer.info.render.frame; if (camUlt === camara && cuadroUlt === f) return; camUlt = camara; cuadroUlt = f;
    U.uVistaSala.value.multiplyMatrices(aLocal, camara.matrixWorld);
    const P = S.P, ps = [P.aplique, P.pie || P.aplique, P.flexo, [0, 1.37, S.zP - 0.3]], I = [0.32, 0.75, 0.5, 0.34];
    for (let i = 0; i < 4; i++) { const g = i < 2 ? 1 : i; U.uEspPos.value[i].set(...ps[i]).applyMatrix4(aMundo).applyMatrix4(camara.matrixWorldInverse); U.uEspCol.value[i].copy(U.uLuzCol.value[g]).multiplyScalar(I[i]); }
  }
  function iluminar(cual, ya = false) {
    const i = typeof cual === 'number' ? cual : LUCES.findIndex((l) => l.id === cual); if (i < 0) return; ambiente = i % LUCES.length;
    if (ya) { LUCES[ambiente].niveles.forEach((n, k) => { nivel[k] = n; }); pasoLuz(0, true); }
    return LUCES[ambiente];
  }
  function pasoLuz(dt, ya = false) {
    const L = LUCES[ambiente], k = ya ? 1 : 1 - Math.exp(-dt * 2.6); amortigua += (amortiguaObj - amortigua) * (1 - Math.exp(-dt * 1.5));
    for (let g = 0; g < 4; g++) {
      const am = g === 3 ? lerp(1, amortigua, 0.25) : amortigua, meta = L.niveles[g] * am * (g === 2 && !flexoOn ? 0 : 1); nivel[g] += (meta - nivel[g]) * k;
      const c = U.uLuzCol.value[g].copy(colores[g]); if (g === 3 && planeta.vis > 0) c.lerp(planeta.col, 0.62 * planeta.vis).multiplyScalar(1 + 1.5 * planeta.vis); c.multiplyScalar(nivel[g]);
    }
    const a = nivel[0] / 1.45; M.neonTiras.color.setRGB(0.46, 0.13, 1).multiplyScalar(1.7 * a); M.neonCalida.color.setScalar(Math.min(1.35, nivel[1] / 2.45)); M.neonFlexo.color.setScalar(Math.min(1.2, nivel[2] / 1.3) + 0.02);
    U.uAmb.value = 0.95 * lerp(0.45, 1, amortigua) * (ambiente === 2 ? 0.55 : 1);
    const techo = L.techo * lerp(0.1, 1, amortigua), fin = L.techo * lerp(0.1, 1, amortiguaObj); if (Math.abs(techo - techoUlt) > 0.03 || (Math.abs(techo - fin) < 0.004 && Math.abs(techoUlt - fin) > 0.0041)) { techoUlt = techo; if (M.panel) M.panel.color.setRGB(0.6, 0.45, 1).multiplyScalar(techo * 1.4 + 0.01); o.alTecho?.(techo); }
    // los reflejos siguen a las luces: con todo apagado, el barniz solo devuelve el ojo de buey
    const am = lerp(0.25, 1, amortigua), pesos = [a, nivel[1] / 2.45, 0, 0, lerp(0.3, 1, techo) * am];
    S.refleja.forEach(([, , , g, c], i) => { if (g === G_OJO) U.uRefCol.value[i].copy(U.uLuzCol.value[g]).multiplyScalar(0.42); else U.uRefCol.value[i].set(...c).multiplyScalar(pesos[g]); });
    U.uRefAmb.value.set(1.5, 1.25, 1.8).multiplyScalar(lerp(0.85, 1, techo) * am).add(v3.set(0.09, 0.04, 0.25).multiplyScalar(a));
  }

  /* ================================================================ ojo de buey: planetas que pasan */
  function pasoCielo(dt) {
    for (const m of ojos) m.uniforms.uTime.value = t; opalia.v += (0.012 - opalia.v) * (1 - Math.exp(-dt * 0.55)); if (M.opalia.map) M.opalia.map.offset.x = (M.opalia.map.offset.x - opalia.v * dt + 1) % 1;
    if (planeta.t < 0) { planeta.sig -= dt; if (planeta.sig <= 0) { planeta.cfg = PLANETAS[Math.floor(Math.random() * PLANETAS.length)]; planeta.t = 0; planeta.dur = o.quieto ? 90 : 46; planeta.alto = -0.02 + Math.random() * 0.26; planeta.col.set(...planeta.cfg[0]); for (const m of ojos) { m.uniforms.uPlanetCol.value.copy(planeta.col); m.uniforms.uPlanetR.value = planeta.cfg[1]; m.uniforms.uRing.value = planeta.cfg[2]; } } return; }
    planeta.t += dt; const u = planeta.t / planeta.dur; if (u >= 1) { planeta.t = -1; planeta.sig = 50 + Math.random() * 60; planeta.vis = 0; for (const m of ojos) m.uniforms.uPlanetVis.value = 0; return; }
    const az = lerp(1.25, -1.25, u); planeta.vis = smooth(u / 0.16) * smooth((1 - u) / 0.16);
    v1.set(Math.sin(az) * Math.cos(planeta.alto), Math.sin(planeta.alto), -Math.cos(az) * Math.cos(planeta.alto)).applyQuaternion(giroQ); v2.copy(v1).multiplyScalar(-0.55).add(v3.set(0.62, 0.42, 0.1).applyQuaternion(giroQ)).normalize();
    for (const m of ojos) { m.uniforms.uPlanetDir.value.copy(v1); m.uniforms.uSun.value.copy(v2); m.uniforms.uPlanetVis.value = planeta.vis; }
  }

  /* ================================================================ cámara */
  // Postura en coordenadas de la sala mirando a un punto → { p (mundo), yaw, pitch }
  function postura(px, py, pz, tx, ty, tz) {
    const p = new THREE.Vector3(px, py, pz).applyMatrix4(aMundo), d = new THREE.Vector3(tx, ty, tz).applyMatrix4(aMundo).sub(p).normalize();
    return { p, yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(clamp(d.y, -1, 1)), roll: 0 };
  }
  const quat = (yaw, pitch, roll = 0, q = new THREE.Quaternion()) => q.setFromEuler(e1.set(pitch, yaw, roll));
  const mandoCamara = { p: new THREE.Vector3(), yaw: 0, pitch: 0, roll: 0, libre: null };
  function sentar(si) { if (jugador) jugador.seated = si; o.sentado?.(si); }
  let suspendido = false; const parar = () => { if (!suspendido) { suspendido = true; o.suspender?.(); } }, seguir = () => { if (suspendido) { suspendido = false; o.reanudar?.(); } };
  // El jugador acompaña a la cámara: así el anfitrión sabe siempre dónde está el capitán (plano, visibilidad por salas…)
  const puesto = { x: 0, z: 0, ok: false };
  function ponerCamara(p, q) { const c = o.camera; if (!c || o.renderer?.xr?.isPresenting) return; c.position.copy(p); c.quaternion.copy(q); c.updateMatrixWorld(); if (jugador && modo !== 'libre') { jugador.x = puesto.x = p.x; jugador.z = puesto.z = p.z; jugador.eye = p.y; puesto.ok = true; } }
  function* viaje(a, dur, { arco = 0, desde = null } = {}) {
    // se interpolan giro, cabeceo y ladeo por separado: así el horizonte no se tuerce a mitad de camino
    const c = o.camera, p0 = desde?.p.clone() ?? c?.position.clone() ?? a.p.clone(), p = new THREE.Vector3(), q = new THREE.Quaternion(); let u = 0;
    if (!desde && c) e1.setFromQuaternion(c.quaternion); const g0 = desde ? [desde.yaw, desde.pitch, desde.roll || 0] : c ? [e1.y, e1.x, e1.z] : [a.yaw, a.pitch, 0], dy = angDiff(g0[0], a.yaw); if (o.quieto) dur = Math.min(dur, 0.35);
    while (u < 1) { u = Math.min(1, u + (yield) / dur); const k = easeIO(u), y = g0[0] + dy * k, x = lerp(g0[1], a.pitch, k); p.lerpVectors(p0, a.p, k); p.y += Math.sin(k * Math.PI) * arco; ponerCamara(p, quat(y, x, lerp(g0[2], a.roll || 0, k), q)); if (jugador) { jugador.yaw = y; jugador.pitch = x; } }
    Object.assign(mandoCamara, { p: a.p, yaw: a.yaw, pitch: a.pitch, roll: a.roll || 0 });
  }
  function* esperar(seg) { let u = 0; while (u < seg && !saltar) { u += yield; sujetarCamara(); } }
  // Mantiene la cámara en su sitio dejando mirar alrededor (con tope) usando el yaw/pitch del jugador
  function sujetarCamara(vaiven = 0) {
    const m = mandoCamara; if (!m.p) return; let y = m.yaw, p = m.pitch;
    if (jugador && m.libre) { const dy = clamp(angDiff(m.yaw, jugador.yaw), -m.libre[0], m.libre[1]), dp = clamp(jugador.pitch - m.pitch, -m.libre[2], m.libre[3]); jugador.yaw = y = m.yaw + dy; jugador.pitch = p = m.pitch + dp; }
    v1.copy(m.p); if (vaiven && !o.quieto) { v1.y += Math.sin(t * 1.25) * 0.005 * vaiven; p += Math.sin(t * 1.25 + 0.6) * 0.004 * vaiven; } ponerCamara(v1, quat(y, p, m.roll, q1));
  }
  // Vuelta a la vista normal de pie
  function* volver(dur = 0.9, sitioLocal = null) {
    if (sitioLocal) v1.set(sitioLocal[0], 0, sitioLocal[1]).applyMatrix4(aMundo); else v1.set(antes?.x ?? o.camera?.position.x ?? 0, 0, antes?.z ?? o.camera?.position.z ?? 0);
    const x = v1.x, z = v1.z, yaw = sitioLocal ? s.ry + (sitioLocal[2] ?? 0) : antes?.yaw ?? mandoCamara.yaw, pitch = sitioLocal ? 0 : antes?.pitch ?? 0;
    yield* viaje({ p: new THREE.Vector3(x, s.y + (antes?.eye ?? o.ojos), z), yaw, pitch, roll: 0 }, dur, { arco: 0 }); if (jugador) { jugador.x = x; jugador.z = z; } soltarJugador();
  }
  function soltarJugador() { if (jugador) jugador.eye = antes?.eye; modo = 'libre'; mandoCamara.libre = null; antes = null; puesto.ok = false; sentar(false); }
  // Algo de fuera se ha llevado al capitán (el plano, un enlace, otro módulo): se suelta todo donde esté, sin mover la cámara
  function liberar() {
    if (modo === 'libre' && !guion) return; const era = modo, sueno = era === 'durmiendo'; try { guion?.return?.(); } catch {} guion = null; saltar = false; destino = null; conViaje = false;
    ui.despejar(); tapado = false; if (sueno) son()?.sueno(false); if (era === 'durmiendo' || era === 'tumbado' || era === 'levantandose') { arropar(false); amortiguaObj = 1; } if (era === 'terminal') { term?.blur?.(); entrada?.blur(); }
    if (mano) { rangoFav(mano.f, true); grupo.remove(mano.malla); mano.malla.geometry.dispose(); mano = null; }
    soltarJugador(); seguir(); if (sueno) emitir('sleep', { phase: 'wake', dream: ultimoSueno });
  }
  let antes = null;
  function ocupar(m) { modo = m; actual = null; antes = { x: jugador?.x, z: jugador?.z, eye: jugador?.eye, yaw: jugador?.yaw ?? 0, pitch: jugador?.pitch ?? 0 }; puesto.ok = false; sentar(true); }
  function correr(g) { saltar = false; guion = g; guion.next(0); }
  const campo = () => { const c = o.camera, f = Math.tan(((c?.fov ?? 72) * Math.PI) / 360); return { v: f, h: f * (c?.aspect ?? innerWidth / innerHeight) }; };
  const estrecho = () => innerWidth <= 640 || innerWidth / innerHeight < 0.9;

  /* ================================================================ sonido (perezoso: tras un gesto) */
  const son = () => { if (sonidos || !o.audio) return sonidos; try { const a = typeof o.audio === 'function' ? o.audio() : o.audio; sonidos = a ? crearSonidos(a) : null; } catch { sonidos = null; } return sonidos; };

  /* ================================================================ dormir */
  const POSE = {
    borde: () => postura(0.12, 1.12, S.zA + 0.12, 0.35, 1.05, S.zA + 3), tumbado: () => postura(S.almo.cx + 0.045, S.almo.cy + 0.17, S.almo.cz - 0.02, S.ojo.x + 0.1, S.ojo.y - 0.05, S.ojo.z), ojo: () => postura(0.02, 1.36, S.zP + 0.44, 0.02, 1.37, S.zB - 3),
  };
  function dormir(cual = null) {
    if (!montado || modo !== 'libre' || guion) return false;
    const lista = SUENOS.filter((x) => x.id !== ultimoSueno), sueno = SUENOS.find((x) => x.id === cual) || lista[Math.floor(Math.random() * lista.length)]; ultimoSueno = sueno.id;
    ocupar('durmiendo'); correr(guionDormir(sueno)); return true;
  }
  function* guionDormir(sueno) {
    emitir('sleep', { phase: 'start', dream: null }); son()?.roce(); ui.pista(null); const P = ui.parpados;
    yield* viaje(POSE.borde(), 1.25); son()?.roce(); arropar(true); amortiguaObj = 0.3;
    yield* viaje(POSE.tumbado(), 1.9, { arco: 0.05 }); mandoCamara.libre = [0.5, 0.7, 0.4, 0.4];
    yield* esperar(o.quieto ? 0.4 : 1.7);
    // pesan los párpados: medio cierre, se abren, y a dormir
    P.classList.toggle('cmr-ligera', calidad === 'baja'); P.classList.add('cmr-on'); if (!o.quieto) { P.classList.add('cmr-medio'); yield* esperar(1.05); P.classList.remove('cmr-medio'); yield* esperar(1.15); }
    P.classList.add('cmr-cerrando'); yield* esperar(o.quieto ? 0.4 : 2.3); P.classList.add('cmr-cerrado');
    // el sueño
    const s2 = ui.sueno, c = ui.lienzo, g = c.getContext('2d'), R = rng(hashStr(sueno.id)); ui.frases.innerHTML = ''; const ps = sueno.lineas.map((l) => { const p = document.createElement('p'); p.textContent = l; ui.frases.append(p); return p; });
    ui.saltarN.textContent = o.tactil ? 'Toca para despertar' : 'E o clic para despertar'; s2.classList.add('cmr-on'); emitir('sleep', { phase: 'dream', dream: sueno.id }); son()?.sueno(true); saltar = false;
    const pinta = (u) => { const e = Math.min(1, 1280 / Math.max(innerWidth, innerHeight)) * (calidad === 'baja' ? 0.6 : 1), w = Math.round(innerWidth * e), h = Math.round(innerHeight * e); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } dibujarSueno(g, w, h, sueno.tema, u, R); };
    let u = 0, hecho = false; const saltarSueno = (e) => { e?.preventDefault?.(); saltar = true; }; addEventListener('pointerdown', saltarSueno, true); pinta(2);
    try { while (u < 14.6 && !saltar) { u += yield; if (!hecho && u > 0.7) { s2.classList.add('cmr-viendo'); hecho = true; } if (u > 1.5 && !tapado) { tapado = true; P.classList.add('cmr-tapado'); } if (!o.quieto || u < 0.1) pinta(u + 2); ps.forEach((p, i) => { if (u > 1.5 + i * 3.6) p.classList.add('cmr-on'); }); } }
    finally { removeEventListener('pointerdown', saltarSueno, true); }
    // despertar: el sueño se apaga, café recién hecho y los ojos se abren despacio
    saltar = false; son()?.sueno(false); s2.classList.remove('cmr-viendo'); ps.forEach((p) => p.classList.remove('cmr-on')); taza.nivel = 0.95; taza.calor = 1; descansos++;
    let w = 0; while (w < (o.quieto ? 0.2 : 1.25)) { w += yield; sujetarCamara(); }
    tapado = false; P.classList.remove('cmr-tapado'); s2.classList.remove('cmr-on'); amortiguaObj = 0.85; emitir('sleep', { phase: 'wake', dream: sueno.id }); son()?.campana();
    P.classList.remove('cmr-cerrado'); void P.offsetWidth; P.classList.remove('cmr-cerrando'); w = 0; while (w < (o.quieto ? 0.2 : 2.2)) { w += yield; sujetarCamara(1); }
    P.classList.remove('cmr-on'); modo = 'tumbado'; mandoCamara.libre = [0.9, 1.9, 0.75, 0.8]; ui.pista(o.tactil ? 'Unas horas después, todo sigue en calma.' : 'Unas horas después, todo sigue en calma. E para levantarte', levantarse, 'Levantarse');
  }
  function arropar(si) { const c = S.cama, z = S.almo.cz - 0.03; manta.cuerpo = si ? { ax: -0.36, ay: c.y1 + 0.02, az: z, bx: 0.92, by: c.y1 - 0.005, bz: z + 0.03, r: 0.02, meta: 0.125 } : manta.cuerpo && { ...manta.cuerpo, meta: 0 }; manta.despertar(); if (si) manta.empujar(0.4, z, 0.9, -0.9, 1.1, 0.1, 0.8); }
  function levantarse() {
    if (modo !== 'tumbado' || guion) return false; modo = 'levantandose'; ui.pista(null); arropar(false); manta.empujar(0.1, S.zA - 0.5, 0.7, 1.1, 1.2, 0.35, 0.9); son()?.roce(); amortiguaObj = 1;
    correr((function* () { yield* viaje(POSE.borde(), 1.4); yield* volver(0.95, [0.1, S.zA + 0.66, Math.PI]); ui.aviso('Has dormido unas horas, de un tirón. El café está recién hecho.', { icono: '☕', ms: 5200 }); ui.pildora('Sueño al día', 90000); })()); return true;
  }
  function despertar() { if (modo === 'durmiendo') { saltar = true; return true; } return levantarse(); }

  /* ================================================================ asomarse, sentarse, terminal */
  function asomarse() { ocupar('ojo'); correr((function* () { yield* viaje(POSE.ojo(), 1.35, { arco: 0.04 }); mandoCamara.libre = [0.85, 0.85, 0.55, 0.55]; ui.pista(o.tactil ? 'Fuera, las estrellas pasan despacio.' : 'Fuera, las estrellas pasan despacio. E para volver', cerrar, 'Volver'); if (planeta.t < 0 && planeta.sig > 7) planeta.sig = 4; })()); }
  function sentarse() {
    const b = S.P.butaca, g = S.P.butacaGiro, dx = Math.sin(g), dz = Math.cos(g); ocupar('butaca'); son()?.roce();
    correr((function* () { yield* viaje(postura(b[0] - dx * 0.02, 1.13, b[2] - dz * 0.02, 0, 1.15, S.zB + 0.4), 1.2); mandoCamara.libre = [1.7, 1.7, 0.8, 0.8]; ui.pista(o.tactil ? 'Un rato de lectura.' : 'Un rato de lectura. E para levantarte', cerrar, 'Levantarse'); })());
  }
  let entrada = null;
  function abrirTerminal() {
    const O = o.ordenador, datos = O.datos || O.data || {}, planetas = undefined;   // sin lista propia: MALK-OS pone la suya
    const salir = (fn) => { if (cerrar() && fn) destino = fn; };
    term = O.init(null, {
      headless: true, width: 1024, height: 640, effects: false, room: 'camarote', data: { ...datos, rooms: datos.rooms || salasTerminal(O), planets: datos.planets || planetas }, ...(O.opciones || {}),
      onRender: () => { termSucia = true; }, seVe: () => modo === 'terminal' || performance.now() - mirada < 1000,   // de lejos o de viaje no se pinta: parpadea el cursor y nadie lo ve
      onNavigate: (id) => salir(() => { if (id === 'camarote') return; emitir('teleport', { id, via: 'ordenador' }); if (o.irASala) o.irASala(id); else ui.aviso('En la nave, esto te llevaría a otra sala.', { icono: '🚪' }); }),
      onCourse: (id, p) => { emitir('course', { id }); if (o.alRumbo && p?.universo !== null) salir(() => o.alRumbo(p?.universo || id)); }, onCommand: (name, args) => emitir('command', { name, args }),
      onOpenUrl: (url) => { const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.click(); },
      commands: {
        dormir: { group: 'camarote', usage: 'dormir', help: 'apaga las luces y a la litera', run: (_a, k) => { k.print('{d}Bajando las luces del camarote…{/}'); k.print('Buenas noches, capitán.'); setTimeout(() => { if (vivo && modo === 'terminal') salir(() => dormir()); }, 900); } },
        luz: { group: 'camarote', usage: 'luz [penumbra|lectura|estrellas]', help: 'cambia la luz del camarote', run: (a, k) => { const q = String(Array.isArray(a) ? a[0] ?? '' : a ?? '').trim().split(/\s+/)[0], i = q ? LUCES.findIndex((l) => l.id.startsWith(q.slice(0, 5))) : (ambiente + 1) % LUCES.length; if (i < 0) return k.print('{w}No conozco ese ambiente.{/} Prueba: penumbra, lectura o estrellas.'); iluminar(i); k.print(`Luz del camarote: {a}${LUCES[i].nombre.toLowerCase()}{/}.`); } },
        cafe: { group: 'camarote', usage: 'cafe', help: 'pone el hervidor en marcha', run: (_a, k) => { servirCafe(); k.print('Hervidor en marcha. {o}Taza llena en unos segundos.{/}'); } },
      },
    });
    const viejo = texTerm; texTerm = mat.T(term.canvas, { aniso: 8 }); M.pantalla.map = texTerm; M.pantalla.needsUpdate = true; viejo?.dispose(); term.blur?.();
  }
  let termSucia = false, termT = -9, mirada = -1e4;   // mirada: la última vez que alguien estaba cerca
  const salasTerminal = (O) => { const b = (O.ROOMS || O.salas || null); if (!b) return undefined; return b.some((r) => r.id === 'camarote') ? b : [...b, { id: 'camarote', name: 'Camarote del capitán', sub: 'Donde duerme el capitán', alias: ['cama', 'litera', 'dormitorio', 'habitacion'] }]; };
  function usarTerminal() {
    if (!term) { ui.aviso('La terminal está en reposo.', { icono: '💤' }); return; }
    const p = S.pant, f = campo(), d = Math.min(1.05, Math.max(p.h / 2 * 1.24 / f.v, p.w / 2 * 1.09 / f.h)); ocupar('terminal'); parar();
    if (!entrada) { entrada = document.createElement('textarea'); entrada.className = 'cmr-entrada'; entrada.setAttribute('aria-label', 'Escribe una orden para el ordenador de a bordo'); entrada.autocapitalize = 'off'; entrada.autocomplete = 'off'; entrada.spellcheck = false; entrada.addEventListener('input', () => { if (modo === 'terminal' && entrada.value) { term.type(entrada.value); entrada.value = ''; } }); ui.ui.append(entrada); }
    entrada.value = ''; try { entrada.focus({ preventScroll: true }); } catch {} term.focus?.(); son()?.clic();
    correr((function* () { yield* viaje(postura(p.x, p.y + 0.012, p.z + d, p.x, p.y, p.z), 1.0); ui.pista(o.tactil ? 'Escribe una orden' : 'Escribe una orden (prueba «ayuda», «luz» o «dormir») · Esc para salir', o.tactil ? [['Teclado', () => entrada.focus({ preventScroll: true })], ['Salir', cerrar]] : cerrar, 'Salir'); })());
  }
  // Cierra lo que haya abierto y devuelve la vista normal
  function cerrar() {
    if (guion || modo === 'libre') return false;
    if (modo === 'tumbado') return levantarse(); if (modo === 'durmiendo') { saltar = true; return true; }
    const era = modo; ui.pista(null); ui.cerrarFicha(); modo = 'volviendo';
    if (era === 'terminal') { term.blur?.(); entrada?.blur(); }
    correr((function* () { if (mano) yield* soltar(); yield* volver(era === 'ficha' && !conViaje ? 0.12 : era === 'ojo' ? 1.2 : 0.8); conViaje = false; seguir(); })()); return true;
  }
  let conViaje = false;

  /* ================================================================ coger favoritos, mirar cuadros */
  const datosDe = (it) => { const d = []; if (it.anio) d.push(it.anio); if (it.paginas) d.push(`${it.paginas} páginas`); if (it.capitulos) d.push(`${it.capitulos} capítulos`); if (it.estado) d.push(it.estado); if (it.nota) d.push(`${it.nota}/10`); if (it.pegatina) d.push(`Pegatina «${it.pegatina}»`); return d; };
  function fichaFavorito(it) {
    const k = TIPO[it.tipo], sub = [it.autor, it.serie, it.original !== it.titulo && it.tipo === 'manga' ? it.original : null].filter(Boolean).join(' · ');
    const texto = it.donde ? `Su sitio de siempre: ${it.donde}.${it.posit ? ' Lleva el pósit de la estrella.' : ''}` : it.nota === 10 ? 'Uno de los dieces del capitán.' : it.tipo === 'manga' ? 'Leído de principio a fin. Aquí solo caben los primeros tomos.' : 'De los que se quedan cerca de la cama.';
    return `<div class="cmr-eb">${esc(k.nombre)}</div><h3>${esc(it.titulo)}</h3>${sub ? `<p class="cmr-sub">${esc(sub)}</p>` : ''}<div class="cmr-datos">${datosDe(it).map((d) => `<span>${esc(d)}</span>`).join('')}</div><p class="cmr-txt">${esc(texto)}</p>`;
  }
  // La portada grande se prepara mientras se mira el libro: un fotograma para pintarla y otro para subirla a la tarjeta. Todo de golpe, al
  // cogerlo, daba un tirón. Se guardan unas pocas, por si se vuelve a por la misma.
  const portadas = new Map(), mirando = { f: null, t: 0 };
  function portada(f) {
    let p = portadas.get(f); if (p) { portadas.delete(f); portadas.set(f, p); return p; }
    p = { tex: textura(lienzoFavorito(f.it, f.n, 2), { aniso: 8 }), subida: false }; portadas.set(f, p);
    for (const [k, q] of portadas) { if (portadas.size <= (calidad === 'alta' ? 4 : 2)) break; if (k !== f && mano?.f !== k) { q.tex.dispose(); portadas.delete(k); } }
    return p;
  }
  function pasoPortadas(dt) {
    const f = actual?.fav ?? null; if (f !== mirando.f) { mirando.f = f; mirando.t = 0; return; } if (!f) return; mirando.t += dt;
    const p = portadas.get(f); if (!p) { if (mirando.t > 0.12) portada(f); } else if (!p.subida) { p.subida = true; o.renderer?.initTexture?.(p.tex); }
  }
  function rangoFav(f, ver) { const a = geoFav.attributes.position; for (let i = f.ini * 3; i < f.fin * 3; i++) a.array[i] = ver ? posFav[i] : -50; a.addUpdateRange ? a.addUpdateRange(f.ini * 3, (f.fin - f.ini) * 3) : (a.updateRange = { offset: f.ini * 3, count: (f.fin - f.ini) * 3 }); a.needsUpdate = true; }
  function coger(f) {
    ocupar('ficha'); parar(); son()?.roce();
    const n = f.fin - f.ini, g = T.unir(geoFavorito(f.it, f.f).map((geo) => ({ geo, col: [1, 1, 1] }))), l = geoFav.attributes.aLuz.array, q = geoFav.attributes.aSomb.array; vestir(g, [0.4, 0.5, 0.05, 0.1], [0.9, 0.4]);
    if (n === g.attributes.position.count) { g.attributes.aLuz.array.set(l.subarray(f.ini * 4, f.fin * 4)); g.attributes.aSomb.array.set(q.subarray(f.ini * 2, f.fin * 2)); }
    M.enMano.map = portada(f).tex;
    const malla = new THREE.Mesh(g, M.enMano); malla.onBeforeRender = alPintar; malla.matrixAutoUpdate = true; malla.frustumCulled = false; grupo.add(malla); rangoFav(f, false);
    const p0 = new THREE.Vector3(), r0 = new THREE.Quaternion(); f.m.decompose(p0, r0, v3); mano = { f, malla, p0, r0, u: 0, meta: 1, gy: 0, gp: 0, vy: 0, l0: g.attributes.aLuz.array.slice(), s0: g.attributes.aSomb.array.slice() }; pasoMano(0);
    const it = f.it, k = TIPO[it.tipo], acc = [['Dejar en la balda', cerrar]]; if (o.irASala && k.salaId !== 'camarote') acc.push([`Ir a la ${k.sala}`.replace('la Sala', 'la sala'), () => { const id = k.salaId; cerrar(); destino = id; }]);
    ui.verFicha(fichaFavorito(it) + `<p class="cmr-txt cmr-mini">${o.tactil ? 'Desliza' : 'Arrastra'} para darle la vuelta${o.tactil ? '' : ' · E o Esc para dejarlo'}</p>`, acc); if (k.evento) emitir('item', { kind: k.evento, id: it.id, title: it.titulo });
    mandoCamara.p = o.camera?.position.clone() ?? new THREE.Vector3(); mandoCamara.yaw = jugador?.yaw ?? 0; mandoCamara.pitch = jugador?.pitch ?? 0; mandoCamara.roll = 0; mandoCamara.libre = null;
  }
  let destino = null;      // adónde ir, o qué hacer, en cuanto la vista vuelva a su sitio
  function pasoMano(dt) {
    const m = mano, c = o.camera; if (!m || !c) return; m.u += (m.meta - m.u) * (dt ? 1 - Math.exp(-dt * (o.quieto ? 30 : 6.5)) : 0); if (Math.abs(m.meta - m.u) < 0.002) m.u = m.meta;
    const f = m.f.f, caja = esCaja(m.f.it), tomo = esTomo(m.f.it), alto = caja ? f.d : f.h, ancho = caja ? f.w : f.d, F = campo(), est = estrecho(), D0 = 0.36, vis = est ? 0.36 : 0.62, k = Math.min(D0 * F.v * 2 * vis / alto, D0 * F.h * 2 * (est ? 0.62 : 0.4) / ancho), e = smooth(m.u);
    m.gy += m.vy * dt; m.vy *= Math.exp(-dt * 3); const suelto = !m.arrastra && !o.quieto ? Math.sin(t * 0.7) * 0.09 : 0;
    // delante de la cámara, con la portada mirando y un poco de lomo a la vista
    v1.set(est ? 0 : -D0 * F.h * 0.33, est ? D0 * F.v * 0.4 : 0, -D0).applyQuaternion(c.quaternion).add(c.position).applyMatrix4(aLocal);
    q1.copy(c.quaternion).premultiply(q2.copy(giroQ).invert()).multiply(q2.setFromEuler(e1.set(m.gp + 0.05, m.gy + suelto + (caja ? -0.18 : 0), 0))); if (caja) q1.multiply(q2.setFromAxisAngle(v3.set(1, 0, 0), Math.PI / 2)); else q1.multiply(q2.setFromAxisAngle(UP, tomo ? Math.PI / 2 - 0.42 : -Math.PI / 2 + 0.42));
    // primero sale recto de la balda y luego viene a la mano
    v2.set(0, 0, 1).applyQuaternion(m.r0).multiplyScalar(0.2 * Math.sin(Math.min(1, m.u * 1.6) * Math.PI)); m.malla.position.lerpVectors(m.p0, v1, e).add(v2); m.malla.quaternion.slerpQuaternions(m.r0, q1, e); m.malla.scale.setScalar(lerp(1, k, e));
    if (dt === 0 || m.pint !== m.u) { const L = m.malla.geometry.attributes.aLuz, Q = m.malla.geometry.attributes.aSomb, z = [0.34, 0.62, 0.05, 0.12]; for (let i = 0; i < L.array.length; i++) L.array[i] = lerp(m.l0[i], z[i & 3], e); for (let i = 0; i < Q.array.length; i++) Q.array[i] = lerp(m.s0[i], i & 1 ? 0.5 : 0.95, e); L.needsUpdate = Q.needsUpdate = true; m.pint = m.u; }
  }
  function* soltar() { const m = mano; m.meta = 0; m.gy = angDiff(0, m.gy); son()?.roce(); let g = 0; while (m.u > 0.012 && g < 2) { const dt = yield; g += dt; m.gy *= Math.exp(-dt * 7); m.gp *= Math.exp(-dt * 7); m.vy = 0; sujetarCamara(); } rangoFav(m.f, true); grupo.remove(m.malla); m.malla.geometry.dispose(); mano = null; }
  // Acerca la cámara a algo plano de la pared, dejando sitio a la ficha
  function encuadrar(centro, normal, w, h) {
    const F = campo(), est = estrecho(), d = clamp(Math.max(h / 2 * (est ? 2.1 : 1.22) / F.v, w / 2 * (est ? 1.1 : 1.72) / F.h), 0.45, 2.5), der = new THREE.Vector3().crossVectors(UP, normal), c = centro.clone(); if (est) c.y -= d * F.v * 0.42; else c.addScaledVector(der, d * F.h * 0.34);
    const p = c.clone().addScaledVector(normal, d); p.x = clamp(p.x, S.xL + 0.2, S.xR - 0.2); p.z = clamp(p.z, S.zB + 0.3, S.zF - 0.2); return postura(p.x, p.y, p.z, p.x - normal.x, p.y, p.z - normal.z);
  }
  function mirarCuadro(c) {
    ocupar('ficha'); conViaje = true; parar(); const a = [['Volver', cerrar]]; if (o.irASala && c.id === 'plano') a.push(['Ir al puente', () => { cerrar(); destino = 'puente'; }]); if (o.irASala && c.id === 'izaro') a.push(['Ir a la bitácora', () => { cerrar(); destino = 'bitacora'; }]);
    correr((function* () { yield* viaje(encuadrar(c.centro, c.normal, c.w, c.h), 1.0); ui.verFicha(`<div class="cmr-eb">${esc(c.sub)}</div><h3>${esc(c.titulo)}</h3><p class="cmr-txt">${esc(c.texto)}</p>`, a); })());
  }
  function leerCorcho() {
    ocupar('ficha'); conViaje = true; parar(); const c = S.corcho;
    correr((function* () { yield* viaje(encuadrar(new THREE.Vector3(c.x, c.y, c.z + 0.02), new THREE.Vector3(0, 0, 1), c.w, c.h), 0.95); ui.verFicha(`<div class="cmr-eb">Corcho del escritorio</div><h3>Pendientes de la Kallax</h3><p class="cmr-sub">Los pósits que llevan las cajas, pasados a limpio</p><div class="cmr-posits">${POSITS.map((p, i) => `<div class="cmr-posit" style="background:${p.color};--r:${[-1.6, 1.2, 0.7, -0.9, 1.5, -0.6, 0.8][i]}deg"><b>${esc(p.juego)}</b>${esc(p.texto)}</div>`).join('')}</div>`, [['Volver', cerrar], ...(o.irASala ? [['Ir a la sala de juegos', () => { cerrar(); destino = 'juegos'; }]] : [])]); })());
  }

  /* ================================================================ cosas pequeñas */
  function servirCafe() { if (taza.sirviendo) return; taza.sirviendo = 3.4; taza.hervor = 1; son()?.vertido(2.6); }
  function sorbo() {
    if (taza.sirviendo || taza.sorbo) return; if (taza.nivel < 0.12) { servirCafe(); ui.aviso('Marchando otro café.', { icono: '☕' }); return; }
    taza.sorbo = { u: 0, bebido: false }; actual = null;
  }
  function tirarDado() { if (dado.t >= 0) return; dado.t = 0; dado.valor = 1 + Math.floor(Math.random() * 20); dado.q0 = dado.malla.quaternion.clone(); dado.eje = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); dado.q1 = q1.setFromAxisAngle(UP, Math.random() * TAU).multiply(dado.giro(dado.valor)).clone(); dado.p0 = dado.malla.position.clone(); const a = Math.random() * TAU; dado.p1 = [S.P.dado[0] + Math.cos(a) * 0.045, S.P.dado[2] + Math.sin(a) * 0.045]; son()?.dado(); }
  function bañarDado() { const g = dado.malla.geometry; for (let i = 0; i < g.attributes.position.count / 3; i++) { v1.fromBufferAttribute(g.attributes.normal, i * 3).applyQuaternion(dado.malla.quaternion); const a = 0.35 + 0.65 * smooth(v1.y * 0.6 + 0.55), w = [0.45 * a, 0.42 * a + 0.12 * Math.max(0, v1.z), 0.5 * a, 0.2 * Math.max(0, v1.x)]; for (let k = 0; k < 3; k++) g.attributes.aLuz.setXYZW(i * 3 + k, ...w); } g.attributes.aLuz.needsUpdate = true; }
  function pasoCosas(dt) {
    // taza: sorbo, servicio y vapor
    const z = taza; z.calor = Math.max(0.25, z.calor - dt / 240);
    if (z.sirviendo) { z.sirviendo -= dt; z.hervor = Math.max(z.hervor, 0.9); if (z.sirviendo < 2.4) z.nivel = Math.min(0.95, z.nivel + dt * 0.45); if (z.sirviendo <= 0) { z.sirviendo = 0; z.calor = 1; z.nivel = 0.95; } } z.hervor = Math.max(0, z.hervor - dt / 9);
    if (z.sorbo && o.camera) {
      const m = z.sorbo; m.u += dt / 2.3; const u = Math.min(1, m.u), k = smooth(u / 0.34) * smooth((1 - u) / 0.34), inc = smooth((u - 0.3) / 0.14) * smooth((0.72 - u) / 0.12), c = o.camera;
      v1.set(0.035, -0.115 + inc * 0.035, -0.2 + inc * 0.035).applyQuaternion(c.quaternion).add(c.position).applyMatrix4(aLocal); z.g.position.lerpVectors(z.base, v1, k); z.g.position.y += Math.sin(k * Math.PI) * 0.03; q1.copy(c.quaternion).premultiply(q2.copy(giroQ).invert()); e1.setFromQuaternion(q1); q1.setFromEuler(e1.set(inc * 0.95, e1.y - 0.55, 0)); q2.identity(); z.g.quaternion.slerpQuaternions(q2, q1, k);
      if (!m.bebido && u > 0.46) { m.bebido = true; z.nivel = Math.max(0, z.nivel - 0.29); son()?.sorbo(); } if (u >= 1) { z.sorbo = null; z.g.position.copy(z.base); z.g.quaternion.identity(); son()?.clic(); ui.aviso(z.nivel < 0.12 ? 'Se acabó. El hervidor está sobre el aparador.' : ['Todavía quema. Perfecto.', 'Mucho mejor.', 'Café y silencio.'][Math.floor(Math.random() * 3)], { icono: '☕', ms: 2600 }); }
    }
    z.cafe.visible = z.nivel > 0.03; z.cafe.position.y = 0.016 + 0.07 * z.nivel; z.cafe.scale.setScalar(lerp(0.88, 0.995, z.nivel));
    const cam = o.camera; for (const [v, f] of [[z.vapor, 0.42 * z.calor * (z.nivel > 0.05 ? 1 : 0) * (z.sorbo ? 0.35 : 1)], [z.vapor2, 0.5 * z.hervor]]) { v.visible = f > 0.01 && calidad !== 'baja'; if (!v.visible) continue; v.material.uniforms.uTiempo.value = t; v.material.uniforms.uFuerza.value = f; v.material.uniforms.uCol.value.setRGB(0.55, 0.48, 0.68).multiplyScalar(0.35 + 0.65 * Math.min(1, nivel[1] / 2.1)); if (cam) { v.getWorldPosition(v1); v.parent.getWorldQuaternion(q1).invert(); v.quaternion.setFromAxisAngle(UP, Math.atan2(cam.position.x - v1.x, cam.position.z - v1.z)).premultiply(q1); } }
    // dado: dos botes y se asienta
    if (dado.t >= 0) { dado.t += dt / 1.25; const u = Math.min(1, dado.t), b = u < 0.5 ? Math.sin(u / 0.5 * Math.PI) * 0.15 : u < 0.78 ? Math.sin((u - 0.5) / 0.28 * Math.PI) * 0.045 : u < 0.92 ? Math.sin((u - 0.78) / 0.14 * Math.PI) * 0.012 : 0, k = 1 - Math.pow(1 - u, 2.4); dado.malla.position.set(lerp(dado.p0.x, dado.p1[0], k), dado.y + b, lerp(dado.p0.z, dado.p1[1], k)); q1.slerpQuaternions(dado.q0, dado.q1, smooth(u * 1.05)); q2.setFromAxisAngle(dado.eje, (1 - k) * 17); dado.malla.quaternion.copy(q2).multiply(q1); bañarDado(); if (u >= 1) { dado.t = -1; dado.malla.quaternion.copy(dado.q1); bañarDado(); const v = dado.valor; ui.aviso(v === 20 ? '¡Un 20! Crítico. Hoy la nave se pilota sola.' : v === 1 ? 'Un 1. Mejor quedarse en la cama.' : `Ha salido un ${v}.`, { icono: '🎲', ms: 3200 }); } }
    aire.v += (1 - aire.v) * (1 - Math.exp(-dt * 0.9)); U.uAire.value = o.quieto ? 0.15 : aire.v; U.uTiempo.value = t;
    if (polvo) { polvo.material.uniforms.uTiempo.value = t; polvo.material.uniforms.uAlto.value = o.renderer ? o.renderer.getDrawingBufferSize(v2).y || innerHeight : innerHeight; polvo.material.uniforms.uFuerza.value = 0.25 + 0.75 * amortigua; }
    if (termSucia && texTerm && cerca && (modo === 'terminal' || t - termT > 2)) { termSucia = false; termT = t; texTerm.needsUpdate = true; }
    reflejo.value += ((modo === 'terminal' ? 0.15 : 1) - reflejo.value) * (1 - Math.exp(-dt * 3));   // el brillo del cristal casi se va al sentarse a leer: si no, apaga la hora y la fecha
  }
  let acum = 0; const antesJ = { x: 0, z: 0, ok: false };
  function pasoManta(dt, lx, lz) {
    const C = manta.cuerpo; if (C) { C.r += ((C.meta ?? C.r) - C.r) * (1 - Math.exp(-dt * 2.4)); if (C.meta === 0 && C.r < 0.02) manta.cuerpo = null; }
    // el capitán roza la manta al pasar pegado a la cama
    if (antesJ.ok && dt > 0 && modo === 'libre') { const vx = (lx - antesJ.x) / dt, vz = (lz - antesJ.z) / dt, v = Math.abs(vx) + Math.abs(vz); if (v > 0.4 && v < 9 && lx > -0.6 && lx < 1.4 && lz < S.zA + 0.62) manta.empujar(clamp(lx, -0.3, 1.18), S.zA + 0.06, 0.34, clamp(vx, -2, 2) * 0.5, 0, -0.35 - Math.abs(vx) * 0.1); }
    antesJ.x = lx; antesJ.z = lz; antesJ.ok = true; if (manta.dormida) { acum = 0; return; }
    // hasta tres pasos por fotograma, pero nunca más de 5 ms: en un equipo lento la tela cae más despacio en vez de frenar la nave
    acum = Math.min(acum + dt, 0.05); let n = 0; const t0 = performance.now();
    while (acum >= 1 / 60 && n < 3) { manta.paso(1 / 60); acum -= 1 / 60; n++; if (performance.now() - t0 > 5) acum = 0; } if (n) manta.pinta();
  }

  /* ================================================================ objetivos: lo que hay bajo la mira */
  function definirObjetivos() {
    const P = S.P, c = S.cama, add = (id, caja, etiqueta, usar, x = {}) => objetivos.push({ id, caja, etiqueta, usar, ...x }), cubo = ([x, y, z], rx, ry = rx, rz = rx) => [x - rx, x + rx, y - ry, y + ry, z - rz, z + rz];
    add('cama', [c.x0, 0.34, 0.4, 0.86, S.zP, S.zA + 0.03], 'Dormir', () => dormir()); add('manta', [0.34, c.x1, 0.3, 0.74, S.zP + 0.1, S.zA + 0.08], 'Sacudir la manta', () => { manta.empujar(0.7, S.zA - 0.35, 0.95, -0.4, 3.4, 0.5, 2.2); son()?.roce(); });
    add('ojo', [S.ojo.x - 0.55, S.ojo.x + 0.55, S.ojo.y - 0.5, S.ojo.y + 0.55, S.zB, S.zP + 0.06], 'Asomarse al ojo de buey', asomarse, { alcance: 3 });
    const p = S.pant; add('terminal', [p.x - 0.37, p.x + 0.37, 0.8, 1.38, S.zB + 0.15, S.zB + 0.66], () => (term ? 'Usar la terminal' : 'Terminal en reposo'), usarTerminal); add('corcho', [S.corcho.x - S.corcho.w / 2, S.corcho.x + S.corcho.w / 2, S.corcho.y - S.corcho.h / 2, S.corcho.y + S.corcho.h / 2, S.zB, S.zB + 0.07], 'Leer el corcho', leerCorcho);
    const mt = (q, caja) => add('taza', cubo([q[0], q[1] + 0.05, q[2]], 0.06, 0.065), () => (taza.nivel < 0.12 ? 'Servir más café' : 'Dar un sorbo de café'), sorbo, { fino: 1 }); mt(P.taza); add('hervidor', cubo([P.hervidor[0] - 0.17, S.yA + 0.11, P.hervidor[2]], 0.14, 0.13, 0.11), 'Servir más café', () => { if (taza.nivel > 0.85) return ui.aviso('La taza está llena. Está en el escritorio.', { icono: '☕' }); servirCafe(); ui.aviso('Marchando otro café. La taza está en el escritorio.', { icono: '☕' }); });
    add('flexo', [S.dx0 + 0.02, S.dx0 + 0.37, S.yM, 1.42, S.zB + 0.08, S.zB + 0.54], () => (flexoOn ? 'Apagar el flexo' : 'Encender el flexo'), () => { flexoOn = !flexoOn; son()?.clic(); }, { peso: 0.04 }); add('dado', cubo([P.dado[0], P.dado[1] + 0.03, P.dado[2]], 0.1, 0.045), 'Tirar el dado', tirarDado, { fino: 1 });
    add('interruptor', cubo(P.interruptor, 0.09, 0.1, 0.06), () => `Cambiar la luz · ${LUCES[(ambiente + 1) % LUCES.length].nombre}`, () => { const l = iluminar((ambiente + 1) % LUCES.length); son()?.clic(); ui.aviso(l.nombre, { icono: '💡', ms: 1800 }); }, { fino: 1 });
    const regar = (n) => () => { aire.v = 5; son()?.gotas(); ui.aviso(n === 'm' ? 'La monstera, regada. Ha sacado una hoja nueva.' : 'El potus, regado. Sigue empeñado en llegar al suelo.', { icono: '🌿' }); };
    if (P.monstera) add('monstera', [S.xL + 0.05, S.xL + 0.95, 0.05, 1.5, S.zB + 0.05, S.zB + 1.0], 'Regar la monstera', regar('m'), { peso: 0.1 }); add('potus', cubo([P.potus[0], P.potus[1] + 0.01, P.potus[2]], 0.12, 0.13), 'Regar el potus', regar('p'));
    if (P.butaca) add('butaca', cubo([P.butaca[0], 0.5, P.butaca[2]], 0.44, 0.45), 'Sentarse a leer', sentarse); if (P.gorra) add('gorra', cubo([P.gorra[0], P.gorra[1], P.gorra[2]], 0.17, 0.16, 0.14), 'La gorra del capitán', () => ui.aviso('La gorra se queda en la repisa: aquí dentro no hay que mandar nada.', { icono: '🧢' })); if (P.catalejo) add('telescopio', cubo(P.catalejo, 0.3, 0.2, 0.3), 'Mirar por el telescopio', () => ui.aviso('Apunta al ojo de buey. Con la nave en marcha, todo sale movido.', { icono: '🔭' }));
    add('maqueta', cubo(P.maqueta, 0.19, 0.17, 0.15), 'Mirar la maqueta', () => ui.aviso('La Malkevnia a escala 1:200. La de verdad mide 67,5 metros.', { icono: '🚀' })); if (P.foto) { add('opalia', cubo(P.opalia, 0.12, 0.09, 0.12), 'Girar Opalia', () => { opalia.v = Math.min(1.6, opalia.v + 0.55); son()?.roce(); }, { fino: 1 }); add('foto', cubo([P.foto.x, P.foto.y, P.foto.z], 0.1, 0.08, 0.04), 'Mirar la foto', () => ui.aviso('Sputnik en su primer viaje. Desde entonces media litera es suya.', { icono: '🐈' }), { fino: 1 }); } add('amatista', cubo([S.ax0 + S.aAncho * 0.52, S.yA + 0.08, S.zB + 0.23], 0.1, 0.1), 'Mirar la amatista', () => ui.aviso('Amatista de Opalia. Brilla sola cuando apagas la luz.', { icono: '💜' }));
    if (P.baul) add('baul', [P.baul.x0 - 0.02, S.xR, 0, 0.52, P.baul.z - 0.52, P.baul.z + 0.52], 'Baúl de viaje', () => ui.aviso('Una pegatina por cada planeta visitado. Aún queda sitio en la tapa.', { icono: '🧳' })); if (S.amplia) add('armario', [S.xL, S.xL + 0.6, 0.05, 2.6, S.zF - 3.35, S.zF - 0.62], 'Abrir el armario', () => { son()?.puerta(); ui.aviso('Doce uniformes iguales. Una decisión menos cada vez que te levantas.', { icono: '👔' }); });
    add('libro', cubo([-1.1, 0.7, S.zB + 0.62], 0.1, 0.05, 0.13), 'El libro de cabecera', () => ui.aviso('El marcapáginas lleva semanas en la misma página. Siempre te duermes antes.', { icono: '📖' }), { fino: 1 });
    for (const q of S.cuadros) { const m = Math.abs(q.normal.x) > 0.5; add('cuadro:' + q.id, [q.centro.x - (m ? 0.06 : q.w / 2), q.centro.x + (m ? 0.06 : q.w / 2), q.centro.y - q.h / 2, q.centro.y + q.h / 2, q.centro.z - (m ? q.w / 2 : 0.06), q.centro.z + (m ? q.w / 2 : 0.06)], `Mirar «${q.titulo}»`, () => mirarCuadro(q), { alcance: 3 }); }
    for (const f of favs) { v1.setFromMatrixPosition(f.m); const w = f.f.w / 2 + 0.001; add('fav:' + f.it.id, [v1.x - w, v1.x + w, v1.y - f.f.h / 2, v1.y + f.f.h / 2, v1.z - f.f.d / 2, v1.z + f.f.d / 2 + 0.01], `Coger «${f.it.titulo}»${esTomo(f.it) ? ` · tomo ${f.n}` : ''}`, () => coger(f), { alcance: 2.6, fav: f }); }
    if (o.shell) add('puerta', [-S.hueco, S.hueco, 0, 2.3, S.zF - 0.08, S.zF + 0.1], 'Puerta al pasillo', () => { son()?.puerta(); ui.aviso('En la nave, esta puerta da al pasillo central.', { icono: '🚪' }); });
  }
  const golpeCaja = (c, p, d, m) => { let a = 0, b = 1e9; for (let i = 0; i < 3; i++) { const q = i === 0 ? p.x : i === 1 ? p.y : p.z, w = i === 0 ? d.x : i === 1 ? d.y : d.z, l = c[i * 2] - m, h = c[i * 2 + 1] + m; if (Math.abs(w) < 1e-7) { if (q < l || q > h) return -1; continue; } let x = (l - q) / w, y = (h - q) / w; if (x > y) [x, y] = [y, x]; a = Math.max(a, x); b = Math.min(b, y); if (a > b) return -1; } return a; };
  function buscar() {
    const c = o.camera; if (!c) return null; v1.setFromMatrixPosition(c.matrixWorld).applyMatrix4(aLocal); v2.set(0, 0, -1).transformDirection(c.matrixWorld).transformDirection(aLocal);
    if (Math.abs(v1.x) > W / 2 + 0.3 || Math.abs(v1.z) > D / 2 + 0.6) return null; let mejor = null, bd = 1e9, bt = 0;
    for (const q of objetivos) { const u = golpeCaja(q.caja, v1, v2, q.fino ? 0.012 : 0); if (u < 0 || u > (q.alcance ?? o.alcance)) continue; const p = u + (q.peso ?? 0) - (q.fino ? 0.12 : 0); if (p < bd) { bd = p; bt = u; mejor = q; } }
    if (!mejor) return null; const L = 3.4; for (const q of T.ocl) { const h = golpe(q, v1.x, v1.y, v1.z, v2.x * L, v2.y * L, v2.z * L); if (h >= 0 && h * L < bt - 0.16) { const cx = Math.abs(q.x - (mejor.caja[0] + mejor.caja[1]) / 2) < q.hx + 0.05 && Math.abs(q.z - (mejor.caja[4] + mejor.caja[5]) / 2) < q.hz + 0.05; if (!cx) return null; } }
    mejor.dist = bt; return mejor;
  }

  /* ================================================================ API */
  function interact(cual) {
    if (!montado) return false; if (guion) { if (modo === 'durmiendo') { saltar = true; return true; } return false; }
    if (modo !== 'libre') return cerrar(); const q = cual == null ? actual : typeof cual === 'string' ? objetivos.find((x) => x.id === cual) : cual?.usar ? cual : objetivos.find((x) => x.id === cual?.id); if (!q) return false; q.usar(); return true;
  }
  // El anfitrión pasa aquí las teclas mientras `ocupado` sea verdadero. Devuelve true si se la queda.
  function tecla(e) {
    if (modo === 'libre' && !guion) return false; const k = e.code || e.key;
    if (modo === 'terminal' && !guion) { if (k === 'Escape') { e.preventDefault?.(); cerrar(); return true; } const esp = (e.key.length > 1 && e.key !== 'Dead') || e.ctrlKey || e.metaKey; if (esp) { if (term.key(e)) e.preventDefault?.(); } else if (document.activeElement !== entrada && e.key.length === 1) { term.key(e); e.preventDefault?.(); } return true; }
    if (['KeyE', 'Escape', 'Space', 'Enter'].includes(k)) { if (e.repeat) return true; if (document.activeElement?.closest?.('.cmr-btns') && (k === 'Enter' || k === 'Space')) return false; if (guion && modo !== 'durmiendo') return true; e.preventDefault?.(); if (modo === 'durmiendo') saltar = true; else if (!(modo === 'tumbado' && k !== 'KeyE' && k !== 'Escape')) cerrar(); return true; }
    if (mano && /^Arrow/.test(k)) { mano.gy += k === 'ArrowLeft' ? -0.25 : k === 'ArrowRight' ? 0.25 : 0; mano.gp = clamp(mano.gp + (k === 'ArrowUp' ? -0.18 : k === 'ArrowDown' ? 0.18 : 0), -1.2, 1.2); return true; }
    return modo === 'ficha' || modo === 'terminal';
  }
  const puntero = { id: null, x: 0, y: 0 };
  const pdown = (e) => { if (!mano || guion || e.target.closest?.('.cmr-ficha,.cmr-pista')) return; puntero.id = e.pointerId; puntero.x = e.clientX; puntero.y = e.clientY; mano.arrastra = true; }, pmove = (e) => { if (!mano || puntero.id !== e.pointerId) return; const dx = e.clientX - puntero.x, dy = e.clientY - puntero.y; puntero.x = e.clientX; puntero.y = e.clientY; mano.gy += dx * 0.011; mano.vy = dx * 0.32; mano.gp = clamp(mano.gp + dy * 0.008, -1.2, 1.2); }, pup = (e) => { if (puntero.id === e.pointerId) { puntero.id = null; if (mano) mano.arrastra = false; } };
  addEventListener('pointerdown', pdown); addEventListener('pointermove', pmove); addEventListener('pointerup', pup); addEventListener('pointercancel', pup);

  let etiqueta = '';
  function update(dt, player) {
    if (!vivo) return; dt = Math.min(Math.max(dt || 0, 0), 0.1); if (player) jugador = player; if (!montado) return; t += dt; if (puesto.ok && modo !== 'libre' && jugador && Math.hypot(jugador.x - puesto.x, jugador.z - puesto.z) > 0.3) liberar();
    const px = jugador?.x ?? o.camera?.position.x ?? s.x, pz = jugador?.z ?? o.camera?.position.z ?? s.z; v1.set(px, 0, pz).applyMatrix4(aLocal); const lx = v1.x, lz = v1.z;
    const dx = Math.max(0, Math.abs(lx) - W / 2), dz = Math.max(0, Math.abs(lz) - D / 2); cerca = Math.hypot(dx, dz) < o.radio && (o.shell || lz > -D / 2 - 1); if (grupo.visible !== cerca) grupo.visible = cerca;
    if (!cerca && !guion && modo === 'libre') { actual = null; return; }
    if (cerca) mirada = performance.now();
    if (guion) { const g = guion, r = g.next(dt); if (r.done && guion === g) { guion = null; if (destino && modo === 'libre') { const d = destino; destino = null; if (typeof d === 'function') d(); else { emitir('teleport', { id: d, via: 'enlace' }); o.irASala?.(d); } } } } else if (modo === 'tumbado' || modo === 'ojo' || modo === 'butaca') sujetarCamara(modo === 'tumbado' ? 1 : 0.5); else if (modo !== 'libre') sujetarCamara(0);
    if (mano) pasoMano(dt); pasoLuz(dt); pasoCielo(dt); pasoCosas(dt); if (!tapado) pasoManta(dt, lx, lz);
    actual = modo === 'libre' && !guion && !taza.sorbo ? buscar() : null; etiqueta = actual ? (typeof actual.etiqueta === 'function' ? actual.etiqueta() : actual.etiqueta) : ''; pasoPortadas(dt);
  }
  function setCalidad(c) { if (!['alta', 'media', 'baja'].includes(c) || c === calidad) return; calidad = c; if (!montado) return; manta.iter = c === 'alta' ? 7 : 5; if (polvo) { polvo.visible = c !== 'baja'; polvo.geometry.setDrawRange(0, c === 'alta' ? 150 : 70); } for (const m of ojos) { m.defines = c === 'baja' ? { CAPAS: 2 } : { CAPAS: m === ojos[0] ? 4 : 3, NEBULOSA: 1 }; m.needsUpdate = true; } for (const k in M) if (M[k].userData.brillos || M[k].userData.refl) { conCalidad(M[k], c); M[k].needsUpdate = true; } }
  function dispose() {
    if (!vivo) return; if (montado) liberar(); vivo = false; try { term?.dispose(); } catch {} sonidos?.dispose(); ui.dispose(); removeEventListener('pointerdown', pdown); removeEventListener('pointermove', pmove); removeEventListener('pointerup', pup); removeEventListener('pointercancel', pup);
    grupo.removeFromParent(); grupo.traverse((n) => { n.geometry?.dispose?.(); }); for (const m of ojos) m.dispose(); taza?.vapor.material.dispose(); taza?.vapor2.material.dispose(); polvo?.material.dispose(); for (const p of portadas.values()) p.tex.dispose(); portadas.clear(); M?.panel?.map.dispose(); mat?.dispose(); oyentes.clear();
  }

  /* ================================================================ fuentes y arranque */
  const respiro = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
  // Recorre un generador sin tener al navegador parado más de una décima de fotograma largo cada vez
  const andar = async (g) => { let t0 = performance.now(); for (;;) { const r = g.next(); if (r.done) return vivo; if (r.value != null) o.progreso?.(Math.min(0.99, r.value)); if (!o.sincrono && performance.now() - t0 > 8) { await respiro(); t0 = performance.now(); } if (!vivo) return false; } };
  // Los papeles y las portadas se pintan una sola vez, cuando ya han llegado las letras. Mientras el otro hilo siga con las texturas no hay prisa y se las espera;
  // después, tres segundos más. Si aun así no están, se pintan con lo que haya y se repasan cuando lleguen: con letras del sistema, así que mejor que no pase
  function* papeles() { encenderTerminal(); yield; yield* papel.pintar(); yield* atlasFav.pintar(); tirar.forEach((f) => f()); if (!term) texTerm.needsUpdate = true; }
  // La terminal mide el ancho de su letra al nacer: si aún no ha llegado, sale con las letras separadas y no le cabe la hora. Si llega tarde, vuelve a medir
  function encenderTerminal() { if (term) term.resize(); else if (o.ordenador?.init) try { abrirTerminal(); } catch (e) { console.warn('camarote: terminal', e); } }
  // Las texturas llegan del otro hilo; si no ha podido, o si no acaba, se pintan aquí
  const obrasListas = async () => { if (!await mat.obras.listas && vivo) await andar(mat.obras.aqui()); return vivo; };
  const listo = (async () => {
    let letras = false; const conFuentes = (o.fuentes ? traerLetras() : Promise.resolve()).then(() => { letras = true; }, () => { letras = true; });
    if (!await andar(montar())) return null; const obras = obrasListas(); await Promise.race([conFuentes, obras.then(() => espera(3000))]);
    const aTiempo = letras; if (!vivo || !await andar(papeles())) return null; if (!aTiempo) conFuentes.then(() => { if (vivo) andar(papeles()); }); if (!await obras) return null; o.progreso?.(1); emitir('listo', null); return api;
  })();
  const api = {
    version: VERSION, grupo, colliders, listo, update, interact, tecla, dormir, despertar, levantarse, liberar, iluminar, setCalidad, dispose, usar: interact,
    get objetivo() { return actual ? { id: actual.id, etiqueta, distancia: actual.dist } : null; }, get etiqueta() { return etiqueta; },
    get modo() { return modo; }, get ocupado() { return modo !== 'libre' || !!guion; }, get durmiendo() { return modo === 'durmiendo' || modo === 'tumbado'; }, get luz() { return LUCES[ambiente].id; }, get descansos() { return descansos; }, get montado() { return montado; },
    get objetivos() { return objetivos.map((q) => ({ id: q.id, caja: q.caja, etiqueta: typeof q.etiqueta === 'function' ? q.etiqueta() : q.etiqueta })); }, get terminal() { return term; },
    get medidas() { return S && { W, D, H, zA: S.zA, zB: S.zB, zF: S.zF }; },
    on(ev, f) { (oyentes.get(ev) || oyentes.set(ev, new Set()).get(ev)).add(f); return () => oyentes.get(ev)?.delete(f); },
    _interno: { U, get S() { return S; }, get T() { return T; }, get M() { return M; }, get manta() { return manta; }, planeta, get taza() { return taza; }, get papel() { return papel; }, get atlasFav() { return atlasFav; }, get dado() { return dado; }, get mano() { return mano; } },
  };
  return api;
}
export default { init, FAVORITOS, POSITS, SUENOS, LUCES, SALA, VERSION };
