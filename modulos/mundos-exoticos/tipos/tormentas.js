// PROVISIONAL: este archivo se sustituye por la versión definitiva del tipo.
export default {
  id: "tormentas",
  nombre: "Mundo de tormentas eternas",
  familia: "clima",
  zonas: ["interior", "habitable", "exterior"],
  peso: 10,
  spec(rng, base) {
    return {
      meta: { descripcion: ['Un mundo todavía en construcción.'], lugares: ['el ecuador', 'el polo norte', 'la cara oculta'] },
      visual: { hue: rng(), atmo: { color: base.col(0.75, 0.6, 0.6), strength: 0.6 } },
    };
  },
  build(v, ctx) {
    const { THREE } = ctx;
    const geo = ctx.track(new THREE.SphereGeometry(1, ctx.detail.seg, ctx.detail.seg / 2));
    const mat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: ctx.SPHERE_VERT,
      fragmentShader: `uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uHue;
        varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
        ${ctx.NOISE_GLSL}${ctx.LIGHT_GLSL}
        void main(){vec3 n=normalize(vObj);float h=fbm(n*2.0,5)*0.5+0.5;
          vec3 c=hsv2rgb(vec3(uHue,0.5,0.3+0.5*h));
          gl_FragColor=vec4(c*(lambertTerm(vWorldN,uLightDir)*uLightColor+0.03),1.0);
          #include <colorspace_fragment>
        }`,
      uniforms: { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uHue: { value: v.hue } },
    }));
    const mesh = new THREE.Mesh(geo, mat);
    return { root: mesh, mesh };
  },
};
