// fenomenos.js · Eclipses, sombras, puntos de Lagrange y mareas (JS puro, sin dependencias)
//
// Unidades: UA, días, masas solares (M☉) y radianes, salvo que se diga otra cosa.
// Los vectores son indexables [x, y, z]; casi todas las funciones admiten un `out` final
// para no crear objetos en los bucles.
//
//   fraccionOcultada(rs, ro, d, u)     fracción del flujo estelar tapada (con oscurecimiento al limbo)
//   claseEclipse(rs, ro, d)            'ninguno' | 'parcial' | 'anular' | 'total'
//   eclipseDesde(obs, S, Rs, O, Ro)    lo que ve un observador: tamaños, separación, fracción y clase
//   conoSombra(S, Rs, O, Ro)           umbra y penumbra de un cuerpo
//   radiosSombra(x, D, Rs, Ro)         radios de umbra y penumbra a una distancia x por detrás
//   regionSombra(p, S, Rs, O, Ro)      'umbra' | 'antumbra' | 'penumbra' | 'luz'
//   buscarEclipses({ ... })            eclipses en una ventana de tiempo, de sicigia en sicigia
//   lagrangeColineales(mu)             L1, L2 y L3 en unidades de la separación
//   puntosLagrange(m1, r1, v1, ...)    L1..L5 con posición y velocidad
//   radioHill, radioSOI, limiteRoche   radios característicos
//   separacionHill(m1, a1, m2, a2, M)  separación entre dos órbitas en radios de Hill mutuos
//   mareas({ ... })                    abultamiento, calentamiento y tiempo de acoplamiento

const G_UA = 2.9591220828559115e-4; // UA³ / (M☉ · día²)
const G_SI = 6.6743e-11;
const MSOL_KG = 1.98847e30;
const UA_M = 149597870700;
const DIA_S = 86400;
const ANIO_S = 365.25 * DIA_S;
const TAU = Math.PI * 2;

const lim = (x, a, b) => (x < a ? a : x > b ? b : x);

/* ================================================================== */
/*  Eclipses: geometría de los discos                                   */
/* ================================================================== */

/** Coeficiente de oscurecimiento al limbo lineal por defecto, I(μ) = 1 − u(1 − μ). */
export const OSCURECIMIENTO_LIMBO = 0.6;

// Nodos de Gauss-Legendre en φ ∈ (0, π). Con s = m − h·cos φ las raíces cuadradas de los bordes
// desaparecen y el integrando es suave: con 20 nodos sobra para 1e-6.
const N_NODOS = 20;
const COSF = new Float64Array(N_NODOS), PESOF = new Float64Array(N_NODOS); // cos φ y peso·sen φ
for (let k = 0; k < N_NODOS; k++) {
  let x = Math.cos((Math.PI * (k + 0.75)) / (N_NODOS + 0.5)), d = 1;
  for (let it = 0; it < 50; it++) {
    let p0 = 1, p1 = x;
    for (let n = 2; n <= N_NODOS; n++) { const p2 = ((2 * n - 1) * x * p1 - (n - 1) * p0) / n; p0 = p1; p1 = p2; }
    d = (N_NODOS * (x * p1 - p0)) / (x * x - 1);
    const dx = p1 / d; x -= dx;
    if (Math.abs(dx) < 1e-15) break;
  }
  const f = 0.5 * Math.PI * (1 + x);
  COSF[k] = Math.cos(f);
  PESOF[k] = (0.5 * Math.PI * 2) / ((1 - x * x) * d * d) * Math.sin(f);
}

/**
 * Fracción (0..1) del flujo de un disco estelar de radio angular `rs`, con oscurecimiento al
 * limbo lineal `u`, que tapa un disco opaco de radio `ro` con el centro a una distancia `d`.
 */
export function fraccionOcultada(rs, ro, d, u = OSCURECIMIENTO_LIMBO) {
  if (!(rs > 0) || !(ro > 0)) return 0;
  const p = ro / rs, z = Math.abs(d) / rs; // en radios de la estrella
  if (z >= 1 + p) return 0;
  if (p >= 1 + z) return 1;
  const total = 1 - u / 3; // flujo del disco entero / π
  // Parte central tapada del todo (s < p − z)
  let F = 0;
  const s0 = p - z;
  if (s0 > 0) {
    const c = 1 - s0 * s0;
    F = (1 - u) * s0 * s0 + (2 * u / 3) * (1 - c * Math.sqrt(c));
  }
  // Coronas tapadas en parte: |p − z| < s < min(1, p + z)
  const a = Math.abs(p - z), b = Math.min(1, p + z);
  if (b > a && z > 0) {
    const m = 0.5 * (a + b), h = 0.5 * (b - a);
    let suma = 0;
    for (let k = 0; k < N_NODOS; k++) {
      const s = m - h * COSF[k];
      if (s <= 0) continue;
      const c = (s * s + z * z - p * p) / (2 * s * z);
      const ang = c >= 1 ? 0 : c <= -1 ? Math.PI : Math.acos(c);
      const mu2 = 1 - s * s;
      suma += (1 - u + u * (mu2 > 0 ? Math.sqrt(mu2) : 0)) * s * ang * PESOF[k];
    }
    F += (2 * suma * h) / Math.PI; // (1/π)·∫ 2·ang·I·s ds, con ds = h·sen φ dφ
  }
  return lim(F / total, 0, 1);
}

/** Clase geométrica del eclipse según los radios angulares y la separación. */
export function claseEclipse(rs, ro, d) {
  if (!(rs > 0) || !(ro > 0) || d >= rs + ro) return 'ninguno';
  if (ro >= rs && d <= ro - rs) return 'total';
  if (ro < rs && d <= rs - ro) return 'anular';
  return 'parcial';
}

/**
 * Lo que ve un observador en `obs`: ¿tapa `ocultador` (radio Ro) a `estrella` (radio Rs)?
 * Devuelve { fraccion, clase, rs, ro, sep, magnitud }: ángulos en radianes y `magnitud` =
 * fracción del diámetro de la estrella cubierta (más de 1 en un eclipse total holgado).
 */
export function eclipseDesde(obs, estrella, Rs, ocultador, Ro, u = OSCURECIMIENTO_LIMBO, out = {}) {
  const sx = estrella[0] - obs[0], sy = estrella[1] - obs[1], sz = estrella[2] - obs[2];
  const ox = ocultador[0] - obs[0], oy = ocultador[1] - obs[1], oz = ocultador[2] - obs[2];
  const ds2 = sx * sx + sy * sy + sz * sz, do2 = ox * ox + oy * oy + oz * oz;
  out.fraccion = 0; out.clase = 'ninguno'; out.magnitud = 0; out.rs = 0; out.ro = 0; out.sep = Math.PI;
  if (!(ds2 > 0) || !(do2 > 0)) return out;
  const ds = Math.sqrt(ds2), dO = Math.sqrt(do2);
  const rs = Math.asin(Math.min(1, Rs / ds)), ro = Math.asin(Math.min(1, Ro / dO));
  out.rs = rs; out.ro = ro;
  const punto = sx * ox + sy * oy + sz * oz;
  const cx = sy * oz - sz * oy, cy = sz * ox - sx * oz, cz = sx * oy - sy * ox;
  const sep = Math.atan2(Math.sqrt(cx * cx + cy * cy + cz * cz), punto);
  out.sep = sep;
  if (dO >= ds || sep >= rs + ro) return out; // detrás de la estrella, o no llegan a tocarse
  out.fraccion = fraccionOcultada(rs, ro, sep, u);
  out.clase = claseEclipse(rs, ro, sep);
  out.magnitud = Math.max(0, (rs + ro - sep) / (2 * rs));
  return out;
}

/* ================================================================== */
/*  Conos de sombra                                                     */
/* ================================================================== */

/**
 * Cono de sombra de un ocultador. `longitudUmbra` es la distancia desde el centro del ocultador
 * al vértice de la umbra (Infinity si la estrella es más pequeña que él: la umbra se abre).
 */
export function conoSombra(estrella, Rs, ocultador, Ro, out = {}) {
  const x = ocultador[0] - estrella[0], y = ocultador[1] - estrella[1], z = ocultador[2] - estrella[2];
  const D = Math.sqrt(x * x + y * y + z * z) || 1e-300;
  const e = out.eje || (out.eje = [0, 0, 0]);
  e[0] = x / D; e[1] = y / D; e[2] = z / D;
  const L = Rs > Ro ? (Ro * D) / (Rs - Ro) : Infinity;
  const lejos = Number.isFinite(L) ? L : D * 1e3;
  const v = out.vertice || (out.vertice = [0, 0, 0]);
  v[0] = ocultador[0] + e[0] * lejos; v[1] = ocultador[1] + e[1] * lejos; v[2] = ocultador[2] + e[2] * lejos;
  out.distancia = D;
  out.longitudUmbra = L;
  out.semiAnguloUmbra = Math.asin(lim((Rs - Ro) / D, -1, 1)); // negativo si la umbra se abre
  out.semiAnguloPenumbra = Math.asin(lim((Rs + Ro) / D, -1, 1));
  return out;
}

/** Radios de la umbra (negativo = antumbra) y la penumbra a una distancia x por detrás del ocultador. */
export function radiosSombra(x, D, Rs, Ro, out = {}) {
  out.umbra = Ro - (x * (Rs - Ro)) / D;
  out.penumbra = Ro + (x * (Rs + Ro)) / D;
  return out;
}

const _reg = {};
/** Zona de la sombra en la que está el punto p y fracción de luz que le falta. */
export function regionSombra(p, estrella, Rs, ocultador, Ro, u = OSCURECIMIENTO_LIMBO) {
  const q = eclipseDesde(p, estrella, Rs, ocultador, Ro, u, _reg);
  const region = q.clase === 'total' ? 'umbra' : q.clase === 'anular' ? 'antumbra' : q.clase === 'parcial' ? 'penumbra' : 'luz';
  return { region, fraccion: q.fraccion };
}

/**
 * Punto de la superficie del receptor (centro P, radio Rp) donde el eclipse es más profundo:
 * donde el eje de la sombra entra en la esfera o, si pasa de largo, el punto más cercano al eje.
 */
export function puntoSubsombra(estrella, ocultador, P, Rp, out = [0, 0, 0]) {
  let ax = ocultador[0] - estrella[0], ay = ocultador[1] - estrella[1], az = ocultador[2] - estrella[2];
  const D = Math.sqrt(ax * ax + ay * ay + az * az) || 1e-300;
  ax /= D; ay /= D; az /= D;
  const dx = P[0] - ocultador[0], dy = P[1] - ocultador[1], dz = P[2] - ocultador[2];
  const x = dx * ax + dy * ay + dz * az;
  const px = dx - ax * x, py = dy - ay * x, pz = dz - az * x; // del eje al centro del receptor
  const rho = Math.sqrt(px * px + py * py + pz * pz);
  if (rho >= Rp) {
    const f = Rp / (rho || 1);
    out[0] = P[0] - px * f; out[1] = P[1] - py * f; out[2] = P[2] - pz * f;
  } else {
    const h = Math.sqrt(Rp * Rp - rho * rho); // cara que mira a la estrella
    out[0] = P[0] - px - ax * h; out[1] = P[1] - py - ay * h; out[2] = P[2] - pz - az * h;
  }
  return out;
}

/* ================================================================== */
/*  Búsqueda de eclipses en el tiempo                                   */
/* ================================================================== */

const MINUTO = 1 / 1440;

/**
 * Eclipses entre `desde` y `hasta`, ordenados por inicio.
 *   posicion(id, t, out)  posición (UA) de un cuerpo en cualquier instante
 *   candidatos            [{ tipo, estrella, Rs, ocultador, Ro, receptor, Rr, periodo?, paso? }]
 *
 * Trabaja en el plano perpendicular a la línea estrella–ocultador: el receptor cruza la sombra casi
 * en línea recta, así que con su posición y su velocidad se sabe cuándo pasará más cerca y a qué
 * distancia. Con `periodo` (sinódico, en días) salta de una sicigia a la siguiente y las que no
 * producen eclipse cuestan solo un par de evaluaciones; sin él, explora con `paso`.
 *
 * En los de tipo 'solar' (la sombra de una luna sobre su planeta) cuenta el planeta entero: el eclipse
 * existe si la penumbra toca su disco. En el resto se mira desde el centro del receptor.
 */
export function buscarEclipses(o) { let x; const g = buscarEclipsesPorPartes(o); do x = g.next(); while (!x.done); return x.value; }

/** La misma búsqueda como generador: cede el paso tras cada sicigia, para repartirla entre fotogramas. */
export function* buscarEclipsesPorPartes({ posicion, candidatos, desde, hasta, maxEventos = 50, u = OSCURECIMIENTO_LIMBO } = {}) {
  const S = [0, 0, 0], O = [0, 0, 0], R = [0, 0, 0], obs = [0, 0, 0];
  const res = [];
  const q = {};

  for (const c of candidatos) {
    const porSuperficie = c.tipo === 'solar';
    const Rr = porSuperficie ? (c.Rr || 0) : 0;

    // Desplazamiento perpendicular del receptor respecto al eje de la sombra (w) y holgura
    // h = distancia al eje − alcance de la penumbra. h < 0: hay eclipse.
    const w = [0, 0, 0];
    let x = 0, holgura = 0;
    const medir = (t) => {
      posicion(c.estrella, t, S); posicion(c.ocultador, t, O); posicion(c.receptor, t, R);
      let ax = O[0] - S[0], ay = O[1] - S[1], az = O[2] - S[2];
      const D = Math.sqrt(ax * ax + ay * ay + az * az) || 1e-300;
      ax /= D; ay /= D; az /= D;
      const dx = R[0] - O[0], dy = R[1] - O[1], dz = R[2] - O[2];
      x = dx * ax + dy * ay + dz * az;
      w[0] = dx - ax * x; w[1] = dy - ay * x; w[2] = dz - az * x;
      const rho = Math.sqrt(w[0] * w[0] + w[1] * w[1] + w[2] * w[2]);
      holgura = x > 0 ? rho - (c.Ro + (x * (c.Rs + c.Ro)) / D) - Rr : Math.max(rho, -x) + c.Ro;
      return holgura;
    };
    const verEclipse = (t) => {
      posicion(c.estrella, t, S); posicion(c.ocultador, t, O); posicion(c.receptor, t, R);
      const p = porSuperficie ? puntoSubsombra(S, O, R, c.Rr || 0, obs) : R;
      return eclipseDesde(p, S, c.Rs, O, c.Ro, u, q);
    };

    const P = c.periodo > 0 ? c.periodo : 0;
    const paso = c.paso > 0 ? c.paso : P > 0 ? P / 24 : (hasta - desde) / 400;

    // Afina el paso más cercano al eje a partir de t: recta en el plano de la sombra (2-4 vueltas).
    const w0 = [0, 0, 0];
    const centrar = (t, tope) => {
      let tc = t, hMin = Infinity;
      const dt = Math.min(P > 0 ? P * 1e-3 : paso * 0.02, 0.02);
      for (let it = 0; it < 7; it++) {
        medir(tc);
        if (x <= 0) return null; // el receptor está delante del ocultador
        w0[0] = w[0]; w0[1] = w[1]; w0[2] = w[2];
        const h0 = holgura, rho0 = Math.sqrt(w0[0] * w0[0] + w0[1] * w0[1] + w0[2] * w0[2]);
        medir(tc + dt);
        const vx = (w[0] - w0[0]) / dt, vy = (w[1] - w0[1]) / dt, vz = (w[2] - w0[2]) / dt;
        const v2 = vx * vx + vy * vy + vz * vz;
        if (!(v2 > 0)) return { t: tc, holgura: h0 };
        const salto = -(w0[0] * vx + w0[1] * vy + w0[2] * vz) / v2;
        // Distancia mínima prevista de la recta: si sobra mucho margen, no hay nada que afinar.
        const cruz2 = Math.max(0, rho0 * rho0 - (salto * salto) * v2);
        hMin = h0 - rho0 + Math.sqrt(cruz2);
        const s = lim(salto, -tope, tope);
        tc += s;
        if (it > 0 && hMin > 0.35 * Math.abs(rho0 - h0) + 1e-15) return { t: tc, holgura: hMin };
        if (Math.abs(s) < 0.2 * MINUTO) break;
      }
      return { t: tc, holgura: medir(tc) };
    };

    const registrar = (tm) => {
      // Bordes del eclipse: salir del centro hasta que haya luz y bisecar.
      const borde = (dir) => {
        let dt = Math.max(P > 0 ? P * 2e-3 : paso * 0.1, MINUTO), a = tm, b = tm;
        for (let k = 0; k < 60; k++) {
          b = tm + dir * dt;
          if (medir(b) > 0) break;
          a = b; dt *= 1.6;
          if (P > 0 && dt > P * 0.5) return b;
        }
        for (let k = 0; k < 40 && Math.abs(b - a) > 0.05 * MINUTO; k++) {
          const m = 0.5 * (a + b);
          if (medir(m) > 0) b = m; else a = m;
        }
        return 0.5 * (a + b);
      };
      const inicio = borde(-1), fin = borde(1);
      // Máximo de la fracción tapada (sección áurea dentro del eclipse)
      const g = (Math.sqrt(5) - 1) / 2;
      let a = inicio, b = fin, t1 = b - g * (b - a), t2 = a + g * (b - a);
      const val = (t) => { const e = verEclipse(t); return e.fraccion + 1e-6 * e.magnitud - 1e-9 * e.sep; };
      let f1 = val(t1), f2 = val(t2);
      for (let k = 0; k < 40 && b - a > 0.1 * MINUTO; k++) {
        if (f1 < f2) { a = t1; t1 = t2; f1 = f2; t2 = a + g * (b - a); f2 = val(t2); } else { b = t2; t2 = t1; f2 = f1; t1 = b - g * (b - a); f1 = val(t1); }
      }
      let maximo = 0.5 * (a + b);
      if (val(tm) > val(maximo)) maximo = tm; // meseta de un eclipse total: mejor el centro
      const e = verEclipse(maximo);
      if (!(e.fraccion > 1e-7)) return;
      res.push({
        tipo: c.tipo, clase: e.clase, estrella: c.estrella, ocultador: c.ocultador, receptor: c.receptor,
        inicio, maximo, fin, fraccionMax: e.fraccion, magnitudMax: e.magnitud,
      });
    };

    let mios = 0, ultimo = -Infinity;
    const probar = (t, tope) => {
      const m = centrar(t, tope);
      if (!m) return null;
      if (m.holgura < 0 && m.t > ultimo + (P > 0 ? P * 0.4 : 2 * paso)) {
        const antes = res.length;
        registrar(m.t);
        if (res.length > antes) {
          const ev = res[res.length - 1];
          if (ev.fin < desde || ev.inicio > hasta) res.pop(); else mios++;
        }
        ultimo = m.t;
      }
      return m.t;
    };

    // Primera sicigia: el mínimo de la holgura en una vuelta (empezando un poco antes, por si el
    // eclipse ya está en marcha en `desde`)
    if (P > 0) {
      let mejorT = desde, mejorH = Infinity;
      const n = 24;
      for (let k = 0; k < n; k++) {
        const t = desde - 0.12 * P + (P * k) / n;
        const h = medir(t);
        if (x > 0 && h < mejorH) { mejorH = h; mejorT = t; }
      }
      let t = mejorT;
      for (let guard = 0; guard < 2e5 && t < hasta + 0.1 * P && mios < maxEventos; guard++) {
        const tc = probar(t, 0.12 * P);
        t = (tc ?? t) + P; if (!(guard % 4)) yield;
      }
    } else {
      let ta = desde, ha = medir(ta), tb = ta + paso, hb = medir(tb);
      if (ha <= hb) probar(ta, paso);
      while (tb < hasta && mios < maxEventos) {
        const tc = tb + paso, hc = medir(tc);
        if (hb <= ha && hb <= hc) { probar(tb, paso); yield; }
        ta = tb; ha = hb; tb = tc; hb = hc;
      }
      void ta;
    }
  }
  res.sort((a, b) => a.inicio - b.inicio);
  if (res.length > maxEventos) res.length = maxEventos;
  return res;
}

/* ================================================================== */
/*  Puntos de Lagrange                                                  */
/* ================================================================== */

/**
 * Abscisas de L1, L2 y L3 en unidades de la separación, con el origen en el baricentro, la masa
 * mayor en x = −μ y la menor en x = 1 − μ. Newton con respaldo de bisección, precisión 1e-13.
 */
export function lagrangeColineales(mu) {
  mu = lim(mu, 1e-15, 0.5);
  const f = (x) => {
    const a = x + mu, b = x - 1 + mu;
    return x - ((1 - mu) * a) / Math.abs(a) ** 3 - (mu * b) / Math.abs(b) ** 3;
  };
  const df = (x) => 1 + (2 * (1 - mu)) / Math.abs(x + mu) ** 3 + (2 * mu) / Math.abs(x - 1 + mu) ** 3;
  // f crece en cada tramo entre las masas: hay una sola raíz y la bisección nunca falla.
  const raiz = (lo, hi, x) => {
    if (!(x > lo && x < hi)) x = 0.5 * (lo + hi);
    for (let k = 0; k < 200; k++) {
      const y = f(x);
      if (y === 0) return x;
      if (y > 0) hi = x; else lo = x;
      let n = x - y / df(x);
      if (!(n > lo && n < hi)) n = 0.5 * (lo + hi);
      if (Math.abs(n - x) < 1e-15 * (1 + Math.abs(x))) return n;
      x = n;
    }
    return x;
  };
  const rh = Math.cbrt(mu / 3), eps = 1e-14;
  return [
    raiz(-mu + 1e-9, 1 - mu - eps, 1 - mu - rh * (1 - rh / 3)),
    raiz(1 - mu + eps, 2.2, 1 - mu + rh * (1 + rh / 3)),
    raiz(-2.2, -mu - 1e-9, -1 - (5 * mu) / 12),
  ];
}

/**
 * L1..L5 de la pareja (m1, m2) en el instante dado: { L1: { r, v }, … }, en las mismas unidades que
 * la entrada. Usa el marco que gira y late con la pareja, así que vale también para órbitas excéntricas.
 * L4 va 60° por delante de m2 y L5, 60° por detrás.
 */
export function puntosLagrange(m1, r1, v1, m2, r2, v2, out = {}) {
  // La fórmula de los colineales pide que m1 sea la mayor
  if (m2 > m1) {
    const s = puntosLagrange(m2, r2, v2, m1, r1, v1, {});
    // Al cambiar el orden se cruzan los puntos: el que quedaba «detrás» de una pasa a serlo de la otra
    out.L1 = s.L1; out.L2 = s.L3; out.L3 = s.L2; out.L4 = s.L5; out.L5 = s.L4;
    return out;
  }
  const M = m1 + m2, mu = m2 / M;
  const Rx = r2[0] - r1[0], Ry = r2[1] - r1[1], Rz = r2[2] - r1[2];
  const Vx = v2[0] - v1[0], Vy = v2[1] - v1[1], Vz = v2[2] - v1[2];
  const d = Math.sqrt(Rx * Rx + Ry * Ry + Rz * Rz) || 1e-300;
  const ex = Rx / d, ey = Ry / d, ez = Rz / d;
  let hx = Ry * Vz - Rz * Vy, hy = Rz * Vx - Rx * Vz, hz = Rx * Vy - Ry * Vx;
  const h = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1e-300;
  hx /= h; hy /= h; hz /= h;
  // Tangente (sentido del movimiento) = normal × radial
  const tx = hy * ez - hz * ey, ty = hz * ex - hx * ez, tz = hx * ey - hy * ex;
  const w = h / (d * d), dd = (Rx * Vx + Ry * Vy + Rz * Vz) / d; // giro y latido
  const bx = (m1 * r1[0] + m2 * r2[0]) / M, by = (m1 * r1[1] + m2 * r2[1]) / M, bz = (m1 * r1[2] + m2 * r2[2]) / M;
  const ux = (m1 * v1[0] + m2 * v2[0]) / M, uy = (m1 * v1[1] + m2 * v2[1]) / M, uz = (m1 * v1[2] + m2 * v2[2]) / M;
  const poner = (nombre, xi, eta) => {
    const L = out[nombre] || (out[nombre] = { r: [0, 0, 0], v: [0, 0, 0] });
    const a = d * xi, b = d * eta;
    L.r[0] = bx + a * ex + b * tx; L.r[1] = by + a * ey + b * ty; L.r[2] = bz + a * ez + b * tz;
    // v = latido·(ξ e + η t) + giro × r
    const p = dd * xi - w * b, s = dd * eta + w * a;
    L.v[0] = ux + p * ex + s * tx; L.v[1] = uy + p * ey + s * ty; L.v[2] = uz + p * ez + s * tz;
  };
  const [x1, x2, x3] = lagrangeColineales(mu);
  poner('L1', x1, 0); poner('L2', x2, 0); poner('L3', x3, 0);
  poner('L4', 0.5 - mu, Math.sqrt(3) / 2); poner('L5', 0.5 - mu, -Math.sqrt(3) / 2);
  return out;
}

/** Radio de Hill en el periastro: a(1 − e)·∛(m / 3M). */
export function radioHill(a, e, m, M) { return a * (1 - e) * Math.cbrt(m / (3 * M)); }

/** Esfera de influencia de Laplace: a·(m/M)^(2/5). */
export function radioSOI(a, m, M) { return a * Math.pow(m / M, 0.4); }

/** Límite de Roche para un satélite fluido (2,44) o rígido (1,26), en las unidades de Rp. */
export function limiteRoche(Rp, densidadP, densidadS, fluido = true) {
  return (fluido ? 2.44 : 1.26) * Rp * Math.cbrt(densidadP / densidadS);
}

/**
 * Separación entre dos órbitas vecinas en radios de Hill mutuos. Por debajo de 2√3 ≈ 3,46 se
 * acaban cruzando; varios cuerpos seguidos necesitan unos 8-10 para durar miles de millones de años.
 */
export function separacionHill(m1, a1, m2, a2, M) {
  const rh = Math.cbrt((m1 + m2) / (3 * M)) * 0.5 * (a1 + a2);
  return rh > 0 ? Math.abs(a2 - a1) / rh : Infinity;
}

/* ================================================================== */
/*  Mareas                                                              */
/* ================================================================== */

/** Número de Love k₂ y factor de calidad Q típicos. */
export const PARAMS_MAREA = {
  rocoso: { k2: 0.3, Q: 100 },
  helado: { k2: 0.1, Q: 100 },
  gaseoso: { k2: 0.4, Q: 1e5 },
  estrella: { k2: 0.03, Q: 1e6 },
};

/**
 * Mareas que levanta un perturbador (masa mPerturbador, en M☉) en un cuerpo (mCuerpo, radioKm).
 *  · aceleración de marea en la superficie: 2·G·M·R / d³
 *  · abultamiento de equilibrio: (M/m)·R⁴/d³ (0,36 m para la Luna en la Tierra)
 *  · calentamiento por excentricidad (Peale): (21/2)·(k₂/Q)·G·M²·R⁵·n·e² / a⁶
 *    y, si no está acoplado, por fricción del giro: par (3/2)·(k₂/Q)·G·M²·R⁵/a⁶ por |Ω − n|
 *  · tiempo de acoplamiento (Gladman 1996): ω·a⁶·I·Q / (3·G·M²·k₂·R⁵), con I = 0,4·m·R²
 */
export function mareas({
  mPerturbador, mCuerpo, radioKm, distanciaUA, e = 0, periodoOrbitalDias = null, periodoRotacionDias = null,
  k2 = 0.3, Q = 100, densidad = null, edadAnios = 4e9,
}) {
  const R = radioKm * 1000, d = distanciaUA * UA_M;
  const M = mPerturbador * MSOL_KG;
  let m = mCuerpo * MSOL_KG;
  if (!(m > 0) && densidad > 0) m = (4 / 3) * Math.PI * R ** 3 * densidad * 1000;
  const vacio = {
    aceleracionMarea: 0, cocienteGravedad: 0, alturaAbultamientoM: 0, calentamientoW: 0, flujoCalorWm2: 0,
    periodoMareaHoras: null, tiempoAcoplamientoAnios: Infinity, acopladoProbable: false,
  };
  if (!(M > 0) || !(m > 0) || !(R > 0) || !(d > 0)) return vacio;

  const g = (G_SI * m) / (R * R);
  const acel = (2 * G_SI * M * R) / d ** 3;
  const altura = (M / m) * R * (R / d) ** 3;

  const n = periodoOrbitalDias > 0 ? TAU / (periodoOrbitalDias * DIA_S) : Math.sqrt((G_SI * (M + m)) / d ** 3);
  const a = periodoOrbitalDias > 0 ? Math.cbrt((G_SI * (M + m)) / (n * n)) : d;
  const comun = ((k2 / Q) * G_SI * M * M * R ** 5) / a ** 6;
  const w = periodoRotacionDias > 0 ? TAU / (periodoRotacionDias * DIA_S) : null;
  const acoplado = w !== null && Math.abs(w - n) < 1e-3 * n;
  let calor = 10.5 * comun * n * e * e;
  if (w !== null && !acoplado) calor += 1.5 * comun * Math.abs(w - n);

  const w0 = TAU / (12 * 3600); // giro inicial supuesto: 12 h
  const inercia = 0.4 * m * R * R;
  const tAcople = (w0 * a ** 6 * inercia * Q) / (3 * G_SI * M * M * k2 * R ** 5) / ANIO_S;

  return {
    aceleracionMarea: acel,
    cocienteGravedad: acel / g,
    alturaAbultamientoM: altura,
    calentamientoW: calor,
    flujoCalorWm2: calor / (4 * Math.PI * R * R),
    periodoMareaHoras: w !== null && !acoplado ? Math.PI / Math.abs(w - n) / 3600 : null,
    tiempoAcoplamientoAnios: tAcople,
    acopladoProbable: tAcople < edadAnios,
  };
}

export { G_UA };
