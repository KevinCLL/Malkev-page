
/* ------------------------------------------------------------------------------------------------
   Más texturas (tarima, listones, tapizados) y materiales de la sala
   ------------------------------------------------------------------------------------------------ */
function pintarTarima(col, alt) {
  const g = col.getContext('2d'), a = alt.getContext('2d'), w = col.width, h = col.height, R = rng(77), filas = 12, fh = h / filas;
  const vetas = [0, 1, 2].map((i) => { const c = lienzoLeido(w, Math.ceil(h / 4)); pintarMadera(c, { base: ['#5e4531', '#664b36', '#57402e'][i], oscuro: '#2b1b11', claro: '#8f6d4e', seed: 40 + i, vetas: 90 }); return c; });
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
  const v = lienzoLeido(h, w); pintarMadera(v, { base: '#4a2f26', oscuro: '#20110b', claro: '#7a5240', seed: 8, vetas: 160 });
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
  const g = c.getContext('2d'), w = c.width, h = c.height, im = g.createImageData(w, h), d = im.data, tonos = ['#f3d9ee', '#c79be8', '#8f63c9', '#e9b7d8', '#6f55b8', '#dcb6f2', '#a779d6'].map((x) => { const n = hexNum(x); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return Math.pow(v < 0.04045 ? v * 0.0773993808 : Math.pow(v * 0.9478672986 + 0.0521327014, 2.4), 1 / 2.2) * 255; }); });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = (x / w) * TAU, v = y / h, o = 0.02 * Math.sin(a * 3 + v * 22) + 0.012 * Math.sin(a * 7 - v * 41) + 0.007 * Math.sin(a * 13 + v * 70), q = ((v + o) * 11 + 40) % tonos.length, i = Math.floor(q), f = smooth((q - i) * 1.6 - 0.3), A = tonos[i], B = tonos[(i + 1) % tonos.length];
    const m = Math.exp(-Math.pow((((x / w + 0.5) % 1) - 0.62) / 0.045, 2) - Math.pow((v - 0.63) / 0.05, 2)), k = (y * w + x) * 4;
    for (let j = 0; j < 3; j++) d[k + j] = lerp(lerp(A[j], B[j], clamp(f)), [255, 150, 190][j], m * 0.75); d[k + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}
function alturasPixel(n, f) {
  const d = new Uint8Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d[y * n + x] = clamp(f(x / n, y / n)) * 255 + 0.5;
  return { width: n, height: n, alturas: d };
}
const capitone = (u, v) => { const a = Math.abs(Math.sin(Math.PI * (u * 2 + v))), b = Math.abs(Math.sin(Math.PI * (u * 2 - v))), h = Math.pow(a * b, 0.42), bt = Math.hypot(((u * 2 + 0.5) % 1) - 0.5, (((v + (Math.floor(u * 2 + 0.5) % 2) * 0) % 1) - 0.5)); return h * (bt < 0.02 ? 0.6 : 1); };
const urdimbre = (u, v) => { const n = 16, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), fx = x - i - 0.5, fy = y - j - 0.5, sobre = (i + j) % 2 === 0; return sobre ? 0.55 + 0.45 * Math.cos(fx * 2.6) * (0.7 + 0.3 * Math.cos(fy * 3)) : 0.35 + 0.45 * Math.cos(fy * 2.6) * (0.7 + 0.3 * Math.cos(fx * 3)); };

/* ------------------------------------------------------------------------------------------------
   Las texturas se pintan en otro hilo mientras la página levanta la sala: hacerlo aquí eran de 0,3 a 0,6 s seguidos con la carga parada.
   Cada obra devuelve los píxeles de sus texturas (el color y, si lleva relieve, el mapa de normales). Una obra solo puede usar lo que
   está en PINCELES, porque viaja al otro hilo como texto. Si el navegador no deja abrirlo, se pintan aquí con el mismo código, de una en una.
   ------------------------------------------------------------------------------------------------ */
const encoge = (c, e) => { if (e >= 1) return c; const q = lienzoLeido(Math.round(c.width * e), Math.round(c.height * e)), g = q.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, q.width, q.height); return q; };
const OBRAS = {      // `e` es la escala: en calidad baja se pintan igual que en las demás y se encogen a la mitad (el relieve, con ellas)
  madera: (e) => { const c = lienzoLeido(512, 512); pintarMadera(c, { base: '#74543b', oscuro: '#38230f', claro: '#a67f5a', seed: 3, vetas: 210 }); const q = encoge(c, e); return [pixeles(q), normalDesdeAltura(q, 0.55 * e)]; },
  suelo: (e) => { const c = lienzoLeido(1024, 1024), a = lienzoLeido(1024, 1024); pintarTarima(c, a); return [pixeles(encoge(c, e)), normalDesdeAltura(encoge(a, e), 1.1 * e)]; },
  liston: (e) => { const c = lienzoLeido(512, 512), a = lienzoLeido(512, 512); pintarListones(c, a); return [pixeles(encoge(c, e)), normalDesdeAltura(encoge(a, e), 1.4 * e)]; },
  pared: (e) => { const c = lienzoLeido(512, 512); pintarEstuco(c); const q = encoge(c, e); return [pixeles(q), normalDesdeAltura(q, 0.9 * e)]; },
  capitone: (e) => [normalDesdeAltura(alturasPixel(256 * e, capitone), 7 * e)],
  tejido: () => [normalDesdeAltura(alturasPixel(128, urdimbre), 1.6)],
  hojas: (e) => { const c = lienzoLeido(256, 256); pintarMonstera(c); return [pixeles(encoge(c, e))]; },
  potus: (e) => { const c = lienzoLeido(128, 128); pintarCorazon(c); return [pixeles(encoge(c, e))]; },
  alfombra: (e) => { const c = lienzoLeido(1024, 1024); pintarAlfombra(c); return [pixeles(encoge(c, e))]; },
  corcho: (e) => { const c = lienzoLeido(512, 256); pintarCorcho(c); return [pixeles(encoge(c, e))]; },
  sabana: (e) => { const c = lienzoLeido(256, 256); pintarSabana(c); return [pixeles(encoge(c, e))]; },
  manta: (e) => { const c = lienzoLeido(512, 512), a = lienzoLeido(512, 512); pintarPunto(c, a); return [pixeles(encoge(c, e)), normalDesdeAltura(encoge(a, e), 2.2 * e)]; },
  opalia: (e) => { const c = lienzoLeido(512, 256); pintarOpalia(c); return [pixeles(encoge(c, e))]; },
};
const PINCELES = { TAU, clamp, lerp, smooth, rng, hexNum, rgba, pixeles, encoge, normalDesdeAltura, alturasPixel, capitone, urdimbre, pintarMadera, pintarTarima, pintarListones, pintarEstuco, pintarMonstera, pintarCorazon, pintarAlfombra, pintarCorcho, pintarSabana, pintarPunto, pintarOpalia };
const cuerpoObras = () => `const usados = [], lienzoLeido = (w, h) => { const c = new OffscreenCanvas(w, h); c.getContext('2d', { willReadFrequently: true }); usados.push(c); return c; };
${Object.entries(PINCELES).map(([n, f]) => `const ${n} = ${f};`).join('\n')}
const OBRAS = { ${Object.entries(OBRAS).map(([n, f]) => `${n}: ${f}`).join(',\n')} };
onmessage = ({ data: esc }) => { for (const n in OBRAS) { const r = OBRAS[n](esc); postMessage([n, r], r.map((q) => q.data.buffer)); for (const c of usados.splice(0)) c.width = c.height = 0; } };`;

/* Cerrar un hilo que ha usado lienzos para la página hasta que la tarjeta gráfica contesta. En Windows, con los sombreadores de la nave en cola, eran de uno
   a siete segundos, en mitad de la carga. Así que al acabar se queda abierto, sin nada dentro, y se cierra cuando nadie está mirando la página. Eso se
   le pregunta al navegador: mientras la nave carga dormida detrás de la web, `document.hidden` dice que sí (unificada/siesta.js), y hay alguien leyendo. */
const parados = new Set(), nadieMira = () => { const d = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden'); return d?.get ? d.get.call(document) : document.hidden; };
const cerrarParados = () => { if (!nadieMira()) return; for (const h of parados) h.terminate(); parados.clear(); document.removeEventListener('visibilitychange', cerrarParados); };
function aparcar(hilo) { if (!hilo) return; hilo.onmessage = hilo.onerror = null; parados.add(hilo); document.addEventListener('visibilitychange', cerrarParados); cerrarParados(); }

/** Encarga todas las obras. `entrega(f)` llama a f(nombre, texturas) con cada una, también con las que ya hubieran llegado. `listas` se cumple con false
    si el otro hilo no ha podido (o si se cancela con `seRinde`): las que falten las pinta aquí `aqui()`. */
function encargarObras(esc) {
  const faltan = new Set(Object.keys(OBRAS)), hechas = []; let hilo = null, reloj = 0, callado = 0, llega = null, fin;
  const listas = new Promise((r) => { fin = r; }), cierra = (bien) => { clearInterval(reloj); aparcar(hilo); hilo = null; fin(bien); }, seRinde = () => cierra(false);
  const recibe = (n, r) => { callado = 0; if (!faltan.delete(n)) return; if (llega) llega(n, r); else hechas.push([n, r]); if (!faltan.size) cierra(true); };
  // El código viaja dentro de la propia dirección (data:). La de un Blob hay que pedírsela al navegador, y la página espera parada a que conteste: en
  // Windows, con la tarjeta compilando sombreadores, hasta cinco segundos. Si la página no deja abrir hilos así, se prueba con el Blob
  const codigo = cuerpoObras(), abre = (blob) => {
    try {
      const url = blob ? URL.createObjectURL(new Blob([codigo], { type: 'text/javascript' })) : 'data:text/javascript;charset=utf-8,' + encodeURIComponent(codigo); hilo = new Worker(url); if (blob) URL.revokeObjectURL(url);
      hilo.onmessage = (e) => recibe(...e.data); hilo.onerror = (e) => { e.preventDefault?.(); if (blob || e.message) return seRinde(); hilo?.terminate(); abre(true); }; hilo.postMessage(esc);
    } catch { if (blob) seRinde(); else abre(true); }
  };
  abre(false);
  // Se da por perdido si pasa ocho segundos sin entregar ninguna. Van contados de uno en uno: el rato que la página pase parada no es culpa suya
  if (hilo) reloj = setInterval(() => { if (++callado > 8) seRinde(); }, 1000);
  return { esc, listas, seRinde, entrega(f) { llega = f; for (const h of hechas.splice(0)) f(...h); }, *aqui() { for (const n of [...faltan]) { recibe(n, OBRAS[n](esc)); yield; } } };
}
/* ------------------------------------------------------------------------------------------------
   Lo que la sala tiene que esperar: las texturas del otro hilo, la luz ya calculada y las letras. Levantarla son unas décimas; lo que tarda es
   esto. En la nave le toca montarse cuando la tarjeta ya está compilando sombreadores, y en Windows entonces no contesta nadie: abrir un hilo o
   recibir un fichero, que son milisegundos, tardaba de siete a nueve segundos en un equipo de cuatro núcleos, y la carga entera esperaba al
   camarote. Pedido antes que el primer sombreador, llega enseguida. Por eso se puede encargar antes de que exista la sala; al montarla se recoge.
   ------------------------------------------------------------------------------------------------ */
const escalaObras = (calidad) => (calidad === 'baja' ? 0.5 : 1), espera = (ms) => new Promise((r) => setTimeout(r, ms));
let adelantadas = null, recogidas = false, luzHecha = null;
/** Encarga ya texturas, luz y letras. Llamarla cuanto antes, con la calidad con la que se vaya a montar: si luego es otra, las texturas se
    encargan de nuevo. Sin calidad no se pide la luz, que solo se puede pedir una vez. Son unos 25 MB: si en tres minutos nadie ha montado la sala, se sueltan. */
export function adelantar({ calidad } = {}) {
  if (calidad) traerLuz(calidad); traerLetras().catch(() => {});
  const esc = escalaObras(calidad); if (recogidas || adelantadas?.esc === esc) return; adelantadas?.seRinde(); const a = adelantadas = encargarObras(esc);
  setTimeout(() => { if (adelantadas === a) { a.seRinde(); adelantadas = null; } }, 180e3);
}
/** La luz de la sala ya calculada, si la nave la trae (unificada/horno.js); si no, se calcula al montarla. Se pide una vez, y se cumple cuando está. */
export function traerLuz(calidad) { if (!luzHecha && globalThis.MALKEVNIA_HORNO?.traer) luzHecha = globalThis.MALKEVNIA_HORNO.traer('camarote', calidad); return luzHecha; }
let letraH = null;
function ponerLetraAMano() { if (letraH) return; letraH = new FontFace(LETRA_H, Uint8Array.from(atob(LETRA_A_MANO), (c) => c.charCodeAt(0)), { weight: '600 700' }); document.fonts.add(letraH); }
function quitarLetraAMano() { if (letraH) document.fonts.delete(letraH); letraH = null; }
// Se cumple cuando están todas. `document.fonts.check` no vale para saberlo: le pregunta también al sistema, y en Windows la página esperaba hasta un segundo
async function traerLetras() {
  if (!document.fonts) return; ponerLetraAMano();
  await Promise.allSettled(['700 40px Orbitron', '800 40px Orbitron', '600 40px "Exo 2"', '700 40px "Exo 2"', '800 40px "Exo 2"', '500 20px "JetBrains Mono"', '26px VT323'].map((f) => document.fonts.load(f)));
}
function recogerObras(esc) { const a = adelantadas; adelantadas = null; recogidas = true; if (a?.esc === esc) return a; a?.seRinde(); return encargarObras(esc); }

// Los brillos y los reflejos van dentro del sombreador. En media los reflejos cuentan menos luces; en baja no hay ni unos ni otros, y la madera y los
// metales reflejan la luz media de la sala: sin nada que reflejar, un metal sale negro
function conCalidad(m, calidad) {
  const d = m.defines, { brillos, refl } = m.userData; delete d.BRILLOS; delete d.REFLEJOS; delete d.AMBIENTE; if (calidad === 'baja') { d.AMBIENTE = 1; return; }
  if (brillos) d.BRILLOS = 1; if (refl) d.REFLEJOS = calidad === 'alta' ? N_REFLEJOS : 6;
}

function crearMateriales(U, { calidad }) {
  const esc = escalaObras(calidad), parche = parchear(U), texturas = [], M = {}, alta = calidad !== 'baja';
  const T = (c, o) => { const t = textura(c, { aniso: alta ? 8 : 2, ...o }); texturas.push(t); return t; };
  // texturas vacías que llena el otro hilo: `obra(nombre)` es la del color y `obra(nombre, 1)`, la del relieve
  const huecos = {}, obra = (n, i = 0, o = {}) => {
    const t = new THREE.DataTexture(null, 1, 1); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    texturas.push(vestirTextura(t, { aniso: alta ? 8 : 2, ...o })); (huecos[n] ||= [])[i] = t; return t;
  };
  const std = (nombre, o = {}, { brillos = false, refl = 0, vaiven = false } = {}) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, ...o });
    if (vaiven) m.defines.VAIVEN = 1; Object.assign(m.userData, { brillos, refl }); conCalidad(m, calidad); m.onBeforeCompile = (sh) => parche(sh, refl); m.customProgramCacheKey = () => 'camarote:luz2'; m.name = 'camarote:' + nombre; m.userData.luzHorneada = true; m.userData.ilumIgnorar = true; M[nombre] = m; return m;
  };
  const rep = [1, 1], N = (v) => new THREE.Vector2(v, v), relieve = { srgb: false, rep };
  std('madera', { map: obra('madera', 0, { rep }), normalMap: obra('madera', 1, relieve), normalScale: N(0.6), roughness: 0.5 }, { brillos: true, refl: 0.32 });
  std('suelo', { map: obra('suelo', 0, { rep, aniso: 16 }), normalMap: obra('suelo', 1, relieve), normalScale: N(0.7), roughness: 0.44 }, { brillos: true, refl: 0.3 });
  std('liston', { map: obra('liston', 0, { rep }), normalMap: obra('liston', 1, relieve), normalScale: N(0.8), roughness: 0.62 }, { brillos: true, refl: 0.14 });
  std('pared', { map: obra('pared', 0, { rep }), normalMap: obra('pared', 1, relieve), normalScale: N(0.5), roughness: 0.93 });
  std('capitone', { normalMap: obra('capitone', 0, relieve), normalScale: N(1), roughness: 0.78 }, { brillos: true });
  const nt = obra('tejido', 0, relieve);
  std('tejido', { normalMap: nt, normalScale: N(0.55), roughness: 0.96, side: THREE.DoubleSide });
  std('mate', { roughness: 0.75 });
  std('satin', { roughness: 0.34 }, { brillos: true, refl: 0.5 });
  std('metal', { roughness: 0.33, metalness: 0.92 }, { brillos: true, refl: 1 });
  std('hojas', { map: obra('hojas'), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.5 }, { brillos: true, vaiven: true });
  std('potus', { map: obra('potus'), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.55 }, { brillos: true, vaiven: true });
  std('tallos', { roughness: 0.7 }, { vaiven: true });
  std('alfombra', { map: obra('alfombra'), roughness: 1 });
  std('corcho', { map: obra('corcho'), roughness: 1 });
  std('sabana', { map: obra('sabana', 0, { rep }), normalMap: nt, normalScale: N(0.18), roughness: 0.95, side: THREE.DoubleSide });
  std('manta', { map: obra('manta', 0, { rep }), normalMap: obra('manta', 1, relieve), normalScale: N(0.9), roughness: 1, side: THREE.DoubleSide });
  // luces a la vista: un material por grupo para poder atenuarlo
  const neon = (nombre) => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); m.name = 'camarote:' + nombre; M[nombre] = m; };
  { const t = obra('opalia'); t.wrapS = THREE.RepeatWrapping; std('opalia', { map: t, roughness: 0.42 }, { brillos: true, refl: 0.25 }); }
  ['neonTiras', 'neonCalida', 'neonFlexo', 'neonFijo'].forEach(neon);
  const obras = recogerObras(esc); obras.entrega((n, r) => huecos[n].forEach((t, i) => { t.image = r[i]; t.needsUpdate = true; }));
  return {
    M, texturas, std, T, obras,
    dispose() { obras.seRinde(); for (const k in M) M[k].dispose(); texturas.forEach((t) => t.dispose()); },
  };
}
