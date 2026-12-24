
/* ---------------------------------------------------------------------
   Clima: lluvia, nieve, ceniza, arena, esporas, luciérnagas… alrededor de
   la cámara (una llamada de dibujo por tipo, todo se mueve en la GPU),
   jirones de niebla y polvo, gotas que salpican y rayos ramificados.
   El tiempo cambia despacio: calma, temporal y otra vez calma.
   --------------------------------------------------------------------- */
const TIEMPOS = {
  calma:     { nombre: 'Despejado' },
  lluvia:    { nombre: 'Lluvia', aviso: 'Empieza a llover', lluvia: 0.7, nubes: 0.35, gris: 0.6, bruma: 0.75, vis: 1500, caida: 0.004, viento: 1.0 },
  tormenta:  { nombre: 'Tormenta', aviso: 'Se acerca una tormenta', lluvia: 1, nubes: 0.5, gris: 0.95, bruma: 1, vis: 850, caida: 0.004, viento: 1.7, rayos: 2.2, jirones: 0.25 },
  electrica: { nombre: 'Tormenta eléctrica', aviso: 'Tormenta eléctrica: el aire huele a chispa', nubes: 0.5, gris: 0.9, bruma: 0.6, vis: 1800, caida: 0.004, viento: 1.4, rayos: 2.8, chispas: 0.8 },
  nevada:    { nombre: 'Nevada', aviso: 'Está nevando', nieve: 0.8, nubes: 0.35, gris: 0.55, tinte: 0.25, color: 'nieve', bruma: 0.9, vis: 700, caida: 0.006, viento: 0.6 },
  ventisca:  { nombre: 'Ventisca', aviso: 'Se levanta una ventisca', nieve: 1, nubes: 0.45, gris: 0.6, tinte: 0.8, color: 'nieve', bruma: 1, vis: 105, caida: 0.016, viento: 2.2, jirones: 1 },
  arena:     { nombre: 'Tormenta de arena', aviso: 'Se acerca una tormenta de arena', arena: 1, gris: 0.35, tinte: 0.95, color: 'arena', bruma: 1, vis: 85, caida: 0.018, viento: 2.3, jirones: 1 },
  calima:    { nombre: 'Calima', aviso: 'La calima cubre el horizonte', polvo: 1, gris: 0.2, tinte: 0.6, color: 'arena', bruma: 1, vis: 420, caida: 0.010, viento: 0.5, jirones: 0.35 },
  niebla:    { nombre: 'Niebla', aviso: 'Baja la niebla', nubes: 0.15, gris: 0.5, tinte: 0.35, color: 'niebla', bruma: 1, vis: 115, caida: 0.028, viento: 0.2, jirones: 0.8 },
  ceniza:    { nombre: 'Lluvia de ceniza', aviso: 'Llueve ceniza', ceniza: 1, brasas: 0.7, nubes: 0.45, gris: 0.85, tinte: 0.45, color: 'ceniza', bruma: 1, vis: 420, caida: 0.007, viento: 0.9, rayos: 1.2, jirones: 0.5 },
  viento:    { nombre: 'Vendaval', aviso: 'Se levanta el viento', viento: 2.0, hojas: 1, polvo: 1, bruma: 0.5, vis: 1600, caida: 0.01, jirones: 0.2 },
  diamantes: { nombre: 'Lluvia de diamantes', aviso: 'Llueven diamantes', diamantes: 1, nubes: 0.2, gris: 0.3, bruma: 0.5, vis: 1600, caida: 0.004, viento: 0.7 },
};
const CAMPOS_TIEMPO = ['lluvia', 'nieve', 'ceniza', 'arena', 'polvo', 'brasas', 'chispas', 'hojas', 'diamantes', 'nubes', 'gris', 'tinte', 'bruma', 'viento', 'rayos', 'jirones'];

/** Qué tiempo puede hacer en este planeta, con pesos. */
function tiemposDe(P, campo) {
  const m = new Map(), pon = (t, p) => m.set(t, Math.max(m.get(t) || 0, p)), T = P.temperatura, A = P.densAtmo, hay = (x) => P.clima.includes(x), diam = P.estilo === 'diamante'; if (A < 0.18) return m;
  if (hay('lluvia')) pon(diam ? 'diamantes' : T < -8 && campo.liquido?.tipo !== 'agua' ? 'nevada' : 'lluvia', 3); if (hay('tormenta')) pon(campo.liquido?.tipo === 'agua' ? 'tormenta' : 'electrica', 3); if (hay('rayos')) pon(P.arq === 'volcan' ? 'ceniza' : campo.liquido?.tipo === 'agua' ? 'tormenta' : 'electrica', 2.4);
  if (hay('niebla')) pon('niebla', 2); if (hay('viento')) pon('viento', 2); if (hay('ventisca')) pon('ventisca', 3); if (hay('calima')) pon('calima', 3); if (hay('arena')) pon('arena', 3);
  if (!P.estilo && !m.size) {
    const agua = campo.liquido?.tipo === 'agua' && T > -6 && T < 95;
    if (P.arq === 'desierto') { pon('arena', 2); pon('calima', 1.4); pon('viento', 1); } else if (P.arq === 'volcan') { pon('ceniza', 3); pon('viento', 0.5); } else if (T < -6 && A > 0.22) { pon('nevada', 2.4); pon('ventisca', A > 0.4 ? 1.8 : 0.8); } else if (agua) { pon('lluvia', 2.4); pon('tormenta', 1.6); if (P.arq === 'pantano' || P.arq === 'hongos' || P.arq === 'vergel') pon('niebla', 1.2); } else if (P.arq === 'rocoso' && A > 0.25) { pon('calima', 1.2); pon('viento', 1); }
  }
  return m;
}

const GLSL_GOTA_V = /* glsl */`
attribute vec4 aS;attribute vec2 aQ;
uniform int uTipo;uniform float uT,uDia,uCant,uGris,uSea,uFuera,uPx;
uniform vec3 uCaja,uDesp,uVel,uCol,uCol2,uSunCol;uniform vec4 uF1,uF2;
varying vec2 vQ;varying vec4 vC;varying float vAd;varying float vH;varying vec3 vSpWorld;
void main(){
  vQ=aQ; float h1=fract(aS.w*7.13),h2=fract(aS.w*31.7),h3=fract(aS.w*117.3),v=0.75+0.5*h1; vH=h2; vec3 c=cameraPosition;
  vec3 p=aS.xyz*uCaja+uDesp*vec3(1.0,v,1.0)+uF1.z*vec3(sin(uT*uF1.w*(0.7+h1)+aS.x*40.0),0.6*cos(uT*uF1.w*(0.6+h2)+aS.y*50.0),cos(uT*uF1.w*(0.8+h3)+aS.z*45.0));
  vec3 r=mod(p-c+uCaja*0.5,uCaja)-uCaja*0.5; p=c+r; vec3 b=abs(r)/(uCaja*0.5); float lado=smoothstep(1.0,0.72,max(b.x,b.z)),a=lado*smoothstep(1.0,0.8,b.y);
  float en=spMapaBorde(p.xz),sue=max(spMapa(p.xz).x,uSea);
  if(uF2.x>0.5){ p.y=sue+0.12+aS.y*aS.y*uF2.y+uF1.z*0.35*(1.0+sin(uT*uF1.w*0.7+h2*30.0)); a=lado*en; }
  else a*=mix(1.0,smoothstep(-0.05,0.10,p.y-sue),en);
  a*=smoothstep(0.0,0.06,uCant-h3)*uFuera; float d=distance(p,c); a*=uTipo==0?smoothstep(0.6,2.6,d):smoothstep(0.30,1.1,d); vSpWorld=p;
  vec3 col=mix(uCol,uCol2,h1),luz=uHorizon*0.80+uZenith*0.30+uSunCol*uDia*0.55*(1.0-uGris);
  float par=mix(1.0,smoothstep(0.1,1.0,sin(uT*(1.3+3.0*h2)*(uTipo==5?2.4:1.0)+h1*40.0)),uF2.z); vAd=clamp(uF2.w*4.0,0.0,1.0);
  vec3 lam=spLampara(p,normalize(uLampPos-p),col)*1.4; vC=vec4(uF2.w>0.0?col*uF2.w*par*(0.45+0.75*uNight)+col*luz*0.25:col*luz+lam,a*(uF2.w>0.0?max(par,0.12):1.0));
  float t0=uF1.x*(0.6+0.8*h2),ta=max(t0,d*uPx); vC.a*=min(1.0,0.35+0.65*t0/ta);
  if(vC.a<0.004){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
  vec3 A=(viewMatrix*vec4(p,1.0)).xyz;
  if(uTipo<=1&&uF1.y>0.0){ vec3 B=(viewMatrix*vec4(p-uVel*vec3(1.0,v,1.0)*uF1.y,1.0)).xyz; vec2 di=B.xy/max(-B.z,0.1)-A.xy/max(-A.z,0.1); di/=max(length(di),1e-5); A=mix(A,B,aQ.y*0.5+0.5); A.xy+=vec2(di.y,-di.x)*aQ.x*ta+(uTipo==1?di*aQ.y*ta:vec2(0.0)); }
  else if(uTipo==3){ float g=uT*(1.0+2.0*h1)+h2*20.0,cg=cos(g),sg=sin(g); vec2 q=aQ*vec2(0.25+0.75*abs(cos(uT*(1.7+h3)+h1*9.0)),1.0); A.xy+=vec2(q.x*cg-q.y*sg,q.x*sg+q.y*cg)*ta; }
  else A.xy+=aQ*ta*(uTipo==5?2.6:1.0);
  gl_Position=projectionMatrix*vec4(A,1.0);
}`;
const GLSL_GOTA_F = /* glsl */`
uniform int uTipo;uniform float uT,uAlfa;varying vec2 vQ;varying vec4 vC;varying float vAd;varying float vH;varying vec3 vSpWorld;
void main(){
  float r=length(vQ),a;vec3 c=vC.rgb;
  if(uTipo==0)a=pow(max(1.0-vQ.x*vQ.x,0.0),1.5)*smoothstep(1.0,0.2,abs(vQ.y));
  else if(uTipo==1)a=smoothstep(1.0,0.25,r);
  else if(uTipo==2){ a=exp(-r*r*9.0)+exp(-r*r*2.6)*0.22-0.02; }
  else if(uTipo==3){ float w=0.55*(1.0-vQ.y*vQ.y); a=smoothstep(w,w-0.08,abs(vQ.x)); c*=0.8+0.4*smoothstep(0.02,0.07,abs(vQ.x)); }
  else if(uTipo==4){ float an=atan(vQ.y,vQ.x); a=smoothstep(0.62,0.93,r)*smoothstep(1.0,0.95,r)*0.75+smoothstep(0.22,0.05,length(vQ-vec2(-0.35,0.4)))*0.9+smoothstep(1.0,0.9,r)*0.05; c*=0.55+0.75*(0.5+0.5*cos(6.2831*(r*1.6+an*0.25+uT*0.12+vH)+vec3(0.0,2.1,4.2))); }
  else { float x=abs(vQ.x),y=abs(vQ.y),ro=smoothstep(0.30,0.24,x+y*0.75); a=ro+exp(-(x*y)*160.0)*exp(-r*4.2)*0.8; c=mix(c,c*3.2,exp(-r*7.0)); }
  a*=vC.a*uAlfa; if(a<0.004)discard;
  gl_FragColor=vec4(mix(spAtmo(c,vSpWorld),c,vAd),1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.0-vAd));
}`;
const GLSL_JIRON_V = /* glsl */`
attribute vec4 aS;attribute vec2 aQ;uniform float uT,uCant,uSea,uFuera;uniform vec3 uCaja,uDesp;uniform vec3 uTam;
varying vec2 vQ;varying float vA;varying float vSue;varying vec3 vSpWorld;varying float vH;
void main(){
  float h1=fract(aS.w*7.13),h2=fract(aS.w*31.7),h3=fract(aS.w*117.3); vec3 c=cameraPosition,p=aS.xyz*uCaja+uDesp*(0.75+0.5*h1); vec2 r=mod(p.xz-c.xz+uCaja.xz*0.5,uCaja.xz)-uCaja.xz*0.5; p.xz=c.xz+r; vec2 b=abs(r)/(uCaja.xz*0.5);
  float en=spMapaBorde(p.xz),sue=mix(c.y-1.7,max(spMapa(p.xz).x,uSea),en); vSue=sue; p.y=sue+uTam.z*(0.10+0.9*aS.y*aS.y); float ta=mix(uTam.x,uTam.y,h2),g=(h3-0.5)*2.0+sin(uT*0.05+h1*30.0)*0.4; vec2 q=vec2(aQ.x*cos(g)-aQ.y*sin(g)*0.6,aQ.x*sin(g)*0.6+aQ.y*cos(g)*0.62);
  vec4 mv=viewMatrix*vec4(p,1.0); mv.xy+=q*ta; vA=smoothstep(1.0,0.65,max(b.x,b.y))*smoothstep(2.0,8.0,-mv.z)*smoothstep(0.0,0.1,uCant-h3*0.9)*uFuera; vQ=aQ; vH=h1; vSpWorld=(vec4(mv.xyz-viewMatrix[3].xyz,0.0)*viewMatrix).xyz; if(vA<0.004){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; } gl_Position=projectionMatrix*mv;
}`;
const GLSL_JIRON_F = /* glsl */`
uniform float uT,uAlfa,uDia,uGris;uniform vec3 uTinte,uSunCol;uniform sampler2D uTexN;varying vec2 vQ;varying float vA;varying float vSue;varying vec3 vSpWorld;varying float vH;
void main(){ float r=length(vQ),n=texture2D(uTexN,vQ*0.16+vH*7.0+uT*0.010).r,n2=texture2D(uTexN,vQ*0.42+vH*3.0-uT*0.021).a; float a=smoothstep(1.0,0.15,r)*smoothstep(0.34,0.74,n*0.6+n2*0.5)*vA*smoothstep(-0.1,1.5,vSpWorld.y-vSue)*uAlfa; if(a<0.004)discard; vec3 c=mix(uHorizon*1.05,uTinte*(uHorizon*0.9+uSunCol*uDia*0.35*(1.0-uGris)+0.012),0.6); gl_FragColor=vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const GLSL_SALPICA_V = /* glsl */`
attribute vec4 aS;attribute vec2 aQ;uniform float uT,uCant,uSea,uFuera;varying vec2 vQ;varying float vA;varying float vF;varying vec3 vSpWorld;
float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){
  float per=0.32+0.4*aS.w,f=uT/per+aS.z*17.0,k=floor(f); vF=fract(f); vec2 base=vec2(hs(vec2(aS.x*91.0,mod(k,977.0))),hs(vec2(aS.y*83.0,mod(k,983.0)))); vec2 caja=vec2(22.0); vec2 r=mod(base*caja-cameraPosition.xz+caja*0.5,caja)-caja*0.5; vec2 q=cameraPosition.xz+r;
  float e=0.35,h=max(spMapa(q).x,uSea); vec3 n=normalize(vec3(max(spMapa(q-vec2(e,0.0)).x,uSea)-max(spMapa(q+vec2(e,0.0)).x,uSea),2.0*e,max(spMapa(q-vec2(0.0,e)).x,uSea)-max(spMapa(q+vec2(0.0,e)).x,uSea))); vec3 t=normalize(cross(n,vec3(0.0,0.0,1.0))),b=cross(n,t); float ag=step(h,uSea+0.01);
  float ta=(0.03+0.10*vF)*(0.7+0.6*aS.w)*mix(1.0,1.9,ag); vec3 p=vec3(q.x,h,q.y)+n*0.025+(t*aQ.x+b*aQ.y)*ta; vA=step(aS.z,uCant)*(1.0-vF)*smoothstep(1.0,0.7,length(r)/11.0)*spMapaBorde(q)*uFuera; vQ=aQ; vSpWorld=p; if(vA<0.01){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; } gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);
}`;
const GLSL_SALPICA_F = /* glsl */`
uniform float uDia;uniform vec3 uSunCol;varying vec2 vQ;varying float vA;varying float vF;varying vec3 vSpWorld;
void main(){ float r=length(vQ),a=(smoothstep(0.62,0.85,r)*smoothstep(1.0,0.88,r)+smoothstep(0.35,0.0,r)*(1.0-vF)*(1.0-vF)*0.9)*vA*0.5; if(a<0.01)discard; vec3 c=uHorizon*1.15+uSunCol*uDia*0.12+spLampara(vSpWorld,vec3(0.0,1.0,0.0),vec3(0.5)); gl_FragColor=vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const GLSL_RAYO_V = /* glsl */`
attribute vec4 aA;attribute vec4 aB;attribute vec3 aC;attribute vec2 aQ;uniform vec3 uO;uniform float uAncho,uCurv;varying float vX;varying float vT;varying float vR;varying vec3 vSpWorld;
void main(){ vec3 a=aA.xyz+uO,b=aB.xyz+uO; vec2 da=a.xz-cameraPosition.xz,db=b.xz-cameraPosition.xz; a.y-=dot(da,da)*uCurv; b.y-=dot(db,db)*uCurv; vec3 A=(viewMatrix*vec4(a,1.0)).xyz,B=(viewMatrix*vec4(b,1.0)).xyz; vec2 di=B.xy/max(-B.z,1.0)-A.xy/max(-A.z,1.0); float l=length(di); di=l>1e-6?di/l:vec2(0.0,1.0); float u=aQ.y*0.5+0.5; vec3 q=mix(A,B,u); float w=mix(aA.w,aB.w,u)*uAncho*max(-q.z,1.0); q.xy+=(vec2(-di.y,di.x)*aQ.x*5.0+di*aQ.y*0.45)*w; vX=aQ.x; vT=mix(aC.x,aC.y,u); vR=aC.z; vSpWorld=mix(a,b,u); gl_Position=projectionMatrix*vec4(q,1.0); if(A.z>-1.0||B.z>-1.0)gl_Position=vec4(2.0,2.0,2.0,1.0); }`;
const GLSL_RAYO_F = /* glsl */`
uniform vec3 uCol;uniform vec4 uE;varying float vX;varying float vT;varying float vR;varying vec3 vSpWorld;
void main(){ if(vT>uE.z)discard; float x=abs(vX),I=mix(uE.x,uE.y,step(0.5,vR))*(1.0-0.45*step(1.5,vR)); I+=uE.w*smoothstep(0.16,0.0,uE.z-vT); vec3 d; float f=spFog(vSpWorld,d); vec3 c=(mix(uCol,vec3(1.0),0.65)*smoothstep(0.24,0.06,x)*7.0+uCol*(exp(-x*x*16.0)*0.9+exp(-x*x*4.0)*0.16))*I*(1.0-f*0.82); if(max(c.r,c.b)<0.012)discard; gl_FragColor=vec4(c,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function crearParticulas(P, U, campo, Q, mapa) {
  if (P.densAtmo < 0.12) return null;
  const grupo = new THREE.Group(); grupo.name = 'sp-clima'; const rng = makeRng(P.seed, 'clima'), basura = [], menu = tiemposDe(P, campo), K = Q.particulas, ladoMapa = Q.mapa * campo.pasoFino * 0.94, g = Math.sqrt(clamp(P.gravedad, 0.15, 3));
  const colores = { nieve: P.pal.hielo.clone().lerp(new THREE.Color(0.86, 0.90, 1.0), 0.6), arena: P.pal.tierra[1].clone().lerp(P.pal.tierra[2], 0.35).multiplyScalar(1.7), ceniza: new THREE.Color(0.30, 0.27, 0.27), niebla: P.niebla.color ? P.niebla.color.clone() : new THREE.Color(0.78, 0.80, 0.86) }; { const m = Math.max(colores.arena.r, colores.arena.g, colores.arena.b); if (m > 0.95) colores.arena.multiplyScalar(0.95 / m); }
  const comunes = { ...U, ...mapa.uniforms, uSea: { value: campo.liquido ? 0 : -1e5 }, uFuera: { value: 1 }, uGris: { value: 0 }, px: 0.0013 }; const quad = new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]);
  const { px: _px, ...soloU } = comunes;
  const vVel = V3(), pars = GLSL_ATMO;
  function malla(N, vert, frag, uniforms, semilla, extra = {}) { // un cuadrado repetido N veces con cuatro números al azar por copia
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); geo.setAttribute('aQ', new THREE.BufferAttribute(quad, 2)); geo.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(N * 4), r = makeRng(P.seed, semilla); for (let i = 0; i < s.length; i++) s[i] = r(); geo.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); geo.instanceCount = N;
    const mat = new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, vertexShader: GLSL_MAPA + pars + GLSL_LAMPARA + vert, fragmentShader: pars + GLSL_LAMPARA + frag, ...extra }); const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 7; grupo.add(mesh); basura.push(geo, mat); return mesh;
  }
  /* --- tipos de partícula --- */
  const F = P.florCol, C3 = (r, g2, b) => new THREE.Color(r, g2, b), blanco = C3(0.9, 0.95, 1);
  // tipo de dibujo, cantidad, caja, tamaño, exposición, vaivén y su ritmo, a ras de suelo y altura, parpadeo, brillo propio, alfa, caída (m/s), cuánto le puede el viento, colores
  const CLASES = {
    lluvia: { t: 0, n: 6200, caja: [30, 18, 30], tam: 0.0075, exp: 0.05, vai: [0, 0], alfa: 0.55, cae: 10.5 * g, vto: 1, c: [C3(1.5, 1.7, 2.0), C3(1.9, 2.0, 2.2)] },
    diamantes: { t: 5, n: 1500, caja: [34, 20, 34], tam: 0.022, exp: 0, vai: [0, 0], parp: 0.8, luz: 1.5, alfa: 1, cae: 6.5 * g, vto: 0.6, c: [C3(0.7, 0.9, 1), C3(1, 0.85, 0.95)] },
    nieve: { t: 1, n: 6800, caja: [30, 17, 30], tam: 0.021, exp: 0.012, vai: [0.32, 0.8], alfa: 0.95, cae: 1.15 * g, vto: 0.8, c: [C3(1.55, 1.6, 1.7), C3(1.8, 1.8, 1.85)] },
    ceniza: { t: 1, n: 2600, caja: [36, 20, 36], tam: 0.018, exp: 0, vai: [0.5, 0.6], alfa: 0.85, cae: 0.6 * g, vto: 0.6, c: [C3(0.10, 0.09, 0.10), C3(0.26, 0.24, 0.24)] },
    arena: { t: 0, n: 4800, caja: [30, 11, 30], tam: 0.008, exp: 0.04, vai: [0.4, 1.3], alfa: 0.62, cae: 0.5, vto: 1.15, c: [colores.arena.clone().multiplyScalar(2.1), colores.arena.clone().multiplyScalar(0.45)] },
    polvo: { t: 1, n: 900, caja: [22, 11, 22], tam: 0.009, exp: 0, vai: [0.7, 0.28], alfa: 0.42, cae: 0.03, vto: 0.35, c: [colores.arena.clone().multiplyScalar(1.8), C3(1.5, 1.5, 1.5)] },
    polen: { t: 2, n: 520, caja: [24, 11, 24], tam: 0.020, exp: 0, vai: [0.9, 0.3], luz: 0.35, parp: 0.3, alfa: 0.9, cae: 0.05, vto: 0.3, c: [F.flor[0].clone().lerp(C3(1, 0.9, 0.5), 0.5), C3(1, 0.95, 0.7)] },
    esporas: { t: 2, n: 800, caja: [30, 14, 30], tam: 0.034, exp: 0, vai: [1.1, 0.22], luz: 0.75, parp: 0.35, alfa: 0.9, cae: -0.07, vto: 0.25, c: [F.luz, F.luz2] },
    luciernagas: { t: 2, n: 380, caja: [38, 10, 38], tam: 0.05, exp: 0, vai: [1.5, 0.5], ras: 3.4, luz: 3.6, parp: 1, alfa: 1, cae: 0, vto: 0, noche: 1, c: [F.luz.clone().lerp(C3(0.9, 1, 0.4), 0.4), F.luz2] },
    chispas: { t: 2, n: 420, caja: [28, 13, 28], tam: 0.016, exp: 0, vai: [0.5, 2.0], luz: 2.8, parp: 0.95, alfa: 1, cae: -0.45, vto: 0.4, c: [F.luz, C3(0.85, 0.8, 1)] },
    brasas: { t: 2, n: 700, caja: [34, 16, 34], tam: 0.017, exp: 0, vai: [0.7, 1.1], luz: 3.4, parp: 0.5, alfa: 1, cae: -0.9, vto: 0.5, c: [C3(1, 0.30, 0.05), C3(1, 0.55, 0.12)] },
    burbujas: { t: 4, n: 170, caja: [30, 14, 30], tam: 0.085, exp: 0, vai: [0.5, 0.6], alfa: 0.75, cae: -0.32, vto: 0.35, c: [blanco, C3(1, 0.92, 0.98)] },
    hojas: { t: 3, n: 260, caja: [34, 16, 34], tam: 0.055, exp: 0, vai: [0.8, 0.9], alfa: 1, cae: 0.75 * g, vto: 0.9, c: P.estilo === 'papel' ? [C3(0.9, 0.5, 0.45), C3(0.5, 0.7, 0.9)] : [F.hoja[1], F.flor[1]] },
  };
  const base = {}; for (const p of P.particulas) if (CLASES[p]) base[p] = { nieve: 0.45, lluvia: 0.5, ceniza: 0.5, arena: 0.10, hojas: 0.55, polvo: 0.6 }[p] ?? 0.85; if (P.estilo === 'diamante') { delete base.nieve; base.diamantes = 0.25; }
  if (!P.estilo && P.biolum >= 0.3 && P.flora.densidad > 0.5 && !base.luciernagas) base.luciernagas = 0.5; const usa = new Set(Object.keys(base)); for (const t of menu.keys()) for (const c of Object.keys(CLASES)) if (TIEMPOS[t][c]) usa.add(c); if (!P.flora.tipos.length) usa.delete('hojas');
  const sistemas = [];
  for (const id of usa) {
    const c = CLASES[id], N = Math.max(40, Math.round(c.n * K)), caja = c.caja.slice(); if (c.ras) caja[0] = caja[2] = Math.min(caja[0], ladoMapa);
    const u = { ...soloU, uTipo: { value: c.t }, uCaja: { value: V3(...caja) }, uDesp: { value: V3(rng() * 50, rng() * 50, rng() * 50) }, uVel: { value: V3() }, uCant: { value: 0 }, uCol: { value: c.c[0] }, uCol2: { value: c.c[1] }, uF1: { value: new THREE.Vector4(c.tam, c.exp, c.vai[0], c.vai[1]) }, uF2: { value: new THREE.Vector4(c.ras ? 1 : 0, c.ras || 0, c.parp || 0, c.luz || 0) }, uAlfa: { value: c.alfa }, uPx: { value: 0.001 } };
    const mesh = malla(N, GLSL_GOTA_V, GLSL_GOTA_F, u, 'gotas-' + id, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation }); sistemas.push({ id, c, u, mesh, base: base[id] || 0 });
  }
  let jirones = null, salpica = null;
  if ([...menu.keys()].some((t) => TIEMPOS[t].jirones)) { const u = { ...soloU, uCaja: { value: V3(84, 1, 84) }, uDesp: { value: V3() }, uTam: { value: V3(6, 13, 4.5) }, uCant: { value: 0 }, uAlfa: { value: 0.30 }, uTinte: { value: colores.niebla.clone() } }; jirones = { u, mesh: malla(Math.max(10, Math.round(46 * K)), GLSL_JIRON_V, GLSL_JIRON_F, u, 'jirones') }; }
  if (usa.has('lluvia')) { const u = { ...soloU, uCant: { value: 0 } }; salpica = { u, mesh: malla(Math.round(620 * K), GLSL_SALPICA_V, GLSL_SALPICA_F, u, 'salpica', { side: THREE.DoubleSide }) }; salpica.mesh.renderOrder = 6; }
  const rayos = [...menu.keys()].some((t) => TIEMPOS[t].rayos) || P.cielo.rayos > 0 ? crearRayos(P, U, campo, Q, grupo, basura) : null;

  /* --- el tiempo que hace --- */
  const v = Object.fromEntries(CAMPOS_TIEMPO.map((c) => [c, 0])); v.viento = 0.5; const bruma = { k: 0, vis: 1500, caida: 0.004, suelo: 0 }, tinte = { c: colores.niebla.clone(), k: 0 }; let ahora = 'calma', reloj = 24 + rng() * 40, fijo = false, avisar = null, mojado = 0, cobijo = 1;
  const elegir = () => { let s = 0; for (const p of menu.values()) s += p; let q = rng() * s; for (const [t, p] of menu) if ((q -= p) <= 0) return t; return 'calma'; };
  function poner(t, avisa = true) { if (!TIEMPOS[t] || t === ahora) return; const antes = ahora; ahora = t; if (avisa) avisar?.(t === 'calma' ? { tipo: t, texto: { lluvia: 'Deja de llover', tormenta: 'La tormenta se aleja', electrica: 'La tormenta se aleja', nevada: 'Deja de nevar', ventisca: 'La ventisca amaina', arena: 'La tormenta de arena pasa', ceniza: 'La ceniza deja de caer', niebla: 'La niebla se levanta', diamantes: 'Dejan de caer diamantes' }[antes] || 'El tiempo se calma' } : { tipo: t, texto: TIEMPOS[t].aviso }); }
  const explicito = P.clima.length > 0; if (menu.size && (P.clima.includes('tormenta') || (explicito && rng.chance(0.55)) || rng.chance(0.18))) { ahora = elegir(); reloj = 70 + rng() * 60; const o = TIEMPOS[ahora]; for (const c of CAMPOS_TIEMPO) v[c] = (o[c] || 0) || (c === 'viento' ? 0.5 : 0); bruma.k = o.bruma || 0; bruma.vis = o.vis || 1500; bruma.caida = o.caida || 0.004; mojado = o.lluvia ? 0.8 : 0; if (o.color) tinte.c.copy(colores[o.color]); }
  const extra = { niebla: 1, nubes: 0, gris: 0, bruma, tinte, rayos: 0, onRayo: null }, estado = { tipo: ahora, lluvia: 0, nieve: 0, arena: 0, viento: 0.5, tormenta: 0 };

  function update(cam, dt, ec, fuera = 1) {
    if (dt > 0) {
      if (menu.size && !fijo && (reloj -= dt) < 0) { if (ahora === 'calma') { poner(elegir()); reloj = 60 + rng() * 60; } else { poner('calma'); reloj = 55 + rng() * 110; } }
      const o = TIEMPOS[ahora], k = damp(0.16, dt), kr = damp(0.35, dt);
      for (const c of CAMPOS_TIEMPO) { if (c === 'bruma') continue; const q = c === 'viento' ? o.viento ?? 0.5 : o[c] || 0; v[c] = Math.abs(q - v[c]) < 0.003 ? q : lerp(v[c], q, c === 'nubes' || c === 'gris' || c === 'viento' ? kr : k); }
      bruma.k = lerp(bruma.k, o.bruma || 0, k); if (o.vis) { bruma.vis = 1 / lerp(1 / bruma.vis, 1 / o.vis, k); bruma.caida = lerp(bruma.caida, o.caida, k); } if (o.color) tinte.c.lerp(colores[o.color], tinte.k < 0.05 ? 1 : k);
      mojado = clamp(mojado + (v.lluvia > 0.12 ? v.lluvia * 0.07 : -0.010) * dt, 0, 1); bruma.suelo = lerp(bruma.suelo, P.arq === 'nubes' ? 0 : Math.max(0, campo.altura(cam.x, cam.z)), damp(0.7, dt)); cobijo = lerp(cobijo, fuera, damp(5, dt));
    }
    tinte.k = v.tinte * cobijo; U.uWindK.value = lerp(0.22, 1.25, clamp(v.viento / 2.2, 0, 1)); U.uMojado.value = mojado; U.uLluvia.value = v.lluvia; comunes.uFuera.value = cobijo; comunes.uGris.value = v.gris;
    const racha = 0.82 + 0.18 * Math.sin(U.uT.value * 0.45) + 0.12 * Math.sin(U.uT.value * 1.7), ms = (0.5 + 5.8 * v.viento) * racha, vx = campo.viento.x * ms, vz = campo.viento.z * ms;
    for (const s of sistemas) {
      const c = s.c; let q = Math.max(s.base * (s.id === 'nieve' || s.id === 'lluvia' ? 1 : 1 - v.gris * 0.3), v[s.id] || 0); if (c.noche) q *= smooth(0.35, 0.8, U.uNight.value) * (1 - v.lluvia); if (s.id === 'polen' || s.id === 'esporas') q *= 1 - v.lluvia * 0.8;
      s.u.uCant.value = q * 1.06; s.u.uPx.value = comunes.px * (c.t === 0 ? 0.62 : 0.95); s.mesh.visible = q > 0.01 && cobijo > 0.02; if (!s.mesh.visible) continue; vVel.set(vx * c.vto, -c.cae, vz * c.vto); s.u.uVel.value.copy(vVel); s.u.uDesp.value.addScaledVector(vVel, dt);
    }
    if (jirones) { jirones.mesh.visible = v.jirones > 0.02 && cobijo > 0.02; jirones.u.uCant.value = v.jirones; jirones.u.uTinte.value.copy(tinte.c); jirones.u.uAlfa.value = 0.16 + 0.22 * v.tinte; jirones.u.uDesp.value.x += vx * 0.85 * dt; jirones.u.uDesp.value.z += vz * 0.85 * dt; }
    if (salpica) { salpica.mesh.visible = v.lluvia > 0.05 && cobijo > 0.02; salpica.u.uCant.value = v.lluvia; }
    rayos?.update(dt, ec, cam);
    extra.nubes = v.nubes; extra.gris = v.gris; extra.rayos = v.rayos; estado.tipo = ahora; estado.nombre = TIEMPOS[ahora].nombre; estado.lluvia = v.lluvia * cobijo; estado.nieve = v.nieve; estado.arena = v.arena; estado.viento = v.viento; estado.cobijo = cobijo; estado.tormenta = v.rayos;
  }
  return {
    grupo, update, extra, estado, sistemas, set px(v2) { comunes.px = v2; }, tiempos: ['calma', ...menu.keys()], rayo: (k, cam) => rayos?.caer(k, cam), set avisar(f) { avisar = f; }, get mojado() { return mojado; },
    /** Fija el tiempo ('calma', 'tormenta'…) o lo deja otra vez a su aire (null). `ya` lo cambia de golpe. */
    fijar(t, ya) { fijo = t != null; if (t != null) poner(t, !ya); else reloj = 20; if (ya) { const o = TIEMPOS[ahora]; for (const c of CAMPOS_TIEMPO) v[c] = c === 'viento' ? o.viento ?? 0.5 : o[c] || 0; bruma.k = o.bruma || 0; if (o.vis) { bruma.vis = o.vis; bruma.caida = o.caida; } if (o.color) tinte.c.copy(colores[o.color]); mojado = o.lluvia ? 1 : 0; } },
    dispose() { for (const b of basura) b.dispose(); },
  };
}

/* --- rayos: descarga que baja quebrándose y ramificándose, con sus repeticiones --- */
function crearRayos(P, U, campo, Q, grupo, basura) {
  const MAX = 860, col = new THREE.Color(0.72, 0.62, 1).lerp(P.florCol.luz, 0.18), lista = [];
  for (let i = 0; i < 3; i++) {
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); geo.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    const aA = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), aB = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), aC = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); for (const a of [aA, aB, aC]) a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aA', aA); geo.setAttribute('aB', aB); geo.setAttribute('aC', aC); geo.instanceCount = 0;
    const u = { ...U, uO: { value: V3() }, uCol: { value: col }, uAncho: { value: 0.0011 }, uE: { value: new THREE.Vector4(0, 0, 0, 0) } }; const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: GLSL_RAYO_V, fragmentShader: GLSL_ATMO + GLSL_RAYO_F, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 3; grupo.add(mesh); basura.push(geo, mat); lista.push({ geo, aA, aB, aC, u, mesh, n: 0, t: 9, golpes: [] });
  }
  const _d = V3(), _e = V3();
  function quebrar(a, b, niveles, amp) { // desplaza puntos medios, cada vez menos
    let q = [a, b], k = a.distanceTo(b) * amp; for (let n = 0; n < niveles; n++) { const s = [q[0]]; for (let i = 1; i < q.length; i++) { const m = q[i - 1].clone().add(q[i]).multiplyScalar(0.5); m.x += (Math.random() - 0.5) * 2 * k; m.y += (Math.random() - 0.5) * k * 0.7; m.z += (Math.random() - 0.5) * 2 * k; s.push(m, q[i]); } q = s; k *= 0.54; } return q;
  }
  function tramo(R, q, w0, w1, t0, t1, nivel) { for (let i = 1; i < q.length && R.n < MAX; i++) { const a = q[i - 1], b = q[i], u0 = (i - 1) / (q.length - 1), u1 = i / (q.length - 1), n = R.n++; R.aA.setXYZW(n, a.x, a.y, a.z, lerp(w0, w1, u0)); R.aB.setXYZW(n, b.x, b.y, b.z, lerp(w0, w1, u1)); R.aC.setXYZ(n, lerp(t0, t1, u0), lerp(t0, t1, u1), nivel); } }
  function rama(R, o, dir, largo, w, t0, nivel) {
    const f = o.clone().addScaledVector(dir, largo), q = quebrar(o, f, nivel === 1 ? 5 : 3, 0.11), t1 = Math.min(1, t0 + 0.35 * largo / 900); tramo(R, q, w, w * 0.18, t0, t1, nivel);
    if (nivel < 2) for (let k = 0; k < 2; k++) { const i = Math.floor(lerp(0.2, 0.75, Math.random()) * (q.length - 1)); _d.copy(dir); const an = (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.6), x = _d.x * Math.cos(an) - _d.y * Math.sin(an), y = _d.x * Math.sin(an) + _d.y * Math.cos(an); rama(R, q[i], V3(x, Math.min(y, -0.15), _d.z + (Math.random() - 0.5) * 0.7).normalize(), largo * lerp(0.25, 0.5, Math.random()), w * 0.5, lerp(t0, t1, i / (q.length - 1)), 2); }
  }
  /** Cae un rayo en la dirección y a la distancia que marca el cielo. */
  function caer(k, cam) {
    const R = lista.reduce((a, b) => (b.t > a.t ? b : a)), dist = Math.min(k.dist, Q.vista * 0.72), x = cam.x + Math.cos(k.ang) * dist, z = cam.z + Math.sin(k.ang) * dist, s = P.arq === 'nubes' ? -400 : Math.max(campo.altura(x, z), campo.liquido ? 0 : -1e9), alto = Math.max(500, U.uCloudH.value * 0.92 - s);
    k.dist = dist; R.n = 0; R.t = 0; R.u.uO.value.set(x, s, z); const desvio = alto * 0.28, a = V3((Math.random() - 0.5) * 2 * desvio, alto, (Math.random() - 0.5) * 2 * desvio), q = quebrar(a, V3(0, 0, 0), 7, 0.10); tramo(R, q, 1, 0.8, 0, 1, 0); const dir = V3().sub(a).normalize(), nr = 6 + Math.floor(Math.random() * 6);
    for (let i = 0; i < nr; i++) { const t = lerp(0.08, 0.82, Math.random()), o = q[Math.floor(t * (q.length - 1))]; const an = Math.random() * TAU, ab = lerp(0.45, 1.25, Math.random()); _e.set(Math.cos(an) * ab, -1, Math.sin(an) * ab).add(dir).normalize(); rama(R, o, _e.clone(), alto * lerp(0.10, 0.36, Math.random()) * (1.15 - t * 0.6), 0.5, t, 1); }
    R.geo.instanceCount = R.n; R.aA.needsUpdate = R.aB.needsUpdate = R.aC.needsUpdate = true; R.golpes = [[0.06, 1]]; let t = 0.06; const rep = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < rep; i++) { t += 0.09 + Math.random() * 0.13; R.golpes.push([t, 0.45 + Math.random() * 0.45]); } R.fin = t + 0.4; R.mesh.visible = true; R.u.uAncho.value = lerp(0.0017, 0.0009, smooth(500, 4000, dist)) * (0.8 + 0.4 * Math.random());
  }
  function update(dt, ec) {
    for (const R of lista) {
      if (!R.mesh.visible) continue; const t0 = R.t; R.t += dt; const t = R.t; let a = 0, b = 0; for (const [i, [tg, f]] of R.golpes.entries()) { if (t >= tg) { const e = Math.exp(-(t - tg) / 0.085) * f; a = Math.max(a, e); if (i === 0) b = Math.exp(-(t - tg) / 0.12) * 0.8; if (t0 < tg && ec && i > 0) ec.flash = Math.max(ec.flash, f * 0.7); } }
      R.u.uE.value.set(a, Math.max(b, a * 0.25), t < 0.06 ? t / 0.06 : 2, t < 0.06 ? 0.5 : 0); if (t > R.fin) { R.mesh.visible = false; R.t = 9; }
    }
  }
  return { caer, update, lista };
}
