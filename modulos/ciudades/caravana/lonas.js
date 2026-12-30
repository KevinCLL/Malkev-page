// Las lonas del campamento: paredes, techos, alfombras y cojines. Se hornean como cualquier pieza, pero las dibuja un programa propio que sabe de tela:
// dibujos tejidos, hilo que se ve de cerca, costuras, arrugas, aire, luz que pasa de un lado a otro y la sombra de quien se ponga entre la lona y la hoguera (o entre la lona y la lámpara de dentro).
//
//   const L = nuevasLonas(S);   L.pon(pano((u, v) => V(…), 20, 8), { dibujo: 'rombos', colores: ['#c98a3a', '#7a2f3f', '#f0e0bf'], grupo: 'yurta', zona: 'campo', viento: 0.02 })
//   L.junta({ cuerpos })        una vez; devuelve los uniformes. La luz le llega sola cuando está horneada.
import * as THREE from 'three';
import { V, TAU, mover } from '../comun/formas.js';
import { ruidoComun, azarDe, alSalir } from '../comun/texturas.js';
import { GLSL_CUERPOS } from './arena.js';
import { VIENTO } from './plano.js';

export const DIBUJOS = ['lisa', 'rayas', 'rombos', 'zigzag', 'retales', 'dunas', 'estrellas', 'caravana', 'lunas', 'triangulos', 'escamas', 'fila'];
export const CLASE = { nada: 0, cortina: 1, fuelle: 2, flor: 3, linterna: 4 };
const LD = 256;

/* ------------------------------------------------------------------ dibujos */
/** Un andarín de la Caravana, de perfil y hacia la derecha, en una caja de 1 × 1 con los pies en y = 0. */
export function andarin(g, x, y, h, paso = 0, luz = null) {
  g.save(); g.translate(x, y); g.scale(h, -h); const s = Math.sin(paso * TAU), l = g.lineWidth; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-0.02, 0.36); g.quadraticCurveTo(-0.30, 0.26, -0.44, 0.12 + 0.02 * s); g.quadraticCurveTo(-0.56, 0.03, -0.66, 0.07); g.quadraticCurveTo(-0.50, 0.00, -0.36, 0.06); g.quadraticCurveTo(-0.16, 0.14, 0.02, 0.24); g.fill();                    // cola
  g.beginPath(); g.ellipse(0.0, 0.46, 0.15, 0.25, -0.16, 0, TAU); g.fill();                                                                                    // cuerpo con manta
  g.beginPath(); g.ellipse(-0.17, 0.62, 0.13, 0.19, 0.30, 0, TAU); g.fill();                                                                                    // la casa, a la espalda
  g.lineWidth = 0.085; for (const k of [s, -s]) { g.beginPath(); g.moveTo(0.0, 0.30); g.lineTo(0.05 + 0.07 * k, 0.15); g.lineTo(0.02 + 0.13 * k, 0.03 + 0.03 * Math.max(0, k)); g.stroke(); g.beginPath(); g.moveTo(0.02 + 0.13 * k, 0.025); g.lineTo(0.12 + 0.13 * k, 0.02); g.stroke(); }
  g.lineWidth = 0.11; g.beginPath(); g.moveTo(0.06, 0.60); g.quadraticCurveTo(0.13, 0.74, 0.14, 0.84); g.stroke(); g.beginPath(); g.ellipse(0.21, 0.885, 0.125, 0.07, 0.10, 0, TAU); g.fill();             // cuello y cabeza
  g.lineWidth = 0.028; g.beginPath(); g.moveTo(0.02, 0.50); g.lineTo(0.24, 0.55); g.stroke(); g.beginPath(); g.moveTo(0.20, 0.34); g.quadraticCurveTo(0.30, 0.86, 0.36, 1.00); g.quadraticCurveTo(0.44, 1.06, 0.48, 0.96); g.stroke();   // brazo y vara
  if (luz) { g.fillStyle = luz; } g.beginPath(); g.ellipse(0.48, 0.86, 0.062, 0.078, 0, 0, TAU); g.fill(); g.restore(); g.lineWidth = l;
}
function tejerDibujos() {
  const D = new Uint8Array(LD * LD * 4 * DIBUJOS.length), c = document.createElement('canvas'); c.width = c.height = LD; const g = c.getContext('2d', { willReadFrequently: true }), B = '#f00', C = '#0f0', N = '#000', O = '#00f', az = azarDe('dibujos tejidos'), re = (q, x, y, w, h) => { g.fillStyle = q; g.fillRect(x, y, w, h); };
  /** Pinta algo repetido en los bordes, para que la tesela case. */
  const casa = (x, y, r, f) => { for (const i of [-LD, 0, LD]) for (const j of [-LD, 0, LD]) if (x + i > -r && x + i < LD + r && y + j > -r && y + j < LD + r) { g.save(); g.translate(x + i, y + j); f(); g.restore(); } };
  const pinta = {
    lisa() { for (let k = 0; k < 9; k++) re(`rgba(0,0,255,${0.10 + 0.16 * az()})`, 0, az() * LD, LD, 1 + az() * 3); },
    rayas() { re(B, 26, 0, 76, LD); re(C, 116, 0, 6, LD); re(C, 134, 0, 6, LD); re(O, 34, 0, 3, LD); re(O, 91, 0, 3, LD); re(B, 154, 0, 5, LD); re(C, 188, 0, 24, LD); re(N, 197, 0, 6, LD); re(B, 228, 0, 5, LD); },
    rombos() { const n = 32, e = LD / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = Math.abs(i % 16 - 7.5) + Math.abs(j % 16 - 7.5), b = Math.abs((i + 8) % 16 - 7.5) + Math.abs((j + 8) % 16 - 7.5), q = a < 2 ? C : a < 4 ? N : a < 6 ? B : a < 7 ? C : b < 2 ? B : b < 3.5 ? C : N; if (q !== N) re(q, i * e, j * e, e + 0.5, e + 0.5); } },
    zigzag() { const h = 64; for (let k = -1; k < 5; k++) for (const [q, a, w] of [[B, 0, 20], [C, 26, 5], [B, 37, 4], [C, 47, 10]]) { g.fillStyle = q; g.beginPath(); for (let x = 0; x <= LD; x += 32) g.lineTo(x, k * h + a + ((x / 32) % 2 ? 30 : 0)); for (let x = LD; x >= 0; x -= 32) g.lineTo(x, k * h + a + w + ((x / 32) % 2 ? 30 : 0)); g.fill(); } },
    retales() { const n = 4, e = LD / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = [N, B, C, N, B][Math.floor(az() * 5)]; re(q, i * e, j * e, e, e); const o = q === B ? C : q === C ? B : (az() > 0.5 ? B : C); g.save(); g.translate(i * e, j * e); g.beginPath(); g.rect(3, 3, e - 6, e - 6); g.clip(); const t = Math.floor(az() * 5); g.fillStyle = g.strokeStyle = o; if (t === 0) for (let k = 0; k < 6; k++) g.fillRect(k * 12 + 2, 0, 4, e); else if (t === 1) for (let k = 0; k < 16; k++) { g.beginPath(); g.arc(8 + (k % 4) * 16, 8 + Math.floor(k / 4) * 16, 3.4, 0, TAU); g.fill(); } else if (t === 2) { g.lineWidth = 5; for (let k = -4; k < 8; k++) { g.beginPath(); g.moveTo(k * 16, 0); g.lineTo(k * 16 + e, e); g.stroke(); } } else if (t === 3) { g.beginPath(); g.arc(e / 2, e / 2, 20, 0, TAU); g.fill(); g.fillStyle = q; g.beginPath(); g.arc(e / 2 + 8, e / 2 - 6, 17, 0, TAU); g.fill(); } g.restore(); } g.strokeStyle = O; g.lineWidth = 3; g.setLineDash([7, 5]); for (let k = 0; k <= n; k++) { g.beginPath(); g.moveTo(k * e, 0); g.lineTo(k * e, LD); g.moveTo(0, k * e); g.lineTo(LD, k * e); g.stroke(); } g.setLineDash([]); },
    dunas() { const R = 64; for (let j = -1; j < 10; j++) for (let i = -1; i < 4; i++) { const x = i * 85.333 + (j % 2 ? 42.667 : 0) + 42.667, y = j * 32 + 20; for (const [r, q] of [[46, N], [42, B], [34, N], [29, C], [23, N], [17, B], [9, C]]) { g.fillStyle = q; g.beginPath(); g.arc(x, y + 14, r, Math.PI, TAU); g.lineTo(x + r, y + 46); g.lineTo(x - r, y + 46); g.fill(); } } },
    estrellas() { const es = (x, y, r, a, b) => casa(x, y, r * 1.3, () => { g.fillStyle = a; for (const t of [0, Math.PI / 4]) { g.save(); g.rotate(t); g.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4); g.restore(); } g.fillStyle = N; g.beginPath(); g.arc(0, 0, r * 0.52, 0, TAU); g.fill(); g.fillStyle = b; g.save(); g.rotate(Math.PI / 4); g.fillRect(-r * 0.26, -r * 0.26, r * 0.52, r * 0.52); g.restore(); }); es(64, 64, 40, C, B); es(192, 192, 40, C, B); es(192, 64, 17, B, C); es(64, 192, 17, B, C); for (const [x, y] of [[0, 0], [128, 128], [0, 128], [128, 0]]) casa(x, y, 6, () => { g.fillStyle = C; g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fill(); }); },
    caravana() { re(B, 0, 0, LD, 10); re(C, 0, 14, LD, 4); re(B, 0, 238, LD, 18); re(C, 0, 230, LD, 4); g.fillStyle = C; for (let x = 0; x < LD; x += 32) { g.beginPath(); g.moveTo(x, 46); g.lineTo(x + 16, 24); g.lineTo(x + 32, 46); g.fill(); } g.fillStyle = B; g.beginPath(); g.moveTo(0, 230); for (let x = 0; x <= LD; x += 8) g.lineTo(x, 200 + 8 * Math.sin(x / LD * TAU)); g.lineTo(LD, 230); g.fill(); for (let k = 0; k < 2; k++) casa(62 + k * 128, 204 + 8 * Math.sin((62 + k * 128) / LD * TAU), 100, () => { g.fillStyle = g.strokeStyle = B; andarin(g, 0, 0, 122, k * 0.37 + 0.12, C); }); },
    lunas() { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const f = (i + j * 1.5) % 4, x = 32 + i * 64, y = 32 + j * 64, q = j % 2 ? B : C; casa(x, y, 28, () => { g.fillStyle = q; g.beginPath(); g.arc(0, 0, 21, 0, TAU); g.fill(); if (f > 0.2) { g.fillStyle = N; g.beginPath(); g.arc((f - 2) * 11 + 2, -3, 19, 0, TAU); g.fill(); } }); } re(O, 0, 62, LD, 3); re(O, 0, 190, LD, 3); },
    triangulos() { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = (i + j) % 2 ? B : C; g.beginPath(); g.moveTo(i * 64 + 4, j * 64 + 58); g.lineTo(i * 64 + 32, j * 64 + 8); g.lineTo(i * 64 + 60, j * 64 + 58); g.fill(); g.fillStyle = N; g.beginPath(); g.moveTo(i * 64 + 20, j * 64 + 52); g.lineTo(i * 64 + 32, j * 64 + 30); g.lineTo(i * 64 + 44, j * 64 + 52); g.fill(); } re(O, 0, 61, LD, 3); re(O, 0, 125, LD, 3); re(O, 0, 189, LD, 3); re(O, 0, 253, LD, 3); },
    escamas() { for (let j = -1; j < 9; j++) for (let i = -1; i < 9; i++) { const x = i * 32 + (j % 2 ? 16 : 0) + 16, y = j * 32; g.fillStyle = (i * 7 + j * 3 + 21) % 5 === 0 ? C : (i + j * 2 + 8) % 3 === 0 ? N : B; g.strokeStyle = O; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 16, y); g.quadraticCurveTo(x - 16, y + 34, x, y + 40); g.quadraticCurveTo(x + 16, y + 34, x + 16, y); g.fill(); g.stroke(); } },
    fila() { for (let k = 0; k < 2; k++) casa(56 + k * 128, 232, 110, () => { g.fillStyle = g.strokeStyle = B; andarin(g, 0, 0, k ? 150 : 176, k * 0.31 + 0.15, C); }); g.fillStyle = B; g.fillRect(0, 230, LD, 26); },
  };
  DIBUJOS.forEach((n, k) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; re(N, 0, 0, LD, LD); pinta[n](); const d = g.getImageData(0, 0, LD, LD).data; for (let i = 0; i < d.length; i += 4) { const o = k * LD * LD * 4 + i; D[o] = d[i]; D[o + 1] = d[i + 1]; D[o + 2] = d[i + 2]; D[o + 3] = 255; } });
  const t = new THREE.DataArrayTexture(D, LD, LD, DIBUJOS.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

/* ------------------------------------------------------------------ geometría */
/** Paño de f(u, v), con uv en metros y la distancia al borde (para dobladillos). `dobla`: cada tira de u es una cara plana, como en un fuelle o un abanico. `sin`: cantos sin dobladillo ('izq', 'der', 'abajo', 'arriba'). */
export function pano(f, nu, nv, { dobla = false, alReves = false, sin = [], uv = null } = {}) {
  const P = [], M = nu + 1; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv)); const at = (i, j) => P[j * M + i], su = [0], svv = [0]; for (let i = 1; i <= nu; i++) { let l = 0; for (let j = 0; j <= nv; j++) l += at(i, j).distanceTo(at(i - 1, j)); su.push(su[i - 1] + l / (nv + 1)); } for (let j = 1; j <= nv; j++) { let l = 0; for (let i = 0; i <= nu; i++) l += at(i, j).distanceTo(at(i, j - 1)); svv.push(svv[j - 1] + l / (nu + 1)); }
  const p = [], n = [], U = [], b = [], I = [], a = V(), c = V(), q = V(), quita = new Set(sin), Lu = su[nu], Lv = svv[nv], sg = alReves ? -1 : 1;
  const borde = (i, j) => Math.min(quita.has('izq') ? 9 : su[i], quita.has('der') ? 9 : Lu - su[i], quita.has('abajo') ? 9 : svv[j], quita.has('arriba') ? 9 : Lv - svv[j]);
  const mete = (i, j, i0, i1) => { const x = at(i, j), j0 = Math.max(0, j - 1), j1 = Math.min(nv, j + 1); a.subVectors(at(i1, j), at(i0, j)); if (a.lengthSq() < 1e-10) a.subVectors(at(i1, j ? j0 : j1), at(i0, j ? j0 : j1)); c.subVectors(at(i, j1), at(i, j0)); q.crossVectors(a, c).normalize().multiplyScalar(sg); if (!(q.lengthSq() > 0.5)) q.set(0, 1, 0); p.push(x.x, x.y, x.z); n.push(q.x, q.y, q.z); const m = uv ? uv(i / nu, j / nv, su[i], svv[j]) : [su[i], svv[j]]; U.push(m[0], m[1]); b.push(borde(i, j)); };
  const cara = (A, B, C2, D) => { if (sg > 0) I.push(A, B, C2, A, C2, D); else I.push(A, C2, B, A, D, C2); };
  if (dobla) for (let i = 0; i < nu; i++) { const o = p.length / 3; for (let j = 0; j <= nv; j++) { mete(i, j, i, i + 1); mete(i + 1, j, i, i + 1); } for (let j = 0; j < nv; j++) cara(o + j * 2, o + j * 2 + 1, o + j * 2 + 3, o + j * 2 + 2); }
  else { for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) mete(i, j, Math.max(0, i - 1), Math.min(nu, i + 1)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = j * M + i; cara(o, o + 1, o + M + 1, o + M); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('borde', new THREE.Float32BufferAttribute(b, 1)); g.setIndex(I); return g;
}
/** A un bulto cerrado (cojín, saco, rollo) le pone uv en metros, según hacia dónde mire cada cara. */
export function forra(g, k = 1) { if (g.attributes.uv && g.attributes.borde) return g; const p = g.attributes.position, n = g.attributes.normal, U = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); if (b > a && b > c) { U[i * 2] = x * k; U[i * 2 + 1] = z * k; } else if (a > c) { U[i * 2] = z * k; U[i * 2 + 1] = y * k; } else { U[i * 2] = x * k; U[i * 2 + 1] = y * k; } } g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('borde', new THREE.BufferAttribute(new Float32Array(p.count).fill(9), 1)); return g; }
/** Cojín gordo: caja blanda con las esquinas en pico, y la panza aplastada contra el suelo por su peso. */
export function cojin(w, h, d, n = 10) { const g = new THREE.SphereGeometry(1, n + 4, n); const p = g.attributes.position, q = V(), F = (x, y, z) => { const s = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e), k = 1 - 0.10 * (1 - Math.min(1, Math.abs(x) + Math.abs(z))); const a = Math.max(Math.abs(x), Math.abs(z)); return [s(x, 0.55) * w / 2 * (0.94 + 0.06 * a), y < 0 ? -(h / 2 + 0.010) * Math.pow(-y, 0.6) : s(y, 0.85) * h / 2 * k, s(z, 0.55) * d / 2 * (0.94 + 0.06 * a)]; }; for (let i = 0; i < p.count; i++) { const e = F(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, e[0], e[1] + h / 2, e[2]); } g.deleteAttribute('uv'); g.computeVertexNormals(); { const no = g.attributes.normal, m = n + 5; for (let j = 0; j <= n; j++) { const a = j * m, b = a + m - 1; q.set(no.getX(a) + no.getX(b), no.getY(a) + no.getY(b), no.getZ(a) + no.getZ(b)).normalize(); no.setXYZ(a, q.x, q.y, q.z); no.setXYZ(b, q.x, q.y, q.z); } } return forra(g); }

/* ------------------------------------------------------------------ sombreadores */
const MUEVE = /* glsl */`
uniform vec2 uViento; uniform vec4 uFuelle,uFuelle2,uFlor;
void mueve(inout vec3 p, inout vec3 n, float peso, float clase, vec4 u){
  float t=uTiempo,f=u.w*6.2831; float r=0.55+0.45*sin(t*0.37+p.x*0.05+p.z*0.04)+0.25*sin(t*0.83+p.z*0.11); float w=peso*max(r,0.15);
  if(clase>1.5&&clase<2.5){ vec2 d=uFuelle.zw; float s=dot(p.xz-uFuelle.xy,d)/uFuelle2.x; float k=clamp(s,0.0,1.0); float o=sin(k*3.14159); p.xz+=d*o*uFuelle2.y*(0.55+0.45*sin(k*9.0-uFuelle2.z)); p.y*=1.0+0.045*uFuelle2.y*o*sin(k*7.0-uFuelle2.z*1.3); }
  if(clase>2.5&&clase<3.5){ float a=floor(u.w)/8.0*6.2831853; vec2 d=vec2(cos(a),sin(a)); vec3 h=vec3(uFlor.x+d.x*uFlor.z,0.06,uFlor.y+d.y*uFlor.z),q=p-h; float x=dot(q.xz,d),c=cos(uFlor.w),s=sin(uFlor.w); vec2 l=q.xz-d*x; p=h+vec3(0.0,x*-s+q.y*c,0.0); p.xz+=l+d*(x*c+q.y*s); float nx=dot(n.xz,d); vec2 nl=n.xz-d*nx; n=vec3(nl.x+d.x*(nx*c+n.y*s),n.y*c-nx*s,nl.y+d.y*(nx*c+n.y*s)); }
  float a1=t*1.9+f-dot(p.xz,uViento)*1.1-p.y*0.8,a2=t*4.1+f*1.7+dot(p.xz,uViento)*2.3+p.y*1.9; vec3 g=w*(cos(a1)*0.62*vec3(-uViento.x*1.1,-0.8,-uViento.y*1.1)+cos(a2)*0.30*vec3(uViento.x*2.3,1.9,uViento.y*2.3)); p+=n*(sin(a1)*0.62+sin(a2)*0.30)*w; if(clase>0.5&&clase<1.5){ p.xz+=uViento*w*0.6*(0.6+0.4*sin(a1*0.5)); vec2 q=p.xz-uCam.xz; float l=length(q),s=smoothstep(1.25,0.30,l)*clamp(peso*4.0,0.0,1.0)*smoothstep(2.6,1.6,abs(p.y-uCam.y+0.8)); p.xz+=q/max(l,0.05)*s*0.60; }
  n=normalize(n-(g-n*dot(g,n))*1.6);
}`;
const VERT = (glsl) => /* glsl */`
attribute vec4 aUv,aDib,aF0,aF1,aF2,aF3,aB0,aB1,aB2,aB3,aDf,aDb; uniform sampler2D uPaleta; uniform float uNPal;
varying vec3 vP,vN,vF,vFf,vB,vBf,vC1,vC2,vC3; varying vec4 vU,vK,vDf,vDb;
${glsl}
${MUEVE}
vec3 lu(vec4 a){ return a.rgb*(a.a*a.a*16.0); }
void main(){ vec3 p=position,n=normal; mueve(p,n,aDib.z*0.00125,floor(mod(aDib.w,16.0)+0.5),aUv); vP=p; vN=n; vU=vec4(aUv.xyz,fract(aUv.w)); vK=vec4(floor(aDib.x+0.5)+0.25,floor(aDib.w+0.5)+0.25,0.0,0.0);
  float y=(floor(aDib.y+0.5)+0.5)/uNPal; vec4 a=texture2D(uPaleta,vec2(0.125,y)); vC1=a.rgb; vK.z=a.a; vC2=texture2D(uPaleta,vec2(0.375,y)).rgb; vC3=texture2D(uPaleta,vec2(0.625,y)).rgb; vK.w=texture2D(uPaleta,vec2(0.875,y)).r;
  vF=lu(aF0)*uGrupos.x+lu(aF1)*uGrupos.y+lu(aF2)*uGrupos.z; vFf=lu(aF3)*uGrupos.w; vB=lu(aB0)*uGrupos.x+lu(aB1)*uGrupos.y+lu(aB2)*uGrupos.z; vBf=lu(aB3)*uGrupos.w; vDf=aDf; vDb=aDb;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`;
const FRAG = (glsl, bajo) => /* glsl */`
varying vec3 vP,vN,vF,vFf,vB,vBf,vC1,vC2,vC3; varying vec4 vU,vK,vDf,vDb; uniform sampler2DArray uDib; uniform sampler2D uRuido; uniform vec3 uFuegoP; uniform vec4 uLamp[16]; uniform float uGiraLinterna;
${glsl}
${GLSL_CUERPOS}
void main(){
  float capa=floor(vK.x),fl=floor(vK.y),clase=mod(fl,16.0); bool fr=gl_FrontFacing; vec3 V=normalize(uCam-vP),N=normalize(vN); if(!fr) N=-N; float D=distance(uCam,vP),tras=clamp(vK.z,0.0,0.9); vec2 u=vU.xy; float bo=vU.z,se=vU.w;
  if(fl>31.5){ float x=u.x*46.0+se*7.0,h=0.045+0.055*texture2D(uRuido,vec2(u.x*0.9,se)).r; if(bo<h&&abs(fract(x)-0.5)>0.27+0.10*sin(floor(x)*2.7)&&D<14.0) discard; }
  // — el dibujo, tejido a tres colores —
  vec2 q=u/max(vK.w,0.05); vec4 m=texture(uDib,vec3(q,capa)); vec3 c=mix(vC1,vC2,m.r); c=mix(c,vC3,m.g); c*=1.0-0.45*m.b;
  vec4 r1=texture2D(uRuido,u*vec2(0.23,0.17)+se*3.1),r2=texture2D(uRuido,u*vec2(1.7,0.31)+se*5.7); c*=0.84+0.30*r1.r; c=mix(c,c*vec3(1.10,0.96,0.88),r1.g*0.5);
  // arrugas: largas, de la costura hacia abajo, y el hilo de cerca
  vec2 e=vec2(0.012,0.02); float a0=texture2D(uRuido,u*vec2(0.62,0.11)+se).r*0.7+texture2D(uRuido,u*vec2(0.27,0.35)+se*2.0).r*0.6,a1=texture2D(uRuido,(u+vec2(e.x*4.0,0.0))*vec2(0.62,0.11)+se).r*0.7+texture2D(uRuido,(u+vec2(e.x*4.0,0.0))*vec2(0.27,0.35)+se*2.0).r*0.6,a2=texture2D(uRuido,(u+vec2(0.0,e.y*4.0))*vec2(0.62,0.11)+se).r*0.7+texture2D(uRuido,(u+vec2(0.0,e.y*4.0))*vec2(0.27,0.35)+se*2.0).r*0.6; vec2 g=vec2(a0-a1,a0-a2)*vec2(0.62,0.34);
  vec2 hi=u*vec2(300.0,260.0),aw=fwidth(hi); float cer=1.0-smoothstep(0.35,1.1,max(aw.x,aw.y)); if(cer>0.01){ float s=mod(floor(hi.x)+floor(hi.y),2.0); vec2 k=fract(hi)-0.5; float al=s>0.5?1.0-4.0*k.x*k.x:1.0-4.0*k.y*k.y; c*=mix(1.0,0.62+0.52*al,cer); g+=(s>0.5?vec2(-k.x,0.0):vec2(0.0,-k.y))*0.9*cer; }
  float cos1=smoothstep(0.045,0.040,bo),pun=smoothstep(0.004,0.002,abs(bo-0.034))*step(0.38,fract((u.x+u.y)*46.0)); c*=1.0-0.16*cos1; c=mix(c,vC3*0.9+0.04,pun*(1.0-smoothstep(3.0,9.0,D))*0.8);
  vec3 T=normalize(vec3(-N.z,0.0,N.x)+vec3(1e-4,0.0,0.0)),B=cross(N,T); vec3 Nf=normalize(N+T*g.x+B*g.y);
  float pie=smoothstep(0.42,0.0,vP.y)*(0.35+0.65*r2.r); if(clase<3.5) c=mix(c,vec3(0.30,0.20,0.34),pie*0.45);
  // — la luz: la de este lado y la que pasa del otro —
  vec3 Fa=fr?vF:vB,Ff=fr?vFf:vBf,Oa=fr?vB:vF,Of=fr?vBf:vFf; vec4 Di=fr?vDf:vDb,Do=fr?vDb:vDf; float k=1.0/(1.0-tras*tras); vec3 A=max(Fa-tras*Oa,0.0)*k,Ao=max(Oa-tras*Fa,0.0)*k,Fu=max(Ff-tras*Of,0.0)*k,Fo=max(Of-tras*Ff,0.0)*k;
  { vec3 d=normalize(Di.xyz+1e-4); float re=clamp(max(dot(Nf,d),0.0)/max(dot(N,d),0.18),0.0,1.9); re=mix(1.0,re,clamp(Di.w,0.0,1.0)*0.8); A*=re; d=normalize(Do.xyz+1e-4); re=clamp(max(-dot(Nf,d),0.0)/max(-dot(N,d),0.18),0.0,1.9); Ao*=mix(1.0,re,clamp(Do.w,0.0,1.0)*0.55); }
  ${bajo ? '' : `float lf=max(Ff.r+Of.r,0.0); if(lf>0.006){ vec3 F=uFuegoP-vP; float d=length(F); F/=d; float s=d<22.0?capsulas(vP,F,d-0.45,0.050):1.0; s=mix(1.0,s,0.88); Fu*=s; Fo*=s; float re=clamp(max(dot(Nf,F),0.0)/max(dot(N,F),0.2),0.0,1.9); if(dot(N,F)>0.05) Fu*=mix(1.0,re,0.7); }
  { int li=int(se*16.0); vec4 q4=uLamp[li]; if(q4.w>0.0){ vec3 F=q4.xyz-vP; float d=length(F); if(d<q4.w){ F/=d; float s=mix(1.0,capsulas(vP,F,d-0.12,0.030),0.82); if(dot(N,F)>0.0) A*=mix(1.0,s,0.8); else Ao*=s; } } }`}
  if(clase>3.5&&clase<4.5){ float s=texture(uDib,vec3((u.x-uTiempo*uGiraLinterna)/2.35,(2.55-vP.y)/2.35,11.0)).r; if(vP.y<2.5&&vP.y>0.18){ Ao*=1.0-0.86*s; A*=1.0-0.62*s; } }
  float mx=max(max(c.r,c.g),max(c.b,0.02)); vec3 ct=c*mix(vec3(1.0),c/mx,0.65)*1.30; vec3 lz=c*(A+Fu)+ct*(Ao+Fo)*tras;
  lz+=c*(luzViva(vP,Nf)+linterna(vP,Nf))+ct*(luzViva(vP,-Nf)+linterna(vP,-Nf))*tras+c*uAmbMin; float vi=1.0-max(dot(Nf,V),0.0); vi*=vi; lz+=(A+Fu)*(vi*vi*0.10+0.012);
  gl_FragColor=vec4(clamp(niebla(lz,vP),0.0,48.0),1.0);
}`;

const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, MEDIA = { lisa: [1, 0, 0], rayas: [0.55, 0.33, 0.12], rombos: [0.5, 0.25, 0.25], zigzag: [0.42, 0.36, 0.22], retales: [0.4, 0.33, 0.27], dunas: [0.36, 0.38, 0.26], estrellas: [0.62, 0.12, 0.26], caravana: [0.62, 0.26, 0.12], lunas: [0.72, 0.14, 0.14], triangulos: [0.58, 0.21, 0.21], escamas: [0.3, 0.5, 0.2], fila: [1, 0, 0] };

export function nuevasLonas(S) {
  const L = [], pal = [], cl = new Map(), lamparas = Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, 0, 0)), az = azarDe('lonas'); let u = null;
  S.zona('lonas', { nombre: '', caja: [[-60, -61, -60], [-59, -60, -59]], sondas: false, reflejo: false, se_ve: () => [] });
  const paleta = (cs, tras, rep) => { const k = [...cs, tras, rep].join(); if (!cl.has(k)) { cl.set(k, pal.length); pal.push([...lin(cs[0]), tras, ...lin(cs[1] ?? cs[0]), 1, ...lin(cs[2] ?? cs[1] ?? cs[0]), 1, rep, 0, 0, 1]); } return cl.get(k); };
  const api = {
    /** `lampara`: número de la lámpara de dentro (ver `lampara`). `viento`: metros que se mueve. `rep`: cuánto mide el dibujo, en metros. */
    pon(geo, { colores = ['#c98a3a', '#7a2f3f', '#f0e0bf'], dibujo = 'lisa', rep = 1.1, tras = 0.34, grupo = 'campo', zona = 'campo', viento = 0, clase = 'nada', flecos = false, dato = 0, lampara = 0, choca = true, sombra = true, en = null } = {}) {
      forra(geo); const g = en ? mover(geo, en) : geo, w = MEDIA[dibujo], c = [0, 1, 2].map((e) => { let s = 0; for (let k = 0; k < 3; k++) s += w[k] * lin(colores[Math.min(k, colores.length - 1)])[e]; return s; }); az();
      S.pieza(g, { tipo: 'tela', color: new THREE.Color(...c), translucido: tras, dosCaras: true, rugosidad: 0.95 }, { zona: 'lonas', choca, sombra, fino: 40 }); if (S.horno) return api;
      L.push({ g, capa: DIBUJOS.indexOf(dibujo), pal: paleta(colores, tras, rep), grupo, zona, viento, clase: (CLASE[clase] ?? 0) + (flecos ? 32 : 0), dato, lampara }); return api;
    },
    /** La lámpara de dentro de una casa: con ella se ve desde fuera la sombra de quien haya dentro. */
    lampara(i, x, y, z, alcance = 6) { lamparas[i].set(x, y, z, alcance); }, lamparas,
    /** Prepara el dibujo. Los uniformes de los cuerpos y del fuego son los mismos que los de la arena. */
    junta(comunes) {
      if (S.horno) return null; const P = new Float32Array(pal.length * 16); pal.forEach((p, i) => P.set(p, i * 16)); const tp = new THREE.DataTexture(P, 4, pal.length, THREE.RGBAFormat, THREE.FloatType); tp.minFilter = tp.magFilter = THREE.NearestFilter; tp.needsUpdate = true;
      u = api.uniformes = { ...S.uniformes, uPaleta: { value: tp }, uNPal: { value: pal.length }, uDib: { value: tejerDibujos() }, uRuido: { value: ruidoComun() }, uViento: { value: new THREE.Vector2(...VIENTO) }, uFuelle: { value: new THREE.Vector4(0, 0, 1, 0) }, uFuelle2: { value: new THREE.Vector4(8, 0, 0, 0) }, uFlor: { value: new THREE.Vector4(0, 0, 1, 0) }, uLamp: { value: lamparas }, uGiraLinterna: { value: 0.16 }, ...comunes }; alSalir(S, tp, u.uDib.value, u.uRuido.value);
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT(S.glsl), fragmentShader: FRAG(S.glsl, S.calidad === 'bajo'), uniforms: u, side: THREE.DoubleSide }); mat.name = 'lonas'; const mallas = api.mallas = [];
      S.alLuz(({ obra, luz }) => {
        const T = obra.tejido, pz = new Map(obra.piezas.map((p) => [p.geo, p])), por = new Map(); for (const l of L) { const k = `${l.zona}|${l.grupo}`; if (!por.has(k)) por.set(k, []); por.get(k).push(l); }
        for (const [k, lista] of por) {
          let nv = 0, ni = 0; for (const l of lista) { nv += l.g.attributes.position.count; ni += l.g.index.count; } const g = new THREE.BufferGeometry(), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), at = {}, pon = (n, A, s, norm) => { at[n] = new A(nv * s); g.setAttribute(n, new THREE.BufferAttribute(at[n], s, norm)); }; pon('position', Float32Array, 3); pon('normal', Float32Array, 3); pon('aUv', Float32Array, 4); pon('aDib', Uint8Array, 4, false); for (const n of ['aF0', 'aF1', 'aF2', 'aF3', 'aB0', 'aB1', 'aB2', 'aB3']) pon(n, Uint8Array, 4, true); pon('aDf', Int8Array, 4, true); pon('aDb', Int8Array, 4, true); let o = 0, oi = 0;
          for (const l of lista) { const p = pz.get(l.g), n = l.g.attributes.position.count, v0 = p.r.v0, U = l.g.attributes.uv, B = l.g.attributes.borde, vi = l.viento, fv = typeof vi === 'function'; at.position.set(T.pos.subarray(v0 * 3, (v0 + n) * 3), o * 3); at.normal.set(T.nor.subarray(v0 * 3, (v0 + n) * 3), o * 3);
            for (let i = 0; i < n; i++) { const a = (o + i) * 4; at.aUv[a] = U.getX(i); at.aUv[a + 1] = U.getY(i); at.aUv[a + 2] = B.getX(i); at.aUv[a + 3] = l.dato + (l.lampara + 0.5) / 16; at.aDib[a] = l.capa; at.aDib[a + 1] = l.pal; at.aDib[a + 2] = Math.min(255, (fv ? vi(at.position[(o + i) * 3], at.position[(o + i) * 3 + 1], at.position[(o + i) * 3 + 2], U.getX(i), U.getY(i)) : vi) * 800); at.aDib[a + 3] = l.clase; }
            for (let e = 0; e < 4; e++) { const G = luz.grupos[e]; if (!G) continue; at[`aF${e}`].set(G.subarray(v0 * 4, (v0 + n) * 4), o * 4); at[`aB${e}`].set(G.subarray((v0 + n) * 4, (v0 + 2 * n) * 4), o * 4); } if (luz.dir) { at.aDf.set(luz.dir.subarray(v0 * 4, (v0 + n) * 4), o * 4); at.aDb.set(luz.dir.subarray((v0 + n) * 4, (v0 + 2 * n) * 4), o * 4); }
            const X = l.g.index.array; for (let i = 0; i < X.length; i++) I[oi + i] = X[i] + o; oi += X.length; o += n; }
          g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); g.boundingSphere.radius += 0.8; const m = new THREE.Mesh(g, mat); m.name = `lonas de ${k}`; mallas.push(m); S.propio(m, { zona: lista[0].zona }); }
      }); return u;
    },
  }; return api;
}
