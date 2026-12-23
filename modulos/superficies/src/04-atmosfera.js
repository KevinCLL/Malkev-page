
/* ---------------------------------------------------------------------
   Atmósfera compartida: uniforms comunes, color del cielo, perspectiva
   aérea (niebla con altura) y curvatura del planeta. Todos los materiales
   de la escena pasan por `parchear()` para que el horizonte, el cielo y
   el terreno lejano se fundan con los mismos colores.
   --------------------------------------------------------------------- */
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
    uViewDist: { value: 6000 },
    uCurv: { value: 1 / (2 * 800000) },
    uNight: { value: 0 },
    uWind: { value: new THREE.Vector2(1, 0) },
    uWindK: { value: 0.5 },
    uLampOn: { value: 0 },
    uLampPos: { value: V3() },
    uLampDir: { value: V3(0, 0, -1) },
    uLampCol: { value: new THREE.Color(1, 0.95, 0.85) },
    uCloudCov: { value: 0 },
    uCloudK: { value: 0 },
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
uniform float uViewDist;
uniform float uNight;
vec3 spSky(vec3 dir){
  float h=dir.y;
  float hz=max(h,0.0);
  vec3 c=mix(uHorizon,uZenith,pow(hz,0.42));
  c=mix(c,uHorizon*0.82,clamp(-h*3.0,0.0,1.0));
  float mu=max(dot(dir,uSunDir),0.0);
  c+=uSunGlow*(pow(mu,9.0)*0.5+pow(mu,90.0)*1.4);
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
  float f=1.0-exp(-uFogDens*exp(-oy*b)*integ);
  f=max(f,smoothstep(uViewDist*0.55,uViewDist*0.98,d));
  return clamp(f,0.0,1.0);
}
vec3 spAtmo(vec3 col,vec3 wp){
  vec3 dir;
  float f=spFog(wp,dir);
  return mix(col,spSky(dir),f);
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

/**
 * Parchea un material estándar de Three para que use la atmósfera y la curvatura.
 * o.vert / o.frag: { pars, ... } trozos extra; o.mundo: código GLSL que modifica spW (posición mundo) antes de curvar.
 */
function parchear(mat, U, clave, o = {}) {
  mat.fog = false;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    for (const k in U) sh.uniforms[k] = U[k];
    if (o.uniforms) for (const k in o.uniforms) sh.uniforms[k] = o.uniforms[k];
    let vs = sh.vertexShader, fs = sh.fragmentShader;
    vs = vs.replace('#include <common>', '#include <common>\n' + GLSL_CURVA_PARS + (o.vertPars || ''));
    vs = vs.replace('#include <project_vertex>', GLSL_PROJECT.replace('SP_WORLD_HOOK', o.mundo || ''));
    if (o.vertBegin) vs = vs.replace('#include <begin_vertex>', o.vertBegin);
    if (o.vertNormal) vs = vs.replace('#include <beginnormal_vertex>', o.vertNormal);
    if (o.vertFin) vs = vs.replace('#include <fog_vertex>', '#include <fog_vertex>\n' + o.vertFin);
    fs = fs.replace('#include <common>', '#include <common>\nvarying vec3 vSpWorld;\nuniform float uT;\n' + GLSL_RUIDO + GLSL_ATMO + (o.fragPars || ''));
    if (o.color) fs = fs.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.color);
    if (o.rough) fs = fs.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + o.rough);
    if (o.normal) fs = fs.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.normal);
    if (o.emis) fs = fs.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + o.emis);
    if (o.luz) fs = fs.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + o.luz);
    fs = fs.replace('#include <opaque_fragment>', (o.final || '') + '\noutgoingLight=spAtmo(outgoingLight,vSpWorld);\n#include <opaque_fragment>');
    sh.vertexShader = vs; sh.fragmentShader = fs;
    if (prev) prev(sh, r);
    mat.userData.shader = sh;
  };
  mat.customProgramCacheKey = () => 'sp-' + clave;
  return mat;
}

// Linterna del casco calculada a mano (para los shaders propios: cuevas y agua).
const GLSL_LAMPARA = /* glsl */`
uniform float uLampOn;
uniform vec3 uLampPos;
uniform vec3 uLampDir;
uniform vec3 uLampCol;
vec3 spLampara(vec3 wp,vec3 n,vec3 albedo){
  if(uLampOn<0.01)return vec3(0.0);
  vec3 l=uLampPos-wp;
  float d=length(l); l/=max(d,1e-3);
  float cone=smoothstep(0.82,0.95,dot(-l,uLampDir));
  float att=1.0/(1.0+0.09*d*d);
  return albedo*uLampCol*uLampOn*cone*att*max(dot(n,l),0.0)*9.0;
}
`;
