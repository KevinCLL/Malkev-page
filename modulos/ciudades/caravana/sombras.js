// Las sombras de las casas sobre la arena. La arena no se hornea: su luz sale de aquí.
//   · dos mapas de sombra, el de Violante (que se rehace mientras baja) y el de la luna
//   · cuánto cielo ve cada palmo de arena junto a una lona o un cántaro, sumando sombras de muchas direcciones
//   · la luz de las lámparas y la de la hoguera, copiadas del suelo grueso que sí pasó por el horno
import * as THREE from 'three';
import { V, rejilla, mezcla } from '../comun/formas.js';
import { ZONA } from './arena.js';
import { CRITICO, LADO } from './plano.js';

const NS = 147, MEDIO = 25;
/** El suelo que ve el horno: fino en el campamento y basto en las dunas. No se dibuja nunca. */
export function sueloHorno(S, alto) {
  const mt = { tipo: 'arena', color: '#8d6f9a', rugosidad: 1 }, fino = rejilla(NS, NS, (u, v) => { const x = mezcla(-ZONA, ZONA, u), z = mezcla(-ZONA, ZONA, v); return V(x, alto(x, z), z); }, { alReves: true }), basto = rejilla(72, 72, (u, v) => { const x = mezcla(-144, 144, u), z = mezcla(-144, 144, v); return V(x, alto(x, z) - (Math.max(Math.abs(x), Math.abs(z)) < ZONA ? 0.8 : 0.05), z); }, { alReves: true });
  S.pieza(fino, mt, { zona: 'lonas', choca: false, fino: 60 }); S.pieza(basto, mt, { zona: 'lonas', choca: false, fino: 60 }); return [fino, basto];
}

const FULL = 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
export function crearSombras(S, { arena, suelos }) {
  const u = arena.uniformes, bajo = S.calidad === 'bajo', L = bajo ? 1024 : 2048, esc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-MEDIO, MEDIO, MEDIO, -MEDIO, 10, 190), prof = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.0); }', side: THREE.DoubleSide, colorWrite: false }); let malla = null;
  const mapa = (n) => { const t = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); return t; }, sol = mapa(L), luna = mapa(L), chico = mapa(512), ao = new THREE.WebGLRenderTarget(384, 384, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }), sesgo = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const suma = new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader: `varying vec2 vU; uniform sampler2D uT,uA; uniform mat4 uM; uniform float uPeso; void main(){ vec2 p=(vU-0.5)*${(MEDIO * 2).toFixed(1)}; float y=texture2D(uA,p/${LADO.toFixed(1)}+0.5).z; vec4 q=uM*vec4(p.x,y+0.03,p.y,1.0); vec2 b=abs(q.xy-0.5); float s=0.0; if(max(b.x,b.y)>0.495) s=1.0; else { vec2 e=vec2(0.7/512.0); s=(step(q.z-0.0010,texture2D(uT,q.xy+e).r)+step(q.z-0.0010,texture2D(uT,q.xy-e).r)+step(q.z-0.0010,texture2D(uT,q.xy+vec2(e.x,-e.y)).r)+step(q.z-0.0010,texture2D(uT,q.xy+vec2(-e.x,e.y)).r))*0.25; } gl_FragColor=vec4(vec3(s*uPeso),1.0); }`, uniforms: { uT: { value: chico.depthTexture }, uA: u.uA, uM: { value: new THREE.Matrix4() }, uPeso: { value: 0 } }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false }), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), suma), esc2 = new THREE.Scene(), cam2 = new THREE.Camera(); quad.frustumCulled = false; esc2.add(quad);
  // direcciones repartidas por el cielo, con más peso arriba
  const DIR = [], ND = bajo ? 14 : 26; for (let i = 0; i < ND; i++) { const s = (i + 0.5) / ND, y = Math.sqrt(1 - s * 0.93), r = Math.sqrt(1 - y * y), a = i * 2.39996; DIR.push(V(Math.cos(a) * r, y, Math.sin(a) * r)); }
  const mira = (d, m) => { cam.position.set(d.x * 95, d.y * 95 + 1, d.z * 95); cam.up.set(0, Math.abs(d.y) > 0.97 ? 0 : 1, Math.abs(d.y) > 0.97 ? 1 : 0); cam.lookAt(0, 1, 0); cam.updateMatrixWorld(); m.copy(sesgo).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); }, foto = (r, rt, d, m) => { mira(d, m); r.setRenderTarget(rt); r.clear(); r.render(esc, cam); };
  let quedan = null, solHecho = 9, lunaHecha = false; const dl = V(...CRITICO);
  const antes = (r) => {
    if (!malla) return; const al = u.uSolN.value, pide = Math.abs(al.y - solHecho) > 0.012 && al.y > 0.02; if (!pide && lunaHecha && quedan === 0) return;
    const rt = r.getRenderTarget(), ac = r.autoClear, cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(); r.autoClear = false; r.setClearColor(0, 0);
    if (pide) { foto(r, sol, al, u.uMSol.value); solHecho = al.y; } if (!lunaHecha) { foto(r, luna, dl, u.uMLuna.value); lunaHecha = true; }
    if (quedan === null) { r.setRenderTarget(ao); r.clear(); quedan = ND; suma.uniforms.uPeso.value = 1 / ND; } for (let k = 0; k < 7 && quedan > 0; k++) { quedan--; foto(r, chico, DIR[quedan], suma.uniforms.uM.value); r.setRenderTarget(ao); r.render(esc2, cam2); }
    r.setRenderTarget(rt); r.setClearColor(cc, ca); r.autoClear = ac;
  };
  u.uTapaSol.value = sol.depthTexture; u.uTapaLuna.value = luna.depthTexture; u.uMesas.value.set(L, L); u.uAo.value = ao.texture; arena.antes.push(antes); S.alAcabar(() => { for (const t of [sol, luna, chico, ao]) { t.depthTexture?.dispose(); t.dispose(); } prof.dispose(); suma.dispose(); quad.geometry.dispose(); malla?.geometry.dispose(); });
  S.alLuz(({ obra, luz }) => {
    const T = obra.tejido, I = [], pz = new Map(obra.piezas.map((p) => [p.geo, p])); for (const p of obra.piezas) { if (!p.sombra || p.vidrio || suelos.includes(p.geo) || p.movil) continue; const n = p.mt.dosCaras ? (p.r.i1 - p.r.i0) / 2 : p.r.i1 - p.r.i0; for (let i = 0; i < n; i++) I.push(T.idx[p.r.i0 + i]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(T.pos, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); malla = new THREE.Mesh(g, prof); malla.frustumCulled = false; malla.matrixAutoUpdate = false; esc.add(malla); esc.matrixWorldAutoUpdate = false;
    // la luz del suelo: a la izquierda, las lámparas; a la derecha, la hoguera
    const q = pz.get(suelos[0]), M = NS + 1, H = new Uint16Array(M * 2 * M * 4), h = THREE.DataUtils.toHalfFloat, B = luz.grupos[0], F = luz.grupos[3]; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const v = (q.r.v0 + j * M + i) * 4; for (const [G, o] of [[B, 0], [F, M]]) { const k = (j * M * 2 + i + o) * 4, a = G ? (G[v + 3] / 255) ** 2 * 16 / 255 : 0; for (let e = 0; e < 3; e++) H[k + e] = h(G ? G[v + e] * a : 0); H[k + 3] = h(1); } }
    const t = new THREE.DataTexture(H, M * 2, M, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; u.uMapa.value = t; u.uHayMapa.value = 1; S.alAcabar(() => t.dispose());
  });
}
