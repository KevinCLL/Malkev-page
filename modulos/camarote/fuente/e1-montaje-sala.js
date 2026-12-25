/* ------------------------------------------------------------------------------------------------
   Puerta y luz de techo propias: solo cuando el camarote va suelto (la demo). En la nave ya existen.
   ------------------------------------------------------------------------------------------------ */
function construirConcha({ T, M, S }) {
  const { zF, yT, hueco } = S, y = 2.3;
  T.caja(M.madera, [-hueco, hueco], [y, yT], [zF - 0.05, zF], { color: NOGAL_OSC, paso: 0.22 });
  T.caja(M.satin, [-1.1, 1.1], [2.4, 2.66], [zF - 0.075, zF - 0.045], { color: 0x221a36, r: 0.02, seg: 2, paso: 0.4, ocl: false });
  for (const s of [-1, 1]) {
    T.caja(M.satin, s < 0 ? [-hueco, -0.006] : [0.006, hueco], [0.01, y], [zF - 0.04, zF - 0.005], { color: 0x4a3f6a, r: 0.012, seg: 2, paso: 0.2, ocl: false });
    for (const [y0, y1] of [[0.14, 0.86], [1.0, 2.16]]) T.caja(M.satin, s < 0 ? [-hueco + 0.14, -0.16] : [0.16, hueco - 0.14], [y0, y1], [zF - 0.05, zF - 0.03], { color: 0x5b4f80, r: 0.016, seg: 2, paso: 0.2, ocl: false });
    T.caja(M.neonTiras, s < 0 ? [-0.075, -0.05] : [0.05, 0.075], [0.5, 1.8], [zF - 0.048, zF - 0.038], { ocl: false, r: 0, paso: 9 });
  }
  T.tira(G_TIRAS, [0, 0.5, zF - 0.12], [0, 1.8, zF - 0.12], 0.09, { alcance: 1.8, n: [0, 0, -1] });
  T.ocluye(0, 1.15, zF + 0.05, hueco, 1.15, 0.05);
}
function pintarRotulo(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height; g.fillStyle = '#1b1430'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e0a8ff'; g.textAlign = 'center'; const s = textoAjustado(g, 'CAMAROTE DEL CAPITÁN', w * 0.86, h * 0.46, 700, FONT_D, 12); g.font = `700 ${s}px ${FONT_D}`; g.shadowColor = '#b06bff'; g.shadowBlur = h * 0.16; g.fillText('CAMAROTE DEL CAPITÁN', w / 2, h * 0.65);
}

/* ------------------------------------------------------------------------------------------------
   Papeles clavados, cuadros y pegatinas: reserva los recortes del atlas y coloca las piezas en el taller
   ------------------------------------------------------------------------------------------------ */
function colocarPapeles({ T, M, S, atlas, layout, concha }) {
  const PX = 640, pintores = { thalassa: pintarThalassa, ruta: pintarRuta, plano: (c) => pintarPlano(c, layout), gelida: conMarco(0.075, '#e9e2d6', pintarGelida), izaro: conMarco(0.07, '#3b2a22', pintarIzaro) };
  for (const c of S.cuadros) { c.r = atlas.pon(c.w * PX, c.h * PX, pintores[c.id]); T.pon(M.papel, geoLamina(c.w, c.h, atlas.uv(c.r), { seg: 9, z: 0.012 }), c.m); }
  // corcho: pósits reales de la Kallax, fotos, la lista de antes de dormir y el hilo rojo
  const C = S.corcho, z0 = C.z + 0.0135, k = C.w / 1.3, chincheta = (x, y, col) => T.pon(M.satin, new THREE.SphereGeometry(0.0062, 10, 8), { x, y, z: z0 + 0.0105, s: [1, 1, 0.8] }, { color: col });
  const hoja = (r, w, h, x, y, giro, curva, col, alto = 0.42) => { const px = C.x + x * k, py = C.y + y; T.pon(M.papel, geoLamina(w, h, atlas.uv(r), { seg: 4, segV: 5, z: 0.0015, curva }), { x: px, y: py, z: z0, rz: giro }); const d = h * alto; chincheta(px - Math.sin(giro) * d, py + Math.cos(giro) * d, col); return [px - Math.sin(giro) * d, py + Math.cos(giro) * d, z0 + 0.013]; };
  const sitios = [[-0.535, 0.185, 0.06], [-0.395, 0.2, -0.05], [-0.25, 0.18, 0.03], [-0.475, 0.035, -0.07], [-0.33, 0.045, 0.05], [-0.19, 0.03, -0.03], [-0.4, -0.12, 0.08]];
  const cols = [0xd8405a, 0x3f8f8b, 0xf0c04a, 0x8a5fd0], cab = POSITS.map((p, i) => hoja(atlas.pon(196, 196, (c) => pintarPosit(c, p, i)), 0.112, 0.112, ...sitios[i], 0.012 + (i % 3) * 0.004, cols[i % 4]));
  const fotos = [['La botadura', pintarNaveFoto, 0.02, 0.13, -0.08], ['Thalassa, primera vuelta', pintarThalassa, 0.2, 0.165, 0.06], ['Gélida, por Errante', pintarGelida, 0.12, -0.06, 0.04]];
  const cf = fotos.map(([t, f, x, y, g], i) => hoja(atlas.pon(230, 270, pintarPolaroid(t, f)), 0.128, 0.15, x, y, g, 0.005, cols[(i + 2) % 4], 0.45));
  const cn = hoja(atlas.pon(230, 270, pintarNota), 0.2, 0.235, 0.46, 0.075, -0.035, 0.01, 0xd8405a, 0.46);
  const hilo = (a, b, caida) => T.pon(M.mate, geoTubo([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - caida, a[2] + 0.004], b], 0.0011, { seg: 10, lados: 4 }), {}, { color: 0xc0283f });
  hilo(cab[1], cab[2], 0.006); hilo(cab[2], cf[0], 0.012); hilo(cf[0], cf[1], 0.008); hilo(cf[1], cn, 0.018); hilo(cab[6], cf[2], 0.02); hilo(cf[2], cf[0], 0.004);
  // pegatinas del baúl
  if (S.P.baul) RUTA.slice(0, 6).forEach(([n, col], i) => {
    const r = atlas.pon(180, 180, pintarPegatina(n, col, i)), [u0, v0, u1, v1] = atlas.uv(r), rad = 0.055 + (i % 3) * 0.007, g = new THREE.CircleGeometry(rad, 26), arriba = i > 3;
    g.attributes.uv.array.forEach((v, j, a) => { a[j] = j % 2 ? lerp(v0, v1, v) : lerp(u0, u1, v); });
    const b = S.P.baul; T.pon(M.papel, g, arriba ? { x: b.x + (i === 4 ? -0.08 : 0.07), y: 0.5015, z: b.z + (i === 4 ? -0.1 : 0.12), rx: -Math.PI / 2, rz: 1.2 + i, orden: 'YXZ', ry: -Math.PI / 2 } : { x: b.x0 - 0.0015, y: [0.24, 0.17, 0.27, 0.16][i], z: b.z + [-0.17, 0.0, 0.13, -0.04][i] + (i === 3 ? 0.27 : 0), ry: -Math.PI / 2, rz: [0.2, -0.3, 0.1, 0.4][i], orden: 'YXZ' });
  });
  if (S.P.foto) { const f = S.P.foto, r = atlas.pon(230, 173, pintarSputnik); T.pon(M.papel, geoLamina(f.w, f.h, atlas.uv(r), { seg: 3, z: 0.0025 }), { x: f.x, y: f.y, z: f.z, rx: f.rx, ry: f.ry }); }
  if (concha) { const r = atlas.pon(640, 74, pintarRotulo); T.pon(M.papel, geoLamina(2.1, 0.225, atlas.uv(r), { seg: 12, segV: 2 }), { x: 0, y: 2.53, z: S.zF - 0.0765, ry: Math.PI }); }
}

// Atributos de luz fijos para piezas sueltas que no se hornean
function vestir(g, luzG = [0.3, 0.6, 0.1, 0.2], somb = [1, 0.8], color = null) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3), l = new Float32Array(n * 4), s = new Float32Array(n * 2); _c.set(color ?? 0xffffff);
  for (let i = 0; i < n; i++) { c.set([_c.r, _c.g, _c.b], i * 3); l.set(luzG, i * 4); s.set(somb, i * 2); }
  if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aLuz', new THREE.BufferAttribute(l, 4)); g.setAttribute('aSomb', new THREE.BufferAttribute(s, 2)); return g;
}
const mediaLuz = (g) => { const l = g.attributes.aLuz, s = g.attributes.aSomb, m = [0, 0, 0, 0], q = [0, 0], n = l.count; for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) m[k] += l.array[i * 4 + k] / n; q[0] += s.array[i * 2] / n; q[1] += s.array[i * 2 + 1] / n; } return [m, q]; };

/* ------------------------------------------------------------------------------------------------
   Interfaz: fichas, avisos, pista, píldora, sueño y párpados. Texto y botones, sin dependencias.
   ------------------------------------------------------------------------------------------------ */
let _css = null, _cssN = 0;
class Interfaz {
  constructor({ raiz, aviso = null, pildora = null }) {
    if (!_cssN++) { _css = document.createElement('style'); _css.textContent = CSS; document.head.append(_css); }
    this.avisoFuera = aviso; this.pildoraFuera = pildora; this.raiz = raiz;
    this.ui = this.nodo('div', 'cmr-ui', raiz); this.ficha = this.nodo('section', 'cmr-ficha', this.ui); this.ficha.setAttribute('role', 'dialog'); this.ficha.setAttribute('aria-live', 'polite'); this.ficha.inert = true;
    this.avisoN = this.nodo('div', 'cmr-aviso', this.ui); this.avisoN.setAttribute('role', 'status'); this.pistaN = this.nodo('div', 'cmr-pista', this.ui); this.pildoraN = this.nodo('div', 'cmr-pildora', this.ui);
    this.parpados = this.nodo('div', 'cmr-parpados', raiz); this.parpados.innerHTML = '<i></i><i></i>'; this.parpados.setAttribute('aria-hidden', 'true');
    this.sueno = this.nodo('div', 'cmr-sueno', raiz); this.lienzo = this.nodo('canvas', '', this.sueno); this.frases = this.nodo('div', 'cmr-sueno-txt', this.sueno); this.frases.setAttribute('aria-live', 'polite'); this.saltarN = this.nodo('div', 'cmr-sueno-saltar', this.sueno);
    this.tAviso = 0;
  }
  nodo(t, c, p) { const n = document.createElement(t); if (c) n.className = c; p.append(n); return n; }
  aviso(texto, { icono = '', ms = 3600 } = {}) {
    if (this.avisoFuera) return this.avisoFuera(texto, { icono, ms });
    this.avisoN.textContent = (icono ? icono + '  ' : '') + texto; this.avisoN.classList.add('cmr-on'); clearTimeout(this.tAviso); this.tAviso = setTimeout(() => this.avisoN.classList.remove('cmr-on'), ms);
  }
  // pista fija arriba; `accion` es una función (un botón) o una lista de [texto, función]: en táctil no hay tecla E
  pista(texto, accion = null, boton = 'Volver') {
    if (!texto) { this.pistaN.classList.remove('cmr-on'); this.pistaN.inert = true; return; }
    this.pistaN.inert = false; this.pistaN.innerHTML = ''; const s = document.createElement('span'); s.textContent = texto; this.pistaN.append(s);
    for (const [t, f] of Array.isArray(accion) ? accion : accion ? [[boton, accion]] : []) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', (e) => { e.stopPropagation(); f(); }); this.pistaN.append(b); }
    this.pistaN.classList.add('cmr-on');
  }
  verFicha(html, acciones = []) {
    this.ficha.innerHTML = html; const f = document.createElement('div'); f.className = 'cmr-btns';
    for (const [t, fn] of acciones) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); f.append(b); }
    this.ficha.append(f); this.ficha.inert = false; this.ficha.scrollTop = 0; void this.ficha.offsetWidth; this.ficha.classList.add('cmr-on'); this.ui.classList.add('cmr-conficha');
  }
  cerrarFicha() { this.ficha.classList.remove('cmr-on'); this.ficha.inert = true; this.ui.classList.remove('cmr-conficha'); }
  pildora(texto, ms) {
    if (this.pildoraFuera) { const n = document.createElement('span'); n.className = 'cmr-pil'; n.textContent = texto; const quitar = this.pildoraFuera('descansado', n); this._q?.(); clearTimeout(this.tPil); this._q = typeof quitar === 'function' ? quitar : null; this.tPil = setTimeout(() => { this._q?.(); this._q = null; }, ms); return; }
    this.pildoraN.textContent = texto; this.pildoraN.classList.add('cmr-on'); clearTimeout(this.tPil); this.tPil = setTimeout(() => this.pildoraN.classList.remove('cmr-on'), ms);
  }
  // quita de golpe pista, ficha, párpados y sueño (si alguien se lleva al capitán a medias)
  despejar() { this.pista(null); this.cerrarFicha(); this.parpados.className = 'cmr-parpados'; this.sueno.className = 'cmr-sueno'; }
  dispose() { clearTimeout(this.tAviso); clearTimeout(this.tPil); this._q?.(); this.ui.remove(); this.parpados.remove(); this.sueno.remove(); if (!--_cssN) { _css.remove(); _css = null; quitarLetraAMano(); } }
}
