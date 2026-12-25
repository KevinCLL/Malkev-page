//# allFunctionsCalledOnLoad
/**
 * Sala recreativa de La Malkevnia en 3D (Three.js 0.160, por import map).
 *
 * Seis máquinas con pantalla CRT de verdad (cada juego pinta en su canvas y aquí se usa como
 * textura con curvatura, barrido y reflejo), mueble con perfil clásico, mandos que se mueven
 * cuando juegas, marquesina iluminada, moqueta que brilla en la oscuridad, neones, sofá frente
 * al ventanal y el marcador del Salón de la fama.
 *
 *   import { crearSala } from './sala-recreativa.js';
 *   import { JUEGOS } from './recreativas.js';
 *   const sala = crearSala({ juegos: JUEGOS, origen: new THREE.Vector3(16.5, 0, 5.25), casco: false });
 *   scene.add(sala.grupo);
 *   // cada fotograma: sala.actualizar(dt, camera);
 *
 * Coordenadas locales: la sala va centrada en `origen`; la puerta está en +Z y el ventanal en −Z.
 * `giro` gira la sala alrededor de Y (radianes).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { crearMaquina, leerRecords, fichaDe, letra, rgba, teclaABoton } from './nucleo.js';
import { lienzo, texturaDe, fijar, fundir, colorear, colorSeguro, tubo, deUnaVez, porTandas } from './piezas.js';
import { crearDecorado } from './decorado.js';

const FUENTE_TITULO = '"Orbitron", "Exo 2", system-ui, sans-serif';

/* ------------------------------------------------------------------ texturas de canvas */

/** Moqueta de recreativa: fondo casi negro con planetas, anillos, estrellas y zigzags fluorescentes. */
function pintarMoqueta(azar) {
  const c = lienzo(512, 512), g = c.getContext('2d');
  g.fillStyle = '#0b0718'; g.fillRect(0, 0, 512, 512);
  const cols = ['#ff6ad5', '#7fd6ff', '#ffc27a', '#b59bff', '#8affc1'];
  const env = (fn, x, y, r) => { for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) if (Math.abs(x + dx - 256) < 256 + r && Math.abs(y + dy - 256) < 256 + r) fn(x + dx, y + dy); };
  // trama fina
  g.globalAlpha = 0.18;
  for (let i = 0; i < 2600; i++) { g.fillStyle = cols[i % 5]; g.fillRect(azar() * 512, azar() * 512, 1, 1); }
  g.globalAlpha = 1;
  for (let i = 0; i < 26; i++) {
    const x = azar() * 512, y = azar() * 512, col = cols[Math.floor(azar() * 5)], tipo = i % 4;
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 3;
    if (tipo === 0) { // planeta con anillo
      const r = 10 + azar() * 14, a = azar() * Math.PI;
      env((px, py) => { g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1; g.beginPath(); g.ellipse(px, py, r * 1.9, r * 0.55, a, 0, Math.PI * 2); g.stroke(); }, x, y, r * 2);
    } else if (tipo === 1) { // estrella de cuatro puntas
      const r = 7 + azar() * 9;
      env((px, py) => { g.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? r * 0.28 : r, an = k * Math.PI / 4; g.lineTo(px + Math.cos(an) * rr, py + Math.sin(an) * rr); } g.closePath(); g.fill(); }, x, y, r);
    } else if (tipo === 2) { // zigzag
      const l = 40 + azar() * 40, a = azar() * Math.PI;
      env((px, py) => { g.save(); g.translate(px, py); g.rotate(a); g.beginPath(); for (let k = 0; k <= 6; k++) g.lineTo(-l / 2 + k * l / 6, k % 2 ? -6 : 6); g.stroke(); g.restore(); }, x, y, l);
    } else { // órbita punteada
      const r = 14 + azar() * 18;
      env((px, py) => { g.setLineDash([3, 6]); g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(px + r, py, 3.5, 0, Math.PI * 2); g.fill(); }, x, y, r + 4);
    }
  }
  return c;
}

/** Pared de paneles con juntas y remaches. */
function pintarPared() {
  const c = lienzo(256, 256), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#231a3d'); gr.addColorStop(1, '#17102b');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, 253, 253);
  g.strokeStyle = 'rgba(190,170,255,.08)'; g.lineWidth = 1;
  g.strokeRect(5.5, 5.5, 245, 245);
  g.fillStyle = 'rgba(200,185,255,.18)';
  for (const [x, y] of [[12, 12], [244, 12], [12, 244], [244, 244]]) { g.beginPath(); g.arc(x, y, 2.5, 0, Math.PI * 2); g.fill(); }
  return c;
}

/** Techo oscuro con LEDs diminutos (cielo estrellado). */
function pintarTecho(azar) {
  const c = lienzo(512, 512), g = c.getContext('2d');
  g.fillStyle = '#000000'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 220; i++) {
    const r = azar() < 0.1 ? 1.6 : 0.9;
    g.fillStyle = azar() < 0.15 ? '#ffc27a' : azar() < 0.3 ? '#7fd6ff' : '#dcd0ff';
    g.globalAlpha = 0.4 + azar() * 0.6;
    g.beginPath(); g.arc(azar() * 512, azar() * 512, r, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  return c;
}

/** Fondo del espacio para el ventanal: nebulosa en capas, polvo oscuro y estrellas. */
function pintarEspacio(azar) {
  const c = lienzo(2048, 1024), g = c.getContext('2d');
  g.fillStyle = '#04030c'; g.fillRect(0, 0, 2048, 1024);
  const mancha = (x, y, r, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgba(col, a)); gr.addColorStop(0.5, rgba(col, a * 0.35)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
  // la nebulosa cruza el ventanal en diagonal; el polvo la recorta
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) { const u = azar(), x = u * 2048, y = 700 - u * 380 + (azar() - 0.5) * 330; mancha(x, y, 70 + azar() * 210, ['#5a2fb0', '#a8327e', '#2c62b8', '#7a3fd0', '#c2506a'][i % 5], 0.10 + azar() * 0.13); }
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 46; i++) { const u = azar(), x = u * 2048, y = 720 - u * 390 + (azar() - 0.5) * 150; mancha(x, y, 40 + azar() * 110, '#04030c', 0.30 + azar() * 0.3); }
  for (let i = 0; i < 2600; i++) {
    const b = azar();
    g.fillStyle = b > 0.97 ? '#ffd9a8' : b > 0.88 ? '#bfe6ff' : '#ffffff';
    g.globalAlpha = 0.2 + azar() * 0.8;
    const s = b > 0.985 ? 2.6 : b > 0.9 ? 1.6 : 1;
    g.fillRect(azar() * 2048, azar() * 1024, s, s);
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 16; i++) { const x = azar() * 2048, y = azar() * 1024; mancha(x, y, 12 + azar() * 12, i % 3 ? '#cfe6ff' : '#ffd9a8', 0.8); g.fillStyle = '#ffffff'; g.fillRect(x - 1, y - 1, 3, 3); }
  return c;
}

/** Planeta lejano para el ventanal (esfera con bandas y alguna tormenta). */
function pintarPlaneta(azar) {
  const c = lienzo(1024, 512), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 512);
  [[0, '#cfe9ff'], [0.2, '#8fd8d0'], [0.38, '#d8f2dc'], [0.5, '#6fc2b0'], [0.62, '#c9ecd8'], [0.8, '#5aa8a8'], [1, '#2f6a86']].forEach(([p, k]) => gr.addColorStop(p, k));
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 90; i++) {
    const y = azar() * 512, h = 1.5 + azar() * 11, f = azar() * 6;
    g.fillStyle = rgba(azar() < 0.55 ? '#ffffff' : '#1f5a70', 0.05 + azar() * 0.13);
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin(x / 1024 * Math.PI * 4 + f) * 3);
    for (let x = 1024; x >= 0; x -= 32) g.lineTo(x, y + h + Math.sin(x / 1024 * Math.PI * 4 + f) * 3);
    g.fill();
  }
  for (const [x, y, a, b] of [[300, 330, 58, 20], [760, 190, 34, 12], [560, 372, 20, 8]]) for (let k = 5; k > 0; k--) { g.fillStyle = k % 2 ? '#fff3dc' : '#e08a70'; g.globalAlpha = 0.75; g.beginPath(); g.ellipse(x, y, a * k / 5, b * k / 5, 0.05, 0, Math.PI * 2); g.fill(); }
  g.globalAlpha = 1;
  return c;
}

/** Anillos del planeta: surcos radiales (u = de dentro afuera). */
function pintarAnillo(azar) {
  const c = lienzo(512, 4), g = c.getContext('2d');
  for (let x = 0; x < 512; x++) {
    const u = x / 512, hueco = (u > 0.42 && u < 0.47) || (u > 0.78 && u < 0.795);
    const a = hueco ? 0.03 : (0.45 + 0.4 * Math.sin(u * 40) * Math.sin(u * 17) + azar() * 0.2) * Math.min(1, u * 9, (1 - u) * 7);
    g.fillStyle = rgba(u < 0.45 ? '#ffd9ee' : u < 0.79 ? '#d9c4ff' : '#a9f0dc', Math.max(0, Math.min(1, a)));
    g.fillRect(x, 0, 1, 4);
  }
  return c;
}

/** Arte lateral del mueble (sin texto: el panel derecho lo ve en espejo). */
function pintarLateral(info, azar) {
  const c = lienzo(512, 1024), g = c.getContext('2d');
  const [c1, c2] = info.colores;
  g.fillStyle = '#120b22'; g.fillRect(0, 0, 512, 1024);
  // franjas diagonales
  g.save();
  g.translate(256, 640); g.rotate(-0.5);
  for (let i = -6; i < 7; i++) {
    g.fillStyle = rgba(i % 2 ? c1 : c2, 0.85 - Math.abs(i) * 0.08);
    g.fillRect(-700, i * 46, 1400, 16 - Math.abs(i) * 0.6);
  }
  g.restore();
  // planeta y estrellas
  const px = 150 + azar() * 220, py = 180 + azar() * 120, pr = 70 + azar() * 40;
  const grp = g.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
  grp.addColorStop(0, '#ffffff'); grp.addColorStop(0.25, c1); grp.addColorStop(1, '#1a1030');
  g.fillStyle = grp; g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
  g.strokeStyle = c2; g.lineWidth = 6; g.beginPath(); g.ellipse(px, py, pr * 1.7, pr * 0.42, -0.35, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 90; i++) { g.globalAlpha = 0.3 + azar() * 0.7; g.fillRect(azar() * 512, azar() * 560, 2, 2); }
  g.globalAlpha = 1;
  // zócalo oscuro
  const gz = g.createLinearGradient(0, 860, 0, 1024);
  gz.addColorStop(0, 'rgba(10,6,20,0)'); gz.addColorStop(1, 'rgba(10,6,20,0.9)');
  g.fillStyle = gz; g.fillRect(0, 860, 512, 164);
  return c;
}

function ajustarTexto(g, s, maxW, tam, fuente) {
  let t = tam;
  do { g.font = `700 ${t}px ${fuente}`; if (g.measureText(s).width <= maxW) break; t -= 2; } while (t > 12);
  return t;
}

/** Marquesina retroiluminada con el título del juego. */
function pintarMarquesina(c, info) {
  const g = c.getContext('2d'), W = c.width, H = c.height;
  const [c1, c2] = info.colores;
  const gr = g.createLinearGradient(0, 0, W, H);
  gr.addColorStop(0, '#140a26'); gr.addColorStop(0.5, '#24123f'); gr.addColorStop(1, '#140a26');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // rayos de fondo
  g.save(); g.translate(W / 2, H * 1.2);
  for (let i = 0; i < 18; i++) { g.rotate(Math.PI / 18); g.fillStyle = rgba(i % 2 ? c1 : c2, 0.08); g.fillRect(-6, -W, 12, W); }
  g.restore();
  g.strokeStyle = rgba(c1, 0.9); g.lineWidth = 6; g.strokeRect(10, 10, W - 20, H - 20);
  g.strokeStyle = rgba(c2, 0.6); g.lineWidth = 2; g.strokeRect(22, 22, W - 44, H - 44);
  const titulo = info.titulo.toUpperCase();
  const tam = ajustarTexto(g, titulo, W - 90, 96, FUENTE_TITULO);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${tam}px ${FUENTE_TITULO}`;
  g.shadowColor = c1; g.shadowBlur = 28;
  g.fillStyle = '#ffffff'; g.fillText(titulo, W / 2, H * 0.44);
  g.shadowBlur = 12; g.fillStyle = c1; g.fillText(titulo, W / 2, H * 0.44);
  g.shadowBlur = 0;
  if (info.subtitulo) {
    g.font = letra(Math.round(H * 0.17));
    g.fillStyle = rgba('#efe9ff', 0.85);
    g.fillText(info.subtitulo.toUpperCase(), W / 2, H * 0.79);
  }
}

/** Panel de mandos: rótulos de A, B y START con los colores del juego. En el móvil sobran: los lleva el mando, que además los corta por la mitad. */
function pintarPanel(c, info, rotulos) {
  const g = c.getContext('2d'), W = c.width, H = c.height;
  const [c1, c2] = info.colores;
  g.fillStyle = '#16102a'; g.fillRect(0, 0, W, H);
  g.fillStyle = rgba(c1, 0.22); g.fillRect(0, 0, W, 18); g.fillRect(0, H - 14, W, 14);
  g.strokeStyle = rgba(c2, 0.5); g.lineWidth = 3; g.strokeRect(6, 24, W - 12, H - 44);
  g.fillStyle = '#efe9ff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = letra(34);
  const b = (rotulos && info.mando.botones) || {};
  // posiciones normalizadas (iguales que los botones 3D): A (0.70, 0.62), B (0.84, 0.42), START (0.88, 0.80), palanca (0.26, 0.55)
  if (b.a) g.fillText('A · ' + b.a.toUpperCase(), W * 0.70, H * 0.86);
  if (b.b) g.fillText('B · ' + b.b.toUpperCase(), W * 0.80, H * 0.18 + 12);
  g.font = letra(26);
  g.fillStyle = rgba('#efe9ff', 0.7);
  if (rotulos) g.fillText('START', W * 0.905, H * 0.62);   // más a la derecha lo tapa el costado
  g.beginPath(); g.arc(W * 0.26, H * 0.55, 54, 0, Math.PI * 2); g.strokeStyle = rgba(c1, 0.5); g.lineWidth = 3; g.stroke();
}

/** Puerta de monedas con el cartel de partida gratis. */
function pintarFrontal(c, info) {
  const g = c.getContext('2d'), W = c.width, H = c.height;
  g.fillStyle = '#100a1f'; g.fillRect(0, 0, W, H);
  const x = W * 0.3, y = H * 0.18, w = W * 0.4, h = H * 0.42;
  const gr = g.createLinearGradient(x, y, x + w, y + h);
  gr.addColorStop(0, '#4a4266'); gr.addColorStop(1, '#2a2340');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.strokeStyle = '#6d6390'; g.lineWidth = 3; g.strokeRect(x, y, w, h);
  for (const k of [0.3, 0.7]) {
    g.fillStyle = '#ff9f43'; g.fillRect(x + w * k - 14, y + h * 0.28, 28, 34);
    g.fillStyle = '#1a0f00'; g.fillRect(x + w * k - 3, y + h * 0.32, 6, 26);
  }
  g.fillStyle = '#ffd9a8'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = letra(26);
  g.fillText('PARTIDA GRATIS', x + w / 2, y + h * 0.78);
  g.fillStyle = rgba(info.color, 0.8); g.fillRect(0, H - 26, W, 6);
}

/** Cartel de neón «SALA RECREATIVA». */
function* pintarNeon(c) {
  const g = c.getContext('2d'), W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const linea = function* (txt, y, tam, col, blur) {
    g.font = `700 ${tam}px ${FUENTE_TITULO}`;
    g.lineWidth = 5; g.lineJoin = 'round';
    for (const b of [blur * 2, blur, blur / 2]) { g.shadowColor = col; g.shadowBlur = b; g.strokeStyle = col; g.strokeText(txt, W / 2, y); yield; }
    g.shadowBlur = 0; g.strokeStyle = '#fff4fd'; g.lineWidth = 2; g.strokeText(txt, W / 2, y);
  };
  yield* linea('SALA RECREATIVA', H * 0.4, ajustarTexto(g, 'SALA RECREATIVA', W - 80, 120, FUENTE_TITULO), '#ff6ad5', 26);
  g.font = letra(54);
  g.shadowColor = '#7fd6ff'; g.shadowBlur = 20; g.fillStyle = '#bfefff';
  const txt = 'PARTIDA GRATIS · 1 JUGADOR', lado = g.measureText(txt).width / 2 + 44;
  g.fillText(txt, W / 2, H * 0.8);
  // las estrellas, dibujadas: la letra no las trae, y pedírselas al sistema en mitad de la carga la para
  for (const x of [W / 2 - lado, W / 2 + lado]) { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 7.5 : 18, a = (i / 5 - 0.5) * Math.PI; g.lineTo(x + Math.cos(a) * r, H * 0.8 - 1 + Math.sin(a) * r); } g.fill(); }
  g.shadowBlur = 0;
}

/** Marcador del Salón de la fama con el mejor de cada máquina. */
function pintarSalon(c, infos) {
  const g = c.getContext('2d'), W = c.width, H = c.height;
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#120a24'); gr.addColorStop(1, '#0a0616');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,194,122,.7)'; g.lineWidth = 6; g.strokeRect(8, 8, W - 16, H - 16);
  g.textBaseline = 'middle';
  g.font = `700 64px ${FUENTE_TITULO}`; g.textAlign = 'center';
  g.shadowColor = '#ffc27a'; g.shadowBlur = 22; g.fillStyle = '#ffd9a8';
  g.fillText('SALÓN DE LA FAMA', W / 2, 66);
  g.shadowBlur = 0;
  const fila = (H - 136) / Math.max(1, infos.length);
  infos.forEach((info, i) => {
    const r = leerRecords(info.id, info.records)[0] || { n: '---', p: 0 };
    const y = 112 + fila * (i + 0.5);
    g.font = letra(Math.min(58, fila * 0.72));
    g.textAlign = 'left'; g.fillStyle = info.color; g.fillText(info.titulo.toUpperCase(), 48, y, W * 0.55);
    g.textAlign = 'center'; g.fillStyle = '#efe9ff'; g.fillText(r.n, W * 0.71, y);
    g.textAlign = 'right'; g.fillStyle = '#ffc27a'; g.fillText(String(r.p).padStart(7, '0'), W - 48, y);
  });
}

/* ------------------------------------------------------------------ pantalla CRT */

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const FRAG = /* glsl */`
uniform sampler2D mapa;
uniform float tiempo;
uniform float encendido;
uniform float lineas;
uniform float brillo;
uniform float reflejo;
uniform vec2 curva;
varying vec2 vUv;
vec2 barril(vec2 uv) { uv = uv * 2.0 - 1.0; vec2 o = abs(uv.yx) / curva; uv = uv + uv * o * o; return uv * 0.5 + 0.5; }
void main() {
  vec2 p = clamp(vUv, 0.0, 1.0);   // en el borde, el multimuestreo lee la coordenada un poco fuera del cristal
  vec2 uv = barril(p);
  vec2 dentro = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  float m = dentro.x * dentro.y;
  vec3 c = vec3(texture2D(mapa, uv + vec2(0.0007, 0.0)).r, texture2D(mapa, uv).g, texture2D(mapa, uv - vec2(0.0007, 0.0)).b);
  float y = uv.y * lineas;
  float s = 0.5 + 0.5 * cos(y * 6.2831853);
  float aa = clamp(fwidth(y) * 1.4, 0.0, 1.0);
  float barrido = mix(0.74 + 0.26 * s, 0.87, aa);
  vec2 d = uv - 0.5;
  float vin = clamp(1.0 - dot(d, d) * 1.1, 0.0, 1.0);
  vec2 e = abs(d) * 2.0;
  float borde = 1.0 - smoothstep(0.95, 1.0, max(e.x, e.y));
  c *= barrido * vin * borde * brillo * encendido * (0.985 + 0.015 * sin(tiempo * 80.0));
  c += vec3(0.035, 0.03, 0.05) * reflejo * (1.0 - smoothstep(0.0, 0.6, length(p - vec2(0.22, 0.82))));
  gl_FragColor = vec4(c * m, 1.0);
  #include <colorspace_fragment>
}`;

function materialPantalla(textura, lineas) {
  return new THREE.ShaderMaterial({
    uniforms: {
      mapa: { value: textura }, tiempo: { value: 0 }, encendido: { value: 1 },
      lineas: { value: lineas }, brillo: { value: 1.18 }, reflejo: { value: 1 }, curva: { value: new THREE.Vector2(4.4, 4.0) },
    },
    vertexShader: VERT, fragmentShader: FRAG,
    extensions: { derivatives: true },
  });
}

/* ------------------------------------------------------------------ mueble */

// perfil lateral del mueble (z, y) en metros; el frente mira a +Z
const PERFIL = [
  [-0.40, 0.00], [0.30, 0.00], [0.30, 0.84], [0.42, 0.90], [0.42, 0.97], [0.16, 1.05],
  [0.12, 1.08], [0.02, 1.60], [0.14, 1.64], [0.14, 1.88], [-0.40, 1.88],
];
const ANCHO = 0.72, LADO = 0.03, INTERIOR = ANCHO - LADO * 2;
const PANTALLA_ABAJO = new THREE.Vector2(0.12, 1.08), PANTALLA_ARRIBA = new THREE.Vector2(0.02, 1.60);

function* crearMueble(info, maquina, mats, azar, rotulos) {
  const grupo = new THREE.Group();
  grupo.name = 'recreativa-' + info.id;
  const [c1, c2] = info.colores;
  const disponer = [];

  // laterales extruidos con arte
  const forma = new THREE.Shape(PERFIL.map(([z, y]) => new THREE.Vector2(z, y)));
  const geoLado = new THREE.ExtrudeGeometry(forma, { depth: LADO, bevelEnabled: false });
  geoLado.rotateY(-Math.PI / 2);
  const artTex = texturaDe(pintarLateral(info, azar)); globalThis.MALKEVNIA_FIJA?.(artTex);
  yield;
  artTex.repeat.set(1 / 0.82, 1 / 1.88); artTex.offset.set(0.40 / 0.82, 0);
  artTex.wrapS = artTex.wrapT = THREE.ClampToEdgeWrapping;
  const matArte = new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.55, metalness: 0.1 });
  disponer.push(geoLado, artTex, matArte);
  for (const s of [-1, 1]) {
    const m = fijar(new THREE.Mesh(geoLado, [matArte, mats.canto]));
    m.position.x = s < 0 ? -(INTERIOR / 2) : INTERIOR / 2 + LADO;
    grupo.add(m);
  }

  yield;
  // neón por el canto delantero de los laterales
  const geoNeon = colorear(tubo(PERFIL.slice(1, 10).map(([z, y]) => new THREE.Vector3(0, y, z)), 0.0065), c1, 1.6);
  disponer.push(geoNeon);
  for (const s of [-1, 1]) { const n = fijar(new THREE.Mesh(geoNeon, mats.neones)); n.position.x = s * (ANCHO / 2 + 0.004); grupo.add(n); }

  const caja = (w, h, d, x, y, z, mat) => { const geo = new THREE.BoxGeometry(w, h, d); disponer.push(geo); const m = fijar(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); grupo.add(m); return m; };

  yield;
  // cuerpo inferior con la puerta de monedas
  const frontal = lienzo(256, 320); pintarFrontal(frontal, info);
  yield;
  const texFrontal = texturaDe(frontal); const matFrontal = new THREE.MeshStandardMaterial({ map: texFrontal, roughness: 0.6, metalness: 0.25 });
  disponer.push(texFrontal, matFrontal);
  const cuerpo = caja(INTERIOR, 0.84, 0.70, 0, 0.42, -0.05, mats.cuerpo);
  cuerpo.material = [mats.cuerpo, mats.cuerpo, mats.cuerpo, mats.cuerpo, matFrontal, mats.cuerpo];
  // luz de las ranuras
  colorear(caja(0.2, 0.012, 0.004, 0, 0.62, 0.302, mats.neones).geometry, 0xffa860);
  // zócalo metálico
  caja(INTERIOR + 0.002, 0.09, 0.012, 0, 0.045, 0.302, mats.metal);

  // bloque trasero (cierra el volumen detrás de la pantalla)
  caja(INTERIOR, 1.04, 0.40, 0, 1.36, -0.20, mats.cuerpo);
  caja(ANCHO, 0.02, 0.56, 0, 1.89, -0.12, mats.cuerpo); // tapa
  caja(INTERIOR, 0.24, 0.12, 0, 1.76, 0.06, mats.cuerpo); // caja de la marquesina

  yield;
  // panel de mandos inclinado
  const pIni = new THREE.Vector2(0.42, 0.97), pFin = new THREE.Vector2(0.16, 1.05);
  const largo = pIni.distanceTo(pFin), ang = Math.atan2(pFin.y - pIni.y, pIni.x - pFin.x);
  const panel = new THREE.Group();
  panel.position.set(0, (pIni.y + pFin.y) / 2, (pIni.x + pFin.x) / 2);
  panel.rotation.x = ang; // sube hacia el fondo
  grupo.add(panel);
  const lienzoPanel = lienzo(512, 256); pintarPanel(lienzoPanel, info, rotulos);
  yield;
  const texPanel = texturaDe(lienzoPanel); const matPanel = new THREE.MeshStandardMaterial({ map: texPanel, roughness: 0.5, metalness: 0.2 });
  disponer.push(texPanel, matPanel);
  const geoPanel = new THREE.BoxGeometry(ANCHO - 0.01, 0.06, largo + 0.02);
  disponer.push(geoPanel);
  const tabla = fijar(new THREE.Mesh(geoPanel, [mats.cuerpo, mats.cuerpo, matPanel, mats.cuerpo, mats.metal, mats.cuerpo]));
  tabla.position.y = -0.03;
  panel.add(tabla);
  // frontal del panel (hasta el cuerpo)
  caja(INTERIOR, 0.075, 0.13, 0, 0.88, 0.36, mats.cuerpo);

  yield;
  // palanca y botones (coordenadas sobre la tabla: x de −w/2 a w/2, z de +largo/2 (frente) a −largo/2)
  // (u, v) normalizados como en pintarPanel: v = 0 arriba (fondo), v = 1 abajo (frente)
  const enPanel = (u, v) => new THREE.Vector3((u - 0.5) * (ANCHO - 0.01), 0, (v - 0.5) * largo);
  const palanca = new THREE.Group();
  palanca.position.copy(enPanel(0.26, 0.55));
  panel.add(palanca);
  const geoBase = new THREE.CylinderGeometry(0.028, 0.032, 0.008, 20);
  const geoVastago = new THREE.CylinderGeometry(0.006, 0.006, 0.075, 10);
  const geoBola = new THREE.SphereGeometry(0.022, 20, 14);
  disponer.push(geoBase, geoVastago, geoBola);
  const base = fijar(new THREE.Mesh(geoBase, mats.metal)); base.position.y = 0.004; palanca.add(base);
  const pivote = new THREE.Group(); palanca.add(pivote);
  const vastago = new THREE.Mesh(geoVastago, mats.metal); vastago.position.y = 0.04; pivote.add(vastago);
  const matBola = new THREE.MeshStandardMaterial({ color: new THREE.Color(c2), roughness: 0.25, metalness: 0.05, emissive: new THREE.Color(c2), emissiveIntensity: 0.15 });
  disponer.push(matBola);
  const bola = new THREE.Mesh(geoBola, matBola); bola.position.y = 0.085; pivote.add(bola);

  const botones = {};
  const geoBoton = new THREE.CylinderGeometry(0.021, 0.021, 0.018, 24);
  const geoBotonPeq = new THREE.CylinderGeometry(0.013, 0.013, 0.012, 18);
  const geoAro = new THREE.CylinderGeometry(0.026, 0.026, 0.006, 24);
  disponer.push(geoBoton, geoBotonPeq, geoAro);
  const ponerBoton = (id, u, v, color, peq = false) => {
    const g = new THREE.Group(); g.position.copy(enPanel(u, v)); panel.add(g);
    if (!peq) { const aro = fijar(new THREE.Mesh(geoAro, mats.metal)); aro.position.y = 0.003; g.add(aro); }
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.3, emissive: new THREE.Color(color), emissiveIntensity: 0.25 });
    disponer.push(mat);
    const b = new THREE.Mesh(peq ? geoBotonPeq : geoBoton, mat); b.position.y = peq ? 0.006 : 0.012; g.add(b);
    botones[id] = { malla: b, mat, y: b.position.y };
  };
  const bot = info.mando.botones || {};
  if (bot.a) ponerBoton('a', 0.70, 0.62, c1);
  if (bot.b) ponerBoton('b', 0.84, 0.42, c2);
  ponerBoton('start', 0.93, 0.80, '#efe9ff', true);

  yield;
  // marco de la pantalla (bisel con hueco) y pantalla CRT
  const vert = info.alto > info.ancho;
  const sw = vert ? 0.33 : 0.50, sh = vert ? 0.44 : 0.375;
  const pAb = PANTALLA_ABAJO, pAr = PANTALLA_ARRIBA;
  const altoBisel = pAb.distanceTo(pAr), inclina = Math.atan2(pAb.x - pAr.x, pAr.y - pAb.y);
  const bisel = new THREE.Group();
  bisel.position.set(0, (pAb.y + pAr.y) / 2, (pAb.x + pAr.x) / 2);
  bisel.rotation.x = -inclina; // la parte de arriba se va hacia atrás
  grupo.add(bisel);
  const marco = new THREE.Shape();
  marco.moveTo(-INTERIOR / 2, -altoBisel / 2); marco.lineTo(INTERIOR / 2, -altoBisel / 2); marco.lineTo(INTERIOR / 2, altoBisel / 2); marco.lineTo(-INTERIOR / 2, altoBisel / 2); marco.closePath();
  const hueco = new THREE.Path();
  const hw = sw / 2 + 0.008, hh = sh / 2 + 0.008, rr = 0.02;
  hueco.moveTo(-hw + rr, -hh); hueco.lineTo(hw - rr, -hh); hueco.quadraticCurveTo(hw, -hh, hw, -hh + rr); hueco.lineTo(hw, hh - rr); hueco.quadraticCurveTo(hw, hh, hw - rr, hh);
  hueco.lineTo(-hw + rr, hh); hueco.quadraticCurveTo(-hw, hh, -hw, hh - rr); hueco.lineTo(-hw, -hh + rr); hueco.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
  marco.holes.push(hueco);
  const geoMarco = new THREE.ShapeGeometry(marco, 6);
  disponer.push(geoMarco);
  const marcoM = fijar(new THREE.Mesh(geoMarco, mats.bisel)); bisel.add(marcoM);
  // fondo del tubo (por si se ve por los bordes curvos)
  const geoFondo = new THREE.PlaneGeometry(hw * 2 + 0.07, hh * 2 + 0.07); disponer.push(geoFondo);
  const fondo = fijar(new THREE.Mesh(geoFondo, mats.negro)); fondo.position.z = -0.022; bisel.add(fondo);

  yield;
  const textura = new THREE.CanvasTexture(maquina.canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.generateMipmaps = true;
  textura.minFilter = THREE.LinearMipmapLinearFilter;
  textura.magFilter = THREE.LinearFilter;
  textura.anisotropy = 4;
  const matPantalla = materialPantalla(textura, info.alto);
  // pantalla ligeramente abombada
  const geoPantalla = new THREE.PlaneGeometry(sw, sh, 16, 12);
  const pos = geoPantalla.attributes.position;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) / (sw / 2), y = pos.getY(i) / (sh / 2); pos.setZ(i, 0.012 * (1 - 0.5 * (x * x + y * y))); }
  geoPantalla.computeVertexNormals();
  disponer.push(textura, matPantalla, geoPantalla);
  const pantalla = new THREE.Mesh(geoPantalla, matPantalla);
  pantalla.position.z = -0.016;
  bisel.add(pantalla);

  yield;
  // marquesina
  const lienzoMarq = lienzo(1024, 384); pintarMarquesina(lienzoMarq, info);
  yield;
  const texMarq = texturaDe(lienzoMarq); globalThis.MALKEVNIA_FIJA?.(texMarq);
  const matMarq = new THREE.MeshBasicMaterial({ map: texMarq, toneMapped: false });
  matMarq.color.setScalar(1.15);
  const geoMarq = new THREE.PlaneGeometry(INTERIOR, 0.235);
  disponer.push(texMarq, matMarq, geoMarq);
  const marquesina = new THREE.Mesh(geoMarq, matMarq);
  marquesina.position.set(0, 1.76, 0.1225);
  grupo.add(marquesina);

  // reflejo de luz en el suelo
  const geoCharco = colorear(new THREE.PlaneGeometry(1.5, 1.2), c1); disponer.push(geoCharco);
  const charco = fijar(new THREE.Mesh(geoCharco, mats.charcos));
  charco.rotation.x = -Math.PI / 2; charco.position.set(0, 0.006, 0.78);
  grupo.add(charco);

  const redibujar = function* () {
    pintarMarquesina(lienzoMarq, info); texMarq.needsUpdate = true; yield;
    pintarPanel(lienzoPanel, info, rotulos); texPanel.needsUpdate = true; yield;
    pintarFrontal(frontal, info); texFrontal.needsUpdate = true;
  };

  return {
    grupo, textura, matPantalla, pantalla, bisel, palanca: pivote, botones, disponer, redibujar,
    tamPantalla: { ancho: sw, alto: sh },
  };
}

/* ------------------------------------------------------------------ sala */

/**
 * opciones:
 *  juegos      definiciones de juego (por defecto ninguna: pasa JUEGOS de recreativas.js)
 *  origen      centro del suelo de la sala (Vector3 o {x, z}); por defecto (0, 0, 0)
 *  giro        giro de la sala en Y (radianes); con 0 la puerta queda en +Z
 *  ancho, fondo, alto   tamaño interior (9 × 7,5 × 3 m)
 *  casco       true: construye suelo, paredes, techo, ventanal y luces (demo suelta). En la nave: false
 *  luces       añade luces propias (por defecto = casco)
 *  calidad     'alta' | 'media' | 'baja' (ritmo de refresco de las pantallas en reposo)
 *  sonido      true: las máquinas suenan cuando juegas
 *  tactil      true: se juega con el mando táctil, y los muebles van sin los rótulos de los botones
 *  aplazar     true: los juegos se crean a ratos, cuando la página no tiene otra cosa que hacer (sala.preparada avisa al acabar)
 *  cuando      promesa: con `aplazar`, no se empieza ningún juego hasta que se cumpla. Mientras, la máquina enseña su título
 *  alUsar(maquina)  lo que hace la interacción «Jugar a …» (por defecto, nada: el anfitrión decide)
 *  alAviso(texto, { icono, titulo })  mensajes de la máquina de refrescos y de la pinza
 *  onEstado(maquina, estado, anterior)
 */
export function crearSala(opciones = {}) { return deUnaVez(hacerSala(opciones)); }

/** La misma sala sin parar la página más de `ms` seguidos: se hace en tandas cortas. Devuelve una promesa. */
export function crearSalaPorTandas(opciones = {}, ms = 8) { return porTandas(hacerSala(opciones), ms); }

/** El trabajo de crearSala por partes: un generador que cede el paso cada pocos milisegundos. */
export function* hacerSala(opciones) {
  const {
    juegos = [], giro = 0, ancho = 9, fondo = 7.5, alto = 3, casco = true, luces = casco,
    sonido = true, tactil = false, alUsar = null, onEstado = null, aplazar = false, cuando = null,
  } = opciones;
  let calidad = opciones.calidad || 'alta';
  const origen = new THREE.Vector3(opciones.origen?.x || 0, 0, opciones.origen?.z || 0);
  const azar = (() => { let s = 20261106; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();

  const grupo = new THREE.Group();
  grupo.name = 'sala-recreativa';
  grupo.position.copy(origen);
  grupo.rotation.y = giro;
  const disponer = [];
  const W = ancho / 2, D = fondo / 2;

  // materiales compartidos
  const radial = (() => { const c = lienzo(128, 128), g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return texturaDe(c, { srgb: false }); })();
  const mats = {
    cuerpo: new THREE.MeshStandardMaterial({ color: 0x1a1130, roughness: 0.55, metalness: 0.15 }),
    canto: new THREE.MeshStandardMaterial({ color: 0x0d0818, roughness: 0.4, metalness: 0.4 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x8c86a8, roughness: 0.32, metalness: 0.85 }),
    bisel: new THREE.MeshStandardMaterial({ color: 0x08060f, roughness: 0.62, metalness: 0.05 }),
    negro: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    // el color va en los vértices: todos los neones de la sala son una sola malla, y los reflejos del suelo, otra
    neones: colorSeguro(new THREE.MeshBasicMaterial({ name: 'recreativas:neones', vertexColors: true, toneMapped: false })),
    charcos: colorSeguro(new THREE.MeshBasicMaterial({ name: 'recreativas:charcos', map: radial, vertexColors: true, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })),
  };
  disponer.push(radial, ...Object.values(mats));

  yield;
  /* ----- casco: suelo, paredes, techo y ventanal (solo en la demo suelta) */
  const colisionesLocales = [];
  const locales = [];
  let rotuloPuerta = null;
  if (casco) {
    const texPared = texturaDe(pintarPared(), { repetir: true });
    texPared.repeat.set(ancho / 1.5, alto / 1.5);
    const matPared = new THREE.MeshStandardMaterial({ map: texPared, roughness: 0.75, metalness: 0.1 });
    const texTecho = texturaDe(pintarTecho(azar), { repetir: true });
    texTecho.repeat.set(ancho / 4.5, fondo / 4.5);
    const matTecho = new THREE.MeshStandardMaterial({ color: 0x0c0818, emissive: 0xffffff, emissiveMap: texTecho, emissiveIntensity: 0.9, roughness: 1 });
    disponer.push(texPared, matPared, texTecho, matTecho);
    const techo = new THREE.Mesh(new THREE.PlaneGeometry(ancho, fondo), matTecho);
    techo.rotation.x = Math.PI / 2; techo.position.y = alto; grupo.add(techo); disponer.push(techo.geometry);
    const pared = (w, h, x, y, z, ry) => { const geo = new THREE.PlaneGeometry(w, h); const tex = texPared.clone(); tex.needsUpdate = true; tex.repeat.set(w / 1.5, h / 1.5); const mat = matPared.clone(); mat.map = tex; disponer.push(geo, tex, mat); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; grupo.add(m); return m; };
    pared(fondo, alto, -W, alto / 2, 0, Math.PI / 2);
    pared(fondo, alto, W, alto / 2, 0, -Math.PI / 2);
    // puerta (+Z): hueco de 3 m × 2,3 m
    pared(W - 1.5, alto, -(W + 1.5) / 2, alto / 2, D, Math.PI);
    pared(W - 1.5, alto, (W + 1.5) / 2, alto / 2, D, Math.PI);
    pared(3, alto - 2.3, 0, 2.3 + (alto - 2.3) / 2, D, Math.PI);
    // ventanal (−Z): hueco de 6 m entre 0,8 y 2,65 m (como en layout.json de la nave)
    const V0 = 0.8, V1 = 2.65;
    pared(W - 3, alto, -(W + 3) / 2, alto / 2, -D, 0);
    pared(W - 3, alto, (W + 3) / 2, alto / 2, -D, 0);
    pared(6, V0, 0, V0 / 2, -D, 0);
    pared(6, alto - V1, 0, V1 + (alto - V1) / 2, -D, 0);
    // marco del ventanal
    const geoMarco = new THREE.BoxGeometry(6.1, 0.08, 0.14); disponer.push(geoMarco);
    for (const y of [V0, V1]) { const m = new THREE.Mesh(geoMarco, mats.metal); m.position.set(0, y, -D); grupo.add(m); }
    const geoMontante = new THREE.BoxGeometry(0.08, V1 - V0, 0.14); disponer.push(geoMontante);
    for (const x of [-3, -1, 1, 3]) { const m = new THREE.Mesh(geoMontante, mats.metal); m.position.set(x, (V0 + V1) / 2, -D); grupo.add(m); }
    // el espacio de fuera: fondo, nebulosas y un planeta
    const texEsp = texturaDe(pintarEspacio(azar));
    const matEsp = new THREE.MeshBasicMaterial({ map: texEsp, toneMapped: false });
    const geoEsp = new THREE.PlaneGeometry(90, 45); disponer.push(texEsp, matEsp, geoEsp);
    const esp = new THREE.Mesh(geoEsp, matEsp); esp.position.set(0, 2, -D - 30); grupo.add(esp);
    const texPla = texturaDe(pintarPlaneta(azar));
    const matPla = new THREE.MeshStandardMaterial({ map: texPla, roughness: 1, emissive: 0x16304a, emissiveIntensity: 0.16 });
    const geoPla = new THREE.SphereGeometry(4.2, 64, 40); disponer.push(texPla, matPla, geoPla);
    const planeta = new THREE.Mesh(geoPla, matPla); planeta.position.set(-7, 3.4, -D - 18); planeta.rotation.z = 0.35; grupo.add(planeta);
    const geoAnillo = new THREE.RingGeometry(5.3, 9.0, 128, 1), pa = geoAnillo.attributes.position, ua = geoAnillo.attributes.uv;
    for (let k = 0; k < pa.count; k++) ua.setXY(k, (Math.hypot(pa.getX(k), pa.getY(k)) - 5.3) / 3.7, 0.5);
    const texAnillo = texturaDe(pintarAnillo(azar));
    const matAnillo = new THREE.MeshBasicMaterial({ map: texAnillo, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    disponer.push(geoAnillo, texAnillo, matAnillo);
    const anillo = new THREE.Mesh(geoAnillo, matAnillo); anillo.position.copy(planeta.position); anillo.rotation.set(-1.25, 0.25, 0.35); grupo.add(anillo);
    // luz casi de lado: deja medio planeta en sombra (y desde ahí fuera no llega a la sala)
    const sol = new THREE.DirectionalLight(0xfff0e0, 2.4); sol.position.set(11, 9, -D - 13); sol.target = planeta; grupo.add(sol, sol.target);
    locales.push({ planeta, anillo });
    // la puerta del pasillo, cerrada: dos hojas con su franja de luz y el rótulo encima
    const matPuerta = new THREE.MeshStandardMaterial({ color: 0x3b3263, roughness: 0.42, metalness: 0.55 }); disponer.push(matPuerta);
    const geoHojaPuerta = new THREE.BoxGeometry(1.48, 2.28, 0.08), geoFranja = colorear(new THREE.BoxGeometry(0.035, 1.6, 0.02), '#ff6ad5', 1.3), geoRebaje = new THREE.BoxGeometry(1.1, 0.5, 0.03);
    disponer.push(geoHojaPuerta, geoFranja, geoRebaje);
    for (const s of [-1, 1]) {
      const hoja = fijar(new THREE.Mesh(geoHojaPuerta, matPuerta)); hoja.position.set(s * 0.75, 1.14, D + 0.12); grupo.add(hoja);
      const franja = fijar(new THREE.Mesh(geoFranja, mats.neones)); franja.position.set(s * 0.1, 1.15, D + 0.075); grupo.add(franja);
      for (const y of [0.45, 1.85]) { const r = fijar(new THREE.Mesh(geoRebaje, mats.canto)); r.position.set(s * 0.82, y, D + 0.08); grupo.add(r); }
    }
    const geoDintel = colorear(tubo([[-1.49, 0], [-1.49, 2.29], [1.49, 2.29], [1.49, 0]].map(([x, y]) => new THREE.Vector3(x, y, D - 0.01)), 0.014), '#ff6ad5', 1.3); disponer.push(geoDintel);
    grupo.add(fijar(new THREE.Mesh(geoDintel, mats.neones)));
    const cRot = lienzo(512, 96), gRot = cRot.getContext('2d'), texRot = texturaDe(cRot), matRot = new THREE.MeshBasicMaterial({ map: texRot, transparent: true, toneMapped: false }), geoRot = new THREE.PlaneGeometry(1.5, 0.28);
    rotuloPuerta = () => { gRot.clearRect(0, 0, 512, 96); gRot.font = `700 44px ${FUENTE_TITULO}`; gRot.textAlign = 'center'; gRot.textBaseline = 'middle'; gRot.shadowColor = '#7fd6ff'; gRot.shadowBlur = 16; gRot.fillStyle = '#d8f4ff'; gRot.fillText('PASILLO', 256, 50); texRot.needsUpdate = true; };
    rotuloPuerta(); disponer.push(texRot, matRot, geoRot);
    const rot = new THREE.Mesh(geoRot, matRot); rot.position.set(0, 2.62, D - 0.02); rot.rotation.y = Math.PI; grupo.add(rot);
    // colisiones de las paredes y de la puerta cerrada
    colisionesLocales.push([-W - 0.3, -D - 0.3, -W + 0.05, D + 0.3], [W - 0.05, -D - 0.3, W + 0.3, D + 0.3], [-W, -D - 0.3, W, -D + 0.08],
      [-W, D - 0.05, W, D + 0.3]);
  }

  yield;
  /* ----- moqueta (también en la nave, un pelo por encima del suelo) */
  {
    const can = pintarMoqueta(azar);
    yield;
    const tex = texturaDe(can, { repetir: true });
    tex.repeat.set(ancho / 1.7, fondo / 1.7);
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.32, roughness: 0.95 });
    const geo = new THREE.PlaneGeometry(ancho - 0.02, fondo - 0.02);
    disponer.push(tex, mat, geo);
    const suelo = new THREE.Mesh(geo, mat);
    suelo.rotation.x = -Math.PI / 2; suelo.position.y = casco ? 0 : 0.004;
    grupo.add(suelo);
  }

  yield;
  /* ----- tiras de LED en el techo y rodapiés */
  {
    const tira = (largo, x, y, z, ry, color) => {
      const geo = colorear(new THREE.BoxGeometry(largo, 0.025, 0.025), color, 1.5); disponer.push(geo);
      const m = fijar(new THREE.Mesh(geo, mats.neones)); m.position.set(x, y, z); m.rotation.y = ry; grupo.add(m);
    };
    tira(fondo - 0.2, -W + 0.04, alto - 0.06, 0, Math.PI / 2, '#ff6ad5');
    tira(fondo - 0.2, W - 0.04, alto - 0.06, 0, Math.PI / 2, '#7fd6ff');
    tira(fondo - 0.2, -W + 0.04, 0.05, 0, Math.PI / 2, '#b59bff');
    tira(fondo - 0.2, W - 0.04, 0.05, 0, Math.PI / 2, '#b59bff');
  }

  yield;
  /* ----- cartel de neón (pared izquierda, sobre las máquinas) */
  const lienzoNeon = lienzo(1024, 300); yield* pintarNeon(lienzoNeon);
  yield;
  const texNeon = texturaDe(lienzoNeon);
  {
    const mat = new THREE.MeshBasicMaterial({ map: texNeon, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const geo = new THREE.PlaneGeometry(3.6, 1.05);
    disponer.push(texNeon, mat, geo);
    const neon = new THREE.Mesh(geo, mat); neon.position.set(-W + 0.03, 2.43, -0.3); neon.rotation.y = Math.PI / 2;
    // el cartel suma su luz a lo que tenga detrás: con este panel oscuro no se le transparentan las luces ni las rejillas de la pared
    const tabla = new THREE.Mesh(new THREE.BoxGeometry(0.024, 1.1, 3.72), new THREE.MeshStandardMaterial({ color: 0x140a26, roughness: 0.55, metalness: 0.3 }));
    tabla.position.set(-W + 0.013, 2.43, -0.3); disponer.push(tabla.geometry, tabla.material);
    grupo.add(fijar(tabla), neon);
  }

  yield;
  /* ----- Salón de la fama (pared derecha, sobre las máquinas) */
  const infos = juegos.map(fichaDe);
  const lienzoSalon = lienzo(1280, 520); pintarSalon(lienzoSalon, infos);
  yield;
  const texSalon = texturaDe(lienzoSalon);
  {
    const mat = new THREE.MeshBasicMaterial({ map: texSalon, toneMapped: false });
    mat.color.setScalar(0.95);
    const geo = new THREE.PlaneGeometry(2.32, 0.9425);
    const geoMarco = new THREE.BoxGeometry(2.4, 1.02, 0.04);
    disponer.push(texSalon, mat, geo, geoMarco);
    const placa = new THREE.Mesh(geo, mat); placa.position.set(W - 0.045, 2.405, -0.3); placa.rotation.y = -Math.PI / 2; grupo.add(placa);
    const marco = fijar(new THREE.Mesh(geoMarco, mats.canto)); marco.position.set(W - 0.02, 2.405, -0.3); marco.rotation.y = -Math.PI / 2; grupo.add(marco);
  }
  const refrescarSalon = () => { pintarSalon(lienzoSalon, infos); texSalon.needsUpdate = true; };
  const alRecord = () => refrescarSalon();
  window.addEventListener('recreativas:record', alRecord);

  yield;
  /* ----- sofá frente al ventanal y plantas */
  {
    const matSofa = new THREE.MeshStandardMaterial({ color: 0x4b2a7a, roughness: 0.92, metalness: 0 });
    const matCojin = new THREE.MeshStandardMaterial({ color: 0x6a3fa6, roughness: 0.95 });
    disponer.push(matSofa, matCojin);
    const z0 = -D + 1.45;
    const rb = (w, h, d, x, y, z, mat) => { const geo = new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.3); disponer.push(geo); const m = fijar(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); grupo.add(m); return m; };
    rb(2.3, 0.36, 0.86, 0, 0.18, z0, matSofa);              // base
    yield; rb(2.3, 0.62, 0.22, 0, 0.5, z0 - 0.34, matSofa);         // respaldo (de espaldas al ventanal, mirando a las máquinas)
    yield; rb(0.22, 0.5, 0.86, -1.04, 0.36, z0, matSofa);           // brazos
    yield; rb(0.22, 0.5, 0.86, 1.04, 0.36, z0, matSofa);
    yield; rb(0.9, 0.14, 0.6, -0.47, 0.42, z0 + 0.06, matCojin);    // cojines del asiento
    yield; rb(0.9, 0.14, 0.6, 0.47, 0.42, z0 + 0.06, matCojin);
    yield; rb(0.86, 0.4, 0.12, -0.47, 0.66, z0 - 0.2, matCojin);    // cojines del respaldo
    yield; rb(0.86, 0.4, 0.12, 0.47, 0.66, z0 - 0.2, matCojin);
    colisionesLocales.push([-1.2, z0 - 0.48, 1.2, z0 + 0.48]);
    yield;
    // plantas alienígenas en las esquinas del ventanal
    const geoMaceta = new THREE.CylinderGeometry(0.2, 0.15, 0.42, 20);
    const geoHoja = new THREE.ConeGeometry(0.05, 0.7, 8);
    const geoBaya = new THREE.SphereGeometry(0.035, 10, 8);
    const matHoja = new THREE.MeshStandardMaterial({ color: 0x2a6f6a, roughness: 0.7, emissive: 0x0f3a40, emissiveIntensity: 0.4 });
    const matBaya = new THREE.MeshBasicMaterial({ color: 0x9ff6ff, toneMapped: false });
    disponer.push(geoMaceta, geoHoja, geoBaya, matHoja, matBaya);
    for (const sx of [-1, 1]) {
      const px = sx * (W - 0.55), pz = -D + 0.45;
      const maceta = fijar(new THREE.Mesh(geoMaceta, mats.canto)); maceta.position.set(px, 0.21, pz); grupo.add(maceta);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2, inc = 0.25 + azar() * 0.35;
        const h = fijar(new THREE.Mesh(geoHoja, matHoja));
        h.position.set(px + Math.cos(a) * 0.08, 0.72, pz + Math.sin(a) * 0.08);
        h.rotation.set(Math.sin(a) * inc, 0, -Math.cos(a) * inc);
        grupo.add(h);
        const b = fijar(new THREE.Mesh(geoBaya, matBaya));
        b.position.set(px + Math.cos(a) * (0.08 + Math.sin(inc) * 0.36), 0.72 + Math.cos(inc) * 0.36, pz + Math.sin(a) * (0.08 + Math.sin(inc) * 0.36));
        grupo.add(b);
      }
      colisionesLocales.push([px - 0.25, pz - 0.25, px + 0.25, pz + 0.25]);
    }
  }

  /* ----- luces propias (demo suelta) */
  if (luces) {
    const hemi = new THREE.HemisphereLight(0x8f7fd8, 0x140c26, 0.75); grupo.add(hemi);
    const l1 = new THREE.PointLight(0xff6ad5, 9, 9, 1.6); l1.position.set(-W + 1.6, 2.6, -0.3); grupo.add(l1);
    const l2 = new THREE.PointLight(0x7fd6ff, 9, 9, 1.6); l2.position.set(W - 1.6, 2.6, -0.3); grupo.add(l2);
    const l3 = new THREE.PointLight(0xb59bff, 6, 8, 1.6); l3.position.set(0, 2.7, D - 1.4); grupo.add(l3);
  }

  yield;
  /* ----- máquinas */
  const huecosZ = [-1.6, -0.35, 0.9];
  const maquinas = [];
  for (const [i, def] of juegos.slice(0, 6).entries()) {
    const izquierda = i < 3;
    const z = huecosZ[izquierda ? i : i - 3];
    const x = izquierda ? -W + 0.43 : W - 0.43;
    const ry = izquierda ? Math.PI / 2 : -Math.PI / 2;
    const canvas = lienzo(2, 2);
    const ctl = crearMaquina(def, canvas, {
      escala: 2, crt: false, sonido, semilla: 1000 + i * 77, aplazar,
      onEstado: (estado, anterior) => { try { onEstado?.(m, estado, anterior); } catch (e) { console.error(e); } },
    });
    yield;
    const mueble = yield* crearMueble(ctl.info, ctl, mats, azar, !tactil);
    mueble.grupo.position.set(x, 0, z);
    mueble.grupo.rotation.y = ry;
    grupo.add(mueble.grupo);
    disponer.push(...mueble.disponer);
    // colisión local del mueble (gira 90°: el ancho va en Z)
    const huella = izquierda ? [x - 0.42, z - 0.38, x + 0.44, z + 0.38] : [x - 0.44, z - 0.38, x + 0.42, z + 0.38];
    colisionesLocales.push(huella);
    const m = {
      id: ctl.id, info: ctl.info, juego: ctl, indice: i, huella, ...mueble,
      acumulado: azar() * 0.05, palancaX: 0, palancaY: 0,
      pulsados: new Set(),
    };
    maquinas.push(m);
    yield;
  }

  /* ----- decorado: carteles, refrescos y pinza; después, una sola malla por material con todo lo que no se mueve */
  const decorado = yield* crearDecorado({ grupo, mats, W, D, azar, disponer, alAviso: opciones.alAviso || null });
  colisionesLocales.push(...decorado.colisiones);
  yield* fundir(grupo, disponer);

  /* ----- transformaciones a coordenadas del mundo */
  const tmp = new THREE.Vector3();
  const aMundo = (x, y, z) => tmp.set(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), giro).add(origen).clone();
  const cajaAMundo = ([x0, z0, x1, z1]) => {
    const ps = [aMundo(x0, 0, z0), aMundo(x1, 0, z0), aMundo(x0, 0, z1), aMundo(x1, 0, z1)];
    return [Math.min(...ps.map(p => p.x)), Math.min(...ps.map(p => p.z)), Math.max(...ps.map(p => p.x)), Math.max(...ps.map(p => p.z))];
  };
  const colisiones = colisionesLocales.map(cajaAMundo);

  grupo.updateMatrixWorld(true);
  const cajaAlta = ([x0, z0, x1, z1]) => new THREE.Box3(new THREE.Vector3(x0, origen.y, z0), new THREE.Vector3(x1, origen.y + 1.92, z1));
  const cajas = [
    ...maquinas.map(m => ({ maquina: m, caja: cajaAlta(cajaAMundo(m.huella)) })),
    ...decorado.extras.map((e, i) => ({ extra: null, i, caja: cajaAlta(cajaAMundo(decorado.colisiones[i])) })),
  ];
  const centroPantalla = m => { m.pantalla.updateMatrixWorld(true); return m.pantalla.getWorldPosition(new THREE.Vector3()); };
  const normalPantalla = m => new THREE.Vector3(0, 0, 1).applyQuaternion(m.pantalla.getWorldQuaternion(new THREE.Quaternion())).normalize();

  const interacciones = maquinas.map(m => {
    const p = aMundo(m.grupo.position.x + (m.indice < 3 ? 1 : -1) * 0.95, 0, m.grupo.position.z);
    return {
      x: p.x, z: p.z, r: 0.95, maquina: m.id,
      get label() { return `Jugar a «${m.info.titulo}»`; },
      run: () => { alUsar?.(m); },
    };
  });
  // lo que no es una máquina pero también se usa (la lata, la pinza)
  const extras = decorado.extras.map(e => { const p = aMundo(e.x, 0, e.z); return { ...e, x: p.x, z: p.z }; });
  for (const c of cajas) if (c.i !== undefined) c.extra = extras[c.i];
  const masCercano = (lista, x, z) => { let mejor = null, md = Infinity; for (const it of lista) { const d = Math.hypot(it.x - x, it.z - z); if (d < it.r && d < md) { md = d; mejor = it; } } return mejor; };

  /* ----- partida en curso */
  let activa = null;
  const ESPERA = { alta: 1 / 20, media: 1 / 15, baja: 1 / 10 };
  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4();
  let t = 0;

  function jugar(idOMaquina) {
    const m = typeof idOMaquina === 'string' ? maquinas.find(q => q.id === idOMaquina) : idOMaquina;
    if (!m) return null;
    if (activa && activa !== m) soltar();
    activa = m;
    m.juego.setActive(true);
    return m;
  }
  function soltar() {
    if (!activa) return;
    const m = activa;
    for (const b of m.pulsados) m.juego.input({ type: 'up', button: b });
    m.pulsados.clear();
    m.juego.setActive(false);
    activa = null;
  }

  /** Si la ventana pierde el foco no llegan los «keyup»: suelta los botones y deja la partida en pausa. */
  function pausar() {
    if (!activa) return;
    activa.pulsados.clear();
    activa.juego.pause();
  }
  const alOcultar = () => { if (document.hidden) pausar(); };
  window.addEventListener('blur', pausar);
  document.addEventListener('visibilitychange', alOcultar);

  /** Reenvía un evento (botón virtual o KeyboardEvent) a la máquina activa. true si se usó. */
  function input(evt) {
    if (!activa) return false;
    const usado = activa.juego.input(evt);
    if (usado) {
      const tipo = evt.type === 'keydown' ? 'down' : evt.type === 'keyup' ? 'up' : evt.type;
      const b = typeof evt.button === 'string' ? evt.button : teclaABoton(evt.code);
      if (b) { if (tipo === 'down') activa.pulsados.add(b); else if (tipo === 'up') activa.pulsados.delete(b); }
    }
    return usado;
  }

  /**
   * Posición del ojo y punto al que mirar para jugar en esa máquina, según la cámara (fov y aspecto).
   * Con ratón y teclado la pantalla ocupa unas tres cuartas partes de la altura y deja sitio abajo a la ayuda.
   * `tactil`: aprovecha el móvil hasta el borde; en vertical, y en una tableta, sube la pantalla para que quepa el mando debajo.
   */
  function vista(idOMaquina, camara, { tactil = false } = {}) {
    const m = typeof idOMaquina === 'string' ? maquinas.find(q => q.id === idOMaquina) : idOMaquina;
    const c = centroPantalla(m), n = normalPantalla(m);
    const arriba = new THREE.Vector3(0, 1, 0).applyQuaternion(m.pantalla.getWorldQuaternion(new THREE.Quaternion()));
    const fov = THREE.MathUtils.degToRad(camara?.fov || 70), asp = camara?.aspect || 16 / 9;
    const tv = Math.tan(fov / 2), th = tv * asp, { ancho: sw, alto: sh } = m.tamPantalla;
    // cuántas veces cabe la pantalla en lo que se ve, a lo ancho y a lo alto, y cuánto se sube
    let [kx, ky, subir] = !tactil ? [1.4, 1.32, 0.055] : asp < 1 ? [1.05, 1.6, 0.12] : [1.05, 1.06, 0];
    // con el dedo se cuenta en píxeles, que es como mide el mando (mando-tactil.js): arriba, 58 para START y Salir; abajo, el pinball en
    // vertical deja 200, y una tableta apaisada 132, porque es casi tan cuadrada como la pantalla y a los lados no queda sitio
    const H = tactil && globalThis.innerHeight;
    if (H) {
      const W = H * asp, r = sh / sw;
      let alto = Math.min(H / ky, W / kx * r), y = Math.max(asp < 1 ? 58 : 0, H * (0.5 - subir) - alto / 2);
      if (asp < 1 && r > 1) alto = Math.min(alto, H - 258);
      if (asp >= 1 && H > 500) { alto = Math.min(alto, Math.max(H - 190, (W - 300) * r)); y = Math.min(58, (H - alto) / 2); }
      ky = H / alto; subir = 0.5 - (y + alto / 2) / H;
    }
    const d = Math.max((sh * ky) / 2 / tv, (sw * kx) / 2 / th, 0.28);
    const objetivo = c.clone().addScaledVector(arriba, -2 * d * tv * subir);
    return { posicion: objetivo.clone().addScaledVector(n, d), objetivo };
  }

  /** La máquina más cercana a (x, z) dentro de su radio de uso, o null. */
  function cercana(x, z) {
    const it = masCercano(interacciones, x, z);
    return it ? maquinas.find(m => m.id === it.maquina) : null;
  }
  /** La lata o la pinza, si está al alcance: { id, label, run() } o null. */
  const extraCercano = (x, z) => masCercano(extras, x, z);

  /** Qué hay bajo un rayo del mundo (THREE.Ray): { maquina } | { extra } | null. Para hacer clic o tocar. */
  function enRayo(rayo, alcance = 4) {
    let mejor = null, md = alcance;
    const p = new THREE.Vector3();
    for (const c of cajas) if (rayo.intersectBox(c.caja, p)) { const d = p.distanceTo(rayo.origin); if (d < md) { md = d; mejor = c; } }
    return mejor && { maquina: mejor.maquina, extra: mejor.extra };
  }

  function animarMandos(m, dt) {
    const p = m.pulsados;
    const tx = (p.has('right') ? 1 : 0) - (p.has('left') ? 1 : 0), ty = (p.has('down') ? 1 : 0) - (p.has('up') ? 1 : 0);
    const k = Math.min(1, dt * 18);
    m.palancaX += (tx - m.palancaX) * k; m.palancaY += (ty - m.palancaY) * k;
    m.palanca.rotation.z = -m.palancaX * 0.32;
    m.palanca.rotation.x = m.palancaY * 0.32;
    for (const [id, b] of Object.entries(m.botones)) {
      const on = p.has(id);
      b.malla.position.y = b.y - (on ? 0.007 : 0);
      b.mat.emissiveIntensity += ((on ? 1.4 : 0.25) - b.mat.emissiveIntensity) * k;
    }
  }

  // el centro de cada pantalla en el mundo: solo se recalcula si alguien mueve la sala
  const matrizVista = new THREE.Matrix4();
  function centros() {
    if (matrizVista.equals(grupo.matrixWorld) && maquinas[0]?.centro) return;
    matrizVista.copy(grupo.matrixWorld);
    for (const m of maquinas) m.centro = centroPantalla(m);
  }
  /** 1 dentro de la sala, 0.5 mirando desde delante de la puerta, 0 si las paredes la tapan. */
  function presencia(ojo) {
    const dx = ojo.x - origen.x, dz = ojo.z - origen.z, c = Math.cos(giro), s = Math.sin(giro);
    const x = Math.abs(dx * c - dz * s), z = dx * s + dz * c;
    if (x < W + 0.4 && z > -D - 0.4 && z < D + 0.4) return 1;
    return z >= D && z < D + 5 && x < W + 0.5 ? 0.5 : 0;
  }

  /** Cada fotograma. `camara` sirve para no refrescar las pantallas que no se ven. */
  function actualizar(dt, camara) {
    if (!(dt > 0)) dt = 0;
    dt = Math.min(dt, 0.1);
    t += dt;
    let ritmo = 1;
    if (camara) {
      ritmo = presencia(camara.getWorldPosition(tmp));
      if (ritmo) {
        pv.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse);
        frustum.setFromProjectionMatrix(pv);
        centros();
      }
    }
    if (typeof document !== 'undefined' && document.hidden) ritmo = 0;
    if (ritmo) decorado.actualizar(dt);
    // de las pantallas en reposo se pinta como mucho una por fotograma, la que más tiempo lleve esperando: si coinciden varias, se nota
    const espera = ESPERA[calidad] || ESPERA.alta;
    let turno = null;
    for (const m of maquinas) {
      const u = m.matPantalla.uniforms, k = m === activa ? 0.15 : 1;
      u.tiempo.value = t;
      if (u.reflejo.value !== k) { u.reflejo.value += (k - u.reflejo.value) * Math.min(1, dt * 5); if (Math.abs(k - u.reflejo.value) < 0.004) u.reflejo.value = k; }
      if (m === activa) {
        m.juego.update(dt);
        m.textura.needsUpdate = true;
        animarMandos(m, dt);
        continue;
      }
      if (m.palancaX || m.palancaY || m.pulsados.size) animarMandos(m, dt);
      if (!ritmo || (camara && !frustum.containsPoint(m.centro))) continue;
      m.acumulado += dt * ritmo;
      if (m.acumulado >= espera && (!turno || m.acumulado > turno.acumulado)) turno = m;
    }
    if (turno) {
      const pasos = Math.min(4, Math.round(turno.acumulado / ritmo / 0.05) || 1);
      for (let i = 1; i <= pasos; i++) turno.juego.update(0.05, i === pasos);   // los pasos atrasados no se pintan
      turno.acumulado = 0;
      turno.textura.needsUpdate = true;
    }
    for (const l of locales) { l.planeta.rotation.y += dt * 0.02; }
  }

  /* ----- lo que se hace a ratos: crear los juegos (si se aplazan) y repintar los rótulos si sus letras llegaron después.
           Cada tarea recibe los milisegundos que tiene y devuelve true al acabar; nunca se juntan dos en el mismo rato. */
  const tareas = [];
  let encargo = 0, cerrada = false, avisar = null, faltan = false;
  const preparada = new Promise(r => { avisar = r; });
  const enRato = typeof requestIdleCallback === 'function' ? f => requestIdleCallback(f, { timeout: 400 }) : f => setTimeout(f, 20);
  const olvidar = typeof cancelIdleCallback === 'function' ? cancelIdleCallback : clearTimeout;
  function faena(plazo) {
    encargo = 0;
    if (cerrada) return;
    if ((globalThis.Malkevnia?.modos?.actual || 'nave') !== 'nave') { encargo = enRato(faena); return; }   // de viaje no se prepara nada: sigue a la vuelta
    const ms = plazo?.didTimeout || !plazo?.timeRemaining ? 4 : Math.min(8, plazo.timeRemaining());
    if (tareas.length && ms >= 2) { try { if (tareas[0](ms) !== false) tareas.shift(); } catch (e) { console.error(e); tareas.shift(); } }
    if (tareas.length) encargo = enRato(faena); else if (!faltan) avisar();
  }
  const aRatos = hacer => { let partes = null; return ms => { partes ??= hacer(); const fin = performance.now() + ms; do { if (partes.next().done) return true; } while (performance.now() < fin); return false; }; };
  const encargar = (...t) => { tareas.push(...t); if (!encargo && !cerrada) encargo = enRato(faena); };

  // los rótulos llevan Orbitron y VT323: se pintan ya, y otra vez cuando lleguen si aún no estaban
  // (los juegos aplazados también las esperan, porque algunos hornean textos en sus imágenes)
  const llegada = familia => [...(document.fonts || [])].some(f => f.status === 'loaded' && f.family.replace(/["']/g, '') === familia);
  const LETRAS = [['Orbitron', '700 40px Orbitron'], ['VT323', '16px VT323']].filter(([familia]) => !llegada(familia));
  const pedidas = Promise.all(LETRAS.map(([, f]) => (document.fonts ? document.fonts.load(f).then(l => l.length > 0, () => false) : false))).then(l => l.includes(true));
  let tardando = 0;
  Promise.race([pedidas, new Promise(r => { tardando = setTimeout(r, 2500, true); })]).then(tarde => {
    clearTimeout(tardando);
    if (cerrada) return;
    const crearJuegos = () => { faltan = false; if (!cerrada) encargar(...maquinas.map(m => ms => { const lista = m.juego.preparar(ms); if (lista) m.textura.needsUpdate = true; return lista; })); };
    if (aplazar && cuando) { faltan = true; Promise.resolve(cuando).then(crearJuegos, crearJuegos); } else if (aplazar) crearJuegos();
    if (tarde) encargar(...[...maquinas.map(m => m.redibujar), decorado.redibujar, function* () { rotuloPuerta?.(); yield* pintarNeon(lienzoNeon); texNeon.needsUpdate = true; }].map(aRatos), refrescarSalon);
    if (!tareas.length && !faltan) avisar();
  });

  function dispose() {
    soltar();
    cerrada = true; olvidar(encargo); tareas.length = 0; avisar();
    window.removeEventListener('recreativas:record', alRecord);
    window.removeEventListener('blur', pausar);
    document.removeEventListener('visibilitychange', alOcultar);
    for (const m of maquinas) m.juego.dispose();
    decorado.dispose();
    for (const d of new Set(disponer)) { try { d.dispose?.(); } catch {} }
    grupo.removeFromParent();
  }

  return {
    grupo, maquinas, colisiones, interacciones, extras,
    get activa() { return activa; },
    /** Promesa que se cumple cuando no queda nada a medias: juegos creados y rótulos con sus letras. */
    preparada,
    get peluches() { return decorado.peluches; },
    jugar, soltar, pausar, input, vista, cercana, extraCercano, enRayo, actualizar, dispose,
    setCalidad(c) { calidad = c; },
    setSonido(on) { for (const m of maquinas) m.juego.setSound(on); },
    refrescarSalon,
    centroPantalla, normalPantalla,
  };
}
