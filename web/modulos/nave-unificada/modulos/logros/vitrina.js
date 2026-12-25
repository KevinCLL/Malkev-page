//# allFunctionsCalledOnLoad
/*
  vitrina.js · La vitrina de logros del puente: un armario de pared con una medalla por logro, una moneda por misión,
  una pantalla con el rango y la misión en curso y, en la balda, la maqueta de la nave con la pintura equipada.

  const v = crearVitrina(THREE, logros, { detalle: 1 });
  escena.add(v.group);      // mira hacia +Z local; mide 1,6 × 1 m (centro en el origen) y la balda baja hasta −0,82
  v.update(t);              // solo cuando se vea

  const v = await crearVitrinaPorPartes(THREE, logros, op);   // lo mismo sin parar la página: en tandas de 8 ms

  Unas quince llamadas de dibujo y ninguna luz nueva. Las texturas se repintan cuando cambia el progreso, no en cada fotograma,
  y de una en una: un lienzo por fotograma.
*/
import { ICONOS } from './logros.js';
import { mezclar } from './pintura.js';
import { hacerMaqueta, deCorrido, porPartes, pedirLetras } from './maqueta.js';

const ANCHO = 1.6, ALTO = 1, X_PANEL = -.49, W_PANEL = .54, X_MED = .29, W_MED = .94, H_INT = .92, PX = 1000;   // metros y píxeles por metro
const rgba = (h, a) => { const n = parseInt(String(h).slice(1), 16) || 0; return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const DISPLAY = '"Orbitron","Exo 2",system-ui,sans-serif', CUERPO = '"Exo 2",system-ui,sans-serif', MONO = '"JetBrains Mono",ui-monospace,monospace';

export function crearVitrina(THREE, logros, op = {}) { return deCorrido(hacer(THREE, logros, op)); }
export async function crearVitrinaPorPartes(THREE, logros, op = {}) { return porPartes(hacer(THREE, logros, op)); }

function* hacer(THREE, logros, op) {
  const { detalle = 1, escalaMaqueta = .046 } = op;
  const letras = pedirLetras('700 32px Orbitron', '400 21px "Exo 2"', '600 30px "Exo 2"', '500 18px "JetBrains Mono"', '600 16px "JetBrains Mono"');
  const group = new THREE.Group(); group.name = 'vitrina-logros';
  const T = logros.text, offs = [], liberar = [];
  const usa = (x) => { liberar.push(x); return x; };
  const tema = () => ({ '--accent': '#b59bff', '--glow': '#7fd6ff', '--text': '#e9e2ff', '--muted': '#a99cd6', '--hull': '#151026', '--void': '#07050f', ...(logros.hangar.equipped('hud')?.css || {}) });

  /* ── armario, balda y consolas ── */
  const cajas = [
    [ANCHO, ALTO, .05, 0, 0, .025], [ANCHO, .03, .12, 0, ALTO / 2 - .015, .06], [ANCHO, .03, .12, 0, -ALTO / 2 + .015, .06], [.03, ALTO, .12, -ANCHO / 2 + .015, 0, .06], [.03, ALTO, .12, ANCHO / 2 - .015, 0, .06], [.018, H_INT, .05, -.2, 0, .055],
    [.98, .034, .3, 0, -.8, .15], [.05, .12, .2, -.36, -.87, .1], [.05, .12, .2, .36, -.87, .1], [1.04, .06, .03, 0, -.8, .015],
  ];
  const metal = usa(new THREE.MeshStandardMaterial({ color: 0x3a3352, roughness: .46, metalness: .55 }));
  const gCaja = usa(new THREE.BoxGeometry(1, 1, 1)), armario = new THREE.InstancedMesh(gCaja, metal, cajas.length), mt = new THREE.Matrix4(), q0 = new THREE.Quaternion(), v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  cajas.forEach(([sx, sy, sz, x, y, z], i) => { armario.setMatrixAt(i, mt.compose(v3(x, y, z), q0, v3(sx, sy, sz))); armario.setColorAt(i, new THREE.Color(i === 0 ? 0x3a3060 : 0xffffff)); });
  armario.computeBoundingSphere(); group.add(armario);

  /* ── luz de acento: tira superior, canto de la balda y emisor ── */
  const mLuz = usa(new THREE.MeshBasicMaterial({ toneMapped: false })), tiras = new THREE.InstancedMesh(gCaja, mLuz, 2);
  [[ANCHO - .08, .008, .012, 0, ALTO / 2 - .034, .112], [.94, .006, .006, 0, -.8, .302]].forEach(([sx, sy, sz, x, y, z], i) => tiras.setMatrixAt(i, mt.compose(v3(x, y, z), q0, v3(sx, sy, sz))));
  tiras.computeBoundingSphere(); group.add(tiras);
  const aro = new THREE.Mesh(usa(new THREE.TorusGeometry(.12, .0035, 6, 48)), mLuz); aro.rotation.x = Math.PI / 2; aro.position.set(0, -.781, .16); group.add(aro);
  const haz = usa(new THREE.CylinderGeometry(.25, .12, .2, 32, 1, true)); {
    const p = haz.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = p.getY(i) > 0 ? 0 : 1; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; } haz.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  const mHaz = usa(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const cono = new THREE.Mesh(haz, mHaz); cono.position.set(0, -.68, .16); group.add(cono);

  /* ── lienzos ── */
  const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); const t = usa(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, g: c.getContext('2d'), t }; };
  const P = lienzo(W_PANEL * PX, H_INT * PX), C = lienzo(W_MED * PX, H_INT * PX), R = lienzo(1000, 104);
  const plano = (l, w, h, x, y, z, extra = {}) => { const m = new THREE.Mesh(usa(new THREE.PlaneGeometry(w, h)), usa(new THREE.MeshBasicMaterial({ map: l.t, toneMapped: false, ...extra }))); m.position.set(x, y, z); group.add(m); return m; };
  plano(P, W_PANEL, H_INT, X_PANEL, 0, .052);
  const placa = plano(R, .5, .052, 0, -.757, .262); placa.rotation.x = -.85;   // inclinada hacia quien mira
  const capa = plano(C, W_MED, H_INT, X_MED, 0, .068, { transparent: true, depthWrite: false }); capa.renderOrder = 1;

  /* ── medallas (un hexágono por logro) y monedas (una por misión) ── */
  let ids = [], sitios = new Map(), hexes = null, monedas = null;
  const perfil = (r, n) => { const g = new THREE.LatheGeometry([[0, .006], [r * .86, .006], [r * .97, .002], [r, -.004], [r * .98, -.006]].map(([a, b]) => new THREE.Vector2(a, b)), n); g.rotateX(Math.PI / 2); return g.toNonIndexed(); };
  const mMed = usa(new THREE.MeshStandardMaterial({ roughness: .42, metalness: .35, flatShading: true }));
  function colocar() {
    const ls = logros.list(), ms = logros.missions(), clave = ls.map((x) => x.id).join() + '|' + ms.map((x) => x.id).join();
    const igual = clave === ids.clave; ids = [...ls, ...ms]; ids.clave = clave; if (igual) return; sitios = new Map();
    for (const m of [hexes, monedas]) if (m) { group.remove(m); m.geometry.dispose(); m.dispose(); }
    const altoMed = ms.length ? .6 : .74, y0 = .305; let cols = 9; while ((Math.ceil(ls.length / cols) - 1) * .865 * (W_MED - .04) / (cols + .5) + .12 > altoMed) cols++;
    const px = Math.min(.106, (W_MED - .04) / (cols + .5)), py = px * .872, r = px / Math.sqrt(3) * .95, filas = Math.ceil(ls.length / cols), x0 = X_MED - ((cols - .5) * px) / 2;
    ls.forEach((l, i) => { const f = Math.floor(i / cols), c = i % cols; sitios.set(l.id, { i, x: x0 + (c + (f % 2) / 2) * px, y: y0 - (altoMed - filas * py) / 2 * .5 - f * py, r }); });
    const gH = perfil(r, 6); gH.rotateZ(Math.PI / 6); hexes = new THREE.InstancedMesh(gH, mMed, Math.max(1, ls.length));
    const pm = ms.length ? Math.min(.128, (W_MED - .06) / ms.length) : 0;
    ms.forEach((m, i) => sitios.set(m.id, { i, moneda: true, x: X_MED + (i - (ms.length - 1) / 2) * pm, y: -.37, r: .046 }));
    monedas = ms.length ? new THREE.InstancedMesh(perfil(.046, 24), mMed, ms.length) : null;
    for (const [, s] of sitios) poner(s, 1);
    for (const m of [hexes, monedas]) if (m) { m.userData.ilumIgnorar = true; m.computeBoundingSphere(); group.add(m); }
  }
  function poner(s, k) { const m = s.moneda ? monedas : hexes; if (!m) return; m.setMatrixAt(s.i, mt.compose(v3(s.x, s.y, .057 + (k - 1) * .004), q0, v3(k, k, k))); m.instanceMatrix.needsUpdate = true; }

  /* ── dibujo ── */
  const corta = (g, texto, max, n) => { const out = []; let l = ''; for (const w of String(texto).split(/\s+/)) { const p = l ? l + ' ' + w : w; if (g.measureText(p).width > max && l) { out.push(l); l = w; } else l = p; } if (l) out.push(l); if (out.length > n) { out.length = n; out[n - 1] = out[n - 1].replace(/[ ,.;]*$/, '…'); } return out; };
  const icono = (g, n, x, y, s, color, w = 1.8) => { g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 24, s / 24); g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(ICONOS[n] || ICONOS.estrella)); g.restore(); };
  const espaciar = (g, px) => { if ('letterSpacing' in g) g.letterSpacing = px; };
  function dibujarPanel(t) {
    const { g, c } = P, W = c.width, H = c.height, A = t['--accent'], G = t['--glow'], TX = t['--text'], MU = t['--muted'], r = logros.summary(), m = logros.currentMission();
    const f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, mezclar(t['--hull'], A, .14)); f.addColorStop(.5, t['--hull']); f.addColorStop(1, t['--void']); g.fillStyle = f; g.fillRect(0, 0, W, H);
    g.strokeStyle = rgba(G, .06); g.lineWidth = 1; for (let x = 0; x < W; x += 27) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, H); g.stroke(); } for (let y = 0; y < H; y += 27) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); }
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = MU; g.font = `600 16px ${MONO}`; espaciar(g, '3px'); g.fillText('LA MALKEVNIA', 34, 56);
    espaciar(g, '1px'); g.fillStyle = TX; g.font = `700 32px ${DISPLAY}`; g.fillText(T('tablero.titulo'), 34, 98, W - 68); espaciar(g, '0px');
    const cx = W / 2, cy = 262, R0 = 112; g.lineWidth = 17; g.strokeStyle = rgba(TX, .1); g.beginPath(); g.arc(cx, cy, R0, 0, Math.PI * 2); g.stroke();
    if (r.porcentaje > 0) { const gr = g.createLinearGradient(cx - R0, cy - R0, cx + R0, cy + R0); gr.addColorStop(0, A); gr.addColorStop(1, G); g.strokeStyle = gr; g.lineCap = 'round'; g.shadowColor = G; g.shadowBlur = 18; g.beginPath(); g.arc(cx, cy, R0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * r.porcentaje); g.stroke(); g.shadowBlur = 0; }
    g.textAlign = 'center'; g.fillStyle = TX; g.font = `700 50px ${DISPLAY}`; g.fillText(`${Math.round(r.porcentaje * 100)} %`, cx, cy + 10); g.fillStyle = MU; g.font = `500 18px ${MONO}`; g.fillText(T('resumen', { a: r.logros, b: r.totalLogros }), cx, cy + 44);
    g.fillStyle = G; g.font = `600 30px ${CUERPO}`; g.fillText(r.rango.nombre, cx, 432); g.fillStyle = MU; g.font = `500 18px ${MONO}`; g.fillText(T('puntos', { n: r.puntos }), cx, 462);
    // misión en curso
    const x = 26, y = 500, w = W - 52, h = H - y - 28; g.fillStyle = rgba(A, .1); g.strokeStyle = rgba(A, .5); g.lineWidth = 2; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, 18) : g.rect(x, y, w, h); g.fill(); g.stroke();
    g.textAlign = 'left'; g.fillStyle = MU; g.font = `600 15px ${MONO}`; espaciar(g, '2.4px'); g.fillText(T(m ? 'panel.mision' : 'rastreo.libre').toUpperCase(), x + 26, y + 42); espaciar(g, '0px');
    let yy = y + 82; g.fillStyle = TX; g.font = `700 27px ${DISPLAY}`;
    if (!m) { g.font = `400 25px ${CUERPO}`; for (const l of corta(g, T('mision.todas'), w - 52, 4)) { g.fillText(l, x + 26, yy); yy += 33; } }
    else {
      for (const l of corta(g, m.nombre, w - 52, 2)) { g.fillText(l, x + 26, yy); yy += 34; } yy += 6;
      // los pasos, con su marca; el primero sin hacer va en color
      const s = m.pasos.find((p) => !p.hecho); g.font = `400 21px ${CUERPO}`;
      for (const p of m.pasos) {
        const ls = corta(g, p.texto + (p.objetivo > 1 && !p.hecho ? ` (${p.progreso}/${p.objetivo})` : ''), w - 88, 2); if (yy + ls.length * 26 > y + h - 8) break;
        g.beginPath(); g.arc(x + 36, yy - 7, 8.5, 0, Math.PI * 2); g.lineWidth = 2; if (p.hecho) { g.fillStyle = G; g.fill(); icono(g, 'check', x + 36, yy - 7, 14, t['--void'], 4); } else { g.strokeStyle = p === s ? A : rgba(TX, .3); g.stroke(); }
        g.fillStyle = p === s ? G : p.hecho ? MU : TX; for (const l of ls) { g.fillText(l, x + 58, yy); yy += 26; } yy += 9;
      }
    }
    g.fillStyle = 'rgba(255,255,255,.022)'; for (let k = 0; k < H; k += 4) g.fillRect(0, k, W, 1.4);
    P.t.needsUpdate = true;
  }
  const col = new THREE.Color(), col2 = new THREE.Color(), APAGADA = '#453b6b';
  const hexa = (g, x, y, r) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); };
  function dibujarMedallas(t) {
    colocar(); const { g, c } = C, W = c.width, H = c.height; g.clearRect(0, 0, W, H);
    const aX = (x) => (x - X_MED + W_MED / 2) * PX, aY = (y) => (H_INT / 2 - y) * PX;
    for (const it of ids) {
      const s = sitios.get(it.id), color = it.color || t['--accent'], x = aX(s.x), y = aY(s.y), k = s.r * PX, m = s.moneda ? monedas : hexes;
      s.reposo = it.hecho ? mezclar(color.startsWith('#') ? color : '#b59bff', '#1a1230', .5) : APAGADA; s.vivo = color.startsWith('#') ? color : '#b59bff'; m.setColorAt(s.i, col.set(s.reposo));
      if (it.hecho) { const h = g.createRadialGradient(x, y, 2, x, y, k * 1.25); h.addColorStop(0, rgba(color.startsWith('#') ? color : '#b59bff', .42)); h.addColorStop(1, rgba(color.startsWith('#') ? color : '#b59bff', 0)); g.fillStyle = h; g.fillRect(x - k * 1.3, y - k * 1.3, k * 2.6, k * 2.6); }
      const cc = color.startsWith('#') ? color : '#b59bff'; if (s.moneda) { g.beginPath(); g.arc(x, y, k * .93, 0, Math.PI * 2); } else hexa(g, x, y, k * .93);
      g.fillStyle = it.hecho ? rgba(cc, .2) : 'rgba(6,3,14,.34)'; g.fill(); g.lineWidth = it.hecho ? 2.6 : 1.6; g.strokeStyle = it.hecho ? cc : rgba(t['--muted'], .42); g.stroke();
      icono(g, it.oculto && !it.hecho ? 'ojo' : it.icono, x, y, k * 1.02, it.hecho ? mezclar(color.startsWith('#') ? color : '#b59bff', '#ffffff', .45) : rgba(t['--muted'], it.oculto ? .3 : .55), it.hecho ? 2 : 1.6);
    }
    for (const m of [hexes, monedas]) if (m?.instanceColor) m.instanceColor.needsUpdate = true;
    // rótulos y un reflejo de cristal en diagonal
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = t['--muted']; g.font = `600 17px ${MONO}`; espaciar(g, '3px'); g.fillText(T('tab.logros').toUpperCase(), 34, 44); if (monedas) g.fillText(T('tab.misiones').toUpperCase(), 34, aY(-.285)); espaciar(g, '0px');
    const b = g.createLinearGradient(W * .15, 0, W * .8, H); b.addColorStop(.32, 'rgba(255,255,255,0)'); b.addColorStop(.36, 'rgba(255,255,255,.05)'); b.addColorStop(.47, 'rgba(255,255,255,.025)'); b.addColorStop(.49, 'rgba(255,255,255,0)'); g.fillStyle = b; g.fillRect(0, 0, W, H);
    C.t.needsUpdate = true;
  }
  function dibujarRotulo(t) {
    const { g, c } = R, W = c.width, H = c.height, u = logros.hangar.equipped('casco');
    g.fillStyle = '#0e0a1c'; g.fillRect(0, 0, W, H); g.strokeStyle = rgba(t['--accent'], .7); g.lineWidth = 5; g.strokeRect(2.5, 2.5, W - 5, H - 5);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = t['--text']; g.font = `600 44px ${CUERPO}`; espaciar(g, '2px'); g.fillText(`La Malkevnia${u ? ' · ' + u.nombre : ''}`, W / 2, H / 2 + 3, W - 60); espaciar(g, '0px');
    R.t.needsUpdate = true;
  }

  /* ── maqueta ── */
  yield;
  const pintura = () => logros.hangar.equipped('casco')?.paleta, puesta = pintura();
  const maqueta = yield* hacerMaqueta(THREE, { escala: escalaMaqueta, detalle, brillo: .3, paleta: puesta }), soporte = new THREE.Group();
  if (pintura() !== puesta) maqueta.pintar(pintura());   // la han cambiado mientras se hacía
  soporte.position.set(0, -.625, .165); maqueta.group.position.z = .15 * escalaMaqueta; soporte.add(maqueta.group); group.add(soporte);

  // para el módulo de iluminación: materiales ya acabados (sin relieve añadido) y piezas pequeñas fuera de sombras y sondas
  metal.userData.ilumTipo = mMed.userData.ilumTipo = 'propio';
  for (const o of [tiras, aro, cono, placa, capa]) o.userData.ilumIgnorar = true;

  /* ── vida ── */
  let sucia = false, visto = -1, cola = []; const pulsos = new Map();
  const pintores = [dibujarPanel, dibujarMedallas, dibujarRotulo, (t) => { mLuz.color.set(t['--accent']).multiplyScalar(1.2); mHaz.color.set(t['--accent']); metal.color.set(mezclar(t['--hull'], '#8f86b4', .34)); }];
  function refrescar() { sucia = false; cola = []; const t = tema(); for (const pinta of pintores) pinta(t); }
  offs.push(logros.onChange(() => { sucia = true; }), logros.onUnlock((it) => pulsos.set(it.id, null)), logros.onMission((m) => { if (m.completada) pulsos.set(m.id, null); }),
    logros.onEquip((e) => { sucia = true; if (e.slot === 'casco') maqueta.pintar(e.item.paleta); }));
  yield letras.espera;
  for (const pinta of pintores) { pinta(tema()); yield; }
  if (!letras.listas) letras.ya?.then(() => { sucia = true; });   // llegan tarde: se repinta con ellas

  return {
    group, maqueta, refrescar,
    /** t en segundos. Llamar solo cuando la vitrina pueda verse: lo pendiente se pinta en la siguiente llamada. */
    update(t) {
      if (cola.length) cola.shift()(tema());
      else if (sucia && t - visto > .25) { visto = t; sucia = false; cola = pintores.slice(1); pintores[0](tema()); }
      soporte.rotation.set(Math.sin(t * .41) * .035, -Math.PI / 2 + Math.sin(t * .23) * .34, 0); maqueta.group.rotation.z = Math.sin(t * .31) * .09; soporte.position.y = -.625 + Math.sin(t * .7) * .006;
      maqueta.update(t); mHaz.opacity = .3 + Math.sin(t * .86) * .05;   // 7,3 s por vuelta, como la lámpara del reactor
      for (const [id, t0] of pulsos) {
        const s = sitios.get(id); if (!s) { pulsos.delete(id); continue; } if (t0 == null) { pulsos.set(id, t); continue; }
        // al conseguirse, la medalla crece y se enciende detrás de su icono
        const k = Math.min(1, (t - t0) / 1.8), e = Math.sin(k * Math.PI), m = s.moneda ? monedas : hexes;
        poner(s, 1 + e * .32); m?.setColorAt(s.i, col.set(s.reposo).lerp(col2.set(s.vivo), e).multiplyScalar(1 + e * 1.6)); if (m?.instanceColor) m.instanceColor.needsUpdate = true;
        if (k >= 1) pulsos.delete(id);
      }
    },
    dispose() { offs.forEach((f) => f()); maqueta.dispose(); for (const m of [hexes, monedas, armario, tiras]) m?.dispose?.(); hexes?.geometry.dispose(); monedas?.geometry.dispose(); liberar.forEach((x) => x.dispose()); group.removeFromParent(); },
  };
}
export default crearVitrina;
