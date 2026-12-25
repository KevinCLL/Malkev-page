
/* ---------------------------------------------------------------------
   Mapa local: textura flotante con la altura y el bioma alrededor de la
   cámara (direccionamiento toroidal, solo se calculan las filas nuevas).
   La usan la hierba, la orilla del agua y las partículas, así que cada
   brizna nace justo en el triángulo que se ve.
   --------------------------------------------------------------------- */
const GLSL_MAPA = /* glsl */`
uniform highp sampler2D uMapa;
uniform vec4 uMapaP; // paso, lado, centro x, centro z
vec4 spMapaT(ivec2 c){ return texelFetch(uMapa,c&(int(uMapaP.y)-1),0); } // el lado es potencia de dos: el resto con % son cuatro divisiones por téxel
vec4 spMapa(vec2 p){
  vec2 g=p/uMapaP.x; vec2 i=floor(g),f=g-i; ivec2 c=ivec2(i);
  bool x=f.x>f.y; vec4 a=spMapaT(c),d=spMapaT(c+ivec2(1,1)),b=spMapaT(c+(x?ivec2(1,0):ivec2(0,1))); // un solo return: con dos, Direct3D avisa de una variable sin valor
  return x?a+f.x*(b-a)+f.y*(d-b):a+f.x*(d-b)+f.y*(b-a);
}
float spMapaBorde(vec2 p){ vec2 d=abs(p-uMapaP.zw); float r=uMapaP.x*uMapaP.y*0.5; return smoothstep(r*0.97,r*0.80,max(d.x,d.y)); }
`;

function crearMapaLocal(campo, n = 256) { // n, potencia de dos: 256, 128 o 64 según la calidad
  const paso = campo.pasoFino;
  const data = new Float32Array(n * n * 4);
  for (let i = 0; i < n * n; i++) data[i * 4] = -1e4;
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const uP = { value: new THREE.Vector4(paso, n, 0, 0) };
  const uT = { value: tex };
  const mitad = n / 2;
  let ci = null, cj = null;
  const cola = []; // filas y columnas pendientes: { t: 'c'|'f', k }
  const b = [0, 0, 0, 0];
  const mod = (a) => a & (n - 1);
  function celda(i, j) {
    const x = i * paso, z = j * paso, o = (mod(j) * n + mod(i)) * 4;
    campo.bio(x, z, b);
    data[o] = campo.altura(x, z); data[o + 1] = b[0]; data[o + 2] = b[1]; data[o + 3] = b[3] > 0.5 && campo.vetado(x, z) ? -1 : b[2];
  }
  function update(cam, ms = 1.5) {
    const ni = Math.round(cam.x / paso), nj = Math.round(cam.z / paso);
    if (ci === null || Math.abs(ni - ci) > mitad || Math.abs(nj - cj) > mitad) {
      if (ci !== null) for (let i = 0; i < n * n; i++) data[i * 4] = -1e4; // al saltar lejos, lo de antes no vale: mejor «sin dato» (agua honda, sin hierba) que alturas de otro sitio
      ci = ni; cj = nj; cola.length = 0;
      // de dentro afuera, para que lo cercano esté listo antes
      for (let r = 0; r < mitad; r++) { cola.push({ f: cj + r }); cola.push({ f: cj - r - 1 }); }
    } else {
      while (ci < ni) { ci++; cola.push({ c: ci + mitad - 1 }); }
      while (ci > ni) { ci--; cola.push({ c: ci - mitad }); }
      while (cj < nj) { cj++; cola.push({ f: cj + mitad - 1 }); }
      while (cj > nj) { cj--; cola.push({ f: cj - mitad }); }
    }
    if (cola.length) {
      const t0 = now(); let hechas = 0;
      while (cola.length) {
        const q = cola.shift();
        if (q.f !== undefined) { if (q.f >= cj - mitad && q.f < cj + mitad) for (let i = ci - mitad; i < ci + mitad; i++) celda(i, q.f); }
        else if (q.c >= ci - mitad && q.c < ci + mitad) for (let j = cj - mitad; j < cj + mitad; j++) celda(q.c, j);
        hechas++;
        if (now() - t0 > ms) break;
      }
      if (hechas) tex.needsUpdate = true;
    }
    uP.value.set(paso, n, ci * paso, cj * paso);
    return cola.length;
  }
  return { uniforms: { uMapa: uT, uMapaP: uP }, update, radio: mitad * paso, dispose() { tex.dispose(); }, get pendientes() { return cola.length; } };
}
