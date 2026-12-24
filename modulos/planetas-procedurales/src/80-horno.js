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
const LADO = 64; // cara de la muestra con la que se miden las alturas de un relieve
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
    this.antes = null; // la GPU avisa aquí de que le llega el turno al último paso...
    this.aviso = null; // ...y aquí de que lo ha acabado
    this.vueltas = 0; this.retraso = 0; // fotogramas esperando a que acabe, y de esos, los que ya estaba con él
    this.eco = null; this.calma = -1e9; this.espera = 0; // valla suelta para saber lo que tarda en contestar, cuándo contestó enseguida y desde cuándo hace falta
    this.latido = 0; this.hueco = 0; // hora del último latido (0 si no hay trabajo), y el hueco mayor desde el último paso
    this.tira = null;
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
        clave, listo: false, espera: null, sabido: false, estrenado: false, // compilado, conocidas sus variables y dibujado alguna vez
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
    this.late();
    const sigue = () => { this.pendiente = false; this.paso(); };
    if (typeof requestAnimationFrame === 'function' && !(typeof document !== 'undefined' && document.hidden)) requestAnimationFrame(sigue);
    else setTimeout(sigue, 30);
  }

  /**
   * Mientras hay trabajo, un latido cada pocos milisegundos. Entre fotogramas atiende lo que la tarjeta tiene listo, y si falta
   * es que la página está ocupada con otra cosa: ese fotograma largo no es culpa del horno.
   */
  late() {
    if (this.latido) return;
    this.latido = reloj();
    const tic = () => {
      const t = reloj();
      this.hueco = Math.max(this.hueco, t - this.latido);
      this.atiende(t);
      this.latido = this.cola.length || this.lecturas.length ? t : 0;
      if (this.latido) setTimeout(tic, 4);
    };
    setTimeout(tic, 4);
  }

  /** ¿Sigue la tarjeta sin llegar a esta valla? */
  falta(valla) {
    const gl = this.r.getContext();
    return !!valla && !gl.isContextLost() && gl.clientWaitSync(valla, 0, 0) === gl.TIMEOUT_EXPIRED;
  }

  /**
   * Un paso entre fotogramas: gasta el presupuesto y vuelve a programarse si queda trabajo. Nunca manda un paso
   * antes de que la GPU haya terminado el anterior, así que en un equipo lento el horno tarda más, pero no atasca.
   */
  paso() {
    const gl = this.r.getContext(), ahora = reloj();
    const dt = ahora - this.ultimo, ocupada = this.hueco > 24; this.ultimo = ahora; this.hueco = 0;
    let tarde = this.seguido && dt > 36 && !ocupada;
    if (this.aviso) {
      if (this.antes && !this.falta(this.antes)) { gl.deleteSync(this.antes); this.antes = null; }
      if (this.falta(this.aviso) && this.vueltas++ < 240) { if (!this.antes) this.retraso++; this.programa(); return; }
      gl.deleteSync(this.aviso); gl.deleteSync(this.antes); this.aviso = this.antes = null;
      tarde ||= this.retraso > 2;
    }
    if (tarde) { // si se pierde un fotograma, baja y no vuelve a llegar tan arriba
      this.techo = Math.max(MINIMO, Math.min(this.techo, this.presupuesto * 0.85));
      this.presupuesto = Math.max(MINIMO, this.presupuesto * 0.6);
    } else if (this.seguido && dt < 21) this.presupuesto = Math.min(this.techo, this.presupuesto * 1.3);
    // Si la tarjeta está ocupada con lo de otros (al cargar), solo cabe un paso cada muchos fotogramas: que lleve el trabajo de todos ellos
    const ajenas = this.vueltas - this.retraso, tope = this.presupuesto * (ajenas > 4 ? Math.min(12, ajenas) : 1);
    this.vueltas = this.retraso = 0;
    if (gl.fenceSync) this.antes = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    let gastado = 0;
    this.aparte(() => {
      let vueltas = 0;
      while (gastado < tope && this.cola.length && vueltas++ < 64) {
        const t = this.siguiente(gastado > 0);
        if (!t) break;
        gastado += this.avanza(t, tope - gastado);
        if (t.hecho || t.cancelado) this.cola.splice(this.cola.indexOf(t), 1);
      }
    });
    if (gastado && gl.fenceSync) { this.aviso = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
    else { gl.deleteSync?.(this.antes); this.antes = null; }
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
      .catch(() => {}).then(() => { m.listo = true; m.sabido ||= !this.r.getContext().fenceSync; this.compilando--; this.programa(); });
  }

  // Primer trabajo de la cola que puede seguir: con el sombreador de su pase ya compilado y, si va a pintar el color, con las alturas
  // medidas. La tarjeta no termina de preparar un programa hasta que lo dibuja por primera vez, y eso puede llevarse un fotograma: los
  // nuevos se estrenan de uno en uno, cada uno al principio de un paso (con `conocidos` se dejan para el siguiente).
  // De paso pide los de los pases que vienen detrás. En Windows cada uno tarda, y a la vez se espera solo por el más lento.
  siguiente(conocidos) {
    let listo = null;
    for (const t of this.cola) {
      if (t.cancelado) { listo ??= t; continue; }
      for (let i = t.i; i < t.pases.length; i++) this.compila(t.pases[i]);
      const P = t.pases[t.i], m = P.molde;
      if (m.sabido && !(t.leyendo && P.tipo === 'color') && (m.estrenado || !conocidos)) listo ??= t;
      if (listo && this.compilando >= this.hilos) break;
    }
    return listo;
  }

  // Pinta la siguiente franja del trabajo; devuelve lo que ha costado
  avanza(t, tope, ya = false) {
    if (t.cancelado) return 0;
    const P = t.pases[t.i], S = P.muestra ? LADO : P.destino.width, peso = coste(P.tipo, S);
    const m = this.molde(P), u = m.mat.uniforms;
    m.listo = m.sabido = m.estrenado = true;
    if (t.f === 0 && t.y === 0) P.antes?.();
    for (const k in P.params) u[k].value = P.params[k];
    if (P.muestra) { // las seis caras de una vez, en fila
      this.malla.material = m.mat;
      u.uTam.value = S;
      for (let f = 0; f < 6; f++) {
        u.uCara.value = f; m.mat.uniformsNeedUpdate = true;
        P.destino.viewport.set(f * S, 0, S, S);
        this.r.setRenderTarget(P.destino);
        this.r.render(this.escena, this.cam);
      }
      t.i++; P.despues(t, ya);
      return 6 * S * S * peso;
    }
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

  /** Donde se pinta la muestra de un relieve para medirlo: seis caras pequeñas, una al lado de otra, y así se leen de una vez. */
  franja() {
    return (this.tira ||= new THREE.WebGLRenderTarget(6 * LADO, LADO, {
      type: this.flotante ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: THREE.NoColorSpace,
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: false, stencilBuffer: false,
    }));
  }

  /** Lee la muestra y saca sus alturas de referencia. Con prisa (`ya`) la página espera; si no, se copian a un búfer que recoge un latido. */
  mide(oceano, t, ya, listo) {
    const gl = this.r.getContext(), flota = this.flotante, tipo = flota ? gl.FLOAT : gl.UNSIGNED_BYTE;
    const datos = new (flota ? Float32Array : Uint8Array)(6 * LADO * LADO * 4);
    this.r.setRenderTarget(this.tira);
    if (ya || !gl.fenceSync) {
      gl.readPixels(0, 0, 6 * LADO, LADO, gl.RGBA, tipo, datos);
      listo(percentiles(datos, flota, oceano));
      return;
    }
    const pbo = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, datos.byteLength, gl.STREAM_READ);
    gl.readPixels(0, 0, 6 * LADO, LADO, gl.RGBA, tipo, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const aviso = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    t.leyendo = true;
    this.lecturas.push({ t, pbo, aviso, datos, fin: () => { t.leyendo = false; listo(percentiles(datos, flota, oceano)); } });
  }

  /**
   * Dos cosas paran la página hasta que Chrome ha despachado todo lo que la tarjeta tenga en cola, aunque el dato lleve rato listo: leer
   * las alturas y preguntar qué variables tiene un programa nuevo. Con la nave cargando es más de una décima. Se hacen aquí, de una en
   * una y cuando la tarjeta contesta enseguida; si no hay manera, a los tres segundos.
   */
  atiende(t) {
    const gl = this.r.getContext();
    if (gl.isContextLost()) { for (const l of this.lecturas) l.t.cancelado = true; this.lecturas.length = 0; this.eco = null; return; }
    this.lecturas = this.lecturas.filter((l) => { if (l.t.cancelado) { gl.deleteSync(l.aviso); gl.deleteBuffer(l.pbo); } return !l.t.cancelado; });
    const l = this.lecturas.find((x) => !this.falta(x.aviso));
    let nuevo = null;
    if (!l) for (const m of this.moldes.values()) if (m.listo && !m.sabido) { nuevo = m; break; }
    if (!l && !nuevo) { this.espera = 0; return; }
    this.espera ||= t;
    if (!this.responde(t, t - this.espera)) return;
    if (nuevo) {
      const p = this.r.properties.get(nuevo.mat).currentProgram;
      p?.getUniforms(); p?.getAttributes();
      nuevo.sabido = true;
      return;
    }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, l.pbo);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, l.datos);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.deleteSync(l.aviso); gl.deleteBuffer(l.pbo);
    this.lecturas.splice(this.lecturas.indexOf(l), 1);
    l.fin();
  }

  /** ¿Contesta la tarjeta enseguida? Se le manda una valla suelta y se mira lo que tarda en volver: cuanto más se lleva esperando, más vale. */
  responde(t, espera) {
    const gl = this.r.getContext();
    if (t - this.calma < 20 || espera > 3000) return true;
    if (this.eco) {
      if (this.falta(this.eco.valla)) return false;
      const tardo = t - this.eco.t;
      gl.deleteSync(this.eco.valla); this.eco = null;
      if (tardo < 50 + espera / 20) { this.calma = t; return true; }
    }
    this.eco = { valla: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t };
    gl.flush();
    return false;
  }
}

// Lo que pesa cada muestra de una cara: las de las esquinas del cubo cubren menos superficie. Es igual en las seis.
let PESOS = null;
function pesos() {
  if (!PESOS) {
    PESOS = new Float32Array(LADO * LADO);
    for (let l = 0; l < LADO; l++) for (let c = 0; c < LADO; c++) { const x = (c + 0.5) / LADO * 2 - 1, y = (l + 0.5) / LADO * 2 - 1; PESOS[l * LADO + c] = Math.pow(1 + x * x + y * y, -1.5); }
  }
  return PESOS;
}

/** Percentiles de altura de la muestra de un relieve, ponderados por la superficie real. */
function percentiles(datos, flota, oceano) {
  const N = LADO * LADO, total6 = N * 6, P = pesos();
  const val = new Float32Array(total6), bits = new Uint32Array(val.buffer), clave = new Uint32Array(total6);
  let orden = new Uint16Array(total6), otro = new Uint16Array(total6);
  for (let f = 0, i = 0; f < 6; f++) for (let l = 0; l < LADO; l++) for (let c = 0; c < LADO; c++, i++) {
    const a = datos[((l * 6 + f) * LADO + c) * 4 + 3];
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
      const pase = { tipo: 'relieve', frag: R.relieve.frag, variante: R.relieve.variante, defines: R.relieve.defines, params: R.relieve.params };
      if (!this.niv) pases.push({ ...pase, destino: H.franja(), muestra: true,
        despues: (t, ya) => H.mide(R.oceano, t, ya, (niv) => { this.niv = niv; R.color.params.uNiv.copy(niv); this.alNivel?.(niv); }) });
      pases.push({ ...pase, destino: d.relieve });
    }
    if (R.nubes) { // antes que el color, que tiene que esperar a las alturas
      d.nubes = H.nuevoCubo(Math.min(cara, 1024), false);
      pases.push({ tipo: 'nubes', destino: d.nubes, frag: R.nubes.frag, variante: '', defines: R.nubes.defines, params: R.nubes.params });
    }
    if (R.relieve) {
      d.color = H.nuevoCubo(cara, false);
      pases.push({ tipo: 'color', destino: d.color, frag: R.color.frag, variante: R.color.variante, defines: R.color.defines, params: R.color.params, antes: () => { R.color.params.uRelieve = d.relieve.texture; } });
    }
    if (R.gas) {
      d.color = H.nuevoCubo(cara, false);
      pases.push({ tipo: 'gas', destino: d.color, frag: R.gas.frag, variante: '', defines: R.gas.defines, params: R.gas.params });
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
