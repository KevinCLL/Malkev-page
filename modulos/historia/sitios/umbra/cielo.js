// cielo.js · El sol de Umbra, pequeño y quieto, y el cielo del sueño: el Atlas por dentro, con las estrellas a tinta y lo que apuntó alguien medio dormido.
import * as THREE from 'three';
import { SOL, dado } from './relieve.js';
import { VELADA, ADITIVA } from './suelo.js';

/** Lirael desde Umbra: un cuarto de grado, sin una nube delante. En la cara oculta se pone una vez a la semana y tarda en decidirse. */
export function crearSol(S, C) {
  const d = `vec3(${SOL.map(v => v.toFixed(6)).join(',')})`, m = new THREE.ShaderMaterial({ ...ADITIVA, toneMapped: false, side: THREE.DoubleSide, uniforms: { ...S.uniformes, uSueno: C.uSueno, uPuertaA: C.uPuertaA, uPuertaB: C.uPuertaB }, vertexShader: `uniform vec3 uCam; varying vec2 vU; varying vec3 vP; void main(){ vU = position.xy; vec3 d = ${d}, x = normalize(cross(vec3(0., 1., 0.), d)), y = cross(d, x); vP = uCam + (d + (x*position.x + y*position.y)*.24)*900.; gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); gl_Position.z = gl_Position.w*.9999985; }`,
    fragmentShader: `uniform float uSueno; varying vec2 vU; varying vec3 vP; void main(){ float r = length(vU)*.24, a = atan(vU.y, vU.x + 1e-6); float d = 1. - smoothstep(.0052, .0060, r); vec3 c = vec3(1., .94, .86)*(d*46.); float ray = .5 + .5*sin(a*4. + .9)*sin(a*9. + 2.); c += vec3(1., .91, .82)*(.8*exp(-r*150.) + (.03 + .11*ray*ray*ray)*exp(-r*34.) + .006*exp(-r*10.))*(1. - smoothstep(.20, .24, r)); gl_FragColor = vec4(c*(1. - uSueno), 0.); }` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = -40; return S.propio(q);
}

// ——— el cielo del sueño ———
const LETRA = 'italic 500 {}px "Caveat", "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive', R0 = 960;
/** Pinta el cielo entero, del cenit al horizonte, en un lienzo: en el rojo, el lápiz; en el verde, la tinta. Todo se dibuja como lo vería quien mira hacia arriba. */
export function pintarAtlas(L = 2048) {
  const c = document.createElement('canvas'); c.width = c.height = L; const g = c.getContext('2d', { willReadFrequently: true }), e = L / 2048, r = dado(312), G = Math.PI / 180; g.fillStyle = '#000'; g.fillRect(0, 0, L, L); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
  /** Pone el lápiz en un punto del cielo: `a`, hacia dónde queda (0 es +X, 90 es +Z); `h`, a cuántos grados del horizonte. Dentro, una unidad es una décima de grado, con «y» hacia abajo. */
  const en = (a, h, f, gira = 0) => { const t = a * G, q = (90 - h) / 90 * R0 * e, k = R0 * e / 900; g.save(); g.translate(L / 2 + Math.cos(t) * q, L / 2 + Math.sin(t) * q); g.transform(-Math.sin(t) * k, Math.cos(t) * k, Math.cos(t) * k, Math.sin(t) * k, 0, 0); if (gira) g.rotate(gira * G); f(g); g.restore(); };
  const lapiz = (pts, w = 2.2, a = 0.5, cierra = false) => { for (let v = 0; v < 3; v++) { g.strokeStyle = `rgba(255,0,0,${(a * (0.4 + 0.35 * r())).toFixed(3)})`; g.lineWidth = w * (0.6 + 0.7 * r()); g.beginPath(); const j = w * 0.55; pts.forEach(([x, y], i) => { const X = x + (r() - 0.5) * j, Y = y + (r() - 0.5) * j; if (!i) return g.moveTo(X, Y); const [p, q] = pts[i - 1]; g.quadraticCurveTo((p + x) / 2 + (r() - 0.5) * j * 2.4, (q + y) / 2 + (r() - 0.5) * j * 2.4, X, Y); }); if (cierra) g.closePath(); g.stroke(); } };
  const redondel = (x, y, R, w = 2, a = 0.5, de = 0, ha = 6.4) => lapiz(Array.from({ length: 26 }, (_, i) => { const t = de + (ha - de) * i / 25; return [x + Math.cos(t) * R, y + Math.sin(t) * R]; }), w, a);
  const estrella = (x, y, R) => { g.fillStyle = 'rgb(0,255,0)'; g.strokeStyle = 'rgb(0,255,0)'; if (R > 5 && r() < 0.6) { g.lineWidth = R * 0.30; for (let i = 0; i < 3; i++) { const t = i * Math.PI / 3 + r() * 0.3; g.beginPath(); g.moveTo(x - Math.cos(t) * R, y - Math.sin(t) * R); g.lineTo(x + Math.cos(t) * R, y + Math.sin(t) * R); g.stroke(); } } else { g.beginPath(); for (let i = 0; i < 9; i++) { const t = i / 9 * 6.2832, q = R * (0.72 + 0.3 * r()); g.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q); } g.closePath(); g.fill(); } };
  const letra = (t, x, y, tam = 26, a = 0.86, gira = 0) => { g.save(); g.translate(x, y); if (gira) g.rotate(gira * G); g.font = LETRA.replace('{}', tam); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = `rgba(255,0,0,${a})`; g.fillText(t, 0, 0); g.restore(); };
  const raya = (x, y, w, h, n, a = 0.34, inc = 0.8) => { for (let i = 0; i < n; i++) { const t = i / n, X = x - w / 2 + w * t; lapiz([[X, y + h / 2 * (0.8 + 0.4 * r())], [X + h * inc, y - h / 2 * (0.8 + 0.4 * r())]], 1.6, a); } };
  /** Una constelación: puntos y qué se une con qué. */
  const figura = (a, h, p, une, nombre, { gira = 0, y = 70, tam = 27 } = {}) => en(a, h, () => { for (const l of une) lapiz(l.map(i => p[i]), 1.8, 0.55); p.forEach(([X, Y], i) => estrella(X, Y, 5.5 + (i * 7 % 5) * 1.3)); if (nombre) letra(nombre, 0, y, tam); }, gira);
  // la carta: alturas y rumbos, a lápiz flojo
  for (const h of [15, 30, 45, 60, 75]) { const q = (90 - h) / 90 * R0 * e; for (let i = 0; i < 90; i++) if (i % 3 !== 2) { g.strokeStyle = `rgba(255,0,0,${0.16 + 0.1 * r()})`; g.lineWidth = 1.5 * e; g.beginPath(); g.arc(L / 2, L / 2, q, i * 4 * G, (i * 4 + 4.2) * G); g.stroke(); } }
  for (let a = 0; a < 360; a += 30) { g.strokeStyle = 'rgba(255,0,0,.17)'; g.lineWidth = 1.4 * e; g.beginPath(); g.moveTo(L / 2 + Math.cos(a * G) * R0 * e * 0.17, L / 2 + Math.sin(a * G) * R0 * e * 0.17); g.lineTo(L / 2 + Math.cos(a * G) * R0 * e, L / 2 + Math.sin(a * G) * R0 * e); g.stroke(); }
  for (let i = 0; i < 620; i++) { const h = Math.asin(0.03 + 0.97 * r()) / G, a = r() * 360, R = 1.7 + 4.2 * Math.pow(r(), 5); en(a, h, () => estrella(0, 0, R)); }
  // lo que vio en el cielo, o soñó. La cama mira hacia −Z y un poco a la derecha: 270 es el fondo del sitio
  figura(276, 63, [[-46, -52], [46, -52], [34, 50], [-34, 50], [-40, -8], [-12, -18], [12, -4], [40, -14]], [[0, 3, 2, 1], [4, 5, 6, 7]], 'el vaso', { y: 78 });
  figura(232, 58, [[-70, 40], [-70, 10], [-34, 10], [-34, -20], [2, -20], [2, -50], [38, -50]], [[0, 1, 2, 3, 4, 5, 6]], 'la escalera (sigue)', { y: 76 });
  figura(318, 55, [[-62, 6], [-40, -34], [0, -50], [40, -34], [62, 6], [0, 60], [14, 72], [24, 60]], [[0, 1, 2, 3, 4], [0, 4], [2, 5, 6, 7]], 'paraguas', { y: 104 });
  figura(196, 44, [[-78, 20], [-78, -30], [-52, -4], [40, -4], [70, 20], [70, 44], [-78, 44]], [[1, 0, 6], [0, 2, 3, 4, 5], [6, 5]], 'otra cama', { y: 80 });
  figura(356, 42, [[-40, 40], [-44, -8], [-52, -44], [-30, -26], [8, -26], [30, -44], [22, -8], [48, 20], [84, 6], [20, 42]], [[0, 1, 2, 3, 4, 5, 6, 7, 8], [0, 9, 7]], 'un gato, o una mancha', { y: 76 });
  figura(120, 48, [[-60, 0], [-30, -30], [20, -34], [58, -8], [52, 24], [-20, 30], [84, -30]], [[0, 1, 2, 3, 4, 5, 0], [3, 6]], 'esta me miraba', { y: 66 });
  figura(74, 38, [[0, -60], [0, 40], [-26, 40], [26, 40], [-18, -60], [18, -60], [-26, -26], [26, -26]], [[0, 1], [2, 3], [4, 5], [4, 6, 7, 5]], 'farola nueva', { y: 74 });
  en(292, 80, () => { letra('arriba', 0, 0, 30); lapiz([[-34, 18], [0, 22], [36, 17]], 1.8, 0.5); });
  en(250, 33, () => letra('aquí hay una. creo', 0, 0, 27, 0.8, -4)); en(150, 63, () => letra('esta no la he visto, la he oído', 0, 0, 27, 0.8, 3)); en(20, 66, () => letra('contar otra vez', 0, 0, 27, 0.8, -6)); en(100, 24, () => letra('¿por qué hay un vaso?', 0, 0, 27, 0.75)); en(214, 22, () => letra('no despertar', 0, 0, 30, 0.85, -3)); en(338, 26, () => letra('no es una estrella, es un punto', 0, 0, 25, 0.8, 2));
  // aquí se quedó dormida: la raya se va sola hasta el horizonte
  en(302, 44, () => { estrella(0, 0, 9); letra('y de esta a esta', -96, -22, 27, 0.85, -5); lapiz([[0, 0], [24, 10], [40, 6], [58, 22], [66, 44], [70, 84], [86, 128], [82, 180], [104, 236], [100, 296], [124, 350], [121, 420]], 2.6, 0.8); });
  // los dos mundos que nadie ha vuelto a encontrar
  en(262, 19, () => { const R = 46; redondel(0, 0, R, 2.6, 0.75); redondel(1, 1, R, 2, 0.5); raya(14, 6, 46, 52, 11, 0.42, 0.42); for (const [x, y] of [[-16, -14], [-24, 8], [-4, 16]]) redondel(x, y, 6 + 4 * r(), 1.7, 0.6); lapiz([[-86, -46], [-50, -62], [0, -68], [50, -62], [86, -46]], 2.6, 0.8); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = s * (86 - i * 9); lapiz([[x, -46 - i * 4], [x + s * 5, -12], [x - s * 3, 24], [x + s * 4, 56 - i * 5]], 2, 0.6); } letra('Dosel', 0, 84, 34, 0.95); });
  en(240, 15, () => { const R = 31; redondel(0, 0, R, 2.6, 0.75); redondel(0, 0.6, R, 1.8, 0.5); lapiz([[-30, -6], [-10, 0], [12, -4], [30, 4]], 2, 0.6); lapiz([[-28, 8], [-6, 13], [14, 9], [27, 14]], 2, 0.6); raya(9, 6, 30, 30, 7, 0.36, 0.42); letra('Mendoria', 0, 52, 30, 0.95); letra('¿o era Mendoria?', 6, 82, 22, 0.7, -2); });
  // el sol, como lo dibuja todo el mundo
  { const a = Math.atan2(SOL[2], SOL[0]) / G, h = Math.asin(SOL[1]) / G; en(a, h + 2, () => { redondel(0, 0, 24, 2.8, 0.85); for (let i = 0; i < 11; i++) { const t = i / 11 * 6.2832 + 0.1, q = 34 + 3 * r(), w = 50 + 9 * r(); lapiz([[Math.cos(t) * q, Math.sin(t) * q], [Math.cos(t) * w, Math.sin(t) * w]], 2.4, 0.8); } letra('sol (no toca hoy)', 0, 84, 25, 0.8); }); }
  const d = g.getImageData(0, 0, L, L).data, U = new Uint8Array(L * L * 2); for (let i = 0; i < L * L; i++) { U[i * 2] = d[i * 4]; U[i * 2 + 1] = d[i * 4 + 1]; } c.width = c.height = 1;
  const t = new THREE.DataTexture(U, L, L, THREE.RGFormat, THREE.UnsignedByteType); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** El cielo de papel. Tapa al de verdad donde se sueña, y también a través de la puerta. */
export function crearCieloSueno(S, suelo, atlas, ventana) {
  const v = new THREE.Vector3(...ventana).normalize(), m = suelo.mat('varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position, 1.); gl_Position = p.xyww; }', `varying vec3 vD; uniform sampler2D tAtlas;
//COMUN
void main(){
  vec3 d = normalize(vD); float n = texture2D(tGrano, d.xz*1.7 + d.y).w*.6 + texture2D(tGrano, d.zx*.37 + .3).w*.4, s = mundo(uCam + d*2000.); if (uTecho > -5.) s *= smoothstep(-.03, .05, d.y + (n - .45)*.55 - uTecho); if (s < .003) discard;
  float h = asin(clamp(d.y, -1., 1.)), r = (1.5708 - h)/1.5708*${(R0 / 2048).toFixed(6)}; vec2 t = texture2D(tAtlas, .5 + d.xz/max(length(d.xz), 1e-4)*min(r, .4999)).rg; float g = clamp(.55 + (n - .45)*2.2, 0., 1.);
  vec3 c = mix(vec3(.93, .905, .93), vec3(.80, .80, .90), smoothstep(-.02, .75, d.y)) + vec3(.12, .06, -.04)*exp(-max(d.y, 0.)*5.)*(.5 + .5*dot(normalize(d.xz + 1e-4), normalize(vec2(-.6, .5)))); c *= .985 + g*.03;
  c = mix(c, vec3(.27, .25, .35), min(t.r*1.25, 1.)*mix(.62, 1., g)); c = mix(c, vec3(.07, .05, .12), smoothstep(.25, .75, t.g)); vec3 q = d - vec3(${v.toArray().map(x => x.toFixed(6)).join(', ')}); float w = dot(q, q); c = mix(c, vec3(1.5, .82, .22), exp(-w*5e4)); c = mix(c, vec3(1., .80, .45), .35*exp(-w*5e3));
  gl_FragColor = vec4(c, s);
}`, { tAtlas: { value: atlas } }, { ...VELADA, side: THREE.BackSide });
  const o = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), m); o.frustumCulled = false; o.renderOrder = -30; S.propio(o); return o;
}
