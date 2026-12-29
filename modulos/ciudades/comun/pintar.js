// Pinta una textura con un sombreador, una sola vez y la primera vez que hace falta: para mapas que el procesador tardaría segundos en calcular.
//   const mapa = pintura({ frag, uniforms, ancho: 1024, alto: 1024 });   malla.onBeforeRender = (r) => mapa.pinta(r);   mapa.textura
import * as THREE from 'three';

const V = /* glsl */`varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`;
let camara = null, plano = null;

/** `S`: el sitio que la usa; al salir de él se suelta sola. Sin `S`, hay que llamar a `suelta()`. */
export function pintura({ S = null, frag, uniforms, ancho, alto = ancho, repite = false, mip = true, defines = {} }) {
  const rt = new THREE.WebGLRenderTarget(ancho, alto, { depthBuffer: false, stencilBuffer: false, generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: repite ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  rt.texture.anisotropy = 8; const mat = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: frag, uniforms, defines, depthTest: false, depthWrite: false }); let hecho = false, oye = null, de = null;
  // su programa se pide con los demás del sitio, a la vez y sin que nadie espere; si no, se compila de golpe al pintarla y la página se para (en Windows, medio segundo por pintura)
  if (S) { const g = new THREE.PlaneGeometry(2, 2); g.setDrawRange(0, 0); const m = new THREE.Mesh(g, mat); m.name = 'pintura'; m.visible = m.castShadow = false; m.userData.queda = true; S.propio(m); S.alAcabar(() => g.dispose()); }
  const suelta = () => { rt.dispose(); mat.dispose(); plano?.dispose(); de?.removeEventListener('webglcontextrestored', oye); de = null; }; S?.alAcabar(suelta);
  return {
    textura: rt.texture, material: mat,
    pinta(r) {
      if (hecho) return; hecho = true; camara ||= new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); plano ||= new THREE.PlaneGeometry(2, 2); const esc = new THREE.Scene(), m = new THREE.Mesh(plano, mat); m.frustumCulled = false; esc.add(m);
      const antes = r.getRenderTarget(), cara = r.getActiveCubeFace(), nivel = r.getActiveMipmapLevel(), limpia = r.autoClear, sombra = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.render(esc, camara); r.setRenderTarget(antes, cara, nivel); r.autoClear = limpia; r.shadowMap.autoUpdate = sombra;
      if (!oye) { oye = () => { hecho = false; }; de = r.domElement; de?.addEventListener?.('webglcontextrestored', oye); }   // si la tarjeta se reinicia, el mapa se vuelve a pintar
    },
    suelta,
  };
}
