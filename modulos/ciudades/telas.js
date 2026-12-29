// Lo que se mueve con el aire: banderines, toldos, mantas tendidas, tiras de película, redes y cortinas de algas. Todo en una malla y un programa.
//
//   const T = nuevasTelas({ viento: [0.8, 0.3], lamparas });      lamparas: [{ x, y, z, rgb | color, fuerza, alcance }] para saber cuánta luz les llega
//   T.pano({ p: (u, v) => V3, nu, nv, tipo: 'rayas', c1, c2, peso, cielo, aparta });   v va de lo atado (0) a lo suelto (1)
//   T.tira(pts, { ancho, … }) · T.cortina(sitio, { ancho, alto }) · T.banderin(p, dir, { largo, alto })
//   S.propio(T.malla(S))
import * as THREE from 'three';
import { V, TAU, suave } from './comun/formas.js';
import { ruidoComun, azarDe } from './comun/texturas.js';

const TIPO = { lisa: 0, rayas: 1, pelicula: 2, alga: 3, tapiz: 4, red: 5, banderin: 6, retales: 7 }, C = (c) => (c?.isColor ? c : new THREE.Color(c));

const VERT = (glsl) => /* glsl */`
attribute vec3 aEje,aC1,aC2; attribute vec4 aT,aLuz; attribute vec2 aUv,aRep; varying vec3 vP,vN,vC1,vC2; varying vec4 vL; varying vec4 vU; varying float vF; uniform vec2 uViento; uniform float uFuerza;
${glsl}
void main(){ vec3 p=position,n=normal; float v=aUv.y,f=aT.y,t=uTiempo; float r=0.55+0.45*sin(t*0.37+p.x*0.05+p.z*0.04)+0.25*sin(t*0.83+p.z*0.11); float g=max(r,0.12)*uFuerza;
  float a1=t*1.7+f-v*2.6+dot(p.xz,uViento)*0.55,a2=t*3.9+f*1.7-v*5.7+dot(p.xz,uViento)*1.4+aUv.x*2.1; float w=sin(a1)*0.62+sin(a2)*0.28,dw=-cos(a1)*1.6-cos(a2)*1.6; float k=aT.x*g*v*(0.35+0.65*v);
  p+=n*w*k+vec3(uViento.x,0.0,uViento.y)*k*0.55; p.y+=k*0.10*sin(a1*0.5); n=normalize(n-aEje*dw*k*0.55);
  if(aT.w>0.0){ vec2 q=p.xz-uCam.xz; float d=length(q); float h=smoothstep(2.4,1.2,abs(p.y-uCam.y+0.6)); float s=smoothstep(1.15,0.30,d)*smoothstep(0.0,0.45,v)*aT.w*h; p.xz+=q/max(d,0.05)*s*0.55; }
  vP=p; vN=n; vC1=aC1; vC2=aC2; vL=aLuz; vU=vec4(aUv,aRep); vF=aT.z+fract(f*0.1591)*0.5; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`;
const FRAG = (glsl, gL, gS) => /* glsl */`
varying vec3 vP,vN,vC1,vC2; varying vec4 vL,vU; varying float vF; uniform sampler2D uRuido;
${glsl}
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){ int tp=int(vF+0.01); float se=fract(vF)*2.0; vec2 u=vU.xy,q=u*vU.zw; vec3 c=vC1; float tra=0.35,fino=1.0; vec4 r=texture2D(uRuido,q*0.37+se*3.0); vec2 aw=fwidth(q); float lej=clamp(max(aw.x,aw.y)*2.0,0.0,1.0);
  if(tp==1){ float s=fract(q.x+0.02*sin(q.y*3.0)); c=mix(vC1,vC2,smoothstep(0.48-aw.x,0.48+aw.x,abs(s-0.5)*2.0)); }
  else if(tp==2){ float x=u.x; float per=step(0.86,abs(x-0.5)*2.0+0.0); vec2 h=vec2(fract(q.y*4.0)-0.5,(abs(x-0.5)*2.0-0.86)/0.14*1.0-0.45); if(abs(x-0.5)*2.0>0.80&&abs(x-0.5)*2.0<0.95&&abs(h.x)<0.26&&lej<0.6) discard; vec2 k=vec2(floor(q.y),se); float fy=fract(q.y),fx=(x-0.12)/0.76; float den=step(0.0,fx)*step(fx,1.0)*step(0.07,fy)*step(fy,0.93); float es=hash(vec2(floor(q.y*0.34),se)); vec3 ci=es<0.25?vec3(0.95,0.62,0.30):es<0.5?vec3(0.30,0.55,0.85):es<0.75?vec3(0.75,0.45,0.85):vec3(0.85,0.82,0.70); vec3 su=ci.zxy*0.35; float ho=0.42+0.16*hash(vec2(floor(q.y*0.34),se+3.0)); vec3 im=mix(su,ci,smoothstep(ho-0.05,ho+0.05,fx)); float ox=0.5+0.28*sin(k.x*0.45+se*9.0); im=mix(im,su*0.25,smoothstep(0.16,0.12,length(vec2((fy-ox)*1.2,(fx-ho-0.08)*1.0)))); c=mix(vec3(0.030,0.016,0.024),im,den*(1.0-lej*0.4)); tra=0.25+0.65*den; }
  else if(tp==3){ float x=abs(u.x-0.5)*2.0; float bo=0.62+0.22*sin(u.y*17.0+se*20.0)+0.16*sin(u.y*41.0+se*9.0); bo*=smoothstep(1.04,0.80,u.y); if(x>bo) discard; c=mix(vC1,vC2,smoothstep(0.2,1.0,u.y)*0.7+0.3*r.r)*(0.65+0.5*r.g+0.35*smoothstep(0.16,0.02,x)); tra=0.65; }
  else if(tp==4){ vec2 g=floor(q*12.0)/12.0; vec2 a=fract(g)-0.5; float ro=abs(a.x)+abs(a.y); float fr=abs(fract(q.y*0.5)-0.5)*2.0; float zz=abs(fract(g.x*2.0+0.25)-0.5)*0.5+fract(g.y*2.0); c=mix(vC1,vC2,step(0.30,ro)*step(ro,0.43)+step(ro,0.12)); c=mix(c,mix(vC2,vec3(0.85,0.60,0.25),0.55),step(0.82,fr)*step(0.5,fract(zz*2.0))); c*=0.82+0.22*step(0.5,fract(q.y*48.0))*(1.0-lej); tra=0.18; }
  else if(tp==5){ vec2 a=abs(fract(vec2(q.x+q.y,q.x-q.y))-0.5); float l=min(a.x,a.y); if(l>0.10+lej*0.5) discard; tra=0.2; }
  else if(tp==6){ if(abs(u.x-0.5)>0.5*(1.0-u.y)+0.004) discard; c=mix(vC1,vC2,step(0.55,fract(q.y+0.25))); tra=0.55; }
  else if(tp==7){ vec2 k=floor(q),f=fract(q); float h=hash(k+se*7.0); c=mix(vC1,vC2,h); c=mix(c,c.gbr,step(0.72,h)*0.5); if(fract(h*7.0)>0.55) c*=0.75+0.35*step(0.5,fract((f.x+f.y*(h>0.5?1.0:-1.0))*4.0)); float co=min(min(f.x,1.0-f.x),min(f.y,1.0-f.y)); c*=0.72+0.28*smoothstep(0.02,0.05+lej,co); tra=0.3; }
  float tr=0.5+0.5*sin(q.x*220.0)*sin(q.y*220.0); c*=(0.86+0.22*r.r)*(1.0-0.14*tr*(1.0-smoothstep(0.0,0.012,max(aw.x,aw.y))));
  vec3 N=normalize(vN),V=normalize(uCam-vP); if(dot(N,V)<0.0) N=-N; float so=${gS}*vL.w; vec3 L=mix(uAmbSuelo,uAmbCielo,N.y*0.5+0.5)*(0.25+0.75*vL.w); float nl=dot(N,uSolDir); L+=uSolColor*so*(max(nl,0.0)*(1.0-tra*0.4)+max(-nl,0.0)*tra+tra*0.10); L+=vL.rgb*${gL}; L+=(luzViva(vP,N)+luzViva(vP,-N)*tra)+linterna(vP,N);
  gl_FragColor=vec4(clamp(niebla(c*L,vP),0.0,48.0),1.0); }`;

export function nuevasTelas({ viento = [0.8, 0.35], fuerza = 1, lamparas = [], semilla = 'telas', grupoLampara = 'z', grupoSol = 'y' } = {}) {
  const A = { p: [], n: [], e: [], t: [], l: [], u: [], r: [], a: [], b: [] }, I = [], az = azarDe(semilla), W = V(viento[0], 0, viento[1]);
  const luz = (p, n, tra = 0.4) => { const s = [0, 0, 0]; for (const l of lamparas) { const dx = l.x - p.x, dy = l.y - p.y, dz = l.z - p.z, d2 = dx * dx + dy * dy + dz * dz, al = l.alcance || 6; if (d2 > al * al) continue; const d = Math.sqrt(d2), v = 1 - (d2 / (al * al)) ** 2, c = Math.abs((dx * n.x + dy * n.y + dz * n.z) / (d || 1)), f = l.fuerza * v * v / Math.max(d2, 0.05) * (0.25 + 0.75 * c) * 0.8, k = C(l.color); s[0] += k.r * f; s[1] += k.g * f; s[2] += k.b * f; } return s; };
  const T = {
    lamparas, get vacia() { return !I.length; },
    /** Un paño cualquiera: p(u, v) en reposo. `rep`: cuántas veces se repite el dibujo a lo ancho y a lo largo. */
    pano({ p, nu = 4, nv = 6, tipo = 'lisa', c1 = '#8f5fb0', c2 = '#e8dcc6', peso = 0.12, fase = az() * TAU, aparta = 0, cielo = 1, rep = [1, 1] }) {
      const o = A.p.length / 3, a = C(c1), b = C(c2), du = V(), dv = V(), n = V(), e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, q = p(u, v); du.subVectors(p(Math.min(1, u + e), v), p(Math.max(0, u - e), v)); dv.subVectors(p(u, Math.min(1, v + e)), p(u, Math.max(0, v - e))); n.crossVectors(du, dv).normalize(); dv.normalize(); if (!(n.lengthSq() > 0.5)) n.set(0, 1, 0); A.p.push(q.x, q.y, q.z); A.n.push(n.x, n.y, n.z); A.e.push(dv.x, dv.y, dv.z); A.t.push(typeof peso === 'function' ? peso(u, v) : peso, fase, TIPO[tipo], aparta); A.l.push(...luz(q, n), cielo); A.u.push(u, v); A.r.push(rep[0], rep[1]); A.a.push(a.r, a.g, a.b); A.b.push(b.r, b.g, b.b); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = o + j * (nu + 1) + i; I.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1); } return T;
    },
    /** Tira tendida entre los puntos de una curva (atada por los dos cabos): guirnaldas y película. Cuelga de su canto de arriba. */
    tira(pts, { ancho = 0.12, cae = V(0, -1, 0), peso = 0.10, rep = null, ...o } = {}) { const n = pts.length - 1, L = pts.slice(1).reduce((s, p, i) => s + p.distanceTo(pts[i]), 0), en = (v) => { const f = v * n, i = Math.min(n - 1, Math.floor(f)); return pts[i].clone().lerp(pts[i + 1], f - i); }, az0 = az() * 6; return T.pano({ p: (u, v) => en(v).addScaledVector(cae, u * ancho), nu: 1, nv: n, peso: (u, v) => peso * Math.sin(Math.PI * v) / Math.max(0.12, v * (0.35 + 0.65 * v)), rep: rep || [1, Math.round(L / (ancho * 0.9))], fase: az0, ...o }); },
    /** Banderín triangular o rectangular desde un mástil. */
    banderin(p, { largo = 1.2, alto = 0.5, dir = W, tipo = 'banderin', peso = 0.22, ...o } = {}) { const d = dir.clone().normalize(); return T.pano({ p: (u, v) => p.clone().addScaledVector(d, v * largo * 0.94).add(V(0, (0.5 - u) * alto - v * v * largo * 0.18, 0)), nu: 2, nv: 7, tipo, peso, rep: [1, 2], ...o }); },
    /** Cortina de algas en un hueco. `sitio`: { x, y, z, ry }, el centro del umbral con +Z atravesándolo. Se aparta al pasar. */
    cortina(sitio, { ancho = 1.6, alto = 2.4, tiras = 14, arco = true, largo = 0.86, colores = [['#3f5a30', '#7d8f4a'], ['#4f6b3c', '#93a05a'], ['#7a3350', '#b56a7c']], cielo = 0.4, tipo = 'alga', w0 = 0.05, w1 = 0.10, peso = 0.10, abre = 0 } = {}) { const c = Math.cos(sitio.ry || 0), s = Math.sin(sitio.ry || 0), pon = (x, y, z) => V(sitio.x + x * c + z * s, (sitio.y || 0) + y, sitio.z - x * s + z * c); for (let i = 0; i < tiras; i++) { const t = (i + 0.5) / tiras * 2 - 1, x = Math.sign(t) * (abre + (1 - abre) * Math.abs(t)) * ancho / 2 * 0.97, r = ancho / 2, y1 = arco ? alto - r + Math.sqrt(Math.max(0, r * r - x * x)) : alto, L = y1 * (largo - 0.22 * az()), z = (az() - 0.5) * 0.18, w = w0 + (w1 - w0) * az(), k = colores[Math.floor(az() * 0.999 * colores.length)], g = (az() - 0.5) * 0.9; T.pano({ p: (u, v) => pon(x + (u - 0.5) * w * Math.cos(g) * 1.6 + Math.sin(v * 4 + i) * 0.03, y1 + 0.05 - L * v, z + (u - 0.5) * w * Math.sin(g) * 1.6), nu: 1, nv: 5, tipo, c1: k[0], c2: k[1], peso, aparta: 1, cielo, rep: [w * 4, L * 2] }); } return T; },
    malla(S, { zona } = {}) {
      const g = new THREE.BufferGeometry(), at = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); at('position', A.p, 3); at('normal', A.n, 3); at('aEje', A.e, 3); at('aT', A.t, 4); at('aLuz', A.l, 4); at('aUv', A.u, 2); at('aRep', A.r, 2); at('aC1', A.a, 3); at('aC2', A.b, 3); g.setIndex(I); g.computeBoundingSphere(); g.boundingSphere.radius += 1;
      const u = { ...S.uniformes, uRuido: { value: ruidoComun() }, uViento: { value: new THREE.Vector2(...viento) }, uFuerza: { value: fuerza } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT(S.glsl), fragmentShader: FRAG(S.glsl, `uGrupos.${grupoLampara}`, `uGrupos.${grupoSol}`), uniforms: u, side: THREE.DoubleSide })); m.name = 'telas'; T.uniformes = u; T.triangulos = I.length / 3; return m;
    },
  }; return T;
}
