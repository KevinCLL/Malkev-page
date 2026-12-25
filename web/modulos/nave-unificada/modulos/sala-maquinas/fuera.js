// fuera.js · los cálculos largos de la sala que no tocan Three: el ruido de las texturas, los niveles de detalle de las mallas y los ruidos del sonido.
// Se hacen en otro hilo mientras el principal levanta la sala. Si el navegador no deja abrirlo, o no le toca procesador, se hacen aquí a trozos con el
// mismo código. No importa nada, para que la nave pueda traerlo solo y pedir trabajo antes que la sala (`adelantar`).

/* ---------- Trabajo por partes ---------- */
// Lo que tarda se escribe como generador, con un `yield` entre faena y faena. Quien lo llama elige: de golpe…
export const deGolpe = g => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
// …o soltando la página cada `rato` milisegundos, para que la pantalla de carga no se pare. Con un canal de mensajes se sigue enseguida;
// un setTimeout encadenado espera 4 ms cada vez. Los trozos hacen cola como los de los demás módulos: pidiéndolos con prioridad
// (scheduler.postTask) la sala acaba antes, pero la nave entera tarda más.
export async function porPartes(g, rato = 10) {
  const canal = new MessageChannel(); let seguir = null; canal.port1.onmessage = () => seguir();
  try {
    for (;;) {
      const fin = performance.now() + rato; let r;
      do { r = g.next(); if (r.done) return r.value; } while (performance.now() < fin);
      await new Promise(ok => { seguir = ok; canal.port2.postMessage(0); });
    }
  } finally { canal.port1.close(); }
}

/* ---------- Las cuentas ---------- */
// `taller` viaja entero al otro hilo como texto: no puede usar nada de fuera. Las tareas largas son generadores que paran cada milisegundo o dos.
function taller() {
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v), mezclar = (a, b, k) => a + (b - a) * k;
  const azar = semilla => { let a = semilla >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  /* ---------- Plasma: ruido 3D que se repite (N³ RGBA) ---------- */
  // R y G: dos campos suaves independientes (su cruce por cero dibuja filamentos). B: jirones. A: detalle fino.
  function* plasma({ N }) {
    let semilla = 90210;
    const suerte = () => (semilla = (Math.imul(semilla, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
    const datos = new Uint8Array(N * N * N * 4);
    // una octava: retícula P³ al azar ampliada a N³ con B-splines cúbicas periódicas (tres pasadas separables)
    function* octava(P, peso, suma) {
      const w = new Float32Array(N * 4), id = new Uint8Array(N * 4);
      for (let i = 0; i < N; i++) {
        const x = i * P / N, b = Math.floor(x), f = x - b, f2 = f * f, f3 = f2 * f;
        w[i * 4] = (1 - f) ** 3 / 6; w[i * 4 + 1] = (3 * f3 - 6 * f2 + 4) / 6; w[i * 4 + 2] = (-3 * f3 + 3 * f2 + 3 * f + 1) / 6; w[i * 4 + 3] = f3 / 6;
        for (let k = 0; k < 4; k++) id[i * 4 + k] = (b - 1 + k + P) % P;
      }
      const a = new Float32Array(P * P * P), b = new Float32Array(N * P * P), c = new Float32Array(N * N * P);
      for (let i = 0; i < a.length; i++) a[i] = suerte();
      for (let z = 0; z < P; z++) for (let y = 0; y < P; y++) for (let i = 0; i < N; i++) {
        const o = (z * P + y) * P, j = i * 4;
        b[(z * P + y) * N + i] = a[o + id[j]] * w[j] + a[o + id[j + 1]] * w[j + 1] + a[o + id[j + 2]] * w[j + 2] + a[o + id[j + 3]] * w[j + 3];
      }
      for (let z = 0; z < P; z++) for (let i = 0; i < N; i++) {
        const j = i * 4, o = z * P * N, o0 = o + id[j] * N, o1 = o + id[j + 1] * N, o2 = o + id[j + 2] * N, o3 = o + id[j + 3] * N, d = (z * N + i) * N;
        for (let x = 0; x < N; x++) c[d + x] = b[o0 + x] * w[j] + b[o1 + x] * w[j + 1] + b[o2 + x] * w[j + 2] + b[o3 + x] * w[j + 3];
      }
      const N2 = N * N;
      for (let i = 0; i < N; i++) {
        if (!(i & 15)) yield;
        const j = i * 4, o0 = id[j] * N2, o1 = id[j + 1] * N2, o2 = id[j + 2] * N2, o3 = id[j + 3] * N2, d = i * N2;
        for (let x = 0; x < N2; x++) suma[d + x] += peso * (c[o0 + x] * w[j] + c[o1 + x] * w[j + 1] + c[o2 + x] * w[j + 2] + c[o3 + x] * w[j + 3]);
      }
    }
    const canales = [[[4, 1], [8, 0.5]], [[4, 1], [8, 0.5]], [[4, 1], [8, 0.6], [16, 0.35]], [[8, 1], [16, 0.7], [32, 0.4]]];
    for (const [canal, octavas] of canales.entries()) {
      const s = new Float32Array(N * N * N);
      for (const [P, peso] of octavas) yield* octava(P, peso, s);
      yield; let m = 0, d = 0;
      for (let i = 0; i < s.length; i++) m += s[i];
      m /= s.length;
      for (let i = 0; i < s.length; i++) d += (s[i] - m) ** 2;
      d = 1 / (3 * Math.sqrt(d / s.length));      // desviación típica → 1/3 del rango
      for (let i = 0; i < s.length; i++) { if (!(i & 65535)) yield; datos[i * 4 + canal] = Math.max(0, Math.min(255, Math.round(127.5 + 127.5 * (s[i] - m) * d))); }
      yield;
    }
    return { datos };
  }

  /* ---------- Ruido de gradiente 2D periódico (una baldosa = 0..1) y su suma de octavas ---------- */
  function ruidoPeriodico(nx, ny, rnd) {
    const g = new Float32Array(nx * ny * 2);
    for (let i = 0; i < nx * ny; i++) { const a = rnd() * Math.PI * 2; g[i * 2] = Math.cos(a); g[i * 2 + 1] = Math.sin(a); }
    const q = t => t * t * t * (t * (t * 6 - 15) + 10);
    const d = (i, j, x, y) => { const k = (j * nx + i) * 2; return g[k] * x + g[k + 1] * y; };
    return (x, y) => {
      const X = x * nx, Y = y * ny, i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j, u = q(fx), v = q(fy);
      const i0 = ((i % nx) + nx) % nx, i1 = (i0 + 1) % nx, j0 = ((j % ny) + ny) % ny, j1 = (j0 + 1) % ny;
      const a = d(i0, j0, fx, fy), b = d(i1, j0, fx - 1, fy), c = d(i0, j1, fx, fy - 1), e = d(i1, j1, fx - 1, fy - 1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v;
    };
  }
  function fbmPeriodico(nx, ny, octavas, rnd) {
    const capas = Array.from({ length: octavas }, (_, o) => ruidoPeriodico(nx << o, ny << o, rnd));
    return (x, y) => { let s = 0, a = 0.5; for (const f of capas) { s += a * f(x, y); a *= 0.5; } return s; };
  }

  /* ---------- Líquidos: R vetas estiradas en u · G cáusticas · B nubes · A burbujas (cúpulas de altura variable) ---------- */
  function* liquidos() {
    const N = 256, rnd = azar(20261107), n2 = N * N;
    const datos = new Uint8Array(n2 * 4), canal = [new Float32Array(n2), new Float32Array(n2), new Float32Array(n2), new Float32Array(n2)];
    const vetas = fbmPeriodico(3, 11, 4, rnd), nubes = fbmPeriodico(4, 4, 5, rnd), ux = fbmPeriodico(3, 3, 2, rnd), uy = fbmPeriodico(3, 3, 2, rnd);
    // celdas para las cáusticas: distancia al segundo vecino menos la del primero
    const cx = 6, cy = 6, px = new Float32Array(cx * cy * 2);
    for (let i = 0; i < px.length; i++) px[i] = 0.12 + rnd() * 0.76;
    const celda = (x, y) => {
      const X = x * cx, Y = y * cy, i = Math.floor(X), j = Math.floor(Y); let f1 = 9, f2 = 9;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const k = ((((j + b) % cy) + cy) % cy * cx + (((i + a) % cx) + cx) % cx) * 2;
        const dx = i + a + px[k] - X, dy = j + b + px[k + 1] - Y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
      return f2 - f1;
    };
    for (let j = 0, k = 0; j < N; j++) {
      yield;
      for (let i = 0; i < N; i++, k++) {
        const x = i / N, y = j / N;
        canal[0][k] = vetas(x, y);
        const wx = ux(x, y) * 0.16, wy = uy(x, y) * 0.16;
        const c1 = 1 - Math.min(1, celda(x + wx, y + wy) / 0.42), c2 = 1 - Math.min(1, celda(x * 2 + wy * 1.7 + 0.31, y * 2 - wx * 1.7) / 0.5);
        canal[1][k] = Math.pow(c1, 3.2) + 0.45 * Math.pow(c2, 3.5);
        canal[2][k] = nubes(x, y);
      }
    }
    yield;
    for (let b = 0; b < 120; b++) {
      const r = 2.5 + Math.pow(rnd(), 2.2) * 9, x0 = rnd() * N, y0 = rnd() * N, rango = 0.3 + rnd() * 0.7, R = Math.ceil(r);
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
        const X = Math.floor(x0) + i, Y = Math.floor(y0) + j, dx = X - x0, dy = Y - y0, h = 1 - (dx * dx + dy * dy) / (r * r);
        if (h <= 0) continue;
        const k = (((Y % N) + N) % N) * N + ((X % N) + N) % N;
        canal[3][k] = Math.max(canal[3][k], rango * h);
      }
    }
    for (let c = 0; c < 4; c++) {
      const l = canal[c]; let a = Infinity, b = -Infinity; for (let k = 0; k < n2; k++) { const v = l[k]; if (v < a) a = v; if (v > b) b = v; }
      if (c === 3) { a = 0; b = 1; }
      for (let k = 0; k < n2; k++) { if (!(k & 16383)) yield; datos[k * 4 + c] = 255 * clamp01((l[k] - a) / (b - a)); }
    }
    return { datos };
  }
  /* ---------- Metal de las tuberías: G rugosidad (marcas de torno y roces) · B metalicidad ---------- */
  function* metal() {
    const N = 256, rnd = azar(77), datos = new Uint8Array(N * N * 4), torno = fbmPeriodico(48, 2, 2, rnd), roces = fbmPeriodico(4, 3, 4, rnd);
    for (let j = 0, k = 0; j < N; j++) {
      if (!(j & 7)) yield;
      for (let i = 0; i < N; i++, k++) {
        const x = i / N, y = j / N, v = 0.74 + torno(x, y) * 0.34 + roces(x, y) * 0.6;
        datos[k * 4] = 255; datos[k * 4 + 1] = 255 * Math.min(1, Math.max(0.35, v)); datos[k * 4 + 2] = 255; datos[k * 4 + 3] = 255;
      }
    }
    return { datos };
  }
  /* ---------- Maquinaria: R grano, G manchas, B rayas, A chispas de escarcha ---------- */
  function* desgaste() {
    const N = 128, d = new Uint8Array(N * N * 4), r = azar(7), sv = t => t * t * (3 - 2 * t);
    const capa = (cx, cy = cx) => { const g = Array.from({ length: cx * cy }, r); return (x, y) => { const u = x / N * cx, v = y / N * cy, i = Math.floor(u), j = Math.floor(v), a = sv(u - i), b = sv(v - j), G = (p, q) => g[(q % cy) * cx + p % cx]; return (G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b; }; };
    const a = capa(32), b = capa(64), c = capa(4), e = capa(9), f = capa(20), s1 = capa(5, 128), s2 = capa(11, 128), con = (v, k) => clamp01(.5 + (v - .5) * k);
    for (let y = 0, q = 0; y < N; y++) for (let x = 0; x < N; x++, q += 4) {
      if (!x && !(y & 7)) yield;
      d[q] = 255 * con(a(x, y) * .45 + b(x, y) * .35 + r() * .2, 1.7); d[q + 1] = 255 * con(c(x, y) * .5 + e(x, y) * .3 + f(x, y) * .2, 1.9);
      d[q + 2] = 255 * con(s1(x, y) * .6 + s2(x, y) * .4, 1.6); d[q + 3] = 255 * r();
    }
    return { datos: d };
  }

  /* ---------- Niveles de detalle ---------- */
  // tabla hash plana: (a, b, c, d) enteros → número correlativo
  function crearTabla(n) {
    let bits = 4; while ((1 << bits) < n * 2) bits++;
    const mas = (1 << bits) - 1, ref = new Int32Array(1 << bits).fill(-1), A = new Int32Array(n), B = new Int32Array(n), C = new Int32Array(n), D = new Int32Array(n);
    let total = 0;
    return {
      get total() { return total; },
      vaciar() { ref.fill(-1); total = 0; },
      meter(a, b, c, d) {
        let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791) ^ Math.imul(d, 1597334677); h = (h ^ (h >>> 15)) & mas;
        for (;;) {
          const k = ref[h];
          if (k < 0) { A[total] = a; B[total] = b; C[total] = c; D[total] = d; ref[h] = total; return total++; }
          if (A[k] === a && B[k] === b && C[k] === c && D[k] === d) return k;
          h = (h + 1) & mas;
        }
      },
    };
  }
  // P: posiciones · ix: índice · celdas: lado de la celda de cada nivel (m).
  // Devuelve los tramos del índice nuevo, sus trozos y los vértices que hay que añadir: [de quién copia todo, de quién la posición].
  function* reducir({ P, ix, celdas }) {
    const m = ix.length, n = P.length / 3, tabla = crearTabla(n), pos = new Int32Array(n);
    // 1. vértices que coinciden en el sitio (aristas vivas): cuentan como uno
    for (let i = 0, j = 0; i < n; i++, j += 3) { if (!(i & 8191)) yield; pos[i] = tabla.meter(Math.round(P[j] * 5000), Math.round(P[j + 1] * 5000), Math.round(P[j + 2] * 5000), 0); }
    const np = tabla.total;
    // 2. piezas sueltas: cada una se reduce por su cuenta, para que un tornillo no arrastre la chapa que tiene debajo
    const pa = new Int32Array(np); for (let i = 0; i < np; i++) pa[i] = i;
    const raiz = i => { while (pa[i] !== i) { pa[i] = pa[pa[i]]; i = pa[i]; } return i; };
    for (let i = 0; i < m; i += 3) { if (!(i % 24576)) yield; const a = raiz(pos[ix[i]]), b = raiz(pos[ix[i + 1]]), c = raiz(pos[ix[i + 2]]), t = Math.min(a, b, c); pa[a] = t; pa[b] = t; pa[c] = t; }
    const muestra = new Int32Array(np); for (let i = n - 1; i >= 0; i--) muestra[pos[i]] = i;      // un vértice de cada sitio
    // 3. un nivel por celda
    const tramos = [{ celda: 0, inicio: 0, cuantos: m }], indices = [], nuevos = [];
    const celda = new Int32Array(np), sx = new Float32Array(np), sy = new Float32Array(np), sz = new Float32Array(np), cu = new Int32Array(np), rep = new Int32Array(np), mejor = new Float32Array(np);
    const cambio = new Int32Array(n); let total = m, nv = n;
    for (const h of celdas) {
      const inv = 1 / h; tabla.vaciar(); sx.fill(0); sy.fill(0); sz.fill(0); cu.fill(0); mejor.fill(1e9);
      for (let i = 0; i < np; i++) { if (!(i & 8191)) yield; const j = muestra[i] * 3, k = celda[i] = tabla.meter(Math.floor(P[j] * inv), Math.floor(P[j + 1] * inv), Math.floor(P[j + 2] * inv), raiz(i)); sx[k] += P[j]; sy[k] += P[j + 1]; sz[k] += P[j + 2]; cu[k]++; }
      yield;
      for (let i = 0; i < np; i++) { const j = muestra[i] * 3, k = celda[i], q = 1 / cu[k], d = (P[j] - sx[k] * q) ** 2 + (P[j + 1] - sy[k] * q) ** 2 + (P[j + 2] - sz[k] * q) ** 2; if (d < mejor[k]) { mejor[k] = d; rep[k] = i; } }
      cambio.fill(-1); const l = [];
      const destino = v => { if (cambio[v] >= 0) return cambio[v]; const s = rep[celda[pos[v]]]; if (s === pos[v]) return cambio[v] = v; nuevos.push(v, muestra[s]); return cambio[v] = nv++; };
      for (let i = 0; i < m; i += 3) { if (!(i % 24576)) yield; const a = ix[i], b = ix[i + 1], c = ix[i + 2], p = celda[pos[a]], q = celda[pos[b]], r = celda[pos[c]]; if (p === q || q === r || p === r) continue; l.push(destino(a), destino(b), destino(c)); }
      tramos.push({ celda: h, inicio: total, cuantos: l.length }); indices.push(Uint32Array.from(l)); total += l.length;
    }
    return { tramos, indices, nuevos: Int32Array.from(nuevos), total };
  }

  /* ---------- Ruidos de audio.js ---------- */
  // Cada uno rellena un canal que se repite sin costura.
  function conCostura(d, extra, genera) {
    // genera n + extra muestras y funde la cola sobre el principio
    const n = d.length, cola = new Float32Array(extra);
    genera((i, v) => { if (i < n) d[i] = v; else cola[i - n] = v; }, n + extra);
    for (let i = 0; i < extra; i++) { const k = i / extra; d[i] = d[i] * Math.sqrt(k) + cola[i] * Math.sqrt(1 - k); }
  }
  function igualar(d, rms) {
    let m = 0, s = 0; for (let i = 0; i < d.length; i++) m += d[i]; m /= d.length;
    for (let i = 0; i < d.length; i++) { d[i] -= m; s += d[i] * d[i]; }
    const k = rms / Math.sqrt(s / d.length || 1); for (let i = 0; i < d.length; i++) d[i] *= k;
  }
  // chasquidos sueltos: ráfagas cortísimas de ruido y seno amortiguado, muchos flojos y pocos fuertes
  function chasquidos(d, sr, rnd, porSegundo, tauMin, tauMax) {
    const n = d.length, total = Math.round(porSegundo * n / sr);
    for (let k = 0; k < total; k++) {
      const i0 = (rnd() * n) | 0, tau = mezclar(tauMin, tauMax, rnd() * rnd()) * sr, a = 0.12 + 0.88 * Math.pow(rnd(), 3);
      const w = 2 * Math.PI * mezclar(900, 4200, rnd()) / sr, largo = (tau * 7) | 0, sube = 8;
      for (let i = 0; i < largo; i++) {
        const env = a * Math.exp(-i / tau) * (i < sube ? i / sube : 1);
        d[(i0 + i) % n] += env * (0.6 * Math.sin(w * i) + 0.4 * (rnd() * 2 - 1));
      }
    }
  }
  // campanada aditiva escrita directamente en un búfer (la alarma): senos amortiguados con un resonador recursivo
  function campanaEnBufer(d, sr, t0, f, nivel, caida) {
    for (const [r, a, k] of [[1, 1, 1], [1.0022, 0.55, 0.9], [2.667, 0.16, 0.4], [4, 0.07, 0.2]]) {
      const w = 2 * Math.PI * f * r / sr, q = Math.pow(10, -3 / (caida * k * sr)), c = 2 * q * Math.cos(w), i0 = (t0 * sr) | 0;
      const largo = Math.min(d.length - i0, (caida * k * 1.3 * sr) | 0), sube = 0.007 * sr;
      let y1 = 0, y2 = -Math.sin(w) / q;               // arranca como sen(0)
      for (let i = 0; i < largo; i++) {
        d[i0 + i] += nivel * a * y1 * (i < sube ? 0.5 - 0.5 * Math.cos(Math.PI * i / sube) : 1) * Math.min(1, (largo - i) / 400);
        const y = c * y1 - q * q * y2; y2 = y1; y1 = y;
      }
    }
  }
  const RUIDOS = {                       // segundos y generador
    blanco: [2.71, (d, sr, rnd) => { for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; igualar(d, 0.5); }],
    rosa: [4.33, (d, sr, rnd) => {
      let a = 0, b = 0, c = 0;
      conCostura(d, (sr * 0.05) | 0, (pon, n) => { for (let i = 0; i < n; i++) { const w = rnd() * 2 - 1; a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; pon(i, a + b + c + w * 0.1848); } });
      igualar(d, 0.25);
    }],
    marron: [5.17, (d, sr, rnd) => {
      let a = 0;
      conCostura(d, (sr * 0.12) | 0, (pon, n) => { for (let i = 0; i < n; i++) { a = a * 0.9965 + (rnd() * 2 - 1) * 0.06; pon(i, a); } });
      igualar(d, 0.25);
    }],
    polvo: [4.71, (d, sr, rnd) => chasquidos(d, sr, rnd, 26, 0.0003, 0.0026)],            // crujidos sueltos
    chispeo: [3.13, (d, sr, rnd) => chasquidos(d, sr, rnd, 210, 0.0002, 0.0012)],         // crepitar denso
    // control: azar suave en −1..1 (valores a ~9 y ~23 Hz interpolados), para que nada tiemble igual dos veces
    azar: [6.4, (d, sr, rnd) => {
      for (const [hz, a] of [[9, 0.62], [23, 0.38]]) {
        const m = Math.round(hz * d.length / sr), v = Array.from({ length: m }, () => rnd() * 2 - 1);
        for (let i = 0; i < d.length; i++) { const x = i * m / d.length, j = x | 0, k = x - j; d[i] += a * mezclar(v[j % m], v[(j + 1) % m], k * k * (3 - 2 * k)); }
      }
    }],
    // control: ráfagas en 0..1 con huecos, para arcos y soldadura
    rafagas: [5.9, (d, sr, rnd) => {
      let i = (0.05 * sr) | 0; const fin = d.length - ((0.2 * sr) | 0), borde = (0.004 * sr) | 0;
      while (i < fin) {
        const largo = ((0.02 + 0.11 * rnd() * rnd()) * sr) | 0, a = 0.35 + 0.65 * rnd();
        for (let k = 0; k < largo && i + k < d.length; k++) d[i + k] = a * Math.min(1, k / borde, (largo - k) / borde);
        i += largo + (((rnd() < 0.6 ? 0.012 + 0.05 * rnd() : 0.1 + 0.3 * rnd())) * sr | 0);
      }
    }],
    // la frase de la alarma: tres campanadas que bajan (la, mi, do) y silencio
    alarma: [3.8, (d, sr) => { campanaEnBufer(d, sr, 0.02, 440, 0.3, 2.0); campanaEnBufer(d, sr, 0.3, 329.628, 0.28, 2.3); campanaEnBufer(d, sr, 0.58, 261.626, 0.3, 2.9); }],
  };

  function ruido({ nombre, sr, semilla = 0 }) {
    const [segundos, generar] = RUIDOS[nombre], datos = new Float32Array(Math.floor(segundos * sr));
    generar(datos, sr, semilla ? azar(semilla) : Math.random); return { datos };
  }
  // todo lo que necesita el sonido de la sala, de una vez: los ruidos en el orden de `nombres` y la respuesta de la sala
  function* sonidos({ nombres, sr, segundos }) {
    const ruidos = []; for (const nombre of nombres) { ruidos.push(ruido({ nombre, sr }).datos); yield; }
    return { ruidos, eco: eco({ sr, segundos }).canales };
  }
  // respuesta de una sala metálica mediana: hueco inicial, primeras reflexiones y cola que se oscurece
  function eco({ sr, segundos, semilla = 0 }) {
    const n = (sr * segundos) | 0, rnd = semilla ? azar(semilla) : Math.random, canales = [new Float32Array(n), new Float32Array(n)];
    for (let c = 0; c < 2; c++) {
      const d = canales[c], pre = (0.008 * sr) | 0, cae = Math.pow(10, -3 / (segundos * 0.92 * sr)), osc = Math.exp(-1 / (0.3 * sr));
      let env = 1, brillo = 1, sube = 0, y = 0, z = 0, grave = 0;
      for (let i = pre; i < n; i++) {
        sube += (1 - sube) * (1 / (0.011 * sr)); env *= cae; brillo *= osc;
        const a = 0.1 + 0.55 * brillo;
        y += a * ((rnd() * 2 - 1) * env * sube - y); z += (a + 0.25) * (y - z);
        grave += 0.02 * (z - grave);                    // quita lo de debajo de ~150 Hz
        d[i] = (z - grave) * Math.min(1, (n - i) / (0.05 * sr));
      }
      [[0.0112, 0.34], [0.0171, -0.26], [0.0239, 0.22], [0.0317, -0.17], [0.0433, 0.13], [0.0561, -0.1]].forEach(([s, a], k) => {
        const i0 = ((s * (c ? 1.13 : 1) + k * 0.0004) * sr) | 0;
        for (let i = 0; i < 24; i++) d[i0 + i] += a * 0.35 * Math.sin(Math.PI * (i + 1) / 25) * (c === k % 2 ? 1 : 0.6);
      });
    }
    return { canales };
  }
  return { plasma, liquidos, metal, desgaste, reducir, ruido, eco, sonidos };
}

/* ---------- Reparto ---------- */
// El otro hilo puede tardar: con todos los núcleos compilando sombreadores, lo que suele costar décimas le cuesta varios segundos, y si se abre
// con la cola ya empezada no arranca hasta que se vacía. Por eso la nave pide lo que puede nada más abrirse la página (`adelantar`), y por eso
// la página ayuda: PRISA segundos después de que alguien espere por todo lo encargado, o si el hilo calla SILENCIO segundos. Va a trozos cortos y de
// la última tarea a la primera; él va por el otro lado, y vale lo que llegue antes.
const PRISA = .5, SILENCIO = 8, TIC = .25;
// El hilo se abre con su propio código. La dirección de un Blob hay que pedírsela al navegador, y en Windows, con los núcleos ocupados, ha
// llegado a parar la página cinco segundos; una `data:` no le pregunta a nadie. El Blob queda para donde no dejen abrir hilos desde `data:`.
const DIRECCIONES = [c => 'data:text/javascript,' + encodeURIComponent(c), c => URL.createObjectURL(new Blob([c], { type: 'text/javascript' }))];
let local = null, hilo = null, direccion = 0, contesta = false, roto = false, numero = 0, descanso = 0, aguanta = 8000, reloj = 0, quieto = 0, ayudando = false;
const encargos = new Map(), esperan = [];      // número → { tarea, datos, listo }
const previas = new Map();                     // lo pedido por adelantado que nadie ha recogido: nombre → { r, listo }
const nombre = (tarea, datos) => tarea + (datos.N || '');
const empezar = (tarea, datos) => (local ||= taller())[tarea](datos);
/** La misma tarea, en el acto y en este hilo. */
export const aqui = (tarea, datos) => { const r = empezar(tarea, datos); return r.next ? deGolpe(r) : r; };

function abrir() {
  while (!hilo && !roto) try {
    const url = DIRECCIONES[direccion](`const T=(${taller})();onmessage=e=>{const{id,tarea,datos}=e.data,t=[];let r=T[tarea](datos);if(r.next)for(let p;;)if((p=r.next()).done){r=p.value;break}for(const v of Object.values(r))for(const q of Array.isArray(v)?v:[v])if(q&&q.buffer)t.push(q.buffer);postMessage({id,r},t)};`);
    hilo = new Worker(url); if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    hilo.onmessage = e => { contesta = true; if (!esperan.length) quieto = 0; cerrar(e.data.id, e.data.r); };
    hilo.onerror = e => { e.preventDefault?.(); cerrarHilo(); descartar(); if (abrir()) for (const [id, { tarea, datos }] of encargos) mandar(id, tarea, datos); else ayudar(); };
  } catch { hilo = null; descartar(); }
  return hilo;
}
// esa dirección no vale: se prueba la siguiente, salvo que el hilo ya hubiera contestado y el fallo sea de una tarea
function descartar() { if (contesta || ++direccion >= DIRECCIONES.length) roto = true; }
const mandar = (id, tarea, datos) => hilo.postMessage({ id, tarea, datos });
function cerrarHilo() { try { hilo?.terminate(); } catch { /* ya estaba cerrado */ } hilo = null; }
function descansar() { clearTimeout(descanso); descanso = setTimeout(() => { if (!encargos.size) cerrarHilo(); }, aguanta); }
// cuenta tiempo de página despierta: si estaba parada, los mensajes del otro hilo están en la cola y no es que calle
function vigilar() {
  quieto = 0; if (reloj) return;
  reloj = setInterval(() => { if (!encargos.size) { clearInterval(reloj); reloj = 0; } else if ((quieto += TIC) >= (esperan.length ? PRISA : SILENCIO)) ayudar(); }, TIC * 1000);
}
function cerrar(id, r) {
  const q = encargos.get(id); if (!q) return;          // ya llegó por el otro lado
  encargos.delete(id);
  if (r) try { q.listo(r); } catch (e) { console.error(e); }
  if (encargos.size) return;
  descansar(); for (const f of esperan.splice(0)) f();
}
function* ayuda() {
  for (let id; (id = [...encargos.keys()].pop()) !== undefined; yield) {
    const { tarea, datos } = encargos.get(id); let r = null;
    try { r = empezar(tarea, datos); if (r.next) for (const g = r; encargos.has(id); yield) { const p = g.next(); if (p.done) { r = p.value; break; } } } catch (e) { console.error(e); r = null; }
    cerrar(id, r);
  }
}
function ayudar() { if (!ayudando) { ayudando = true; setTimeout(() => porPartes(ayuda(), 8).then(() => { ayudando = false; if (encargos.size) ayudar(); }), 0); } }

/** Encarga una tarea del taller y llama a `listo(resultado)` cuando esté, siempre más tarde. */
export function encargar(tarea, datos, listo) {
  const p = previas.get(nombre(tarea, datos)), id = ++numero;
  if (p) {                                             // ya estaba pedida: o ha llegado, o está al caer
    previas.delete(nombre(tarea, datos)); if (!p.r) { p.listo = listo; return; }
    encargos.set(id, { tarea, datos, listo }); Promise.resolve().then(() => cerrar(id, p.r)); return;
  }
  clearTimeout(descanso); encargos.set(id, { tarea, datos, listo });
  if (typeof Worker === 'undefined') roto = true;
  if (!abrir()) return ayudar();
  mandar(id, tarea, datos); vigilar();
}
/** Se cumple cuando no queda ningún encargo a medias. */
export const alDia = () => new Promise(ok => { aguanta = 8000; if (encargos.size) { esperan.push(ok); quieto = 0; } else { if (hilo) descansar(); ok(); } });
/**
 * Para la nave, nada más abrirse la página y antes de pedir el primer sombreador: abre el otro hilo y encarga lo que no depende de la sala. La sala lo
 * recoge al construirse. El hilo no se cierra hasta que ella acabe, o al minuto.
 */
export function adelantar({ calidad = 'alta' } = {}) {
  if (numero) return; aguanta = 60000;
  for (const [tarea, datos] of [['plasma', { N: calidad === 'baja' ? 48 : 64 }], ['liquidos', {}], ['metal', {}], ['desgaste', {}]]) {
    const p = { r: null, listo: null };
    encargar(tarea, datos, r => { if (p.listo) p.listo(r); else p.r = r; }); previas.set(nombre(tarea, datos), p);
  }
}
