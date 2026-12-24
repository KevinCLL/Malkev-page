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
const COSTE = { relieve: 3.2, color: 1.2, gas: 2.6, nubes: 1.6 };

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
    this.presupuesto = 200 * 200; // téxeles (ponderados) por paso; se adapta a la máquina
    this.pendiente = false;
    this.ultimo = 0;
    this.flotante = !!(renderer.extensions.get('EXT_color_buffer_float') || renderer.extensions.get('EXT_color_buffer_half_float'));
    this.mapas = new Set();
    renderer.domElement?.addEventListener?.('webglcontextrestored', () => { for (const m of this.mapas) m.perdidos(); });
  }

  molde(pase) {
    const defs = { ...pase.defines };
    if (!this.flotante) defs.REL8 = 1;
    const clave = pase.tipo + '|' + Object.keys(defs).sort().map((k) => `${k}=${defs[k]}`).join(',') + '|' + (pase.variante || '');
    let m = this.moldes.get(clave);
    if (!m) {
      const uniforms = { uCara: { value: 0 }, uTam: { value: 64 } };
      for (const k in pase.params) uniforms[k] = { value: pase.params[k] };
      m = {
        clave, listo: false, espera: null,
        mat: new THREE.ShaderMaterial({ vertexShader: HORNO_VERT, fragmentShader: pase.frag, defines: defs, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false }),
      };
      m.mat.name = 'horno:' + pase.tipo;
      this.moldes.set(clave, m);
    }
    return m;
  }

  nuevoCubo(cara, flotante) {
    const rt = new THREE.WebGLCubeRenderTarget(cara, {
      type: flotante && this.flotante ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: THREE.NoColorSpace,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false, stencilBuffer: false,
      anisotropy: Math.min(4, this.r.capabilities.getMaxAnisotropy?.() ?? 1),
    });
    return rt;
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

  /** Un paso entre fotogramas: gasta el presupuesto y vuelve a programarse si queda trabajo. */
  paso() {
    const ahora = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dt = ahora - this.ultimo; this.ultimo = ahora;
    if (dt < 21) this.presupuesto = Math.min(1.6e6, this.presupuesto * 1.3);
    else if (dt > 36 && dt < 400) this.presupuesto = Math.max(200 * 200, this.presupuesto * 0.65);
    this.aparte(() => {
      let queda = this.presupuesto, vueltas = 0;
      while (queda > 0 && this.cola.length && vueltas++ < 64) {
        const t = this.siguiente();
        if (!t) break;
        queda -= this.avanza(t, queda);
        if (t.hecho || t.cancelado) this.cola.splice(this.cola.indexOf(t), 1);
      }
    });
    this.programa();
  }

  // Primer trabajo de la cola cuyo shader ya esté compilado
  siguiente() {
    for (const t of this.cola) {
      if (t.cancelado) return t;
      const m = this.molde(t.pases[t.i]);
      if (m.listo) return t;
      if (!m.espera) {
        this.malla.material = m.mat;
        this.r.setRenderTarget(t.pases[t.i].destino, 0);
        m.espera = (this.r.compileAsync ? this.r.compileAsync(this.escena, this.cam) : Promise.resolve())
          .catch(() => {}).then(() => { m.listo = true; this.programa(); });
      }
    }
    return null;
  }

  // Pinta la siguiente franja del trabajo; devuelve lo que ha costado
  avanza(t, tope) {
    if (t.cancelado) return 0;
    const P = t.pases[t.i], S = P.destino.width, peso = COSTE[P.tipo] || 1;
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
      P.despues?.();
      if (t.i >= t.pases.length) { t.hecho = true; t.alTerminar?.(); }
    }
    return filas * S * peso;
  }

  /** Hace un trabajo entero ahora mismo (miniaturas, capturas, pantallas de carga). */
  deUnaVez(t) {
    this.aparte(() => { while (!t.hecho && !t.cancelado) this.avanza(t, Infinity); });
  }

  /** Percentiles de altura de un mapa de relieve pequeño, ponderados por la superficie real. */
  calibra(rt, oceano) {
    const S = rt.width, gl = this.r.getContext(), k = S > 64 ? S >> 6 : 1, M = S / k, N = M * M;
    const val = new Float32Array(N * 6), peso = new Float32Array(N * 6);
    const buf = this.flotante ? new Float32Array(S * S * 4) : new Uint8Array(S * S * 4);
    for (let f = 0; f < 6; f++) {
      this.r.setRenderTarget(rt, f);
      gl.readPixels(0, 0, S, S, gl.RGBA, this.flotante ? gl.FLOAT : gl.UNSIGNED_BYTE, buf);
      for (let i = 0; i < N; i++) {
        const c = (i % M) * k, l = Math.floor(i / M) * k, a = buf[(l * S + c) * 4 + 3];
        val[f * N + i] = this.flotante ? a : (a / 255 - 0.5) * 3.2;
        const x = (c + 0.5) / S * 2 - 1, y = (l + 0.5) / S * 2 - 1;
        peso[f * N + i] = Math.pow(1 + x * x + y * y, -1.5);
      }
    }
    const idx = Array.from(val.keys()).sort((a, b) => val[a] - val[b]);
    let total = 0; for (const p of peso) total += p;
    const q = (f) => { let s = 0; for (const i of idx) { s += peso[i]; if (s >= f * total) return val[i]; } return val[idx[idx.length - 1]]; };
    const mar = oceano > 0 ? q(Math.min(0.995, oceano)) : -9;
    return new THREE.Vector4(q(0.03), q(0.5), q(0.97), mar);
  }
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
        despues: () => { if (!this.niv) { this.niv = H.calibra(d.relieve, R.oceano); R.color.params.uNiv.copy(this.niv); this.alNivel?.(this.niv); } } });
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
    if (!this.actual && cara > 128) cara = 128; // primero algo rápido que enseñar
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
