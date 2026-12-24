// ============================================================ route (order of the tour)
// sun/view = directions of the star and of the arrival point; shine = light the world throws back at the ship; chord = semitones over A1 of its drone
export const ROUTE_IDS = ['thalassa', 'verdalia', 'brasa', 'gelida', 'opalia', 'izaro', 'abismo'];
const ROUTE_DEF = [
  { id: 'thalassa', ly: 4.2,  exp: 1.0,  sun: [0.85, 0.22, 0.48], view: [-0.25, 0.18, 1.0], sky: [0x3b2bd0, 0x18a7d4, 0x9a4fff], shine: 0x3f86e0, chord: [0, 7, 12, 19, 24, 28] },
  { id: 'verdalia', ly: 11.7, exp: 1.0, sun: [-0.6, 0.3, 0.75],  view: [0.55, 0.12, 0.85], sky: [0x6b26b8, 0x22c49a, 0xff5fb0], shine: 0xd0568e, chord: [-3, 4, 9, 16, 21, 24] },
  { id: 'brasa',    ly: 26.3, exp: 0.9, sun: [0.3, 0.15, -1.0],  view: [0.9, 0.2, -0.15],  sky: [0x7a1f6a, 0xd2602a, 0xff3d6e], shine: 0xff5a18, glow: 1, chord: [-7, 0, 5, 12, 17, 20] },
  { id: 'gelida',   ly: 38.9, exp: 1.0, sun: [-0.9, 0.35, -0.2], view: [0.25, 0.22, 1.0],  sky: [0x2a3fb0, 0x5fd8ff, 0xb18cff], shine: 0x8fd8ee, chord: [-5, 2, 7, 14, 23, 26] },
  { id: 'opalia',   ly: 57.0, exp: 1.0, sun: [0.7, -0.2, 0.7],   view: [-0.4, 0.25, 0.9],  sky: [0x3a1890, 0x3ad0ff, 0xff7ae0], shine: 0x8f62ff, glow: 0.5, chord: [2, 9, 14, 21, 26, 29] },
  { id: 'izaro',    ly: 81.5, exp: 1.0, sun: [1.0, 0.18, 0.15],  view: [-0.2, 0.32, 1.0],  sky: [0x4f22b0, 0x2fa6c9, 0xe07dff], shine: 0xffb48c, chord: [-2, 5, 10, 17, 22, 26] },
  { id: 'abismo',   ly: 1240, exp: 0.95, sun: [0.0, 1.0, 0.0],    view: [0.15, 0.16, 1.0],  sky: [0x40136e, 0xb0502a, 0x7a2cff], shine: 0xc070ff, glow: 1, chord: [-9, -2, 3, 6, 10, 14] },
];

// ============================================================ no broken pixels
// One sample that is not a number, or larger than a half float can hold, comes out as a black dot, and any glow turns the dot into a black square. The known sources are fixed
// where they were (pow of a base a hair below zero is NaN on Direct3D, and only there); this filter ends every material of the ship and the worlds, before multisampling averages the damage.
const SANE = 'vec4 uvSane(vec4 c){ return any(equal(floatBitsToUint(c) & 0x7f800000u, uvec4(0x7f800000u))) ? vec4(0.0) : vec4(clamp(c.rgb, 0.0, 64.0), c.a); }';
const BUMP = 'return normalize( abs( fDet ) * surf_norm - vGrad );';
function saneBuiltIn(shader) {   // three's own lit materials; its bump mapping normalizes a zero vector on slivers
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + SANE)
    .replace('#include <bumpmap_pars_fragment>', THREE.ShaderChunk.bumpmap_pars_fragment.replace(BUMP, 'vec3 nb = abs( fDet ) * surf_norm - vGrad; float nl = dot( nb, nb ); return nl > 1e-20 ? nb * inversesqrt( nl ) : surf_norm;'))
    .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor = uvSane( gl_FragColor );');
}
function sane(object) {
  object.traverse((o) => { for (const m of [].concat(o.material || [])) {
    if (m.isShaderMaterial) { if (!m.fragmentShader.includes('uvSane')) m.fragmentShader = m.fragmentShader.replace(/void\s+main\s*\(\s*(void)?\s*\)/, SANE + '\nvoid uvMain()') + '\nvoid main(){ uvMain(); gl_FragColor = uvSane(gl_FragColor); }'; }
    else if (m.isMeshStandardMaterial) m.onBeforeCompile = saneBuiltIn;
  } });
  return object;
}

// ============================================================ post-processing
// Soft bloom: 13-tap downsample chain + tent upsample (round halos, no square kernels), with a soft threshold and firefly taming.
class GlowPass extends Pass {
  constructor(strength = 0.5, threshold = 0.85, knee = 0.4, spread = 0.9, levels = 7) {
    super();
    Object.assign(this, { strength, threshold, knee, spread, needsSwap: false });
    this.mips = Array.from({ length: levels }, () => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false }));
    const TAPS = `
      vec3 a=T(-2.,2.), b=T(0.,2.), c=T(2.,2.), d=T(-2.,0.), e=T(0.,0.), f=T(2.,0.), g=T(-2.,-2.), h=T(0.,-2.), i=T(2.,-2.), j=T(-1.,1.), k=T(1.,1.), l=T(-1.,-1.), m=T(1.,-1.);`;
    const mk = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, ...uniforms }, ...extra });
    this.first = mk(`varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel, uThr;
      vec3 T(float x, float y){ vec3 c = texture2D(tSrc, vUv + vec2(x, y)*uTexel).rgb;
        if (!(c.r + c.g + c.b < 1e5)) c = vec3(0.0);   // also drops NaN
        c = clamp(c, 0.0, 50.0);
        float b = mix(dot(c, vec3(0.2126, 0.7152, 0.0722)), max(c.r, max(c.g, c.b)), 0.4);   // saturated neon glows too
        float s = clamp(b - uThr.x + uThr.y, 0.0, 2.0*uThr.y); s = s*s/(4.0*uThr.y + 1e-4);
        return c * max(s, b - uThr.x) / max(b, 1e-4); }
      vec4 K(vec3 a, vec3 b, vec3 c, vec3 d){ vec3 s = (a + b + c + d)*0.25; return vec4(s, 1.0) / (1.0 + 0.35*max(s.r, max(s.g, s.b))); }
      void main(){ ${TAPS}
        vec4 o = K(j,k,l,m)*0.5 + (K(a,b,d,e) + K(b,c,e,f) + K(d,e,g,h) + K(e,f,h,i))*0.125;
        gl_FragColor = vec4(o.rgb / o.a, 1.0); }`, { uThr: { value: new THREE.Vector2(threshold, knee) } });
    this.down = mk(`varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; vec3 T(float x, float y){ return texture2D(tSrc, vUv + vec2(x, y)*uTexel).rgb; }
      void main(){ ${TAPS} gl_FragColor = vec4(e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125, 1.0); }`);
    this.up = mk(`varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uK; vec3 T(float x, float y){ return texture2D(tSrc, vUv + vec2(x, y)*uTexel).rgb; }
      void main(){ vec3 s = T(0.,0.)*4.0 + (T(-1.,0.)+T(1.,0.)+T(0.,-1.)+T(0.,1.))*2.0 + T(-1.,-1.)+T(1.,-1.)+T(-1.,1.)+T(1.,1.);
        gl_FragColor = vec4(s * uK / 16.0, 1.0); }`, { uK: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.quad = new FullScreenQuad(this.first);
  }
  get texture() { return this.mips[0].texture; }
  get materials() { return [this.first, this.down, this.up]; }
  setSize(w, h) { for (const m of this.mips) { w = Math.max(2, Math.round(w / 2)); h = Math.max(2, Math.round(h / 2)); m.setSize(w, h); } }
  render(renderer, writeBuffer, readBuffer) {
    const auto = renderer.autoClear, { mips, quad, first, down, up } = this;
    let src = readBuffer;
    first.uniforms.uThr.value.set(this.threshold, this.knee); renderer.autoClear = true;
    mips.forEach((rt, i) => {
      quad.material = i ? down : first; const u = quad.material.uniforms;
      u.tSrc.value = src.texture; u.uTexel.value.set(1 / src.width, 1 / src.height);
      renderer.setRenderTarget(rt); quad.render(renderer); src = rt;
    });
    quad.material = up; up.uniforms.uK.value = this.spread; renderer.autoClear = false;
    for (let i = mips.length - 1; i > 0; i--) {
      up.uniforms.tSrc.value = mips[i].texture; up.uniforms.uTexel.value.set(1 / mips[i].width, 1 / mips[i].height);
      renderer.setRenderTarget(mips[i - 1]); quad.render(renderer);
    }
    renderer.autoClear = auto;
  }
  dispose() { this.mips.forEach((m) => m.dispose()); this.first.dispose(); this.down.dispose(); this.up.dispose(); }
}

// Lens + bloom + tone mapping in a single full-screen pass, straight to the canvas. Named like three's last pass on purpose: modules that
// add their own effects look for an "OutputPass" and insert themselves before it, where the image is still linear HDR.
class OutputPass extends Pass {
  constructor(glow) {
    super();
    this.glow = glow;
    this.uniforms = { tDiffuse: { value: null }, tBloom: { value: null }, uBloom: { value: 0 }, uWarp: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 },
      uSun: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uSeed: { value: 0 } };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: FS_VERT, depthTest: false, depthWrite: false,
      fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse, tBloom; uniform float uBloom, uWarp, uFlash, uTime, uAspect, uSeed; uniform vec3 uSun, uSunCol;
      float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      float disc(vec2 p, float rad, float soft){ return 1.0 - smoothstep(rad*(1.0 - soft), rad, length(p)); }
      vec3 flare(vec2 uv, vec2 asp){
        vec2 d = (uv - uSun.xy)*asp; float r = length(d), a = atan(d.y, d.x + 1e-6);
        float veil = 0.30*exp(-r*7.5) + 0.028*exp(-r*1.8);
        float rays = pow(abs(cos(a*3.0 + 0.35)), 150.0)*exp(-r*5.8)*0.42 + pow(abs(cos(a*4.5 - 0.6)), 260.0)*exp(-r*4.6)*0.20;
        rays *= 0.85 + 0.15*sin(uTime*0.7 + a*7.0);
        float streak = exp(-abs(d.y)*150.0)*exp(-abs(d.x)*2.4)*0.22;
        vec3 c = mix(uSunCol, vec3(0.80, 0.78, 1.0), 0.35)*veil + uSunCol*rays + mix(uSunCol, vec3(0.5, 0.5, 1.0), 0.75)*streak;
        vec2 ax = 0.5 - uSun.xy; float off = smoothstep(0.03, 0.35, length(ax*asp));   // internal reflections, only with the sun off-centre
        #define GH(k, rad, soft, tint, amt) { vec2 q = (uv - uSun.xy - ax*(k))*asp; c += tint*disc(q, rad, soft)*(0.3 + 0.7*smoothstep(0.0, rad, length(q)))*(amt)*off; }
        GH(0.62, 0.030, 0.35, vec3(0.55, 0.85, 1.0), 0.060)
        GH(1.28, 0.062, 0.12, vec3(0.75, 0.50, 1.0), 0.026)
        GH(1.52, 0.020, 0.40, vec3(1.0, 0.72, 0.45), 0.075)
        GH(1.95, 0.125, 0.08, vec3(0.45, 0.62, 1.0), 0.013)
        GH(2.25, 0.046, 0.25, vec3(1.0, 0.48, 0.78), 0.030)
        return c*uSun.z;
      }
      void main(){
        vec2 asp = vec2(uAspect, 1.0), c = vUv - 0.5; float r = length(c*asp);
        float n = ign(gl_FragCoord.xy + uSeed*5.588238);
        float ab = 0.0016 + uWarp*0.012*r;
        vec3 col = clamp(vec3(texture2D(tDiffuse, vUv - c*ab).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + c*ab).b), 0.0, 64.0);
        if (uWarp > 0.01) {                                     // radial motion blur, jittered so 12 taps look continuous
          vec3 acc = vec3(0.0); float ws = 0.0, amt = uWarp*0.22*smoothstep(0.05, 0.6, r);
          for (int i = 0; i < 12; i++) { float k = (float(i) + n)/12.0, w = 1.0 - k*0.6; acc += clamp(texture2D(tDiffuse, 0.5 + c*(1.0 - k*amt)).rgb, 0.0, 24.0)*w; ws += w; }
          col = mix(col, acc/ws, smoothstep(0.0, 0.5, uWarp));
          col += vec3(0.35, 0.25, 0.9)*uWarp*uWarp*smoothstep(0.2, 0.9, r)*0.18;
        }
        col += texture2D(tBloom, vUv).rgb*uBloom;
        if (uSun.z > 0.002) col += flare(vUv, asp);
        col += vec3(0.75, 0.62, 1.0)*uFlash*(1.0 - smoothstep(0.0, 0.95, r))*1.4;
        col = mix(col, vec3(1.0, 0.96, 1.0)*1.2, uFlash*0.12);
        col *= 1.0 - smoothstep(0.55, 1.25, r)*0.5;
        col = max(mix(vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), col, 1.06), 0.0);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (n - 0.5)*(2.2/255.0);              // dither: no banding in the dark nebula
      }` });
    this.quad = new FullScreenQuad(this.material);
  }
  get needsSwap() { return !this.renderToScreen; }
  set needsSwap(v) { /* derived */ }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.uniforms;
    u.tDiffuse.value = readBuffer.texture; u.tBloom.value = this.glow.texture; u.uBloom.value = this.glow.enabled ? this.glow.strength : 0;
    u.uSeed.value = (u.uSeed.value + 1) % 64;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
  dispose() { this.material.dispose(); }
}

