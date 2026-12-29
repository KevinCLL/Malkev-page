// atrezo.js · Lo que un capítulo saca en la Corona y no está en el sitio: lo que había debajo de las hojas, tres hojas en uso, un taburete y lo que estaba escrito a lápiz.
// Son listas de partes para `S.movil`, menos el lápiz, que es un dibujo propio. Nada de esto entra en la luz horneada.
import * as THREE from 'three';
import { V, TAU, bola, tubo, aro, mover, unir, torno, rejilla, curva } from '../comun/formas.js';
import { ruidoComun, alSalir } from '../comun/texturas.js';
import { M } from './materiales.js';

const lana = (c) => ({ tipo: 'tela', color: c, rugosidad: 0.98 });
/** Una hoja grande: `f(u, v)` la dobla. Mide `l` de largo, a lo largo de z, con el rabito en −z. */
const hojaza = (l, w, f, nu = 10, nv = 12) => rejilla(nu, nv, (u, v) => { const x = u * 2 - 1, a = w * Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.95 + 0.02)), 0.75) * (1.05 - 0.35 * v); return f(x * a, v, x, a); }, { alReves: true });
const planta = (c) => ({ tipo: 'planta', color: c, rugosidad: 0.7, dosCaras: true, translucido: 0.45 });

/** Un guante izquierdo de lana, boca abajo y con los dedos hacia −z. */
export function guante() {
  const D = [[-0.036, 0.072, 0.0098, -0.16], [-0.012, 0.088, 0.0104, -0.05], [0.012, 0.083, 0.0104, 0.06], [0.035, 0.064, 0.0092, 0.20]], dedos = D.map(([x, l, r, a], i) => tubo(curva([V(x, 0.017, -0.035), V(x + Math.sin(a) * l * 0.5, 0.021 + 0.004 * i, -0.035 - l * 0.55), V(x + Math.sin(a) * l, 0.012, -0.035 - l)], 7), (t) => r * (t > 0.86 ? Math.sqrt(Math.max(0.04, 1 - ((t - 0.86) / 0.15) ** 2)) : 1.12 - 0.12 * t), 8));
  const pulgar = tubo(curva([V(0.036, 0.016, 0.026), V(0.066, 0.020, 0.004), V(0.078, 0.012, -0.030)], 7), (t) => 0.0125 * (t > 0.84 ? Math.sqrt(Math.max(0.04, 1 - ((t - 0.84) / 0.17) ** 2)) : 1), 8), puno = (z0, z1, r) => mover(torno([[r * 0.96, z0], [r * 1.03, z0 + 0.004], [r * 1.03, z1 - 0.004], [r * 0.96, z1]], 18, { pliegue: 1.2 }), { rx: Math.PI / 2, ey: 1, ez: 0.52, y: 0.019 });
  return [[unir(mover(bola(0.053, 0.019, 0.055, 16, 9), { y: 0.0185, z: 0.004 }), ...dedos, pulgar), lana('#d98a3a')], [puno(0.046, 0.062, 0.040), lana('#7a3f8f')], [puno(0.062, 0.078, 0.041), lana('#e8d9bb')], [puno(0.078, 0.096, 0.042), lana('#7a3f8f')], [mover(torno([[0, 0], [0.008, 0], [0.008, 0.003], [0, 0.004]], 10), { x: 0.0, y: 0.043, z: 0.070 }), M.laton]];
}

/** La pieza que faltaba en la partida: hermana de las de la mesa, tumbada de lado. */
export const pieza = () => [[mover(torno([[0, 0], [0.085, 0], [0.09, 0.02], [0.04, 0.07], [0.035, 0.17], [0, 0.17]], 16, { pliegue: 0.9 }), { rz: 1.92, x: 0.02, y: 0.088 }), M.maderaVioleta], [mover(bola(0.062, 0.062, 0.062, 14, 9), { x: -0.182, y: 0.062 }), { tipo: 'liso', color: '#9ae0b0', rugosidad: 0.25, brillo: 0.35 }]];

/** El sombrero de Avellano: una hoja de otro, vuelta del revés, con el rabito de pluma. */
export const sombrero = () => [[hojaza(0.52, 0.24, (x, v, u) => V(x * 0.92, 0.115 - 0.30 * x * x / 0.09 * 0.09 - 0.42 * (v - 0.46) ** 2 + 0.05 * Math.max(0, v - 0.8), (v - 0.5) * 0.52)), planta('#d8a038')], [tubo(curva([V(0, 0.03, -0.25), V(0.01, 0.07, -0.33), V(0.05, 0.13, -0.37)], 6), 0.007, 5), M.maderaOscura]];

/** Una hoja que hace de barco, con su mástil, su vela y un pasajero con la casa puesta. */
export function barquito() {
  const casco = hojaza(0.46, 0.15, (x, v, u, a) => V(x * 0.86, 0.02 + 0.095 * Math.abs(u) ** 1.7 * (a / 0.15) + 0.16 * Math.abs(v - 0.48) ** 2.4, (v - 0.5) * 0.46)), vela = rejilla(6, 8, (u, v) => { const w = 0.085 * Math.sin(Math.PI * Math.min(1, v * 0.94 + 0.05)) * (1.1 - 0.5 * v), x = (u * 2 - 1) * w; return V(x, 0.075 + v * 0.23, 0.045 + 0.035 * Math.sin(v * Math.PI) - x * x * 3); });
  const E = [], n = 34; for (let i = 0; i <= n; i++) { const t = i / n, a = -t * TAU * 2.1, r = 0.0355 * Math.exp(-t * 2.2); E.push(V(0.008 * Math.sin(t * 5) * (1 - t), 0.052 + Math.sin(a) * r, -0.085 + Math.cos(a) * r)); }
  return [[casco, planta('#5f9f4e')], [vela, planta('#e8a0c0')], [tubo([V(0, 0.024, 0.05), V(0, 0.33, 0.045)], 0.0042, 5), M.maderaOscura], [tubo(E, (t) => 0.021 * Math.exp(-t * 1.9), 8), { tipo: 'liso', color: '#c98a4a', rugosidad: 0.3 }], [tubo(curva([V(0, 0.030, -0.045), V(0, 0.027, -0.095), V(0, 0.032, -0.135), V(0, 0.052, -0.152)], 9), (t) => 0.0125 * (0.45 + 0.9 * Math.sin(Math.min(1, t * 1.1 + 0.12) * Math.PI * 0.72)), 8), { tipo: 'liso', color: '#d9c0a0', rugosidad: 0.4 }], [unir(...[-1, 1].flatMap((s) => [tubo([V(s * 0.004, 0.056, -0.152), V(s * 0.013, 0.084, -0.164)], 0.0018, 4), mover(bola(0.0042, 0.0042, 0.0042, 7, 5), { x: s * 0.013, y: 0.086, z: -0.165 })])), { tipo: 'liso', color: '#3a2a38', rugosidad: 0.35 }]];
}

/** Alto del asiento del taburete. */
export const ASIENTO = 0.44;
/** Tres patas, un aro para los pies y un cojín con botón. Cabe justo entre las patas de una sonda. */
export function taburete() {
  const P = [0, 1, 2].map((i) => { const a = i / 3 * TAU + TAU / 6, s = Math.sin(a), c = Math.cos(a); return tubo([V(s * 0.082, ASIENTO - 0.055, c * 0.082), V(s * 0.112, 0.22, c * 0.112), V(s * 0.150, 0.0, c * 0.150)], (t) => 0.0145 + 0.004 * Math.sin(t * Math.PI), 8); });
  return [[unir(...P), M.maderaClara], [torno([[0, ASIENTO - 0.072], [0.122, ASIENTO - 0.070], [0.146, ASIENTO - 0.056], [0.148, ASIENTO - 0.038], [0.140, ASIENTO - 0.030], [0, ASIENTO - 0.030]], 30, { pliegue: 0.8 }), M.maderaClara], [torno([[0.138, ASIENTO - 0.031], [0.146, ASIENTO - 0.020], [0.138, ASIENTO - 0.006], [0.096, ASIENTO + 0.002], [0.030, ASIENTO - 0.002], [0.012, ASIENTO - 0.007], [0, ASIENTO - 0.008]], 30, { pliegue: 2 }), { tipo: 'tela', color: '#8a4fa6', rugosidad: 0.9 }], [mover(bola(0.012, 0.005, 0.012, 10, 6), { y: ASIENTO - 0.005 }), M.laton], [aro(0.124, 0.007, 26, 6).translate(0, 0.165, 0), M.laton], [unir(...Array.from({ length: 12 }, (_, i) => mover(bola(0.0045, 0.0045, 0.0045, 6, 4), { x: Math.sin(i / 12 * TAU) * 0.1475, y: ASIENTO - 0.040, z: Math.cos(i / 12 * TAU) * 0.1475 }))), M.latonViejo]];
}

/**
 * Lo escrito a lápiz en el esmalte del mirador. `en` = { x, z, ry }: se lee mirando hacia donde apunta su −z.
 *   L.pon({ error: 0..1, mio: 0..1, equis: 0..2, borra: 0..1 })      `borra` se lleva la primera palabra; `equis` son dos trazos, uno detrás del otro
 */
export function crearLapiz(S, { en, zona = '', tam = 1.16 }) {
  const N = 512, lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = N; const g = lienzo.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.textBaseline = 'middle';
  // rojo: «Error»; verde: «mío.» y el año. Con letra de quien escribe siempre igual
  const pon = (t, x, y, px, c, giro = 0) => { g.save(); g.translate(x, y); g.rotate(giro); g.fillStyle = c; g.font = `italic 600 ${px}px "Exo 2", system-ui, sans-serif`; g.fillText(t, 0, 0); g.restore(); }; g.globalCompositeOperation = 'lighter'; g.textAlign = 'left'; g.font = 'italic 600 62px "Exo 2", system-ui, sans-serif'; const a = g.measureText('Error ').width, b = g.measureText('mío.').width, x0 = (N - a - b) / 2; pon('Error ', x0, 222, 62, '#f00', -0.012); pon('mío.', x0 + a, 221, 62, '#0f0', 0.008); g.textAlign = 'center'; pon('989', N / 2, 298, 52, '#0f0', 0.01);
  const tex = new THREE.CanvasTexture(lienzo); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4; alSalir(S, tex); const amb = Array.from({ length: 6 }, () => V()), u = { ...S.uniformes, uTex: { value: tex }, uRuido: { value: ruidoComun() }, uK: { value: new THREE.Vector4(0, 0, 0, 0) }, uL: { value: V(0.3, 0.3, 0.35) }, uX: { value: new THREE.Vector4(x0 / N, (x0 + a) / N, 1 - 260 / N, 1 - 180 / N) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(tam, tam).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: 'varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.0); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: /* glsl */`
varying vec2 vU; varying vec3 vP; uniform sampler2D uTex,uRuido; uniform vec4 uK,uX; uniform vec3 uL;
${S.glsl}
float trazo(vec2 p,vec2 a,vec2 b,float k,float w){ vec2 d=b-a; float l=length(d); d/=l; vec2 q=p-a; float t=dot(q,d),e=abs(dot(q,vec2(-d.y,d.x))+0.010*sin(t*9.0+a.x*7.0)); return smoothstep(w,w*0.45,e)*smoothstep(-0.004,0.004,t)*smoothstep(k*l+0.004,k*l-0.010,t)*step(0.001,k); }
void main(){ vec2 r=texture2D(uTex,vU).rg,q=vP.xz*9.0,p=vU-0.5; float gr=texture2D(uRuido,q).r*0.6+texture2D(uRuido,q*3.7+0.31).g*0.6;
  // la goma pasa de izquierda a derecha y deja su borrón
  float goma=uX.x-0.05+(uX.y-uX.x+0.10)*uK.w,er=r.r*uK.x*smoothstep(goma-0.03,goma+0.03,vU.x),caja=smoothstep(uX.x-0.03,uX.x+0.03,vU.x)*smoothstep(uX.y+0.02,uX.y-0.05,vU.x)*smoothstep(uX.z-0.03,uX.z+0.03,vU.y)*smoothstep(uX.w+0.03,uX.w-0.03,vU.y),man=min(uK.w*8.0,1.0)*caja*smoothstep(goma+0.02,goma-0.04,vU.x)*0.06;
  float eq=max(trazo(p,vec2(-0.37,-0.35),vec2(0.36,0.37),clamp(uK.z,0.0,1.0),0.017),trazo(p,vec2(-0.35,0.37),vec2(0.37,-0.36),clamp(uK.z-1.0,0.0,1.0),0.017)),k=max(max(er,r.g*uK.y),eq)*smoothstep(0.16,0.62,gr+0.10); if(k+man<0.004) discard;
  gl_FragColor=vec4(min(vec3(0.86,0.84,0.95)*uL*(k*0.92+man)*(1.0+0.4*luzViva(vP,vec3(0.0,1.0,0.0))),vec3(6.0)),1.0); }` }));
  m.position.set(en.x, en.y ?? 0.009, en.z); m.rotation.y = en.ry || 0; m.renderOrder = 5; m.name = 'lápiz'; m.visible = false; S.propio(m, { zona }); let t = 0; S.cada((dt) => { if (!m.visible || (t -= dt) > 0) return; t = 0.4; S.luzEn(V(en.x, 0.4, en.z), amb, new THREE.Vector4()); u.uL.value.copy(amb[2]).multiplyScalar(0.9).addScalar(0.04); });
  const e = { error: 0, mio: 0, equis: 0, borra: 0 }; return { malla: m, estado: e, pon(o) { Object.assign(e, o); u.uK.value.set(e.error, e.mio, e.equis, e.borra); m.visible = e.error + e.mio + e.equis > 0.001; } };
}
