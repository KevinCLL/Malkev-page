// fluidez.js · Lo que cuesta cada imagen por donde se pasa jugando. Va dentro de la página: lo mete partida-entera.cjs (con FLUIDEZ=1) antes de que empiece, y lo que apunta lo resume fluidez.mjs.
//   Cada CADA segundos de juego mide la imagen que se está viendo; cada VUELTA medidas, también las de alrededor. De la que más cuesta en cada sitio mira en qué se va: lo que hay siempre, los píxeles, cada material y las piezas mayores.
//   Cada medida son varias imágenes seguidas, como en una partida, y al final se pregunta por un píxel para esperar a la tarjeta. Solo dice algo con una tarjeta de verdad: en un Mac de GitHub, en Chrome y con ventana.
(() => {
  const CADA = +(globalThis.FLUIDEZ_CADA || 3), VUELTA = +(globalThis.FLUIDEZ_VUELTA || 5), PEORES = +(globalThis.FLUIDEZ_PEORES || 9), ya = () => performance.now(), r1 = x => +x.toFixed(1), r2 = x => +x.toFixed(2);
  const espera = setInterval(() => { const H = globalThis.H, M = H?.M; if (!M?.avanzar || !M.renderer || !H.capitulos) return; clearInterval(espera); pon(H, M); }, 10);
  function pon(H, M) {
    const de = M.avanzar, R = M.renderer, I = R.info.render, gl = R.getContext(), px = new Uint8Array(4), mitad = new Uint16Array(4), c = M.capitan, apunta = x => globalThis._fluidez?.(JSON.stringify(x));
    const una = () => de(1e-4, true), acaba = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    /** Milisegundos por imagen, con `k` seguidas. */
    const serie = (k, fin = acaba) => { una(); fin(); const a = ya(); for (let i = 0; i < k; i++) una(); fin(); return (ya() - a) / k; };
    const lugar = () => { if (H.donde !== 'sitio') return H.donde; const i = H.capitulos.findIndex(x => x.id === H.cap?.id); return i < 0 ? 'último' : String(i + 1); };
    const cuadro = () => ({ en: c.pos.toArray().map(r2), yaw: r2(c.yaw), pitch: r2(c.pitch), llamadas: I.calls, triangulos: I.triangles });
    /** Una vista: lo que cuesta seguida de otras, lo que cuesta sola y, de eso, lo que tarda la página en pedirla. */
    const vista = (tipo, k) => { I.calls = 0; una(); if (!I.calls) return null; const ms = serie(k), a = ya(); una(); const js = ya() - a; acaba(); const x = { tipo, lugar: lugar(), t: Math.round(t), ms: r2(ms), sola: r2(ya() - a), js: r2(js), ...cuadro() }; apunta(x); return x; };

    /** En qué se va la imagen que se está viendo. */
    function analiza() {
      const V = M.revelado, E = M.escena, T = M.THREE, m0 = M.sitio.materia, x = { todo: serie(8) };
      E.visible = false; x.fijo = serie(8); E.visible = true;   // sin nada a la vista: las cuentas de la página, el halo, el tono y los bordes
      V.pinta = () => R.setRenderTarget(null); const lee = () => R.readRenderTargetPixels(V.rt, 0, 0, 1, 1, mitad); x.sinRevelar = serie(8, lee); delete V.pinta;
      const e = M.escala(); M.escala(e / 2); una(); x.mediaResolucion = serie(8); M.escala(e); una(); acaba();   // la cuarta parte de los píxeles
      const F = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(M.camara.projectionMatrix, M.camara.matrixWorldInverse)), L = [], tri = o => { const g = o.geometry, n = Math.min(g.index ? g.index.count : g.attributes.position?.count || 0, g.drawRange.count); return Math.round((o.isMesh ? n / 3 : n) * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? Math.min(g.instanceCount, 1e6) : 1)); };
      E.traverseVisible(o => { if ((o.isMesh || o.isPoints || o.isLine) && o.layers.test(M.camara.layers) && (!o.frustumCulled || F.intersectsObject(o))) L.push(o); });
      const que = o => { const m = o.material, s = m.userData?.suyos; return m === m0.solida ? 'lo quieto' : m === m0.vidrio ? 'cristal' : s ? (s.uMovil?.value === 2 ? 'personajes' : 'lo que se mueve') : m.name || o.name || `${o.type} propio (${Object.keys(m.uniforms || {}).filter(k => !/^u(Tiempo|Cero|Cam|Niebla|Sol|Amb|Grupos|Vivas|Linterna|Faro|Barrido|Rayo|Persiana)/.test(k)).slice(0, 6).join(' ')})`; };
      const sin = (os, k) => { const w = os.map(o => o.layers.mask); for (const o of os) o.layers.mask = 0; const ms = serie(k); os.forEach((o, i) => { o.layers.mask = w[i]; }); return r2((base + (base = serie(k))) / 2 - ms); }, G = new Map(); let base = serie(8);   // cada una se compara con la imagen entera de justo antes y justo después for (const o of L) { const q = que(o); (G.get(q) || G.set(q, []).get(q)).push(o); }
      x.materiales = [...G].map(([q, os]) => ({ que: q, piezas: os.length, triangulos: os.reduce((a, o) => a + tri(o), 0), ahorra: sin(os, 5) })).sort((a, b) => b.ahorra - a.ahorra).slice(0, 9);
      x.piezas = L.filter(o => tri(o) > 200).sort((a, b) => tri(b) - tri(a)).slice(0, 8).map(o => { const b = o.geometry.boundingSphere, p = b ? b.center.clone().applyMatrix4(o.matrixWorld) : null; return { que: que(o), ...(lugar() !== 'último' && { zona: o.userData.zona }), triangulos: tri(o), centro: p?.toArray().map(r1), radio: b && r1(b.radius), ahorra: sin([o], 5) }; }).sort((a, b) => b.ahorra - a.ahorra);
      x.mejora = r2(x.todo - serie(8)); for (const k of ['todo', 'fijo', 'sinRevelar', 'mediaResolucion']) x[k] = r2(x[k]); una(); return x;   // `mejora`: lo que ha cambiado la misma imagen de principio a fin de la cuenta. Si no es casi cero, la máquina no estaba quieta
    }
    const peor = new Map();
    /** Si es la más cara de este sitio, por un quince por ciento y no por un tirón, se desmenuza. */
    const quizas = v => { if (!v) return; const p = peor.get(v.lugar) || peor.set(v.lugar, { ms: 4, n: 0 }).get(v.lugar); if (p.n >= PEORES || v.ms < p.ms * 1.15) return; const ms = Math.min(serie(6), serie(6)); if (ms < p.ms * 1.12) return; p.ms = ms; p.n++; apunta({ tipo: 'peor', lugar: v.lugar, t: v.t, ms: r2(ms), ...cuadro(), ...analiza() }); };
    /** Alrededor, sin que el juego se entere: el tiempo casi no pasa y se queda mirando donde estaba. */
    const alrededor = () => { const y = c.yaw, p = c.pitch; let v = null; for (let i = 1; i < 8; i++) { c.yaw = y + i * Math.PI / 4; c.pitch = -0.05; const x = vista('alrededor', 4); if (x && (!v || x.ms > v[0].ms)) v = [x, c.yaw]; } if (v) { c.yaw = v[1]; una(); quizas(v[0]); } c.yaw = y; c.pitch = p; una(); };

    let t = 0, toca = 0, n = 0, dentro = false, antes = null, quieto = 0;
    apunta({ tipo: 'equipo', tarjeta: (d => d && gl.getParameter(d.UNMASKED_RENDERER_WEBGL))(gl.getExtension('WEBGL_debug_renderer_info')), calidad: M.calidad, lienzo: [gl.drawingBufferWidth, gl.drawingBufferHeight], muestras: M.revelado.muestras, reloj: !!gl.getExtension('EXT_disjoint_timer_query_webgl2') });
    M.avanzar = (dt, pinta = true) => {
      de(dt, pinta); if (dentro || dt < 1e-3 || !M.sitio) return; if (M.sitio !== antes) { antes = M.sitio; quieto = t + 2; toca = Math.max(toca, quieto); } t += dt; if (t < toca || H.donde === 'sitio' && !H.C?.enPaso) return; toca = t + CADA; dentro = true;
      try { quizas(vista('andando', 6)); if (++n % VUELTA === 0 && !M._bajado && !M.enMano && !M.manda && !M.atado && !M.enPausa) alrededor(); } catch (e) { apunta({ tipo: 'fallo', lugar: lugar(), que: String(e.stack || e).slice(0, 400) }); } finally { dentro = false; }
    };
  }
})();
