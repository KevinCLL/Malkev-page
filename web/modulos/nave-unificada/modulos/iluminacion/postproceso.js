//# allFunctionsCalledOnLoad
// postproceso.js · del HDR a la pantalla.
//
// Un frame en los niveles alto y ultra:
//   1. antesDeRender de los sistemas registrados: el motor de luz (rebote, sombras, reflejos, oclusión)
//   2. la escena en HDR lineal (HalfFloat, MSAA)
//   3. el aire: haces y niebla recorridos a media resolución (volumetricos.js), y la limpieza de píxeles rotos (glsl.js, SANO):
//      lo que sale de aquí es siempre un número entre 0 y TOPE, haya pintado lo que haya pintado cualquier módulo
//   4. bloom físico (cadena de mips 13 taps / tienda) con umbral suave, ajustado por sala
//   5. salida: exposición → ACES (el mismo de Three) → sRGB → gradación de color → viñeta,
//      aberración, grano y tramado, directo a pantalla (respeta el scissor del renderer)
// En bajo y medio no hay postproceso: el motor ilumina los materiales y se pinta directo con el ACES del renderer.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U } from './parches.js';
import { SANO } from './glsl.js';
import { nivel as aNivel, RASGOS } from './niveles.js';

/* ------------------------------------------------------------------ */
/* Gradación de color                                                  */
/* ------------------------------------------------------------------ */

/** Valores neutros: cualquier preset parcial se completa con estos. */
export const NEUTRO = Object.freeze({
  exposicion: 1, temperatura: 0, tinte: 0, contraste: 1, saturacion: 1, vibrancia: 0,
  lift: [0, 0, 0], gamma: [1, 1, 1], gain: [1, 1, 1],
  sombras: [0, 0, 0], luces: [0, 0, 0],
  vineta: 0, colorVineta: [0, 0, 0], grano: 0, aberracion: 0,
});

/**
 * Presets de gradación. Se aplican en espacio de pantalla (después de ACES y de la curva sRGB),
 * como una LUT de cine: lift/gamma/gain, contraste, virado de sombras y luces, saturación y viñeta.
 */
export const GRADACIONES = {
  neutro: {},
  // La firma de la nave: sombras violetas que nunca llegan al negro puro, luces lavanda limpias, calma.
  'purpura-chill': {
    temperatura: -0.06, tinte: 0.10, contraste: 1.07, saturacion: 1.05, vibrancia: 0.15,
    lift: [0.010, 0.002, 0.024], gamma: [1.0, 0.985, 1.02], gain: [1.0, 0.985, 1.025],
    sombras: [0.030, 0.000, 0.060], luces: [0.020, 0.004, 0.026],
    vineta: 0.30, colorVineta: [0.10, 0.04, 0.20], grano: 0.022,
  },
  // Nebulosa: virado magenta en sombras y turquesa en luces, más soñador.
  nebulosa: {
    temperatura: -0.04, tinte: 0.14, contraste: 1.05, saturacion: 1.12, vibrancia: 0.25,
    lift: [0.016, 0.004, 0.026], gamma: [1, 1, 1.02], gain: [0.99, 1.0, 1.03],
    sombras: [0.050, 0.000, 0.050], luces: [-0.010, 0.020, 0.030],
    vineta: 0.34, colorVineta: [0.14, 0.03, 0.18], grano: 0.026,
  },
  // Sala de máquinas: más contraste, violeta eléctrico.
  reactor: {
    temperatura: 0.06, tinte: 0.10, contraste: 1.10, saturacion: 0.92, vibrancia: 0.0,
    lift: [0.012, 0.004, 0.018], gamma: [1.04, 1.0, 1.0], gain: [1.04, 1.0, 1.0],
    sombras: [0.030, 0.004, 0.030], luces: [0.030, 0.006, 0.010],
    vineta: 0.38, colorVineta: [0.08, 0.02, 0.18], grano: 0.03,
  },
  // Bitácora y biblioteca: lámparas cálidas sobre el púrpura.
  ambar: {
    temperatura: 0.16, tinte: 0.04, contraste: 1.06, saturacion: 1.04, vibrancia: 0.1,
    lift: [0.016, 0.006, 0.020], gamma: [1.02, 1.0, 0.99], gain: [1.03, 1.0, 0.97],
    sombras: [0.030, 0.006, 0.050], luces: [0.030, 0.012, -0.010],
    vineta: 0.32, colorVineta: [0.12, 0.05, 0.12], grano: 0.024,
  },
  // Ordenador de a bordo: turquesa de terminal.
  terminal: {
    temperatura: -0.12, tinte: -0.04, contraste: 1.08, saturacion: 1.02, vibrancia: 0.1,
    lift: [0.006, 0.012, 0.020], gamma: [1.0, 1.01, 1.01], gain: [0.98, 1.02, 1.02],
    sombras: [0.020, 0.010, 0.050], luces: [-0.010, 0.020, 0.020],
    vineta: 0.34, colorVineta: [0.04, 0.06, 0.12], grano: 0.026,
  },
  // Sala de proyección: negros profundos, menos saturación, viñeta de cine.
  cine: {
    temperatura: -0.02, tinte: 0.06, contraste: 1.12, saturacion: 0.94, vibrancia: 0.05,
    lift: [0.004, 0.002, 0.012], gamma: [1, 1, 1.01], gain: [1.0, 0.99, 1.01],
    sombras: [0.010, 0.006, 0.040], luces: [0.020, 0.010, 0.0],
    vineta: 0.45, colorVineta: [0.05, 0.02, 0.10], grano: 0.03,
  },
  // Camarote: poco contraste, lavanda suave, para descansar.
  descanso: {
    temperatura: 0.04, tinte: 0.10, contraste: 0.97, saturacion: 0.96, vibrancia: 0.05,
    lift: [0.020, 0.010, 0.030], gamma: [1.01, 1.0, 1.01], gain: [1.0, 0.98, 1.0],
    sombras: [0.040, 0.010, 0.060], luces: [0.020, 0.010, 0.010],
    vineta: 0.36, colorVineta: [0.12, 0.06, 0.16], grano: 0.02,
  },
  // Esclusa: frío metálico.
  frio: {
    temperatura: -0.20, tinte: 0.02, contraste: 1.08, saturacion: 0.96, vibrancia: 0.05,
    lift: [0.004, 0.008, 0.020], gamma: [1, 1, 1.02], gain: [0.97, 1.0, 1.04],
    sombras: [0.010, 0.010, 0.060], luces: [0.0, 0.010, 0.030],
    vineta: 0.34, colorVineta: [0.04, 0.05, 0.12], grano: 0.024,
  },
};

/** Completa un preset (nombre u objeto) con los valores neutros. */
export function resolverGradacion(g) {
  const base = typeof g === 'string' ? (GRADACIONES[g] || {}) : (g || {});
  const r = {};
  for (const k in NEUTRO) r[k] = Array.isArray(NEUTRO[k]) ? [...(base[k] ?? NEUTRO[k])] : (base[k] ?? NEUTRO[k]);
  return r;
}

/* ------------------------------------------------------------------ */
/* Perfiles por sala: exposición, bloom, bruma, AO y gradación         */
/* ------------------------------------------------------------------ */

const PERFIL_BASE = {
  exposicion: 1.0,
  bloom: { intensidad: 0.38, umbral: 0.9, rodilla: 0.6, radio: 0.75 },
  bruma: { densidad: 0.018, color: [0.020, 0.012, 0.045], cielo: 7 },
  ao: { intensidad: 1.0, radio: 0.8 },
  aire: { densidad: 0.020, haz: 1.3, sol: 1.0 },      // niebla que hace visibles los haces de las lámparas y del sol
  gi: 1.25,                                  // fuerza de la luz rebotada
  gradacion: 'purpura-chill',
};
const P = (o) => ({ ...PERFIL_BASE, ...o, bloom: { ...PERFIL_BASE.bloom, ...(o.bloom || {}) }, bruma: { ...PERFIL_BASE.bruma, ...(o.bruma || {}) }, ao: { ...PERFIL_BASE.ao, ...(o.ao || {}) }, aire: { ...PERFIL_BASE.aire, ...(o.aire || {}) } });

/** Perfiles de las salas de La Malkevnia (ids de layout.json). Editables en pipeline.perfiles. */
export const PERFILES_SALA = {
  defecto: P({}),
  puente: P({ exposicion: 1.12, gi: 1.5, aire: { densidad: 0.006, haz: 1, sol: 0.4 }, bloom: { intensidad: 0.36, radio: 0.8 }, bruma: { densidad: 0.014, color: [0.016, 0.016, 0.040] } }),
  pasillo: P({ bloom: { intensidad: 0.45, radio: 0.7 }, bruma: { densidad: 0.02 } }),
  maquinas: P({ exposicion: 1.05, gradacion: 'reactor', aire: { densidad: 0.032, haz: 1 }, bloom: { intensidad: 0.62, umbral: 0.8, radio: 0.85 }, bruma: { densidad: 0.03, color: [0.030, 0.012, 0.070] } }),
  recreativa: P({ gradacion: 'nebulosa', bloom: { intensidad: 0.55, radio: 0.8 }, bruma: { densidad: 0.022, color: [0.040, 0.010, 0.050] } }),
  proyeccion: P({ exposicion: 0.92, gradacion: 'cine', bloom: { intensidad: 0.30 }, bruma: { densidad: 0.012 } }),
  bitacora: P({ gradacion: 'ambar', bloom: { intensidad: 0.36 }, bruma: { densidad: 0.016, color: [0.040, 0.022, 0.030] } }),
  biblioteca: P({ gradacion: 'ambar', bloom: { intensidad: 0.34 }, bruma: { densidad: 0.016, color: [0.040, 0.024, 0.030] } }),
  juegos: P({ bloom: { intensidad: 0.38 } }),
  ordenador: P({ gradacion: 'terminal', bloom: { intensidad: 0.5, radio: 0.7 }, bruma: { densidad: 0.02, color: [0.012, 0.030, 0.040] } }),
  camarote: P({ exposicion: 0.92, gradacion: 'descanso', bloom: { intensidad: 0.32, radio: 0.85 }, bruma: { densidad: 0.012 } }),
  esclusa: P({ gradacion: 'frio', bloom: { intensidad: 0.4 }, bruma: { densidad: 0.02, color: [0.012, 0.018, 0.040] } }),
};

/* ------------------------------------------------------------------ */
/* Shaders                                                             */
/* ------------------------------------------------------------------ */

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`;

// Composición en HDR lineal: limpia la imagen y le pone el aire (luz dispersada y transmitancia), que viene a media resolución.
const TOPE = 64;             // lo que más puede brillar un píxel: el ACES ya da blanco puro mucho antes
const FRAG_COMP = SANO + /* glsl */`
uniform sampler2D tColor; uniform sampler2D tAire; uniform float uAire;
varying vec2 vUv;
void main() {
	vec3 col = ilumSano( tColor, ivec2( gl_FragCoord.xy ), ${TOPE.toFixed(1)} );
	if ( uAire > 0.0 ) {
		vec4 v = texture2D( tAire, vUv );
		if ( ! ilumRoto( v.rgb + v.a ) ) col = col * v.a + v.rgb * uAire;
	}
	// lo de aquí entra en el resplandor: ni negativos (su media de Karis se dispara) ni píxeles rotos
	gl_FragColor = vec4( max( col, vec3( 0.0 ) ), 1.0 );
}`;

// Bloom: reducción de 13 muestras (Jimenez, CoD: AW) con umbral suave y media de Karis en el primer nivel.
const FRAG_BAJA = /* glsl */`
uniform sampler2D tFuente; uniform vec2 uTexel; uniform float uPrimero; uniform vec4 uUmbral;
varying vec2 vUv;
vec3 s( vec2 o ) { return texture2D( tFuente, vUv + o * uTexel ).rgb; }
float luma( vec3 c ) { return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); }
float karis( vec3 c ) { return 1.0 / ( 1.0 + luma( c ) ); }
void main() {
	vec3 a = s( vec2( -2.0,  2.0 ) ), b = s( vec2( 0.0,  2.0 ) ), c = s( vec2( 2.0,  2.0 ) );
	vec3 d = s( vec2( -2.0,  0.0 ) ), e = s( vec2( 0.0,  0.0 ) ), f = s( vec2( 2.0,  0.0 ) );
	vec3 g = s( vec2( -2.0, -2.0 ) ), h = s( vec2( 0.0, -2.0 ) ), i = s( vec2( 2.0, -2.0 ) );
	vec3 j = s( vec2( -1.0,  1.0 ) ), k = s( vec2( 1.0,  1.0 ) ), l = s( vec2( -1.0, -1.0 ) ), m = s( vec2( 1.0, -1.0 ) );
	vec3 r;
	if ( uPrimero > 0.5 ) {
		vec3 g0 = ( a + b + d + e ) * 0.25, g1 = ( b + c + e + f ) * 0.25, g2 = ( d + e + g + h ) * 0.25, g3 = ( e + f + h + i ) * 0.25, g4 = ( j + k + l + m ) * 0.25;
		float w0 = karis( g0 ) * 0.125, w1 = karis( g1 ) * 0.125, w2 = karis( g2 ) * 0.125, w3 = karis( g3 ) * 0.125, w4 = karis( g4 ) * 0.5;
		r = ( g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4 ) / max( w0 + w1 + w2 + w3 + w4, 1e-4 );
		// umbral con rodilla suave: x umbral, y umbral - rodilla, z 2 rodilla, w 0.25 / rodilla
		float br = max( r.r, max( r.g, r.b ) );
		float rq = clamp( br - uUmbral.y, 0.0, uUmbral.z );
		rq = uUmbral.w * rq * rq;
		r *= max( rq, br - uUmbral.x ) / max( br, 1e-4 );
	} else {
		r = e * 0.125 + ( a + c + g + i ) * 0.03125 + ( b + d + f + h ) * 0.0625 + ( j + k + l + m ) * 0.125;
	}
	gl_FragColor = vec4( min( r, vec3( 6.0e4 ) ), 1.0 );
}`;

// Bloom: ampliación con filtro tienda 3×3, se suma (blending aditivo) al nivel superior.
const FRAG_SUBE = /* glsl */`
uniform sampler2D tFuente; uniform vec2 uTexel; uniform float uPeso;
varying vec2 vUv;
void main() {
	vec2 o = uTexel;
	vec3 r = texture2D( tFuente, vUv ).rgb * 4.0;
	r += ( texture2D( tFuente, vUv + vec2( -o.x, 0.0 ) ).rgb + texture2D( tFuente, vUv + vec2( o.x, 0.0 ) ).rgb
	     + texture2D( tFuente, vUv + vec2( 0.0, -o.y ) ).rgb + texture2D( tFuente, vUv + vec2( 0.0, o.y ) ).rgb ) * 2.0;
	r += texture2D( tFuente, vUv + vec2( -o.x, -o.y ) ).rgb + texture2D( tFuente, vUv + vec2( o.x, -o.y ) ).rgb
	   + texture2D( tFuente, vUv + vec2( -o.x, o.y ) ).rgb + texture2D( tFuente, vUv + vec2( o.x, o.y ) ).rgb;
	gl_FragColor = vec4( r * ( uPeso / 16.0 ), 1.0 );
}`;

// Salida: exposición, ACES (idéntico al de Three), sRGB, gradación, viñeta, aberración, grano y tramado.
const FRAG_FINAL = /* glsl */`
uniform sampler2D tColor;
uniform sampler2D tBloom; uniform float uBloom;
uniform float uExposicion; uniform vec3 uBalance;
uniform float uContraste; uniform float uSaturacion; uniform float uVibrancia;
uniform vec3 uLift; uniform vec3 uGamma; uniform vec3 uGain;
uniform vec3 uSombras; uniform vec3 uLuces;
uniform float uVineta; uniform vec3 uColorVineta; uniform float uGrano; uniform float uAberracion;
uniform float uGradacion; uniform float uAspecto; uniform vec2 uRes; uniform float uTiempo;
uniform int uVista;
varying vec2 vUv;

vec3 ilumRRT( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ilumACES( vec3 color ) {
	const mat3 ACESInputMat = mat3( vec3( 0.59719, 0.07600, 0.02840 ), vec3( 0.35458, 0.90834, 0.13383 ), vec3( 0.04823, 0.01566, 0.83777 ) );
	const mat3 ACESOutputMat = mat3( vec3( 1.60475, -0.10208, -0.00327 ), vec3( -0.53108, 1.10813, -0.07276 ), vec3( -0.07367, -0.00605, 1.07602 ) );
	color *= 1.0 / 0.6;
	color = ACESInputMat * color;
	color = ilumRRT( color );
	color = ACESOutputMat * color;
	return clamp( color, 0.0, 1.0 );
}
vec3 aSRGB( vec3 c ) { return mix( pow( c, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), c * 12.92, vec3( lessThanEqual( c, vec3( 0.0031308 ) ) ) ); }
float luma( vec3 c ) { return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); }
// ruido de gradiente entrelazado (Jimenez): barato y sin patrón visible
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
float hash( vec2 p ) { vec3 p3 = fract( vec3( p.xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }

void main() {
	vec3 hdr;
	if ( uAberracion > 0.0 ) {
		vec2 dir = vUv - 0.5;
		vec2 off = dir * dot( dir, dir ) * uAberracion * 0.035;
		hdr = vec3( texture2D( tColor, vUv + off ).r, texture2D( tColor, vUv ).g, texture2D( tColor, vUv - off ).b );
	} else hdr = texture2D( tColor, vUv ).rgb;
	if ( uBloom > 0.0 ) hdr += texture2D( tBloom, vUv ).rgb * uBloom;
	if ( uVista == 1 ) { gl_FragColor = vec4( aSRGB( clamp( hdr, 0.0, 1.0 ) ), 1.0 ); return; }      // depuración: sin tonemap
	if ( uVista == 2 ) { gl_FragColor = vec4( texture2D( tColor, vUv ).rgb, 1.0 ); return; }          // depuración: buffer tal cual

	vec3 c = ilumACES( hdr * uExposicion * uBalance );
	c = aSRGB( c );

	if ( uGradacion > 0.0 ) {
		vec3 g = c;
		g = g * uGain + uLift * ( 1.0 - g );
		g = pow( max( g, vec3( 0.0 ) ), 1.0 / max( uGamma, vec3( 0.01 ) ) );
		g = max( ( g - 0.26 ) * uContraste + 0.26, g * 0.6 );
		float l = luma( g );
		g += uSombras * ( 1.0 - smoothstep( 0.0, 0.55, l ) ) + uLuces * smoothstep( 0.4, 1.0, l );
		l = luma( g );
		float sat = max( g.r, max( g.g, g.b ) ) - min( g.r, min( g.g, g.b ) );
		g = mix( vec3( l ), g, uSaturacion * ( 1.0 + uVibrancia * ( 1.0 - sat ) ) );
		vec2 d = ( vUv - 0.5 ) * vec2( uAspecto, 1.0 );
		float v = smoothstep( 0.30, 1.05, length( d ) * 1.2 ) * uVineta;
		g = mix( g, g * uColorVineta * 2.0, v );
		g += ( hash( vUv * uRes + fract( uTiempo * 7.13 ) * 517.0 ) - 0.5 ) * uGrano * ( 1.0 - 0.6 * l );
		c = mix( c, g, uGradacion );
	}
	// tramado triangular: las gradaciones oscuras de púrpura no hacen bandas
	float t = ign( gl_FragCoord.xy + fract( uTiempo ) * 61.0 ) + ign( gl_FragCoord.xy * 1.37 + 17.0 ) - 1.0;
	c += t / 255.0;
	gl_FragColor = vec4( clamp( c, 0.0, 1.0 ), 1.0 );
}`;

// Bordes: en HDR el promedio del MSAA se hace antes del tono y los filos de lo que brilla siguen dentados.
// Un FXAA sobre la imagen ya terminada los deja limpios (sólo toca donde hay contraste).
const FRAG_BORDES = /* glsl */`
uniform sampler2D tColor; uniform vec2 uPx;
varying vec2 vUv;
float luma( vec3 c ) { return dot( c, vec3( 0.299, 0.587, 0.114 ) ); }
void main() {
	vec3 m = texture2D( tColor, vUv ).rgb;
	float a = luma( texture2D( tColor, vUv + vec2( -1.0, -1.0 ) * uPx ).rgb ), b = luma( texture2D( tColor, vUv + vec2( 1.0, -1.0 ) * uPx ).rgb );
	float c = luma( texture2D( tColor, vUv + vec2( -1.0, 1.0 ) * uPx ).rgb ), d = luma( texture2D( tColor, vUv + vec2( 1.0, 1.0 ) * uPx ).rgb ), l = luma( m );
	float mn = min( l, min( min( a, b ), min( c, d ) ) ), mx = max( l, max( max( a, b ), max( c, d ) ) );
	vec2 dir = vec2( - ( ( a + b ) - ( c + d ) ), ( a + c ) - ( b + d ) );
	float red = max( ( a + b + c + d ) * 0.03125, 0.0078125 );
	dir = clamp( dir / ( min( abs( dir.x ), abs( dir.y ) ) + red ), - 8.0, 8.0 ) * uPx;
	vec3 r1 = 0.5 * ( texture2D( tColor, vUv - dir * 0.16667 ).rgb + texture2D( tColor, vUv + dir * 0.16667 ).rgb );
	vec3 r2 = r1 * 0.5 + 0.25 * ( texture2D( tColor, vUv - dir * 0.5 ).rgb + texture2D( tColor, vUv + dir * 0.5 ).rgb );
	float l2 = luma( r2 );
	vec3 r = l2 < mn || l2 > mx ? r1 : r2;
	gl_FragColor = vec4( mx - mn < max( 0.035, mx * 0.12 ) ? m : r, 1.0 );
}`;

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

function balanceBlanco(temp, tinte, out = new THREE.Vector3()) {
  // temperatura > 0: más cálido; tinte > 0: más magenta (menos verde). Se normaliza para no cambiar la luminancia.
  out.set(1 + 0.16 * temp + 0.05 * tinte, 1 - 0.12 * tinte, 1 - 0.16 * temp + 0.05 * tinte);
  const l = out.x * 0.2126 + out.y * 0.7152 + out.z * 0.0722;
  return out.multiplyScalar(1 / l);
}
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/**
 * Bajo y medio pintan directamente en pantalla y no tienen pase final: su gradación es una recta por canal
 * (color * gana + sube), la que pasa por dos grises (0.04 y 0.45) después de las mismas cuentas que hace ese pase.
 */
const _bal = new THREE.Vector3(), _gris = [[0, 0, 0], [0, 0, 0]];
export function rectaDeColor(g, gana, sube) {
  balanceBlanco(g.temperatura, g.tinte, _bal);
  for (let k = 0; k < 2; k++) {
    const x = k ? 0.45 : 0.04, c = _gris[k];
    for (let i = 0; i < 3; i++) { let v = x * Math.pow(_bal.getComponent(i), 0.45); v = Math.pow(Math.max(0, v * g.gain[i] + g.lift[i] * (1 - v)), 1 / Math.max(0.01, g.gamma[i])); c[i] = Math.max((v - 0.26) * g.contraste + 0.26, v * 0.6); }
    const l = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722, s = 1 - suave(0, 0.55, l), h = suave(0.4, 1, l);
    for (let i = 0; i < 3; i++) c[i] += g.sombras[i] * s + g.luces[i] * h;
  }
  for (let i = 0; i < 3; i++) { const m = (_gris[1][i] - _gris[0][i]) / 0.41; gana.setComponent(i, m); sube.setComponent(i, _gris[0][i] - 0.04 * m); }
}
const lerp = (a, b, k) => a + (b - a) * k;
function mezclarPerfil(dst, src, k) {
  dst.exposicion = lerp(dst.exposicion, src.exposicion, k);
  dst.gi = lerp(dst.gi, src.gi, k);
  for (const g of ['bloom', 'bruma', 'ao', 'aire']) for (const c in src[g]) {
    if (Array.isArray(src[g][c])) dst[g][c] = dst[g][c].map((v, i) => lerp(v, src[g][c][i], k));
    else dst[g][c] = lerp(dst[g][c], src[g][c], k);
  }
  const a = dst.grad, b = src.grad;
  for (const c in b) a[c] = Array.isArray(b[c]) ? a[c].map((v, i) => lerp(v, b[c][i], k)) : lerp(a[c], b[c], k);
}
function clonarPerfil(p, gradForzada) {
  return {
    exposicion: p.exposicion, gi: p.gi ?? 1.25,
    bloom: { ...p.bloom }, bruma: { ...p.bruma, color: [...p.bruma.color] }, ao: { ...p.ao }, aire: { ...PERFIL_BASE.aire, ...p.aire },
    grad: resolverGradacion(gradForzada ?? p.gradacion),
  };
}

function mat(frag, uniforms, extra = {}) {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
}

/* ------------------------------------------------------------------ */
/* Pipeline                                                            */
/* ------------------------------------------------------------------ */

/**
 * Crea el pipeline de render. No crea renderer ni bucle: la app llama a frame(dt) (o update + render).
 * @param {THREE.WebGLRenderer} renderer
 * @param {THREE.Scene} scene
 * @param {THREE.Camera} camera
 * @param {string|number} [tier='alto']  bajo | medio | alto | ultra (o baja/media/alta, o 0..3)
 * @param {object} [opts] { destino: RenderTarget|null, perfiles, gradacion (forzar un preset), sala }
 */
export function crearPostproceso(renderer, scene, camera, tier = 'alto', opts = {}) {
  const ext = renderer.extensions;
  const hdrPosible = renderer.capabilities.isWebGL2 && (ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float'));
  const tamano = new THREE.Vector2();
  const quad = new FullScreenQuad(null);
  const estado = { n: aNivel(tier), overrides: {}, r: null, ancho: 0, alto: 0, muestras: -1, exposicionBase: renderer.toneMappingExposure, destino: opts.destino ?? null, vista: 'final', tiempo: 0, sala: opts.sala };
  const perfiles = { ...PERFILES_SALA, ...(opts.perfiles || {}) };
  let gradForzada = opts.gradacion ?? null;
  let objetivo = clonarPerfil(perfiles[opts.sala] || perfiles.defecto, gradForzada);
  const actual = clonarPerfil(perfiles[opts.sala] || perfiles.defecto, gradForzada);
  const sistemas = new Set();
  let aire = null;           // { pasar(camera, opciones) → Texture, soltar(), dispose() }

  /* --- objetivos de render (se crean bajo demanda) --- */
  const rt = { hdr: null, comp: null, ldr: null, mips: [] };
  const rtOpts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false };

  /* --- materiales de los pases --- */
  const mComp = mat(FRAG_COMP, { tColor: { value: null }, tAire: { value: null }, uAire: { value: 0 } });
  const mBaja = mat(FRAG_BAJA, { tFuente: { value: null }, uTexel: { value: new THREE.Vector2() }, uPrimero: { value: 0 }, uUmbral: { value: new THREE.Vector4() } });
  const mSube = mat(FRAG_SUBE, { tFuente: { value: null }, uTexel: { value: new THREE.Vector2() }, uPeso: { value: 1 } },
    { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
  const mFinal = mat(FRAG_FINAL, {
    tColor: { value: null }, tBloom: { value: null }, uBloom: { value: 0 },
    uExposicion: { value: 1 }, uBalance: { value: new THREE.Vector3(1, 1, 1) },
    uContraste: { value: 1 }, uSaturacion: { value: 1 }, uVibrancia: { value: 0 },
    uLift: { value: new THREE.Vector3() }, uGamma: { value: new THREE.Vector3(1, 1, 1) }, uGain: { value: new THREE.Vector3(1, 1, 1) },
    uSombras: { value: new THREE.Vector3() }, uLuces: { value: new THREE.Vector3() },
    uVineta: { value: 0 }, uColorVineta: { value: new THREE.Vector3() }, uGrano: { value: 0 }, uAberracion: { value: 0 },
    uGradacion: { value: 1 }, uAspecto: { value: 1 }, uRes: { value: new THREE.Vector2() }, uTiempo: { value: 0 }, uVista: { value: 0 },
  });
  const mBordes = mat(FRAG_BORDES, { tColor: { value: null }, uPx: { value: new THREE.Vector2() } });
  const mCopia = mat(/* glsl */`uniform sampler2D tColor; uniform int uModo; varying vec2 vUv;
    void main(){ vec4 c = texture2D( tColor, vUv ); if ( uModo == 1 ) c.rgb = c.rrr; if ( uModo == 3 ) c.rgb = vec3( 1.0 - clamp( c.g / 25.0, 0.0, 1.0 ) ); if ( uModo == 4 ) c.rgb *= 4.0; if ( uModo == 2 || uModo == 4 ) c.rgb = pow( c.rgb / ( 1.0 + c.rgb ), vec3( 0.4545 ) ); gl_FragColor = vec4( c.rgb, 1.0 ); }`, { tColor: { value: null }, uModo: { value: 0 } });

  function liberar(k) { if (rt[k]) { rt[k].dispose(); rt[k] = null; } }
  function asegurarObjetivos() {
    const r = estado.r;
    renderer.getDrawingBufferSize(tamano);
    const w = Math.max(1, tamano.x | 0), h = Math.max(1, tamano.y | 0), muestras = r.msaa || 0;
    if (!rt.hdr || w !== estado.ancho || h !== estado.alto || muestras !== estado.muestras) {
      liberar('hdr'); rt.hdr = new THREE.WebGLRenderTarget(w, h, { ...rtOpts, depthBuffer: true, samples: muestras });
      rt.hdr.texture.name = 'ilum.hdr'; estado.muestras = muestras;
    }
    if (w !== estado.ancho || h !== estado.alto) { estado.ancho = w; estado.alto = h; if (rt.comp) rt.comp.setSize(w, h); if (rt.ldr) rt.ldr.setSize(w, h); for (const m of rt.mips) m.dispose(); rt.mips.length = 0; }
    const conAire = aire && r.volumetricos === 'completo';
    if (!rt.comp) { rt.comp = new THREE.WebGLRenderTarget(w, h, rtOpts); rt.comp.texture.name = 'ilum.comp'; } if (!conAire) aire?.soltar();
    if (r.bloom && !rt.mips.length) {
      let mw = w, mh = h;
      for (let i = 0; i < 6; i++) { mw = Math.max(1, Math.ceil(mw / 2)); mh = Math.max(1, Math.ceil(mh / 2)); const m = new THREE.WebGLRenderTarget(mw, mh, rtOpts); m.texture.name = 'ilum.bloom' + i; rt.mips.push(m); if (mw <= 2 && mh <= 2) break; }
    } else if (!r.bloom && rt.mips.length) { for (const m of rt.mips) m.dispose(); rt.mips.length = 0; }
    if (r.bordes && !rt.ldr) { rt.ldr = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false }); rt.ldr.texture.name = 'ilum.ldr'; } else if (!r.bordes && rt.ldr) liberar('ldr');
    return conAire;
  }

  function pasarBloom(fuente) {
    const b = actual.bloom, mips = rt.mips, umb = Math.max(0.0001, b.umbral), rod = Math.max(0.0001, umb * b.rodilla);
    mBaja.uniforms.uUmbral.value.set(umb, umb - rod, 2 * rod, 0.25 / rod);
    let src = fuente, sw = estado.ancho, sh = estado.alto;
    quad.material = mBaja;
    for (let i = 0; i < mips.length; i++) {
      mBaja.uniforms.tFuente.value = src; mBaja.uniforms.uTexel.value.set(1 / sw, 1 / sh); mBaja.uniforms.uPrimero.value = i === 0 ? 1 : 0;
      renderer.setRenderTarget(mips[i]); quad.render(renderer);
      src = mips[i].texture; sw = mips[i].width; sh = mips[i].height;
    }
    quad.material = mSube; mSube.uniforms.uPeso.value = b.radio; renderer.autoClear = false;
    for (let i = mips.length - 1; i > 0; i--) {
      mSube.uniforms.tFuente.value = mips[i].texture; mSube.uniforms.uTexel.value.set(1 / mips[i].width, 1 / mips[i].height);
      renderer.setRenderTarget(mips[i - 1]); quad.render(renderer);
    }
    renderer.autoClear = true;
    return mips[0].texture;
  }

  function salida(fuente, texBloom) {
    const g = actual.grad, u = mFinal.uniforms, r = estado.r;
    u.tColor.value = fuente;
    u.tBloom.value = texBloom; u.uBloom.value = texBloom ? actual.bloom.intensidad * (r.fuerzaBloom ?? 1) / rt.mips.length : 0;
    u.uExposicion.value = actual.exposicion * g.exposicion * estado.exposicionBase;
    balanceBlanco(g.temperatura, g.tinte, u.uBalance.value);
    u.uGradacion.value = r.gradacion === false ? 0 : 1;
    u.uContraste.value = g.contraste; u.uSaturacion.value = g.saturacion; u.uVibrancia.value = g.vibrancia;
    u.uLift.value.fromArray(g.lift); u.uGamma.value.fromArray(g.gamma); u.uGain.value.fromArray(g.gain);
    u.uSombras.value.fromArray(g.sombras); u.uLuces.value.fromArray(g.luces);
    u.uVineta.value = g.vineta; u.uColorVineta.value.fromArray(g.colorVineta);
    u.uGrano.value = r.grano ? g.grano : 0;
    u.uAberracion.value = r.aberracion ? Math.max(g.aberracion, 0.35) : 0;
    u.uAspecto.value = estado.ancho / Math.max(1, estado.alto); u.uRes.value.set(estado.ancho, estado.alto); u.uTiempo.value = estado.tiempo % 60;
    quad.material = mFinal; renderer.setRenderTarget(rt.ldr || estado.destino); quad.render(renderer);
    if (rt.ldr) { mBordes.uniforms.tColor.value = rt.ldr.texture; mBordes.uniforms.uPx.value.set(1 / estado.ancho, 1 / estado.alto); quad.material = mBordes; renderer.setRenderTarget(estado.destino); quad.render(renderer); }
  }
  function ver(tex, modo) { mCopia.uniforms.tColor.value = tex; mCopia.uniforms.uModo.value = modo; quad.material = mCopia; renderer.setRenderTarget(estado.destino); quad.render(renderer); }

  /* --- lo que va encima de la imagen ya terminada --- */
  // Los grupos de `scene.userData.encima` (los bocadillos de la tripulación) se dibujan los últimos, en el lienzo. El alisado de bordes se guía por el contraste, y
  // una letra pequeña es toda contraste: la emborronaba. Nada más llegar, cada grupo se dibuja tres veces aunque nadie hable (es transparente), para que su
  // sombreador se pida y se estrene durante la carga, y no cuando alguien abra la boca.
  const encima = [], veces = new WeakMap(), seVe = o => o.visible;
  function apartar() {
    encima.length = 0;
    for (const g of scene.userData.encima || []) {
      const n = veces.get(g) || 0; if (n < 3) veces.set(g, n + 1);
      if (g.visible && (n < 3 || g.children.some(seVe))) { encima.push(g); g.visible = false; }
    }
  }
  function pintarEncima() {
    renderer.autoClear = false; renderer.setRenderTarget(estado.destino);
    for (const g of encima) {
      const callados = g.children.some(seVe) ? [] : [...g.children]; for (const o of callados) o.visible = true;
      try { renderer.render(g, camera); } finally { for (const o of callados) o.visible = false; }
    }
  }

  /* --- frame --- */
  const _cc = new THREE.Color();
  function render() {
    const r = estado.r, xr = !!renderer.xr?.isPresenting, hdr = !xr && hdrPosible && r.hdr;
    const prevRT = renderer.getRenderTarget(), prevAuto = renderer.autoClear, prevAlpha = renderer.getClearAlpha(), autoMat = scene.matrixWorldAutoUpdate, exp = renderer.toneMappingExposure;
    renderer.getClearColor(_cc);
    try {
      scene.updateMatrixWorld();
      if (camera.parent === null && camera.matrixWorldAutoUpdate) camera.updateMatrixWorld();
      scene.matrixWorldAutoUpdate = false;                 // ya está al día: no se recorre otra vez en cada pase
      for (const s of sistemas) s.antesDeRender?.(renderer, scene, camera, api, { hdr, xr });
      renderer.autoClear = true;
      if (!hdr) {
        // la exposición de cada sala también vale sin postproceso; la gradación la ponen los materiales (rectaDeColor)
        renderer.toneMappingExposure = estado.exposicionBase * actual.exposicion;
        renderer.setRenderTarget(xr ? prevRT : estado.destino);
        renderer.render(scene, camera);
        return;
      }
      const conAire = asegurarObjetivos();
      apartar(); renderer.setRenderTarget(rt.hdr);
      try { renderer.render(scene, camera); } finally { for (const g of encima) g.visible = true; }
      const tAire = conAire ? aire.pasar(camera, { pasos: r.pasosVolumen, densidad: actual.aire.densidad * (r.fuerzaAire ?? 1), haz: actual.aire.haz, sol: actual.aire.sol, tiempo: estado.tiempo }) : null;
      mComp.uniforms.tColor.value = rt.hdr.texture; mComp.uniforms.tAire.value = tAire; mComp.uniforms.uAire.value = tAire ? 1 : 0;
      quad.material = mComp; renderer.setRenderTarget(rt.comp); quad.render(renderer);
      const fuente = rt.comp.texture;
      const texBloom = r.bloom && rt.mips.length ? pasarBloom(fuente) : null;
      const v = estado.vista !== 'final' && opts.vistas?.(estado.vista);
      if (estado.vista === 'bloom' && texBloom) ver(texBloom, 2);
      else if (estado.vista === 'aire' && tAire) ver(tAire, 4);
      else if (v) ver(v.tex, v.modo ?? 0);
      else { salida(fuente, texBloom); if (encima.length) pintarEncima(); }
    } finally {
      scene.matrixWorldAutoUpdate = autoMat; renderer.toneMappingExposure = exp; renderer.autoClear = prevAuto; renderer.setClearColor(_cc, prevAlpha); renderer.setRenderTarget(prevRT);
    }
  }

  /* --- actualización por frame: tiempo, perfiles de sala, sistemas --- */
  function update(dt = 1 / 60) {
    dt = Math.min(Math.max(dt || 0, 0), 0.1); estado.tiempo += dt; U.uTiempo.value = estado.tiempo;
    mezclarPerfil(actual, objetivo, 1 - Math.exp(-dt / 0.55));
    for (const s of sistemas) { try { s.actualizar?.(estado.tiempo, dt, camera, api); } catch (e) { console.warn('[iluminación] sistema desactivado:', e); sistemas.delete(s); } }
  }
  function aplicarNivel() {
    estado.r = { ...RASGOS[estado.n], ...estado.overrides }; U.uNivel.value = estado.n;
    if (!estado.r.hdr) { liberar('hdr'); liberar('comp'); liberar('ldr'); for (const m of rt.mips) m.dispose(); rt.mips.length = 0; estado.ancho = 0; aire?.soltar(); }
    for (const s of sistemas) { try { s.setNivel?.(estado.n, estado.r); } catch (e) { console.warn('[iluminación]', e); } }
  }
  aplicarNivel();

  const api = {
    renderer, scene, camera, perfiles,
    /** Avanza el tiempo y las transiciones (dt en segundos). */
    update,
    /** Pinta un frame. */
    render,
    /** update(dt) + render(): lo que hay que llamar desde el bucle de la app. */
    frame(dt) { update(dt); render(); },
    /** Nivel de calidad actual (0..3). */
    get nivel() { return estado.n; },
    /** Rasgos efectivos (nivel + ajustes manuales). */
    get rasgos() { return { ...estado.r }; },
    /** Cambia el nivel: 'bajo' | 'medio' | 'alto' | 'ultra' (o baja/media/alta, o 0..3). */
    setNivel(t) { const n = aNivel(t, estado.n); if (n === estado.n) return n; estado.n = n; aplicarNivel(); return n; },
    /** Ajustes manuales encima del nivel, p. ej. { bloom: false, ao: false, gradacion: false }. null quita uno. Con `n` cambia además de nivel. */
    set(cambios = {}, n = estado.n) {
      let hay = n !== estado.n; estado.n = n;
      for (const k in cambios) { const v = cambios[k]; if (v === null || v === undefined) { if (k in estado.overrides) { delete estado.overrides[k]; hay = true; } } else if (estado.overrides[k] !== v) { estado.overrides[k] = v; hay = true; } }
      if (hay) aplicarNivel();
    },
    /** Perfil de sala (exposición, rebote, bloom, aire, oclusión, gradación) con transición suave. */
    setSala(id, inmediato = false) { objetivo = clonarPerfil(perfiles[id] || perfiles.defecto, gradForzada); if (inmediato) mezclarPerfil(actual, objetivo, 1); estado.sala = id; },
    get sala() { return estado.sala; },
    /** Fuerza un preset de gradación para todas las salas (null vuelve al de cada sala). */
    setGradacion(g, inmediato = false) { gradForzada = g; api.setSala(estado.sala, inmediato); },
    /** Perfil arbitrario (mismo formato que PERFILES_SALA). */
    setPerfil(p, inmediato = false) { objetivo = clonarPerfil(P(p), gradForzada); if (inmediato) mezclarPerfil(actual, objetivo, 1); },
    /** Perfil interpolado en este momento (lectura). */
    get perfilActual() { return actual; },
    /** Registra un sistema { antesDeRender?(renderer, scene, camera, pipeline, { hdr, xr }), actualizar?(t, dt, camera, pipeline), setNivel?(n, rasgos), dispose?() }. */
    registrar(s) { sistemas.add(s); try { s.setNivel?.(estado.n, estado.r); } catch (e) { console.warn(e); } return () => sistemas.delete(s); },
    quitar(s) { sistemas.delete(s); },
    /** Pase de aire (ver volumetricos.js: crearAire). */
    setAire(a) { aire?.dispose?.(); aire = a; },
    /** Destino del frame: null = pantalla (respeta el scissor del renderer). */
    setDestino(d) { estado.destino = d; },
    /** Vista de depuración: 'final' | 'bloom' | 'aire' | 'ao' | 'profundidad' | 'suelo' | 'fotos' | 'sombras'. */
    setVista(v) { estado.vista = v || 'final'; },
    /** Exposición base (multiplica la del perfil). */
    setExposicionBase(e) { estado.exposicionBase = e; },
    /** Búfer HDR principal (lo crea si hace falta): sirve para compilar por adelantado. */
    objetivoHDR() { if (!rt.hdr) { if (estado.r.hdr) asegurarObjetivos(); else { rt.hdr = new THREE.WebGLRenderTarget(4, 4, { ...rtOpts, depthBuffer: true }); estado.ancho = 0; } } return rt.hdr; },
    /** Materiales de los pases de imagen (ver pipeline.internos). */
    propios() {
      const r = estado.r; if (!r.hdr || !hdrPosible) return [];
      const im = [mComp, ...(r.bloom ? [mBaja, mSube] : []), ...(r.volumetricos === 'completo' ? aire?.internos || [] : []), ...(r.bordes ? [mFinal] : [])];
      return [...im.map(material => ({ material, tipo: 'imagen' })), { material: r.bordes ? mBordes : mFinal, tipo: estado.destino ? 'imagen' : 'pantalla' }];
    },
    get objetivos() { return rt; }, get hdrPosible() { return hdrPosible; }, get tiempo() { return estado.tiempo; },
    dispose() {
      for (const s of sistemas) { try { s.dispose?.(); } catch (e) { console.warn(e); } } sistemas.clear();
      liberar('hdr'); liberar('comp'); liberar('ldr'); for (const m of rt.mips) m.dispose(); rt.mips.length = 0;
      aire?.dispose?.(); aire = null; for (const m of [mComp, mBaja, mSube, mFinal, mBordes, mCopia]) m.dispose(); quad.dispose();
    },
  };
  return api;
}
