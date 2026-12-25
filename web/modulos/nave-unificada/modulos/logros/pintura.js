/*
  pintura.js · Las pinturas del casco de La Malkevnia: dibujo, vista previa y aplicación a las naves del proyecto.

  Una paleta es { casco, placas, franja, motor, cristal, rotulo?, motivo?, acentos? }. El motivo es un dibujo hecho con
  primitivas en coordenadas del costado: u = 0 en la proa … 1 en la popa, v = 0 en el lomo … 1 en la quilla.
  Las mismas primitivas valen para la miniatura del hangar (SVG), para la textura de la maqueta (canvas) y para
  repintar el casco de universo-3d, porque los tres usan el mismo desplegado del casco.

  Nada de esto importa Three.js: `repintarNave` recibe THREE como parámetro.
*/

/** Casco de universo-3d/ship.js. Proa en z = Z0, popa en z = Z1; cuadernas [s, semieje x, semieje y, desplazamiento y]. */
export const Z0 = -5.75, Z1 = 4.55;
const CUADERNAS = [[0, .015, .012, -.12], [.025, .17, .11, -.11], [.07, .36, .24, -.08], [.15, .58, .40, -.04], [.26, .78, .56, 0], [.40, .90, .67, .02],
  [.56, .94, .70, .02], [.72, .90, .68, .01], [.86, .80, .62, 0], [1, .68, .54, 0]];
const EXP = 2.6;   // superelipse de la sección
export function seccion(s) {
  s = Math.min(1, Math.max(0, s));
  let i = 0; while (i < CUADERNAS.length - 2 && s > CUADERNAS[i + 1][0]) i++;
  const a = CUADERNAS[Math.max(0, i - 1)], b = CUADERNAS[i], c = CUADERNAS[i + 1], d = CUADERNAS[Math.min(CUADERNAS.length - 1, i + 2)];
  const t = (s - b[0]) / (c[0] - b[0]), t2 = t * t, t3 = t2 * t;
  const cr = (k) => 0.5 * (2 * b[k] + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3);
  return { rx: cr(1), ry: cr(2), yo: cr(3) };
}
/** Punto del casco: u a lo largo (0 proa, 1 popa), a alrededor (0 quilla, .25 estribor, .5 lomo, .75 babor). */
export function puntoCasco(u, a, escala = 1) {
  const S = seccion(u), th = -Math.PI / 2 + a * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), e = 2 / EXP;
  return [S.rx * escala * Math.sign(c) * Math.abs(c) ** e, S.yo + S.ry * escala * Math.sign(s) * Math.abs(s) ** e, Z0 + (Z1 - Z0) * u];
}

/* ── color ── */
const hexRGB = (h) => { const m = /^#([0-9a-f]{6})$/i.exec(h || ''); const n = m ? parseInt(m[1], 16) : 0xffffff; return [n >> 16, (n >> 8) & 255, n & 255]; };
const rgbHex = (c) => '#' + c.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
export const mezclar = (a, b, t) => { const x = hexRGB(a), y = hexRGB(b); return rgbHex(x.map((v, i) => v + (y[i] - v) * t)); };
export const luz = (h) => { const [r, g, b] = hexRGB(h).map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const rgba = (h, a) => { const [r, g, b] = hexRGB(h); return `rgba(${r},${g},${b},${a})`; };
export const contraste = (a, b) => { const x = luz(a), y = luz(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
/** Completa una paleta: color del rótulo legible sobre el casco y valores por defecto (la perla de fábrica). */
export function completar(p) {
  const q = { casco: '#e9e6ef', placas: '#2e2c38', franja: '#7a4fd0', motor: '#9a6bff', cristal: '#7fd6ff', motivo: null, acentos: [], ...(p || {}) };
  if (!q.rotulo) { const osc = mezclar(q.franja, '#0a0614', .62), cla = mezclar(q.franja, '#ffffff', .62); q.rotulo = contraste(osc, q.casco) >= contraste(cla, q.casco) ? osc : cla; }
  return q;
}

/* ── motivos ── */
const azar = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// cinta: polígono alrededor de una línea central, con grosor variable (sin degradados: tres capas de alfa creciente)
function cinta(f, grosor, color, alfa, u0 = .1, u1 = .97, n = 26) {
  const capas = [];
  for (const [g, a] of [[1, .35], [.62, .5], [.28, .8]]) {
    const arr = [], aba = [];
    for (let i = 0; i <= n; i++) { const t = i / n, u = u0 + (u1 - u0) * t, w = grosor * g * Math.sin(Math.PI * Math.min(1, t * 1.02 + .02)) ** .6, v = f(u); arr.push([u, v - w]); aba.unshift([u, v + w]); }
    capas.push({ t: 'forma', pts: [...arr, ...aba], c: color, a: alfa * a });
  }
  return capas;
}
const linea = (pts, w, c, a = 1) => ({ t: 'linea', pts, w, c, a });
const punto = (u, v, r, c, a = 1) => ({ t: 'punto', u, v, r, c, a });
const arco = (u, v, r, w, c, a = 1, de = 0, hasta = Math.PI * 2) => ({ t: 'linea', w, c, a, pts: Array.from({ length: 33 }, (_, i) => { const th = de + (hasta - de) * i / 32; return [u + Math.cos(th) * r, v + Math.sin(th) * r * RAZON]; }) });
const RAZON = 3.3;   // en el costado, 1 de v mide unas 3,3 veces menos que 1 de u: así los círculos salen redondos
const MOTIVOS = {
  aurora(p) {
    const [b = '#b39bff'] = p.acentos;
    return [...cinta((u) => .30 + .10 * Math.sin(u * 8.5), .13, p.franja, .62), ...cinta((u) => .42 + .12 * Math.sin(u * 7 + 1.4), .10, b, .6, .18), ...cinta((u) => .22 + .08 * Math.sin(u * 11 + 2.6), .07, p.motor, .7, .3)];
  },
  astrolabio(p) {
    const o = [], c = p.franja;
    for (const [r, w] of [[.052, .0035], [.082, .002], [.112, .0045]]) o.push(arco(.5, .42, r, w, c, .95));
    for (let i = 0; i < 24; i++) { const th = i / 24 * Math.PI * 2, r0 = .095, r1 = i % 6 ? .106 : .112; o.push(linea([[.5 + Math.cos(th) * r0, .42 + Math.sin(th) * r0 * RAZON], [.5 + Math.cos(th) * r1, .42 + Math.sin(th) * r1 * RAZON]], .002, c, .9)); }
    o.push(linea([[.5 - .1, .42 + .06 * RAZON], [.5 + .1, .42 - .06 * RAZON]], .0045, c, .95), punto(.5, .42, .009, c));
    const con = [[.13, .36], [.18, .24], [.235, .33], [.30, .22], [.34, .38], [.235, .33]];
    o.push(linea(con, .0016, c, .7)); con.forEach(([u, v], i) => o.push(punto(u, v, i === 2 ? .007 : .0045, mezclar(c, '#ffffff', .5))));
    const cola = [[.70, .28], [.76, .40], [.83, .30], [.90, .42]]; o.push(linea(cola, .0016, c, .7)); cola.forEach(([u, v]) => o.push(punto(u, v, .0045, mezclar(c, '#ffffff', .5))));
    return o;
  },
  bigotes(p) {
    const o = [], r = p.franja, [m = '#d9b38f'] = p.acentos;
    for (let i = 0; i < 6; i++) { const u = .60 + i * .062; o.push({ t: 'forma', c: m, a: .85, pts: [[u, .02], [u + .02, .02], [u + .034, .22], [u + .022, .46], [u + .012, .24]] }); }
    for (const [v0, v1] of [[.40, .28], [.47, .44], [.54, .60]]) o.push(linea([[.055, v0], [.12, (v0 + v1) / 2 - .012], [.205, v1]], .003, p.rotulo, .85));
    o.push(punto(.0, .45, .03, r, 1));
    for (const [u, v] of [[.40, .36], [.46, .28], [.52, .37]]) { o.push(punto(u, v, .011, r, .95)); for (const [du, dv] of [[-.014, -.045], [-.005, -.066], [.006, -.066], [.015, -.045]]) o.push(punto(u + du, v + dv, .0048, r, .95)); }
    return o;
  },
  nebulosa(p) {
    const z = azar(77), o = [], cs = [p.franja, p.motor, p.cristal, ...p.acentos];
    for (let i = 0; i < 22; i++) o.push({ t: 'mancha', u: .08 + z() * .9, v: .08 + z() * .55, r: .05 + z() * .1, c: cs[i % cs.length], a: .30 + z() * .25 });
    for (let i = 0; i < 130; i++) o.push(punto(.04 + z() * .94, .03 + z() * .68, .0012 + z() ** 4 * .004, '#ffffff', .55 + z() * .45));
    return o;
  },
  eclipse(p) {
    const o = [], c = p.franja, z = azar(5);
    o.push({ t: 'mancha', u: .40, v: .40, r: .17, c, a: .55 });
    for (let i = 0; i < 40; i++) { const th = i / 40 * Math.PI * 2, r = .088 + z() * .055; o.push(linea([[.40 + Math.cos(th) * .078, .40 + Math.sin(th) * .078 * RAZON], [.40 + Math.cos(th) * r, .40 + Math.sin(th) * r * RAZON]], .0022, c, .5)); }
    o.push(punto(.40, .40, .075, '#040308'), arco(.40, .40, .076, .006, mezclar(c, '#ffffff', .45), 1));
    o.push(linea([[.05, .035], [.3, .02], [.98, .02]], .006, c, .85));
    return o;
  },
  moqueta(p) {   // la moqueta de un salón recreativo: garabatos, triángulos y confeti
    const z = azar(1983), o = [], cs = [p.franja, p.motor, ...p.acentos, '#ffffff'];
    for (let i = 0; i < 46; i++) {
      const u = .05 + z() * .92, v = .05 + z() * .62, c = cs[i % cs.length], k = i % 4, r = .009 + z() * .012, g = z() * 6.28;
      if (k === 0) o.push({ t: 'forma', c, a: .95, pts: [0, 1, 2].map((j) => [u + Math.cos(g + j * 2.094) * r, v + Math.sin(g + j * 2.094) * r * RAZON]) });
      else if (k === 1) o.push(arco(u, v, r, .003, c, .95));
      else if (k === 2) o.push(linea(Array.from({ length: 9 }, (_, j) => [u + (j - 4) * r * .55, v + (j % 2 ? 1 : -1) * r * RAZON * .45]), .0034, c, .95));
      else o.push(punto(u, v, r * .35, c, .95));
    }
    return o;
  },
  faro(p) {   // siete costillas y tres anillos, como las torres de los Fareros
    const o = [], c = p.placas, g = p.franja;
    for (let i = 0; i < 7; i++) { const u = .20 + i * .105; o.push(linea([[u, .02], [u - .006, .35], [u, .72]], .0042, c, .8)); }
    for (const v of [.16, .34, .56]) o.push(linea([[.12, v], [.5, v - .01], [.96, v]], .0036, c, .75));
    o.push({ t: 'mancha', u: .515, v: .25, r: .12, c: g, a: .5 }, punto(.515, .25, .018, mezclar(g, '#ffffff', .6)), arco(.515, .25, .026, .0045, g, 1));
    for (const [du, dv] of [[-.17, -.07], [-.17, .07], [.17, -.07], [.17, .07]]) o.push({ t: 'forma', c: g, a: .22, pts: [[.515, .25], [.515 + du, .25 + dv - .05], [.515 + du, .25 + dv + .05]] });
    return o;
  },
  cobre(p) {   // chapa remachada, con los colores del recalentado hacia las toberas
    const o = [], z = azar(43), os = mezclar(p.casco, '#1a0d08', .5);
    for (const [u, c, a] of [[.78, '#c89bff', .30], [.87, '#6f8dff', .38], [.95, '#59d3ff', .42]]) for (let i = 0; i < 4; i++) o.push({ t: 'mancha', u, v: .1 + i * .18, r: .1, c, a });
    for (let i = 0; i < 9; i++) { const u = .12 + i * .098; o.push(linea([[u, .03], [u, .74]], .002, os, .8)); for (let j = 0; j < 10; j++) o.push(punto(u + .007, .06 + j * .07, .0019, mezclar(p.casco, '#ffffff', .45), .9)); }
    for (const [u, v] of [[.18, .3], [.42, .5], [.61, .2]]) o.push({ t: 'forma', c: mezclar(p.casco, '#ffffff', .12 + z() * .1), a: .8, pts: [[u, v], [u + .06, v - .02], [u + .062, v + .17], [u + .002, v + .19]] });
    return o;
  },
  honor(p) {   // la ruta del ocho y dos rosas de líneas largas
    const o = [], c = p.franja, d = mezclar(p.placas, p.franja, .15);
    o.push(linea([[.03, .42], [.2, .30], [.55, .14], [.97, .10]], .006, d, .95), linea([[.05, .50], [.25, .46], [.6, .62], [.97, .56]], .004, d, .9));
    const ocho = Array.from({ length: 65 }, (_, i) => { const t = i / 64 * Math.PI * 2, k = 1 / (1 + Math.sin(t) ** 2); return [.47 + Math.cos(t) * k * .115, .36 + Math.sin(t) * Math.cos(t) * k * .115 * RAZON]; });
    o.push(linea(ocho, .0095, d, 1), linea(ocho, .0042, c, 1));
    for (let i = 0; i < 10; i++) { const t = (i + .5) / 10 * Math.PI * 2, k = 1 / (1 + Math.sin(t) ** 2); o.push(punto(.47 + Math.cos(t) * k * .115, .36 + Math.sin(t) * Math.cos(t) * k * .115 * RAZON, .0062, '#ffffff')); }
    for (const [u, v, r] of [[.80, .30, .03], [.24, .22, .02]]) o.push({ t: 'forma', c: d, a: 1, pts: Array.from({ length: 16 }, (_, i) => { const th = i / 16 * Math.PI * 2, q = i % 2 ? r * .28 : i % 4 ? r * .62 : r; return [u + Math.cos(th) * q, v + Math.sin(th) * q * RAZON]; }) });
    return o;
  },
};
export const NOMBRES_MOTIVO = Object.keys(MOTIVOS);
const motivo = (p) => (MOTIVOS[p.motivo] ? MOTIVOS[p.motivo](p) : []);

/* ── miniatura del hangar (SVG, de perfil y con la proa a la derecha) ── */
const EX = 18, EY = 21.5, CY = 52, X = (z) => 246 - (z - Z0) * EX;
const f1 = (n) => (+n).toFixed(1);
const costado = (u, v) => { const S = seccion(u); return [X(Z0 + (Z1 - Z0) * u), CY - S.yo * EY - S.ry * EY * Math.cos(Math.PI * v)]; };
const camino = (pts, cerrar) => 'M' + pts.map(([x, y]) => f1(x) + ' ' + f1(y)).join('L') + (cerrar ? 'z' : '');
const CONTORNO = (() => { const n = 34, a = [], b = []; for (let i = 0; i <= n; i++) { const u = (i / n) ** 1.35; a.push(costado(u, 0)); b.unshift(costado(u, 1)); } return camino([...a, ...b], true); })();
const QUILLA = (() => { const n = 24, a = [], b = []; for (let i = 0; i <= n; i++) { const u = (i / n) ** 1.35; a.push(costado(u, .74)); b.unshift(costado(u, 1)); } return camino([...a, ...b], true); })();
export function svgNave(paleta, id = 'n') {
  const p = completar(paleta);
  const prim = motivo(p).map((m) => {
    const a = m.a === 1 || m.a == null ? '' : ` opacity="${(+m.a).toFixed(2)}"`;
    if (m.t === 'linea') return `<path d="${camino(m.pts.map(([u, v]) => costado(u, v)))}" fill="none" stroke="${m.c}" stroke-width="${f1(Math.max(.5, m.w * 185))}" stroke-linecap="round" stroke-linejoin="round"${a}/>`;
    if (m.t === 'forma') return `<path d="${camino(m.pts.map(([u, v]) => costado(u, v)), true)}" fill="${m.c}"${a}/>`;
    const [x, y] = costado(m.u, m.v);
    if (m.t === 'mancha') return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(m.r * 185)}" fill="${m.c}" opacity="${(m.a * .55).toFixed(2)}" filter="url(#${id}-b)"/>`;
    return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(Math.max(.35, m.r * 185))}" fill="${m.c}"${a}/>`;
  }).join('');
  const franja = camino(Array.from({ length: 20 }, (_, i) => costado(.06 + .91 * i / 19, .62)));
  const ventanas = Array.from({ length: 26 }, (_, i) => { const u = .18 + i * .0235; if (i % 7 === 5) return ''; const [x, y] = costado(u, .36); return `<rect x="${f1(x - .9)}" y="${f1(y)}" width="1.8" height="1" rx=".3" fill="#ffd9a0"/>`; }).join('');
  const rx = 11, ry = 43, xr = X(.75), claro = mezclar(p.casco, '#ffffff', .25), osc = mezclar(p.casco, '#0a0716', .42);
  const aro = (lado) => `<path d="M${f1(xr)} ${CY - ry}A${rx} ${ry} 0 0 ${lado} ${f1(xr)} ${CY + ry}" fill="none" stroke="${lado ? 'url(#' + id + '-r)' : osc}" stroke-width="7.5"/><path d="M${f1(xr)} ${CY - ry}A${rx} ${ry} 0 0 ${lado} ${f1(xr)} ${CY + ry}" fill="none" stroke="${p.franja}" stroke-width="1.5" opacity="${lado ? 1 : .45}"/>`;
  const penacho = (x, y, l, h) => `<ellipse cx="${x}" cy="${y}" rx="${l}" ry="${h}" fill="url(#${id}-m)"/>`;
  const aleta = (s, k) => { const x0 = X(4.2), x1 = X(2.5), y = CY - s * 8; return `<path d="M${f1(x0)} ${f1(y)}L${f1(x0)} ${f1(y - s * 26 * k)}L${f1(X(2.7))} ${f1(y - s * 11 * k)}L${f1(x1)} ${f1(y)}z" fill="${mezclar(p.placas, '#000000', .2)}"/>${[0, 1, 2].map((i) => { const x = x0 + 3 + i * 7; return `<path d="M${f1(x)} ${f1(y - s * 3)}V${f1(y - s * (23 - i * 5) * k)}" stroke="${p.franja}" stroke-width="1" opacity=".75"/>`; }).join('')}`; };
  return `<svg class="lg-nave" viewBox="0 0 264 104" aria-hidden="true"><defs>
<radialGradient id="${id}-m" cx=".92" cy=".5" r=".92" fx=".96"><stop offset="0" stop-color="#fff"/><stop offset=".22" stop-color="${mezclar(p.motor, '#ffffff', .35)}"/><stop offset=".55" stop-color="${p.motor}" stop-opacity=".55"/><stop offset="1" stop-color="${p.motor}" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".3" stop-color="#fff" stop-opacity=".04"/><stop offset=".62" stop-color="#05030c" stop-opacity=".12"/><stop offset="1" stop-color="#05030c" stop-opacity=".62"/></linearGradient>
<linearGradient id="${id}-r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${claro}"/><stop offset=".5" stop-color="${p.casco}"/><stop offset="1" stop-color="${osc}"/></linearGradient>
<clipPath id="${id}-c"><path d="${CONTORNO}"/></clipPath><filter id="${id}-b" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="4"/></filter></defs>
${aro(0)}${penacho(22, CY, 21, 7)}${penacho(26, CY + 5, 17, 4.5)}${aleta(1, 1)}${aleta(-1, .72)}
<path d="M${f1(X(4.5))} ${CY - 9}L${f1(X(5.05))} ${CY - 7}L${f1(X(5.85))} ${CY - 9.5}V${CY + 9.5}L${f1(X(5.05))} ${CY + 7}L${f1(X(4.5))} ${CY + 9}z" fill="${mezclar(p.placas, '#000000', .35)}"/>
<path d="${CONTORNO}" fill="${p.casco}"/><g clip-path="url(#${id}-c)">${prim}<path d="${QUILLA}" fill="${p.placas}" opacity=".94"/></g>
<path d="${franja}" fill="none" stroke="${p.franja}" stroke-width="2.6" stroke-linecap="round"/>
<path d="M${f1(X(-4.1))} ${f1(CY - 9.6)}c4-7 27-8 31-1.5z" transform="translate(-29 -1.5)" fill="${mezclar(p.cristal, '#0c0a14', .45)}" stroke="${p.placas}" stroke-width=".8"/><path d="M${f1(X(-4.1) - 23)} ${f1(CY - 13.2)}h17" stroke="#ffcf96" stroke-width="1.6" stroke-linecap="round" opacity=".95"/>
<path d="${CONTORNO}" fill="url(#${id}-s)"/>${ventanas}
<g><rect x="${f1(X(5.0))}" y="${CY + .5}" width="${f1(3.3 * EX)}" height="10.5" rx="5.2" fill="${p.casco}"/><rect x="${f1(X(5.0))}" y="${CY + .5}" width="${f1(3.3 * EX)}" height="10.5" rx="5.2" fill="url(#${id}-s)"/><rect x="${f1(X(5.5))}" y="${CY + 1.2}" width="10" height="9" rx="1.5" fill="${mezclar(p.placas, '#000000', .3)}"/><path d="M${f1(X(2.6))} ${CY + .9}v9.700" stroke="${p.franja}" stroke-width="1.300"/></g>
${aro(1)}</svg>`;
}

/* ── textura del casco (canvas de W × H: x de proa a popa, y = a·H con la quilla en los bordes y el lomo en el centro) ── */
export function dibujarCasco(ctx, W, H, paleta, { recolorear = false, nombre = true } = {}) {
  const p = completar(paleta);
  if (recolorear) recolor(ctx, W, H, p);
  else {
    const z = azar(1009), k = W / 1024, lin = mezclar(p.casco, '#0a0716', .5);
    ctx.fillStyle = p.casco; ctx.fillRect(0, 0, W, H);
    for (let x = 0; x < W;) {
      const w = (18 + z() * 44) * k, alto = (16 + z() * 34) * k;
      for (let y = 0; y < H;) { const h = alto * (.5 + z() * 1.1), q = z(); ctx.fillStyle = q > .5 ? `rgba(255,255,255,${((q - .5) * .16).toFixed(3)})` : `rgba(10,6,22,${((.5 - q) * .2).toFixed(3)})`; ctx.fillRect(x, y, w, h); ctx.strokeStyle = rgba(lin, .55); ctx.lineWidth = Math.max(.6, k); ctx.strokeRect(x + .5, y + .5, w, h); y += h; }
      x += w;
    }
    ctx.fillStyle = rgba(p.placas, .94); ctx.fillRect(0, 0, W, H * .085); ctx.fillRect(0, H * .915, W, H * .085);
  }
  // el motivo, una vez por costado (estribor en la mitad de arriba, babor en la de abajo)
  const prim = motivo(p);
  for (const lado of prim.length ? [(v) => .5 * (1 - v), (v) => .5 + .5 * v] : []) {
    const pt = ([u, v]) => [u * W, lado(v) * H];
    ctx.save();
    for (const m of prim) {
      ctx.globalAlpha = m.a ?? 1; ctx.fillStyle = ctx.strokeStyle = m.c;
      if (m.t === 'linea' || m.t === 'forma') {
        ctx.beginPath(); m.pts.forEach((q, i) => { const [x, y] = pt(q); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        if (m.t === 'forma') { ctx.closePath(); ctx.fill(); } else { ctx.lineWidth = Math.max(1, m.w * W); ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(); }
      } else {
        const [x, y] = pt([m.u, m.v]), r = m.r * W;
        // un círculo del costado mide RAZON veces más en v: en la textura son elipses
        ctx.save(); ctx.translate(x, y); ctx.scale(1, RAZON * .5 * H / W);
        if (m.t === 'mancha') { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, rgba(m.c, .9)); g.addColorStop(.5, rgba(m.c, .4)); g.addColorStop(1, rgba(m.c, 0)); ctx.fillStyle = g; }
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    }
    ctx.restore();
  }
  const kw = W / 2048;
  for (const a of [.19, .81]) {
    const y = a * H, x0 = W * .06, x1 = W * .97, g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, rgba(p.franja, 0)); g.addColorStop(.1, p.franja); g.addColorStop(1, mezclar(p.franja, '#05030c', .25));
    ctx.fillStyle = g; ctx.fillRect(x0, y - 9 * kw, x1 - x0, 18 * kw);
    ctx.fillStyle = mezclar(p.franja, '#ffffff', .5); for (const dy of [13, -16]) ctx.fillRect(x0 + 40 * kw, y + dy * kw, x1 - x0 - 40 * kw, 3 * kw);
  }
  if (nombre) for (const [a, giro] of [[.27, Math.PI], [.73, 0]]) for (const [x, tam, peso, texto, c] of [[.30, 31, 700, 'LA MALKEVNIA', p.rotulo], [.52, 17, 600, 'MKV-01  ·  EXPLORACIÓN PROFUNDA', mezclar(p.rotulo, p.casco, .35)]]) {
    ctx.save(); ctx.translate(W * x, a * H); ctx.rotate(giro); ctx.scale(1, .95);
    ctx.font = `${peso} ${tam * kw}px ${tam > 20 ? 'Orbitron,"Exo 2",sans-serif' : '"JetBrains Mono",monospace'}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (tam > 20 && ctx.letterSpacing !== undefined) ctx.letterSpacing = 10 * kw + 'px';
    // placa del color del casco detrás del nombre: con cualquier motivo se sigue leyendo
    const w = ctx.measureText(texto).width + 26 * kw;
    if (prim.length) { ctx.fillStyle = rgba(p.casco, .82); ctx.fillRect(-w / 2, -tam * .72 * kw, w, tam * 1.44 * kw); }
    ctx.fillStyle = c; ctx.fillText(texto, 0, 0); ctx.restore();
  }
}
// Cambia los colores de un casco ya pintado (perla, quilla de grafito) conservando juntas, remaches y suciedad.
function recolor(ctx, W, H, p) {
  const id = ctx.getImageData(0, 0, W, H), d = id.data, C = hexRGB(p.casco), K = hexRGB(p.placas);
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2], mx = r > g ? (r > b ? r : b) : (g > b ? g : b), mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
    const quilla = mx < 84 && mx - mn < 34, T = quilla ? K : C, k = quilla ? mx / 56 : Math.min(1.08, mx / 238);
    d[i] = T[0] * k; d[i + 1] = T[1] * k; d[i + 2] = T[2] * k;
  }
  ctx.putImageData(id, 0, 0);
}

/* ── repintar las naves que ya existen (universo-3d y vuelo libre) ── */
/**
 * Aplica una paleta a la nave que cuelga de `raiz`. Reconoce el casco de universo-3d/ship.js (grupo «LaMalkevnia») y el
 * de vuelo-libre por sus materiales de fábrica; lo que no reconoce, no lo toca. Devuelve cuántos materiales ha cambiado.
 */
export function repintarNave(THREE, raiz, paleta) {
  if (!raiz?.traverse) return 0;
  const p = completar(paleta), col = (h) => new THREE.Color(h), vistos = new Set(); let n = 0;
  const esUniverso = !!(raiz.name === 'LaMalkevnia' || raiz.getObjectByName?.('LaMalkevnia'));
  const lienzo = (t) => (t?.image && typeof t.image.getContext === 'function' ? t.image : null);
  // luces del motor: update() las reescribe en cada fotograma con el violeta de fábrica; aquí se tiñen justo antes de dibujar
  const tinte = (c, blanco) => { const q = col(p.motor).lerp(col('#ffffff'), blanco), m = Math.max(q.r, q.g, q.b); q.multiplyScalar(1 / m); return (x) => { const k = Math.max(x.r, x.g, x.b); x.copy(q).multiplyScalar(k); }; };
  const nucleo = tinte(null, .55), borde = tinte(null, .04), brillo = tinte(null, .25);
  const DE_FABRICA = {   // color original → color nuevo (vuelo libre)
    dcd5f7: () => col(p.casco), '6a58b0': () => col(mezclar(p.placas, p.casco, .28)), '241a46': () => col(p.placas),
  };
  raiz.traverse((o) => {
    if (!o.isMesh && !o.isSprite) return;
    for (const m of [].concat(o.material)) {
      if (!m) continue;
      const u = m.uniforms;
      if (u?.uCore && u?.uEdge) {
        if (esUniverso) { const antes = o.onBeforeRender; o.onBeforeRender = function (...a) { antes?.apply(this, a); nucleo(u.uCore.value); borde(u.uEdge.value); }; }
        else if (!vistos.has(m)) { nucleo(u.uCore.value); borde(u.uEdge.value); }
        if (!vistos.has(m)) { vistos.add(m); n++; } continue;
      }
      if (vistos.has(m)) continue;
      const hex = m.color?.getHexString?.() || '';
      if (esUniverso) {
        const c = lienzo(m.map);
        if (c && m.emissiveMap && m.iridescence > 0) {   // casco principal
          dibujarCasco(c.getContext('2d'), c.width, c.height, p, { recolorear: true }); m.map.needsUpdate = true;
          const e = lienzo(m.emissiveMap); if (e) { grises(e); m.emissiveMap.needsUpdate = true; m.emissive.copy(col(p.franja).lerp(col('#ffffff'), .15)); }
        } else if (c && m.iridescence > 0) m.color.copy(col(p.casco));                                                         // perla: aro, barquillas
        else if (c && m.emissiveMap && m.clearcoat > 0) { m.color.copy(col(mezclar(p.placas, '#ffffff', .34)).multiplyScalar(1.9)); const e = lienzo(m.emissiveMap); if (e) { grises(e); m.emissiveMap.needsUpdate = true; m.emissive.copy(col(p.franja)); } }
        else if (hex === '3c3a47') m.color.copy(col(p.placas));
        else if (hex === '5b3a9e') { m.color.copy(col(p.franja).multiplyScalar(.6)); m.emissive.copy(col(p.franja)); }
        else if (m.isMeshBasicMaterial && !m.map && m.color.b > m.color.r * 1.6 && m.color.r > m.color.g * 1.6 && m.color.b < 2.5 && m.color.b > 1) { const k = m.color.b; const q = col(p.franja), mx = Math.max(q.r, q.g, q.b); m.color.copy(q).multiplyScalar(k / mx); }   // cintas de luz
        else if (m.isMeshStandardMaterial && m.side === THREE.BackSide && m.emissive?.b > .5) { const antes = o.onBeforeRender; o.onBeforeRender = function (...a) { antes?.apply(this, a); brillo(m.emissive); }; }
        else if ((m.isSpriteMaterial || m.isMeshBasicMaterial) && m.map && m.color.b > m.color.g * 1.8) { const antes = o.onBeforeRender; o.onBeforeRender = function (...a) { antes?.apply(this, a); brillo(m.color); }; }
        else continue;
      } else if (DE_FABRICA[hex]) m.color.copy(DE_FABRICA[hex]());
      else if (hex === '120a24' && m.emissive) m.emissive.copy(col(p.franja));
      else if ((hex === '0a1420' || hex === '150c33') && m.emissive) m.emissive.copy(col(p.cristal)).multiplyScalar(hex === '0a1420' ? 1 : .3);
      else continue;
      vistos.add(m); n++;
    }
  });
  return n;
}
function grises(c) {   // mapa de brillo → escala de grises, para poder teñirlo con material.emissive
  const x = c.getContext('2d'), id = x.getImageData(0, 0, c.width, c.height), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const m = Math.max(d[i], d[i + 1], d[i + 2]); d[i] = d[i + 1] = d[i + 2] = m; }
  x.putImageData(id, 0, 0);
}
