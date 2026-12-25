// Lleva la nave como una persona y apunta cada fotograma. Se mete en la página antes que nada (`addInitScript`) y queda en `__piloto`.
//
// Anda de verdad: pulsa W, gira poco a poco, rodea los muebles (con los mismos choques que la nave) y espera a que se abran las puertas.
// Apuntar cuesta unas sumas por fotograma: la medida es la de un visitante.
export function piloto() {
  const P = (window.__piloto = { cuadros: [], largos: [], marcas: [], extra: null });
  const raf = window.requestAnimationFrame.bind(window), M = () => window.Malkevnia;
  let sitio = ''; const sitios = (P.sitios = []);
  /** Lo que venga a partir de ahora se cuenta aparte, con este nombre. Sin nombre, en la sala o el viaje en que se esté. */
  P.en = (nombre = '') => { sitio = nombre; P.marcas.push([performance.now(), nombre]); };
  const salaDe = (x, z) => M().layout.rooms.find((r) => x >= r.x && x <= r.x + r.width && z >= r.z && z <= r.z + r.depth)?.id ?? 'pasillo';
  const numero = (n) => { const i = sitios.indexOf(n); return i >= 0 ? i : sitios.push(n) - 1; };
  /** Si algo tapa la pantalla entera: la cortina de la nave o la pantalla de carga de un viaje. Lo que se pare entonces no lo ve nadie. */
  const opaco = (e) => !!e && +getComputedStyle(e).opacity > 0.9;
  P.tapa = () => { const f = document.getElementById('fade'), c = document.querySelector('.mkc:not(.mkc-dentro):not(.mkc-fuera)'); return (+f?.style.opacity > 0.9 && opaco(f)) || (c?.offsetWidth > 0 && opaco(c)); };
  let tareas = new Set();
  const latir = (t) => {
    raf(latir);
    const m = M(), j = m?.player, modo = m?.modos?.actual;
    const donde = sitio || (!j || !m.layout ? 'carga' : modo && modo !== 'nave' ? modo : salaDe(j.x, j.z));
    P.cuadros.push([t, numero(donde), j?.x ?? 0, j?.z ?? 0, j?.moving ? 1 : 0, P.tapa() ? 1 : 0]);
    for (const f of tareas) f(t);
  };
  raf(latir);
  // Chrome y Edge dicen qué función retuvo cada fotograma de más de 50 ms
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) P.largos.push({ t: e.startTime, ms: e.duration, quien: (e.scripts || []).filter((s) => s.duration > 5).sort((a, b) => b.duration - a.duration).slice(0, 3).map((s) => [`${s.sourceFunctionName || s.invoker} ${s.sourceURL.split('/').slice(-2).join('/')}:${s.sourceCharPosition}`, Math.round(s.duration), Math.round(s.forcedStyleAndLayoutDuration)]) });
    }).observe({ type: 'long-animation-frame', buffered: true });
  } catch { /* otro navegador */ }

  // La primera vez que se usa cada programa: es cuando la tarjeta termina de prepararlo, aunque se compilara antes. Se apunta lo que
  // pasa por delante, sin preguntarle nada a la tarjeta: hasta la pregunta más tonta la haría esperar a que acabe lo que tiene en cola.
  P.estrenos = [];
  const G = window.WebGL2RenderingContext?.prototype, nombres = new WeakMap(), vistos = new WeakSet();
  if (G) {
    const { createShader, shaderSource, attachShader, linkProgram, useProgram } = G, deColor = new WeakSet(), enlazados = new WeakMap();
    G.createShader = function (tipo) { const s = createShader.call(this, tipo); if (s && tipo === 0x8b30) deColor.add(s); return s; };
    G.shaderSource = function (s, t) {
      if (deColor.has(s)) {
        const de = (x) => t.match(new RegExp(`#define ${x} (\\w+)`))?.[1] ?? '', tipo = de('SHADER_TYPE').replace(/^(Raw)?ShaderMaterial$/, '').replace(/^Mesh|Material$/g, '');
        const suyos = [...t.matchAll(/^[ \t]*uniform\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+(u[A-Z0-9]\w*|t[A-Z0-9]\w*)/gm)].slice(0, 3).map((m) => m[1]).join(','); // los que no tienen nombre se conocen por sus uniformes
        nombres.set(s, de('SHADER_NAME') || [tipo, suyos].filter(Boolean).join(' ') || '?');
      }
      return shaderSource.call(this, s, t);
    };
    G.attachShader = function (pr, s) { if (deColor.has(s)) nombres.set(pr, nombres.get(s)); return attachShader.call(this, pr, s); };
    G.linkProgram = function (pr) { enlazados.set(pr, performance.now()); return linkProgram.call(this, pr); };
    G.useProgram = function (pr) { if (pr && !vistos.has(pr)) { vistos.add(pr); P.estrenos.push([performance.now(), nombres.get(pr) ?? '?', enlazados.get(pr) ?? 0]); } return useProgram.call(this, pr); };
  }

  /** Los fotogramas de más de `min` ms desde esa hora: dónde, entre qué dos momentos, si algo los tapaba, qué programas se estrenaron y cuáles se compilaron ahí mismo. */
  P.parones = (desde, min = 50) => {
    const l = [];
    for (let i = 1; i < P.cuadros.length; i++) {
      const a = P.cuadros[i - 1][0], b = P.cuadros[i][0], donde = sitios[P.cuadros[i][1]];
      if (b >= desde && b - a > min && donde !== 'preparar') l.push({ sitio: donde, a, b, tapado: !!(P.cuadros[i - 1][5] && P.cuadros[i][5]), estrenos: P.estrenos.filter((e) => e[0] >= a && e[0] < b).map((e) => (e[2] >= a ? '*' : '') + e[1]) });
    }
    return l;
  };

  const cadaCuadro = (f) => new Promise((bien) => { const g = (t) => { if (f(t) === true) { tareas.delete(g); bien(); } }; tareas.add(g); });
  P.esperar = (ms) => { const t0 = performance.now(); return cadaCuadro(() => performance.now() - t0 >= ms); };
  const tecla = (code, baja = true) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(baja ? 'keydown' : 'keyup', { code, key: code.replace(/^Key/, '').toLowerCase(), bubbles: true, cancelable: true }));

  /* ---------- por dónde se puede andar ---------- */
  const PASO = 0.25;
  let puertas = null;
  const enPuerta = (x, z) => (puertas ??= M().layout.doors.map((d) => ({ cx: d.x + d.width / 2, cz: d.z + d.depth / 2, x: d.width < d.depth ? d.width / 2 + 0.5 : 0.95, z: d.width < d.depth ? 0.95 : d.depth / 2 + 0.5 }))).some((d) => Math.abs(x - d.cx) <= d.x && Math.abs(z - d.cz) <= d.z);
  const libre = (x, z) => enPuerta(x, z) || (!window.__nave.hits(x, z) && !window.__nave.hits(x + 0.12, z) && !window.__nave.hits(x - 0.12, z) && !window.__nave.hits(x, z + 0.12) && !window.__nave.hits(x, z - 0.12));
  const recto = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 0.1); for (let i = 1; i <= n; i++) if (!libre(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false; return true; };
  /** El camino más corto, o null. Va hasta el punto alcanzable más cercano al pedido. Lo busca a ratos cortos, para no salir en la medida. */
  async function camino(x0, z0, x1, z1) {
    let desde = performance.now(), rato = 3;
    const cansa = () => performance.now() - desde > rato;
    const respirar = async () => { await cadaCuadro(() => true); desde = performance.now(); rato = Math.max(3, (P.cuadros.at(-1)[0] - P.cuadros.at(-2)[0]) * 0.15); };
    const W = 280, H = 100, k = (i, j) => j * W + i, coste = new Float32Array(W * H).fill(Infinity), de = new Int32Array(W * H).fill(-1), visto = new Uint8Array(W * H), ok = new Int8Array(W * H).fill(-1);
    const cabe = (i, j) => { const q = k(i, j); if (ok[q] < 0) ok[q] = libre(i * PASO, j * PASO) ? 1 : 0; return ok[q] === 1; };
    const s = [Math.round(x0 / PASO), Math.round(z0 / PASO)], h = (i, j) => Math.hypot(i * PASO - x1, j * PASO - z1);
    const cola = [[h(...s), ...s]]; coste[k(...s)] = 0; let mejor = s, dm = h(...s);
    while (cola.length) {
      if (cansa()) await respirar();
      let b = 0; for (let i = 1; i < cola.length; i++) if (cola[i][0] < cola[b][0]) b = i;
      const [, i, j] = cola.splice(b, 1)[0], q = k(i, j); if (visto[q]) continue; visto[q] = 1;
      const d = h(i, j); if (d < dm) { dm = d; mejor = [i, j]; } if (d < PASO * 0.8) break;
      for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
        const x = i + a, y = j + c; if ((!a && !c) || x < 0 || y < 0 || x >= W || y >= H || !cabe(x, y) || (a && c && (!cabe(i, y) || !cabe(x, j)))) continue;
        const v = coste[q] + Math.hypot(a, c) * PASO; if (v < coste[k(x, y)] - 1e-4) { coste[k(x, y)] = v; de[k(x, y)] = q; cola.push([v + h(x, y), x, y]); }
      }
    }
    const l = []; for (let q = k(...mejor); q >= 0; q = de[q]) l.unshift([(q % W) * PASO, Math.floor(q / W) * PASO]);
    if (l.length < 2) return null;
    const r = [l[0]]; let i = 0; while (i < l.length - 1) { let j = l.length - 1; while (j > i + 1 && !recto(l[i], l[j])) { j--; if (cansa()) await respirar(); } r.push(l[j]); i = j; }
    return r;
  }
  P.camino = camino;

  /* ---------- andar y mirar ---------- */
  const vuelta = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  let vel = 0;
  const girar = (hacia, arriba, dt) => { const j = M().player, d = vuelta(hacia - j.yaw); vel += (Math.max(-2.6, Math.min(2.6, d * 5)) - vel) * Math.min(1, dt * 9); j.yaw += vel * dt; j.pitch += (arriba - j.pitch) * Math.min(1, dt * 2.5); return Math.abs(d); };
  /** Anda hasta ahí. Devuelve si ha llegado. */
  P.ir = async (x, z, { correr = false, tope = 120_000 } = {}) => {
    const j = M().player; let ruta = await camino(j.x, j.z, x, z), i = 1, t0 = performance.now(), previo = 0, quieto = 0, ux = j.x, uz = j.z, intentos = 0, llego = false, pulsada = 0, buscando = false;
    if (!ruta) return false;
    if (correr) tecla('ShiftLeft');
    await cadaCuadro((t) => {
      const dt = previo ? Math.min(0.1, (t - previo) / 1000) : 0.016; previo = t;
      if (!ruta) return true;
      if (buscando) return;
      while (i < ruta.length - 1 && Math.hypot(ruta[i][0] - j.x, ruta[i][1] - j.z) < 0.45) i++;
      const fin = ruta[ruta.length - 1]; if (Math.hypot(fin[0] - j.x, fin[1] - j.z) < 0.35) { llego = true; return true; }
      if (performance.now() - t0 > tope) return true;
      const e = girar(Math.atan2(-(ruta[i][0] - j.x), -(ruta[i][1] - j.z)), Math.sin(t / 1700) * 0.12, dt), anda = e < 0.7;
      // cada tanto otra vez: si la ventana pierde el foco, la nave suelta las teclas
      if (anda !== !!pulsada || (anda && t - pulsada > 250)) { tecla('KeyW', anda); pulsada = anda ? t : 0; }
      if (Math.hypot(j.x - ux, j.z - uz) > 0.15) { ux = j.x; uz = j.z; quieto = t; } else if (quieto && t - quieto > 2500) { quieto = t; if (++intentos > 3) return true; tecla('KeyW', false); pulsada = 0; buscando = true; camino(j.x, j.z, x, z).then((r) => { ruta = r; i = 1; buscando = false; }); } else quieto ||= t;
    });
    tecla('KeyW', false); if (correr) tecla('ShiftLeft', false);
    return llego;
  };
  /** Mira alrededor: `angulo` a un lado y al otro, con la cabeza arriba y abajo. */
  P.mirar = async (angulo = Math.PI, ms = 5000) => {
    const y0 = M().player.yaw, t0 = performance.now(); let previo = 0;
    await cadaCuadro((t) => { const k = (performance.now() - t0) / ms, dt = previo ? Math.min(0.1, (t - previo) / 1000) : 0.016; previo = t; if (k >= 1) return true; girar(y0 + Math.sin(k * Math.PI * 2) * angulo, Math.sin(k * Math.PI * 4) * 0.45, dt); });
  };
  /** Gira hasta mirar hacia ese punto. */
  P.encarar = async (x, z) => { const j = M().player, t0 = performance.now(); let previo = 0; await cadaCuadro((t) => { const dt = previo ? Math.min(0.1, (t - previo) / 1000) : 0.016; previo = t; return girar(Math.atan2(-(x - j.x), -(z - j.z)), 0, dt) < 0.04 || performance.now() - t0 > 3000; }); };
  /** Los tres rincones de una sala que quedan más lejos unos de otros y de la puerta. */
  P.rincones = (id) => {
    const r = M().layout.rooms.find((s) => s.id === id), j = M().player, l = [];
    for (let x = r.x + 0.6; x < r.x + r.width - 0.4; x += 0.5) for (let z = r.z + 0.6; z < r.z + r.depth - 0.4; z += 0.5) if (libre(x, z) && !enPuerta(x, z)) l.push([x, z]);
    const dados = [[j.x, j.z]], sale = [];
    for (let n = 0; n < 3 && l.length; n++) { let b = null, db = -1; for (const p of l) { const d = Math.min(...dados.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))); if (d > db) { db = d; b = p; } } dados.push(b); sale.push(b); }
    return sale;
  };

  /* ---------- lo apuntado, resumido ---------- */
  /** Por sitio: fotogramas, los que llegaron tarde (más de vez y media lo que dura uno), el peor y cuánto tiembla el paso al andar. */
  P.resumen = (desde = 0) => {
    const c = P.cuadros.filter((q) => q[0] >= desde), pasos = c.slice(1).map((q, i) => q[0] - c[i][0]).filter((d) => d > 1 && d < 60).sort((a, b) => a - b), periodo = pasos[Math.floor(pasos.length * 0.4)] || 16.7, por = {};
    for (let i = 1; i < c.length; i++) {
      const dt = c[i][0] - c[i - 1][0], n = sitios[c[i][1]], s = (por[n] ??= { cuadros: 0, ms: 0, tarde: 0, tapados: 0, tirones: 0, peor: 0, perdido: 0, temblor: [], t0: c[i][0] });
      s.cuadros++; s.ms += dt; if (dt > s.peor) s.peor = dt;
      if (dt > periodo * 1.5) { s.tarde++; if (c[i][5] && c[i - 1][5]) s.tapados++; s.perdido += dt - periodo; if (dt > 100) s.tirones++; }
      // andando en línea recta, cada fotograma debería avanzar lo mismo que el anterior
      if (i > 2 && c[i][4] && c[i - 1][4] && c[i - 2][4]) {
        const a = Math.hypot(c[i][2] - c[i - 1][2], c[i][3] - c[i - 1][3]) / dt, b = Math.hypot(c[i - 1][2] - c[i - 2][2], c[i - 1][3] - c[i - 2][3]) / (c[i - 1][0] - c[i - 2][0]);
        if (a > 0.003 && a < 0.0068 && b > 0.0001 && dt < periodo * 1.5) s.temblor.push(Math.abs(a - b) / a);
      }
    }
    for (const s of Object.values(por)) { const m = s.temblor.sort((a, b) => a - b); s.temblor = m.length > 20 ? m[Math.floor(m.length * 0.9)] : null; }
    return { periodo, por };
  };
}
