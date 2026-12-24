/* ================================================================== */
/*  Horno: pinta cada planeta en mapas cúbicos                          */
/* ================================================================== */
// El relieve, el color y las nubes se calculan una sola vez en la GPU y se guardan en texturas cúbicas.
// Así el detalle puede ser enorme y después cada fotograma sale barato (móvil, realidad virtual, sistemas
// con muchos planetas). El horno trabaja a ratos, entre fotogramas, y afina la resolución según el tamaño
// con el que se ve el planeta. Un horno por renderer.

const HORNOS = new WeakMap();
const hornoDe = (renderer) => {
  let h = HORNOS.get(renderer);
  if (!h) { h = new Horno(renderer); HORNOS.set(renderer, h); }
  return h;
};
const NIVELES = [64, 128, 256, 512, 1024, 2048];
const MINIMO = 200 * 200;
const COSTE = { relieve: 3.2, color: 1.2, gas: 2.6, nubes: 1.6 };
const coste = (tipo, cara) => (COSTE[tipo] || 1) * (tipo === 'gas' && cara <= 256 ? 4 : 1); // el gas en pequeño lleva cuatro muestras por téxel

class Horno {
  constructor(renderer) {
    this.r = renderer;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.escena = new THREE.Scene();
    this.escena.matrixAutoUpdate = false;
    this.malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial());
    this.malla.frustumCulled = false;
    this.escena.add(this.malla);
    this.moldes = new Map(); // variante de shader -> material compartido
    this.cola = [];
    this.compilando = 0; // programas pedidos a la tarjeta que aún no están
    this.hilos = Math.max(3, Math.min(8, (globalThis.navigator?.hardwareConcurrency || 8) >> 1)); // cuántos a la vez
    this.presupuesto = MINIMO; // téxeles (ponderados) por paso; se adapta a la máquina
    this.techo = 1.6e6;
    this.pendiente = false;
    this.ultimo = 0;
    this.seguido = false; // ¿el paso anterior dejó trabajo para este fotograma?
    this.lecturas = [];
    this.aviso = null; // la GPU avisa aquí de que ha acabado el paso anterior
    this.retraso = 0;
    this.flotante = !!(renderer.extensions.get('EXT_color_buffer_float') || renderer.extensions.get('EXT_color_buffer_half_float'));
    this.mapas = new Set();
    renderer.domElement?.addEventListener?.('webglcontextrestored', () => { for (const m of this.mapas) m.perdidos(); });
  }

  molde(pase) {
    if (pase.molde) return pase.molde;
    const defs = { ...pase.defines };
    if (!this.flotante) defs.REL8 = 1;
    const clave = pase.tipo + '|' + Object.keys(defs).sort().map((k) => `${k}=${defs[k]}`).join(',') + '|' + (pase.variante || '');
    let m = this.moldes.get(clave);
    if (!m) {
      const uniforms = { uCara: { value: 0 }, uTam: { value: 64 }, uCero: { value: 0 } };
      for (const k in pase.params) uniforms[k] = { value: pase.params[k] };
      m = {
        clave, listo: false, espera: null,
        mat: new THREE.ShaderMaterial({ vertexShader: HORNO_VERT, fragmentShader: pase.frag, defines: defs, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false }),
      };
      m.mat.name = 'horno:' + pase.tipo;
      this.moldes.set(clave, m);
    }
    return (pase.molde = m);
  }

  nuevoCubo(cara, flotante) {
    const rt = new THREE.WebGLCubeRenderTarget(cara, {
      type: flotante && this.flotante ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: THREE.NoColorSpace,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false, stencilBuffer: false,
      anisotropy: Math.min(4, this.r.capabilities.getMaxAnisotropy?.() ?? 1),
    });
    return rt;
  }

  /**
   * Suelta un material, salvo que sea el último que usa su programa: three lo borraría con él, y el siguiente planeta parecido
   * tendría que compilarlo otra vez, con tirón. Ese se queda, sin sus texturas; hay uno por programa, así que no crecen.
   */
  jubila(m) {
    const programas = m.isShaderMaterial ? this.r.properties.get(m).programs : null;
    let ultimo = false;
    for (const p of programas?.values() ?? []) if (p.usedTimes < 2) ultimo = true;
    if (!ultimo) { m.dispose(); return; }
    for (const u in m.uniforms) { const v = m.uniforms[u].value; if (v?.isTexture || v?.[0]?.isTexture) m.uniforms[u] = { value: null }; }
  }

  // Guarda y repone el estado del renderer alrededor de un trabajo
  aparte(fn) {
    const r = this.r;
    const rt = r.getRenderTarget(), cf = r.getActiveCubeFace(), ml = r.getActiveMipmapLevel();
    const ac = r.autoClear, xr = r.xr.enabled, sa = r.shadowMap.autoUpdate;
    r.autoClear = false; r.xr.enabled = false; r.shadowMap.autoUpdate = false;
    try { return fn(); } finally {
      r.autoClear = ac; r.xr.enabled = xr; r.shadowMap.autoUpdate = sa;
      r.setRenderTarget(rt, cf, ml);
    }
  }

  encola(trabajo) {
    if (trabajo.urgente) this.cola.unshift(trabajo); else this.cola.push(trabajo);
    this.programa();
  }

  programa() {
    if (this.pendiente || !this.cola.length) return;
    this.pendiente = true;
    const sigue = () => { this.pendiente = false; this.paso(); };
    if (typeof requestAnimationFrame === 'function' && !(typeof document !== 'undefined' && document.hidden)) requestAnimationFrame(sigue);
    else setTimeout(sigue, 30);
  }

  /**
   * Un paso entre fotogramas: gasta el presupuesto y vuelve a programarse si queda trabajo. Nunca manda un paso
   * antes de que la GPU haya terminado el anterior, así que en un equipo lento el horno tarda más, pero no atasca.
   */
  paso() {
    const gl = this.r.getContext(), ahora = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dt = ahora - this.ultimo; this.ultimo = ahora;
    this.recoge();
    let tarde = this.seguido && dt > 36;
    if (this.aviso) {
      if (!gl.isContextLost() && gl.clientWaitSync(this.aviso, 0, 0) === gl.TIMEOUT_EXPIRED && this.retraso++ < 240) { this.programa(); return; }
      gl.deleteSync(this.aviso); this.aviso = null;
      tarde ||= this.retraso > 2;
    }
    if (tarde) { // si se pierde un fotograma, baja y no vuelve a llegar tan arriba
      this.techo = Math.max(MINIMO, Math.min(this.techo, this.presupuesto * 0.85));
      this.presupuesto = Math.max(MINIMO, this.presupuesto * 0.6);
    } else if (this.seguido && dt < 21) this.presupuesto = Math.min(this.techo, this.presupuesto * 1.3);
    this.retraso = 0;
    let gastado = 0;
    this.aparte(() => {
      let vueltas = 0;
      while (gastado < this.presupuesto && this.cola.length && vueltas++ < 64) {
        const t = this.siguiente();
        if (!t) break;
        gastado += this.avanza(t, this.presupuesto - gastado);
        if (t.hecho || t.cancelado) this.cola.splice(this.cola.indexOf(t), 1);
      }
    });
    if (gastado && gl.fenceSync) { this.aviso = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
    this.seguido = this.cola.length > 0;
    this.programa();
  }

  /** Pide a la tarjeta el programa de un pase, si nadie lo ha pedido aún. Solo entre fotogramas: three no deja compilar mientras dibuja. */
  compila(pase) {
    const m = this.molde(pase);
    if (m.listo || m.espera || this.compilando >= this.hilos) return;
    this.malla.material = m.mat;
    this.r.setRenderTarget(pase.destino, 0);
    this.compilando++;
    m.espera = (this.r.compileAsync ? this.r.compileAsync(this.escena, this.cam) : Promise.resolve())
      .catch(() => {}).then(() => { m.listo = true; this.compilando--; this.programa(); });
  }

  // Primer trabajo de la cola que puede seguir: con el shader de su pase ya compilado y sin una lectura a medias.
  // De paso pide los de los pases que vienen detrás. En Windows cada uno tarda, y a la vez se espera solo por el más lento.
  siguiente() {
    let listo = null;
    for (const t of this.cola) {
      if (t.cancelado) { listo ??= t; continue; }
      for (let i = t.i; i < t.pases.length; i++) this.compila(t.pases[i]);
      if (!t.leyendo && t.pases[t.i].molde.listo) listo ??= t;
      if (listo && this.compilando >= this.hilos) break;
    }
    return listo;
  }

  // Pinta la siguiente franja del trabajo; devuelve lo que ha costado
  avanza(t, tope, ya = false) {
    if (t.cancelado) return 0;
    const P = t.pases[t.i], S = P.destino.width, peso = coste(P.tipo, S);
    const m = this.molde(P), u = m.mat.uniforms;
    if (t.f === 0 && t.y === 0) P.antes?.();
    for (const k in P.params) u[k].value = P.params[k];
    u.uCara.value = t.f; u.uTam.value = S;
    const filas = Math.max(8, Math.min(S - t.y, Math.floor(tope / peso / S)));
    const ultima = t.f === 5 && t.y + filas >= S;
    P.destino.scissorTest = true;
    P.destino.scissor.set(0, t.y, S, filas);
    P.destino.texture.generateMipmaps = ultima;
    this.malla.material = m.mat;
    m.mat.uniformsNeedUpdate = true;
    this.r.setRenderTarget(P.destino, t.f);
    this.r.render(this.escena, this.cam);
    t.y += filas;
    if (t.y >= S) { t.y = 0; t.f++; }
    if (t.f >= 6) {
      t.f = 0; t.i++;
      P.destino.scissorTest = false;
      P.despues?.(t, ya);
      if (t.i >= t.pases.length) { t.hecho = true; t.alTerminar?.(); }
    }
    return filas * S * peso;
  }

  /** Hace un trabajo entero ahora mismo (miniaturas, capturas, pantallas de carga). */
  deUnaVez(t) {
    this.aparte(() => { while (!t.hecho && !t.cancelado) this.avanza(t, Infinity, true); });
  }

  /**
   * Percentiles de altura de un mapa de relieve pequeño, ponderados por la superficie real.
   * Leer de la GPU la obliga a terminar todo lo que tenga pendiente: con prisa se espera (`ya`), y si no se copia a
   * un búfer y se recoge unos fotogramas después, cuando la GPU avisa de que ha llegado.
   */
  calibra(rt, oceano, t, ya, listo) {
    const S = rt.width, gl = this.r.getContext(), n = S * S * 4, flota = this.flotante;
    const tipo = flota ? gl.FLOAT : gl.UNSIGNED_BYTE, bytes = flota ? n * 4 : n;
    const datos = flota ? new Float32Array(n * 6) : new Uint8Array(n * 6);
    if (ya || !gl.fenceSync) {
      for (let f = 0; f < 6; f++) { this.r.setRenderTarget(rt, f); gl.readPixels(0, 0, S, S, gl.RGBA, tipo, datos.subarray(f * n, (f + 1) * n)); }
      listo(percentiles(datos, S, flota, oceano));
      return;
    }
    const pbo = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes * 6, gl.STREAM_READ);
    for (let f = 0; f < 6; f++) { this.r.setRenderTarget(rt, f); gl.readPixels(0, 0, S, S, gl.RGBA, tipo, f * bytes); }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const aviso = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    t.leyendo = true;
    this.lecturas.push({ t, pbo, aviso, datos, fin: () => { t.leyendo = false; listo(percentiles(datos, S, flota, oceano)); } });
  }

  /** Recoge las lecturas que ya han llegado. */
  recoge() {
    if (!this.lecturas.length) return;
    const gl = this.r.getContext();
    this.lecturas = this.lecturas.filter((l) => {
      if (gl.isContextLost()) { l.t.cancelado = true; return false; }
      const e = l.t.cancelado ? gl.WAIT_FAILED : gl.clientWaitSync(l.aviso, 0, 0);
      if (e === gl.TIMEOUT_EXPIRED) return true;
      if (!l.t.cancelado) {
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, l.pbo);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, l.datos);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        l.fin();
      }
      gl.deleteSync(l.aviso); gl.deleteBuffer(l.pbo);
      return false;
    });
  }
}

// Lo que pesa cada muestra de una cara: las de las esquinas del cubo cubren menos superficie. Es igual en las seis.
const PESOS = new Map();
function pesosDe(S, k, M) {
  let P = PESOS.get(S);
  if (!P) {
    P = new Float32Array(M * M);
    for (let l = 0; l < M; l++) for (let c = 0; c < M; c++) { const x = (c * k + 0.5) / S * 2 - 1, y = (l * k + 0.5) / S * 2 - 1; P[l * M + c] = Math.pow(1 + x * x + y * y, -1.5); }
    PESOS.set(S, P);
  }
  return P;
}

function percentiles(datos, S, flota, oceano) {
  const k = S > 64 ? S >> 6 : 1, M = S / k, N = M * M, total6 = N * 6, P = pesosDe(S, k, M);
  const val = new Float32Array(total6), bits = new Uint32Array(val.buffer), clave = new Uint32Array(total6);
  let orden = new Uint16Array(total6), otro = new Uint16Array(total6);
  for (let f = 0, i = 0; f < 6; f++) for (let l = 0; l < M; l++) for (let c = 0; c < M; c++, i++) {
    const a = datos[(f * S * S + l * k * S + c * k) * 4 + 3];
    val[i] = (flota ? a : (a / 255 - 0.5) * 3.2) + 0;
    clave[i] = bits[i] >>> 31 ? ~bits[i] : bits[i] | 0x80000000; // los bits de un decimal, puestos para que se ordenen como enteros
    orden[i] = i;
  }
  // Son 24.576 alturas de una vez en el hilo de la página. Repartirlas en casillas, once bits cada vez, cuesta diez veces menos
  // que un sort con función de comparar, y deja el mismo orden.
  for (let d = 0; d < 33; d += 11) {
    const casilla = new Uint32Array(2049);
    for (let i = 0; i < total6; i++) casilla[((clave[i] >>> d) & 2047) + 1]++;
    for (let i = 1; i < 2048; i++) casilla[i] += casilla[i - 1];
    for (let n = 0; n < total6; n++) { const i = orden[n]; otro[casilla[(clave[i] >>> d) & 2047]++] = i; }
    [orden, otro] = [otro, orden];
  }
  let total = 0; for (let i = 0; i < total6; i++) total += P[i % N];
  const q = (f) => { let s = 0; for (let n = 0; n < total6; n++) { const i = orden[n]; s += P[i % N]; if (s >= f * total) return val[i]; } return val[orden[total6 - 1]]; };
  return new THREE.Vector4(q(0.03), q(0.5), q(0.97), oceano > 0 ? q(Math.min(0.995, oceano)) : -9);
}

/** Mapas de un cuerpo (planeta, compañero o luna) y su nivel de detalle. */
class Mapas {
  constructor(receta, { tope = 1024, alCambiar } = {}) {
    this.receta = receta; this.tope = tope; this.alCambiar = alCambiar;
    this.horno = null; this.actual = null; this.cara = 0; this.trabajo = null; this.pidiendo = 0;
    this.niv = null; this.chico = 0;
  }

  lista(cara, H) {
    const R = this.receta, d = {}, pases = [];
    if (R.relieve) {
      d.relieve = H.nuevoCubo(cara, true);
      pases.push({ tipo: 'relieve', destino: d.relieve, frag: R.relieve.frag, variante: R.relieve.variante, defines: R.relieve.defines, params: R.relieve.params,
        despues: (t, ya) => { if (!this.niv) H.calibra(d.relieve, R.oceano, t, ya, (niv) => { this.niv = niv; R.color.params.uNiv.copy(niv); this.alNivel?.(niv); }); } });
      d.color = H.nuevoCubo(cara, false);
      pases.push({ tipo: 'color', destino: d.color, frag: R.color.frag, variante: R.color.variante, defines: R.color.defines, params: R.color.params, antes: () => { R.color.params.uRelieve = d.relieve.texture; } });
    }
    if (R.gas) {
      d.color = H.nuevoCubo(cara, false);
      pases.push({ tipo: 'gas', destino: d.color, frag: R.gas.frag, variante: '', defines: R.gas.defines, params: R.gas.params });
    }
    if (R.nubes) {
      d.nubes = H.nuevoCubo(Math.min(cara, 1024), false);
      pases.push({ tipo: 'nubes', destino: d.nubes, frag: R.nubes.frag, variante: '', defines: R.nubes.defines, params: R.nubes.params });
    }
    return { d, pases };
  }

  crea(cara, H, urgente) {
    const { d, pases } = this.lista(cara, H);
    const t = { pases, i: 0, f: 0, y: 0, hecho: false, cancelado: false, urgente };
    t.suelta = () => { for (const k in d) d[k].dispose(); };
    t.alTerminar = () => {
      const viejo = this.actual;
      this.actual = d; this.cara = cara; this.trabajo = null; this.pidiendo = 0;
      this.alCambiar?.(d, cara, viejo);
      if (viejo) for (const k in viejo) viejo[k].dispose();
    };
    return t;
  }

  /** Pide la resolución adecuada; el horno la irá haciendo entre fotogramas. */
  pide(renderer, cara) {
    const H = (this.horno ||= hornoDe(renderer));
    H.mapas.add(this);
    cara = Math.min(cara, this.tope);
    if (this.trabajo) { if (cara <= this.pidiendo || !this.actual) return; this.cancela(); }
    if (!this.actual) cara = Math.min(cara, H.presupuesto > 4e5 ? 256 : 128); // primero algo rápido que enseñar, más fino si el equipo ya ha demostrado que puede
    if (this.actual && cara <= this.cara) {
      // si lleva mucho rato viéndose pequeño, libera memoria
      if (cara * 4 <= this.cara && this.cara > 256) { if (++this.chico < 600) return; } else { this.chico = 0; return; }
    }
    this.chico = 0;
    this.pidiendo = cara;
    this.trabajo = this.crea(cara, H, !this.actual);
    H.encola(this.trabajo);
  }

  /** Hornea ya, sin repartir entre fotogramas. */
  ya(renderer, cara) {
    const H = (this.horno ||= hornoDe(renderer));
    H.mapas.add(this);
    cara = Math.min(cara, this.tope);
    if (this.actual && this.cara >= cara) return;
    this.cancela();
    if (!this.niv && this.receta.relieve && cara > 128) H.deUnaVez(this.crea(64, H)); // calibra en pequeño
    H.deUnaVez(this.crea(cara, H));
  }

  cancela() { if (this.trabajo) { this.trabajo.cancelado = true; this.trabajo.suelta(); this.trabajo = null; this.pidiendo = 0; } }
  perdidos() { this.cancela(); this.actual = null; this.cara = 0; this.alCambiar?.(null, 0, null); }
  dispose() {
    this.cancela();
    if (this.actual) for (const k in this.actual) this.actual[k].dispose();
    this.actual = null; this.horno?.mapas.delete(this);
  }
}
