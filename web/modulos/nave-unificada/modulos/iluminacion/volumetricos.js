//# allFunctionsCalledOnLoad
// volumetricos.js · el aire de la nave.
//
// - crearAire(): niebla ligerísima que se recorre a media resolución. Cada paso pregunta al motor qué luces
//   llegan ahí (con sus muros, puertas y sombras) y si entra el sol: de ahí salen los haces bajo las lámparas
//   y los rayos que cruzan el puente desde los ventanales.
// - holograma(): proyección volumétrica de un planeta (superficie de puntos, atmósfera, órbitas y haz de la mesa).
// - polvo(): motas que sólo se ven cuando cruzan un haz.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { COMUN, SOMBRAS } from './glsl.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const RUIDO = /* glsl */`
float vHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float vRuido( vec3 x ) {
	vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( mix( vHash( i ), vHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( vHash( i + vec3( 0, 1, 0 ) ), vHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
		mix( mix( vHash( i + vec3( 0, 0, 1 ) ), vHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( vHash( i + vec3( 0, 1, 1 ) ), vHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}`;

export function crearAire(renderer, motor) {
  const U = motor.U, quad = new FullScreenQuad(null);
  let a = null, b = null, w = 0, h = 0;
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { ...U, tProf: { value: null }, uCam: { value: new THREE.Vector4() }, uTan: { value: new THREE.Vector2() }, uMundo: { value: new THREE.Matrix4() }, uPasos: { value: 20 }, uDensidad: { value: 0.03 }, uTiempo: { value: 0 }, uHaz: { value: 1 }, uHazSol: { value: 1 } },
    fragmentShader: COMUN + SOMBRAS + RUIDO + /* glsl */`
uniform highp sampler2D tProf; uniform vec4 uCam; uniform vec2 uTan; uniform mat4 uMundo; uniform int uPasos; uniform float uDensidad; uniform float uTiempo; uniform float uHaz; uniform float uHazSol;
varying vec2 vUv;
float fase( const in float c, const in float g ) { float g2 = g * g; return 0.0795775 * ( 1.0 - g2 ) / pow( 1.0 + g2 - 2.0 * g * c, 1.5 ); }
float cruda( const in int hu, const in vec3 P ) {
	vec4 c = uHuecoMat[ hu ] * vec4( P, 1.0 ); if ( hu < 4 && c.w <= 0.0 ) return 1.0;
	vec3 q = c.xyz / c.w * 0.5 + 0.5; if ( q.x <= 0.0 || q.y <= 0.0 || q.x >= 1.0 || q.y >= 1.0 || q.z >= 1.0 ) return hu < 4 ? 1.0 : 0.0;
	return step( q.z - ( hu < 4 ? 0.0004 : 0.0008 ), ilumProf( hu, q.xy ) );
}
void main() {
	float d = textureLod( tProf, vUv, 0.0 ).r, z = uCam.x * uCam.y / ( uCam.y - d * ( uCam.y - uCam.x ) );
	vec3 ro = uMundo[ 3 ].xyz, rd = mat3( uMundo ) * vec3( ( vUv * 2.0 - 1.0 ) * uTan, - 1.0 );
	float l = length( rd ), tm = min( z, 30.0 / l ); vec3 dir = rd / l;
	float dt = tm / float( uPasos ), ruido = ilumIGN( gl_FragCoord.xy );
	vec3 suma = vec3( 0.0 ); float T = 1.0;
	for ( int i = 0; i < 48; i ++ ) {
		if ( i >= uPasos ) break;
		vec3 P = ro + rd * ( ( float( i ) + ruido ) * dt ), q = P - uOrigen;
		int sala = ilumSala( q ); if ( sala == 0 || q.y > uPlano.z ) continue;
		vec4 cab = texelFetch( uLuz, ivec2( 0, int( uTamVis.z ) + sala ), 0 );
		vec3 li = vec3( 0.0 ); vec4 R, G, B;
		if ( ilumGISH( q, R, G, B ) > 0.0 ) li = vec3( R.x, G.x, B.x ) * 0.35;
		int nl = min( int( cab.x ), 6 );
		for ( int k = 0; k < 6; k ++ ) {
			if ( k >= nl ) break;
			int e = int( texelFetch( uLuz, ivec2( 2 + k / 4, int( uTamVis.z ) + sala ), 0 )[ k % 4 ] );
			vec3 L, c; float dist; vec4 ex;
			if ( ! ilumLuz( e, sala, P, q, L, dist, c, ex ) ) continue;
			if ( ex.x > -0.5 && ex.w > 0.5 && uSombPar.w > 0.5 ) c *= cruda( int( ex.x + 0.5 ), P );
			if ( ex.y > 0.3 ) { float s = max( L.y, 0.0 ); c *= 0.25 + uHaz * 2.2 * pow( s, 5.0 ); }        // las lámparas de techo dibujan un haz
			li += c * fase( dot( dir, L ), 0.35 ) * min( 1.0, dist * dist * 2.0 );
		}
		if ( uSol.w > 0.0 && cab.y > 0.0 ) {
			float s = int( uSombPar.w ) - 2 == sala ? cruda( 4, P ) : ilumSolPlano( q );
			if ( s > 0.0 ) li += uSol.rgb * s * fase( dot( dir, uSolDir ), 0.42 ) * uHazSol;
		}
		float den = uDensidad * ( 0.55 + 0.9 * vRuido( P * 1.3 + vec3( uTiempo * 0.05, uTiempo * -0.02, uTiempo * 0.035 ) ) ), op = den * dt * l;
		suma += T * li * op; T *= exp( - op * 0.6 );
	}
	gl_FragColor = vec4( suma, T );
}` });
  const suave = new THREE.ShaderMaterial({
    vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tA: { value: null }, tProf: { value: null }, uCam: m.uniforms.uCam },
    fragmentShader: /* glsl */`
uniform highp sampler2D tA; uniform highp sampler2D tProf; uniform vec4 uCam;
float zl( ivec2 c ) { float d = texelFetch( tProf, c, 0 ).r; return uCam.x * uCam.y / ( uCam.y - d * ( uCam.y - uCam.x ) ); }
void main() {
	ivec2 c = ivec2( gl_FragCoord.xy ), t = textureSize( tA, 0 ) - 1; float z = zl( c ), w = 0.0; vec4 s = vec4( 0.0 );
	for ( int y = -2; y <= 2; y ++ ) for ( int x = -2; x <= 2; x ++ ) {
		ivec2 p = clamp( c + ivec2( x, y ), ivec2( 0 ), t ); float k = exp( - abs( zl( p ) - z ) / ( 0.08 * z + 0.05 ) ) * ( 1.0 - 0.12 * float( abs( x ) + abs( y ) ) );
		s += texelFetch( tA, p, 0 ) * k; w += k;
	}
	gl_FragColor = s / max( w, 0.0001 );
}` });
  function medir(W, H) {
    if (a && w === W && h === H) return; w = W; h = H; a?.dispose(); b?.dispose();
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    a = new THREE.WebGLRenderTarget(w, h, o); b = new THREE.WebGLRenderTarget(w, h, o);
  }
  return {
    /** Recorre el aire y devuelve la textura (rgb = luz dispersada, a = transmitancia) a la resolución de la profundidad. */
    pasar(camera, { pasos = 20, densidad = .03, tiempo = 0, haz = 1, sol = 1 } = {}) {
      const p = motor.pantalla; if (!p.profundidad || densidad <= 0) return null;
      medir(p.ancho, p.alto);
      const u = m.uniforms, e = camera.projectionMatrix.elements, rt = renderer.getRenderTarget(), auto = renderer.autoClear;
      u.tProf.value = p.profundidad; u.uCam.value.set(camera.near, camera.far, 0, 0); u.uTan.value.set(1 / e[0], 1 / e[5]); u.uMundo.value.copy(camera.matrixWorld);
      u.uPasos.value = pasos; u.uDensidad.value = densidad; u.uTiempo.value = tiempo; u.uHaz.value = haz; u.uHazSol.value = sol;
      renderer.autoClear = false;
      quad.material = m; renderer.setRenderTarget(a); quad.render(renderer);
      suave.uniforms.tA.value = a.texture; suave.uniforms.tProf.value = p.profundidad; quad.material = suave; renderer.setRenderTarget(b); quad.render(renderer);
      renderer.setRenderTarget(rt); renderer.autoClear = auto;
      return b.texture;
    },
    soltar() { a?.dispose(); b?.dispose(); a = b = null; },
    internos: [m, suave],
    dispose() { a?.dispose(); b?.dispose(); m.dispose(); suave.dispose(); quad.dispose(); a = b = null; },
  };
}

/* ------------------------------------------------------------------ */
/* Holograma                                                           */
/* ------------------------------------------------------------------ */
/**
 * Planeta holográfico volumétrico. Devuelve un THREE.Group con update(t, dt).
 * @param {object} o { radio = .42, color, color2, haz = altura del cono de proyección bajo el planeta, intensidad }
 */
export function holograma({ radio = .42, color = 0x8f7bff, color2 = 0x7fd6ff, haz = .62, intensidad = 1, semilla = 3.7 } = {}) {
  const g = new THREE.Group(), u = { uT: { value: 0 }, uC: { value: new THREE.Color(color) }, uC2: { value: new THREE.Color(color2) }, uI: { value: intensidad }, uR: { value: radio }, uS: { value: semilla }, uH: { value: haz } };
  const base = { uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
  const esfera = new THREE.Mesh(new THREE.SphereGeometry(radio * 1.3, 48, 32), new THREE.ShaderMaterial({
    ...base, side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; varying vec3 vO; void main() { vP = position; vO = ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: RUIDO + /* glsl */`
uniform float uT; uniform vec3 uC; uniform vec3 uC2; uniform float uI; uniform float uR; uniform float uS; varying vec3 vP; varying vec3 vO;
float fbm( vec3 p ) { return vRuido( p ) * 0.5 + vRuido( p * 2.03 + 7.1 ) * 0.25 + vRuido( p * 4.01 + 3.3 ) * 0.125 + vRuido( p * 8.1 ) * 0.0625; }
// tierra y retícula en un punto de la corteza
vec2 cara( vec3 q, mat2 g ) {
	q.xz = g * q.xz; q = normalize( q ); float lat = asin( clamp( q.y, -1.0, 1.0 ) ), lon = atan( q.z, q.x );
	return vec2( smoothstep( 0.44, 0.52, fbm( q * 2.1 + uS ) ), max( smoothstep( 0.965, 1.0, abs( cos( lat * 9.0 ) ) ), smoothstep( 0.975, 1.0, abs( cos( lon * 9.0 ) ) ) * step( abs( lat ), 1.35 ) ) );
}
// La luz que se acumula al atravesar el planeta sale de una fórmula, sin recorrer el rayo a pasos: la corteza (una capa
// fina que brilla), la atmósfera que se apaga hacia fuera y el núcleo. Hacia el borde el rayo la cruza de lado y brilla más.
void main() {
	vec3 d = normalize( vP - vO ), o = vO / uR; float tm = - dot( o, d ), rm2 = max( dot( o, o ) - tm * tm, 0.0 ), rm = sqrt( rm2 );
	if ( rm > 1.3 ) discard;
	float ct = sqrt( max( 1.0 - rm2, 0.0 ) ), fuera = max( rm - 1.0, 0.0 ), giro = uT * 0.12; mat2 g = mat2( cos( giro ), sin( giro ), - sin( giro ), cos( giro ) );
	float cor = 0.0435 / sqrt( ct * ct + 0.055 ) * exp( - 46.0 * fuera ), aire = 0.0873 / sqrt( ct * ct + 0.0534 ) * exp( - 11.0 * fuera ) * ( 1.0 - smoothstep( 1.1, 1.3, rm ) );
	float da = step( 0.0, tm - ct ), db = step( 0.0, tm + ct );                                  // la cara que queda detrás de la cámara no cuenta
	vec2 A = cara( o + d * ( tm - ct ), g ) * da, B = cara( o + d * ( tm + ct ), g ) * db;
	vec3 s = uC2 * cor * 1.9 * ( A.x + B.x ) + uC * cor * ( 0.22 * ( da + db ) + 0.85 * ( A.y + B.y ) );
	s += uC * 0.42 * aire * ( da + db ) + mix( uC, uC2, 0.4 ) * 0.0616 * exp( - 2.28 * rm );
	float linea = 0.82 + 0.18 * sin( ( vP.y + uT * 0.05 ) * 420.0 ), parpadeo = 0.94 + 0.06 * sin( uT * 23.0 ) * sin( uT * 7.3 );
	gl_FragColor = vec4( s * 3.4 * linea * parpadeo * uI, 1.0 );
}` }));
  g.add(esfera);
  const anillo = (r, inc, ancho, c) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - ancho, r + ancho, 96), new THREE.ShaderMaterial({ ...base, side: THREE.DoubleSide, uniforms: { ...u, uCA: { value: new THREE.Color(c) } }, vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'uniform float uT; uniform float uI; uniform vec3 uCA; varying vec3 vP; void main() { float a = atan( vP.y, vP.x ), t = 0.35 + 0.65 * step( 0.35, fract( a * 7.6394 ) ); float cab = pow( fract( a / 6.2831853 - uT * 0.06 ), 6.0 ); gl_FragColor = vec4( uCA * ( 0.55 * t + 2.4 * cab ) * uI, 1.0 ); }' })); m.rotation.x = -Math.PI / 2 + inc; g.add(m); return m; };
  anillo(radio * 1.62, .32, radio * .010, color2); anillo(radio * 1.95, -.18, radio * .007, color);
  const luna = new THREE.Mesh(new THREE.SphereGeometry(radio * .09, 16, 12), new THREE.ShaderMaterial({ ...base, vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 p = modelViewMatrix * vec4( position, 1.0 ); vN = normalMatrix * normal; vV = - p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 uC2; uniform float uI; varying vec3 vN; varying vec3 vV; void main() { float f = 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) ); gl_FragColor = vec4( uC2 * ( 0.35 + 1.5 * f * f ) * uI, 1.0 ); }' })); g.add(luna);
  if (haz > 0) {
    // con multimuestreo, vUv se sale de 0 a 1 en los bordes: sin el clamp, pow da NaN en una tarjeta de verdad
    const cono = new THREE.Mesh(new THREE.CylinderGeometry(radio * 1.05, radio * .5, haz, 48, 1, true), new THREE.ShaderMaterial({ ...base, side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4( position, 1.0 ); vN = normalMatrix * normal; vV = - p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 uC; uniform float uI; uniform float uT; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { float f = abs( dot( normalize( vN ), normalize( vV ) ) ); float r = 0.7 + 0.3 * sin( vUv.x * 150.0 + sin( uT * 0.7 ) * 2.0 ); gl_FragColor = vec4( uC * 0.34 * pow( clamp( 1.0 - vUv.y, 0.0, 1.0 ), 1.6 ) * f * f * r * uI, 1.0 ); }' }));
    cono.position.y = -radio * .55 - haz / 2; g.add(cono);
  }
  g.traverse(o => { o.userData.ilumIgnorar = true; o.renderOrder = 4; });
  g.uniforms = u;
  g.update = (t) => { u.uT.value = t; const a = t * .35; luna.position.set(Math.cos(a) * radio * 1.62, Math.sin(a) * Math.sin(.32) * radio * 1.62, Math.sin(a) * Math.cos(.32) * radio * 1.62); };
  g.dispose = () => g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  return g;
}

/* ------------------------------------------------------------------ */
/* Polvo en suspensión                                                 */
/* ------------------------------------------------------------------ */
/** Motas alrededor de la cámara, iluminadas por el motor en el vértice. Devuelve THREE.Points con update(t, camera). */
export function polvo(motor, { cantidad = 700, radio = 5 } = {}) {
  const p = new Float32Array(cantidad * 3); for (let i = 0; i < p.length; i++) p[i] = Math.random();
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const u = { ...motor.U, uCentro: { value: new THREE.Vector3() }, uT: { value: 0 }, uRad: { value: radio }, uEsc: { value: 500 } };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: COMUN + /* glsl */`
uniform vec3 uCentro; uniform float uT; uniform float uRad; uniform float uEsc; varying vec3 vC;
void main() {
	vec3 lado = vec3( uRad * 2.0, 3.0, uRad * 2.0 ), v = ( fract( position.zxy * 7.3 ) - 0.5 ) * 0.10;
	vec3 q = position * lado + v * uT + 0.12 * vec3( sin( uT * 0.21 + position.y * 40.0 ), sin( uT * 0.17 + position.x * 50.0 ), cos( uT * 0.19 + position.z * 45.0 ) );
	vec3 c = uCentro - uOrigen, P = vec3( c.x - uRad + mod( q.x - c.x + uRad, lado.x ), mod( q.y, 3.0 ), c.z - uRad + mod( q.z - c.z + uRad, lado.z ) );
	vC = vec3( 0.0 ); int sala = ilumSala( P );
	if ( sala > 0 ) {
		int f = int( uTamVis.z ) + sala, n = min( int( texelFetch( uLuz, ivec2( 0, f ), 0 ).x ), 5 );
		for ( int k = 0; k < 5; k ++ ) { if ( k >= n ) break; vec3 L, e; float d; vec4 x; if ( ilumLuz( int( texelFetch( uLuz, ivec2( 2 + k / 4, f ), 0 )[ k % 4 ] ), sala, P + uOrigen, P, L, d, e, x ) ) vC += e * ( x.y > 0.3 ? 0.15 + 1.6 * pow( max( L.y, 0.0 ), 5.0 ) : 0.6 ); }
		if ( uSol.w > 0.0 ) vC += uSol.rgb * ilumSolPlano( P );
	}
	vec4 mv = viewMatrix * vec4( P + uOrigen, 1.0 );
	float cerca = smoothstep( 0.25, 0.9, - mv.z ) * smoothstep( uRad, uRad * 0.6, length( P - c ) );
	vC *= 0.16 * cerca * ( 0.6 + 0.4 * sin( uT * ( 1.0 + position.x * 2.0 ) + position.z * 60.0 ) );
	gl_PointSize = clamp( uEsc * ( 0.003 + 0.004 * position.y ) / - mv.z, 1.0, 9.0 );
	gl_Position = dot( vC, vec3( 1.0 ) ) < 0.002 ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * mv;
}`,
    fragmentShader: 'varying vec3 vC; void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0; gl_FragColor = vec4( vC * smoothstep( 1.0, 0.0, r ), 1.0 ); }',
  }));
  pts.frustumCulled = false; pts.userData.ilumIgnorar = true; pts.renderOrder = 5; pts.name = 'ilum.polvo';
  pts.update = (t, camera, alto = 900) => { u.uT.value = t; u.uCentro.value.setFromMatrixPosition(camera.matrixWorld); u.uEsc.value = alto * .5 * camera.projectionMatrix.elements[5]; };
  pts.dispose = () => { geo.dispose(); pts.material.dispose(); };
  return pts;
}

export const volumetricos = { crearAire, holograma, polvo };
