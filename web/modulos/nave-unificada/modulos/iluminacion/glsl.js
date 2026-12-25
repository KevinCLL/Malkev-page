// glsl.js · código GLSL común del motor de luz.
//
// COMUN sirve tanto en los materiales de la escena como en los pases a pantalla completa (sondas, bruma…):
// sabe en qué sala está un punto, qué luces le llegan (sin atravesar muros y contando las puertas) y cuánta
// luz rebotada hay. MAT_* son las piezas que motor.js inserta en los materiales de Three.
// Pensado para el compilador de Windows (ANGLE/Direct3D), que copia cada función en cada sitio donde se la llama y tarda en
// proporción a lo que sale: una sola llamada dentro de un bucle en vez de dos sueltas, cuentas de tres en tres en un vec3 y
// bucles que empiezan en uIlumCero (vale 0, pero él no lo sabe y no los despliega). Nunca se escribe en un vector con índice
// variable, y dentro de los bucles sólo se lee con texelFetch o textureLod (nada de derivadas).

/**
 * Píxeles rotos (NaN o infinito). Uno solo, lo pinte el módulo que lo pinte, se reparte con el resplandor y con los mipmaps
 * hasta un cuadrado negro de cientos de píxeles. Se reconocen por sus bits: comparar o hacer min/max con un NaN da una cosa
 * distinta en cada tarjeta. Va delante de cualquier paso que reparta un píxel entre sus vecinos.
 */
export const ROTO = /* glsl */`
bool ilumRoto( const in vec3 c ) { return any( equal( floatBitsToUint( c ) & uvec3( 0x7f800000u ), uvec3( 0x7f800000u ) ) ); }
`;
export const SANO = ROTO + /* glsl */`
vec3 ilumTope( const in vec3 c, const in float tope ) { vec3 v = max( c, vec3( 0.0 ) ); float m = max( v.r, max( v.g, v.b ) ); return m > tope ? v * ( tope / m ) : v; }
// el texel t con el brillo recortado sin cambiarle el tono; si está roto, la media de los sanos que lo rodean
vec3 ilumSano( sampler2D s, const in ivec2 t, const in float tope ) {
	vec3 c = texelFetch( s, t, 0 ).rgb;
	if ( ilumRoto( c ) ) {
		float n = 0.0; ivec2 m = textureSize( s, 0 ) - 1; c = vec3( 0.0 );
		for ( int i = 0; i < 9; i ++ ) { vec3 v = texelFetch( s, clamp( t + ivec2( i % 3, i / 3 ) - 1, ivec2( 0 ), m ), 0 ).rgb; if ( ! ilumRoto( v ) ) { c += ilumTope( v, tope ); n += 1.0; } }
		c /= max( n, 1.0 );
	}
	return ilumTope( c, tope );
}
`;

/** Uniformes y funciones que necesita cualquier shader que use el motor. */
export const COMUN = /* glsl */`
precision highp sampler2DArray;
precision highp sampler3D;
uniform sampler2D uLuz;          // datos de luces, salas y sondas de reflejo (una fila cada una)
uniform sampler2DArray uVis;     // plano: sala, sonda y visibilidad de cada luz
uniform sampler3D uGI;           // luz rebotada: armónicos L1 de R, G, B, validez y versión compacta (luminancia L1, color)
uniform vec4 uPlano;             // 1/ancho, 1/fondo, altura de techo, medio grosor de muro
uniform vec4 uRejilla;           // columnas, filas, alturas de sonda, intensidad del rebote
uniform vec4 uTamVis;            // ancho, fondo (texeles), fila de salas, fila de sondas
uniform vec3 uOrigen;            // esquina del plano en el mundo
uniform vec4 uSol;               // color·intensidad, activo
uniform vec3 uSolDir;            // hacia el sol
uniform int uIlumCero;           // siempre 0
vec4 ilumEje( const in int i ) { return vec4( equal( ivec4( i ), ivec4( 0, 1, 2, 3 ) ) ); }     // máscara de la componente i

int ilumSala( const in vec3 q ) {
	vec2 u = q.xz * uPlano.xy;
	if ( u.x < 0.0 || u.y < 0.0 || u.x >= 1.0 || u.y >= 1.0 || q.y < -0.4 || q.y > uPlano.z + 0.75 ) return 0;
	return int( texelFetch( uVis, ivec3( ivec2( u * uTamVis.xy ), 0 ), 0 ).r * 255.0 + 0.5 );
}
float ilumVis( const in float capa, const in vec3 q ) { return textureLod( uVis, vec3( q.xz * uPlano.xy, capa + 6.0 ), 0.0 ).r; }

// Sol por las ventanas y la claraboya, sin mapa de sombras: q en coordenadas del plano.
uniform vec4 uClara;             // claraboya: x0, z0, x1, z1 (0 si no hay)
float ilumSolPlano( const in vec3 q ) {
	vec2 u = q.xz * uPlano.xy;
	float bajo = textureLod( uVis, vec3( u, 2.0 ), 0.0 ).r * 3.4 - 0.2, alto = textureLod( uVis, vec3( u, 3.0 ), 0.0 ).r * 3.4 - 0.2;
	float s = smoothstep( bajo - 0.05, bajo + 0.05, q.y ) * ( 1.0 - smoothstep( alto - 0.05, alto + 0.05, q.y ) );
	if ( uClara.z > uClara.x && uSolDir.y > 0.01 && q.y < uPlano.z ) {
		vec2 a = q.xz + uSolDir.xz * ( uPlano.z - q.y ) / uSolDir.y, b = a + uSolDir.xz * 0.45 / uSolDir.y;
		vec2 m = min( min( a, b ) - uClara.xy, uClara.zw - max( a, b ) );
		s = max( s, smoothstep( -0.06, 0.06, min( m.x, m.y ) ) );
	}
	return s;
}

// Paso por las puertas de dos salas (las dos cuentas a la vez): abertura y dintel, porque el rayo tiene que pasar por debajo.
float ilumPuertas( const in int sp, const in int sl, const in vec3 p, const in vec3 l ) {
	if ( sp == sl ) return 1.0;
	vec4 d = texelFetch( uLuz, ivec2( 1, int( uTamVis.z ) + sp ), 0 ), e = texelFetch( uLuz, ivec2( 1, int( uTamVis.z ) + sl ), 0 );   // abierta, eje (0 x, 1 z), plano, dintel
	vec2 eje = step( 0.5, vec2( d.y, e.y ) ), a = mix( p.xx, p.zz, eje ), b = mix( l.xx, l.zz, eje ), pl = vec2( d.z, e.z ), din = vec2( d.w, e.w ), r = a - b;
	r = mix( r, vec2( 0.001 ), step( abs( r ), vec2( 0.001 ) ) );
	vec2 t = clamp( ( pl + uPlano.w * mix( vec2( -1.0 ), vec2( 1.0 ), step( pl, b ) ) - b ) / r, 0.0, 1.0 );
	vec2 k = clamp( ( din + 0.03 - mix( l.yy, p.yy, t ) ) / 0.17, 0.0, 1.0 );
	k = mix( vec2( d.x, e.x ) * k * k * ( 3.0 - 2.0 * k ), vec2( 1.0 ), step( din, vec2( 0.0 ) ) );
	return k.x * k.y;
}

// Luz i en el punto P (mundo). Q: el mismo punto separado de la superficie, en coordenadas del plano.
// extra = hueco de sombra, radio, escala especular, fuerza de la sombra
bool ilumLuz( const in int i, const in int sala, const in vec3 P, const in vec3 Q, out vec3 L, out float dist, out vec3 col, out vec4 extra ) {
	vec4 a = texelFetch( uLuz, ivec2( 0, i ), 0 );                         // posición, alcance
	vec4 b = texelFetch( uLuz, ivec2( 1, i ), 0 );                         // color·intensidad, caída
	vec4 c = texelFetch( uLuz, ivec2( 2, i ), 0 );                         // dirección, tipo (0 punto, 1 foco, 2 direccional, 3 panel)
	extra = texelFetch( uLuz, ivec2( 4, i ), 0 );
	col = b.rgb; dist = 1000.0; L = - c.xyz;
	if ( c.w > 1.5 && c.w < 2.5 ) return sala == 0;                         // los soles de otros módulos sólo alumbran fuera
	vec3 d = a.xyz - P; float d2 = dot( d, d ), r2 = a.w * a.w;
	if ( d2 >= r2 ) return false;
	dist = sqrt( d2 ); L = d / max( dist, 0.001 );
	float v = d2 / r2; v = 1.0 - v * v; v *= v / pow( max( dist, 0.15 ), b.w );
	vec4 e = texelFetch( uLuz, ivec2( 3, i ), 0 );                         // cos interior, cos exterior, capa de visibilidad, sala
	if ( c.w > 2.5 ) v *= max( 0.0, 0.34 + 0.74 * L.y );                   // panel de techo: alumbra hacia abajo
	else if ( c.w > 0.5 ) v *= smoothstep( e.y, e.x, dot( - L, c.xyz ) );
	int sl = int( e.w );
	if ( sl != sala ) {
		if ( e.z < 0.0 ) return false;
		v *= ilumVis( e.z, Q ) * ilumPuertas( sala, sl, P - uOrigen, a.xyz - uOrigen );
	}
	col *= v;
	return v > 0.00005;
}

// Luz rebotada: armónicos L1 (media y primer momento de la radiancia) interpolados entre sondas válidas.
float ilumGISH( const in vec3 q, out vec4 R, out vec4 G, out vec4 B ) {
	vec2 uv = q.xz * uPlano.xy;
	float ny = uRejilla.z, h = clamp( q.y / uPlano.z * ny - 0.5, 0.0, ny - 1.0 ) + 0.5, k = 1.0 / ( 6.0 * ny );
	float v = textureLod( uGI, vec3( uv, ( 3.0 * ny + h ) * k ), 0.0 ).r;
	if ( v < 0.004 ) { R = vec4( 0.0 ); G = R; B = R; return 0.0; }
	R = textureLod( uGI, vec3( uv, h * k ), 0.0 ) / v;
	G = textureLod( uGI, vec3( uv, ( ny + h ) * k ), 0.0 ) / v;
	B = textureLod( uGI, vec3( uv, ( 2.0 * ny + h ) * k ), 0.0 ) / v;
	return v;
}
// Lo mismo en dos lecturas, para los niveles bajo y medio: la dirección sale de la luminancia y el color va aparte.
float ilumGIC( const in vec3 q, out vec4 L, out vec3 C ) {
	vec2 uv = q.xz * uPlano.xy;
	float ny = uRejilla.z, h = clamp( q.y / uPlano.z * ny - 0.5, 0.0, ny - 1.0 ) + 0.5, k = 1.0 / ( 6.0 * ny );
	vec4 c = textureLod( uGI, vec3( uv, ( 5.0 * ny + h ) * k ), 0.0 );
	if ( c.a < 0.004 ) { L = vec4( 0.0 ); C = vec3( 0.0 ); return 0.0; }
	L = textureLod( uGI, vec3( uv, ( 4.0 * ny + h ) * k ), 0.0 ) / c.a; C = c.rgb / c.a;
	return c.a;
}
// Reconstrucción no lineal (Hazel, Geomerics): irradiancia/π que nunca se hace negativa ni pierde contraste.
float ilumGeo( const in vec4 s, const in vec3 n ) {
	float r0 = max( s.x, 0.000001 ), l1 = length( s.yzw ), r = min( l1 / r0, 0.98 );
	float q = 0.5 + 0.5 * dot( s.yzw, n ) / max( l1, 0.000001 );
	float p = 1.0 + 2.0 * r, a = ( 1.0 - r ) / ( 1.0 + r );
	return r0 * ( a + ( 1.0 - a ) * ( p + 1.0 ) * pow( max( q, 0.0001 ), p ) );
}
vec3 ilumIrr( const in vec4 R, const in vec4 G, const in vec4 B, const in vec3 n ) {     // ilumGeo de los tres colores a la vez
	vec3 r0 = max( vec3( R.x, G.x, B.x ), vec3( 0.000001 ) ), l1 = sqrt( vec3( dot( R.yzw, R.yzw ), dot( G.yzw, G.yzw ), dot( B.yzw, B.yzw ) ) ), r = min( l1 / r0, vec3( 0.98 ) );
	vec3 q = 0.5 + 0.5 * vec3( dot( R.yzw, n ), dot( G.yzw, n ), dot( B.yzw, n ) ) / max( l1, vec3( 0.000001 ) );
	vec3 p = 1.0 + 2.0 * r, a = ( 1.0 - r ) / ( 1.0 + r );
	return r0 * ( a + ( 1.0 - a ) * ( p + 1.0 ) * pow( max( q, vec3( 0.0001 ) ), p ) );
}
// Radiancia muy borrosa en una dirección (reflejos de materiales rugosos)
vec3 ilumRad( const in vec4 R, const in vec4 G, const in vec4 B, const in vec3 d, const in float nitidez ) {
	vec3 b = vec3( R.x, G.x, B.x ), l = vec3( dot( R.yzw, d ), dot( G.yzw, d ), dot( B.yzw, d ) );
	return max( b + 3.0 * nitidez * l, b * 0.08 );
}
// Media con los tres vecinos del bloque de 2×2: cuadruplica las muestras de cualquier cosa ruidosa sin leer más
// texturas. Sólo fuera de bucles y condiciones.
#define ILUM_QUAD( T ) T ilumQuad( const in T v0 ) { vec2 q = 1.0 - 2.0 * mod( floor( gl_FragCoord.xy ), 2.0 ); T v = v0 + dFdx( v0 ) * q.x * 0.5; return v + dFdy( v ) * q.y * 0.5; }
float ilumIGN( const in vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
vec2 ilumVogel( const in int i, const in float n, const in float giro ) {
	float r = sqrt( ( float( i ) + 0.5 ) / n ), a = float( i ) * 2.399963 + giro;
	return r * vec2( cos( a ), sin( a ) );
}
`;

/** Octaedro ↔ dirección (atlas de reflejos). */
export const OCTA = /* glsl */`
vec2 ilumOcta( vec3 d ) {
	d /= abs( d.x ) + abs( d.y ) + abs( d.z );
	vec2 o = d.y >= 0.0 ? d.xz : ( 1.0 - abs( d.zx ) ) * vec2( d.x >= 0.0 ? 1.0 : -1.0, d.z >= 0.0 ? 1.0 : -1.0 );
	return o * 0.5 + 0.5;
}
vec3 ilumDesOcta( vec2 u ) {
	u = u * 2.0 - 1.0;
	vec3 d = vec3( u.x, 1.0 - abs( u.x ) - abs( u.y ), u.y );
	if ( d.y < 0.0 ) d.xz = ( 1.0 - abs( d.zx ) ) * vec2( d.x >= 0.0 ? 1.0 : -1.0, d.z >= 0.0 ? 1.0 : -1.0 );
	return normalize( d );
}
`;

/** Atlas de reflejos: cada sonda ocupa 192×128: 128² (nítido) y una columna de 64, 32, 16 y 8. */
export const ATLAS_REFLEJO = /* glsl */`
uniform sampler2D uRefl;
uniform vec4 uReflPar;           // 1/ancho atlas, 1/alto atlas, listo, intensidad
`;

/** Sombras propias: atlas de profundidad con huecos en perspectiva (luces de techo) y uno ortográfico (sol). */
export const SOMBRAS = /* glsl */`
uniform highp sampler2D uSomb;
uniform mat4 uHuecoMat[ 5 ];     // 0..3 luces, 4 sol
uniform vec4 uHuecoRect[ 5 ];    // esquina y tamaño en uv del atlas
uniform vec4 uHuecoPar[ 5 ];     // cerca, lejos, tangente del semiángulo, tamaño del texel en uv local
uniform vec4 uSombPar;           // muestras, 1/ancho atlas, 1/alto atlas, activo
uniform vec4 uHuecoLuz;          // qué luz ocupa cada hueco (-1: ninguna)
float ilumProf( const in int h, const in vec2 u ) {
	vec4 r = uHuecoRect[ h ];
	return textureLod( uSomb, r.xy + clamp( u, 0.002, 0.998 ) * r.zw, 0.0 ).r;
}
// PCSS: busca lo que tapa, estima la penumbra con el tamaño real de la luz y filtra con un disco de Vogel girado por píxel.
// Las dos fases van en el mismo bucle y el sol es un hueco más: con una sola copia, Windows tarda la mitad en compilarlo.
// Huecos 0 a 3, lámparas en perspectiva; hueco 4, el sol, ortográfico y con la penumbra que crece al alejarse del marco.
float ilumSombra( const in int h, const in vec3 P, const in vec3 N, const in vec3 L, const in float radio, const in float ruido ) {
	bool sol = h > 3;
	vec4 par = uHuecoPar[ h ];                                      // lámpara: cerca, lejos, tangente del semiángulo, texel · sol: alto del encuadre, lejos, ancho, texel
	float dl = 1.0 - clamp( dot( N, L ), 0.0, 1.0 ), n = uSombPar.x, giro = ruido * 6.2831853;
	vec4 c = uHuecoMat[ h ] * vec4( P + N * ( ( sol ? 0.015 : 0.012 ) + 0.05 * dl ), 1.0 );
	vec3 q = c.xyz / c.w * 0.5 + 0.5;
	if ( c.w <= 0.0 || min( q.x, q.y ) <= 0.0 || max( max( q.x, q.y ), q.z ) >= 1.0 ) return sol ? 0.0 : 1.0;
	// profundidad en metros: a / ( lejos − d·b ) en una lámpara, d·lejos en el sol
	vec4 k = vec4( par.x * par.y, 0.0, par.y, par.x - par.y );
	vec2 esc = vec2( min( 0.10, 0.55 * radio / ( c.w * par.z ) ) );
	float zr = c.w, borde = 0.03, sesgo = 0.010 + 0.02 * dl, duro = 60.0, nb = floor( n * 0.5 ), nf = ceil( n );
	if ( sol ) { k = vec4( 0.0, par.y, 1.0, 0.0 ); esc = 0.17 / par.zx; zr = q.z * par.y; borde = 0.0008 * par.y; sesgo = borde; duro = 1e5; nb = 8.0; nf = ceil( clamp( n * 1.5, 8.0, 28.0 ) ); }
	float s = 0.0, m = 0.0, luz = 0.0, base = 0.0, num = nb;
	for ( int i = uIlumCero; i < 41; i ++ ) {
		float j = float( i ) - base;
		if ( j >= num ) {
			if ( base > 0.0 ) break;
			// casi todo está a plena luz o (con el sol) en plena sombra: sólo el borde merece todas las muestras
			if ( m < 0.5 ) { luz = nf; break; }
			if ( sol && m > 7.5 ) break;
			float zb = s / m;
			esc = sol ? esc * ( clamp( ( zr - zb ) * 0.022, 0.015, 0.16 ) / 0.17 ) : vec2( clamp( radio * ( zr - zb ) / zb / ( 2.0 * zr * par.z ), 1.5 * par.w, esc.x ) );
			base = nb; num = nf; j = 0.0;
		}
		float t = ( j + 0.5 ) / num, r = sqrt( t ), a = j * 2.399963 + giro;
		// al buscar, las primeras van hacia el centro: repartidas por igual, la más cercana caía a 7 cm y un dedo a la sombra del de al lado salía con grano
		if ( base == 0.0 && ! sol ) r *= min( 1.0, 3.3 * t );
		float d = ilumProf( h, q.xy + r * vec2( cos( a ), sin( a ) ) * esc ), z = ( k.x + k.y * d ) / ( k.z + k.w * d );
		if ( base > 0.0 ) luz += clamp( ( z - zr + sesgo ) * duro + 1.0, 0.0, 1.0 );
		else if ( z < zr - borde ) { s += z; m += 1.0; }
	}
	return luz / nf;
}
`;
