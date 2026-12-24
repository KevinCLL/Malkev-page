/* ---------------------------------------------------------------------
   Cuevas: una o dos por planeta. Cada una es un campo de distancias
   (túneles y salas que se funden, ruido, columnas y suelo) guardado en una
   rejilla: de ahí salen la malla y las colisiones, así que lo que se ve es
   lo que se pisa. La luz de cristales, setas, hilos y lava se hornea en los
   vértices, con sombras. El terreno se talla en la entrada y se recorta en
   la boca y en la sima. El lago es un espejo: el mundo dado la vuelta bajo
   el agua, sin pintar la escena dos veces.
   --------------------------------------------------------------------- */
const SIN_CUEVAS = new Set(['ciudad', 'maquina', 'tablero', 'pixel', 'papel', 'tinta', 'acuarela', 'cuantico']);
const NOMBRES_CUEVA = {
  gruta: ['Gruta de los Hilos de Luz', 'Cueva del Lago Quieto', 'Gruta del Eco', 'Caverna de las Columnas', 'Cueva de la Lluvia Lenta'],
  setas: ['Cueva de las Esporas', 'Gruta de los Faroles', 'Caverna de los Sombreros', 'Cueva del Bosque Ciego'],
  geoda: ['Geoda Mayor', 'Cueva de los Cristales', 'Gruta del Prisma', 'Vientre de Cuarzo', 'Sala de las Agujas'],
  hielo: ['Cueva Azul', 'Gruta del Hielo Antiguo', 'Garganta de Escarcha', 'Caverna del Aliento'],
  lava: ['Tubo del Dragón', 'Cueva del Fuego Lento', 'Gruta de la Fragua', 'Garganta de Basalto'],
};
const smaxK = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
const sminK = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

const GLSL_CUEVA_V = 'attribute vec3 aLuz;attribute vec4 aCue;varying vec3 vCL;varying vec4 vCD;\n';
const GLSL_CUEVA_F = /* glsl */`
varying vec3 vCL;varying vec4 vCD;
uniform vec2 uVuelta;uniform vec4 uPozaC;uniform vec3 uGloA;uniform vec3 uGloB;uniform float uVetaK;
vec3 cW,cWN,cN;float cHum;
void spPosCueva(vec3 nv){ cW=vSpWorld; cWN=normalize(inverseTransformDirection(normalize(nv),viewMatrix)); if(uVuelta.y>0.5){ cW.y=2.0*uVuelta.x-cW.y; cWN.y=-cWN.y; } if(vCD.w>0.0||(cW.y<uPozaC.w&&distance(cW.xz,uPozaC.xy)<uPozaC.z))discard; cN=cWN; cHum=0.0; }
vec3 spBrilloCueva(vec3 n,float hum){
  vec3 ojo=cameraPosition; if(uVuelta.y>0.5)ojo.y=2.0*uVuelta.x-ojo.y; vec3 V=normalize(ojo-cW); vec3 s=vec3(0.0);
  if(uLampOn>0.01){ vec3 L=uLampPos-cW; float d=length(L); L/=max(d,1e-3); float co=smoothstep(0.80,0.97,dot(-L,uLampDir)); s+=uLampCol*uLampOn*co/(1.0+0.035*d*d)*pow(max(dot(n,normalize(L+V)),0.0),mix(14.0,110.0,hum))*mix(0.05,1.3,hum); }
  s+=vCL*pow(1.0-clamp(dot(n,V),0.0,1.0),3.0)*hum*0.75; return s;
}
`;
const LUZ_CUEVA = /* glsl */`
reflectedLight.directDiffuse*=vCD.y;reflectedLight.directSpecular*=vCD.y;reflectedLight.indirectDiffuse*=vCD.y*mix(0.35,1.0,vCD.x);
{ float pu=0.90+0.10*sin(uT*0.7+cW.x*0.23+cW.z*0.19); reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vCL*pu+vec3(0.010,0.010,0.016))*mix(0.35,1.0,vCD.x); reflectedLight.directDiffuse+=spLampara(cW,cN,diffuseColor.rgb)*mix(0.55,1.0,vCD.x); }
`;

/** Generador: cede el paso entre trozo y trozo para que la pantalla de carga no se quede quieta (ver montar() en 20-init.js). */
function* crearCuevas(P, U, campo, Q, uPerfil) {
  if (P.arq === 'nubes' || P.plataforma || SIN_CUEVAS.has(P.estilo)) return null;
  const cel = Q.minSize ? Q.minSize / Q.res : 0.5, uBoca = 1.4 - cel; // ancho de celda del terreno: la pared de la entrada ocupa una celda
  const N = campo.ruido, liq = campo.liquido, lim = liq ? 1.3 : -1e9;
  const grupo = new THREE.Group(); grupo.name = 'sp-cuevas';
  const temaBase = (r) => (P.estilo || P.arq === 'cristal' ? 'geoda' : P.arq === 'volcan' || P.temperatura > 180 ? 'lava' : P.arq === 'hielo' || P.arq === 'tundra' || P.temperatura < -45 ? 'hielo' : P.arq === 'hongos' || P.arq === 'pantano' ? 'setas' : P.arq === 'desierto' || P.arq === 'rocoso' ? (r() < 0.7 ? 'geoda' : 'gruta') : r.pick(['gruta', 'gruta', 'setas', 'geoda']));
  const temas = []; const temaDe = (r) => { let t = temaBase(r); if (temas.includes(t)) t = { lava: 'geoda', hielo: r() < 0.6 ? 'geoda' : 'gruta', geoda: P.estilo ? 'geoda' : P.temperatura > 110 ? 'lava' : 'gruta', setas: r() < 0.5 ? 'gruta' : 'geoda', gruta: r() < 0.5 ? 'geoda' : 'setas' }[t]; temas.push(t); return t; };

  /* ---------- dónde y con qué forma ---------- */
  function cubierta(pl) { // cuánta roca queda por encima en el peor punto
    let m = 1e9; const ve = (x, z, top) => { m = Math.min(m, campo.altura(x, z) - top); };
    for (const t of pl.tramos) for (let k = 0; k <= 3; k++) { const f = k / 3; if (t.s0 + (t.s1 - t.s0) * f < 6.5) continue; const x = lerp(t.ax, t.bx, f), z = lerp(t.az, t.bz, f), y = lerp(t.ay, t.by, f), r = lerp(t.ra, t.rb, f); ve(x, z, y + r); ve(x - pl.dz * r, z + pl.dx * r, y + r * 0.6); ve(x + pl.dz * r, z - pl.dx * r, y + r * 0.6); }
    for (const s of pl.salas) { ve(s.x, s.z, s.cy + s.ry); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; ve(s.x + Math.cos(a) * s.rx * 0.8, s.z + Math.sin(a) * s.rz * 0.8, s.cy + s.ry * 0.62); } }
    return m;
  }
  function trazar(r, x0, z0, dx, dz, f0, pen, corta) {
    const R = 2.45, pl = { x0, z0, dx, dz, f0, tramos: [], salas: [] }; let s = 0, x = x0 - dx * 1.6, z = z0 - dz * 1.6, f = f0, rad = R, ang = Math.atan2(dz, dx);
    const paso = (l, giro, rb, p) => { ang += giro; const nx = x + Math.cos(ang) * l, nz = z + Math.sin(ang) * l, nf = f - l * p; pl.tramos.push({ ax: x, ay: f + rad * 0.74, az: z, ra: rad, fa: f, bx: nx, by: nf + rb * 0.74, bz: nz, rb, fb: nf, s0: s, s1: s + l }); s += l; x = nx; z = nz; f = nf; rad = rb; };
    const lado = r.chance(0.5) ? 1 : -1, g = r.range(0.25, 0.5) * lado;
    paso(3.4, 0, 2.42, 0.005); paso(5.4, 0, 2.35, pen * 0.85); paso(r.range(7, 10), g, 2.05, pen); paso(r.range(7, 10), g, 2.7, pen);
    const A = { rx: r.range(10.5, 14), rz: r.range(9, 12), H: r.range(8, 11) }; const l1 = A.rx * 0.82; const ax = x + Math.cos(ang) * l1, az = z + Math.sin(ang) * l1, fA = f - l1 * pen * 0.5;
    pl.tramos.push({ ax: x, ay: f + rad * 0.74, az: z, ra: rad, fa: f, bx: x + Math.cos(ang) * l1 * 0.6, by: fA + 3.4, bz: z + Math.sin(ang) * l1 * 0.6, rb: 3.6, fb: fA, s0: s, s1: s + l1 * 0.6 }); s += l1;
    pl.salas.push({ x: ax, z: az, f: fA, rx: A.rx, rz: A.rz, ry: A.H * 0.62, cy: fA + A.H * 0.38, c: Math.cos(ang), s: Math.sin(ang), s0: s });
    if (!corta) { // galería estrecha y sala del fondo, algo más alta
      const a2 = ang + lado * r.range(0.75, 1.25); x = ax + Math.cos(a2) * A.rx * 0.7; z = az + Math.sin(a2) * A.rz * 0.7; f = fA + 0.4; rad = 2.1; ang = a2; paso(r.range(8, 10), r.range(-0.2, 0.2), 1.75, -0.10); paso(r.range(6, 9), r.range(-0.4, 0.4), 2.1, -0.10);
      const B = { rx: r.range(7, 9.5), rz: r.range(6.5, 8.5), H: r.range(6, 8.5) }, l2 = B.rx * 0.85, bx = x + Math.cos(ang) * l2, bz = z + Math.sin(ang) * l2, fB = f + 0.3; pl.tramos.push({ ax: x, ay: f + rad * 0.74, az: z, ra: rad, fa: f, bx: x + Math.cos(ang) * l2 * 0.6, by: fB + 2.4, bz: z + Math.sin(ang) * l2 * 0.6, rb: 2.6, fb: fB, s0: s, s1: s + l2 * 0.6 }); s += l2;
      pl.salas.push({ x: bx, z: bz, f: fB, rx: B.rx, rz: B.rz, ry: B.H * 0.62, cy: fB + B.H * 0.38, c: Math.cos(ang), s: Math.sin(ang), s0: s });
    }
    pl.fMin = Math.min(...pl.tramos.map((t) => t.fb), ...pl.salas.map((q) => q.f)); return pl;
  }
  function buscar(sal, dMin, dMax, otra, loma) {
    const r = makeRng(P.seed, 'cueva' + sal); let mejor = null, probadas = 0;
    for (let i = 0; i < 420 && probadas < 26; i++) {
      const a = r() * TAU, dd = lerp(dMin, dMax, Math.pow(r(), 0.8)), x0 = (loma ? loma.x : 0) + Math.cos(a) * dd, z0 = (loma ? loma.z : 0) + Math.sin(a) * dd, d = Math.hypot(x0, z0); if (d < campo.pad.r + 55) continue; if (otra && Math.hypot(x0 - otra.x0, z0 - otra.z0) < 240) continue;
      const h0 = campo.altura(x0, z0); if (h0 < lim + 3.5) continue; const e = 6, gx = (campo.altura(x0 + e, z0) - campo.altura(x0 - e, z0)) / (2 * e), gz = (campo.altura(x0, z0 + e) - campo.altura(x0, z0 - e)) / (2 * e), pe = Math.hypot(gx, gz); if (pe > 1.3) continue;
      const b = r() * TAU, dx = pe > 0.1 ? gx / pe : Math.cos(b), dz = pe > 0.1 ? gz / pe : Math.sin(b); let techo = 1e9; for (const v of [-3, 0, 3]) for (const u of [3.2, 5.6]) techo = Math.min(techo, campo.altura(x0 + dx * u - dz * v, z0 + dz * u + dx * v));
      const f0 = Math.min(h0 - 0.8, techo - 5.9), hondo = h0 - f0; if (f0 < lim + 0.6 || hondo > 8.2) continue; const largo = clamp(hondo * 3.3, 8, 27), hi = campo.altura(x0 - dx * largo, z0 - dz * largo); if ((hi - f0) / largo > 0.40 || (f0 - hi) / largo > 0.22) continue;
      let cuelga = 0; for (let k = 1; k <= 6; k++) { const u = k / 6 * largo; cuelga = Math.max(cuelga, lerp(f0, hi, k / 6) - campo.altura(x0 - dx * u, z0 - dz * u)); } if (cuelga > 0.45) continue;
      probadas++; for (const [pen, corta] of [[0.10, false], [0.18, false], [0.26, false], [0.34, false], [0.18, true], [0.32, true]]) {
        const pl = trazar(makeRng(P.seed, `traza${sal}:${i}`), x0, z0, dx, dz, f0, pen, corta); if (pl.fMin < lim) continue; if (cubierta(pl) < 2.4) continue; let choca = false; for (const s of pl.salas) if (Math.hypot(s.x, s.z) < campo.pad.r + 40) choca = true; if (choca) continue;
        const mira = (-dx * -x0 + -dz * -z0) / d; const n = -hondo * 0.7 - pen * 8 - (corta ? 6 : 0) + mira * 2.5 - Math.abs(d - 170) / 90 + r() * 1.5; if (!mejor || n > mejor.n) mejor = { n, ...pl, largo, hi }; break;
      }
    }
    return mejor;
  }

  /* ---------- el campo de distancias y su rejilla ---------- */
  function* construir(pl, k) {
    const r = makeRng(P.seed, 'dentro' + k), tema = temaDe(r), A = pl.salas[0], vox = { alta: 0.5, media: 0.62, baja: 0.85 }[Q.nivelCueva] || 0.55, amp = { hielo: 0.75, lava: 0.65, gruta: 1.15, setas: 1.1, geoda: 0.95 }[tema];
    const conLago = tema !== 'lava' && (tema === 'hielo' || (P.temperatura > -20 && P.temperatura < 110)) && P.estilo !== 'metal'; const pr = Math.min(A.rx, A.rz) * r.range(0.40, 0.52), pa = Math.atan2(A.s, A.c) + r.range(1.9, 4.3), poza = conLago || tema === 'lava' ? { x: A.x + Math.cos(pa) * A.rx * 0.36, z: A.z + Math.sin(pa) * A.rz * 0.36, r: pr, y: A.f - 0.22, lava: tema === 'lava' } : null;
    let sima = null; { const xs = A.x + (poza ? (poza.x - A.x) * 0.8 : r.range(-2, 2)), zs = A.z + (poza ? (poza.z - A.z) * 0.8 : r.range(-2, 2)), h = campo.altura(xs, zs), alto = A.cy + A.ry; if (h - alto < 17 && Math.hypot(xs - pl.x0, zs - pl.z0) > 14) sima = { x: xs, z: zs, r: r.range(1.7, 2.4), y0: A.cy, y1: h + 2.5, h }; }
    const cols = []; { const n = tema === 'hielo' ? 2 : r.int(3, 6); for (let i = 0; i < n * 4 && cols.length < n; i++) { const a = r() * TAU, d = r.range(0.45, 0.82), x = A.x + (Math.cos(a) * A.rx * A.c - Math.sin(a) * A.rz * A.s) * d, z = A.z + (Math.cos(a) * A.rx * A.s + Math.sin(a) * A.rz * A.c) * d; if (poza && Math.hypot(x - poza.x, z - poza.z) < poza.r + 0.6) continue; if (sima && Math.hypot(x - sima.x, z - sima.z) < sima.r + 1.6) continue; if (pl.tramos.some((t) => distSeg(x, z, t) < 2.6)) continue; if (cols.some((c) => Math.hypot(c.x - x, c.z - z) < 3.4)) continue; cols.push({ x, z, r: r.range(0.45, 0.95), f: A.f, h: A.ry * 1.2, w: r() * 9 }); } }
    function distSeg(x, z, t) { const ux = t.bx - t.ax, uz = t.bz - t.az, l = ux * ux + uz * uz || 1, h = clamp(((x - t.ax) * ux + (z - t.az) * uz) / l, 0, 1); return Math.hypot(x - t.ax - ux * h, z - t.az - uz * h); }
    // límites
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; const mete = (x, y, z, q) => { x0 = Math.min(x0, x - q); x1 = Math.max(x1, x + q); y0 = Math.min(y0, y - q); y1 = Math.max(y1, y + q); z0 = Math.min(z0, z - q); z1 = Math.max(z1, z + q); };
    for (const t of pl.tramos) { mete(t.ax, t.ay, t.az, t.ra); mete(t.bx, t.by, t.bz, t.rb); } for (const s of pl.salas) { const m = Math.max(s.rx, s.rz); x0 = Math.min(x0, s.x - m); x1 = Math.max(x1, s.x + m); z0 = Math.min(z0, s.z - m); z1 = Math.max(z1, s.z + m); y0 = Math.min(y0, s.f - 1.6); y1 = Math.max(y1, s.cy + s.ry); } if (sima) y1 = Math.max(y1, sima.y1);
    const mg = amp + 1.4; x0 -= mg; y0 -= 0.8; z0 -= mg; x1 += mg; y1 += mg * (sima ? 0.3 : 1); z1 += mg; const nx = Math.ceil((x1 - x0) / vox) + 1, ny = Math.ceil((y1 - y0) / vox) + 1, nz = Math.ceil((z1 - z0) / vox) + 1;
    function hueco(x, y, z) { // distancia a la pared sin ruido (positiva en el aire)
      let a = -1e3; for (const t of pl.tramos) { const ux = t.bx - t.ax, uy = t.by - t.ay, uz = t.bz - t.az, h = clamp(((x - t.ax) * ux + (y - t.ay) * uy + (z - t.az) * uz) / (ux * ux + uy * uy + uz * uz), 0, 1), ex = x - t.ax - ux * h, ey = y - t.ay - uy * h, ez = z - t.az - uz * h; a = smaxK(a, t.ra + (t.rb - t.ra) * h - Math.sqrt(ex * ex + ey * ey + ez * ez), 1.5); }
      for (const s of pl.salas) { const ex = x - s.x, ez = z - s.z, lx = ex * s.c + ez * s.s, lz = -ex * s.s + ez * s.c, ly = y - s.cy, k0 = Math.sqrt((lx / s.rx) ** 2 + (ly / s.ry) ** 2 + (lz / s.rz) ** 2), k1 = Math.sqrt((lx / (s.rx * s.rx)) ** 2 + (ly / (s.ry * s.ry)) ** 2 + (lz / (s.rz * s.rz)) ** 2); a = smaxK(a, k0 < 1e-4 ? s.ry : k0 * (1 - k0) / k1, 2.4); }
      if (sima && y > sima.y0) a = smaxK(a, sima.r + 0.14 - Math.hypot(x - sima.x, z - sima.z), 1.3); return a;
    }
    // suelo: el del tramo o la sala más cercanos, fundidos, con el hueco del lago
    const piso = new Float32Array(nx * nz), sd = new Float32Array(nx * nz); for (let c = 0; c < nz; c++) for (let a = 0; a < nx; a++) { const x = x0 + a * vox, z = z0 + c * vox; let sw = 0, sf = 0, ss = 0; for (const t of pl.tramos) { const ux = t.bx - t.ax, uz = t.bz - t.az, h = clamp(((x - t.ax) * ux + (z - t.az) * uz) / (ux * ux + uz * uz || 1), 0, 1), d = Math.hypot(x - t.ax - ux * h, z - t.az - uz * h), w = 1 / Math.pow(0.35 + Math.max(0, d - 0.6), 4); sw += w; sf += w * lerp(t.fa, t.fb, h); ss += w * lerp(t.s0, t.s1, h); } for (const s of pl.salas) { const d = Math.max(0, Math.hypot(x - s.x, z - s.z) - Math.min(s.rx, s.rz) * 0.6), w = 1 / Math.pow(0.35 + d, 4); sw += w; sf += w * s.f; ss += w * s.s0; } const s = ss / sw, m = smooth(4, 9, s); let f = sf / sw + (N.n2(x / 3.3, z / 3.3) * 0.17 + N.n2(x / 1.15, z / 1.15) * 0.05) * m; if (poza) f -= 1.2 * smooth(poza.r, poza.r * 0.5, Math.hypot(x - poza.x, z - poza.z) + N.n2(x / 4.1 + 3, z / 4.1) * 1.3); piso[c * nx + a] = f; sd[c * nx + a] = s; }
    // por columnas de la planta: cuánto ruido se deja, lo lejos que cae la sima y si hay un pilar cerca
    const F = new Float32Array(nx * ny * nz).fill(-2), B = 5, rb = B * vox * 0.87, Qm = amp * 1.4 + 0.9, f3 = { hielo: 7.5, lava: 6.5, geoda: 4.6 }[tema] || 6.2, techoS = sima ? sima.h : 1e9;
    const mP = new Float64Array(nx * nz), dS = new Float64Array(nx * nz), mS = new Float64Array(nx * nz), hayCol = new Uint8Array(nx * nz); for (let c = 0; c < nz; c++) for (let a = 0; a < nx; a++) { const q = c * nx + a, x = x0 + a * vox, z = z0 + c * vox, u = (x - pl.x0) * pl.dx + (z - pl.z0) * pl.dz; mP[q] = u < 9 ? smooth(1.5, 8, Math.max(u, (sd[q] - 3) * 0.8)) : 1; if (sima) { dS[q] = Math.hypot(x - sima.x, z - sima.z); mS[q] = smooth(0.2, 3.2, dS[q] - sima.r); } for (const k of cols) if ((x - k.x) ** 2 + (z - k.z) ** 2 <= 9) hayCol[q] = 1; }
    // por bloques: los que quedan lejos de todo hueco son roca maciza, y en los demás solo cuentan los tramos que llegan hasta ellos
    const nT = pl.tramos.length, W = 14, T = new Float64Array(nT * W), cerca = new Int32Array(nT), enC = new Float64Array(nT); pl.tramos.forEach((t, i) => { const ux = t.bx - t.ax, uy = t.by - t.ay, uz = t.bz - t.az, uf = t.fb - t.fa, l2 = ux * ux + uy * uy + uz * uz; T.set([t.ax, t.ay, t.az, ux, uy, uz, l2, t.ra, t.rb - t.ra, t.fa, uf, ux * ux + uf * uf + uz * uz, rb * (1 + Math.abs(t.rb - t.ra) / Math.sqrt(l2))], i * W); });
    const nS = pl.salas.length, SL = new Float64Array(nS * 4);
    for (let kz = 0; kz < nz; kz += B, yield) for (let ky = 0; ky < ny; ky += B) for (let kx = 0; kx < nx; kx += B) {
      const cx = x0 + (kx + B / 2) * vox, cy = y0 + (ky + B / 2) * vox, cz = z0 + (kz + B / 2) * vox; if (hueco(cx, cy, cz) < -rb - Qm) continue; const X = Math.min(nx, kx + B), Y = Math.min(ny, ky + B), Z = Math.min(nz, kz + B);
      let alMenos = -1e3, n = 0; for (let i = 0, p = 0; i < nT; i++, p += W) { const ax = cx - T[p], ay = cy - T[p + 1], az = cz - T[p + 2], h = clamp((ax * T[p + 3] + ay * T[p + 4] + az * T[p + 5]) / T[p + 6], 0, 1), ex = ax - T[p + 3] * h, ey = ay - T[p + 4] * h, ez = az - T[p + 5] * h; enC[i] = T[p + 7] + T[p + 8] * h - Math.sqrt(ex * ex + ey * ey + ez * ez); alMenos = Math.max(alMenos, enC[i] - T[p + 12]); } for (let i = 0; i < nT; i++) if (enC[i] + T[i * W + 12] > alMenos - 3) cerca[n++] = i * W;
      for (let c = kz; c < Z; c++) for (let a = kx; a < X; a++) {
        const q = c * nx + a, x = x0 + a * vox, z = z0 + c * vox, f = piso[q], col = hayCol[q] === 1; for (let i = 0; i < nS; i++) { const s = pl.salas[i], ex = x - s.x, ez = z - s.z, lx = ex * s.c + ez * s.s, lz = -ex * s.s + ez * s.c; SL[i * 4] = (lx / s.rx) ** 2; SL[i * 4 + 1] = (lz / s.rz) ** 2; SL[i * 4 + 2] = (lx / (s.rx * s.rx)) ** 2; SL[i * 4 + 3] = (lz / (s.rz * s.rz)) ** 2; }
        for (let b = Math.max(ky, Math.ceil((f - 2 - y0) / vox)), o = (c * ny + b) * nx + a; b < Y; b++, o += nx) {
          const y = y0 + b * vox, yp = y - f, m = sima ? mP[q] * (smooth(0.2, 3, techoS - y) * (y > sima.y0 ? mS[q] : 1)) : mP[q]; let v = -1e3;
          for (let i = 0; i < n; i++) { const p = cerca[i], ax = x - T[p], ay = y - T[p + 1], az = z - T[p + 2]; let h = (ax * T[p + 3] + ay * T[p + 4] + az * T[p + 5]) / T[p + 6]; h = h < 0 ? 0 : h > 1 ? 1 : h; const ex = ax - T[p + 3] * h, ey = ay - T[p + 4] * h, ez = az - T[p + 5] * h; v = smaxK(v, T[p + 7] + T[p + 8] * h - Math.sqrt(ex * ex + ey * ey + ez * ez), 1.5); }
          for (let i = 0, j = 0; i < nS; i++, j += 4) { const s = pl.salas[i], ly = y - s.cy, k0 = Math.sqrt(SL[j] + (ly / s.ry) ** 2 + SL[j + 1]), k1 = Math.sqrt(SL[j + 2] + (ly / (s.ry * s.ry)) ** 2 + SL[j + 3]); v = smaxK(v, k0 < 1e-4 ? s.ry : k0 * (1 - k0) / k1, 2.4); }
          if (sima && y > sima.y0) v = smaxK(v, sima.r + 0.14 - dS[q], 1.3);
          if (!col && v - Qm > yp + 0.87) { F[o] = yp > 3 ? 3 : yp; continue; } // en medio del aire y pegado al suelo, manda el suelo
          if (v > -Qm) { // más adentro de la roca, el ruido ya no puede abrir nada
            let w = N.n3(x / f3, y / (f3 * 0.8), z / f3) * amp + N.n3(x / 2.3, y / 1.9, z / 2.3) * amp * 0.34; if (tema === 'geoda') w = w * 0.7 + (Math.abs(N.n3(x / 3.1, y / 3.1, z / 3.1)) - 0.3) * 0.9; else if (tema === 'lava') w += Math.sin(y * 3.1 + N.n2(x / 5, z / 5)) * 0.10; v += w * m;
            if (v < 1.4) { let d = -9; for (let i = 0; i < n; i++) { const p = cerca[i], ax = x - T[p], ay = y - T[p + 9] - 1.2, az = z - T[p + 2], h = clamp((ax * T[p + 3] + ay * T[p + 10] + az * T[p + 5]) / T[p + 11], 0, 1), ex = ax - T[p + 3] * h, ey = ay - T[p + 10] * h, ez = az - T[p + 5] * h; d = Math.max(d, 1.42 - Math.sqrt(ex * ex + ey * ey * 0.8 + ez * ez)); } v = smaxK(v, d, 0.5); } // por aquí siempre se cabe, diga lo que diga el ruido
          }
          v = sminK(v, yp, 0.12 + 0.75 * m); if (col) for (const k of cols) { const hx = x - k.x, hz = z - k.z, dd = hx * hx + hz * hz; if (dd > 9) continue; const t = clamp((y - k.f) / k.h, 0, 1), rc = k.r * (0.55 + 1.25 * Math.pow(Math.abs(2 * t - 1), 2.3)) + Math.sin(y * 4 + k.w) * 0.05 + N.n3(x / 1.3, y / 2.2, z / 1.3) * 0.13; v = sminK(v, Math.sqrt(dd) - rc, 0.7); }
          F[o] = clamp(v, -2, 3);
        }
      }
    }
    const en = (x, y, z) => { const gx = (x - x0) / vox, gy = (y - y0) / vox, gz = (z - z0) / vox, i = Math.floor(gx), j = Math.floor(gy), l = Math.floor(gz); if (i < 0 || j < 0 || l < 0 || i >= nx - 1 || j >= ny - 1 || l >= nz - 1) return -2; const fx = gx - i, fy = gy - j, fz = gz - l, o = (l * ny + j) * nx + i, p = o + nx, q = o + nx * ny, w = q + nx; return (((F[o] * (1 - fx) + F[o + 1] * fx) * (1 - fy) + (F[p] * (1 - fx) + F[p + 1] * fx) * fy) * (1 - fz) + ((F[q] * (1 - fx) + F[q + 1] * fx) * (1 - fy) + (F[w] * (1 - fx) + F[w + 1] * fx) * fy) * fz); };
    const grad = (x, y, z, out, e = 0.35) => { out.set(en(x + e, y, z) - en(x - e, y, z), en(x, y + e, z) - en(x, y - e, z), en(x, y, z + e) - en(x, y, z - e)); const l = out.length() || 1; return out.multiplyScalar(1 / l); };
    const senda = (x, z) => { const a = clamp(Math.round((x - x0) / vox), 0, nx - 1), c = clamp(Math.round((z - z0) / vox), 0, nz - 1); return sd[c * nx + a]; };
    return { k, tema, pl, A, B: pl.salas[1] || null, poza, sima, cols, F, nx, ny, nz, x0, y0, z0, vox, en, grad, senda, r, distSeg, caja: [x0, z0, x0 + (nx - 1) * vox, z0 + (nz - 1) * vox, y0, y0 + (ny - 1) * vox] };
  }

  /** Redes de superficie: un vértice por celda cortada, un cuadrado por arista que cambia de signo. */
  function* mallar(c) {
    const { F, nx, ny, nz, x0, y0, z0, vox, pl } = c, id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [], sob = []; const S = nx * ny;
    const lado = (o) => (F[o] > 0 ? 1 : 0) + (F[o + nx] > 0 ? 1 : 0) + (F[o + S] > 0 ? 1 : 0) + (F[o + S + nx] > 0 ? 1 : 0); // cuántas de las cuatro esquinas de ese lado están en el aire
    for (let k = 0; k < nz - 1; k++, yield) for (let j = 0; j < ny - 1; j++) for (let i = 0, o = k * S + j * nx, der = lado(o); i < nx - 1; i++, o++) {
      const izq = der; der = lado(o + 1); if (izq + der === 0 || izq + der === 8) continue; const v = [F[o], F[o + 1], F[o + nx], F[o + nx + 1], F[o + S], F[o + S + 1], F[o + S + nx], F[o + S + nx + 1]]; let X = 0, Y = 0, Z = 0, n = 0;
      const ar = (a, b, ax, ay, az, bx, by, bz) => { if ((v[a] > 0) === (v[b] > 0)) return; const t = v[a] / (v[a] - v[b]); X += ax + (bx - ax) * t; Y += ay + (by - ay) * t; Z += az + (bz - az) * t; n++; };
      ar(0, 1, 0, 0, 0, 1, 0, 0); ar(2, 3, 0, 1, 0, 1, 1, 0); ar(4, 5, 0, 0, 1, 1, 0, 1); ar(6, 7, 0, 1, 1, 1, 1, 1); ar(0, 2, 0, 0, 0, 0, 1, 0); ar(1, 3, 1, 0, 0, 1, 1, 0); ar(4, 6, 0, 0, 1, 0, 1, 1); ar(5, 7, 1, 0, 1, 1, 1, 1); ar(0, 4, 0, 0, 0, 0, 0, 1); ar(1, 5, 1, 0, 0, 1, 0, 1); ar(2, 6, 0, 1, 0, 0, 1, 1); ar(3, 7, 1, 1, 0, 1, 1, 1);
      const x = x0 + (i + X / n) * vox, y = y0 + (j + Y / n) * vox, z = z0 + (k + Z / n) * vox; id[o] = pos.length / 3; pos.push(x, y, z); const u = (x - pl.x0) * pl.dx + (z - pl.z0) * pl.dz; let s = -5; if (u < 6) s = y - campo.altura(x + pl.dx * (cel + 0.4), z + pl.dz * (cel + 0.4)); else if (c.sima && y > c.sima.y0 + 2 && Math.hypot(x - c.sima.x, z - c.sima.z) < c.sima.r + 3) s = y - campo.altura(x, z) - 0.02; sob.push(u < -3.2 ? 5 : s);
    }
    const cara = (a, b, d, e, inv) => { const A = id[a], B = id[b], C = id[d], D = id[e]; if (A < 0 || B < 0 || C < 0 || D < 0) return; if (Math.min(sob[A], sob[B], sob[C], sob[D]) > 0.05) return; if (inv) idx.push(A, C, B, A, D, C); else idx.push(A, B, C, A, C, D); };
    for (let k = 1; k < nz - 1; k++, yield) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = k * S + j * nx + i, a = F[o] > 0; if (a !== F[o + 1] > 0) cara(o - nx - S, o - S, o, o - nx, a); if (a !== F[o + nx] > 0) cara(o - 1 - S, o - 1, o, o - S, a); if (a !== F[o + S] > 0) cara(o - 1 - nx, o - nx, o, o - 1, a); }
    return { pos: new Float32Array(pos), idx, sob };
  }

  /* ---------- lo que hay dentro ---------- */
  function colores(c) {
    const r = c.r, T = c.tema, roca = uPerfil.uRoca.value; const mz = (R, G, B, k) => roca.clone().multiplyScalar(1.35).lerp(new THREE.Color(R, G, B), k); let a, b, pared, suelo;
    if (T === 'gruta') { a = new THREE.Color(0.16, 0.62, 1.0); b = P.florCol.luz.clone(); pared = mz(0.40, 0.33, 0.27, 0.6); }
    else if (T === 'setas') { a = P.florCol.luz.clone(); b = P.florCol.luz2.clone(); pared = mz(0.20, 0.15, 0.24, 0.55); }
    else if (T === 'hielo') { a = new THREE.Color(0.16, 0.50, 1.0); b = P.cielo.auroras ? P.cielo.colorAurora.clone() : new THREE.Color(0.3, 1.0, 0.8); pared = new THREE.Color(0.26, 0.47, 0.66); }
    else if (T === 'lava') { a = new THREE.Color(1.0, 0.27, 0.04); b = new THREE.Color(1.0, 0.55, 0.12); pared = mz(0.075, 0.062, 0.066, 0.75); }
    else { const h = r.weighted([[0.755, 4], [0.82, 1.6], [0.92, 1.3], [0.52, 1.5], [0.11, 1.3], [0.38, 1]]); a = hsl(h, 0.92, 0.58); b = hsl(h + r.pick([0.10, -0.12, 0.16]), 0.9, 0.6); if (P.estilo === 'prisma' || P.estilo === 'vitral' || P.estilo === 'diamante') b = hsl(h + 0.33, 0.9, 0.6); pared = mz(0.20, 0.17, 0.24, 0.45).lerp(a, 0.06); }
    if (P.metal) { pared = P.metal.clone().multiplyScalar(0.62); const m = Math.max(P.metal.r, P.metal.g, P.metal.b, 0.01); a = P.metal.clone().multiplyScalar(1 / m).lerp(new THREE.Color(1, 0.75, 0.4), 0.25); b = hsl(r.pick([0.50, 0.56, 0.86]), 0.9, 0.6); } suelo = T === 'hielo' ? new THREE.Color(0.55, 0.70, 0.82) : uPerfil.uC0.value.clone().multiplyScalar(0.55).lerp(pared, 0.55); return { a, b, pared, suelo };
  }
  const _m4 = new THREE.Matrix4(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _va = V3(), _vb = V3(), _vn = V3(), _ar = V3(0, 1, 0);
  /** Añade a la malla lo que dibuje `hacer`, llevado a un punto y puesto en pie sobre la normal. */
  function poner(M, hacer, x, y, z, esc, giro, n) {
    const a = M.p.length; hacer(M); _qa.setFromAxisAngle(_ar, giro); if (n) { _qb.setFromUnitVectors(_ar, n); _qa.premultiply(_qb); } _m4.compose(_va.set(x, y, z), _qa, _vb.set(esc, esc, esc));
    for (let i = a; i < M.p.length; i += 3) { _va.set(M.p[i], M.p[i + 1], M.p[i + 2]).applyMatrix4(_m4); M.p[i] = _va.x; M.p[i + 1] = _va.y; M.p[i + 2] = _va.z; if (M.nf[i] || M.nf[i + 1] || M.nf[i + 2]) { _va.set(M.nf[i], M.nf[i + 1], M.nf[i + 2]).applyQuaternion(_qa); M.nf[i] = _va.x; M.nf[i + 1] = _va.y; M.nf[i + 2] = _va.z; } }
  }
  function amueblar(c, malla, nor, K) {
    const { r, tema, poza, sima, pl, A, B } = c, M = new Malla(), luces = [], cosas = [], solidos = [], usados = [], d = Q.nivelCueva === 'baja' ? 0.5 : Q.nivelCueva === 'media' ? 0.75 : 1; const nv = malla.pos.length / 3, sitios = { s: [], t: [], p: [] };
    for (let i = 0; i < nv; i++) { if (malla.sob[i] > -0.6) continue; const x = malla.pos[i * 3], y = malla.pos[i * 3 + 1], z = malla.pos[i * 3 + 2], s = c.senda(x, z); if (s < 9) continue; if (sima && Math.hypot(x - sima.x, z - sima.z) < sima.r + 0.8 && y > sima.y0) continue; const ny = nor[i * 3 + 1]; (ny > 0.8 ? sitios.s : ny < -0.55 ? sitios.t : Math.abs(ny) < 0.45 ? sitios.p : []).push(i); }
    const elige = (donde, sep, cond, clave = 'x') => { const L = sitios[donde]; for (let q = 0; q < 24 && L.length; q++) { const i = L[Math.floor(r() * L.length)], x = malla.pos[i * 3], y = malla.pos[i * 3 + 1], z = malla.pos[i * 3 + 2]; if (cond && !cond(x, y, z)) continue; let libre = true; for (const u of usados) if (u.k === clave && Math.hypot(u.x - x, u.y - y, u.z - z) < sep) { libre = false; break; } if (!libre) continue; usados.push({ k: clave, x, y, z }); return { x, y, z, n: _vn.set(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]).clone() }; } return null; };
    const enLago = (x, z, m = 0.2) => poza && Math.hypot(x - poza.x, z - poza.z) < poza.r + m, paso = (x, z, m) => pl.tramos.some((t) => c.distSeg(x, z, t) < m), alto = (x, y, z, dy) => { let t = 0.4; while (t < 14 && c.en(x, y + dy * t, z) > 0) t += 0.35; return t; };
    const foco = (x, y, z, col, k, R) => luces.push({ x, y, z, r: col.r * k, g: col.g * k, b: col.b * k, R2: R * R }); const cosa = (x, y, z, al, nombre, clase, nota) => cosas.push({ x, y, z, alto: al, nombre, clase, nota });
    const pal = K.pared, claro = pal.clone().multiplyScalar(1.35), osc2 = pal.clone().multiplyScalar(0.7), base2 = mixColor(K.suelo, pal, 0.35);

    // estalactitas y estalagmitas
    const aguja = (L, R, col, punta) => (m) => { const n = 5, pts = [], w = r() * 6; for (let i = 0; i <= n; i++) pts.push(V3(Math.sin(i * 1.3 + w) * R * 0.18 * i / n, i / n * L, Math.cos(i * 1.7 + w) * R * 0.18 * i / n)); m.tubo(pts, (t) => R * Math.pow(1 - t, 0.85) * (1 + 0.10 * Math.sin(t * 26 + w)) + 0.012, 6, (t) => mixColor(col, punta, t), { tapa: true }); };
    const hie = tema === 'hielo', nT = Math.round((tema === 'geoda' ? 22 : tema === 'lava' ? 40 : hie ? 130 : 105) * d); for (let i = 0; i < nT; i++) { const q = elige('t', 0.35, null, 'est'); if (!q) break; const h = alto(q.x, q.y - 0.3, q.z, -1), L = Math.min(h * 0.55, r.range(0.25, 1) * (1 + r() * r() * 3.2)); poner(M, aguja(L, clamp(L * r.range(0.07, 0.14), 0.035, 0.36), hie ? K.pared.clone().multiplyScalar(1.5) : claro, hie ? new THREE.Color(0.75, 0.9, 1.0) : pal), q.x, q.y + 0.12, q.z, 1, r() * TAU, V3(0, -1, 0)); }
    if (tema !== 'geoda') for (let i = 0; i < 44 * d; i++) { const q = elige('s', 0.7, (x, y, z) => !enLago(x, z, 0.1) && !paso(x, z, 1.35), 'esm'); if (!q) break; const L = r.range(0.2, 0.7) * (1 + r() * r() * 2.4); poner(M, aguja(L, clamp(L * r.range(0.16, 0.28), 0.06, 0.42), base2, claro), q.x, q.y - 0.08, q.z, 1, r() * TAU, null); if (L > 0.7) solidos.push({ x: q.x, y: q.y, z: q.z, r: clamp(L * 0.14, 0.12, 0.3), h: L }); }

    // hilos de luz en los techos
    const hilos = tema === 'gruta' ? 330 : tema === 'setas' ? 120 : hie ? 0 : 0; if (hilos) { let n = 0; for (let i = 0; i < hilos * d; i++) { const q = elige('t', 0.12, (x, y, z) => c.senda(x, z) > 20, 'hilo'); if (!q) break; const h = alto(q.x, q.y - 0.2, q.z, -1), L = Math.min(h * 0.4, r.range(0.15, 0.6) + r() * r() * 1.5), col = r() < 0.8 ? K.a : K.b; poner(M, (m) => m.tubo([V3(0, 0, 0), V3(0.01, L * 0.5, 0), V3(0, L, 0)], (t) => 0.005 + 0.013 * Math.pow(t, 6), 3, (t) => mixColor(osc2, col, t), { em: (t) => 0.25 + 3.4 * Math.pow(t, 3), tapa: false }), q.x, q.y + 0.05, q.z, 1, 0, V3(0, -1, 0)); if (n++ % 9 === 0) foco(q.x, q.y - 0.7, q.z, K.a, 0.55, 9); } if (n > 20) cosa(A.x, A.cy + A.ry * 0.62, A.z, 3.4, 'Hilos de luz', 'Colonia', 'Cuelgan del techo y brillan para atraer insectos'); }

    // setas
    const nS = Math.round((tema === 'setas' ? 40 : tema === 'gruta' ? 26 : 0) * d), Cs = { ...K.C }; const formas = ['cupula', 'plano', 'campana', 'copa', 'pico'], fo = r.pick(formas), fo2 = r.pick(formas); for (let i = 0; i < nS; i++) { const gran = tema === 'setas' && i < 7, q = elige('s', gran ? 3.2 : 0.8, (x, y, z) => !enLago(x, z, gran ? 0.9 : 0.15) && !paso(x, z, gran ? 2.5 : 1.3) && (!gran || c.senda(x, z) > 26), gran ? 'gran' : 'seta'); if (!q) continue; const al = gran ? Math.min(alto(q.x, q.y, q.z, 1) * 0.72, r.range(2.2, 4.6)) : r.range(0.16, 0.62), g = { alto: al, R: al * r.range(0.34, 0.58), talloR: r.range(0.13, 0.2), forma: gran ? fo : fo2, altoS: r.range(0.7, 1.1), motas: r() < 0.6, onda: 0.03, brillo: 1.15 }; poner(M, (m) => { seta(m, r, Cs, gran ? 0 : 1, g); if (!gran) for (let q2 = 0; q2 < 2; q2++) { const a = r() * TAU; seta(m, r, Cs, 2, g, Math.cos(a) * g.R * 1.5, Math.sin(a) * g.R * 1.5, 0.4 + r() * 0.3); } }, q.x, q.y - 0.04, q.z, 1, r() * TAU, null); foco(q.x, q.y + al * 0.72, q.z, r() < 0.5 ? Cs.lamina : K.a, gran ? 3.0 : 0.55 + al, gran ? 15 : 6.5); if (gran) { solidos.push({ x: q.x, y: q.y, z: q.z, r: g.R * g.talloR * 1.2, h: al * 0.8 }); cosa(q.x, q.y + al * 0.55, q.z, al, 'Seta farol de las profundidades', 'Hongo', 'Crece a oscuras y alumbra sola'); } }

    // cristales: racimos que salen de paredes, suelo y techo
    const nomC = P.metal ? 'Pepita gigante' : tema === 'lava' ? 'Obsidiana viva' : hie ? 'Hielo azul' : 'Cristal ' + (['de amatista', 'de cuarzo rosa', 'de aguamarina', 'de citrino', 'de esmeralda'][[0.755, 0.9, 0.52, 0.11, 0.38].reduce((m, h, i, L) => (hueco1(colorHSL(K.a).h, h) < hueco1(colorHSL(K.a).h, L[m]) ? i : m), 0)]);
    const racimo = (T, n, em) => (m) => { for (let i = 0; i < n; i++) { const az = r() * TAU, el = i === 0 ? 1.45 : r.range(0.55, 1.4), L = T * (i === 0 ? 1 : r.range(0.3, 0.78)), col = P.metal ? P.metal : mixColor(K.a, K.b, r() * 0.55), base = col.clone().multiplyScalar(0.22); m.prisma(V3(Math.cos(az) * T * 0.09 * (i ? 1 : 0), -T * 0.05, Math.sin(az) * T * 0.09 * (i ? 1 : 0)), V3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)), L, L * r.range(0.075, 0.13), r.pick([5, 6, 6]), (t) => mixColor(base, col, 0.25 + 0.75 * t), { em, rot: r() * TAU, punta: r.range(0.16, 0.34), desvio: r.range(-0.4, 0.4), irreg: 0.12, tr: 1 }); } };
    const nC = Math.round(({ geoda: 62, hielo: 20, lava: 9, gruta: 7, setas: 5 }[tema]) * d); for (let i = 0; i < nC; i++) { const w = r(), donde = tema === 'geoda' ? (w < 0.42 ? 's' : w < 0.75 ? 'p' : 't') : 's', gran = tema === 'geoda' ? i < 9 : i < 2; const q = elige(donde, gran ? 3.4 : 0.9, (x, y, z) => !enLago(x, z, gran ? 0.8 : 0) && !paso(x, z, gran ? 2.9 : donde === 's' ? 1.6 : 0) && c.senda(x, z) > (gran ? 24 : 12), gran ? 'gran' : 'cri'); if (!q) continue; const h = alto(q.x + q.n.x * 0.3, q.y + q.n.y * 0.3, q.z + q.n.z * 0.3, donde === 't' ? -1 : 1), T = Math.min(h * 0.7, gran ? r.range(1.9, 3.8) : r.range(0.28, 1.05)); const em = P.metal ? 0.05 : r.range(0.35, 0.9); q.n.lerp(_ar.clone().multiplyScalar(donde === 't' ? -1 : 1), donde === 'p' ? 0.15 : 0.5).normalize(); poner(M, racimo(T, gran ? r.int(7, 11) : r.int(3, 7), em), q.x, q.y, q.z, 1, r() * TAU, q.n); foco(q.x + q.n.x * T * 0.55, q.y + q.n.y * T * 0.55, q.z + q.n.z * T * 0.55, K.a, (gran ? 2.3 : 0.55) * (0.5 + em), gran ? 13 : 5.5); if (gran) { if (donde === 's') solidos.push({ x: q.x, y: q.y, z: q.z, r: T * 0.2, h: T * 0.8 }); cosa(q.x + q.n.x * T * 0.45, q.y + q.n.y * T * 0.45, q.z + q.n.z * T * 0.45, T, nomC, P.metal ? 'Metal nativo' : 'Mineral', 'Ha crecido un milímetro cada siglo'); } }

    // vigas: prismas enormes que cruzan la sala de lado a lado
    if (tema === 'geoda') for (let i = 0, puestas = 0; i < 40 && puestas < 6; i++) { const q = elige('s', 3.0, (x, y, z) => c.senda(x, z) > 24 && !paso(x, z, 2.2) && !enLago(x, z, 0.3), 'viga'); if (!q) break; const az = r() * TAU, el = r.range(0.55, 1.05), dx = Math.cos(az) * Math.cos(el), dy = Math.sin(el), dz = Math.sin(az) * Math.cos(el); let L = 0.6, mal = false; while (L < 19 && c.en(q.x + dx * L, q.y + dy * L, q.z + dz * L) > 0) { if (dy * L < 2.3 && paso(q.x + dx * L, q.z + dz * L, 1.7)) mal = true; L += 0.3; } if (mal || L < 4.5 || (sima && Math.hypot(q.x + dx * L - sima.x, q.z + dz * L - sima.z) < sima.r + 1.6)) continue; puestas++;
      const R = clamp(L * r.range(0.045, 0.07), 0.24, 0.62), col = P.metal ? P.metal : mixColor(K.a, K.b, r() * 0.35), osc3 = col.clone().multiplyScalar(0.35), em = P.metal ? 0.05 : r.range(0.28, 0.6); M.prisma(V3(q.x - dx * 0.5, q.y - dy * 0.5, q.z - dz * 0.5), V3(dx, dy, dz), L + 1.6, R, 6, (t) => mixColor(osc3, col, 0.35 + 0.65 * t), { em, rot: r() * TAU, punta: 0.06, irreg: 0.14, tr: 1 }); for (let k = 1; k < 5; k++) foco(q.x + dx * L * k / 5, q.y + dy * L * k / 5, q.z + dz * L * k / 5, K.a, 0.9 * (0.5 + em), 8.5); for (let k = 0; k * 0.45 * dy < 1.7; k++) solidos.push({ x: q.x + dx * k * 0.45, y: q.y + dy * k * 0.45 - R * 1.2, z: q.z + dz * k * 0.45, r: R * 0.9, h: R * 2.4 }); cosa(q.x + dx * L * 0.4, q.y + dy * L * 0.4, q.z + dz * L * 0.4, 3, P.metal ? 'Viga de metal nativo' : 'Viga de cristal', P.metal ? 'Metal nativo' : 'Mineral', 'Cruza la sala entera'); }

    // la sala del fondo guarda algo grande
    if (B) { const y = (() => { let q = B.cy; while (c.en(B.x, q, B.z) > 0 && q > B.f - 2) q -= 0.1; return q; })(), h = alto(B.x, y, B.z, 1), T = Math.min(h * 0.82, 5.2); if (tema === 'setas') { const g = { alto: T, R: T * 0.52, talloR: 0.16, forma: fo, altoS: 1, motas: true, onda: 0.04, brillo: 1.4 }; poner(M, (m) => seta(m, r, Cs, 0, g), B.x, y - 0.1, B.z, 1, 0, null); solidos.push({ x: B.x, y, z: B.z, r: 0.5, h: T * 0.8 }); cosas.push({ x: B.x, y: y + T * 0.5, z: B.z, alto: T, nombre: 'La Seta Madre', clase: 'Hongo', nota: 'Todas las de la cueva salen de ella', hito: true }); } else { poner(M, racimo(T, 15, P.metal ? 0.1 : 1.15), B.x, y - 0.1, B.z, 1, r() * TAU, null); solidos.push({ x: B.x, y, z: B.z, r: T * 0.24, h: T * 0.85 }); cosas.push({ x: B.x, y: y + T * 0.45, z: B.z, alto: T, nombre: tema === 'lava' ? 'Corazón de Obsidiana' : P.metal ? 'Filón Madre' : 'Corazón de ' + nomC.replace(/^Cristal de |^Hielo /, (s) => (s[0] === 'H' ? 'Hielo ' : '')).replace(/^./, (s) => s.toUpperCase()), clase: 'Hito', nota: 'Late muy despacio, como si respirara', hito: true }); } foco(B.x, y + T * 0.7, B.z, K.a, 4.2, 17); foco(B.x + 1.5, y + T * 0.35, B.z - 1, K.b, 2.0, 10); }

    // la lava alumbra su sala
    if (poza?.lava) { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, d2 = i ? poza.r * 0.55 : 0; foco(poza.x + Math.cos(a) * d2, poza.y + 0.5, poza.z + Math.sin(a) * d2, K.a, 1.7, 19); } cosa(poza.x, poza.y, poza.z, 2, 'Pozo de lava', 'Formación', 'No se deja tocar'); } else if (poza) cosa(poza.x, poza.y, poza.z, 1.6, hie ? 'Lago helado' : 'Lago quieto', 'Agua', 'Tan inmóvil que refleja el techo entero');

    // pedruscos que cierran la boca por fuera
    const nEx = M.nv, rocaF = P.metal ? P.metal.clone().multiplyScalar(0.5) : uPerfil.uRoca.value.clone().multiplyScalar(Math.max(1.25, 0.15 / Math.max(lumi(uPerfil.uRoca.value), 0.01))); for (let i = 0; i < 15; i++) { const t = i / 14, a = lerp(-0.18, Math.PI + 0.18, t) + r.range(-0.07, 0.07), Rm = 2.55 + r.range(0.1, 0.7), v = Math.cos(a) * Rm, y = pl.f0 + 1.75 + Math.sin(a) * (Rm - 0.15), T = r.range(0.45, 0.95) * (i < 3 || i > 11 ? 1.45 : 1); let u = 1.0; while (u < 4.4 && campo.altura(pl.x0 + pl.dx * u - pl.dz * v, pl.z0 + pl.dz * u + pl.dx * v) < y - 0.25) u += 0.12; u += r.range(-0.25, 0.35); const x = pl.x0 + pl.dx * u - pl.dz * v, z = pl.z0 + pl.dz * u + pl.dx * v, w = r() * 40; M.bulto(x, y, z, T * r.range(0.85, 1.25), T * r.range(0.7, 1.0), T * r.range(0.85, 1.25), 2, (q) => rocaF.clone().multiplyScalar(0.75 + 0.5 * (0.5 + 0.5 * N.n3(q.x * 1.7 + w, q.y * 1.7, q.z * 1.7))), { f: (q) => 0.86 + 0.26 * N.n3(q.x * 1.3 + w, q.y * 1.3, q.z * 1.3) + 0.09 * N.n3(q.x * 3.7, q.y * 3.7 + w, q.z * 3.7) }); if (y < pl.f0 + 1.9) solidos.push({ x, y: y - T, z, r: T * 0.85, h: T * 1.9, fuera: true }); }
    for (let i = 0; i < 7; i++) { const lado = i % 2 ? 1 : -1, u = -r.range(1, Math.max(3, pl.largo * 0.7)), v = lado * (pl.ancho + r.range(0.4, 2.0)), x = pl.x0 + pl.dx * u - pl.dz * v, z = pl.z0 + pl.dz * u + pl.dx * v, y = campo.altura(x, z), T = r.range(0.25, 0.8), w = r() * 40; M.bulto(x, y + T * 0.2, z, T * 1.2, T * 0.8, T, 2, (q) => rocaF.clone().multiplyScalar(0.8 + 0.3 * N.n3(q.x * 2 + w, q.y * 2, q.z * 2)), { f: (q) => 0.88 + 0.24 * N.n3(q.x * 1.4 + w, q.y * 1.4, q.z * 1.4) }); }
    return { M, nEx, luces, cosas, solidos };
  }
  const hueco1 = (a, b) => { const d = Math.abs(a - b) % 1; return Math.min(d, 1 - d); };
  /** Luz de los focos en cada vértice, con dos tanteos de sombra a través de la roca. */
  function hornear(c, pos, nor, desde, hasta, luces, out, env = 0.22) {
    for (let i = desde; i < hasta; i++) { const x = pos[i * 3] + nor[i * 3] * 0.22, y = pos[i * 3 + 1] + nor[i * 3 + 1] * 0.22, z = pos[i * 3 + 2] + nor[i * 3 + 2] * 0.22; let R = 0, G = 0, B = 0; for (const l of luces) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > l.R2) continue; const cae = 1 - d2 / l.R2, d = Math.sqrt(d2) + 1e-4; let f = cae * cae / (0.6 + d2 * 0.16) * (Math.max(0, (nor[i * 3] * dx + nor[i * 3 + 1] * dy + nor[i * 3 + 2] * dz) / d) * 0.70 + env); if (f < 0.006) continue; if (d2 > 1.5) { if (c.en(x + dx * 0.33, y + dy * 0.33, z + dz * 0.33) < -0.12) f *= 0.28; if (c.en(x + dx * 0.68, y + dy * 0.68, z + dz * 0.68) < -0.12) f *= 0.28; } R += l.r * f; G += l.g * f; B += l.b * f; } const k = 0.80 / (1 + Math.max(R, G, B) * 0.42); out[i * 3] = R * k; out[i * 3 + 1] = G * k; out[i * 3 + 2] = B * k; }
  }
  /** Cuánta luz de fuera llega a un punto: por la boca y por la sima. */
  function deFuera(c, x, y, z, nx, ny, nz) {
    const s = c.senda(x, z), pl = c.pl, u = (x - pl.x0) * pl.dx + (z - pl.z0) * pl.dz; let e = u < 1.2 ? 1 : Math.exp(-Math.max(0, Math.max(u, s - 2.5) - 1.2) / 4.6); if (c.sima) { const S = c.sima, dx = S.x - x, dy = S.h - 1 - y, dz = S.z - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) || 1, h = Math.hypot(dx, dz); if (y < S.h + 1) { let k = S.r * S.r * 2.3 / (S.r * S.r + d2) * (0.25 + 0.75 * Math.max(0, (nx * dx + ny * dy + nz * dz) / d)) * (dy > 0 ? clamp(dy / d * 1.5 - 0.2, 0, 1) : 1); k += smooth(S.r * 1.35, S.r * 0.75, h) * Math.max(0, ny) * 0.55; if (h < S.r + 1.5 && y > S.h - 6) k = Math.max(k, smooth(-7, 0, y - S.h)); e = Math.max(e, k); } } return clamp(e, 0, 1.2);
  }

  /* ---------- montaje de cada cueva ---------- */
  const lista = [], mats = [], geos = [], tEsp = { mallar: 0, hornear: 0, rejilla: 0 };
  const uCom = { uEscC: { value: uPerfil.uEsc.value.y * 1.15 }, uTexR: uPerfil.uTexR };
  function materiales(c, K) {
    const u = { ...uCom, uGloA: { value: K.a }, uGloB: { value: K.b }, uRocaC: { value: K.pared }, uSueloC: { value: K.suelo }, uVetaK: { value: { lava: 2.6, hielo: 0.22, geoda: 0.35, setas: 0.18, gruta: 0.06 }[c.tema] }, uPozaC: { value: c.poza && c.espejoOk ? new THREE.Vector4(c.poza.x, c.poza.z, c.poza.r + 2.1, c.poza.y) : new THREE.Vector4(0, 0, 0, -1e9) }, uVuelta: { value: new THREE.Vector2(0, 0) }, uTipoC: { value: new THREE.Vector2(c.tema === 'hielo' ? 1 : 0, P.metal ? 1 : 0) } };
    const pared = (uu) => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }); parchear(m, U, 'cueva', { uniforms: uu, vertPars: GLSL_CUEVA_V, vertBegin: 'vec3 transformed=vec3(position);vCL=aLuz;vCD=aCue;', sinLampara: true, fragPars: GLSL_CUEVA_F + 'uniform sampler2D uTexR;uniform float uEscC;uniform vec3 uRocaC;uniform vec3 uSueloC;uniform vec2 uTipoC;\nfloat cVe;\n',
      color: /* glsl */`
        spPosCueva(gl_FrontFacing?vNormal:-vNormal);
        vec3 bw=pow(abs(cWN),vec3(4.0)); bw/=bw.x+bw.y+bw.z; vec3 rp=cW*uEscC,rp2=cW*uEscC*0.21+0.37;
        vec4 tx=texture2D(uTexR,rp.zy),ty=texture2D(uTexR,rp.xz),tz=texture2D(uTexR,rp.xy); vec4 tr=tx*bw.x+ty*bw.y+tz*bw.z; vec4 tr2=texture2D(uTexR,rp2.zy)*bw.x+texture2D(uTexR,rp2.xz)*bw.y+texture2D(uTexR,rp2.xy)*bw.z;
        vec2 dx=tx.rg*2.0-1.0,dy=ty.rg*2.0-1.0,dz=tz.rg*2.0-1.0; cN=normalize(cWN+(vec3(0.0,dx.y,dx.x)*bw.x+vec3(dy.x,0.0,dy.y)*bw.y+vec3(dz.x,dz.y,0.0)*bw.z)*mix(0.85,0.35,uTipoC.x));
        float n1=texture2D(uTexN,cW.xz*0.043+cW.y*0.021).r,n2=texture2D(uTexN,vec2(cW.x-cW.z,cW.y*1.7)*0.037+0.4).a; cHum=smoothstep(0.44,0.66,n1*0.7+n2*0.35); cHum=mix(cHum,0.55+0.45*cHum,uTipoC.x);
        float ton=1.0+(tr.a-0.45)*1.35+(tr2.a-0.45)*1.15; vec3 c=uRocaC*max(ton,0.25)*mix(0.50,1.12,smoothstep(0.05,0.55,tr.b)); c*=0.82+0.36*texture2D(uTexN,vec2(cW.y*0.13+n1*0.35,0.31)).r;
        c=mix(c,uSueloC*max(ton,0.3),smoothstep(0.60,0.90,cWN.y)*0.8); { float ori=smoothstep(0.55,0.02,cW.y-uPozaC.w+n1*0.25)*smoothstep(uPozaC.z+1.0,uPozaC.z-1.2,distance(cW.xz,uPozaC.xy)); c*=1.0-0.45*ori; cHum=max(cHum,ori); } c=mix(c,c*vec3(1.05,1.15,1.35)+vec3(0.01,0.03,0.05),uTipoC.x*n2); c*=1.0-0.35*cHum*(1.0-uTipoC.x);
        cVe=texture2D(uTexN,vec2(cW.x+cW.y*0.6,cW.z-cW.y*0.5)*0.052).b; diffuseColor.rgb=c;`,
      rough: 'roughnessFactor=mix(0.85,0.32,max(cHum,uTipoC.y*0.8));', normal: 'normal=normalize((viewMatrix*vec4(uVuelta.y>0.5?vec3(cN.x,-cN.y,cN.z):cN,0.0)).xyz);',
      emis: 'totalEmissiveRadiance+=mix(uGloA,uGloB,smoothstep(0.4,0.7,cHum))*smoothstep(0.50,0.98,cVe)*smoothstep(0.40,0.62,texture2D(uTexN,cW.zx*0.017+cW.y*0.02+0.2).r)*uVetaK*(1.0-min(vCD.y,1.0))*(0.75+0.25*sin(uT*0.6+cVe*20.0+cW.x*0.3));',
      luz: LUZ_CUEVA, final: 'outgoingLight+=spBrilloCueva(cN,max(cHum,uTipoC.y*0.7))*mix(vec3(1.0),diffuseColor.rgb*3.0,uTipoC.y)*mix(0.35,1.0,vCD.x);outgoingLight+=uTipoC.x*diffuseColor.rgb*vCL*0.5;' }); mats.push(m); return m; };
    const cosas = (uu) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, side: THREE.DoubleSide }); parchear(m, U, 'cuevacosa', { uniforms: uu, vertPars: GLSL_CUEVA_V + 'attribute vec4 aDat;varying vec4 vSpDat;\n', vertBegin: 'vec3 transformed=vec3(position);vCL=aLuz;vCD=aCue;vSpDat=aDat;', sinLampara: true, fragPars: GLSL_CUEVA_F + 'varying vec4 vSpDat;uniform vec2 uTipoC;\nfloat cCri;float cInt;\n',
      color: 'spPosCueva(gl_FrontFacing?vNormal:-vNormal);cCri=step(0.5,vCD.z);float cg=texture2D(uTexN,vec2(cW.x+cW.z,cW.y*0.8)*0.45).a;float cv=texture2D(uTexN,cW.xy*0.7+cW.zz*0.31).b;cN=normalize(cWN+(texture2D(uTexN,vec2(cW.x-cW.z,cW.y)*0.8).rga-0.5)*0.35*(1.0-cCri));diffuseColor.rgb*=mix(0.55+0.85*cg,0.45+0.6*cg,cCri);cHum=max(cCri,0.25);cInt=1.0;if(cCri>0.5){ vec3 ojo=cameraPosition; if(uVuelta.y>0.5)ojo.y=2.0*uVuelta.x-ojo.y; vec3 rd=refract(normalize(cW-ojo),cWN,0.62),a=cW+rd*0.18,b=cW+rd*0.62; float i1=texture2D(uTexN,vec2(a.x+a.z*0.7,a.y*0.45+a.z*0.3)*0.33).b,i2=texture2D(uTexN,vec2(b.x-b.z*0.8,b.y*0.4+b.x*0.2)*0.21).a; float fa=0.50+0.75*abs(dot(cWN,vec3(0.42,0.60,-0.68))); cInt=fa*(0.10+1.5*i2*i2+0.55*i1*i1); }',
      rough: 'roughnessFactor=mix(0.75,0.12,cCri);', normal: 'normal=normalize((viewMatrix*vec4(uVuelta.y>0.5?vec3(cN.x,-cN.y,cN.z):cN,0.0)).xyz);',
      emis: 'totalEmissiveRadiance+=vColor*vSpDat.y*(1.0-0.6*min(vCD.y,1.0))*(0.82+0.18*sin(uT*0.8+cW.x*0.9+cW.z*0.7))*mix(1.0,cInt*1.35,cCri);',
      luz: LUZ_CUEVA, final: 'outgoingLight+=spBrilloCueva(cN,cHum)*mix(vec3(0.6),vColor*1.4+0.25,cCri);if(cCri>0.5){ vec3 ojo=cameraPosition; if(uVuelta.y>0.5)ojo.y=2.0*uVuelta.x-ojo.y; vec3 V=normalize(ojo-cW); float cF=pow(max(1.0-abs(dot(cN,V)),0.0),4.0); outgoingLight+=vColor*(vCL*0.75+uGloA*0.05)*(0.25+0.95*cInt)+(vCL+uGloB*0.16)*cF*0.95; }' }); mats.push(m); return m; };
    return { u, pared: pared(u), cosas: cosas(u), espejo: c.espejoOk ? (() => { const v = { ...u, uVuelta: { value: new THREE.Vector2(c.poza.y, 1) } }; return { pared: pared(v), cosas: cosas(v) }; })() : null };
  }
  function* levantar(pl, k) {
    let t = now(); const c = yield* construir(pl, k), K = colores(c); K.C = { talo: new THREE.Color(0.50, 0.44, 0.52), sombrero: [K.b.clone().multiplyScalar(0.28), mixColor(K.b, new THREE.Color(0.6, 0.45, 0.6), 0.4).multiplyScalar(0.7)], mota: new THREE.Color(0.9, 0.86, 0.95), lamina: K.a.clone() }; c.espejoOk = !!c.poza && !c.poza.lava && Q.nivelCueva !== 'baja'; tEsp.rejilla += now() - t; yield; t = now();
    const g = yield* mallar(c); yield; const nv = g.pos.length / 3, nor = new Float32Array(nv * 3), cue = new Float32Array(nv * 4), luz = new Float32Array(nv * 3), v = V3(); for (let i = 0; i < nv; i++) { c.grad(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2], v, c.vox * 0.8); nor[i * 3] = v.x; nor[i * 3 + 1] = v.y; nor[i * 3 + 2] = v.z; }
    tEsp.mallar += now() - t; yield; t = now(); const A = amueblar(c, g, nor, K); yield; for (let i = 0; i < nv; i++) { const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2], nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2]; const ao = clamp(0.28 + 0.36 * clamp(c.en(x + nx * 0.7, y + ny * 0.7, z + nz * 0.7) / 0.7, 0, 1) + 0.36 * clamp(c.en(x + nx * 1.9, y + ny * 1.9, z + nz * 1.9) / 1.7, 0, 1), 0, 1); cue[i * 4] = ao; cue[i * 4 + 1] = deFuera(c, x, y, z, nx, ny, nz); cue[i * 4 + 2] = 0; cue[i * 4 + 3] = g.sob[i]; } yield; for (let i = 0; i < nv; i += 3000) { hornear(c, g.pos, nor, i, Math.min(nv, i + 3000), A.luces, luz); yield; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(g.pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('aCue', new THREE.BufferAttribute(cue, 4)); geo.setAttribute('aLuz', new THREE.BufferAttribute(luz, 3)); geo.setIndex(nv > 65535 ? new THREE.BufferAttribute(new Uint32Array(g.idx), 1) : new THREE.BufferAttribute(new Uint16Array(g.idx), 1)); geo.computeBoundingSphere(); geos.push(geo);
    const go = A.M.geo(), n2 = A.M.nv, p2 = go.attributes.position.array, q2 = go.attributes.normal.array, dat = go.attributes.aDat.array, cu2 = new Float32Array(n2 * 4), lu2 = new Float32Array(n2 * 3); for (let i = 0; i < n2; i++) { const ex = i >= A.nEx; cu2[i * 4] = ex ? 0.9 : 0.85; cu2[i * 4 + 1] = ex ? 1 : deFuera(c, p2[i * 3], p2[i * 3 + 1], p2[i * 3 + 2], q2[i * 3], q2[i * 3 + 1], q2[i * 3 + 2]); cu2[i * 4 + 2] = !ex && dat[i * 4 + 2] > 0.9 ? 1 : 0; cu2[i * 4 + 3] = -5; } hornear(c, p2, q2, 0, A.nEx, A.luces, lu2, 0.52); go.setAttribute('aCue', new THREE.BufferAttribute(cu2, 4)); go.setAttribute('aLuz', new THREE.BufferAttribute(lu2, 3)); geos.push(go); tEsp.hornear += now() - t; yield;
    const mt = materiales(c, K), G = new THREE.Group(); G.name = 'sp-cueva-' + k; const pon = (gg, m, or = 0) => { const q = new THREE.Mesh(gg, m); q.renderOrder = or; q.matrixAutoUpdate = false; q.updateMatrix(); G.add(q); return q; }; pon(geo, mt.pared).receiveShadow = true; pon(go, mt.cosas).receiveShadow = true; const espejo = [];
    if (mt.espejo) for (const [gg, m] of [[geo, mt.espejo.pared], [go, mt.espejo.cosas]]) { const q = pon(gg, m); q.scale.y = -1; q.position.y = 2 * c.poza.y; q.updateMatrix(); q.frustumCulled = false; espejo.push(q); }
    if (c.poza) { const gd = new THREE.CircleGeometry(c.poza.r + 2.2, 48).rotateX(-Math.PI / 2); geos.push(gd); const m = new THREE.ShaderMaterial({ transparent: !c.poza.lava, depthWrite: !!c.poza.lava, uniforms: { ...U, uGloA: { value: K.a }, uGloB: { value: K.b }, uPz: { value: new THREE.Vector4(c.poza.x, c.poza.z, c.poza.r, c.tema === 'hielo' ? 1 : 0) }, uEsp: { value: c.espejoOk ? 1 : 0 }, uHondo: { value: c.tema === 'hielo' ? new THREE.Color(0.030, 0.085, 0.13) : new THREE.Color(0.004, 0.012, 0.022).lerp(K.a, 0.012) } }, vertexShader: 'uniform float uCurv;varying vec3 vSpWorld;void main(){vec4 w=modelMatrix*vec4(position,1.0);vSpWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: c.poza.lava ? /* glsl */`
      uniform float uT;uniform sampler2D uTexN;uniform vec3 uGloA,uGloB;varying vec3 vSpWorld;void main(){ vec2 p=vSpWorld.xz; vec4 a=texture2D(uTexN,p*0.045+vec2(uT*0.004,uT*0.002)); float cr=texture2D(uTexN,p*0.10+a.rg*0.14-uT*0.003).b; float ca=smoothstep(0.25,0.85,a.r*0.55+cr*0.65+0.10*sin(uT*0.5+a.g*11.0)); vec3 c=mix(vec3(0.045,0.016,0.012)*(0.6+a.a),uGloA*2.6,ca)+uGloB*pow(cr,5.0)*3.6; gl_FragColor=vec4(c,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` : /* glsl */`
      uniform float uT;uniform sampler2D uTexN;uniform vec3 uGloA,uGloB,uHondo;uniform vec4 uPz;uniform float uEsp;varying vec3 vSpWorld;float h1(float n){return fract(sin(n*91.37)*43758.5453);}
      void main(){ vec2 p=vSpWorld.xz,g=vec2(0.0); float an=0.0; for(int i=0;i<3;i++){ float fi=float(i),t=uT/(3.4+fi)+fi*0.37,k=floor(t),f=fract(t); vec2 q=uPz.xy+(vec2(h1(k+fi*17.0),h1(k*1.7+fi*31.0))-0.5)*uPz.z*1.4; float d=distance(p,q),r=f*(3.4+fi)*0.85,w=exp(-(d-r)*(d-r)*25.0)*(1.0-f)*(1.0-f)*exp(-d*0.12); g+=(p-q)/max(d,0.05)*w*sin((d-r)*22.0); an+=w; }
      g*=1.0-uPz.w; an*=1.0-uPz.w; g+=(texture2D(uTexN,p*0.30+uT*0.010*(1.0-uPz.w)).ga-0.5)*mix(0.05,0.10,uPz.w); vec3 n=normalize(vec3(-g.x*0.35,1.0,-g.y*0.35)),V=normalize(cameraPosition-vSpWorld); float F=0.16+0.84*pow(1.0-clamp(dot(n,V),0.0,1.0),2.6); float cr=uPz.w*smoothstep(0.45,1.0,texture2D(uTexN,p*0.075).b); vec3 c=uHondo+uGloA*max(an,0.0)*0.22+cr*uGloA*0.10; F*=1.0-0.75*cr; if(uEsp>0.5)gl_FragColor=vec4(c/max(1.0-F,0.05)*0.6,1.0-F); else gl_FragColor=vec4(mix(c,uGloA*0.16+uHondo,F*0.8)+uGloA*0.05*smoothstep(0.45,0.8,texture2D(uTexN,p*0.06+g).r),0.96);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }); mats.push(m); const q = pon(gd, m, 2); q.position.set(c.poza.x, c.poza.y, c.poza.z); q.updateMatrix(); }
    if (c.sima) { // el rayo de luz que cae por la sima
      const S = c.sima, yF = Math.min(A0piso(c, S.x, S.z), S.h - 4), H = S.h + 0.5 - yF, gb = new THREE.CylinderGeometry(S.r * 0.92, S.r * 1.35, H, 28, 1, true); geos.push(gb); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U, uAl: { value: new THREE.Vector3(yF, H, Q.bloom === false ? 0.20 : 0.46) } }, vertexShader: 'varying vec3 vSpWorld;varying vec3 vNo;varying vec2 vUv2;void main(){vec4 w=modelMatrix*vec4(position,1.0);vSpWorld=w.xyz;vNo=normal;vUv2=uv;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: /* glsl */`
      uniform float uT;uniform float uDia;uniform vec3 uSunCol;uniform vec3 uHorizon;uniform vec3 uZenith;uniform sampler2D uTexN;uniform vec3 uAl;varying vec3 vSpWorld;varying vec3 vNo;varying vec2 vUv2;void main(){ vec3 V=normalize(cameraPosition-vSpWorld); float b=pow(min(abs(dot(normalize(vNo+1e-5),normalize(vec3(V.x,1e-4,V.z)))),1.0),3.4),t=clamp((vSpWorld.y-uAl.x)/uAl.y,0.0,1.0); float ra=0.55+0.6*texture2D(uTexN,vec2(vUv2.x*1.7,0.2+uT*0.004)).r; float po=0.7+0.6*texture2D(uTexN,vec2(vUv2.x*3.0,t*0.9-uT*0.012)).a; vec3 c=(uSunCol*uDia*0.30+uHorizon*0.16+uZenith*0.10)*b*ra*po*smoothstep(0.0,0.22,t)*mix(0.55,1.0,t)*smoothstep(1.0,0.93,t); float mc=max(max(c.r,c.g),max(c.b,1e-4)); c=pow(c/mc,vec3(1.7))*mc; gl_FragColor=vec4(c*uAl.z,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }); mats.push(m); const q = pon(gb, m, 3); q.position.set(S.x, yF + H / 2, S.z); q.updateMatrix(); }
    { // motas en el aire
      const n = Math.round(({ lava: 150, setas: 190, gruta: 90, geoda: 110, hielo: 90 }[c.tema]) * (Q.particulas ?? 1)), p = new Float32Array(n * 3), s = new Float32Array(n), R = makeRng(P.seed, 'motas' + k); let i = 0; for (let q = 0; q < n * 14 && i < n; q++) { const sa = pl.salas[Math.floor(R() * pl.salas.length)], x = sa.x + (R() - 0.5) * 2 * sa.rx, z = sa.z + (R() - 0.5) * 2 * sa.rz, y = sa.f + R() * sa.ry * 1.5; if (c.en(x, y, z) < 0.5) continue; p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; s[i++] = R(); }
      const gm = new THREE.BufferGeometry(); gm.setAttribute('position', new THREE.BufferAttribute(p.slice(0, i * 3), 3)); gm.setAttribute('aS', new THREE.BufferAttribute(s.slice(0, i), 1)); geos.push(gm); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: U.uT, uGloA: { value: K.a }, uGloB: { value: K.b }, uPxC: { value: 600 }, uSube: { value: c.tema === 'lava' ? 0.5 : 0 } }, vertexShader: 'attribute float aS;uniform float uT,uPxC,uSube;varying float vS;varying float vB;void main(){ vec3 p=position; float a=aS*43.0; p+=vec3(sin(uT*0.31+a),sin(uT*0.23+a*1.7)*0.7,cos(uT*0.27+a*2.3))*(0.5+aS*0.6); p.y+=uSube*(fract(uT*0.12+aS*7.0)-0.5)*5.0; vS=aS; vB=max(0.45+0.55*sin(uT*(0.7+aS)+a*3.0),0.0); vec4 mv=viewMatrix*vec4(p,1.0); gl_PointSize=clamp(uPxC*(0.020+0.030*fract(aS*13.0))/max(-mv.z,0.3),1.5,26.0); gl_Position=projectionMatrix*mv; }', fragmentShader: `uniform vec3 uGloA,uGloB;varying float vS;varying float vB;void main(){ float r=length(gl_PointCoord-0.5)*2.0; float a=exp(-r*r*7.0)+0.25*exp(-r*r*2.0)-0.04; if(a<0.004||r>1.0)discard; gl_FragColor=vec4(mix(uGloA,uGloB,step(0.7,fract(vS*17.0)))*a*vB*1.7,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }); mats.push(m); const q = new THREE.Points(gm, m); q.frustumCulled = false; q.renderOrder = 4; G.add(q); c.motas = m; }
    G.visible = false; grupo.add(G); Object.assign(c, { G, espejo, luces: A.luces, cosas: A.cosas, solidos: A.solidos, tri: g.idx.length / 3, triCosas: go.index.count / 3 }); { const L = (P.metal && c.tema === 'geoda' ? ['Mina Madre', 'Veta del Fondo', 'Mina Vieja'] : NOMBRES_CUEVA[c.tema]).filter((n) => !lista.some((q) => q.nombre === n)); c.nombre = c.r.pick(L); } c.F2 = null; return c;
  }
  const A0piso = (c, x, z) => { let y = c.A.cy; while (c.en(x, y, z) > 0 && y > c.A.f - 3) y -= 0.15; return y; };

  /* ---------- buscar sitio y tallar la entrada (antes de que nazca el terreno) ---------- */
  /** Donde todo es llano se levanta un cerro, a la vista de la plataforma, y la cueva va dentro. */
  function conLoma() {
    const r = makeRng(P.seed, 'loma'), nada = !!liq && (liq.tipo === 'agua' || liq.tipo === 'exotico' || liq.tipo === 'hielo'); const L = [];
    for (let i = 0; i < 90; i++) { const a = r() * TAU, d = r.range(campo.pad.r + 95, campo.pad.r + 215), x = Math.cos(a) * d, z = Math.sin(a) * d, h = campo.altura(x, z); if (h < (nada ? -9 : 1.5)) continue; let seco = 1e9; for (let k = 1; k < 9; k++) seco = Math.min(seco, campo.altura(x * k / 9, z * k / 9)); if (seco < (nada ? -9 : 1)) continue; L.push({ x, z, r: r.range(66, 76), h: Math.max(h, 1.5) + r.range(17, 21), n: (seco < -0.9 ? 30 : 0) + Math.abs(d - campo.pad.r - 130) / 20 + (h < 0.5 ? 15 : 0) + r() * 4 }); }
    L.sort((a, b) => a.n - b.n); for (const l of L.slice(0, 5)) { campo.lomas.push(l); campo.invalidarCache(); const pl = buscar(0, 22, l.r + 2, null, l); if (pl) return pl; campo.lomas.pop(); } campo.invalidarCache(); return null;
  }
  const planes = []; { const a = buscar(0, campo.pad.r + 62, 330, null) || conLoma(); if (a) planes.push(a); yield; if (Q.nivelCueva !== 'baja') { const b = buscar(1, 380, 900, a); if (b) planes.push(b); } } yield;
  if (!planes.length) return null;
  const capA = uPerfil.uCapA.value, capB = uPerfil.uCapB.value; let nCap = 0;
  // primero se levantan (con el relieve sin tocar) y después se talla todo a la vez
  for (const p of planes) p.ancho = 3.1; const ficha = (p) => ({ cx: p.salas[0].x, cz: p.salas[0].z, radio: Math.hypot(p.salas[0].x - p.x0, p.salas[0].z - p.z0) + 20, boca: 0, ex: p.x0, ez: p.z0, corredor: { x0: p.x0, z0: p.z0, dx: p.dx, dz: p.dz, largo: p.largo, ancho: p.ancho, suelo0: p.f0, suelo1: p.hi } });
  planes.forEach((p, k) => { campo.cuevas.push(ficha(p)); campo.invalidarCache(); });
  for (const [k, p] of planes.entries()) {
    const c = yield* levantar(p, k), f = campo.cuevas[k], t0 = p.tramos[0]; lista.push(c); f.nombre = c.nombre; f.boca = c.sima ? c.sima.r + 2.2 : 0; if (c.sima) { f.cx = c.sima.x; f.cz = c.sima.z; f.radio = Math.hypot(c.sima.x - p.x0, c.sima.z - p.z0) + 16; }
    const t1 = p.tramos[1], k0 = (uBoca + 1.6) / 3.4; capA[nCap].set(lerp(t0.ax, t0.bx, k0), lerp(t0.ay, t0.by, k0), lerp(t0.az, t0.bz, k0), t0.ra); capB[nCap].set(t1.bx, t1.by, t1.bz, t0.ra * 0.74 + 0.36); nCap++; if (c.sima) { capA[nCap].set(c.sima.x, c.sima.y0, c.sima.z, c.sima.r); capB[nCap].set(c.sima.x, c.sima.y1 + 1, c.sima.z, 1e4); nCap++; }
  }
  uPerfil.uNumCap.value = nCap;

  /* ---------- consultas ---------- */
  let dentroJ = null, pisoJ = 0, luzS = 1, camD = null, luzQ = 1, avisada = null, hondo = false; const _g = V3();
  const enCaja = (c, x, z, m = 0) => x > c.caja[0] - m && x < c.caja[2] + m && z > c.caja[1] - m && z < c.caja[3] + m;
  /** El trecho de la boca, donde el talud aún no cubre el túnel. */
  function enBoca(c, x, y, z, u0) { const p = c.pl, u = (x - p.x0) * p.dx + (z - p.z0) * p.dz; return u > u0 && u < 3.6 && Math.abs(-(x - p.x0) * p.dz + (z - p.z0) * p.dx) < 2.35 && y < p.f0 + 4.4 && y > p.f0 - 1.2; }
  function bajoTierra(c, x, y, z) { // ¿está este punto en el aire de la cueva, por debajo del terreno?
    if (!enCaja(c, x, z) || y < c.caja[4] || y > c.caja[5]) return false; if (c.en(x, y, z) <= 0) return false; if (enBoca(c, x, y, z, Math.max(uBoca, 0.4))) return true; if (c.sima && Math.hypot(x - c.sima.x, z - c.sima.z) < c.sima.r + 0.1) return true; return y < campo.altura(x, z) - 0.05;
  }
  function suelo(x, z, pie) {
    for (const c of lista) { if (!enCaja(c, x, z)) continue; let y = pie + 1.0; const umbral = enBoca(c, x, pie + 0.5, z, uBoca - 0.1); if (!umbral && !bajoTierra(c, x, y, z)) { y = pie + 1.7; if (!bajoTierra(c, x, y, z)) { if (dentroJ === c && pie < campo.altura(x, z) - 1.2) return pisoJ; continue; } }
      let v = c.en(x, y, z), ant = v, ya = y; for (let i = 0; i < 900 && v > 0; i++) { ant = v; ya = y; y -= clamp(v * 0.7, 0.06, 0.5); if (y < c.caja[4]) return c.caja[4]; v = c.en(x, y, z); } const t = v > 0 ? 1 : ant / (ant - v || 1); y = ya + (y - ya) * t; if (dentroJ === c) pisoJ = y; return y; }
    return null;
  }
  function techo(x, z, y) { for (const c of lista) { if (!bajoTierra(c, x, y + 1.0, z)) continue; let h = y + 1.0; for (let i = 0; i < 60; i++) { const v = c.en(x, h, z); if (v <= 0) return h; h += clamp(v * 0.7, 0.05, 0.6); if (h > y + 8) return null; if (c.sima && h > c.sima.h) return null; } } return null; }
  function empujar(p, RAD, ALTO) {
    dentroJ = null; for (const c of lista) { if (!enCaja(c, p.x, p.z, 1)) continue; let dentro = false; for (const h of [0.6, 1.0, 1.5]) if (bajoTierra(c, p.x, p.y + h, p.z)) dentro = true; const u = (p.x - c.pl.x0) * c.pl.dx + (p.z - c.pl.z0) * c.pl.dz; if (!dentro && !(c.ultimoDentro && p.y < campo.altura(p.x, p.z) - 1.2)) { c.ultimoDentro = false; continue; } c.ultimoDentro = true; dentroJ = c; if (u < uBoca + 0.1 && c.senda(p.x, p.z) < 4) continue;
      for (let it = 0; it < 4; it++) { let mov = false; for (const h of [0.55, 1.05, ALTO - 0.15]) { const v = c.en(p.x, p.y + h, p.z); if (v >= RAD) continue; c.grad(p.x, p.y + h, p.z, _g); const l = Math.hypot(_g.x, _g.z); if (l < (h < 1 ? 0.78 : 0.3)) continue; /* una cuesta no es una pared */ const d = Math.min(0.3, (RAD - v) * 0.85); p.x += _g.x / l * d; p.z += _g.z / l * d; mov = true; } if (!mov) break; }
      if (c.poza?.lava) { const dx = p.x - c.poza.x, dz = p.z - c.poza.z, d = Math.hypot(dx, dz) || 1e-3; let r = c.poza.r + 0.1; if (d < r && p.y < c.poza.y + 1.5) { p.x = c.poza.x + dx / d * r; p.z = c.poza.z + dz / d * r; } } }
  }
  function colisiones(x, z, R, cols) { for (const c of lista) if (enCaja(c, x, z, 12)) for (const s of c.solidos) if (Math.hypot(s.x - x, s.z - z) < R + s.r + 1) cols.push(s.col || (s.col = { x: s.x, y: s.y, z: s.z, r: s.r, h: s.h, alto: s.h, e: { mat: 'roca' } })); }
  function mirar(o, dir, alcance) {
    let m = null; for (const c of lista) { if (!enCaja(c, o.x, o.z, 45)) continue; const dentro = bajoTierra(c, o.x, o.y, o.z);
      if (!dentro) { const ex = c.pl.x0 + c.pl.dx * 1.2 - o.x, ey = c.pl.f0 + 1.9 - o.y, ez = c.pl.z0 + c.pl.dz * 1.2 - o.z, d = Math.hypot(ex, ey, ez); if (d < alcance && d > 1 && (ex * dir.x + ey * dir.y + ez * dir.z) / d > 0.93) m = { clave: c.nombre, nombre: c.nombre, clase: 'Cueva', x: o.x + ex, y: o.y + ey, z: o.z + ez, alto: 4.4, dist: d, nota: 'La entrada baja hasta una sala grande', hito: true }; continue; }
      for (const q of c.cosas) { const vx = q.x - o.x, vy = q.y - o.y, vz = q.z - o.z, t = vx * dir.x + vy * dir.y + vz * dir.z; if (t < 0.4 || t > alcance || (m && t > m.dist)) continue; const pe = Math.hypot(vx - dir.x * t, vy - dir.y * t, vz - dir.z * t); if (pe > Math.min(q.alto * 0.45, 2.4) + 0.25) continue; if (c.en(o.x + vx * 0.5, o.y + vy * 0.5, o.z + vz * 0.5) < -0.1) continue; m = { clave: q.nombre, nombre: q.nombre, latin: '', clase: q.clase, x: q.x, y: q.y, z: q.z, alto: q.alto, dist: t, nota: q.nota, hito: !!q.hito }; } }
    return m;
  }
  function luzEn(p) { for (const c of lista) if (bajoTierra(c, p.x, p.y, p.z)) return clamp(deFuera(c, p.x, p.y, p.z, 0, 1, 0), 0, 1); return 1; }
  const oscuro = new THREE.Color();
  function update(cam, dt, ec, jug) {
    camD = null; hondo = false; for (const c of lista) { const d = Math.hypot(cam.x - c.pl.x0, cam.z - c.pl.z0), den = bajoTierra(c, cam.x, cam.y, cam.z); if (den) { camD = c; hondo = c.senda(cam.x, cam.z) > 23 && !(c.sima && Math.hypot(cam.x - c.sima.x, cam.z - c.sima.z) < c.sima.r + 1.5 && cam.y > c.sima.y0 + 1); } c.G.visible = den || d < 240 || (c.sima && Math.hypot(cam.x - c.sima.x, cam.z - c.sima.z) < 90); const lago = den && c.poza && cam.y > c.poza.y && c.senda(cam.x, cam.z) > 18 || (!den && c.sima && Math.hypot(cam.x - c.sima.x, cam.z - c.sima.z) < 25); for (const e of c.espejo) e.visible = !!lago; }
    luzQ = luzEn(cam); luzS = dt > 0 ? lerp(luzS, luzQ, damp(2.6, dt)) : luzQ; const w = U.uFogCueva.value; if (camD) { const K = camD.luces.length ? oscuro.setRGB(0.012, 0.012, 0.020) : oscuro.setRGB(0, 0, 0); w.set(K.r, K.g, K.b, 0.020 * (1 - luzS)); } else w.w = 0;
  }
  const api = {
    grupo, lista, update, suelo, techo, empujar, colisiones, mirar, luces() {}, tiempos: tEsp,
    /** En el pozo de la sima sopla el aire: el propulsor no se agota y siempre se puede salir volando. */
    enSima(p) { for (const c of lista) if (c.sima && p.y > c.A.f - 2 && p.y < c.sima.h + 3.5 && Math.hypot(p.x - c.sima.x, p.z - c.sima.z) < c.sima.r + 0.7) return true; return false; },
    luzExterior: () => luzS, medir(p) { luzS = luzEn(p); return luzS; },
    /** Los ojos se hacen a la oscuridad: dentro, la exposición deja de depender de la hora. */
    exposicion: (p, ec) => lerp(1.55 / Math.max(0.2, ec?.exposicion ?? 1), 1, smooth(0.05, 0.75, luzS)),
    get dentro() { return dentroJ; }, get hondo() { return hondo; }, get camaraDentro() { return camD; },
    set px(v) { for (const c of lista) if (c.motas) c.motas.uniforms.uPxC.value = v; },
    /** Cueva en la que se acaba de entrar (una vez por visita), para anunciarla. */
    novedad() { const c = dentroJ && dentroJ.senda && luzS < 0.5 ? dentroJ : null; if (!c) { if (!dentroJ) avisada = null; return null; } if (avisada === c) return null; avisada = c; return c; },
    dispose() { for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); for (const c of lista) { c.F = null; } lista.length = 0; grupo.clear(); },
  };
  return api;
}
