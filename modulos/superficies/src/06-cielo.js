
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

const GLSL_NUBES = /* glsl */`
uniform vec2 uCloudOff;
uniform float uCloudH;
uniform float uCloudCov;
float spNubeN(vec2 p){ vec4 a=texture2D(uTexN,p); vec4 b=texture2D(uTexN,p*4.7+0.31); return a.r*0.56+a.g*0.30+b.g*0.14; }
float spNubeD(float n){ float th=mix(0.80,0.40,uCloudCov); return smoothstep(th,th+0.16,n); }
`;
const CIELO_FRAG = /* glsl */`
varying vec3 vDir;
uniform float uT;
uniform vec3 uSunCol;
uniform float uSunCos;
uniform float uDensVis;
uniform float uStarK;
uniform float uNebK;
uniform samplerCube uNeb;
uniform mat3 uNebM;
uniform sampler2D uTexN;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform float uCamY;
uniform float uCirro;
uniform float uAurora;
uniform vec3 uAuroraCol;
uniform float uFlash;
uniform float uVelo;
uniform vec2 uFlashDir;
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
${GLSL_NUBES}
float spEsf(vec3 ro,vec3 rd,vec3 c,float r){
  vec3 oc=ro-c; float b=dot(oc,rd); float h=b*b-dot(oc,oc)+r*r;
  if(h<0.0)return -1.0; h=sqrt(h); float t=-b-h; if(t<0.0)t=-b+h; return t;
}
vec3 spRamp6(float t){
  t=clamp(t,0.0,1.0)*5.0; int i=int(floor(t)); float f=fract(t); f=f*f*(3.0-2.0*f);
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
  // nebulosa y vía láctea (horneadas en un cubo que gira con la noche)
  vec3 neb=textureCube(uNeb,uNebM*d).rgb; neb*=neb;
  col+=neb*uNebK*sobre*smoothstep(-0.02,0.30,d.y+0.05);
  // sol
  float mu=dot(d,uSunDir);
  float r=acos(clamp(uSunCos,-1.0,1.0));
  float ang=acos(clamp(mu,-1.0,1.0));
  float disco=smoothstep(r*1.06,r*0.94,ang);
  float limbo=1.0-0.45*pow(clamp(ang/r,0.0,1.0),2.0);
  float corona=exp(-ang/(r*1.6))*0.50+exp(-ang/(r*5.5))*0.07;
  vec3 sol=uSunCol*(disco*limbo*16.0+corona*1.6)*sobre;
  // gigante gaseoso (si estamos en una de sus lunas)
  float tPadre=-1.0; vec4 padre=vec4(0.0);
  if(uPadreOn>0.5){
    tPadre=spEsf(vec3(0.0),d,uPadreC,1.0);
    vec3 pp=d*max(tPadre,0.0);
    vec3 n=normalize(pp-uPadreC);
    float lat=dot(n,uPadreAxis);
    vec3 e1=normalize(cross(uPadreAxis,vec3(0.31,0.12,0.94)));
    vec3 e2=cross(uPadreAxis,e1);
    float u0=atan(dot(n,e2),dot(n,e1)+1e-7)*0.15915494;
    float u1=fract(u0+0.5)-0.5; u0=fract(u0);
    float uu=fwidth(u0)<fwidth(u1)+1e-4?u0:u1;
    float lt=asin(clamp(lat,-1.0,1.0))*0.6366;
    float pol=sqrt(max(1.0-lat*lat,0.0));
    vec4 a1=texture2D(uTexN,vec2(uu*2.0+uT*0.0008,lt*0.9));
    vec4 a2=texture2D(uTexN,vec2(uu*3.0-uT*0.0005+a1.r*0.10,lt*2.4+a1.a*0.05));
    float la=lt+((a1.r-0.5)*0.07+(a2.r-0.5)*0.05)*pol;
    float bnd=0.5+0.5*sin(la*uPadreBands);
    float bnd2=0.5+0.5*sin(la*uPadreBands*2.37+1.7);
    float tt=clamp(bnd*0.62+bnd2*0.26+(a2.a-0.5)*0.5+0.04,0.0,1.0);
    vec3 pc=spRamp6(tt)*(0.82+0.36*a2.g);
    // tormenta ovalada
    vec2 tq=vec2(fract(uu-0.18+uT*0.0004)-0.5,lt+0.28); float td=length(tq*vec2(5.2,11.0));
    float gi=0.5+0.5*sin(td*16.0-atan(tq.y*2.0,tq.x+1e-7)*2.0+a2.r*4.0);
    pc=mix(pc,mix(uPadreCols[0],uPadreCols[4],0.35+0.5*gi)*1.15,smoothstep(1.0,0.72,td)*0.85);
    float ndl=dot(n,uSunDir);
    float luz=smoothstep(-0.10,0.45,ndl)*0.95+0.025;
    vec3 c=pc*luz*uSunCol*1.15;
    c+=uPadreEmis*(1.0-smoothstep(-0.2,0.2,ndl))*(0.4+0.6*bnd)*(0.5+a2.g);
    float fres=pow(max(1.0-abs(dot(n,-d)),0.0),3.0);
    c+=uPadreAtmo*fres*smoothstep(-0.3,0.4,ndl)*0.8;
    if(uRingOn>0.5){ // sombra de los anillos sobre el gigante
      float den=dot(uSunDir,uRingN);
      if(abs(den)>1e-4){
        float ts=dot(uRingC-pp,uRingN)/den;
        if(ts>0.0){ float rr=length(pp+uSunDir*ts-uRingC); float bb=smoothstep(uRingIn,uRingIn+0.05,rr)*smoothstep(uRingOut,uRingOut-0.08,rr); c*=1.0-bb*uRingOp*0.6; }
      }
    }
    // borde suave
    float cosA=dot(d,normalize(uPadreC)); float sinR=1.0/length(uPadreC); float angD=acos(clamp(cosA,-1.0,1.0))-asin(clamp(sinR,0.0,1.0));
    float borde=smoothstep(0.0012,-0.0012,angD);
    padre=tPadre>0.0?vec4(c,borde):vec4(0.0);
    col+=uPadreAtmo*exp(-max(angD,0.0)*38.0)*0.10*smoothstep(-0.4,0.5,dot(normalize(d-uPadreC*dot(d,uPadreC)/dot(uPadreC,uPadreC)),uSunDir))*step(0.0,angD);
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
          float bands=0.55+0.25*sin(x*uRingFreq)+0.2*sin(x*uRingFreq*2.7+1.3)+0.22*sn2(vec2(x*60.0,0.5));
          float gaps=smoothstep(0.02,0.0,abs(x-0.62))*0.8+smoothstep(0.012,0.0,abs(x-0.33))*0.6;
          float op=clamp(bands-gaps,0.0,1.0)*uRingOp*smoothstep(0.0,0.04,x)*smoothstep(1.0,0.95,x);
          vec3 rc=mix(uRingA,uRingB,0.5+0.5*sin(x*uRingFreq*0.37));
          float lit=1.0;
          if(uSombraOn>0.5){ float ts=spEsf(p,uSunDir,uRingC,1.0); if(ts>0.0)lit=0.06; }
          float fw=pow(max(dot(d,uSunDir),0.0),6.0);
          vec3 c=rc*(lit*(0.62+0.9*fw))*uSunCol+rc*0.02;
          anillo=vec4(c,op*(0.55+0.45*max(lit,1.0-uDensVis)));
          tAn=t;
        }
      }
    }
  }
  vec3 fondo=col+sol*(1.0-padre.a);
  vec3 velo=spSky(d)*0.5*uDensVis;
  if(padre.a>0.0&&anillo.a>0.0){
    if(tAn<tPadre){ fondo=mix(mix(fondo,padre.rgb+velo,padre.a),anillo.rgb+velo,anillo.a*sobre); }
    else { fondo=mix(mix(fondo,anillo.rgb+velo,anillo.a*sobre),padre.rgb+velo,padre.a); }
  } else {
    fondo=mix(fondo,padre.rgb+velo,padre.a);
    fondo=mix(fondo,anillo.rgb+velo,anillo.a*sobre);
  }
  col=fondo;
  // auroras: cortinas plegadas con rayos verticales
  if(uAurora>0.01&&d.y>0.0){
    float hA=1.0/max(d.y+0.10,0.02);
    vec2 pa=d.xz*hA;
    vec3 ac=vec3(0.0);
    for(int i=0;i<3;i++){
      float fi=float(i);
      vec2 pq=pa*(0.42+fi*0.13)+vec2(fi*3.7,uT*0.006*(1.0+fi*0.4));
      float w=texture2D(uTexN,pq*0.16+vec2(uT*0.0011,0.0)).r;
      float cu=abs(fract(pq.y*0.55+w*1.9)-0.5)*2.0;
      float ln=pow(smoothstep(0.62,1.0,cu),2.2);
      float ry=0.45+0.75*texture2D(uTexN,vec2(pq.x*1.7+w*2.0,fi*0.31+uT*0.004)).a;
      ac+=mix(uAuroraCol,vec3(0.72,0.28,1.0),clamp(fi*0.42+(1.0-ry)*0.5,0.0,1.0))*ln*ry*(1.0-fi*0.22);
    }
    col+=ac*smoothstep(0.03,0.22,d.y)*(1.0-smoothstep(0.62,0.95,d.y)*0.7)*uAurora*0.85;
  }
  // nubes en dos capas sobre un casquete (curvas hacia el horizonte)
  if(d.y>0.0){
    float Rp=420000.0;
    float H=max(uCloudH-uCamY,60.0);
    float t=sqrt(Rp*Rp*d.y*d.y+2.0*Rp*H+H*H)-Rp*d.y;
    vec2 p=d.xz*t*0.000105+uCloudOff;
    float fw=pow(max(dot(d,uSunDir),0.0),5.0);
    vec3 lejos=spSky(d);
    if(uCirro>0.01){
      vec2 pc=vec2(p.x*0.62+p.y*0.25,p.y*2.1-p.x*0.3)*0.55+uCloudOff*0.6;
      float c=smoothstep(0.50,0.86,texture2D(uTexN,pc+(texture2D(uTexN,p*0.6).r-0.5)*0.16).a*0.65+texture2D(uTexN,p*0.33+0.4).r*0.42);
      vec3 cc=uCloudShade*1.1+uCloudLit*(0.75+1.1*fw)+uSunset*0.8;
      col=mix(col,cc,c*uCirro*smoothstep(0.02,0.25,d.y));
    }
    if(uCloudCov>0.01){
      float n=spNubeN(p);
      float dens=spNubeD(n);
      float nL=spNubeN(p+normalize(uSunDir.xz+1e-4)*0.022);
      float lit=clamp(0.62+(n-nL)*4.2-(n-0.5)*0.55,0.10,1.25);
      vec3 cc=uCloudShade*(1.15-0.45*dens)+uCloudLit*lit*(1.0+fw*1.5*(1.0-dens*0.7));
      cc+=uSunset*0.75*exp(-d.y*3.0)*lit;
      cc+=vec3(0.72,0.78,1.0)*uFlash*dens*2.6*exp(-length(d.xz-uFlashDir)*2.2);
      cc=mix(cc,lejos,clamp(1.0-exp(-t*0.000045*(0.4+uDensVis)),0.0,0.92));
      col=mix(col,cc,dens*smoothstep(0.0,0.06,d.y)*0.96);
    }
  }
  if(uVelo>0.001)col=mix(col,spSky(d),1.0-exp(-uVelo/max(d.y,0.02))); // niebla, nieve o arena entre el suelo y el cielo
  col+=vec3(0.55,0.62,1.0)*uFlash*0.12*sobre;
  gl_FragColor=vec4(max(col,0.0),1.0);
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
uniform vec4 uTapa; // dirección y coseno del gigante gaseoso, que tapa las estrellas
uniform float uCamY;
uniform sampler2D uTexN;
varying vec3 vCol;
${GLSL_NUBES}
void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  gl_Position=projectionMatrix*mv;
  gl_Position.z=gl_Position.w*0.99998;
  vec3 wd=normalize((modelMatrix*vec4(position,0.0)).xyz);
  float alt=smoothstep(-0.02,0.14,wd.y);
  float tw=1.0+uTwinkle*0.45*sin(uT*(3.0+aMag*7.0)+position.x*0.01)*(1.0-alt*0.6);
  float b=aMag*uStarK*alt*tw*step(dot(wd,uTapa.xyz),uTapa.w);
  if(uCloudCov>0.01&&wd.y>0.0){
    float Rp=420000.0; float H=max(uCloudH-uCamY,60.0);
    float t=sqrt(Rp*Rp*wd.y*wd.y+2.0*Rp*H+H*H)-Rp*wd.y;
    b*=1.0-spNubeD(spNubeN(wd.xz*t*0.000105+uCloudOff))*0.96;
  }
  vCol=aCol*b;
  gl_PointSize=uPx*(1.0+min(aMag,2.2)*1.25);
  if(b<0.004)gl_Position=vec4(2.0,2.0,2.0,1.0);
}`;
const ESTRELLAS_FRAG = /* glsl */`
varying vec3 vCol;
void main(){
  vec2 c=gl_PointCoord-0.5;
  float d=length(c);
  float a=smoothstep(0.5,0.0,d);
  gl_FragColor=vec4(vCol*a*a*1.4,1.0);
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

const NUBE_K = 0.000105; // escala horizontal de las nubes (la misma en el shader)

function crearCielo(P, U, cfg) {
  const rng = makeRng(P.seed, 'cielo');
  const grupo = new THREE.Group(); grupo.name = 'sp-cielo';
  const radio = cfg.radio, tex = cfg.tex;
  const ring = P.cielo.anillos;
  const padre = P.cielo.padre && P.esLuna ? P.cielo.padre : null;
  const padreCols = (padre?.colores || []).slice(0, 6);
  while (padreCols.length < 6) padreCols.push(padreCols[padreCols.length - 1]?.clone() || new THREE.Color(0.6, 0.5, 0.4));

  // ejes: latitud del sitio → eje de rotación del planeta en el marco local (norte = -Z, este = +X)
  const lat = P.latitud;
  const eje = V3(0, Math.sin(lat), -Math.cos(lat)).normalize();
  const nubeBase = new THREE.Vector2(rng.range(0, 50), rng.range(0, 50));
  U.uCloudCov.value = P.cielo.nubes;
  U.uCloudH.value = lerp(900, 2600, rng());

  const u = {
    uT: U.uT, uSunDir: U.uSunDir, uZenith: U.uZenith, uHorizon: U.uHorizon, uSunGlow: U.uSunGlow, uSunset: U.uSunset,
    uFogDens: U.uFogDens, uFogFall: U.uFogFall, uFogBase: U.uFogBase, uFogCueva: { value: new THREE.Vector4(0, 0, 0, 0) }, uViewDist: U.uViewDist, uNight: U.uNight,
    uTexN: U.uTexN, uCloudOff: U.uCloudOff, uCloudH: U.uCloudH, uCloudCov: U.uCloudCov,
    uNeb: { value: tex.nebulosa }, uNebM: { value: new THREE.Matrix3() }, uNebK: { value: 0 },
    uSunCol: { value: new THREE.Color(1, 1, 1) }, uSunCos: { value: Math.cos(0.0095 * P.cielo.estrella.tam) },
    uDensVis: { value: clamp(P.densAtmo, 0, 1) }, uStarK: { value: 0 },
    uCloudLit: { value: new THREE.Color() }, uCloudShade: { value: new THREE.Color() }, uCamY: { value: 0 },
    uCirro: { value: clamp(P.densAtmo * 0.8, 0, 0.6) * rng.range(0.3, 1) },
    uAurora: { value: 0 }, uAuroraCol: { value: P.cielo.colorAurora.clone() }, uFlash: { value: 0 }, uVelo: { value: 0 }, uFlashDir: { value: new THREE.Vector2() },
    uRingOn: { value: 0 }, uRingC: { value: V3() }, uRingN: { value: V3(0, 1, 0) }, uRingIn: { value: 1.3 }, uRingOut: { value: 2.3 }, uRingOp: { value: 0.7 },
    uRingA: { value: new THREE.Color() }, uRingB: { value: new THREE.Color() }, uRingFreq: { value: 60 },
    uPadreOn: { value: padre ? 1 : 0 }, uPadreC: { value: V3(0, 0, -5) }, uPadreAxis: { value: V3(0, 1, 0) }, uPadreCols: { value: padreCols },
    uPadreBands: { value: padre?.bandas || 14 }, uPadreAtmo: { value: padre?.atmo?.clone() || new THREE.Color() }, uPadreEmis: { value: padre?.emisivo ? padre.emisivo.clone().multiplyScalar(0.6 * (padre.termico || 0.8)) : new THREE.Color(0, 0, 0) },
    uSombraOn: { value: 1 },
  };
  // anillos: del planeta en el que estamos, o del gigante si estamos en una luna
  const anillos = padre ? padre.anillos : ring;
  let padreDir = null;
  const tapa = new THREE.Vector4(0, 1, 0, 2);
  if (padre) {
    // el gigante cuelga fijo en el cielo (luna acoplada por marea)
    const az = rng.range(-1.1, 1.1), el = rng.range(0.24, 0.55);
    padreDir = V3(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)).normalize();
    const D = padre.distancia;
    u.uPadreC.value.copy(padreDir).multiplyScalar(D);
    u.uPadreAxis.value.set(rng.range(-0.45, 0.45), 1, rng.range(-0.3, 0.3)).normalize();
    tapa.set(padreDir.x, padreDir.y, padreDir.z, Math.cos(Math.asin(Math.min(0.999, 1 / D)) * 1.004));
  }
  if (anillos) {
    u.uRingOn.value = 1;
    u.uRingIn.value = anillos.inner || 1.4; u.uRingOut.value = anillos.outer || 2.4; u.uRingOp.value = clamp(anillos.opacity ?? 0.7, 0.15, 0.95);
    u.uRingA.value = toColor(anillos.colorA ?? 0xd8c8a8); u.uRingB.value = toColor(anillos.colorB ?? 0x8a7a6a); u.uRingFreq.value = anillos.freq || 60;
    if (padre) { u.uRingC.value.copy(u.uPadreC.value); u.uRingN.value.copy(u.uPadreAxis.value); }
    else { u.uRingC.value.set(0, -1, 0); u.uRingN.value.copy(eje); }
  }
  const mat = new THREE.ShaderMaterial({ vertexShader: CIELO_VERT, fragmentShader: CIELO_FRAG, uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false });
  const domo = new THREE.Mesh(new THREE.SphereGeometry(radio, 48, 24), mat);
  domo.renderOrder = -1000; domo.frustumCulled = false;
  grupo.add(domo);

  // estrellas
  const nE = cfg.estrellas;
  const pos = new Float32Array(nE * 3), mag = new Float32Array(nE), cc = new Float32Array(nE * 3);
  const r2 = makeRng(P.seed, 'estrellas');
  const tmp = V3(), galN = tex.galN;
  for (let i = 0; i < nE; i++) {
    // concentración en la banda galáctica
    do { tmp.set(r2() * 2 - 1, r2() * 2 - 1, r2() * 2 - 1); } while (tmp.lengthSq() > 1 || tmp.lengthSq() < 0.01);
    tmp.normalize();
    if (r2() < 0.45) { const b = tmp.dot(galN); tmp.addScaledVector(galN, -b * 0.8).normalize(); }
    tmp.multiplyScalar(radio * 0.96);
    pos[i * 3] = tmp.x; pos[i * 3 + 1] = tmp.y; pos[i * 3 + 2] = tmp.z;
    const m = Math.pow(r2(), 9);
    mag[i] = 0.10 + 0.32 * Math.pow(r2(), 2) + m * 2.4;
    const tc = r2();
    const c = tc < 0.16 ? hsl(0.6, 0.6, 0.8) : tc < 0.28 ? hsl(0.08, 0.7, 0.75) : tc < 0.33 ? hsl(0.02, 0.8, 0.7) : tc < 0.40 ? hsl(0.78, 0.5, 0.8) : hsl(0.12, 0.15, 0.92);
    cc[i * 3] = c.r; cc[i * 3 + 1] = c.g; cc[i * 3 + 2] = c.b;
  }
  const gE = new THREE.BufferGeometry();
  gE.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  gE.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
  gE.setAttribute('aCol', new THREE.BufferAttribute(cc, 3));
  const uE = { uStarK: u.uStarK, uT: U.uT, uTwinkle: { value: clamp(P.densAtmo, 0, 1) }, uPx: { value: cfg.px || 1.6 }, uTapa: { value: tapa }, uCamY: u.uCamY, uTexN: U.uTexN, uCloudOff: U.uCloudOff, uCloudH: U.uCloudH, uCloudCov: U.uCloudCov };
  const matE = new THREE.ShaderMaterial({ vertexShader: ESTRELLAS_VERT, fragmentShader: ESTRELLAS_FRAG, uniforms: uE, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const estrellas = new THREE.Points(gE, matE);
  estrellas.frustumCulled = false; estrellas.renderOrder = -950;
  grupo.add(estrellas);

  // lunas
  const lunas = [];
  const gLuna = new THREE.SphereGeometry(1, 48, 24);
  for (const L of P.cielo.lunas) {
    const cols = L.colores.slice(0, 4);
    const um = { uSunDir: U.uSunDir, uZenith: U.uZenith, uHorizon: U.uHorizon, uSunGlow: U.uSunGlow, uSunset: U.uSunset, uFogDens: U.uFogDens, uFogFall: U.uFogFall, uFogBase: U.uFogBase, uFogCueva: u.uFogCueva, uViewDist: U.uViewDist, uNight: U.uNight, uT: U.uT,
      uCols: { value: cols }, uSunCol: u.uSunCol, uSeed: { value: hashString(String(L.seed)) % 97 }, uWash: { value: 1 } };
    const m = new THREE.Mesh(gLuna, new THREE.ShaderMaterial({ vertexShader: LUNA_VERT, fragmentShader: LUNA_FRAG, uniforms: um, depthWrite: false }));
    m.renderOrder = -900; m.frustumCulled = false;
    grupo.add(m);
    lunas.push({ L, m, um, dir: V3() });
  }

  /* --- sol, luces y colores según la hora --- */
  const sol = new THREE.DirectionalLight(0xffffff, 3);
  sol.castShadow = !!cfg.sombras;
  const extS = cfg.sombraExt || 60;
  if (sol.castShadow) {
    const sh = sol.shadow; sh.mapSize.set(cfg.sombras, cfg.sombras);
    sh.camera.left = -extS; sh.camera.right = extS; sh.camera.top = extS; sh.camera.bottom = -extS; sh.camera.near = 1; sh.camera.far = 900;
    sh.bias = -0.0005; sh.normalBias = 0.05;
  }
  const hemi = new THREE.HemisphereLight(0x8899cc, 0x332211, 0.6);
  grupo.add(sol, sol.target, hemi);

  const est = P.cielo.estrella.color.clone();
  { const l = Math.max(est.r, est.g, est.b); est.lerp(new THREE.Color(l, l, l), 0.42); } // el ojo se acostumbra al color de la estrella: el suelo conserva el suyo
  const atmo = P.cielo.atmo.clone();
  const aH = colorHSL(atmo);
  const dens = P.densAtmo;
  const visDens = smooth(0.03, 0.55, dens);
  // colores del día: si el planeta los trae (mundos exóticos), mandan
  const zenDia = P.cielo.dia ? P.cielo.dia.clone().multiplyScalar(0.62) : hsl(aH.h, clamp(aH.s * 1.15 + 0.12, 0, 1), clamp(aH.l * 0.46, 0.12, 0.40));
  const horDia = P.cielo.horizonte ? P.cielo.horizonte.clone().multiplyScalar(0.82) : mixColor(hsl(aH.h, aH.s * 0.85, clamp(aH.l * 0.98 + 0.03, 0.42, 0.74)), new THREE.Color(0.8, 0.8, 0.82), 0.16);
  const nocheBase = P.cielo.noche ? P.cielo.noche.clone().multiplyScalar(0.8) : mixColor(hsl(0.74, 0.6, 0.030), hsl(aH.h, 0.5, 0.028), 0.35);
  // atardecer: en cielos azules/violetas, cálido; en cielos cálidos (tipo Marte), azul
  const huePuesta = aH.h > 0.4 && aH.h < 0.92 ? 0.03 + (aH.h - 0.4) * 0.12 : fract(aH.h + 0.5);
  const puesta = hsl(huePuesta, 0.85, 0.55);
  const niebla = P.niebla.color ? P.niebla.color.clone() : null;
  const sueloCol = P.pal.tierra[1].clone().multiplyScalar(0.55);
  const blanco = new THREE.Color(1, 1, 1);
  // luz de noche: la luna más clara, el gigante o el resplandor de la galaxia
  const luzGal = V3(rng.range(-0.6, 0.6), 1, rng.range(-0.7, 0.2)).normalize();
  const dirNoche = luzGal.clone();
  const colNoche = new THREE.Color(0.55, 0.60, 1.0);

  const _sd = V3(), _q = new THREE.Quaternion(), _m4 = new THREE.Matrix4(), _r = V3(), _up = V3(), _c = V3(), _luz = V3(), _fo = V3(), _fd = V3(), _gr = new THREE.Color();
  const estado = { dia: 1, elev: 0, eclipse: 0, flash: 0, crep: 0, siguienteRayo: 4 + rng() * 10, exposicion: 1 };
  function direccionCuerpo(H, decl, out) {
    // H: ángulo horario (0 = mediodía). Sur en el meridiano: M = (0, cos lat, sin lat)
    const cH = Math.cos(H), sH = Math.sin(H), cD = Math.cos(decl);
    return out.set(-cD * sH, eje.y * Math.sin(decl) + Math.cos(lat) * cD * cH, eje.z * Math.sin(decl) + Math.sin(lat) * cD * cH).normalize();
  }
  const decl = P.inclinacion * Math.sin(P.estacion);
  /** Dirección hacia el sol a una hora local. */
  function haciaSol(hora, out) { return direccionCuerpo((hora / 24 - 0.5) * TAU, decl, out); }
  function relampago(k = 1) {
    estado.flash = 0.6 + rng() * 0.6;
    const a = rng() * TAU, r = 0.35 + rng() * 0.6; u.uFlashDir.value.set(Math.cos(a) * r, Math.sin(a) * r);
    return { fuerza: k, ang: a, dist: 600 + rng() * 5200 };
  }
  function actualizar(hora, dt, cam, extra = {}) {
    // hora: 0..24 local
    haciaSol(hora, _sd);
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
    estado.dia = dia; U.uDia.value = dia;
    const crep = smooth(-0.24, -0.02, e) * (1 - smooth(0.04, 0.42, e)) * (1 - ecl);
    estado.crep = crep;
    U.uNight.value = Math.max(1 - smooth(-0.12, 0.08, e), ecl * 0.9);
    // cúpula
    const zen = U.uZenith.value.copy(zenDia).multiplyScalar(visDens); zen.lerpColors(nocheBase, zen.clone(), dia);
    const hor = U.uHorizon.value.copy(horDia).multiplyScalar(lerp(0.08, 1, visDens)); hor.lerpColors(nocheBase.clone().multiplyScalar(1.9).add(hsl(aH.h, 0.4, 0.018)), hor.clone(), dia);
    hor.lerp(puesta.clone().multiplyScalar(0.75), crep * 0.55 * visDens);
    zen.lerp(hsl(0.75, 0.55, 0.16), crep * 0.30 * visDens);
    if (niebla) hor.lerp(niebla.clone().multiplyScalar(lerp(0.12, 0.85, dia)), 0.45 * clamp(P.niebla.densidad, 0, 1));
    const gr = extra.gris || 0, ti = extra.tinte?.k || 0, velo = (1 - 0.80 * gr) * (1 - 0.72 * ti); // cielo cubierto y polvo en el aire
    if (gr > 0) { const l = hor.r * 0.3 + hor.g * 0.5 + hor.b * 0.2; _gr.setRGB(l * 0.74, l * 0.77, l * 0.86); hor.lerp(_gr, gr * 0.62); zen.lerp(_gr.multiplyScalar(0.55), gr * 0.88); hor.multiplyScalar(1 - 0.46 * gr * gr); zen.multiplyScalar(1 - 0.5 * gr * gr); }
    if (ti > 0) { _gr.copy(extra.tinte.c).multiplyScalar(lerp(0.022, 0.74, dia)); hor.lerp(_gr, ti * 0.94); zen.lerp(_gr.multiplyScalar(0.9), ti * 0.86); }
    U.uSunset.value.copy(puesta).multiplyScalar(crep * 0.7 * visDens * velo);
    // color del sol que llega al suelo (enrojece cerca del horizonte si hay atmósfera)
    const trans = mixColor(puesta, blanco, smooth(-0.02, 0.32, e));
    const solCol = est.clone().multiply(mixColor(blanco, trans, visDens));
    u.uSunCol.value.copy(solCol).multiplyScalar((1 - ecl) * velo * velo);
    U.uSunGlow.value.copy(solCol).multiplyScalar((0.10 + 0.62 * visDens) * smooth(-0.2, 0.05, e) * (1 - ecl) * velo);
    U.uSunCol.value.copy(solCol).multiplyScalar(velo);
    // luces: de día el sol, de noche la luna (la misma luz con sombras cambia de dueño cuando está apagada)
    const kSol = smooth(-0.04, 0.12, e) * (1 - ecl);
    let kNoche = 0;
    if (kSol < 0.004) {
      let mejor = 0.05; dirNoche.copy(luzGal);
      for (const l of lunas) { const v = Math.max(0, l.dir.y - 0.05) * l.L.radioAngular * 14 * (0.25 + 0.75 * clamp(0.5 - 0.5 * l.dir.dot(_sd), 0, 1)); if (v > mejor) { mejor = v; dirNoche.copy(l.dir); } }
      if (padreDir && mejor < 0.5) { mejor = 0.5; dirNoche.copy(padreDir); }
      kNoche = smooth(-0.04, -0.14, e - ecl) * clamp(0.28 + mejor * 0.5, 0.28, 0.75);
      dirNoche.y = Math.max(dirNoche.y, 0.22); dirNoche.normalize();
      _luz.copy(dirNoche);
      sol.color.copy(colNoche).lerp(padre ? padre.atmo : atmo, 0.28);
      sol.intensity = kNoche * velo;
    } else {
      _luz.copy(_sd); _luz.y = Math.max(_luz.y, 0.035);
      sol.color.copy(solCol);
      sol.intensity = 3.3 * kSol * velo;
    }
    hemi.color.copy(zen).lerp(hor, 0.55).multiplyScalar(1.25);
    if (P.luzAmbiente) hemi.color.lerp(P.luzAmbiente, 0.4 * dia);
    hemi.groundColor.copy(sueloCol).multiplyScalar(0.30 + 0.60 * dia);
    // con el sol bajo casi toda la luz del suelo viene del cielo, que sigue claro: sin esto, el paisaje se queda en silueta negra
    hemi.intensity = lerp(0.6, 1.35, dia) * lerp(0.42, 1, visDens) * (1 + 0.9 * visDens * smooth(0.42, 0.12, e) * smooth(-0.24, -0.05, e) * (1 - ecl)) + (1 - dia) * 0.75;
    hemi.color.lerp(new THREE.Color(0.20, 0.20, 0.42), (1 - dia) * 0.75);
    // y lo que tapa una montaña recibe algo más, pero nunca tanto como lo que está al sol
    { const l = (c) => c.r * 0.3 + c.g * 0.59 + c.b * 0.11; U.uFondo.value = visDens * Math.min(0.7, 0.7 * sol.intensity * _luz.y * l(sol.color) / Math.max(0.02, l(hemi.color) * hemi.intensity)); }
    if (padre) hemi.color.addScaledVector?.(padre.atmo, 0);
    // la luz sigue al jugador para las sombras, a saltos de un téxel para que no tiemblen
    _r.set(0, 1, 0).cross(_luz).normalize(); _up.copy(_luz).cross(_r).normalize();
    const texel = (2 * extS) / (cfg.sombras || 1024);
    _fo.copy(cam); if (extra.foco) { _fd.copy(extra.foco).sub(cam); _fd.addScaledVector(_luz, -_fd.dot(_luz)); _fo.addScaledVector(_fd, Math.min(1, 0.4 * extS / Math.max(1e-3, _fd.length()))); } // al bajar, corrida hacia la plataforma: caben la lanzadera y el sitio donde se posa
    const a = Math.round(_fo.dot(_r) / texel) * texel, b = Math.round(_fo.dot(_up) / texel) * texel, c = _fo.dot(_luz);
    _c.set(0, 0, 0).addScaledVector(_r, a).addScaledVector(_up, b).addScaledVector(_luz, c);
    sol.position.copy(_c).addScaledVector(_luz, 420);
    sol.target.position.copy(_c);
    sol.target.updateMatrixWorld();
    // niebla
    const base = { pantano: 2.2, hongos: 1.4, oceano: 0.95, archipielago: 0.85, vergel: 0.85, tundra: 0.95, desierto: 0.85, volcan: 1.35, nubes: 0.7 }[P.arq] ?? 0.6;
    const clima = extra.niebla ?? 1;
    U.uFogDens.value = (0.00003 + 0.00019 * dens * base * (0.5 + P.niebla.densidad)) * (1 + crep * 0.7 + (1 - dia) * 0.2) * clima;
    U.uFogFall.value = P.arq === 'pantano' ? 0.02 : P.arq === 'nubes' ? 0.004 : 0.0035;
    U.uFogBase.value = extra.nivel ?? 0;
    if (extra.bruma?.k > 0.001) { const b = extra.bruma; U.uFogFall.value = lerp(U.uFogFall.value, b.caida, b.k); U.uFogDens.value += b.k / b.vis; U.uFogBase.value += b.suelo * b.k; u.uVelo.value = b.k / b.vis / b.caida * Math.exp(-Math.max(0, cam.y - b.suelo) * b.caida); } else u.uVelo.value = 0;
    // estrellas: de noche, o siempre si casi no hay atmósfera
    const noche = 1 - smooth(0.0, 0.5, dia * visDens + 0.03);
    u.uStarK.value = P.cielo.estrellasDeDia ? Math.max(noche, lerp(1, 0.4, dia * Math.max(visDens, 0.35))) : noche * (1 - crep * 0.3);
    u.uNebK.value = P.cielo.estrellasDeDia ? lerp(0.62, 0.16, dia) : noche * 0.62 * (1 - crep * 0.5);
    { const tapa2 = (1 - 0.97 * Math.max(gr, ti)) ** 2 * Math.exp(-u.uVelo.value); u.uStarK.value *= tapa2; u.uNebK.value *= tapa2; }
    // nubes (con la posición del jugador, para que se queden en su sitio al andar)
    nubeBase.x += dt * 0.0032 * (0.4 + U.uWindK.value) * U.uWind.value.x; nubeBase.y += dt * 0.0032 * (0.4 + U.uWindK.value) * U.uWind.value.y;
    U.uCloudOff.value.set(nubeBase.x + cam.x * NUBE_K, nubeBase.y + cam.z * NUBE_K);
    U.uCloudCov.value = clamp(P.cielo.nubes + (extra.nubes ?? 0), 0, 0.95);
    U.uSombraNube.value = P.cielo.nubes > 0.04 ? 0.68 * smooth(0.05, 0.25, e) : 0;
    u.uCamY.value = cam.y;
    u.uCloudLit.value.copy(P.cielo.colorNubes).multiply(solCol).multiplyScalar(lerp(0.015, 0.82, dia) * lerp(1, 0.30, gr) * lerp(1, 0.5, ti));
    u.uCloudShade.value.copy(P.cielo.colorNubes).multiply(hor).multiplyScalar(lerp(0.35, 0.72, dia) * lerp(1, 0.72, gr));
    // auroras de noche
    u.uAurora.value = P.cielo.auroras * U.uNight.value * (0.65 + 0.35 * Math.sin(U.uT.value * 0.13));
    // relámpagos
    estado.flash = Math.max(0, estado.flash - dt * 5);
    const kRayos = Math.max(P.cielo.rayos * 0.35, extra.rayos || 0);
    if (kRayos > 0.02 && dt > 0) {
      estado.siguienteRayo -= dt;
      if (estado.siguienteRayo < 0) { estado.siguienteRayo = (3 + rng() * 14) / kRayos; extra.onRayo?.(relampago()); }
      else if (estado.flash > 0.4 && rng() < 0.15) estado.flash *= 0.5;
    }
    u.uFlash.value = estado.flash * (U.uCloudCov.value > 0.2 ? 1 : 0.3);
    if (estado.flash > 0) hemi.intensity += estado.flash * 1.6;
    // lunas: giran con el cielo
    const rot = (hora / 24) * TAU;
    for (const l of lunas) {
      const L = l.L;
      const Hl = (hora / 24 - 0.5) * TAU + L.fase + U.uT.value * TAU / (L.periodo * 60);
      direccionCuerpo(Hl, L.incl * 0.8 + decl * 0.3, l.dir);
      const d = radio * 0.82;
      l.m.position.copy(cam).addScaledVector(l.dir, d);
      l.m.scale.setScalar(Math.tan(L.radioAngular) * d);
      l.m.rotation.y = L.fase;
      l.um.uWash.value = lerp(1.0, 0.45, dia * visDens);
    }
    // estrellas y domo siguen a la cámara; las estrellas y la nebulosa giran con la noche
    domo.position.copy(cam);
    estrellas.position.copy(cam);
    _q.setFromAxisAngle(eje, -rot);
    estrellas.quaternion.copy(_q);
    u.uNebM.value.setFromMatrix4(_m4.makeRotationFromQuaternion(_q.invert()));
    // exposición recomendada: más alta de noche para que se vea por dónde se anda
    estado.exposicion = lerp(1.75, 1.0, dia) * (P.densAtmo < 0.15 ? 0.92 : 1);
    return estado;
  }
  function dispose() {
    domo.geometry.dispose(); mat.dispose(); gE.dispose(); matE.dispose(); gLuna.dispose();
    for (const l of lunas) l.m.material.dispose();
    sol.shadow?.map?.dispose?.(); sol.dispose?.(); hemi.dispose?.();
  }
  return { grupo, sol, hemi, domo, actualizar, haciaSol, relampago, dispose, estado, eje, uniforms: u, padreDir, lunas, luz: _luz };
}
