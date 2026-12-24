// motor.js · el motor de luz de La Malkevnia.
//
// Une las piezas (plano, luces, sondas de rebote, sombras, reflejos y oclusión) y las mete dentro de los
// materiales de Three con un parche de shader. No sustituye materiales ni luces: cualquier MeshStandard,
// Physical, Lambert o Phong que haya en la escena, sea del módulo que sea, pasa a iluminarse con él, y al
// llamar a dispose() todo queda como estaba.
import * as THREE from 'three';
import { crearPlano, planoGenerico } from './plano.js';
import { crearLuces, FILA_SALAS, FILA_SONDAS } from './luces.js';
import { crearSondas } from './sondas.js';
import { crearSombras } from './sombras.js';
import { crearPantalla } from './pantalla.js';
import { crearReflejos } from './reflejos.js';
import { COMUN, OCTA, ATLAS_REFLEJO, SOMBRAS } from './glsl.js';
import { parchear, quitarParche, tieneParche, asegurarPosMundo, CAPAS } from './parches.js';

/* ------------------------------------------------------------------ */
/* GLSL que se inserta en los materiales                               */
/* ------------------------------------------------------------------ */
const PARS = COMUN + OCTA + ATLAS_REFLEJO + /* glsl */`
#define ILUM_MOTOR
uniform vec4 uMotor;             // nivel 0..3, pase (0 imagen, 1 foto de sonda, 2 espejo), brillo de lo emisivo, sol fuera de la nave
uniform highp sampler2D uPant;   // oclusión y profundidad lineal a media resolución
uniform vec4 uPantPar;           // 1/ancho, 1/alto del lienzo, activa, intensidad
uniform vec4 uAmbGI;             // ambiente mínimo y escala del brillo especular de las luces
#ifdef ILUM_PLANAR
uniform sampler2D uPlanar; uniform mat4 uPlanarMat; uniform vec4 uPlanarPar;
#endif
ILUM_QUAD( float )
ILUM_QUAD( vec3 )
ILUM_QUAD( vec4 )
float ilumPantAO( const in float z ) {
	vec2 t = vec2( textureSize( uPant, 0 ) ), p = gl_FragCoord.xy * uPantPar.xy * t - 0.5, f = fract( p ); ivec2 b = ivec2( floor( p ) ), m = ivec2( t ) - 1;
	float s = 0.0, w = 0.0;
	for ( int i = 0; i < 4; i ++ ) {
		ivec2 o = ivec2( i & 1, i >> 1 );
		vec2 q = texelFetch( uPant, clamp( b + o, ivec2( 0 ), m ), 0 ).rg;
		float k = ( o.x == 1 ? f.x : 1.0 - f.x ) * ( o.y == 1 ? f.y : 1.0 - f.y ) * exp( - abs( q.g - z ) / ( 0.02 * z + 0.004 ) );
		s += q.r * k; w += k;
	}
	return w > 0.0005 ? s / w : 1.0;
}
bool ilumFoto( const in int s, const in vec3 q, const in vec3 d, const in float n, const in float lum, out vec3 col ) {
	col = vec3( 0.0 );
	if ( s > 200 ) return false;
	int f = int( uTamVis.w ) + s;
	vec4 a = texelFetch( uLuz, ivec2( 0, f ), 0 );
	if ( a.w < 0.5 ) return false;
	vec4 b = texelFetch( uLuz, ivec2( 1, f ), 0 ), c = texelFetch( uLuz, ivec2( 2, f ), 0 );
	// paralaje: el rayo choca con la caja de la sala y se mira desde el centro de la foto
	vec3 p = clamp( q, b.xyz + 0.01, c.xyz - 0.01 ), iv = 1.0 / ( d + vec3( lessThan( abs( d ), vec3( 0.0001 ) ) ) * 0.0002 );
	vec3 tm = max( ( b.xyz - p ) * iv, ( c.xyz - p ) * iv );
	vec3 dir = p + d * min( min( tm.x, tm.y ), tm.z ) - a.xyz;
	vec2 o = ilumOcta( normalize( dir ) ), base = vec2( b.w * 192.0, c.w * 128.0 );
	float n0 = min( floor( n ), 3.0 );
	col = mix( ilumNivelRefl( base, n0, o ), ilumNivelRefl( base, n0 + 1.0, o ), n - n0 );
	vec3 ref = texelFetch( uRefl, ivec2( base ) + ivec2( 168, 120 ), 0 ).rgb;
	col *= clamp( lum / max( dot( ref, vec3( 0.2126, 0.7152, 0.0722 ) ), 0.0001 ), 0.1, 2.5 );
	return true;
}
vec3 ilumReflejo( const in vec3 q, const in int sala, const in vec3 d, const in float rug, const in vec3 rad, const in float lum, const in float ruido ) {
	if ( uReflPar.z < 0.5 || uReflPar.w < 0.5 ) return rad;
	ivec2 t = ivec2( clamp( q.xz * uPlano.xy, 0.0, 0.9999 ) * uTamVis.xy );
	float n = rug < 0.2 ? ( rug - 0.06 ) / 0.14 : rug < 0.4 ? 1.0 + ( rug - 0.2 ) / 0.2 : rug < 0.65 ? 2.0 + ( rug - 0.4 ) / 0.25 : 3.0 + ( rug - 0.65 ) / 0.35;
	n = clamp( n, 0.0, 4.0 );
	vec3 c1, c2;
	if ( ! ilumFoto( int( texelFetch( uVis, ivec3( t, 1 ), 0 ).r * 255.0 + 0.5 ), q, d, n, lum, c1 ) ) return rad;
	float w = texelFetch( uVis, ivec3( t, 5 ), 0 ).r;                       // cerca de la frontera se mezclan dos fotos
	if ( w < 0.99 && ilumFoto( int( texelFetch( uVis, ivec3( t, 4 ), 0 ).r * 255.0 + 0.5 ), q, d, n, lum, c2 ) ) c1 = mix( c2, c1, w );
	return c1;
}
`;

// Tras <lights_fragment_begin>: luz directa, sol, rebote y reflejos.
const LUZ = /* glsl */`
#if defined( RE_Direct )
	vec3 iP = vIlumPosMundo;
	vec3 iNg = normalize( inverseTransformDirection( nonPerturbedNormal, viewMatrix ) ), iN = normalize( inverseTransformDirection( geometryNormal, viewMatrix ) );
	vec3 iQ = iP - uOrigen + iNg * 0.2;
	float iRuido = ilumIGN( gl_FragCoord.xy );
	int iSala = ilumSala( iQ ), iFila = int( uTamVis.z ) + iSala;
	vec4 iCab = texelFetch( uLuz, ivec2( 0, iFila ), 0 );
	vec3 iV = normalize( inverseTransformDirection( geometryViewDir, viewMatrix ) );
	float iLum = 0.0;
	#ifdef STANDARD
		vec3 iRv = reflect( - geometryViewDir, geometryNormal );
		float iAlfa = material.roughness * material.roughness;
		#ifdef USE_CLEARCOAT
			vec3 iRc = reflect( - geometryViewDir, geometryClearcoatNormal );
			float iAlfaC = material.clearcoatRoughness * material.clearcoatRoughness;
		#endif
	#endif
	// Las sombras se calculan antes, una por hueco: así no hay bucles anidados (Windows los compila fatal) y se
	// pueden promediar entre píxeles vecinos.
	#ifdef ILUM_SOMBRAS
		vec4 iSomb = vec4( 1.0 ); float iSombSol = 1.0;
		if ( uMotor.y < 0.5 && uSombPar.w > 0.5 && iSala > 0 ) {
			for ( int h = 0; h < 4; h ++ ) {
				int i = int( uHuecoLuz[ h ] );
				if ( i < 0 ) continue;
				vec4 a = texelFetch( uLuz, ivec2( 0, i ), 0 ), e = texelFetch( uLuz, ivec2( 3, i ), 0 );
				vec3 d = a.xyz - iP; float l = length( d );
				if ( l > a.w || dot( iNg, d ) < - 0.1 * l || ( int( e.w ) != iSala && ( e.z < 0.0 || ilumVis( e.z, iQ ) < 0.01 ) ) ) continue;
				iSomb[ h ] = ilumSombra( h, iP, iNg, d / l, min( texelFetch( uLuz, ivec2( 4, i ), 0 ).y, 0.32 ), iRuido );
			}
			if ( uSol.w > 0.0 && iCab.y > 0.0 && int( uSombPar.w ) - 2 == iSala && dot( iN, uSolDir ) > 0.0 ) iSombSol = ilumSombraSol( iP, iNg, iRuido );
		}
		iSomb = clamp( ilumQuad( iSomb ), 0.0, 1.0 ); iSombSol = clamp( ilumQuad( iSombSol ), 0.0, 1.0 );
	#endif
	for ( int k = 0; k < 16; k ++ ) {
		if ( k >= int( iCab.x ) ) break;
		int i = int( texelFetch( uLuz, ivec2( 2 + k / 4, iFila ), 0 )[ k % 4 ] );
		vec3 iL, iC; float iDist; vec4 iEx;
		if ( ! ilumLuz( i, iSala, iP, iQ, iL, iDist, iC, iEx ) ) continue;
		#ifdef ILUM_SOMBRAS
			if ( iEx.x > -0.5 ) iC *= mix( 1.0, iSomb[ int( iEx.x + 0.5 ) ], iEx.w );
		#endif
		directLight.color = iC; directLight.direction = normalize( ( viewMatrix * vec4( iL, 0.0 ) ).xyz ); directLight.visible = true;
		#ifdef STANDARD
			vec3 iD0 = directLight.direction * iDist, iIrr = saturate( dot( geometryNormal, directLight.direction ) ) * iC;
			reflectedLight.directDiffuse += iIrr * BRDF_Lambert( material.diffuseColor );
			#ifdef USE_SHEEN
				sheenSpecularDirect += iIrr * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
			#endif
			// luz con tamaño: el brillo se calcula hacia el punto de la lámpara más cercano al reflejo (Karis)
			vec3 iPr = dot( iD0, iRv ) * iRv - iD0; vec3 iLs = normalize( iD0 + iPr * saturate( iEx.y / max( length( iPr ), 0.0001 ) ) );
			float iAn = iAlfa / saturate( iAlfa + iEx.y / ( 3.0 * iDist ) );
			reflectedLight.directSpecular += saturate( dot( geometryNormal, iLs ) ) * iC * ( iEx.z * uAmbGI.w * iAn * iAn ) * BRDF_GGX( iLs, geometryViewDir, geometryNormal, material );
			#ifdef USE_CLEARCOAT
				iPr = dot( iD0, iRc ) * iRc - iD0; iLs = normalize( iD0 + iPr * saturate( iEx.y / max( length( iPr ), 0.0001 ) ) );
				iAn = iAlfaC / saturate( iAlfaC + iEx.y / ( 3.0 * iDist ) );
				clearcoatSpecularDirect += saturate( dot( geometryClearcoatNormal, iLs ) ) * iC * ( iEx.z * uAmbGI.w * iAn * iAn ) * BRDF_GGX_Clearcoat( iLs, geometryViewDir, geometryClearcoatNormal, material );
			#endif
		#else
			RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		#endif
	}
	if ( uSol.w > 0.0 ) {
		float iS = iSala == 0 ? uMotor.w : iCab.y;
		if ( iS > 0.0 && dot( iN, uSolDir ) > 0.0 ) {
			if ( iSala > 0 ) {
				#ifdef ILUM_SOMBRAS
					if ( int( uSombPar.w ) - 2 == iSala && uMotor.y < 0.5 ) iS *= iSombSol; else
				#endif
				iS *= ilumSolPlano( iP - uOrigen + iNg * 0.04 );
			}
			directLight.color = uSol.rgb * iS; directLight.direction = normalize( ( viewMatrix * vec4( uSolDir, 0.0 ) ).xyz ); directLight.visible = true;
			if ( iS > 0.002 ) RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		}
	}
	vec3 iRad = vec3( 0.0 );
	bool iConGI = false;
	#if defined( ILUM_PLANAR ) && defined( STANDARD )
		// reflejo plano: más borroso cuanto más rugoso el suelo y más alto lo reflejado
		vec3 iPlanar = vec3( 0.0 ); float iPlanarW = 0.0;
		if ( uPlanarPar.x > 0.5 && uMotor.y < 0.5 && iNg.y > 0.9 && abs( iP.y - uPlanarPar.w ) < 0.08 ) {
			vec4 p = uPlanarMat * vec4( iP, 1.0 );
			vec3 iD = normalize( mix( iRv, geometryNormal, iAlfa * 0.5 ) ); iD = inverseTransformDirection( iD, viewMatrix );
			vec2 u = p.xy / p.w + ( geometryNormal - nonPerturbedNormal ).xy * vec2( -0.12, 0.12 );
			float h = textureLod( uPlanar, u, 3.5 ).a * 4.0, dr = h / max( iD.y, 0.12 ), dv = length( vViewPosition );
			float r = iAlfa * 1.15 * dr / ( dr + dv ) * uPlanarPar.y, lod = max( log2( max( r, 0.5 ) ) - 0.6, 0.0 );
			vec2 px = r * 0.75 / vec2( textureSize( uPlanar, 0 ) );
			for ( int i = 0; i < 5; i ++ ) iPlanar += min( textureLod( uPlanar, u + ilumVogel( i, 5.0, iRuido * 6.2831853 ) * px, lod ).rgb, vec3( 12.0 ) );
			iPlanar *= 0.2; iPlanarW = 1.0 - smoothstep( 0.5, 0.8, material.roughness );
		}
		iPlanar = max( ilumQuad( iPlanar ), vec3( 0.0 ) );
	#endif
	#if defined( RE_IndirectDiffuse )
	if ( iSala > 0 && uRejilla.w > 0.0 ) {
		vec4 iR, iG, iB;
		if ( ilumGISH( iQ, iR, iG, iB ) > 0.0 ) {
			iConGI = true;
			vec3 iE = ilumIrr( iR, iG, iB, iN ) * uRejilla.w + uAmbGI.rgb;
			irradiance = vec3( 0.0 );
			#ifdef STANDARD
				iLum = dot( vec3( iR.x, iG.x, iB.x ), vec3( 0.2126, 0.7152, 0.0722 ) ) * uRejilla.w;
				iblIrradiance += PI * iE;
				vec3 iD = normalize( mix( reflect( - iV, iN ), iN, iAlfa * 0.5 ) );
				iRad = ilumRad( iR, iG, iB, iD, 1.0 - 0.6 * material.roughness ) * uRejilla.w + uAmbGI.rgb;
				iRad = ilumReflejo( iP - uOrigen + iNg * 0.03, iSala, iD, material.roughness, iRad, iLum, iRuido );
				#ifdef ILUM_PLANAR
					iRad = mix( iRad, iPlanar, iPlanarW );
				#endif
				radiance += iRad;
				#ifdef USE_CLEARCOAT
					vec3 iNc = normalize( inverseTransformDirection( geometryClearcoatNormal, viewMatrix ) );
					clearcoatRadiance += ilumReflejo( iP - uOrigen + iNg * 0.03, iSala, reflect( - iV, iNc ), material.clearcoatRoughness, ilumRad( iR, iG, iB, reflect( - iV, iNc ), 0.9 ) * uRejilla.w, iLum, iRuido );
				#endif
			#else
				irradiance += PI * iE;
			#endif
		}
	}
	#ifdef STANDARD
		// fuera de la nave (o sin sondas): los metales reflejan al menos la luz ambiente
		if ( ! iConGI ) radiance += irradiance * 0.3;
	#endif
	#endif
#endif
`;

// Tras <aomap_fragment>: oclusión sólo sobre la luz indirecta (con el color del rebote múltiple, Jimenez).
const OCLUSION = /* glsl */`
#if defined( RE_Direct )
	{
		float ao = 1.0;
		#ifdef ILUM_ORM
			ao = ilumOcl;
		#endif
		if ( uPantPar.z > 0.5 && uMotor.y < 0.5 ) ao *= mix( 1.0, ilumPantAO( vViewPosition.z ), uPantPar.w );
		vec3 al = min( material.diffuseColor, vec3( 0.9 ) );
		reflectedLight.indirectDiffuse *= max( vec3( ao ), ( ( ao * ( 2.0404 * al - 0.3324 ) + ( - 4.7951 * al + 0.6417 ) ) * ao + ( 2.7552 * al + 0.6903 ) ) * ao );
		reflectedLight.directDiffuse *= mix( 1.0, ao, 0.3 );
		#ifdef STANDARD
			float so = computeSpecularOcclusion( saturate( dot( geometryNormal, geometryViewDir ) ), ao, material.roughness );
			reflectedLight.indirectSpecular *= so;
			#ifdef USE_CLEARCOAT
				clearcoatSpecularIndirect *= so;
			#endif
			#ifdef USE_SHEEN
				sheenSpecularIndirect *= ao;
			#endif
		#endif
	}
#endif
`;

// Materiales sin luz (MeshBasic) en HDR: lo que brilla gana fuerza sin perder su tono, y las pantallas, carteles y
// fotos con toneMapped: false se compensan con la inversa del ACES para que se vean con sus colores.
const PARS_BASICO = /* glsl */`
uniform vec4 uMotor;
vec3 ilumFiel( vec3 y ) {
	y = min( y, vec3( 0.94 ) );
	vec3 a = 1.0 - 0.983729 * y, b = 0.0245786 - 0.432951 * y, c = - 0.000090537 - 0.238081 * y;
	return 0.6 * ( - b + sqrt( max( b * b - 4.0 * a * c, vec3( 0.0 ) ) ) ) / ( 2.0 * a );
}`;
const BASICO = /* glsl */`
	if ( uMotor.z > 1.0 ) {
		#ifdef ILUM_FIEL
			outgoingLight = ilumFiel( outgoingLight );
		#else
			float iM = max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) );
			outgoingLight = pow( outgoingLight / max( iM, 0.0001 ), vec3( 1.4 ) ) * iM * uMotor.z;
		#endif
	}
	#include <opaque_fragment>`;

/* ------------------------------------------------------------------ */
/* Motor                                                               */
/* ------------------------------------------------------------------ */
const negro3D = () => { const t = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); t.needsUpdate = true; return t; };
const negro2D = () => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };

/**
 * @param {object} o
 *  plano        el de crearPlano(); si falta se deduce de la escena (una sola sala)
 *  luces        [{ luz, sala, tipo, panel }] (M.luces de la nave)
 *  puertas      fn() que actualiza plano.puertas[i].abierta cada frame (opcional)
 *  estructura   { muro, suelo, techo, franja } albedos de la obra para el rebote
 *  claraboya    { x0, z0, x1, z1 } hueco del techo por el que entra el cielo
 *  sol          { dir: Vector3 hacia el sol, color, intensidad }
 *  espejo       [mallas] suelos con reflejo plano
 *  sinRebote(o) mallas que no cuentan para el rebote (muros, suelo y techo ya los pone el plano)
 *  mostrarTodo(si) si la app oculta las salas que no se ven, aquí las enseña (true) y las vuelve a ocultar (false)
 */
export function crearMotor(renderer, scene, camera, o = {}) {
  const plano = o.plano || planoGenerico(scene);
  const luces = crearLuces(scene, plano);
  const v3d = negro3D(), v2d = negro2D(), NY = 3;
  const U = {
    uLuz: { value: luces.tex }, uVis: { value: plano.tex }, uGI: { value: v3d },
    uPlano: { value: new THREE.Vector4(1 / plano.ancho, 1 / plano.fondo, plano.H, plano.generico ? 0 : plano.S / 2) },
    uRejilla: { value: new THREE.Vector4(plano.COLS, plano.ROWS, NY, 0) },
    uTamVis: { value: new THREE.Vector4(plano.W, plano.D, FILA_SALAS, FILA_SONDAS) },
    uOrigen: { value: new THREE.Vector3(...plano.origen) },
    uSol: { value: new THREE.Vector4(0, 0, 0, 0) }, uSolDir: { value: new THREE.Vector3(0, 1, 0) }, uClara: { value: new THREE.Vector4(0, 0, 0, 0) },
    uRefl: { value: v2d }, uReflPar: { value: new THREE.Vector4(1, 1, 0, 0) },
    uSomb: { value: v2d }, uSombPar: { value: new THREE.Vector4(12, 1, 1, 0) },
    uHuecoMat: { value: Array.from({ length: 5 }, () => new THREE.Matrix4()) }, uHuecoRect: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, uHuecoPar: { value: Array.from({ length: 5 }, () => new THREE.Vector4(1, 1, 1, 1)) }, uHuecoLuz: { value: new THREE.Vector4(-1, -1, -1, -1) },
    uMotor: { value: new THREE.Vector4(2, 0, 1, 0) }, uPant: { value: v2d }, uPantPar: { value: new THREE.Vector4(1, 1, 0, 1) }, uAmbGI: { value: new THREE.Vector4(0.0035, 0.0025, 0.0075, 1) },
    uPlanar: { value: v2d }, uPlanarMat: { value: new THREE.Matrix4() }, uPlanarPar: { value: new THREE.Vector4(0, 1, 1, 0) },
    uEmisionGI: { value: 1 },
  };
  const solDir = (o.sol?.dir || new THREE.Vector3(0.85, 0.22, 0.48)).clone().normalize();
  const conSol = !!o.sol && o.sol.intensidad !== 0;
  if (conSol) {
    const c = new THREE.Color(o.sol.color ?? 0xfff0dc), i = o.sol.intensidad ?? 5; U.uSol.value.set(c.r * i, c.g * i, c.b * i, 1);
    if (o.claraboya) U.uClara.value.set(o.claraboya.x0, o.claraboya.z0, o.claraboya.x1, o.claraboya.z1);
    plano.asignarSol(solDir, o.claraboya);
  }
  U.uSolDir.value.copy(solDir);

  const paneles = new Set((o.luces || []).map(l => l.panel).filter(Boolean));
  const sondas = crearSondas(renderer, scene, plano, U, {
    NY, estructura: o.estructura, claraboya: o.claraboya, solDir: conSol ? solDir : null,
    ignorar: m => !!(o.sinRebote?.(m)), ignorarEmision: m => paneles.has(m),
  });
  const sombras = crearSombras(renderer, scene, plano, luces, U), pantalla = crearPantalla(renderer, scene, U), reflejos = crearReflejos(renderer, scene, plano, luces, U);

  const est = { n: 2, r: {}, familia: '', cuadro: 0, tEscaneo: 0, tGI: 0, gi: 1, activo: true, mallas: new Set(), t: 0, hijos: -1, nuevos: 0, tNuevo: 0, tHorno: 0 };
  const pendientes = new Map();          // sala → pasadas de rebote que le faltan
  const materiales = new Set();
  const ESPEJO = new Set(o.espejo || []);

  /* --- parche de materiales --- */
  function parche(shader) {
    const m = this;     // eslint-disable-line no-unused-vars
    for (const k in U) shader.uniforms[k] = U[k];
    asegurarPosMundo(shader);
  }
  const admite = m => m && !m.userData?.ilumIgnorar && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial);
  const esFiel = m => m.map && m.toneMapped === false && m.blending !== THREE.AdditiveBlending;
  const esBrillo = m => m && m.isMeshBasicMaterial && !m.userData?.ilumIgnorar && m.colorWrite !== false && ((!m.map && !m.transparent) || esFiel(m));
  function parchearMaterial(m) {
    if (materiales.has(m)) return;
    if (admite(m)) {
      materiales.add(m);
      const espejo = !!m.userData.ilumEspejo;
      parchear(m, 'motor', (shader) => {
        parche.call(m, shader);
        const def = (est.familia === 'b' ? '' : '#define ILUM_SOMBRAS\n') + (espejo && est.familia !== 'b' ? '#define ILUM_PLANAR\n' : '');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <lights_pars_begin>', def + PARS + (est.familia === 'b' ? '' : SOMBRAS) + '#include <lights_pars_begin>')
          .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n' + LUZ)
          .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + OCLUSION)
          .replace('#include <opaque_fragment>', `#include <opaque_fragment>
	#if defined( RE_Direct ) && defined( OPAQUE )
		if ( uMotor.y > 1.5 ) gl_FragColor.a = clamp( ( vIlumPosMundo.y - uOrigen.y ) * 0.25, 0.02, 1.0 );
	#endif`);
      }, () => 'motor:' + est.familia + (espejo ? 'e' : ''));
    } else if (esBrillo(m)) {
      materiales.add(m);
      const fiel = esFiel(m);
      parchear(m, 'motor', shader => {
        shader.uniforms.uMotor = U.uMotor;
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>' + (fiel ? '\n#define ILUM_FIEL' : '') + PARS_BASICO).replace('#include <opaque_fragment>', BASICO);
      }, fiel ? 'fiel' : 'brillo');
    }
  }

  /* --- escaneo de la escena: materiales, capas y luces nuevas --- */
  const esf = new THREE.Sphere();
  function escanear() {
    let nuevos = 0;
    scene.traverse(obj => {
      if (!obj.isMesh || est.mallas.has(obj)) return;
      est.mallas.add(obj); nuevos++;
      const ms = [].concat(obj.material);
      ms.forEach(parchearMaterial);
      const m = ms[0]; if (!m || obj.userData.ilumIgnorar) return;
      const opaco = !m.transparent && !m.isShaderMaterial && m.depthWrite !== false && m.blending !== THREE.AdditiveBlending;
      if (!opaco) return;
      const g = obj.geometry; if (!g?.attributes?.position) return;
      if (!g.boundingSphere) g.computeBoundingSphere();
      esf.copy(g.boundingSphere).applyMatrix4(obj.matrixWorld);
      if (esf.radius > 60 && !(esf.center.y < 5 && esf.radius < 80)) return;       // cielos, planetas
      obj.layers.enable(CAPAS.OPACO);
      if (esf.radius > .15 && !obj.isSkinnedMesh) { est.nuevos++; est.tNuevo = est.t; }
    });
    // materiales cambiados en mallas ya vistas
    for (const m of est.mallas) if (!m.parent) est.mallas.delete(m); else for (const x of Array.isArray(m.material) ? m.material : [m.material]) if (x && !materiales.has(x)) parchearMaterial(x);
    luces.escanear(o.luces || []);
    return nuevos;
  }

  /* --- calidad --- */
  function setNivel(n, r) {
    est.n = n; est.r = r; U.uMotor.value.x = n;
    const fam = r.sombras ? 's' : 'b';
    if (fam !== est.familia) { est.familia = fam; for (const m of materiales) m.needsUpdate = true; }
    luces.maxPorSala = [5, 8, 12, 16][n];
    if (r.sombras) {
      const h = Math.max(1, r.lucesSombra), t = r.tamSombra;
      sombras.preparar(h, t, conSol && r.sombraSol ? r.sombraSol : null); sombras.activo = true; U.uSombPar.value.x = r.muestrasSombra;
    } else sombras.activo = false;
    if (!r.ao) pantalla.apagar();
    if (!r.reflejoPlano) reflejos.apagarEspejo();
    const antes = reflejos.activo; reflejos.activo = !!r.sondasReflejo;
    if (reflejos.activo && !antes && sondas.listo) prepararReflejos();
    est.gi = [0.25, 0.1, 1 / 30, 0][n];
  }
  function prepararReflejos() {
    if (!reflejos.sondas.length) reflejos.repartir(sondas.sondas);
    reflejos.pedir(camLocal());
  }
  const _c = new THREE.Vector3();
  const camLocal = () => _c.setFromMatrixPosition(camera.matrixWorld).sub(U.uOrigen.value);

  /** Hornea el rebote. Se puede repetir cuando cambie el mobiliario. */
  async function hornear({ inmediato = false } = {}) {
    const p = sondas.hornear({ inmediato });
    const r = await p;
    U.uRejilla.value.w = est.intensidadGI ?? 1; est.nuevos = 0; est.tHorno = est.t;
    if (reflejos.activo) { reflejos.repartir(sondas.sondas); reflejos.pedir(camLocal()); }
    sombras.invalidar();
    return r;
  }

  /* --- por frame --- */
  const tam = new THREE.Vector2();
  function antesDeRender(cam, dt = 1 / 60, { hdr = false, xr = false } = {}) {
    if (!est.activo) return;
    const conXR = renderer.xr.enabled; renderer.xr.enabled = false;      // en VR, Three cambia la cámara de cualquier render
    try { preparar(cam, dt, hdr, xr); } finally { renderer.xr.enabled = conXR; }
  }
  function preparar(cam, dt, hdr, xr) {
    est.cuadro++; est.t += dt;
    if ((est.tEscaneo -= dt) <= 0 || scene.children.length !== est.hijos) { est.tEscaneo = 1; est.hijos = scene.children.length; escanear(); }
    // muebles nuevos (un módulo que se acaba de montar): se rehace el rebote cuando dejan de llegar
    if (est.nuevos > 2 && !sondas.horneando && est.t - est.tNuevo > 1.5 && est.t - est.tHorno > 12) hornear();
    o.puertas?.(plano.puertas);
    for (const p of plano.puertas) if (Math.abs((p._v ?? -1) - p.abierta) > .02) { p._v = p.abierta; luces.cambiadas.add(p.s1); luces.cambiadas.add(p.s2); }
    luces.actualizar({ maxVis: est.cuadro < 5 ? 99 : 2 });
    U.uMotor.value.z = hdr ? (est.r.brilloHDR ?? 2.2) : 1;
    U.uMotor.value.w = conSol && scene.userData.ilumSolExterior !== false && ![...luces.entradas.keys()].some(l => l.isDirectionalLight && l.visible) ? 1 : 0;
    sondas.avanzar(est.r.msHorneado ?? 3);
    if (sondas.listo) {
      if (U.uRejilla.value.w === 0) U.uRejilla.value.w = est.intensidadGI ?? 1;
      rebotar(cam, dt);
    }
    sombras.antesDeRender(cam, { cada: [9, 3, 2, 1][est.n], solActivo: conSol && !!est.r.sombraSol, solDir });
    U.uSombPar.value.w = sombras.activo ? (sombras.solListo ? 2 + sombras.salaSol : 1) : 0;
    if (reflejos.activo && sondas.listo && !sondas.horneando) {
      if (!reflejos.sondas.length) prepararReflejos();
      // las fotos son de todas las salas: si la app esconde las que no se ven, que las enseñe mientras tanto
      if (reflejos.pendientes) { o.mostrarTodo?.(true); try { reflejos.avanzar(est.r.carasPorFrame ?? 1); } finally { o.mostrarTodo?.(false); } }
    }
    if (!xr) {
      if (est.r.reflejoPlano && est.familia !== 'b' && ESPEJO.size) reflejos.espejo(cam, [...ESPEJO], est.r.reflejoPlano, plano.origen[1]);
      renderer.getDrawingBufferSize(tam);
      if (est.r.ao) { pantalla.pasar(cam, tam.x, tam.y, { factor: est.r.gbuffer || .5, radio: est.r.radioAO ?? .8, cortes: est.n >= 3 ? 3 : 2, pasos: est.n >= 3 ? 6 : 4 }); U.uPantPar.value.w = est.r.fuerzaAO ?? 1; }
    } else { U.uPantPar.value.z = 0; U.uPlanarPar.value.x = 0; }
  }
  // Rebote en tiempo real: sólo se recalculan las salas donde algo ha cambiado (una lámpara, una puerta, el
  // reactor) y sólo si se ven desde donde está la cámara; las demás esperan a que alguien vaya.
  function rebotar(cam, dt) {
    for (const s of luces.cambiadas) if (s) pendientes.set(s, 7);
    luces.cambiadas.clear();
    est.tGI += dt;
    if (!pendientes.size || est.tGI < est.gi) return;
    est.tGI = 0;
    const p = camLocal(), aqui = plano.salaEn(p.x, p.z), toca = [];
    for (const s of pendientes.keys()) if (plano.generico || !aqui || s === aqui || s === plano.iPasillo || seComunica(aqui, s)) toca.push(s);
    if (!toca.length) return;
    sondas.pasar(est.n >= 2 ? .5 : .8, toca.length > 8 ? null : toca);
    for (const s of toca) { const n = pendientes.get(s) - 1; if (n > 0) pendientes.set(s, n); else pendientes.delete(s); }
  }
  const seComunica = (a, b) => { const A = plano.salas[a]?.puerta, B = plano.salas[b]?.puerta; return (A ? A.abierta : 1) * (B ? B.abierta : 1) > .02; };

  return {
    U, plano, luces, sondas, sombras, pantalla, reflejos, materiales, estado: est,
    setNivel, escanear, hornear, antesDeRender, parchearMaterial,
    /** Obliga a rehacer el rebote y las fotos (por ejemplo tras montar muebles). */
    invalidar() { return hornear(); },
    set intensidadGI(v) { est.intensidadGI = v; if (sondas.listo) U.uRejilla.value.w = v; }, get intensidadGI() { return est.intensidadGI ?? 1; },
    espejos: ESPEJO, solDir,
    dispose() {
      est.activo = false;
      for (const m of materiales) quitarParche(m, 'motor'); materiales.clear();
      for (const m of est.mallas) m.layers.disable(CAPAS.OPACO); est.mallas.clear();
      luces.dispose(); sondas.dispose(); sombras.dispose(); pantalla.dispose(); reflejos.dispose(); plano.dispose(); v3d.dispose(); v2d.dispose();
    },
  };
}
export { crearPlano, planoGenerico };
