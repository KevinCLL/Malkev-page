
/* ---------------------------------------------------------------------
   Atmósfera compartida: uniforms comunes, color del cielo, perspectiva
   aérea (niebla con altura) y curvatura del planeta. Todos los materiales
   de la escena pasan por `parchear()` para que el horizonte, el cielo y
   el terreno lejano se fundan con los mismos colores, y para que la
   linterna del casco y las luces de plantas y cristales bañen todo.
   --------------------------------------------------------------------- */
const MAX_PUNTOS = 6;
function crearUniformsComunes() {
  return {
    uT: { value: 0 },
    uSunDir: { value: V3(0.3, 0.6, -0.5).normalize() },
    uSunCol: { value: new THREE.Color(1, 1, 1) },
    uZenith: { value: new THREE.Color(0.2, 0.35, 0.8) },
    uHorizon: { value: new THREE.Color(0.7, 0.75, 0.9) },
    uSunGlow: { value: new THREE.Color(1, 0.9, 0.7) },
    uSunset: { value: new THREE.Color(0, 0, 0) },
    uFogDens: { value: 0.00012 },
    uFogFall: { value: 0.0015 },
    uFogBase: { value: 0 },
    uFogCueva: { value: new THREE.Vector4(0, 0, 0, 0) }, // color + densidad del polvo dentro de una cueva
    uViewDist: { value: 6000 },
    uCurv: { value: 1 / (2 * 800000) },
    uNight: { value: 0 },
    uDia: { value: 1 },
    uWind: { value: new THREE.Vector2(1, 0) },
    uWindK: { value: 0.5 },
    uMojado: { value: 0 }, // suelo mojado por la lluvia
    uLluvia: { value: 0 },
    uPie: { value: V3(0, -1e4, 0) },
    uLampOn: { value: 0 },
    uLampPos: { value: V3() },
    uLampDir: { value: V3(0, 0, -1) },
    uLampCol: { value: new THREE.Color(1, 0.95, 0.85) },
    uTexN: { value: null },
    uCloudOff: { value: new THREE.Vector2() },
    uCloudH: { value: 1500 },
    uCloudCov: { value: 0 },
    uSombraNube: { value: 0 },
    uSombraRel: { value: null }, uSombraRelP: { value: new THREE.Vector4(0, 0, 0, 1) }, uSombraRelQ: { value: new THREE.Vector2() }, // sombra del relieve (05-sombra.js)
    uFondo: { value: 0 }, // luz del cielo de más donde el relieve tapa el sol
    uPtN: { value: 0 },
    uPtPos: { value: Array.from({ length: MAX_PUNTOS }, () => new THREE.Vector4(0, -1e5, 0, 1)) },
    uPtCol: { value: Array.from({ length: MAX_PUNTOS }, () => new THREE.Color(0, 0, 0)) },
  };
}

const GLSL_ATMO = /* glsl */`
uniform vec3 uSunDir;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunGlow;
uniform vec3 uSunset;
uniform float uFogDens;
uniform float uFogFall;
uniform float uFogBase;
uniform vec4 uFogCueva;
uniform float uViewDist;
uniform float uNight;
vec3 spSky(vec3 dir){
  float h=dir.y;
  float hz=max(h,0.0);
  vec3 c=mix(uHorizon,uZenith,pow(hz,0.42));
  c=mix(c,uHorizon*0.82,clamp(-h*3.0,0.0,1.0));
  float mu=clamp(dot(dir,uSunDir),0.0,1.0); // con tope: con 1,05 elevado a 420 sale un destello infinito y el halo deja la pantalla en negro
  c+=uSunGlow*(pow(mu,5.0)*0.10+pow(mu,36.0)*0.16+pow(mu,420.0)*0.5);
  c+=uSunset*exp(-abs(h)*5.0)*pow(mu*0.5+0.5,3.5);
  return c;
}
float spFog(vec3 wp,out vec3 dir){
  vec3 v=wp-cameraPosition;
  float d=length(v);
  dir=v/max(d,1e-4);
  float b=uFogFall;
  float k=dir.y*b;
  float integ=abs(k)<1e-5?d:(1.0-exp(-d*k))/k;
  float oy=cameraPosition.y-uFogBase;
  float f=1.0-exp(-uFogDens*exp(-clamp(oy*b,-3.0,20.0))*integ);
  f=max(f,smoothstep(uViewDist*0.55,uViewDist*0.98,d));
  return clamp(f,0.0,1.0);
}
vec3 spAtmo(vec3 col,vec3 wp){
  vec3 dir;
  float f=spFog(wp,dir);
  col=mix(col,spSky(dir),f);
  if(uFogCueva.w>0.0)col=mix(col,uFogCueva.rgb,1.0-exp(-uFogCueva.w*distance(wp,cameraPosition)));
  return col;
}
`;

// Linterna del casco y luces puntuales baratas (plantas luminosas, cristales, balizas de la plataforma).
const GLSL_LAMPARA = /* glsl */`
uniform float uLampOn;
uniform vec3 uLampPos;
uniform vec3 uLampDir;
uniform vec3 uLampCol;
uniform int uPtN;
uniform vec4 uPtPos[${MAX_PUNTOS}];
uniform vec3 uPtCol[${MAX_PUNTOS}];
vec3 spLampara(vec3 wp,vec3 n,vec3 albedo){
  vec3 s=vec3(0.0);
  if(uLampOn>0.01){
    vec3 l=uLampPos-wp;
    float d=length(l); l/=max(d,1e-3);
    float ca=dot(-l,uLampDir);
    float cone=smoothstep(0.80,0.97,ca)*0.85+smoothstep(0.35,0.95,ca)*0.15;
    float att=1.0/(1.0+0.035*d*d);
    s+=uLampCol*uLampOn*cone*att*(max(dot(n,l),0.0)*0.85+0.15)*1.7;
  }
  for(int i=0;i<${MAX_PUNTOS};i++){
    if(i>=uPtN)break;
    vec3 l=uPtPos[i].xyz-wp;
    float r=uPtPos[i].w;
    float d2=dot(l,l);
    float f=clamp(1.0-d2/(r*r),0.0,1.0);
    if(f>0.0)s+=uPtCol[i]*f*f*(max(dot(n,l*inversesqrt(max(d2,1e-3))),0.0)*0.7+0.3)/(1.0+d2*0.12);
  }
  return s*albedo;
}
`;

// Sombra de las nubes (la misma densidad que se ve en el cielo) y del relieve lejano sobre el paisaje.
const GLSL_SOMBRA_NUBE = /* glsl */`
uniform sampler2D uTexN;
uniform vec2 uCloudOff;
uniform float uCloudH;
uniform float uCloudCov;
uniform float uSombraNube;
uniform sampler2D uSombraRel;
uniform vec4 uSombraRelP;
uniform vec2 uSombraRelQ;
uniform float uFondo;
float spSombraRelieve(vec3 wp){
  vec2 q=(wp.xz-uSombraRelP.xy)*uSombraRelP.z; float b=max(abs(q.x),abs(q.y));
  vec2 s=texture2D(uSombraRel,q+0.5).xy,d=wp.xz-cameraPosition.xz;
  float y=wp.y+dot(d,d)*uSombraRelQ.y-uSombraRelQ.x-mix(s.x,s.y,uSombraRelP.w);
  return mix(1.0,smoothstep(-4.0,-0.5,y),smoothstep(0.5,0.42,b));
}
float spNubes(vec3 wp){
  if(uSombraNube<0.01)return 1.0;
  vec2 p=(wp.xz-cameraPosition.xz+uSunDir.xz/max(uSunDir.y,0.15)*max(uCloudH-wp.y,60.0))*0.000105+uCloudOff;
  vec4 a=texture2D(uTexN,p);
  float n=a.r*0.56+a.g*0.30+texture2D(uTexN,p*4.7+0.31).g*0.14;
  float th=mix(0.80,0.40,uCloudCov);
  return 1.0-smoothstep(th-0.03,th+0.17,n)*uSombraNube;
}
float spSombraNube(vec3 wp){ return spSombraRelieve(wp)*spNubes(wp); }
`;

// reflejo barato del cielo en metales, cristales y agua tranquila
const GLSL_ESPEJO = /* glsl */`
uniform vec3 uSueloRef;
vec3 spEspejo(vec3 v,vec3 n,float rug){
  vec3 r=reflect(v,n);
  vec3 arriba=spSky(normalize(vec3(r.x,abs(r.y)+rug*0.25,r.z)));
  float nb=texture2D(uTexN,r.xz/(abs(r.y)+0.35)*0.10+uCloudOff*0.2).r;
  arriba+=uHorizon*smoothstep(0.52,0.75,nb)*0.35*(1.0-rug);
  return mix(uSueloRef*(0.10+0.90*uDia)+uHorizon*0.12,arriba,smoothstep(-0.25-rug*0.5,0.12+rug*0.5,r.y));
}
`;

// Curvatura: cuanto más lejos de la cámara, más baja el suelo (horizonte de planeta).
const GLSL_CURVA_PARS = /* glsl */`
uniform float uCurv;
uniform float uT;
varying vec3 vSpWorld;
`;
const GLSL_PROJECT = /* glsl */`
vec4 spW=vec4(transformed,1.0);
#ifdef USE_INSTANCING
  spW=instanceMatrix*spW;
#endif
spW=modelMatrix*spW;
SP_WORLD_HOOK
vec2 spD=spW.xz-cameraPosition.xz;
spW.y-=dot(spD,spD)*uCurv;
vSpWorld=spW.xyz;
vec4 mvPosition=viewMatrix*spW;
gl_Position=projectionMatrix*mvPosition;
`;

// el mapa de sombras cercano se apaga hacia su borde: si no, el corte se ve como un cuadrado que se mueve con la cámara
const LUCES_CON_BORDE = THREE.ShaderChunk.lights_fragment_begin.replace(/(directLight\.color \*= \( directLight\.visible && receiveShadow \) \? )(getShadow\( directionalShadowMap\[ i \][^;]*?\))( : 1\.0;)/, '$1mix(1.0,$2,spBordeSombra(vDirectionalShadowCoord[ i ]))$3');
const GLSL_BORDE_SOMBRA = 'float spBordeSombra(vec4 c){ vec2 q=abs(c.xy/c.w-0.5)*2.0; return smoothstep(1.0,0.72,max(q.x,q.y)); }\n';

/**
 * Parchea un material de Three para que use la atmósfera, la curvatura y las luces propias.
 * o = { uniforms, vertPars, vertNormal, vertBegin, mundo, vertFin, fragPars, color, rough, normal, emis, luz, final, sinLampara }
 * `clave` identifica el programa: tiene que ser única para cada parche distinto.
 */
function parchear(mat, U, clave, o = {}) {
  mat.fog = false;
  mat.onBeforeCompile = (sh) => {
    for (const k in U) sh.uniforms[k] = U[k];
    if (o.uniforms) for (const k in o.uniforms) sh.uniforms[k] = o.uniforms[k];
    let vs = sh.vertexShader, fs = sh.fragmentShader;
    vs = vs.replace('#include <common>', '#include <common>\n' + GLSL_CURVA_PARS + (o.vertPars || ''));
    vs = vs.replace('#include <project_vertex>', GLSL_PROJECT.replace('SP_WORLD_HOOK', o.mundo || ''));
    if (o.vertBegin) vs = vs.replace('#include <begin_vertex>', o.vertBegin);
    if (o.vertNormal) vs = vs.replace('#include <beginnormal_vertex>', o.vertNormal);
    if (o.vertFin) vs = vs.replace('#include <fog_vertex>', '#include <fog_vertex>\n' + o.vertFin);
    fs = fs.replace('#include <common>', '#include <common>\nvarying vec3 vSpWorld;\nuniform float uT;\nuniform float uDia;\n' + (o.ruido ? GLSL_RUIDO : '') + GLSL_ATMO + GLSL_SOMBRA_NUBE + GLSL_BORDE_SOMBRA + GLSL_LAMPARA + (o.fragPars || ''));
    fs = fs.replace('#include <lights_fragment_begin>', LUCES_CON_BORDE);
    if (o.color) fs = fs.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.color);
    if (o.rough) fs = fs.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + o.rough);
    if (o.normal) fs = fs.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.normal);
    if (o.emis) fs = fs.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + o.emis);
    // spSo: sol que llega entre el relieve y las nubes (lo usan también los parches de cada material). En la sombra de una montaña se ve más el cielo, como cuando el ojo se acostumbra
    let luz = 'float spRe=spSombraRelieve(vSpWorld),spSo=spRe*spNubes(vSpWorld); reflectedLight.directDiffuse*=spSo; reflectedLight.indirectDiffuse*=1.0+uFondo*(1.0-spRe);\n{ vec3 es=reflectedLight.directSpecular*spSo; reflectedLight.directSpecular=es/(1.0+max(es.r,max(es.g,es.b))*0.11); }\n' + (o.luz || '');
    if (!o.sinLampara) luz += '\nreflectedLight.directDiffuse+=spLampara(vSpWorld,inverseTransformDirection(normal,viewMatrix),diffuseColor.rgb);';
    fs = fs.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + luz);
    fs = fs.replace('#include <opaque_fragment>', (o.final || '') + '\noutgoingLight=clamp(spAtmo(outgoingLight,vSpWorld),0.0,48.0);\n#include <opaque_fragment>');
    sh.vertexShader = vs; sh.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => 'sp-' + clave;
  return mat;
}

/** Material de profundidad con la misma deformación de vértices (para que las sombras se animen igual). */
function profundidad(U, clave, o = {}) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    for (const k in U) sh.uniforms[k] = U[k];
    if (o.uniforms) for (const k in o.uniforms) sh.uniforms[k] = o.uniforms[k];
    let vs = sh.vertexShader;
    vs = vs.replace('#include <common>', '#include <common>\n' + GLSL_CURVA_PARS + (o.vertPars || ''));
    if (o.vertBegin) vs = vs.replace('#include <begin_vertex>', (o.vertNormal ? 'vec3 objectNormal=normal;\n' : '') + o.vertBegin);
    vs = vs.replace('#include <project_vertex>', GLSL_PROJECT.replace('SP_WORLD_HOOK', o.mundo || '').replace('spW.y-=dot(spD,spD)*uCurv;', '').replace('vec2 spD=spW.xz-cameraPosition.xz;', ''));
    sh.vertexShader = vs;
  };
  m.customProgramCacheKey = () => 'spd-' + clave;
  return m;
}
