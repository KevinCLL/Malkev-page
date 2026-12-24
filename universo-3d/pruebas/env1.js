// the light map that three makes for the ship (PMREM), read back: node drive.js env1.js 320 180 1 0 blank.html → /tmp/env-ref.json (rows 896…1023, columns 0…335: the tiles of 32, 16 and the six rough ones)
const fs = require('fs');
module.exports = async ({ pg, open, log }) => {
  await open();
  const r = await pg.evaluate(async () => {
    const THREE = await import('three'); const c = document.createElement('canvas'); c.width = c.height = 16; const renderer = new THREE.WebGLRenderer({ canvas: c });
    const DIR_VERT = 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }';
    const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), geo = new THREE.SphereGeometry(10, 32, 16);
    const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, vertexShader: DIR_VERT,
      fragmentShader: `varying vec3 vDir; float lobe(vec3 d, vec3 l, float k){ return pow(max(dot(d, normalize(l)), 0.0), k); }
        void main(){ vec3 d = normalize(vDir); vec3 c = mix(vec3(0.03, 0.012, 0.075), vec3(0.15, 0.10, 0.32), d.y*0.5 + 0.5);
          c += vec3(0.75, 0.62, 1.35)*lobe(d, vec3(-0.5, 0.65, 0.4), 16.0)*1.7 + vec3(0.2, 0.85, 1.05)*lobe(d, vec3(0.8, 0.1, -0.5), 24.0)*1.1 + vec3(1.0, 0.35, 0.65)*lobe(d, vec3(0.1, -0.7, 0.6), 20.0)*0.5;
          gl_FragColor = vec4(c, 1.0); }` });
    s.add(new THREE.Mesh(geo, mat)); const rt = pm.fromScene(s, 0.02);
    const W = 336, H = 128, a = new Uint16Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 896, W, H, a);
    const out = new Array(W * H * 3); for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = +THREE.DataUtils.fromHalfFloat(a[i * 4 + k]).toFixed(5); return { w: rt.width, h: rt.height, out };
  });
  fs.writeFileSync('/tmp/env-ref.json', JSON.stringify(r.out)); log(r.w, r.h, r.out.length, r.out.slice(0, 9).join(' '));
};
