/* ------------------------------------------------------------------------------------------------
   Papeles: cuadros, pósits, fotos, pegatinas y números del dado van juntos en una sola textura.
   ------------------------------------------------------------------------------------------------ */
class Atlas {
  constructor(w, h, esc = 1) { this.w = w; this.h = h; this.esc = esc; this.c = lienzoLeido(Math.round(w * esc), Math.round(h * esc)); this.partes = []; this.x = 0; this.y = 0; this.fila = 0; this.t = null; }
  pon(w, h, pinta) {
    w = Math.round(w); h = Math.round(h);
    if (this.x + w + 4 > this.w) { this.x = 0; this.y += this.fila; this.fila = 0; }
    const r = [this.x + 2, this.y + 2, w, h]; this.x += w + 4; this.fila = Math.max(this.fila, h + 4);
    if (this.y + this.fila > this.h) console.warn('camarote: el atlas se queda corto');
    this.partes.push({ r, pinta }); return r;
  }
  // generador: cede el paso tras cada recorte
  *pintar() {
    const g = this.c.getContext('2d'), e = this.esc;
    for (const { r: [x, y, w, h], pinta } of this.partes) { const t = lienzoLeido(w, h); pinta(t); g.drawImage(t, (x - 2) * e, (y - 2) * e, (w + 4) * e, (h + 4) * e); g.drawImage(t, x * e, y * e, w * e, h * e); yield; }
    if (this.t) this.t.needsUpdate = true;
  }
  // [u0, v0, u1, v1] de un recorte (o de una parte de él en fracciones)
  uv([x, y, w, h], [a, b, c, d] = [0, 0, 1, 1]) { return [(x + w * a) / this.w, 1 - (y + h * d) / this.h, (x + w * c) / this.w, 1 - (y + h * b) / this.h]; }
}
const conMarco = (margen, papel, pinta) => (c) => {
  const w = c.width, h = c.height, g = c.getContext('2d'), m = Math.round(Math.min(w, h) * margen), t = lienzoLeido(w - m * 2, h - m * 2); pinta(t);
  g.fillStyle = papel; g.fillRect(0, 0, w, h); const R = rng(w); for (let i = 0; i < 2600; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.03)' : 'rgba(255,255,255,.05)'; g.fillRect(R() * w, R() * h, 2, 2); }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(m - 3, m - 3, w - m * 2 + 6, h - m * 2 + 6); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(m - 1, m - 1, w - m * 2 + 4, h - m * 2 + 4); g.drawImage(t, m, m);
};
function pintarPosit(c, { juego, texto, color }, i) {
  const g = c.getContext('2d'), w = c.width, h = c.height;
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, luz(color, -0.1)); gr.addColorStop(0.16, color); gr.addColorStop(1, luz(color, 0.12)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2b2036'; g.textAlign = 'center'; const t = textoAjustado(g, juego, w * 0.86, h * 0.17, 700, FONT_H, 12); g.font = `700 ${t}px ${FONT_H}`; g.fillText(juego, w / 2, h * 0.27);
  g.strokeStyle = 'rgba(43,32,54,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w * 0.16, h * 0.32); g.quadraticCurveTo(w * 0.5, h * (0.34 + (i % 2) * 0.012), w * 0.84, h * 0.315); g.stroke();
  let s = h * 0.145; let ls; do { g.font = `600 ${s}px ${FONT_H}`; ls = lineas(g, texto, w * 0.84); s -= 1; } while (ls.length > 4 && s > 10);
  ls.forEach((l, k) => g.fillText(l, w / 2 + (k % 2 ? 2 : -2), h * 0.48 + k * h * 0.145));
}
function pintarPolaroid(pie, pinta) {
  return (c) => {
    const g = c.getContext('2d'), w = c.width, h = c.height, m = w * 0.07, fh = h * 0.72; g.fillStyle = '#f2ece0'; g.fillRect(0, 0, w, h);
    const t = lienzoLeido(Math.round(w - m * 2), Math.round(fh)); pinta(t); g.drawImage(t, m, m); g.strokeStyle = 'rgba(0,0,0,.25)'; g.strokeRect(m, m, w - m * 2, fh);
    g.fillStyle = 'rgba(255,170,90,.12)'; g.fillRect(m, m, w - m * 2, fh); g.fillStyle = '#3a2d4c'; g.textAlign = 'center'; const s = textoAjustado(g, pie, w * 0.86, h * 0.1, 600, FONT_H, 10); g.font = `600 ${s}px ${FONT_H}`; g.fillText(pie, w / 2, h * 0.915);
  };
}
// La Malkevnia de lado sobre un planeta (foto de la botadura)
function pintarNaveFoto(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(51), gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0a0720'); gr.addColorStop(1, '#2c1748'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  estrellas(g, w, h, 90, R, h); const gp = g.createRadialGradient(w * 0.7, h * 1.25, h * 0.2, w * 0.7, h * 1.35, h * 0.95); gp.addColorStop(0, '#8fd0ff'); gp.addColorStop(0.8, '#2b5e9e'); gp.addColorStop(1, 'rgba(80,140,255,0)'); g.fillStyle = gp; g.fillRect(0, 0, w, h);
  g.save(); g.translate(w * 0.48, h * 0.42); g.rotate(-0.12); g.fillStyle = '#cfc6e6'; g.beginPath(); g.moveTo(-w * 0.3, -h * 0.05); g.lineTo(w * 0.16, -h * 0.07); g.quadraticCurveTo(w * 0.33, -h * 0.02, w * 0.34, h * 0.02); g.quadraticCurveTo(w * 0.2, h * 0.09, -w * 0.3, h * 0.07); g.closePath(); g.fill();
  g.fillStyle = '#5a4a88'; g.fillRect(-w * 0.32, -h * 0.13, w * 0.17, h * 0.05); g.fillRect(-w * 0.32, h * 0.09, w * 0.17, h * 0.05); g.fillStyle = '#ffdfa0'; for (let i = 0; i < 9; i++) g.fillRect(-w * 0.2 + i * w * 0.045, -h * 0.005, w * 0.014, h * 0.018);
  for (const y of [-0.105, 0.115]) { const e = g.createLinearGradient(-w * 0.32, 0, -w * 0.5, 0); e.addColorStop(0, 'rgba(200,150,255,.9)'); e.addColorStop(1, 'rgba(150,90,255,0)'); g.fillStyle = e; g.fillRect(-w * 0.5, h * y - h * 0.018, w * 0.18, h * 0.036); }
  g.restore();
}
function pintarNota(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(8); g.fillStyle = '#f3ead6'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,120,190,.28)'; g.lineWidth = 1; for (let y = h * 0.24; y < h; y += h * 0.108) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = 'rgba(200,80,90,.4)'; g.beginPath(); g.moveTo(w * 0.15, 0); g.lineTo(w * 0.15, h); g.stroke(); g.fillStyle = '#2f2350'; g.textAlign = 'left'; g.font = `700 ${h * 0.115}px ${FONT_H}`; g.fillText('Antes de dormir', w * 0.19, h * 0.15);
  const cosas = ['Rumbo fijado', 'Motores en crucero', 'Regar la monstera', 'Taza a su sitio', 'No tocar la esclusa'], fs = Math.min(...cosas.map((t) => textoAjustado(g, t, w * 0.67, h * 0.1, 600, FONT_H, 12)));
  cosas.forEach((t, i) => { const y = h * (0.315 + i * 0.13); g.font = `600 ${fs}px ${FONT_H}`; g.fillStyle = '#2f2350'; g.fillText(t, w * 0.29, y); g.strokeStyle = '#2f2350'; g.lineWidth = 1.6; g.strokeRect(w * 0.19, y - h * 0.062, h * 0.062, h * 0.062); if (i !== 2) { g.strokeStyle = '#8a3f7a'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(w * 0.19, y - h * 0.035); g.lineTo(w * 0.205, y - h * 0.008); g.lineTo(w * 0.24 + R() * 4, y - h * 0.08); g.stroke(); } });
}
function pintarPegatina(nombre, col, i) {
  return (c) => {
    const g = c.getContext('2d'), w = c.width, h = c.height, r = w / 2; g.fillStyle = '#5a3728'; g.fillRect(0, 0, w, h); g.fillStyle = '#efe4cf'; g.beginPath(); g.arc(r, r, r * 0.97, 0, TAU); g.fill(); g.fillStyle = mixHex(col, '#1a1030', 0.62); g.beginPath(); g.arc(r, r, r * 0.86, 0, TAU); g.fill();
    const gr = g.createRadialGradient(r * 0.8, r * 0.7, r * 0.05, r, r * 0.95, r * 0.5); gr.addColorStop(0, luz(col, 0.5)); gr.addColorStop(1, luz(col, -0.35)); g.fillStyle = gr; g.beginPath(); g.arc(r, r * 0.88, r * 0.4, 0, TAU); g.fill();
    if (i % 2) { g.strokeStyle = luz(col, 0.6); g.lineWidth = r * 0.05; g.beginPath(); g.ellipse(r, r * 0.88, r * 0.66, r * 0.15, -0.25, 0, TAU); g.stroke(); }
    g.fillStyle = '#fff'; g.textAlign = 'center'; const s = textoAjustado(g, nombre.toUpperCase(), w * 0.62, r * 0.24, 700, FONT_D, 8); g.font = `700 ${s}px ${FONT_D}`; g.fillText(nombre.toUpperCase(), r, r * 1.52);
    const R = rng(i + 3); g.fillStyle = 'rgba(40,20,20,.16)'; for (let k = 0; k < 46; k++) g.fillRect(R() * w, R() * h, 1 + R() * 9, 1 + R() * 2);
  };
}
function pintarEtiquetaTaza(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height; g.fillStyle = '#efe6d6'; g.fillRect(0, 0, w, h); g.fillStyle = '#6a4a86'; g.fillRect(0, h * 0.86, w, h * 0.14); g.fillStyle = '#c9925a'; g.fillRect(0, h * 0.82, w, h * 0.025);
  g.save(); g.translate(w * 0.25, h * 0.42); g.fillStyle = '#6a4a86'; g.beginPath(); for (let i = 0; i < 16; i++) { const rr = (i % 2 ? 0.1 : 0.27) * h, a = (i / 16) * TAU; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.restore();
  g.fillStyle = '#4b3358'; g.textAlign = 'center'; g.font = `800 ${h * 0.17}px ${FONT_D}`; g.fillText('CAPITÁN', w * 0.72, h * 0.42); g.font = `600 ${h * 0.12}px ${FONT_B}`; g.fillText('café, no preguntes', w * 0.72, h * 0.6);
}

// Rejilla con uv de atlas, para que los cuadros reciban la luz del aplique con detalle
function geoLamina(w, h, [u0, v0, u1, v1], { seg = 6, segV = null, curva = 0, z = 0 } = {}) {
  return geoParam(seg, segV ?? Math.max(3, Math.round(seg * h / w)), (u, v) => [(u - 0.5) * w, (v - 0.5) * h, z + curva * Math.pow(1 - v, 2)], { uv: (u, v) => [lerp(u0, u1, u), lerp(v0, v1, v)] });
}
// Caja con un recorte de atlas por cara: { px, nx, py, ny, pz, nz } en píxeles [x0, y0, x1, y1] (y hacia abajo); `gira` gira el recorte 90°
function geoCajaAtlas(w, h, d, caras, AW, AH) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  ['px', 'nx', 'py', 'ny', 'pz', 'nz'].forEach((k, f) => {
    const c = caras[k] || caras.resto; for (let i = 0; i < 4; i++) { let a = i % 2, b = i < 2 ? 0 : 1; if (c.gira) [a, b] = [b, 1 - a]; if (c.espejo) a = 1 - a; const [x0, y0, x1, y1] = c.r || c; uv.setXY(f * 4 + i, lerp(x0, x1, a) / AW, 1 - lerp(y0, y1, b) / AH); }
  });
  return g;
}

/* ------------------------------------------------------------------------------------------------
   Favoritos de la balda: medidas reales aproximadas (m), colocación y geometría
   ------------------------------------------------------------------------------------------------ */
const FORMATO = {
  'clan-malkavian': { w: 0.013, h: 0.275, d: 0.205 }, invariantes: { w: 0.017, h: 0.232, d: 0.152 }, 'ultima-respuesta': { w: 0.024, h: 0.205, d: 0.135 }, 'ultima-humanidad': { w: 0.031, h: 0.216, d: 0.142 },
  monster: { w: 0.029, h: 0.182, d: 0.128 }, '20th-century-boys': { w: 0.029, h: 0.182, d: 0.128 }, 'dragon-ball': { w: 0.027, h: 0.21, d: 0.146 },
  windward: { w: 0.3, h: 0.072, d: 0.256 }, cryptid: { w: 0.252, h: 0.052, d: 0.176 },
};
const FORMATO_BLU = { w: 0.0165, h: 0.172, d: 0.136 };
const esCaja = (it) => it.tipo === 'juego', esBlu = (it) => it.tipo === 'pelicula' || it.tipo === 'serie', esTomo = (it) => it.tipo === 'manga';
function geoFavorito(it, f) {
  if (esCaja(it)) {
    const lid = [0, 0, 512, 512], lado = [0, 512, 512, 640], g1 = geoCajaAtlas(f.w, f.h * 0.72, f.d, { py: lid, ny: lado, resto: lado }, 512, 640), g2 = geoCajaAtlas(f.w - 0.004, f.h * 0.3, f.d - 0.004, { resto: [0, 520, 20, 530] }, 512, 640);
    g1.translate(0, f.h * 0.14, 0); g2.translate(0, -f.h * 0.35, 0); return [g1, g2];
  }
  const t = esTomo(it), A = t ? 256 : 512, lomo = t ? [0, 0, 64, 512] : [0, 0, 128, 512], tapa = t ? [64, 0, 256, 512] : [128, 0, 512, 512], canto = t ? [4, 516, 120, 636] : [4, 516, 250, 636], contra = { r: t ? [130, 514, 254, 638] : [258, 514, 510, 638], gira: true };
  const k = esBlu(it) ? 0.001 : 0.0032, g = 0.0016, s = t ? -1 : 1;                 // el manga se lee al revés: la portada queda al otro lado
  const plano = { px: s > 0 ? tapa : contra, nx: s > 0 ? contra : tapa, pz: lomo, nz: lomo, resto: [lomo[0] + 2, 200, lomo[0] + 6, 210] }, P = [];
  const c1 = geoCajaAtlas(g, f.h, f.d, plano, A, 640); c1.translate(f.w / 2 - g / 2, 0, 0); const c2 = geoCajaAtlas(g, f.h, f.d, plano, A, 640); c2.translate(-f.w / 2 + g / 2, 0, 0); P.push(c1, c2);
  // lomo ligeramente curvo
  const L = geoParam(6, 1, (u, v) => { const a = (u - 0.5) * 2; return [a * f.w / 2, (v - 0.5) * f.h, f.d / 2 + (esBlu(it) ? 0.0008 : 0.0035) * (1 - a * a)]; }, { uv: (u, v) => [lerp(lomo[0], lomo[2], u) / A, 1 - lerp(lomo[3], lomo[1], v) / 640] }); P.push(L);
  const b = geoCajaAtlas(f.w - g * 2, f.h - k * 2, f.d - k, { resto: canto }, A, 640); b.translate(0, 0, k / 2 - 0.0005); P.push(b);
  return P;
}
function lienzoFavorito(it, n, esc) { return esCaja(it) ? atlasCaja(it, { esc }) : esTomo(it) ? atlasTomo(it, n, { esc }) : atlasLibro(it, { blu: esBlu(it), esc }); }

// Coloca todo en las dos baldas. Devuelve [{ it, n, f, m (matriz), geo:[…] }]
function colocarFavoritos({ zB, b1, b2, ax0, ax1 }) {
  const out = [], frente = zB + 0.238, por = (id) => FAVORITOS.find((f) => f.id === id);
  const pon = (it, n, f, x, y, z, o = {}) => out.push({ it, n, f, m: matriz({ x, y, z, ...o }) });
  let x = ax0 + 0.024 + 0.055;                              // tras el sujetalibros
  const fila = [['clan-malkavian', 1], ['invariantes', 1], ['ultima-respuesta', 1], ['ultima-humanidad', 1], ['monster', 1], ['monster', 2], ['monster', 3], ['20th-century-boys', 1], ['20th-century-boys', 2], ['20th-century-boys', 3], ['dragon-ball', 1], ['dragon-ball', 2]];
  fila.forEach(([id, n], i) => { const f = FORMATO[id], incl = i === fila.length - 1 ? 0.13 : 0; pon(por(id), n, f, x + f.w / 2 + (incl ? 0.012 : 0), b1 + f.h / 2 + (incl ? 0.001 : 0), frente - f.d / 2 - (i % 3) * 0.003, { rz: incl }); x += f.w + 0.0012 + (incl ? 0.03 : 0); });
  const finLibros = x; x = ax0 + (ax1 - ax0) * 0.52;
  FAVORITOS.filter(esBlu).forEach((it, i) => { const f = FORMATO_BLU, incl = i === 4 ? 0.2 : 0; pon(it, 1, f, x + f.w / 2 + (incl ? 0.02 : 0), b1 + f.h / 2 + (incl ? 0.001 : 0), frente - f.d / 2, { rz: incl }); x += f.w + 0.001; });
  pon(por('windward'), 1, FORMATO.windward, ax0 + 0.21, b2 + FORMATO.windward.h / 2, zB + 0.155, { ry: 0.03 });
  pon(por('cryptid'), 1, FORMATO.cryptid, ax0 + 0.2, b2 + FORMATO.windward.h + FORMATO.cryptid.h / 2 + 0.0005, zB + 0.17, { ry: -0.09 });
  return { lista: out, finLibros, finBlu: x };
}

/* ------------------------------------------------------------------------------------------------
   Vapor, motas de polvo y sombras de contacto
   ------------------------------------------------------------------------------------------------ */
const VAPOR_FRAG = /* glsl */`
uniform float uTiempo, uFuerza; uniform vec3 uCol; varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 uv = clamp(vUv, 0.0, 1.0); float t = uTiempo, y = uv.y; vec2 p = uv; p.x += (n(vec2(y * 2.2 - t * 0.28, 3.0)) - 0.5) * 0.75 * y;
  float a = 0.0; for (int i = 0; i < 2; i++) { float s = float(i); float cx = 0.5 + (s - 0.5) * 0.22 + (n(vec2(y * 3.1 - t * 0.42 + s * 9.0, s * 5.0)) - 0.5) * 0.34 * (0.25 + y); float q = (p.x - cx) / mix(0.05, 0.2, y); a += exp(-q * q) * (0.45 + 0.75 * n(vec2(p.x * 5.0, y * 3.4 - t * 0.75 + s * 7.0))); }
  a *= smoothstep(0.0, 0.16, y) * pow(1.0 - y, 1.5) * smoothstep(0.0, 0.12, uv.x) * (1.0 - smoothstep(0.88, 1.0, uv.x));
  gl_FragColor = vec4(uCol, a * uFuerza);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const UV_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
function crearVapor(w, h, fuerza) {
  const m = new THREE.ShaderMaterial({ name: 'camarote:vapor', vertexShader: UV_VERT, fragmentShader: VAPOR_FRAG, uniforms: { uTiempo: { value: 0 }, uFuerza: { value: fuerza }, uCol: { value: new THREE.Color(0.86, 0.8, 0.95) } }, transparent: true, depthWrite: false });
  const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); const o = new THREE.Mesh(g, m); o.renderOrder = 5; return o;
}
function crearPolvo(n, caja, foco) {
  const R = rng(99), p = new Float32Array(n * 3), s = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { p[i * 3] = lerp(caja[0], caja[1], R()); p[i * 3 + 1] = lerp(caja[2], caja[3], R()); p[i * 3 + 2] = lerp(caja[4], caja[5], R()); s[i * 4] = R() * TAU; s[i * 4 + 1] = 0.3 + R(); s[i * 4 + 2] = 0.5 + R() * 0.8; s[i * 4 + 3] = R(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 4));
  const m = new THREE.ShaderMaterial({
    name: 'camarote:polvo',
    uniforms: { uTiempo: { value: 0 }, uAlto: { value: 720 }, uFuerza: { value: 1 }, uFoco: { value: foco } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aS; uniform float uTiempo, uAlto; uniform vec3 uFoco; varying float vA;
      void main() { vec3 p = position + vec3(sin(uTiempo * 0.11 * aS.y + aS.x), sin(uTiempo * 0.07 * aS.y + aS.x * 2.0) * 0.6, cos(uTiempo * 0.09 * aS.y + aS.x * 1.3)) * 0.22;
        vec4 v = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; float d = max(0.2, -v.z), f = distance(p, uFoco) / 1.3; gl_PointSize = clamp(0.0042 * aS.z * uAlto / d, 1.0, 9.0);
        vA = (0.35 + 0.65 * exp(-f * f)) * (0.55 + 0.45 * sin(uTiempo * 0.6 * aS.y + aS.x * 5.0)) * smoothstep(0.25, 0.8, d) * (1.0 - smoothstep(2.5, 6.0, d)); }`,
    fragmentShader: `uniform float uFuerza; varying float vA; void main() { float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.86, 0.76, 1.0), (1.0 - smoothstep(0.05, 0.5, r)) * vA * 0.3 * uFuerza);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; return o;
}
function geoSombras(lista) {
  const n = lista.length, p = new Float32Array(n * 12), u = new Float32Array(n * 8), a = new Float32Array(n * 16), idx = new Uint16Array(n * 6);
  lista.forEach(([x, y, z, rx, rz, f], i) => { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], k) => { p.set([x + sx * rx, y, z + sz * rz], (i * 4 + k) * 3); u.set([sx * 0.5 + 0.5, sz * 0.5 + 0.5], (i * 4 + k) * 2); a.set([1, 1, 1, f], (i * 4 + k) * 4); }); const b = i * 4; idx.set([b, b + 2, b + 1, b + 1, b + 2, b + 3], i * 6); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setAttribute('color', new THREE.BufferAttribute(a, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}

/* ------------------------------------------------------------------------------------------------
   d20: cada cara lleva su número en el atlas; `caraArriba` da el giro para que quede una cara hacia arriba.
   ------------------------------------------------------------------------------------------------ */
function crearD20(r, atlas) {
  const ico = new THREE.IcosahedronGeometry(r, 0), P = ico.attributes.position, n = P.count / 3, uv = new Float32Array(n * 6), normales = [], giros = [];
  // reparto de números como en un d20 real: las caras opuestas suman 21
  const N = []; for (let f = 0; f < n; f++) { const a = new THREE.Vector3().fromBufferAttribute(P, f * 3), b = new THREE.Vector3().fromBufferAttribute(P, f * 3 + 1), c = new THREE.Vector3().fromBufferAttribute(P, f * 3 + 2); N.push(a.add(b).add(c).normalize()); }
  const num = new Array(n).fill(0); let k = 1; const orden = [0, 7, 13, 4, 18, 9, 2, 15, 6, 11, 1, 3, 5, 8, 10, 12, 14, 16, 17, 19];
  for (const f of orden) { if (num[f]) continue; const o = N.findIndex((v) => v.dot(N[f]) < -0.99), v = k % 2 ? k : 21 - k; num[f] = v; num[o] = 21 - v; k++; }
  const celdas = Array.from({ length: 20 }, (_, i) => atlas.pon(64, 64, (c) => {
    const g = c.getContext('2d'); g.fillStyle = '#5b2a8c'; g.fillRect(0, 0, 64, 64); const gr = g.createRadialGradient(32, 38, 2, 32, 38, 44); gr.addColorStop(0, 'rgba(190,120,255,.45)'); gr.addColorStop(1, 'rgba(30,5,60,.55)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#ffe9b8'; g.textAlign = 'center'; g.font = `700 ${i + 1 > 9 ? 22 : 25}px ${FONT_D}`; g.fillText(String(i + 1), 32, 47); if (i + 1 === 6 || i + 1 === 9) g.fillRect(24, 51, 16, 2.4);
  }));
  for (let f = 0; f < n; f++) {
    const [u0, v0, u1, v1] = atlas.uv(celdas[num[f] - 1]); [[0.5, 0.97], [0.03, 0.12], [0.97, 0.12]].forEach(([a, b], i) => uv.set([lerp(u0, u1, a), lerp(v0, v1, b)], (f * 3 + i) * 2));
    normales.push(N[f]); const q = new THREE.Quaternion().setFromUnitVectors(N[f], UP); giros[num[f]] = q;
  }
  ico.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return { geo: ico, giro: (v) => giros[v] };
}
