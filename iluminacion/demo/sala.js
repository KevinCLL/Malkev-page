// sala.js · el laboratorio: una sala con ventanal y un trozo de pasillo, hechos como los de la nave.
// Se construye dos veces: una se queda como estaba la nave (texturas pintadas, brillos planos, luces sin sombra) y
// la otra la viste el módulo de iluminación. Los muebles, las luces y sus intensidades son los mismos en las dos.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const S = 1.5, H = 3, ALTO_PUERTA = 2.3, COLS = 13, ROWS = 9;
const MURO = 1, SUELO = 2, VENTANA = 3, PUERTA = 4;
export const SALAS = {
  pasillo: { id: 'pasillo', x0: 1 * S, x1: 3 * S, z0: 1 * S, z1: 8 * S },
  laboratorio: { id: 'laboratorio', x0: 4 * S, x1: 12 * S, z0: 1 * S, z1: 8 * S },
};
export const rejilla = Array.from({ length: ROWS }, (_, z) => Array.from({ length: COLS }, (_, x) => {
  if (z === 0 || z === ROWS - 1 || x === 0) return MURO;
  if (x === 3) return z === 3 || z === 4 ? PUERTA : MURO;
  if (x === COLS - 1) return z >= 2 && z <= 6 ? VENTANA : MURO;
  return SUELO;
}));

/* ---------- texturas y materiales tal como los tiene la nave ---------- */
function tex(w, h, dibuja, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; dibuja(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 4; return t;
}
function materialesNave() {
  const pared = tex(256, 512, (g, w, h) => {
    g.fillStyle = '#2a2244'; g.fillRect(0, 0, w, h);
    const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, 'rgba(255,255,255,.05)'); d.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = d; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#151027'; g.lineWidth = 4; [[6, 6, w - 12, 150], [6, 166, w - 12, 210], [6, 386, w - 12, 120]].forEach(r => g.strokeRect(...r));
    g.fillStyle = '#3a3060'; g.fillRect(16, 180, w - 32, 6); g.fillStyle = '#1b1530'; g.fillRect(0, 380, w, 4);
    g.fillStyle = '#4a3f78'; for (const [x, y] of [[16, 16], [w - 16, 16], [16, 140], [w - 16, 140]]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  });
  const brillo = tex(256, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#6b4fd8'; g.fillRect(0, 376, w, 3); g.fillStyle = '#8a74ff'; g.fillRect(28, 60, 6, 40); g.fillRect(40, 60, 6, 40); });
  const suelo = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#1b1630'; g.fillRect(0, 0, w, h); g.strokeStyle = '#0d0a18'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); g.strokeRect(w / 2, 2, 0.1, h);
    g.strokeStyle = '#2b2448'; g.lineWidth = 1; for (let i = 12; i < w; i += 12) { g.beginPath(); g.moveTo(i, 10); g.lineTo(i - 6, 22); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.03)'; g.fillRect(0, 128, w, 128);
  }, [COLS / 2, ROWS / 2]);
  const techo = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#1d1736'; g.fillRect(0, 0, w, h); g.strokeStyle = '#0c0a18'; g.lineWidth = 6; g.strokeRect(0, 0, w, h);
    g.strokeStyle = '#2e2654'; g.lineWidth = 2; g.strokeRect(24, 24, w - 48, h - 48); g.fillStyle = '#120e24'; for (let i = 0; i < 6; i++) g.fillRect(52 + i * 26, 122, 14, 5);
  }, [COLS / 2, ROWS / 2]);
  const m = o => new THREE.MeshStandardMaterial(o);
  return {
    wall: m({ map: pared, emissiveMap: brillo, emissive: 0xffffff, emissiveIntensity: .7, roughness: .75, metalness: .35 }),
    floor: m({ map: suelo, roughness: .55, metalness: .5 }),
    ceil: m({ map: techo, roughness: .9, metalness: .2, emissive: 0x1a1433, emissiveIntensity: 1 }),
    metal: m({ color: 0x3b3260, roughness: .45, metalness: .7 }), dark: m({ color: 0x18122b, roughness: .6, metalness: .5 }),
    fabric: m({ color: 0x4b2d7a, roughness: .95 }), wood: m({ color: 0x3a2a4f, roughness: .8, metalness: .1 }), kallax: m({ color: 0xa9a2bc, roughness: .8 }),
    glass: new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: .04, depthWrite: false, side: THREE.DoubleSide }),
  };
}
const brilla = (c, i = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), toneMapped: false });

/* ---------- el espacio al otro lado del cristal ---------- */
const RUIDO = `
float hh( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float rr( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( mix( hh( i ), hh( i + vec3( 1, 0, 0 ) ), f.x ), mix( hh( i + vec3( 0, 1, 0 ) ), hh( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( hh( i + vec3( 0, 0, 1 ) ), hh( i + vec3( 1, 0, 1 ) ), f.x ), mix( hh( i + vec3( 0, 1, 1 ) ), hh( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
float fb( vec3 p ) { float a = 0.5, s = 0.0; for ( int i = 0; i < 5; i ++ ) { s += a * rr( p ); p = p * 2.03 + 11.7; a *= 0.5; } return s; }`;
function espacio(escena, sol) {
  const g = new THREE.Group(); escena.add(g);
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec3 vD; ${RUIDO}
void main() {
	vec3 d = normalize( vD ); float a = fb( d * 2.6 + 3.0 ), b = fb( d * 5.2 + a * 2.0 + 9.0 ), c = fb( d * 11.0 + b );
	float nube = smoothstep( 0.42, 0.86, a * 0.7 + b * 0.45 );
	vec3 col = mix( vec3( 0.010, 0.006, 0.026 ), vec3( 0.16, 0.055, 0.30 ), nube ) + vec3( 0.02, 0.10, 0.16 ) * smoothstep( 0.5, 0.9, b ) * nube + vec3( 0.22, 0.05, 0.12 ) * pow( nube * c, 3.0 ) * 2.0;
	gl_FragColor = vec4( pow( col * ( 0.55 + 0.7 * c ), vec3( 2.2 ) ) * 2.4, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}` }));
  cielo.renderOrder = -10; g.add(cielo);
  const n = 2600, p = new Float32Array(n * 3), c = new Float32Array(n * 3); let k = 0;
  const az = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
  while (k < n) { const u = az() * 2 - 1, f = az() * 6.2832, r = Math.sqrt(1 - u * u); p.set([r * Math.cos(f) * 800, u * 800, r * Math.sin(f) * 800], k * 3); const b = .35 + 2.2 * Math.pow(az(), 9), t = az(); c.set([b * (.85 + .3 * t), b * .9, b * (1.15 - .25 * t)], k * 3); k++; }
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(p, 3)); eg.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.add(new THREE.Points(eg, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  const u = { uT: { value: 0 }, uL: { value: new THREE.Vector3(-.15, .42, .9).normalize() } };
  const planeta = new THREE.Group(); planeta.position.set(420, 4, -140); planeta.rotation.set(.30, 0, -.36); g.add(planeta);
  planeta.add(new THREE.Mesh(new THREE.SphereGeometry(46, 72, 48), new THREE.ShaderMaterial({
    uniforms: u, vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec3 vV; void main() { vN = normalize( mat3( modelMatrix ) * normal ); vP = position / 46.0; vec4 w = modelMatrix * vec4( position, 1.0 ); vV = normalize( cameraPosition - w.xyz ); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uT; uniform vec3 uL; varying vec3 vN; varying vec3 vP; varying vec3 vV; ${RUIDO}
void main() {
	vec3 q = vP; float w = fb( q * 3.0 + vec3( uT * 0.004, 0.0, 0.0 ) ), y = q.y * 7.0 + ( w - 0.5 ) * 1.5;
	float b1 = 0.5 + 0.5 * sin( y * 2.1 ), b2 = 0.5 + 0.5 * sin( y * 5.3 + 1.0 ), det = fb( vec3( q.x * 6.0, y * 3.0, q.z * 6.0 ) + w );
	vec3 col = mix( vec3( 0.30, 0.17, 0.52 ), vec3( 0.86, 0.66, 0.98 ), b1 * 0.7 + det * 0.3 ); col = mix( col, vec3( 0.98, 0.62, 0.62 ), b2 * b2 * 0.35 ); col = mix( col, vec3( 0.16, 0.12, 0.40 ), smoothstep( 0.55, 0.85, det ) * 0.5 );
	float l = dot( normalize( vN ), uL ), luz = smoothstep( -0.12, 0.75, l ), f = 1.0 - max( dot( normalize( vN ), vV ), 0.0 );
	col *= luz * 1.15; col += vec3( 0.52, 0.42, 1.0 ) * pow( f, 3.2 ) * ( 0.10 + 1.2 * luz );
	gl_FragColor = vec4( pow( col, vec3( 2.2 ) ) * 0.95, 1.0 );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}` })));
  const anillo = new THREE.Mesh(new THREE.RingGeometry(60, 104, 160, 1), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec3 vP; float h( float x ) { return fract( sin( x * 91.7 ) * 4375.5 ); } float n( float x ) { float i = floor( x ), f = fract( x ); return mix( h( i ), h( i + 1.0 ), f * f * ( 3.0 - 2.0 * f ) ); }
void main() { float r = length( vP.xy ), a = 0.35 * n( r * 0.9 ) + 0.4 * n( r * 2.7 ) + 0.25 * n( r * 9.0 ); a *= smoothstep( 60.0, 64.0, r ) * ( 1.0 - smoothstep( 98.0, 104.0, r ) ) * ( 1.0 - 0.9 * smoothstep( 0.8, 0.0, abs( r - 86.0 ) - 0.8 ) ); gl_FragColor = vec4( mix( vec3( 0.55, 0.42, 0.80 ), vec3( 0.95, 0.82, 0.90 ), n( r * 0.5 ) ) * 0.8, a * 0.85 ); gl_FragColor.rgb = pow( gl_FragColor.rgb, vec3( 2.2 ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}` }));
  anillo.rotation.x = Math.PI / 2; planeta.add(anillo);
  // el sol, justo de donde viene su luz
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(256, 256, (q, w) => { const c2 = w / 2, r = q.createRadialGradient(c2, c2, 0, c2, c2, c2); r.addColorStop(0, 'rgba(255,250,240,1)'); r.addColorStop(.07, 'rgba(255,240,215,1)'); r.addColorStop(.14, 'rgba(255,205,150,.35)'); r.addColorStop(.45, 'rgba(220,130,150,.07)'); r.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = r; q.fillRect(0, 0, w, w); }), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.position.copy(sol).multiplyScalar(700); s.scale.setScalar(260); g.add(s);
  return { grupo: g, update(t) { u.uT.value = t; planeta.children[0].rotation.y = t * .006; } };
}

/* ---------- la sala ---------- */
export const PIEZAS = ['Metal de casco', 'Pintura gastada', 'Metal cepillado', 'Terciopelo', 'Madera lacada', 'Laminado', 'Cristal macizo', 'Gema tallada', 'Holocristal', 'Visor'];
const LISOS = [
  { color: 0x8d88a6, roughness: .5, metalness: .7 }, { color: 0xb8543f, roughness: .6, metalness: .3 }, { color: 0xa9a2c6, roughness: .45, metalness: .7 }, { color: 0x7a2f9e, roughness: .95 }, { color: 0x6b3d68, roughness: .6 },
  { color: 0xcfcade, roughness: .8 }, { color: 0xbfd0ff, roughness: .2, transparent: true, opacity: .3 }, { color: 0xc48cff, roughness: .2, transparent: true, opacity: .45 }, { color: 0x8f7bff, roughness: .3, transparent: true, opacity: .3 }, null];

export function construirSala(sol) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05030c);
  const M = materialesNave(), luces = [], anim = [], reparto = {};
  const caja = (w, h, d, x, y, z, m, padre = scene) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y + h / 2, z); padre.add(o); return o; };
  const W = COLS * S, D = ROWS * S;
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(W, D), M.floor); suelo.rotation.x = -Math.PI / 2; suelo.position.set(W / 2, 0, D / 2); scene.add(suelo);
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(W, D), M.ceil); techo.rotation.x = Math.PI / 2; techo.position.set(W / 2, H, D / 2); scene.add(techo);
  const u = new THREE.BoxGeometry(1, 1, 1); u.translate(0, .5, 0); const pz = [], q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const hoja = new THREE.PlaneGeometry(S, 1.85), montante = new THREE.BoxGeometry(.08, 1.85, .08);
  for (let z = 0; z < ROWS; z++) for (let x = 0; x < COLS; x++) {
    const t = rejilla[z][x], cx = (x + .5) * S, cz = (z + .5) * S;
    if (t === MURO) pz.push([cx, 0, cz, S, H, S]);
    else if (t === VENTANA) {
      pz.push([cx, 0, cz, S, .8, S], [cx, 2.65, cz, S, H - 2.65, S]);
      const v = new THREE.Mesh(hoja, M.glass); v.position.set(cx, 1.725, cz); v.rotation.y = Math.PI / 2; scene.add(v);
      const p = new THREE.Mesh(montante, M.metal); p.position.set(cx, 1.725, cz - S / 2); scene.add(p);
    } else if (t === PUERTA) pz.push([cx, ALTO_PUERTA, cz, S, H - ALTO_PUERTA, S]);
  }
  const muros = new THREE.InstancedMesh(u, M.wall, pz.length); pz.forEach((p, i) => muros.setMatrixAt(i, m4.compose(new THREE.Vector3(p[0], p[1], p[2]), q, new THREE.Vector3(p[3], p[4], p[5])))); scene.add(muros);

  // puerta corredera al pasillo
  const px = 3.5 * S, pzc = 4 * S, ambar = 0xffa64d, hojas = [];
  const hm = new THREE.MeshStandardMaterial({ color: 0x4a3f78, roughness: .4, metalness: .7, emissive: ambar, emissiveIntensity: .1 });
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.1, ALTO_PUERTA, S), hm); o.position.set(px, ALTO_PUERTA / 2, pzc + s * S / 2); o.userData.s = s; scene.add(o); hojas.push(o); const r = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.6, .06), brilla(ambar, 1.2)); r.position.set(0, 0, -s * S / 2 + s * .08); o.add(r); }
  const mm = brilla(ambar, .9); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(S + .02, ALTO_PUERTA, .06), mm); o.position.set(px, ALTO_PUERTA / 2, pzc + s * (S - .03)); scene.add(o); }
  { const o = new THREE.Mesh(new THREE.BoxGeometry(S + .02, .06, 2 * S), mm); o.position.set(px, ALTO_PUERTA + .03, pzc); scene.add(o); }
  let abre = 0, meta = 0;
  const moverPuerta = dt => { abre += (meta - abre) * (1 - Math.exp(-dt * 3.2)); for (const o of hojas) o.position.z = pzc + o.userData.s * (S / 2 + abre * S * .92); };

  // luces: las mismas que pondría la nave (una por sala, sin sombra) y una lámpara de pie
  scene.add(new THREE.HemisphereLight(0x9d8cff, 0x120c22, .55), new THREE.AmbientLight(0x6050a0, .35));
  const lampara = (sala, x, z, i, color) => {
    const c = new THREE.Color(color), l = new THREE.PointLight(c, i, 0, 1.6); l.position.set(x, H - .35, z); scene.add(l);
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, .04, 1.2), brilla(c, .36)); p.position.set(x, H - .02, z); scene.add(p); luces.push({ luz: l, sala, tipo: 'techo', panel: p }); return { l, p, i };
  };
  const focos = [lampara('laboratorio', 9.6, 5.4, 15, 0xffead9), lampara('laboratorio', 14.2, 8.4, 13, 0xffead9)];
  lampara('pasillo', 3, 6, 26, 0xff9a3c);
  const pie = new THREE.Group(); pie.position.set(16.9, 0, 11.1); scene.add(pie);
  { const v = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.5, 10), M.metal); v.position.y = .75; const b = new THREE.Mesh(new THREE.CylinderGeometry(.17, .2, .04, 24), M.metal); b.position.y = .02; const f = new THREE.Mesh(new THREE.SphereGeometry(.12, 24, 16), brilla(0xffc896, 1.6)); f.position.y = 1.58; const l = new THREE.PointLight(0xffb878, 3.2, 0, 1.6); l.position.y = 1.58; pie.add(v, b, f, l); luces.push({ luz: l, sala: 'laboratorio', tipo: 'punto', panel: null }); }

  // mesa holográfica
  const hx = 11.2, hz = 7;
  { const b = new THREE.Mesh(new THREE.CylinderGeometry(.95, 1.1, .9, 48), M.metal); b.position.set(hx, .45, hz); scene.add(b); }
  const carta = tex(512, 512, (g, w, h) => {
    const c = w / 2; g.fillStyle = '#060a1c'; g.fillRect(0, 0, w, h); const r = g.createRadialGradient(c, c, 0, c, c, c); r.addColorStop(0, 'rgba(90,140,255,.35)'); r.addColorStop(1, 'rgba(20,30,80,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(127,214,255,.55)'; g.lineWidth = 2; for (let i = 60; i < c; i += 55) { g.beginPath(); g.arc(c, c, i, 0, 6.3); g.stroke(); }
    g.strokeStyle = 'rgba(127,214,255,.25)'; for (let a = 0; a < 12; a++) { g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a * Math.PI / 6) * c, c + Math.sin(a * Math.PI / 6) * c); g.stroke(); }
    g.strokeStyle = '#7fd6ff'; g.lineWidth = 6; g.beginPath(); g.arc(c, c, c - 4, 0, 6.3); g.stroke();
  });
  const tapa = new THREE.Mesh(new THREE.CircleGeometry(.9, 48), new THREE.MeshBasicMaterial({ map: carta, toneMapped: false, color: 0xbfd8ff })); tapa.rotation.x = -Math.PI / 2; tapa.position.set(hx, .905, hz); scene.add(tapa); anim.push(t => { tapa.rotation.z = t * .05; });
  const holo = new THREE.Group(); holo.position.set(hx, 1.52, hz); scene.add(holo);
  { const a = new THREE.MeshBasicMaterial({ color: 0x9fe0ff, wireframe: true, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); const e = new THREE.Mesh(new THREE.IcosahedronGeometry(.32, 2), a), r = new THREE.Mesh(new THREE.TorusGeometry(.6, .006, 6, 80), a); r.rotation.x = Math.PI / 2.3; holo.add(e, r); reparto.alambre = [e, r]; anim.push(t => { e.rotation.y = t * .3; r.rotation.z = t * .2; }); }
  reparto.holo = holo;

  // consolas frente al ventanal
  [0x7fd6ff, 0xb59bff, 0x6affc8].forEach((c, i) => { const z = 4.7 + i * 2.15; caja(.9, .85, 1.95, 16.9, 0, z, M.dark); const s = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .45), brilla(c, .7)); s.position.set(16.72, 1.02, z); s.rotation.set(-.6, -Math.PI / 2, 0, 'YXZ'); scene.add(s); });

  // rincón de estar: sofá, sillón y mesa
  const sofa = new THREE.Group(); sofa.position.set(13.6, 0, 11.2); scene.add(sofa);
  const blando = (w, h, d, x, y, z, m, g) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(w, h, d) * .24), m); o.position.set(x, y + h / 2, z); g.add(o); };
  blando(2.5, .3, .85, 0, .14, 0, M.fabric, sofa); for (const x of [-.6, .6]) blando(1.16, .18, .74, x, .4, -.04, M.fabric, sofa); blando(2.5, .62, .24, 0, .3, .36, M.fabric, sofa); for (const x of [-1.34, 1.34]) blando(.22, .5, .85, x, .14, 0, M.fabric, sofa);
  caja(1.1, .05, .55, 13.5, .38, 9.9, M.wood); for (const [x, z] of [[-.48, -.2], [.48, -.2], [-.48, .2], [.48, .2]]) caja(.05, .38, .05, 13.5 + x, 0, 9.9 + z, M.metal);

  // Kallax con cajas de colores: los rojos y verdes son los que mejor enseñan el rebote
  const kx = 8.1, kz = 11.72;
  for (let i = 0; i <= 4; i++) caja(.04, 1.52, .39, kx - .76 + i * .38, 0, kz, M.kallax); for (let j = 0; j <= 4; j++) caja(1.56, .04, .39, kx, j * .37, kz, M.kallax);
  { let s = 11; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; const cs = [0xd8443c, 0x2fae7a, 0x3a78d8, 0xe0a030, 0x9a4fd0, 0xe8e2f4]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { if (r() < .18) continue; let y = j * .37 + .04; const n = 2 + (r() * 3 | 0); for (let k = 0; k < n; k++) { const h = .05 + r() * .035; caja(.29 + r() * .03, h, .29, kx - .57 + i * .38, y, kz - .01, new THREE.MeshStandardMaterial({ color: cs[r() * cs.length | 0], roughness: .6 })); y += h; } } }

  // muestrario de materiales
  const galeria = new THREE.Group(); galeria.position.set(0, 0, 1.92); scene.add(galeria);
  caja(10.7, .62, .56, 11.9, 0, 0, M.dark, galeria); { const o = new THREE.Mesh(new THREE.BoxGeometry(10.7, .02, .02), brilla(0x8f74ff, 1.3)); o.position.set(11.9, .60, .285); galeria.add(o); }
  const geo = [new RoundedBoxGeometry(.46, .46, .46, 6, .06), new RoundedBoxGeometry(.46, .46, .46, 6, .06), new THREE.SphereGeometry(.26, 64, 40), new THREE.SphereGeometry(.26, 64, 40), new THREE.SphereGeometry(.26, 64, 40), new RoundedBoxGeometry(.46, .46, .46, 6, .03), new THREE.SphereGeometry(.26, 64, 40), new THREE.IcosahedronGeometry(.29, 0), new THREE.TorusKnotGeometry(.17, .06, 160, 24), null];
  reparto.piezas = geo.map((g, i) => {
    const x = 7.2 + i * 1.045, y = .62; let o;
    if (g) { o = new THREE.Mesh(g, new THREE.MeshStandardMaterial(LISOS[i])); o.position.set(x, y + (i < 2 || i === 5 ? .235 : i === 8 ? .3 : .27), 0); if (i < 2 || i === 5) o.rotation.y = .5; galeria.add(o); if (i > 6) anim.push(t => { o.rotation.y = t * .35; }); } else {
      o = new THREE.Group(); o.position.set(x, y, 0); o.rotation.y = -.35; galeria.add(o); const bl = new THREE.MeshStandardMaterial({ color: 0xe9e6f2, roughness: .7 });
      const c = new THREE.Mesh(new THREE.SphereGeometry(.24, 40, 28), bl), a = new THREE.Mesh(new THREE.CylinderGeometry(.2, .23, .07, 40), bl), v = new THREE.Mesh(new THREE.SphereGeometry(.14, 40, 24), brilla(0x7fd6ff, .7)); c.position.y = .3; a.position.y = .035; v.scale.set(1.35, .72, .9); v.scale.y = .72; v.position.set(0, .31, .13); o.add(c, a, v);
    }
    return o;
  });

  const fuera = espacio(scene, sol);
  scene.updateMatrixWorld();
  return {
    scene, grid: rejilla, tile: S, rooms: SALAS, materiales: M, luces, focos, reparto, piezas: PIEZAS,
    abrir(si) { meta = si ? 1 : 0; }, get abierta() { return meta > .5; },
    update(t, dt) { moverPuerta(dt); fuera.update(t); for (const f of anim) f(t); },
  };
}
