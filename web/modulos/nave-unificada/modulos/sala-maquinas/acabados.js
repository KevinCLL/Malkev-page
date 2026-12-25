// acabados.js · los dos programas de sombreado de todo lo sólido de la sala de máquinas: uno opaco y otro transparente.
//
// En Windows, cada programa distinto con la iluminación de la nave tarda alrededor de medio segundo en compilarse, y la sala
// llevaba doce. Cada pieza conserva su acabado, pero dentro de un mismo programa: el uniform smqClase dice qué rama le toca.
// Three reparte un programa entre dos materiales solo si coincide todo lo que entra en su clave (qué mapas llevan, vertexColors,
// defines, transparent, side…), así que aquí esas opciones son iguales para todos: las texturas van en uniforms propios, el
// reflejo de la sala lo llevan todos (con fuerza 0 si la pieza no lo quiere) y los atributos que a una geometría le falten valen cero.
import * as THREE from 'three';
import { GLSL_RAMPA_PLASMA, sanearSolido } from './comun.js';

const OPACO = { metal: 0, conducto: 1, reactor: 2, maquina: 3, rejilla: 4, pieza: 5, rotulo: 6 };
const TRANSPARENTE = { calco: 0, pintura: 1, vidrio: 2 };
export const R_ANILLO = 0.92;          // radio de los anillos del reactor: el bobinado se dibuja alrededor

let liso = null;
function blanco() {
  if (!liso) { liso = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); liso.needsUpdate = true; liso.userData.compartido = true; }
  return liso;
}

// Lo que reflejan los metales: el techo de la sala encendido, visto desde el centro (una pirámide de luz lavanda de catorce grados para arriba),
// y lo demás casi a oscuras. Cuanto más áspera la pieza, más se funde el borde. Es lo que daba un mapa de entorno de Three con las luces de la
// sala, pero sin hacerlo: pintarlo paraba la página una décima de segundo, y leerlo costaba otras dos de compilador en cada programa.
const REFLEJO = /* glsl */`uniform float smqRefl;
vec3 smqCielo(vec3 d, float r){
  float s = .9701 * d.y - .2425 * max(abs(d.x), abs(d.z)) - .06 * r * r;
  return mix(vec3(.006, .0037, .016), vec3(1.2285, .7212, 2.1992), 1. / (1. + exp(-s * (1. + .41 * s * s) / (.02 + r * r * (.99 - .62 * r)))));
}`;
const REFLEJO_2 = /* glsl */`#include <lights_fragment_maps>
{
  float a = material.roughness; vec3 r = normalize(mix(reflect(-geometryViewDir, geometryNormal), geometryNormal, a * a));
  radiance += smqRefl * smqCielo(inverseTransformDirection(r, viewMatrix), a);
  iblIrradiance += PI * smqRefl * smqCielo(inverseTransformDirection(geometryNormal, viewMatrix), 1.);
}`;

// Pulsos de plasma que corren por el conducto de energía
export const GLSL_PULSOS = GLSL_RAMPA_PLASMA + /* glsl */`
uniform float smqFase, smqPot, smqTemp, smqInest, smqVivo, smqTP;
float azarP(float n){ return fract(sin(n * 91.345 + 4.7) * 47453.545); }
vec2 pulsos(float s){
  float x = (s - smqFase) / 1.25 + smqInest * 0.10 * sin(s * 6.0 + smqTP * 11.0);
  float id = mod(floor(x), 64.0), f = fract(x);
  float amp = mix(1.0, 0.25 + 1.5 * azarP(id), clamp(0.18 + smqInest, 0.0, 1.0));
  float cola = exp(-(0.88 - f) * 5.5) * step(f, 0.88), cab = smoothstep(0.80, 0.88, f) * smoothstep(0.935, 0.89, f);
  float parp = 1.0 - smqInest * 0.75 * step(0.55, azarP(floor(smqTP * 17.0) + id * 3.0));
  return vec2(cola, cab) * amp * parp * smqVivo;
}
`;

/* =====================================================================================
   Opaco
   ===================================================================================== */
// Qué lleva cada varying según la clase:
//   metal, conducto  vLuz = emisión del vértice y recorrido · vTex = uv de la textura de rugosidad
//   reactor          vPin = rugosidad, metal y bobinado · vNob = tangente del hilo
//   maquina          vPin = color y sombra · vDat = rugosidad, metal, escarcha y altura · vLuz = lo que emite y recorrido del cable
//   rejilla          vNob = la cámara, en el espacio de la pieza
//   pieza            vPin = metal, rugosidad, emisión y resalte
//   rotulo           vTex = uv del dibujo
// Canales de luz de las máquinas (aMat.z): 1–11 smqLuz[i] · 12 tecla que parpadea · 13 barra (encendida si smqNivel > fase) ·
// 14 bobina · 15 vúmetro (fase = columna·12 + segmento)
const VERT = /* glsl */`#include <common>
attribute vec4 aCol, aMat; attribute vec3 aEmi, aAcabado; attribute float aS, aLargo;
uniform float smqClase, smqTiempo, smqActividad, smqAlerta, smqNivel, smqInestable; uniform vec3 smqLuz[12], smqEje;
varying vec4 vPin, vDat, vLuz; varying vec3 vObj, vNob; varying vec2 vTex;
float az(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }`;
const VERT_2 = /* glsl */`#include <begin_vertex>
int smqC = int(smqClase + .5);
vPin = vec4(0.); vDat = vec4(0.); vLuz = vec4(0.); vObj = position; vNob = normal; vTex = uv;
if (smqC == ${OPACO.maquina}) {
  int cn = int(aMat.z * 255. + .5); float f = aMat.w; vec3 k = vec3(0.), tinte = pow(aCol.rgb, vec3(2.2));
  vPin = aCol; vDat.xyz = vec3(aMat.xy, cn == 0 ? f : 0.); if (cn > 0) vPin.rgb *= cn == 12 ? .58 : .36;
  if (cn > 0 && cn < 12) k = smqLuz[cn];
  else if (cn == 12) {
    float h = az(f * 913. + 1.7), h2 = az(f * 377. + 9.1);
    float on = step(.6 - .28 * smqActividad, az(floor(smqTiempo * (.16 + h * .6) + h2 * 20.) * 1.37 + f * 211.));
    float b = mix(.07, .22 + .62 * h2 * h2, on) * (.35 + .65 * smqActividad);
    float avisa = step(h, .36) * smoothstep(.02, .3, smqAlerta), lat = .5 + .5 * sin(smqTiempo * mix(2.4, 4.4, smqAlerta) - position.x * 1.5);
    tinte = mix(tinte, mix(vec3(1., .52, .18), vec3(1., .10, .25), smoothstep(.55, .95, smqAlerta)), avisa);
    k = vec3(mix(b, .12 + 1.5 * lat * lat, avisa));
  }
  else if (cn == 13) k = vec3(mix(.05, .85, smoothstep(f - .012, f + .012, smqNivel)));
  else if (cn == 14) { float q = az(floor(smqTiempo * 17.) + f * 91.7); k = smqLuz[1] * (.92 + .08 * sin(smqTiempo * 1.7 + f * 40.)) * mix(1., q < .5 ? .1 + q * .5 : 1.3, smqInestable); }
  else if (cn == 15) { float c = floor(f * 255. / 12. + .001), s = f * 255. - c * 12.; float n = .42 + .26 * sin(smqTiempo * (1.1 + c * .37) + c * 2.1) + .2 * sin(smqTiempo * (2.9 + c * .21) + c * 4.7); k = vec3(mix(.05, .95, step(s / 12., n * (.3 + .7 * smqActividad)))); }
  vLuz = vec4(tinte * k, aLargo);
  if (aLargo > .5 && aLargo < 9.) { float u = smqTiempo * .13 + aLargo * .37, p = floor(u); transformed += smqEje * (mix(az(p + aLargo * 7.3), az(p + 1. + aLargo * 7.3), smoothstep(0., .16, fract(u))) - .5); }   // deslizadores motorizados
  vDat.w = (modelMatrix * vec4(transformed, 1.)).y;
}
else if (smqC == ${OPACO.pieza}) vPin = aMat;
else if (smqC == ${OPACO.reactor}) { vPin.xyz = aAcabado; vNob = normalMatrix * vec3(-position.z, 0., position.x); }
else if (smqC == ${OPACO.rejilla}) vNob = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;
else vLuz = vec4(aEmi, aS);`;

const FRAG = /* glsl */`#include <common>
precision highp sampler3D;
uniform float smqClase, smqDetalle, smqTiempo, smqActividad, smqNivel, smqResalte, smqTR, smqAR; uniform vec2 smqTam; uniform vec3 smqEmi, smqAcento, smqOrigen, smqLineal;
uniform sampler2D smqTex; uniform sampler3D smqVolumen;
varying vec4 vPin, vDat, vLuz; varying vec3 vObj, vNob; varying vec2 vTex;
${REFLEJO}
${GLSL_PULSOS}`;
// Color, rugosidad, metal y emisión de cada clase
const FRAG_COLOR = /* glsl */`
int smqC = int(smqClase + .5);
float smqRug = roughness, smqMet = metalness, smqOc = 1., smqEsp = 1., smqTope = 1e4; vec3 smqPin = vec3(0.), smqLum = vec3(0.);
if (smqC == ${OPACO.maquina}) {
  smqPin = pow(clamp(vPin.rgb, 0., 1.), vec3(2.2)); smqOc = vPin.a; smqRug = vDat.x; smqMet = vDat.y; smqLum = vLuz.rgb; smqTope = .75;
  if (smqDetalle > .5) {
    vec3 an = abs(vNob); vec2 q = an.y > max(an.x, an.z) ? vObj.xz : an.x > an.z ? vObj.zy : vObj.xy;
    vec4 g1 = texture2D(smqTex, q * 1.07), g2 = texture2D(smqTex, q * 5.3 + .31);
    vec3 dP = fwidth(vObj), dN = fwidth(vNob); float esc = dP.x + dP.y + dP.z, curva = (dN.x + dN.y + dN.z) / max(esc, 1e-5);
    // desgaste: en los cantos (curvatura alta) la pintura deja ver el metal
    float pintada = smoothstep(.15, .3, smqMet) * (1. - smoothstep(.65, .8, smqMet));
    float borde = smoothstep(45., 150., curva) * (1. - smoothstep(.006, .022, esc)) * smoothstep(.30, .58, g2.r * .5 + g1.g * .5) * pintada * .8;
    smqPin = mix(smqPin, vec3(.36, .32, .52), borde); smqRug = mix(smqRug, .33, borde); smqMet = mix(smqMet, .9, borde);
    smqRug = clamp(smqRug + (g1.g - .5) * .26 + (g2.r - .5) * .12 + (g2.b - .5) * .10 * smqMet, .07, 1.);
    smqPin *= .80 + .40 * mix(g1.g, g1.r, .35);
    if (vDat.z > .01) {   // escarcha
      vec3 w = an * an * an; w /= w.x + w.y + w.z;
      vec4 e1 = texture2D(smqTex, vObj.zy * 1.9) * w.x + texture2D(smqTex, vObj.xz * 1.9) * w.y + texture2D(smqTex, vObj.xy * 1.9) * w.z;
      vec4 e2 = texture2D(smqTex, vObj.zy * 8.1) * w.x + texture2D(smqTex, vObj.xz * 8.1) * w.y + texture2D(smqTex, vObj.xy * 8.1) * w.z;
      float m = smoothstep(.80, .22, e1.g * .5 + e2.r * .5 + (.5 - vDat.z) * .5);
      smqPin = mix(smqPin, vec3(.66, .68, .90) * (.80 + .3 * e2.r), m); smqRug = mix(smqRug, .82, m); smqMet *= 1. - m;
      smqLum += vec3(.55, .62, 1.) * m * (.012 + .5 * smoothstep(.93, 1., e2.a) * smoothstep(.45, .8, e1.r));
    }
  }
  if (vLuz.a > 9.) { float s = fract(vLuz.a * .55 - smqTiempo * .8); smqLum += smqPin * (.10 + 3. * pow(s, 9.)) * smqActividad; }   // pulsos de datos
  smqOc *= .45 + .55 * smoothstep(-.03, .42, vDat.w);
  diffuseColor.rgb = smqPin * smqOc;
}
else if (smqC == ${OPACO.rejilla}) {      // pletinas y, por los huecos, un falso foso con tubos y luz (paralaje por píxel)
  vec2 q = vObj.xz, paso = vec2(.036, .115), fw = max(fwidth(q), 1e-5), c = q / paso; vec2 d = abs(fract(c + .5) - .5) * paso, medio = vec2(.0045, .0035);
  vec2 bar = mix(1. - smoothstep(medio - fw * .7, medio + fw * .7, d), 2. * medio / paso, smoothstep(vec2(.35), vec2(.9), fw / paso)); float barra = max(bar.x, bar.y);
  vec3 V = normalize(vObj - vNob); float baja = max(-V.y, .06); vec2 u = fract(c), f = medio / paso;
  vec2 hasta = mix(u - f, 1. - f - u, step(0., V.xz)) * paso / max(abs(V.xz), 1e-4) * baja;   // profundidad a la que el rayo topa con una pletina
  float choca = min(hasta.x, hasta.y); vec2 p2 = q + V.xz / baja * .24; vec3 bajo;
  if (choca < .042) bajo = vec3(.030, .022, .060) * (1. - choca / .06);
  else {
    vec3 l = vec3(.010, .007, .022); float ds = abs(p2.x) - smqTam.x * .36; l += vec3(.26, .13, 1.) * (1.5 * exp(-abs(ds) * 24.) + .34 * exp(-abs(ds) * 4.5)) * (.35 + .65 * smqAR);
    for (int i = 0; i < 3; i++) { float x0 = (float(i) - 1.) * smqTam.x * .19 + .03, r = i == 1 ? .060 : .036, e = (p2.x - x0) / r; if (abs(e) < 1.) { float nn = sqrt(1. - e * e); vec3 b = i == 1 ? vec3(.10, .20, .30) : vec3(.075, .05, .16); l = b * (.10 + .75 * nn * nn) + vec3(.30, .55, .9) * pow(nn, 14.) * .10; float br = abs(fract(p2.y * .9 + float(i) * .3) - .5); if (br > .475) l *= 1.9; if (i == 1) l += vec3(.05, .24, .38) * smoothstep(.75, 1., sin(p2.y * 5. - smqTR * 2.2)) * nn * smqAR; } }
    bajo = l;
  }
  vec3 g1 = texture2D(smqTex, q * 1.3).rgb;
  diffuseColor.rgb = mix(vec3(0.), vec3(.25, .22, .38) * (.70 + .6 * g1.g), barra); smqLum = bajo * (1. - barra) * .9 + vec3(.020, .015, .045) * barra;
  smqRug = mix(1., .34 + .25 * g1.r, barra); smqMet = .9 * barra; smqEsp = barra;
}
else if (smqC == ${OPACO.rotulo}) { diffuseColor.rgb = texture2D(smqTex, vTex).rgb; smqLum = diffuseColor.rgb * smqEmi; }
else {
  diffuseColor.rgb *= vColor.rgb;
  if (smqC == ${OPACO.pieza}) { if (vPin.z < 0.) diffuseColor.rgb = smqAcento * (.05 + .22 * clamp(smqNivel, 0., 1.)); smqRug *= vPin.y; smqMet *= vPin.x; }
  else if (smqC == ${OPACO.reactor}) {
    float rObj = length(vObj.xz);
    vec4 suc = textureLod(smqVolumen, vObj * vec3(1.7, 2.3, 1.7), 0.) * 2. - 1.;                // manchas suaves
    float torneado = textureLod(smqVolumen, vec3(rObj * 9., vObj.y * 9., .4), 0.).a * 2. - 1.;     // surcos de torno
    smqRug = clamp(vPin.x * (1. + .22 * suc.z + .16 * suc.w + .22 * torneado), .08, 1.); smqMet = vPin.y;
    diffuseColor.rgb *= 1. + .10 * suc.w + .07 * torneado;
  }
  else smqRug *= texture2D(smqTex, vTex).g;
}`;
// Bobinado de los anillos del reactor
const FRAG_NORMAL = /* glsl */`#include <normal_fragment_maps>
if (smqC == ${OPACO.reactor} && vPin.z > .5) {
  float hilo = atan(vObj.z, vObj.x) * 216. + atan(vObj.y, length(vObj.xz) - ${R_ANILLO.toFixed(2)});
  float px = length(fwidth(vObj)) * 216. / ${R_ANILLO.toFixed(2)};
  float ve = 1. - smoothstep(1.2, 3.6, px), s = sin(hilo) * .85 * ve;
  normal = normalize(normal * sqrt(1. - s * s) + normalize(vNob) * s);
  diffuseColor.rgb *= mix(.72, .42 + .58 * (.5 + .5 * cos(hilo)), ve);
}`;
const FRAG_LUZ = /* glsl */`#include <emissivemap_fragment>
if (smqC == ${OPACO.maquina}) {
  vec3 nw = inverseTransformDirection(normal, viewMatrix); float bf = 1. - saturate(dot(normal, normalize(vViewPosition))); bf *= bf * bf;
  totalEmissiveRadiance = smqLum + smqOc * (smqPin * mix(vec3(.035, .022, .07), vec3(.20, .17, .32), .5 + .5 * nw.y) + vec3(.050, .034, .115) * bf);   // rebote de la sala y contraluz
}
else if (smqC == ${OPACO.rejilla} || smqC == ${OPACO.rotulo}) totalEmissiveRadiance = smqLum;
else if (smqC == ${OPACO.pieza}) {
  float cosV = clamp(dot(normalize(vViewPosition), normal), 0., 1.), canto = 1. - cosV;
  vec3 em = vPin.z >= 0. ? vColor.rgb * vPin.z : smqAcento * (vPin.z > -10. ? -vPin.z * smqNivel : (-vPin.z - 10.) * (1. - smqNivel)) * (.7 + .5 * cosV * cosV);
  totalEmissiveRadiance = em + smqAcento * smqResalte * vPin.w * (.16 + 1.25 * canto * canto);
}
else if (smqC == ${OPACO.reactor}) {      // la columna de plasma, como luz lineal
  vec3 P = -vViewPosition, Vv = normalize(vViewPosition);
  vec3 e0 = (viewMatrix * vec4(smqOrigen + vec3(0., .62, 0.), 1.)).xyz - P, ed = (viewMatrix * vec4(0., 1.76, 0., 0.)).xyz;
  float l2 = dot(ed, ed);
  vec3 ld = e0 + ed * clamp(-dot(e0, ed) / l2, 0., 1.); float dd = length(ld);
  float nl = clamp((dot(normal, ld) / dd + .18) / 1.18, 0., 1.);
  vec3 luzL = diffuseColor.rgb * nl * nl * (1. - .55 * metalnessFactor) * .55 / (dd + .35);
  if (smqDetalle > .5) {
    vec3 Rr = reflect(-Vv, normal); float re = dot(Rr, ed);
    vec3 ls = e0 + ed * clamp((dot(Rr, e0) * re - dot(e0, ed)) / max(l2 - re * re, 1e-3), 0., 1.);
    float ds = length(ls); ls /= ds;
    float al = max(roughnessFactor * roughnessFactor, .02), al2 = min(al + .05 / ds, 1.);
    vec3 Hh = normalize(ls + Vv); float nh = clamp(dot(normal, Hh), 0., 1.), dg = nh * nh * (al * al - 1.) + 1.;
    vec3 F0 = mix(vec3(.04), diffuseColor.rgb, metalnessFactor);
    F0 += (1. - F0) * pow(1. - clamp(dot(Hh, Vv), 0., 1.), 5.);
    luzL += F0 * (al / al2) * al * al / (3.1416 * dg * dg) * clamp(dot(normal, ls), 0., 1.) * .16 / (ds + .2);
  }
  totalEmissiveRadiance = min(luzL, vec3(3.)) * smqLineal;
}
else if (smqC == ${OPACO.conducto}) {     // el blindaje recibe la luz de los pulsos en los labios de las ranuras
  if (vLuz.x > 0.) { vec2 pe = pulsos(vLuz.w); totalEmissiveRadiance = rampaPlasma(smqTemp * .8 + .1) * vLuz.x * (.05 * smqVivo + (pe.x * .55 + pe.y * .9) * (.25 + .75 * smqPot)); }
}
else totalEmissiveRadiance = vLuz.rgb * smqEmi;`;

// Todos los materiales parten del mismo código de Three: se monta la primera vez y se reparte.
const montados = new Map();
function montar(sh, cual, hacer) {
  const h = montados.get(cual);
  if (h && h.v === sh.vertexShader && h.f === sh.fragmentShader) { sh.vertexShader = h.vertexShader; sh.fragmentShader = h.fragmentShader; return; }
  const v = sh.vertexShader, f = sh.fragmentShader;
  hacer(sh); sanearSolido(sh);
  montados.set(cual, { v, f, vertexShader: sh.vertexShader, fragmentShader: sh.fragmentShader });
}
function compilarOpaco(sh) {
  Object.assign(sh.uniforms, this.userData.u);
  montar(sh, 'opaco', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', VERT).replace('#include <begin_vertex>', VERT_2);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG).replace('#include <color_fragment>', FRAG_COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = smqRug;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = smqMet;')
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL).replace('#include <emissivemap_fragment>', FRAG_LUZ)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= smqEsp; material.specularF90 *= smqEsp;')
      .replace('#include <lights_fragment_maps>', REFLEJO_2)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(smqTope));');
  });
}
/**
 * Material opaco de la sala. clase: metal | conducto | reactor | maquina | rejilla | pieza | rotulo.
 * entorno: si refleja la sala; reflejo: con cuánta fuerza. textura: la 2D de esa clase (rugosidad, desgaste o el dibujo del rótulo). u: sus uniforms.
 * Lo demás son propiedades de MeshStandardMaterial que no cambian de programa (roughness, metalness, polygonOffset…).
 */
export function opaco(clase, { entorno = null, reflejo = 1, textura = null, u = {}, ...props } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, ...props, vertexColors: true });
  m.userData.u = { smqVolumen: { value: null }, smqTex: { value: textura }, ...u, smqRefl: { value: entorno ? reflejo : 0 }, smqClase: { value: OPACO[clase] } };
  m.onBeforeCompile = compilarOpaco; m.customProgramCacheKey = () => 'sala-opaco';
  m.userData.ilumTipo = 'propio';      // ya trae su textura en el shader: que el módulo de iluminación no le ponga otra
  return m;
}

/* =====================================================================================
   Transparente
   ===================================================================================== */
// calco: tinta × tinte, con brillo propio, modo aditivo (luz o reflejo de vidrio) y rugosidad por vértice.
// pintura: estarcido sobre la pared; el dibujo (blanco sobre negro) hace de transparencia. vidrio: solo suma reflejos.
function compilarTransparente(sh) {
  Object.assign(sh.uniforms, this.userData.u);
  montar(sh, 'transparente', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCol, aMat; attribute float aEsp; uniform float smqClase; uniform vec3 smqLuz[12]; varying vec4 vTin; varying vec3 vCal; varying vec3 vBri;')
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
if (smqClase < .5) { vTin = vec4(pow(aCol.rgb, vec3(2.2)), aCol.a); vCal = vec3(aMat.y, aMat.w, aEsp); int cn = int(aMat.z * 255. + .5); vBri = aMat.x * 4. * (cn == 0 ? vec3(1.) : smqLuz[cn]); }
else { vTin = vec4(1.); vCal = vec3(smqClase > 1.5 ? 1. : 0., 0., 1.); vBri = vec3(0.); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float smqClase; varying vec4 vTin; varying vec3 vCal; varying vec3 vBri;\n' + REFLEJO)
      .replace('#include <map_fragment>', /* glsl */`
bool smqCalco = smqClase < .5; vec4 smqTx = texture2D(map, vMapUv); vec3 smqTinta = smqTx.rgb * vTin.rgb;
if (smqCalco) diffuseColor = vec4(smqTinta * (1. - vCal.x), clamp((smqTx.a - .006) * 1.01, 0., 1.) * vTin.a);
else if (smqClase < 1.5) diffuseColor.a *= smqTx.g;`)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = smqCalco ? vCal.y : roughness;')
      .replace('#include <emissivemap_fragment>', 'if (smqCalco) totalEmissiveRadiance = smqTinta * vBri;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= vCal.z; material.specularF90 *= vCal.z;')
      .replace('#include <lights_fragment_maps>', REFLEJO_2)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nif (smqCalco) reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(.35));')
      .replace('#include <premultiplied_alpha_fragment>', 'gl_FragColor.rgb *= gl_FragColor.a; gl_FragColor.a *= 1. - vCal.x;');
  });
}
// clase: calco | pintura | vidrio. La salida va premultiplicada en las tres.
export function transparente(clase, { entorno = null, reflejo = 1, mapa = null, u = {}, ...props } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...props, map: mapa || blanco(), transparent: true, premultipliedAlpha: true, depthWrite: false });
  m.userData.u = { ...u, smqRefl: { value: entorno ? reflejo : 0 }, smqClase: { value: TRANSPARENTE[clase] } };
  m.onBeforeCompile = compilarTransparente; m.customProgramCacheKey = () => 'sala-transparente';
  m.userData.ilumTipo = 'propio';
  return m;
}
