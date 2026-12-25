//# allFunctionsCalledOnLoad
// pantalla.js · lo que el motor sabe de la imagen antes de pintarla: profundidad a media resolución y,
// a partir de ella, oclusión ambiental GTAO. Los materiales leen esta oclusión y la aplican sólo a la luz
// indirecta (la directa ya trae sus sombras), que es lo que hace que los rincones y las juntas pesen.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CAPAS } from './parches.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';

export function crearPantalla(renderer, scene, U) {
  let rtProf = null, rtAO = null, rtAO2 = null, w = 0, h = 0;
  const quad = new FullScreenQuad(null), cam = new THREE.PerspectiveCamera();
  cam.matrixAutoUpdate = false; cam.matrixWorldAutoUpdate = false;
  const matProf = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }); matProf.userData.ilumIgnorar = true;
  const com = { tProf: { value: null }, uCam: { value: new THREE.Vector4() }, uTan: { value: new THREE.Vector2() }, uTex: { value: new THREE.Vector2() } };
  const LEER = /* glsl */`
uniform highp sampler2D tProf; uniform vec4 uCam; uniform vec2 uTan; uniform vec2 uTex; varying vec2 vUv;
float zLin( const in vec2 u ) { float d = textureLod( tProf, u, 0.0 ).r; return uCam.x * uCam.y / ( uCam.y - d * ( uCam.y - uCam.x ) ); }
vec3 pos( const in vec2 u, const in float z ) { return vec3( ( u * 2.0 - 1.0 ) * uTan * z, - z ); }
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }`;
  const mGTAO = new THREE.ShaderMaterial({
    vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { ...com, uRadio: { value: .8 }, uCortes: { value: 2 }, uPasos: { value: 4 } },
    fragmentShader: LEER + /* glsl */`
uniform float uRadio; uniform int uCortes; uniform int uPasos;
void main() {
	float z = zLin( vUv );
	if ( z > 60.0 ) { gl_FragColor = vec4( 1.0, z, 0.0, 1.0 ); return; }
	vec3 P = pos( vUv, z ), V = normalize( - P );
	// normal desde la profundidad, eligiendo el lado sin salto
	float zl = zLin( vUv - vec2( uTex.x, 0.0 ) ), zr = zLin( vUv + vec2( uTex.x, 0.0 ) ), zb = zLin( vUv - vec2( 0.0, uTex.y ) ), zt = zLin( vUv + vec2( 0.0, uTex.y ) );
	vec3 dx = abs( zl - z ) < abs( zr - z ) ? P - pos( vUv - vec2( uTex.x, 0.0 ), zl ) : pos( vUv + vec2( uTex.x, 0.0 ), zr ) - P;
	vec3 dy = abs( zb - z ) < abs( zt - z ) ? P - pos( vUv - vec2( 0.0, uTex.y ), zb ) : pos( vUv + vec2( 0.0, uTex.y ), zt ) - P;
	vec3 N = normalize( cross( dx, dy ) );
	P += V * 0.004 * z;
	float ruido = ign( gl_FragCoord.xy ), ruido2 = fract( ruido * 7.31 + 0.37 );
	vec2 esc = min( uRadio / ( 2.0 * uTan * z ), vec2( 0.25 ) );
	float ao = 0.0;
	for ( int s = 0; s < 4; s ++ ) {
		if ( s >= uCortes ) break;
		float phi = ( float( s ) + ruido ) * 3.14159265 / float( uCortes );
		vec2 d = vec2( cos( phi ), sin( phi ) );
		vec3 dv = vec3( d, 0.0 ), orto = dv - dot( dv, V ) * V, eje = normalize( cross( orto, V ) );
		vec3 Np = N - eje * dot( N, eje ); float l = max( length( Np ), 0.0001 );
		float cosN = clamp( dot( Np, V ) / l, -1.0, 1.0 ), n = ( dot( orto, Np ) < 0.0 ? -1.0 : 1.0 ) * acos( cosN );
		float c1 = -1.0, c2 = -1.0;
		for ( int j = 0; j < 8; j ++ ) {
			if ( j >= uPasos ) break;
			float t = ( float( j ) + ruido2 ) / float( uPasos ); t *= t;
			vec2 o = d * esc * t + sign( d ) * uTex;
			vec3 a = pos( vUv - o, zLin( vUv - o ) ) - P, b = pos( vUv + o, zLin( vUv + o ) ) - P;
			float la = length( a ), lb = length( b );
			c1 = max( c1, mix( dot( a, V ) / la, -1.0, clamp( la * la / ( uRadio * uRadio ), 0.0, 1.0 ) ) );
			c2 = max( c2, mix( dot( b, V ) / lb, -1.0, clamp( lb * lb / ( uRadio * uRadio ), 0.0, 1.0 ) ) );
		}
		float h1 = n + max( - acos( min( c1, 1.0 ) ) - n, -1.5707963 ), h2 = n + min( acos( min( c2, 1.0 ) ) - n, 1.5707963 ), sn = sin( n );      // el redondeo puede pasar de 1
		ao += l * 0.25 * ( - cos( 2.0 * h1 - n ) + cosN + 2.0 * h1 * sn - cos( 2.0 * h2 - n ) + cosN + 2.0 * h2 * sn );
	}
	gl_FragColor = vec4( clamp( ao / float( uCortes ), 0.0, 1.0 ), z, 0.0, 1.0 );
}` });
  const mSuave = new THREE.ShaderMaterial({
    vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tAO: { value: null } },
    fragmentShader: /* glsl */`
uniform highp sampler2D tAO; varying vec2 vUv;
void main() {
	ivec2 c = ivec2( gl_FragCoord.xy ), t = textureSize( tAO, 0 ) - 1;
	vec2 o = texelFetch( tAO, c, 0 ).rg; float s = 0.0, w = 0.0;
	for ( int y = -2; y <= 1; y ++ ) for ( int x = -2; x <= 1; x ++ ) {
		vec2 q = texelFetch( tAO, clamp( c + ivec2( x, y ), ivec2( 0 ), t ), 0 ).rg;
		float k = max( 0.0, 1.0 - abs( q.g - o.g ) / ( 0.03 * o.g + 0.01 ) ) + 0.0001;
		s += q.r * k; w += k;
	}
	gl_FragColor = vec4( s / w, o.g, 0.0, 1.0 );
}` });

  function medir(W, H, factor) {
    const nw = Math.max(2, Math.round(W * factor)), nh = Math.max(2, Math.round(H * factor));
    if (rtProf && nw === w && nh === h) return;
    w = nw; h = nh; soltar();
    rtProf = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    rtProf.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); rtProf.depthTexture.minFilter = rtProf.depthTexture.magFilter = THREE.NearestFilter;
    const o = { type: THREE.HalfFloatType, format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false };
    rtAO = new THREE.WebGLRenderTarget(w, h, o); rtAO2 = new THREE.WebGLRenderTarget(w, h, o);
  }
  function soltar() { rtProf?.dispose(); rtAO?.dispose(); rtAO2?.dispose(); rtProf = rtAO = rtAO2 = null; }

  /** Pinta la profundidad de lo opaco y calcula la oclusión. */
  function pasar(camera, W, H, { factor = .5, radio = .8, cortes = 2, pasos = 4 } = {}) {
    medir(W, H, factor);
    cam.copy(camera, false); cam.matrixAutoUpdate = false; cam.matrixWorldAutoUpdate = false;
    cam.matrixWorld.copy(camera.matrixWorld); cam.matrixWorldInverse.copy(camera.matrixWorldInverse);
    cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse); cam.layers.set(CAPAS.OPACO);
    const rt = renderer.getRenderTarget(), auto = renderer.autoClear, fondo = scene.background, om = scene.overrideMaterial, niebla = scene.fog;
    scene.background = null; scene.overrideMaterial = matProf; scene.fog = null; renderer.autoClear = false;
    try { renderer.setRenderTarget(rtProf); renderer.clear(false, true, false); renderer.render(scene, cam); }
    finally { scene.background = fondo; scene.overrideMaterial = om; scene.fog = niebla; }
    com.tProf.value = rtProf.depthTexture; com.uCam.value.set(camera.near, camera.far, 0, 0);
    com.uTan.value.set(1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5]); com.uTex.value.set(1 / w, 1 / h);
    mGTAO.uniforms.uRadio.value = radio; mGTAO.uniforms.uCortes.value = cortes; mGTAO.uniforms.uPasos.value = pasos;
    quad.material = mGTAO; renderer.setRenderTarget(rtAO); quad.render(renderer);
    mSuave.uniforms.tAO.value = rtAO.texture; quad.material = mSuave; renderer.setRenderTarget(rtAO2); quad.render(renderer);
    renderer.setRenderTarget(rt); renderer.autoClear = auto;
    U.uPant.value = rtAO2.texture; U.uPantPar.value.set(1 / W, 1 / H, 1, 1);
  }
  return { pasar, internos: [mGTAO, mSuave], matProf, apagar() { U.uPantPar.value.z = 0; }, get profundidad() { return rtProf?.depthTexture ?? null; }, get ao() { return rtAO2?.texture ?? null; }, get ancho() { return w; }, get alto() { return h; }, dispose() { soltar(); mGTAO.dispose(); mSuave.dispose(); matProf.dispose(); quad.dispose(); } };
}
