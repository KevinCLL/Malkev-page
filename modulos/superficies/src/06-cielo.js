
/* ---------------------------------------------------------------------
   Cielo: cúpula con gradiente según la atmósfera del planeta, sol con
   corona, nubes en capa, auroras, relámpagos, vía láctea púrpura,
   anillos vistos desde dentro (con la sombra del planeta), el gigante
   gaseoso en el cielo si estamos en una de sus lunas, lunas con fases y
   estrellas que giran con la noche. Además calcula luces y niebla.
   --------------------------------------------------------------------- */
const CIELO_VERT = /* glsl */`
varying vec3 vDir;
void main(){
  vDir=normalize(position);
  vec4 p=modelViewMatrix*vec4(position,1.0);
  gl_Position=projectionMatrix*p;
  gl_Position.z=gl_Position.w*0.99999;
}`;

const CIELO_FRAG = /* glsl */`
varying vec3 vDir;
uniform float uT;
uniform vec3 uSunCol;
uniform float uSunCos;
uniform float uDensVis;
uniform float uStarK;
uniform vec3 uGalN;
uniform vec3 uGalCol1;
uniform vec3 uGalCol2;
uniform float uCloudCov;
uniform vec3 uCloudCol;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform vec2 uCloudOff;
uniform float uCloudH;
uniform float uCamY;
uniform float uAurora;
uniform vec3 uAuroraCol;
uniform float uFlash;
uniform float uRingOn;
uniform vec3 uRingC;
uniform vec3 uRingN;
uniform float uRingIn;
uniform float uRingOut;
uniform float uRingOp;
uniform vec3 uRingA;
uniform vec3 uRingB;
uniform float uRingFreq;
uniform float uPadreOn;
uniform vec3 uPadreC;
uniform vec3 uPadreAxis;
uniform vec3 uPadreCols[6];
uniform float uPadreBands;
uniform vec3 uPadreAtmo;
uniform vec3 uPadreEmis;
uniform float uSombraOn;
${GLSL_RUIDO}
${GLSL_ATMO}
float spEsf(vec3 ro,vec3 rd,vec3 c,float r){
  vec3 oc=ro-c; float b=dot(oc,rd); float h=b*b-dot(oc,oc)+r*r;
  if(h<0.0)return -1.0; h=sqrt(h); float t=-b-h; if(t<0.0)t=-b+h; return t;
}
vec3 spRamp6(float t){
  t=clamp(t,0.0,1.0)*5.0; int i=int(floor(t)); float f=fract(t);
  vec3 a=uPadreCols[0],b=uPadreCols[1];
  if(i==0){a=uPadreCols[0];b=uPadreCols[1];}
  else if(i==1){a=uPadreCols[1];b=uPadreCols[2];}
  else if(i==2){a=uPadreCols[2];b=uPadreCols[3];}
  else if(i==3){a=uPadreCols[3];b=uPadreCols[4];}
  else {a=uPadreCols[4];b=uPadreCols[5];}
  return mix(a,b,f);
}
void main(){
  vec3 d=normalize(vDir);
  vec3 col=spSky(d);
  float sobre=smoothstep(-0.03,0.02,d.y);
  // vía láctea y nebulosa
  if(uStarK>0.01){
    float b=dot(d,uGalN);
    vec2 gp=vec2(atan(d.z,d.x)*3.0,b*6.0);
    float neb=fbm2(gp*1.3+3.0,4)*0.5+0.5;
    float band=exp(-b*b*9.0);
    float polvo=smoothstep(0.45,0.75,fbm2(gp*2.7-7.0,3)*0.5+0.5);
    vec3 g=mix(uGalCol1,uGalCol2,neb)*band*(0.35+0.9*neb)*(1.0-polvo*0.75);
    col+=g*uStarK*0.55*sobre;
  }
  // sol
  float mu=dot(d,uSunDir);
  float r=acos(clamp(uSunCos,-1.0,1.0));
  float ang=acos(clamp(mu,-1.0,1.0));
  float disco=smoothstep(r*1.08,r*0.92,ang);
  float limbo=1.0-0.45*pow(clamp(ang/r,0.0,1.0),2.0);
  float corona=exp(-ang/(r*2.2))*0.55+exp(-ang/(r*7.0))*0.18*(1.0-uDensVis*0.6);
  vec3 sol=uSunCol*(disco*limbo*28.0+corona*3.0)*sobre;
  // gigante gaseoso (si estamos en una de sus lunas)
  float tPadre=-1.0; vec4 padre=vec4(0.0);
  if(uPadreOn>0.5){
    tPadre=spEsf(vec3(0.0),d,uPadreC,1.0);
    if(tPadre>0.0){
      vec3 n=normalize(d*tPadre-uPadreC);
      float lat=dot(n,uPadreAxis);
      vec3 e1=normalize(cross(uPadreAxis,vec3(0.31,0.12,0.94)));
      vec3 e2=cross(uPadreAxis,e1);
      float lon=atan(dot(n,e2),dot(n,e1))+uT*0.004;
      float w=fbm2(vec2(lon*2.5,lat*9.0)+vec2(uT*0.002,0.0),5);
      float la=lat+w*0.06;
      float bnd=0.5+0.5*sin(la*uPadreBands);
      float bnd2=0.5+0.5*sin(la*uPadreBands*2.37+1.7);
      float tt=clamp(bnd*0.6+bnd2*0.3+w*0.25+0.05,0.0,1.0);
      vec3 pc=spRamp6(tt);
      float rem=fbm2(vec2(lon*5.0,lat*18.0)-vec2(uT*0.003,0.0),4);
      pc*=0.85+0.3*rem;
      float ndl=dot(n,uSunDir);
      float luz=smoothstep(-0.08,0.35,ndl)*0.95+0.04;
      vec3 c=pc*luz*uSunCol*1.6;
      c+=uPadreEmis*(1.0-smoothstep(-0.2,0.2,ndl))*(0.5+0.5*bnd);
      float fres=pow(1.0-abs(dot(n,-d)),3.0);
      c+=uPadreAtmo*fres*smoothstep(-0.3,0.4,ndl)*1.2;
      // sombra de los anillos sobre el gigante
      if(uRingOn>0.5){
        vec3 hp=d*tPadre;
        float den=dot(uSunDir,uRingN);
        if(abs(den)>1e-4){
          float ts=dot(uRingC-hp,uRingN)/den;
          if(ts>0.0){ float rr=length(hp+uSunDir*ts-uRingC); float bb=smoothstep(uRingIn,uRingIn+0.05,rr)*smoothstep(uRingOut,uRingOut-0.08,rr); c*=1.0-bb*uRingOp*0.6; }
        }
      }
      padre=vec4(c,1.0);
    }
  }
  // anillos (del planeta o del gigante)
  vec4 anillo=vec4(0.0); float tAn=-1.0;
  if(uRingOn>0.5){
    float den=dot(d,uRingN);
    if(abs(den)>1e-5){
      float t=dot(uRingC,uRingN)/den;
      if(t>0.0){
        vec3 p=d*t;
        float rr=length(p-uRingC);
        if(rr>uRingIn&&rr<uRingOut){
          float x=(rr-uRingIn)/(uRingOut-uRingIn);
          float bands=0.55+0.25*sin(x*uRingFreq)+0.2*sin(x*uRingFreq*2.7+1.3)+0.15*sn2(vec2(x*80.0,0.5));
          float gaps=smoothstep(0.02,0.0,abs(x-0.62))*0.8+smoothstep(0.012,0.0,abs(x-0.33))*0.6;
          float op=clamp(bands-gaps,0.0,1.0)*uRingOp*smoothstep(0.0,0.04,x)*smoothstep(1.0,0.95,x);
          vec3 rc=mix(uRingA,uRingB,0.5+0.5*sin(x*uRingFreq*0.37));
          float lit=1.0;
          if(uSombraOn>0.5){ float ts=spEsf(p,uSunDir,uRingC,1.0); if(ts>0.0)lit=0.08; }
          float fw=pow(max(dot(d,uSunDir),0.0),6.0);
          vec3 c=rc*(lit*(0.75+1.6*fw))*uSunCol*1.4+rc*0.02;
          anillo=vec4(c,op);
          tAn=t;
        }
      }
    }
  }
  // composición del gigante y los anillos por distancia
  vec3 fondo=col+sol*(1.0-padre.a);
  if(padre.a>0.0&&anillo.a>0.0){
    if(tAn<tPadre){ fondo=mix(mix(fondo,padre.rgb+col*0.15,padre.a),anillo.rgb,anillo.a*sobre); }
    else { fondo=mix(mix(fondo,anillo.rgb,anillo.a*sobre),padre.rgb+col*0.15,padre.a); }
  } else {
    fondo=mix(fondo,padre.rgb+col*0.15,padre.a);
    fondo=mix(fondo,anillo.rgb+col*0.3,anillo.a*sobre);
  }
  col=fondo;
  // auroras
  if(uAurora>0.01&&d.y>0.0){
    float az=atan(d.x,d.z);
    float cort=0.0;
    for(int i=0;i<3;i++){
      float fi=float(i);
      float off=sn2(vec2(az*1.6+fi*3.1,uT*0.05+fi))*0.9;
      float cint=sin(az*(3.0+fi*2.0)+off*3.0+uT*(0.07+fi*0.03));
      cint=pow(max(cint,0.0),3.0);
      cort+=cint*(0.6-fi*0.15);
    }
    float rayas=0.6+0.4*sin(az*90.0+sn2(vec2(az*12.0,uT*0.2))*6.0);
    float vert=smoothstep(0.04,0.2,d.y)*(1.0-smoothstep(0.3,0.75,d.y));
    vec3 ac=mix(uAuroraCol,vec3(0.75,0.35,1.0),smoothstep(0.15,0.55,d.y));
    col+=ac*cort*rayas*vert*uAurora*1.6;
  }
  // nubes
  if(uCloudCov>0.01&&d.y>0.0){
    float t=(uCloudH-uCamY)/max(d.y,0.03);
    vec2 p=d.xz*t*0.00045+uCloudOff;
    float n=fbm2(p,5)*0.5+0.5;
    float dens=smoothstep(1.0-uCloudCov,1.0-uCloudCov+0.32,n);
    float n2=fbm2(p+uSunDir.xz*0.08,4)*0.5+0.5;
    float lit=clamp(0.55+(n-n2)*3.0,0.15,1.2);
    float fw=pow(max(dot(d,uSunDir),0.0),5.0);
    vec3 cc=uCloudShade+uCloudLit*lit*(1.0+fw*1.8);
    cc+=uSunset*0.7*exp(-d.y*4.0);
    cc+=vec3(0.75,0.8,1.0)*uFlash*dens*3.0;
    float horiz=smoothstep(0.0,0.12,d.y);
    float a=dens*horiz*0.92;
    vec3 lejos=spSky(d);
    cc=mix(cc,lejos,clamp(1.0-exp(-t*0.00006*uDensVis),0.0,0.85));
    col=mix(col,cc,a);
  }
  col+=vec3(0.6,0.65,1.0)*uFlash*0.25*sobre;
  gl_FragColor=vec4(col,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const ESTRELLAS_VERT = /* glsl */`
attribute float aMag;
attribute vec3 aCol;
uniform float uStarK;
uniform float uT;
uniform float uTwinkle;
uniform float uPx;
varying vec3 vCol;
void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  gl_Position=projectionMatrix*mv;
  gl_Position.z=gl_Position.w*0.99998;
  vec3 wd=normalize((modelMatrix*vec4(position,0.0)).xyz);
  float alt=smoothstep(-0.02,0.12,wd.y);
  float tw=1.0+uTwinkle*0.45*sin(uT*(3.0+aMag*7.0)+position.x*0.01)*(1.0-alt*0.6);
  float b=aMag*uStarK*alt*tw;
  vCol=aCol*b;
  gl_PointSize=uPx*(1.0+aMag*1.8);
}`;
const ESTRELLAS_FRAG = /* glsl */`
varying vec3 vCol;
void main(){
  vec2 c=gl_PointCoord-0.5;
  float d=length(c);
  float a=smoothstep(0.5,0.0,d);
  gl_FragColor=vec4(vCol*a*a,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const LUNA_VERT = /* glsl */`
varying vec3 vN;
varying vec3 vP;
varying vec3 vWD;
void main(){
  vN=normalize(mat3(modelMatrix)*normal);
  vP=position;
  vec4 w=modelMatrix*vec4(position,1.0);
  vWD=normalize(w.xyz-cameraPosition);
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const LUNA_FRAG = /* glsl */`
varying vec3 vN;
varying vec3 vP;
varying vec3 vWD;
uniform vec3 uCols[4];
uniform vec3 uSunCol;
uniform float uSeed;
uniform float uWash;
${GLSL_RUIDO}
${GLSL_ATMO}
void main(){
  vec3 n=normalize(vN);
  vec3 p=normalize(vP);
  float h=fbm2(p.xy*2.0+p.z*1.7+uSeed,5)*0.5+0.5;
  float cr=smoothstep(0.62,0.7,sn2(p.xz*6.0+uSeed))*0.25;
  vec3 c=mix(mix(uCols[0],uCols[1],h),mix(uCols[2],uCols[3],h),h)*(1.0-cr);
  float l=smoothstep(-0.05,0.25,dot(n,uSunDir));
  vec3 cielo=spSky(normalize(vWD));
  vec3 lit=c*l*uSunCol*1.1;
  vec3 col=cielo+lit*uWash;
  gl_FragColor=vec4(col,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function crearCielo(P, U, cfg) {
  const rng = makeRng(P.seed, 'cielo');
  const grupo = new THREE.Group(); grupo.name = 'sp-cielo';
  const radio = cfg.radio;
  const ring = P.cielo.anillos;
  const padre = P.cielo.padre && P.esLuna ? P.cielo.padre : null;
  const padreCols = (padre?.colores || []).slice(0, 6);
  while (padreCols.length < 6) padreCols.push(padreCols[padreCols.length - 1]?.clone() || new THREE.Color(0.6, 0.5, 0.4));

  // ejes: latitud del sitio → eje de rotación del planeta en el marco local (norte = -Z, este = +X)
  const lat = P.latitud;
  const eje = V3(0, Math.sin(lat), -Math.cos(lat)).normalize();
  const galN = V3(rng.range(-1, 1), rng.range(-0.3, 0.6), rng.range(-1, 1)).normalize();
  const galH = rng.range(0.68, 0.86);

  const u = {
    uT: U.uT, uSunDir: U.uSunDir, uZenith: U.uZenith, uHorizon: U.uHorizon, uSunGlow: U.uSunGlow, uSunset: U.uSunset,
    uFogDens: U.uFogDens, uFogFall: U.uFogFall, uFogBase: U.uFogBase, uViewDist: U.uViewDist, uNight: U.uNight,
    uSunCol: { value: new THREE.Color(1, 1, 1) }, uSunCos: { value: Math.cos(0.0095 * P.cielo.estrella.tam) },
    uDensVis: { value: clamp(P.densAtmo, 0, 1) }, uStarK: { value: 0 }, uGalN: { value: galN },
    uGalCol1: { value: hsl(galH, 0.55, 0.28) }, uGalCol2: { value: hsl(galH - 0.16, 0.5, 0.5) },
    uCloudCov: { value: P.cielo.nubes }, uCloudCol: { value: P.cielo.colorNubes.clone() }, uCloudLit: { value: new THREE.Color() }, uCloudShade: { value: new THREE.Color() },
    uCloudOff: { value: new THREE.Vector2(rng.range(0, 50), rng.range(0, 50)) }, uCloudH: { value: lerp(900, 2600, rng()) }, uCamY: { value: 0 },
    uAurora: { value: 0 }, uAuroraCol: { value: P.cielo.colorAurora.clone() }, uFlash: { value: 0 },
    uRingOn: { value: 0 }, uRingC: { value: V3() }, uRingN: { value: V3(0, 1, 0) }, uRingIn: { value: 1.3 }, uRingOut: { value: 2.3 }, uRingOp: { value: 0.7 },
    uRingA: { value: new THREE.Color() }, uRingB: { value: new THREE.Color() }, uRingFreq: { value: 60 },
    uPadreOn: { value: padre ? 1 : 0 }, uPadreC: { value: V3() }, uPadreAxis: { value: V3(0, 1, 0) }, uPadreCols: { value: padreCols },
    uPadreBands: { value: padre?.bandas || 14 }, uPadreAtmo: { value: padre?.atmo?.clone() || new THREE.Color() }, uPadreEmis: { value: padre?.emisivo ? padre.emisivo.clone().multiplyScalar(0.6 * (padre.termico || 0.8)) : new THREE.Color(0, 0, 0) },
    uSombraOn: { value: 1 },
  };
  // anillos: del planeta en el que estamos, o del gigante si estamos en una luna
  const anillos = padre ? padre.anillos : ring;
  let padreDir = null;
  if (padre) {
    // el gigante cuelga fijo en el cielo (luna acoplada por marea)
    const az = rng.range(0, TAU), el = rng.range(0.22, 0.62);
    padreDir = V3(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)).normalize();
    const D = padre.distancia;
    u.uPadreC.value.copy(padreDir).multiplyScalar(D);
    u.uPadreAxis.value.set(rng.range(-0.3, 0.3), 1, rng.range(-0.3, 0.3)).normalize();
  }
  if (anillos) {
    u.uRingOn.value = 1;
    u.uRingIn.value = anillos.inner || 1.4; u.uRingOut.value = anillos.outer || 2.4; u.uRingOp.value = clamp(anillos.opacity ?? 0.7, 0.15, 0.95);
    u.uRingA.value = toColor(anillos.colorA ?? 0xd8c8a8); u.uRingB.value = toColor(anillos.colorB ?? 0x8a7a6a); u.uRingFreq.value = anillos.freq || 60;
    if (padre) { u.uRingC.value.copy(u.uPadreC.value); u.uRingN.value.copy(u.uPadreAxis.value); }
    else { u.uRingC.value.set(0, -1, 0); u.uRingN.value.copy(eje); }
  }
  const mat = new THREE.ShaderMaterial({ vertexShader: CIELO_VERT, fragmentShader: CIELO_FRAG, uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false });
  const domo = new THREE.Mesh(new THREE.SphereGeometry(radio, 64, 32), mat);
  domo.renderOrder = -1000; domo.frustumCulled = false;
  grupo.add(domo);

  // estrellas
  const nE = cfg.estrellas;
  const pos = new Float32Array(nE * 3), mag = new Float32Array(nE), cc = new Float32Array(nE * 3);
  const r2 = makeRng(P.seed, 'estrellas');
  const tmp = V3();
  for (let i = 0; i < nE; i++) {
    // concentración en la banda galáctica
    do { tmp.set(r2() * 2 - 1, r2() * 2 - 1, r2() * 2 - 1); } while (tmp.lengthSq() > 1 || tmp.lengthSq() < 0.01);
    tmp.normalize();
    if (r2() < 0.45) { const b = tmp.dot(galN); tmp.addScaledVector(galN, -b * 0.85).normalize(); }
    tmp.multiplyScalar(radio * 0.96);
    pos[i * 3] = tmp.x; pos[i * 3 + 1] = tmp.y; pos[i * 3 + 2] = tmp.z;
    const m = Math.pow(r2(), 5.5);
    mag[i] = 0.25 + m * 2.2;
    const tc = r2();
    const c = tc < 0.12 ? hsl(0.6, 0.6, 0.8) : tc < 0.25 ? hsl(0.08, 0.7, 0.75) : tc < 0.3 ? hsl(0.02, 0.8, 0.7) : tc < 0.36 ? hsl(0.78, 0.5, 0.8) : hsl(0.12, 0.15, 0.92);
    cc[i * 3] = c.r; cc[i * 3 + 1] = c.g; cc[i * 3 + 2] = c.b;
  }
  const gE = new THREE.BufferGeometry();
  gE.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  gE.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
  gE.setAttribute('aCol', new THREE.BufferAttribute(cc, 3));
  const uE = { uStarK: u.uStarK, uT: U.uT, uTwinkle: { value: clamp(P.densAtmo, 0, 1) }, uPx: { value: cfg.px || 1.6 } };
  const matE = new THREE.ShaderMaterial({ vertexShader: ESTRELLAS_VERT, fragmentShader: ESTRELLAS_FRAG, uniforms: uE, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const estrellas = new THREE.Points(gE, matE);
  estrellas.frustumCulled = false; estrellas.renderOrder = -950;
  grupo.add(estrellas);

  // lunas
  const lunas = [];
  for (const L of P.cielo.lunas) {
    const cols = L.colores.slice(0, 4);
    const um = { uSunDir: U.uSunDir, uZenith: U.uZenith, uHorizon: U.uHorizon, uSunGlow: U.uSunGlow, uSunset: U.uSunset, uFogDens: U.uFogDens, uFogFall: U.uFogFall, uFogBase: U.uFogBase, uViewDist: U.uViewDist, uNight: U.uNight, uT: U.uT,
      uCols: { value: cols }, uSunCol: u.uSunCol, uSeed: { value: hashString(String(L.seed)) % 97 }, uWash: { value: 1 } };
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ vertexShader: LUNA_VERT, fragmentShader: LUNA_FRAG, uniforms: um }));
    m.renderOrder = -900; m.frustumCulled = false;
    grupo.add(m);
    lunas.push({ L, m, um, dir: V3() });
  }

  /* --- sol, luces y colores según la hora --- */
  const sol = new THREE.DirectionalLight(0xffffff, 3);
  sol.castShadow = !!cfg.sombras;
  if (sol.castShadow) {
    const s = sol.shadow; s.mapSize.set(cfg.sombras, cfg.sombras);
    const ext = cfg.sombraExt || 60;
    s.camera.left = -ext; s.camera.right = ext; s.camera.top = ext; s.camera.bottom = -ext; s.camera.near = 1; s.camera.far = 900;
    s.bias = -0.0004; s.normalBias = 0.04;
  }
  const hemi = new THREE.HemisphereLight(0x8899cc, 0x332211, 0.6);
  grupo.add(sol, sol.target, hemi);

  const est = P.cielo.estrella.color.clone();
  const atmo = P.cielo.atmo.clone();
  const aH = colorHSL(atmo);
  const dens = P.densAtmo;
  const visDens = smooth(0.03, 0.55, dens);
  // colores del día: si el planeta los trae (mundos exóticos), mandan
  const zenDia = P.cielo.dia ? P.cielo.dia.clone() : hsl(aH.h, clamp(aH.s * 1.15 + 0.1, 0, 1), clamp(aH.l * 0.48, 0.12, 0.42));
  const horDia = P.cielo.horizonte ? P.cielo.horizonte.clone() : mixColor(hsl(aH.h, aH.s * 0.7, clamp(aH.l * 1.05 + 0.08, 0.5, 0.85)), new THREE.Color(1, 1, 1), 0.18);
  const nocheBase = P.cielo.noche ? P.cielo.noche.clone() : mixColor(hsl(0.74, 0.6, 0.035), hsl(aH.h, 0.5, 0.03), 0.35);
  // atardecer: en cielos azules/violetas, cálido; en cielos cálidos (tipo Marte), azul
  const huePuesta = aH.h > 0.4 && aH.h < 0.92 ? 0.03 + (aH.h - 0.4) * 0.12 : fract(aH.h + 0.5);
  const puesta = hsl(huePuesta, 0.85, 0.55);
  const niebla = P.niebla.color ? P.niebla.color.clone() : null;
  const sueloCol = P.pal.tierra[1].clone().multiplyScalar(0.5);

  const _sd = V3(), _q = new THREE.Quaternion();
  const estado = { dia: 1, elev: 0, eclipse: 0, flash: 0, siguienteRayo: 4 + rng() * 10, lunaLuz: 0 };
  function direccionCuerpo(H, decl, out) {
    // H: ángulo horario (0 = mediodía). Sur en el meridiano: M = (0, cos lat, sin lat)
    const M = V3(0, Math.cos(lat), Math.sin(lat));
    const E = V3(1, 0, 0);
    return out.copy(eje).multiplyScalar(Math.sin(decl)).addScaledVector(M, Math.cos(decl) * Math.cos(H)).addScaledVector(E, -Math.cos(decl) * Math.sin(H)).normalize();
  }
  function actualizar(hora, dt, cam, extra = {}) {
    // hora: 0..24 local
    const H = (hora / 24 - 0.5) * TAU;
    const decl = P.inclinacion * Math.sin(P.estacion);
    direccionCuerpo(H, decl, _sd);
    U.uSunDir.value.copy(_sd);
    const e = _sd.y;
    estado.elev = e;
    // eclipse por el gigante
    let ecl = 0;
    if (padreDir) {
      const ang = Math.acos(clamp(_sd.dot(padreDir), -1, 1));
      const rA = Math.asin(1 / padre.distancia);
      ecl = smooth(rA + 0.02, rA - 0.015, ang);
    }
    estado.eclipse = ecl;
    const dia = smooth(-0.16, 0.14, e) * (1 - ecl * 0.97);
    estado.dia = dia;
    const crep = smooth(-0.24, -0.02, e) * (1 - smooth(0.04, 0.42, e)) * (1 - ecl);
    U.uNight.value = 1 - smooth(-0.12, 0.08, e);
    // cúpula
    const zen = nocheBase.clone().lerp(zenDia.clone().multiplyScalar(visDens), dia);
    const hor = nocheBase.clone().multiplyScalar(1.8).add(hsl(aH.h, 0.4, 0.02)).lerp(horDia.clone().multiplyScalar(lerp(0.1, 1, visDens)), dia);
    hor.lerp(puesta.clone().multiplyScalar(0.9), crep * 0.55 * visDens);
    zen.lerp(hsl(0.75, 0.5, 0.18), crep * 0.25 * visDens);
    U.uZenith.value.copy(zen); U.uHorizon.value.copy(hor);
    U.uSunset.value.copy(puesta).multiplyScalar(crep * 0.85 * visDens);
    // color del sol que llega al suelo (enrojece cerca del horizonte si hay atmósfera)
    const trans = mixColor(puesta, new THREE.Color(1, 1, 1), smooth(-0.02, 0.32, e));
    const solCol = est.clone().multiply(mixColor(new THREE.Color(1, 1, 1), trans, visDens));
    u.uSunCol.value.copy(solCol).multiplyScalar(1 - ecl);
    U.uSunGlow.value.copy(solCol).multiplyScalar((0.18 + 0.55 * visDens) * smooth(-0.2, 0.05, e) * (1 - ecl));
    U.uSunCol.value.copy(solCol);
    // luces
    sol.color.copy(solCol);
    sol.intensity = 3.1 * smooth(-0.04, 0.12, e) * (1 - ecl) * (extra.sombraCueva ?? 1);
    hemi.color.copy(zen).lerp(hor, 0.5).multiplyScalar(1.1);
    if (P.luzAmbiente) hemi.color.lerp(P.luzAmbiente, 0.5);
    hemi.groundColor.copy(sueloCol).multiplyScalar(0.35 + 0.65 * dia);
    hemi.intensity = lerp(0.5, 1.15, dia) * lerp(0.55, 1, visDens);
    // la luz de luna y el brillo del gigante ayudan de noche
    let luzNoche = 0.0;
    for (const l of lunas) luzNoche += Math.max(0, l.dir.y) * l.L.radioAngular * 6;
    if (padre) luzNoche += 0.6;
    hemi.intensity += (1 - dia) * (0.32 + Math.min(0.45, luzNoche));
    hemi.color.lerp(new THREE.Color(0.42, 0.42, 0.75), (1 - dia) * 0.6);
    // sol direccional que sigue al jugador para las sombras
    sol.position.copy(cam).addScaledVector(_sd, 400);
    sol.target.position.copy(cam);
    sol.target.updateMatrixWorld();
    // niebla
    const base = { pantano: 2.4, hongos: 1.5, oceano: 1.1, archipielago: 1.0, vergel: 1.0, tundra: 1.0, desierto: 0.9, volcan: 1.4, nubes: 0.7 }[P.arq] ?? 0.6;
    U.uFogDens.value = (0.000045 + 0.00022 * dens * base * (0.5 + P.niebla.densidad)) * (1 + crep * 0.6 + (1 - dia) * 0.2);
    U.uFogFall.value = P.arq === 'pantano' ? 0.02 : P.arq === 'nubes' ? 0.004 : 0.0035;
    U.uFogBase.value = (P.arq === 'pantano' ? 0 : 0) + (extra.nivel ?? 0);
    if (niebla) { U.uHorizon.value.lerp(niebla.clone().multiplyScalar(lerp(0.15, 1, dia)), 0.3 * P.niebla.densidad); }
    // estrellas: de noche, o siempre si casi no hay atmósfera
    const sk = P.cielo.estrellasDeDia ? lerp(1, 0.55, dia * visDens) : 1 - smooth(0.0, 0.55, dia * visDens + 0.05);
    u.uStarK.value = sk * (1 - crep * 0.3);
    // nubes
    u.uCloudOff.value.x += dt * 0.0035 * (0.5 + U.uWindK.value);
    u.uCloudOff.value.y += dt * 0.0012;
    u.uCamY.value = cam.y;
    u.uCloudLit.value.copy(P.cielo.colorNubes).multiply(solCol).multiplyScalar(lerp(0.02, 1.25, dia));
    u.uCloudShade.value.copy(P.cielo.colorNubes).multiply(hor).multiplyScalar(lerp(0.15, 0.45, dia));
    // auroras de noche
    u.uAurora.value = P.cielo.auroras * U.uNight.value * (0.6 + 0.4 * Math.sin(U.uT.value * 0.13));
    // relámpagos
    estado.flash = Math.max(0, estado.flash - dt * 5);
    if (P.cielo.rayos > 0) {
      estado.siguienteRayo -= dt;
      if (estado.siguienteRayo < 0) {
        estado.flash = 0.6 + rng() * 0.6; estado.siguienteRayo = (3 + rng() * 14) / P.cielo.rayos;
        extra.onRayo?.(rng());
      } else if (estado.flash > 0.4 && rng() < 0.15) estado.flash *= 0.5;
    }
    u.uFlash.value = estado.flash * (P.cielo.nubes > 0.2 ? 1 : 0.3);
    if (estado.flash > 0) hemi.intensity += estado.flash * 1.6;
    // lunas: giran con el cielo
    const rot = (hora / 24) * TAU;
    for (const l of lunas) {
      const L = l.L;
      const Hl = H + L.fase + U.uT.value * TAU / (L.periodo * 60);
      direccionCuerpo(Hl, L.incl * 0.8 + decl * 0.3, l.dir);
      const d = radio * 0.82;
      l.m.position.copy(cam).addScaledVector(l.dir, d);
      l.m.scale.setScalar(Math.tan(L.radioAngular) * d);
      l.m.rotation.y = L.fase;
      l.um.uWash.value = lerp(1.0, 0.55, dia * visDens);
    }
    // estrellas y domo siguen a la cámara; las estrellas giran con la noche
    domo.position.copy(cam);
    estrellas.position.copy(cam);
    _q.setFromAxisAngle(eje, -rot);
    estrellas.quaternion.copy(_q);
    u.uGalN.value.copy(galN).applyQuaternion(_q);
    // exposición recomendada: un poco más alta de noche para que se vea algo
    estado.exposicion = lerp(1.55, 0.95, dia) * (P.densAtmo < 0.15 ? 0.9 : 1);
    return estado;
  }
  function dispose() {
    domo.geometry.dispose(); mat.dispose(); gE.dispose(); matE.dispose();
    for (const l of lunas) { l.m.geometry.dispose(); l.m.material.dispose(); }
    sol.dispose?.(); hemi.dispose?.();
  }
  return { grupo, sol, hemi, actualizar, dispose, estado, eje, uniforms: u, padreDir };
}
