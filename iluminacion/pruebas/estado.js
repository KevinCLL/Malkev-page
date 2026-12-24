// Qué hay dentro de cada imagen interna de la iluminación: media, máximo, píxeles a cero y píxeles rotos. Si en una máquina sale todo a cero y en otra no, ahí no se está pintando.
// Se evalúa en la página con p (pipeline), THREE y renderer a mano.
const U = p.motor.U, R = renderer, sal = {};
const mirar = (nombre, tex, w, h, d = 1) => {
  if (!tex || !w) return; const cols = d > 1 ? Math.ceil(Math.sqrt(d)) : 1, filas = Math.ceil(d / cols), pw = Math.min(w, d > 1 ? w : 512), ph = Math.min(h, d > 1 ? h : 512);
  const rt = new THREE.WebGLRenderTarget(pw * cols, ph * filas, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: tex }, e: { value: new THREE.Vector2(w / pw, h / ph) }, g: { value: new THREE.Vector4(pw, ph, cols, d) } },
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform highp ${d > 1 ? 'sampler3D' : 'sampler2D'} t; uniform vec2 e; uniform vec4 g; void main(){ ivec2 q=ivec2(gl_FragCoord.xy), s=ivec2(g.xy), c=q/s; int k=c.y*int(g.z)+c.x; ${d > 1 ? 'gl_FragColor=k<int(g.w)?texelFetch(t,ivec3(q%s,k),0):vec4(0.);' : 'gl_FragColor=texelFetch(t,ivec2(vec2(q)*e),0);'} }` });
  const esc = new THREE.Scene(), malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); malla.frustumCulled = false; esc.add(malla); const antes = R.getRenderTarget(); R.setRenderTarget(rt); R.render(esc, new THREE.Camera());
  const px = new Float32Array(rt.width * rt.height * 4); R.readRenderTargetPixels(rt, 0, 0, rt.width, rt.height, px); R.setRenderTarget(antes); rt.dispose(); m.dispose(); malla.geometry.dispose();
  const s = [0, 0, 0, 0]; let max = -1e30, min = 1e30, rotos = 0, ceros = 0, n = 0; for (let i = 0; i < px.length; i += 4) { let mal = false; for (let c = 0; c < 4; c++) if (!Number.isFinite(px[i + c])) mal = true; if (mal) { rotos++; continue; } n++; for (let c = 0; c < 4; c++) s[c] += px[i + c]; const M = Math.max(px[i], px[i + 1], px[i + 2]); if (M > max) max = M; if (M < min) min = M; if (!px[i] && !px[i + 1] && !px[i + 2]) ceros++; }
  sal[nombre] = { tam: d > 1 ? [w, h, d] : [w, h], media: s.map(v => +(v / Math.max(n, 1)).toPrecision(4)), min: +min.toPrecision(4), max: +max.toPrecision(4), ceros: +(ceros / Math.max(n, 1)).toFixed(3), rotos };
};
const tam = t => [t?.image?.width || 0, t?.image?.height || 0];
{ const t = p.motor.sondas.textura, r = U.uRejilla.value; mirar('rebote', t, r.x, r.y, r.z * 6); }
mirar('fotos', U.uRefl.value, ...tam(U.uRefl.value)); mirar('sombras', U.uSomb.value, ...tam(U.uSomb.value)); mirar('espejo', U.uPlanar.value, ...tam(U.uPlanar.value)); mirar('oclusion', U.uPant.value, ...tam(U.uPant.value)); mirar('visibilidad', U.uVis.value, ...tam(U.uVis.value));
