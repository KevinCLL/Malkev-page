// Pinta una textura con un sombreador, una sola vez y la primera vez que hace falta: para mapas que el procesador tardaría segundos en calcular.
//   const mapa = pintura({ frag, uniforms, ancho: 1024, alto: 1024 });   malla.onBeforeRender = (r) => mapa.pinta(r);   mapa.textura
import * as THREE from 'three';

const V = /* glsl */`varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`;
let camara = null, plano = null;

export function pintura({ frag, uniforms, ancho, alto = ancho, repite = false, mip = true, defines = {} }) {
  const rt = new THREE.WebGLRenderTarget(ancho, alto, { depthBuffer: false, stencilBuffer: false, generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: repite ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  rt.texture.anisotropy = 8; const mat = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: frag, uniforms, defines, depthTest: false, depthWrite: false }); let hecho = false, oye = null;
  return {
    textura: rt.texture, material: mat,
    pinta(r) {
      if (hecho) return; hecho = true; camara ||= new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); plano ||= new THREE.PlaneGeometry(2, 2); const esc = new THREE.Scene(), m = new THREE.Mesh(plano, mat); m.frustumCulled = false; esc.add(m);
      const antes = r.getRenderTarget(), cara = r.getActiveCubeFace(), nivel = r.getActiveMipmapLevel(), limpia = r.autoClear, sombra = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.render(esc, camara); r.setRenderTarget(antes, cara, nivel); r.autoClear = limpia; r.shadowMap.autoUpdate = sombra;
      if (!oye) { oye = () => { hecho = false; }; r.domElement?.addEventListener?.('webglcontextrestored', oye); }   // si la tarjeta se reinicia, el mapa se vuelve a pintar
    },
    suelta() { rt.dispose(); mat.dispose(); },
  };
}
