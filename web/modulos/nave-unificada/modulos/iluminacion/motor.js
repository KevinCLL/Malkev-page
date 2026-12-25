//# allFunctionsCalledOnLoad
// motor.js · el motor de luz de La Malkevnia.
//
// Une las piezas (plano, luces, sondas de rebote, sombras, reflejos y oclusión) y las mete dentro de los
// materiales de Three con un parche de shader. No sustituye materiales ni luces: cualquier MeshStandard,
// Physical, Lambert o Phong que haya en la escena, sea del módulo que sea, pasa a iluminarse con él, y al
// llamar a dispose() todo queda como estaba.
import * as THREE from 'three';
import { crearPlano, planoGenerico } from './plano.js';
import { crearLuces, FILA_SALAS, FILA_SONDAS, MAX_LUCES } from './luces.js';
import { crearSondas } from './sondas.js';
import { crearSombras } from './sombras.js';
import { crearPantalla } from './pantalla.js';
import { crearReflejos } from './reflejos.js';
import { abrirFotos } from './guardado.js';
import { COMUN, OCTA, ATLAS_REFLEJO, SOMBRAS, ROTO } from './glsl.js';
import { parchear, quitarParche, tieneParche, asegurarPosMundo, CAPAS } from './parches.js';
import { juntar, separar, vestirInstancias } from './comun.js';
import { detalleActual } from './materiales.js';

/* ------------------------------------------------------------------ */
/* GLSL que se inserta en los materiales                               */
/* ------------------------------------------------------------------ */
const PARS = COMUN + OCTA + ATLAS_REFLEJO + ROTO + /* glsl */`
#define ILUM_MOTOR
#if defined( OPAQUE ) && ! defined( ILUM_OPACO )
#define ILUM_OPACO true          // en el programa común lo dice un uniform (comun.js)
#endif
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
// z: distancia de frente a la cámara. Si llegara negativa (ver asegurarPosMundo), la exponencial se iría a infinito y el píxel saldría roto.
float ilumPantAO( const in float z ) {
	vec2 t = vec2( textureSize( uPant, 0 ) ), p = gl_FragCoord.xy * uPantPar.xy * t - 0.5, f = fract( p );
	ivec4 e = clamp( ivec4( floor( p.xyxy ) + vec4( 0.0, 0.0, 1.0, 1.0 ) ), ivec4( 0 ), ivec4( t, t ) - 1 );
	vec2 a = texelFetch( uPant, e.xy, 0 ).rg, b = texelFetch( uPant, e.zy, 0 ).rg, c = texelFetch( uPant, e.xw, 0 ).rg, d = texelFetch( uPant, e.zw, 0 ).rg;
	vec4 k = vec4( 1.0 - f.x, f.x, 1.0 - f.x, f.x ) * vec4( 1.0 - f.yy, f.yy ) * exp( - abs( vec4( a.g, b.g, c.g, d.g ) - z ) / ( 0.02 * max( z, 0.0 ) + 0.004 ) );
	float w = k.x + k.y + k.z + k.w;
	return w > 0.0005 ? dot( k, vec4( a.r, b.r, c.r, d.r ) ) / w : 1.0;
}
vec3 ilumReflejo( const in vec3 q, const in int sala, const in vec3 d, const in float rug, const in vec3 rad, const in float lum, const in float ruido ) {
	if ( uReflPar.z < 0.5 || uReflPar.w < 0.5 ) return rad;
	ivec2 t = ivec2( clamp( q.xz * uPlano.xy, 0.0, 0.9999 ) * uTamVis.xy );
	// rugosidad → nivel de la foto: 0,06 → 0 · 0,2 → 1 · 0,4 → 2 · 0,65 → 3 · 1 → 4
	float n = dot( clamp( ( vec4( rug ) - vec4( 0.06, 0.2, 0.4, 0.65 ) ) * vec4( 7.142857, 5.0, 4.0, 2.857143 ), 0.0, 1.0 ), vec4( 1.0 ) ), n0 = min( floor( n ), 3.0 );
	float l0 = 128.0 * exp2( - n0 ), l1 = l0 * 0.5, w = 1.0;
	vec2 e0 = n0 < 0.5 ? vec2( 1.0 ) : vec2( 129.0, 129.0 - l0 * 2.0 ), e1 = vec2( 129.0, 129.0 - l0 );
	vec3 col = rad, iv = 1.0 / ( d + vec3( lessThan( abs( d ), vec3( 0.0001 ) ) ) * 0.0002 );
	// la foto de su zona y, cerca de la frontera, también la vecina
	for ( int j = uIlumCero; j < 2; j ++ ) {
		int s = int( texelFetch( uVis, ivec3( t, 1 + 3 * j ), 0 ).r * 255.0 + 0.5 ), f = int( uTamVis.w ) + s;
		if ( s > 200 ) break;
		vec4 a = texelFetch( uLuz, ivec2( 0, f ), 0 ), b = texelFetch( uLuz, ivec2( 1, f ), 0 ), c = texelFetch( uLuz, ivec2( 2, f ), 0 );
		if ( a.w < 0.5 ) break;
		// paralaje: el rayo choca con la caja de la sala y se mira desde el centro de la foto
		vec3 p = clamp( q, b.xyz + 0.01, c.xyz - 0.01 ), tm = max( ( b.xyz - p ) * iv, ( c.xyz - p ) * iv );
		vec2 o = ilumOcta( p + d * min( min( tm.x, tm.y ), tm.z ) - a.xyz ), base = vec2( b.w * 192.0, c.w * 128.0 );
		vec3 k = mix( textureLod( uRefl, ( base + e0 + o * ( l0 - 2.0 ) ) * uReflPar.xy, 0.0 ).rgb, textureLod( uRefl, ( base + e1 + o * ( l1 - 2.0 ) ) * uReflPar.xy, 0.0 ).rgb, n - n0 );
		k *= clamp( lum / max( dot( texelFetch( uRefl, ivec2( base ) + ivec2( 168, 120 ), 0 ).rgb, vec3( 0.2126, 0.7152, 0.0722 ) ), 0.0001 ), 0.1, 2.5 );
		col = j == 0 ? k : mix( k, col, w );
		w = texelFetch( uVis, ivec3( t, 5 ), 0 ).r;
		if ( w >= 0.99 ) break;
	}
	return col;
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
	// Las lámparas de techo ya salen dibujadas en las fotos de reflejo y en el espejo del suelo: en lo pulido no se les
	// suma además el brillo calculado, que las pintaría como un disco.
	// En un cristal pasa lo mismo con cualquier bombilla: la foto ya la trae.
	float iMate = 1.0, iMateC = 1.0, iFino = 1.0;
	#ifdef STANDARD
		if ( uReflPar.z > 0.5 && uReflPar.w > 0.5 && uMotor.y < 0.5 && iSala > 0 ) {
			iMate = smoothstep( 0.10, 0.42, material.roughness ); iFino = smoothstep( 0.05, 0.20, material.roughness );
			#ifdef USE_CLEARCOAT
				iMateC = smoothstep( 0.10, 0.42, material.clearcoatRoughness );
			#endif
			#ifdef ILUM_PLANAR
				if ( uPlanarPar.x > 0.5 && iNg.y > 0.9 ) iMate *= smoothstep( 0.45, 0.8, material.roughness );
			#endif
		}
		#ifdef ILUM_HOJA
			if ( ILUM_HOJA ) { iMate = 0.0; iFino = 0.0; }
		#endif
	#endif
	// Las sombras se calculan antes, una por hueco: así no hay bucles anidados (Windows los compila fatal) y se
	// pueden promediar entre píxeles vecinos.
	#ifdef ILUM_SOMBRAS
		vec4 iSomb = vec4( 1.0 ); float iSombSol = 1.0;
		if ( uMotor.y < 0.5 && uSombPar.w > 0.5 && iSala > 0 ) {
			for ( int h = uIlumCero; h < 5; h ++ ) {
				vec4 q = ilumEje( h ); vec3 d = uSolDir; float r = 0.0;
				if ( h == 4 ) { if ( uSol.w <= 0.0 || iCab.y <= 0.0 || int( uSombPar.w ) - 2 != iSala || dot( iN, d ) <= 0.0 ) break; }
				else {
					int i = int( dot( uHuecoLuz, q ) );
					if ( i < 0 ) continue;
					vec4 a = texelFetch( uLuz, ivec2( 0, i ), 0 ), e = texelFetch( uLuz, ivec2( 3, i ), 0 );
					d = a.xyz - iP; float l = length( d );
					if ( l > a.w || dot( iNg, d ) < - 0.1 * l || ( int( e.w ) != iSala && ( e.z < 0.0 || ilumVis( e.z, iQ ) < 0.01 ) ) ) continue;
					d /= l; r = min( texelFetch( uLuz, ivec2( 4, i ), 0 ).y, 0.32 );
				}
				r = ilumSombra( h, iP, iNg, d, r, iRuido );
				if ( h == 4 ) iSombSol = r; else iSomb = mix( iSomb, vec4( r ), q );
			}
		}
		iSomb = clamp( ilumQuad( iSomb ), 0.0, 1.0 ); iSombSol = clamp( ilumQuad( iSombSol ), 0.0, 1.0 );
	#endif
	// el sol: por las ventanas (o fuera de la nave), si la cara mira hacia él
	float iSol = 0.0;
	if ( uSol.w > 0.0 && dot( iN, uSolDir ) > 0.0 ) {
		iSol = iSala == 0 ? uMotor.w : iCab.y;
		if ( iSol > 0.0 && iSala > 0 ) {
			#ifdef ILUM_SOMBRAS
				if ( int( uSombPar.w ) - 2 == iSala && uMotor.y < 0.5 ) iSol *= iSombSol; else
			#endif
			iSol *= ilumSolPlano( iP - uOrigen + iNg * 0.04 );
		}
	}
	// las luces de la sala y, en la última vuelta, el sol
	int iNum = min( int( iCab.x ), 16 );
	for ( int k = uIlumCero; k < 17; k ++ ) {
		if ( k > iNum ) break;
		vec3 iL = uSolDir, iC = uSol.rgb * iSol; float iDist = 1000.0; vec4 iEx = vec4( 0.0 ); vec2 iEsc = vec2( 1.0 );
		if ( k == iNum ) { if ( iSol <= 0.002 ) break; }
		else {
			int i = int( dot( texelFetch( uLuz, ivec2( 2 + ( k >> 2 ), iFila ), 0 ), ilumEje( k & 3 ) ) );
			if ( ! ilumLuz( i, iSala, iP, iQ, iL, iDist, iC, iEx ) ) continue;
			#ifdef ILUM_SOMBRAS
				if ( iEx.x > -0.5 ) iC *= mix( 1.0, dot( iSomb, ilumEje( int( iEx.x + 0.5 ) ) ), iEx.w );
			#endif
			iEsc = uAmbGI.w * ( iEx.z < 0.0 ? - iEx.z * vec2( iMate, iMateC ) : iEx.z * vec2( iFino, 1.0 ) );
		}
		directLight.color = iC; directLight.direction = normalize( ( viewMatrix * vec4( iL, 0.0 ) ).xyz ); directLight.visible = true;
		#ifdef STANDARD
			vec3 iD0 = directLight.direction * iDist, iIrr = saturate( dot( geometryNormal, directLight.direction ) ) * iC;
			reflectedLight.directDiffuse += iIrr * BRDF_Lambert( material.diffuseColor );
			#ifdef ILUM_VELO
				iVeloL += directLight.direction * dot( iIrr, vec3( 1.0 ) );
			#endif
			#ifdef USE_SHEEN
				sheenSpecularDirect += iIrr * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
			#endif
			// luz con tamaño: el brillo se calcula hacia el punto de la lámpara más cercano al reflejo (Karis)
			vec3 iPr = dot( iD0, iRv ) * iRv - iD0; vec3 iLs = normalize( iD0 + iPr * saturate( iEx.y / max( length( iPr ), 0.0001 ) ) );
			float iAn = iAlfa / saturate( iAlfa + iEx.y / ( 3.0 * iDist ) );
			reflectedLight.directSpecular += saturate( dot( geometryNormal, iLs ) ) * iC * ( iEsc.x * iAn * iAn ) * BRDF_GGX( iLs, geometryViewDir, geometryNormal, material );
			#ifdef USE_CLEARCOAT
				iPr = dot( iD0, iRc ) * iRc - iD0; iLs = normalize( iD0 + iPr * saturate( iEx.y / max( length( iPr ), 0.0001 ) ) );
				iAn = iAlfaC / saturate( iAlfaC + iEx.y / ( 3.0 * iDist ) );
				clearcoatSpecularDirect += saturate( dot( geometryClearcoatNormal, iLs ) ) * iC * ( iEsc.y * iAn * iAn ) * BRDF_GGX_Clearcoat( iLs, geometryViewDir, geometryClearcoatNormal, material );
			#endif
		#else
			RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		#endif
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
			for ( int i = uIlumCero; i < 5; i ++ ) iPlanar += textureLod( uPlanar, u + ilumVogel( i, 5.0, iRuido * 1.3 ) * px, lod ).rgb;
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
				#ifdef USE_CLEARCOAT
					// el material y su barniz, en dos vueltas del mismo bucle
					vec3 iDc = reflect( - iV, normalize( inverseTransformDirection( geometryClearcoatNormal, viewMatrix ) ) ), iRadC = ilumRad( iR, iG, iB, iDc, 0.9 ) * uRejilla.w, iAhora = iRad;
					float iRug = material.roughness;
					for ( int j = uIlumCero; j < 2; j ++ ) {
						iAhora = ilumReflejo( iP - uOrigen + iNg * 0.03, iSala, iD, iRug, iAhora, iLum, iRuido );
						if ( j == 0 ) { iRad = iAhora; iAhora = iRadC; iD = iDc; iRug = material.clearcoatRoughness; }
					}
					clearcoatRadiance += iAhora;
				#else
					iRad = ilumReflejo( iP - uOrigen + iNg * 0.03, iSala, iD, material.roughness, iRad, iLum, iRuido );
				#endif
				#ifdef ILUM_PLANAR
					iRad = mix( iRad, iPlanar, iPlanarW );
				#endif
				radiance += iRad;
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

// Mete `glsl` tras un trozo de Three. Si el parche de otro módulo ya se lo ha llevado (lo despliega para cambiarle una línea, o pone lo suyo
// en su lugar), va justo antes de lo que viene detrás: sin esto, en bajo los trajes y la compuerta de la esclusa se quedaban sin luz.
const FIN_LUZ = /vec3 (?:totalDiffuse|outgoingLight) = reflectedLight\.directDiffuse/;
const tras = (fs, trozo, siguiente, glsl) => (fs.includes(trozo) ? fs.replace(trozo, () => trozo + '\n' + glsl) : fs.replace(siguiente, q => glsl + '\n' + q));

/* --- niveles bajo y medio: la misma luz con menos cuentas --- */
// Las luces llegan en uniformes y cada casilla del plano sabe cuáles son las suyas (ver luces.js), el brillo es la
// aproximación de GGX para móviles (Karis, Lazarov) y el rebote sale de dos lecturas en vez de cuatro.
const PARS_RAPIDO = /* glsl */`
uniform vec4 uRapidas[ MAX_LUCES_R * 3 ];   // por luz: posición y alcance · color y caída · código, coseno exterior, 1/(interior − exterior), dirección
uniform sampler2D uCeldas;       // las cuatro luces de cada casilla (la primera lleva en el bit alto si entra el sol)
uniform vec4 uLucesFuera;        // las de fuera de la nave
uniform vec3 uTonoGana; uniform vec3 uTonoSube;   // gradación de la sala: color * gana + sube
float ilumBrillo( const in vec3 n, const in vec3 v, const in vec3 l, const in float alfa, const in float ancho ) {
	vec3 h = normalize( l + v ); float nh = saturate( dot( n, h ) ), lh = dot( l, h ), al = min( 1.0, alfa + ancho ), a2 = al * al, t = nh * nh * ( a2 - 1.0 ) + 1.0, k = alfa / al;
	return min( k * k * a2 / ( t * t * max( lh * lh, 0.1 ) ), 64.0 );
}
vec3 ilumDirR( const in float c ) { int i = int( c ); return ilumDesOcta( vec2( float( i >> 12 ), float( i & 4095 ) ) / 4095.0 ); }
`.replace('MAX_LUCES_R', String(MAX_LUCES));
const LUZ_RAPIDA = /* glsl */`
#if defined( RE_Direct )
	vec3 iP = vIlumPosMundo, iN = inverseTransformDirection( geometryNormal, viewMatrix );
	#ifdef ILUM_SOMBRAS
		vec3 iNg = inverseTransformDirection( nonPerturbedNormal, viewMatrix );
	#else
		vec3 iNg = iN;
	#endif
	vec3 iQ = iP - uOrigen + iNg * 0.2, iV = inverseTransformDirection( geometryViewDir, viewMatrix );
	int iSala = ilumSala( iQ );
	vec4 iCel = iSala > 0 ? texelFetch( uCeldas, ivec2( iQ.xz * uPlano.xy * uRejilla.xy ), 0 ) * 255.0 + 0.5 : uLucesFuera + 0.5;
	bool iConSol = iSala == 0 ? uMotor.w > 0.0 : iCel.x > 128.0;
	if ( iCel.x > 128.0 ) iCel.x -= 128.0;
	float iRuido = 0.5, iLum = 0.0; vec3 iDif = vec3( 0.0 );
	#ifdef STANDARD
		vec3 iEsp = vec3( 0.0 ); float iAlfa = material.roughness * material.roughness, iMate = 1.0, iFino = 1.0;
		#ifdef ILUM_FOTOS
			if ( uReflPar.z > 0.5 && uReflPar.w > 0.5 && uMotor.y < 0.5 && iSala > 0 ) { iMate = smoothstep( 0.10, 0.42, material.roughness ); iFino = smoothstep( 0.05, 0.20, material.roughness ); }
		#endif
		#ifdef ILUM_HOJA
			if ( ILUM_HOJA ) { iMate = 0.0; iFino = 0.0; }
		#endif
	#endif
	#ifdef ILUM_SOMBRAS
		iRuido = ilumIGN( gl_FragCoord.xy );
		float iSomb = 1.0; int iHL = int( uHuecoLuz.x );
		if ( uMotor.y < 0.5 && uSombPar.w > 0.5 && iSala > 0 && iHL >= 0 ) {
			vec3 d = uRapidas[ iHL * 3 ].xyz - iP; float l = length( d );
			if ( l < uRapidas[ iHL * 3 ].w && dot( iNg, d ) > - 0.1 * l && ( ( int( uRapidas[ iHL * 3 + 2 ].x ) >> 2 ) & 31 ) == iSala ) iSomb = mix( 1.0, ilumSombra( 0, iP, iNg, d / l, 0.32, iRuido ), texelFetch( uLuz, ivec2( 4, iHL ), 0 ).w );
		}
		iSomb = clamp( ilumQuad( iSomb ), 0.0, 1.0 );
	#endif
	for ( int k = 0; k < ILUM_LUCES; k ++ ) {
		int i = int( iCel[ k ] ) - 1;
		if ( i < 0 ) break;
		vec4 a = uRapidas[ i * 3 ], e = uRapidas[ i * 3 + 2 ];
		int m = int( e.x ), tipo = m & 3, sl = ( m >> 2 ) & 31;
		vec3 d = a.xyz - iP, L; float d2 = dot( d, d ), v = d2 / ( a.w * a.w ), r = inversesqrt( max( d2, 0.0225 ) );
		if ( tipo == 2 ) { L = - ilumDirR( e.w ); v = 1.0; }
		else { if ( v >= 1.0 ) continue; L = d * r; v = 1.0 - v * v; v *= v; }
		float nl = dot( iN, L ); if ( nl <= 0.0 ) continue;
		vec4 b = uRapidas[ i * 3 + 1 ];
		v *= nl; if ( tipo != 2 ) v *= pow( r, b.w );
		if ( tipo == 3 ) v *= max( 0.0, 0.34 + 0.74 * L.y );
		else if ( tipo == 1 ) { float q = saturate( ( - dot( L, ilumDirR( e.w ) ) - e.y ) * e.z ); v *= q * q * ( 3.0 - 2.0 * q ); }
		if ( sl != iSala ) { int capa = ( m >> 7 ) & 63; if ( capa == 0 ) continue; v *= ilumVis( float( capa - 1 ), iQ ) * ilumPuertas( iSala, sl, iP - uOrigen, a.xyz - uOrigen ); }
		#ifdef ILUM_SOMBRAS
			if ( ( m >> 13 ) == 1 ) v *= iSomb;
		#endif
		vec3 c = b.rgb * v; iDif += c;
		#ifdef STANDARD
			iEsp += c * ( ( tipo == 3 ? iMate : iFino ) * ilumBrillo( iN, iV, L, iAlfa, ( tipo == 3 ? 0.17 : 0.023 ) * r ) );
		#endif
	}
	if ( iConSol && uSol.w > 0.0 ) {
		float nl = dot( iN, uSolDir );
		if ( nl > 0.0 ) {
			if ( iSala > 0 ) nl *= ilumSolPlano( iP - uOrigen + iNg * 0.04 );
			vec3 c = uSol.rgb * nl; iDif += c;
			#ifdef STANDARD
				iEsp += c * ilumBrillo( iN, iV, uSolDir, iAlfa, 0.01 );
			#endif
		}
	}
	reflectedLight.directDiffuse += iDif * BRDF_Lambert( material.diffuseColor );
	#ifdef STANDARD
		reflectedLight.directSpecular += iEsp * material.specularColor * ( 0.0795775 * uAmbGI.w / ( material.roughness + 0.5 ) );
	#endif
	vec3 iRad = vec3( 0.0 );
	bool iConGI = false;
	#if defined( RE_IndirectDiffuse )
	if ( iSala > 0 && uRejilla.w > 0.0 ) {
		vec4 iS; vec3 iC;
		if ( ilumGIC( iQ, iS, iC ) > 0.0 ) {
			iConGI = true;
			vec3 iE = iC * ( ilumGeo( iS, iN ) / max( iS.x, 0.000001 ) * uRejilla.w ) + uAmbGI.rgb;
			irradiance = vec3( 0.0 );
			#ifdef STANDARD
				iLum = iS.x * uRejilla.w;
				iblIrradiance += PI * iE;
				vec3 iD = normalize( mix( reflect( - iV, iN ), iN, iAlfa * 0.5 ) );
				iRad = iC * ( max( 1.0 + ( 3.0 - 1.8 * material.roughness ) * dot( iS.yzw, iD ) / max( iS.x, 0.000001 ), 0.08 ) * uRejilla.w ) + uAmbGI.rgb;
				#ifdef ILUM_FOTOS
					iRad = ilumReflejo( iP - uOrigen + iNg * 0.03, iSala, iD, material.roughness, iRad, iLum, iRuido );
				#endif
				radiance += iRad;
				#ifdef USE_CLEARCOAT
					clearcoatRadiance += iRad;
				#endif
			#else
				irradiance += PI * iE;
			#endif
		}
	}
	#ifdef STANDARD
		if ( ! iConGI ) radiance += irradiance * 0.3;
	#endif
	#endif
#endif
`;

// Tras <aomap_fragment>: oclusión sólo sobre la luz indirecta (con el color del rebote múltiple, Jimenez).
const OCLUSION = /* glsl */`
#if defined( RE_Direct ) && defined( ILUM_RAPIDO )
	#ifdef ILUM_ORM
		reflectedLight.indirectDiffuse *= ilumOcl; reflectedLight.indirectSpecular *= ilumOcl;
	#endif
#elif defined( RE_Direct )
	{
		float ao = 1.0;
		#ifdef ILUM_ORM
			ao = ilumOcl;
		#endif
		if ( uPantPar.z > 0.5 && uMotor.y < 0.5 ) ao *= mix( 1.0, ilumPantAO( - ( viewMatrix * vec4( iP, 1.0 ) ).z ), uPantPar.w );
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
	const mat3 entra = mat3( vec3( 0.643038, 0.059269, 0.005962 ), vec3( 0.311187, 0.931436, 0.063929 ), vec3( 0.045775, 0.009295, 0.930118 ) );
	const mat3 sale = mat3( vec3( 1.764741, -0.147028, -0.036337 ), vec3( -0.675778, 1.160252, -0.162436 ), vec3( -0.088963, -0.013224, 1.198773 ) );
	y = min( entra * min( y, vec3( 0.94 ) ), vec3( 0.97 ) );
	vec3 a = 1.0 - 0.983729 * y, b = 0.0245786 - 0.432951 * y, c = - 0.000090537 - 0.238081 * y;
	return max( 0.6 * ( sale * ( ( - b + sqrt( max( b * b - 4.0 * a * c, vec3( 0.0 ) ) ) ) / ( 2.0 * a ) ) ), vec3( 0.0 ) );
}`;
const BASICO = /* glsl */`
	if ( uMotor.z > 1.0 ) {
		#ifdef ILUM_FIEL
			outgoingLight = ilumFiel( outgoingLight );
			#ifdef ILUM_VELO
				// un panel semitransparente se mezcla como en pantalla y no en luz lineal, que lo volvería casi opaco
				float iA = saturate( diffuseColor.a ), iB = 1.0 - pow( 1.0 - iA, 1.4 );
				outgoingLight *= pow( iA, 1.4 ) / max( iB, 0.0001 ); diffuseColor.a = iB;
			#endif
		#else
			outgoingLight = max( outgoingLight, vec3( 0.0 ) );        // con multimuestreo, el color de los vértices puede bajar un poco de 0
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
    uRapidas: { value: luces.rapidas }, uCeldas: { value: luces.texCeldas }, uLucesFuera: { value: luces.fuera },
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
    uEmisionGI: { value: 1 }, uTonoGana: { value: new THREE.Vector3(1, 1, 1) }, uTonoSube: { value: new THREE.Vector3() },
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

  const est = { n: 2, r: {}, familia: '', detalle: 2, juntos: true, cuadro: 0, tEscaneo: 0, tGI: 0, gi: 1, activo: true, mallas: new Set(), t: 0, hijos: -1, nuevos: 0, tNuevo: 0, tHorno: 0, guardada: false, auto: o.autoHorno !== false };
  const pendientes = new Map();          // sala → pasadas de rebote que le faltan
  // Luz rebotada y fotos hechas al construir la nave (guardado.js). Puede ser una promesa: se empieza a leer ya.
  let guardado = null, imagen = null;
  let guardadas = null, llega = o.horno ? Promise.resolve(o.horno).then(h => { guardado = h || null; imagen = h?.fotos ? abrirFotos(h.fotos.imagen).catch(() => null) : null; }).catch(() => {}) : null;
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
      const raro = !!(m.userData.ilumEspejo || m.userData.ilumRaro);      // el suelo con espejo y los cuadros de mando, en el mismo programa (comun.js)
      parchear(m, 'motor', (shader) => {
        parche.call(m, shader);
        // familias: b (bajo), m (medio) y s (alto y ultra)
        const f = est.familia, def = f === 'b' ? '#define ILUM_RAPIDO\n#define ILUM_LUCES 3\n' : f === 'm' ? '#define ILUM_RAPIDO\n#define ILUM_LUCES 4\n#define ILUM_SOMBRAS\n#define ILUM_FOTOS\n' : '#define ILUM_SOMBRAS\n' + (raro ? '#define ILUM_PLANAR\n' : '');
        shader.fragmentShader = tras(tras(shader.fragmentShader, '#include <lights_fragment_begin>', '#include <lights_fragment_maps>', f === 's' ? LUZ : LUZ_RAPIDA), '#include <aomap_fragment>', FIN_LUZ, OCLUSION)
          .replace('#include <lights_pars_begin>', def + PARS + (f === 's' ? '' : PARS_RAPIDO) + (f === 'b' ? '' : SOMBRAS) + '#include <lights_pars_begin>')
          .replace('#include <opaque_fragment>', `#include <opaque_fragment>
	#if defined( RE_Direct ) && ! defined( ILUM_RAPIDO )
		// un brillo mayor que esto no se ve distinto, pero en un borde con multimuestreo hace un punto blanco
		gl_FragColor.rgb = ilumRoto( gl_FragColor.rgb ) ? vec3( 0.0 ) : min( gl_FragColor.rgb, vec3( 64.0 ) );
	#endif
	#if defined( RE_Direct ) && ( defined( OPAQUE ) || defined( ILUM_OPACO ) )
		if ( uMotor.y > 1.5 && ILUM_OPACO ) gl_FragColor.a = clamp( ( vIlumPosMundo.y - uOrigen.y ) * 0.25, 0.02, 1.0 );
	#endif`);
        // la gradación de la sala en una sola cuenta (en alto la hace el pase final). Sólo si se pinta en pantalla (sRGB)
        if (f !== 's') shader.fragmentShader = shader.fragmentShader.replace('#include <colorspace_fragment>', `#include <colorspace_fragment>
	#if defined( RE_Direct ) && ( defined( OPAQUE ) || defined( ILUM_OPACO ) )
		if ( uMotor.y < 0.5 && ILUM_OPACO && linearToOutputTexel( vec4( 0.5 ) ).r > 0.6 ) gl_FragColor.rgb = gl_FragColor.rgb * uTonoGana + uTonoSube;
	#endif`);
      }, () => 'motor:' + est.familia + (raro && est.familia === 's' ? 'e' : ''), {});
      if (est.juntos) juntar(m);
    } else if (esBrillo(m)) {
      materiales.add(m);
      const fiel = esFiel(m), velo = fiel && m.transparent && m.blending === THREE.NormalBlending && !m.premultipliedAlpha;
      parchear(m, 'motor', shader => {
        shader.uniforms.uMotor = U.uMotor;
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>' + (fiel ? '\n#define ILUM_FIEL' : '') + (velo ? '\n#define ILUM_VELO' : '') + PARS_BASICO).replace('#include <opaque_fragment>', BASICO);
      }, velo ? 'velo' : fiel ? 'fiel' : 'brillo');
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
      ms.forEach(parchearMaterial); if (est.juntos) vestirInstancias(obj);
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
    const fam = n >= 2 ? 's' : r.sombras || r.sondasReflejo ? 'm' : 'b';
    luces.conCeldas = fam !== 's';
    if (fam !== est.familia || detalleActual() !== est.detalle) { est.familia = fam; est.detalle = detalleActual(); for (const m of materiales) { if (est.juntos) juntar(m); m.needsUpdate = true; } }
    luces.maxPorSala = [5, 8, 12, 16][n];
    if (r.sombras) {
      const h = Math.max(1, r.lucesSombra), t = r.tamSombra;
      sombras.preparar(h, t, conSol && r.sombraSol ? r.sombraSol : null); sombras.activo = true; U.uSombPar.value.x = r.muestrasSombra;
    } else sombras.activo = false;
    if (!r.ao) pantalla.apagar();
    if (!r.reflejoPlano) reflejos.apagarEspejo();
    reflejos.directo = !r.hdr;
    const antes = reflejos.activo; reflejos.activo = !!r.sondasReflejo;
    if (reflejos.activo && !antes && sondas.listo) prepararReflejos();
    est.gi = [0.25, 0.1, 1 / 30, 0][n];
  }
  function prepararReflejos() {
    if (!reflejos.sondas.length) reflejos.repartir(sondas.sondas);
    if (est.guardada && imagen) imagen.then(cargarFotos); else reflejos.pedir(camLocal());
  }
  /** Las fotos guardadas, menos las de las salas donde lo que se ve cambia de una visita a otra (`o.variables`). */
  function cargarFotos(im) {
    if (!est.activo) return;
    if (!im || !reflejos.cargar(guardado.fotos, im)) return reflejos.pedir(camLocal());
    for (const s of plano.salas) if (s && o.variables?.includes(s.id)) reflejos.pedir(camLocal(), s.i);
  }
  const _c = new THREE.Vector3();
  const camLocal = () => _c.setFromMatrixPosition(camera.matrixWorld).sub(U.uOrigen.value);

  /** Hornea el rebote, o pone el que viene hecho. Se puede repetir cuando cambie el mobiliario (con `forzar`, calculándolo). */
  function hornear({ inmediato = false, forzar = false } = {}) {
    if (!llega || forzar) { guardadas = null; return calcular(inmediato); }
    est.nuevos = 0; est.tHorno = est.t;
    return guardadas ??= poner();
  }
  function acabado() { U.uRejilla.value.w = est.intensidadGI ?? 1; est.nuevos = 0; est.tHorno = est.t; sombras.invalidar(); }
  async function calcular(inmediato) {
    est.guardada = false; const r = await sondas.hornear({ inmediato }); acabado();
    if (reflejos.activo) { reflejos.repartir(sondas.sondas); reflejos.pedir(camLocal()); }
    return r;
  }
  async function poner() {
    sondas.esperando = true; await llega; sondas.esperando = false;
    est.guardada = !!guardado && sondas.importar(guardado);
    if (!est.guardada) { llega = guardadas = null; return calcular(false); }
    acabado(); if (reflejos.activo) { reflejos.repartir(sondas.sondas); cargarFotos(await imagen); }
    return { sondas: sondas.total, guardado: true };
  }
  /** Hasta `caras` caras de las fotos que faltan (6 = una foto). */
  function fotografiar(caras = 1) {
    if (!reflejos.activo || !sondas.listo) return 0;
    sondas.cebar(); reflejos.ponerFotos();
    const q = reflejos.siguiente; if (!q) return 0;
    // cada foto es de una sala: si la app esconde las que no se ven, que enseñe ésa mientras tanto
    o.mostrarTodo?.(true, [q.x + plano.origen[0], q.z + plano.origen[2]]);
    try { reflejos.avanzar(caras); } finally { o.mostrarTodo?.(false); }
    return reflejos.pendientes;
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
    if (est.auto && !est.guardada && est.nuevos > 2 && !sondas.horneando && est.t - est.tNuevo > 1.5 && est.t - est.tHorno > 12) hornear();
    o.puertas?.(plano.puertas);
    for (const p of plano.puertas) if (Math.abs((p._v ?? -1) - p.abierta) > .02) { p._v = p.abierta; for (const s of [p.s1, p.s2]) { luces.cambiadas.add(s); luces.sucias.add(s); } }
    luces.actualizar({ maxVis: est.cuadro < 5 ? 99 : 2 });
    U.uMotor.value.z = hdr ? (est.r.brilloHDR ?? 2.2) : 1;
    U.uMotor.value.w = conSol && scene.userData.ilumSolExterior !== false && ![...luces.entradas.keys()].some(l => l.isDirectionalLight && l.visible) ? 1 : 0;
    sondas.avanzar(est.r.msHorneado ?? 3);
    if (sondas.listo) {
      sondas.cebar(); reflejos.ponerFotos();
      if (U.uRejilla.value.w === 0) U.uRejilla.value.w = est.intensidadGI ?? 1;
      rebotar(cam, dt);
    }
    sombras.antesDeRender(cam, { cada: [9, 3, 2, 1][est.n], solActivo: conSol && !!est.r.sombraSol, solDir });
    U.uSombPar.value.w = sombras.activo ? (sombras.solListo ? 2 + sombras.salaSol : 1) : 0;
    if (reflejos.activo && sondas.listo && !sondas.horneando) {
      if (!reflejos.sondas.length) prepararReflejos();
      if (reflejos.pendientes) fotografiar(est.r.carasPorFrame ?? 1);
    }
    if (!xr) {
      if (est.r.reflejoPlano && est.familia === 's' && ESPEJO.size) reflejos.espejo(cam, [...ESPEJO], est.r.reflejoPlano, plano.origen[1]);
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
    setNivel, escanear, hornear, fotografiar, antesDeRender, parchearMaterial,
    /** Materiales del motor que no cuelgan de ninguna pieza (ver pipeline.internos). */
    internos() {
      const im = [...sondas.internos, ...(reflejos.activo ? reflejos.internos : []), ...(est.r.ao ? pantalla.internos : [])];
      return [...im.map(material => ({ material, tipo: 'imagen' })), ...(est.r.ao || sombras.activo ? [{ material: est.r.ao ? pantalla.matProf : sombras.matProf, tipo: 'mallas' }] : [])];
    },
    /** Que los materiales compartan programa (así se queda) o que cada uno tenga el suyo, para comparar. Devuelve cuántos cambian. */
    juntar(si = true) { est.juntos = si; let n = 0; for (const m of materiales) { const v = m.version; if (si) juntar(m); else separar(m); if (m.version !== v) n++; } return n; },
    /** Obliga a rehacer el rebote y las fotos (por ejemplo tras montar muebles). */
    invalidar() { return hornear({ forzar: true }); },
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
