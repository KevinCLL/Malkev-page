//# allFunctionsCalledOnLoad
// reflejos.js · qué se refleja en cada material.
//
// - Sondas de reflejo: una o varias por sala. Se fotografía la escena ya iluminada en un cubo, se filtra con GGX
//   para cinco rugosidades y se guarda en un atlas octaédrico. En el shader se corrige el paralaje con la caja de
//   la sala y se reescala con la luz rebotada del momento, así que al apagar una lámpara el reflejo también baja.
// - Reflejo plano del suelo: la escena vista desde debajo, con mipmaps; el suelo la desenfoca según su rugosidad
//   y la altura de lo reflejado (un pie se refleja nítido y el techo, borroso).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { OCTA, SANO } from './glsl.js';
import { CAPAS } from './parches.js';
import { FILA_SONDAS, MAX_SONDAS } from './luces.js';
import { guardarFotos, matFotos } from './guardado.js';

const VERT = 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const COLS_ATLAS = 6, TW = 192, TH = 128, RUG = [0.06, 0.2, 0.4, 0.65, 1.0];

export function crearReflejos(renderer, scene, plano, luces, U) {
  let porPoner = null, mFotos = null;               // fotos ya hechas (guardado.js), a la espera de pasar al atlas
  let directo = false, sondas = [], atlas = null, cubo = null, cubeCam = null, cola = [], enCurso = null, cara = 0, activo = false;
  const quad = new FullScreenQuad(null);
  const mPre = new THREE.ShaderMaterial({
    vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { tCubo: { value: null }, uDecod: { value: 0 }, uEsq: { value: new THREE.Vector2() }, uLado: { value: 128 }, uRug: { value: 0 }, uModo: { value: 0 } },
    fragmentShader: OCTA + /* glsl */`
uniform samplerCube tCubo; uniform float uDecod; uniform vec2 uEsq;
// En los niveles sin HDR las fotos se pintan con la misma salida que la pantalla (ACES y sRGB), para no compilar cada
// material dos veces; aquí se deshace para volver a tener luz lineal.
vec3 lee( const in vec3 d, const in float lod ) {
	vec3 y = textureLod( tCubo, d, lod ).rgb;
	if ( uDecod <= 0.0 ) return y;
	const mat3 entra = mat3( vec3( 0.643038, 0.059269, 0.005962 ), vec3( 0.311187, 0.931436, 0.063929 ), vec3( 0.045775, 0.009295, 0.930118 ) );
	const mat3 sale = mat3( vec3( 1.764741, -0.147028, -0.036337 ), vec3( -0.675778, 1.160252, -0.162436 ), vec3( -0.088963, -0.013224, 1.198773 ) );
	y = clamp( y, 0.0, 0.997 ); y = mix( y / 12.92, pow( ( y + 0.055 ) / 1.055, vec3( 2.4 ) ), step( 0.04045, y ) );
	y = min( entra * y, vec3( 0.995 ) );
	vec3 a = 1.0 - 0.983729 * y, b = 0.0245786 - 0.432951 * y, c = - 0.000090537 - 0.238081 * y;
	return max( 0.6 * ( sale * ( ( - b + sqrt( max( b * b - 4.0 * a * c, vec3( 0.0 ) ) ) ) / ( 2.0 * a ) ) ), vec3( 0.0 ) ) / uDecod;
} uniform float uLado; uniform float uRug; uniform int uModo;
vec2 vuelta( vec2 u ) {
	if ( u.x < 0.0 || u.x > 1.0 ) { u.x = u.x < 0.0 ? - u.x : 2.0 - u.x; u.y = 1.0 - u.y; }
	if ( u.y < 0.0 || u.y > 1.0 ) { u.y = u.y < 0.0 ? - u.y : 2.0 - u.y; u.x = 1.0 - u.x; }
	return u;
}
float inv( uint b ) { b = ( b << 16u ) | ( b >> 16u ); b = ( ( b & 0x55555555u ) << 1u ) | ( ( b & 0xAAAAAAAAu ) >> 1u ); b = ( ( b & 0x33333333u ) << 2u ) | ( ( b & 0xCCCCCCCCu ) >> 2u ); b = ( ( b & 0x0F0F0F0Fu ) << 4u ) | ( ( b & 0xF0F0F0F0u ) >> 4u ); b = ( ( b & 0x00FF00FFu ) << 8u ) | ( ( b & 0xFF00FF00u ) >> 8u ); return float( b ) * 2.3283064365386963e-10; }
void main() {
	if ( uModo == 1 ) {                                   // radiancia media de la foto (para reescalar)
		vec3 s = vec3( 0.0 );
		for ( int i = 0; i < 64; i ++ ) { float y = 1.0 - ( 2.0 * float( i ) + 1.0 ) / 64.0, r = sqrt( 1.0 - y * y ), a = float( i ) * 2.399963; s += min( lee( vec3( cos( a ) * r, y, sin( a ) * r ), 4.0 ), vec3( 30.0 ) ); }
		gl_FragColor = vec4( s / 64.0, 1.0 ); return;
	}
	vec3 N = ilumDesOcta( vuelta( ( gl_FragCoord.xy - uEsq - 1.0 ) / ( uLado - 2.0 ) ) );
	if ( uRug < 0.1 ) { gl_FragColor = vec4( min( lee( N, 0.0 ), vec3( 60.0 ) ), 1.0 ); return; }
	vec3 T = normalize( abs( N.y ) < 0.99 ? cross( vec3( 0.0, 1.0, 0.0 ), N ) : vec3( 1.0, 0.0, 0.0 ) ), B = cross( N, T );
	float a = uRug * uRug, a2 = a * a, w = 0.0; vec3 s = vec3( 0.0 );
	const uint NM = 48u;
	for ( uint i = 0u; i < NM; i ++ ) {
		vec2 x = vec2( ( float( i ) + 0.5 ) / float( NM ), inv( i ) );
		float c = sqrt( ( 1.0 - x.x ) / ( 1.0 + ( a2 - 1.0 ) * x.x ) ), sn = sqrt( 1.0 - c * c ), f = 6.2831853 * x.y;
		vec3 Hv = T * cos( f ) * sn + B * sin( f ) * sn + N * c, L = 2.0 * dot( N, Hv ) * Hv - N;
		float nl = dot( N, L );
		if ( nl > 0.0 ) {
			float d = ( c * c ) * ( a2 - 1.0 ) + 1.0, D = a2 / ( 3.14159265 * d * d ), pdf = D * 0.25 + 0.0001;
			float lod = 0.5 * log2( ( 1.0 / ( float( NM ) * pdf ) ) / ( 12.5663706 / ( 6.0 * 128.0 * 128.0 ) ) ) + 1.0;
			s += min( lee( L, max( lod, 0.0 ) ), vec3( 30.0 ) ) * nl; w += nl;
		}
	}
	gl_FragColor = vec4( s / max( w, 0.001 ), 1.0 );
}` });

  // Las caras de las fotos y el espejo del suelo se pintan aparte y se copian limpias antes de hacerles los mipmaps: un solo píxel
  // roto dejaría un cuadrado en el suelo, o la foto de la sala entera inservible hasta la visita siguiente.
  let rtCara = null, rtCrudo = null;
  const mLimpia = new THREE.ShaderMaterial({
    vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tFuente: { value: null }, uTope: { value: 1 } },
    fragmentShader: SANO + /* glsl */`
uniform sampler2D tFuente; uniform float uTope;
void main() {
	ivec2 t = ivec2( gl_FragCoord.xy ); float a = texelFetch( tFuente, t, 0 ).a;
	gl_FragColor = vec4( ilumSano( tFuente, t, uTope ), ilumRoto( vec3( a ) ) ? 0.5 : clamp( a, 0.0, 1.0 ) );
}` });
  const copiarLimpio = (de, a, tope, cara) => { mLimpia.uniforms.tFuente.value = de.texture; mLimpia.uniforms.uTope.value = tope; quad.material = mLimpia; renderer.setRenderTarget(a, cara); quad.render(renderer); };

  /** Reparte sondas: una por sala y varias en las largas. `libres` = posiciones con aire alrededor (sondas de luz). */
  function repartir(libres = []) {
    sondas = []; cola = []; enCurso = null; cara = 0;
    for (const s of plano.salas) {
      if (!s) continue;
      const w = s.x1 - s.x0, d = s.z1 - s.z0, nx = Math.max(1, Math.round(w / 8)), nz = Math.max(1, Math.round(d / 8));
      for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
        if (sondas.length >= MAX_SONDAS) break;
        const ix = s.x0 + (a + .5) * w / nx, iz = s.z0 + (b + .5) * d / nz, iy = plano.generico ? plano.H * .5 : 1.5;
        let mejor = null, md = 1e9;
        for (const p of libres) { if (p[3] !== s.i) continue; const q = (p[0] - ix) ** 2 + (p[2] - iz) ** 2 + (p[1] - iy) ** 2 * 4; if (q < md) { md = q; mejor = p; } }
        const p = mejor && md < 9 ? mejor : [ix, iy, iz];
        sondas.push({ i: sondas.length, sala: s, x: p[0], y: p[1], z: p[2], lista: false });
      }
    }
    const filas = Math.max(1, Math.ceil(sondas.length / COLS_ATLAS));
    atlas?.dispose();
    atlas = new THREE.WebGLRenderTarget(COLS_ATLAS * TW, filas * TH, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    atlas.texture.userData = { rendimiento: { ignorar: true } }; atlas.scissorTest = true;
    U.uRefl.value = atlas.texture; U.uReflPar.value.set(1 / atlas.width, 1 / atlas.height, 0, 1);
    plano.asignarSondas((x, z, s) => {
      let a = -1, b = -1, da = 1e9, db = 1e9;
      for (const q of sondas) { if (q.sala.i !== s) continue; const d = Math.hypot(q.x - x, q.z - z); if (d < da) { b = a; db = da; a = q.i; da = d; } else if (d < db) { b = q.i; db = d; } }
      const t = Math.min(1, (db - da) / 3); return [a, b, b < 0 ? 1 : .5 + .5 * t * t * (3 - 2 * t)];
    });
    for (const s of sondas) escribir(s);
  }
  function escribir(s) {
    const f = FILA_SONDAS + s.i, r = s.sala, col = s.i % COLS_ATLAS, fila = (s.i / COLS_ATLAS) | 0;
    luces.poner(0, f, s.x, s.y, s.z, s.lista ? 1 : 0);
    luces.poner(1, f, r.x0, 0, r.z0, col); luces.poner(2, f, r.x1, plano.H, r.z1, fila);
  }

  /** Pone en cola la foto de todas las sondas (las más cercanas a `pos` primero) o sólo las de una sala. */
  function pedir(pos, sala = null) {
    if (!sondas.length) return;
    const l = sondas.filter(s => sala === null || s.sala.i === sala);
    if (pos) l.sort((a, b) => ((a.x - pos.x) ** 2 + (a.z - pos.z) ** 2) - ((b.x - pos.x) ** 2 + (b.z - pos.z) ** 2));
    for (const s of l) if (!cola.includes(s) && enCurso !== s) cola.push(s);
  }

  /** Fotos ya hechas: { n, w, h } y su imagen. Se dan por listas; al atlas pasan al pintar, cuando su sombreador ya está. */
  function cargar(q, imagen) {
    if (!atlas || !imagen || q.n !== sondas.length || q.w !== atlas.width || q.h !== atlas.height) return false;
    const t = new THREE.Texture(imagen); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
    porPoner?.dispose(); porPoner = t; cola = []; enCurso = null;
    for (const s of sondas) { s.lista = true; escribir(s); }
    return true;
  }
  function ponerFotos() {
    if (!porPoner || !atlas) return;
    mFotos ??= matFotos(); mFotos.uniforms.tFotos.value = porPoner;
    const rt = renderer.getRenderTarget(), auto = renderer.autoClear, f = renderer.info.render.frame; renderer.autoClear = false;
    atlas.viewport.set(0, 0, atlas.width, atlas.height); atlas.scissor.copy(atlas.viewport);
    quad.material = mFotos; renderer.setRenderTarget(atlas); quad.render(renderer); renderer.setRenderTarget(rt); renderer.autoClear = auto;
    if (renderer.info.render.frame === f) return;                    // al cargar, la nave cambia renderer.render por otro que sólo compila
    porPoner.dispose(); porPoner = null; U.uReflPar.value.z = 1;
  }

  /** Avanza las fotos pendientes: como mucho `caras` caras de cubo en este frame. */
  function avanzar(caras = 1) {
    if (!activo) return false;
    ponerFotos();
    if (!enCurso && !cola.length) return false;
    if (!cubo) {
      cubo = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
      cubo.texture.userData = { rendimiento: { ignorar: true } };
      rtCara = new THREE.WebGLRenderTarget(128, 128, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      cubeCam = new THREE.CubeCamera(0.05, 2500, cubo); cubeCam.coordinateSystem = renderer.coordinateSystem; cubeCam.updateCoordinateSystem();
      cubeCam.layers.enable(CAPAS.VOLUMEN);
    }
    const rt = renderer.getRenderTarget(), auto = renderer.autoClear, pase = U.uMotor.value.y, pl = U.uPlanarPar.value.x;
    // Three elige la salida del shader por estas dos marcas: con ellas usa la misma que en pantalla
    rtCara.isXRRenderTarget = directo; rtCara.texture.colorSpace = directo ? renderer.outputColorSpace : THREE.NoColorSpace; mPre.uniforms.uDecod.value = directo ? renderer.toneMappingExposure : 0;
    renderer.autoClear = true; U.uMotor.value.y = 1; U.uPlanarPar.value.x = 0;
    // quien anda por la nave (la tripulación) no sale en las fotos: se quedaría ahí parado para siempre
    const andan = scene.children.filter(o => o.visible && o.userData.movil); andan.forEach(o => { o.visible = false; });
    try {
      for (let c = 0; c < caras; c++) {
        if (!enCurso) { enCurso = cola.shift(); cara = 0; if (!enCurso) break; cubeCam.position.set(enCurso.x + plano.origen[0], enCurso.y + plano.origen[1], enCurso.z + plano.origen[2]); cubeCam.updateMatrixWorld(true); }
        const f = renderer.info.render.frame; renderer.setRenderTarget(rtCara); renderer.render(scene, cubeCam.children[cara]);
        if (renderer.info.render.frame === f) break;                     // sólo se ha compilado: la cara sigue pendiente
        cubo.texture.generateMipmaps = cara === 5; copiarLimpio(rtCara, cubo, 60, cara);
        if (++cara === 6) { filtrar(enCurso); enCurso.lista = true; escribir(enCurso); enCurso = null; U.uReflPar.value.z = 1; break; }
      }
    } finally { andan.forEach(o => { o.visible = true; }); U.uMotor.value.y = pase; U.uPlanarPar.value.x = pl; renderer.setRenderTarget(rt); renderer.autoClear = auto; }
    return true;
  }
  function filtrar(s) {
    const bx = (s.i % COLS_ATLAS) * TW, by = ((s.i / COLS_ATLAS) | 0) * TH, u = mPre.uniforms;
    renderer.autoClear = false; quad.material = mPre; u.tCubo.value = cubo.texture;
    const zona = (x, y, l) => { atlas.viewport.set(x, y, l, l); atlas.scissor.set(x, y, l, l); u.uEsq.value.set(x, y); u.uLado.value = l; renderer.setRenderTarget(atlas); quad.render(renderer); };
    u.uModo.value = 0;
    for (let n = 0; n < 5; n++) { const l = 128 >> n; u.uRug.value = RUG[n]; zona(bx + (n ? 128 : 0), by + (n ? 128 - l * 2 : 0), l); }
    u.uModo.value = 1; zona(bx + 160, by + 112, 16);
    renderer.autoClear = true;
  }

  /* --- reflejo plano del suelo --- */
  let rtPlano = null; const virt = new THREE.PerspectiveCamera(); virt.matrixAutoUpdate = true;
  const n = new THREE.Vector3(0, 1, 0), pr = new THREE.Vector3(), pc = new THREE.Vector3(), rot = new THREE.Matrix4(), mira = new THREE.Vector3(), vista = new THREE.Vector3(), obj = new THREE.Vector3(), pl = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), tam = new THREE.Vector2();
  function espejo(camera, ocultar, factor = .5, y0 = 0) {
    pc.setFromMatrixPosition(camera.matrixWorld);
    if (pc.y <= y0 + .02) { U.uPlanarPar.value.x = 0; return false; }
    renderer.getDrawingBufferSize(tam);
    const w = Math.max(2, Math.round(tam.x * factor)), h = Math.max(2, Math.round(tam.y * factor));
    if (!rtPlano || rtPlano.width !== w || rtPlano.height !== h) {
      rtPlano?.dispose(); rtCrudo?.dispose();
      rtCrudo = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      rtPlano = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
      rtPlano.texture.name = 'ilum.suelo';
    }
    pr.set(0, y0, 0);
    vista.subVectors(pr, pc).reflect(n).negate().add(pr);
    rot.extractRotation(camera.matrixWorld);
    mira.set(0, 0, -1).applyMatrix4(rot).add(pc); obj.subVectors(pr, mira).reflect(n).negate().add(pr);
    virt.position.copy(vista); virt.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); virt.lookAt(obj); virt.near = camera.near; virt.far = camera.far; virt.updateMatrixWorld();
    virt.projectionMatrix.copy(camera.projectionMatrix); virt.layers.mask = camera.layers.mask;
    U.uPlanarMat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(virt.projectionMatrix).multiply(virt.matrixWorldInverse);
    // recorte oblicuo: nada de lo que hay por debajo del suelo entra en el reflejo (Lengyel)
    pl.setFromNormalAndCoplanarPoint(n, pr).applyMatrix4(virt.matrixWorldInverse); clip.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
    const P = virt.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + P[8]) / P[0], (Math.sign(clip.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
    clip.multiplyScalar(2 / clip.dot(q)); P[2] = clip.x; P[6] = clip.y; P[10] = clip.z + 1 - 0.002; P[14] = clip.w;
    virt.projectionMatrixInverse.copy(virt.projectionMatrix).invert();
    const rt = renderer.getRenderTarget(), auto = renderer.autoClear, pase = U.uMotor.value.y;
    const vis = ocultar.map(o => o.visible); ocultar.forEach(o => { o.visible = false; });
    U.uMotor.value.y = 2; U.uPlanarPar.value.x = 0; renderer.autoClear = true;
    try { renderer.setRenderTarget(rtCrudo); renderer.render(scene, virt); copiarLimpio(rtCrudo, rtPlano, 12); }
    finally { ocultar.forEach((o, i) => { o.visible = vis[i]; }); U.uMotor.value.y = pase; renderer.setRenderTarget(rt); renderer.autoClear = auto; }
    U.uPlanar.value = rtPlano.texture; U.uPlanarPar.value.set(1, h / (2 / camera.projectionMatrix.elements[5]), Math.log2(Math.max(w, h)), y0);
    return true;
  }

  return {
    repartir, pedir, cargar, ponerFotos, avanzar, espejo,
    /** El atlas entero en una imagen, para no repetir las fotos en cada visita. null si falta alguna. */
    async exportar() {
      if (!atlas || !sondas.length || !sondas.every(s => s.lista)) return null;
      const { width: w, height: h } = atlas, px = new Uint16Array(w * h * 4); renderer.readRenderTargetPixels(atlas, 0, 0, w, h, px);
      return { n: sondas.length, w, h, imagen: await guardarFotos(px, w, h) };
    },
    get internos() { return [mPre, mLimpia, mFotos ??= matFotos()]; },
    apagarEspejo() { U.uPlanarPar.value.x = 0; if (rtPlano) { rtPlano.dispose(); rtCrudo.dispose(); rtPlano = rtCrudo = null; } },
    get sondas() { return sondas; }, get pendientes() { return cola.length + (enCurso ? 1 : 0); }, get siguiente() { return enCurso || cola[0] || null; }, get atlas() { return atlas; }, get plano() { return rtPlano; },
    set activo(v) { activo = v; U.uReflPar.value.w = v ? 1 : 0; }, get activo() { return activo; },
    /** true: las fotos se pintan con la salida de pantalla (niveles sin HDR), así no se compila una variante más de cada material. */
    set directo(v) { if (v !== directo) { directo = v; if (enCurso) { cola.unshift(enCurso); enCurso = null; } } }, get directo() { return directo; },
    dispose() { for (const t of [atlas, cubo, rtCara, rtPlano, rtCrudo, mPre, mLimpia, mFotos, porPoner, quad]) t?.dispose(); atlas = cubo = rtCara = rtPlano = rtCrudo = porPoner = null; cola = []; enCurso = null; },
  };
}
