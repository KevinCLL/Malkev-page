// materiales.js · biblioteca de materiales físicos de La Malkevnia.
//
//   materiales.cascoMetal()     chapa de casco con juntas, remaches y rozaduras
//   materiales.pinturaGastada() pintura saltada en los cantos, con el metal asomando
//   materiales.metalCepillado() metal cepillado
//   materiales.terciopelo()     terciopelo: oscuro de frente y luminoso al sesgo
//   materiales.lacado()         madera lacada en púrpura
//   materiales.laminado()       tablero laminado (Kallax)
//   materiales.pared() suelo() techo()   la obra de la nave
//   materiales.cristal({ tipo: 'ventana' | 'grueso' | 'gema' })   vidrio con Fresnel y refracción real de la sala
//   materiales.holoCristal()    vidrio holográfico
//   materiales.panelLuz()       difusor de luz · materiales.pantalla({ map })  pantalla con cristal delante
//
// Las texturas se generan por código (texturas.js, en un Worker) y se comparten entre todos los materiales del
// mismo tipo. No hacen falta UV: se proyectan por el eje dominante, en metros reales, en el mundo (la obra) o
// pegadas al objeto (los muebles). Todos llevan rugosidad, metal, oclusión y normales, y funcionan tanto con el
// motor de luz como con las luces normales de Three.
import * as THREE from 'three';
import { parchear, quitarParche } from './parches.js';
import { generarDatosAsync, aTexturas, CATALOGO, tamano, cerrarWorker, anisotropiaPara } from './texturas.js';
import { RASGOS, nivel as aNivel } from './niveles.js';

// medias de cada textura (albedo lineal, rugosidad, metal): así color, roughness y metalness del material son
// siempre el valor medio que se ve, con cualquier textura encima
const MEDIA = {
  pared: [.73, .42, .31], casco: [.76, .41, .34], pintura: [.79, .42, .04], cepillado: [.94, .26, 1], suelo: [.76, .34, .54], techo: [.76, .83, .15],
  terciopelo: [.80, .91, 0], lacado: [.69, .51, 0], laminado: [.80, .50, 0], panelLuz: [.83, .32, .1], polvo: [1, .12, 0],
};

/* ------------------------------------------------------------------ */
/* Texturas compartidas por tipo                                       */
/* ------------------------------------------------------------------ */
const liso = (r, g, b, a, srgb) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
const tipos = new Map();
let resolucion = 1024, generacion = 0, enMarcha = 0; const alAcabar = new Set();
function juego(tipo) {
  let j = tipos.get(tipo); if (j) return j;
  const m = MEDIA[tipo] || [.75, .5, 0], s = Math.round(255 * Math.pow(m[0], 1 / 2.2));
  j = { tipo, res: 0, u: { uMapC: { value: liso(s, s, s, 255, true) }, uMapN: { value: liso(128, 128, 255, 255) }, uMapO: { value: liso(255, m[1] * 255, m[2] * 255, 0) }, uMapE: { value: liso(0, 0, 0, 255, true) } } };
  tipos.set(tipo, j); cargar(j); return j;
}
async function cargar(j) {
  const res = resolucion, g = ++generacion; if (j.res === res) return;
  j.res = res; j.g = g; enMarcha++;
  try {
    const { W, H } = tamano(j.tipo, res), d = await generarDatosAsync(j.tipo, W, H);
    if (j.g !== g || !tipos.has(j.tipo)) return;                 // ha cambiado el nivel mientras tanto
    const t = aTexturas(d, j.tipo), antes = Object.values(j.u).map(u => u.value);
    const an = Math.min(anisotropiaPara(res), 8);
    for (const x of [t.color, t.normal, t.orm, t.emisivo]) if (x) x.anisotropy = an;
    j.u.uMapC.value = t.color; j.u.uMapN.value = t.normal; j.u.uMapO.value = t.orm; if (t.emisivo) j.u.uMapE.value = t.emisivo;
    for (const x of antes) if (![t.color, t.normal, t.orm, t.emisivo].includes(x) && x !== j.u.uMapE.value) x.dispose();
  } catch (e) { console.warn('[iluminación] textura', j.tipo, e); }
  finally { if (--enMarcha === 0) for (const f of [...alAcabar]) { alAcabar.delete(f); f(); } }
}

/* ------------------------------------------------------------------ */
/* Parche: proyección por ejes y mapas de la biblioteca                */
/* ------------------------------------------------------------------ */
const VERT_PARS = /* glsl */`#include <common>
varying vec3 vIlumUVW; varying vec3 vIlumPN; uniform vec4 uMapeo;`;
const VERT = /* glsl */`#include <project_vertex>
	{
		mat4 im = modelMatrix;
		#ifdef USE_BATCHING
			im = im * batchingMatrix;
		#endif
		#ifdef USE_INSTANCING
			im = im * instanceMatrix;
		#endif
		vec3 esc = max( vec3( length( im[ 0 ].xyz ), length( im[ 1 ].xyz ), length( im[ 2 ].xyz ) ), vec3( 0.0001 ) );
		if ( uMapeo.w > 0.5 ) { vIlumUVW = ( im * vec4( transformed, 1.0 ) ).xyz; vIlumPN = mat3( im ) * ( objectNormal / ( esc * esc ) ); }
		else { vIlumUVW = transformed * esc; vIlumPN = objectNormal / esc; }
	}`;
const FRAG_PARS = /* glsl */`#include <common>
varying vec3 vIlumUVW; varying vec3 vIlumPN;
uniform vec4 uMapeo;             // 1/ancho, 1/alto (m), fuerza de la normal, proyección en el mundo
uniform vec4 uMapeo2;            // 1/rugosidad media, 1/metal medio, desgaste, 1/albedo medio
uniform vec3 uMetalVisto;        // color del metal que asoma
uniform sampler2D uMapC; uniform sampler2D uMapN; uniform sampler2D uMapO;
#ifdef ILUM_EMI
uniform sampler2D uMapE;
#endif
#define ILUM_ORM`;
const FRAG_MAPA = /* glsl */`
	vec3 mW = abs( normalize( vIlumPN ) ); mW = mW * mW; mW = mW * mW * mW;
	float mT = fract( 52.9829189 * fract( dot( gl_FragCoord.xy + 3.7, vec2( 0.06711056, 0.00583715 ) ) ) ) * ( mW.x + mW.y + mW.z );
	int mEje = mT < mW.x ? 0 : mT < mW.x + mW.y ? 1 : 2;
	vec3 mPx = dFdx( vIlumUVW ), mPy = dFdy( vIlumUVW );
	vec2 mUv = ( mEje == 0 ? vIlumUVW.zy : mEje == 1 ? vIlumUVW.xz : vIlumUVW.xy ) * uMapeo.xy;
	vec2 mDx = ( mEje == 0 ? mPx.zy : mEje == 1 ? mPx.xz : mPx.xy ) * uMapeo.xy, mDy = ( mEje == 0 ? mPy.zy : mEje == 1 ? mPy.xz : mPy.xy ) * uMapeo.xy;
	vec4 mC = textureGrad( uMapC, mUv, mDx, mDy ), mO = textureGrad( uMapO, mUv, mDx, mDy );
	// variación a gran escala (huellas, limpieza desigual) para que no se note la repetición
	float mMacro = textureGrad( uMapO, mUv * 0.137 + 0.31, mDx * 0.137, mDy * 0.137 ).g * uMapeo2.x;
	float ilumOcl = mO.r, mGasto = clamp( mO.a * uMapeo2.z, 0.0, 1.0 );
	diffuseColor.rgb = mix( diffuseColor.rgb * mC.rgb * uMapeo2.w, uMetalVisto * mC.rgb, mGasto );`;
const FRAG_RUG = /* glsl */`float roughnessFactor = clamp( mix( roughness * mO.g * uMapeo2.x, 0.34, mGasto * 0.7 ) * mix( 1.0, mMacro, 0.55 ), 0.045, 1.0 );`;
const FRAG_MET = /* glsl */`float metalnessFactor = clamp( mix( metalness * mO.b * uMapeo2.y, 1.0, mGasto ), 0.0, 1.0 );`;
const FRAG_NORMAL = /* glsl */`
	{
		vec3 mN = textureGrad( uMapN, mUv, mDx, mDy ).xyz * 2.0 - 1.0; mN.xy *= uMapeo.z;
		vec3 q0 = dFdx( - vViewPosition ), q1 = dFdy( - vViewPosition ), a = cross( q1, normal ), b = cross( normal, q0 );
		vec3 T = a * mDx.x + b * mDy.x, B = a * mDx.y + b * mDy.y;
		float d = max( dot( T, T ), dot( B, B ) ); d = d == 0.0 ? 0.0 : inversesqrt( d );
		normal = normalize( mat3( T * d, B * d, normal ) * mN );
	}`;

/**
 * Pone encima de un material de Three las texturas de un tipo de la biblioteca.
 * @param {THREE.MeshStandardMaterial} m
 * @param {string} tipo  uno de CATALOGO (pared, casco, pintura, cepillado, suelo, techo, terciopelo, lacado, laminado, panelLuz)
 * @param {object} o { mundo, escala, normal, desgaste, metalVisto, emisivo, terciopelo }
 */
export function texturizar(m, tipo, opciones = {}) {
  const { mundo = false, escala = 1, normal = 1, desgaste = 0, metalVisto = 0xa8a2c0, emisivo = false, terciopelo = 0 } = opciones;
  const j = juego(tipo), c = CATALOGO[tipo], md = MEDIA[tipo];
  const u = {
    uMapeo: { value: new THREE.Vector4(1 / (c.ancho * escala), 1 / (c.alto * escala), normal, mundo ? 1 : 0) },
    uMapeo2: { value: new THREE.Vector4(1 / md[1], md[2] > .02 ? 1 / md[2] : 0, desgaste, 1 / md[0]) },
    uMetalVisto: { value: new THREE.Color(metalVisto) }, uVelo: { value: terciopelo },
  };
  m.userData.ilumTipo = tipo; m.userData.ilumOpc = opciones;
  parchear(m, 'mapeo', shader => {
    Object.assign(shader.uniforms, u, j.u);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', VERT_PARS).replace('#include <project_vertex>', VERT);
    let f = shader.fragmentShader.replace('#include <common>', (emisivo ? '#define ILUM_EMI\n' : '') + FRAG_PARS + (terciopelo ? '\nuniform float uVelo;' : ''))
      .replace('#include <map_fragment>', '#include <map_fragment>' + FRAG_MAPA)
      .replace('#include <roughnessmap_fragment>', FRAG_RUG).replace('#include <metalnessmap_fragment>', FRAG_MET)
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL);
    if (emisivo) f = f.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= textureGrad( uMapE, mUv, mDx, mDy ).rgb;');
    // terciopelo: las fibras devuelven la luz al sesgo y se la tragan de frente
    if (terciopelo) f = f.replace('#include <transmission_fragment>', `#include <transmission_fragment>
	{ float fv = pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 2.2 ); totalDiffuse *= mix( 1.0, mix( 0.55, 2.6, fv ), uVelo ); totalSpecular *= 0.35; }`);
    shader.fragmentShader = f;
  }, 'mapeo' + (emisivo ? 'e' : '') + (terciopelo ? 't' : ''));
  return m;
}

/* ------------------------------------------------------------------ */
/* Cristal                                                             */
/* ------------------------------------------------------------------ */
const MEZCLA_CRISTAL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
function parcheCristal(m, { grosor = 0, ior = 1.5, tinte = 0xffffff, irisado = 0, holo = 0, facetas = 0 }) {
  const u = { uCristal: { value: new THREE.Vector4(grosor, 1 / ior, irisado, holo) }, uTinte: { value: new THREE.Color(tinte) }, uTiempoC: tiempo };
  m.userData.ilumCristal = true;
  parchear(m, 'cristal', shader => {
    Object.assign(shader.uniforms, u);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
uniform vec4 uCristal; uniform vec3 uTinte; uniform float uTiempoC;
vec3 ilumIris( float c, float g ) { return 0.5 + 0.5 * cos( 6.2831853 * ( g * c * vec3( 1.0, 1.18, 1.42 ) + vec3( 0.0, 0.33, 0.67 ) ) ); }`)
      .replace('#include <opaque_fragment>', `
	{
		float nv = saturate( abs( dot( geometryNormal, geometryViewDir ) ) ), f0 = pow2( ( 1.0 - uCristal.y ) / ( 1.0 + uCristal.y ) ), F = f0 + ( 1.0 - f0 ) * pow( 1.0 - nv, 5.0 );
		vec3 brillo = totalSpecular; float alfa = diffuseColor.a;
		if ( uCristal.z > 0.0 ) brillo *= mix( vec3( 1.0 ), ilumIris( nv, 1.6 ) * 2.0, uCristal.z );
		#if defined( ILUM_MOTOR ) && defined( RE_IndirectDiffuse )
		if ( uCristal.x > 0.0 && iConGI ) {
			// refracción: se mira a través del objeto la foto de la sala, un poco separada por colores
			vec3 vm = - iV, r1 = refract( vm, iN, uCristal.y ), r2 = refract( vm, iN, uCristal.y * 1.015 ), r3 = refract( vm, iN, uCristal.y * 1.03 );
			vec3 q = iP - uOrigen; float l = iLum;
			vec3 t = vec3( ilumReflejo( q, iSala, normalize( r1 + vm * 0.35 ), material.roughness, iRad, l, iRuido ).r, ilumReflejo( q, iSala, normalize( r2 + vm * 0.35 ), material.roughness, iRad, l, iRuido ).g, ilumReflejo( q, iSala, normalize( r3 + vm * 0.35 ), material.roughness, iRad, l, iRuido ).b );
			vec3 absorbe = pow( uTinte, vec3( uCristal.x * ( 0.6 + 1.2 * nv ) ) );
			brillo += t * absorbe * ( 1.0 - F ); alfa = 1.0;
		}
		#endif
		if ( uCristal.w > 0.0 ) {
			float linea = 0.5 + 0.5 * sin( vIlumPosMundo.y * 260.0 - uTiempoC * 3.0 ), barrido = smoothstep( 0.96, 1.0, sin( vIlumPosMundo.y * 2.1 - uTiempoC * 0.8 ) );
			brillo += uTinte * uCristal.w * ( 0.10 + 0.75 * pow( 1.0 - nv, 2.5 ) + 0.06 * linea + 0.35 * barrido ) + ilumIris( nv + vIlumPosMundo.y * 0.4, 1.1 ) * uCristal.w * 0.08;
		}
		outgoingLight = brillo + ( totalDiffuse + totalEmissiveRadiance ) * alfa;
		diffuseColor.a = min( 1.0, alfa + F * ( 1.0 - alfa ) );
	}
	#include <opaque_fragment>`);
    if (!shader.vertexShader.includes('vIlumPosMundo')) {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIlumPosMundo;').replace('#include <project_vertex>', '#include <project_vertex>\n\tvIlumPosMundo = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vIlumPosMundo;');
    }
  }, 'cristal');
  if (facetas) m.flatShading = true;
  return m;
}
const tiempo = { value: 0 };

/* ------------------------------------------------------------------ */
/* Catálogo                                                            */
/* ------------------------------------------------------------------ */
const creados = new Set();
const std = (o, extra = {}) => { const m = new THREE.MeshStandardMaterial({ ...o, ...extra }); creados.add(m); m.addEventListener('dispose', () => creados.delete(m)); return m; };
/** Receta de cada material: propiedades de Three + opciones de texturizar(). */
export const RECETAS = {
  pared: { color: 0x7a6fa8, roughness: .5, metalness: .12, emissive: 0xffffff, emissiveIntensity: 1.6, tex: ['pared', { mundo: true, desgaste: .55, normal: 1.1, emisivo: true }] },
  suelo: { color: 0x5a5478, roughness: .26, metalness: .25, tex: ['suelo', { mundo: true, desgaste: .5, normal: .8 }] },
  techo: { color: 0x9a92bd, roughness: .85, metalness: .02, tex: ['techo', { mundo: true, normal: 1 }] },
  casco: { color: 0x8d88a6, roughness: .42, metalness: .55, tex: ['casco', { desgaste: .8, normal: 1.1 }] },
  cepillado: { color: 0xa9a2c6, roughness: .34, metalness: 1, tex: ['cepillado', { normal: 1 }] },
  pintura: { color: 0x3a3354, roughness: .42, metalness: .05, tex: ['pintura', { desgaste: .85, normal: 1.1 }] },
  terciopelo: { color: 0x6a3fb0, roughness: .92, metalness: 0, tex: ['terciopelo', { normal: 1.2, terciopelo: 1 }] },
  lacado: { color: 0x6b4d78, roughness: .3, metalness: 0, tex: ['lacado', { normal: .8 }] },
  laminado: { color: 0xcfcade, roughness: .5, metalness: 0, tex: ['laminado', { normal: .8 }] },
};
function crear(receta, o = {}) {
  const { tex, ...p } = RECETAS[receta], { mundo, escala, normal, desgaste, metalVisto, ...props } = o;
  const m = std({ ...p, ...props }), t = { ...tex[1] };
  for (const [k, v] of Object.entries({ mundo, escala, normal, desgaste, metalVisto })) if (v !== undefined) t[k] = v;
  return texturizar(m, tex[0], t);
}

export const materiales = {
  pared: o => crear('pared', o), suelo: o => crear('suelo', o), techo: o => crear('techo', o),
  cascoMetal: o => crear('casco', o), pinturaGastada: o => crear('pintura', o), metalCepillado: o => crear('cepillado', o),
  terciopelo: o => crear('terciopelo', o), lacado: o => crear('lacado', o), laminado: o => crear('laminado', o),
  sueloNave: o => crear('suelo', o), techoNave: o => crear('techo', o), paredNave: o => crear('pared', o),

  /** Vidrio. 'ventana': lámina fina que sólo refleja; 'grueso': bloque que refracta; 'gema': tallado e irisado. */
  cristal({ tipo = 'ventana', color = 0xcfd8ff, ior, grosor, irisado, opacidad, ...o } = {}) {
    const c = { ventana: { ior: 1.52, grosor: 0, irisado: 0, opacidad: .035, roughness: .06 }, grueso: { ior: 1.45, grosor: 1, irisado: .1, opacidad: .06, roughness: .06 }, gema: { ior: 1.9, grosor: 1.4, irisado: .55, opacidad: .06, roughness: .05, facetas: 1 } }[tipo] || {};
    const m = std({ color: 0x9fa8d8, metalness: 0, roughness: c.roughness, opacity: opacidad ?? c.opacidad, side: tipo === 'ventana' ? THREE.DoubleSide : THREE.FrontSide, ...MEZCLA_CRISTAL, ...o });
    return parcheCristal(m, { ior: ior ?? c.ior, grosor: grosor ?? c.grosor, irisado: irisado ?? c.irisado, tinte: color, facetas: c.facetas });
  },
  /** Vidrio holográfico: se ve por los bordes, con líneas de barrido y un punto irisado. */
  holoCristal({ color = 0x8f7bff, intensidad = 1, ...o } = {}) {
    const m = std({ color: 0x100c1c, metalness: 0, roughness: .12, opacity: .05, side: THREE.DoubleSide, ...MEZCLA_CRISTAL, ...o });
    return parcheCristal(m, { ior: 1.45, irisado: .6, tinte: color, holo: intensidad });
  },
  /** Difusor de lámpara: emissive y emissiveIntensity mandan. */
  panelLuz({ color = 0xffffff, intensidad = 3, ...o } = {}) {
    return texturizar(std({ color: 0xb8b2cc, roughness: .35, metalness: .1, emissive: color, emissiveIntensity: intensidad, ...o }), 'panelLuz', { emisivo: true });
  },
  /** Pantalla encendida con su cristal: la imagen emite y el vidrio refleja la sala. */
  pantalla({ map = null, intensidad = 1.2, color = 0xffffff, ...o } = {}) {
    return std({ color: 0x05050a, roughness: .12, metalness: 0, emissive: color, emissiveMap: map, emissiveIntensity: intensidad, ...o });
  },
  texturizar,

  /**
   * Mejora un material ya existente sin cambiarlo de sitio (lo ven todas las mallas que lo usan).
   * pista: nombre de receta ('pared', 'suelo', 'cepillado'…) u objeto { tex, ...propiedades }. Devuelve cómo deshacerlo.
   */
  mejorar(m, pista) {
    const r = typeof pista === 'string' ? RECETAS[pista] : pista; if (!r || !m?.isMeshStandardMaterial) return () => {};
    const { tex, conservarColor, ...p } = r, antes = {};
    for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) antes[k] = m[k];
    for (const k in p) antes[k] = m[k]?.isColor ? m[k].clone() : m[k];
    m.map = m.normalMap = m.roughnessMap = m.metalnessMap = m.aoMap = null; m.emissiveMap = null;
    for (const k in p) { if (k === 'color' && conservarColor) continue; if (m[k]?.isColor) m[k].set(p[k]); else m[k] = p[k]; }
    if (tex) texturizar(m, tex[0], tex[1]);
    m.needsUpdate = true;
    return () => { quitarParche(m, 'mapeo'); for (const k in antes) { if (m[k]?.isColor && antes[k]?.isColor) m[k].copy(antes[k]); else m[k] = antes[k]; } delete m.userData.ilumTipo; delete m.userData.ilumOpc; m.needsUpdate = true; };
  },

  /** Entorno de estudio (cajas de luz violeta y blanca) para ver los materiales fuera de la nave, sin motor. */
  entornoPorDefecto(renderer) {
    const s = new THREE.Scene(), g = new THREE.BoxGeometry(), pm = new THREE.PMREMGenerator(renderer), ms = [];
    const caja = (x, y, z, a, b, c, col, i, lado) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(i), side: lado || THREE.FrontSide }); ms.push(m); const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.scale.set(a, b, c); s.add(q); };
    caja(0, 2, 0, 12, 6, 12, 0x2a2244, .7, THREE.BackSide); caja(0, 4.9, 0, 3, .1, 3, 0xffffff, 9); caja(-5.9, 2.5, 0, .1, 2.4, 6, 0x9b86ff, 4); caja(5.9, 2.5, -2, .1, 2, 3, 0xffd9b0, 4); caja(0, .1, -5.9, 7, .1, .1, 0x7fd6ff, 6); caja(0, -.95, 0, 12, .1, 12, 0x181426, .6);
    const t = pm.fromScene(s, .03).texture; pm.dispose(); g.dispose(); ms.forEach(m => m.dispose()); return t;
  },

  setNivel(n) { const r = RASGOS[aNivel(n)].resTextura; if (r === resolucion) return; resolucion = r; for (const j of tipos.values()) cargar(j); },
  actualizar(t) { tiempo.value = t; },
  /** Promesa que se cumple cuando las texturas pendientes están listas. */
  listas() { return enMarcha ? new Promise(r => alAcabar.add(r)) : Promise.resolve(); },
  get pendientes() { return enMarcha; },
  dispose() { for (const j of tipos.values()) for (const u of Object.values(j.u)) u.value?.dispose?.(); tipos.clear(); for (const m of [...creados]) m.dispose(); creados.clear(); cerrarWorker(); resolucion = 1024; },
};
export { MEDIA };
