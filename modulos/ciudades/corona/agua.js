// El agua de la Corona: la gota del depósito, que hace de lente, y los chorros de las fuentes, que aquí caen despacio.
import * as THREE from 'three';
import { V, TAU, bola, tubo, disco, unir } from '../comun/formas.js';
import { ruidoComun, texturaRizos, alSalir } from '../comun/texturas.js';

/** La gota: una bola de vidrio llena hasta dos tercios. El rayo se tuerce al entrar, cruza el agua y sale por el otro lado, donde a veces está el sol. */
export function crearGota(S, { c, R, llena = 0.42 }) {
  const g = bola(R, R, R, 48, 32), u = { ...S.uniformes, uC: { value: c.clone() }, uR: { value: R }, uH: { value: llena * R }, uRuido: { value: ruidoComun() } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `varying vec3 vP; uniform vec3 uC; void main(){ vP=position+uC; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0); }`, fragmentShader: /* glsl */`
varying vec3 vP; uniform vec3 uC; uniform float uR,uH; uniform sampler2D uRuido;
${S.glsl}
float ola(vec2 p){ return uH+0.05*sin(p.x*1.1+uTiempo*0.9)+0.035*sin(p.y*1.7-uTiempo*0.7); }
void main(){ vec3 p=vP-uC,N=normalize(p),I=normalize(vP-uCam); float ci=max(-dot(N,I),0.0),F=1.0-ci; F*=F*F*F*F; F=0.03+0.90*F; float sol=uGrupos.y; vec3 T=refract(I,N,1.0/1.33); float t=max(-2.0*dot(T,N)*uR,0.0); vec3 X=p+T*t; float h0=ola(p.xz),h1=ola(X.xz); bool d0=p.y<h0,d1=X.y<h1;
  float ts=clamp((h0-p.y)/(abs(T.y)<1e-3?1e-3:T.y),0.0,t),largo=d0?(d1?t:ts):(d1?t-ts:0.0); vec3 S1=p+T*ts,O=normalize(refract(T,-normalize(X),1.33)+vec3(1e-5));
  // al fondo: el cielo negro y, si el rayo sale hacia él, el sol hecho una mancha
  float haz=max(dot(O,uSolDir),0.0),h2=haz*haz; h2*=h2; h2*=h2; float h3=h2*h2; h3*=h3; h3*=h3; vec3 fondo=vec3(0.020,0.014,0.045)+uSolColor*sol*(0.10*h2+2.6*h3);
  // dentro del agua: luz que se cuela en cortinas, burbujas y el verde que se hace azul
  vec3 M=p+T*t*0.5; float co=texture2D(uRuido,M.xz*0.09+vec2(uTiempo*0.006,M.y*0.05)).r,cor=0.55+0.9*smoothstep(0.35,0.75,co); float alza=0.5+0.5*clamp((M.y+uR*0.6)/(uR*1.2),0.0,1.0); vec3 abs3=exp(-largo*vec3(0.42,0.10,0.13)); float lum=1.0-exp(-largo*0.24); vec3 agua=mix(vec3(0.010,0.10,0.16),vec3(0.05,0.42,0.40),alza)*lum*cor*(sol*uSolColor*0.42+uAmbCielo*0.6+0.03);
  vec3 col=fondo*abs3+agua; float sup=(d0!=d1)?smoothstep(0.10,0.0,abs(ts-0.02)*0.0):0.0; float linea=exp(-abs(p.y-h0)*26.0)*(0.35+0.65*F); col+=vec3(0.55,0.95,0.90)*linea*(0.10+0.50*sol); if(d0!=d1&&ts>0.0&&ts<t){ float br=texture2D(uRuido,S1.xz*0.33+uTiempo*0.012).g; col+=vec3(0.45,0.85,0.85)*(0.03+0.22*sol)*smoothstep(0.52,0.80,br); }
  { vec2 b=vec2(atan(M.z,M.x)*3.4,M.y*1.05-uTiempo*0.16); vec2 i=floor(b),f=fract(b)-0.5; float r=texture2D(uRuido,(i+0.5)/97.0).r; vec2 o=(vec2(r,fract(r*17.0))-0.5)*0.7; float q=length(f-o),ra=0.05+0.09*fract(r*31.0); if(M.y<uH-0.2&&r>0.52) col+=vec3(0.6,1.0,0.95)*smoothstep(ra,ra*0.82,q)*smoothstep(ra*0.35,ra*0.95,q)*(0.05+0.25*sol)*lum; }
  vec3 Rf=reflect(I,N); float s=max(dot(Rf,uSolDir),0.0); s*=s; s*=s; s*=s; s*=s; s*=s; s*=s; s*=s; vec3 env=mix(vec3(0.16,0.09,0.14),vec3(0.02,0.018,0.05),smoothstep(-0.3,0.3,Rf.y))*(0.35+0.65*sol); col=col*(1.0-F)+env*F+uSolColor*sol*s*9.0; float al=clamp(max(F,(1.0-exp(-largo*0.55))*0.96)+0.05,0.0,1.0); gl_FragColor=vec4(clamp(niebla(col,vP),0.0,48.0),al); }` });
  const o = new THREE.Mesh(g, m); g.translate(0, 0, 0); g.boundingSphere = new THREE.Sphere(c.clone(), R); o.name = 'la gota'; o.renderOrder = 11; return o;
}

/** Los chorros: `L` = [{ x, z, y0, y1, dx, dz, vel }]. Caen en parábola con la gravedad de aquí y abren ondas en el pilón. */
export function crearChorros(S, L, { g = 3.63 } = {}) {
  const P = [], N = [], U = [], I = [], pinta = (q, n, u) => { P.push(q.x, q.y, q.z); N.push(n.x, n.y, n.z); U.push(...u); return P.length / 3 - 1; };
  L.forEach((c, k) => { const T = Math.sqrt(2 * (c.y0 - c.y1) / g), v = c.vel ?? 0.42, dx = c.dx || 0, dz = c.dz || 0, n = 16, l = 7, o = P.length / 3; for (let i = 0; i <= n; i++) { const t = i / n * T, q = V(c.x + dx * v * t, c.y0 - g * t * t / 2, c.z + dz * v * t), W = V(dz, 0, -dx).normalize(), D = V(dx * v, -g * t, dz * v).normalize(), B = V().crossVectors(D, W), r = 0.042 / Math.sqrt(1 + i / n * 1.6); for (let j = 0; j < l; j++) { const a = j / l * TAU, e = W.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); pinta(q.clone().addScaledVector(e, r), e, [j / l, t, k * 0.37, 0]); } } for (let i = 0; i < n; i++) for (let j = 0; j < l; j++) { const j1 = (j + 1) % l; I.push(o + i * l + j, o + i * l + j1, o + (i + 1) * l + j1, o + i * l + j, o + (i + 1) * l + j1, o + (i + 1) * l + j); }
    const f = V(c.x + dx * v * T, c.y1 + 0.006, c.z + dz * v * T), w = 0.62, b = P.length / 3; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, d]) => pinta(V(f.x + a * w, f.y, f.z + d * w), V(0, 1, 0), [a, d, k * 0.37, 1])); I.push(b, b + 2, b + 1, b, b + 3, b + 2); });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('aU', new THREE.Float32BufferAttribute(U, 4)); G.setIndex(I); G.computeBoundingSphere();
  const m = new THREE.ShaderMaterial({ uniforms: { ...S.uniformes, uRuido: { value: ruidoComun() }, uLuz: { value: new THREE.Color(0.5, 0.45, 0.5) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `attribute vec4 aU; varying vec4 vU; varying vec3 vP,vN; void main(){ vU=aU; vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }`, fragmentShader: /* glsl */`
varying vec4 vU; varying vec3 vP,vN; uniform sampler2D uRuido; uniform vec3 uLuz;
${S.glsl}
void main(){ vec3 col; float a; vec3 W=normalize(uCam-vP); if(vU.w<0.5){ vec3 N=normalize(vN); float f=1.0-abs(dot(N,W)),t=vU.y-uTiempo; float n=texture2D(uRuido,vec2(vU.x*0.5+vU.z,t*0.33)).r,m=texture2D(uRuido,vec2(vU.x+0.3,t*0.9+vU.z)).g; float b=smoothstep(0.52,0.80,n*0.6+m*0.5); a=0.16+0.55*f*f+0.35*b; col=uLuz*(0.25+1.5*f*f+1.9*b)*vec3(0.80,0.98,1.0); }
  else { float r=length(vU.xy),t=uTiempo; float o=0.0; for(int i=uCero;i<3;i++){ float k=fract(t*0.42+float(i)*0.333+vU.z); float d=(r-k*0.95)*26.0; o+=exp(-d*d)*(1.0-k)*0.8; } float e=smoothstep(0.17,0.0,r)*(0.5+0.5*texture2D(uRuido,vU.xy*1.3+t*0.6).r); float bo=smoothstep(1.0,0.7,r); a=(o*0.42+e*0.7)*bo; col=uLuz*(o*1.0+e*1.8)*bo*vec3(0.85,1.0,1.0); }
  gl_FragColor=vec4(clamp(niebla(col,vP)*step(0.001,a),0.0,48.0),clamp(a,0.0,0.92)); }` });
  const o = new THREE.Mesh(G, m); o.name = 'chorros'; o.renderOrder = 14; return o;
}

/** Hojas que caen de la bóveda, despacio y dando vueltas. `caja` = [[x0, y0, z0], [x1, y1, z1]]. */
export function crearHojasCaen(S, { caja, n = 70, colores = ['#e27ab0', '#b48af0', '#ffc07a'], az }) {
  const g = new THREE.InstancedBufferGeometry(), A = new Float32Array(n * 4), B = new Float32Array(n * 4); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.5, 0.26, 0.05, -0.05, 0, 0, 0.5, -0.26, 0.05, -0.05, 0, -0.02, 0], 3)); g.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]); const [a, b] = caja; for (let i = 0; i < n; i++) { A.set([a[0] + (b[0] - a[0]) * az(), az(), a[2] + (b[2] - a[2]) * az(), 0.13 + 0.10 * az()], i * 4); const c = new THREE.Color(colores[Math.floor(az() * colores.length)]); B.set([c.r, c.g, c.b, az()], i * 4); } g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...S.uniformes, uY: { value: new THREE.Vector2(a[1], b[1]) }, uLuz: { value: new THREE.Color(0.7, 0.6, 0.65) } }, vertexShader: /* glsl */`
attribute vec4 aA,aB; varying vec3 vP,vN; varying vec4 vC; uniform vec2 uY;
${S.glsl}
void main(){ float f=aB.w*6.2831853,alto=uY.y-uY.x,t=fract(aA.y+uTiempo*0.55/alto*(0.8+0.4*aB.w)),y=uY.y-alto*t; float w=uTiempo*(0.7+0.5*aB.w)+f,suelo=smoothstep(0.0,0.5,y-uY.x); vec3 a=vec3(0.9*sin(w)*suelo,0.0,0.9*sin(w)*suelo),p=position*aA.w; float cx=cos(a.x),sx=sin(a.x),cz=cos(a.z*0.8),sz=sin(a.z*0.8),cy=cos(w*0.35+f),sy=sin(w*0.35+f); vec3 n=vec3(0.0,1.0,0.0); p=vec3(p.x*cz-p.y*sz,p.x*sz+p.y*cz,p.z); p=vec3(p.x,p.y*cx-p.z*sx,p.y*sx+p.z*cx); p=vec3(p.x*cy+p.z*sy,p.y,-p.x*sy+p.z*cy); n=normalize(vec3(-sz,cz*cx,cz*sx)); float e=smoothstep(0.0,0.05,t)*smoothstep(1.0,0.97,t); vP=vec3(aA.x+0.55*cos(w)*suelo,y+0.02,aA.z+0.35*sin(w*0.8)*suelo)+p*e; vN=n; vC=vec4(aB.rgb,1.0); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0); }`, fragmentShader: /* glsl */`
varying vec3 vP,vN; varying vec4 vC; uniform vec3 uLuz;
${S.glsl}
void main(){ vec3 N=normalize(vN); float d=abs(dot(N,uSolDir)); vec3 L=uAmbCielo*0.7+uAmbSuelo*0.3+uSolColor*uGrupos.y*(0.06+0.22*d)+luzViva(vP,N)+0.05; gl_FragColor=vec4(clamp(niebla(vC.rgb*L,vP),0.0,48.0),1.0); }` });
  const o = new THREE.Mesh(g, m); o.name = 'hojas que caen'; o.frustumCulled = false; return o;
}

/**
 * Charco de agua clara: rizos que corren, el fondo que se ve al mirar hacia abajo y un anillo que se abre donde pisa el capitán.
 * `geo` va en medidas del mundo. Devuelve { objeto, actualizar(dt, pos, pisa) }.
 */
export function crearCharco(S, geo, { color = '#3f9aa0', tapa = 0.42, escala = 0.42, fuerza = 0.5, varas = 0 } = {}) {
  const ondas = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -99, 0)), u = { ...S.uniformes, uRizos: { value: texturaRizos() }, uColor: { value: new THREE.Color(color) }, uA: { value: new THREE.Vector4(tapa, escala, fuerza, varas) }, uOndas: { value: ondas } }; alSalir(S, u.uRizos.value);
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }', fragmentShader: /* glsl */`
varying vec3 vP; uniform sampler2D uRizos; uniform vec3 uColor; uniform vec4 uA,uOndas[4];
${S.glsl}
void main(){ vec3 W=normalize(uCam-vP); vec2 q=vP.xz*uA.y; float d=distance(uCam,vP),t=uTiempo; vec3 r=texture2D(uRizos,q+vec2(t*0.021,t*0.013)).rgb+texture2D(uRizos,q*1.73+vec2(-t*0.017,t*0.019)).rgb; vec2 n=(r.rg-1.0)*uA.z*smoothstep(26.0,4.0,d); float es=0.0;
  for(int i=uCero;i<4;i++){ vec4 o=uOndas[i]; vec2 e=vP.xz-o.xy; float l=length(e)+1e-4,a=t-o.z,f=(l-a*0.62)*17.0; float k=exp(-f*f*0.18)*exp(-a*1.5)*o.w*step(0.0,a); n+=e/l*cos(f)*k*0.55; es+=k*0.5; }
  vec3 N=normalize(vec3(n.x,1.0,n.y)); float c=max(dot(N,W),0.0),F=0.02+0.98*exp2(-8.5*c); vec3 R=reflect(-W,N); R.y=abs(R.y); float sol=uGrupos.y; vec3 env=mix(uAmbSuelo*0.35,uAmbCielo*0.35,smoothstep(0.0,0.7,R.y))*(0.25+0.75*sol); if(uA.w>0.0){ float g=abs(fract(atan(R.x,R.z)*uA.w*0.15915)-0.5); env+=vec3(0.42,0.46,0.38)*sol*smoothstep(0.045,0.02,g); }
  float s=max(dot(R,uSolDir),0.0); s*=s; s*=s; s*=s; s*=s; s*=s; s*=s; s*=s; vec3 brillo=uSolColor*sol*s*3.0; float a=uA.x*(0.55+0.45*exp2(-2.5*c)); vec3 cu=uColor*(uAmbCielo*0.5+uSolColor*sol*0.16+0.02+luzViva(vP,N)+linterna(vP,N)*0.4); gl_FragColor=vec4(clamp(niebla(cu*a+env*F+brillo*F*4.0+vec3(0.7,0.8,0.8)*es*0.10*(0.2+sol),vP),0.0,48.0),clamp(a+F*0.9,0.0,1.0)); }` });
  const o = new THREE.Mesh(geo, m); o.name = 'charco'; o.renderOrder = 11; let k = 0, x0 = 0, z0 = 0; return { objeto: o, uniformes: u, onda(x, z, w = 1) { ondas[k++ % 4].set(x, z, S.uniformes.uTiempo.value, w); }, actualizar(dt, p, dentro) { if (!dentro) return; if (Math.hypot(p.x - x0, p.z - z0) < 0.62) return; x0 = p.x; z0 = p.z; this.onda(p.x, p.z); S.sonido.golpe({ tipo: 'agua', en: p, fuerza: 0.22, hz: 0.9 + 0.3 * Math.sin(p.x * 9) }); } };
}

/** La ducha de las naves: gotas que caen abriéndose desde la alcachofa. `pon(k)` de 0 (cerrada) a 1. */
export function crearDucha(S, { x, z, y0, y1, r0, r1, n = 300, g = 3.63 }) {
  const A = new Float32Array(n * 4), az = S.azar('ducha'); for (let i = 0; i < n * 4; i++) A[i] = az(); const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); G.setIndex([0, 1, 2, 0, 2, 3]); G.setAttribute('aR', new THREE.InstancedBufferAttribute(A, 4)); G.instanceCount = n; G.boundingSphere = new THREE.Sphere(V(x, (y0 + y1) / 2, z), y0 - y1);
  const v = 1.4, T = (-v + Math.sqrt(v * v + 2 * g * (y0 - y1))) / g, u = { ...S.uniformes, uC: { value: new THREE.Vector4(x, y0, z, T) }, uD: { value: new THREE.Vector4(r0, r1, v, g) }, uK: { value: 0 } };
  const m = new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `attribute vec4 aR; uniform vec4 uC,uD; uniform float uK; varying vec2 vQ; varying vec3 vP; varying float vA;
${S.glsl}
void main(){ float f=fract(uTiempo/uC.w+aR.x),t=f*uC.w,a=aR.y*6.2831853+aR.w*0.7,r=sqrt(aR.z)*mix(uD.x,uD.y,f); vec3 p=vec3(uC.x+cos(a)*r,uC.y-uD.z*t-0.5*uD.w*t*t,uC.z+sin(a)*r); float largo=0.05+0.05*(uD.z+uD.w*t),d=distance(uCam,p); vec3 l=normalize(cross(vec3(0.0,1.0,0.0),uCam-p)); float w=max(0.0055+0.004*aR.w,d*0.0011); p+=l*position.x*w; p.y+=position.y*largo; vQ=position.xy; vP=p; vA=step(fract(aR.w*7.13),uK)*smoothstep(0.0,0.05,f); gl_Position=projectionMatrix*viewMatrix*vec4(mix(vec3(0.0,-9000.0,0.0),p,step(0.001,vA)),1.0); }`, fragmentShader: `varying vec2 vQ; varying vec3 vP; varying float vA;
${S.glsl}
void main(){ float b=(1.0-vQ.x*vQ.x)*smoothstep(0.0,0.25,vQ.y)*smoothstep(1.0,0.6,vQ.y)*vA; vec3 V0=normalize(vP-uCam); float s=max(dot(V0,uSolDir),0.0); s*=s; s*=s; vec3 c=vec3(0.75,0.88,1.0)*(uAmbCielo*0.35+uSolColor*uGrupos.y*(0.10+0.9*s*s)+luzViva(vP,vec3(0.0,1.0,0.0))*0.5+0.02); gl_FragColor=vec4(clamp(niebla(c,vP)*b,0.0,48.0),b*0.35); }` }));
  m.name = 'ducha'; m.renderOrder = 15; return { objeto: m, uniformes: u, pon(k) { u.uK.value = k; } };
}
