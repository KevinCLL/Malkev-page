
/* ------------------------------------------------------------------------------------------------
   Más texturas (tarima, listones, tapizados) y materiales de la sala
   ------------------------------------------------------------------------------------------------ */
function pintarTarima(col, alt) {
  const g = col.getContext('2d'), a = alt.getContext('2d'), w = col.width, h = col.height, R = rng(77), filas = 12, fh = h / filas;
  const vetas = [0, 1, 2].map((i) => { const c = lienzo(w, Math.ceil(h / 4)); pintarMadera(c, { base: ['#5e4531', '#664b36', '#57402e'][i], oscuro: '#2b1b11', claro: '#8f6d4e', seed: 40 + i, vetas: 90 }); return c; });
  a.fillStyle = '#b0b0b0'; a.fillRect(0, 0, w, h);
  for (let f = 0; f < filas; f++) {
    const y = f * fh, corte = R() * w * 0.6; let x = corte - w; const cortes = [];
    while (x < w * 1.4) { cortes.push(x); x += w * (0.45 + R() * 0.3); }
    // la fila se repite cada w: se usan dos tablas por fila para que la textura encaje consigo misma
    const c1 = corte % w, c2 = (corte + w * (0.42 + R() * 0.16)) % w, juntas = [Math.min(c1, c2), Math.max(c1, c2)];
    const tablas = [[juntas[0], juntas[1]], [juntas[1], juntas[0] + w]];
    for (const [x0, x1] of tablas) {
      const v = vetas[Math.floor(R() * 3)], sx = R() * w * 0.3, sy = R() * (v.height - fh), t = R();
      for (const dx of [0, -w]) {
        const X0 = Math.max(0, x0 + dx), X1 = Math.min(w, x1 + dx); if (X1 <= X0) continue;
        g.drawImage(v, (sx + X0 - dx - x0) % (w * 0.5), sy, Math.min(X1 - X0, w * 0.5), fh, X0, y, X1 - X0, fh);
        g.fillStyle = t < 0.5 ? `rgba(16,8,4,${0.04 + t * 0.3})` : `rgba(255,215,170,${(t - 0.5) * 0.1})`; g.fillRect(X0, y, X1 - X0, fh);
        const l = 150 + t * 40; a.fillStyle = `rgb(${l},${l},${l})`; a.fillRect(X0, y, X1 - X0, fh);
      }
    }
    for (const j of juntas) { g.fillStyle = 'rgba(12,5,3,.85)'; g.fillRect(j - 1.2, y, 2.4, fh); a.fillStyle = '#202020'; a.fillRect(j - 1.5, y, 3, fh); }
    g.fillStyle = 'rgba(12,5,3,.8)'; g.fillRect(0, y - 1.1, w, 2.2); if (!f) g.fillRect(0, h - 1.1, w, 1.1);
    a.fillStyle = '#202020'; a.fillRect(0, y - 1.4, w, 2.8); if (!f) a.fillRect(0, h - 1.4, w, 1.4);
  }
  a.globalAlpha = 0.12; a.drawImage(col, 0, 0); a.globalAlpha = 1;
}
function pintarListones(col, alt) {
  const g = col.getContext('2d'), a = alt.getContext('2d'), w = col.width, h = col.height, R = rng(12), n = 8, lw = w / n;
  const v = lienzo(h, w); pintarMadera(v, { base: '#4a2f26', oscuro: '#20110b', claro: '#7a5240', seed: 8, vetas: 160 });
  g.save(); g.translate(w, 0); g.rotate(Math.PI / 2); g.drawImage(v, 0, 0); g.restore();
  a.fillStyle = '#000'; a.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const x = i * lw, t = R();
    g.fillStyle = t < 0.5 ? `rgba(10,4,2,${0.08 + t * 0.3})` : `rgba(255,200,160,${(t - 0.5) * 0.14})`; g.fillRect(x, 0, lw, h);
    const s = g.createLinearGradient(x, 0, x + lw, 0); s.addColorStop(0, 'rgba(6,2,4,.95)'); s.addColorStop(0.1, 'rgba(6,2,4,.7)'); s.addColorStop(0.17, 'rgba(255,220,190,.10)'); s.addColorStop(0.5, 'rgba(0,0,0,0)'); s.addColorStop(0.83, 'rgba(0,0,0,.12)'); s.addColorStop(0.9, 'rgba(6,2,4,.7)'); s.addColorStop(1, 'rgba(6,2,4,.95)');
    g.fillStyle = s; g.fillRect(x, 0, lw, h);
    const p = a.createLinearGradient(x, 0, x + lw, 0); p.addColorStop(0, '#000'); p.addColorStop(0.1, '#000'); p.addColorStop(0.2, '#d8d8d8'); p.addColorStop(0.5, '#fff'); p.addColorStop(0.8, '#d8d8d8'); p.addColorStop(0.9, '#000'); p.addColorStop(1, '#000');
    a.fillStyle = p; a.fillRect(x, 0, lw, h);
  }
}
function pintarEstuco(c) {
  // pintura mate con un poco de textura; gris claro para teñirla por vértice
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(33);
  g.fillStyle = '#d9d6e2'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const x = R() * w, y = R() * h, r = 12 + R() * 60, v = R() < 0.5;
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { if (x + dx + r < 0 || x + dx - r > w || y + dy + r < 0 || y + dy - r > h) continue; const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, v ? 'rgba(255,255,255,.016)' : 'rgba(30,20,60,.018)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); }
  }
  for (let i = 0; i < w * h / 14; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.045)' : 'rgba(255,255,255,.06)'; g.fillRect(R() * w, R() * h, 1.4, 1.4); }
}
// Opalia en miniatura: bandas de gigante gaseoso que encajan consigo mismas al dar la vuelta
function pintarOpalia(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, im = g.createImageData(w, h), d = im.data, tonos = ['#f3d9ee', '#c79be8', '#8f63c9', '#e9b7d8', '#6f55b8', '#dcb6f2', '#a779d6'].map((x) => { const k = new THREE.Color(x); return [k.r, k.g, k.b].map((v) => Math.pow(v, 1 / 2.2) * 255); });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = (x / w) * TAU, v = y / h, o = 0.02 * Math.sin(a * 3 + v * 22) + 0.012 * Math.sin(a * 7 - v * 41) + 0.007 * Math.sin(a * 13 + v * 70), q = ((v + o) * 11 + 40) % tonos.length, i = Math.floor(q), f = smooth((q - i) * 1.6 - 0.3), A = tonos[i], B = tonos[(i + 1) % tonos.length];
    const m = Math.exp(-Math.pow((((x / w + 0.5) % 1) - 0.62) / 0.045, 2) - Math.pow((v - 0.63) / 0.05, 2)), k = (y * w + x) * 4;
    for (let j = 0; j < 3; j++) d[k + j] = lerp(lerp(A[j], B[j], clamp(f)), [255, 150, 190][j], m * 0.75); d[k + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}
function alturasPixel(n, f) {
  const c = lienzo(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), d = im.data;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = clamp(f(x / n, y / n)) * 255, i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
const capitone = (u, v) => { const a = Math.abs(Math.sin(Math.PI * (u * 2 + v))), b = Math.abs(Math.sin(Math.PI * (u * 2 - v))), h = Math.pow(a * b, 0.42), bt = Math.hypot(((u * 2 + 0.5) % 1) - 0.5, (((v + (Math.floor(u * 2 + 0.5) % 2) * 0) % 1) - 0.5)); return h * (bt < 0.02 ? 0.6 : 1); };
const urdimbre = (u, v) => { const n = 16, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), fx = x - i - 0.5, fy = y - j - 0.5, sobre = (i + j) % 2 === 0; return sobre ? 0.55 + 0.45 * Math.cos(fx * 2.6) * (0.7 + 0.3 * Math.cos(fy * 3)) : 0.35 + 0.45 * Math.cos(fy * 2.6) * (0.7 + 0.3 * Math.cos(fx * 3)); };

// Un pequeño entorno para los reflejos (metal, barniz, cerámica). Necesita el renderer.
function crearReflejos(renderer) {
  if (!renderer) return null;
  try {
    const s = new THREE.Scene(), g = new THREE.BoxGeometry(1, 1, 1), mats = [];
    const cubo = (x, y, z, w, h, d, c, i = 1, lado = THREE.FrontSide) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: lado }); mats.push(m); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(w, h, d); s.add(o); };
    cubo(0, 0, 0, 9, 3, 7.5, '#2a1d3f', 0.35, THREE.BackSide);
    cubo(0, -1.45, 0, 8.8, 0.05, 7.3, '#5a3726', 0.35);
    for (const x of [-4.1, 4.1]) cubo(x, 1.3, 0, 0.12, 0.08, 6.5, '#a070ff', 7);
    cubo(-2.8, 1.3, -3.4, 2.8, 0.08, 0.12, '#a070ff', 7); cubo(2.8, 1.3, -3.4, 2.8, 0.08, 0.12, '#a070ff', 7);
    cubo(0, 1.45, 0, 1.2, 0.05, 1.2, '#f0dcff', 3);
    cubo(0, -0.1, -3.6, 1.1, 1.1, 0.05, '#6f7bd8', 1.6);
    cubo(-3.2, -0.2, -3.1, 0.25, 0.2, 0.25, '#ffc78a', 14); cubo(3.8, 0.1, -2.9, 0.35, 0.3, 0.35, '#ffb56e', 9); cubo(-1.1, -0.2, -3.0, 0.12, 0.12, 0.12, '#ffb56e', 16);
    const p = new THREE.PMREMGenerator(renderer), rt = p.fromScene(s, 0.035); p.dispose(); g.dispose(); mats.forEach((m) => m.dispose());
    return rt;
  } catch (e) { console.warn('camarote: sin reflejos', e); return null; }
}

function crearMateriales(U, { calidad, renderer }) {
  const esc = calidad === 'baja' ? 0.5 : 1, tx = (n) => Math.max(64, Math.round(n * esc)), parche = parchear(U), texturas = [], M = {}, alta = calidad !== 'baja';
  const T = (c, o) => { const t = textura(c, { aniso: alta ? 8 : 2, ...o }); texturas.push(t); return t; };
  const cv = (w, h, f, ...r) => { const c = lienzo(tx(w), tx(h)); f(c, ...r); return c; };
  const reflejos = alta ? crearReflejos(renderer) : null, env = reflejos?.texture || null;
  const std = (nombre, o = {}, { brillos = false, refl = 0, vaiven = false } = {}) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, ...o });
    if (env && refl) { m.envMap = env; m.envMapIntensity = refl; }
    if (brillos && alta) m.defines.BRILLOS = 1; if (vaiven) m.defines.VAIVEN = 1;
    m.userData.brillos = brillos; m.onBeforeCompile = parche; m.name = 'camarote:' + nombre; m.userData.luzHorneada = true; m.userData.ilumIgnorar = true; M[nombre] = m; return m;
  };
  const rep = [1, 1], N = (v) => new THREE.Vector2(v, v);
  const cm = cv(512, 512, pintarMadera, { base: '#74543b', oscuro: '#38230f', claro: '#a67f5a', seed: 3, vetas: 210 }), nm = T(normalDesdeAltura(cm, 0.55), { srgb: false, rep });
  std('madera', { map: T(cm, { rep }), normalMap: nm, normalScale: N(0.6), roughness: 0.5 }, { brillos: true, refl: 0.32 });
  const ct = lienzo(tx(1024), tx(1024)), at = lienzo(ct.width, ct.height); pintarTarima(ct, at);
  std('suelo', { map: T(ct, { rep, aniso: 16 }), normalMap: T(normalDesdeAltura(at, 1.1), { srgb: false, rep }), normalScale: N(0.7), roughness: 0.44 }, { brillos: true, refl: 0.3 });
  const cl = lienzo(tx(512), tx(512)), al = lienzo(cl.width, cl.height); pintarListones(cl, al);
  std('liston', { map: T(cl, { rep }), normalMap: T(normalDesdeAltura(al, 1.4), { srgb: false, rep }), normalScale: N(0.8), roughness: 0.62 }, { brillos: true, refl: 0.14 });
  const ce = cv(512, 512, pintarEstuco);
  std('pared', { map: T(ce, { rep }), normalMap: T(normalDesdeAltura(ce, 0.9), { srgb: false, rep }), normalScale: N(0.5), roughness: 0.93 });
  std('capitone', { normalMap: T(normalDesdeAltura(alturasPixel(tx(256), capitone), 7), { srgb: false, rep }), normalScale: N(1), roughness: 0.78 }, { brillos: true });
  const nt = T(normalDesdeAltura(alturasPixel(128, urdimbre), 1.6), { srgb: false, rep });
  std('tejido', { normalMap: nt, normalScale: N(0.55), roughness: 0.96, side: THREE.DoubleSide });
  std('mate', { roughness: 0.75 });
  std('satin', { roughness: 0.34 }, { brillos: true, refl: 0.5 });
  std('metal', { roughness: 0.33, metalness: 0.92 }, { brillos: true, refl: 1 });
  std('hojas', { map: T(cv(256, 256, pintarMonstera)), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.5 }, { brillos: true, vaiven: true });
  std('potus', { map: T(cv(128, 128, pintarCorazon)), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.55 }, { brillos: true, vaiven: true });
  std('tallos', { roughness: 0.7 }, { vaiven: true });
  std('alfombra', { map: T(cv(1024, 1024, pintarAlfombra)), roughness: 1 });
  std('corcho', { map: T(cv(512, 256, pintarCorcho)), roughness: 1 });
  const cs = cv(256, 256, pintarSabana);
  std('sabana', { map: T(cs, { rep }), normalMap: nt, normalScale: N(0.18), roughness: 0.95, side: THREE.DoubleSide });
  const cp = lienzo(tx(512), tx(512)), ap = lienzo(cp.width, cp.height); { const c0 = lienzo(512, 512), a0 = lienzo(512, 512); pintarPunto(c0, a0); cp.getContext('2d').drawImage(c0, 0, 0, cp.width, cp.height); ap.getContext('2d').drawImage(a0, 0, 0, ap.width, ap.height); }
  std('manta', { map: T(cp, { rep }), normalMap: T(normalDesdeAltura(ap, 2.2), { srgb: false, rep }), normalScale: N(0.9), roughness: 1, side: THREE.DoubleSide });
  // luces a la vista: un material por grupo para poder atenuarlo
  const neon = (nombre) => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); m.name = 'camarote:' + nombre; M[nombre] = m; };
  { const t = T(cv(512, 256, pintarOpalia)); t.wrapS = THREE.RepeatWrapping; std('opalia', { map: t, roughness: 0.42 }, { brillos: true, refl: 0.25 }); }
  ['neonTiras', 'neonCalida', 'neonFlexo', 'neonFijo'].forEach(neon);
  return {
    M, texturas, reflejos, std, T, lienzoEsc: (w, h) => lienzo(tx(w), tx(h)),
    dispose() { for (const k in M) M[k].dispose(); texturas.forEach((t) => t.dispose()); reflejos?.dispose(); },
  };
}
