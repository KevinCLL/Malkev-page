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
import { parchear, quitarParche, tieneParche, comoEra } from './parches.js';
import { generarDatosAsync, aPaquete, CATALOGO, tamano, cerrarWorker } from './texturas.js';
import { RASGOS, nivel as aNivel } from './niveles.js';

// medias de cada textura (albedo lineal, rugosidad): así color y roughness del material son
// siempre el valor medio que se ve, con cualquier textura encima
const MEDIA = {
  pared: [.73, .42, .31], casco: [.76, .41, .34], pintura: [.79, .42, .04], cepillado: [.94, .26, 1], suelo: [.76, .34, .54], techo: [.76, .83, .15],
  terciopelo: [.80, .91, 0], lacado: [.69, .51, 0], laminado: [.80, .50, 0], panelLuz: [.83, .32, .1], polvo: [1, .12, 0],
};

/* ------------------------------------------------------------------ */
/* Texturas compartidas por tipo                                       */
/* ------------------------------------------------------------------ */
const liso = (r, g, b, a, srgb) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
const tipos = new Map(), vestidos = new Set();
let detalle = 2;                       // 0 bajo: sin mapa de normales · 1 medio: con él, filtrado trilineal · 2 alto y ultra: anisótropo
let resolucion = 1024, generacion = 0, enMarcha = 0; const alAcabar = new Set();
function juego(tipo) {
  let j = tipos.get(tipo); if (j) return j;
  const m = MEDIA[tipo] || [.75, .5, 0], s = Math.round(255 * Math.pow(m[0], 1 / 2.2));
  j = { tipo, res: 0, u: { uMapA: { value: liso(s, s, s, 0, true) }, uMapB: { value: liso(128, 128, m[1] * 255, 255) }, uMapE: { value: liso(0, 0, 0, 255, true) } } };
  tipos.set(tipo, j); cargar(j); return j;
}
async function cargar(j) {
  const res = resolucion, simple = detalle === 0, g = ++generacion, id = res + (simple ? 's' : ''); if (j.res === id) return;
  j.res = id; j.g = g; enMarcha++;
  try {
    const { W, H } = tamano(j.tipo, res), d = await generarDatosAsync(j.tipo, W, H, { paquete: true });
    if (!d || j.g !== g || !tipos.has(j.tipo)) return;                 // ha cambiado el nivel mientras tanto
    const t = aPaquete(d, j.tipo, { simple }), poner = (u, x) => { if (!x) return; u.value.dispose(); u.value = x; };
    poner(j.u.uMapA, t.a); poner(j.u.uMapB, t.b); poner(j.u.uMapE, t.emisivo);
  } catch (e) { console.warn('[iluminación] textura', j.tipo, e); }
  finally { if (--enMarcha === 0) for (const f of [...alAcabar]) { alAcabar.delete(f); f(); } }
}

/* ------------------------------------------------------------------ */
/* Parche: proyección por ejes y mapas de la biblioteca                */
/* ------------------------------------------------------------------ */
// Los mismos trozos valen para el programa de un solo material y para el común (comun.js), donde van detrás de un uniform.
const VERT_PARS = /* glsl */`
varying vec3 vIlumUVW; varying vec3 vIlumPN; uniform vec4 uMapeo;`;
const VERT = /* glsl */`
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
const FRAG_PARS = /* glsl */`
varying vec3 vIlumUVW; varying vec3 vIlumPN;
uniform vec4 uMapeo;             // 1/ancho, 1/alto (m), fuerza de la normal, proyección en el mundo
uniform vec4 uMapeo2;            // 1/rugosidad media, texeles, desgaste, 1/albedo medio
uniform vec3 uMetalVisto;        // color del metal que asoma
uniform sampler2D uMapA;         // albedo, desgaste
uniform sampler2D uMapB;         // normal.xy, rugosidad, oclusión
#ifdef ILUM_EMI
uniform sampler2D uMapE;
#endif
#if ILUM_DETALLE > 0
	#define ILUM_ORM
#endif`;
const FRAG_MAPA = /* glsl */`
#if ILUM_DETALLE == 0
	// bajo: una lectura por el eje dominante, con la oclusión ya metida en el color y sin relieve ni rugosidad variable
	vec3 mW = abs( vIlumPN );
	vec2 mUv = ( mW.x > mW.y && mW.x > mW.z ? vIlumUVW.zy : mW.y > mW.z ? vIlumUVW.xz : vIlumUVW.xy ) * uMapeo.xy;
	vec4 mA = texture( uMapA, mUv );
	float mGasto = clamp( mA.a * uMapeo2.z, 0.0, 1.0 );
#else
	vec3 mW = abs( normalize( vIlumPN ) ); mW = mW * mW; mW = mW * mW * mW;
	float mT = fract( 52.9829189 * fract( dot( gl_FragCoord.xy + 3.7, vec2( 0.06711056, 0.00583715 ) ) ) ) * ( mW.x + mW.y + mW.z );
	int mEje = mT < mW.x ? 0 : mT < mW.x + mW.y ? 1 : 2;
	vec3 mPx = dFdx( vIlumUVW ), mPy = dFdy( vIlumUVW );
	vec2 mUv = ( mEje == 0 ? vIlumUVW.zy : mEje == 1 ? vIlumUVW.xz : vIlumUVW.xy ) * uMapeo.xy;
	vec2 mDx = ( mEje == 0 ? mPx.zy : mEje == 1 ? mPx.xz : mPx.xy ) * uMapeo.xy, mDy = ( mEje == 0 ? mPy.zy : mEje == 1 ? mPy.xz : mPy.xy ) * uMapeo.xy;
	#if ILUM_DETALLE < 2
		vec2 mR = vec2( textureSize( uMapA, 0 ) ); float mL = max( 0.0, 0.5 * log2( max( dot( mDx * mR, mDx * mR ), dot( mDy * mR, mDy * mR ) ) ) - 0.5 );
		vec4 mA = textureLod( uMapA, mUv, mL ), mB = textureLod( uMapB, mUv, mL );
	#else
		vec4 mA = textureGrad( uMapA, mUv, mDx, mDy ), mB = textureGrad( uMapB, mUv, mDx, mDy );
	#endif
	// variación a gran escala (huellas, limpieza desigual) para que no se note la repetición
	float mMacro = textureLod( uMapB, mUv * 0.137 + 0.31, 2.0 ).b * uMapeo2.x;
	ilumOcl = mB.a; float mGasto = clamp( mA.a * uMapeo2.z, 0.0, 1.0 );
#endif
	diffuseColor.rgb = mix( diffuseColor.rgb * mA.rgb * uMapeo2.w, uMetalVisto * mA.rgb, mGasto );`;
const FRAG_OCL = '\n#if ILUM_DETALLE > 0\n\tfloat ilumOcl = 1.0;\n#endif';
const FRAG_RUG = /* glsl */`
#if ILUM_DETALLE == 0
	roughnessFactor = clamp( mix( roughness, 0.34, mGasto * 0.7 ), 0.045, 1.0 );
#else
	roughnessFactor = clamp( mix( roughness * mB.b * uMapeo2.x, 0.34, mGasto * 0.7 ) * mix( 1.0, mMacro, 0.55 ), 0.045, 1.0 );
#endif`;
const FRAG_MET = /* glsl */`
	metalnessFactor = mix( metalness, 1.0, mGasto );`;
const FRAG_NORMAL = /* glsl */`
	#if ILUM_DETALLE > 0
	{
		vec3 mN; mN.xy = mB.xy * 2.0 - 1.0; mN.z = sqrt( max( 0.05, 1.0 - dot( mN.xy, mN.xy ) ) ); mN.xy *= uMapeo.z;
		vec3 q0 = dFdx( - vViewPosition ), q1 = dFdy( - vViewPosition ), a = cross( q1, normal ), b = cross( normal, q0 );
		vec3 T = a * mDx.x + b * mDy.x, B = a * mDx.y + b * mDy.y;
		float d = max( dot( T, T ), dot( B, B ) ); d = d == 0.0 ? 0.0 : inversesqrt( d );
		normal = normalize( mat3( T * d, B * d, normal ) * mN );
		// donde el relieve es más fino que un píxel se cambia por rugosidad: sin esto la chapa chispea (Tokuyoshi)
		vec3 vx = dFdx( normal ), vy = dFdy( normal ); float r2 = roughnessFactor * roughnessFactor;
		roughnessFactor = sqrt( sqrt( min( 1.0, r2 * r2 + min( 0.5 * ( dot( vx, vx ) + dot( vy, vy ) ), 0.16 ) ) ) );
	}
	#endif`;
const fragEmisivo = d => (d ? 'totalEmissiveRadiance *= textureGrad( uMapE, mUv, mDx, mDy ).rgb;' : 'totalEmissiveRadiance *= texture( uMapE, mUv ).rgb;');
// terciopelo: las fibras devuelven la luz al sesgo y se la tragan de frente. Por encima de 1 la tela se queda como es y lo que brilla son las puntas de las
// fibras, con su propio color (uMetalVisto, que en una tela no se usa para otra cosa): es el `sheen` de three, con rugosidad 0,45, sin pedir otro sombreador.
// La luz de las lámparas entra toda junta, por la dirección de la que viene la mayor parte (iVeloL, del motor)
const VELO_PARS = '\n#define ILUM_VELO\nuniform float uVelo; vec3 iVeloL = vec3( 0.0 );';
const FRAG_VELO = /* glsl */`
	{ float nv = saturate( dot( geometryNormal, geometryViewDir ) );
	if ( uVelo > 1.0 ) {
		vec3 l = normalize( iVeloL + geometryNormal * 0.00001 ); float nl = saturate( dot( geometryNormal, l ) ), nh = dot( geometryNormal, normalize( l + geometryViewDir ) );
		vec3 luz = reflectedLight.indirectDiffuse * ( exp( - 5.23 * nv - 0.35 ) + 0.02 );
		#ifndef ILUM_RAPIDO
			luz += reflectedLight.directDiffuse * ( 0.867 * pow( max( 1.0 - nh * nh, 0.0078 ), 2.47 ) / max( nl + nv - nl * nv, 0.25 ) );
		#endif
		totalDiffuse = totalDiffuse * 0.843 + luz / max( diffuseColor.rgb, vec3( 0.004 ) ) * uMetalVisto * ( uVelo - 1.0 );
		totalSpecular *= 0.843;
	} else { totalDiffuse *= mix( 1.0, mix( 0.55, 2.6, pow( 1.0 - nv, 2.2 ) ), uVelo ); totalSpecular *= 0.35; } }`;

/**
 * Pone encima de un material de Three las texturas de un tipo de la biblioteca.
 * @param {THREE.MeshStandardMaterial} m
 * @param {string} tipo  uno de CATALOGO (pared, casco, pintura, cepillado, suelo, techo, terciopelo, lacado, laminado, panelLuz)
 * @param {object} o { mundo, escala, normal, desgaste, metalVisto, emisivo, terciopelo }   terciopelo: de 0 a 1, el de la casa; 1 + fuerza, solo brillan las puntas, de color metalVisto
 */
export function texturizar(m, tipo, opciones = {}) {
  const { mundo = false, escala = 1, normal = 1, desgaste = 0, metalVisto = 0xa8a2c0, emisivo = false, terciopelo = 0 } = opciones;
  const j = juego(tipo), c = CATALOGO[tipo], md = MEDIA[tipo];
  const u = {
    uMapeo: { value: new THREE.Vector4(1 / (c.ancho * escala), 1 / (c.alto * escala), normal, mundo ? 1 : 0) },
    uMapeo2: { value: new THREE.Vector4(1 / md[1], 0, desgaste, 1 / md[0]) },
    uMetalVisto: { value: new THREE.Color(metalVisto) }, uVelo: { value: terciopelo },
  };
  m.userData.ilumTipo = tipo; m.userData.ilumOpc = opciones;
  vestidos.add(m);
  parchear(m, 'mapeo', shader => {
    Object.assign(shader.uniforms, u, j.u);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>' + VERT_PARS).replace('#include <project_vertex>', '#include <project_vertex>' + VERT);
    let f = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + (emisivo ? '#define ILUM_EMI\n' : '') + `#define ILUM_DETALLE ${detalle}` + FRAG_PARS + (terciopelo ? VELO_PARS : ''))
      .replace('#include <map_fragment>', '#include <map_fragment>' + FRAG_OCL + FRAG_MAPA)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness;' + FRAG_RUG).replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness;' + FRAG_MET)
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL);
    if (emisivo) f = f.replace('#include <emissivemap_fragment>', fragEmisivo(detalle));
    if (terciopelo) f = f.replace('#include <transmission_fragment>', '#include <transmission_fragment>' + FRAG_VELO);
    shader.fragmentShader = f;
  }, () => 'mapeo' + (emisivo ? 'e' : '') + (terciopelo ? 't' : '') + detalle, { que: { x: 1, y: emisivo ? 1 : 0 }, u: { ...u, ...j.u } });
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
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', (facetas ? '#define ILUM_GEMA\n' : '') + (grosor ? '' : '#define ILUM_HOJA true\n') + `#include <common>
uniform vec4 uCristal; uniform vec3 uTinte; uniform float uTiempoC;
// por dónde sale el rayo: se desvía al entrar y otra vez al salir (exacto en una bola). En una gema tallada rebota
// además en una cara del fondo, que es lo que le da los destellos partidos.
vec3 ilumSalida( vec3 v, vec3 n, float e ) {
	vec3 r = refract( v, n, e );
	#ifdef ILUM_GEMA
		return normalize( reflect( r, normalize( floor( r * 2.3 + n * 1.7 ) + 0.5 ) ) );
	#else
		vec3 n2 = normalize( n + 2.0 * abs( dot( n, r ) ) * r ), s = refract( r, - n2, 1.0 / e );
		return dot( s, s ) > 0.01 ? s : reflect( r, - n2 );
	#endif
}
vec3 ilumIris( float c, float g ) { return 0.5 + 0.5 * cos( 6.2831853 * ( g * c * vec3( 1.0, 1.18, 1.42 ) + vec3( 0.0, 0.33, 0.67 ) ) ); }`)
      .replace('#include <opaque_fragment>', `
	{
		float nv = saturate( abs( dot( geometryNormal, geometryViewDir ) ) ), f0 = pow2( ( 1.0 - uCristal.y ) / ( 1.0 + uCristal.y ) ), F = f0 + ( 1.0 - f0 ) * pow( 1.0 - nv, 5.0 );
		vec3 brillo = totalSpecular; float alfa = diffuseColor.a, macizo = 0.0;
		if ( uCristal.z > 0.0 ) brillo *= mix( vec3( 1.0 ), ilumIris( nv, 1.6 ) * 2.0, uCristal.z );
		#if defined( ILUM_MOTOR ) && defined( RE_IndirectDiffuse )
		if ( uCristal.x > 0.0 && iConGI ) {
			// refracción: se mira a través del objeto la foto de la sala, un poco separada por colores
			vec3 t = vec3( 0.0 );
			for ( int i = uIlumCero; i < 3; i ++ ) t += ilumReflejo( iP - uOrigen, iSala, ilumSalida( - iV, iN, uCristal.y * ( 1.0 + 0.012 * float( i ) ) ), material.roughness, iRad, iLum, iRuido ) * ilumEje( i ).xyz;
			vec3 absorbe = pow( uTinte, vec3( uCristal.x * ( 0.6 + 1.2 * nv ) ) );
			brillo += t * absorbe * ( 1.0 - F ); macizo = 1.0;
		}
		#endif
		if ( uCristal.w > 0.0 ) {
			float linea = 0.5 + 0.5 * sin( vIlumPosMundo.y * 260.0 - uTiempoC * 3.0 ), barrido = smoothstep( 0.96, 1.0, sin( vIlumPosMundo.y * 2.1 - uTiempoC * 0.8 ) );
			brillo += uTinte * uCristal.w * ( 0.10 + 0.75 * pow( 1.0 - nv, 2.5 ) + 0.06 * linea + 0.35 * barrido ) + ilumIris( nv + vIlumPosMundo.y * 0.4, 1.1 ) * uCristal.w * 0.08;
		}
		outgoingLight = brillo + ( totalDiffuse + totalEmissiveRadiance ) * alfa;
		diffuseColor.a = max( macizo, min( 1.0, alfa + F * ( 1.0 - alfa ) ) );
	}
	#include <opaque_fragment>`);
    if (!shader.vertexShader.includes('vIlumPosMundo')) {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\ncentroid varying vec3 vIlumPosMundo;').replace('#include <project_vertex>', '#include <project_vertex>\n\tvIlumPosMundo = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\ncentroid varying vec3 vIlumPosMundo;');
    }
  }, facetas ? 'gema' : grosor ? 'cristal' : 'hoja', grosor || facetas || irisado || holo ? null : { que2: { w: 1 / ior } });      // la luna lisa cabe en el programa común
  if (facetas) m.flatShading = true;
  return m;
}
const tiempo = { value: 0 };

/* ------------------------------------------------------------------ */
/* Luz dibujada: marcos de puerta y cuadros de instrumentos            */
/* ------------------------------------------------------------------ */
/** Añade a un material un dibujo emisivo por shader. cuerpo multiplica o cambia totalEmissiveRadiance. */
function dibujar(m, id, pars, cuerpo, uniformes, datos) {
  parchear(m, 'dibujo', shader => {
    Object.assign(shader.uniforms, uniformes, { uTiempoD: tiempo });
    const V = '\nvarying vec2 vDibUv; varying vec3 vDibP;';
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>' + V).replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvDibUv = uv; vDibP = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>' + V + '\nuniform float uTiempoD;' + pars).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + cuerpo);
  }, 'dib:' + id, datos);
  return m;
}
// Hueco de puerta: chapa oscura con dos líneas de luz, y el canto encendido para que se vea de lejos.
const MARCO_PARS = 'uniform vec4 uMarco;   // eje del fondo (0 x, 2 z), medio fondo, separación de la línea, centro';
const MARCO = /* glsl */`
	{
		float d = uMarco.y - abs( ( uMarco.x < 1.0 ? vDibP.x : vDibP.z ) - uMarco.w ), w = fwidth( d ) + 0.0005;
		float linea = 1.0 - smoothstep( 0.010, 0.010 + w, abs( d - uMarco.z ) );
		float canto = 1.0 - smoothstep( 0.004, 0.004 + w, d );
		totalEmissiveRadiance *= max( linea, canto * 0.8 ) + 0.085 * exp( - abs( d - uMarco.z ) * 16.0 ) + 0.012;
	}`;
// Cuadro de mando: radar, gráfica, barras y rótulos. Todo sale de unas cuentas, sin texturas.
const INST_PARS = /* glsl */`
uniform vec2 uInst;              // proporción, semilla
float iAz( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float iTrazo( const in float d, const in float w, const in float f ) { return ( 1.0 - smoothstep( w, w + f, abs( d ) ) ) * min( 1.0, w * 3.0 / f ); }`;
const INST = /* glsl */`
	{
		float an = uInst.x, t = uTiempoD, sm = uInst.y; vec2 p = vec2( vDibUv.x * an, vDibUv.y );
		float f = max( fwidth( p.x ), fwidth( p.y ) ) + 0.0008, a = 0.0, b = 0.0;
		float x1 = 1.02, x2 = an - 0.92;                                            // radar | gráfica | barras
		vec2 q = p - vec2( 0.52, 0.46 ); float rr = length( q ), dentro = step( rr, 0.37 );
		a += iTrazo( mod( rr + 0.0616, 0.1233 ) - 0.0616, 0.0025, f ) * dentro * 0.6 + ( iTrazo( q.x, 0.0018, f ) + iTrazo( q.y, 0.0018, f ) ) * dentro * 0.35;
		float an1 = atan( q.y, q.x ) / 6.2831853, barre = fract( an1 + t * 0.10 + sm );
		a += pow( barre, 9.0 ) * dentro * 0.55;
		for ( int i = 0; i < 5; i ++ ) {
			vec2 h = vec2( iAz( vec2( float( i ), sm ) ), iAz( vec2( sm, float( i ) + 3.0 ) ) ); float g = h.x * 6.2831853, r2 = 0.07 + 0.27 * h.y;
			float br = pow( fract( h.x + t * 0.10 + sm ), 3.0 );
			b += ( 1.0 - smoothstep( 0.012, 0.012 + f, length( q - r2 * vec2( cos( g ), sin( g ) ) ) ) ) * br * 1.3;
		}
		float enG = step( x1, p.x ) * step( p.x, x2 ) * step( 0.10, p.y ) * step( p.y, 0.80 );
		a += ( iTrazo( mod( p.x - x1 + 0.09, 0.18 ) - 0.09, 0.0016, f ) + iTrazo( mod( p.y - 0.10 + 0.0875, 0.175 ) - 0.0875, 0.0016, f ) ) * enG * 0.22;
		float x = p.x * 3.1 + sm * 9.0;
		float y1 = 0.46 + 0.17 * sin( x * 1.7 - t * 0.9 ) * sin( x * 0.53 + t * 0.31 ) + 0.035 * sin( x * 7.0 - t * 3.1 );
		float y2 = 0.40 + 0.12 * sin( x * 1.1 + t * 0.5 + 2.0 ) + 0.02 * sin( x * 11.0 + t * 2.0 );
		float d1 = p.y - y1, d2 = p.y - y2;
		b += iTrazo( d1, 0.0055, fwidth( d1 ) + 0.0005 ) * enG; a += iTrazo( d2, 0.004, fwidth( d2 ) + 0.0005 ) * enG * 0.8 + 0.10 * step( p.y, y1 ) * enG * ( p.y - 0.1 ) / 0.7;
		float ux = ( p.x - x2 - 0.10 ) / 0.085, k = floor( ux ), enB = step( 0.0, k ) * step( k, 7.0 ) * step( 0.10, p.y );
		float alto = 0.14 + 0.52 * ( 0.5 + 0.5 * sin( t * ( 0.5 + iAz( vec2( k, sm ) ) ) + iAz( vec2( sm, k ) ) * 6.28 ) ), seg = step( 0.22, fract( ( p.y - 0.10 ) * 20.0 ) ) * step( 0.16, fract( ux ) );
		a += enB * seg * step( p.y, 0.80 ) * ( 0.05 + 0.75 * step( p.y, 0.10 + alto ) ); b += enB * seg * step( abs( p.y - 0.10 - alto ), 0.025 ) * 0.8;
		vec2 c = vec2( p.x * 34.0, ( p.y - 0.865 ) / 0.075 ); float ren = step( 0.0, c.y ) * step( c.y, 1.0 );
		float bloque = floor( p.x / 0.62 ), hasta = 0.25 + 0.55 * iAz( vec2( bloque, sm + 1.0 ) );
		a += ren * step( 0.05, fract( p.x / 0.62 ) ) * step( fract( p.x / 0.62 ), hasta ) * step( 0.3, iAz( vec2( floor( c.x ), sm ) ) ) * step( 0.22, fract( c.x ) ) * step( 0.25, iAz( floor( vec2( c.x * 3.0, c.y * 3.0 ) ) + sm ) );
		vec3 tono = totalEmissiveRadiance; float m = max( tono.r, max( tono.g, tono.b ) );
		totalEmissiveRadiance = tono * ( a + 0.006 + 0.008 * vDibUv.y ) + mix( tono, vec3( m ), 0.65 ) * b;
	}`;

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
    const c = { ventana: { ior: 1.52, grosor: 0, irisado: 0, opacidad: .035, roughness: .06 }, grueso: { ior: 1.45, grosor: .35, irisado: .1, opacidad: .06, roughness: .06 }, gema: { ior: 1.9, grosor: .5, irisado: .55, opacidad: .06, roughness: .05, facetas: 1 } }[tipo] || {};
    const m = std({ color: 0x9fa8d8, metalness: 0, roughness: c.roughness, opacity: opacidad ?? c.opacidad, side: tipo === 'ventana' ? THREE.DoubleSide : THREE.FrontSide, forceSinglePass: true, ...MEZCLA_CRISTAL, ...o });
    return parcheCristal(m, { ior: ior ?? c.ior, grosor: grosor ?? c.grosor, irisado: irisado ?? c.irisado, tinte: color, facetas: c.facetas });
  },
  /** Vidrio holográfico: se ve por los bordes, con líneas de barrido y un punto irisado. */
  holoCristal({ color = 0x8f7bff, intensidad = 1, ...o } = {}) {
    const m = std({ color: 0x100c1c, metalness: 0, roughness: .12, opacity: .05, side: THREE.DoubleSide, forceSinglePass: true, ...MEZCLA_CRISTAL, ...o });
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
  /** Hueco de puerta con dos líneas de luz. fondo: medida del hueco en metros; eje: 'x' o 'z', hacia dónde es hondo. */
  marcoLuz({ color = 0x8f7bff, intensidad = 1.6, fondo = 1.52, eje = 'z', separacion = .11, centro = 0, ...o } = {}) {
    const m = std({ color: 0x4a4366, roughness: .36, metalness: .85, emissive: color, emissiveIntensity: intensidad, ...o });
    m.userData.ilumEmision = .22;
    texturizar(m, 'cepillado', { normal: .8 });
    const u = { uMarco: { value: new THREE.Vector4(eje === 'x' ? 0 : 2, fondo / 2, separacion, centro) } };
    return dibujar(m, 'marco', MARCO_PARS, MARCO, u, { que: { z: 1 }, u });
  },
  /** Cuadro de instrumentos animado (radar, gráficas, barras) para cualquier plano con UV. proporcion = ancho / alto. */
  instrumentos({ color = 0x7fd6ff, intensidad = 1.5, proporcion = 3.6, semilla = 0, ...o } = {}) {
    const m = std({ color: 0x05050c, roughness: .14, metalness: 0, emissive: color, emissiveIntensity: intensidad, ...o });
    m.userData.ilumEmision = .3; m.userData.ilumTipo = 'instrumentos';
    m.userData.ilumRaro = true; const u = { uInst: { value: new THREE.Vector2(proporcion, semilla) } };
    return dibujar(m, 'inst', INST_PARS, INST, u, { u });
  },
  /** Visor de casco: espejo dorado o ahumado que refleja la sala. */
  visor({ color = 0xe0a94a, ...o } = {}) { const m = std({ color, roughness: .07, metalness: 1, ...o }); m.userData.ilumTipo = 'visor'; return m; },
  texturizar,

  /**
   * Mejora un material ya existente sin cambiarlo de sitio (lo ven todas las mallas que lo usan).
   * pista: nombre de receta ('pared', 'suelo', 'cepillado'…) u objeto { tex, ...propiedades }. Devuelve cómo deshacerlo.
   */
  mejorar(m, pista) {
    const r = typeof pista === 'string' ? RECETAS[pista] : pista; if (!r || !m?.isMeshStandardMaterial) return () => {};
    const { tex, conservarColor, ...p } = r, antes = {};
    comoEra(m, () => {
      for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) antes[k] = m[k];
      for (const k in p) antes[k] = m[k]?.isColor ? m[k].clone() : m[k];
      m.map = m.normalMap = m.roughnessMap = m.metalnessMap = m.aoMap = null; m.emissiveMap = null;
      for (const k in p) { if (k === 'color' && conservarColor) continue; if (m[k]?.isColor) m[k].set(p[k]); else m[k] = p[k]; }
      if (tex) texturizar(m, tex[0], tex[1]);
      m.needsUpdate = true;
    });
    return () => comoEra(m, () => { quitarParche(m, 'mapeo'); for (const k in antes) { if (m[k]?.isColor && antes[k]?.isColor) m[k].copy(antes[k]); else m[k] = antes[k]; } delete m.userData.ilumTipo; delete m.userData.ilumOpc; m.needsUpdate = true; });
  },

  /** Entorno de estudio (cajas de luz violeta y blanca) para ver los materiales fuera de la nave, sin motor. */
  entornoPorDefecto(renderer) {
    const s = new THREE.Scene(), g = new THREE.BoxGeometry(), pm = new THREE.PMREMGenerator(renderer), ms = [];
    const caja = (x, y, z, a, b, c, col, i, lado) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(i), side: lado || THREE.FrontSide }); ms.push(m); const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.scale.set(a, b, c); s.add(q); };
    caja(0, 2, 0, 12, 6, 12, 0x2a2244, .7, THREE.BackSide); caja(0, 4.9, 0, 3, .1, 3, 0xffffff, 9); caja(-5.9, 2.5, 0, .1, 2.4, 6, 0x9b86ff, 4); caja(5.9, 2.5, -2, .1, 2, 3, 0xffd9b0, 4); caja(0, .1, -5.9, 7, .1, .1, 0x7fd6ff, 6); caja(0, -.95, 0, 12, .1, 12, 0x181426, .6);
    const t = pm.fromScene(s, .03).texture; pm.dispose(); g.dispose(); ms.forEach(m => m.dispose()); return t;
  },

  setNivel(n) {
    n = aNivel(n); const r = RASGOS[n].resTextura, s = Math.min(n, 2);
    if (s !== detalle) { detalle = s; for (const m of vestidos) if (tieneParche(m, 'mapeo')) m.needsUpdate = true; else vestidos.delete(m); }
    resolucion = r; for (const j of tipos.values()) cargar(j);
  },
  /** Pide ya las texturas de la nave, antes de que exista ningún material que las lleve. Se hacen en otros hilos y son lo que más tarda: si se piden al vestirla, la carga acaba esperándolas. */
  adelantar(n) { this.setNivel(n); for (const t of ['suelo', 'pared', 'pintura', 'techo', 'lacado', 'cepillado', 'terciopelo', 'panelLuz', 'laminado']) juego(t); },
  actualizar(t) { tiempo.value = t; },
  /** Promesa que se cumple cuando las texturas pendientes están listas. */
  listas() { return enMarcha ? new Promise(r => alAcabar.add(r)) : Promise.resolve(); },
  get pendientes() { return enMarcha; },
  dispose() { for (const j of tipos.values()) for (const u of Object.values(j.u)) u.value?.dispose?.(); tipos.clear(); vestidos.clear(); for (const m of [...creados]) m.dispose(); creados.clear(); cerrarWorker(true); resolucion = 1024; detalle = 2; },
};
export { MEDIA };
/** Para el programa común (comun.js): los trozos del mapeo y del marco de puerta, y el detalle que toca en este nivel. */
export const TROZOS = { VERT_PARS, VERT, FRAG_PARS, FRAG_MAPA, FRAG_OCL, FRAG_RUG, FRAG_MET, FRAG_NORMAL, VELO_PARS, FRAG_VELO, MARCO_PARS, MARCO, INST_PARS, INST, fragEmisivo, tiempo };
export const detalleActual = () => detalle;
