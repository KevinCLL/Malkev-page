
/* ---------------------------------------------------------------------
   Campo de alturas: la forma del terreno en metros (y = 0 es el nivel del
   líquido). Es la única fuente de verdad: la usan las mallas del LOD, la
   colocación de flora/fauna y las colisiones del jugador.
   --------------------------------------------------------------------- */
const ARQ_ID = { rocoso: 0, desierto: 1, oceano: 2, archipielago: 3, vergel: 4, tundra: 5, pantano: 6, volcan: 7, hielo: 8, cristal: 9, hongos: 10, nubes: 11 };

function crearCampo(P) {
  const N = crearRuido(P.seed + '|terreno');
  const NB = crearRuido(P.seed + '|bioma');
  const rng = makeRng(P.seed, 'campo');
  const arq = P.arq;
  const R = P.relieve, G = P.rug;
  const ang = rng.range(0, TAU), ca = Math.cos(ang), sa = Math.sin(ang); // dirección del viento dominante (dunas)
  const duneL = rng.range(55, 110), duneA = lerp(5, 16, R);
  const montEsc = rng.range(900, 1500), montAmp = lerp(90, 560, R);
  const colAmp = lerp(14, 70, R), colEsc = rng.range(320, 520);
  const craterDens = arq === 'rocoso' ? rng.range(0.45, 0.8) : arq === 'hielo' ? 0.15 : arq === 'cristal' ? 0.25 : 0;
  let ox = rng.range(-40000, 40000), oz = rng.range(-40000, 40000); // zona del mundo (se ajusta al elegir el sitio)
  let off = 0; // desplazamiento vertical para que el nivel del líquido sea y = 0

  function crater(x, z, celda, prof, sal) {
    const w = N.worley(x / celda, z / celda, sal, 0.9);
    if (w.id > craterDens) return 0;
    const rad = 0.18 + 0.22 * fract(w.id * 7.31);
    const r = w.d1 / rad;
    if (r > 1.7) return 0;
    const bowl = r < 1 ? r * r - 1 : 0;
    const rim = Math.exp(-((r - 1) * (r - 1)) / 0.045) * 0.32;
    const pico = celda > 300 && fract(w.id * 3.7) > 0.5 ? Math.exp(-(r * r) / 0.02) * 0.35 : 0;
    return prof * (0.4 + fract(w.id * 13.1)) * (bowl + rim + pico) * smooth(1.7, 1.2, r);
  }

  // Mundos con geometría propia: escalones, facetas, casillas, hexágonos…
  const E = P.estilo;
  function facetas(x, z, T) { // malla triangular gruesa: caras planas y aristas vivas
    const i = Math.floor(x / T), j = Math.floor(z / T), u = x / T - i, v = z / T - j, a = crudo0(i * T, j * T), d = crudo0((i + 1) * T, (j + 1) * T);
    if (hash2(i, j, 71) > 0.5) return u > v ? a + u * (crudo0((i + 1) * T, j * T) - a) + v * (d - crudo0((i + 1) * T, j * T)) : a + v * (crudo0(i * T, (j + 1) * T) - a) + u * (d - crudo0(i * T, (j + 1) * T));
    const b = crudo0((i + 1) * T, j * T), c = crudo0(i * T, (j + 1) * T); return u + v < 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
  }
  function crudo(x, z) {
    switch (E) {
      case 'pixel': { const B = 2; return Math.round(crudo0(Math.floor(x / B + 1e-4) * B + 1, Math.floor(z / B + 1e-4) * B + 1)); }
      case 'tablero': { const cx = Math.floor(x / 24 + 1e-4), cz = Math.floor(z / 24 + 1e-4), X = cx * 24 + 12 + ox, Z = cz * 24 + 12 + oz, d = Math.hypot(cx, cz) * 24; return Math.round(N.fbm(X / 620, Z / 620, 3) * 9) * 0.5 + Math.round(smooth(520, 2600, d) * Math.pow(N.ridged(X / 1500, Z / 1500, 4), 1.6) * 46) * 7; }
      case 'ciudad': return N.fbm((x + ox) / 1500, (z + oz) / 1500, 2) * 14 * (0.3 + R) + smooth(2400, 6500, Math.hypot(x, z)) * 60 * N.fbm((x + ox) / 1900, (z + oz) / 1900, 3);
      case 'maquina': { const L = 16, ci = Math.floor(x / L + 1e-4), cj = Math.floor(z / L + 1e-4), base = crudo0(ci * L + 8, cj * L + 8), u = Math.abs(x / L - ci - 0.5), v = Math.abs(z / L - cj - 0.5); return Math.round(base / 2) * 2 + Math.floor(hash2(ci, cj, 5) * 3) * 0.5 - (Math.max(u, v) > 0.47 ? 0.45 : 0); }
      case 'papel': return facetas(x, z, 17);
      case 'diamante': return facetas(x, z, 11);
      case 'hexa': { const a = 2.9, q = (x * 0.57735 - z / 3) / a, r = z * 2 / 3 / a; let rx = Math.round(q), rz = Math.round(r), ry = Math.round(-q - r); const dx = Math.abs(rx - q), dz = Math.abs(rz - r), dy = Math.abs(ry + q + r); if (dx > dy && dx > dz) rx = -ry - rz; else if (dz >= dy) rz = -rx - ry; const cx = a * 1.73205 * (rx + rz / 2), cz = a * 1.5 * rz; return Math.round((crudo0(cx, cz) + hash2(rx, rz, 9) * 1.5) / 0.45) * 0.45; }
      case 'ondas': return crudo0(x, z) * 0.55 + (1 - smooth(0, 0.30, Math.abs(chladni(x, z)))) * 1.1;
      default: if (arq === 'cristal') { const f = facetas(x, z, 13); return lerp(crudo0(x, z), f, 0.86); } return crudo0(x, z);
    }
  }
  const chladni = (x, z) => Math.sin(x * 0.11) * Math.sin(z * 0.073) + Math.sin(x * 0.047 + 1) * Math.sin(z * 0.131 + 2);
  // Forma cruda por arquetipo (sin plataforma ni cuevas)
  function crudo0(x, z) {
    x += ox; z += oz;
    // deformación del dominio (formas menos "ruido")
    const wx = N.n2(x * 0.0011 + 3.1, z * 0.0011 - 7.2) * 140, wz = N.n2(x * 0.0011 - 11.4, z * 0.0011 + 5.3) * 140;
    const X = x + wx, Z = z + wz;
    const C = N.fbm(X / 2600, Z / 2600, 3); // continentalidad
    const det = (N.fbm(x / 38, z / 38, 3) * 2.2 + N.n2(x / 8.5, z / 8.5) * 0.35) * G;
    let h = 0;
    switch (arq) {
      case 'oceano': case 'archipielago': {
        const isl = N.fbm(X / (arq === 'oceano' ? 1700 : 1100), Z / (arq === 'oceano' ? 1700 : 1100), 4);
        h = C * 50 + isl * (arq === 'oceano' ? 120 : 90);
        const m = N.ridged(X / montEsc, Z / montEsc, 5);
        h += Math.pow(m, 2.2) * montAmp * 0.45 * smooth(-0.1, 0.5, isl + C * 0.5);
        h += N.fbm(X / colEsc, Z / colEsc, 4) * colAmp * 0.6 + det;
        break;
      }
      case 'desierto': {
        h = C * 45 + N.fbm(X / 700, Z / 700, 4) * 34 * R;
        const u = x * ca + z * sa;
        const fase = u / duneL * Math.PI + N.n2(x / 260, z / 260) * 2.4 + N.n2(x / 90, z / 90) * 0.5;
        const duna = Math.pow(1 - Math.abs(Math.sin(fase)), 1.4);
        const campoDunas = smooth(-0.25, 0.4, N.fbm(X / 1000, Z / 1000, 2));
        h += duna * duneA * campoDunas;
        const mesa = N.fbm(X / 1500 + 9, Z / 1500 - 4, 3);
        const meseta = smooth(0.22, 0.27, mesa + N.n2(x / 60, z / 60) * 0.012);
        h += meseta * lerp(30, 95, R) * (1 - campoDunas * 0.6);
        h += Math.pow(N.ridged(X / montEsc, Z / montEsc, 5), 2.5) * montAmp * 0.35 * smooth(0.2, 0.6, C);
        h += det * 0.7;
        break;
      }
      case 'volcan': {
        h = C * 70 + N.fbm(X / 650, Z / 650, 4) * 45 * R;
        const w = N.worley(X / 2100, Z / 2100, 91, 0.8);
        const r = w.d1 / 0.5;
        if (r < 1) {
          const alt = lerp(180, 520, R) * (0.5 + w.id);
          h += Math.pow(1 - r, 1.6) * alt;
          if (r < 0.09) h -= (1 - r / 0.09) * alt * 0.18;
        }
        const canal = 1 - Math.abs(N.n2(X / 330, Z / 330));
        h -= smooth(0.9, 0.985, canal) * 7;
        h += Math.pow(N.ridged(X / 260, Z / 260, 3), 3) * 9 * G + det * 1.2;
        break;
      }
      case 'hielo': {
        h = C * 60 * R + N.fbm(X / 900, Z / 900, 4) * 40 * R;
        h += Math.pow(N.ridged(X / 320, Z / 320, 4, 2, 0.5, 3), 3.5) * 32 * R;
        h += Math.pow(N.ridged(X / montEsc, Z / montEsc, 5), 2.4) * montAmp * 0.6 * smooth(0.0, 0.6, C);
        const grieta = Math.abs(N.n2(X / 140, Z / 140));
        h -= smooth(0.26, 0.02, grieta) * 4.2 * smooth(-0.2, 0.3, C); // más ancha que las celdas de la malla: si no, el borde sale en dientes de sierra
        if (craterDens) h += crater(x, z, 420, 28, 5);
        h += det * 0.5;
        break;
      }
      case 'tundra': {
        h = C * 55 + N.fbm(X / 600, Z / 600, 5) * 38 * R;
        h += Math.pow(N.ridged(X / montEsc, Z / montEsc, 5), 2.3) * montAmp * 0.5 * smooth(0.15, 0.7, C);
        const pol = N.worley(x / 7, z / 7, 33, 0.8);
        h -= smooth(0.12, 0.0, pol.d2 - pol.d1) * 0.35;
        h += det * 0.7;
        break;
      }
      case 'pantano': {
        h = C * 6 + N.fbm(X / 260, Z / 260, 4) * 3.2 + N.fbm(x / 55, z / 55, 3) * 1.1;
        h += Math.max(0, N.fbm(X / 900, Z / 900, 3) - 0.25) * 60 * R;
        h += det * 0.25;
        break;
      }
      case 'nubes': {
        h = N.fbm(x / 420, z / 420, 4) * 26 + N.billow(x / 140, z / 140, 3) * 14 - 70;
        return h;
      }
      case 'rocoso': case 'cristal': {
        h = C * 90 * R + N.fbm(X / 700, Z / 700, 5) * 45 * R;
        h += Math.pow(N.ridged(X / montEsc, Z / montEsc, 6), 2.2) * montAmp * smooth(-0.1, 0.6, C);
        if (craterDens) h += crater(x, z, 900, 70, 1) + crater(x, z, 230, 16, 2) + crater(x, z, 60, 3.5, 3);
        h += det * 1.3 + Math.pow(N.ridged(x / 45, z / 45, 2), 4) * 2.5 * G;
        break;
      }
      default: { // vergel, hongos
        h = C * 70 + N.fbm(X / colEsc, Z / colEsc, 5) * colAmp;
        const m = N.ridged(X / montEsc, Z / montEsc, 6);
        h += Math.pow(m, 2.0) * montAmp * smooth(0.05, 0.65, C);
        h += det;
      }
    }
    return h;
  }

  /* --- nivel del líquido: el cuantil del terreno que queda por debajo --- */
  const liq = P.liquido;
  const fraccion = liq ? liq.nivel * ({ vergel: 0.75, hongos: 0.7, tundra: 0.6, desierto: 0.45, hielo: 0.8, volcan: 0.8, rocoso: 0.6, cristal: 0.6 }[arq] ?? 1) : 0;
  function cuantil(frac) {
    const vals = [], r = makeRng(P.seed, 'cuantil');
    for (let i = 0; i < 700; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 4500; vals.push(crudo(Math.cos(a) * d, Math.sin(a) * d)); }
    vals.sort((a, b) => a - b);
    return { q: vals[Math.floor(clamp(frac, 0, 0.98) * (vals.length - 1))], min: vals[0], max: vals[vals.length - 1], med: vals[vals.length >> 1] };
  }

  /* --- sitio de aterrizaje: buscar un lugar llano, seco y con vistas --- */
  const hayLiq = !!liq && arq !== 'nubes';
  let est = cuantil(fraccion);
  off = hayLiq ? est.q : est.med;
  const H0 = (x, z) => crudo(x, z) - off;
  let mejor = null;
  {
    const r = makeRng(P.seed, 'sitio');
    for (let i = 0; i < 90; i++) {
      const a = r() * TAU, d = i === 0 ? 0 : Math.sqrt(r()) * 4200;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      const h = H0(x, z);
      const e = 9;
      const sx = H0(x + e, z) - H0(x - e, z), sz = H0(x, z + e) - H0(x, z - e);
      const pend = Math.hypot(sx, sz) / (2 * e);
      let s = -pend * 60 + r() * 2;
      const margen = liq?.tipo === 'lava' ? 6 : 2.5;
      if (hayLiq && liq.tipo !== 'hielo' && h < margen) s -= 50 + (margen - h) * 4;
      // vistas: agua cerca (pero no encima) y algo de relieve alrededor
      if (hayLiq) {
        let agua = 0;
        for (let k = 0; k < 8; k++) { const b = k / 8 * TAU; if (H0(x + Math.cos(b) * 260, z + Math.sin(b) * 260) < 0) agua++; }
        s += agua > 0 && agua < 6 ? 6 : 0;
      }
      let rel = 0;
      for (let k = 0; k < 6; k++) { const b = k / 6 * TAU; rel = Math.max(rel, H0(x + Math.cos(b) * 900, z + Math.sin(b) * 900) - h); }
      s += clamp(rel / 60, 0, 3);
      if (arq === 'pantano') s -= Math.abs(h - 1.2) * 3;
      if (!mejor || s > mejor.s) mejor = { s, x, z, h };
    }
  }
  ox += mejor.x; oz += mejor.z;
  const H1 = (x, z) => crudo(x, z) - off;
  est = { min: est.min - off, max: est.max - off };

  /* --- plataforma de aterrizaje en el origen --- */
  const padR = 34;
  let padY = H1(0, 0);
  const margenPad = liq?.tipo === 'lava' ? 7 : 2.6;
  const islaExtra = hayLiq && liq.tipo !== 'hielo' && padY < margenPad ? margenPad - padY + 0.4 : 0;
  if (arq === 'nubes') padY = 0;
  else padY = Math.max(padY, !hayLiq ? -1e9 : liq.tipo === 'hielo' ? 0.35 : margenPad); // también sobre el hielo: si quedaba debajo, no se podía volver a subir a la nave
  // promedio de la zona para que la plataforma no quede en un pozo ni en un pico
  if (arq !== 'nubes') {
    let acc = 0, n = 0;
    for (let k = 0; k < 12; k++) { const b = k / 12 * TAU; acc += H1(Math.cos(b) * padR, Math.sin(b) * padR) + islaExtra; n++; }
    padY = Math.max(padY, lerp(padY, acc / n, 0.5));
  }

  const lomas = []; // cerros que levanta el módulo de cuevas donde el terreno es demasiado llano: { x, z, r, h }
  const cuevas = []; // las añade el módulo de cuevas: { corredor: { x0,z0,dx,dz,largo,ancho,suelo0,suelo1 } }

  function altura(x, z) {
    if (arq === 'nubes') return crudo(x, z);
    let h = H1(x, z);
    const d = Math.hypot(x, z);
    if (islaExtra > 0) h += islaExtra * (1 - smooth(padR, padR + 380, d));
    if (d < padR + 60) h = lerp(padY, h, smooth(padR + 4, padR + 60, d));
    for (let i = 0; i < lomas.length; i++) { const l = lomas[i], q = Math.hypot(x - l.x, z - l.z) + N.n2(x / 34, z / 34) * 7; if (q < l.r) { const w = smooth(l.r, l.r * 0.42, q); h = Math.max(h, lerp(h, l.h + N.n2(x / 21 + 7, z / 21) * 1.7 + N.n2(x / 6.5, z / 6.5 - 4) * 0.35, w)); } }
    for (let i = 0; i < cuevas.length; i++) {
      const c = cuevas[i].corredor; if (!c) continue;
      const rx = x - c.x0, rz = z - c.z0;
      const u = rx * c.dx + rz * c.dz, v = -rx * c.dz + rz * c.dx;
      if (u < -c.largo - 8 || u > 3.1 || Math.abs(v) > c.ancho + 8) continue;
      const k = clamp((u + c.largo) / c.largo, 0, 1);
      const suelo = lerp(c.suelo1, c.suelo0, k);
      const wv = smooth(c.ancho + 6, c.ancho, Math.abs(v)) * smooth(-c.largo - 8, -c.largo + 2, u) * smooth(3.1, 1.4, u);
      if (h > suelo) h = lerp(h, suelo, wv);
    }
    return h;
  }

  /** Atributos de bioma: x humedad, y variante, z rasgo del arquetipo, w cueva cercana. */
  function bio(x, z, out) {
    const X = x + ox, Z = z + oz;
    out[0] = clamp(0.5 + 0.62 * NB.fbm(X / 850, Z / 850, 3), 0, 1);
    out[1] = clamp(0.5 + 0.6 * NB.n2(X / 150, Z / 150), 0, 1);
    let f = 0;
    if (arq === 'desierto') f = smooth(-0.42, -0.5, N.fbm((X + N.n2(X * 0.0011 + 3.1, Z * 0.0011 - 7.2) * 140) / 2600, (Z + N.n2(X * 0.0011 - 11.4, Z * 0.0011 + 5.3) * 140) / 2600, 3));
    else if (arq === 'vergel' || arq === 'hongos' || arq === 'oceano' || arq === 'archipielago') f = smooth(0.35, 0.65, NB.n2(X / 70 + 4, Z / 70 - 2));
    else if (arq === 'volcan') f = smooth(0.92, 0.99, 1 - Math.abs(N.n2(X / 330, Z / 330)));
    else f = smooth(0.3, 0.7, NB.n2(X / 90, Z / 90));
    out[2] = f;
    out[3] = 0;
    for (let i = 0; i < cuevas.length; i++) { const c = cuevas[i]; if (Math.hypot(x - c.cx, z - c.cz) < c.radio) { out[3] = 1; break; } }
    return out;
  }

  // altura exacta de la malla más fina (rejilla de `paso` m, diagonal (i,j)-(i+1,j+1))
  let pasoFino = 0.5;
  const cacheCelda = { i: 1e9, j: 1e9, h00: 0, h10: 0, h01: 0, h11: 0 };
  function suelo(x, z) {
    const p = pasoFino;
    const i = Math.floor(x / p), j = Math.floor(z / p);
    const c = cacheCelda;
    if (c.i !== i || c.j !== j) {
      c.i = i; c.j = j;
      c.h00 = altura(i * p, j * p); c.h10 = altura((i + 1) * p, j * p);
      c.h01 = altura(i * p, (j + 1) * p); c.h11 = altura((i + 1) * p, (j + 1) * p);
    }
    const u = x / p - i, v = z / p - j;
    return u > v ? c.h00 + u * (c.h10 - c.h00) + v * (c.h11 - c.h10) : c.h00 + u * (c.h11 - c.h01) + v * (c.h01 - c.h00);
  }
  /** Sitios sin hierba por una cueva: el sendero de entrada y el borde de la sima. */
  function vetado(x, z) {
    for (const c of cuevas) { if (Math.hypot(x - c.cx, z - c.cz) < c.boca) return true; const k = c.corredor; if (!k) continue; const rx = x - k.x0, rz = z - k.z0, u = rx * k.dx + rz * k.dz, v = -rx * k.dz + rz * k.dx; if (u > -k.largo * 0.85 && u < 3.2 && Math.abs(v) < k.ancho - (u < -1 ? 1.3 : 0)) return true; }
    return false;
  }
  function invalidarCache() { cacheCelda.i = 1e9; }
  function normal(x, z, out, e = 0.6) {
    const hx = altura(x + e, z) - altura(x - e, z), hz = altura(x, z + e) - altura(x, z - e);
    out.set(-hx / (2 * e), 1, -hz / (2 * e)).normalize();
    return out;
  }
  function pendiente(x, z, e = 1.2) {
    const hx = altura(x + e, z) - altura(x - e, z), hz = altura(x, z + e) - altura(x, z - e);
    return Math.hypot(hx, hz) / (2 * e);
  }

  // nivel de nieve: depende de la temperatura y del relieve
  const rango = Math.max(60, est.max - Math.max(0, est.min));
  const nieve = E && E !== 'metal' ? (E === 'pixel' ? rango * 0.45 : 1e5) : arq === 'hielo' ? -1e4 : arq === 'nubes' ? 1e5 : P.temperatura < -25 ? -1e4 : P.temperatura < -5 ? rango * 0.2 : P.temperatura > 35 ? 1e5 : lerp(rango * 0.35, rango * 1.2, smooth(-5, 30, P.temperatura));

  return {
    arq, arqId: ARQ_ID[arq] ?? 0, altura, bio, vetado, suelo, normal, pendiente, invalidarCache,
    get pasoFino() { return pasoFino; }, set pasoFino(v) { pasoFino = v; invalidarCache(); },
    nivelLiquido: hayLiq ? 0 : (arq === 'nubes' ? -1e5 : -1e5), liquido: hayLiq ? liq : null,
    hMin: est.min, hMax: est.max, nieve,
    pad: { x: 0, z: 0, y: padY, r: padR, cubierta: arq === 'nubes' ? 26 : 13 }, cuevas, lomas, viento: { x: ca, z: sa },
    ruido: N, ruidoBioma: NB, offset: () => ({ ox, oz }),
  };
}
